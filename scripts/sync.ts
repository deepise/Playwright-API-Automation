/**
 * npm run sync                 LOCAL ONLY. Run it after a deployment.
 *   1. fetches the live spec (fetch:swagger: diff + rotation) and the BRD (fetch:brd, incremental);
 *   2. works out, per module, what the tests still need:
 *        - modules with no tests, and endpoints without tests  -> setup   (new / uncovered)
 *        - endpoints added by spec diffs not yet applied      -> generate
 *        - changed/removed endpoints that tests or app code use -> update
 *        - endpoints no module claims                          -> map them first (modules:apply)
 *        - BRD pages that changed, per module                   -> re-read during the work
 *   3. writes .gen/sync/PLAN.md, plan.json and PROMPT.txt, and prints the prompt to paste into
 *      Claude Code. The prompt names the skill: /setup-tests, /generate-tests, /update-tests or
 *      /sync-tests (added AND changed). On Windows the prompt is also copied to the clipboard.
 *
 *   -- --offline   skip the fetches; re-plan from the data already in data/ (e.g. after modules:apply)
 *
 * Modules whose pending diffs touch nothing any test or app code uses are recorded as up to date
 * (lastDiff in tests/generation-state.json), so they do not come back every run.
 * This script writes no tests. Generic.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { modulesForOperation } from '../src/core/config/module-mapping';
import { collectChanges, pendingDiffs, profileCodeUsing, touchingTests, type EndpointChange } from '../src/core/generation/pending';
import { scanSpecs } from '../src/core/generation/spec-scan';
import { readGenerationState, writeModuleState } from '../src/core/generation/state';
import { normalizeSpec } from '../src/core/swagger/openapi';
import { assertLocalOnly } from './lib/ci-guard';
import { parseCliArgs } from './lib/cli-args';

assertLocalOnly('sync');

const SWAGGER = path.join(ROOT_DIR, 'data', 'swagger');
const BRD_INDEX = path.join(ROOT_DIR, 'data', 'brd', 'index.json');
const OUT = path.join(ROOT_DIR, '.gen', 'sync');
const rel = (f: string) => path.relative(ROOT_DIR, f).replace(/\\/g, '/');
const readJson = <T>(file: string): T | undefined => (fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as T) : undefined);

interface BrdIndex {
  generatedAt?: string;
  pages: Record<string, { pageId: string; title: string; version: number; file: string; modules: string[] }>;
}
interface SwaggerState {
  lastCheckedAt?: string;
  current?: { sha: string; apiVersion: string; fetchedAt: string; operations: number };
  previous?: { sha: string; apiVersion: string };
}

export type Skill = 'setup-tests' | 'generate-tests' | 'update-tests' | 'sync-tests';

interface ModulePlan {
  module: string;
  title: string;
  /** update: run `npm run update -- <module>` (covers added endpoints too); generate: only added endpoints. */
  action: 'update' | 'generate';
  command: string;
  diffs: string[];
  added: string[];
  updates: Array<{ endpoint: string; status: 'changed' | 'removed'; breaking: number; tests: string[]; appCode: string[] }>;
  brdChanged: string[];
}
interface Plan {
  generatedAt: string;
  spec: { from?: string; to?: string; sha?: string; operations?: number; fetchedAt?: string };
  brd: { generatedAt?: string; changedPages: number };
  skill: Skill | null;
  unmapped: string[];
  /** mode new: the module has no tests at all; uncovered: it has some, these endpoints have none. */
  setup: Array<{ module: string; title: string; mode: 'new' | 'uncovered'; endpoints: number; uncovered: number; brdPages: number; command: string }>;
  modules: ModulePlan[];
  noTestsTouched: Array<{ module: string; endpoint: string; status: string }>;
  recorded: string[];
  prompt: string | null;
}

