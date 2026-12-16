/**
 * Flattens a JSON Schema (OpenAPI flavour) into field paths, so two versions can be compared
 * field by field:  $  $.amount  $.items[].id  $.metadata.{*}  $<oneOf:CardPayment>.cardId
 */
import { resolvePointer } from './openapi';

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

export interface FieldInfo {
  type?: string;
  format?: string;
  required: boolean;
  nullable: boolean;
  enum?: unknown[];
  /** min/max/length/pattern/readOnly/... Only keys that are present. */
  constraints: Record<string, unknown>;
  /** Set when a recursive $ref was cut off here. */
  recursiveRef?: string;
}

const CONSTRAINT_KEYS = [
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf',
  'minLength', 'maxLength', 'pattern', 'minItems', 'maxItems', 'uniqueItems',
  'minProperties', 'maxProperties', 'readOnly', 'writeOnly', 'default',
] as const;

const MAX_DEPTH = 15;
const refName = (ref: string) => ref.split('/').pop() ?? ref;

/** allOf parts merged into one object schema (properties and required unioned). */
function mergeAllOf(root: Json, schema: Json, seen: Set<string>): Json {
  if (!Array.isArray(schema.allOf)) return schema;
  const { allOf, ...rest } = schema;
  const out: Json = { ...rest };
  const props: Json = { ...(isObj(rest.properties) ? rest.properties : {}) };
  const required = new Set<string>(Array.isArray(rest.required) ? (rest.required as string[]) : []);
  for (const partRaw of allOf as unknown[]) {
    let part = partRaw;
    if (isObj(part) && typeof part.$ref === 'string') {
      if (seen.has(part.$ref)) continue;
      part = resolvePointer(root, part.$ref);
    }
    if (!isObj(part)) continue;
    const p = mergeAllOf(root, part, seen);
    if (isObj(p.properties)) Object.assign(props, p.properties);
    if (Array.isArray(p.required)) p.required.forEach((r) => required.add(String(r)));
    for (const [k, v] of Object.entries(p)) if (!['properties', 'required'].includes(k) && out[k] === undefined) out[k] = v;
  }
  if (Object.keys(props).length) out.properties = props;
  if (required.size) out.required = [...required];
  if (!out.type && out.properties) out.type = 'object';
  return out;
}

export function flattenSchema(root: Json, schema: unknown, out = new Map<string, FieldInfo>()): Map<string, FieldInfo> {
  walk(root, schema, '$', true, new Set(), 0, out);
  return out;
}

function walk(root: Json, node: unknown, path: string, required: boolean, seen: Set<string>, depth: number, out: Map<string, FieldInfo>): void {
  if (!isObj(node)) {
    out.set(path, { required, nullable: false, constraints: {} });
    return;
  }

  let schema: Json = node;
  let branchSeen = seen;
  if (typeof node.$ref === 'string') {
    if (seen.has(node.$ref)) {
      out.set(path, { required, nullable: false, constraints: {}, recursiveRef: refName(node.$ref) });
      return;
    }
    branchSeen = new Set(seen).add(node.$ref);
    const target = resolvePointer(root, node.$ref);
    schema = isObj(target) ? { ...target, ...Object.fromEntries(Object.entries(node).filter(([k]) => k !== '$ref')) } : {};
  }
  schema = mergeAllOf(root, schema, branchSeen);

  // OAS 3.1: type: ["string", "null"]; OAS 3.0: nullable: true
  let type = schema.type;
  let nullable = schema.nullable === true;
  if (Array.isArray(type)) {
    nullable = nullable || type.includes('null');
    const nonNull = type.filter((t) => t !== 'null');
    type = nonNull.length === 1 ? nonNull[0] : nonNull.join('|');
  }
  const variants = (Array.isArray(schema.oneOf) && 'oneOf') || (Array.isArray(schema.anyOf) && 'anyOf') || undefined;
  if (!type && variants) type = variants;
  if (!type && isObj(schema.properties)) type = 'object';
  if (!type && schema.items) type = 'array';

  const constraints: Record<string, unknown> = {};
  for (const k of CONSTRAINT_KEYS) if (schema[k] !== undefined) constraints[k] = schema[k];

  out.set(path, {
    type: type === undefined ? undefined : String(type),
    format: typeof schema.format === 'string' ? schema.format : undefined,
    required,
    nullable,
    enum: Array.isArray(schema.enum) ? schema.enum : undefined,
    constraints,
  });

  if (depth >= MAX_DEPTH) return;

  if (variants) {
    (schema[variants] as unknown[]).forEach((v, i) => {
      const label = isObj(v) && typeof v.$ref === 'string' ? refName(v.$ref) : String(i);
      walk(root, v, `${path}<${variants}:${label}>`, true, branchSeen, depth + 1, out);
    });
  }
  if (isObj(schema.properties)) {
    const req = new Set(Array.isArray(schema.required) ? (schema.required as string[]) : []);
    for (const [name, child] of Object.entries(schema.properties)) {
      walk(root, child, `${path}.${name}`, req.has(name), branchSeen, depth + 1, out);
    }
  }
  if (isObj(schema.additionalProperties)) {
    walk(root, schema.additionalProperties, `${path}.{*}`, false, branchSeen, depth + 1, out);
  }
  if (schema.items !== undefined) {
    walk(root, schema.items, `${path}[]`, true, branchSeen, depth + 1, out);
  }
}
