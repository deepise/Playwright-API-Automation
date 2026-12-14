import type { EndpointIndex, EndpointInfo, FieldInfo } from './endpoint-index';

export type Severity = 'breaking' | 'warning' | 'info';

export interface SpecChange {
  severity: Severity;
  endpoint: string;            // "POST /transfers"
  area: 'endpoint' | 'parameter' | 'request' | 'response' | 'security';
  location?: string;           // field path / param name / status code
  kind: string;                // machine-readable, e.g. 'field.removed'
  message: string;             // human-readable
  /** What a test author must do about it. */
  testImpact: 'update-tests' | 'add-tests' | 'review-boundaries' | 'none';
}

export interface SpecDiffResult {
  from: EndpointIndex['generatedFrom'];
  to: EndpointIndex['generatedFrom'];
  summary: Record<Severity, number> & { endpointsAdded: number; endpointsRemoved: number; endpointsChanged: number };
  changes: SpecChange[];
}

const CONSTRAINT_KEYS = ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'minLength', 'maxLength', 'pattern', 'minItems', 'maxItems', 'format'] as const;

/**
 * Compares two endpoint indexes (baseline snapshot vs live) and classifies every change
 * by its impact on the TEST SUITE (not only on API consumers): e.g. a tightened maxLength
 * is a 'warning' because boundary tests must be regenerated.
 */
export function diffIndexes(base: EndpointIndex, next: EndpointIndex): SpecDiffResult {
  const changes: SpecChange[] = [];
  const add = (c: SpecChange) => changes.push(c);

  for (const key of Object.keys(base.endpoints)) {
    if (!next.endpoints[key]) {
      add({ severity: 'breaking', endpoint: key, area: 'endpoint', kind: 'endpoint.removed', message: `Endpoint removed`, testImpact: 'update-tests' });
    }
  }
  for (const key of Object.keys(next.endpoints)) {
    if (!base.endpoints[key]) {
      add({ severity: 'info', endpoint: key, area: 'endpoint', kind: 'endpoint.added', message: `New endpoint (no tests yet)`, testImpact: 'add-tests' });
    }
  }

  for (const [key, a] of Object.entries(base.endpoints)) {
    const b = next.endpoints[key];
    if (!b) continue;
    diffEndpoint(a, b, add);
  }

  const changed = new Set(changes.filter((c) => c.kind !== 'endpoint.added' && c.kind !== 'endpoint.removed').map((c) => c.endpoint));
  return {
    from: base.generatedFrom,
    to: next.generatedFrom,
    summary: {
      breaking: changes.filter((c) => c.severity === 'breaking').length,
      warning: changes.filter((c) => c.severity === 'warning').length,
      info: changes.filter((c) => c.severity === 'info').length,
      endpointsAdded: changes.filter((c) => c.kind === 'endpoint.added').length,
      endpointsRemoved: changes.filter((c) => c.kind === 'endpoint.removed').length,
      endpointsChanged: changed.size,
    },
    changes: changes.sort((x, y) => sevRank(x.severity) - sevRank(y.severity) || x.endpoint.localeCompare(y.endpoint)),
  };
}

function diffEndpoint(a: EndpointInfo, b: EndpointInfo, add: (c: SpecChange) => void): void {
  const ep = a.key;

  if (!a.deprecated && b.deprecated) add({ severity: 'warning', endpoint: ep, area: 'endpoint', kind: 'endpoint.deprecated', message: 'Endpoint marked deprecated', testImpact: 'none' });
  if (a.security.join(',') !== b.security.join(',')) {
    add({ severity: 'warning', endpoint: ep, area: 'security', kind: 'security.changed', message: `Security schemes changed: [${a.security}] -> [${b.security}]`, testImpact: 'update-tests' });
  }

  // Parameters
  const pa = new Map(a.parameters.map((p) => [`${p.in}:${p.name}`, p]));
  const pb = new Map(b.parameters.map((p) => [`${p.in}:${p.name}`, p]));
  for (const [k, p] of pa) {
    const q = pb.get(k);
    if (!q) { add({ severity: 'breaking', endpoint: ep, area: 'parameter', location: k, kind: 'param.removed', message: `Parameter ${k} removed`, testImpact: 'update-tests' }); continue; }
    if (!p.required && q.required) add({ severity: 'breaking', endpoint: ep, area: 'parameter', location: k, kind: 'param.now-required', message: `Parameter ${k} is now required`, testImpact: 'update-tests' });
    if (p.type !== q.type) add({ severity: 'breaking', endpoint: ep, area: 'parameter', location: k, kind: 'param.type-changed', message: `Parameter ${k} type ${p.type} -> ${q.type}`, testImpact: 'update-tests' });
    diffConstraints(ep, 'parameter', k, p, q, add);
  }
  for (const [k, q] of pb) {
    if (!pa.has(k)) add({
      severity: q.required ? 'breaking' : 'info', endpoint: ep, area: 'parameter', location: k, kind: 'param.added',
      message: `${q.required ? 'Required' : 'Optional'} parameter ${k} added`, testImpact: q.required ? 'update-tests' : 'add-tests',
    });
  }

  // Request body
  if (!a.requestBody && b.requestBody?.required) add({ severity: 'breaking', endpoint: ep, area: 'request', kind: 'request.body-added', message: 'Required request body added', testImpact: 'update-tests' });
  if (a.requestBody && !b.requestBody) add({ severity: 'breaking', endpoint: ep, area: 'request', kind: 'request.body-removed', message: 'Request body removed', testImpact: 'update-tests' });
  if (a.requestBody && b.requestBody) diffFields(ep, 'request', a.requestBody.fields, b.requestBody.fields, add);

  // Responses
  for (const status of Object.keys(a.responses)) {
    if (!b.responses[status]) add({ severity: 'breaking', endpoint: ep, area: 'response', location: status, kind: 'response.status-removed', message: `Response ${status} no longer documented`, testImpact: 'update-tests' });
  }
  for (const status of Object.keys(b.responses)) {
    const ra = a.responses[status];
    const rb = b.responses[status]!;
    if (!ra) { add({ severity: 'info', endpoint: ep, area: 'response', location: status, kind: 'response.status-added', message: `Response ${status} newly documented`, testImpact: 'add-tests' }); continue; }
    diffFields(ep, 'response', ra.fields, rb.fields, add, status);
  }
}

