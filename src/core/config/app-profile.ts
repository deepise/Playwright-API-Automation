import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR, profileEnv } from '../../../config/env';
import { appProfileSchema, type AppProfile, type ModuleDef, type RoleDef } from './app-profile.schema';

export interface LoadedProfile extends AppProfile {
  /** Folder holding the profile, e.g. <repo>/config/apps/banking */
  dir: string;
  key: string;
}

let cache: LoadedProfile | undefined;

/** Load and validate config/apps/<APP_PROFILE>/app.profile.ts. */
export function loadAppProfile(profileKey = profileEnv().APP_PROFILE): LoadedProfile {
  if (cache && cache.key === profileKey) return cache;

  const dir = path.join(ROOT_DIR, 'config', 'apps', profileKey);
  const file = path.join(dir, 'app.profile.ts');
  if (!fs.existsSync(file)) {
    const available = fs.existsSync(path.dirname(dir)) ? fs.readdirSync(path.dirname(dir)).join(', ') : '(none)';
    throw new Error(`App profile "${profileKey}" not found at ${path.relative(ROOT_DIR, file)}. Available: ${available}`);
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const raw = require(file).default;
  const parsed = appProfileSchema.safeParse(raw);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n');
    throw new Error(`App profile "${profileKey}" is invalid:\n${msg}`);
  }
  const profile = parsed.data;

  const dupes = profile.modules.map((m) => m.key).filter((k, i, all) => all.indexOf(k) !== i);
  if (dupes.length) throw new Error(`App profile "${profileKey}": duplicate module keys: ${[...new Set(dupes)].join(', ')}`);

  if (!profile.modules.some((m) => m.key === profile.auth.module)) {
    throw new Error(`App profile "${profileKey}": auth.module "${profile.auth.module}" is not one of its modules (${profile.modules.map((m) => m.key).join(', ')})`);
  }

  for (const f of [profile.domainNotesFile, profile.testDataRulesFile]) {
    if (f && !fs.existsSync(path.join(dir, f))) {
      throw new Error(`App profile "${profileKey}": referenced file not found: ${path.relative(ROOT_DIR, path.join(dir, f))}`);
    }
  }

  cache = { ...profile, dir, key: profileKey };
  return cache;
}

export function getModule(key: string, profile = loadAppProfile()): ModuleDef {
  const m = profile.modules.find((x) => x.key === key);
  if (!m) throw new Error(`Unknown module "${key}". Modules in profile "${profile.key}": ${profile.modules.map((x) => x.key).join(', ')}`);
  return m;
}

export function getRole(key: string | undefined, profile = loadAppProfile()): RoleDef {
  const k = key ?? profile.roles.default;
  const r = profile.roles.list.find((x) => x.key === k);
  if (!r) throw new Error(`Unknown role "${k}". Roles in profile "${profile.key}": ${profile.roles.list.map((x) => x.key).join(', ')}`);
  return r;
}

/**
 * True when "METHOD /path" matches a pattern like "POST /transfers/*", "* /cards/*" or
 * "PATCH /users/{userId}" ({name} = one path segment, so concrete paths like /users/42 match too).
 */
export function endpointMatches(endpoint: string, pattern: string): boolean {
  const [m, rawPath] = endpoint.split(' ');
  const [pm, pp] = pattern.split(' ');
  if (!m || !rawPath || !pm || !pp) return false;
  if (pm !== '*' && pm.toUpperCase() !== m.toUpperCase()) return false;
  const p = rawPath.split(/[?#]/)[0]!;
  const esc = (s: string) => s.replace(/[.+?^$()|[\]\\]/g, '\\$&');
  const source = pp
    .split('*')
    .map((part) => part.split(/\{[^}]+\}/).map((s) => esc(s).replace(/[{}]/g, '\\$&')).join('[^/]+'))
    .join('[^?#]*');
  return new RegExp(`^${source}$`).test(p);
}

export const isSensitiveEndpoint = (endpoint: string, profile = loadAppProfile()) =>
  profile.sensitiveEndpoints.some((pat) => endpointMatches(endpoint, pat));
