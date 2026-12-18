/**
 * npm run session:refresh                          force a new session for the default role
 * npm run session:refresh -- --role sales-head     ... for one role (or just: npm run session:refresh sales-head)
 * npm run session:refresh -- --all-roles           ... for every role whose credentials are set
 * npm run session:refresh -- --fresh               force a new fresh token (logs in first if needed)
 * npm run session:refresh -- --status              show cached token state per role (no network)
 *
 * Windows PowerShell 5.1 drops a bare "--": there, use
 *   npx tsx scripts/refresh-session.ts --role sales-head --fresh
 *
 * Allowed in CI (it is execution, not generation). Never prints tokens or credentials.
 */
import { missingRoleEnv } from '../config/env';
import { getRole, loadAppProfile } from '../src/core/config/app-profile';
import { getSessionManager } from '../src/core/auth/session-manager';
import { parseCliArgs } from './lib/cli-args';

async function main() {
  // parseCliArgs: also works when PowerShell 5.1 + npm swallow the flags. Role keys may be given as
  // plain arguments too, so a "--role x" whose flag npm ate still arrives as the positional "x".
  const { values: v, positionals } = parseCliArgs(
    { fresh: { type: 'boolean' }, status: { type: 'boolean' }, role: { type: 'string', multiple: true }, 'all-roles': { type: 'boolean' } },
    50,
  );
  const values = { fresh: v.fresh ?? false, status: v.status ?? false, role: v.role ?? [], 'all-roles': v['all-roles'] ?? false };
  const profile = loadAppProfile();
  const sessions = getSessionManager();

  const requested = [...values.role, ...positionals];
  const roles = values['all-roles']
    ? profile.roles.list.filter((r) => !missingRoleEnv(r.envPrefix).length).map((r) => r.key)
    : requested.length
      ? requested.map((r) => getRole(r, profile).key)
      : [profile.roles.default];

  if (!values.status) {
    if (!roles.length) throw new Error('No role has credentials configured (see npm run config:check).');
    const kind = values.fresh ? 'fresh' : 'session';
    sessions.onMintStep = (l) => {
      if (l.request) {
        const res = l.response ? ` -> ${l.response.status} (${l.response.timeMs}ms)` : '';
        console.log(`  ${l.request.method} ${l.request.url}${res}${l.attempt && l.attempt !== '1' ? ` [attempt ${l.attempt}]` : ''}`);
      } else {
        console.log(`  ${l.label}`);
      }
    };
    for (const role of roles) {
      const title = getRole(role, profile).title;
      console.log(`Minting a new ${kind} token for ${title} ...`);
      const t = await sessions.refresh(kind, role);
      console.log(`OK: ${title} ${kind} token from ${t.source}, expires ${new Date(t.expiresAt).toISOString()}\n`);
    }
  }

  console.log('Cached tokens:');
  for (const s of sessions.status()) {
    const title = getRole(s.role, profile).title;
    const detail = s.state === 'not-configured' ? `set ${s.missingEnv!.join(', ')}` : s.expiresAt ? `expires ${s.expiresAt} (from ${s.source})` : '';
    console.log(`  ${title.padEnd(20)} ${s.kind.padEnd(8)} ${s.state.padEnd(15)} ${detail}`);
  }
}

main().catch((e) => {
  console.error(`session:refresh failed: ${(e as Error).message}`);
  process.exit(1);
});
