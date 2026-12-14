import { log } from '../core/logger';

/**
 * LIFO teardown registry. Register cleanup IMMEDIATELY after creating an entity:
 *
 *   const acc = await api.accounts.create(...);
 *   cleanup.add(`close account ${acc.id}`, () => api.accounts.close(acc.id));
 *
 * Runs after every test (pass or fail). Failures are collected and reported but don't mask the
 * test result; persistent failures leave entities with the synthetic prefix, which the nightly
 * orphan sweep can find.
 */
export class CleanupRegistry {
  private tasks: { label: string; fn: () => Promise<unknown> }[] = [];

  add(label: string, fn: () => Promise<unknown>): void { this.tasks.push({ label, fn }); }

  async runAll(): Promise<{ label: string; error: string }[]> {
    const failures: { label: string; error: string }[] = [];
    while (this.tasks.length) {
      const t = this.tasks.pop()!;
      try { await t.fn(); }
      catch (e) {
        const error = e instanceof Error ? e.message : String(e);
        failures.push({ label: t.label, error });
        log.info('cleanup failed', { label: t.label, error });
      }
    }
    return failures;
  }
}
