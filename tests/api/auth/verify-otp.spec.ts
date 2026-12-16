/**
 * POST /api/v1/identity/mfa/verify (BRD 2.8.2). Tests that need a real challenge log in with the
 * role's own user (correct password, so no lockout risk) and read the real OTP mail, even when they
 * then send a wrong code: an unread mail could otherwise be taken as the next test's code.
 * Wrong OTPs count per login challenge (5), not per account: only wrong PASSWORDS count toward the
 * account lock (BRD 3.6.1.3 failed_login_count), so using up OTP attempts never locks the role user.
 *
 * Challenge rules (BRD 3.3.2.2 non-secret config, 3.5.1.2 §24/§25/§42/§48):
 *   IDENTITY_MFA_OTP_EXPIRY_SECONDS = 600  -> after that, verify is 401 / 1005
 *   IDENTITY_MFA_MAX_ATTEMPTS       = 5    -> wrong codes while attempts remain are 401 / 1004; the
 *                                             wrong code that uses up the last attempt is 403 / 1006
 *                                             (MAX_ATTEMPTS_EXCEEDED), and later attempts must fail.
 */
import { test, expect, random, requirement, type ApiClient, type OtpReader, type RoleUser } from '../../fixtures';

const LOGIN = '/api/v1/identity/login';
const VERIFY = '/api/v1/identity/mfa/verify';
const BRD = requirement('BRD 2.8.2');
const CHALLENGE_RULES = requirement('BRD 2.8.2', 'BRD 3.5.1.2', 'BRD 3.3.2.2');

const OTP_EXPIRY_SECONDS = 600;
const MAX_ATTEMPTS = 5;

/** Log in as the role and read its OTP mail: a real, open login challenge. */
async function startLogin(api: ApiClient, user: RoleUser, otp: OtpReader) {
  const { response, code } = await otp.read(() => api.post(LOGIN, { auth: 'none', data: { identifier: user.username, password: user.password, clientDeviceId: user.deviceId } }));
  const data = (await response.json()).data;
  return { challengeId: data.challengeId as string, code, expiresAt: data.expiresAt as string };
}

