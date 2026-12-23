/**
 * Mail summary of a test run: how many Jira issues were raised and which, per module (issue key
 * with link, verdict, test, label, short summary), plus the run's counts and the failures that
 * were not raised (not a bug). Sent after the run when MAIL_NOTIFY says so (config/env.ts
 * mailEnv), and by `npm run notify`. Never throws into the test run. Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { mailEnv } from '../../config/env';
import { heldFailures, suggestCommand, type RaiseResult } from './jira-raise';
import { raiseCommand, type TriageReport } from './triage';
import { getLogger } from '../core/log/logger';

const fileLog = getLogger('NotifyMail');

export interface JiraRun {
  mode: string;
  results: RaiseResult[];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const VERDICT = { 'likely-bug': 'Likely bug', 'needs-review': 'Needs review', conflict: 'BRD vs spec conflict' } as const;

function runInfo() {
  const env = process.env;
  const link = env.GITHUB_RUN_ID && env.GITHUB_SERVER_URL && env.GITHUB_REPOSITORY
    ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`
    : env.CI_JOB_URL || env.BUILD_URL || undefined;
  return { env: env.ENV ?? 'dev', where: link ? 'CI' : env.CI ? 'CI' : 'local', link, at: new Date() };
}

/** Raised now + already open, the issues this mail is about. */
const issuesOf = (jira?: JiraRun) => (jira?.results ?? []).filter((r) => ['raised', 'already-open', 'commented', 'would-raise'].includes(r.outcome));

export function shouldSend(when: string, report: TriageReport, jira?: JiraRun): boolean {
  if (when === 'always') return true;
  if (when === 'failures') return report.counts.failed > 0 || issuesOf(jira).length > 0;
  // Held failures wait for the user's decision, so they are worth a mail too.
  if (when === 'raised') return issuesOf(jira).length > 0 || heldFailures(report).length > 0;
  return false;
}

