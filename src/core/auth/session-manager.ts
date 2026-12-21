/**
 * Session helper: hands out session and fresh tokens PER ROLE, minting them only when needed.
 *
 *  - Tokens are minted by running the app's login / step-up FLOWS named in the profile
 *    (auth.session.flow, auth.freshToken.flow) as the requested role. The flows assert on every
 *    response, so every login also tests the auth endpoints.
 *  - Cached in memory and in AUTH_STORAGE_PATH (gitignored), keyed by a hash of
 *    base URL + profile + role + that role's username, so a dev token is never sent to stage and
 *    one role's token is never used for another.
 *  - Expiry: response expiry var > JWT exp > profile ttl; re-mint SKEW seconds early.
 *    The fresh token is additionally capped at auth.freshToken.maxAgeMinutes.
 *  - A cross-process file lock per role and token kind makes parallel workers wait for one login
 *    instead of each triggering an OTP mail.
 */
import fs from 'node:fs';
import path from 'node:path';
import { request as playwrightRequest } from '@playwright/test';
import { authEnv, fromRoot, missingRoleEnv, roleCredentials, runtimeEnv } from '../../../config/env';
import { getRole, loadAppProfile, type LoadedProfile } from '../config/app-profile';
import type { RoleDef } from '../config/app-profile.schema';
import { ApiClient, type StepLog, type TokenKind, type TokenProvider } from '../http/api-client';
import { Secrets } from '../http/secrets';
import { sha256 } from '../swagger/openapi';
import type { FreshGrant, RoleUser, SessionGrant } from './flows';
import { getOtpProvider } from './otp';
import { OtpReader } from './otp-reader';
import { getLogger } from '../log/logger';

export interface StoredToken {
  token: string;
  obtainedAt: number;
  expiresAt: number;
  /** What minted it, e.g. "login flow". */
  source: string;
}

/** The test user of a role, from env. Throws naming the missing variables. */
export function roleUser(def: RoleDef): RoleUser {
  const c = roleCredentials(def.envPrefix, def.key);
  return { role: def.key, title: def.title, ...c };
}

/** What a flow needs to run as a role (built by the session manager, or by the test fixtures). */
export interface FlowRunner {
  api: ApiClient;
  user: RoleUser;
  otp: OtpReader;
}
type Scoped = Partial<Record<TokenKind, StoredToken>>;
type StoreFile = Record<string, Scoped>;

