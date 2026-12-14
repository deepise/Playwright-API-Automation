/* ════════════════════════════════════════════════════════════════════════════════════════════
 * BANKING PACK — REFERENCE EXAMPLE of the e2e-flow template (account lifecycle)
 * ════════════════════════════════════════════════════════════════════════════════════════════
 * Copy to:   tests/e2e/<flow-name-kebab>.flow.spec.ts
 *            e.g. tests/e2e/account-lifecycle.flow.spec.ts
 *
 * STRUCTURE
 *   1. Context type     – everything steps share (ids, baseline balances). Steps write, later steps read.
 *   2. Setup            – synthetic entities via factories (+ cleanup.add immediately), or seeded leases.
 *   3. Steps            – one per business action. A step that changes money/state MUST have
 *                         compensate(); a POST that can time out SHOULD have resolveOutcome().
 *   4. Invariants       – conservation of money, no orphan holds, status consistency.
 *                         Evaluated after each step, at the end, and after compensation.
 *   5. Variants         – the happy path + at least one INJECTED-FAILURE variant per risky step,
 *                         run with expectFailureAt so the test proves rollback leaves state clean.
 *
 * COMPENSATION ≠ CLEANUP: compensation reverses business effects (reverse a transfer) to prove
 * the system's own rollback works; cleanup (fixture) deletes/closes test data and always runs.
 *
 * Tags: type 'e2e', domain = the domain of the FIRST business action, endpoint = ordered list of
 * every endpoint touched, req = every requirement the flow proves.
 * ════════════════════════════════════════════════════════════════════════════════════════════ */
import { randomUUID } from 'node:crypto';
import { test, expect, trace } from '@fixtures/index';
import { expectConserved } from '../assertions';
import { bankingSettings } from '../settings';
import { Flow } from '../../../flows/flow';
import { accountDraft, customerDraft } from '../factories';
import { fromApi, money, toApi, type Money } from '../money';
import type { Api } from '../../../app/clients';

// ─── 1. CONTEXT ──────────────────────────────────────────────────────────────────────────────
interface Ctx {
  api: Api;
  currency: string;
  customerId?: string;
  sourceId?: string;
  destId?: string;
  transferKey?: string;
  transferId?: string;
  baseline?: { source: Money; dest: Money };
}

async function balance(api: Api, accountId: string, ccy: string): Promise<Money> {
  const r = await api.accounts.getBalance(accountId);
  expect(r).toHaveStatus(200);
  return fromApi(r.as<{ available: string }>().body.available, ccy);
}

// ─── 2+3+4. FLOW DEFINITION (shared by all variants) ─────────────────────────────────────────
function accountLifecycleFlow(ctx: Ctx, cleanup: { add(l: string, f: () => Promise<unknown>): void }, prefix: string) {
  const amount = money('2500.00', ctx.currency);                       // FILL: ≤ bankingSettings(env).maxTransferMinorUnits

  return new Flow<Ctx>('account-lifecycle', ctx)
    .step({
      name: 'create customer',
      run: async ({ ctx }) => {
        const r = await ctx.api.customers.createCustomer(customerDraft(prefix));
        expect(r).toHaveStatus(201);
        ctx.customerId = r.as<{ customerId: string }>().body.customerId;
        cleanup.add(`delete customer ${ctx.customerId}`, () => ctx.api.customers.deleteCustomer(ctx.customerId!));
      },
    })
    .step({
      name: 'open source + destination accounts',
      run: async ({ ctx }) => {
        for (const which of ['sourceId', 'destId'] as const) {
          const r = await ctx.api.accounts.createAccount(accountDraft(prefix, ctx.customerId!));
          expect(r).toHaveStatus(201);
          expect(r).toMatchContract();
          const id = r.as<{ accountId: string }>().body.accountId;
          ctx[which] = id;
          cleanup.add(`close account ${id}`, () => ctx.api.accounts.closeAccount(id, { reason: 'ATF cleanup' }));
        }
      },
    })
    .step({
      name: 'fund source account',
      run: async ({ ctx, snapshot }) => {
        const r = await ctx.api.accounts.fundAccount(ctx.sourceId!, { amount: toApi(money('10000.00', ctx.currency)), currency: ctx.currency, reference: `${prefix}-fund` });
        expect(r).toHaveStatus([200, 201]);
        ctx.baseline = { source: await balance(ctx.api, ctx.sourceId!, ctx.currency), dest: await balance(ctx.api, ctx.destId!, ctx.currency) };
        snapshot('baseline', { source: String(ctx.baseline.source.minor), dest: String(ctx.baseline.dest.minor) });
      },
    })
    .step({
      name: 'transfer source → destination',
      run: async ({ ctx }) => {
        ctx.transferKey = randomUUID();
        const r = await ctx.api.payments.createTransfer(
          { sourceAccountId: ctx.sourceId!, destinationAccountId: ctx.destId!, amount: toApi(amount), currency: ctx.currency, reference: `${prefix}-xfer` },
          { idempotencyKey: ctx.transferKey },
        );
        expect(r).toHaveStatus(201);
        ctx.transferId = r.as<{ transferId: string }>().body.transferId;
      },
      // Did the server post it even though we got no/5xx response? Ask by idempotency key.
      resolveOutcome: async ({ ctx }) => {
        const r = await ctx.api.payments.findTransferByIdempotencyKey(ctx.transferKey!);
        const hit = r.as<{ items: { transferId: string; status: string }[] }>().body.items?.[0];
        if (hit) ctx.transferId = hit.transferId;
        return hit && hit.status !== 'FAILED' ? 'applied' : 'not-applied';
      },
      compensate: async ({ ctx }) => {
        const r = await ctx.api.payments.reverseTransfer(ctx.transferId!, { reason: 'ATF compensation' });
        expect(r).toHaveStatus([200, 201]);
      },
    })
    .step({
      name: 'verify balances',
      run: async ({ ctx, snapshot }) => {
        const src = await balance(ctx.api, ctx.sourceId!, ctx.currency);
        const dst = await balance(ctx.api, ctx.destId!, ctx.currency);
        snapshot('after-transfer', { source: String(src.minor), dest: String(dst.minor) });
        expect(src.minor).toBe(ctx.baseline!.source.minor - amount.minor);   // FILL: minus fees if BRD defines them
        expect(dst.minor).toBe(ctx.baseline!.dest.minor + amount.minor);
      },
    })
    .step({
      name: 'close destination account (residual to source)',
      run: async ({ ctx }) => {
        const r = await ctx.api.accounts.closeAccount(ctx.destId!, { reason: 'customer request', transferResidualTo: ctx.sourceId! });
        expect(r).toHaveStatus(200);
        expect(r.as<{ status: string }>().body.status).toBe('CLOSED');
      },
    })
    // Money is neither created nor destroyed across source+dest, whatever happens.
    .invariant({
      name: 'money conserved across source + destination',
      check: async (ctx) => {
        if (!ctx.baseline) return;          // before funding there's nothing to conserve
        const now = [await balance(ctx.api, ctx.sourceId!, ctx.currency), await balance(ctx.api, ctx.destId!, ctx.currency)];
        expectConserved([ctx.baseline.source, ctx.baseline.dest], now);
      },
    })
    // After a rollback the source must be back to its baseline – no partial debit left behind.
    .invariant({
      name: 'source restored to baseline after rollback',
      phases: ['after-compensation'],
      check: async (ctx) => {
        if (!ctx.baseline) return;
        expect((await balance(ctx.api, ctx.sourceId!, ctx.currency)).minor).toBe(ctx.baseline.source.minor);
      },
    });
}

