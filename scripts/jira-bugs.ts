/**
 * npm run jira:bugs [-- --open] [--module <name>] [--since <days | yyyy-mm-dd>] [--markdown] [--json]
 *
 * The list of Jira issues this framework raised (read-only): every issue in JIRA_PROJECT_KEY that
 * carries the JIRA_LABELS label(s) the framework puts on each issue (default api-test-auto).
 * Grouped per module (label module-<name>), with key, status, verdict (label verdict-<kind>), test
 * ID (from the summary), created date, assignee and link. Issues raised or updated by the last run
 * (reports/jira.json) are marked.
 *   --open      only unresolved issues
 *   --module    only that module
 *   --since     created in the last <n> days, or since a date
 *   --markdown  also write reports/jira-bugs.md (a table per module, links included)
 *   --json      also write reports/jira-bugs.json
 * Works locally and in CI. Creates and changes nothing. Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR, jiraEnv } from '../config/env';
import { JiraClient, type FoundIssue } from '../src/core/jira/client';
import { getLogger } from '../src/core/log/logger';
import { parseCliArgs } from './lib/cli-args';

const log = getLogger('JiraBugs');
const VERDICT: Record<string, string> = { 'likely-bug': 'likely bug', 'needs-review': 'needs review', conflict: 'BRD vs spec conflict' };

interface Bug extends FoundIssue {
  module: string;
  verdict: string;
  test: string;
  open: boolean;
  lastRun: boolean;
}

const day = (iso: string) => (iso ? iso.slice(0, 10) : '');
const q = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

function lastRunKeys(): Set<string> {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'reports', 'jira.json'), 'utf8')) as { results?: Array<{ key?: string; outcome?: string }> };
    return new Set((j.results ?? []).filter((r) => r.key && r.outcome !== 'error').map((r) => r.key!));
  } catch {
    return new Set();
  }
}

function toBug(i: FoundIssue, recent: Set<string>): Bug {
  const label = (prefix: string) => i.labels.find((l) => l.startsWith(prefix))?.slice(prefix.length);
  const verdict = label('verdict-');
  return {
    ...i,
    module: label('module-') ?? '(no module)',
    verdict: verdict ? VERDICT[verdict] ?? verdict : '-',
    test: i.summary.match(/^\[API test\]\s+(\S+)/)?.[1] ?? '-',
    open: i.statusCategory ? i.statusCategory !== 'done' : !i.resolution,
    lastRun: recent.has(i.key),
  };
}

function sinceJql(v: string): string {
  if (/^\d+$/.test(v)) return `created >= -${v}d`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return `created >= ${q(v)}`;
  throw new Error('--since takes a number of days (e.g. 7) or a date (yyyy-mm-dd)');
}

function renderConsole(bugs: Bug[], jql: string): string {
  const o: string[] = [];
  const open = bugs.filter((b) => b.open).length;
  o.push(`\n=== Jira issues raised by the API tests: ${bugs.length} (${open} open, ${bugs.length - open} closed) ===`);
  o.push(`JQL: ${jql}`);
  const modules = [...new Set(bugs.map((b) => b.module))].sort();
  for (const m of modules) {
    const list = bugs.filter((b) => b.module === m);
    o.push('', `${m}: ${list.length} (${list.filter((b) => b.open).length} open)`);
    for (const b of list) {
      o.push(`  ${b.lastRun ? '*' : ' '} ${b.key.padEnd(9)} ${b.status.padEnd(13)} ${b.test.padEnd(18)} ${b.verdict.padEnd(13)} ${day(b.created)}  ${b.assignee ?? 'unassigned'}`);
      o.push(`${' '.repeat(14)}${b.summary.replace(/^\[API test\]\s+\S+\s*/, '')}`);
      o.push(`${' '.repeat(14)}${b.url}`);
    }
  }
  if (bugs.some((b) => b.lastRun)) o.push('', '* = raised or updated by the last run (reports/jira.json)');
  return o.join('\n');
}

function renderMarkdown(bugs: Bug[], jql: string): string {
  const esc = (s: string) => s.replace(/\|/g, '\\|');
  const open = bugs.filter((b) => b.open).length;
  const o: string[] = ['# Jira issues raised by the API tests', ''];
  o.push(`${new Date().toISOString()}: **${bugs.length} issues, ${open} open, ${bugs.length - open} closed.** JQL: \`${jql}\``, '');
  o.push('| Module | Issues | Open |', '|---|---|---|');
  const modules = [...new Set(bugs.map((b) => b.module))].sort();
  for (const m of modules) {
    const l = bugs.filter((b) => b.module === m);
    o.push(`| ${m} | ${l.length} | ${l.filter((b) => b.open).length} |`);
  }
  for (const m of modules) {
    o.push('', `## ${m}`, '', '| Issue | Status | Test | Verdict | Created | Assignee | Summary |', '|---|---|---|---|---|---|---|');
    for (const b of bugs.filter((x) => x.module === m)) {
      o.push(`| [${b.key}](${b.url})${b.lastRun ? ' *' : ''} | ${b.status} | ${b.test} | ${b.verdict} | ${day(b.created)} | ${b.assignee ?? '-'} | ${esc(b.summary.replace(/^\[API test\]\s+\S+\s*/, ''))} |`);
    }
  }
  if (bugs.some((b) => b.lastRun)) o.push('', '\\* raised or updated by the last run.');
  return `${o.join('\n')}\n`;
}

