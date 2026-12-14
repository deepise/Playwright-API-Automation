/* ════════════════════════════════════════════════════════════════════════════════════════════
 * TEMPLATE — CHAINED END-TO-END FLOW  (application-agnostic)
 * ════════════════════════════════════════════════════════════════════════════════════════════
 * Copy to:   tests/e2e/<flow-name-kebab>.flow.spec.ts
 *
 * STRUCTURE
 *   1. Context type   – everything steps share (ids, baseline state). Steps write; later steps read.
 *   2. Setup          – synthetic entities via builders (+ cleanup.add immediately), or seeded leases.
 *   3. Steps          – one per business action. A step that changes state MUST have compensate();
 *                       a POST that can time out SHOULD have resolveOutcome() (query by idempotency
 *                       key / reference to learn whether it was applied).
 *   4. Invariants     – what must always hold: e.g. "no orphan records", "stock/balance/quota back to
 *                       baseline after rollback", "status consistent across services".
 *                       Evaluated after each step, at the end, and after compensation.
 *   5. Variants       – the happy path + at least one INJECTED-FAILURE variant per risky step
 *                       (insertBefore / replace + run({ expectFailureAt })), proving rollback leaves
 *                       the system consistent.
 *
 * COMPENSATION ≠ CLEANUP: compensation reverses business effects to prove the system's own rollback;
 * cleanup (fixture) deletes test data and always runs.
 *
 * Placeholders: api.example.* / /resources / REQ-XXX-nnn / domain 'example' → replace ALL.
 * A filled-in domain example: src/packs/banking/examples/account-lifecycle.example.flow.spec.ts
 * ════════════════════════════════════════════════════════════════════════════════════════════ */
import { randomUUID } from 'node:crypto';
import { test, expect, trace } from '@fixtures/index';
import { Flow } from '../src/flows/flow';
import type { Api } from '../src/app/clients';

// ─── 1. CONTEXT ──────────────────────────────────────────────────────────────────────────────
interface Ctx {
  api: Api;
  resourceId?: string;
  createKey?: string;
  statusBefore?: string;
}

// ─── 2+3+4. FLOW DEFINITION (shared by all variants) ─────────────────────────────────────────
function resourceLifecycleFlow(ctx: Ctx, cleanup: { add(label: string, fn: () => Promise<unknown>): void }) {
  return new Flow<Ctx>('resource-lifecycle', ctx)
    .step({
      name: 'create resource',
      run: async ({ ctx }) => {
        ctx.createKey = randomUUID();
        const r = await ctx.api.example.createResource({ name: `ATF-${randomUUID().slice(0, 8)}` }, { idempotencyKey: ctx.createKey });
        expect(r).toHaveStatus(201);
        expect(r).toMatchContract();
        ctx.resourceId = r.as<{ id: string }>().body.id;
        ctx.statusBefore = r.as<{ status: string }>().body.status;
        cleanup.add(`delete resource ${ctx.resourceId}`, () => ctx.api.example.deleteResource(ctx.resourceId!));
      },
      compensate: async ({ ctx }) => { expect(await ctx.api.example.deleteResource(ctx.resourceId!)).toHaveStatus([200, 204, 404]); },
    })
    .step({
      name: 'activate resource',
      run: async ({ ctx }) => {
        const r = await ctx.api.example.updateResource(ctx.resourceId!, { status: 'ACTIVE' });   // FILL
        expect(r).toHaveStatus(200);
      },
      compensate: async ({ ctx }) => {
        expect(await ctx.api.example.updateResource(ctx.resourceId!, { status: ctx.statusBefore })).toHaveStatus([200, 404]);
      },
    })
    .step({
      name: 'verify state',
      run: async ({ ctx, snapshot }) => {
        const r = await ctx.api.example.getResource(ctx.resourceId!);
        expect(r).toHaveStatus(200);
        snapshot('after-activate', r.body);
        expect(r.as<{ status: string }>().body.status).toBe('ACTIVE');                        // FILL: BRD outcome
      },
    })
    // After rollback nothing created by the flow may remain.
    .invariant({
      name: 'no orphan resource after rollback',
      phases: ['after-compensation'],
      check: async (ctx) => {
        if (!ctx.resourceId) return;
        expect(await ctx.api.example.getResource(ctx.resourceId)).toHaveStatus(404);
      },
    });
}

// ─── 5. VARIANTS ─────────────────────────────────────────────────────────────────────────────
test.describe('flow: resource lifecycle (create → activate → verify)', () => {

  test('[REQ-XXX-010] FLOW › e2e › resource lifecycle completes', trace({
    req: ['REQ-XXX-010', 'REQ-XXX-011'],                                   // FILL: every requirement proven
    endpoint: ['POST /resources', 'PATCH /resources/{resourceId}', 'GET /resources/{resourceId}'],
    type: 'e2e', suites: ['regression', 'nightly'], domain: 'example', modifiers: ['critical', 'destructive', 'slow'],
  }), async ({ api, cleanup }) => {
    const report = await resourceLifecycleFlow({ api }, cleanup).run();
    expect(report.outcome).toBe('passed');
  });

  // INJECTED FAILURE: an invalid transition must be rejected AND the earlier create rolled back cleanly.
  test('[REQ-XXX-011] FLOW › e2e › invalid transition is rejected and rollback leaves no orphan', trace({
    req: ['REQ-XXX-011'],
    endpoint: ['POST /resources', 'PATCH /resources/{resourceId}', 'DELETE /resources/{resourceId}', 'GET /resources/{resourceId}'],
    type: 'e2e', suites: ['regression'], domain: 'example', modifiers: ['destructive'],
  }), async ({ api, cleanup }) => {
    const flow = resourceLifecycleFlow({ api }, cleanup).replace('activate resource', {
      name: 'activate resource',
      run: async ({ ctx }) => {
        const r = await ctx.api.example.updateResource(ctx.resourceId!, { status: 'FILL-INVALID-STATE' });
        expect(r).toBeApiError(409);                                       // FILL: status/code from BRD
        throw new Error(`rejected with ${r.status}`);
      },
    });
    const report = await flow.run({ expectFailureAt: 'activate resource', expectedError: (e) => /rejected with 409/.test(String(e)) });
    expect(report.outcome).toBe('failed-as-expected');
  });
});