export function buildRunMail(report: TriageReport, jira?: JiraRun) {
  const info = runInfo();
  const issues = issuesOf(jira);
  const raised = issues.filter((r) => r.outcome === 'raised' || r.outcome === 'would-raise');
  const open = issues.filter((r) => r.outcome === 'already-open' || r.outcome === 'commented');
  const errors = (jira?.results ?? []).filter((r) => r.outcome === 'error' || r.outcome === 'skipped-cap');
  const byModule = new Map<string, RaiseResult[]>();
  for (const r of issues) byModule.set(r.module, [...(byModule.get(r.module) ?? []), r]);
  const modules = [...byModule.entries()].sort((a, b) => b[1].length - a[1].length);
  const notBug = report.failed.filter((f) => f.failure!.verdict === 'not-a-bug');
  const held = heldFailures(report);
  const heldText = held.map((f) => `${f.id ?? f.test.location} (${f.failure!.category})`).join(', ');
  const c = report.counts;
  const dry = jira?.mode === 'dry-run';
  // suggest: nothing was raised; the user verifies these and raises the real bugs themselves.
  const suggest = jira?.mode === 'suggest';
  const raiseIt = suggest ? suggestCommand(jira!.results) : '';
  const jiraLine = suggest
    ? `Jira: nothing raised. ${raised.length} possible bug(s) for you to verify, ${open.length} already open.`
    : `Jira${dry ? ' (dry-run, nothing created)' : ''}: ${raised.length} ${dry ? 'would be raised' : 'raised'}, ${open.length} already open.`

  const moduleList = modules.map(([m, rs]) => `${m} ${rs.length}`).join(', ');
  const subject = `[API tests] ${info.env}: ${raised.length} ${suggest ? 'possible bug(s) to verify' : `Jira issue(s) ${dry ? 'would be ' : ''}raised`}${open.length ? `, ${open.length} still open` : ''}${moduleList ? ` (${moduleList})` : ''} - ${c.passed} passed, ${c.failed} failed`;

  // ---- plain text
  const t: string[] = [];
  t.push(`API test run on ${info.env} (${info.where}), ${info.at.toISOString().slice(0, 16).replace('T', ' ')} UTC${info.link ? `\n${info.link}` : ''}`, '');
  t.push(`Tests: ${c.passed} passed, ${c.failed} failed, ${c.flaky} flaky, ${c.skipped} skipped.`);
  t.push(jiraLine, '');
  for (const [m, rs] of modules) {
    t.push(`${m} (${rs.length})`);
    for (const r of rs) t.push(`  ${r.key ?? '(new)'}  ${r.outcome === 'raised' ? 'NEW ' : r.outcome === 'would-raise' ? (suggest ? 'VERIFY' : 'NEW?') : 'OPEN'}  ${VERDICT[r.kind]}  ${r.test}  label ${r.label}\n      ${r.summary}${r.url ? `\n      ${r.url}` : ''}`);
    t.push('');
  }
  if (raiseIt) t.push('Verify them (reports/triage.md, HTML report), then raise the real bugs. All of them:', `  ${raiseIt}`, '');
  if (held.length) t.push(`Held for you, not raised (timeout / re-run first): ${heldText}`, `  Re-run them; to raise: ${raiseCommand(held)}`, '');
  if (notBug.length) t.push(`Failed but not raised (not an API bug): ${notBug.map((f) => `${f.id ?? f.test.location} (${f.failure!.category})`).join(', ')}`, '');
  if (errors.length) t.push(`Not raised: ${errors.map((e) => `${e.test} (${e.outcome === 'error' ? e.error : 'over the per-run cap'})`).join('; ')}`, '');
  t.push('Details: reports/triage.md and the HTML report of the run.');

  // ---- HTML
  const h: string[] = [];
  const cell = 'style="padding:4px 8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top"';
  h.push(`<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#222">`);
  h.push(`<p>API test run on <b>${esc(info.env)}</b> (${info.where}), ${esc(info.at.toISOString().slice(0, 16).replace('T', ' '))} UTC${info.link ? ` &middot; <a href="${esc(info.link)}">CI run</a>` : ''}</p>`);
  h.push(`<p><b>Tests:</b> ${c.passed} passed, <b>${c.failed} failed</b>, ${c.flaky} flaky, ${c.skipped} skipped.<br>`);
  h.push(`<b>${esc(jiraLine.replace(/:.*/, ''))}:</b> ${esc(jiraLine.replace(/^[^:]*:\s*/, ''))}</p>`);
  if (modules.length) {
    h.push(`<table style="border-collapse:collapse"><tr><th ${cell}>Module</th><th ${cell}>Issue</th><th ${cell}></th><th ${cell}>Verdict</th><th ${cell}>Test</th><th ${cell}>Label</th><th ${cell}>Summary</th></tr>`);
    for (const [m, rs] of modules) {
      rs.forEach((r, n) => {
        const key = r.key ? (r.url ? `<a href="${esc(r.url)}">${esc(r.key)}</a>` : esc(r.key)) : '(new)';
        const state = r.outcome === 'raised' ? '<b style="color:#c00">NEW</b>' : r.outcome === 'would-raise' ? (suggest ? '<b style="color:#b60">VERIFY</b>' : 'NEW (dry-run)') : 'open';
        h.push(`<tr>${n === 0 ? `<td ${cell} rowspan="${rs.length}"><b>${esc(m)}</b> (${rs.length})</td>` : ''}<td ${cell}>${key}</td><td ${cell}>${state}</td><td ${cell}>${VERDICT[r.kind]}</td><td ${cell}>${esc(r.test)}</td><td ${cell}><code>${esc(r.label)}</code></td><td ${cell}>${esc(r.summary.replace(/^\[API test\]\s*\S+\s*/, ''))}</td></tr>`);
      });
    }
    h.push('</table>');
  }
  if (raiseIt) h.push(`<p><b>Verify them, then raise the real bugs.</b> All of them: <code>${esc(raiseIt)}</code><br>Only some: keep just those test IDs in the command.</p>`);
  if (held.length) h.push(`<p><b>Held for you, not raised</b> (timeout / re-run first): ${esc(heldText)}<br>Re-run them; to raise: <code>${esc(raiseCommand(held))}</code></p>`);
  if (notBug.length) h.push(`<p><b>Failed but not raised</b> (not an API bug): ${notBug.map((f) => `${esc(f.id ?? f.test.location)} (${esc(f.failure!.category)})`).join(', ')}</p>`);
  if (errors.length) h.push(`<p style="color:#c00"><b>Not raised:</b> ${errors.map((e) => `${esc(e.test)} (${esc(e.outcome === 'error' ? e.error ?? '' : 'over the per-run cap')})`).join('; ')}</p>`);
  h.push('<p style="color:#666">Details: <code>reports/triage.md</code> and the HTML report of the run. Sent by the API test framework.</p></div>');

  return { subject, text: t.join('\n'), html: h.join('\n') };
}

type Mail = { subject: string; text: string; html: string };

/** How the mail goes out, for messages: "Microsoft Graph" or "SMTP host:port". */
export function mailRoute(env = mailEnv()): string {
  return env.transport === 'graph' ? 'Microsoft Graph' : `SMTP ${env.smtp.host}:${env.smtp.port}${env.smtp.secure ? ' (TLS)' : ' (STARTTLS)'}`;
}

/** Microsoft's usual refusals, in plain words. */
function explain(message: string): string {
  if (/5\.7\.139|SmtpClientAuthentication is disabled|basic authentication is disabled|Authentication unsuccessful/i.test(message)) {
    return `${message} | Microsoft 365 refused the SMTP password login (SMTP AUTH or basic authentication is off for this mailbox or tenant). Ask IT to enable SMTP AUTH for the sender, or use Microsoft Graph (MAIL_GRAPH_*, docs/6-configuration.md).`;
  }
  if (/5\.7\.60|SendAsDenied|not allowed to send as/i.test(message)) {
    return `${message} | SMTP_USER may not send as MAIL_FROM: use the same address for both, or get "Send As" rights.`;
  }
  if (/ErrorAccessDenied|Access is denied|Authorization_RequestDenied/i.test(message)) {
    return `${message} | The Graph app needs the application permission Mail.Send with admin consent (and may be limited to some mailboxes by an access policy).`;
  }
  return message;
}

