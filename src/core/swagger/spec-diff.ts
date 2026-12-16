/**
 * Structured diff between two normalised specs. Output feeds "update" mode (Phase 4):
 * Claude only touches test cases whose endpoint appears here.
 */
import { flattenSchema, type FieldInfo } from './schema-flatten';
import type { NormalizedOperation, NormalizedSpec } from './openapi';

export type ChangeArea = 'operation' | 'parameter' | 'request' | 'response';

export interface Change {
  area: ChangeArea;
  /** e.g. "query.limit", "requestBody application/json", "response 200 application/json" */
  location: string;
  /** JSON field path inside the schema, e.g. "$.amount" */
  field?: string;
  kind:
    | 'path-param-renamed' | 'operation-id-changed' | 'tags-changed' | 'deprecated-changed' | 'security-changed'
    | 'param-added' | 'param-removed'
    | 'body-added' | 'body-removed' | 'content-type-added' | 'content-type-removed'
    | 'status-added' | 'status-removed'
    | 'field-added' | 'field-removed' | 'type-changed' | 'format-changed'
    | 'became-required' | 'became-optional' | 'nullable-changed' | 'enum-changed' | 'constraint-changed';
  from?: unknown;
  to?: unknown;
  /** Likely to break existing clients/tests. Heuristic, for prioritising. */
  breaking: boolean;
}

export interface EndpointSummary {
  endpoint: string;
  operationId?: string;
  tags: string[];
  summary?: string;
  modules: string[];
}

