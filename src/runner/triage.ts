/**
 * Test triage: why a test failed (and whether that looks like a bug in the API), why a test was
 * skipped (and what to do about it). Rule-based, from the error message and the test's
 * annotations; used by the triage reporter (after every run) and by `npm run triage` (from
 * reports/results.json). Generic: nothing here knows the app under test.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface TriageInput {
  title: string;
  /** file:line, relative to the project root. */
  location: string;
  project: string;
  status: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'interrupted';
  /** Playwright's outcome: flaky = failed first, passed on retry. */
  outcome: 'expected' | 'unexpected' | 'skipped' | 'flaky';
  tags: string[];
  annotations: Array<{ type: string; description?: string }>;
  error?: string;
}

export type Verdict = 'likely-bug' | 'needs-review' | 'not-a-bug';

export interface FailureTriage {
  verdict: Verdict;
  category: string;
  /** One sentence: what happened. */
  reason: string;
  /** What to do next. */
  action: string;
  /** Commands to run, in order (work in PowerShell and Git Bash). */
  commands: string[];
  request?: string;
  response?: { status: number; appCode?: string; message?: string; traceId?: string };
  requirements: string[];
}

export interface SkipTriage {
  kind: 'skip' | 'fixme' | 'not-run';
  reason: string;
  action: string;
  commands: string[];
}

export interface TriageItem {
  id?: string;
  test: TriageInput;
  failure?: FailureTriage;
  skip?: SkipTriage;
}

export interface TriageReport {
  generatedAt: string;
  counts: { passed: number; failed: number; flaky: number; skipped: number };
  failed: TriageItem[];
  flaky: TriageItem[];
  skipped: TriageItem[];
}

const ANSI = /\x1b\[[0-9;]*m/g;
const TEST_ID = /^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d{3,})\b/;
const clean = (s?: string) => (s ?? '').replace(ANSI, '');
const first = (s: string, n = 200) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** The pieces our matchers put in their messages: "<METHOD url>" and "response <status>: <body>". */
function parseExchange(msg: string): Pick<FailureTriage, 'request' | 'response'> {
  const req = msg.match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) (\S+)/m);
  const res = msg.match(/^response (\d{3}): (.*)$/m);
  if (!res) return { request: req ? `${req[1]} ${req[2]}` : undefined };
  const body = res[2] ?? '';
  const pick = (k: string) => body.match(new RegExp(`"${k}"\\s*:\\s*"([^"]*)"`))?.[1];
  return {
    request: req ? `${req[1]} ${req[2]}` : undefined,
    response: { status: Number(res[1]), appCode: pick('appCode') ?? pick('code'), message: pick('message'), traceId: pick('traceId') },
  };
}

const requirementsOf = (t: TriageInput) =>
  t.annotations.filter((a) => a.type === 'requirement' && a.description).map((a) => a.description!);

/** Ready-to-run commands for one test: re-run it, its module, refresh sessions, ... (both shells). */
export function commandsFor(t: Pick<TriageInput, 'title' | 'location'>) {
  const id = t.title.match(TEST_ID)?.[1];
  const file = t.location.replace(/:\d+$/, '');
  const parts = file.split('/'); // tests/<api|e2e>/<module>/<file>
  const module = parts[0] === 'tests' && parts.length > 3 ? parts[2] : undefined;
  const moduleDirs = module ? `tests/api/${module} tests/e2e/${module}` : file;
  return {
    test: id ? `npx playwright test --grep "${id}\\b"` : `npx playwright test ${t.location}`,
    module: `npx playwright test ${moduleDirs}`,
    moduleFewWorkers: `npx playwright test ${moduleDirs} --workers=2`,
    freshSession: 'npm run session:refresh -- --fresh --all-roles',
    otpCheck: 'npm run otp:check',
    sync: 'npm run sync',
    report: 'npm run report:open',
    verify: 'npm run verify',
    configCheck: 'npm run config:check',
    claude: `/triage-failures ${id ?? t.location}   (in Claude Code)`,
  };
}

