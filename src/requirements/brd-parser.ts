import { createHash } from 'node:crypto';
import project from '../../config/project.config';
import type { BrdSnapshot, Requirement, RequirementKind, RequirementSet } from './types';

/** Explicit requirement-ID patterns – from config/project.config.ts › brd.idPatterns (first match wins). */
export const EXPLICIT_ID_PATTERNS: RegExp[] = project.brd.idPatterns.map((src) => new RegExp(src));

/** Section headings under which un-numbered list items are treated as requirements. */
const REQUIREMENT_SECTIONS = new RegExp(`(${project.brd.requirementSectionKeywords.map(escapeRe).join('|')})`, 'i');

function escapeRe(s: string): string { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
const NORMATIVE = /\b(shall|must|should|will not|must not|cannot|is required|are required|mandatory)\b/i;

export function extractRequirements(snapshot: BrdSnapshot): RequirementSet {
  const reqs: Requirement[] = [];
  const warnings: string[] = [];
  const headingPath: string[] = [];
  const derivedCounters = new Map<string, number>();

  const lines = snapshot.markdown.replace(/\r\n/g, '\n').split('\n');
  let table: { header: string[]; rows: string[][] } | undefined;

  const flushTable = () => {
    if (!table) return;
    const h = table.header.map((x) => x.toLowerCase());
    const idCol = h.findIndex((x) => /^(req(uirement)?\s*)?(id|#|no\.?|ref)$/.test(x) || /\bid\b/.test(x));
    const textCol = h.findIndex((x, i) => i !== idCol && /(desc|requirement|rule|criteria|statement|detail)/.test(x));
    const prioCol = h.findIndex((x) => /(priority|moscow|severity)/.test(x));
    if (textCol >= 0) {
      for (const row of table.rows) {
        const text = clean(row[textCol] ?? '');
        if (!text) continue;
        const idCell = idCol >= 0 ? clean(row[idCol] ?? '') : '';
        push(text, matchExplicit(idCell) ?? matchExplicit(text), prioCol >= 0 ? clean(row[prioCol] ?? '') : undefined);
      }
    }
    table = undefined;
  };

  const push = (text: string, explicitId: string | undefined, priority?: string) => {
    const section = headingPath.filter(Boolean).join(' > ') || '(root)';
    let id = explicitId;
    if (!id) {
      // Derived IDs: stable while the section heading and item order are stable.
      const slug = slugify(headingPath.filter(Boolean).at(-1) ?? 'root').slice(0, 40);
      const n = (derivedCounters.get(section) ?? 0) + 1;
      derivedCounters.set(section, n);
      id = `DRV-${snapshot.pageId}-${slug}-${n}`;
    }
    reqs.push({
      id,
      idSource: explicitId ? 'explicit' : 'derived',
      kind: classify(section, text),
      pageId: snapshot.pageId,
      pagePath: [...snapshot.ancestors, snapshot.title].join(' > '),
      section,
      text,
      ...(priority ? { priority } : {}),
      contentHash: createHash('sha256').update(text.toLowerCase().replace(/\s+/g, ' ')).digest('hex').slice(0, 16),
      mentions: extractMentions(text),
    });
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    // Tables
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const cells = line.trim().slice(1, -1).split('|').map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue; // separator row
      if (!table) table = { header: cells, rows: [] };
      else table.rows.push(cells);
      continue;
    }
    flushTable();

    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1]!.length;
      headingPath.splice(level - 1);
      headingPath[level - 1] = clean(h[2]!);
      // Compact sparse arrays (e.g. h1 then h3)
      for (let i = 0; i < headingPath.length; i++) if (headingPath[i] === undefined) headingPath[i] = '';
      continue;
    }

    const li = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    const text = clean(li ? li[1]! : line);
    if (!text) continue;
    const explicit = matchExplicit(text);
    const inReqSection = headingPath.some((x) => REQUIREMENT_SECTIONS.test(x));

    if (explicit) push(stripLeadingId(text, explicit), explicit);
    else if (li && inReqSection) push(text, undefined);
    else if (!li && inReqSection && NORMATIVE.test(text)) push(text, undefined);
  }
  flushTable();

  // Quality warnings – surfaced in reconciliation reports so the BA team can fix the BRD.
  const seen = new Map<string, number>();
  for (const r of reqs) seen.set(r.id, (seen.get(r.id) ?? 0) + 1);
  for (const [id, n] of seen) if (n > 1) warnings.push(`Duplicate requirement ID ${id} appears ${n} times`);
  const explicitCount = reqs.filter((r) => r.idSource === 'explicit').length;
  if (explicitCount && explicitCount < reqs.length) {
    warnings.push(`Mixed ID scheme: ${explicitCount} explicit / ${reqs.length - explicitCount} derived IDs. Derived IDs change if sections are renamed or reordered.`);
  }
  // Parent pages often hold only an overview – only warn for leaf pages.
  if (!reqs.length && snapshot.childCount === 0) warnings.push('No requirements extracted – check page structure or extend brd.requirementSectionKeywords in config/project.config.ts.');

  const { markdown: _omit, ...page } = snapshot;
  return { page, extractedAt: new Date().toISOString(), requirements: dedupe(reqs), warnings };
}

