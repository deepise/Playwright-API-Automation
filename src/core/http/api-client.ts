/**
 * The HTTP client every test uses (via the `api` fixture). Per request it:
 *  - builds the URL from BASE_API_URL, the path ({name} filled from pathParams) and query params;
 *  - sends the profile's defaultHeaders (e.g. Origin), then the request's own headers, minus omitHeaders;
 *  - authenticates as the test's role:
 *      'auto'    (default) session token, or the fresh/recent-MFA token when the endpoint is in
 *                the profile's sensitiveEndpoints
 *      'session' | 'fresh'  force one
 *      'none'    no token        'invalid'  a random token        { token }  this exact token
 *    Tokens come from the session manager (cached per role; logs in only when needed);
 *  - retries once when the session is no longer valid (profile auth.session.expiredWhen, e.g.
 *    401 / 1020: log in again) or the recent-MFA proof is stale (auth.freshToken.staleWhen, e.g.
 *    403 / 2009: step-up again). retry: false turns it off;
 *  - records every request/response, masked, for the test's steps.json attachment;
 *  - a successful request to one of the profile's otpTriggers that no otp.read() is waiting for is
 *    recorded as a pending OTP mail, so the next OTP flow sets that mail aside.
 * Generic: everything app-specific comes from the profile.
 */
import { randomBytes } from 'node:crypto';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { endpointMatches, isSensitiveEndpoint, type LoadedProfile } from '../config/app-profile';
import type { RoleDef } from '../config/app-profile.schema';
import { explicitOtpCapture, recordPendingOtpMail } from '../auth/otp';
import type { Secrets } from './secrets';
import { getLogger, logBody } from '../log/logger';

const log = getLogger('ApiClient');

export type TokenKind = 'session' | 'fresh';

/** Tokens are per role: each role logs in with its own user. */
export interface TokenProvider {
  getToken(kind: TokenKind, role: string): Promise<string>;
  /** Drop a token the API rejected. With `rejected`, only drops it if it is still the cached one. */
  invalidate(kind: TokenKind, role: string, rejected?: string): void;
}

export type AuthMode = 'auto' | 'session' | 'fresh' | 'none' | 'invalid' | { token: string };
type QueryValue = string | number | boolean | null | undefined | Array<string | number | boolean>;
type FetchOptions = NonNullable<Parameters<APIRequestContext['fetch']>[1]>;

export interface RequestOptions {
  /** Default: the client's default ('auto' in tests). */
  auth?: AuthMode;
  /** Body. Objects are sent as JSON; a string is sent as-is (e.g. malformed JSON on purpose). */
  data?: unknown;
  form?: Record<string, string | number | boolean>;
  multipart?: FetchOptions['multipart'];
  /** Query string. Arrays repeat the key. */
  params?: Record<string, QueryValue>;
  /** Values for {name} placeholders in the path. */
  pathParams?: Record<string, string | number>;
  headers?: Record<string, string>;
  /** Drop these default headers (e.g. ['Origin']). */
  omitHeaders?: string[];
  /** Content-Type for `data`. Default application/json. */
  contentType?: string;
  timeout?: number;
  /** Retry once after 401 (re-login) or a stale recent-MFA answer. Default true. */
  retry?: boolean;
  /** Name shown in steps.json. Default: "METHOD path". */
  label?: string;
}

export interface StepLog {
  label: string;
  attempt?: string;
  request?: { method: string; url: string; headers: Record<string, string>; body?: unknown };
  response?: { status: number; timeMs: number; headers: Record<string, string>; body: unknown };
  note?: string;
}

export interface ApiClientOptions {
  request: APIRequestContext;
  baseUrl: string;
  profile: LoadedProfile;
  role: RoleDef;
  tokens: TokenProvider;
  secrets: Secrets;
  defaultAuth?: AuthMode;
  onLog?: (l: StepLog) => void;
  /** Called before a request that needs the role's login; may skip the test (role not configured). */
  onNeedsLogin?: () => void;
  /** The role's email, to filter a shared OTP mailbox. */
  recipient?: () => string | undefined;
}

/** Request facts kept per response, for the custom matchers' messages. */
export interface ResponseInfo {
  method: string;
  url: string;
  label: string;
  timeMs: number;
}
const infos = new WeakMap<APIResponse, ResponseInfo>();
export const responseInfo = (r: APIResponse) => infos.get(r);

const MAX_LOG_BODY = 20_000;

export class ApiClient {
  constructor(private readonly o: ApiClientOptions) {}

  /** Same client, different default auth (e.g. api.as('none') for anonymous calls). */
  as(defaultAuth: AuthMode): ApiClient {
    return new ApiClient({ ...this.o, defaultAuth });
  }

