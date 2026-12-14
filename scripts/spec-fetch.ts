/**
 * npm run spec:fetch [-- --url=<override>]
 * Fetches the LIVE OpenAPI JSON, validates it, and writes:
 *   .cache/openapi/live.json, live.meta.json, endpoint-index.live.json
 */
import { loadEnvironment } from '../config';
import { buildEndpointIndex } from '../src/contracts/endpoint-index';
import { PATHS, dereference, fetchLiveSpec, writeJson } from '../src/contracts/openapi-loader';
import { fail, opt } from './_shared';

(async () => {
  const url = opt('url') ?? loadEnvironment().openApiUrl;
  const { doc, meta } = await fetchLiveSpec(url);
  const index = buildEndpointIndex(await dereference(doc));
  await writeJson(PATHS.liveIndex, index);
  console.log(`✔ Fetched ${meta.title} v${meta.version} (OpenAPI ${meta.openapi}) from ${url}`);
  console.log(`  sha256 ${meta.sha256.slice(0, 12)} · ${Object.keys(index.endpoints).length} operations → ${PATHS.liveIndex}`);
})().catch((e) => fail(e instanceof Error ? e.message : String(e)));
