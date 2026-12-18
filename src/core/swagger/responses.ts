/**
 * The documented responses of one operation, with the app's own error codes, for test generation.
 * Codes are read, in order of preference, from:
 *   1. response examples (OAS3 `examples` / `example`): value[<codeField>], with summary/description
 *   2. the schema's enum for <codeField>
 *   3. the response description, lines like  `1234` Short text — when it happens
 * Generic: the code field name comes from the app profile (errorCodeField).
 */
import { deref, type NormalizedOperation } from './openapi';
import { flattenSchema } from './schema-flatten';

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

export interface DocumentedCode {
  code: string;
  /** Short name, e.g. "Validation failed". */
  summary?: string;
  /** When it happens, e.g. "The request body is not valid JSON." */
  when?: string;
}

export interface DocumentedResponse {
  status: string;
  description?: string;
  contentTypes: string[];
  codes: DocumentedCode[];
}

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

function fromExamples(root: Json, media: Json, codeField: string): DocumentedCode[] {
  const out: DocumentedCode[] = [];
  const add = (value: unknown, summary?: string, when?: string) => {
    if (!isObj(value)) return;
    const code = value[codeField];
    if (typeof code !== 'string' && typeof code !== 'number') return;
    const s = summary?.replace(new RegExp(`^${String(code)}\\s*`), '');
    out.push({ code: String(code), summary: s || text(value.message), when });
  };
  if (isObj(media.examples)) {
    for (const raw of Object.values(media.examples)) {
      const ex = deref<Json>(root, raw);
      if (isObj(ex)) add(ex.value, text(ex.summary), text(ex.description));
    }
  }
  if (media.example !== undefined) add(media.example);
  return out;
}

function fromSchema(root: Json, media: Json, codeField: string): DocumentedCode[] {
  if (media.schema === undefined) return [];
  const field = flattenSchema(root, media.schema).get(`$.${codeField}`);
  return (field?.enum ?? []).map((c) => ({ code: String(c) }));
}

function fromDescription(description: string | undefined): DocumentedCode[] {
  if (!description) return [];
  const out: DocumentedCode[] = [];
  for (const m of description.matchAll(/`([A-Za-z0-9_.-]+)`\s+([^\n—]+?)(?:\s+[—-]{1,2}\s+([^\n]+))?\s*$/gm)) {
    out.push({ code: m[1]!, summary: m[2]!.trim(), when: m[3]?.trim() });
  }
  return out;
}

export function documentedResponses(root: Json, op: Pick<NormalizedOperation, 'path' | 'method'>, codeField: string): DocumentedResponse[] {
  const paths = isObj(root.paths) ? root.paths : {};
  const item = deref<Json>(root, paths[op.path]);
  const rawOp = isObj(item) ? item[op.method.toLowerCase()] : undefined;
  const responses = isObj(rawOp) && isObj(rawOp.responses) ? rawOp.responses : {};

  const out: DocumentedResponse[] = [];
  for (const [status, raw] of Object.entries(responses)) {
    const resp = deref<Json>(root, raw);
    if (!isObj(resp)) continue;
    const content = isObj(resp.content) ? resp.content : {};
    let codes: DocumentedCode[] = [];
    for (const media of Object.values(content)) if (isObj(media)) codes.push(...fromExamples(root, media, codeField));
    if (!codes.length) for (const media of Object.values(content)) if (isObj(media)) codes.push(...fromSchema(root, media, codeField));
    const description = text(resp.description);
    const described = fromDescription(description);
    // Descriptions often carry the "when" that enum-only schemas lack.
    if (!codes.length || codes.every((c) => !c.when)) {
      codes = codes.length ? codes.map((c) => ({ ...described.find((d) => d.code === c.code), ...c, when: c.when ?? described.find((d) => d.code === c.code)?.when })) : described;
    }
    const seen = new Set<string>();
    codes = codes.filter((c) => {
      const k = `${c.code}|${c.when ?? ''}`;
      return seen.has(k) ? false : (seen.add(k), true);
    });
    out.push({ status, description, contentTypes: Object.keys(content), codes });
  }
  return out.sort((a, b) => a.status.localeCompare(b.status));
}
