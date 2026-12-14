import { randomUUID } from 'node:crypto';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { EnvironmentConfig } from '../../../config';
import type { AuthMode, TokenProvider } from '../auth/token-provider';
import { log } from '../logger';
import { ApiResponse, type ContractCheck } from './api-response';
import type { HttpMethod, RequestOptions } from './types';

/** Implemented by src/contracts/contract-validator.ts; injected so the HTTP layer has no spec dependency. */
export interface ResponseContractValidator {
  check(method: HttpMethod, pathTemplate: string, status: number, body: unknown): ContractCheck;
}

/** Hook used by reporting (Allure attachments) – see src/fixtures. */
export type ExchangeListener = (res: ApiResponse) => void | Promise<void>;

const IDEMPOTENT: ReadonlySet<HttpMethod> = new Set(['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE']);
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

export interface BaseClientDeps {
  request: APIRequestContext;
  env: EnvironmentConfig;
  tokens: TokenProvider;
  validator?: ResponseContractValidator;
  onExchange?: ExchangeListener;
}

/**
 * Every domain client extends this. Responsibilities:
 *  - base URL + path-param interpolation (keeps the OpenAPI path template for traceability)
 *  - auth header injection (client credentials / user persona / raw / none)
 *  - correlation-id + idempotency-key headers
 *  - SAFE retries: only idempotent methods, or non-idempotent ones carrying an Idempotency-Key.
 *    A POST/PATCH without a key is NEVER retried – a retry could duplicate a payment, order, booking…
 *  - one 401 re-auth attempt (token revoked/expired server-side)
 *  - buffered, PII-masked logging and response contract validation
 */
export abstract class BaseApiClient {
  /** Override per client if it differs from env.auth.default (e.g. a public catalogue API: { kind: 'none' }). */
  protected readonly defaultAuth?: AuthMode;

  constructor(protected readonly deps: BaseClientDeps) {}

  protected get<T = unknown>(path: string, o: Omit<RequestOptions, 'method' | 'path' | 'body'> = {}) {
    return this.send<T>({ ...o, method: 'GET', path });
  }
  protected post<T = unknown>(path: string, body?: unknown, o: Omit<RequestOptions, 'method' | 'path' | 'body'> = {}) {
    return this.send<T>({ ...o, method: 'POST', path, body });
  }
  protected put<T = unknown>(path: string, body?: unknown, o: Omit<RequestOptions, 'method' | 'path' | 'body'> = {}) {
    return this.send<T>({ ...o, method: 'PUT', path, body });
  }
  protected patch<T = unknown>(path: string, body?: unknown, o: Omit<RequestOptions, 'method' | 'path' | 'body'> = {}) {
    return this.send<T>({ ...o, method: 'PATCH', path, body });
  }
  protected delete<T = unknown>(path: string, o: Omit<RequestOptions, 'method' | 'path' | 'body'> = {}) {
    return this.send<T>({ ...o, method: 'DELETE', path });
  }

  /** Public escape hatch for negative tests (unknown paths, wrong methods, malformed bodies). */
  async raw<T = unknown>(opts: RequestOptions): Promise<ApiResponse<T>> {
    return this.send<T>(opts);
  }

  protected async send<T>(opts: RequestOptions): Promise<ApiResponse<T>> {
    const { env, request, tokens } = this.deps;
    const auth: AuthMode = opts.auth ?? this.defaultAuth ?? { kind: env.auth.default } as AuthMode;
    const url = env.baseUrl.replace(/\/$/, '') + interpolate(opts.path, opts.pathParams);
    const correlationId = randomUUID();
    const idempotencyKey = opts.idempotencyKey === 'auto' ? randomUUID() : opts.idempotencyKey;

    const canRetry = IDEMPOTENT.has(opts.method) || Boolean(idempotencyKey);
    const maxRetries = canRetry ? (opts.retries ?? env.http.maxRetries) : 0;

    let attempt = 0;
    let reauthed = false;
    const started = Date.now();

    for (;;) {
      attempt++;
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Correlation-Id': correlationId,
        ...env.http.extraHeaders,
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        ...(await tokens.header(auth)),
        ...opts.headers,
      };

      let pwRes: APIResponse | undefined;
      let networkError: unknown;
      try {
        pwRes = await request.fetch(url, {
          method: opts.method,
          headers,
          params: clean(opts.query),
          data: opts.body,
          timeout: opts.timeoutMs ?? env.http.timeoutMs,
          failOnStatusCode: false,
          maxRedirects: 0,
        });
      } catch (e) {
        networkError = e;
      }

      // One-shot re-auth on 401 for token-based auth (not for raw/none: those are deliberate).
      if (pwRes?.status() === 401 && !reauthed && (auth.kind === 'client' || auth.kind === 'user')) {
        reauthed = true;
        tokens.invalidate(auth);
        log.debug('401 received – refreshing token and retrying once', { correlationId });
        continue;
      }

      const retryable = networkError !== undefined || (pwRes && RETRYABLE_STATUS.has(pwRes.status()));
      if (retryable && attempt <= maxRetries) {
        const retryAfter = Number(pwRes?.headers()['retry-after']);
        const delay = Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : env.http.retryBaseDelayMs * 2 ** (attempt - 1) + Math.floor(Math.random() * 100);
        log.info('retrying request', { method: opts.method, path: opts.path, attempt, delay, status: pwRes?.status() });
        await sleep(delay);
        continue;
      }

      if (!pwRes) {
        // Ambiguous outcome for a non-idempotent call: surface it explicitly; flows decide how to resolve.
        throw new AmbiguousOutcomeError(opts.method, opts.path, correlationId, idempotencyKey, networkError);
      }

      const rawText = await pwRes.text();
      const body = parseBody(rawText, pwRes.headers()['content-type']);
      const res = new ApiResponse<T>(
        { method: opts.method, url, pathTemplate: opts.path, headers, body: opts.body, correlationId, idempotencyKey },
        pwRes.status(),
        pwRes.headers(),
        body as T,
        rawText,
        Date.now() - started,
        attempt,
      );

      if (this.deps.validator && !opts.skipSchemaValidation) {
        res.contract = this.deps.validator.check(opts.method, opts.path, res.status, body);
      }

      log.info(res.toString());
      log.trace('exchange', { request: { headers, body: opts.body }, response: { headers: res.headers, body } });
      await this.deps.onExchange?.(res as ApiResponse);
      return res;
    }
  }
}

/** Thrown when a non-retryable request got no response – the server MAY have applied it. */
export class AmbiguousOutcomeError extends Error {
  constructor(
    readonly method: HttpMethod,
    readonly path: string,
    readonly correlationId: string,
    readonly idempotencyKey: string | undefined,
    override readonly cause: unknown,
  ) {
    super(`Ambiguous outcome for ${method} ${path} (corr=${correlationId}, idem=${idempotencyKey ?? 'none'}): ${String(cause)}`);
    this.name = 'AmbiguousOutcomeError';
  }
}

function interpolate(path: string, params?: Record<string, string | number>): string {
  return path.replace(/\{([^}]+)\}/g, (_, k: string) => {
    const v = params?.[k];
    if (v === undefined) throw new Error(`Missing path param "${k}" for ${path}`);
    return encodeURIComponent(String(v));
  });
}

function clean(q?: Record<string, string | number | boolean | undefined>) {
  if (!q) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(q)) if (v !== undefined) out[k] = v;
  return out;
}

function parseBody(text: string, contentType = ''): unknown {
  if (!text) return undefined;
  if (contentType.includes('json')) {
    try { return JSON.parse(text); } catch { return text; }
  }
  return text;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
