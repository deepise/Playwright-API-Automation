import project from '../../config/project.config';

/**
 * REQUIREMENT ↔ TEST ↔ ENDPOINT TRACEABILITY
 *
 * Every test MUST be declared with `trace(...)` as its details argument:
 *
 *   test('[REQ-ORD-012] POST /orders › positive › creates an order', trace({
 *     req: 'REQ-ORD-012',
 *     endpoint: 'POST /orders',
 *     type: 'positive',
 *     suites: ['smoke', 'regression'],
 *     domain: 'orders',
 *   }), async ({ api }) => { ... });
 *
 * The allowed types / suites / domains / modifiers come from config/project.config.ts › tags, so the
 * vocabulary fits each application. `npm run trace:check` verifies every spec statically.
 */
export const TAGS = project.tags;

/** "METHOD /openapi/path/{template}" exactly as it appears in contracts/endpoint-index.json */
export type EndpointKey = `${'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS'} /${string}`;

export interface TraceSpec {
  /** One or more requirement IDs (explicit from the BRD, or derived DRV-...). */
  req: string | string[];
  /** One endpoint for single-endpoint tests; the ordered list of endpoints touched for e2e flows. */
  endpoint: EndpointKey | EndpointKey[];
  type: string;
  suites: string[];
  domain: string;
  modifiers?: string[];
  /** Optional Confluence page link, shown in Allure. */
  brdUrl?: string;
}

export interface TraceDetails {
  tag: string[];
  annotation: { type: string; description: string }[];
}

export function trace(spec: TraceSpec): TraceDetails {
  const reqs = ([] as string[]).concat(spec.req);
  const endpoints = ([] as string[]).concat(spec.endpoint);
  const bad = validateTrace(spec);
  if (bad.length) throw new Error(`trace(): ${bad.join('; ')}`);

  const tag = [`@${spec.type}`, ...spec.suites.map((s) => `@${s}`), `@${spec.domain}`, ...(spec.modifiers ?? []).map((m) => `@${m}`)];
  const annotation = [
    ...reqs.map((r) => ({ type: 'requirement', description: r })),
    ...endpoints.map((e) => ({ type: 'endpoint', description: e })),
    ...(spec.brdUrl ? [{ type: 'brd', description: spec.brdUrl }] : []),
  ];
  return { tag: [...new Set(tag)], annotation };
}

/** Shared by trace() (runtime) and the static spec scanner. */
export function validateTrace(spec: { req?: string | string[]; endpoint?: string | string[]; type?: string; suites?: string[]; domain?: string; modifiers?: string[] }): string[] {
  const p: string[] = [];
  if (!([] as string[]).concat(spec.req ?? []).length) p.push('no requirement ID');
  if (!([] as string[]).concat(spec.endpoint ?? []).length) p.push('no endpoint');
  if (!spec.type || !TAGS.types.includes(spec.type)) p.push(`invalid type "${spec.type}" (allowed: ${TAGS.types.join(', ')})`);
  if (!spec.suites?.length) p.push(`no suite tag (${TAGS.suites.join('/')})`);
  for (const s of spec.suites ?? []) if (!TAGS.suites.includes(s)) p.push(`unknown suite "${s}"`);
  if (!spec.domain || !TAGS.domains.includes(spec.domain)) p.push(`invalid domain "${spec.domain}" (allowed: ${TAGS.domains.join(', ')})`);
  for (const m of spec.modifiers ?? []) if (!TAGS.modifiers.includes(m)) p.push(`unknown modifier "${m}"`);
  return p;
}

/** Title convention: "[REQ-ID] METHOD /path › type › behaviour in plain English". */
export function title(spec: Pick<TraceSpec, 'req' | 'endpoint' | 'type'>, behaviour: string): string {
  const req = ([] as string[]).concat(spec.req)[0];
  const ep = Array.isArray(spec.endpoint) ? 'FLOW' : spec.endpoint;
  return `[${req}] ${ep} › ${spec.type} › ${behaviour}`;
}
