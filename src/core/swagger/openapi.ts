/**
 * Normalises Swagger 2.0 / OpenAPI 3.0 / 3.1 documents into one operation model.
 * Generic: knows nothing about the app under test.
 */
import { createHash } from 'node:crypto';

export const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;
type Json = Record<string, unknown>;

export interface NormalizedParam {
  in: string; // path | query | header | cookie
  name: string;
  required: boolean;
  deprecated: boolean;
  schema: unknown;
}

export interface NormalizedOperation {
  /** Match key: method + path with parameter names blanked, so a renamed path param is a change, not remove+add. */
  key: string;
  /** Display key, e.g. "POST /accounts/{accountId}/transfers". */
  endpoint: string;
  method: string;
  path: string;
  operationId?: string;
  summary?: string;
  /** Free-text description (who may call it, preconditions, error cases). Not compared by the diff. */
  description?: string;
  tags: string[];
  deprecated: boolean;
  params: NormalizedParam[];
  requestBody?: { required: boolean; content: Record<string, unknown> };
  /** status -> content type -> schema. A response with no body has an empty content map. */
  responses: Record<string, Record<string, unknown>>;
  /** Effective security requirement (operation-level, else document-level). */
  security: unknown;
}

export interface NormalizedSpec {
  format: 'swagger2' | 'openapi3';
  specVersion: string;
  title: string;
  apiVersion: string;
  operations: NormalizedOperation[];
  /** The raw document, needed to resolve $refs inside schemas. */
  root: Json;
}

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Resolve a local JSON pointer ("#/components/schemas/X"). External refs are returned unresolved. */
export function resolvePointer(root: Json, ref: string): unknown {
  if (!ref.startsWith('#/')) return undefined;
  let cur: unknown = root;
  for (const raw of ref.slice(2).split('/')) {
    const part = decodeURIComponent(raw).replace(/~1/g, '/').replace(/~0/g, '~');
    if (!isObj(cur) && !Array.isArray(cur)) return undefined;
    cur = (cur as Json)[part];
  }
  return cur;
}

/** Follow $ref chains on a non-schema object (parameter, requestBody, response). */
export function deref<T = Json>(root: Json, node: unknown, maxHops = 20): T | undefined {
  let cur = node;
  for (let i = 0; i < maxHops && isObj(cur) && typeof cur.$ref === 'string'; i++) {
    cur = resolvePointer(root, cur.$ref);
  }
  return cur as T | undefined;
}

export const normalizePathKey = (path: string) => path.replace(/\{[^}]+\}/g, '{}');