async function main() {
  const { values } = parseCliArgs(
    { open: { type: 'boolean' }, module: { type: 'string' }, since: { type: 'string' }, markdown: { type: 'boolean' }, json: { type: 'boolean' } },
    0,
  );
  const env = jiraEnv();
  if (env.missing.length) throw new Error(`Jira not configured: ${env.missing.join('; ')}`);
  if (!env.labels.length) throw new Error('JIRA_LABELS is empty: the framework\'s issues cannot be told apart from others. Set it (default api-test-auto).');

  const where = [`project = ${q(env.projectKey)}`, `labels in (${env.labels.map(q).join(', ')})`];
  if (values.open) where.push('resolution = Unresolved');
  if (values.module) where.push(`labels = ${q(`module-${values.module}`)}`);
  if (values.since) where.push(sinceJql(values.since));
  const jql = `${where.join(' AND ')} ORDER BY created DESC`;

  const client = new JiraClient({ baseUrl: env.baseUrl, authHeader: env.authHeader, projectKey: env.projectKey });
  log.info(`listing issues: ${jql}`);
  const recent = lastRunKeys();
  const bugs = (await client.search(jql)).map((i) => toBug(i, recent)).sort((a, b) => Number(b.open) - Number(a.open) || b.created.localeCompare(a.created));
  log.info(`found ${bugs.length} issue(s), ${bugs.filter((b) => b.open).length} open`);

  if (!bugs.length) {
    console.log(`No Jira issues raised by the API tests match: ${jql}`);
  } else {
    console.log(renderConsole(bugs, jql));
  }
  const out = path.join(ROOT_DIR, 'reports');
  if (values.markdown || values.json) fs.mkdirSync(out, { recursive: true });
  if (values.markdown) {
    fs.writeFileSync(path.join(out, 'jira-bugs.md'), renderMarkdown(bugs, jql));
    console.log('\nWritten: reports/jira-bugs.md');
  }
  if (values.json) {
    fs.writeFileSync(path.join(out, 'jira-bugs.json'), `${JSON.stringify({ at: new Date().toISOString(), jql, bugs }, null, 2)}\n`);
    console.log('Written: reports/jira-bugs.json');
  }
}

main().catch((e) => {
  log.error('jira:bugs failed', e);
  console.error(`jira:bugs failed: ${(e as Error).message}`);
  process.exit(1);
});