export function classifyFailure(t: TriageInput): FailureTriage {
  const msg = clean(t.error);
  const ex = parseExchange(msg);
  const requirements = requirementsOf(t);
  const hasBrd = requirements.length > 0;
  const c = commandsFor(t);
  const make = (verdict: Verdict, category: string, reason: string, action: string, commands: string[]): FailureTriage =>
    ({ verdict, category, reason, action, commands, ...ex, requirements });
  const got = ex.response?.status ?? Number(msg.match(/expected status [^\n]*?, got (\d{3})/)?.[1] ?? NaN);
  const wantText = msg.match(/expected status (?:not )?([\d or]+), got/)?.[1];
  const want = wantText ? wantText.split(' or ').map(Number) : [];
  const apiSays = ex.response?.message ? ` The API said: "${first(ex.response.message, 120)}".` : '';
  const code = ex.response?.appCode ? ` / ${ex.response.appCode}` : '';

  // Infrastructure first: these say nothing about the API's behaviour.
  if (/OTP for .* not received/i.test(msg)) {
    return make('not-a-bug', 'environment: OTP mail', 'The one-time code e-mail did not arrive in time.', 'Check the mailbox, then re-run the test. If the mailbox works, the mail server was just slow.', [c.otpCheck, c.test]);
  }
  if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN|socket hang up|getaddrinfo|fetch failed|net::ERR_/i.test(msg)) {
    return make('not-a-bug', 'environment: unreachable', 'The API could not be reached (network error).', 'Check that the environment is up and the base URL in .env is right (VPN?), then re-run.', [c.configCheck, c.test]);
  }
  if (t.status === 'interrupted') {
    return make('not-a-bug', 'run stopped', 'The run was stopped before this test finished.', 'Re-run it.', [c.test]);
  }
  if (/forbidden value/i.test(msg)) {
    return make('likely-bug', 'security: data leak', 'The response contains internal details (stack trace / exception) or a secret the test sent.', 'Report it to the API team with the request and traceId (bug-report text in reports/triage.md). Error responses must not expose internals or echo secrets.', [c.claude]);
  }
  if (t.status === 'timedOut' && !Number.isFinite(got)) {
    return make('needs-review', 'timeout', 'The test ran out of time: the API answered too slowly or never answered.', 'Re-run it alone. If it times out again, open the report to see which step hangs.', [c.test, c.report]);
  }

  if (Number.isFinite(got)) {
    const wantOk = want.some((s) => s < 300);
    const wantErr = want.length > 0 && want.every((s) => s >= 400);
    if (got === 429) {
      return make('not-a-bug', 'rate limit', `The API refused the request because too many were sent in a short time (429${code}).${apiSays}`, 'Not an API bug. Re-run this module alone with fewer workers. If it keeps happening, the tests send too many requests in a minute and need spreading out.', [c.moduleFewWorkers, c.test]);
    }
    if (got === 502 || got === 503 || got === 504) {
      return make('not-a-bug', 'environment: unavailable', `The API or a gateway was unavailable (${got}).`, 'The environment was down or deploying. Re-run later.', [c.test]);
    }
    if (got >= 500) {
      return make('likely-bug', 'server error', `The API crashed handling this request (${got}${code}).${apiSays}`, 'Report it to the API team with the request and traceId (bug-report text in reports/triage.md): a request must never cause a 5xx. Re-run once to see if it repeats.', [c.test, c.claude]);
    }
    if (wantErr && got < 300) {
      return hasBrd
        ? make('likely-bug', 'rule not enforced', `The API accepted a request the BRD says it must reject: expected ${want.join('/')}, got ${got}.`, 'Check the BRD section still says so. If yes, it is a bug: report it. If the BRD changed, update the test.', [c.claude])
        : make('needs-review', 'rule not enforced', `The API accepted a request the test expected it to reject: expected ${want.join('/')}, got ${got}. The test has no BRD reference.`, 'Find out whether the rule is real (BRD, API team). No rule: the test is wrong; a rule: report a bug.', [c.claude]);
    }
    if (wantOk && got === 401) {
      return make('not-a-bug', 'session', `The API did not accept the login token (401${code}).${apiSays}`, 'The saved session is no longer valid: log in again, then re-run.', [c.freshSession, c.test]);
    }
    if (wantOk && got === 403) {
      return make('needs-review', 'permission', `The API refused the action for this user (403${code}).${apiSays}`, 'Check the role in the test (test.use({ role })) is the one the BRD says performs the action. Right role: possible permissions bug; wrong role: fix the test.', [c.claude]);
    }
    if (wantOk && got === 404) {
      return make('needs-review', 'not found', `The endpoint or the record was not found (404${code}).${apiSays}`, 'Check whether the endpoint path changed (sync shows it in its plan). If not, the record the test created was gone (cleaned up by someone else?): re-run.', [c.sync, c.test]);
    }
    if (wantOk && got === 409) {
      return make('not-a-bug', 'test data', `The API reported a conflict (409${code}), usually data that already exists.${apiSays}`, 'Leftover or duplicate test data. Re-run; if it repeats, the test must use unique values (random.*) or clean up the old record.', [c.test]);
    }
    if (wantOk && (got === 412 || got === 428)) {
      return make('not-a-bug', 'test code', `A precondition header was missing or stale (${got}${code}): If-Match / ETag or an idempotency key.${apiSays}`, 'Fix the test: read a fresh ETag right before the change and send the required header. Then check and re-run.', [c.verify, c.test]);
    }
    if (wantOk && got === 400) {
      return make('needs-review', 'request rejected', `The API rejected the request as invalid (400${code}).${apiSays}`, 'Check for a spec change (sync): a new required field or rule means updating the test (/update-tests). Spec unchanged and the BRD says the request is valid: report a bug.', [c.sync, c.claude]);
    }
    if (wantErr && got >= 400) {
      return make('needs-review', 'different error', `The API rejected the request, but with ${got}${code} instead of ${want.join('/')}.${apiSays}`, 'The API checks a different rule first, or the rule changed. Compare with the BRD section: BRD clear and API differs = bug; BRD unclear = ask the API team.', [c.claude]);
    }
  }

  const codeMismatch = msg.match(/expected (\w+) (?:not )?(.+?), got (.+)$/m);
  if (codeMismatch && !/^status$/.test(codeMismatch[1]!)) {
    return make('needs-review', 'different app code', `Right status, but the API's ${codeMismatch[1]} was ${codeMismatch[3]} instead of ${codeMismatch[2]}.${apiSays}`, 'Compare with the codes the spec and BRD document. The API returns a code they do not list: report it; the documentation changed: update the test.', [c.sync, c.claude]);
  }
  if (/expected a response within/.test(msg)) {
    return make('needs-review', 'performance', first(msg.split('\n')[0]!), 'Re-run. Consistently slow: report it with the timing.', [c.test]);
  }
  if (/TypeError|ReferenceError|SyntaxError|is not a function|is not defined/.test(msg)) {
    return /Cannot read propert(y|ies) of (undefined|null)/.test(msg)
      ? make('needs-review', 'response shape', 'The test read a field that was not in the response.', 'The response shape changed (field renamed or missing). A spec change means updating the test; no spec change means the API dropped a documented field (bug).', [c.sync, c.claude])
      : make('not-a-bug', 'test code', `The test code itself failed: ${first(msg.split('\n')[0]!)}`, 'Fix the test, check it, re-run.', [c.verify, c.test]);
  }
  if (/Expected:|Received:|toBe|toEqual|toMatch|toContain|toHaveProperty/.test(msg)) {
    return hasBrd
      ? make('likely-bug', 'business outcome', `The API answered, but a value differs from what the BRD describes: ${first(msg.split('\n').find((l) => /Expected|Received/.test(l)) ?? msg.split('\n')[0]!)}`, 'Check the BRD section. BRD still says so: report a bug; BRD changed: update the test.', [c.claude])
      : make('needs-review', 'business outcome', 'A value in the response differs from what the test expected (no BRD reference on the test).', 'Find the rule (spec, BRD, API team) before calling it a bug.', [c.claude]);
  }
  if (t.status === 'timedOut') {
    return make('needs-review', 'timeout', 'The test ran out of time.', 'Re-run it alone; if it repeats, open the report to see which step hangs.', [c.test, c.report]);
  }
  return make('needs-review', 'other', first(msg.split('\n')[0] || 'failed without a message'), 'Open the HTML report for the full error and trace.', [c.report, c.claude]);
}

