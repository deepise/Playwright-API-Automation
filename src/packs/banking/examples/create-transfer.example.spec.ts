/* ════════════════════════════════════════════════════════════════════════════════════════════
 * BANKING PACK — REFERENCE EXAMPLE of the endpoint template (POST /transfers)
 * ════════════════════════════════════════════════════════════════════════════════════════════
 * Copy to:   tests/api/<domain>/<operation-id-in-kebab-case>.spec.ts
 *            e.g. createTransfer → tests/api/payments/create-transfer.spec.ts
 * One file per OpenAPI operation. Keep the section order below; delete sections that genuinely
 * don't apply and leave a one-line comment saying why (e.g. "// boundary: no constrained inputs").
 *
 * RULES (enforced by `npm run trace:check`):
 *  • import test/expect ONLY from '@fixtures/index'
 *  • every test: literal title "[REQ-ID] METHOD /path › <type> › <behaviour>" + trace({...}) with
 *    literal values (the static scanner can't resolve variables)
 *  • req IDs must exist in requirements/<module>/*.requirements.json; endpoint keys must exist in
 *    contracts/endpoint-index.json
 *  • a variant with no BRD requirement uses the endpoint's generic contract requirement
 *    (see CONVENTIONS.md › "Contract-only requirements")
 *  • every created entity → cleanup.add(...) on the very next line
 *  • never assert on volatile values (timestamps, generated IDs) except format
 *
 * FILL markers show what Claude Code replaces. The worked example uses POST /transfers.
 * ════════════════════════════════════════════════════════════════════════════════════════════ */
import { randomUUID } from 'node:crypto';
import { test, expect, trace } from '@fixtures/index';
import { format, money } from '../money';
import { stringBoundaries } from '../../../data/factories';
import type { TransferRequest } from '../../../app/clients';

// FILL: a valid request built from the endpoint's request schema (required fields + realistic values)
function validBody(overrides: Partial<TransferRequest> = {}): TransferRequest {
  return {
    sourceAccountId: 'FILL-from-seeded-pool-or-setup',
    destinationAccountId: 'FILL',
    amount: format(money('100.00', 'INR')),
    currency: 'INR',
    reference: 'ATF test transfer',
    ...overrides,
  };
}

