/**
 * npm run fetch:swagger [-- --out <dir>]          LOCAL ONLY
 *
 * Files in data/swagger/ (committed, except history/):
 *   current.json            latest fetched spec (keys sorted, so re-ordering is not a change)
 *   previous.json           the spec current.json replaced, i.e. the other side of the latest diff
 *   diff-<timestamp>.json   structured diff previous -> current, with affected modules
 *   state.json              sha/version/fetchedAt for current+previous, and latestDiff
 *   history/                every superseded previous.json (gitignored)
 *
 * Rotation happens only when the spec actually changed (sha differs):
 *   history/ <- previous.json <- current.json <- fetched spec
 * Unchanged spec: nothing is rewritten except state.json's lastCheckedAt.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { parse as parseYaml } from 'yaml';
import { ROOT_DIR, fromRoot, swaggerEnv } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { modulesForOperation } from '../src/core/config/module-mapping';
import { canonicalize, normalizeSpec, sha256 } from '../src/core/swagger/openapi';
import { diffSpecs } from '../src/core/swagger/spec-diff';
import { assertLocalOnly } from './lib/ci-guard';
import { fileTimestamp, httpGet, parseHeaderLine } from '../src/core/net/http';

assertLocalOnly('fetch:swagger');

interface SpecMeta {
  sha: string;
  fetchedAt: string;
  title: string;
  apiVersion: string;
  specVersion: string;
  operations: number;
}
interface State {
  sourceUrl: string;
  lastCheckedAt: string;
  current?: SpecMeta;
  previous?: SpecMeta;
  latestDiff?: string;
}

const readJson = <T>(file: string): T | undefined => (fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as T) : undefined);
const writeJson = (file: string, data: unknown) => fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);

function parseSpec(text: string, contentType: string): unknown {
  const t = text.trimStart();
  if (t.startsWith('<')) {
    throw new Error(
      'SWAGGER_URL returned HTML, not a spec. Point it at the raw JSON/YAML document ' +
        '(e.g. /v3/api-docs, /swagger/v1/swagger.json, /openapi.json), not the Swagger UI page.',
    );
  }
  if (t.startsWith('{')) return JSON.parse(text);
  if (/ya?ml/i.test(contentType) || /^(openapi|swagger)\s*:/m.test(t)) return parseYaml(text);
  return JSON.parse(text);
}

async function main() {
  const { values } = parseArgs({ options: { out: { type: 'string', default: 'data/swagger' } } });
  const outDir = fromRoot(values.out!);
  const env = swaggerEnv();
  const profile = loadAppProfile();
  fs.mkdirSync(path.join(outDir, 'history'), { recursive: true });

  console.log(`Fetching spec from ${env.SWAGGER_URL} ...`);
  const { text, contentType } = await httpGet(env.SWAGGER_URL, {
    headers: { Accept: 'application/json, application/yaml;q=0.9, */*;q=0.1', ...parseHeaderLine(env.SWAGGER_AUTH_HEADER) },
  });
  const doc = canonicalize(parseSpec(text, contentType));
  const serialized = `${JSON.stringify(doc, null, 2)}\n`;
  const sha = sha256(serialized);
  const fetchedAt = new Date().toISOString();
  const spec = normalizeSpec(doc); // validates structure before anything is written

  const files = {
    current: path.join(outDir, 'current.json'),
    previous: path.join(outDir, 'previous.json'),
    state: path.join(outDir, 'state.json'),
  };
  const state: State = readJson<State>(files.state) ?? { sourceUrl: env.SWAGGER_URL, lastCheckedAt: fetchedAt };
  state.sourceUrl = env.SWAGGER_URL;
  state.lastCheckedAt = fetchedAt;
  const meta: SpecMeta = {
    sha, fetchedAt, title: spec.title, apiVersion: spec.apiVersion, specVersion: spec.specVersion, operations: spec.operations.length,
  };
  const rel = (f: string) => path.relative(ROOT_DIR, f);

  // First run: baseline only.
  if (!fs.existsSync(files.current)) {
    fs.writeFileSync(files.current, serialized);
    state.current = meta;
    writeJson(files.state, state);
    console.log(`Baseline created: ${rel(files.current)}  (${spec.title} ${spec.apiVersion}, ${spec.operations.length} operations, sha ${sha.slice(0, 12)})`);
    console.log('No previous spec to diff against. The next fetch will produce a diff.');
    return;
  }

  const currentText = fs.readFileSync(files.current, 'utf8');
  const currentSha = sha256(currentText);
  if (currentSha === sha) {
    writeJson(files.state, state);
    console.log(`No change: spec sha ${sha.slice(0, 12)} matches ${rel(files.current)}. Nothing rotated, no diff written.`);
    return;
  }

  // Changed: diff (current -> fetched), then rotate.
  const oldSpec = normalizeSpec(JSON.parse(currentText));
  const oldMeta = state.current ?? {
    sha: currentSha, fetchedAt: 'unknown', title: oldSpec.title, apiVersion: oldSpec.apiVersion, specVersion: oldSpec.specVersion, operations: oldSpec.operations.length,
  };
  const diff = diffSpecs(
    { ...oldSpec, sha: currentSha, fetchedAt: oldMeta.fetchedAt },
    { ...spec, sha, fetchedAt },
    (op) => modulesForOperation(op, profile.modules),
  );

  const diffFile = path.join(outDir, `diff-${fileTimestamp()}.json`);
  writeJson(diffFile, diff);

  if (fs.existsSync(files.previous)) {
    const prevSha = state.previous?.sha ?? sha256(fs.readFileSync(files.previous, 'utf8'));
    fs.renameSync(files.previous, path.join(outDir, 'history', `${fileTimestamp()}-${prevSha.slice(0, 12)}.json`));
  }
  fs.renameSync(files.current, files.previous);
  fs.writeFileSync(files.current, serialized);

  state.previous = { ...oldMeta, sha: currentSha };
  state.current = meta;
  state.latestDiff = path.basename(diffFile);
  writeJson(files.state, state);

  const s = diff.summary;
  console.log(`Spec changed: ${oldMeta.apiVersion} (${currentSha.slice(0, 12)}) -> ${spec.apiVersion} (${sha.slice(0, 12)})`);
  console.log(`  added ${s.added}, removed ${s.removed}, changed ${s.changed}, unchanged ${s.unchanged}; breaking changes: ${s.breakingChanges}`);
  if (!s.added && !s.removed && !s.changed) console.log('  (document changed but no endpoint-level differences, e.g. descriptions or examples)');
  for (const [m, eps] of Object.entries(diff.affectedModules)) console.log(`  ${m}: ${eps.length} endpoint(s)`);
  console.log(`Diff written: ${rel(diffFile)}`);
}

main().catch((e) => {
  console.error(`fetch:swagger failed: ${(e as Error).message}`);
  process.exit(1);
});
