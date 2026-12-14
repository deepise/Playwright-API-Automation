import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

/**
 * HYBRID DATA – SEEDED POOL
 * Some entities can't be created through the API in a test (e.g. KYC-approved customers, users with
 * a verified identity, records with long history, items bound to external systems). Those are
 * pre-provisioned and listed in test-data/seeded/<env>.json (path configurable via SEEDED_POOL_FILE
 * so real identifiers can live outside git).
 *
 * Leasing strategy: each Playwright worker gets a disjoint slice by parallelIndex, so parallel
 * tests never mutate the same seeded entity. Tests using the pool must be tagged @seeded,
 * and must restore any state they change (use a Flow with compensation).
 */
export const SeededEntrySchema = z.object({
  alias: z.string(),
  /** Entity kind in YOUR domain, e.g. 'account', 'user', 'order', 'patient'. */
  kind: z.string(),
  id: z.string(),
  /** Free-form traits used for selection, e.g. ["verified", "premium", "frozen"]. */
  traits: z.array(z.string()).default([]),
  persona: z.string().optional(),
  attributes: z.record(z.string(), z.unknown()).default({}),
});
export type SeededEntry = z.infer<typeof SeededEntrySchema>;

export class SeededPool {
  private entries: SeededEntry[];

  constructor(file: string, private readonly parallelIndex: number, private readonly workers: number) {
    const p = resolve(file);
    this.entries = existsSync(p) ? z.array(SeededEntrySchema).parse(JSON.parse(readFileSync(p, 'utf8'))) : [];
  }

  /** Pick an entry with all given traits from THIS worker's slice. */
  lease(kind: SeededEntry['kind'], traits: string[] = []): SeededEntry {
    const candidates = this.entries.filter((e) => e.kind === kind && traits.every((t) => e.traits.includes(t)));
    if (!candidates.length) throw new Error(`Seeded pool has no ${kind} with traits [${traits}] – provision one or use a synthetic factory`);
    const mine = candidates.filter((_, i) => i % this.workers === this.parallelIndex);
    if (!mine.length) {
      throw new Error(`Seeded pool has ${candidates.length} ${kind}(s) with [${traits}] but none for worker ${this.parallelIndex}/${this.workers}. Add more or run @seeded tests with fewer workers.`);
    }
    return mine[0]!;
  }

  byAlias(alias: string): SeededEntry {
    const e = this.entries.find((x) => x.alias === alias);
    if (!e) throw new Error(`No seeded entry with alias "${alias}"`);
    return e;
  }
}
