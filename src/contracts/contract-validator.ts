import Ajv, { type ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import type { ContractCheck } from '../core/http/api-response';
import type { ResponseContractValidator } from '../core/http/base-api-client';
import type { HttpMethod } from '../core/http/types';
import type { OpenApiDoc } from './openapi-loader';
import project from '../../config/project.config';
import { activePacks } from '../packs';

type AnySchema = Record<string, unknown>;

/**
 * Validates response bodies against the ACCEPTED snapshot (contracts/openapi.snapshot.json,
 * dereferenced). Validating against the snapshot – not the live spec – keeps test runs
 * deterministic; drift between snapshot and live is caught separately by `npm run spec:diff`.
 */
export class ContractValidator implements ResponseContractValidator {
  private ajv: Ajv;
  private compiled = new Map<string, ValidateFunction | null>();
  private readonly is31: boolean;

  constructor(private readonly doc: OpenApiDoc) {
    this.is31 = String(doc.openapi).startsWith('3.1');
    this.ajv = new Ajv({ strict: false, allErrors: true, validateFormats: true });
    addFormats(this.ajv);
    // Domain formats from active packs, then project-specific ones (project wins on name clash).
    for (const p of activePacks()) for (const [name, re] of Object.entries(p.formats)) this.ajv.addFormat(name, re);
    for (const [name, src] of Object.entries(project.customFormats)) this.ajv.addFormat(name, new RegExp(src));
  }

  check(method: HttpMethod, pathTemplate: string, status: number, body: unknown): ContractCheck {
    const op = this.operation(method, pathTemplate);
    if (!op) return { checked: false, valid: false, errors: [`${method} ${pathTemplate} not found in spec`], statusDocumented: false };

    const responses = (op.responses ?? {}) as Record<string, AnySchema>;
    const s = String(status);
    const key = s in responses ? s : `${s[0]}XX` in responses ? `${s[0]}XX` : 'default' in responses ? 'default' : undefined;
    if (!key) return { checked: false, valid: false, errors: [`Status ${status} not documented for ${method} ${pathTemplate}`], statusDocumented: false };

    const cacheKey = `${method} ${pathTemplate} ${key}`;
    let fn = this.compiled.get(cacheKey);
    if (fn === undefined) {
      const content = responses[key]!.content as Record<string, AnySchema> | undefined;
      const ct = content && (Object.keys(content).find((k) => k.includes('json')) ?? Object.keys(content)[0]);
      const schema = ct ? (content![ct]!.schema as AnySchema | undefined) : undefined;
      fn = schema ? this.ajv.compile((this.is31 ? schema : toJsonSchema(schema)) as object) : null;
      this.compiled.set(cacheKey, fn);
    }
    if (!fn) return { checked: false, valid: true, errors: [], statusDocumented: key === s };

    const valid = fn(body) as boolean;
    return {
      checked: true,
      valid,
      errors: valid ? [] : (fn.errors ?? []).map((e) => `${e.instancePath || '$'} ${e.message ?? ''}${e.params ? ' ' + JSON.stringify(e.params) : ''}`),
      statusDocumented: key === s,
    };
  }

  private operation(method: HttpMethod, path: string): AnySchema | undefined {
    const item = (this.doc.paths ?? {})[path] as Record<string, AnySchema> | undefined;
    return item?.[method.toLowerCase()];
  }
}

/** OpenAPI 3.0 schema object -> JSON Schema draft-07 (nullable, readOnly handling). */
export function toJsonSchema(schema: unknown, seen = new WeakMap<object, unknown>()): unknown {
  if (Array.isArray(schema)) return schema.map((s) => toJsonSchema(s, seen));
  if (!schema || typeof schema !== 'object') return schema;
  if (seen.has(schema)) return seen.get(schema);
  const src = schema as AnySchema;
  const out: AnySchema = {};
  seen.set(schema, out);
  for (const [k, v] of Object.entries(src)) {
    if (k === 'nullable' || k === 'example' || k === 'discriminator' || k === 'xml' || k === 'externalDocs') continue;
    if (k === 'properties' && v && typeof v === 'object') {
      const props: AnySchema = {};
      for (const [pk, pv] of Object.entries(v as AnySchema)) {
        // writeOnly properties (e.g. passwords) never appear in responses
        if ((pv as AnySchema)?.writeOnly) continue;
        props[pk] = toJsonSchema(pv, seen);
      }
      out.properties = props;
      continue;
    }
    out[k] = toJsonSchema(v, seen);
  }
  if (src.nullable === true) {
    if (typeof out.type === 'string') out.type = [out.type, 'null'];
    else if (out.enum) out.enum = [...(out.enum as unknown[]), null];
    else return { anyOf: [out, { type: 'null' }] };
  }
  if (Array.isArray(out.required) && src.properties) {
    out.required = (out.required as string[]).filter((r) => !((src.properties as AnySchema)[r] as AnySchema)?.writeOnly);
  }
  return out;
}