export interface TokenStatus {
  role: string;
  kind: TokenKind;
  state: 'valid' | 'expired' | 'missing' | 'not-configured';
  obtainedAt?: string;
  expiresAt?: string;
  source?: string;
  /** For not-configured: the env vars to set. */
  missingEnv?: string[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sleepSync = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const RETRYABLE_FS = new Set(['EPERM', 'EBUSY', 'EACCES']);
/** Cache/lock decisions go to the log file (never token values); DEBUG_AUTH=1 also prints them to stderr. */
const log = getLogger('SessionManager', { echo: () => process.env.DEBUG_AUTH === '1' });
const fp = (t?: StoredToken) => (t ? `#${sha256(t.token).slice(0, 6)}` : 'none');

function parseExpiry(v: unknown): number | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = typeof v === 'number' ? v : /^\d+(\.\d+)?$/.test(String(v)) ? Number(v) : NaN;
  if (!Number.isNaN(n)) return n > 1e12 ? n : n * 1000;
  const t = Date.parse(String(v));
  return Number.isNaN(t) ? undefined : t;
}

function jwtExpiry(token: string): number | undefined {
  const parts = token.split('.');
  if (parts.length !== 3) return undefined;
  try {
    const payload = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

export class SessionManager implements TokenProvider {
  private readonly mem = new Map<string, Scoped>();
  private readonly scopes = new Map<string, string>();
  private readonly storePath: string;

  /** Receives the requests of login/step-up flows run while minting (masked). Set per test by the fixtures. */
  onMintStep?: (log: StepLog) => void;

  constructor(
    private readonly profile: LoadedProfile = loadAppProfile(),
    private readonly baseUrl: string = runtimeEnv().BASE_API_URL,
  ) {
    this.storePath = fromRoot(authEnv().AUTH_STORAGE_PATH);
  }

  // ---- TokenProvider -------------------------------------------------------

  async getToken(kind: TokenKind, role: string = this.profile.roles.default): Promise<string> {
    if (kind === 'fresh' && this.sessionMfa) return this.getSessionMfa(role);
    const tag = `${role}/${kind}`;
    const mem = this.memFor(role);
    const hit = this.usable(kind, mem[kind]) ?? this.usable(kind, this.readStore(role)[kind]);
    if (hit) {
      log.debug(`${tag}: cache hit ${fp(hit)}`);
      return (mem[kind] = hit).token;
    }
    log.debug(`${tag}: no usable token (mem ${fp(mem[kind])}, store ${fp(this.readStore(role)[kind])}), waiting for lock`);

    return this.withLock(kind, role, async () => {
      // Another process may have minted it while we waited for the lock.
      const again = this.usable(kind, this.readStore(role)[kind]);
      if (again) {
        log.debug(`${tag}: minted by another process meanwhile ${fp(again)}`);
        return (mem[kind] = again).token;
      }
      log.debug(`${tag}: minting`);
      const minted = await this.mint(kind, role);
      log.debug(`${tag}: minted ${fp(minted)}`);
      return minted.token;
    });
  }

  /**
   * session-mfa mode: "fresh" = the CURRENT session token whose MFA is recent. A freshness record
   * only counts for the session token it was obtained with; otherwise the step-up case runs.
   */
  private async getSessionMfa(role: string): Promise<string> {
    const session = await this.getToken('session', role); // may log in, which can seed freshness
    const mem = this.memFor(role);
    const ok = (t?: StoredToken) => {
      const u = this.usable('fresh', t);
      return u && u.token === session ? u : undefined;
    };
    const hit = ok(mem.fresh) ?? ok(this.readStore(role).fresh);
    if (hit) {
      log.debug(`${role}/fresh: session MFA still recent ${fp(hit)}`);
      mem.fresh = hit;
      return session;
    }
    return this.withLock('fresh', role, async () => {
      const again = ok(this.readStore(role).fresh);
      if (again) {
        mem.fresh = again;
        return session;
      }
      log.debug(`${role}/fresh: running step-up`);
      await this.mint('fresh', role);
      return session;
    });
  }

  private get sessionMfa(): boolean {
    return this.profile.auth.freshToken?.mode === 'session-mfa';
  }

  /** The role's current usable session, if any (no login). */
  private currentSession(role: string): StoredToken | undefined {
    return this.usable('session', this.memFor(role).session) ?? this.usable('session', this.readStore(role).session);
  }

  invalidate(kind: TokenKind, role: string = this.profile.roles.default, rejected?: string): void {
    // With `rejected`, only drop it if it is still the current token: another worker may already
    // have replaced it, and dropping the replacement would cause a second login/OTP mail.
    const matches = (t?: StoredToken) => !!t && (rejected === undefined || t.token === rejected);
    const drop = (s: Scoped) => {
      log.debug(`${role}/${kind}: invalidate ${rejected ? `#${sha256(rejected).slice(0, 6)}` : '(any)'} vs ${fp(s[kind])} -> ${matches(s[kind]) ? 'dropped' : 'kept'}`);
      if (!matches(s[kind])) return;
      delete s[kind];
      if (kind === 'session') delete s.fresh; // a fresh token is useless without its session
    };
    drop(this.memFor(role));
    this.updateStore(role, drop);
  }

  // ---- public helpers ------------------------------------------------------

  /** Force a new token now (session:refresh). */
  async refresh(kind: TokenKind, role: string = this.profile.roles.default): Promise<StoredToken> {
    this.invalidate(kind, role);
    await this.getToken(kind, role);
    return this.memFor(role)[kind]!;
  }

  /**
   * Run the login (kind 'session') or step-up (kind 'fresh') flow with the given client/user/OTP
   * reader and cache the result for that role. The auth e2e specs call this through the `auth`
   * fixture, so a passing login test also refreshes everyone's session.
   */
  async runFlow(kind: TokenKind, r: FlowRunner): Promise<StoredToken> {
    const role = r.user.role;
    const grant =
      kind === 'session'
        ? await this.profile.auth.session.flow({ ...r, api: r.api.as('none') })
        : await this.source('fresh').flow({ ...r, api: r.api.as('session') });
    const t = this.toStored(kind, grant, role);
    this.save(kind, role, t);
    return t;
  }

  /** Cached token state for the given roles (default: all roles). No network. */
  status(roles: string[] = this.profile.roles.list.map((r) => r.key)): TokenStatus[] {
    const kinds: TokenKind[] = this.profile.auth.freshToken ? ['session', 'fresh'] : ['session'];
    return roles.flatMap((role) => {
      const missingEnv = missingRoleEnv(getRole(role, this.profile).envPrefix);
      if (missingEnv.length) return kinds.map((kind) => ({ role, kind, state: 'not-configured' as const, missingEnv }));
      const store = this.readStore(role);
      return kinds.map((kind): TokenStatus => {
        const t = store[kind];
        if (!t) return { role, kind, state: 'missing' };
        return {
          role,
          kind,
          state: this.usable(kind, t) ? 'valid' : 'expired',
          obtainedAt: new Date(t.obtainedAt).toISOString(),
          expiresAt: new Date(t.expiresAt).toISOString(),
          source: t.source,
        };
      });
    });
  }

  // ---- internals -----------------------------------------------------------

  private memFor(role: string): Scoped {
    let m = this.mem.get(role);
    if (!m) this.mem.set(role, (m = {}));
    return m;
  }

  /** Cache key of one role: needs its credentials (throws naming the missing env vars). */
  private scopeFor(role: string): string {
    let s = this.scopes.get(role);
    if (!s) {
      const def = getRole(role, this.profile);
      const { username } = roleCredentials(def.envPrefix, def.key);
      s = sha256(`${this.baseUrl}|${this.profile.key}|${def.key}|${username}`).slice(0, 16);
      this.scopes.set(role, s);
    }
    return s;
  }

  private skewMs(kind: TokenKind) {
    const env = authEnv();
    return (kind === 'session' ? env.SESSION_EXPIRY_SKEW_SECONDS : env.FRESH_TOKEN_EXPIRY_SKEW_SECONDS) * 1000;
  }

  private usable(kind: TokenKind, t: StoredToken | undefined): StoredToken | undefined {
    return t && t.token && Date.now() < t.expiresAt - this.skewMs(kind) ? t : undefined;
  }

  private source(kind: 'fresh'): NonNullable<LoadedProfile['auth']['freshToken']>;
  private source(kind: TokenKind): LoadedProfile['auth']['session'] | NonNullable<LoadedProfile['auth']['freshToken']>;
  private source(kind: TokenKind) {
    const src = kind === 'session' ? this.profile.auth.session : this.profile.auth.freshToken;
    if (!src) throw new Error('auth "fresh" requested but the app profile defines no auth.freshToken');
    return src;
  }

  private flowName(kind: TokenKind): string {
    return kind === 'session' ? 'login flow' : 'step-up flow';
  }

  private toStored(kind: TokenKind, grant: SessionGrant | FreshGrant, role: string): StoredToken {
    let token: string;
    let cap = Infinity;
    if (kind === 'fresh' && this.sessionMfa) {
      // Step-up re-confirmed the role's current session: freshness belongs to that session token.
      const session = this.currentSession(role);
      if (!session) throw new Error(`step-up flow passed but role "${role}" has no current session to attach it to`);
      token = session.token;
      cap = session.expiresAt;
    } else {
      if (typeof grant.token !== 'string' || !grant.token) throw new Error(`${this.flowName(kind)} returned no token`);
      token = grant.token;
    }
    const obtainedAt = Date.now();
    let expiresAt =
      parseExpiry(grant.expiresAt) ??
      (grant.expiresInSeconds !== undefined ? obtainedAt + Number(grant.expiresInSeconds) * 1000 : undefined) ??
      jwtExpiry(token);
    if (kind === 'session') {
      expiresAt ??= obtainedAt + this.profile.auth.session.ttlMinutes * 60_000;
    } else {
      const maxAge = Math.min(obtainedAt + this.source('fresh').maxAgeMinutes * 60_000, cap);
      expiresAt = Math.min(expiresAt ?? maxAge, maxAge);
    }
    return { token, obtainedAt, expiresAt, source: this.flowName(kind) };
  }

  private async mint(kind: TokenKind, role: string): Promise<StoredToken> {
    const def = getRole(role, this.profile);
    const ctx = await playwrightRequest.newContext();
    const secrets = new Secrets();
    const note = `auth: ${kind === 'session' ? 'logging in' : 'renewing recent MFA'} as ${def.title}`;
    const onLog = (l: StepLog) => this.onMintStep?.({ ...l, note: l.note ? `${l.note}; ${note}` : note });
    try {
      const user = roleUser(def);
      secrets.add(user.password);
      const api = new ApiClient({ request: ctx, baseUrl: this.baseUrl, profile: this.profile, role: def, tokens: this, secrets, onLog, recipient: () => user.email });
      const otp = new OtpReader(getOtpProvider(), secrets, { recipient: () => user.email, label: `${this.flowName(kind)} (as ${def.title})`, onNote: (n) => onLog({ label: n, note: n }) });
      log.info(`${role}/${kind}: running the ${this.flowName(kind)} as ${def.title}`);
      const started = Date.now();
      const t = await this.runFlow(kind, { api, user, otp });
      log.info(`${role}/${kind}: ${this.flowName(kind)} passed in ${Date.now() - started} ms, token ${fp(t)} valid until ${new Date(t.expiresAt).toISOString()}`);
      return t;
    } catch (e) {
      log.error(`${role}/${kind}: the ${this.flowName(kind)} failed: ${secrets.mask((e as Error).message)}`);
      throw new Error(`Could not obtain a ${kind} token for role "${role}": the ${this.flowName(kind)} failed.\n${secrets.mask((e as Error).message)}`);
    } finally {
      await ctx.dispose();
    }
  }

  private save(kind: TokenKind, role: string, t: StoredToken) {
    const mem = this.memFor(role);
    mem[kind] = t;
    // A new session invalidates the old fresh token. In session-mfa mode with loginCountsAsFresh,
    // the login MFA itself makes the new session fresh.
    const f = this.profile.auth.freshToken;
    const seeded: StoredToken | undefined =
      kind === 'session' && this.sessionMfa && f?.loginCountsAsFresh
        ? { token: t.token, obtainedAt: t.obtainedAt, expiresAt: Math.min(t.obtainedAt + f.maxAgeMinutes * 60_000, t.expiresAt), source: `${t.source} (login MFA)` }
        : undefined;
    this.updateStore(role, (s) => {
      s[kind] = t;
      if (kind === 'session') {
        if (seeded) s.fresh = seeded;
        else delete s.fresh;
      }
    });
    if (kind === 'session') {
      if (seeded) mem.fresh = seeded;
      else delete mem.fresh;
    }
  }

  private readStore(role: string): Scoped {
    return this.readAll()[this.scopeFor(role)] ?? {};
  }

  /**
   * Windows: a file another worker is reading cannot be replaced (EPERM/EBUSY/EACCES), and a read can
   * hit the same window. Both are retried. A transient read error must NOT look like "no session",
   * or it would trigger an unneeded login.
   */
  private readAll(): StoreFile {
    for (let i = 0; ; i++) {
      try {
        return JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as StoreFile;
      } catch (e) {
        const code = (e as NodeJS.ErrnoException).code;
        if (code === 'ENOENT') return {};
        if (i >= 40) throw new Error(`Cannot read ${this.storePath}: ${(e as Error).message}`);
        if (!(e instanceof SyntaxError) && !RETRYABLE_FS.has(code ?? '')) throw e;
        sleepSync(25);
      }
    }
  }

  /** Read-modify-write under a short cross-process lock, so concurrent saves/invalidations never lose each other. */
  private updateStore(role: string, fn: (s: Scoped) => void) {
    const scope = this.scopeFor(role);
    fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
    const lock = `${this.storePath}.write.lock`;
    for (let i = 0; ; i++) {
      try {
        fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
        break;
      } catch {
        const age = Date.now() - (fs.statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
        if (age > 10_000) fs.rmSync(lock, { force: true });
        else if (i > 1000) throw new Error(`Timed out waiting for ${lock}`);
        else sleepSync(10);
      }
    }
    try {
      const all = this.readAll();
      const scoped = all[scope] ?? {};
      fn(scoped);
      all[scope] = scoped;
      const tmp = `${this.storePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(all, null, 2), { mode: 0o600 });
      for (let i = 0; ; i++) {
        try {
          fs.renameSync(tmp, this.storePath);
          break;
        } catch (e) {
          const code = (e as NodeJS.ErrnoException).code ?? '';
          if (!RETRYABLE_FS.has(code) || i >= 100) {
            fs.rmSync(tmp, { force: true });
            throw e;
          }
          sleepSync(20);
        }
      }
    } finally {
      fs.rmSync(lock, { force: true });
    }
  }

  private async withLock<T>(kind: TokenKind, role: string, fn: () => Promise<T>): Promise<T> {
    const lock = `${this.storePath}.${this.scopeFor(role)}.${kind}.lock`;
    const staleMs = 5 * 60_000;
    const deadline = Date.now() + 10 * 60_000;
    fs.mkdirSync(path.dirname(lock), { recursive: true });
    for (;;) {
      try {
        fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
        break;
      } catch {
        const age = Date.now() - (fs.statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
        if (age > staleMs) fs.rmSync(lock, { force: true });
        else if (Date.now() > deadline) throw new Error(`Timed out waiting for ${role}/${kind} login lock (${lock}). Delete it if no run is active.`);
        else await sleep(500);
      }
    }
    try {
      return await fn();
    } finally {
      fs.rmSync(lock, { force: true });
    }
  }
}

let instance: SessionManager | undefined;
/** One manager per process (Playwright worker / script). */
export function getSessionManager(): SessionManager {
  return (instance ??= new SessionManager());
}
