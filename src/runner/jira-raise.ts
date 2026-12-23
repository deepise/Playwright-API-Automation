/**
 * Raise Jira issues from a test triage (src/runner/triage.ts).
 *
 * Raised (JIRA_RAISE): failures triaged *likely bug* or *needs review*, and BRD vs spec conflicts
 * (test.fixme 'conflict: ...'). Never: *not a bug* failures (environment, rate limit, session, test
 * data, test code), flaky tests, ordinary skips. Held for the user, not raised automatically:
 * failures whose advice is "re-run first" (triage HELD_CATEGORIES: timeout, slow answer, record not
 * found); `npm run jira:raise -- --test <ID>` raises them when the user decides to.
 * One issue per failure: each carries the label `apitest-<fingerprint>` (test ID + category), and an
 * unresolved issue with that label is reused, never duplicated (the /triage-failures skill uses the
 * same label through the Atlassian MCP). At most JIRA_MAX_ISSUES_PER_RUN new issues per run.
 * Issue text is redacted: secret-looking env values, tokens, JWTs. Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { jiraEnv } from '../../config/env';
import { JiraClient } from '../core/jira/client';
import { commandsFor, HELD_CATEGORIES, raiseCommand, type TriageItem, type TriageReport } from './triage';

export type RaiseOutcome = 'raised' | 'already-open' | 'commented' | 'would-raise' | 'skipped-cap' | 'error';

export interface RaiseResult {
  outcome: RaiseOutcome;
  label: string;
  summary: string;
  test: string;
  /** Module folder of the test (tests/<api|e2e>/<module>/...). */
  module: string;
  kind: 'likely-bug' | 'needs-review' | 'conflict';
  key?: string;
  url?: string;
  error?: string;
}

interface Candidate {
  item: TriageItem;
  kind: 'likely-bug' | 'needs-review' | 'conflict';
}

const KIND_LABEL = { 'likely-bug': 'Likely bug', 'needs-review': 'Needs review', conflict: 'BRD vs spec conflict' } as const;
const RANK = { 'likely-bug': 0, conflict: 1, 'needs-review': 2 } as const;

export const isConflict = (i: TriageItem) => i.skip?.kind === 'fixme' && /^Known BRD vs spec conflict/.test(i.skip.reason);

export interface Selection {
  /** Only these tests (IDs, or file:line). The user's decision: held failures among them are raised too. */
  only?: string[];
  /** Also raise the held (re-run first) failures. */
  includeHeld?: boolean;
}

const idOf = (i: TriageItem) => i.id ?? i.test.location;
/** Held = re-run first. Derived from the category too, for a triage.json written before the flag existed. */
const isHeld = (i: TriageItem) => !!i.failure && i.failure.verdict !== 'not-a-bug' && (i.failure.held ?? HELD_CATEGORIES.has(i.failure.category));

/** What a triage would raise, most important first (before the per-run cap). */
export function candidates(report: TriageReport, raise: string[], sel: Selection = {}): Candidate[] {
  const only = sel.only?.length ? new Set(sel.only.map((s) => s.trim()).filter(Boolean)) : undefined;
  const picked = (i: TriageItem) => !only || only.has(idOf(i));
  const out: Candidate[] = [];
  for (const i of report.failed) {
    const v = i.failure!.verdict;
    if (v === 'not-a-bug' || !raise.includes(v) || !picked(i)) continue;
    if (isHeld(i) && !only && !sel.includeHeld) continue; // re-run first: the user decides
    out.push({ item: i, kind: v });
  }
  if (raise.includes('conflict')) for (const i of report.skipped) if (isConflict(i) && picked(i)) out.push({ item: i, kind: 'conflict' });
  return out.sort((a, b) => RANK[a.kind] - RANK[b.kind]);
}

/** Failures held back from automatic raising (re-run first), for the user to decide on. */
export const heldFailures = (report: TriageReport) => report.failed.filter(isHeld);

// ---------------------------------------------------------------------------- redaction

