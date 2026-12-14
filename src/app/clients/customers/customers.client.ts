import type { AuthMode } from '../../../core/auth/token-provider';
import { BaseApiClient } from '../../../core/http/base-api-client';
import type { CustomerDraft } from '../../../packs/banking/factories';

/** EXAMPLE – align with the spec via /sync-clients. See accounts.client.ts for conventions. */
export interface Customer extends CustomerDraft { customerId: string; kycStatus: 'PENDING' | 'APPROVED' | 'REJECTED' }

export class CustomersClient extends BaseApiClient {
  createCustomer(body: CustomerDraft) {
    return this.post<Customer>('/customers', body, { idempotencyKey: 'auto' });
  }

  getCustomer(customerId: string) {
    return this.get<Customer>('/customers/{customerId}', { pathParams: { customerId } });
  }

  deleteCustomer(customerId: string) {
    return this.delete<void>('/customers/{customerId}', { pathParams: { customerId } });
  }
}
