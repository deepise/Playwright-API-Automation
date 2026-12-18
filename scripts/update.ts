/**
 * npm run update                                     LOCAL ONLY
 *   (no module)            spec changes not yet applied, per module (from data/swagger/diff-*.json
 *                          newer than the module's lastDiff in tests/generation-state.json)
 *   -- <module>            write .gen/<module>/UPDATE.md (what changed per endpoint, which tests
 *                          touch it) + the generation brief for the endpoints that still exist
 *   -- <module> --diff <file>   use this diff file only (name in data/swagger/)
 *   -- <module> --done     record that the module's tests now reflect every diff listed
 *
 * A module that was never generated/updated has no lastDiff: only the latest diff is used.
 * This script edits NO tests. Claude Code does, following prompts/update.md (type
 * "update tests for <module>" or /update-tests <module>). Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { writeBrief } from '../src/core/generation/brief';
import { buildModuleContext } from '../src/core/generation/module-context';
import {
  collectChanges, pendingDiffs as pendingFor, profileCodeUsing, touchingTests, type EndpointChange,
} from '../src/core/generation/pending';
import { scanSpecs } from '../src/core/generation/spec-scan';
import { listDiffs, writeModuleState } from '../src/core/generation/state';
import { normalizeSpec } from '../src/core/swagger/openapi';
import { assertLocalOnly } from './lib/ci-guard';
import { parseCliArgs } from './lib/cli-args';

assertLocalOnly('update');

const SWAGGER = path.join(ROOT_DIR, 'data', 'swagger');
const pendingDiffs = (moduleKey: string, only?: string) => pendingFor(ROOT_DIR, moduleKey, only);
const collect = (moduleKey: string, diffNames: string[]) => collectChanges(ROOT_DIR, loadAppProfile().modules, moduleKey, diffNames);

const fmt = (v: unknown) => (v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v));
const cell = (v: unknown) => fmt(v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

function overview() {
  const profile = loadAppProfile();
  const all = listDiffs(ROOT_DIR);
  if (!all.length) {
    console.log('No spec diffs yet (data/swagger/diff-*.json). Run npm run fetch:swagger; a diff is written when the spec changes.');
    return;
  }
  let any = false;
  for (const m of profile.modules) {
    const diffs = pendingDiffs(m.key);
    if (!diffs.length) continue;
    const changes = collect(m.key, diffs);
    if (!changes.length) continue;
    any = true;
    const n = (s: EndpointChange['status']) => changes.filter((c) => c.status === s).length;
    const breaking = changes.reduce((k, c) => k + c.changes.filter((x) => x.breaking).length, 0) + n('removed');
    console.log(`  ${m.key.padEnd(28)} added ${n('added')}, changed ${n('changed')}, removed ${n('removed')}; breaking ${breaking}   (${diffs.length} diff(s))`);
  }
  if (!any) console.log('All modules are up to date with the spec diffs.');
  else console.log('\nNext: npm run update -- <module>   (or ask Claude: "update tests for <module>")');
}

function main() {
  const { values, positionals } = parseCliArgs({ diff: { type: 'string' }, done: { type: 'boolean' } }, 1);
  const moduleKey = positionals[0];
  if (!moduleKey) return overview();
  const profile = loadAppProfile();
  if (!profile.modules.some((m) => m.key === moduleKey)) throw new Error(`Unknown module "${moduleKey}". Modules: ${profile.modules.map((m) => m.key).join(', ')}`);

  const diffs = pendingDiffs(moduleKey, values.diff);
  if (values.done) {
    if (!diffs.length) return console.log(`${moduleKey}: nothing pending.`);
    writeModuleState(ROOT_DIR, moduleKey, { updatedAt: new Date().toISOString(), lastDiff: diffs.at(-1) });
    console.log(`Recorded in tests/generation-state.json: ${moduleKey} reflects spec diffs up to ${diffs.at(-1)}.`);
    return;
  }
  if (!diffs.length) return console.log(`${moduleKey}: no spec diff newer than the last one applied. Nothing to update.`);

  const changes = collect(moduleKey, diffs);
  if (!changes.length) return console.log(`${moduleKey}: the pending diff(s) ${diffs.join(', ')} do not touch this module. Record it with --done.`);

  const files = scanSpecs(ROOT_DIR, ['tests/api', 'tests/e2e']);
  const testsFor = (c: EndpointChange) =>
    touchingTests(files, c).map((t) => `${t.id ?? '(no ID)'} (\`${t.file}:${t.line}\`)${t.viaHelper ? ' via a helper in the file' : ''}`);
  const codeUsing = (c: EndpointChange) => profileCodeUsing(ROOT_DIR, profile.dir, c);

  const specFile = path.join(SWAGGER, 'current.json');
  const currentKeys = new Set(normalizeSpec(JSON.parse(fs.readFileSync(specFile, 'utf8'))).operations.map((o) => o.key));
  const notInSpec = changes.filter((c) => c.status !== 'removed' && !currentKeys.has(c.key));
  const live = changes.filter((c) => c.status !== 'removed' && currentKeys.has(c.key)).map((c) => c.key);
  const outDir = path.join(ROOT_DIR, '.gen', moduleKey);
  fs.mkdirSync(outDir, { recursive: true });
  if (live.length) {
    const ctx = buildModuleContext({ rootDir: ROOT_DIR, profile, moduleKey, only: live });
    writeBrief(ctx, outDir, `npm run update -- ${moduleKey}`);
  }

  const out: string[] = [];
  out.push(`# Spec changes to apply: ${moduleKey}`, '');
  out.push(`Generated ${new Date().toISOString()} by \`npm run update -- ${process.argv.slice(2).join(' ')}\`. Instructions: \`prompts/update.md\`.`, '');
  out.push(`Diffs (oldest first): ${diffs.map((d) => `\`data/swagger/${d}\``).join(', ')}`, '');
  out.push(live.length ? `Endpoint briefs for added/changed endpoints: \`.gen/${moduleKey}/README.md\` and \`endpoints/\`.` : '_Only removals._', '');
  if (notInSpec.length) {
    out.push(`**Not in the current spec any more** (a later spec dropped them; treat as removed): ${notInSpec.map((c) => `\`${c.endpoint}\``).join(', ')}`, '');
  }
  for (const c of changes) {
    out.push(`## ${c.status.toUpperCase()}: ${c.endpoint}`, '');
    if (c.previousEndpoint) out.push(`Previously \`${c.previousEndpoint}\` (path parameter renamed).`, '');
    const code = codeUsing(c);
    if (code.length) out.push(`**Also used by app code outside the specs:** ${code.map((f) => `\`${f}\``).join(', ')}. Update it first: every test depends on it (e.g. the login flow).`, '');
    const tests = testsFor(c);
    out.push(`Tests touching it: ${tests.length ? '' : '_none_'}`);
    for (const t of tests) out.push(`- ${t}`);
    out.push('');
    if (c.changes.length) {
      out.push('| Breaking | Area | Location | Field | Change | From | To |', '|---|---|---|---|---|---|---|');
      for (const x of c.changes) out.push(`| ${x.breaking ? '**yes**' : ''} | ${x.area} | ${cell(x.location)} | ${cell(x.field)} | ${x.kind} | ${cell(x.from)} | ${cell(x.to)} |`);
      out.push('');
    }
  }
  const file = path.join(outDir, 'UPDATE.md');
  fs.writeFileSync(file, out.join('\n'));

  const n = (s: EndpointChange['status']) => changes.filter((c) => c.status === s).length;
  console.log(`${moduleKey}: ${diffs.length} diff(s) pending; added ${n('added')}, changed ${n('changed')}, removed ${n('removed')}.`);
  for (const c of changes) {
    const code = codeUsing(c);
    console.log(`  ${c.status.padEnd(8)} ${c.endpoint}  (${testsFor(c).length} test(s), ${c.changes.filter((x) => x.breaking).length} breaking change(s))${code.length ? `  also used by ${code.join(', ')}` : ''}`);
  }
  if (notInSpec.length) console.log(`  warning: not in the current spec any more: ${notInSpec.map((c) => c.endpoint).join(', ')}`);
  console.log(`\nUpdate brief: ${path.relative(ROOT_DIR, file).replace(/\\/g, '/')}`);
  console.log(`Claude follows prompts/update.md, then: npm run verify && npm run update -- ${moduleKey} --done`);
}

try {
  main();
} catch (e) {
  console.error(`update failed: ${(e as Error).message}`);
  process.exit(1);
}
