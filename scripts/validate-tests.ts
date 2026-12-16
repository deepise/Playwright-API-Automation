/**
 * npm run validate:tests
 * Offline checks on every spec (no network, nothing is executed):
 *  - every spec file loads (playwright test --list)
 *  - every test title starts with a unique ID like "USERS-API-001" and has a type tag
 *    (@positive, @negative or @e2e)
 *  - files live in tests/api/<module>/ or tests/e2e/<module>/ for a module of the app profile
 *  - test.use({ role }) names a role of the profile
 *  - specs import test/expect from tests/fixtures (not @playwright/test), never read process.env
 *    (use requireEnv() or the user fixture) and never hard-code a token
 *  - warns when an api.<method>('/path') call is not in data/swagger/current.json (if present)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT_DIR } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { normalizePathKey, normalizeSpec } from '../src/core/swagger/openapi';

const ID = /^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d{3,})\b/;
const TYPE_TAGS = ['@positive', '@negative', '@e2e'];

interface JsonSpec { title: string; file: string; line: number; tags?: string[]; tests: Array<{ projectName: string }> }
interface JsonSuite { title: string; file?: string; specs?: JsonSpec[]; suites?: JsonSuite[] }
interface JsonReport { suites?: JsonSuite[]; errors?: Array<{ message?: string }> }

const errors: string[] = [];
const warnings: string[] = [];
const rel = (f: string) => path.relative(ROOT_DIR, path.isAbsolute(f) ? f : path.join(ROOT_DIR, 'tests', f)).replace(/\\/g, '/');

const profile = loadAppProfile();
const modules = new Set(profile.modules.map((m) => m.key));
const roles = new Set(profile.roles.list.map((r) => r.key));

// 1) Load every spec through Playwright (same transpiler and config as a real run).
const run = spawnSync('npx', ['playwright', 'test', '--list', '--reporter=json'], { cwd: ROOT_DIR, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 64 * 1024 * 1024 });
let report: JsonReport;
try {
  report = JSON.parse(run.stdout.slice(run.stdout.indexOf('{'))) as JsonReport;
} catch {
  console.error(`Could not list the specs:\n${run.stdout}\n${run.stderr}`);
  process.exit(1);
}
for (const e of report.errors ?? []) errors.push(`load error: ${(e.message ?? '').split('\n').slice(0, 6).join('\n    ')}`);

const specs: JsonSpec[] = [];
const walk = (s: JsonSuite) => {
  specs.push(...(s.specs ?? []));
  (s.suites ?? []).forEach(walk);
};
(report.suites ?? []).forEach(walk);

// 2) Titles, IDs, tags, folders.
const seen = new Map<string, string>();
const byProject = new Map<string, number>();
const byType = new Map<string, number>();
const files = new Set<string>();
for (const s of specs) {
  const file = rel(s.file);
  if (file.startsWith('tests/_setup/')) continue;
  files.add(file);
  for (const t of s.tests) byProject.set(t.projectName, (byProject.get(t.projectName) ?? 0) + 1);
  const where = `${file}:${s.line}`;
  const id = s.title.match(ID)?.[1];
  if (!id) errors.push(`${where} "${s.title}": title must start with a test ID like "USERS-API-001"`);
  else if (seen.has(id) && seen.get(id) !== where) errors.push(`${where}: duplicate test ID ${id} (also ${seen.get(id)})`);
  else seen.set(id, where);
  const tags = (s.tags ?? []).map((t) => (t.startsWith('@') ? t : `@${t}`));
  const type = TYPE_TAGS.find((t) => tags.includes(t));
  if (!type) warnings.push(`${where} ${id ?? ''}: no type tag (${TYPE_TAGS.join(', ')})`);
  byType.set(type ?? '(none)', (byType.get(type ?? '(none)') ?? 0) + 1);
  const m = file.match(/^tests\/(api|e2e)\/([^/]+)\//);
  if (!m) errors.push(`${where}: specs belong in tests/api/<module>/ or tests/e2e/<module>/`);
  else if (!modules.has(m[2]!)) errors.push(`${where}: folder "${m[2]}" is not a module of app profile "${profile.key}" (${[...modules].join(', ')})`);
}

// 3) Source rules, roles and endpoints.
let specKeys: Set<string> | undefined;
const specFile = path.join(ROOT_DIR, 'data', 'swagger', 'current.json');
if (fs.existsSync(specFile)) specKeys = new Set(normalizeSpec(JSON.parse(fs.readFileSync(specFile, 'utf8'))).operations.map((o) => o.key));
else warnings.push('data/swagger/current.json not found: endpoints not checked against the spec (run npm run fetch:swagger).');

const byRole = new Map<string, number>();
for (const file of files) {
  const src = fs.readFileSync(path.join(ROOT_DIR, file), 'utf8');
  const lineOf = (i: number) => src.slice(0, i).split('\n').length;
  const code = src.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, (c) => ' '.repeat(c.length));

  for (const m of code.matchAll(/from\s+['"]@playwright\/test['"]/g)) errors.push(`${file}:${lineOf(m.index!)}: import test/expect from the fixtures file (e.g. '../../fixtures'), not @playwright/test`);
  for (const m of code.matchAll(/process\.env/g)) errors.push(`${file}:${lineOf(m.index!)}: do not read process.env in specs: use requireEnv('NAME') or the user fixture`);
  for (const m of code.matchAll(/['"`]Bearer\s+[A-Za-z0-9._-]{8,}/g)) errors.push(`${file}:${lineOf(m.index!)}: hard-coded token`);

  let fileRole = profile.roles.default;
  for (const m of code.matchAll(/test\.use\(\s*\{[^}]*\brole\s*:\s*['"]([^'"]+)['"]/g)) {
    if (!roles.has(m[1]!)) errors.push(`${file}:${lineOf(m.index!)}: role "${m[1]}" is not in the app profile (${[...roles].join(', ')})`);
    else fileRole = m[1]!;
  }
  const n = specs.filter((s) => rel(s.file) === file).length;
  byRole.set(fileRole, (byRole.get(fileRole) ?? 0) + n);

  if (specKeys) {
    const consts = new Map([...code.matchAll(/const\s+([A-Za-z_]\w*)\s*=\s*(['"`])(\/[^'"`]*)\2/g)].map((m) => [m[1]!, m[3]!]));
    for (const m of code.matchAll(/\bapi(?:\.as\([^)]*\))?\.(get|post|put|patch|delete|head)\(\s*(?:(['"`])(\/[^'"`]*)\2|([A-Za-z_]\w*))/g)) {
      const p = m[3] ?? consts.get(m[4] ?? '');
      if (!p) continue;
      const key = `${m[1]!.toUpperCase()} ${normalizePathKey(p.replace(/\$\{[^}]+\}/g, '{x}').split('?')[0]!)}`;
      if (!specKeys.has(key)) warnings.push(`${file}:${lineOf(m.index!)}: ${m[1]!.toUpperCase()} ${p} is not in the current spec`);
    }
  }
}

console.log(`${files.size} spec file(s), ${seen.size} test(s): ${[...byType].map(([t, n]) => `${t} ${n}`).join(', ')}`);
console.log(`by project: ${[...byProject].map(([p, n]) => `${p} ${n}`).join(', ')}`);
console.log(`by role: ${[...byRole].map(([r, n]) => `${r} ${n}`).join(', ')}`);
for (const w of [...new Set(warnings)]) console.log(`  warn   ${w}`);
for (const e of [...new Set(errors)]) console.log(`  ERROR  ${e}`);
console.log(errors.length ? `\n${errors.length} error(s).` : '\nAll specs valid.');
process.exitCode = errors.length ? 1 : 0;