// ─── 5. VARIANTS ─────────────────────────────────────────────────────────────────────────────
test.describe('flow: account lifecycle (create → fund → transfer → verify → close)', () => {

  test('[BRD-PAY-001] FLOW › e2e › full account lifecycle preserves balances', trace({
    req: ['BRD-PAY-001', 'BRD-ACC-001', 'BRD-ACC-020'],                  // FILL: every requirement proven
    endpoint: ['POST /customers', 'POST /accounts', 'POST /sandbox/accounts/{accountId}/fund', 'GET /accounts/{accountId}/balance', 'POST /transfers', 'POST /accounts/{accountId}/close'],
    type: 'e2e', suites: ['regression', 'nightly'], domain: 'accounts', modifiers: ['critical', 'destructive', 'slow'],
  }), async ({ api, cleanup, env }) => {
    const report = await accountLifecycleFlow({ api, currency: bankingSettings(env).currency }, cleanup, env.testData.syntheticPrefix).run();
    expect(report.outcome).toBe('passed');
  });

  // INJECTED FAILURE: make the transfer fail (destination frozen/closed) and prove no debit stuck.
  test('[BRD-PAY-001] FLOW › e2e › transfer to a closed account leaves source untouched', trace({
    req: ['BRD-PAY-001', 'DRV-998877-business-rules-1'],                 // FILL
    endpoint: ['POST /customers', 'POST /accounts', 'POST /sandbox/accounts/{accountId}/fund', 'POST /accounts/{accountId}/close', 'POST /transfers', 'GET /accounts/{accountId}/balance'],
    type: 'e2e', suites: ['regression'], domain: 'payments', modifiers: ['critical', 'destructive'],
  }), async ({ api, cleanup, env }) => {
    const ctx: Ctx = { api, currency: bankingSettings(env).currency };
    // Close the destination BEFORE the transfer – the transfer must then be rejected.
    // (FILL: or use a seeded frozen account / a fault-injection header if your sandbox supports one)
    const flow = accountLifecycleFlow(ctx, cleanup, env.testData.syntheticPrefix)
      .insertBefore('transfer source → destination', {
        name: 'close destination early',
        run: async ({ ctx: c }) => { expect(await c.api.accounts.closeAccount(c.destId!, { reason: 'ATF inject' })).toHaveStatus(200); },
      });

    const report = await flow.run({
      expectFailureAt: 'transfer source → destination',
      expectedError: (e) => /422|403|409/.test(String(e)),               // FILL: status/code from BRD
    });
    expect(report.outcome).toBe('failed-as-expected');
    expect(report.failedStepOutcome).toBe('not-applied');
  });
});
