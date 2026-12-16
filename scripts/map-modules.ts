/**
 * Sets up the app profile's MODULES, BRD page mapping and SENSITIVE ENDPOINTS from the real API
 * spec and BRD (local only).
 *
 *   npm run modules:suggest   preview everything below. Changes nothing.
 *   npm run modules:apply     write it into config/apps/<APP_PROFILE>/app.profile.ts (backup in
 *                             .work/), then run fetch:brd and the check.
 *   npm run modules:check     run fetch:brd again, then report what still needs fixing.
 *                             Use it after every manual edit of the profile.
 *
 * What it works out:
 *  1. Modules: one per Swagger tag (or path prefix when untagged). Keeps the auth module and every
 *     module already in the profile that matches API operations (your edits stay). Drops modules
 *     that match no API operation, unless their test folders already hold test cases.
 *  2. BRD pages -> modules by CONTENT: a page that mentions API paths belongs to the module(s)
 *     owning those paths (brd.pageIds). A title-pattern match is overruled (brd.excludePageIds)
 *     when the page clearly documents another module's APIs and none of that module's.
 *     Pages without API paths keep title matching. Parent pages are never auto-mapped (that would
 *     map their whole subtree), nor overview pages that mention many modules a little each.
 *  3. sensitiveEndpoints: when the profile sets sensitiveEndpointsFromSpec { status, code }, every
 *     operation whose documented `status` response mentions `code` (e.g. 403 / "2009").
 *
 * Needs data/swagger/current.json (npm run fetch:swagger); BRD parts need data/brd/index.json
 * (npm run fetch:brd). Generic: everything comes from the spec, the BRD and the profile.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../config/env';
import { endpointMatches, loadAppProfile, type LoadedProfile } from '../src/core/config/app-profile';
import { appProfileSchema, type ModuleDef } from '../src/core/config/app-profile.schema';
import { modulesForBrdPage, modulesForOperation, type BrdPageRef } from '../src/core/config/module-mapping';
import { deref, normalizeSpec, type NormalizedOperation } from '../src/core/swagger/openapi';
import { assertLocalOnly } from './lib/ci-guard';

assertLocalOnly('map-modules');

const SPEC_FILE = path.join(ROOT_DIR, 'data', 'swagger', 'current.json');
const BRD_DIR = path.join(ROOT_DIR, 'data', 'brd');
const BRD_INDEX = path.join(BRD_DIR, 'index.json');
const WORK = path.join(ROOT_DIR, '.work');

interface BrdIndexPage extends BrdPageRef {
  modules: string[];
  file: string;
  parentId: string | null;
}
interface BrdIndex {
  pages: Record<string, BrdIndexPage>;
  order: string[];
  rootPageIds: string[];
}
interface Spec {
  raw: unknown;
  ops: NormalizedOperation[];
}

// ---------------------------------------------------------------------------- loading

function loadSpec(): Spec {
  if (!fs.existsSync(SPEC_FILE)) fail('data/swagger/current.json not found. Run: npm run fetch:swagger');
  const raw = JSON.parse(fs.readFileSync(SPEC_FILE, 'utf8')) as unknown;
  return { raw, ops: normalizeSpec(raw).operations };
}

function loadBrd(): BrdIndex | undefined {
  if (!fs.existsSync(BRD_INDEX)) return undefined;
  return JSON.parse(fs.readFileSync(BRD_INDEX, 'utf8')) as BrdIndex;
}

function authModuleKey(profile: LoadedProfile): string | undefined {
  return profile.auth.module;
}

/** Module folders that already hold test cases (never drop those modules). */
function modulesWithTests(): Set<string> {
  const out = new Set<string>();
  for (const root of ['api', 'e2e']) {
    const dir = path.join(ROOT_DIR, 'tests', root);
    if (!fs.existsSync(dir)) continue;
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      if (d.isDirectory() && !d.name.startsWith('_') && fs.readdirSync(path.join(dir, d.name)).some((f) => f.endsWith('.spec.ts'))) out.add(d.name);
    }
  }
  return out;
}

