/**
 * npm run spec:diff [-- --fetch] [--fail-on=breaking|warning] [--endpoint="POST /transfers"]
 * Compares the accepted baseline (contracts/endpoint-index.json) with the live spec.
 * Writes reports/spec-diff/spec-diff.{json,md} and lists which spec files are affected.
 * Exit codes: 0 = no blocking changes, 2 = changes at/above --fail-on severity.
 */
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { writeFile, mkdir } from 'node:fs/promises';
import { diffIndexes, renderDiffMarkdown, type Severity } from '../src/contracts/spec-diff';
import { PATHS, writeJson } from '../src/contracts/openapi-loader';
import { scanSpecs } from '../src/traceability/spec-scanner';
import { fail, flag, loadIndex, opt } from './_shared';

(async () => {
  if (flag('fetch') || !existsSync(PATHS.liveIndex)) execSync('npx tsx scripts/spec-fetch.ts', { stdio: 'inherit' });
  if (!existsSync(PATHS.index)) fail('No baseline yet. First run: npm run spec:fetch && npm run spec:accept');

  const base = await loadIndex(PATHS.index);
  const live = await loadIndex(PATHS.liveIndex);
  let diff = diffIndexes(base, live);

  const only = opt('endpoint');
  if (only) diff = { ...diff, changes: diff.changes.filter((c) => c.endpoint === only) };

  const affected: Record<string, string[]> = {};
  for (const t of (await scanSpecs()).filter((x) => !x.file.startsWith('tests/_framework'))) {
    for (const ep of t.endpoints) (affected[ep] ??= []).includes(t.file) || affected[ep]!.push(t.file);
  }

  await mkdir('reports/spec-diff', { recursive: true });
  await writeJson('reports/spec-diff/spec-diff.json', { ...diff, affectedSpecs: affected });
  const md = renderDiffMarkdown(diff, affected);
  await writeFile('reports/spec-diff/spec-diff.md', md);
  if (process.env.GITHUB_STEP_SUMMARY) await writeFile(process.env.GITHUB_STEP_SUMMARY, md, { flag: 'a' });

  const s = diff.summary;
  console.log(`Spec drift: ${s.breaking} breaking · ${s.warning} warning · ${s.info} info  (+${s.endpointsAdded} / -${s.endpointsRemoved} / ~${s.endpointsChanged} endpoints)`);
  console.log('→ reports/spec-diff/spec-diff.md');

  const failOn = opt('fail-on') as Severity | undefined;
  if (failOn === 'breaking' && s.breaking) process.exit(2);
  if (failOn === 'warning' && (s.breaking || s.warning)) process.exit(2);
})().catch((e) => fail(e instanceof Error ? e.message : String(e)));
