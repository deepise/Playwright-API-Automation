/**
 * npm run fetch:brd [-- --force] [-- --out <dir>]          LOCAL ONLY
 *
 * Walks every root in CONFLUENCE_PARENT_PAGE_ID and all descendant pages (depth-first, Confluence order).
 * Writes to data/brd/ (committed):
 *   <page-title-slug>.md    one file per page: front-matter + clean Markdown
 *   index.json              pageId -> title, file, version, parent, depth, ancestors, modules; skipped pages
 *
 * Incremental: a page body is re-pulled only when its version.number changed (or its file is missing).
 * --force re-pulls everything. Pages that left the tree have their files removed (git keeps history).
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT_DIR, confluenceEnv, fromRoot } from '../config/env';
import { loadAppProfile } from '../src/core/config/app-profile';
import { modulesForBrdPage } from '../src/core/config/module-mapping';
import { ConfluenceClient, type PageMeta } from '../src/core/brd/confluence-client';
import { storageToMarkdown } from '../src/core/brd/storage-to-markdown';
import { assertLocalOnly } from './lib/ci-guard';

assertLocalOnly('fetch:brd');

interface IndexEntry {
  pageId: string;
  title: string;
  file: string;
  version: number;
  lastModified?: string;
  spaceKey?: string;
  url: string;
  parentId: string | null;
  rootPageId: string;
  depth: number;
  ancestors: Array<{ pageId: string; title: string }>;
  modules: string[];
  fetchedAt: string;
}
interface BrdIndex {
  generatedAt: string;
  baseUrl: string;
  rootPageIds: string[];
  pages: Record<string, IndexEntry>;
  /** Pages in Confluence order (depth-first). */
  order: string[];
  skipped: Array<{ pageId: string; title: string; parentId: string; reason: string }>;
  /** module key -> page IDs */
  byModule: Record<string, string[]>;
  unmappedPageIds: string[];
}

const slugify = (s: string) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'page';

const yamlStr = (v: unknown) => JSON.stringify(v ?? null);

function frontMatter(e: IndexEntry): string {
  return [
    '---',
    `pageId: ${yamlStr(e.pageId)}`,
    `title: ${yamlStr(e.title)}`,
    `spaceKey: ${yamlStr(e.spaceKey)}`,
    `version: ${e.version}`,
    `lastModified: ${yamlStr(e.lastModified)}`,
    `url: ${yamlStr(e.url)}`,
    `parentId: ${yamlStr(e.parentId)}`,
    `rootPageId: ${yamlStr(e.rootPageId)}`,
    `depth: ${e.depth}`,
    `ancestors: ${yamlStr(e.ancestors.map((a) => a.title))}`,
    `modules: ${yamlStr(e.modules)}`,
    `fetchedAt: ${yamlStr(e.fetchedAt)}`,
    'source: confluence-rest',
    '---',
    '',
  ].join('\n');
}

