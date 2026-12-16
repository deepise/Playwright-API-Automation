/**
 * How a role logs in and renews recent MFA on this app. Named in app.profile.ts (auth.session.flow,
 * auth.freshToken.flow) and used:
 *  - by the session manager, whenever a role needs a session (once, then cached) or recent MFA;
 *  - by the auth e2e specs (auth.login() / auth.stepUp()), so these steps are tests too.
 * Every response is asserted: a broken login endpoint fails loudly wherever it runs.
 */
import { expect, type APIResponse } from '@playwright/test';
import type { LoginFlow, StepUpFlow } from '../../../src/core/auth/flows';

export const LOGIN = '/api/v1/identity/login';
export const MFA_VERIFY = '/api/v1/identity/mfa/verify';
export const STEP_UP_CHALLENGE = '/api/v1/identity/step-up/mfa/challenge';
export const STEP_UP_VERIFY = '/api/v1/identity/step-up/mfa/verify';

/** Status check whose failure message shows the response body. */
async function expectStatus(res: APIResponse, status: number, what: string) {
  if (res.status() !== status) {
    const body = (await res.text().catch(() => '')).slice(0, 1500);
    expect(res.status(), `${what}: expected ${status}, got ${res.status()}: ${body}`).toBe(status);
  }
}

/**
 * BRD 2.8.2 / 2.8.4: login -> OTP emailed -> mfa/verify -> access token.
 * Origin comes from the profile's defaultHeaders; clientDeviceId is stable per role.
 */
export const login: LoginFlow = async ({ api, user, otp }) => {
  const { response: loginRes, code } = await otp.read(
    () => api.post(LOGIN, { auth: 'none', data: { identifier: user.username, password: user.password, clientDeviceId: user.deviceId } }),
    { label: `login OTP (as ${user.title})` },
  );
  const challenge = (await loginRes.json()).data;
  expect(challenge.loginStatus).toBe('IN_PROGRESS');
  expect(challenge.mfaRequired).toBe(true);
  expect(challenge.nextStep).toBe('VERIFY_LOGIN_MFA');
  expect(challenge.channel).toBe('EMAIL');
  expect(typeof challenge.challengeId).toBe('string');
  expect(challenge, 'no token before the OTP is verified').not.toHaveProperty('accessToken');
  expect(await loginRes.text()).not.toContain(user.password);

  const verifyRes = await api.post(MFA_VERIFY, { auth: 'none', data: { challengeId: challenge.challengeId, otp: code, clientDeviceId: user.deviceId } });
  await expectStatus(verifyRes, 200, 'verify login MFA');
  const session = (await verifyRes.json()).data;
  expect(session.authenticationStatus).toBe('SUCCESS');
  expect(session.tokenType).toBe('Bearer');
  expect(String(session.accessToken).length).toBeGreaterThanOrEqual(16);
  expect(session.accessTokenExpiresAt).toBeTruthy();
  expect(typeof session.sessionId).toBe('string');
  expect(session.sessionAbsoluteExpiresAt).toBeTruthy();
  // BRD 2.8.1: a user in the forced-password-change state gets 403 / 1043 on every protected call.
  expect(session.mustChangePassword, 'test users must not have to change their password').toBe(false);
  const verifyText = await verifyRes.text();
  expect(verifyText).not.toContain(user.password);
  expect(verifyText, 'the OTP must not be echoed back').not.toContain(code);

  return { token: session.accessToken, expiresAt: session.accessTokenExpiresAt };
};

/**
 * BRD 2.8.28: step-up re-confirms the CURRENT session for sensitive actions (403 / 2009 routes).
 * No new token: the same access token passes sensitive routes for validForSeconds. Needs a NEW code.
 */
export const stepUp: StepUpFlow = async ({ api, user, otp }) => {
  const { response: challengeRes, code } = await otp.read(() => api.post(STEP_UP_CHALLENGE, { auth: 'session' }), { label: `step-up code (as ${user.title})` });
  const challenge = (await challengeRes.json()).data;
  expect(typeof challenge.challengeId).toBe('string');
  expect(challenge.channel).toBe('EMAIL');
  expect(challenge.expiresAt).toBeTruthy();

  const verifyRes = await api.post(STEP_UP_VERIFY, { auth: 'session', data: { challengeId: challenge.challengeId, code } });
  await expectStatus(verifyRes, 200, 'verify step-up code');
  const result = (await verifyRes.json()).data;
  expect(result.mfaVerifiedAt).toBeTruthy();
  expect(typeof result.validForSeconds).toBe('number');
  expect(result.validForSeconds).toBeGreaterThan(0);
  expect(result, 'step-up issues no new token').not.toHaveProperty('accessToken');
  expect(await verifyRes.text(), 'the code must not be echoed back').not.toContain(code);

  return { expiresInSeconds: result.validForSeconds };
};