function run(script: string) {
  const tsx = path.join(ROOT_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  console.log(`\n=== ${script} ===`);
  const r = spawnSync(process.execPath, [tsx, path.join('scripts', script)], { cwd: ROOT_DIR, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`${script} failed (exit ${r.status ?? r.signal}). Fix it and run npm run sync again: never generate from stale sources.`);
}

function copyToClipboard(text: string): boolean {
  const cmd = process.platform === 'win32' ? 'clip' : process.platform === 'darwin' ? 'pbcopy' : undefined;
  if (!cmd) return false;
  try {
    return spawnSync(cmd, [], { input: text, stdio: ['pipe', 'ignore', 'ignore'] }).status === 0;
  } catch {
    return false;
  }
}

function main() {
  const { values } = parseCliArgs({ offline: { type: 'boolean' } }, 0);
  const brdBefore = readJson<BrdIndex>(BRD_INDEX);
  if (!values.offline) {
    run('fetch-swagger.ts');
    run('fetch-brd.ts');
  }

  const profile = loadAppProfile();
  const specFile = path.join(SWAGGER, 'current.json');
  if (!fs.existsSync(specFile)) throw new Error('data/swagger/current.json not found: run npm run sync without --offline.');
  const spec = normalizeSpec(JSON.parse(fs.readFileSync(specFile, 'utf8')));
  const currentKeys = new Set(spec.operations.map((o) => o.key));
  const sw = readJson<SwaggerState>(path.join(SWAGGER, 'state.json')) ?? {};
  const brd = readJson<BrdIndex>(BRD_INDEX);
  const files = scanSpecs(ROOT_DIR, ['tests/api', 'tests/e2e']);
  const genState = readGenerationState(ROOT_DIR);

  // BRD pages whose version changed (or appeared) in this run, per module.
  const changedPages = brd && brdBefore
    ? Object.values(brd.pages).filter((p) => brdBefore.pages[p.pageId]?.version !== p.version)
    : [];

  const unmapped = spec.operations.filter((op) => !modulesForOperation(op, profile.modules).length).map((o) => o.endpoint);

  const plan: Plan = {
    generatedAt: new Date().toISOString(),
    spec: { from: sw.previous?.apiVersion, to: sw.current?.apiVersion, sha: sw.current?.sha, operations: spec.operations.length, fetchedAt: sw.lastCheckedAt },
    brd: { generatedAt: brd?.generatedAt, changedPages: changedPages.length },
    skill: null,
    unmapped,
    setup: [],
    modules: [],
    noTestsTouched: [],
    recorded: [],
    prompt: null,
  };

  for (const m of profile.modules) {
    const ops = spec.operations.filter((op) => modulesForOperation(op, profile.modules).includes(m.key));
    if (!ops.length) continue;
    const testsInModule = files.filter((f) => f.file.startsWith(`tests/api/${m.key}/`) || f.file.startsWith(`tests/e2e/${m.key}/`)).reduce((n, f) => n + f.tests.length, 0);
    const brdPages = brd ? Object.values(brd.pages).filter((p) => p.modules.includes(m.key)).length : 0;

    if (!testsInModule && !genState.modules[m.key]?.generatedAt) {
      plan.setup.push({ module: m.key, title: m.title, mode: 'new', endpoints: ops.length, uncovered: ops.length, brdPages, command: `npm run generate -- ${m.key}` });
      continue; // first-time generation covers whatever the diffs added
    }

    const diffs = pendingDiffs(ROOT_DIR, m.key);
    const changes: EndpointChange[] = diffs.length ? collectChanges(ROOT_DIR, profile.modules, m.key, diffs) : [];
    const added = changes.filter((c) => c.status === 'added' && currentKeys.has(c.key)).map((c) => c.endpoint);

    // Endpoints the module's tests left out earlier (not the ones a diff just added: those are
    // generated with the diff work below). Setup covers them too.
    const addedKeys = new Set(changes.filter((c) => c.status === 'added').map((c) => c.key));
    const uncovered = ops.filter((op) => !addedKeys.has(op.key) && !files.some((f) => f.tests.some((t) => t.subjects.includes(op.key)))).length;
    if (uncovered) {
      plan.setup.push({ module: m.key, title: m.title, mode: 'uncovered', endpoints: ops.length, uncovered, brdPages, command: `npm run generate -- ${m.key} --uncovered` });
    }
    const updates: ModulePlan['updates'] = [];
    for (const c of changes) {
      if (c.status === 'added' && currentKeys.has(c.key)) continue;
      const status = c.status === 'removed' || !currentKeys.has(c.key) ? 'removed' : 'changed';
      const tests = touchingTests(files, c).map((t) => t.id ?? `${t.file}:${t.line}`);
      const appCode = profileCodeUsing(ROOT_DIR, profile.dir, c);
      if (!tests.length && !appCode.length) {
        plan.noTestsTouched.push({ module: m.key, endpoint: c.endpoint, status });
        continue;
      }
      updates.push({ endpoint: c.endpoint, status, breaking: c.changes.filter((x) => x.breaking).length + (status === 'removed' ? 1 : 0), tests, appCode });
    }
    const brdChanged = changedPages.filter((p) => p.modules.includes(m.key)).map((p) => p.title);

    if (!added.length && !updates.length) {
      // Nothing for the tests to do. Mark the diffs applied so they do not come back, unless some
      // endpoints are still unmapped (once mapped they may belong here).
      if (diffs.length && !unmapped.length) {
        writeModuleState(ROOT_DIR, m.key, { lastDiff: diffs.at(-1) });
        plan.recorded.push(m.key);
      }
      continue;
    }
    const action = updates.length ? 'update' : 'generate';
    const command = action === 'update'
      ? `npm run update -- ${m.key}`
      : `npm run generate -- ${m.key} ${added.map((e) => `--endpoint "${e}"`).join(' ')}`;
    plan.modules.push({ module: m.key, title: m.title, action, command, diffs, added, updates, brdChanged });
  }

  // Which skill does the work.
  const nAdded = plan.modules.reduce((n, m) => n + m.added.length, 0);
  const nUpdates = plan.modules.reduce((n, m) => n + m.updates.length, 0);
  if (nAdded && nUpdates) plan.skill = 'sync-tests';
  else if (nAdded) plan.skill = 'generate-tests';
  else if (nUpdates) plan.skill = 'update-tests';
  else if (plan.setup.length || unmapped.length) plan.skill = 'setup-tests';

  plan.prompt = plan.skill ? buildPrompt(plan, nAdded, nUpdates) : null;
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'plan.json'), `${JSON.stringify(plan, null, 2)}\n`);
  fs.writeFileSync(path.join(OUT, 'PLAN.md'), renderPlan(plan));
  if (plan.prompt) fs.writeFileSync(path.join(OUT, 'PROMPT.txt'), `${plan.prompt}\n`);
  else if (fs.existsSync(path.join(OUT, 'PROMPT.txt'))) fs.rmSync(path.join(OUT, 'PROMPT.txt'));

  printSummary(plan, values.offline === true);
}