async function sendSmtp(env: ReturnType<typeof mailEnv>, mail: Mail) {
  const transport = nodemailer.createTransport({
    host: env.smtp.host, port: env.smtp.port, secure: env.smtp.secure,
    requireTLS: !env.smtp.secure, // port 587: STARTTLS, never plain text
    auth: { user: env.smtp.user, pass: env.smtp.password },
    connectionTimeout: 20_000,
  });
  await transport.sendMail({ from: env.from, to: env.to.join(', '), subject: mail.subject, text: mail.text, html: mail.html });
}

/** Microsoft Graph: app-only token (client credentials), then POST /users/{sender}/sendMail. */
async function sendGraph(env: ReturnType<typeof mailEnv>, mail: Mail) {
  const { tenantId, clientId, clientSecret } = env.graph;
  const tokenRes = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret, scope: 'https://graph.microsoft.com/.default' }),
    signal: AbortSignal.timeout(20_000),
  });
  const token = (await tokenRes.json().catch(() => ({}))) as { access_token?: string; error?: string; error_description?: string };
  if (!tokenRes.ok || !token.access_token) {
    throw new Error(`Microsoft sign-in for the Graph app failed (${tokenRes.status}): ${token.error ?? ''} ${(token.error_description ?? '').split('\n')[0]}`.trim());
  }
  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(env.from)}/sendMail`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: { subject: mail.subject, body: { contentType: 'HTML', content: mail.html }, toRecipients: env.to.map((address) => ({ emailAddress: { address } })) },
      saveToSentItems: true,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (res.status !== 202 && !res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
    throw new Error(`Graph sendMail -> ${res.status}: ${body.error?.code ?? ''} ${body.error?.message ?? ''}`.trim());
  }
}

async function send(mail: Mail) {
  const env = mailEnv();
  try {
    if (env.transport === 'graph') await sendGraph(env, mail);
    else await sendSmtp(env, mail);
  } catch (e) {
    throw new Error(explain((e as Error).message.split('\n')[0]!));
  }
  return env.to;
}

/** reports/mail.json: the last mail attempt (sent or why not), to check later why a mail did not arrive. */
function record(entry: Record<string, unknown>) {
  // Log file: the outcome without the addresses (they stay in reports/mail.json only).
  const brief = Object.entries(entry)
    .filter(([k]) => !/^(to|from|cc|bcc)$/i.test(k))
    .map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`)
    .join(', ');
  if (entry.sent === false) fileLog.error(`mail attempt: ${brief}`);
  else fileLog.info(`mail attempt: ${brief}`);
  try {
    const dir = path.resolve(__dirname, '..', '..', 'reports');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'mail.json'), `${JSON.stringify({ at: new Date().toISOString(), ...entry }, null, 2)}\n`);
  } catch { /* never fails the run */ }
}

/** After a run: send the summary if MAIL_NOTIFY asks for it. Logs, never throws. */
export async function notifyRun(report: TriageReport, jira: JiraRun | undefined, opts: { force?: boolean; log?: (s: string) => void } = {}) {
  const log = opts.log ?? console.log;
  let env: ReturnType<typeof mailEnv>;
  try {
    env = mailEnv();
  } catch (e) {
    log(`\nMail: not sent, settings invalid: ${(e as Error).message}`);
    return;
  }
  if (!opts.force && (env.when === 'off' || !shouldSend(env.when, report, jira))) return;
  if (env.missing.length) {
    record({ sent: false, error: `not configured: ${env.missing.join('; ')}` });
    log(`\nMail: not sent, not configured: ${env.missing.join('; ')}.`);
    return;
  }
  const mail = buildRunMail(report, jira);
  try {
    const to = await send(mail);
    record({ sent: true, subject: mail.subject, recipients: to.length, via: mailRoute(env) });
    log(`\nMail: run summary sent to ${to.length} recipient(s): "${mail.subject}"`);
  } catch (e) {
    const error = (e as Error).message.split('\n')[0]!;
    record({ sent: false, subject: mail.subject, via: mailRoute(env), error });
    log(`\nMail: sending failed: ${error}`);
  }
}

/** A short test message, to check the mail settings. */
export async function sendTestMail(): Promise<string[]> {
  const env = mailEnv();
  if (env.missing.length) throw new Error(`mail not configured: ${env.missing.join('; ')}`);
  return send({
    subject: '[API tests] mail settings work',
    text: 'This is a test message from the API test framework. Run summaries will arrive like this.',
    html: '<p>This is a test message from the API test framework. Run summaries will arrive like this.</p>',
  });
}
