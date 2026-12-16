/**
 * Full login with MFA (BRD 2.8.2, 2.8.4), run as a test. The steps (and every assertion on them)
 * live in config/apps/<profile>/auth.flows.ts › login: the same flow the session manager uses for
 * every role, so the login endpoints are tested whenever anyone logs in. A pass here also caches
 * the new session for the rest of the run.
 */
import { test, expect, requirement } from '../../fixtures';

test.describe('login with email OTP', { tag: '@auth' }, () => {
  test(
    'AUTH-E2E-001 login with valid credentials, verify the emailed OTP and receive an access token',
    { tag: ['@e2e', '@smoke', '@regression', '@scheduled'], annotation: requirement('BRD 2.8.2', 'BRD 2.8.4') },
    async ({ auth }) => {
      const session = await auth.login();
      expect(session.token.length).toBeGreaterThanOrEqual(16);
      expect(session.expiresAt).toBeGreaterThan(Date.now());
    },
  );
});
