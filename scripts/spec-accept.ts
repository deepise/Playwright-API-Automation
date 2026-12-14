/**
 * npm run spec:accept
 * Promotes the fetched live spec to the committed baseline:
 *   .cache/openapi/live.json -> contracts/openapi.snapshot.json (+ endpoint-index.json, meta)
 * Run ONLY after tests have been updated for the drift (the PR then shows spec + test changes together).
 */
import { copyFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { buildEndpointIndex } from '../src/contracts/endpoint-index';
import { PATHS, dereference, readSpec, writeJson } from '../src/contracts/openapi-loader';
import { fail, readJson } from './_shared';

(async () => {
  if (!existsSync(PATHS.live)) fail('Nothing to accept – run "npm run spec:fetch" first');
  await mkdir('contracts', { recursive: true });
  await copyFile(PATHS.live, PATHS.snapshot);
  const doc = (await readSpec(PATHS.snapshot))!;
  await writeJson(PATHS.index, buildEndpointIndex(await dereference(doc)));
  await writeJson('contracts/openapi.snapshot.meta.json', await readJson(PATHS.liveMeta));
  console.log(`✔ Baseline updated to ${doc.info.title} v${doc.info.version}. Regenerate types with: npm run spec:types`);
})().catch((e) => fail(e instanceof Error ? e.message : String(e)));
