import type { EndpointIndex, EndpointInfo } from '../contracts/endpoint-index';
import type { Requirement, RequirementSet } from '../requirements/types';
import type { MappingFile } from './mapping';

export type FindingCode =
  | 'REQ_UNMAPPED'                    // BRD requirement with no mapping entry
  | 'REQ_CHANGED'                     // BRD wording changed since it was mapped
  | 'REQ_NEEDS_CLARIFICATION'
  | 'MAP_UNKNOWN_REQ'                 // mapping refers to a requirement no longer in the BRD
  | 'MAP_UNKNOWN_ENDPOINT'            // mapping refers to an endpoint not in the spec
  | 'MAP_UNKNOWN_FIELD'               // mapping refers to a field not in the spec  ← BRD has field, schema doesn't
  | 'BRD_MENTION_NOT_IN_SCHEMA'       // heuristic: field-like token in BRD text not found in mapped endpoints
  | 'BRD_ENDPOINT_NOT_IN_SCHEMA'      // BRD text names an endpoint the spec doesn't have
  | 'SCHEMA_ENDPOINT_NO_REQ'          // module endpoint with no requirement  ← schema has it, BRD doesn't
  | 'SCHEMA_REQUIRED_FIELD_NO_REQ'    // required request field never referenced by any requirement
  | 'BRD_QUALITY';                    // parser warnings (duplicate IDs, mixed schemes...)

export interface Finding {
  code: FindingCode;
  severity: 'error' | 'warning' | 'info';
  req?: string;
  /** BRD page path the requirement comes from, e.g. "Payments BRD > Funds Transfer". */
  page?: string;
  endpoint?: string;
  field?: string;
  message: string;
}

export interface ReconcileResult {
  module: string;
  counts: Record<Finding['severity'], number>;
  coverage: { requirements: number; mapped: number; endpointsInModule: number; endpointsWithReq: number };
  findings: Finding[];
}

export function reconcile(module: string, sets: RequirementSet[], index: EndpointIndex, map: MappingFile): ReconcileResult {
  const findings: Finding[] = [];
  const f = (x: Finding) => findings.push(x);

  const reqs = new Map<string, Requirement>();
  const pagesOf = new Map<string, Set<string>>();
  for (const s of sets) {
    for (const r of s.requirements) {
      if (!reqs.has(r.id)) reqs.set(r.id, r);
      (pagesOf.get(r.id) ?? pagesOf.set(r.id, new Set()).get(r.id)!).add(r.pagePath ?? s.page.pageId);
    }
    for (const w of s.warnings) f({ code: 'BRD_QUALITY', severity: 'warning', page: [...(s.page.ancestors ?? []), s.page.title].join(' > '), message: w });
  }
  for (const [id, pages] of pagesOf) {
    if (pages.size > 1) f({ code: 'BRD_QUALITY', severity: 'warning', req: id, message: `Same requirement ID on ${pages.size} BRD pages: ${[...pages].join(' | ')} – first occurrence used` });
  }
  const pageOf = (id: string) => reqs.get(id)?.pagePath;
  const mapped = new Map(map.mappings.map((m) => [m.req, m]));

  // 1. BRD -> mapping
  for (const r of reqs.values()) {
    const m = mapped.get(r.id);
    if (!m) { f({ code: 'REQ_UNMAPPED', severity: 'warning', req: r.id, page: r.pagePath, message: `Requirement not mapped: "${truncate(r.text)}"` }); continue; }
    if (m.hash && m.hash !== r.contentHash) f({ code: 'REQ_CHANGED', severity: 'warning', req: r.id, page: r.pagePath, message: `BRD text changed since mapping (hash ${m.hash} -> ${r.contentHash}); review linked tests` });
    if (m.status === 'needs-clarification') f({ code: 'REQ_NEEDS_CLARIFICATION', severity: 'info', req: r.id, page: r.pagePath, message: m.notes ?? 'Marked needs-clarification' });
    for (const ep of r.mentions.endpoints) {
      if (!index.endpoints[ep]) f({ code: 'BRD_ENDPOINT_NOT_IN_SCHEMA', severity: 'error', req: r.id, page: r.pagePath, endpoint: ep, message: `BRD names ${ep}, which the spec does not define` });
    }
  }

  // 2. mapping -> spec
  const referencedRequestFields = new Map<string, Set<string>>(); // endpoint -> request field paths referenced
  for (const m of map.mappings) {
    if (!reqs.has(m.req)) f({ code: 'MAP_UNKNOWN_REQ', severity: 'error', req: m.req, message: 'Mapping refers to a requirement ID that no longer exists in the BRD extract' });
    const eps = m.endpoints.map((e) => index.endpoints[e]).filter((e): e is EndpointInfo => Boolean(e));
    for (const e of m.endpoints) if (!index.endpoints[e]) f({ code: 'MAP_UNKNOWN_ENDPOINT', severity: 'error', req: m.req, endpoint: e, message: `Endpoint ${e} not in spec` });

    for (const ref of m.fields) {
      const hit = eps.find((ep) => fieldExists(ep, ref));
      if (!hit) f({ code: 'MAP_UNKNOWN_FIELD', severity: 'error', req: m.req, page: pageOf(m.req), field: ref, message: `Field ${ref} not found on ${m.endpoints.join(', ') || '(no endpoints)'}` });
      if (ref.startsWith('request:')) {
        for (const ep of eps) {
          const set = referencedRequestFields.get(ep.key) ?? new Set<string>();
          set.add(ref.slice('request:'.length));
          referencedRequestFields.set(ep.key, set);
        }
      }
    }

    // Heuristic: camelCase/snake_case/backticked tokens in the BRD text should exist somewhere on the mapped endpoints.
    const r = reqs.get(m.req);
    if (r && eps.length) {
      const leaves = new Set(eps.flatMap(allLeafNames).map(norm));
      for (const token of r.mentions.fields) {
        if (!leaves.has(norm(token.split('.').at(-1)!))) {
          f({ code: 'BRD_MENTION_NOT_IN_SCHEMA', severity: 'warning', req: m.req, page: pageOf(m.req), field: token, message: `BRD mentions "${token}" but no field with that name exists on ${m.endpoints.join(', ')}` });
        }
      }
    }
  }

  // 3. spec -> BRD (module scope by OpenAPI tag)
  const acknowledged = new Set(map.schemaOnly.map((s) => `${s.endpoint}|${s.field ?? ''}`));
  const moduleEndpoints = Object.values(index.endpoints).filter((e) => e.tags.some((t) => map.openApiTags.includes(t)));
  const endpointsWithReq = new Set(map.mappings.flatMap((m) => m.endpoints));
  for (const e of moduleEndpoints) {
    if (!endpointsWithReq.has(e.key) && !acknowledged.has(`${e.key}|`)) {
      f({ code: 'SCHEMA_ENDPOINT_NO_REQ', severity: 'warning', endpoint: e.key, message: `Spec endpoint has no BRD requirement (add a mapping or acknowledge under schemaOnly)` });
    }
    if (!endpointsWithReq.has(e.key)) continue;
    const used = referencedRequestFields.get(e.key) ?? new Set<string>();
    for (const fld of e.requestBody?.fields ?? []) {
      if (!fld.required || fld.path === '$' || fld.path.includes('<')) continue;
      if (!used.has(fld.path) && !acknowledged.has(`${e.key}|request:${fld.path}`)) {
        f({ code: 'SCHEMA_REQUIRED_FIELD_NO_REQ', severity: 'info', endpoint: e.key, field: `request:${fld.path}`, message: 'Required request field not referenced by any requirement' });
      }
    }
  }

  return {
    module,
    counts: {
      error: findings.filter((x) => x.severity === 'error').length,
      warning: findings.filter((x) => x.severity === 'warning').length,
      info: findings.filter((x) => x.severity === 'info').length,
    },
    coverage: {
      requirements: reqs.size,
      mapped: [...reqs.keys()].filter((id) => mapped.has(id)).length,
      endpointsInModule: moduleEndpoints.length,
      endpointsWithReq: moduleEndpoints.filter((e) => endpointsWithReq.has(e.key)).length,
    },
    findings,
  };
}

