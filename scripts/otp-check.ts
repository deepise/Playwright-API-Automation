/**
 * npm run otp:check
 * Checks the OTP mailbox step by step WITHOUT calling the API under test:
 *   1. connect + log in   2. list folders   3. open IMAP_MAILBOX   4. count matching mails (since yesterday)
 *   5. list the last mails (time, sender, subject with every digit masked) and which ones match
 * Never prints credentials, mail bodies or digits from subjects (codes).
 */
import { ImapFlow, type SearchObject } from 'imapflow';
import { missingRoleEnv, otpEnv, roleEnvVars } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { describeImapError, otpSearchQuery, subjectFilters } from '../src/core/auth/otp';

const RECENT = 15;

async function main(): Promise<number> {
  const env = otpEnv();
  if (env.source !== 'imap') {
    console.log(`OTP_SOURCE is "${env.source}", not imap: nothing to check.`);
    return 0;
  }
  const s = env.imap;
  const client = new ImapFlow({
    host: s.IMAP_HOST,
    port: s.IMAP_PORT,
    secure: s.IMAP_SECURE,
    auth: { user: s.IMAP_USER, pass: s.IMAP_PASSWORD },
    logger: false,
  });

  console.log(`1. Connect + log in to ${s.IMAP_HOST}:${s.IMAP_PORT} (secure=${s.IMAP_SECURE}) as IMAP_USER`);
  try {
    await client.connect();
  } catch (e) {
    console.log(`   FAILED: ${describeImapError(e)}`);
    console.log('   Hints: Gmail/Zoho need an app password and IMAP enabled; Microsoft 365 often has IMAP/basic auth');
    console.log('          disabled (ask IT); IMAP_USER is usually the full email address.');
    return 1;
  }
  console.log('   OK');

  try {
    console.log('2. Folders on the server');
    const folders = await client.list();
    for (const f of folders) console.log(`   ${f.path === s.IMAP_MAILBOX ? '*' : ' '} ${f.path}`);
    if (!folders.some((f) => f.path === s.IMAP_MAILBOX)) {
      console.log(`   IMAP_MAILBOX="${s.IMAP_MAILBOX}" is not in this list: set it to one of the names above (usually INBOX).`);
      return 1;
    }

    console.log(`3. Open folder "${s.IMAP_MAILBOX}"`);
    const lock = await client.getMailboxLock(s.IMAP_MAILBOX);
    try {
      console.log('   OK');
      const count = async (q: SearchObject) => ((await client.search(q, { uid: true })) || []).length;
      const since: SearchObject = { since: new Date(Date.now() - 86_400_000) };

      console.log('4. Mails since yesterday');
      console.log(`   all mails                          : ${await count(since)}`);
      if (s.OTP_FROM_FILTER) console.log(`   from OTP_FROM_FILTER               : ${await count({ ...since, from: s.OTP_FROM_FILTER })}`);
      for (const subject of subjectFilters(s)) console.log(`   subject contains "${subject}"`.padEnd(39) + `: ${await count({ ...since, subject })}`);
      const matching = await count(otpSearchQuery(s));
      console.log(`   matching both filters (OTP mails)  : ${matching}`);

      let roles: Array<{ title: string; envPrefix: string }> = [];
      try {
        roles = loadAppProfile().roles.list;
      } catch {
        /* profile problems are reported by config:check */
      }
      for (const r of roles) {
        const v = roleEnvVars(r.envPrefix);
        const email = process.env[v.email]?.trim();
        if (missingRoleEnv(r.envPrefix).length) continue;
        if (!email) {
          console.log(`   ${r.title.padEnd(16)}: ${v.email} not set (no To filter; fine for one mailbox per user)`);
          continue;
        }
        console.log(`   ${r.title.padEnd(16)}: ${await count(otpSearchQuery(s, email))} OTP mails addressed to ${v.email}`);
      }

      // Recent mails, newest first, digits masked (subjects may carry the code), so filters can be
      // compared with what really arrives (e.g. login and step-up mails with different subjects).
      const recentUids = ((await client.search(since, { uid: true })) || []).slice(-RECENT);
      if (recentUids.length) {
        const matchingUids = new Set((await client.search(otpSearchQuery(s), { uid: true })) || []);
        console.log(`\n5. Last ${recentUids.length} mail(s) in "${s.IMAP_MAILBOX}" (digits shown as #; * = matches the OTP filters)`);
        const rows: string[] = [];
        for await (const msg of client.fetch(recentUids, { uid: true, envelope: true, internalDate: true }, { uid: true })) {
          const from = msg.envelope?.from?.[0]?.address ?? '?';
          const subject = (msg.envelope?.subject ?? '').replace(/\d/g, '#');
          const at = msg.internalDate ? new Date(msg.internalDate).toISOString().slice(0, 19).replace('T', ' ') : '';
          rows.push(`   ${matchingUids.has(msg.uid) ? '*' : ' '} ${at}  ${from.padEnd(32)} ${subject}`);
        }
        rows.reverse().forEach((r) => console.log(r));
      }

      console.log('');
      if (matching === 0) {
        console.log('No OTP mails matched in the last day. That is expected if none were sent yet. Otherwise check');
        console.log('OTP_FROM_FILTER (sender address) and OTP_SUBJECT_FILTER (fixed part of the subject) against a real OTP mail.');
      } else {
        console.log('Mailbox reachable and filters match. Run: npx tsx scripts/refresh-session.ts --all-roles');
      }
      return 0;
    } finally {
      lock.release();
    }
  } catch (e) {
    console.log(`   FAILED: ${describeImapError(e)}`);
    return 1;
  } finally {
    await client.logout().catch(() => undefined);
  }
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(`otp:check failed: ${(e as Error).message}`);
    process.exit(1);
  },
);
