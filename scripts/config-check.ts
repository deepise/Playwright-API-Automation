/**
 * npm run config:check
 * Shows which env groups are configured and loads/validates the active app profile.
 * Prints variable NAMES and problems only, never values.
 */
import { authEnv, confluenceEnv, missingRoleEnv, otpEnv, roleEnvVars, runtimeEnv, swaggerEnv } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { detectCi } from './lib/ci-guard';

const groups: Array<[string, () => unknown, string]> = [
  ['runtime', runtimeEnv, 'needed by everything'],
  ['swagger', swaggerEnv, 'fetch:swagger (local)'],
  ['confluence', confluenceEnv, 'fetch:brd (local)'],
  ['auth', authEnv, 'test runs + session:refresh (session cache; credentials are per role, below)'],
  ['otp', otpEnv, 'test runs + session:refresh (OTP mailbox or static OTP)'],
];

let failures = 0;
console.log(`CI detected: ${detectCi() ?? 'no'}\n\nEnvironment groups:`);
for (const [name, load, usedBy] of groups) {
  try {
    load();
    console.log(`  OK       ${name.padEnd(11)} ${usedBy}`);
  } catch (e) {
    failures++;
    console.log(`  MISSING  ${name.padEnd(11)} ${usedBy}`);
    console.log(String((e as Error).message).split('\n').slice(1, -1).map((l) => `           ${l}`).join('\n'));
  }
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
