/**
 * npm run generate                                   LOCAL ONLY
 *   (no module)                     list modules: endpoints, coverage, last generated
 *   -- <module>                     write the generation brief to .gen/<module>/ (README.md +
 *                                   endpoints/*.md + context.json) for Claude to write specs from
 *   -- <module> --endpoint "POST /api/v1/x"   (repeatable) brief for those endpoints only
 *   -- <module> --uncovered         brief for endpoints with no test yet
 *   -- <module> --done              record in tests/generation-state.json that the module's tests
 *                                   now reflect the current spec + BRD (run after npm run verify)
 *
 * This script writes NO tests. Claude Code does, following prompts/generate.md (type
 * "generate tests for <module>" or /generate-tests <module>). Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { modulesForOperation } from '../src/core/config/module-mapping';
import { writeBrief } from '../src/core/generation/brief';
import { buildModuleContext } from '../src/core/generation/module-context';
import { scanSpecs } from '../src/core/generation/spec-scan';
import { listDiffs, readGenerationState, writeModuleState } from '../src/core/generation/state';
import { normalizeSpec } from '../src/core/swagger/openapi';
import { assertLocalOnly } from './lib/ci-guard';
import { parseCliArgs } from './lib/cli-args';

assertLocalOnly('generate');

const STALE_HOURS = 24;

function ageWarnings(): string[] {
  const out: string[] = [];
  const hours = (iso?: string) => (iso ? (Date.now() - Date.parse(iso)) / 3_600_000 : Infinity);
  const sw = path.join(ROOT_DIR, 'data', 'swagger', 'state.json');
  const brd = path.join(ROOT_DIR, 'data', 'brd', 'index.json');
  const swAge = fs.existsSync(sw) ? hours(JSON.parse(fs.readFileSync(sw, 'utf8')).lastCheckedAt) : Infinity;
  const brdAge = fs.existsSync(brd) ? hours(JSON.parse(fs.readFileSync(brd, 'utf8')).generatedAt) : Infinity;
  if (swAge > STALE_HOURS) out.push(`spec last checked ${Number.isFinite(swAge) ? `${Math.round(swAge)} h ago` : 'never'}: run npm run fetch:swagger first`);
  if (brdAge > STALE_HOURS) out.push(`BRD fetched ${Number.isFinite(brdAge) ? `${Math.round(brdAge)} h ago` : 'never'}: run npm run fetch:brd first`);
  return out;
}

function listModules() {
  const profile = loadAppProfile();
  const specFile = path.join(ROOT_DIR, 'data', 'swagger', 'current.json');
  if (!fs.existsSync(specFile)) throw new Error('data/swagger/current.json not found: run npm run fetch:swagger first.');
  const spec = normalizeSpec(JSON.parse(fs.readFileSync(specFile, 'utf8')));
  const files = scanSpecs(ROOT_DIR, ['tests/api', 'tests/e2e']);
  const state = readGenerationState(ROOT_DIR);
  console.log(`Modules of profile "${profile.key}" (${spec.operations.length} operations in the spec):\n`);
  console.log(`  ${'module'.padEnd(28)} ${'endpoints'.padStart(9)} ${'covered'.padStart(8)} ${'tests'.padStart(6)}  last generated/updated`);
  for (const m of profile.modules) {
    const ops = spec.operations.filter((op) => modulesForOperation(op, profile.modules).includes(m.key));
    const mine = files.filter((f) => f.file.startsWith(`tests/api/${m.key}/`) || f.file.startsWith(`tests/e2e/${m.key}/`));
    const covered = ops.filter((op) => files.some((f) => f.tests.some((t) => t.subjects.includes(op.key)))).length;
    const tests = mine.reduce((n, f) => n + f.tests.length, 0);
    const st = state.modules[m.key];
    const when = [st?.generatedAt && `gen ${st.generatedAt.slice(0, 10)}`, st?.updatedAt && `upd ${st.updatedAt.slice(0, 10)}`].filter(Boolean).join(', ');
    console.log(`  ${m.key.padEnd(28)} ${String(ops.length).padStart(9)} ${String(covered).padStart(8)} ${String(tests).padStart(6)}  ${when || '-'}`);
  }
  console.log('\nNext: npm run generate -- <module>   (or ask Claude: "generate tests for <module>")');
}

function main() {
  const { values, positionals } = parseCliArgs(
    { endpoint: { type: 'string', multiple: true }, uncovered: { type: 'boolean' }, done: { type: 'boolean' } },
    1,
  );
  const moduleKey = positionals[0];
  if (!moduleKey) return listModules();
  const profile = loadAppProfile();

  if (values.done) {
    const sw = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'data', 'swagger', 'state.json'), 'utf8'));
    const brdIndex = path.join(ROOT_DIR, 'data', 'brd', 'index.json');
    const diffs = listDiffs(ROOT_DIR);
    if (!profile.modules.some((m) => m.key === moduleKey)) throw new Error(`Unknown module "${moduleKey}".`);
    const st = writeModuleState(ROOT_DIR, moduleKey, {
      generatedAt: new Date().toISOString(),
      specSha: sw.current?.sha,
      specVersion: sw.current?.apiVersion,
      brdGeneratedAt: fs.existsSync(brdIndex) ? JSON.parse(fs.readFileSync(brdIndex, 'utf8')).generatedAt : undefined,
      lastDiff: diffs.at(-1),
    });
    console.log(`Recorded in tests/generation-state.json: ${moduleKey} generated from spec ${st.specSha?.slice(0, 12) ?? '?'}${st.lastDiff ? `, diffs up to ${st.lastDiff}` : ''}.`);
    return;
  }

  for (const w of ageWarnings()) console.warn(`warning: ${w}`);
  let ctx = buildModuleContext({ rootDir: ROOT_DIR, profile, moduleKey, only: values.endpoint });
  if (values.uncovered) ctx = { ...ctx, endpoints: ctx.endpoints.filter((e) => !e.tests.length) };

  const outDir = path.join(ROOT_DIR, '.gen', moduleKey);
  fs.mkdirSync(outDir, { recursive: true });
  const command = `npm run generate -- ${process.argv.slice(2).join(' ')}`;
  const overview = writeBrief(ctx, outDir, command);

  const covered = ctx.endpoints.filter((e) => e.tests.length).length;
  const noBrd = ctx.endpoints.filter((e) => !e.brdPages.length);
  console.log(`Module ${ctx.module.key} (${ctx.module.title}): ${ctx.endpoints.length} endpoint(s), ${covered} with tests, ${ctx.endpoints.length - covered} without.`);
  console.log(`  sensitive (recent MFA): ${ctx.endpoints.filter((e) => e.sensitive).length}; public: ${ctx.endpoints.filter((e) => !e.authenticated).length}`);
  console.log(`  BRD: ${ctx.modulePages.length} page(s) mapped to the module; ${noBrd.length} endpoint(s) no BRD page mentions${noBrd.length ? ` (contract-only): ${noBrd.map((e) => e.endpoint).join(', ')}` : ''}`);
  console.log(`  existing specs: ${ctx.specs.files.length} file(s); next IDs ${ctx.specs.nextApiId}, ${ctx.specs.nextE2eId}`);
  if (ctx.specs.orphanTests.length) console.log(`  ${ctx.specs.orphanTests.length} test(s) call endpoints no longer in the spec: ${ctx.specs.orphanTests.map((t) => t.id).join(', ')}`);
  console.log(`\nBrief: ${path.relative(ROOT_DIR, overview).replace(/\\/g, '/')} (+ endpoints/*.md, context.json)`);
  console.log('Claude follows prompts/generate.md to write the specs, then: npm run verify && npm run generate -- ' + `${moduleKey} --done`);
}

try {
  main();
} catch (e) {
  console.error(`generate failed: ${(e as Error).message}`);
  process.exit(1);
}