function buildPrompt(plan: Plan, nAdded: number, nUpdates: number): string {
  const mods = (list: string[]) => (list.length > 6 ? `${list.slice(0, 6).join(', ')} and ${list.length - 6} more` : list.join(', '));
  const version = plan.spec.from && plan.spec.to && plan.spec.from !== plan.spec.to ? ` (spec ${plan.spec.from} -> ${plan.spec.to})` : '';
  const fetched = (plan.spec.fetchedAt ?? plan.generatedAt).slice(0, 16).replace('T', ' ');
  const tail = `Plan: .gen/sync/PLAN.md. Sources were fetched by npm run sync at ${fetched} UTC; do not fetch again.`;
  const unmapped = plan.unmapped.length ? ` First map the ${plan.unmapped.length} endpoint(s) no module owns yet (step 1 of the procedure).` : '';
  const skillFile = `.claude/skills/${plan.skill}/SKILL.md`;
  const changed = plan.modules.map((m) => m.module);
  switch (plan.skill) {
    case 'sync-tests':
      return `/sync-tests Use the skill ${skillFile}: generate tests for the ${nAdded} added endpoint(s) and update the tests of the ${nUpdates} changed or removed endpoint(s)${version} in: ${mods(changed)}. Cover positive, negative and the important E2E flows.${unmapped} ${tail}`;
    case 'generate-tests':
      return `/generate-tests Use the skill ${skillFile}: generate tests for the ${nAdded} endpoint(s) added${version} in: ${mods(changed)}. Cover positive, negative and the important E2E flows.${unmapped} ${tail}`;
    case 'update-tests':
      return `/update-tests Use the skill ${skillFile}: update the tests of the ${nUpdates} changed or removed endpoint(s)${version} in: ${mods(changed)}.${unmapped} ${tail}`;
    case 'setup-tests':
      return `/setup-tests Use the skill ${skillFile}: generate tests for ${setupWhat(plan)}. One module at a time; cover positive, negative and the important E2E flows.${unmapped} ${tail}`;
    default:
      return '';
  }
}

