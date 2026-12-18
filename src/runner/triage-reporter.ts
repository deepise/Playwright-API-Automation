/**
 * Playwright reporter: after every run, prints why tests failed (likely bug / needs review / not a
 * bug) and why tests were skipped (with what to do), and writes reports/triage.md + triage.json.
 * Rules: src/runner/triage.ts. `npm run triage` does the same from reports/results.json. Generic.
 */
import path from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { renderConsole, triage, writeTriage, type TriageInput } from './triage';

const ROOT = path.resolve(__dirname, '..', '..');

export default class TriageReporter implements Reporter {
  private readonly tests = new Map<TestCase, TestResult>();

  printsToStdio() {
    return true;
  }

  onTestEnd(test: TestCase, result: TestResult) {
    this.tests.set(test, result); // the last result wins (retries)
  }

  onEnd(_result: FullResult) {
    if (!this.tests.size) return;
    const inputs: TriageInput[] = [...this.tests].map(([test, result]) => ({
      title: test.title,
      location: `${path.relative(ROOT, test.location.file).replace(/\\/g, '/')}:${test.location.line}`,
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
  }
}
