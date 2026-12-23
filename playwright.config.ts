/**
 * Execution only. Specs live in tests/api/<module>/*.spec.ts and tests/e2e/<module>/*.spec.ts.
 * Projects:
 *   session-setup  logs every configured role in once (reuses cached sessions while valid)
 *   auth           the auth module's specs (login, OTP, step-up): one at a time, after session-setup
 *   api / e2e      everything else; start after session-setup, run in parallel
 */
import { defineConfig } from '@playwright/test';
import { loadAppProfile } from './src/core/config/app-profile';
import { initLogging } from './src/core/log/logger';
import { AUTH_PROJECT } from './src/runner/projects';

// logs/Execution-<dd-MM-yyyy>.log (local, one per day) or one file per CI run: fixed here, in the
// main process, so the workers it starts write to the same file.
initLogging();

const S = '[\\\\/]'; // path separator on any OS
const authModule = loadAppProfile().auth.module;
const authSpecs = new RegExp(`${S}tests${S}(api|e2e)${S}${authModule}${S}.*\\.spec\\.ts$`);

export default defineConfig({
  testDir: 'tests',
  outputDir: 'reports/test-results',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // OTP mails can take a while: leave room for IMAP polling inside a test.
  timeout: 4 * 60_000,
  // `--list` runs nothing: only print the list, so the last real run's reports are not overwritten.
  reporter: process.argv.includes('--list')
    ? [['list']]
    : [
        ['list'],
        ['html', { outputFolder: 'reports/html', open: 'never' }],
        ['json', { outputFile: 'reports/results.json' }],
        // Why tests failed (likely bug or not) and why they were skipped: console + reports/triage.md.
        ['./src/runner/triage-reporter.ts'],
      ],
  projects: [
    { name: 'session-setup', testMatch: new RegExp(`${S}tests${S}_setup${S}session\\.setup\\.ts$`) },
    // After session-setup: the auth tests and the setup logins would otherwise compete for the one
    // OTP mailbox (lock), and the setup could run out of time waiting.
    { name: AUTH_PROJECT, testMatch: authSpecs, dependencies: ['session-setup'] },
    {
      name: 'api',
      testMatch: new RegExp(`${S}tests${S}api${S}.*\\.spec\\.ts$`),
      testIgnore: authSpecs,
      dependencies: ['session-setup'],
      fullyParallel: true,
    },
    {
      name: 'e2e',
      testMatch: new RegExp(`${S}tests${S}e2e${S}.*\\.spec\\.ts$`),
      testIgnore: authSpecs,
      dependencies: ['session-setup'],
      fullyParallel: true,
    },
  ],
});