function fail(msg: string): never {
  console.error(`map-modules: ${msg}`);
  process.exit(1);
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

// ---------------------------------------------------------------------------- 1. modules from tags

/** Words that describe the code, not the business area ("lead-controller" -> "lead"). */
const NOISE = new Set(['api', 'apis', 'controller', 'controllers', 'resource', 'resources', 'endpoint', 'endpoints', 'service', 'services', 'rest', 'v1', 'v2', 'v3', 'management', 'mgmt', 'module', 'modules']);

const words = (s: string) =>
  s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !NOISE.has(w));

const stem = (w: string) => (w.length > 4 && !w.endsWith('ss') ? w.replace(/(ies|es|s)$/, '') : w);

function keyFor(name: string): string {
  const k = words(name).join('-') || 'module';
  return /^[a-z]/.test(k) ? k : `m-${k}`;
}

const titleFor = (name: string) => words(name).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ') || name;

/** BRD title pattern: words in order, last one stemmed ("Sales Orders" -> "sales.?order"). */
function patternFor(name: string): string {
  const w = words(name);
  if (!w.length) return name.toLowerCase();
  return [...w.slice(0, -1), stem(w[w.length - 1]!)].join('.?');
}

/** "/api/v1/leads/{id}/notes" -> "/api/v1/leads" (version/api segments kept, stops at the first business segment). */
function basePrefix(p: string): string {
  const out: string[] = [];
  for (const s of p.split('/').filter(Boolean)) {
    if (s.startsWith('{')) break;
    out.push(s);
    if (!/^(api|v\d+(\.\d+)?|rest|public|internal)$/i.test(s)) break;
  }
  return `/${out.join('/')}`;
}

interface ModuleStep {
  modules: ModuleDef[];
  kept: string[];
  added: string[];
  dropped: Array<{ key: string; reason: string }>;
}

function modulesFromTags(profile: LoadedProfile, ops: NormalizedOperation[]): ModuleStep {
  const auth = authModuleKey(profile);
  const withTests = modulesWithTests();
  const live = new Set(ops.flatMap((op) => modulesForOperation(op, profile.modules)));

  const kept: ModuleDef[] = [];
  const dropped: ModuleStep['dropped'] = [];
  for (const m of profile.modules) {
    if (live.has(m.key) || m.key === auth || withTests.has(m.key)) kept.push(clone(m));
    else dropped.push({ key: m.key, reason: 'matches no API operation' });
  }

  const groups = new Map<string, { name: string; tags: Set<string>; prefixes: Set<string> }>();
  for (const op of ops) {
    if (modulesForOperation(op, kept).length) continue;
    const tag = op.tags[0];
    const name = tag ?? basePrefix(op.path).split('/').filter(Boolean).pop() ?? 'root';
    const key = keyFor(name);
    const g = groups.get(key) ?? { name, tags: new Set<string>(), prefixes: new Set<string>() };
    if (tag) g.tags.add(tag);
    else g.prefixes.add(basePrefix(op.path));
    groups.set(key, g);
  }

  const taken = new Set(kept.map((m) => m.key));
  const added: ModuleDef[] = [];
  for (const [key0, g] of groups) {
    let key = key0;
    for (let i = 2; taken.has(key); i++) key = `${key0}-${i}`;
    taken.add(key);
    added.push({
      key,
      title: titleFor(g.name),
      swagger: { tags: [...g.tags], pathPrefixes: [...g.prefixes] },
      brd: { pageIds: [], titlePatterns: [patternFor(g.name)], excludePageIds: [] },
    });
  }
  added.sort((a, b) => a.key.localeCompare(b.key));
  return { modules: [...kept, ...added], kept: kept.map((m) => m.key), added: added.map((m) => m.key), dropped };
}

// ---------------------------------------------------------------------------- 2. BRD pages by content

const isParam = (s: string) => /^\{.+\}$/.test(s) || s.startsWith(':');
const segEq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase() || isParam(a) || isParam(b);
/** Path segments without leading "api" / "v1" so "/identity/me" and "/api/v1/identity/me" compare equal. */
function segments(p: string): string[] {
  const s = p.split('?')[0]!.split('/').filter(Boolean);
  while (s.length && /^(api|v\d+(\.\d+)?)$/i.test(s[0]!)) s.shift();
  return s;
}

