/**
 * npm run triage [-- <results.json>]
 *
 * Triage of the last test run from reports/results.json (Playwright's JSON report): why each test
 * failed (likely bug / needs review / not a bug, with what to do) and why tests were skipped (with
 * the fix). Writes reports/triage.md + triage.json. Every run already prints this (triage
 * reporter); use this command to see it again. Generic. Calls nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../config/env';
import { renderConsole, triage, writeTriage, type TriageInput } from '../src/runner/triage';
import { parseCliArgs } from './lib/cli-args';

interface JsonResult { status: TriageInput['status']; error?: { message?: string }; errors?: Array<{ message?: string }>; annotations?: TriageInput['annotations'] }
interface JsonTest { projectName: string; status: TriageInput['outcome']; annotations: TriageInput['annotations']; results: JsonResult[] }
interface JsonSpec { title: string; file: string; line: number; tags: string[]; tests: JsonTest[] }
/** A file at the top level, then its test.describe blocks. */
interface JsonSuite { title?: string; specs?: JsonSpec[]; suites?: JsonSuite[] }

function main() {
  const { positionals } = parseCliArgs({}, 1);
  const file = path.resolve(ROOT_DIR, positionals[0] ?? 'reports/results.json');
  if (!fs.existsSync(file)) throw new Error(`${path.relative(ROOT_DIR, file)} not found: run the tests first (npm run test:ci, or npx playwright test <folder>).`);
  const report = JSON.parse(fs.readFileSync(file, 'utf8')) as { config?: { rootDir?: string }; suites: JsonSuite[] };
  const testDir = report.config?.rootDir ?? path.join(ROOT_DIR, 'tests');

  const inputs: TriageInput[] = [];
  let noResults = 0;
  const walk = (s: JsonSuite, describes: string[]) => {
    for (const spec of s.specs ?? []) {
      for (const t of spec.tests) {
        const last = t.results.at(-1);
        if (!last) noResults++;
        const errors = last?.errors?.length ? last.errors.map((e) => e.message ?? '') : last?.error?.message ? [last.error.message] : [];
        inputs.push({
          title: spec.title,
          location: `${path.relative(ROOT_DIR, path.join(testDir, spec.file)).replace(/\\/g, '/')}:${spec.line}`,
          describes,
          project: t.projectName,
          status: last?.status ?? 'skipped',
          outcome: t.status,
          tags: (spec.tags ?? []).map((x) => (x.startsWith('@') ? x : `@${x}`)),
          annotations: [...t.annotations, ...(last?.annotations ?? [])],
          error: errors.join('\n') || undefined,
        });
      }
    }
    for (const c of s.suites ?? []) walk(c, [...describes, c.title ?? '']);
  };
  report.suites.forEach((fileSuite) => walk(fileSuite, []));
  if (inputs.length && noResults === inputs.length) {
    throw new Error(`${path.relative(ROOT_DIR, file)} holds no test results: it was written by a "--list" run (nothing ran). Run the tests, then npm run triage.`);
  }

  const result = triage(inputs);
  const md = writeTriage(ROOT_DIR, result);
  const age = Math.round((Date.now() - fs.statSync(file).mtimeMs) / 60_000);
  console.log(`From ${path.relative(ROOT_DIR, file).replace(/\\/g, '/')} (run ${age < 120 ? `${age} min` : `${Math.round(age / 60)} h`} ago).`);
  console.log(renderConsole(result, md));
}

try {
  main();
} catch (e) {
  console.error(`triage failed: ${(e as Error).message}`);
  process.exit(1);
}
