import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { EndpointIndex } from '../src/contracts/endpoint-index';
import type { BrdTreeManifest, RequirementSet } from '../src/requirements/types';
import type { MappingFile } from '../src/traceability/mapping';

export const args = process.argv.slice(2);
export const flag = (name: string) => args.includes(`--${name}`);
export const opt = (name: string) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
};
export const positional = () => args.filter((a) => !a.startsWith('--'));

export async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T;
}

export async function loadIndex(path: string): Promise<EndpointIndex> {
  if (!existsSync(path)) throw new Error(`Endpoint index not found at ${path}. Run "npm run spec:fetch" (and "npm run spec:accept" to create the baseline).`);
  return readJson<EndpointIndex>(path);
}

export const REQ_ROOT = resolve('requirements');

export async function loadRequirementSets(module?: string, pageIds?: string[]): Promise<RequirementSet[]> {
  if (!existsSync(REQ_ROOT)) return [];
  const modules = module ? [module] : (await readdir(REQ_ROOT, { withFileTypes: true })).filter((d) => d.isDirectory() && d.name !== 'brd').map((d) => d.name);
  const out: RequirementSet[] = [];
  for (const m of modules) {
    const dir = join(REQ_ROOT, m);
    if (!existsSync(dir)) continue;
    for (const f of await readdir(dir)) {
      if (!f.endsWith('.requirements.json')) continue;
      if (pageIds && !pageIds.includes(f.replace('.requirements.json', ''))) continue;
      out.push(await readJson<RequirementSet>(join(dir, f)));
    }
  }
  return out;
}

export function fail(msg: string, code = 1): never {
  console.error(`✖ ${msg}`);
  process.exit(code);
}

/**
 * Page IDs that belong to a module: every non-skipped page in requirements/brd/<module>/_tree.json
 * (written by /fetch-brd or brd:fetch-rest), else the roots + pages declared in the map.
 */
export async function modulePageIds(module: string, map?: MappingFile): Promise<string[]> {
  const tree = join(REQ_ROOT, 'brd', module, '_tree.json');
  if (existsSync(tree)) {
    const t = await readJson<BrdTreeManifest>(tree);
    return t.pages.filter((p) => p.type === 'page' && !p.skipped).map((p) => p.pageId);
  }
  return map ? [...map.brd.roots.map((r) => r.pageId), ...map.brd.pages] : [];
}
