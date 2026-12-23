/**
 * npm run config:check
 * Shows which env groups are configured and loads/validates the active app profile.
 * Prints variable NAMES and problems only, never values.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR, authEnv, confluenceEnv, jiraEnv, mailEnv, missingRoleEnv, otpEnv, roleEnvVars, runtimeEnv, swaggerEnv } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { detectCi } from './lib/ci-guard';

const groups: Array<[string, () => unknown, string]> = [
  ['runtime', runtimeEnv, 'needed by everything'],
  ['swagger', swaggerEnv, 'fetch:swagger (local)'],
  ['confluence', confluenceEnv, 'fetch:brd (local)'],
  ['auth', authEnv, 'test runs + session:refresh (session cache; credentials are per role, below)'],
  ['otp', otpEnv, 'test runs + session:refresh (OTP mailbox or static OTP)'],
];

/**
 * Common .env mistakes, reported by key name and line number only (never a value):
 * a key set twice (the LAST one wins), an unquoted value starting with # or containing " #"
 * (the rest is read as a comment), a line that is not KEY=value.
 */
function dotenvProblems(): string[] {
  const file = process.env.CONFIG_CHECK_DOTENV ?? path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(file)) return [];
  const seen = new Map<string, number[]>();
  const out: string[] = [];
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) {
      out.push(`line ${n + 1}: not KEY=value (a key with spaces or a missing "="?)`);
      return;
    }
    const [, key, value] = m as unknown as [string, string, string];
    seen.set(key, [...(seen.get(key) ?? []), n + 1]);
    const quoted = /^(['"`]).*\1\s*(#.*)?$/.test(value);
    // dotenv cuts an unquoted value at ANY "#" (ab#cd -> ab).
    if (!quoted && value.includes('#') && !/^[^#]*\s#/.test(value)) {
      out.push(`line ${n + 1}: ${key} contains "#", read as a comment from there: put the value in single quotes, e.g. ${key}='...'`);
    }
  });
  for (const [key, lines] of seen) if (lines.length > 1) out.push(`${key} is set ${lines.length} times (lines ${lines.join(', ')}): the LAST one is used; keep one`);
  return out;
}

let failures = 0;
console.log(`CI detected: ${detectCi() ?? 'no'}`);
const envProblems = dotenvProblems();
if (envProblems.length) console.log(`\n.env problems (names and lines only):\n${envProblems.map((p) => `  WARN     ${p}`).join('\n')}`);
console.log('\nEnvironment groups:');
// Groups only the local-only commands use (fetching the spec / BRD): never needed in CI.
const LOCAL_ONLY = new Set(['swagger', 'confluence']);
const inCi = !!detectCi();
for (const [name, load, usedBy] of groups) {
  try {
    load();
    console.log(`  OK       ${name.padEnd(11)} ${usedBy}`);
  } catch (e) {
    if (inCi && LOCAL_ONLY.has(name)) {
      console.log(`  n/a      ${name.padEnd(11)} ${usedBy}: not used in CI`);
      continue;
    }
    failures++;
    console.log(`  MISSING  ${name.padEnd(11)} ${usedBy}`);
    console.log(String((e as Error).message).split('\n').slice(1, -1).map((l) => `           ${l}`).join('\n'));
  }
}

// Jira is optional: report it, never count it as a failure.
try {
  const j = jiraEnv();
  const what = j.mode === 'suggest'
    ? `JIRA_AUTO_RAISE=suggest: list ${j.raise.join(', ')} for you to verify and raise (nothing is created)`
    : `JIRA_AUTO_RAISE=${j.mode}: raise ${j.raise.join(', ')} (max ${j.maxPerRun} per run)`;
  if (j.missing.length) console.log(`  ${j.mode === 'on' ? 'MISSING ' : 'optional'} ${'jira'.padEnd(11)} ${what}\n           needs ${j.missing.join('; ')}`);
  else console.log(`  OK       ${'jira'.padEnd(11)} ${what}; project ${j.projectKey}, issue type ${j.issueType}`);
} catch (e) {
  console.log(`  INVALID  ${'jira'.padEnd(11)} ${String((e as Error).message).split('\n').slice(1, -1).join('; ').trim()}`);
}

try {
  const m = mailEnv();
  const sender = process.env.MAIL_FROM?.trim() ? 'MAIL_FROM' : process.env.CONFLUENCE_EMAIL?.trim() ? 'CONFLUENCE_EMAIL' : 'IMAP_USER';
  const via = m.transport === 'graph' ? 'Microsoft Graph' : `SMTP ${m.smtp.host || '?'}:${m.smtp.port}`;
  const what = `MAIL_NOTIFY=${m.when}: run summary to ${m.to.length} recipient(s), from ${sender}, via ${via}`;
  if (m.missing.length) console.log(`  ${m.when === 'off' ? 'optional' : 'MISSING '} ${'mail'.padEnd(11)} ${what}\n           needs ${m.missing.join('; ')}`);
  else console.log(`  OK       ${'mail'.padEnd(11)} ${what} (check: npm run notify -- --test)`);
} catch (e) {
  console.log(`  INVALID  ${'mail'.padEnd(11)} ${String((e as Error).message).split('\n').slice(1, -1).join('; ').trim()}`);
}

console.log('\nApp profile:');
try {
  const p = loadAppProfile();
  console.log(`  OK       ${p.key}: ${p.name}`);
  console.log(`           modules: ${p.modules.map((m) => m.key).join(', ')}`);
  console.log(`           sensitive endpoints: ${p.sensitiveEndpoints.length}`);
  console.log(`           auth module "${p.auth.module}"; session from the login flow${p.auth.freshToken ? `, recent MFA from the step-up flow (${p.auth.freshToken.mode})` : ''}`);

  console.log('\nRoles (test users, one per role):');
  for (const r of p.roles.list) {
    const missing = missingRoleEnv(r.envPrefix);
    const vars = roleEnvVars(r.envPrefix);
    const isDefault = r.key === p.roles.default ? ' (default)' : '';
    const otpTo = process.env[vars.email]?.trim() ? `OTP mail filtered by ${vars.email}` : `no ${vars.email}: OTP mail not filtered by recipient`;
    if (missing.length) {
      console.log(`  MISSING  ${r.title}${isDefault}: set ${missing.join(', ')} (its tests will be skipped)`);
      if (r.key === p.roles.default) failures++;
    } else {
      console.log(`  OK       ${r.title}${isDefault}: ${vars.username} / ${vars.password}; ${otpTo}`);
    }
  }
} catch (e) {
  failures++;
  console.log(`  INVALID  ${(e as Error).message.replace(/\n/g, '\n           ')}`);
}

console.log(failures ? `\n${failures} problem(s). Fill .env from .env.example; groups you don't use yet can stay empty.` : '\nAll configured.');
process.exitCode = failures ? 1 : 0;
