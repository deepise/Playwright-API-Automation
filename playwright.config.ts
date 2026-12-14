import { defineConfig } from '@playwright/test';
import 'dotenv/config';

const CI = Boolean(process.env.CI);
const ENV = process.env.TEST_ENV ?? 'dev';

/**
 * API-only Playwright config: no browsers are installed or launched.
 * Projects:
 *   api                 single-endpoint specs (tests/api/**)  – fully parallel
 *   e2e                 chained flows (tests/e2e/**)          – limited parallelism (shared ledgers)
 *   framework-selftest  offline unit tests of the framework   – no environment needed
 */
export default defineConfig({
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: CI,
  // Retries hide flaky money movement; keep 0 locally, 1 in CI and track flakiness in Allure.
  retries: CI ? 1 : 0,
  workers: CI ? 4 : undefined,
  outputDir: 'reports/test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    ['json', { outputFile: 'reports/json/results.json' }],
    ['allure-playwright', {
      resultsDir: 'reports/allure-results',
      detail: true,
      suiteTitle: false,
      environmentInfo: { TEST_ENV: ENV, NODE: process.version, OPENAPI_URL: process.env.OPENAPI_URL ?? '' },
    }],
  ],
  use: {
    // Every request is fully logged by BaseApiClient; Playwright traces add little for API tests.
    trace: 'off',
    extraHTTPHeaders: { 'User-Agent': `banking-api-tests/${ENV}` },
    ignoreHTTPSErrors: false,
  },
  projects: [
    { name: 'api', testDir: 'tests/api', fullyParallel: true },
    { name: 'e2e', testDir: 'tests/e2e', fullyParallel: false, workers: CI ? 2 : 1 },
    { name: 'framework-selftest', testDir: 'tests/_framework', fullyParallel: true },
  ],
});