export function fieldExists(ep: EndpointInfo, ref: string): boolean {
  const idx = ref.indexOf(':');
  const scope = ref.slice(0, idx);
  const path = ref.slice(idx + 1);
  if (scope === 'request') return Boolean(ep.requestBody?.fields.some((f) => f.path === path));
  if (scope.startsWith('response')) {
    const status = scope.split('.')[1];
    const pools = status ? [ep.responses[status]] : Object.values(ep.responses);
    return pools.some((r) => r?.fields.some((f) => f.path === path));
  }
  if (scope === 'header') return ep.parameters.some((p) => p.in === 'header' && p.name.toLowerCase() === path.toLowerCase());
  return ep.parameters.some((p) => p.in === scope && p.name === path);
}

function allLeafNames(ep: EndpointInfo): string[] {
  const leaf = (p: string) => p.replace(/\[\]|<\d+>/g, '').split('.').at(-1) ?? p;
  return [
    ...ep.parameters.map((p) => p.name),
    ...(ep.requestBody?.fields ?? []).map((f) => leaf(f.path)),
    ...Object.values(ep.responses).flatMap((r) => r.fields.map((f) => leaf(f.path))),
  ];
}

const norm = (s: string) => s.toLowerCase().replace(/[_\-]/g, '');
const truncate = (s: string, n = 90) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function renderReconcileMarkdown(r: ReconcileResult): string {
  const lines = [
    `# BRD ↔ OpenAPI reconciliation — ${r.module}`,
    '',
    `Requirements mapped: **${r.coverage.mapped}/${r.coverage.requirements}** · Module endpoints with a requirement: **${r.coverage.endpointsWithReq}/${r.coverage.endpointsInModule}**`,
    '',
    `| Errors | Warnings | Info |`, `|---|---|---|`, `| ${r.counts.error} | ${r.counts.warning} | ${r.counts.info} |`, '',
  ];
  if (!r.findings.length) return lines.concat('No mismatches. ✅').join('\n') + '\n';
  lines.push('| Severity | Code | Requirement | BRD page | Endpoint | Field | Detail |', '|---|---|---|---|---|---|---|');
  const rank = { error: 0, warning: 1, info: 2 } as const;
  for (const x of [...r.findings].sort((a, b) => rank[a.severity] - rank[b.severity])) {
    lines.push(`| ${x.severity} | ${x.code} | ${x.req ?? ''} | ${x.page ?? ''} | ${x.endpoint ? '`' + x.endpoint + '`' : ''} | ${x.field ?? ''} | ${x.message.replace(/\|/g, '\\|')} |`);
  }
  return lines.join('\n') + '\n';
}