/** "the 3 module(s) with no tests yet: a, b, c and the 47 endpoint(s) without tests in: d, e" */
function setupWhat(plan: Plan): string {
  const mods = (list: string[]) => (list.length > 6 ? `${list.slice(0, 6).join(', ')} and ${list.length - 6} more` : list.join(', '));
  const fresh = plan.setup.filter((s) => s.mode === 'new');
  const partial = plan.setup.filter((s) => s.mode === 'uncovered');
  const parts = [
    fresh.length && `the ${fresh.length} module(s) with no tests yet: ${mods(fresh.map((s) => s.module))}`,
    partial.length && `the ${partial.reduce((n, s) => n + s.uncovered, 0)} endpoint(s) still without tests in: ${mods(partial.map((s) => s.module))}`,
  ].filter(Boolean);
  return parts.length ? parts.join(', and ') : 'the modules those endpoints end up in';
}

function renderPlan(plan: Plan): string {
  const o: string[] = [];
  o.push('# Sync plan', '');
  o.push(`Written ${plan.generatedAt} by \`npm run sync\`. Procedure: \`prompts/sync.md\` (added/changed) and \`prompts/setup.md\` (modules without tests).`, '');
  o.push(`- Spec: ${plan.spec.to ?? '?'}${plan.spec.from && plan.spec.from !== plan.spec.to ? ` (previous ${plan.spec.from})` : ''}, ${plan.spec.operations} operations, sha \`${plan.spec.sha?.slice(0, 12) ?? '?'}\``);
  o.push(`- BRD: index of ${plan.brd.generatedAt ?? '?'}; ${plan.brd.changedPages} page(s) changed in this run`);
  o.push(`- Skill: ${plan.skill ? `\`/${plan.skill}\`` : 'none: nothing to do'}`, '');

  if (plan.unmapped.length) {
    o.push('## Endpoints no module owns yet (map them first)', '');
    o.push('Map them before anything else: `npm run modules:suggest`, check, `npm run modules:apply`, then `npm run sync -- --offline` to rebuild this plan. New modules then appear under "Modules without tests".', '');
    for (const e of plan.unmapped) o.push(`- \`${e}\``);
    o.push('');
  }
  if (plan.modules.length) {
    o.push('## Spec changes to apply (per module, in this order)', '');
    for (const m of plan.modules) {
      o.push(`### ${m.module} (${m.title}): ${m.action}`, '');
      o.push(`Brief: \`${m.command}\`; then \`npm run verify\` and \`npm run ${m.action} -- ${m.module} --done\`.`, '');
      o.push(`Diffs: ${m.diffs.map((d) => `\`${d}\``).join(', ')}`, '');
      if (m.added.length) {
        o.push('Added (generate their tests):');
        for (const e of m.added) o.push(`- \`${e}\``);
        o.push('');
      }
      if (m.updates.length) {
        o.push('Changed / removed (update the tests that use them):');
        for (const u of m.updates) {
          const who = [...u.tests, ...u.appCode.map((f) => `app code \`${f}\``)];
          o.push(`- ${u.status.toUpperCase()} \`${u.endpoint}\`${u.breaking ? `, ${u.breaking} breaking` : ''}: ${who.join(', ')}`);
        }
        o.push('');
      }
      if (m.brdChanged.length) {
        o.push(`BRD pages changed in this run (re-read them): ${m.brdChanged.join('; ')}`, '');
      }
    }
  }
  if (plan.setup.length) {
    o.push('## Endpoints without tests (`/setup-tests`)', '');
    o.push('*new*: the module has no tests at all. *uncovered*: it has tests, these endpoints have none (existing tests stay as they are; new IDs continue after the last one).', '');
    o.push('| Module | Mode | Endpoints | Without tests | BRD pages | Brief |', '|---|---|---|---|---|---|');
    for (const s of plan.setup) o.push(`| ${s.module} (${s.title}) | ${s.mode} | ${s.endpoints} | ${s.uncovered} | ${s.brdPages} | \`${s.command}\` |`);
    o.push('');
  }
  if (plan.noTestsTouched.length) {
    o.push('## Changes no test uses (nothing to update; covered when the endpoint gets tests)', '');
    for (const x of plan.noTestsTouched) o.push(`- ${x.module}: ${x.status} \`${x.endpoint}\``);
    o.push('');
  }
  if (plan.recorded.length) o.push(`Recorded as up to date with the spec diffs (nothing to change): ${plan.recorded.join(', ')}`, '');
  return o.join('\n');
}

