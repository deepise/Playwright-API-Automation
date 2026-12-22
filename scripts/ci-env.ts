/**
 * CI only: turn the GitHub Actions variables and secrets of the run into environment variables for
 * the next steps, under their own names (BASE_API_URL, IMAP_PASSWORD, ...), so CI needs no .env.
 *
 * Input (set by the workflow): CI_VARS_JSON = toJSON(vars) (all variables: not secret), and each
 * secret the tests use as SECRET__<NAME> = secrets.<NAME> (named one by one).
 * Output: appended to $GITHUB_ENV. Secrets win over variables of the same name. Skipped: GitHub's
 * own names (GITHUB_*, ACTIONS_*, RUNNER_*), names the workflow sets itself (CI_KEEP, e.g.
 * JIRA_AUTO_RAISE / MAIL_NOTIFY chosen per run), and the workflow's control variables
 * (CI_CONTROL). Prints names only, never values. Generic.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';

const CI_CONTROL = /^(SCHEDULE_[A-Z_]+|PUSH_SUITE|DEFAULT_ENVIRONMENT|WORKERS)$/;
const SECRET_PREFIX = 'SECRET__';
const GITHUB_OWN = /^(GITHUB_|ACTIONS_|RUNNER_)/i; // incl. the built-in github_token

function parse(name: string): Record<string, string> {
  const raw = process.env[name];
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(obj).filter(([, v]) => typeof v === 'string') as Array<[string, string]>);
  } catch {
    throw new Error(`${name} is not JSON`);
  }
}

function main() {
  const out = process.env.GITHUB_ENV;
  if (!out) throw new Error('GITHUB_ENV is not set: this script only runs inside GitHub Actions.');
  const keep = new Set((process.env.CI_KEEP ?? '').split(',').map((s) => s.trim()).filter(Boolean));
  const vars = parse('CI_VARS_JSON');
  // Secrets are named one by one in the workflow as SECRET__<NAME> (never all secrets at once:
  // GitHub treats handing over all secrets as a possible exfiltration and blocks the workflow).
  const secrets = Object.fromEntries(
    Object.entries(process.env)
      .filter(([k, v]) => k.startsWith(SECRET_PREFIX) && typeof v === 'string')
      .map(([k, v]) => [k.slice(SECRET_PREFIX.length), v as string]),
  );

  const exported: string[] = [];
  const skipped: string[] = [];
  const lines: string[] = [];
  for (const [source, values] of [['variable', vars], ['secret', secrets]] as const) {
    for (const [key, value] of Object.entries(values)) {
      if (GITHUB_OWN.test(key) || keep.has(key) || CI_CONTROL.test(key) || !/^[A-Z_][A-Z0-9_]*$/i.test(key)) {
        skipped.push(key);
        continue;
      }
      if (value === '') continue;
      // Multi-line safe: KEY<<delimiter ... delimiter.
      const delim = `EOF_${crypto.randomBytes(8).toString('hex')}`;
      lines.push(`${key}<<${delim}`, value, delim);
      exported.push(`${key} (${source})`);
    }
  }
  fs.appendFileSync(out, lines.length ? `${lines.join('\n')}\n` : '');
  console.log(`Exported ${exported.length} value(s) from GitHub variables / secrets:`);
  for (const e of exported.sort()) console.log(`  ${e}`);
  const shown = skipped.filter((k) => !/^github_token$/i.test(k));
  if (shown.length) console.log(`Not exported (set by the workflow or GitHub itself): ${shown.sort().join(', ')}`);
}

try {
  main();
} catch (e) {
  console.error(`ci-env failed: ${(e as Error).message}`);
  process.exit(1);
}
