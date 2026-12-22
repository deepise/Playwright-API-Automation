/**
 * OTP retrieval as a CAPTURE around the request that triggers the mail (tests use otp.read(),
 * see otp-reader.ts, which does this):
 *
 *   capture = await provider.begin(label)   // BEFORE the triggering request
 *   ...send the triggering request...; capture.sent() when it got a 2xx
 *   code = await capture.wait()
 *   capture.release()
 *
 * Every provider's begin() takes the auth-flow lock (shared by all workers/processes, so OTP flows
 *       never interleave).
 * imap: begin() snapshots the matching mails already present. wait() accepts only a mail that was
 *       NOT in the snapshot, extracts the code with OTP_REGEX, marks it \Seen and records it as
 *       consumed. With several roles sharing one mailbox, begin(label, { recipient }) also filters
 *       on the To address (the role's <PREFIX>_EMAIL).
 *       Late mails: a mail that was triggered but never read (a capture released without reading,
 *       or a trigger request sent outside otp.read(), see recordPendingOtpMail) is recorded in
 *       runtime/otp-pending.json. The next begin() first waits for it and marks it consumed, so a
 *       late mail can never be taken as the next flow's code.
 *       OTP_SUBJECT_FILTER accepts alternatives separated by "|".
 * static: returns OTP_STATIC_VALUE (dev environments with a fixed OTP, local mocks).
 */
import fs from 'node:fs';
import path from 'node:path';
import { ImapFlow, type SearchObject } from 'imapflow';
import { simpleParser } from 'mailparser';
import { ROOT_DIR, otpEnv, type ImapSettings } from '../../../config/env';
import { getLogger } from '../log/logger';

const log = getLogger('OtpProvider');

export interface OtpCapture {
  wait(): Promise<string>;
  /** The triggering request was accepted (2xx): a mail is on its way. */
  sent(): void;
  release(): void;
}

export interface OtpBeginOptions {
  /** Only accept mail addressed to this address (one shared mailbox for several users/roles). */
  recipient?: string;
  /**
   * Read another kind of mail than an OTP (e.g. a link): its first group is the value. OTP_REGEX and
   * OTP_SUBJECT_FILTER are then not applied, so always give a recipient that nothing else uses.
   */
  pattern?: RegExp;
}

export interface OtpProvider {
  begin(label: string, opts?: OtpBeginOptions): Promise<OtpCapture>;
}

const RUNTIME = path.join(ROOT_DIR, 'runtime');
const CONSUMED_FILE = path.join(RUNTIME, 'otp-consumed.json');
/** Mails that were triggered but never read (test stopped early, or wait timed out). */
const PENDING_FILE = path.join(RUNTIME, 'otp-pending.json');
/**
 * One auth flow at a time across all workers/processes. Taken by every OTP capture (any provider:
 * a new login usually replaces the user's pending challenge, so two logins must never overlap) and,
 * via withAuthFlowLock(), for the whole of each auth-suite test.
 */
const AUTH_FLOW_LOCK = path.join(RUNTIME, 'auth-flow.lock');
const DEFAULT_STALE_MS = 5 * 60_000;

class StaticOtpProvider implements OtpProvider {
  constructor(private readonly value: string) {}
  async begin(): Promise<OtpCapture> {
    const release = await acquireFileLock(AUTH_FLOW_LOCK, 10 * 60_000, DEFAULT_STALE_MS);
    return { wait: async () => this.value, sent: () => undefined, release };
  }
}