function matchExplicit(s: string): string | undefined {
  for (const re of EXPLICIT_ID_PATTERNS) {
    const m = re.exec(s);
    if (m) return m[0];
  }
  return undefined;
}

function stripLeadingId(text: string, id: string): string {
  return text.replace(new RegExp(`^\\W*${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\W*[:\\-–]?\\s*`), '').trim() || text;
}

function classify(section: string, text: string): RequirementKind {
  // The section heading is the BA's own classification – trust it before keyword heuristics.
  const sec = section.toLowerCase().split(' > ').at(-1) ?? '';
  if (/acceptance|criteria/.test(sec)) return 'acceptance';
  if (/business rule|rules?$|limit|eligib/.test(sec) && !/validation/.test(sec)) return 'business-rule';
  if (/validation/.test(sec)) return 'validation';
  if (/non-?functional|performance|security/.test(sec)) return 'non-functional';
  const s = `${section} ${text}`.toLowerCase();
  if (/acceptance|given .* when .* then/.test(s)) return 'acceptance';
  if (/valid|format|length|mandatory|reject|invalid|error/.test(s)) return 'validation';
  if (/performance|latency|availability|security|audit|response time|throughput/.test(s)) return 'non-functional';
  if (/rule|limit|fee|charge|interest|eligib|threshold|cut-?off/.test(s)) return 'business-rule';
  if (NORMATIVE.test(text)) return 'functional';
  return 'other';
}

export function extractMentions(text: string): Requirement['mentions'] {
  const fields = new Set<string>();
  for (const m of text.matchAll(/`([A-Za-z_][\w.[\]]*)`/g)) fields.add(m[1]!);
  for (const m of text.matchAll(/\b([a-z]+(?:[A-Z][a-z0-9]+)+)\b/g)) fields.add(m[1]!);          // camelCase
  for (const m of text.matchAll(/\b([a-z]+(?:_[a-z0-9]+)+)\b/g)) fields.add(m[1]!);               // snake_case
  const endpoints = [...text.matchAll(/\b(GET|POST|PUT|PATCH|DELETE)\s+(\/[\w\-/{}.]*)/g)].map((m) => `${m[1]} ${m[2]}`);
  const statusCodes = [...text.matchAll(/\b(?:HTTP\s*)?([1-5]\d{2})\b(?=\s*(?:status|error|response|code|ok|created|bad|unauthori[sz]ed|forbidden|not found|conflict|unprocessable)|\))/gi)].map((m) => Number(m[1]));
  // Numeric thresholds with a unit or currency: "35 characters", "2 seconds", "10%", "INR 50,000", "$100".
  const quantities = [...text.matchAll(/(?:[\p{Sc}]|\b[A-Z]{3}\b)\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:%|[\p{Sc}]|[A-Z]{3}\b|chars?\b|characters\b|digits\b|ms\b|seconds?\b|minutes?\b|hours?\b|days?\b|items?\b|attempts?\b|MB\b|KB\b|lakh\b|crore\b)/gu)].map((m) => m[0].trim());
  return { fields: [...fields], endpoints: [...new Set(endpoints)], statusCodes: [...new Set(statusCodes)], quantities: [...new Set(quantities)] };
}

function dedupe(reqs: Requirement[]): Requirement[] {
  // Same ID + same text appearing twice (e.g. a summary table and a detail section) -> keep first.
  const seen = new Set<string>();
  return reqs.filter((r) => {
    const k = `${r.id}|${r.contentHash}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const clean = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim();
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