function diffFields(ep: string, area: 'request' | 'response', fa: FieldInfo[], fb: FieldInfo[], add: (c: SpecChange) => void, status?: string): void {
  const ma = new Map(fa.map((f) => [f.path, f]));
  const mb = new Map(fb.map((f) => [f.path, f]));
  const loc = (p: string) => (status ? `${status}:${p}` : p);

  for (const [path, f] of ma) {
    const g = mb.get(path);
    if (!g) {
      add(area === 'request'
        ? { severity: 'warning', endpoint: ep, area, location: loc(path), kind: 'field.removed', message: `Request field "${path}" removed (tests sending it may now get 400)`, testImpact: 'update-tests' }
        : { severity: 'breaking', endpoint: ep, area, location: loc(path), kind: 'field.removed', message: `Response field "${path}" removed`, testImpact: 'update-tests' });
      continue;
    }
    if (f.type !== g.type) add({ severity: 'breaking', endpoint: ep, area, location: loc(path), kind: 'field.type-changed', message: `"${path}" type ${f.type} -> ${g.type}`, testImpact: 'update-tests' });
    if (area === 'request' && !f.required && g.required) add({ severity: 'breaking', endpoint: ep, area, location: loc(path), kind: 'field.now-required', message: `Request field "${path}" is now required`, testImpact: 'update-tests' });
    if (area === 'response' && f.required && !g.required) add({ severity: 'warning', endpoint: ep, area, location: loc(path), kind: 'field.now-optional', message: `Response field "${path}" no longer guaranteed`, testImpact: 'update-tests' });
    diffEnum(ep, area, loc(path), f, g, add);
    diffConstraints(ep, area, loc(path), f, g, add);
  }
  for (const [path, g] of mb) {
    if (ma.has(path)) continue;
    if (area === 'request' && g.required) add({ severity: 'breaking', endpoint: ep, area, location: loc(path), kind: 'field.added-required', message: `New REQUIRED request field "${path}"`, testImpact: 'update-tests' });
    else add({ severity: 'info', endpoint: ep, area, location: loc(path), kind: 'field.added', message: `New ${area} field "${path}"`, testImpact: 'add-tests' });
  }
}

function diffEnum(ep: string, area: SpecChange['area'], location: string, f: FieldInfo, g: FieldInfo, add: (c: SpecChange) => void) {
  if (!f.enum && !g.enum) return;
  const a = new Set((f.enum ?? []).map(String));
  const b = new Set((g.enum ?? []).map(String));
  const removed = [...a].filter((x) => !b.has(x));
  const added = [...b].filter((x) => !a.has(x));
  if (removed.length) add({ severity: 'breaking', endpoint: ep, area, location, kind: 'enum.values-removed', message: `Enum values removed: ${removed.join(', ')}`, testImpact: 'update-tests' });
  if (added.length) add({ severity: area === 'response' ? 'warning' : 'info', endpoint: ep, area, location, kind: 'enum.values-added', message: `Enum values added: ${added.join(', ')}`, testImpact: 'add-tests' });
}

function diffConstraints(ep: string, area: SpecChange['area'], location: string, f: Partial<FieldInfo>, g: Partial<FieldInfo>, add: (c: SpecChange) => void) {
  for (const k of CONSTRAINT_KEYS) {
    if (JSON.stringify(f[k]) !== JSON.stringify(g[k])) {
      add({ severity: 'warning', endpoint: ep, area, location, kind: `constraint.${k}-changed`, message: `${k}: ${JSON.stringify(f[k])} -> ${JSON.stringify(g[k])}`, testImpact: 'review-boundaries' });
    }
  }
}

const sevRank = (s: Severity) => ({ breaking: 0, warning: 1, info: 2 })[s];

export function renderDiffMarkdown(d: SpecDiffResult, affected: Record<string, string[]> = {}): string {
  const lines = [
    `# OpenAPI drift report`,
    ``,
    `Baseline **${d.from.version}** → live **${d.to.version}**`,
    ``,
    `| Breaking | Warning | Info | Added | Removed | Changed |`,
    `|---|---|---|---|---|---|`,
    `| ${d.summary.breaking} | ${d.summary.warning} | ${d.summary.info} | ${d.summary.endpointsAdded} | ${d.summary.endpointsRemoved} | ${d.summary.endpointsChanged} |`,
    ``,
  ];
  if (!d.changes.length) return lines.concat('No changes detected.').join('\n');
  lines.push(`| Severity | Endpoint | Location | Change | Test impact | Affected specs |`, `|---|---|---|---|---|---|`);
  for (const c of d.changes) {
    const specs = (affected[c.endpoint] ?? []).join('<br>') || '—';
    lines.push(`| ${c.severity} | \`${c.endpoint}\` | ${c.location ?? ''} | ${c.message} | ${c.testImpact} | ${specs} |`);
  }
  return lines.join('\n') + '\n';
}