function printSummary(plan: Plan, offline: boolean) {
  console.log('\n=== sync ===');
  if (offline) {
    const hours = plan.spec.fetchedAt ? (Date.now() - Date.parse(plan.spec.fetchedAt)) / 3_600_000 : Infinity;
    if (hours > 24) console.warn(`warning: --offline and the spec was last fetched ${Number.isFinite(hours) ? `${Math.round(hours)} h` : 'never'} ago.`);
  }
  console.log(`Spec ${plan.spec.to ?? '?'}: ${plan.spec.operations} operations. BRD pages changed: ${plan.brd.changedPages}.`);
  if (plan.unmapped.length) console.log(`  ${plan.unmapped.length} endpoint(s) belong to no module yet (Claude maps them first).`);
  for (const m of plan.modules) {
    console.log(`  ${m.module.padEnd(28)} ${m.action.padEnd(8)} added ${m.added.length}, changed/removed ${m.updates.length}${m.brdChanged.length ? `, BRD pages changed ${m.brdChanged.length}` : ''}`);
  }
  for (const s of plan.setup) {
    console.log(`  ${s.module.padEnd(28)} ${s.mode === 'new' ? 'no tests yet' : `${s.uncovered} of ${s.endpoints} endpoint(s) without tests`}`);
  }
  if (plan.noTestsTouched.length) console.log(`  ${plan.noTestsTouched.length} changed endpoint(s) no test uses (nothing to update).`);
  if (plan.recorded.length) console.log(`  recorded as up to date: ${plan.recorded.join(', ')}`);
  console.log(`\nPlan: ${rel(path.join(OUT, 'PLAN.md'))}`);

  if (!plan.prompt) {
    console.log('\nNothing to do: every module with tests is up to date with the spec.');
    return;
  }
  const copied = copyToClipboard(plan.prompt);
  const line = '-'.repeat(78);
  console.log(`\nPaste this into Claude Code${copied ? ' (already copied to the clipboard)' : ''}:\n${line}\n${plan.prompt}\n${line}`);
  if (plan.skill !== 'setup-tests' && plan.setup.length) {
    console.log(`\nAfterwards (or any time): /setup-tests  generates tests for ${setupWhat(plan)}.`);
  }
}

try {
  main();
} catch (e) {
  console.error(`sync failed: ${(e as Error).message}`);
  process.exit(1);
}
