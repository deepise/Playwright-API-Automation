/**
 * Everything a test author needs for one module, gathered from the local sources:
 *   - the module's endpoints from data/swagger/current.json: params, request and success fields,
 *     documented error responses with app codes, sensitive (recent MFA) flag, auth
 *   - the BRD pages that describe each endpoint (from data/brd), ranked
 *   - the module's existing specs: test IDs, which endpoints they cover, the next free IDs
 * Generic: knows nothing about the app; all rules come from the profile.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { LoadedProfile } from '../config/app-profile';
import { isSensitiveEndpoint } from '../config/app-profile';
import type { ModuleDef } from '../config/app-profile.schema';
import { modulesForOperation } from '../config/module-mapping';
import { brdBody, pathRefs, pathSegments, segmentsMatch } from '../brd/path-refs';
import { normalizeSpec, type NormalizedOperation, type NormalizedSpec } from '../swagger/openapi';
import { documentedResponses, type DocumentedResponse } from '../swagger/responses';
import { flattenSchema, type FieldInfo } from '../swagger/schema-flatten';
import { maxIdNumber, scanSpecs, type ScannedFile } from './spec-scan';

export interface FieldRow {
  path: string;
  type?: string;
  format?: string;
  required: boolean;
  nullable: boolean;
  enum?: unknown[];
  constraints: Record<string, unknown>;
}

export interface BrdPageHit {
  pageId: string;
  title: string;
  /** Repo-relative path of the Markdown file. */
  file: string;
  score: number;
  /** Why it matched: section number named in the spec, "METHOD /path" mentions, path mentions. */
  reasons: string[];
}

export interface CoveringTest {
  id?: string;
  title: string;
  file: string;
  line: number;
  tags: string[];
}

export interface EndpointContext {
  endpoint: string;
  key: string;
  method: string;
  path: string;
  operationId?: string;
  summary?: string;
  description?: string;
  tags: string[];
  deprecated: boolean;
  /** Needs a bearer token (spec security). false = public endpoint. */
  authenticated: boolean;
  /** In the profile's sensitiveEndpoints: api auth 'auto' sends it with recent MFA. */
  sensitive: boolean;
  params: Array<{ in: string; name: string; required: boolean; deprecated: boolean; schema: FieldRow | undefined }>;
  request?: { required: boolean; contentTypes: string[]; fields: FieldRow[]; truncated: boolean };
  success: Array<{ status: string; contentType?: string; fields: FieldRow[]; truncated: boolean }>;
  responses: DocumentedResponse[];
  brdPages: BrdPageHit[];
  /** Tests ABOUT this endpoint (coverage: describe title "METHOD /path"). */
  tests: CoveringTest[];
  /** Other tests that call it to arrange or check state, directly or via a helper (impact only). */
  usedBy: CoveringTest[];
}

export interface ModuleContext {
  generatedAt: string;
  module: { key: string; title: string; description?: string; isAuthModule: boolean };
  profile: {
    key: string;
    name: string;
    errorCodeField: string;
    roles: Array<{ key: string; title: string; description?: string }>;
    defaultRole: string;
    domainNotesFile?: string;
    testDataRulesFile?: string;
  };
  sources: {
    swagger: { file: string; title: string; apiVersion: string; sha?: string; fetchedAt?: string; lastCheckedAt?: string };
    brd?: { generatedAt: string; pages: number };
  };
  endpoints: EndpointContext[];
  /** All BRD pages mapped to the module (data/brd/index.json byModule), in tree order. */
  modulePages: Array<{ pageId: string; title: string; file: string; depth: number }>;
  specs: {
    folders: string[];
    files: Array<{ file: string; tests: number }>;
    /** Next free numbers: <PREFIX>-API-<n>, <PREFIX>-E2E-<n>. */
    idPrefix: string;
    nextApiId: string;
    nextE2eId: string;
    /** Tests whose endpoints are not (or no longer) in the module's slice of the spec. */
    orphanTests: CoveringTest[];
  };
}

interface BrdIndexPage { pageId: string; title: string; file: string; depth: number; modules: string[] }
interface BrdIndex { generatedAt: string; pages: Record<string, BrdIndexPage>; order: string[]; byModule: Record<string, string[]> }

const MAX_FIELDS = 120;
const MAX_BRD_PAGES_PER_ENDPOINT = 6;

const readJson = <T>(file: string): T | undefined => (fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as T) : undefined);

function rows(fields: Map<string, FieldInfo>): { fields: FieldRow[]; truncated: boolean } {
  const all = [...fields].filter(([p]) => p !== '$').map(([p, f]) => ({ path: p, type: f.type, format: f.format, required: f.required, nullable: f.nullable, enum: f.enum, constraints: f.constraints }));
  return { fields: all.slice(0, MAX_FIELDS), truncated: all.length > MAX_FIELDS };
}

