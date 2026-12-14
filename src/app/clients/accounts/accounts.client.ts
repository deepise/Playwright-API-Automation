import type { AuthMode } from '../../../core/auth/token-provider';
import { BaseApiClient } from '../../../core/http/base-api-client';
import type { AccountDraft } from '../../../packs/banking/factories';

/**
 * EXAMPLE DOMAIN CLIENT – paths/types are placeholders until Claude Code aligns them with
 * contracts/endpoint-index.json (run /sync-clients). Conventions every client follows:
 *  - one class per OpenAPI tag/domain, file: src/clients/<domain>/<domain>.client.ts
 *  - one method per operation, named after operationId (camelCase)
 *  - path passed as the OpenAPI TEMPLATE (e.g. '/accounts/{accountId}') + pathParams,
 *    never a pre-built string – the template is what contract validation and traceability key on
 *  - methods return ApiResponse<T> and NEVER assert; tests decide what's expected
 *  - money-moving or state-creating POSTs pass idempotencyKey
 */
export interface Account {
  accountId: string;
  accountNumber: string;
  customerId: string;
  productCode: string;
  currency: string;
  status: 'PENDING' | 'ACTIVE' | 'FROZEN' | 'CLOSED';
  balance: { available: string; ledger: string };
}

export class AccountsClient extends BaseApiClient {
  createAccount(body: AccountDraft, o: { auth?: AuthMode; idempotencyKey?: string } = {}) {
    return this.post<Account>('/accounts', body, { idempotencyKey: o.idempotencyKey ?? 'auto', auth: o.auth });
  }

  getAccount(accountId: string, o: { auth?: AuthMode } = {}) {
    return this.get<Account>('/accounts/{accountId}', { pathParams: { accountId }, auth: o.auth });
  }

  getBalance(accountId: string, o: { auth?: AuthMode } = {}) {
    return this.get<Account['balance']>('/accounts/{accountId}/balance', { pathParams: { accountId }, auth: o.auth });
  }

  closeAccount(accountId: string, body: { reason: string; transferResidualTo?: string }, o: { auth?: AuthMode } = {}) {
    return this.post<Account>('/accounts/{accountId}/close', body, { pathParams: { accountId }, idempotencyKey: 'auto', auth: o.auth });
  }

  /** Test-environment funding endpoint (typical in dev/sandbox). Replace if yours differs. */
  fundAccount(accountId: string, body: { amount: string | number; currency: string; reference: string }) {
    return this.post<{ transactionId: string }>('/sandbox/accounts/{accountId}/fund', body, { pathParams: { accountId }, idempotencyKey: 'auto' });
  }
}
