import type { BaseClientDeps } from '../../core/http/base-api-client';
import { ExampleClient } from './_example/example.client';
import { AccountsClient } from './accounts/accounts.client';
import { CustomersClient } from './customers/customers.client';
import { PaymentsClient } from './payments/payments.client';

/**
 * APP LAYER – the API clients of the application under test (currently: banking platform).
 * Register every domain client here; Claude Code updates this file via /sync-clients.
 * `example` is the neutral client the generic templates compile against – keep it.
 */
export function createApi(deps: BaseClientDeps) {
  return {
    example: new ExampleClient(deps),
    accounts: new AccountsClient(deps),
    customers: new CustomersClient(deps),
    payments: new PaymentsClient(deps),
  };
}

export type Api = ReturnType<typeof createApi>;
export * from './_example/example.client';
export * from './accounts/accounts.client';
export * from './customers/customers.client';
export * from './payments/payments.client';
