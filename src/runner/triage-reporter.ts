/**
 * Playwright reporter: after every run, prints why tests failed (likely bug / needs review / not a
 * bug) and why tests were skipped (with what to do), and writes reports/triage.md + triage.json.
 * Rules: src/runner/triage.ts. `npm run triage` does the same from reports/results.json. Generic.
 */
import path from 'node:path';
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestError, TestResult } from '@playwright/test/reporter';
import { jiraEnv } from '../../config/env';
import { getLogger, logFilePath } from '../core/log/logger';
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

const log = getLogger('Run');

export default class TriageReporter implements Reporter {
  private readonly tests = new Map<TestCase, TestResult>();
  private started = Date.now();

  printsToStdio() {
    return true;
  }

  onBegin(config: FullConfig, suite: Suite) {
    this.started = Date.now();
    const projects = [...new Set(suite.allTests().map((t) => t.parent.project()?.name ?? '?'))].join(', ');
    const args = process.argv.slice(2).filter((a) => a !== 'test').join(' ');
    log.info(`RUN START ${suite.allTests().length} test(s), projects [${projects}], ${config.workers} worker(s), env ${process.env.ENV ?? '-'}, profile ${process.env.APP_PROFILE ?? '-'}${args ? `, args: ${args}` : ''}`);
    log.info(`log file: ${logFilePath()}`);
  }

  onStdErr(chunk: string | Buffer, test?: TestCase) {
    const text = chunk.toString().trimEnd();
    if (text) log.debug(`stderr${test ? ` (${test.title})` : ''}: ${text}`);
  }

  onError(error: TestError) {
    log.error(`runner error: ${error.message ?? error.value ?? 'unknown'}`, error.stack);
  }

  onTestEnd(test: TestCase, result: TestResult) {
    this.tests.set(test, result); // the last result wins (retries)
  }

  async onEnd(result: FullResult) {
    const c = { passed: 0, failed: 0, flaky: 0, skipped: 0 };
    for (const [test] of this.tests) {
      const o = test.outcome();
      if (o === 'expected') c.passed++;
      else if (o === 'unexpected') c.failed++;
      else if (o === 'flaky') c.flaky++;
      else c.skipped++;
    }
    const end = `RUN END ${result.status.toUpperCase()} in ${Math.round((Date.now() - this.started) / 1000)} s: ${c.passed} passed, ${c.failed} failed, ${c.flaky} flaky, ${c.skipped} skipped`;
    if (result.status === 'passed') log.info(end);
    else log.warn(end);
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