/** Path-like tokens in markdown ("/api/v1/x/{id}", "/identity/me"), not URLs. */
function pathRefs(markdown: string): string[] {
  const body = markdown.replace(/^---[\s\S]*?\n---\n/, '');
  const out: string[] = [];
  for (const m of body.matchAll(/(?<![\w.:/])\/[A-Za-z][\w\-.{}:]*(?:\/[\w\-.{}:]+)*/g)) {
    out.push(m[0].replace(/[.,:;]+$/, ''));
  }
  return out;
}

interface PageEvidence {
  page: BrdIndexPage;
  scores: Map<string, number>;
  total: number;
}

function pageEvidence(page: BrdIndexPage, ops: Array<{ op: NormalizedOperation; segs: string[]; modules: string[] }>): PageEvidence {
  const file = path.join(BRD_DIR, page.file);
  const scores = new Map<string, number>();
  let total = 0;
  if (!fs.existsSync(file)) return { page, scores, total };
  for (const ref of pathRefs(fs.readFileSync(file, 'utf8'))) {
    const rs = segments(ref);
    if (!rs.length) continue;
    let hit = ops.filter((o) => o.segs.length === rs.length && rs.every((s, i) => segEq(s, o.segs[i]!)));
    if (!hit.length) hit = ops.filter((o) => o.segs.length > rs.length && rs.every((s, i) => segEq(s, o.segs[i]!)));
    const mods = new Set(hit.flatMap((o) => o.modules));
    if (!mods.size) continue;
    total++;
    for (const m of mods) scores.set(m, (scores.get(m) ?? 0) + 1);
  }
  return { page, scores, total };
}

interface BrdStep {
  modules: ModuleDef[];
  changes: string[];
  parentsSkipped: string[];
}

function mapPagesByContent(modules0: ModuleDef[], ops: NormalizedOperation[], brd: BrdIndex): BrdStep {
  const modules = clone(modules0);
  const opIndex = ops.map((op) => ({ op, segs: segments(op.path), modules: modulesForOperation(op, modules) }));
  const hasChildren = new Set(Object.values(brd.pages).map((p) => p.parentId).filter((x): x is string => !!x));
  const roots = new Set(brd.rootPageIds);
  const changes: string[] = [];
  const parentsSkipped: string[] = [];

  for (const id of brd.order) {
    const page = brd.pages[id]!;
    const ev = pageEvidence(page, opIndex);
    if (!ev.total) continue; // no API paths: title matching decides
    const top = Math.max(...ev.scores.values());
    const chosen = [...ev.scores].filter(([, n]) => n >= Math.max(1, top / 2)).map(([k]) => k);
    const current = modulesForBrdPage(page, modules);
    const evidence = [...ev.scores].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');

    if (hasChildren.has(id) || roots.has(id)) {
      if (chosen.some((c) => !current.includes(c))) parentsSkipped.push(`(parent page, not auto-mapped) "${page.title}" (page id ${id}): mentions ${evidence}`);
      continue;
    }
    // Overview pages (status tables, API indexes) mention many modules a little each: no single owner.
    const sum = [...ev.scores.values()].reduce((a, b) => a + b, 0);
    if (ev.scores.size >= 5 && top / sum < 0.35) {
      parentsSkipped.push(`(overview page, not auto-mapped) "${page.title}" (page id ${id}): mentions ${ev.scores.size} modules, ${evidence}`);
      continue;
    }
    for (const c of chosen) {
      const m = modules.find((x) => x.key === c)!;
      if (current.includes(c) || m.brd.excludePageIds.includes(id)) continue;
      m.brd.pageIds.push(id);
      changes.push(`"${page.title}" -> + ${c}   (API paths mentioned: ${evidence})`);
    }
    const ids = [id, ...page.ancestors.map((a) => a.pageId)];
    for (const k of current) {
      if (chosen.includes(k) || ev.scores.get(k) || ev.total < 2) continue;
      const m = modules.find((x) => x.key === k)!;
      if (m.brd.pageIds.some((p) => ids.includes(p))) continue; // listed explicitly: your choice wins
      m.brd.excludePageIds.push(id);
      changes.push(`"${page.title}" -> - ${k}   (its title matched, but it mentions none of ${k}'s APIs; mentions ${evidence})`);
    }
  }
  return { modules, changes, parentsSkipped };
}

// ---------------------------------------------------------------------------- 3. sensitive endpoints

