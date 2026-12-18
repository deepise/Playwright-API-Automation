/**
 * Renders a ModuleContext as the generation brief Claude reads:
 *   <out>/README.md                 overview: sources, roles, endpoints + coverage, BRD pages, next IDs
 *   <out>/endpoints/NN-<slug>.md    one file per endpoint: params, fields, documented responses,
 *                                   BRD pages to read, existing tests
 *   <out>/context.json              the same data, machine-readable
 * Generic.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { EndpointContext, FieldRow, ModuleContext } from './module-context';

const cell = (v: unknown) => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const short = (s: string | undefined, n = 12) => (s ? s.slice(0, n) : '');

function constraints(f: FieldRow | undefined): string {
  if (!f) return '';
  const parts = Object.entries(f.constraints).map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`);
  if (f.format) parts.unshift(`format=${f.format}`);
  if (f.enum) parts.push(`enum=${JSON.stringify(f.enum)}`);
  if (f.nullable) parts.push('nullable');
  return parts.join(' ');
}

function fieldTable(fields: FieldRow[], truncated: boolean): string {
  if (!fields.length) return '_No fields documented._\n';
  const lines = ['| Field | Type | Required | Constraints |', '|---|---|---|---|'];
  for (const f of fields) lines.push(`| \`${cell(f.path)}\` | ${cell(f.type)} | ${f.required ? 'yes' : ''} | ${cell(constraints(f))} |`);
  if (truncated) lines.push('', '_Truncated: see the schema in data/swagger/current.json for the rest._');
  return `${lines.join('\n')}\n`;
}

export function endpointSlug(e: EndpointContext, i: number): string {
  const slug = `${e.method}-${e.path}`.toLowerCase().replace(/[{}]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return `${String(i + 1).padStart(2, '0')}-${slug}`;
}

export function renderEndpoint(e: EndpointContext, ctx: ModuleContext): string {
  const out: string[] = [];
  out.push(`# ${e.endpoint}`, '');
  out.push(`- operationId: \`${e.operationId ?? '-'}\`${e.summary ? `, summary: ${e.summary}` : ''}`);
  out.push(`- tags: ${e.tags.join(', ') || '-'}${e.deprecated ? ' · **deprecated**' : ''}`);
  out.push(`- auth: ${e.authenticated ? 'bearer token (the `api` fixture adds it)' : '**public** (no token; send `auth: \'none\'`)'}`);
  if (e.sensitive) out.push("- **sensitive**: needs recent MFA. `auth: 'auto'` (the default) handles step-up; do not do it by hand.");
  out.push('');

  out.push('## Description (from the spec)', '');
  out.push(e.description ? e.description.split('\n').map((l) => `> ${l}`).join('\n') : '_None._', '');

  out.push('## Parameters', '');
  if (!e.params.length) out.push('_None._', '');
  else {
    out.push('| In | Name | Required | Type | Constraints |', '|---|---|---|---|---|');
    for (const p of e.params) out.push(`| ${p.in} | \`${cell(p.name)}\` | ${p.required ? 'yes' : ''}${p.deprecated ? ' (deprecated)' : ''} | ${cell(p.schema?.type)} | ${cell(constraints(p.schema))} |`);
    out.push('');
  }

  out.push('## Request body', '');
  if (!e.request) out.push('_None._', '');
  else {
    out.push(`${e.request.required ? 'Required' : 'Optional'}; content types: ${e.request.contentTypes.join(', ')}`, '');
    out.push(fieldTable(e.request.fields, e.request.truncated));
  }

  out.push('## Success responses', '');
  if (!e.success.length) out.push('_None documented._', '');
  for (const s of e.success) {
    out.push(`### ${s.status}${s.contentType ? ` ${s.contentType}` : ' (no body)'}`, '');
    if (s.contentType) out.push(fieldTable(s.fields, s.truncated));
  }

  out.push('## Documented responses and app codes', '');
  out.push(`Assert both: \`toHaveStatus(<status>)\` and \`toHaveAppCode('<code>')\` (field \`${ctx.profile.errorCodeField}\`).`, '');
  out.push('| Status | Code | Meaning | When |', '|---|---|---|---|');
  for (const r of e.responses) {
    if (!r.codes.length) out.push(`| ${r.status} | | ${cell(r.description)} | |`);
    for (const c of r.codes) out.push(`| ${r.status} | \`${cell(c.code)}\` | ${cell(c.summary)} | ${cell(c.when)} |`);
  }
  out.push('');

  out.push('## BRD pages for this endpoint (read before writing business assertions)', '');
  if (!e.brdPages.length) out.push('_No BRD page mentions this endpoint. Contract-only tests (status, schema, auth); report it as a gap._', '');
  else {
    e.brdPages.forEach((p, i) => out.push(`${i + 1}. \`${p.file}\`: ${p.title} (${p.reasons.join('; ')})`));
    out.push('');
  }

  const line = (t: EndpointContext['tests'][number]) => `- ${t.id ?? '(no ID)'}: ${t.title.replace(/^\S+\s/, '')} (\`${t.file}:${t.line}\`) ${t.tags.join(' ')}`;
  out.push('## Existing tests for this endpoint', '');
  if (!e.tests.length) out.push('_None: this endpoint is not covered yet._', '');
  else out.push(...e.tests.map(line), '');
  if (e.usedBy.length) {
    out.push('## Also called by other tests (setup or checks only, not coverage)', '');
    out.push(...e.usedBy.map(line), '');
  }
  return out.join('\n');
}

export function renderOverview(ctx: ModuleContext, files: string[], command: string): string {
  const s = ctx.sources;
  const out: string[] = [];
  out.push(`# Generation brief: ${ctx.module.title} (\`${ctx.module.key}\`)`, '');
  out.push(`Generated ${ctx.generatedAt} by \`${command}\`. Do not edit: run it again to refresh.`, '');
  out.push('Instructions: `prompts/generate.md` (new tests) or `prompts/update.md` (spec changes). Shapes: `templates/api.spec.ts.tmpl`, `templates/e2e.spec.ts.tmpl`.', '');
  if (ctx.module.description) out.push(`> ${ctx.module.description}`, '');
  if (ctx.module.isAuthModule) out.push('**This is the auth module**: its specs run one at a time in the `auth` project. Read the existing auth specs before adding any.', '');

  out.push('## Sources', '');
  out.push(`- Spec: ${s.swagger.title} ${s.swagger.apiVersion}, sha \`${short(s.swagger.sha)}\`, fetched ${s.swagger.fetchedAt ?? '?'}, last checked ${s.swagger.lastCheckedAt ?? '?'}`);
  out.push(s.brd ? `- BRD: ${s.brd.pages} pages, fetched ${s.brd.generatedAt}` : '- BRD: **not fetched** (run npm run fetch:brd). Without it every test is contract-only.');
  if (ctx.profile.domainNotesFile) out.push(`- Domain notes (read first; they override outdated BRD values): \`${ctx.profile.domainNotesFile}\``);
  if (ctx.profile.testDataRulesFile) out.push(`- Test-data rules: \`${ctx.profile.testDataRulesFile}\``);
  out.push('');

  out.push('## Roles', '');
  out.push('A spec runs as one role: `test.use({ role: \'<key>\' })`; without it, the default. Pick the role the BRD or spec says performs the action.', '');
  out.push('| Key | Title | |', '|---|---|---|');
  for (const r of ctx.profile.roles) out.push(`| \`${r.key}\` | ${cell(r.title)} | ${r.key === ctx.profile.defaultRole ? 'default' : ''} |`);
  out.push('');

  out.push(`## Endpoints (${ctx.endpoints.length})`, '');
  out.push('| # | Endpoint | Summary | Auth | Sensitive | BRD pages | Tests | Brief |', '|---|---|---|---|---|---|---|---|');
  ctx.endpoints.forEach((e, i) => {
    out.push(`| ${i + 1} | \`${e.endpoint}\`${e.deprecated ? ' (deprecated)' : ''} | ${cell(e.summary)} | ${e.authenticated ? 'token' : 'public'} | ${e.sensitive ? 'yes' : ''} | ${e.brdPages.length} | ${e.tests.length} | [${files[i]}](endpoints/${files[i]}.md) |`);
  });
  out.push('');
  const uncovered = ctx.endpoints.filter((e) => !e.tests.length);
  if (ctx.endpoints.length) out.push(`Coverage: ${ctx.endpoints.length - uncovered.length}/${ctx.endpoints.length} endpoints have at least one test.`, '');

  out.push(`## BRD pages mapped to this module (${ctx.modulePages.length})`, '');
  out.push('Per-endpoint pages are in each endpoint brief. These are the module\'s other pages: business flows, rules, data model (for E2E flows and invariants).', '');
  for (const p of ctx.modulePages) out.push(`${'  '.repeat(Math.min(p.depth, 4))}- \`${p.file}\`: ${p.title}`);
  out.push('');

  out.push('## Existing specs', '');
  if (!ctx.specs.files.length) out.push(`_None yet._ Write them in ${ctx.specs.folders.map((f) => `\`${f}/\``).join(' and ')}.`);
  for (const f of ctx.specs.files) out.push(`- \`${f.file}\`: ${f.tests} test(s)`);
  out.push('', `Next free IDs: \`${ctx.specs.nextApiId}\` (api), \`${ctx.specs.nextE2eId}\` (e2e). IDs are never reused or renumbered.`, '');
  if (ctx.specs.orphanTests.length) {
    out.push('### Tests whose endpoints are no longer in the spec', '');
    for (const t of ctx.specs.orphanTests) out.push(`- ${t.id ?? '(no ID)'} (\`${t.file}:${t.line}\`)`);
    out.push('');
  }
  return out.join('\n');
}

/** Write the brief; returns the overview path. Clears <outDir>/endpoints first. */
export function writeBrief(ctx: ModuleContext, outDir: string, command: string): string {
  const epDir = path.join(outDir, 'endpoints');
  fs.rmSync(epDir, { recursive: true, force: true });
  fs.mkdirSync(epDir, { recursive: true });
  const files = ctx.endpoints.map((e, i) => endpointSlug(e, i));
  ctx.endpoints.forEach((e, i) => fs.writeFileSync(path.join(epDir, `${files[i]}.md`), renderEndpoint(e, ctx)));
  fs.writeFileSync(path.join(outDir, 'context.json'), `${JSON.stringify(ctx, null, 2)}\n`);
  const overview = path.join(outDir, 'README.md');
  fs.writeFileSync(overview, renderOverview(ctx, files, command));
  return overview;
}
