/**
 * npm run trace:check [-- --dir=tests/api/payments]
 * Static gate run in every PR and after every Claude Code generation:
 *  - every test declared with trace(), valid type/suite/domain/modifier tags, title convention
 *  - every requirement ID exists in an extracted BRD requirement set
 *  - every endpoint exists in the accepted endpoint index
 * Exit 1 on any problem.
 */
import { existsSync } from 'node:fs';
import { PATHS } from '../src/contracts/openapi-loader';
import { scanSpecs } from '../src/traceability/spec-scanner';
import { loadIndex, loadRequirementSets, opt } from './_shared';

(async () => {
  const tests = await scanSpecs(opt('dir') ?? 'tests');
  const sets = await loadRequirementSets();
  const reqIds = new Set(sets.flatMap((s) => s.requirements.map((r) => r.id)));
  const index = existsSync(PATHS.index) ? await loadIndex(PATHS.index) : undefined;

  let problems = 0;
  for (const t of tests) {
    if (t.file.startsWith('tests/_framework')) continue;
    const p = [...t.problems];
    if (reqIds.size) for (const r of t.reqs) if (!reqIds.has(r)) p.push(`unknown requirement ${r}`);
    if (index) for (const e of t.endpoints) if (!index.endpoints[e]) p.push(`endpoint not in baseline spec: ${e}`);
    if (p.length) {
      problems += p.length;
      console.log(`✖ ${t.file}:${t.line} ${t.title ?? ''}\n    - ${p.join('\n    - ')}`);
    }
  }
  if (!reqIds.size) console.log('⚠ No extracted requirements found – requirement IDs were not verified.');
  if (!index) console.log('⚠ No baseline endpoint index – endpoints were not verified.');

  const counted = tests.filter((t) => !t.file.startsWith('tests/_framework') && t.reqs.length);
  console.log(`${problems ? '✖' : '✔'} trace:check – ${counted.length} traced tests, ${problems} problem(s)`);
  process.exit(problems ? 1 : 0);
})();
