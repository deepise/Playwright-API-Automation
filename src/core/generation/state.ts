/**
 * tests/generation-state.json (committed): per module, when its tests were last generated or
 * updated, from which spec and BRD, and the last spec diff already applied. `npm run update` uses
 * it to find every spec change since then, not only the latest one. Generic.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface ModuleGenState {
  /** Last `generate -- <module> --done`. */
  generatedAt?: string;
  /** Last `update -- <module> --done`. */
  updatedAt?: string;
  specSha?: string;
  specVersion?: string;
  brdGeneratedAt?: string;
  /** File name of the newest data/swagger/diff-*.json already reflected in the tests. */
  lastDiff?: string;
}

export interface GenerationState {
  $comment?: string;
  modules: Record<string, ModuleGenState>;
}

export const STATE_FILE = path.join('tests', 'generation-state.json');

export function readGenerationState(rootDir: string): GenerationState {
  const file = path.join(rootDir, STATE_FILE);
  if (!fs.existsSync(file)) return { modules: {} };
  return JSON.parse(fs.readFileSync(file, 'utf8')) as GenerationState;
}

export function writeModuleState(rootDir: string, moduleKey: string, patch: ModuleGenState): ModuleGenState {
  const prev = readGenerationState(rootDir);
  const next = { ...prev.modules[moduleKey], ...patch };
  const state: GenerationState = {
    $comment: 'Written by npm run generate/update -- <module> --done. Do not edit by hand.',
    modules: Object.fromEntries(Object.entries({ ...prev.modules, [moduleKey]: next }).sort(([a], [b]) => a.localeCompare(b))),
  };
  fs.writeFileSync(path.join(rootDir, STATE_FILE), `${JSON.stringify(state, null, 2)}\n`);
  return next;
}

/** data/swagger/diff-*.json file names, oldest first (names carry a sortable timestamp). */
export function listDiffs(rootDir: string): string[] {
  const dir = path.join(rootDir, 'data', 'swagger');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /^diff-.+\.json$/.test(f)).sort();
}