/** Run fn while holding the auth-flow lock (re-entrant in this process; OTP captures inside it are fine). */
export async function withAuthFlowLock<T>(fn: () => Promise<T>): Promise<T> {
  const env = otpEnv();
  const staleMs = env.source === 'imap' ? Math.max(DEFAULT_STALE_MS, env.imap.OTP_WAIT_TIMEOUT_SECONDS * 1000 + 120_000) : DEFAULT_STALE_MS;
  const release = await acquireFileLock(AUTH_FLOW_LOCK, 10 * 60_000, staleMs);
  try {
    return await fn();
  } finally {
    release();
  }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Re-entrant within this process (a re-login triggered inside a capture must not deadlock on it). */
let heldDepth = 0;
/**
 * While held, the lock file's mtime is refreshed, so "stale" only ever means "its process died":
 * a live holder (e.g. a test waiting out an OTP's lifetime) is never taken over by another process.
 */
let heartbeat: NodeJS.Timeout | undefined;
const HEARTBEAT_MS = 30_000;

async function acquireFileLock(file: string, waitMs: number, staleMs: number): Promise<() => void> {
  const releaser = () => {
    let done = false;
    return () => {
      if (done) return;
      done = true;
      if (--heldDepth === 0) {
        clearInterval(heartbeat);
        heartbeat = undefined;
        fs.rmSync(file, { force: true });
      }
    };
  };
  if (heldDepth > 0) {
    heldDepth++;
    return releaser();
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
      heldDepth = 1;
      heartbeat = setInterval(() => {
        try {
          const now = new Date();
          fs.utimesSync(file, now, now);
        } catch {
          /* file gone: release() will run */
        }
      }, HEARTBEAT_MS);
      heartbeat.unref();
      return releaser();
    } catch {
      const age = Date.now() - (fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
      if (age > staleMs) fs.rmSync(file, { force: true });
      else if (Date.now() > deadline) throw new Error(`Timed out waiting for ${path.basename(file)} (another OTP flow is running; delete the file if none is).`);
      else await sleep(250);
    }
  }
}

function readConsumed(): Record<string, number> {
  try {
    return JSON.parse(fs.readFileSync(CONSUMED_FILE, 'utf8')) as Record<string, number>;
  } catch {
    return {};
  }
}

function markConsumed(key: string) {
  const consumed = readConsumed();
  const weekAgo = Date.now() - 7 * 86_400_000;
  for (const [k, t] of Object.entries(consumed)) if (t < weekAgo) delete consumed[k];
  consumed[key] = Date.now();
  fs.mkdirSync(RUNTIME, { recursive: true });
  fs.writeFileSync(CONSUMED_FILE, JSON.stringify(consumed));
}

interface PendingMail {
  label: string;
  /** When the trigger was sent; the mail is expected until sentAt + OTP_WAIT_TIMEOUT_SECONDS. */
  sentAt: number;
  recipient?: string;
}

/**
 * Mail-server and runner clocks differ a little: a pending mail is any unconsumed matching mail
 * received after sentAt minus this margin. Every OTP read consumes its mail, so unconsumed recent
 * mails are strays by definition.
 */
const CLOCK_MARGIN_MS = 5 * 60_000;

/** Set while otp.read() waits for the mail its trigger causes (then the trigger is not "pending"). */
export const explicitOtpCapture = {
  depth: 0,
  active(): boolean {
    return this.depth > 0;
  },
};

/** A trigger request got a 2xx but nobody reads its mail: the next OTP flow sets that mail aside. */
export async function recordPendingOtpMail(label: string, sentAt: number, recipient?: string): Promise<void> {
  try {
    if (otpEnv().source !== 'imap') return;
  } catch {
    return; // OTP not configured: nothing reads mail, nothing to protect
  }
  await withAuthFlowLock(async () => writePending([...readPending(), { label, sentAt, recipient }]));
}

function readPending(): PendingMail[] {
  try {
    return JSON.parse(fs.readFileSync(PENDING_FILE, 'utf8')) as PendingMail[];
  } catch {
    return [];
  }
}

function writePending(list: PendingMail[]) {
  fs.mkdirSync(RUNTIME, { recursive: true });
  if (list.length) fs.writeFileSync(PENDING_FILE, JSON.stringify(list));
  else fs.rmSync(PENDING_FILE, { force: true });
}

/** HTML escapes that occur inside a link. */
const decodeLinkEntities = (html: string) => html.replace(/&#x3d;|&#61;/gi, '=').replace(/&amp;/gi, '&');

interface MailRef {
  uid: number;
  key: string;
  at: number;
  /** When the mail was written (its Date header), if it has one. A late mail has an old date. */
  written?: number;
  source?: Buffer;
}

/**
 * A mail written this long before our own request cannot be its answer: it is the late mail of an
 * earlier request (mail can be minutes late) and must never be read as our code. The margin covers
 * clock differences between the API's mail server and this machine.
 */
const WRITTEN_BEFORE_MARGIN_MS = 60_000;

/** The IMAP search used for OTP mails: since yesterday, plus the configured filters. */
export function otpSearchQuery(s: ImapSettings, recipient?: string, anySubject = false): SearchObject {
  const query: SearchObject = { since: new Date(Date.now() - 86_400_000) };
  if (s.OTP_FROM_FILTER) query.from = s.OTP_FROM_FILTER;
  const subjects = anySubject ? [] : subjectFilters(s);
  if (subjects.length === 1) query.subject = subjects[0];
  else if (subjects.length > 1) query.or = subjects.map((subject) => ({ subject }));
  if (recipient) query.to = recipient;
  return query;
}

/** OTP_SUBJECT_FILTER may list alternatives separated by "|" (e.g. login and step-up mails differ). */
export function subjectFilters(s: ImapSettings): string[] {
  return (s.OTP_SUBJECT_FILTER ?? '').split('|').map((x) => x.trim()).filter(Boolean);
}

/**
 * imapflow reports most server refusals as just "Command failed"; the useful part is in
 * extra properties (server response text/code, authenticationFailed). Never includes credentials.
 */
export function describeImapError(e: unknown): string {
  const err = e as Error & {
    code?: string;
    responseStatus?: string;
    responseText?: string;
    serverResponseCode?: string;
    authenticationFailed?: boolean;
  };
  const parts = [err?.message ?? String(e)];
  if (err?.authenticationFailed) parts.push('authentication failed: wrong IMAP_USER/IMAP_PASSWORD, an app password is required, or IMAP/basic auth is disabled for this mailbox');
  if (err?.serverResponseCode) parts.push(`server code ${err.serverResponseCode}`);
  if (err?.responseStatus || err?.responseText) parts.push(`server said: ${[err.responseStatus, err.responseText].filter(Boolean).join(' ')}`);
  if (err?.code && err.code !== err.serverResponseCode) parts.push(`code ${err.code}`);
  return parts.join('; ');
}

class ImapOtpProvider implements OtpProvider {
  private readonly regex: RegExp;
  constructor(private readonly s: ImapSettings) {
    this.regex = new RegExp(s.OTP_REGEX);
  }

  private client() {
    return new ImapFlow({
      host: this.s.IMAP_HOST,
      port: this.s.IMAP_PORT,
      secure: this.s.IMAP_SECURE,
      auth: { user: this.s.IMAP_USER, pass: this.s.IMAP_PASSWORD },
      logger: false,
    });
  }

  /** Matching mails from yesterday on (IMAP SINCE is day-granular, and timezones vary). */
  private async listMatching(withSource: boolean, recipient?: string, anySubject = false): Promise<{ mails: MailRef[]; client: ImapFlow; done: () => Promise<void> }> {
    const client = this.client();
    try {
      await client.connect();
    } catch (e) {
      throw new Error(`connect/login to ${this.s.IMAP_HOST}:${this.s.IMAP_PORT} as IMAP_USER failed: ${describeImapError(e)}`);
    }
    let lock: Awaited<ReturnType<ImapFlow['getMailboxLock']>>;
    try {
      lock = await client.getMailboxLock(this.s.IMAP_MAILBOX);
    } catch (e) {
      await client.logout().catch(() => undefined);
      throw new Error(`opening folder IMAP_MAILBOX="${this.s.IMAP_MAILBOX}" failed: ${describeImapError(e)}`);
    }
    const done = async () => {
      lock.release();
      await client.logout().catch(() => undefined);
    };
    try {
      const query = otpSearchQuery(this.s, recipient, anySubject);
      const uids = (await client.search(query, { uid: true })) || [];
      const mails: MailRef[] = [];
      if (uids.length) {
        for await (const msg of client.fetch(uids, { uid: true, internalDate: true, envelope: true, source: withSource }, { uid: true })) {
          const at = msg.internalDate ? new Date(msg.internalDate).getTime() : 0;
          const written = msg.envelope?.date ? new Date(msg.envelope.date).getTime() : undefined;
          mails.push({ uid: msg.uid, key: msg.envelope?.messageId ?? `${this.s.IMAP_MAILBOX}:${msg.uid}:${at}`, at, written: Number.isFinite(written) ? written : undefined, source: msg.source });
        }
      }
      return { mails, client, done };
    } catch (e) {
      await done();
      throw new Error(`searching/reading mail failed: ${describeImapError(e)}`);
    }
  }

  async begin(label: string, opts: OtpBeginOptions = {}): Promise<OtpCapture> {
    const timeoutMs = this.s.OTP_WAIT_TIMEOUT_SECONDS * 1000;
    const { recipient, pattern } = opts;
    const releaseLock = await acquireFileLock(AUTH_FLOW_LOCK, 10 * 60_000, Math.max(DEFAULT_STALE_MS, timeoutMs + 120_000));
    let snapshot: Set<string>;
    try {
      await this.settlePending();
      const { mails, done } = await this.listMatching(false, recipient, !!pattern);
      await done();
      snapshot = new Set(mails.map((m) => m.key));
    } catch (e) {
      releaseLock();
      throw new Error(`OTP capture for "${label}": cannot read mailbox before the request (${(e as Error).message}). Check IMAP_* settings.`);
    }

    let wasSent = false;
    let consumedCode = false;
    const sentAt = { t: 0 };
    const release = () => {
      // Triggered but never read: the mail may still arrive and must not be taken by the next flow.
      // (A mail read by pattern goes to an address of its own, so no other flow can take it.)
      if (wasSent && !consumedCode && !pattern) {
        log.warn(`${label}: OTP mail triggered but never read; recorded as pending so the next flow sets it aside`);
        writePending([...readPending(), { label, sentAt: sentAt.t, recipient }]);
      }
      wasSent = false;
      releaseLock(); // idempotent
    };
    const sent = () => {
      if (!wasSent) sentAt.t = Date.now();
      wasSent = true;
    };

    const wait = async (): Promise<string> => {
      const deadline = Date.now() + timeoutMs;
      let lastProblem = 'no new matching mail arrived';
      while (Date.now() < deadline) {
        try {
          const { mails, client, done } = await this.listMatching(true, recipient, !!pattern);
          try {
            const consumed = readConsumed();
            const fresh = mails.filter((m) => !snapshot.has(m.key) && !consumed[m.key] && m.source).sort((a, b) => a.at - b.at);
            for (const m of fresh) {
              if (m.written !== undefined && sentAt.t && m.written < sentAt.t - WRITTEN_BEFORE_MARGIN_MS) {
                // An earlier request's late mail: set it aside so nobody reads it as their code.
                log.warn(`${label}: set aside a late mail written ${Math.round((sentAt.t - m.written) / 1000)} s before this request (an earlier request's code)`);
                markConsumed(m.key);
                continue;
              }
              const parsed = await simpleParser(m.source!);
              const text = parsed.text || (typeof parsed.html === 'string' ? parsed.html.replace(/<[^>]+>/g, ' ') : '');
              const hit = pattern
                ? text.match(pattern) ?? decodeLinkEntities(typeof parsed.html === 'string' ? parsed.html : '').match(pattern)
                : text.match(this.regex) ?? (parsed.subject ?? '').match(this.regex);
              if (!hit?.[1]) {
                log.warn(`${label}: a new matching mail arrived but ${pattern ? 'the pattern' : 'OTP_REGEX'} found nothing in it (subject: ${parsed.subject ?? '(none)'})`);
                lastProblem = `a new matching mail arrived but ${pattern ? 'the pattern' : 'OTP_REGEX'} found nothing in it`;
                snapshot.add(m.key);
                continue;
              }
              markConsumed(m.key);
              consumedCode = true;
              await client.messageFlagsAdd(m.uid, ['\\Seen'], { uid: true }).catch(() => undefined);
              return hit[1];
            }
          } finally {
            await done();
          }
        } catch (e) {
          lastProblem = `IMAP error: ${(e as Error).message}`;
          log.warn(`${label}: ${lastProblem} (will poll again)`);
        }
        await sleep(this.s.OTP_POLL_INTERVAL_SECONDS * 1000);
      }
      throw new Error(
        `OTP for "${label}" not received within ${this.s.OTP_WAIT_TIMEOUT_SECONDS}s (${lastProblem}). ` +
          (pattern
            ? `Check OTP_FROM_FILTER, that the mailbox accepts mail to ${recipient ?? 'its address'}, and that the request actually sends a mail.`
            : `Check OTP_FROM_FILTER / OTP_SUBJECT_FILTER / OTP_REGEX${recipient ? " and the role's <PREFIX>_EMAIL (mail must be addressed to it)" : ''}, and that the request actually sends a mail.`),
      );
    };

    return { wait, sent, release };
  }

  /**
   * Called under the auth-flow lock before a new snapshot: for each mail that an earlier flow
   * triggered but never read, wait (until its own deadline) for it to arrive and mark it consumed,
   * so the new flow cannot take that stale code.
   */
  private async settlePending(): Promise<void> {
    const pending = readPending();
    if (!pending.length) return;
    log.info(`settling ${pending.length} pending OTP mail(s) from earlier flows: ${pending.map((p) => p.label).join(', ')}`);
    const timeoutMs = this.s.OTP_WAIT_TIMEOUT_SECONDS * 1000;
    for (const p of pending) {
      const deadline = p.sentAt + timeoutMs;
      for (;;) {
        const { mails, done } = await this.listMatching(false, p.recipient);
        await done();
        const consumed = readConsumed();
        const stray = mails.filter((m) => !consumed[m.key] && m.at >= p.sentAt - CLOCK_MARGIN_MS).sort((a, b) => a.at - b.at);
        if (stray.length) {
          // That trigger's mail (ours is not sent yet, so it cannot be ours): set it aside.
          markConsumed(stray[0]!.key);
          log.debug(`${p.label}: its late mail arrived and was set aside`);
          break;
        }
        if (Date.now() >= deadline) {
          log.debug(`${p.label}: its mail never arrived before its deadline`);
          break;
        } // never arrived (filters do not match it, or it was not sent)
        await sleep(this.s.OTP_POLL_INTERVAL_SECONDS * 1000);
      }
    }
    writePending([]);
  }
}

let provider: OtpProvider | undefined;
export function getOtpProvider(): OtpProvider {
  if (!provider) {
    const env = otpEnv();
    provider = env.source === 'static' ? new StaticOtpProvider(env.staticValue) : new ImapOtpProvider(env.imap);
  }
  return provider;
}
