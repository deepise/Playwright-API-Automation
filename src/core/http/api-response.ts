import type { HttpMethod } from './types';

/**
 * Immutable, fully-buffered response. Tests never touch Playwright's
 * APIResponse directly – this keeps assertions sync and attachable to reports.
 */
export interface ContractCheck {
  /** false when the spec has no schema for this method/path/status (itself a drift signal). */
  checked: boolean;
  valid: boolean;
  errors: string[];
  /** 'documented' if the status code is declared in the spec for this operation. */
  statusDocumented: boolean;
}

export class ApiResponse<TBody = unknown> {
  /** Populated by BaseApiClient when a ContractValidator is attached. */
  contract?: ContractCheck;

  constructor(
    readonly request: {
      method: HttpMethod;
      url: string;
      /** OpenAPI path template, e.g. /accounts/{accountId} – used for schema lookup. */
      pathTemplate: string;
      headers: Record<string, string>;
      body?: unknown;
      correlationId: string;
      idempotencyKey?: string;
    },
    readonly status: number,
    readonly headers: Record<string, string>,
    readonly body: TBody,
    readonly rawText: string,
    readonly durationMs: number,
    readonly attempts: number,
  ) {}

  get ok(): boolean { return this.status >= 200 && this.status < 300; }

  /** Narrow the body type after you've asserted the status. */
  as<T>(): ApiResponse<T> { return this as unknown as ApiResponse<T>; }

  toString(): string {
    return `${this.request.method} ${this.request.pathTemplate} -> ${this.status} (${this.durationMs}ms, corr=${this.request.correlationId})`;
  }
}
