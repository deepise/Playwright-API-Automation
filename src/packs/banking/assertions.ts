import { expect as baseExpect } from '@playwright/test';
import { eq, format, type Money } from './money';

/** Banking matchers – merged into the project's `expect` by src/app/expect.ts when the pack is active. */
export const bankingExpect = baseExpect.extend({
  toEqualMoney(received: Money, expected: Money) {
    return {
      pass: eq(received, expected),
      name: 'toEqualMoney',
      message: () => `expected ${format(expected)} ${expected.currency}, got ${format(received)} ${received.currency}`,
    };
  },
});

/** Assert an exact balance movement between two snapshots (debits negative). */
export function expectBalanceDelta(before: Money, after: Money, delta: Money, label = 'balance'): void {
  const actual = after.minor - before.minor;
  baseExpect(actual, `${label}: expected delta ${format(delta)} but was ${format({ minor: actual, currency: delta.currency })}`).toBe(delta.minor);
}

/** Conservation check for internal transfers: total across accounts unchanged (minus explicit fees). */
export function expectConserved(before: Money[], after: Money[], fees: Money[] = []): void {
  const sum = (xs: Money[]) => xs.reduce((a, m) => a + m.minor, 0n);
  baseExpect(sum(after) + sum(fees), 'money must be conserved across the flow').toBe(sum(before));
}