function sensitiveFromSpec(spec: Spec, rule: { status: number; code: string }): string[] {
  const code = rule.code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(^|[^0-9A-Za-z])${code}([^0-9A-Za-z]|$)`);
  const paths = ((spec.raw as { paths?: Record<string, Record<string, { responses?: Record<string, unknown> }>> }).paths ?? {});
  const out: string[] = [];
  for (const op of spec.ops) {
    const res = paths[op.path]?.[op.method.toLowerCase()]?.responses?.[String(rule.status)];
    if (res === undefined) continue;
    const resolved = deref(spec.raw as never, res);
    if (resolved !== undefined && re.test(JSON.stringify(resolved))) out.push(op.endpoint);
  }
  return out.sort();
}

// ---------------------------------------------------------------------------- report

function report(profile: LoadedProfile, modules: ModuleDef[], spec: Spec, brd: BrdIndex | undefined, sensitive: string[], opts: { indexMapping: boolean }) {
  const { ops } = spec;
  const opsBy = new Map<string, number>();
  const noModule: string[] = [];
  const overlaps: string[] = [];
  for (const op of ops) {
    const ms = modulesForOperation(op, modules);
    if (!ms.length) noModule.push(op.endpoint);
    if (ms.length > 1) overlaps.push(`${op.endpoint} -> ${ms.join(', ')}`);
    for (const m of ms) opsBy.set(m, (opsBy.get(m) ?? 0) + 1);
  }

  const pagesBy = new Map<string, string[]>();
  const unmapped: BrdIndexPage[] = [];
  if (brd) {
    for (const id of brd.order) {
      const page = brd.pages[id]!;
      // After fetch:brd the index holds the real mapping; for a preview, compute it with the plan.
      const ms = opts.indexMapping ? page.modules : modulesForBrdPage(page, modules);
      if (!ms.length) unmapped.push(page);
      for (const m of ms) pagesBy.set(m, [...(pagesBy.get(m) ?? []), page.title]);
    }
  }

  const auth = authModuleKey(profile);
  console.log(`\n${'Module'.padEnd(28)} ${'API ops'.padStart(7)}  ${'BRD pages'.padStart(9)}  ${'Sensitive'.padStart(9)}`);
  for (const m of modules) {
    const pages = brd ? String(pagesBy.get(m.key)?.length ?? 0) : '-';
    const sens = sensitive.filter((e) => modulesForOperation(opFor(ops, e) ?? { path: '', tags: [] }, [m]).length).length;
    console.log(`${m.key.padEnd(28)} ${String(opsBy.get(m.key) ?? 0).padStart(7)}  ${pages.padStart(9)}  ${String(sens).padStart(9)}`);
  }

  const problems: string[] = [];
  for (const m of modules) {
    if (!opsBy.get(m.key)) problems.push(`module "${m.key}" matches no API operation: fix swagger.tags / pathPrefixes, or remove it${m.key === auth ? ' (it is the auth module: check its tags)' : ''}.`);
    if (brd && !pagesBy.get(m.key)?.length) problems.push(`module "${m.key}" has no BRD page: its tests will be contract-only unless you add brd.titlePatterns or brd.pageIds.`);
  }
  if (noModule.length) problems.push(`${noModule.length} API operation(s) belong to no module: ${noModule.slice(0, 8).join(', ')}${noModule.length > 8 ? ', ...' : ''}`);
  if (overlaps.length) problems.push(`${overlaps.length} API operation(s) are in more than one module (fine if intended): ${overlaps.slice(0, 5).join('; ')}${overlaps.length > 5 ? '; ...' : ''}`);
  const roots = new Set(brd?.rootPageIds ?? []);
  const realUnmapped = unmapped.filter((p) => !roots.has(p.pageId));
  if (realUnmapped.length) {
    problems.push(
      `${realUnmapped.length} BRD page(s) are in no module (fine for general pages like error codes, glossary or overview):\n` +
        realUnmapped.map((p) => `      - "${p.title}" (page id ${p.pageId})`).join('\n'),
    );
  }
  const deadSensitive = sensitive.filter((pat) => !ops.some((op) => endpointMatches(op.endpoint, pat)));
  if (deadSensitive.length) problems.push(`${deadSensitive.length} sensitiveEndpoints entr${deadSensitive.length === 1 ? 'y matches' : 'ies match'} no API operation: ${deadSensitive.slice(0, 8).join(', ')}${deadSensitive.length > 8 ? ', ...' : ''}`);
  if (!profile.sensitiveEndpointsFromSpec && !sensitive.length) problems.push('no sensitiveEndpoints: set sensitiveEndpointsFromSpec { status, code } in the profile, or list them by hand.');
  if (!brd) problems.push('data/brd/index.json not found: BRD mapping not checked (run npm run fetch:brd).');

  console.log(problems.length ? `\nTo look at (${problems.length}):` : '\nLooks right: every module has API operations and BRD pages, and every page is mapped.');
  for (const p of problems) console.log(`  - ${p}`);
  return problems.length;
}

const opFor = (ops: NormalizedOperation[], endpoint: string) => ops.find((o) => o.endpoint === endpoint);

// ---------------------------------------------------------------------------- writing the profile

const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const arr = (a: string[]) => `[${a.map(q).join(', ')}]`;

function modulesToTs(modules: ModuleDef[]): string {
  const items = modules.map((m) => {
    const lines = [`      key: ${q(m.key)},`, `      title: ${q(m.title)},`];
    if (m.description) lines.push(`      description: ${q(m.description)},`);
    lines.push(`      swagger: { tags: ${arr(m.swagger.tags)}, pathPrefixes: ${arr(m.swagger.pathPrefixes)} },`);
    const brd = [`titlePatterns: ${arr(m.brd.titlePatterns)}`, `pageIds: ${arr(m.brd.pageIds)}`];
    if (m.brd.excludePageIds.length) brd.push(`excludePageIds: ${arr(m.brd.excludePageIds)}`);
    lines.push(`      brd: { ${brd.join(', ')} },`);
    return `    {\n${lines.join('\n')}\n    },`;
  });
  return `[\n${items.join('\n')}\n  ]`;
}

const listToTs = (items: string[]) => (items.length ? `[\n${items.map((i) => `    ${q(i)},`).join('\n')}\n  ]` : '[]');

/** Index range of the `<key>: [ ... ]` array literal (skips strings and comments). */
function findArray(src: string, key: string): [number, number] {
  const m = new RegExp(`\\b${key}\\s*:\\s*\\[`).exec(src);
  if (!m) fail(`could not find "${key}: [" in the app profile`);
  const start = m.index + m[0].length - 1;
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i]!;
    if (c === '/' && src[i + 1] === '/') {
      const end = src.indexOf('\n', i);
      i = end < 0 ? src.length : end;
    } else if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      i = end < 0 ? src.length : end + 1;
    } else if (c === "'" || c === '"' || c === '`') {
      for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++;
    } else if (c === '[') depth++;
    else if (c === ']' && --depth === 0) return [start, i + 1];
  }
  fail(`could not find the end of the ${key} array in the app profile`);
}

