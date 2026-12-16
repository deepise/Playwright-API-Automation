/**
 * POST /api/v1/identity/login (BRD 2.8.2).
 * Error envelope: { appCode, httpStatus, httpError, message, data, traceId }.
 * 3 wrong passwords within 15 min lock an account for 30 min, so wrong-password and lockout tests
 * use the DEDICATED LOCKOUT_USERNAME user, never a role user. Validation and Origin negatives use
 * random identifiers, so they never count as failed logins for a real user.
 */
import { test, expect, random, requireEnv, requirement } from '../../fixtures';

const LOGIN = '/api/v1/identity/login';
const BRD = requirement('BRD 2.8.2');
const unknownUser = () => ({ identifier: `nobody-${random.string(10)}@example.test`, password: `Any-${random.string(12)}`, clientDeviceId: `qa-device-${random.string(16)}` });

test.describe('POST /api/v1/identity/login', { tag: '@auth' }, () => {
  test('AUTH-API-001 valid credentials start a LOGIN MFA challenge and issue no token', { tag: ['@positive', '@smoke', '@regression'], annotation: BRD }, async ({ api, user, otp }) => {
    // The OTP mail is read (and discarded) so it cannot be mistaken for the next test's code.
    const { response: res } = await otp.read(() =>
      api.post(LOGIN, { auth: 'none', data: { identifier: user.username, password: user.password, clientDeviceId: user.deviceId } }),
    );
    await expect(res).toHaveStatus(200);
    expect(res.headers()['content-type']).toContain('application/json');
    await expect(res).toRespondWithin(5000);
    const { data } = await res.json();
    expect(data.loginStatus).toBe('IN_PROGRESS');
    expect(data.nextStep).toBe('VERIFY_LOGIN_MFA');
    expect(typeof data.challengeId).toBe('string');
    expect(typeof data.destinationMasked).toBe('string');
    expect(data.resendAvailableAt).toBeDefined();
    expect(data).not.toHaveProperty('accessToken');
    await expect(res).toNotLeak([user.password, user.username]);
  });

  test('AUTH-API-002 unknown identifier gets the generic 401 / 1001 (no account enumeration)', { tag: ['@negative', '@regression', '@security'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(LOGIN, { auth: 'none', data: { ...unknownUser(), password: `Wrong-${random.string(12)}` } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1001');
    const body = await res.json();
    expect(body.httpStatus).toBe(401);
    expect(body.data?.challengeId).toBeUndefined();
    await expect(res).toNotLeak();
  });

  test(
    'AUTH-API-003 wrong password for an existing user is refused with the generic 1001 (or 423 / 1113 once that attempt reaches the lock limit)',
    {
      tag: ['@negative', '@regression', '@security'],
      annotation: [
        ...BRD,
        { type: 'notes', description: 'Uses the dedicated lockout user. The failed attempt that reaches the limit, and every attempt while locked, answers 423 / 1113; any earlier one 401 / 1001. Both are correct here.' },
      ],
    },
    async ({ api }) => {
      const { LOCKOUT_USERNAME } = requireEnv('LOCKOUT_USERNAME');
      const res = await api.post(LOGIN, { auth: 'none', data: { identifier: LOCKOUT_USERNAME, password: `Wrong-${random.string(12)}`, clientDeviceId: 'qa-lockout-device-0001' } });
      await expect(res).toHaveStatus([401, 423]);
      await expect(res).toHaveAppCode(['1001', '1113']);
      expect((await res.json()).data?.challengeId).toBeUndefined();
      await expect(res).toNotLeak();
    },
  );

  test.describe('validation errors are 400 / 0001', () => {
    test('AUTH-API-004 missing identifier', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
      const { identifier: _omit, ...data } = unknownUser();
      const res = await api.post(LOGIN, { auth: 'none', data });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });

    test('AUTH-API-005 missing password', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
      const { password: _omit, ...data } = unknownUser();
      const res = await api.post(LOGIN, { auth: 'none', data });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });

    test('AUTH-API-006 missing clientDeviceId', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
      const { clientDeviceId: _omit, ...data } = unknownUser();
      const res = await api.post(LOGIN, { auth: 'none', data });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });

    test('AUTH-API-007 clientDeviceId shorter than 16 characters', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
      const res = await api.post(LOGIN, { auth: 'none', data: { ...unknownUser(), clientDeviceId: random.string(15) } });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });

    test('AUTH-API-008 empty JSON body', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
      const res = await api.post(LOGIN, { auth: 'none', data: {} });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });

    test('AUTH-API-009 a body that is not valid JSON', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
      const res = await api.post(LOGIN, { auth: 'none', data: '{"identifier": "x@example.test", "password": ', contentType: 'application/json' });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak(['SyntaxError']);
    });

    test('AUTH-API-010 wrong field types', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
      const res = await api.post(LOGIN, { auth: 'none', data: { identifier: 12345, password: ['x'], clientDeviceId: true } });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    });

    test(
      'AUTH-API-011 identifier longer than 320 characters',
      { tag: ['@negative', '@regression'], annotation: [{ type: 'notes', description: 'Contract-only: maxLength 320 comes from the spec; the BRD does not state it.' }] },
      async ({ api }) => {
        const res = await api.post(LOGIN, { auth: 'none', data: { ...unknownUser(), identifier: random.string(321) } });
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      },
    );
  });

  test('AUTH-API-012 login without a trusted Origin header is refused (403 / 0005)', { tag: ['@negative', '@regression', '@security'], annotation: BRD }, async ({ api }) => {
    await test.step('no Origin', async () => {
      const res = await api.post(LOGIN, { auth: 'none', omitHeaders: ['Origin'], data: unknownUser() });
      await expect(res).toHaveStatus(403);
      await expect(res).toHaveAppCode('0005');
      await expect(res).toNotLeak();
    });
    await test.step('untrusted Origin', async () => {
      const res = await api.post(LOGIN, { auth: 'none', headers: { Origin: `https://untrusted-${random.string(8)}.example.test` }, data: unknownUser() });
      await expect(res).toHaveStatus(403);
      await expect(res).toHaveAppCode('0005');
      await expect(res).toNotLeak();
    });
  });

  test('AUTH-API-013 SQL-injection-style identifier is refused generically without leaking internals', { tag: ['@negative', '@regression', '@security'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(LOGIN, { auth: 'none', data: { identifier: "' OR '1'='1' --", password: "' OR '1'='1' --", clientDeviceId: `qa-device-${random.string(16)}` } });
    await expect(res).toHaveStatus([400, 401]);
    await expect(res).toHaveAppCode(['0001', '1001']);
    await expect(res).toNotLeak(['SQL', 'syntax error', 'postgres', 'ORA-']);
  });

  test(
    'AUTH-API-014 3 wrong passwords lock the account (423 / 1113), and the right password is refused while it is locked',
    {
      tag: ['@negative', '@regression', '@security', '@destructive'],
      annotation: [
        ...BRD,
        { type: 'notes', description: 'Locks LOCKOUT_USERNAME for 30 minutes (3 wrong passwords within 15 minutes). Use a throwaway user, never a role user. Re-runs within 30 minutes also pass: every attempt while locked answers 423 / 1113.' },
      ],
    },
    async ({ api }) => {
      const { LOCKOUT_USERNAME, LOCKOUT_PASSWORD } = requireEnv('LOCKOUT_USERNAME', 'LOCKOUT_PASSWORD');
      const wrong = () => api.post(LOGIN, { auth: 'none', data: { identifier: LOCKOUT_USERNAME, password: `Wrong-${random.string(12)}`, clientDeviceId: 'qa-lockout-device-0001' } });

      for (const attempt of [1, 2]) {
        const res = await wrong();
        await expect(res, `wrong password ${attempt}/3`).toHaveStatus([401, 423]);
      }
      const third = await wrong();
      await expect(third).toHaveStatus(423);
      await expect(third).toHaveAppCode('1113');
      const locked = (await third.json()).data?.[0];
      expect(locked?.lockedUntil).toBeDefined();
      expect(typeof locked?.retryAfterSeconds).toBe('number');
      expect(third.headers()['retry-after']).toMatch(/^\d+/);
      await expect(third).toNotLeak();

      const right = await api.post(LOGIN, { auth: 'none', data: { identifier: LOCKOUT_USERNAME, password: LOCKOUT_PASSWORD, clientDeviceId: 'qa-lockout-device-0001' } });
      await expect(right).toHaveStatus(423);
      await expect(right).toHaveAppCode('1113');
      expect((await right.json()).data?.challengeId).toBeUndefined();
      await expect(right).toNotLeak([LOCKOUT_PASSWORD]);
    },
  );
});
