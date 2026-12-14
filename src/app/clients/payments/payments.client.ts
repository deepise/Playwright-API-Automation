import type { AuthMode } from '../../../core/auth/token-provider';
import { BaseApiClient } from '../../../core/http/base-api-client';

/** EXAMPLE – align with the spec via /sync-clients. See accounts.client.ts for conventions. */
export interface TransferRequest {
  sourceAccountId: string;
  destinationAccountId: string;
  amount: string | number;
  currency: string;
  reference: string;
}

export interface Transfer {
  transferId: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED';
  amount: string | number;
  currency: string;
  failureReason?: string;
}

export class PaymentsClient extends BaseApiClient {
  /** Idempotency key is REQUIRED for transfers – pass your own to test replay behaviour. */
  createTransfer(body: TransferRequest, o: { idempotencyKey: string; auth?: AuthMode }) {
    return this.post<Transfer>('/transfers', body, { idempotencyKey: o.idempotencyKey, auth: o.auth });
  }

  getTransfer(transferId: string, o: { auth?: AuthMode } = {}) {
    return this.get<Transfer>('/transfers/{transferId}', { pathParams: { transferId }, auth: o.auth });
  }

  /** Used by flows to resolve ambiguous outcomes (did the transfer post?). */
  findTransferByIdempotencyKey(idempotencyKey: string) {
    return this.get<{ items: Transfer[] }>('/transfers', { query: { idempotencyKey } });
  }

  reverseTransfer(transferId: string, body: { reason: string }) {
    return this.post<Transfer>('/transfers/{transferId}/reversal', body, { pathParams: { transferId }, idempotencyKey: `rev-${transferId}` });
  }
}