  get role(): RoleDef {
    return this.o.role;
  }

  get = (path: string, opts?: RequestOptions) => this.fetch('GET', path, opts);
  post = (path: string, opts?: RequestOptions) => this.fetch('POST', path, opts);
  put = (path: string, opts?: RequestOptions) => this.fetch('PUT', path, opts);
  patch = (path: string, opts?: RequestOptions) => this.fetch('PATCH', path, opts);
  delete = (path: string, opts?: RequestOptions) => this.fetch('DELETE', path, opts);
  head = (path: string, opts?: RequestOptions) => this.fetch('HEAD', path, opts);

  async fetch(method: string, path: string, opts: RequestOptions = {}): Promise<APIResponse> {
    const M = method.toUpperCase();
    const concretePath = fillPath(path, opts.pathParams);
    const endpoints = [`${M} ${path}`, `${M} ${concretePath}`];
    const mode = this.resolveMode(opts.auth ?? this.o.defaultAuth ?? 'auto', endpoints);
    const url = this.buildUrl(concretePath, opts.params);
    const label = opts.label ?? `${M} ${path}`;
    const fresh = this.o.profile.auth.freshToken;
    if (mode === 'session' || mode === 'fresh') this.o.onNeedsLogin?.();

    let usedToken: string | undefined;
    const send = async (attempt: string): Promise<{ res: APIResponse; text: string }> => {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        ...resolveEnvTemplates(this.o.profile.defaultHeaders),
        ...(opts.headers ?? {}),
      };
      const auth = await this.authHeaders(mode);
      usedToken = auth.token;
      Object.assign(headers, auth.headers);
      const omit = new Set((opts.omitHeaders ?? []).map((h) => h.toLowerCase()));
      for (const k of Object.keys(headers)) if (omit.has(k.toLowerCase())) delete headers[k];

      const fo: FetchOptions = { method: M, headers, failOnStatusCode: false, maxRedirects: 0, timeout: opts.timeout ?? 30_000 };
      let loggedBody: unknown;
      if (opts.form) {
        fo.form = opts.form;
        loggedBody = opts.form;
      } else if (opts.multipart) {
        fo.multipart = opts.multipart;
        loggedBody = '(multipart)';
      } else if (opts.data !== undefined) {
        headers['Content-Type'] = opts.contentType ?? 'application/json';
        fo.data = typeof opts.data === 'string' ? opts.data : JSON.stringify(opts.data);
        loggedBody = opts.data;
      }

      const maskedUrl = this.o.secrets.mask(url);
      const who = `[role ${this.o.role.key}, auth ${typeof mode === 'string' ? mode : 'token'}${attempt === '1' ? '' : `, attempt ${attempt}`}]`;
      const maskedReqBody = loggedBody === undefined ? undefined : this.o.secrets.maskBody(loggedBody);
      log.debug(`--> ${M} ${maskedUrl} ${who}\n  headers: ${JSON.stringify(maskHeaders(headers, this.o.secrets))}\n  body: ${logBody(maskedReqBody)}`);
      const started = Date.now();
      let res: APIResponse;
      try {
        res = await this.o.request.fetch(url, fo);
      } catch (e) {
        log.error(`${M} ${maskedUrl} ${who} failed after ${Date.now() - started} ms: ${this.o.secrets.mask((e as Error).message)}`);
        throw e;
      }
      const timeMs = Date.now() - started;
      const text = await res.text().catch(() => '');
      infos.set(res, { method: M, url: maskedUrl, label, timeMs });
      const maskedResBody = text ? this.o.secrets.maskBody(text.slice(0, MAX_LOG_BODY)) : '';
      const line = `${M} ${maskedUrl} -> ${res.status()} (${timeMs} ms) ${who}`;
      if (res.status() >= 500) log.warn(line);
      else log.info(line);
      log.debug(`<-- ${res.status()} ${label}\n  body: ${logBody(maskedResBody)}`);
      this.o.onLog?.({
        label,
        attempt,
        request: { method: M, url: maskedUrl, headers: maskHeaders(headers, this.o.secrets), body: maskedReqBody },
        response: { status: res.status(), timeMs, headers: res.headers(), body: maskedResBody },
      });
      return { res, text };
    };

