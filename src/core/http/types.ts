import type { AuthMode } from '../auth/token-provider';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export interface RequestOptions {
  method: HttpMethod;
  /** OpenAPI path template, e.g. '/accounts/{accountId}/transactions'. */
  path: string;
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  /** Defaults to the client's default auth (usually client credentials). */
  auth?: AuthMode;
  /**
   * Money-moving POSTs must carry an idempotency key. `'auto'` generates one.
   * Requests WITH an idempotency key are safe to retry; POST/PATCH without one are never retried.
   */
  idempotencyKey?: string | 'auto';
  /** Override retry count for this call (0 disables). */
  retries?: number;
  timeoutMs?: number;
  /** Skip automatic OpenAPI response validation (use only for deliberately malformed-request tests). */
  skipSchemaValidation?: boolean;
}
