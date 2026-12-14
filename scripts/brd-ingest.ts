/**
 * npm run brd:ingest [-- <module> [pageId]]
 * Parses BRD page snapshots (requirements/brd/<module>/<pageId>.md) into
 * requirements/<module>/<pageId>.requirements.json, then checks the module as a whole:
 *   - tree consistency (stale snapshots of pages removed from the tree / pages missing a snapshot)
 *   - explicit requirement IDs duplicated ACROSS child pages
 *   - what changed since the previous extraction (+added / -removed / ~reworded)
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { writeJson } from '../src/contracts/openapi-loader';
import { extractRequirements } from '../src/requirements/brd-parser';
import { SnapshotBrdSource, treeConsistency } from '../src/requirements/brd-source';
import type { RequirementSet } from '../src/requirements/types';
import { REQ_ROOT, fail, positional, readJson } from './_shared';

(async () => {
  const [module, pageId] = positional();
  const src = new SnapshotBrdSource();
  const targets = pageId && module ? [{ module, pageId }] : await src.list(module);
  if (!targets.length) fail(`No BRD snapshots found under requirements/brd/${module ?? ''}`);

  const byModule = new Map<string, RequirementSet[]>();
  for (const t of targets) {
    const snap = await src.get(t.module, t.pageId);
    const set = extractRequirements(snap);
    const out = join(REQ_ROOT, t.module, `${t.pageId}.requirements.json`);
    const prev = existsSync(out) ? await readJson<RequirementSet>(out) : undefined;
    await writeJson(out, set);
    (byModule.get(t.module) ?? byModule.set(t.module, []).get(t.module)!).push(set);

    const explicit = set.requirements.filter((r) => r.idSource === 'explicit').length;
    const where = [...snap.ancestors, snap.title].join(' › ');
    console.log(`✔ ${t.module}/${t.pageId} ${where} v${snap.version}: ${set.requirements.length} requirements (${explicit} explicit, ${set.requirements.length - explicit} derived)`);
    for (const w of set.warnings) console.log(`  ⚠ ${w}`);

    if (prev) {
      const before = new Map(prev.requirements.map((r) => [r.id, r.contentHash]));
      const after = new Map(set.requirements.map((r) => [r.id, r.contentHash]));
      const added = [...after.keys()].filter((k) => !before.has(k));
      const removed = [...before.keys()].filter((k) => !after.has(k));
      const changed = [...after.keys()].filter((k) => before.has(k) && before.get(k) !== after.get(k));
      if (added.length || removed.length || changed.length) {
        console.log(`  Δ since v${prev.page.version}: +${added.length} ${added.join(', ')} | -${removed.length} ${removed.join(', ')} | ~${changed.length} ${changed.join(', ')}`);
      }
    }
  }

  // Module-level checks across the whole page tree.
  for (const [m, sets] of byModule) {
    const owners = new Map<string, Set<string>>();
    for (const s of sets) for (const r of s.requirements) if (r.idSource === 'explicit') (owners.get(r.id) ?? owners.set(r.id, new Set()).get(r.id)!).add(s.page.pageId);
    for (const [id, pages] of owners) if (pages.size > 1) console.log(`  ⚠ [${m}] requirement ${id} appears on ${pages.size} pages: ${[...pages].join(', ')}`);

    if (!pageId) {
      const { stale, missing } = await treeConsistency(m);
      if (stale.length) console.log(`  ⚠ [${m}] snapshots no longer in the BRD tree (deleted/moved pages – remove or review): ${stale.join(', ')}`);
      if (missing.length) console.log(`  ⚠ [${m}] pages in _tree.json without a snapshot (incomplete fetch): ${missing.join(', ')}`);
    }
  }
})().catch((e) => fail(e instanceof Error ? e.message : String(e)));
