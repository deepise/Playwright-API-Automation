/**
 * Runs once per test run, before the auth, api and e2e projects (so it never competes with the auth
 * tests for the OTP mailbox): makes sure every configured role has a
 * valid session. A cached session that is still valid is reused (no login, no OTP mail);
 * otherwise the role logs in once through the app's login flow. All later tests reuse these
 * sessions. Roles without credentials are reported here and their tests are skipped.
 */
import { test } from '@playwright/test';
import { missingRoleEnv, otpEnv } from '../../config/env';
import { loadAppProfile } from '../../src/core/config/app-profile';
import { getSessionManager } from '../../src/core/auth/session-manager';
import type { StepLog } from '../../src/core/http/api-client';

test('log in every configured role (or reuse its cached session)', async ({}, testInfo) => {
  // Each login may wait for its OTP mail (OTP_WAIT_TIMEOUT_SECONDS) and for the mailbox lock:
  // give every role that long plus a margin, instead of the default per-test limit.
  const roles = loadAppProfile().roles.list.length;
  let otpWaitS = 120;
  try {
    const o = otpEnv();
    if (o.source === 'imap') otpWaitS = o.imap.OTP_WAIT_TIMEOUT_SECONDS;
  } catch { /* not configured: reported below per role */ }
  test.setTimeout((roles * (otpWaitS + 90) + 5 * 60) * 1000);
  const sessions = getSessionManager();
  const logs: StepLog[] = [];
  sessions.onMintStep = (l) => {
    logs.push(l);
  };
  try {
    for (const def of loadAppProfile().roles.list) {
      const missing = missingRoleEnv(def.envPrefix);
      if (missing.length) {
        testInfo.annotations.push({ type: 'session', description: `${def.title}: not configured (set ${missing.join(', ')}); its tests will be skipped` });
        continue;
      }
      const before = sessions.status([def.key]).find((s) => s.kind === 'session');
      await sessions.getToken('session', def.key); // one role at a time: OTP mails are read one by one anyway
      const after = sessions.status([def.key]).find((s) => s.kind === 'session')!;
      testInfo.annotations.push({
        type: 'session',
        description: `${def.title}: ${before?.state === 'valid' ? 'reused cached session' : `logged in via the ${after.source}`} (expires ${after.expiresAt})`,
      });
    }
  } finally {
    sessions.onMintStep = undefined;
    if (logs.length) await testInfo.attach('login-steps.json', { body: JSON.stringify(logs, null, 2), contentType: 'application/json' });
  }
});
