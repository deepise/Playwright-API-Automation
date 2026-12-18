/**
 * Raise Jira issues from a test triage (src/runner/triage.ts).
 *
 * Raised (JIRA_RAISE): failures triaged *likely bug* or *needs review*, and BRD vs spec conflicts
 * (test.fixme 'conflict: ...'). Never: *not a bug* failures (environment, rate limit, session, test
 * data, test code), flaky tests, ordinary skips.
 * One issue per failure: each carries the label `apitest-<fingerprint>` (test ID + category), and an
 * unresolved issue with that label is reused, never duplicated (the /triage-failures skill uses the
 * same label through the Atlassian MCP). At most JIRA_MAX_ISSUES_PER_RUN new issues per run.
 * Issue text is redacted: secret-looking env values, tokens, JWTs. Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { jiraEnv } from '../../config/env';
import { JiraClient } from '../core/jira/client';
import { commandsFor, type TriageItem, type TriageReport } from './triage';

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

/** What a triage would raise, most important first (before the per-run cap). */
export function candidates(report: TriageReport, raise: string[]): Candidate[] {
  const out: Candidate[] = [];
  for (const i of report.failed) {
    const v = i.failure!.verdict;
    if (v !== 'not-a-bug' && raise.includes(v)) out.push({ item: i, kind: v });
  }
  if (raise.includes('conflict')) for (const i of report.skipped) if (isConflict(i)) out.push({ item: i, kind: 'conflict' });
  return out.sort((a, b) => RANK[a.kind] - RANK[b.kind]);
}

// ---------------------------------------------------------------------------- redaction

const SECRET_NAME = /(PASSWORD|TOKEN|SECRET|API_KEY|_KEY$|OTP|USERNAME|_EMAIL$|^IMAP_USER$|AUTH_HEADER|COOKIE)/i;
let secretValues: string[] | undefined;
/** Removes secret-looking values (from env), bearer tokens and JWTs. */
export function redact(text: string): string {
  secretValues ??= Object.entries(process.env)
    .filter(([k, v]) => SECRET_NAME.test(k) && typeof v === 'string' && v.trim().length >= 5 && !/^(true|false|imap|static)$/i.test(v.trim()))
    .map(([, v]) => v!.trim())
    .sort((a, b) => b.length - a.length);
  let out = text;
  for (const s of secretValues) out = out.split(s).join('***');
  return out
    .replace(/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g, '[jwt]')
    .replace(/(Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, '$1 ***')
    .replace(/("(?:password|otp|code|token|accessToken|refreshToken)"\s*:\s*")[^"]*"/gi, '$1***"');
}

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
  const ci = env.GITHUB_RUN_ID && env.GITHUB_SERVER_URL && env.GITHUB_REPOSITORY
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
    d.push('----', `_Raised automatically by the API test framework (label ${fingerprintLabel}). The test is marked test.fixme until the BRD or the API is corrected._`);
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
  d.push('----', `_Raised automatically by the API test framework from its test triage (label ${fingerprintLabel})._`);
  return { summary: redact(summary), description: redact(d.join('\n')), labels, issueType };
}

// ---------------------------------------------------------------------------- raise

/**
 * Raise (or, in dry-run, list) the triage's issues. Never throws: problems are returned / logged,
 * so a Jira outage never fails a test run.
 */
export async function raiseToJira(report: TriageReport, rootDir: string, opts: { mode?: 'dry-run' | 'on'; max?: number; log?: (s: string) => void } = {}): Promise<RaiseResult[]> {
  const log = opts.log ?? console.log;
  let env: ReturnType<typeof jiraEnv>;
  try {
    env = jiraEnv();
  } catch (e) {
    log(`\nJira: not raising, settings invalid: ${(e as Error).message}`);
    return [];
  }
  const mode = opts.mode ?? (env.mode === 'off' ? undefined : env.mode);
  if (!mode) return [];
  const list = candidates(report, env.raise);
  if (!list.length) {
    log(`\n=== Jira (${mode}): nothing to raise (no ${env.raise.join(' / ')} results) ===`);
    return [];
  }
  if (env.missing.length && mode === 'on') {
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
      if (created >= (opts.max ?? env.maxPerRun)) {
        results.push({ ...base, outcome: 'skipped-cap' });
        continue;
      }
      created++;
      if (mode === 'dry-run' || !client) {
        results.push({ ...base, outcome: 'would-raise' });
        continue;
      }
      const made = await client.createIssue(issue);
      results.push({ ...base, outcome: 'raised', key: made.key, url: made.url });
    } catch (e) {
      results.push({ ...base, outcome: 'error', error: (e as Error).message });
    }
  }

  fs.mkdirSync(path.join(rootDir, 'reports'), { recursive: true });
  fs.writeFileSync(path.join(rootDir, 'reports', 'jira.json'), `${JSON.stringify({ mode, at: new Date().toISOString(), results }, null, 2)}\n`);
  log(renderRaise(mode, results, opts.max ?? env.maxPerRun, env.missing));
  return results;
}

export function renderRaise(mode: string, results: RaiseResult[], cap: number, missing: string[] = []): string {
  const n = (o: RaiseOutcome) => results.filter((r) => r.outcome === o).length;
  const o: string[] = [];
  o.push('', `=== Jira (${mode}): ${mode === 'dry-run' ? `would raise ${n('would-raise')}` : `raised ${n('raised')}`}, already open ${n('already-open') + n('commented')}${n('skipped-cap') ? `, over the cap of ${cap}: ${n('skipped-cap')}` : ''}${n('error') ? `, errors ${n('error')}` : ''} ===`);
  if (mode === 'dry-run' && missing.length) o.push(`  (not checked against Jira: ${missing.join('; ')})`);
  const word: Record<RaiseOutcome, string> = { raised: 'raised', 'already-open': 'open', commented: 'commented', 'would-raise': 'would raise', 'skipped-cap': 'over cap', error: 'ERROR' };
  for (const r of results) {
    o.push(`  ${word[r.outcome].padEnd(11)} ${(r.key ?? '').padEnd(10)} ${r.summary}${r.url ? `\n${' '.repeat(25)}${r.url}` : ''}${r.error ? `\n${' '.repeat(25)}${r.error}` : ''}`);
  }
  if (n('skipped-cap')) o.push(`  The rest: npm run jira:raise -- --max <n>   (or a higher JIRA_MAX_ISSUES_PER_RUN)`);
  return o.join('\n');
}