    const sentAt = Date.now();
    let { res, text } = await send('1');
    const retry = opts.retry !== false;
    const expired = this.o.profile.auth.session.expiredWhen;
    if (
      retry &&
      (mode === 'session' || mode === 'fresh') &&
      res.status() === expired.status &&
      (!expired.bodyContains || text.includes(expired.bodyContains))
    ) {
      // Cached token revoked or expired server-side: log in again, once.
      // In session-mfa mode the "fresh" credential IS the session token, so a 401 means the session is gone.
      const kind: TokenKind = mode === 'fresh' && fresh?.mode === 'session-mfa' ? 'session' : mode;
      log.warn(`${label}: session no longer valid (${res.status()}) for role ${this.o.role.key}, logging in again and retrying once`);
      this.o.tokens.invalidate(kind, this.o.role.key, usedToken);
      ({ res, text } = await send('2 (logged in again after 401)'));
    } else if (
      retry &&
      mode === 'fresh' &&
      fresh?.staleWhen &&
      res.status() === fresh.staleWhen.status &&
      (!fresh.staleWhen.bodyContains || text.includes(fresh.staleWhen.bodyContains))
    ) {
      // The server says the recent-auth proof is too old: get a new one (step-up), retry once.
      log.warn(`${label}: recent MFA is stale (${res.status()}) for role ${this.o.role.key}, renewing step-up and retrying once`);
      this.o.tokens.invalidate('fresh', this.o.role.key, usedToken);
      ({ res, text } = await send('2 (step-up renewed after stale answer)'));
    }

    // An OTP mail was triggered that nobody is reading: make the next OTP flow set it aside.
    const ok = res.status() >= 200 && res.status() < 300;
    if (ok && !explicitOtpCapture.active() && this.o.profile.auth.otpTriggers.some((p) => endpoints.some((e) => endpointMatches(e, p)))) {
      log.info(`${label}: triggered an OTP mail nobody reads; recorded as pending so the next OTP flow sets it aside`);
      await recordPendingOtpMail(label, sentAt, this.o.recipient?.());
    }
    return res;
  }

  private resolveMode(mode: AuthMode, endpoints: string[]): AuthMode {
    if (mode !== 'auto') return mode;
    if (!this.o.profile.auth.freshToken) return 'session';
    return endpoints.some((e) => isSensitiveEndpoint(e, this.o.profile)) ? 'fresh' : 'session';
  }

  private buildUrl(path: string, params?: Record<string, QueryValue>): string {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params ?? {})) {
      if (v === undefined || v === null) continue;
      for (const item of Array.isArray(v) ? v : [v]) qs.append(k, String(item));
    }
    const s = qs.toString();
    const base = this.o.baseUrl.replace(/\/+$/, '');
    return `${base}${path.startsWith('/') ? '' : '/'}${path}${s ? `?${s}` : ''}`;
  }

  private async authHeaders(mode: AuthMode): Promise<{ headers: Record<string, string>; token?: string }> {
    const { tokenHeader, freshToken } = this.o.profile.auth;
    const header = (h: { name: string; format: string }, token: string) => {
      this.o.secrets.add(token);
      return { [h.name]: h.format.split('{{token}}').join(token) };
    };
    if (mode === 'none' || mode === 'auto') return { headers: {} };
    if (mode === 'invalid') return { headers: header(tokenHeader, `invalid-${randomBytes(24).toString('base64url')}`) };
    if (typeof mode === 'object') return { headers: header(tokenHeader, mode.token) };
    const role = this.o.role.key;
    if (mode === 'session') {
      const token = await this.o.tokens.getToken('session', role);
      return { headers: header(tokenHeader, token), token };
    }
    if (!freshToken) throw new Error('auth "fresh" used but the app profile defines no auth.freshToken');
    const token = await this.o.tokens.getToken('fresh', role);
    const headers = header(freshToken.header ?? tokenHeader, token);
    if (freshToken.alsoSendSession) Object.assign(headers, header(tokenHeader, await this.o.tokens.getToken('session', role)));
    return { headers, token };
  }
}

function fillPath(path: string, params?: Record<string, string | number>): string {
  return path.replace(/\{([^}]+)\}/g, (_m, k: string) => {
    if (!params || !(k in params)) throw new Error(`pathParams.${k} is missing for ${path}`);
    return encodeURIComponent(String(params[k]));
  });
}

/** "{{env.NAME}}" in profile values (e.g. defaultHeaders.Origin) -> the env var's value. */
export function resolveEnvTemplates(rec: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(rec).map(([k, v]) => [
      k,
      v.replace(/\{\{\s*env\.([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g, (_m, name: string) => {
        const val = process.env[name];
        if (val === undefined || val === '') throw new Error(`${name} is not set in .env (used by the app profile's defaultHeaders.${k})`);
        return val;
      }),
    ]),
  );
}

function maskHeaders(h: Record<string, string>, secrets: Secrets): Record<string, string> {
  return Object.fromEntries(Object.entries(h).map(([k, v]) => [k, /authorization|cookie|token|api-key/i.test(k) ? '***' : secrets.mask(v)]));
}