// Shared with the log files and mails: src/core/log/redact.ts.
export { redact } from '../core/log/redact';
import { redact } from '../core/log/redact';
import { getLogger } from '../core/log/logger';

const fileLog = getLogger('JiraRaise');

// ---------------------------------------------------------------------------- issue text

const pathOnly = (request?: string) => {
  if (!request) return undefined;
  const [method, url] = request.split(' ');
  try {
    return `${method} ${new URL(url!).pathname}`;
  } catch {
    return request;
  }
};

function runContext(): string[] {
  const env = process.env;
  // TEST_RUN_URL: set by the "Raise Jira bugs" workflow, so the issue links the run that failed, not itself.
  const ci = env.TEST_RUN_URL ? env.TEST_RUN_URL : env.GITHUB_RUN_ID && env.GITHUB_SERVER_URL && env.GITHUB_REPOSITORY
    ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`
    : env.CI_JOB_URL || env.BUILD_URL || (env.CI ? 'CI (no job URL)' : 'local run');
  return [`Environment: ${env.ENV ?? 'dev'} (${env.BASE_API_URL ?? '?'})`, `Run: ${new Date().toISOString()}, ${ci}`];
}

export function buildIssue(c: Candidate, fingerprintLabel: string, extraLabels: string[], issueType: string) {
  const i = c.item;
  const id = i.id ?? i.test.location;
  const shortTitle = i.test.title.replace(/^\S+\s+/, '');
  const module = i.test.location.split('/')[2];
  const endpoint = i.test.describes?.find((d) => /^(GET|POST|PUT|PATCH|DELETE) \//.test(d));
  const labels = [...extraLabels, fingerprintLabel, `verdict-${c.kind}`, ...(module ? [`module-${module}`] : [])];
  const d: string[] = [];

  if (c.kind === 'conflict') {
    const s = i.skip!;
    const summary = `[API test] ${id} ${KIND_LABEL.conflict}: ${s.reason.replace(/^Known BRD vs spec conflict:\s*/, '')}`;
    d.push('h3. BRD vs spec conflict', s.reason, '', `*What to do:* ${s.action}`, '');
    d.push('h3. Test', `* ${i.test.title}`, `* File: {{${i.test.location}}}`, ...(endpoint ? [`* Endpoint: {{${endpoint}}}`] : []), '');
    d.push('h3. Run', ...runContext().map((l) => `* ${l}`), '');
    d.push('----', `_Raised with the API test framework (label ${fingerprintLabel}). The test is marked test.fixme until the BRD or the API is corrected._`);
    return { summary: redact(summary), description: redact(d.join('\n')), labels, issueType };
  }

  const f = i.failure!;
  const where = pathOnly(f.request) ?? endpoint;
  const got = f.response ? ` -> ${f.response.status}${f.response.appCode ? `/${f.response.appCode}` : ''}` : '';
  const summary = `[API test] ${id} ${KIND_LABEL[c.kind]}: ${f.category}${where ? ` - ${where}${got}` : ` - ${shortTitle}`}`;
  d.push(`h3. ${KIND_LABEL[c.kind]}: ${f.category}`, f.reason, '');
  if (c.kind === 'needs-review') d.push('_Rule-based verdict: compare with the spec and the BRD before treating it as an API bug._', '');
  d.push(`*What to do:* ${f.action}`, '');
  if (f.requirements.length) d.push(`*Expected per:* ${f.requirements.join(', ')}`, '');
  if (f.request || f.response) {
    d.push('h3. Request / response');
    if (f.request) d.push(`* Request: {{${pathOnly(f.request)}}}`);
    if (f.response) {
      d.push(`* Status: ${f.response.status}${f.response.appCode ? `, appCode ${f.response.appCode}` : ''}`);
      if (f.response.message) d.push(`* Message: ${f.response.message}`);
      if (f.response.traceId) d.push(`* traceId: {{${f.response.traceId}}}`);
    }
    d.push('');
  }
  d.push('h3. Test', `* ${i.test.title}`, `* File: {{${i.test.location}}}`, ...(endpoint ? [`* Endpoint: {{${endpoint}}}`] : []));
  d.push(`* Re-run: {{${commandsFor(i.test).test}}}`);
  d.push('', 'h3. Run', ...runContext().map((l) => `* ${l}`), '');
  d.push('h3. Error', '{noformat}', (i.test.error ?? '').replace(/\x1b\[[0-9;]*m/g, '').slice(0, 3000), '{noformat}', '');
  d.push('----', `_Raised with the API test framework from its test triage (label ${fingerprintLabel})._`);
  return { summary: redact(summary), description: redact(d.join('\n')), labels, issueType };
}

// ---------------------------------------------------------------------------- raise

/**
 * Raise (or, in dry-run, list) the triage's issues. Never throws: problems are returned / logged,
 * so a Jira outage never fails a test run.
 */
export async function raiseToJira(report: TriageReport, rootDir: string, opts: { mode?: 'suggest' | 'dry-run' | 'on'; max?: number; log?: (s: string) => void } & Selection = {}): Promise<RaiseResult[]> {
  const log = opts.log ?? console.log;
  let env: ReturnType<typeof jiraEnv>;
  try {
    env = jiraEnv();
  } catch (e) {
    fileLog.error(`not raising, settings invalid: ${(e as Error).message}`);
    log(`\nJira: not raising, settings invalid: ${(e as Error).message}`);
    return [];
  }
  const mode = opts.mode ?? (env.mode === 'off' ? undefined : env.mode);
  if (!mode) return [];
  if (opts.only?.length) {
    const known = new Set([...report.failed, ...report.skipped].map(idOf));
    const unknown = opts.only.filter((s) => !known.has(s.trim()));
    if (unknown.length) log(`\nJira: not in the last triage (failed or conflict): ${unknown.join(', ')}`);
  }
  const list = candidates(report, env.raise, opts);
  // Held (re-run first) failures: say so, with the command to raise them on the user's decision.
  const held = opts.only?.length || opts.includeHeld ? [] : heldFailures(report).filter((i) => env.raise.includes(i.failure!.verdict));
  const heldNote = () => {
    if (!held.length) return;
    fileLog.info(`held for the user (re-run first, not raised): ${held.map((i) => `${idOf(i)} (${i.failure!.category})`).join(', ')}`);
    log(`\nJira: ${held.length} failure(s) held for you, not raised (timeout / re-run first): ${held.map((i) => `${idOf(i)} (${i.failure!.category})`).join(', ')}`);
    log(`  Re-run them; still failing and you want them raised: ${raiseCommand(held)}`);
  };
  if (!list.length) {
    log(`\n=== Jira (${mode}): nothing to raise (no ${env.raise.join(' / ')} results${held.length ? ' that need no re-run' : ''}) ===`);
    heldNote();
    return [];
  }
  fileLog.info(`${mode}: ${list.length} candidate(s) to raise or update`);
  if (env.missing.length && mode === 'on') {
    fileLog.warn(`not raising ${list.length} issue(s), not configured: ${env.missing.join('; ')}`);
    log(`\nJira: not raising ${list.length} issue(s), not configured: ${env.missing.join('; ')}.`);
    return [];
  }

  const client = env.missing.length ? undefined : new JiraClient({ baseUrl: env.baseUrl, authHeader: env.authHeader, projectKey: env.projectKey });
  const results: RaiseResult[] = [];
  let created = 0;
  for (const c of list) {
    const label = c.item.fingerprint ?? 'apitest-unknown';
    const issue = buildIssue(c, label, env.labels, env.issueType);
    const base = { label, summary: issue.summary, test: c.item.id ?? c.item.test.location, module: c.item.test.location.split('/')[2] ?? '-', kind: c.kind };
    try {
      const open = client ? await client.findOpenByLabel(label) : undefined;
      if (open) {
        if (mode === 'on' && env.commentOnRepeat) {
          await client!.addComment(open.key, redact([`Seen again: ${runContext().join('; ')}`, '', c.item.failure?.reason ?? c.item.skip?.reason ?? ''].join('\n')));
          results.push({ ...base, outcome: 'commented', key: open.key, url: client!.browseUrl(open.key) });
        } else results.push({ ...base, outcome: 'already-open', key: open.key, url: client!.browseUrl(open.key) });
        continue;
      }
      if (mode !== 'suggest' && created >= (opts.max ?? env.maxPerRun)) {
        results.push({ ...base, outcome: 'skipped-cap' });
        continue;
      }
      created++;
      // suggest / dry-run: create nothing. suggest is the user's review step: they verify, then raise.
      if (mode !== 'on' || !client) {
        results.push({ ...base, outcome: 'would-raise' });
        continue;
      }
      const made = await client.createIssue(issue);
      results.push({ ...base, outcome: 'raised', key: made.key, url: made.url });
    } catch (e) {
      results.push({ ...base, outcome: 'error', error: (e as Error).message });
    }
  }

  for (const r of results) {
    const line = `${mode} ${r.outcome} ${r.key ?? '-'} [${r.label}] ${r.test} (module ${r.module}, ${r.kind}): ${r.summary}${r.error ? ` | ${r.error}` : ''}`;
    if (r.outcome === 'error') fileLog.error(line);
    else fileLog.info(line);
  }
  fs.mkdirSync(path.join(rootDir, 'reports'), { recursive: true });
  fs.writeFileSync(path.join(rootDir, 'reports', 'jira.json'), `${JSON.stringify({ mode, at: new Date().toISOString(), results }, null, 2)}\n`);
  log(renderRaise(mode, results, opts.max ?? env.maxPerRun, env.missing));
  heldNote();
  return results;
}

/** suggest mode: the new issues the user should verify, and the command that raises them. */
export const suggestedTests = (results: RaiseResult[]) => results.filter((r) => r.outcome === 'would-raise' || r.outcome === 'skipped-cap').map((r) => r.test);
export const suggestCommand = (results: RaiseResult[]) => {
  const tests = suggestedTests(results);
  return tests.length ? raiseCommand(tests.map((id) => ({ id }) as TriageItem)) : '';
};

export function renderRaise(mode: string, results: RaiseResult[], cap: number, missing: string[] = []): string {
  const n = (o: RaiseOutcome) => results.filter((r) => r.outcome === o).length;
  const o: string[] = [];
  const open = n('already-open') + n('commented');
  if (mode === 'suggest') {
    const s = suggestedTests(results).length;
    o.push('', `=== Jira (suggest): ${s} possible bug(s) for you to verify, nothing raised; already open ${open}${n('error') ? `, errors ${n('error')}` : ''} ===`);
  } else {
    o.push('', `=== Jira (${mode}): ${mode === 'dry-run' ? `would raise ${n('would-raise')}` : `raised ${n('raised')}`}, already open ${open}${n('skipped-cap') ? `, over the cap of ${cap}: ${n('skipped-cap')}` : ''}${n('error') ? `, errors ${n('error')}` : ''} ===`);
  }
  if (mode !== 'on' && missing.length) o.push(`  (not checked against Jira: ${missing.join('; ')})`);
  const word: Record<RaiseOutcome, string> = { raised: 'raised', 'already-open': 'open', commented: 'commented', 'would-raise': mode === 'suggest' ? 'verify' : 'would raise', 'skipped-cap': mode === 'suggest' ? 'verify' : 'over cap', error: 'ERROR' };
  for (const r of results) {
    o.push(`  ${word[r.outcome].padEnd(11)} ${(r.key ?? '').padEnd(10)} ${r.summary}${r.url ? `\n${' '.repeat(25)}${r.url}` : ''}${r.error ? `\n${' '.repeat(25)}${r.error}` : ''}`);
  }
  if (mode === 'suggest' && suggestCommand(results)) {
    o.push(`  Verify them (reports/triage.md has the details), then raise the real bugs, e.g. all of them:`, `    ${suggestCommand(results)}`);
  } else if (n('skipped-cap')) o.push(`  The rest: npm run jira:raise -- --max <n>   (or a higher JIRA_MAX_ISSUES_PER_RUN)`);
  return o.join('\n');
}