export function normalizeSpec(doc: unknown): NormalizedSpec {
  if (!isObj(doc)) throw new Error('Spec is not a JSON object.');
  const isSwagger2 = typeof doc.swagger === 'string' && doc.swagger.startsWith('2');
  const isOas3 = typeof doc.openapi === 'string' && doc.openapi.startsWith('3');
  if (!isSwagger2 && !isOas3) throw new Error('Spec has neither "openapi: 3.x" nor "swagger: 2.0" at the top level.');
  if (!isObj(doc.paths)) throw new Error('Spec has no "paths" object.');

  const info = isObj(doc.info) ? doc.info : {};
  const docSecurity = doc.security ?? null;
  const swaggerConsumes = (doc.consumes as string[] | undefined) ?? ['application/json'];
  const swaggerProduces = (doc.produces as string[] | undefined) ?? ['application/json'];

  const operations: NormalizedOperation[] = [];
  for (const [path, rawItem] of Object.entries(doc.paths)) {
    const item = deref<Json>(doc, rawItem);
    if (!isObj(item)) continue;
    const pathParams = Array.isArray(item.parameters) ? item.parameters : [];

    for (const method of HTTP_METHODS) {
      const op = item[method];
      if (!isObj(op)) continue;

      // Operation params override path-level params with the same (in, name).
      const merged = new Map<string, Json>();
      for (const p of [...pathParams, ...(Array.isArray(op.parameters) ? op.parameters : [])]) {
        const r = deref<Json>(doc, p);
        if (isObj(r) && typeof r.name === 'string') merged.set(`${r.in}:${r.name}`, r);
      }

      const params: NormalizedParam[] = [];
      let requestBody: NormalizedOperation['requestBody'];

      if (isSwagger2) {
        const consumes = (op.consumes as string[] | undefined) ?? swaggerConsumes;
        const formFields: Json = {};
        const formRequired: string[] = [];
        for (const p of merged.values()) {
          if (p.in === 'body') {
            requestBody = {
              required: p.required === true,
              content: Object.fromEntries(consumes.map((ct) => [ct, p.schema ?? {}])),
            };
          } else if (p.in === 'formData') {
            const { name, in: _in, required, description: _d, ...schema } = p;
            formFields[name as string] = schema;
            if (required === true) formRequired.push(name as string);
          } else {
            const { name, in: where, required, deprecated, description: _d, schema, ...inline } = p;
            params.push({ in: String(where), name: String(name), required: required === true, deprecated: deprecated === true, schema: schema ?? inline });
          }
        }
        if (Object.keys(formFields).length) {
          const schema = { type: 'object', properties: formFields, required: formRequired };
          const formTypes = consumes.filter((c) => c.includes('form'));
          requestBody = {
            required: formRequired.length > 0,
            content: Object.fromEntries((formTypes.length ? formTypes : ['application/x-www-form-urlencoded']).map((ct) => [ct, schema])),
          };
        }
      } else {
        for (const p of merged.values()) {
          let schema = p.schema;
          if (!schema && isObj(p.content)) schema = Object.values(p.content).map((m) => (isObj(m) ? m.schema : undefined))[0];
          params.push({ in: String(p.in), name: String(p.name), required: p.required === true, deprecated: p.deprecated === true, schema: schema ?? {} });
        }
        const rb = deref<Json>(doc, op.requestBody);
        if (isObj(rb)) {
          const content = isObj(rb.content) ? rb.content : {};
          requestBody = {
            required: rb.required === true,
            content: Object.fromEntries(Object.entries(content).map(([ct, m]) => [ct, isObj(m) ? (m.schema ?? {}) : {}])),
          };
        }
      }

      const responses: NormalizedOperation['responses'] = {};
      const produces = (op.produces as string[] | undefined) ?? swaggerProduces;
      for (const [status, rawResp] of Object.entries(isObj(op.responses) ? op.responses : {})) {
        const resp = deref<Json>(doc, rawResp);
        if (!isObj(resp)) continue;
        if (isSwagger2) {
          responses[status] = resp.schema ? Object.fromEntries(produces.map((ct) => [ct, resp.schema])) : {};
        } else {
          const content = isObj(resp.content) ? resp.content : {};
          responses[status] = Object.fromEntries(Object.entries(content).map(([ct, m]) => [ct, isObj(m) ? (m.schema ?? {}) : {}]));
        }
      }

      params.sort((a, b) => `${a.in}:${a.name}`.localeCompare(`${b.in}:${b.name}`));
      const M = method.toUpperCase();
      operations.push({
        key: `${M} ${normalizePathKey(path)}`,
        endpoint: `${M} ${path}`,
        method: M,
        path,
        operationId: typeof op.operationId === 'string' ? op.operationId : undefined,
        summary: typeof op.summary === 'string' ? op.summary : undefined,
        description: typeof op.description === 'string' ? op.description : undefined,
        tags: Array.isArray(op.tags) ? op.tags.map(String) : [],
        deprecated: op.deprecated === true,
        params,
        requestBody,
        responses,
        security: op.security ?? docSecurity,
      });
    }
  }

  operations.sort((a, b) => a.endpoint.localeCompare(b.endpoint));
  return {
    format: isSwagger2 ? 'swagger2' : 'openapi3',
    specVersion: String(doc.openapi ?? doc.swagger),
    title: String(info.title ?? ''),
    apiVersion: String(info.version ?? ''),
    operations,
    root: doc,
  };
}

/** Recursively sort object keys so cosmetic re-ordering never counts as a change. */
export function canonicalize(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonicalize);
  if (isObj(v)) return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonicalize(v[k])]));
  return v;
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
