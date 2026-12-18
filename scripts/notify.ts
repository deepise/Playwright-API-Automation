/**
 * npm run notify [-- --test | --preview]
 *
 *   (no option)  mail the summary of the last run now (reports/triage.json + reports/jira.json),
 *                whatever MAIL_NOTIFY says
 *   --test       send a short test message, to check the mail settings
 *   --preview    print the mail (subject + text) without sending it
 *
 * After every run the summary is mailed by itself when MAIL_NOTIFY is raised / failures / always.
 * Recipients: MAIL_TO, else the Confluence e-mail. Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../config/env';
import { buildRunMail, notifyRun, sendTestMail, type JiraRun } from '../src/runner/notify-mail';
import type { TriageReport } from '../src/runner/triage';
import { parseCliArgs } from './lib/cli-args';

async function main() {
  const { values } = parseCliArgs({ test: { type: 'boolean' }, preview: { type: 'boolean' } }, 0);
  if (values.test) {
    const to = await sendTestMail();
    console.log(`Test mail sent to ${to.length} recipient(s). Check the inbox (and the spam folder).`);
    return;
  }
  const triageFile = path.join(ROOT_DIR, 'reports', 'triage.json');
  if (!fs.existsSync(triageFile)) throw new Error('reports/triage.json not found: run the tests first.');
  const report = JSON.parse(fs.readFileSync(triageFile, 'utf8')) as TriageReport;
  const jiraFile = path.join(ROOT_DIR, 'reports', 'jira.json');
  // jira.json belongs to this run only if it was written after the triage.
  const jira = fs.existsSync(jiraFile) && fs.statSync(jiraFile).mtimeMs >= fs.statSync(triageFile).mtimeMs - 1000
    ? (JSON.parse(fs.readFileSync(jiraFile, 'utf8')) as JiraRun)
    : undefined;
  if (values.preview) {
    const m = buildRunMail(report, jira);
    console.log(`Subject: ${m.subject}\n\n${m.text}`);
    return;
  }
  await notifyRun(report, jira, { force: true });
}

main().catch((e) => {
  console.error(`notify failed: ${(e as Error).message}`);
  process.exit(1);
});