/** Re-run command for a group of tests: by IDs when they have them, else their files. */
export function rerunCommand(tests: Array<Pick<TriageInput, 'title' | 'location'>>): string {
  const ids = tests.map((t) => t.title.match(TEST_ID)?.[1]);
  if (ids.every(Boolean) && ids.length <= 12) return `npx playwright test --grep "${ids.length > 1 ? `(${ids.join('|')})` : ids[0]}\\b"`;
  return `npx playwright test ${[...new Set(tests.map((t) => t.location.replace(/:\d+$/, '')))].slice(0, 12).join(' ')}`;
}

export function classifySkip(t: TriageInput, setupFailed: boolean): SkipTriage {
  const ann = [...t.annotations].reverse().find((a) => a.type === 'skip' || a.type === 'fixme');
  const why = clean(ann?.description).trim();
  if (!ann) {
    return setupFailed
      ? { kind: 'not-run', reason: 'Not run: logging in the roles (session-setup) failed first.', action: 'Fix the login failure above (check the mailbox and the role users in .env), then re-run.', commands: ['npm run config:check', 'npm run otp:check', 'npm run session:refresh -- --fresh --all-roles'] }
      : { kind: 'not-run', reason: 'Not run (no reason given): a skipped group, or the run stopped early.', action: 'If it should run, give the skip a reason or remove it.', commands: [] };
  }
  if (ann.type === 'fixme') {
    if (/^conflict/i.test(why)) {
      return { kind: 'fixme', reason: `Known BRD vs spec conflict: ${why.replace(/^conflict:\s*/i, '')}`, action: 'Ask the BRD owner / API team which one is right. Then fix the BRD or the API, and remove the test.fixme line.', commands: [] };
    }
    if (/endpoint removed/i.test(why)) return { kind: 'fixme', reason: why, action: 'The endpoint left the spec: rework or delete the test (/update-tests in Claude Code).', commands: ['npm run sync'] };
    return { kind: 'fixme', reason: why || 'Marked as not working yet (test.fixme).', action: 'Fix what the reason says, then remove the test.fixme line.', commands: [] };
  }
  let m: RegExpMatchArray | null;
  if ((m = why.match(/requires env: (.+)/))) {
    return { kind: 'skip', reason: `Needs settings that are not in your .env: ${m[1]}.`, action: `Add ${m[1]} to .env (docs/6-configuration.md says what each one is), check, then re-run.`, commands: ['npm run config:check'] };
  }
  if ((m = why.match(/role (.+?) not configured: set (.+)/))) {
    return { kind: 'skip', reason: `Runs as role ${m[1]}, which has no test user configured.`, action: `Add ${m[2]} to .env, log the roles in, then re-run.`, commands: ['npm run config:check', 'npm run session:refresh -- --all-roles'] };
  }
  if (/never run against prod/i.test(why)) return { kind: 'skip', reason: 'Changes data, and this run was against prod.', action: 'By design: run it against dev or stage (ENV in .env).', commands: [] };
  if (/OTP_SOURCE=imap|test mailbox/i.test(why)) return { kind: 'skip', reason: 'Needs to read OTP mails, and no mailbox is configured.', action: 'Set OTP_SOURCE=imap and the IMAP_* settings in .env, check the mailbox, then re-run.', commands: ['npm run otp:check'] };
  return { kind: 'skip', reason: why || 'Skipped without a reason.', action: why ? 'The test skips itself for the reason above: see the test for what it needs.' : 'Give the skip a reason, or remove it.', commands: [] };
}

