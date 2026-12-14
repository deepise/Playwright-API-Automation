/**
 * npm run trace:reconcile -- <module> [--live] [--strict]
 * BRD ↔ OpenAPI reconciliation for one module, using traceability/<module>.map.yaml.
 *   --live    reconcile against the freshly fetched live spec instead of the baseline
 *   --strict  exit 1 if any 'error' finding
 * Output: reports/reconciliation/<module>.{md,json}
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { PATHS, writeJson } from '../src/contracts/openapi-loader';
import { loadMapping, mappingPath } from '../src/traceability/mapping';
import { reconcile, renderReconcileMarkdown } from '../src/traceability/reconcile';
import { fail, flag, loadIndex, loadRequirementSets, modulePageIds, positional } from './_shared';

(async () => {
  const [module] = positional();
  if (!module) fail('Usage: npm run trace:reconcile -- <module> [--live] [--strict]');
  const map = await loadMapping(module!);
  if (!map) fail(`No mapping file at ${mappingPath(module!)} – copy traceability/_template.map.yaml`);
  const pageIds = await modulePageIds(module!, map);
  const sets = await loadRequirementSets(module, pageIds);
  if (!sets.length) fail(`No extracted requirements for ${module} pages [${pageIds}] – run /fetch-brd ${module} (or npm run brd:fetch-rest -- ${module}) then npm run brd:ingest -- ${module}`);
  const index = await loadIndex(flag('live') ? PATHS.liveIndex : PATHS.index);

  const result = reconcile(module!, sets, index, map!);
  await mkdir('reports/reconciliation', { recursive: true });
  await writeJson(`reports/reconciliation/${module}.json`, result);
  const md = renderReconcileMarkdown(result);
  await writeFile(`reports/reconciliation/${module}.md`, md);
  if (process.env.GITHUB_STEP_SUMMARY) await writeFile(process.env.GITHUB_STEP_SUMMARY, md, { flag: 'a' });

  console.log(`Reconciliation ${module}: ${result.counts.error} errors · ${result.counts.warning} warnings · ${result.counts.info} info → reports/reconciliation/${module}.md`);
  if (flag('strict') && result.counts.error) process.exit(1);
})().catch((e) => fail(e instanceof Error ? e.message : String(e)));
