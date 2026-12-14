import { test, expect } from '@playwright/test';
import { Flow, FlowFailure } from '../../src/flows/flow';
import { format, money, parseDecimal, sub } from '../../src/packs/banking/money';
import { CleanupRegistry } from '../../src/data/cleanup-registry';
import { mask } from '../../src/core/logger';

/** In-memory ledger standing in for the bank – proves compensation semantics without an environment. */
class FakeLedger {
  balances = new Map<string, bigint>([['A', 10_000n], ['B', 0n]]);
  move(from: string, to: string, amt: bigint) {
    this.balances.set(from, this.balances.get(from)! - amt);
    this.balances.set(to, this.balances.get(to)! + amt);
  }
  total() { return [...this.balances.values()].reduce((a, b) => a + b, 0n); }
}

test.describe('framework › flows', () => {
  test('happy path runs all steps and final invariants', async () => {
    const ledger = new FakeLedger();
    const r = await new Flow('transfer', { ledger })
      .step({ name: 'debit+credit', run: async ({ ctx }) => ctx.ledger.move('A', 'B', 2_500n) })
      .invariant({ name: 'money conserved', check: ({ ledger }) => expect(ledger.total()).toBe(10_000n) })
      .run();
    expect(r.outcome).toBe('passed');
    expect(ledger.balances.get('B')).toBe(2_500n);
  });

  test('failure triggers reverse-order compensation and after-compensation invariants', async () => {
    const ledger = new FakeLedger();
    const order: string[] = [];
    const flow = new Flow('two-leg', { ledger })
      .step({ name: 'leg1', run: async ({ ctx }) => ctx.ledger.move('A', 'B', 1_000n), compensate: async ({ ctx }) => { order.push('undo-leg1'); ctx.ledger.move('B', 'A', 1_000n); } })
      .step({ name: 'leg2', run: async ({ ctx }) => ctx.ledger.move('A', 'B', 500n), compensate: async ({ ctx }) => { order.push('undo-leg2'); ctx.ledger.move('B', 'A', 500n); } })
      .step({ name: 'notify', run: async () => { throw new Error('downstream 503'); } })
      .invariant({ name: 'A restored', phases: ['after-compensation'], check: ({ ledger }) => expect(ledger.balances.get('A')).toBe(10_000n) });

    const err = await flow.run().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(FlowFailure);
    const rep = (err as FlowFailure).report;
    expect(order).toEqual(['undo-leg2', 'undo-leg1']);
    expect(rep.failedAt).toBe('notify');
    expect(rep.invariants.find((i) => i.phase === 'after-compensation')!.ok).toBe(true);
  });

  test('ambiguous failed step resolved as "applied" is compensated too', async () => {
    const ledger = new FakeLedger();
    const r = await new Flow('ambiguous', { ledger })
      .step({
        name: 'transfer',
        run: async ({ ctx }) => { ctx.ledger.move('A', 'B', 700n); throw new Error('timeout after server applied it'); },
        resolveOutcome: async () => 'applied',
        compensate: async ({ ctx }) => ctx.ledger.move('B', 'A', 700n),
      })
      .invariant({ name: 'no money lost or created', phases: ['after-compensation'], check: ({ ledger }) => expect(ledger.balances.get('A')).toBe(10_000n) })
      .run({ expectFailureAt: 'transfer' });
    expect(r.outcome).toBe('failed-as-expected');
    expect(r.failedStepOutcome).toBe('applied');
  });

  test('expected failure that leaves the system inconsistent still fails the test', async () => {
    const ledger = new FakeLedger();
    const err = await new Flow('partial', { ledger })
      .step({ name: 'debit-only', run: async ({ ctx }) => { ctx.ledger.balances.set('A', 9_000n); throw new Error('credit leg failed'); }, resolveOutcome: async () => 'applied' })
      .invariant({ name: 'money conserved', phases: ['after-compensation'], check: ({ ledger }) => expect(ledger.total()).toBe(10_000n) })
      .run({ expectFailureAt: 'debit-only' })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(FlowFailure);
    expect((err as FlowFailure).message).toMatch(/SYSTEM MAY BE INCONSISTENT/);
  });
});

test.describe('framework › banking-pack money, cleanup, masking', () => {
  test('money uses exact minor units', () => {
    expect(parseDecimal('0.1', 2) + parseDecimal('0.2', 2)).toBe(parseDecimal('0.3', 2));
    expect(format(sub(money('100.00', 'INR'), money('0.01', 'INR')))).toBe('99.99');
    expect(() => parseDecimal('1.005', 2)).toThrow(/more than 2 decimals/);
    expect(format(money('5', 'KWD'))).toBe('5.000');
  });

  test('cleanup runs LIFO and collects failures without throwing', async () => {
    const reg = new CleanupRegistry();
    const order: number[] = [];
    reg.add('one', async () => { order.push(1); });
    reg.add('two', async () => { throw new Error('nope'); });
    reg.add('three', async () => { order.push(3); });
    const failures = await reg.runAll();
    expect(order).toEqual([3, 1]);
    expect(failures).toEqual([{ label: 'two', error: 'nope' }]);
  });

  test('logger masks secrets, tokens and long account numbers', () => {
    const m = mask({ authorization: 'Bearer abc.def', nested: { accountNumber: '123456789012', note: 'acct 123456789012 ok' }, password: 'x' });
    expect(m).toEqual({ authorization: '***', nested: { accountNumber: '***', note: 'acct ********9012 ok' }, password: '***' });
  });
});
