import type { OpenApiDoc } from './openapi-loader';

/**
 * A flattened, deterministic view of the spec. This is what Claude Code reads
 * when generating tests (far smaller than the raw spec) and what the differ compares.
 * Field paths use dot notation; array items are suffixed with [] (e.g. "beneficiaries[].iban").
 */
export interface FieldInfo {
  path: string;
  type: string;              // 'string' | 'integer' | 'number' | 'boolean' | 'object' | 'array' | 'string|null' ...
  required: boolean;
  format?: string;
  enum?: (string | number | boolean | null)[];
  minimum?: number; maximum?: number; exclusiveMinimum?: number | boolean; exclusiveMaximum?: number | boolean;
  minLength?: number; maxLength?: number; pattern?: string;
  minItems?: number; maxItems?: number;
  readOnly?: boolean; writeOnly?: boolean;
  deprecated?: boolean;
  description?: string;
}

export interface ParamInfo extends Omit<FieldInfo, 'path'> { name: string; in: 'path' | 'query' | 'header' | 'cookie' }

export interface EndpointInfo {
  /** Stable key used everywhere for traceability: "POST /accounts/{accountId}/close" */
  key: string;
  method: string;
  path: string;
  operationId?: string;
  tags: string[];
  summary?: string;
  deprecated: boolean;
  security: string[];
  parameters: ParamInfo[];
  requestBody?: { required: boolean; contentType: string; fields: FieldInfo[] };
  responses: Record<string, { contentType?: string; fields: FieldInfo[] }>;
}

export interface EndpointIndex {
  generatedFrom: { title: string; version: string; openapi: string };
  endpoints: Record<string, EndpointInfo>;
}

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;
type AnySchema = Record<string, unknown>;

/** Expects a DEREFERENCED document. */
export function buildEndpointIndex(doc: OpenApiDoc): EndpointIndex {
  const endpoints: Record<string, EndpointInfo> = {};
  const globalSecurity = ((doc as { security?: Record<string, unknown>[] }).security ?? []).flatMap((s) => Object.keys(s));

  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    if (!item) continue;
    const pathParams = ((item as { parameters?: unknown[] }).parameters ?? []) as AnySchema[];
    for (const m of METHODS) {
      const op = (item as Record<string, AnySchema | undefined>)[m];
      if (!op) continue;
      const method = m.toUpperCase();
      const key = `${method} ${path}`;

      const params = mergeParams(pathParams, (op.parameters as AnySchema[] | undefined) ?? []).map(toParam);

      let requestBody: EndpointInfo['requestBody'];
      const rb = op.requestBody as AnySchema | undefined;
      if (rb?.content) {
        const [contentType, media] = pickJson(rb.content as Record<string, AnySchema>);
        requestBody = {
          required: Boolean(rb.required),
          contentType,
          fields: media?.schema ? flatten(media.schema as AnySchema, '', true, 'request') : [],
        };
      }

      const responses: EndpointInfo['responses'] = {};
      for (const [status, r] of Object.entries((op.responses as Record<string, AnySchema>) ?? {})) {
        const content = r.content as Record<string, AnySchema> | undefined;
        if (!content) { responses[status] = { fields: [] }; continue; }
        const [contentType, media] = pickJson(content);
        responses[status] = { contentType, fields: media?.schema ? flatten(media.schema as AnySchema, '', true, 'response') : [] };
      }

      const security = op.security !== undefined
        ? (op.security as Record<string, unknown>[]).flatMap((s) => Object.keys(s))
        : globalSecurity;

      endpoints[key] = {
        key, method, path,
        operationId: op.operationId as string | undefined,
        tags: (op.tags as string[] | undefined) ?? [],
        summary: op.summary as string | undefined,
        deprecated: Boolean(op.deprecated),
        security: [...new Set(security)].sort(),
        parameters: params.sort((a, b) => (a.in + a.name).localeCompare(b.in + b.name)),
        ...(requestBody ? { requestBody } : {}),
        responses,
      };
    }
  }

  const sorted = Object.fromEntries(Object.entries(endpoints).sort(([a], [b]) => a.localeCompare(b)));
  return {
    generatedFrom: { title: doc.info.title, version: doc.info.version, openapi: String(doc.openapi) },
    endpoints: sorted,
  };
}

