import { test as base } from '@playwright/test';
import * as allure from 'allure-js-commons';
import { loadEnvironment, type EnvironmentConfig } from '../../config';
import project from '../../config/project.config';
import { createApi, type Api } from '../app/clients';
import { TokenProvider } from '../core/auth/token-provider';
import { mask } from '../core/logger';
import type { ApiResponse } from '../core/http/api-response';
import { ContractValidator } from '../contracts/contract-validator';
import { PATHS, dereference, readSpec } from '../contracts/openapi-loader';
import { CleanupRegistry } from '../data/cleanup-registry';
import { seed } from '../data/factories';
import { SeededPool } from '../data/seeded-pool';

/**
 * THE ONLY `test` IMPORT SPECS MAY USE:  import { test, expect } from '@fixtures/index';
 *
 * Worker-scoped:  env, tokens (token cache), validator (dereferenced OpenAPI snapshot)
 * Test-scoped:    api (all domain clients), cleanup (LIFO teardown), pool (seeded data lease)
 * Auto:           _trace  – pushes requirement/endpoint annotations into Allure labels/links,
 *                           skips @destructive tests where the env forbids them,
 *                           seeds faker per test for reproducible data.
 */
interface WorkerFixtures {
  env: EnvironmentConfig;
  tokens: TokenProvider;
  validator: ContractValidator | undefined;
}

interface TestFixtures {
  api: Api;
  cleanup: CleanupRegistry;
  pool: SeededPool;
  _trace: void;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  env: [async ({}, use) => { await use(loadEnvironment()); }, { scope: 'worker' }],

  tokens: [async ({ env }, use) => {
    const t = new TokenProvider(env);
    await use(t);
    await t.dispose();
  }, { scope: 'worker' }],

  validator: [async ({}, use) => {
    const snap = await readSpec(PATHS.snapshot);
    await use(snap ? new ContractValidator(await dereference(snap)) : undefined);
  }, { scope: 'worker' }],

  api: async ({ request, env, tokens, validator }, use, testInfo) => {
    let n = 0;
    const onExchange = async (res: ApiResponse) => {
      n++;
      // Every exchange is attached (PII-masked) – invaluable when a nightly run fails.
      await testInfo.attach(`${String(n).padStart(2, '0')} ${res.request.method} ${res.request.pathTemplate} → ${res.status}`, {
        contentType: 'application/json',
        body: JSON.stringify(mask({
          correlationId: res.request.correlationId,
          idempotencyKey: res.request.idempotencyKey,
          request: { url: res.request.url, headers: res.request.headers, body: res.request.body },
          response: { status: res.status, headers: res.headers, body: res.body, durationMs: res.durationMs, attempts: res.attempts },
          contract: res.contract,
        }), null, 2),
      });
    };
    await use(createApi({ request, env, tokens, validator, onExchange }));
  },

  cleanup: async ({}, use, testInfo) => {
    const reg = new CleanupRegistry();
    await use(reg);
    const failures = await reg.runAll();
    if (failures.length) {
      await testInfo.attach('cleanup-failures.json', { body: JSON.stringify(failures, null, 2), contentType: 'application/json' });
      testInfo.annotations.push({ type: 'cleanup-failed', description: failures.map((f) => f.label).join('; ') });
    }
  },

  pool: async ({ env }, use, testInfo) => {
    await use(new SeededPool(env.testData.seededPoolFile, testInfo.parallelIndex, testInfo.config.workers));
  },

  _trace: [async ({ env }, use, testInfo) => {
    if (testInfo.tags.includes('@destructive') && !env.safety.allowDestructive) {
      testInfo.skip(true, `@destructive tests are disabled on ${env.name}`);
    }
    seed(testInfo.testId);

    for (const a of testInfo.annotations) {
      if (a.type === 'requirement' && a.description) await allure.label('requirement', a.description);
      if (a.type === 'endpoint' && a.description) { await allure.label('endpoint', a.description); await allure.story(a.description); }
      if (a.type === 'brd' && a.description) await allure.link(a.description, 'BRD', 'tms');
    }
    const domain = testInfo.tags.map((t) => t.slice(1)).find((t) => project.tags.domains.includes(t));
    if (domain) await allure.feature(domain);
    await allure.epic(`${project.appName} · ${env.name}`);
    await use();
  }, { auto: true }],
});

/** Core matchers + matchers of the packs this app activates (see src/app/expect.ts). */
export { expect } from '../app/expect';
export { trace, title } from '../traceability/trace';