/** A 6-digit code that is certainly not the real one. */
const wrongCodeFor = (code: string) => (code === '000000' ? '111111' : '000000');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test.describe('POST /api/v1/identity/mfa/verify', { tag: '@auth' }, () => {
  test('AUTH-API-020 wrong OTP is refused with 401 / 1004 and no token', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api, user, otp }) => {
    const { challengeId } = await startLogin(api, user, otp);
    const res = await api.post(VERIFY, { auth: 'none', data: { challengeId, otp: '000000', clientDeviceId: user.deviceId } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1004');
    expect((await res.json()).data?.accessToken).toBeUndefined();
    await expect(res).toNotLeak([user.password]);
  });

  test('AUTH-API-021 an OTP cannot be used twice (second verify is 401 / 1007)', { tag: ['@negative', '@regression', '@security'], annotation: BRD }, async ({ api, user, otp }) => {
    const { challengeId, code } = await startLogin(api, user, otp);
    const verify = () => api.post(VERIFY, { auth: 'none', data: { challengeId, otp: code, clientDeviceId: user.deviceId } });

    const first = await verify();
    await expect(first, 'first verify succeeds').toHaveStatus(200);
    expect((await first.json()).data.accessToken).toBeTruthy();

    const second = await verify();
    await expect(second, 'second verify with the same OTP').toHaveStatus(401);
    await expect(second).toHaveAppCode('1007');
    expect((await second.json()).data?.accessToken).toBeUndefined();
    await expect(second).toNotLeak([code]);
  });

  test(
    'AUTH-API-022 verify from a different clientDeviceId than the login is refused (401 / 1007)',
    { tag: ['@negative', '@regression', '@security'], annotation: [...BRD, { type: 'notes', description: 'BRD 2.8.2: a different clientDeviceId returns 1007 and uses no attempt.' }] },
    async ({ api, user, otp }) => {
      const { challengeId, code } = await startLogin(api, user, otp);
      const res = await api.post(VERIFY, { auth: 'none', data: { challengeId, otp: code, clientDeviceId: `qa-other-device-${random.string(12)}` } });
      await expect(res).toHaveStatus(401);
      await expect(res).toHaveAppCode('1007');
      expect((await res.json()).data?.accessToken).toBeUndefined();
      await expect(res).toNotLeak([code]);
    },
  );

  test('AUTH-API-023 unknown challengeId is refused (401 / 1007)', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(VERIFY, { auth: 'none', data: { challengeId: random.uuid(), otp: '123456', clientDeviceId: `qa-device-${random.string(16)}` } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1007');
    await expect(res).toNotLeak();
  });

  test('AUTH-API-024 missing otp is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(VERIFY, { auth: 'none', data: { challengeId: random.uuid(), clientDeviceId: `qa-device-${random.string(16)}` } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test(
    'AUTH-API-025 an OTP that is not exactly 6 digits is a validation error (400 / 0001)',
    { tag: ['@negative', '@regression'], annotation: [{ type: 'notes', description: 'Contract-only: pattern ^\\d{6}$ comes from the spec.' }] },
    async ({ api }) => {
      for (const bad of ['12ab56', '12345']) {
        await test.step(`otp "${bad}"`, async () => {
          const res = await api.post(VERIFY, { auth: 'none', data: { challengeId: random.uuid(), otp: bad, clientDeviceId: `qa-device-${random.string(16)}` } });
          await expect(res).toHaveStatus(400);
          await expect(res).toHaveAppCode('0001');
          await expect(res).toNotLeak();
        });
      }
    },
  );

  test('AUTH-API-026 verify without a trusted Origin header is refused (403 / 0005)', { tag: ['@negative', '@regression', '@security'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(VERIFY, { auth: 'none', omitHeaders: ['Origin'], data: { challengeId: random.uuid(), otp: '123456', clientDeviceId: `qa-device-${random.string(16)}` } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('0005');
    await expect(res).toNotLeak();
  });

  test(
    'AUTH-API-027 a login challenge expires after 10 minutes: the right OTP is then refused (401 / 1005)',
    {
      // @slow (~11 min wait): runs only in the scheduled suite (npm run test:scheduled), not in test:auth / test:ci.
      tag: ['@negative', '@regression', '@security', '@slow'],
      annotation: [...CHALLENGE_RULES, { type: 'notes', description: 'IDENTITY_MFA_OTP_EXPIRY_SECONDS = 600 (BRD 3.3.2.2, 3.5.1.2 §24).' }],
    },
    async ({ api, user, otp }) => {
      test.setTimeout((OTP_EXPIRY_SECONDS + 5 * 60) * 1000);
      const startedAt = Date.now();
      const { challengeId, code, expiresAt } = await startLogin(api, user, otp);

      const expiry = Date.parse(expiresAt);
      expect(expiry, 'login response has a valid expiresAt').not.toBeNaN();
      // Lifetime is 600 s from issue; allow 60 s for clock difference between the API and this runner.
      expect(Math.abs(expiry - startedAt - OTP_EXPIRY_SECONDS * 1000), 'challenge lifetime is about 10 minutes').toBeLessThanOrEqual(60_000);

      await test.step('wait until the challenge has expired', async () => {
        const until = Math.max(expiry, startedAt + OTP_EXPIRY_SECONDS * 1000) + 15_000;
        await sleep(until - Date.now());
      });

      const res = await api.post(VERIFY, { auth: 'none', data: { challengeId, otp: code, clientDeviceId: user.deviceId } });
      await expect(res).toHaveStatus(401);
      await expect(res).toHaveAppCode('1005');
      expect((await res.json()).data?.accessToken, 'no token for an expired challenge').toBeUndefined();
      await expect(res).toNotLeak([code]);
    },
  );

  test(
    'AUTH-API-028 the 5th wrong OTP ends the challenge (403 / 1006) and even the right OTP is then refused',
    {
      tag: ['@negative', '@regression', '@security'],
      annotation: [
        ...CHALLENGE_RULES,
        { type: 'notes', description: 'IDENTITY_MFA_MAX_ATTEMPTS = 5. Wrong codes while attempts remain: 401 / 1004 (§48); the one that uses up the last attempt: MAX_ATTEMPTS_EXCEEDED, 403 / 1006 (§42, §48); further attempts must fail (§42, no code given).' },
      ],
    },
    async ({ api, user, otp }) => {
      const { challengeId, code } = await startLogin(api, user, otp);
      const verify = (value: string) => api.post(VERIFY, { auth: 'none', data: { challengeId, otp: value, clientDeviceId: user.deviceId } });
      const wrong = wrongCodeFor(code);

      for (let i = 1; i < MAX_ATTEMPTS; i++) {
        await test.step(`wrong code ${i} of ${MAX_ATTEMPTS}: attempts remain`, async () => {
          const res = await verify(wrong);
          await expect(res).toHaveStatus(401);
          await expect(res).toHaveAppCode('1004');
        });
      }

      await test.step(`wrong code ${MAX_ATTEMPTS} of ${MAX_ATTEMPTS}: attempts exhausted`, async () => {
        const res = await verify(wrong);
        await expect(res).toHaveStatus(403);
        await expect(res).toHaveAppCode('1006');
        await expect(res).toNotLeak([code]);
      });

      await test.step('the right code on the exhausted challenge is refused', async () => {
        const res = await verify(code);
        expect(res.ok(), `expected a refusal, got ${res.status()}`).toBe(false);
        expect((await res.json()).data?.accessToken, 'no token after the attempts are used up').toBeUndefined();
        await expect(res).toNotLeak([code]);
      });
    },
  );
});