export function triage(tests: TriageInput[]): TriageReport {
  const setupFailed = tests.some((t) => t.project === 'session-setup' && t.outcome === 'unexpected');
  const idOf = (t: TriageInput) => t.title.match(TEST_ID)?.[1];
  const failed = tests.filter((t) => t.outcome === 'unexpected').map((t) => ({ id: idOf(t), test: t, failure: classifyFailure(t) }));
  const flaky = tests.filter((t) => t.outcome === 'flaky').map((t) => ({ id: idOf(t), test: t, failure: classifyFailure(t) }));
  const skipped = tests.filter((t) => t.outcome === 'skipped').map((t) => ({ id: idOf(t), test: t, skip: classifySkip(t, setupFailed) }));
  const order: Record<Verdict, number> = { 'likely-bug': 0, 'needs-review': 1, 'not-a-bug': 2 };
  failed.sort((a, b) => order[a.failure.verdict] - order[b.failure.verdict]);
  return {
    generatedAt: new Date().toISOString(),
    counts: { passed: tests.filter((t) => t.outcome === 'expected').length, failed: failed.length, flaky: flaky.length, skipped: skipped.length },
    failed, flaky, skipped,
  };
}

// ---------------------------------------------------------------------------- output

const LABEL: Record<Verdict, string> = { 'likely-bug': 'LIKELY BUG', 'needs-review': 'NEEDS REVIEW', 'not-a-bug': 'NOT A BUG' };
const name = (i: TriageItem) => i.test.title;

