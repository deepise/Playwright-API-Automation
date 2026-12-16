/**
 * Step-up MFA routes (BRD 2.8.28): POST /api/v1/identity/step-up/mfa/challenge and /verify.
 * Both need a valid session (Bearer); no Origin check. The positive path is AUTH-E2E-002.
 */
import { test, expect, random, requireEnv, requirement } from '../../fixtures';

const CHALLENGE = '/api/v1/identity/step-up/mfa/challenge';
const VERIFY = '/api/v1/identity/step-up/mfa/verify';
const BRD = requirement('BRD 2.8.28');

test.describe('POST /api/v1/identity/step-up/mfa/challenge', { tag: '@auth' }, () => {
  test('AUTH-API-030 requesting a step-up code without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(CHALLENGE, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    expect((await res.json()).data?.challengeId).toBeUndefined();
    await expect(res).toNotLeak();
  });

  test('AUTH-API-031 requesting a step-up code with an invalid token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(CHALLENGE, { auth: 'invalid' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test(
    'AUTH-API-032 requesting a step-up code with an expired access token is refused (401 / 1020)',
    { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 2.8.28', 'BRD 2.8.4') },
    async ({ api }) => {
      const { EXPIRED_SESSION_TOKEN } = requireEnv('EXPIRED_SESSION_TOKEN');
      const res = await api.post(CHALLENGE, { auth: { token: EXPIRED_SESSION_TOKEN } });
      await expect(res).toHaveStatus(401);
      await expect(res).toHaveAppCode('1020');
      await expect(res).toNotLeak();
    },
  );

  test('AUTH-API-033 the challenge route takes no body: any property is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(CHALLENGE, { auth: 'session', data: { channel: 'EMAIL' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/identity/step-up/mfa/verify', { tag: '@auth' }, () => {
  test('AUTH-API-034 a wrong step-up code is refused (401 / 1082) and the session stays valid', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api, otp }) => {
    // Read the real code (and ignore it) so its mail cannot be taken as the next test's code.
    const { response } = await otp.read(() => api.post(CHALLENGE, { auth: 'session' }));
    const challengeId: string = (await response.json()).data.challengeId;

    const res = await api.post(VERIFY, { auth: 'session', data: { challengeId, code: '000000' } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1082');
    expect((await res.json()).data?.mfaVerifiedAt).toBeUndefined();
    await expect(res).toNotLeak();
  });

  test('AUTH-API-035 verifying an unknown step-up challenge is refused (401 / 1085)', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(VERIFY, { auth: 'session', data: { challengeId: random.uuid(), code: '123456' } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1085');
    await expect(res).toNotLeak();
  });

  test('AUTH-API-036 step-up verify with a missing or malformed code is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
    await test.step('no code', async () => {
      const res = await api.post(VERIFY, { auth: 'session', data: { challengeId: random.uuid() } });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });
    await test.step('7-digit code', async () => {
      const res = await api.post(VERIFY, { auth: 'session', data: { challengeId: random.uuid(), code: '1234567' } });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });
  });

  test('AUTH-API-037 step-up verify without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(VERIFY, { auth: 'none', data: { challengeId: random.uuid(), code: '123456' } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