async function main() {
  const { values } = parseArgs({ options: { force: { type: 'boolean', default: false }, out: { type: 'string', default: 'data/brd' } } });
  const outDir = fromRoot(values.out!);
  const env = confluenceEnv();
  const profile = loadAppProfile();
  const client = new ConfluenceClient(env.baseUrl, env.authHeader);
  const excludes = profile.brdTree.excludeTitlePatterns.map((p) => new RegExp(p, 'i'));
  fs.mkdirSync(outDir, { recursive: true });

  const indexFile = path.join(outDir, 'index.json');
  const old: BrdIndex | undefined = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : undefined;
  const now = new Date().toISOString();
  const index: BrdIndex = {
    generatedAt: now, baseUrl: env.baseUrl, rootPageIds: env.rootPageIds, pages: {}, order: [], skipped: [], byModule: {}, unmappedPageIds: [],
  };
  const usedFiles = new Map<string, string>(); // file -> pageId
  const stats = { fetched: [] as string[], unchanged: 0, renamed: [] as string[] };

  const fileFor = (meta: PageMeta) => {
    // Keep a page's existing file name when its title slug still matches, so renames are the only churn.
    const base = slugify(meta.title);
    let file = `${base}.md`;
    const claimedBy = usedFiles.get(file);
    if (claimedBy && claimedBy !== meta.id) file = `${base}-${meta.id}.md`;
    usedFiles.set(file, meta.id);
    return file;
  };

  async function visit(meta: PageMeta, parentId: string | null, rootPageId: string, ancestors: IndexEntry['ancestors']) {
    if (index.pages[meta.id]) return; // same page reachable twice (two roots overlap)
    const depth = ancestors.length;
    const file = fileFor(meta);
    const prev = old?.pages[meta.id];
    const filePath = path.join(outDir, file);
    const modules = modulesForBrdPage({ pageId: meta.id, title: meta.title, ancestors }, profile.modules);

    const entry: IndexEntry = {
      pageId: meta.id, title: meta.title, file, version: meta.version, lastModified: meta.lastModified, spaceKey: meta.spaceKey,
      url: meta.url, parentId, rootPageId, depth, ancestors, modules, fetchedAt: prev?.fetchedAt ?? now,
    };

    const prevPath = prev ? path.join(outDir, prev.file) : undefined;
    const unchanged = !values.force && prev && prev.version === meta.version && prevPath && fs.existsSync(prevPath);
    if (unchanged) {
      stats.unchanged++;
      if (prev.file !== file) {
        fs.renameSync(prevPath, filePath);
        stats.renamed.push(`${prev.file} -> ${file}`);
      }
      // Body unchanged, but tree position/module mapping may have moved: rewrite front-matter only.
      const body = fs.readFileSync(filePath, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
      fs.writeFileSync(filePath, frontMatter(entry) + body);
    } else {
      const page = await client.getPageWithBody(meta.id);
      entry.version = page.version;
      entry.fetchedAt = now;
      const md = storageToMarkdown(page.storage);
      fs.writeFileSync(filePath, `${frontMatter(entry)}\n# ${page.title}\n\n${md}\n`);
      if (prevPath && prev && prev.file !== file && fs.existsSync(prevPath)) fs.rmSync(prevPath);
      stats.fetched.push(`${meta.title} (v${prev ? `${prev.version}->` : ''}${page.version})`);
    }

    index.pages[meta.id] = entry;
    index.order.push(meta.id);

    if (depth >= profile.brdTree.maxDepth) return;
    for (const child of await client.getChildPages(meta.id)) {
      const excluded = excludes.find((re) => re.test(child.title));
      if (excluded) {
        index.skipped.push({ pageId: child.id, title: child.title, parentId: meta.id, reason: `title matches /${excluded.source}/i` });
        continue;
      }
      if (depth + 1 > profile.brdTree.maxDepth) continue;
      await visit(child, meta.id, rootPageId, [...ancestors, { pageId: meta.id, title: meta.title }]);
    }
  }

  const perRoot: Array<{ id: string; title: string; pages: number }> = [];
  for (const rootId of env.rootPageIds) {
    console.log(`Walking BRD tree from root page ${rootId} ...`);
    let root: PageMeta;
    try {
      root = await client.getPageMeta(rootId);
    } catch (err) {
      throw new Error(
        `Cannot read root page ${rootId} from CONFLUENCE_PARENT_PAGE_ID (wrong ID, or no access?): ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    const before = index.order.length;
    if (index.pages[root.id]) console.log(`  (page ${rootId} "${root.title}" is already under an earlier root; its pages are kept there)`);
    await visit(root, null, root.id, []);
    perRoot.push({ id: root.id, title: root.title, pages: index.order.length - before });
  }

  // Pages gone from the tree: remove their files.
  const removed: string[] = [];
  for (const [id, e] of Object.entries(old?.pages ?? {})) {
    if (!index.pages[id]) {
      const f = path.join(outDir, e.file);
      if (fs.existsSync(f) && !usedFiles.has(e.file)) fs.rmSync(f);
      removed.push(`${e.title} (${id})`);
    }
  }

  for (const id of index.order) {
    const e = index.pages[id]!;
    if (!e.modules.length) index.unmappedPageIds.push(id);
    for (const m of e.modules) (index.byModule[m] ??= []).push(id);
  }
  fs.writeFileSync(indexFile, `${JSON.stringify(index, null, 2)}\n`);

  // Untracked .md files (hand-added or left from an interrupted run): report, don't delete.
  const orphans = fs.readdirSync(outDir).filter((f) => f.endsWith('.md') && !usedFiles.has(f));

  console.log(`\nPages: ${index.order.length} (fetched ${stats.fetched.length}, unchanged ${stats.unchanged}), skipped ${index.skipped.length}, removed ${removed.length}`);
  for (const r of perRoot) console.log(`  root      ${r.title} (${r.id}): ${r.pages} page(s)`);
  for (const f of stats.fetched) console.log(`  fetched   ${f}`);
  for (const r of stats.renamed) console.log(`  renamed   ${r}`);
  for (const r of removed) console.log(`  removed   ${r}`);
  for (const s of index.skipped) console.log(`  skipped   ${s.title} (${s.pageId}): ${s.reason}`);
  console.log('\nModule mapping:');
  for (const m of profile.modules) console.log(`  ${m.key.padEnd(12)} ${index.byModule[m.key]?.length ?? 0} page(s)`);
  if (index.unmappedPageIds.length) {
    console.log(`  (unmapped)   ${index.unmappedPageIds.length} page(s): ${index.unmappedPageIds.map((id) => index.pages[id]!.title).join(', ')}`);
    console.log('  Map them with brd.titlePatterns or brd.pageIds in the app profile.');
  }
  if (orphans.length) console.log(`\nWarning: files not in the index (left untouched): ${orphans.join(', ')}`);
  console.log(`\nIndex written: ${path.relative(ROOT_DIR, indexFile)}`);
}

main().catch((e) => {
  console.error(`fetch:brd failed: ${(e as Error).message}`);
  process.exit(1);
});