/** Skips grouped by reason: one line per reason, with the tests. */
function skipGroups(items: TriageItem[]) {
  const groups = new Map<string, { skip: SkipTriage; tests: TriageItem[] }>();
  for (const i of items) {
    const k = `${i.skip!.kind}|${i.skip!.reason}`;
    if (!groups.has(k)) groups.set(k, { skip: i.skip!, tests: [] });
    groups.get(k)!.tests.push(i);
  }
  return [...groups.values()].sort((a, b) => b.tests.length - a.tests.length);
}
/** "    Run:  a" then aligned continuation lines. */
const runLines = (cmds: string[], label: string) => cmds.map((x, i) => `${i ? ' '.repeat(label.length) : label}${x}`);
/** A skip group's fix commands, then re-running exactly those tests (when there is something to fix). */
const groupCommands = (g: { skip: SkipTriage; tests: TriageItem[] }) =>
  g.skip.commands.length ? [...g.skip.commands, rerunCommand(g.tests.map((t) => t.test))] : [];
const listIds = (tests: TriageItem[], n = 8) => {
  const ids = tests.map((t) => t.id ?? t.test.location);
  return ids.length > n ? `${ids.slice(0, n).join(', ')} and ${ids.length - n} more` : ids.join(', ');
};

export function renderConsole(r: TriageReport, mdFile?: string): string {
  const o: string[] = [];
  const v = (x: Verdict) => r.failed.filter((f) => f.failure!.verdict === x).length;
  o.push('', `=== Test triage: ${r.counts.passed} passed, ${r.counts.failed} failed, ${r.counts.flaky} flaky, ${r.counts.skipped} skipped ===`);
  if (r.failed.length) {
    o.push(`\nFAILED (${r.failed.length}): likely bug ${v('likely-bug')}, needs review ${v('needs-review')}, not a bug ${v('not-a-bug')}`);
    for (const i of r.failed) {
      const f = i.failure!;
      o.push(`\n  [${LABEL[f.verdict]}] ${name(i)}`, `    ${i.test.location}  (${f.category})`, `    Why:  ${f.reason}`, `    Do:   ${f.action}`, ...runLines(f.commands, '    Run:  '));
      if (f.verdict !== 'not-a-bug' && f.requirements.length) o.push(`    BRD:  ${f.requirements.join(', ')}`);
    }
  }
  if (r.flaky.length) o.push(`\nFLAKY (failed, then passed on retry) (${r.flaky.length}): ${listIds(r.flaky)}`);
  if (r.skipped.length) {
    o.push(`\nSKIPPED (${r.skipped.length})`);
    for (const g of skipGroups(r.skipped)) {
      o.push(`\n  ${g.tests.length} x ${g.skip.reason}`, `    Do:    ${g.skip.action}`, ...runLines(groupCommands(g), '    Run:   '), `    Tests: ${listIds(g.tests)}`);
    }
  }
  if (!r.failed.length && !r.skipped.length && !r.flaky.length) o.push('Everything passed.');
  if (mdFile) o.push(`\nDetails (with bug-report text): ${mdFile}. Second opinion: type /triage-failures in Claude Code.`);
  return o.join('\n');
}

