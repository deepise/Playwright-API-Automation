import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { BrdSnapshot, BrdTreeManifest, BrdTreeNode } from './types';

/**
 * BRD LAYOUT: a BRD is a Confluence PAGE TREE – a parent page with child pages (and possibly
 * grandchildren and folders). Each module's map (traceability/<module>.map.yaml) names one or
 * more ROOT page IDs; every descendant page becomes its own snapshot:
 *
 *   requirements/brd/<module>/<pageId>.md   one per page (front-matter + Markdown body)
 *   requirements/brd/<module>/_tree.json    the hierarchy (parent/child, depth, titles, skipped pages)
 *
 * WHY TWO SOURCES
 * The Atlassian (Rovo) MCP server is a tool available to *Claude Code*, not to Node at test runtime:
 *   1. Interactively, Claude Code walks the tree with the Atlassian MCP tools and writes the files above.
 *   2. In headless CI (no interactive MCP login) `ConfluenceRestSource` writes the identical files.
 * Everything downstream (ingest, reconcile, generation) reads only these files.
 */
export const BRD_ROOT = resolve('requirements/brd');
export const treePath = (module: string) => join(BRD_ROOT, module, '_tree.json');

export interface BrdSource {
  get(module: string, pageId: string): Promise<BrdSnapshot>;
}

/** Reads snapshots written by Claude Code via the Atlassian MCP (or by brd:fetch-rest). */
export class SnapshotBrdSource implements BrdSource {
  async get(module: string, pageId: string): Promise<BrdSnapshot> {
    const file = join(BRD_ROOT, module, `${pageId}.md`);
    if (!existsSync(file)) {
      throw new Error(`No BRD snapshot at ${file}. Ask Claude Code to run /fetch-brd ${module} ${pageId} (Atlassian MCP) or run "npm run brd:fetch-rest -- ${module} ${pageId}".`);
    }
    return parseSnapshot(await readFile(file, 'utf8'), module);
  }

  async tree(module: string): Promise<BrdTreeManifest | undefined> {
    const p = treePath(module);
    return existsSync(p) ? (JSON.parse(await readFile(p, 'utf8')) as BrdTreeManifest) : undefined;
  }

  async list(module?: string): Promise<{ module: string; pageId: string }[]> {
    if (!existsSync(BRD_ROOT)) return [];
    const modules = module ? [module] : (await readdir(BRD_ROOT, { withFileTypes: true })).filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name);
    const out: { module: string; pageId: string }[] = [];
    for (const m of modules) {
      const dir = join(BRD_ROOT, m);
      if (!existsSync(dir)) continue;
      for (const f of await readdir(dir)) if (f.endsWith('.md')) out.push({ module: m, pageId: f.replace(/\.md$/, '') });
    }
    return out;
  }
}

/**
 * Snapshot files present on disk but no longer in the tree (page deleted or moved out of the BRD),
 * and tree pages with no snapshot (fetch incomplete). Reported by brd:ingest.
 */
export async function treeConsistency(module: string): Promise<{ stale: string[]; missing: string[] }> {
  const src = new SnapshotBrdSource();
  const tree = await src.tree(module);
  const files = new Set((await src.list(module)).map((x) => x.pageId));
  if (!tree) return { stale: [], missing: [] };
  const inTree = new Set(tree.pages.filter((p) => p.type === 'page' && !p.skipped).map((p) => p.pageId));
  return { stale: [...files].filter((f) => !inTree.has(f)), missing: [...inTree].filter((p) => !files.has(p)) };
}

export function parseSnapshot(text: string, module: string): BrdSnapshot {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replace(/\r\n/g, '\n'));
  if (!m) throw new Error('BRD snapshot missing YAML front-matter (pageId, title, spaceKey, version, url, fetchedAt, source, module, parentId, rootPageId, ancestors, childCount)');
  const fm = parseYaml(m[1]!) as Partial<BrdSnapshot> & { parentId?: string | number | null };
  for (const k of ['pageId', 'title', 'version'] as const) if (fm[k] === undefined) throw new Error(`BRD snapshot front-matter missing "${k}"`);
  return {
    pageId: String(fm.pageId),
    title: String(fm.title),
    spaceKey: String(fm.spaceKey ?? ''),
    version: Number(fm.version),
    url: String(fm.url ?? ''),
    fetchedAt: String(fm.fetchedAt ?? new Date().toISOString()),
    source: (fm.source as BrdSnapshot['source']) ?? 'manual',
    module: String(fm.module ?? module),
    ...(fm.parentId != null && fm.parentId !== '' ? { parentId: String(fm.parentId) } : {}),
    ...(fm.rootPageId != null ? { rootPageId: String(fm.rootPageId) } : {}),
    ancestors: Array.isArray(fm.ancestors) ? fm.ancestors.map(String) : [],
    childCount: Number(fm.childCount ?? 0),
    markdown: m[2]!,
  };
}