function replaceArray(src: string, key: string, text: string): string {
  const [a, b] = findArray(src, key);
  return src.slice(0, a) + text + src.slice(b);
}

function writeProfile(profile: LoadedProfile, modules: ModuleDef[], sensitive: string[] | undefined) {
  const file = path.join(profile.dir, 'app.profile.ts');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const raw = require(file).default as Record<string, unknown>;
  const check = appProfileSchema.safeParse({ ...raw, modules, ...(sensitive ? { sensitiveEndpoints: sensitive } : {}) });
  if (!check.success) fail(`the result would make the profile invalid:\n${check.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')}`);

  const original = fs.readFileSync(file, 'utf8');
  let src = replaceArray(original, 'modules', modulesToTs(modules));
  if (sensitive) src = replaceArray(src, 'sensitiveEndpoints', listToTs(sensitive));
  fs.mkdirSync(WORK, { recursive: true });
  const backup = path.join(WORK, `app.profile.${profile.key}.${new Date().toISOString().replace(/[:.]/g, '-')}.backup.ts`);
  fs.writeFileSync(backup, original);
  fs.writeFileSync(file, src);
  console.log(`\nWrote ${path.relative(ROOT_DIR, file)}: ${modules.length} module(s)${sensitive ? `, ${sensitive.length} sensitive endpoint(s)` : ''} (backup: ${path.relative(ROOT_DIR, backup)})`);
}

