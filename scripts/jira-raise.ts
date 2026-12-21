/**
 * npm run jira:raise [-- --dry-run] [--max <n>] [--test <ID,ID>] [--include-held]
 *
 * Raise Jira issues from the last test triage (reports/triage.json, written after every run and
 * by `npm run triage`): likely bugs, needs-review failures and BRD vs spec conflicts, as set by
 * JIRA_RAISE. An open issue for the same failure (label apitest-<fingerprint>) is reused, never
 * duplicated. --dry-run lists what would be raised and creates nothing.
 * Failures held for the user (timeout / re-run first) are left out unless named with --test (only
 * those tests are then raised) or --include-held is given.
 *
 * With JIRA_AUTO_RAISE=on the test run does this by itself; this command is for raising after
 * the fact (e.g. after reviewing the triage, or more than JIRA_MAX_ISSUES_PER_RUN). Works locally
 * and in CI. Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR, jiraEnv } from '../config/env';
import { JiraClient } from '../src/core/jira/client';
import { raiseToJira } from '../src/runner/jira-raise';
import type { TriageReport } from '../src/runner/triage';
import { parseCliArgs } from './lib/cli-args';

async function main() {
  const { values } = parseCliArgs({ 'dry-run': { type: 'boolean' }, max: { type: 'string' }, check: { type: 'boolean' }, test: { type: 'string' }, 'include-held': { type: 'boolean' } }, 0);
  if (values.check) return check();
  const file = path.join(ROOT_DIR, 'reports', 'triage.json');
  if (!fs.existsSync(file)) throw new Error('reports/triage.json not found: run the tests (or npm run triage) first.');
  const report = JSON.parse(fs.readFileSync(file, 'utf8')) as TriageReport;
  const max = values.max !== undefined ? Number(values.max) : undefined;
  if (max !== undefined && (!Number.isInteger(max) || max < 1)) throw new Error('--max must be a whole number of 1 or more');
  console.log(`From reports/triage.json (${report.generatedAt}): ${report.counts.failed} failed, ${report.counts.skipped} skipped.`);
  const results = await raiseToJira(report, ROOT_DIR, { mode: values['dry-run'] ? 'dry-run' : 'on', max, only: values.test ? values.test.split(',').map((s) => s.trim()).filter(Boolean) : undefined, includeHeld: !!values['include-held'] });
  if (results.some((r) => r.outcome === 'error')) process.exitCode = 1;
}

/** --check: settings, login, project and issue type, without creating anything. */
async function check() {
  const env = jiraEnv();
  console.log(`JIRA_AUTO_RAISE=${env.mode}; site ${env.baseUrl || '(none)'}; project ${env.projectKey || '(none)'}; issue type ${env.issueType}`);
  if (env.missing.length) throw new Error(`not configured: ${env.missing.join('; ')}`);
  const client = new JiraClient({ baseUrl: env.baseUrl, authHeader: env.authHeader, projectKey: env.projectKey });
  const r = await client.check();
  console.log(`Logged in as: ${r.user}  (this is the reporter of the issues)`);
  console.log(`Project:      ${r.project}`);
  const ok = r.issueTypes.some((t) => t.toLowerCase() === env.issueType.toLowerCase());
  console.log(`Issue types:  ${r.issueTypes.join(', ')}${ok ? '' : `\nJIRA_ISSUE_TYPE "${env.issueType}" is not one of them: set JIRA_ISSUE_TYPE to one of the above.`}`);
  if (!ok) process.exitCode = 1;
  else console.log('Jira is ready.');
}

main().catch((e) => {
  console.error(`jira:raise failed: ${(e as Error).message}`);
  process.exit(1);
});