export function renderMarkdown(r: TriageReport): string {
  const o: string[] = [];
  const v = (x: Verdict) => r.failed.filter((f) => f.failure!.verdict === x).length;
  o.push('# Test triage', '');
  o.push(`${r.generatedAt}: **${r.counts.passed} passed, ${r.counts.failed} failed, ${r.counts.flaky} flaky, ${r.counts.skipped} skipped.**`, '');
  o.push('Verdicts are rule-based guesses from the error and the test\'s BRD reference: *likely bug* means the API broke a rule the test documents; *needs review* means a person (or `/triage-failures` in Claude Code) has to compare with the spec and BRD; *not a bug* means environment, test data or test code.', '');
  if (r.failed.length) {
    o.push(`## Failed (${r.failed.length}): likely bug ${v('likely-bug')}, needs review ${v('needs-review')}, not a bug ${v('not-a-bug')}`, '');
    for (const i of r.failed) {
      const f = i.failure!;
      o.push(`### ${LABEL[f.verdict]}: ${name(i)}`, '');
      o.push(`- File: \`${i.test.location}\` (project ${i.test.project})`, `- Category: ${f.category}`, `- Why: ${f.reason}`, `- Do: ${f.action}`);
      if (f.commands.length) o.push('- Run:', ...f.commands.map((x) => `  - \`${x}\``));
      if (f.requirements.length) o.push(`- BRD: ${f.requirements.join(', ')}`);
      o.push('');
      if (f.verdict === 'likely-bug') {
        o.push('Bug report (copy):', '', '```');
        o.push(`Title: ${f.request ?? i.test.title}: ${f.category}`);
        if (f.request) o.push(`Request: ${f.request}`);
        if (f.response) o.push(`Response: ${f.response.status}${f.response.appCode ? ` / appCode ${f.response.appCode}` : ''}${f.response.message ? ` "${f.response.message}"` : ''}`);
        if (f.response?.traceId) o.push(`traceId: ${f.response.traceId}`);
        o.push(`Expected (per ${f.requirements.join(', ') || 'the test'}): see test ${i.id ?? i.test.title}`, `Found by: ${i.test.title}`);
        o.push('```', '');
      }
      o.push('<details><summary>Error</summary>', '', '```', clean(i.test.error).slice(0, 2500), '```', '</details>', '');
    }
  }
  if (r.flaky.length) {
    o.push(`## Flaky (${r.flaky.length})`, '', 'Failed first, passed on retry: usually timing or shared data.', '');
    for (const i of r.flaky) o.push(`- ${name(i)} (\`${i.test.location}\`): ${i.failure!.reason}`);
    o.push('');
  }
  if (r.skipped.length) {
    o.push(`## Skipped (${r.skipped.length})`, '');
    for (const g of skipGroups(r.skipped)) {
      o.push(`### ${g.tests.length} x ${g.skip.kind === 'fixme' ? 'fixme: ' : ''}${g.skip.reason}`, '', `**Do:** ${g.skip.action}`, '');
      const cmds = groupCommands(g);
      if (cmds.length) o.push('**Run:**', '', ...cmds.map((x) => `- \`${x}\``), '');
      for (const t of g.tests) o.push(`- ${name(t)} (\`${t.test.location}\`)`);
      o.push('');
    }
  }
  return o.join('\n');
}

/** Writes reports/triage.md + triage.json; returns the markdown path relative to rootDir. */
export function writeTriage(rootDir: string, r: TriageReport): string {
  const dir = path.join(rootDir, 'reports');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'triage.json'), `${JSON.stringify(r, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, 'triage.md'), renderMarkdown(r));
  return 'reports/triage.md';
}
