/**
 * npm run stats [-- --markdown]      Numbers at a glance (offline: reads the spec file and the specs).
 *
 * Per module: endpoints in the spec, endpoints covered by a test, endpoints without tests, and
 * tests by type (@positive / @negative / @e2e), plus totals. A test's type is its first type tag;
 * tests without one are counted as "untyped". --markdown also writes reports/test-stats.md. Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { modulesForOperation } from '../src/core/config/module-mapping';
import { scanSpecs } from '../src/core/generation/spec-scan';
import { normalizeSpec } from '../src/core/swagger/openapi';
import { parseCliArgs } from './lib/cli-args';

const TYPES = ['@positive', '@negative', '@e2e'] as const;

interface Row {
  module: string;
  endpoints: number;
  covered: number;
  tests: number;
  positive: number;
  negative: number;
  e2e: number;
  untyped: number;
}

function main() {
  const { values } = parseCliArgs({ markdown: { type: 'boolean' } }, 0);
  const profile = loadAppProfile();
  const specFile = path.join(ROOT_DIR, 'data', 'swagger', 'current.json');
  if (!fs.existsSync(specFile)) throw new Error('data/swagger/current.json not found: run npm run fetch:swagger (or npm run sync) first.');
  const spec = normalizeSpec(JSON.parse(fs.readFileSync(specFile, 'utf8')));
  const files = scanSpecs(ROOT_DIR, ['tests/api', 'tests/e2e']);
  const moduleOfFile = (f: string) => f.split('/')[2] ?? '(none)'; // tests/<api|e2e>/<module>/...

  const keys = [...profile.modules.map((m) => m.key)];
  for (const f of files) if (!keys.includes(moduleOfFile(f.file))) keys.push(moduleOfFile(f.file));

  const rows: Row[] = keys.map((key) => {
    const ops = spec.operations.filter((op) => modulesForOperation(op, profile.modules).includes(key));
    const covered = ops.filter((op) => files.some((f) => f.tests.some((t) => t.subjects.includes(op.key)))).length;
    const tests = files.filter((f) => moduleOfFile(f.file) === key).flatMap((f) => f.tests);
    const count = (type: string) => tests.filter((t) => TYPES.find((x) => t.tags.includes(x)) === type).length;
    const typed = TYPES.reduce((n, t) => n + count(t), 0);
    return {
      module: key, endpoints: ops.length, covered, tests: tests.length,
      positive: count('@positive'), negative: count('@negative'), e2e: count('@e2e'), untyped: tests.length - typed,
    };
  });
  const unmapped = spec.operations.filter((op) => !modulesForOperation(op, profile.modules).length).length;
  const total: Row = rows.reduce(
    (t, r) => ({ ...t, endpoints: t.endpoints, covered: t.covered + r.covered, tests: t.tests + r.tests, positive: t.positive + r.positive, negative: t.negative + r.negative, e2e: t.e2e + r.e2e, untyped: t.untyped + r.untyped }),
    { module: 'TOTAL', endpoints: spec.operations.length, covered: 0, tests: 0, positive: 0, negative: 0, e2e: 0, untyped: 0 },
  );
  const showUntyped = total.untyped > 0;
  const pct = (r: Row) => (r.endpoints ? `${Math.round((r.covered / r.endpoints) * 100)}%` : '-');

  const head = ['module', 'endpoints', 'covered', 'no tests', 'cover %', 'tests', 'positive', 'negative', 'e2e', ...(showUntyped ? ['untyped'] : [])];
  const cells = (r: Row) => [r.module, r.endpoints, r.covered, r.endpoints - r.covered, pct(r), r.tests, r.positive, r.negative, r.e2e, ...(showUntyped ? [r.untyped] : [])].map(String);
  const widths = head.map((h, i) => Math.max(h.length, ...[...rows, total].map((r) => cells(r)[i]!.length)));
  const line = (c: string[]) => c.map((v, i) => (i === 0 ? v.padEnd(widths[i]!) : v.padStart(widths[i]!))).join('  ');

  console.log(`Profile "${profile.key}", spec ${spec.apiVersion}: ${spec.operations.length} endpoints, ${files.length} spec files.\n`);
  console.log(line(head));
  console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  for (const r of rows) console.log(line(cells(r)));
  console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  console.log(line(cells(total)));
  if (unmapped) console.log(`\n${unmapped} endpoint(s) belong to no module (npm run sync lists them).`);
  console.log('\n"covered" = a test sits in the endpoint\'s test.describe(\'METHOD /path\'); E2E flows do not count.');

  if (values.markdown) {
    const md = [
      `# Test statistics`, '',
      `Profile \`${profile.key}\`, spec ${spec.apiVersion}, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC.`, '',
      `| ${head.join(' | ')} |`, `|${head.map((_, i) => (i === 0 ? '---' : '---:')).join('|')}|`,
      ...rows.map((r) => `| ${cells(r).join(' | ')} |`),
      `| **${cells(total).join('** | **')}** |`, '',
    ];
    const out = path.join(ROOT_DIR, 'reports', 'test-stats.md');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, md.join('\n'));
    console.log(`\nWritten: ${path.relative(ROOT_DIR, out).replace(/\\/g, '/')}`);
  }
}

try {
  main();
} catch (e) {
  console.error(`stats failed: ${(e as Error).message}`);
  process.exit(1);
}
