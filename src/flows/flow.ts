import { test } from '@playwright/test';
import { AmbiguousOutcomeError } from '../core/http/base-api-client';
import { log } from '../core/logger';

/**
 * CHAINED E2E FLOW ENGINE
 *
 *   setup ─▶ step 1 ─▶ step 2 ─▶ … ─▶ step n ─▶ final invariants
 *                         │ (fails)
 *                         ▼
 *        resolve ambiguous outcome of the failed step (did the server apply it?)
 *                         ▼
 *        compensate completed steps in REVERSE order (business rollback, e.g. reverse a payment,
 *        cancel an order, release a reservation)
 *                         ▼
 *        check invariants in "after-compensation" phase (e.g. stock/balances back to baseline,
 *        no orphan holds/locks) ─▶ throw FlowFailure with a full report
 *
 * Teardown of synthetic data (deleting test entities) is NOT compensation – it's handled by the
 * `cleanup` fixture, which always runs, even if compensation itself fails.
 */

export type Phase = 'after-step' | 'final' | 'after-compensation';

export interface StepContext<C> {
  ctx: C;
  /** Record a named value (balances, ids) into the flow report + Allure. */
  snapshot(name: string, value: unknown): void;
}

export interface FlowStep<C> {
  name: string;
  run(h: StepContext<C>): Promise<void>;
  /** Undo this step's business effect if a LATER step fails. Must be idempotent. */
  compensate?(h: StepContext<C>): Promise<void>;
  /**
   * Called when THIS step fails ambiguously (timeout / no response / 5xx on a POST).
   * Query the system (e.g. GET /orders?idempotencyKey=...) and report whether it took effect;
   * 'applied' means this step will also be compensated.
   */
  resolveOutcome?(h: StepContext<C>, error: unknown): Promise<'applied' | 'not-applied'>;
}

export interface Invariant<C> {
  name: string;
  /** Which phases to evaluate in (default: all). */
  phases?: Phase[];
  check(ctx: C, phase: Phase): Promise<void> | void; // throw (or use expect) on violation
}

export interface RunOptions {
  /**
   * For NEGATIVE e2e tests: the named step is expected to fail. The flow then asserts that
   * compensation + invariants leave the system consistent, and does not throw.
   */
  expectFailureAt?: string;
  /** Optional predicate the expected failure must satisfy (e.g. status 409 + error code). */
  expectedError?: (err: unknown) => boolean | Promise<boolean>;
}

export interface FlowReport {
  flow: string;
  outcome: 'passed' | 'failed' | 'failed-as-expected';
  completed: string[];
  failedAt?: string;
  failedStepOutcome?: 'applied' | 'not-applied' | 'unknown';
  error?: string;
  compensations: { step: string; ok: boolean; error?: string }[];
  invariants: { name: string; phase: Phase; ok: boolean; error?: string }[];
  snapshots: Record<string, unknown>;
}

export class FlowFailure extends Error {
  constructor(readonly report: FlowReport, readonly original: unknown) {
    super(renderReport(report));
    this.name = 'FlowFailure';
  }
}

export class Flow<C extends object> {
  private steps: FlowStep<C>[] = [];
  private invariants: Invariant<C>[] = [];

  constructor(readonly name: string, readonly ctx: C) {}

  step(s: FlowStep<C>): this { this.steps.push(s); return this; }

  /** Fault injection for negative variants: insert a step before an existing one. */
  insertBefore(existing: string, s: FlowStep<C>): this {
    const i = this.steps.findIndex((x) => x.name === existing);
    if (i < 0) throw new Error(`insertBefore: no step "${existing}" in flow "${this.name}"`);
    this.steps.splice(i, 0, s);
    return this;
  }

  /** Replace a step (e.g. swap a real call for one that triggers a known rejection). */
  replace(existing: string, s: FlowStep<C>): this {
    const i = this.steps.findIndex((x) => x.name === existing);
    if (i < 0) throw new Error(`replace: no step "${existing}" in flow "${this.name}"`);
    this.steps[i] = s;
    return this;
  }
  invariant(i: Invariant<C>): this { this.invariants.push(i); return this; }