export interface SpecDiff {
  generatedAt: string;
  from: { sha: string; title: string; apiVersion: string; fetchedAt?: string };
  to: { sha: string; title: string; apiVersion: string; fetchedAt?: string };
  summary: { added: number; removed: number; changed: number; breakingChanges: number; unchanged: number };
  added: EndpointSummary[];
  removed: EndpointSummary[];
  changed: Array<EndpointSummary & { previousEndpoint?: string; changes: Change[] }>;
  /** module key -> endpoints touched (added/removed/changed). "(unmapped)" for endpoints no module claims. */
  affectedModules: Record<string, string[]>;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function diffSchemas(
  area: ChangeArea, location: string, direction: 'in' | 'out',
  oldRoot: Record<string, unknown>, oldSchema: unknown,
  newRoot: Record<string, unknown>, newSchema: unknown,
): Change[] {
  const a = flattenSchema(oldRoot, oldSchema);
  const b = flattenSchema(newRoot, newSchema);
  const changes: Change[] = [];
  // For requests ("in"), new required inputs break callers; for responses ("out"), removed outputs break consumers.
  for (const [field, nf] of b) {
    const of = a.get(field);
    if (!of) {
      changes.push({ area, location, field, kind: 'field-added', to: summarize(nf), breaking: direction === 'in' && nf.required && !field.endsWith('[]') });
      continue;
    }
    changes.push(...compareField(area, location, field, of, nf, direction));
  }
  for (const [field, of] of a) {
    if (!b.has(field)) changes.push({ area, location, field, kind: 'field-removed', from: summarize(of), breaking: direction === 'out' || of.required });
  }
  return changes;
}

const summarize = (f: FieldInfo) => ({ type: f.type, format: f.format, required: f.required, ...(f.enum ? { enum: f.enum } : {}) });

function compareField(area: ChangeArea, location: string, field: string, a: FieldInfo, b: FieldInfo, direction: 'in' | 'out'): Change[] {
  const c: Change[] = [];
  const base = { area, location, field };
  if (a.type !== b.type) c.push({ ...base, kind: 'type-changed', from: a.type, to: b.type, breaking: true });
  if (a.format !== b.format) c.push({ ...base, kind: 'format-changed', from: a.format, to: b.format, breaking: true });
  if (a.required !== b.required && field !== '$') {
    c.push({ ...base, kind: b.required ? 'became-required' : 'became-optional', breaking: direction === 'in' ? b.required : !b.required });
  }
  if (a.nullable !== b.nullable) c.push({ ...base, kind: 'nullable-changed', from: a.nullable, to: b.nullable, breaking: direction === 'out' ? b.nullable : !b.nullable });
  if (!same(a.enum, b.enum)) {
    const before = a.enum ?? [];
    const after = b.enum ?? [];
    const removed = before.filter((x) => !after.some((y) => same(x, y)));
    const added = after.filter((x) => !before.some((y) => same(x, y)));
    c.push({ ...base, kind: 'enum-changed', from: { removed }, to: { added }, breaking: direction === 'in' ? removed.length > 0 : added.length > 0 });
  }
  for (const k of new Set([...Object.keys(a.constraints), ...Object.keys(b.constraints)])) {
    if (!same(a.constraints[k], b.constraints[k])) {
      c.push({ ...base, kind: 'constraint-changed', from: { [k]: a.constraints[k] }, to: { [k]: b.constraints[k] }, breaking: direction === 'in' });
    }
  }
  return c;
}

function diffOperation(oldSpec: NormalizedSpec, a: NormalizedOperation, newSpec: NormalizedSpec, b: NormalizedOperation): Change[] {
  const c: Change[] = [];
  if (a.endpoint !== b.endpoint) c.push({ area: 'operation', location: 'path', kind: 'path-param-renamed', from: a.path, to: b.path, breaking: false });
  if (a.operationId !== b.operationId) c.push({ area: 'operation', location: 'operationId', kind: 'operation-id-changed', from: a.operationId, to: b.operationId, breaking: false });
  if (!same([...a.tags].sort(), [...b.tags].sort())) c.push({ area: 'operation', location: 'tags', kind: 'tags-changed', from: a.tags, to: b.tags, breaking: false });
  if (a.deprecated !== b.deprecated) c.push({ area: 'operation', location: 'deprecated', kind: 'deprecated-changed', from: a.deprecated, to: b.deprecated, breaking: false });
  if (!same(a.security, b.security)) c.push({ area: 'operation', location: 'security', kind: 'security-changed', from: a.security, to: b.security, breaking: true });

  // Parameters (path params matched by position, since names may be renamed)
  const pk = (p: NormalizedOperation['params'][number], op: NormalizedOperation) =>
    p.in === 'path' ? `path#${(op.path.match(/\{[^}]+\}/g) ?? ([] as string[])).indexOf(`{${p.name}}`)}` : `${p.in}.${p.name}`;
  const aParams = new Map(a.params.map((p) => [pk(p, a), p]));
  const bParams = new Map(b.params.map((p) => [pk(p, b), p]));
  for (const [k, p] of bParams) {
    const loc = `${p.in}.${p.name}`;
    const old = aParams.get(k);
    if (!old) {
      c.push({ area: 'parameter', location: loc, kind: 'param-added', to: { required: p.required }, breaking: p.required });
      continue;
    }
    if (old.required !== p.required) c.push({ area: 'parameter', location: loc, kind: p.required ? 'became-required' : 'became-optional', breaking: p.required });
    if (old.deprecated !== p.deprecated) c.push({ area: 'parameter', location: loc, kind: 'deprecated-changed', from: old.deprecated, to: p.deprecated, breaking: false });
    c.push(...diffSchemas('parameter', loc, 'in', oldSpec.root, old.schema, newSpec.root, p.schema));
  }
  for (const [k, p] of aParams) {
    if (!bParams.has(k)) c.push({ area: 'parameter', location: `${p.in}.${p.name}`, kind: 'param-removed', from: { required: p.required }, breaking: p.in === 'path' });
  }

  // Request body
  if (!a.requestBody && b.requestBody) c.push({ area: 'request', location: 'requestBody', kind: 'body-added', to: { required: b.requestBody.required }, breaking: b.requestBody.required });
  else if (a.requestBody && !b.requestBody) c.push({ area: 'request', location: 'requestBody', kind: 'body-removed', breaking: true });
  else if (a.requestBody && b.requestBody) {
    if (a.requestBody.required !== b.requestBody.required) {
      c.push({ area: 'request', location: 'requestBody', kind: b.requestBody.required ? 'became-required' : 'became-optional', breaking: b.requestBody.required });
    }
    c.push(...diffContent('request', 'requestBody', 'in', oldSpec, a.requestBody.content, newSpec, b.requestBody.content));
  }

  // Responses
  for (const status of new Set([...Object.keys(a.responses), ...Object.keys(b.responses)])) {
    const ra = a.responses[status];
    const rb = b.responses[status];
    if (!ra && rb) c.push({ area: 'response', location: `response ${status}`, kind: 'status-added', breaking: false });
    else if (ra && !rb) c.push({ area: 'response', location: `response ${status}`, kind: 'status-removed', breaking: true });
    else if (ra && rb) c.push(...diffContent('response', `response ${status}`, 'out', oldSpec, ra, newSpec, rb));
  }
  return c;
}

function diffContent(
  area: ChangeArea, location: string, direction: 'in' | 'out',
  oldSpec: NormalizedSpec, a: Record<string, unknown>, newSpec: NormalizedSpec, b: Record<string, unknown>,
): Change[] {
  const c: Change[] = [];
  for (const ct of Object.keys(b)) if (!(ct in a)) c.push({ area, location, kind: 'content-type-added', to: ct, breaking: false });
  for (const ct of Object.keys(a)) if (!(ct in b)) c.push({ area, location, kind: 'content-type-removed', from: ct, breaking: true });
  for (const ct of Object.keys(b)) {
    if (ct in a) c.push(...diffSchemas(area, `${location} ${ct}`, direction, oldSpec.root, a[ct], newSpec.root, b[ct]));
  }
  return c;
}

export function diffSpecs(
  oldSpec: NormalizedSpec & { sha: string; fetchedAt?: string },
  newSpec: NormalizedSpec & { sha: string; fetchedAt?: string },
  modulesFor: (op: NormalizedOperation) => string[],
): SpecDiff {
  const summary = (op: NormalizedOperation): EndpointSummary => ({
    endpoint: op.endpoint, operationId: op.operationId, tags: op.tags, summary: op.summary, modules: modulesFor(op),
  });
  const oldOps = new Map(oldSpec.operations.map((o) => [o.key, o]));
  const newOps = new Map(newSpec.operations.map((o) => [o.key, o]));

  const added = [...newOps.values()].filter((o) => !oldOps.has(o.key)).map(summary);
  const removed = [...oldOps.values()].filter((o) => !newOps.has(o.key)).map(summary);
  const changed: SpecDiff['changed'] = [];
  let unchanged = 0;
  for (const [k, nb] of newOps) {
    const oa = oldOps.get(k);
    if (!oa) continue;
    const changes = diffOperation(oldSpec, oa, newSpec, nb);
    if (!changes.length) {
      unchanged++;
      continue;
    }
    // Module membership can move when tags change: report under both old and new modules.
    const modules = [...new Set([...modulesFor(oa), ...modulesFor(nb)])];
    changed.push({ ...summary(nb), modules, ...(oa.endpoint !== nb.endpoint ? { previousEndpoint: oa.endpoint } : {}), changes });
  }

  const affectedModules: Record<string, string[]> = {};
  for (const e of [...added, ...removed, ...changed]) {
    for (const m of e.modules.length ? e.modules : ['(unmapped)']) (affectedModules[m] ??= []).push(e.endpoint);
  }

  const meta = (s: typeof oldSpec) => ({ sha: s.sha, title: s.title, apiVersion: s.apiVersion, fetchedAt: s.fetchedAt });
  return {
    generatedAt: new Date().toISOString(),
    from: meta(oldSpec),
    to: meta(newSpec),
    summary: {
      added: added.length,
      removed: removed.length,
      changed: changed.length,
      breakingChanges: changed.reduce((n, e) => n + e.changes.filter((x) => x.breaking).length, 0) + removed.length,
      unchanged,
    },
    added,
    removed,
    changed,
    affectedModules,
  };
}
