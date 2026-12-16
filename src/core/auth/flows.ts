/**
 * Contract for the app's login and step-up flows. Each app writes them in TypeScript in
 * config/apps/<APP_PROFILE>/auth.flows.ts and names them in the profile (auth.session.flow,
 * auth.freshToken.flow). The same functions are used:
 *  - by the session manager, to log a role in (once, then cached) or renew recent MFA;
 *  - by the auth e2e specs (auth.login() / auth.stepUp()), so the flows are tested as tests too.
 * Flows assert with Playwright's expect: a broken login endpoint fails loudly, wherever it runs.
 */
import type { ApiClient } from '../http/api-client';
import type { OtpReader } from './otp-reader';

/** The test user of one role (from <PREFIX>_USERNAME/_PASSWORD/_EMAIL/_DEVICE_ID). */
export interface RoleUser {
  role: string;
  title: string;
  username: string;
  password: string;
  /** Address its OTP mails are sent to (filters a shared mailbox). */
  email?: string;
  /** Stable per role: <PREFIX>_DEVICE_ID, or derived from the role and username. */
  deviceId: string;
}

export interface AuthFlowContext {
  /**
   * Client for the flow's requests, as this role. Login flow: default auth 'none'.
   * Step-up flow: default auth 'session' (the role's current session).
   */
  api: ApiClient;
  user: RoleUser;
  otp: OtpReader;
}

/** Expiry: expiresAt (ISO or epoch) > expiresInSeconds > JWT exp > profile ttl. */
export interface SessionGrant {
  token: string;
  expiresAt?: string | number;
  expiresInSeconds?: number;
}

/** mode 'session-mfa': no token (the session itself becomes "fresh"). mode 'token': the fresh token. */
export interface FreshGrant {
  token?: string;
  expiresAt?: string | number;
  expiresInSeconds?: number;
}

export type LoginFlow = (ctx: AuthFlowContext) => Promise<SessionGrant>;
export type StepUpFlow = (ctx: AuthFlowContext) => Promise<FreshGrant>;
