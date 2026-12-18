/**
 * Spec changes not yet applied to a module's tests, shared by `npm run update` and `npm run sync`.
 *
 * A module's pending diffs are the data/swagger/diff-*.json files newer than its `lastDiff` in
 * tests/generation-state.json (a module with no record gets the latest diff only). Endpoints are
 * assigned to modules with the CURRENT profile, not the one stored in the diff, so an endpoint that
 * was unmapped when the spec was fetched lands in its module once the profile maps it. Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ModuleDef } from '../config/app-profile.schema';
import { modulesForOperation } from '../config/module-mapping';
import { normalizePathKey } from '../swagger/openapi';
import type { Change, EndpointSummary, SpecDiff } from '../swagger/spec-diff';
import { endpointCalls, stripComments, type ScannedFile } from './spec-scan';
import { listDiffs, readGenerationState } from './state';

export interface EndpointChange {
  endpoint: string;
  key: string;
  status: 'added' | 'removed' | 'changed';
  previousEndpoint?: string;
  changes: Array<Change & { diff: string }>;
  diffs: string[];
}

export const endpointKeyOf = (endpoint: string) => {
  const [m, p] = endpoint.split(' ');
  return `${m} ${normalizePathKey(p ?? '')}`;
};

const readDiff = (rootDir: string, name: string) =>
  JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'swagger', name), 'utf8')) as SpecDiff;

/** Modules an endpoint of a diff belongs to under the current profile. */
export function modulesOfSummary(e: EndpointSummary, modules: ModuleDef[]): string[] {
  const p = e.endpoint.split(' ')[1] ?? '';
  return modulesForOperation({ path: p, tags: e.tags ?? [] }, modules);
}

/** Diffs not yet applied to a module: newer than its lastDiff; never-recorded modules get the latest only. */
export function pendingDiffs(rootDir: string, moduleKey: string, only?: string): string[] {
  const all = listDiffs(rootDir);
  if (only) {
    if (!all.includes(only)) throw new Error(`Diff "${only}" not found in data/swagger/ (have: ${all.join(', ') || 'none'})`);
    return [only];
  }
  const last = readGenerationState(rootDir).modules[moduleKey]?.lastDiff;
  if (last) return all.filter((d) => d > last);
  return all.slice(-1);
}

/** Every endpoint of the module the diffs touch, merged across diffs (later diffs win for status). */
export function collectChanges(rootDir: string, modules: ModuleDef[], moduleKey: string, diffNames: string[]): EndpointChange[] {
  const byKey = new Map<string, EndpointChange>();
  const mine = (e: EndpointSummary) => modulesOfSummary(e, modules).includes(moduleKey);
  for (const name of diffNames) {
    const d = readDiff(rootDir, name);
    const touch = (endpoint: string, status: EndpointChange['status'], extra: Partial<EndpointChange> = {}) => {
      const key = endpointKeyOf(endpoint);
      const cur = byKey.get(key);
      if (!cur) byKey.set(key, { endpoint, key, status, changes: [], diffs: [name], ...extra });
      else {
        // added then removed = removed; removed then added = changed; added then changed = added.
        cur.status = cur.status === 'removed' && status === 'added' ? 'changed' : status === 'changed' && cur.status === 'added' ? 'added' : status;
        cur.endpoint = endpoint;
        if (!cur.diffs.includes(name)) cur.diffs.push(name);
        if (extra.previousEndpoint) cur.previousEndpoint ??= extra.previousEndpoint;
      }
      return byKey.get(key)!;
    };
    for (const e of d.added) if (mine(e)) touch(e.endpoint, 'added');
    for (const e of d.removed) if (mine(e)) touch(e.endpoint, 'removed');
    for (const e of d.changed) {
      if (!mine(e)) continue;
      const ec = touch(e.endpoint, 'changed', e.previousEndpoint ? { previousEndpoint: e.previousEndpoint } : {});
      ec.changes.push(...e.changes.map((c) => ({ ...c, diff: name })));
    }
  }
  return [...byKey.values()].sort((a, b) => a.endpoint.localeCompare(b.endpoint));
}

const keysOf = (c: EndpointChange) => new Set([c.key, ...(c.previousEndpoint ? [endpointKeyOf(c.previousEndpoint)] : [])]);

/** Tests calling the endpoint directly, plus every test of a file whose helpers call it. */
export function touchingTests(files: ScannedFile[], c: EndpointChange): Array<{ id?: string; file: string; line: number; viaHelper: boolean }> {
  const keys = keysOf(c);
  return files.flatMap((f) => {
    const viaHelper = f.helperEndpoints.some((k) => keys.has(k));
    return f.tests
      .filter((t) => viaHelper || t.endpoints.some((k) => keys.has(k)))
      .map((t) => ({ id: t.id, file: f.file, line: t.line, viaHelper: !t.endpoints.some((k) => keys.has(k)) }));
  });
}

/** Non-spec code of the profile (auth flows, helpers) that calls the endpoint. Paths relative to rootDir. */
export function profileCodeUsing(rootDir: string, profileDir: string, c: EndpointChange): string[] {
  const keys = keysOf(c);
  return fs
    .readdirSync(profileDir)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))
    .filter((f) => endpointCalls(stripComments(fs.readFileSync(path.join(profileDir, f), 'utf8'))).some((x) => keys.has(x.key)))
    .map((f) => path.relative(rootDir, path.join(profileDir, f)).replace(/\\/g, '/'));
}