export function renderSnapshot(s: BrdSnapshot): string {
  const fm = [
    `pageId: "${s.pageId}"`, `title: ${JSON.stringify(s.title)}`, `spaceKey: "${s.spaceKey}"`, `version: ${s.version}`,
    `url: "${s.url}"`, `fetchedAt: "${s.fetchedAt}"`, `source: ${s.source}`, `module: ${s.module}`,
    `parentId: ${s.parentId ? `"${s.parentId}"` : 'null'}`, `rootPageId: "${s.rootPageId ?? s.pageId}"`,
    `ancestors: ${JSON.stringify(s.ancestors)}`, `childCount: ${s.childCount}`,
  ].join('\n');
  return `---\n${fm}\n---\n${s.markdown.trim()}\n`;
}

export interface TreeOptions {
  /** Max depth below the root (root = 0). Default unlimited. */
  maxDepth?: number;
  excludePageIds?: string[];
  /** Regex sources matched (case-insensitive) against child titles; default from project config. */
  ignoreTitlePatterns?: string[];
}

/** Headless fallback: Confluence Cloud REST v2 with email + API token (read-only service account). */
export class ConfluenceRestSource implements BrdSource {
  private readonly origin: string;
  private readonly auth: string;

  constructor(private readonly baseUrl: string, email: string, apiToken: string) {
    this.origin = new URL(baseUrl).origin;
    this.auth = `Basic ${Buffer.from(`${email}:${apiToken}`).toString('base64')}`;
  }

  async get(module: string, pageId: string, ctx: Partial<Pick<BrdSnapshot, 'parentId' | 'rootPageId' | 'ancestors' | 'childCount'>> = {}): Promise<BrdSnapshot> {
    const page = await this.json<{
      id: string; title: string; spaceId: string; parentId?: string | null; version: { number: number };
      body: { storage: { value: string } }; _links: { webui?: string };
    }>(`${this.api()}/pages/${encodeURIComponent(pageId)}?body-format=storage`);
    return {
      pageId: page.id,
      title: page.title,
      spaceKey: page.spaceId,
      version: page.version.number,
      url: `${this.baseUrl.replace(/\/$/, '')}${page._links.webui ?? ''}`,
      fetchedAt: new Date().toISOString(),
      source: 'confluence-rest',
      module,
      ...(ctx.parentId ?? page.parentId ? { parentId: String(ctx.parentId ?? page.parentId) } : {}),
      rootPageId: ctx.rootPageId ?? page.id,
      ancestors: ctx.ancestors ?? [],
      childCount: ctx.childCount ?? 0,
      markdown: storageToMarkdown(page.body.storage.value),
    };
  }

  /**
   * Walk a BRD page tree depth-first (Confluence tree order) and return every page snapshot plus the
   * manifest. Folders are traversed but have no body.
   */
  async getTree(module: string, rootPageId: string, opts: TreeOptions = {}): Promise<{ snapshots: BrdSnapshot[]; nodes: BrdTreeNode[] }> {
    const ignore = (opts.ignoreTitlePatterns ?? []).map((p) => new RegExp(p, 'i'));
    const exclude = new Set(opts.excludePageIds ?? []);
    const snapshots: BrdSnapshot[] = [];
    const nodes: BrdTreeNode[] = [];

    const visit = async (id: string, type: 'page' | 'folder', parentId: string | null, path: string[], depth: number, titleHint?: string): Promise<void> => {
      const children = await this.children(id, type);
      const counted = children.filter((c) => c.type === 'page' || c.type === 'folder');
      let title = titleHint ?? id;
      let version: number | undefined;
      if (type === 'page') {
        const snap = await this.get(module, id, { parentId: parentId ?? undefined, rootPageId, ancestors: path, childCount: counted.length });
        title = snap.title;
        version = snap.version;
        snapshots.push(snap);
      }
      nodes.push({ pageId: id, title, type, parentId, depth, ...(version ? { version } : {}), path: [...path, title] });

      for (const c of counted) {
        const skip = exclude.has(c.id) ? 'excluded by map' :
          ignore.some((r) => r.test(c.title)) ? 'title matches ignorePageTitlePatterns' :
          opts.maxDepth !== undefined && depth + 1 > opts.maxDepth ? `deeper than maxDepth ${opts.maxDepth}` : undefined;
        if (skip) { nodes.push({ pageId: c.id, title: c.title, type: c.type as 'page' | 'folder', parentId: id, depth: depth + 1, path: [...path, title, c.title], skipped: skip }); continue; }
        await visit(c.id, c.type as 'page' | 'folder', id, [...path, title], depth + 1, c.title);
      }
    };

    await visit(rootPageId, 'page', null, [], 0);
    return { snapshots, nodes };
  }

