/**
 * Playwright fixtures for API specs. Specs import from tests/fixtures.ts (which re-exports this):
 *
 *   import { test, expect } from '../../fixtures';
 *   test.use({ role: 'sales-head' });                 // optional; default = profile roles.default
 *
 *   test('USERS-API-001 list users', { tag: ['@positive'] }, async ({ api }) => {
 *     const res = await api.get('/api/v1/users');     // logged in as the role, Origin etc. added
 *     await expect(res).toHaveStatus(200);
 *   });
 *
 * Fixtures:
 *   role   option: which role the test runs as (a key of the profile's roles.list)
 *   user   that role's test user: username, password, email, deviceId (skips the test if not configured)
 *   api    HTTP client as that role (see src/core/http/api-client.ts): session reused across the
 *          whole run, re-login on expiry, recent MFA for sensitive endpoints, masked request log
 *   otp    otp.read(() => trigger) -> { response, code }: reads the OTP mail the trigger causes
 *   auth   auth.login() / auth.stepUp(): run the app's login / step-up flow as a test and cache the result
 *
 * Every test gets a steps.json attachment with its requests and responses (secrets masked).
 * Tests in the "auth" project run one at a time (auth-flow lock): their logins would otherwise
 * replace another worker's pending login challenge for the same user.
 */
import { test as base, expect as baseExpect } from '@playwright/test';
import { missingRoleEnv, runtimeEnv } from '../../config/env';
import { getRole, loadAppProfile } from '../core/config/app-profile';
import type { RoleDef } from '../core/config/app-profile.schema';
import type { RoleUser } from '../core/auth/flows';
import { getOtpProvider, withAuthFlowLock } from '../core/auth/otp';
import { OtpReader } from '../core/auth/otp-reader';
import { getSessionManager, roleUser, type StoredToken } from '../core/auth/session-manager';
import { ApiClient, type StepLog } from '../core/http/api-client';
import { Secrets, setActiveSecrets } from '../core/http/secrets';
import { apiMatchers } from './matchers';

export { random } from '../core/util/random';
export type { RoleUser } from '../core/auth/flows';
export type { ApiClient, RequestOptions } from '../core/http/api-client';
export type { OtpReader } from '../core/auth/otp-reader';

import { AUTH_PROJECT } from './projects';

export interface AuthActions {
  /** Run the profile's login flow as this test's role; the new session is cached for everyone. */
  login(): Promise<StoredToken>;
  /** Run the profile's step-up / fresh-token flow with the role's session. */
  stepUp(): Promise<StoredToken>;
}

interface Ctx {
  def: RoleDef;
  secrets: Secrets;
  log: (l: StepLog) => void;
  /** Skips the test when the role has no credentials in .env. */
  requireLogin: () => void;
}

type Options = { role: string };
type Fixtures = { user: RoleUser; api: ApiClient; otp: OtpReader; auth: AuthActions; _ctx: Ctx };

const profile = loadAppProfile();

export const test = base.extend<Options & Fixtures>({
  role: [profile.roles.default, { option: true }],

  _ctx: [
    async ({ role }, use, testInfo) => {
      const def = getRole(role, profile);
      testInfo.annotations.push({ type: 'role', description: def.title });
      if (runtimeEnv().ENV === 'prod' && testInfo.tags.includes('@destructive')) testInfo.skip(true, 'destructive tests never run against prod');

      const secrets = new Secrets();
      const logs: StepLog[] = [];
      const log = (l: StepLog) => {
        logs.push(l);
      };
      const requireLogin = () => {
        const missing = missingRoleEnv(def.envPrefix);
        if (missing.length) testInfo.skip(true, `role ${def.title} not configured: set ${missing.join(', ')}`);
      };
      const sessions = getSessionManager();
      sessions.onMintStep = log;
      setActiveSecrets(secrets);
      const run = () => use({ def, secrets, log, requireLogin });
      try {
        if (testInfo.project.name === AUTH_PROJECT) await withAuthFlowLock(run);
        else await run();
      } finally {
        sessions.onMintStep = undefined;
        setActiveSecrets(undefined);
        if (logs.length) await testInfo.attach('steps.json', { body: JSON.stringify(logs, null, 2), contentType: 'application/json' });
      }
    },
    { auto: true },
  ],

  user: async ({ _ctx }, use) => {
    _ctx.requireLogin();
    const u = roleUser(_ctx.def);
    _ctx.secrets.add(u.password);
    await use(u);
  },

  api: async ({ request, _ctx }, use) => {
    const email = () => (missingRoleEnv(_ctx.def.envPrefix).length ? undefined : roleUser(_ctx.def).email);
    await use(
      new ApiClient({
        request,
        baseUrl: runtimeEnv().BASE_API_URL,
        profile,
        role: _ctx.def,
        tokens: getSessionManager(),
        secrets: _ctx.secrets,
        onLog: _ctx.log,
        onNeedsLogin: _ctx.requireLogin,
        recipient: email,
      }),
    );
  },

  otp: async ({ _ctx }, use) => {
    const email = () => (missingRoleEnv(_ctx.def.envPrefix).length ? undefined : roleUser(_ctx.def).email);
    await use(new OtpReader(getOtpProvider(), _ctx.secrets, { recipient: email, label: `OTP (as ${_ctx.def.title})`, onNote: (n) => _ctx.log({ label: n, note: n }) }));
  },

  auth: async ({ api, user, otp }, use) => {
    const sessions = getSessionManager();
    await use({
      login: () => sessions.runFlow('session', { api, user, otp }),
      stepUp: () => sessions.runFlow('fresh', { api, user, otp }),
    });
  },
});

export const expect = baseExpect.extend(apiMatchers);

/** Skip the test unless these env vars are set; returns their values. Call inside a test. */
export function requireEnv<K extends string>(...names: K[]): Record<K, string> {
  const missing = names.filter((n) => !process.env[n]?.trim());
  test.skip(missing.length > 0, `requires env: ${missing.join(', ')}`);
  return Object.fromEntries(names.map((n) => [n, process.env[n]!.trim()])) as Record<K, string>;
}

/** Traceability: test('...', { annotation: requirement('BRD 2.8.2') }, ...). */
export const requirement = (...refs: string[]) => refs.map((description) => ({ type: 'requirement', description }));
