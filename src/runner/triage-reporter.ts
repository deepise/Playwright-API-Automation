/**
 * Playwright reporter: after every run, prints why tests failed (likely bug / needs review / not a
 * bug) and why tests were skipped (with what to do), and writes reports/triage.md + triage.json.
 * Rules: src/runner/triage.ts. `npm run triage` does the same from reports/results.json. Generic.
 */
import path from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { jiraEnv } from '../../config/env';
import { raiseToJira } from './jira-raise';
import { notifyRun } from './notify-mail';
import { renderConsole, triage, writeTriage, type TriageInput } from './triage';

const ROOT = path.resolve(__dirname, '..', '..');

/** The titles of the test.describe blocks around a test, outermost first. */
function describesOf(test: TestCase): string[] {
  const titles: string[] = [];
  for (let s = test.parent; s && s.type === 'describe'; s = s.parent!) titles.unshift(s.title);
  return titles;
}

export default class TriageReporter implements Reporter {
  private readonly tests = new Map<TestCase, TestResult>();

  printsToStdio() {
    return true;
  }

  onTestEnd(test: TestCase, result: TestResult) {
    this.tests.set(test, result); // the last result wins (retries)
  }

  async onEnd(result: FullResult) {
    if (!this.tests.size) return;
    const inputs: TriageInput[] = [...this.tests].map(([test, result]) => ({
      title: test.title,
      location: `${path.relative(ROOT, test.location.file).replace(/\\/g, '/')}:${test.location.line}`,
      describes: describesOf(test),
      project: test.parent.project()?.name ?? '',
      status: result.status,
      outcome: test.outcome(),
      tags: test.tags,
      annotations: [...test.annotations, ...result.annotations.filter((a) => !test.annotations.includes(a))],
      error: result.errors.map((e) => e.message ?? e.value ?? '').join('\n') || undefined,
    }));
    const report = triage(inputs);
    const md = writeTriage(ROOT, report);
    // Quiet when all is well; the list reporter already shows the run.
    if (report.counts.failed || report.counts.skipped || report.counts.flaky) console.log(renderConsole(report, md));
    // JIRA_AUTO_RAISE=on|dry-run: raise issues for likely bugs, reviews and conflicts. Not for a
    // run that was stopped half-way: its failures are not trustworthy.
    if (result.status === 'interrupted') return;
    const results = await raiseToJira(report, ROOT);
    // MAIL_NOTIFY: mail the run summary (issues raised per module) to MAIL_TO / the Confluence e-mail.
    let mode = 'off';
    try {
      mode = jiraEnv().mode;
    } catch { /* reported by raiseToJira */ }
    await notifyRun(report, results.length ? { mode, results } : undefined);
  }
}
