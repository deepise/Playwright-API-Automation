/**
 * Step-up MFA for sensitive actions (BRD 2.8.28), run as a test. The steps (and every assertion on
 * them) live in config/apps/<profile>/auth.flows.ts › stepUp: the same flow the api client runs when
 * a sensitive endpoint answers 403 / 2009. Step-up issues no new token: the SAME session becomes
 * "recently verified" for validForSeconds.
 */
import { test, expect, requirement } from '../../fixtures';

test.describe('step-up MFA', { tag: '@auth' }, () => {
  test(
    'AUTH-E2E-002 request a step-up code with a valid session, verify it and get a recent-MFA window',
    { tag: ['@e2e', '@smoke', '@regression', '@scheduled'], annotation: requirement('BRD 2.8.28') },
    async ({ auth }) => {
      const fresh = await auth.stepUp();
      // Recent MFA is capped at 15 minutes (BRD 2.8.28) and never outlives the session.
      expect(fresh.expiresAt).toBeGreaterThan(Date.now());
      expect(fresh.expiresAt - fresh.obtainedAt).toBeLessThanOrEqual(15 * 60_000);
    },
  );
});