/** A parameter's own schema is the root ("$") of its flattened schema. */
function paramSchema(spec: NormalizedSpec, schema: unknown, required: boolean): FieldRow | undefined {
  const f = flattenSchema(spec.root, schema).get('$');
  return f ? { path: '$', type: f.type, format: f.format, required, nullable: f.nullable, enum: f.enum, constraints: f.constraints } : undefined;
}

const jsonFirst =(content: Record<string, unknown>) => Object.keys(content).sort((a, b) => Number(!a.includes('json')) - Number(!b.includes('json')));

/** Page facts computed once: section number from the title, path mentions, METHOD /path mentions. */
interface PageFacts { page: BrdIndexPage; section?: string; paths: string[][]; methodPaths: Array<{ method: string; segs: string[] }> }

function pageFacts(brdDir: string, page: BrdIndexPage): PageFacts {
  const file = path.join(brdDir, page.file);
  const md = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const body = brdBody(md);
  const methodPaths = [...body.matchAll(/\b(GET|POST|PUT|PATCH|DELETE|HEAD)\s+`?(\/[^\s`)|,'"]+)/g)].map((m) => ({ method: m[1]!, segs: pathSegments(m[2]!) }));
  return {
    page,
    section: page.title.match(/^(\d+(?:\.\d+)+)\.?\s/)?.[1],
    paths: pathRefs(md).map(pathSegments).filter((s) => s.length),
    methodPaths,
  };
}

function rankPages(op: NormalizedOperation, facts: PageFacts[], brdRel: string): BrdPageHit[] {
  const segs = pathSegments(op.path);
  const sections = new Set([...(op.description ?? '').matchAll(/(?<![\d.])(\d+\.\d+(?:\.\d+)+)(?![\d])/g)].map((m) => m[1]!));
  const hits: BrdPageHit[] = [];
  for (const f of facts) {
    const reasons: string[] = [];
    let score = 0;
    if (f.section && sections.has(f.section)) {
      score += 100;
      reasons.push(`spec description names section ${f.section}`);
    }
    const mp = f.methodPaths.filter((x) => x.method === op.method && segmentsMatch(x.segs, segs)).length;
    if (mp) {
      score += 10 * mp;
      reasons.push(`"${op.method} ${op.path}" mentioned ${mp}x`);
    }
    const pm = f.paths.filter((s) => segmentsMatch(s, segs)).length;
    if (pm) {
      score += pm;
      reasons.push(`path mentioned ${pm}x`);
    }
    if (score) hits.push({ pageId: f.page.pageId, title: f.page.title, file: `${brdRel}/${f.page.file}`, score, reasons });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, MAX_BRD_PAGES_PER_ENDPOINT);
}

export function idPrefixFor(moduleKey: string) {
  return moduleKey.toUpperCase();
}

export interface BuildOptions {
  rootDir: string;
  profile: LoadedProfile;
  moduleKey: string;
  /** Only these endpoints ("METHOD /path" as in the spec, or match keys). Default: all of the module. */
  only?: string[];
  /** Use this spec instead of data/swagger/current.json. */
  spec?: NormalizedSpec;
}

export function buildModuleContext(o: BuildOptions): ModuleContext {
  const { rootDir, profile } = o;
  const mod: ModuleDef | undefined = profile.modules.find((m) => m.key === o.moduleKey);
  if (!mod) throw new Error(`Unknown module "${o.moduleKey}". Modules: ${profile.modules.map((m) => m.key).join(', ')}`);

  const swaggerDir = path.join(rootDir, 'data', 'swagger');
  const specFile = path.join(swaggerDir, 'current.json');
  if (!o.spec && !fs.existsSync(specFile)) throw new Error('data/swagger/current.json not found: run npm run fetch:swagger first.');
  const spec = o.spec ?? normalizeSpec(JSON.parse(fs.readFileSync(specFile, 'utf8')));
  const state = readJson<{ lastCheckedAt?: string; current?: { sha: string; fetchedAt: string } }>(path.join(swaggerDir, 'state.json'));

  const brdDir = path.join(rootDir, 'data', 'brd');
  const brd = readJson<BrdIndex>(path.join(brdDir, 'index.json'));
  const facts = brd ? brd.order.map((id) => pageFacts(brdDir, brd.pages[id]!)) : [];

  const folders = [`tests/api/${mod.key}`, `tests/e2e/${mod.key}`];
  const moduleFiles = scanSpecs(rootDir, folders);
  const allFiles: ScannedFile[] = scanSpecs(rootDir, ['tests/api', 'tests/e2e']);

  let ops = spec.operations.filter((op) => modulesForOperation(op, profile.modules).includes(mod.key));
  if (o.only?.length) {
    const wanted = new Set(o.only.map((e) => e.trim()));
    ops = ops.filter((op) => wanted.has(op.endpoint) || wanted.has(op.key));
    const missing = o.only.filter((e) => !spec.operations.some((op) => op.endpoint === e || op.key === e));
    if (missing.length) throw new Error(`Not in the spec: ${missing.join(', ')}`);
    if (!ops.length) throw new Error(`None of ${o.only.join(', ')} belongs to module "${mod.key}".`);
  }

  const toCovering = (f: ScannedFile, t: ScannedFile['tests'][number]): CoveringTest => ({ id: t.id, title: t.title, file: f.file, line: t.line, tags: t.tags });
  const covering = (key: string): CoveringTest[] => allFiles.flatMap((f) => f.tests.filter((t) => t.subjects.includes(key)).map((t) => toCovering(f, t)));
  const usedBy = (key: string): CoveringTest[] =>
    allFiles.flatMap((f) => f.tests.filter((t) => !t.subjects.includes(key) && (t.endpoints.includes(key) || f.helperEndpoints.includes(key))).map((t) => toCovering(f, t)));

  const endpoints: EndpointContext[] = ops.map((op) => {
    const req = op.requestBody;
    const reqCt = req ? jsonFirst(req.content)[0] : undefined;
    const success = Object.entries(op.responses)
      .filter(([s]) => /^2\d\d$/.test(s))
      .map(([status, content]) => {
        const ct = jsonFirst(content)[0];
        return { status, contentType: ct, ...(ct ? rows(flattenSchema(spec.root, content[ct])) : { fields: [], truncated: false }) };
      });
    const security = op.security;
    const authenticated = Array.isArray(security) ? security.length > 0 && !security.every((s) => typeof s === 'object' && s !== null && !Object.keys(s).length) : security !== null && security !== undefined;
    return {
      endpoint: op.endpoint,
      key: op.key,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      summary: op.summary,
      description: op.description,
      tags: op.tags,
      deprecated: op.deprecated,
      authenticated,
      sensitive: isSensitiveEndpoint(op.endpoint, profile),
      params: op.params.map((p) => ({ in: p.in, name: p.name, required: p.required, deprecated: p.deprecated, schema: paramSchema(spec, p.schema, p.required) })),
      request: req && reqCt ? { required: req.required, contentTypes: Object.keys(req.content), ...rows(flattenSchema(spec.root, req.content[reqCt])) } : undefined,
      success,
      responses: documentedResponses(spec.root, op, profile.errorCodeField),
      brdPages: brd ? rankPages(op, facts, 'data/brd') : [],
      tests: covering(op.key),
      usedBy: usedBy(op.key),
    };
  });

  const moduleKeys = new Set(spec.operations.filter((op) => modulesForOperation(op, profile.modules).includes(mod.key)).map((op) => op.key));
  const orphanTests = moduleFiles.flatMap((f) =>
    f.tests.filter((t) => t.endpoints.length && t.endpoints.every((k) => !moduleKeys.has(k) && !spec.operations.some((op) => op.key === k))).map((t) => ({ id: t.id, title: t.title, file: f.file, line: t.line, tags: t.tags })),
  );

  const prefix = idPrefixFor(mod.key);
  const pad = (n: number) => String(n).padStart(3, '0');
  return {
    generatedAt: new Date().toISOString(),
    module: { key: mod.key, title: mod.title, description: mod.description, isAuthModule: mod.key === profile.auth.module },
    profile: {
      key: profile.key,
      name: profile.name,
      errorCodeField: profile.errorCodeField,
      roles: profile.roles.list.map((r) => ({ key: r.key, title: r.title, description: r.description })),
      defaultRole: profile.roles.default,
      domainNotesFile: profile.domainNotesFile ? path.relative(rootDir, path.join(profile.dir, profile.domainNotesFile)).replace(/\\/g, '/') : undefined,
      testDataRulesFile: profile.testDataRulesFile ? path.relative(rootDir, path.join(profile.dir, profile.testDataRulesFile)).replace(/\\/g, '/') : undefined,
    },
    sources: {
      swagger: { file: 'data/swagger/current.json', title: spec.title, apiVersion: spec.apiVersion, sha: state?.current?.sha, fetchedAt: state?.current?.fetchedAt, lastCheckedAt: state?.lastCheckedAt },
      brd: brd ? { generatedAt: brd.generatedAt, pages: brd.order.length } : undefined,
    },
    endpoints,
    modulePages: brd ? (brd.byModule[mod.key] ?? []).map((id) => brd.pages[id]!).map((p) => ({ pageId: p.pageId, title: p.title, file: `data/brd/${p.file}`, depth: p.depth })) : [],
    specs: {
      folders,
      files: moduleFiles.map((f) => ({ file: f.file, tests: f.tests.length })),
      idPrefix: prefix,
      nextApiId: `${prefix}-API-${pad(maxIdNumber(allFiles, `${prefix}-API`) + 1)}`,
      nextE2eId: `${prefix}-E2E-${pad(maxIdNumber(allFiles, `${prefix}-E2E`) + 1)}`,
      orphanTests,
    },
  };
}