  /** Direct children in tree order (pages + folders). Falls back to /children (pages only) if needed. */
  private async children(id: string, type: 'page' | 'folder'): Promise<{ id: string; title: string; type: string }[]> {
    const kind = type === 'folder' ? 'folders' : 'pages';
    const out: { id: string; title: string; type: string }[] = [];
    let url: string | undefined = `${this.api()}/${kind}/${encodeURIComponent(id)}/direct-children?limit=250&sort=id`;
    try {
      while (url) {
        const res: { results: { id: string; title: string; type: string; childPosition?: number }[]; _links?: { next?: string } } = await this.json(url);
        out.push(...res.results);
        url = res._links?.next ? this.origin + res._links.next : undefined;
      }
      // Tree order where the API provides it.
      return out.sort((a, b) => ((a as { childPosition?: number }).childPosition ?? 0) - ((b as { childPosition?: number }).childPosition ?? 0));
    } catch (e) {
      if (type === 'folder') throw e;
      const pages: { id: string; title: string; type: string }[] = [];
      let next: string | undefined = `${this.api()}/pages/${encodeURIComponent(id)}/children?limit=250`;
      while (next) {
        const res: { results: { id: string; title: string }[]; _links?: { next?: string } } = await this.json(next);
        pages.push(...res.results.map((r) => ({ ...r, type: 'page' })));
        next = res._links?.next ? this.origin + res._links.next : undefined;
      }
      return pages;
    }
  }

  private api(): string { return `${this.baseUrl.replace(/\/$/, '')}/api/v2`; }

  private async json<T>(url: string): Promise<T> {
    const res = await fetch(url, { headers: { Authorization: this.auth, Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Confluence GET ${url} -> ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  }
}

/**
 * Minimal Confluence storage-format (XHTML) -> Markdown converter covering what BRDs use:
 * headings, paragraphs, lists, tables, code. Macros are flattened to their text.
 */
export function storageToMarkdown(xhtml: string): string {
  let s = xhtml
    .replace(/<ac:parameter[^>]*>[\s\S]*?<\/ac:parameter>/g, '')
    .replace(/<\/?ac:[^>]*>/g, '')
    .replace(/<\/?ri:[^>]*>/g, '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');

  // Inline code first, so field names survive inside lists/tables as `backticks`.
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/g, (_, t: string) => '`' + strip(t) + '`');
  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/g, (_, n: string, t: string) => `\n${'#'.repeat(Number(n))} ${strip(t)}\n`);
  s = s.replace(/<table[^>]*>([\s\S]*?)<\/table>/g, (_, inner: string) => {
    const rows = [...inner.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1]!.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => strip(c[1]!).replace(/\|/g, '/')));
    if (!rows.length) return '';
    const [head, ...body] = rows;
    return '\n' + [`| ${head!.join(' | ')} |`, `| ${head!.map(() => '---').join(' | ')} |`, ...body.map((r) => `| ${r.join(' | ')} |`)].join('\n') + '\n';
  });
  s = s.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/g, (_, inner: string) => '\n' + [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m, i) => `${i + 1}. ${strip(m[1]!)}`).join('\n') + '\n');
  s = s.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/g, (_, inner: string) => '\n' + [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => `- ${strip(m[1]!)}`).join('\n') + '\n');
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/g, (_, t: string) => '`' + strip(t) + '`');
  s = s.replace(/<p[^>]*>([\s\S]*?)<\/p>/g, (_, t: string) => `\n${strip(t, true)}\n`);
  s = s.replace(/<br\s*\/?>/g, '\n');
  return decode(s.replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();
}

const strip = (s: string, keepCode = false) =>
  decode((keepCode ? s.replace(/<code[^>]*>([\s\S]*?)<\/code>/g, '`$1`') : s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const decode = (s: string) =>
  s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&rsquo;/g, "'");