  async run(opts: RunOptions = {}): Promise<FlowReport> {
    const report: FlowReport = { flow: this.name, outcome: 'passed', completed: [], compensations: [], invariants: [], snapshots: {} };
    const h: StepContext<C> = {
      ctx: this.ctx,
      snapshot: (n, v) => { report.snapshots[n] = structuredClone(v); },
    };
    const toCompensate: FlowStep<C>[] = [];

    if (opts.expectFailureAt && !this.steps.some((s) => s.name === opts.expectFailureAt)) {
      throw new Error(`expectFailureAt "${opts.expectFailureAt}" is not a step of flow "${this.name}"`);
    }

    for (const s of this.steps) {
      try {
        await test.step(`${this.name} › ${s.name}`, () => s.run(h));
        report.completed.push(s.name);
        if (s.compensate) toCompensate.push(s);
        await this.checkInvariants('after-step', report, true);
      } catch (err) {
        report.failedAt = s.name;
        report.error = errMsg(err);
        report.failedStepOutcome = await this.resolve(s, h, err);
        if (report.failedStepOutcome === 'applied' && s.compensate) toCompensate.push(s);

        await test.step(`${this.name} › compensate (${toCompensate.length} step(s))`, async () => {
          for (const c of [...toCompensate].reverse()) {
            try { await c.compensate!(h); report.compensations.push({ step: c.name, ok: true }); }
            catch (e) { report.compensations.push({ step: c.name, ok: false, error: errMsg(e) }); log.info('compensation failed', { flow: this.name, step: c.name, error: errMsg(e) }); }
          }
        });
        await this.checkInvariants('after-compensation', report, false);

        const consistent = report.compensations.every((c) => c.ok) && report.invariants.filter((i) => i.phase === 'after-compensation').every((i) => i.ok);
        const expected = opts.expectFailureAt === s.name && (!opts.expectedError || (await opts.expectedError(err)));
        if (expected && consistent) {
          report.outcome = 'failed-as-expected';
          await attach(report);
          return report;
        }
        report.outcome = 'failed';
        await attach(report);
        throw new FlowFailure(report, err);
      }
    }

    if (opts.expectFailureAt) {
      report.outcome = 'failed';
      report.error = `Expected step "${opts.expectFailureAt}" to fail, but the whole flow succeeded`;
      await attach(report);
      throw new FlowFailure(report, new Error(report.error));
    }

    await this.checkInvariants('final', report, true);
    await attach(report);
    return report;
  }

  private async resolve(s: FlowStep<C>, h: StepContext<C>, err: unknown): Promise<FlowReport['failedStepOutcome']> {
    if (!s.resolveOutcome) return err instanceof AmbiguousOutcomeError ? 'unknown' : 'not-applied';
    try {
      return await test.step(`${this.name} › ${s.name} › resolve outcome`, () => s.resolveOutcome!(h, err));
    } catch { return 'unknown'; }
  }

  private async checkInvariants(phase: Phase, report: FlowReport, throwOnFail: boolean): Promise<void> {
    for (const inv of this.invariants) {
      if (inv.phases && !inv.phases.includes(phase)) continue;
      try {
        await test.step(`invariant (${phase}) › ${inv.name}`, async () => { await inv.check(this.ctx, phase); });
        report.invariants.push({ name: inv.name, phase, ok: true });
      } catch (e) {
        report.invariants.push({ name: inv.name, phase, ok: false, error: errMsg(e) });
        if (throwOnFail) throw e;
      }
    }
  }
}

async function attach(report: FlowReport): Promise<void> {
  try {
    await test.info().attach(`flow-report-${report.flow}.json`, { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
  } catch { /* outside a test (e.g. unit usage) */ }
}

function errMsg(e: unknown): string { return e instanceof Error ? e.message.split('\n')[0]! : String(e); }

export function renderReport(r: FlowReport): string {
  const lines = [
    `Flow "${r.flow}" ${r.outcome}${r.failedAt ? ` at step "${r.failedAt}" (server outcome: ${r.failedStepOutcome})` : ''}`,
    r.error ? `  cause: ${r.error}` : '',
    `  completed: ${r.completed.join(' → ') || '(none)'}`,
    ...r.compensations.map((c) => `  compensate ${c.step}: ${c.ok ? 'ok' : 'FAILED – ' + c.error}`),
    ...r.invariants.filter((i) => !i.ok).map((i) => `  invariant VIOLATED (${i.phase}) ${i.name}: ${i.error}`),
  ];
  const unsafe = r.compensations.some((c) => !c.ok) || r.invariants.some((i) => !i.ok && i.phase === 'after-compensation');
  if (unsafe) lines.push('  ⚠ SYSTEM MAY BE INCONSISTENT – investigate before re-running (see flow-report attachment).');
  return lines.filter(Boolean).join('\n');
}