// ---------------------------------------------------------------------------- main

function runFetchBrd(): void {
  console.log('\n> npm run fetch:brd\n');
  const r = spawnSync('npx', ['tsx', 'scripts/fetch-brd.ts'], { cwd: ROOT_DIR, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) fail('fetch:brd failed (see above). Fix it, then run npm run modules:check.');
}

function main() {
  const mode = process.argv[2] ?? 'suggest';
  if (!['suggest', 'apply', 'check'].includes(mode)) fail(`unknown mode "${mode}" (suggest | apply | check)`);
  const profile = loadAppProfile();
  const spec = loadSpec();

  if (mode === 'check') {
    runFetchBrd();
    console.log(`\nModule check for profile "${profile.key}" (${spec.ops.length} API operations):`);
    const n = report(profile, profile.modules, spec, loadBrd(), profile.sensitiveEndpoints, { indexMapping: true });
    console.log(n ? '\nFix what you want in the app profile, then run npm run modules:check again. Items marked "fine" can stay.' : '\nNext: npm run validate:tests');
    return;
  }

  // 1. modules
  const step1 = modulesFromTags(profile, spec.ops);
  console.log(`Profile "${profile.key}", ${spec.ops.length} API operations.\n\n1) Modules from Swagger tags`);
  console.log(`   keep:  ${step1.kept.join(', ') || '-'}`);
  console.log(`   add:   ${step1.added.join(', ') || '-'}`);
  console.log(`   drop:  ${step1.dropped.map((d) => `${d.key} (${d.reason})`).join(', ') || '-'}`);

  // 2. BRD pages by content
  const brd = loadBrd();
  let modules = step1.modules;
  console.log('\n2) BRD pages mapped by the API paths they mention');
  if (!brd) console.log('   skipped: data/brd/index.json not found (run npm run fetch:brd)');
  else {
    const step2 = mapPagesByContent(step1.modules, spec.ops, brd);
    modules = step2.modules;
    for (const c of step2.changes) console.log(`   ${c}`);
    if (!step2.changes.length) console.log('   no changes');
    for (const p of step2.parentsSkipped) console.log(`   ${p}`);
  }

  // 3. sensitive endpoints
  console.log('\n3) Sensitive endpoints (need the fresh token)');
  let sensitive: string[] | undefined;
  const rule = profile.sensitiveEndpointsFromSpec;
  if (!rule) console.log('   skipped: set sensitiveEndpointsFromSpec { status, code } in the profile to detect them from the spec');
  else {
    sensitive = sensitiveFromSpec(spec, rule);
    const before = new Set(profile.sensitiveEndpoints);
    const plus = sensitive.filter((s) => !before.has(s));
    const minus = profile.sensitiveEndpoints.filter((s) => !sensitive!.includes(s));
    console.log(`   ${sensitive.length} operation(s) document ${rule.status} / ${rule.code}: +${plus.length} new, -${minus.length} removed`);
    for (const s of plus.slice(0, 60)) console.log(`   + ${s}`);
    if (plus.length > 60) console.log(`   + ... ${plus.length - 60} more`);
    for (const s of minus) console.log(`   - ${s}`);
  }

  report(profile, modules, spec, brd, sensitive ?? profile.sensitiveEndpoints, { indexMapping: false });

  if (mode === 'suggest') {
    console.log('\nNothing changed. To write this into the app profile and re-check: npm run modules:apply');
    return;
  }
  const modulesChanged = JSON.stringify(modules) !== JSON.stringify(profile.modules);
  const sensitiveChanged = !!sensitive && JSON.stringify(sensitive) !== JSON.stringify(profile.sensitiveEndpoints);
  if (!modulesChanged && !sensitiveChanged) console.log('\nThe profile is already up to date; nothing to write.');
  else writeProfile(profile, modules, sensitiveChanged ? sensitive : undefined);

  // Fresh process: the profile file just changed.
  const r = spawnSync('npx', ['tsx', 'scripts/map-modules.ts', 'check'], { cwd: ROOT_DIR, stdio: 'inherit', shell: process.platform === 'win32' });
  process.exitCode = r.status ?? 1;
}

main();