test.describe('POST /transfers', () => {           // FILL: endpoint key

  // ─── POSITIVE ──────────────────────────────────────────────────────────────────────────────
  // One test per distinct business outcome in the BRD (not per field).
  test('[BRD-PAY-001] POST /transfers › positive › moves funds between own accounts', trace({
    req: 'BRD-PAY-001', endpoint: 'POST /transfers', type: 'positive', suites: ['smoke', 'regression'], domain: 'payments', modifiers: ['critical', 'destructive'],
  }), async ({ api }) => {
    const res = await api.payments.createTransfer(validBody(), { idempotencyKey: randomUUID() });

    await expect(res).toHaveStatus(201);
    await expect(res).toMatchContract();
    expect(res.as<{ status: string }>().body.status).toMatch(/^(PENDING|COMPLETED)$/);
    // FILL: business assertions from the BRD text (balances, status transitions, echoes of input)
  });

  // ─── NEGATIVE (validation) ─────────────────────────────────────────────────────────────────
  // Table-driven: one row per required field / rule. Expected codes come from the spec's error
  // responses + the BRD; if the BRD doesn't specify a code, assert status + envelope only.
  const invalid: { name: string; body: Partial<TransferRequest> | Record<string, unknown>; status: number; code?: string; field?: string }[] = [
    { name: 'missing amount', body: { amount: undefined }, status: 400, field: 'amount' },              // FILL
    { name: 'zero amount', body: { amount: '0.00' }, status: 422, code: 'INVALID_AMOUNT' },              // FILL
    { name: 'unsupported currency', body: { currency: 'XXX' }, status: 400, field: 'currency' },         // FILL
  ];
  for (const c of invalid) {
    test(`[BRD-PAY-003] POST /transfers › negative › rejects ${c.name}`, trace({
      req: 'BRD-PAY-003', endpoint: 'POST /transfers', type: 'negative', suites: ['regression'], domain: 'payments',
    }), async ({ api }) => {
      const res = await api.payments.createTransfer(validBody(c.body as Partial<TransferRequest>), { idempotencyKey: randomUUID() });
      await expect(res).toBeApiError(c.status, c.code, c.field);
      await expect(res).toMatchContract();
      await expect(res).toNotLeakSensitiveData();
    });
  }

  // ─── BOUNDARY ──────────────────────────────────────────────────────────────────────────────
  // Derived from schema constraints (minLength/maxLength/minimum/maximum/pattern) in the endpoint
  // index. When spec:diff reports constraint.*-changed, regenerate ONLY this section.
  for (const b of stringBoundaries(0, 35)) {               // FILL: from reference.maxLength
    test(`[BRD-PAY-003] POST /transfers › boundary › reference length ${b.label}`, trace({
      req: 'BRD-PAY-003', endpoint: 'POST /transfers', type: 'boundary', suites: ['regression'], domain: 'payments', modifiers: ['destructive'],
    }), async ({ api }) => {
      const res = await api.payments.createTransfer(validBody({ reference: b.value }), { idempotencyKey: randomUUID() });
      if (b.valid) await expect(res).toHaveStatus(201);
      else await expect(res).toBeApiError(400, undefined, 'reference');
    });
  }

  // ─── SCHEMA ────────────────────────────────────────────────────────────────────────────────
  // Every DOCUMENTED status must be reachable by at least one test and match its schema.
  // toMatchContract() in other tests covers bodies; this test pins undocumented-status drift.
  test('[BRD-PAY-001] POST /transfers › schema › success body matches OpenAPI contract', trace({
    req: 'BRD-PAY-001', endpoint: 'POST /transfers', type: 'schema', suites: ['regression'], domain: 'payments', modifiers: ['destructive'],
  }), async ({ api }) => {
    const res = await api.payments.createTransfer(validBody(), { idempotencyKey: randomUUID() });
    await expect(res).toHaveStatus(201);
    await expect(res).toMatchContract();
  });

  // ─── AUTH ──────────────────────────────────────────────────────────────────────────────────
  // Always: no token → 401, invalid/expired token → 401. Plus authorization rules from the BRD
  // (wrong persona / scope → 403, customer can't act on another customer's account → 403/404).
  test('[BRD-PAY-001] POST /transfers › auth › rejects missing token', trace({
    req: 'BRD-PAY-001', endpoint: 'POST /transfers', type: 'auth', suites: ['smoke', 'regression'], domain: 'payments',
  }), async ({ api }) => {
    const res = await api.payments.createTransfer(validBody(), { idempotencyKey: randomUUID(), auth: { kind: 'none' } });
    await expect(res).toHaveStatus(401);
    await expect(res).toNotLeakSensitiveData();
  });

  test('[BRD-PAY-001] POST /transfers › auth › rejects tampered token', trace({
    req: 'BRD-PAY-001', endpoint: 'POST /transfers', type: 'auth', suites: ['regression'], domain: 'payments',
  }), async ({ api }) => {
    const res = await api.payments.createTransfer(validBody(), { idempotencyKey: randomUUID(), auth: { kind: 'raw', token: 'eyJhbGciOiJIUzI1NiJ9.e30.invalid' } });
    await expect(res).toHaveStatus(401);
  });

  test('[BRD-PAY-001] POST /transfers › auth › customer cannot debit an account they do not own', trace({
    req: 'BRD-PAY-001', endpoint: 'POST /transfers', type: 'auth', suites: ['regression'], domain: 'payments', modifiers: ['seeded'],
  }), async ({ api, pool }) => {
    const foreign = pool.lease('account', ['not-owned-by-retail-persona']);   // FILL: trait in seeded pool
    const res = await api.payments.createTransfer(validBody({ sourceAccountId: foreign.id }), {
      idempotencyKey: randomUUID(), auth: { kind: 'user', persona: 'retailCustomer' },
    });
    await expect(res).toHaveStatus([403, 404]);    // 404 if the API hides existence – FILL from BRD
  });

  // ─── IDEMPOTENCY (money-moving / state-creating endpoints only) ─────────────────────────────
  test('[BRD-PAY-002] POST /transfers › idempotency › replay returns the original transfer', trace({
    req: 'BRD-PAY-002', endpoint: 'POST /transfers', type: 'idempotency', suites: ['regression'], domain: 'payments', modifiers: ['critical', 'destructive'],
  }), async ({ api }) => {
    const key = randomUUID();
    const first = await api.payments.createTransfer(validBody(), { idempotencyKey: key });
    const replay = await api.payments.createTransfer(validBody(), { idempotencyKey: key });
    await expect(first).toHaveStatus(201);
    await expect(replay).toHaveStatus([200, 201]);
    expect(replay.as<{ transferId: string }>().body.transferId).toBe(first.as<{ transferId: string }>().body.transferId);

    const conflicting = await api.payments.createTransfer(validBody({ amount: '999.00' }), { idempotencyKey: key });
    await expect(conflicting).toBeApiError(422);   // FILL: 409/422 per BRD – same key, different payload
  });
});