function mergeParams(pathLevel: AnySchema[], opLevel: AnySchema[]): AnySchema[] {
  const map = new Map<string, AnySchema>();
  for (const p of [...pathLevel, ...opLevel]) map.set(`${String(p.in)}:${String(p.name)}`, p);
  return [...map.values()];
}

function toParam(p: AnySchema): ParamInfo {
  const schema = (p.schema as AnySchema | undefined) ?? {};
  return {
    name: String(p.name),
    in: p.in as ParamInfo['in'],
    required: Boolean(p.required),
    ...constraints(schema),
    type: typeOf(schema),
    ...(p.deprecated ? { deprecated: true } : {}),
  };
}

function pickJson(content: Record<string, AnySchema>): [string, AnySchema | undefined] {
  const keys = Object.keys(content);
  const ct = keys.find((k) => k.includes('json')) ?? keys[0] ?? 'application/json';
  return [ct, content[ct]];
}

function typeOf(s: AnySchema): string {
  let t: string;
  if (Array.isArray(s.type)) t = (s.type as string[]).join('|');
  else if (typeof s.type === 'string') t = s.type;
  else if (s.properties || s.allOf) t = 'object';
  else if (s.items) t = 'array';
  else if (s.oneOf || s.anyOf) t = 'oneOf';
  else t = 'any';
  if (s.nullable === true && !t.includes('null')) t += '|null';
  return t;
}

function constraints(s: AnySchema): Omit<FieldInfo, 'path' | 'type' | 'required'> {
  const out: Record<string, unknown> = {};
  for (const k of ['format', 'enum', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'minLength',
    'maxLength', 'pattern', 'minItems', 'maxItems', 'readOnly', 'writeOnly', 'deprecated', 'description'] as const) {
    if (s[k] !== undefined) out[k] = s[k];
  }
  return out;
}

/** Merge allOf branches into a single object schema (common in generated Java/.NET specs). */
function mergeAllOf(s: AnySchema): AnySchema {
  if (!Array.isArray(s.allOf)) return s;
  const merged: AnySchema = { ...s, type: 'object', properties: { ...(s.properties as AnySchema) }, required: [...((s.required as string[]) ?? [])] };
  delete merged.allOf;
  for (const part of s.allOf as AnySchema[]) {
    const p = mergeAllOf(part);
    Object.assign(merged.properties as AnySchema, p.properties ?? {});
    (merged.required as string[]).push(...((p.required as string[]) ?? []));
  }
  return merged;
}

function flatten(schema: AnySchema, prefix: string, required: boolean, direction: 'request' | 'response', seen = new WeakSet<object>()): FieldInfo[] {
  if (seen.has(schema)) return [{ path: prefix || '$', type: 'recursive', required }];
  seen.add(schema);
  const s = mergeAllOf(schema);
  const out: FieldInfo[] = [];
  const here = prefix || '$';

  // readOnly fields aren't part of request contracts; writeOnly fields aren't part of responses.
  if (prefix && ((direction === 'request' && s.readOnly) || (direction === 'response' && s.writeOnly))) return [];

  out.push({ path: here, type: typeOf(s), required, ...constraints(s) });

  const variants = (s.oneOf ?? s.anyOf) as AnySchema[] | undefined;
  if (variants) {
    variants.forEach((v, i) => out.push(...flatten(v, `${here}<${i}>`, required, direction, seen).filter((f) => f.path !== `${here}<${i}>`)));
  }
  if (s.properties) {
    const req = new Set((s.required as string[]) ?? []);
    for (const [name, child] of Object.entries(s.properties as Record<string, AnySchema>)) {
      out.push(...flatten(child, prefix ? `${prefix}.${name}` : name, req.has(name), direction, seen));
    }
  }
  if (s.items) out.push(...flatten(s.items as AnySchema, prefix ? `${prefix}[]` : '$[]', true, direction, seen));
  seen.delete(schema);
  return out;
}
