/**
 * HEADLESS FALLBACK (CI) for BRD fetching – Confluence REST v2 + API token (read-only service account).
 * Writes exactly what Claude Code writes via the Atlassian MCP:
 *   requirements/brd/<module>/<pageId>.md  (one per page)  +  requirements/brd/<module>/_tree.json
 *
 *   npm run brd:fetch-rest -- <module>                        roots/pages from traceability/<module>.map.yaml
 *   npm run brd:fetch-rest -- <module> <rootPageId> [...]     walk these page trees
 *   npm run brd:fetch-rest -- <module> <pageId> --no-children single page(s) only
 *
 * Needs CONFLUENCE_BASE_URL (env config), CONFLUENCE_EMAIL, CONFLUENCE_API_TOKEN.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadEnvironment, secret } from '../config';
import project from '../config/project.config';
import { writeJson } from '../src/contracts/openapi-loader';
import { BRD_ROOT, ConfluenceRestSource, renderSnapshot, treePath } from '../src/requirements/brd-source';
import type { BrdSnapshot, BrdTreeManifest, BrdTreeNode } from '../src/requirements/types';
import { loadMapping } from '../src/traceability/mapping';
import { fail, flag, positional } from './_shared';

(async () => {
  const [module, ...ids] = positional();
  if (!module) fail('Usage: npm run brd:fetch-rest -- <module> [rootPageId ...] [--no-children]');
  const env = loadEnvironment();
  const src = new ConfluenceRestSource(env.confluence.baseUrl, secret('CONFLUENCE_EMAIL'), secret('CONFLUENCE_API_TOKEN'));

  type Root = { pageId: string; includeDescendants: boolean; maxDepth?: number; excludePageIds: string[] };
  let roots: Root[];
  if (ids.length) {
    roots = ids.map((pageId) => ({ pageId, includeDescendants: !flag('no-children'), excludePageIds: [] }));
  } else {
    const map = await loadMapping(module!);
    if (!map) fail(`No traceability/${module}.map.yaml – pass root page IDs explicitly`);
    roots = [...map!.brd.roots, ...map!.brd.pages.map((pageId) => ({ pageId, includeDescendants: false, excludePageIds: [] }))];
  }

  const snapshots: BrdSnapshot[] = [];
  const nodes: BrdTreeNode[] = [];
  for (const r of roots) {
    if (r.includeDescendants) {
      const t = await src.getTree(module!, r.pageId, { maxDepth: r.maxDepth, excludePageIds: r.excludePageIds, ignoreTitlePatterns: project.brd.ignorePageTitlePatterns });
      snapshots.push(...t.snapshots);
      nodes.push(...t.nodes);
    } else {
      const s = await src.get(module!, r.pageId);
      snapshots.push(s);
      nodes.push({ pageId: s.pageId, title: s.title, type: 'page', parentId: s.parentId ?? null, depth: 0, version: s.version, path: [s.title] });
    }
  }

  await mkdir(join(BRD_ROOT, module!), { recursive: true });
  for (const s of snapshots) await writeFile(join(BRD_ROOT, module!, `${s.pageId}.md`), renderSnapshot(s));
  const manifest: BrdTreeManifest = { module: module!, rootPageIds: roots.map((r) => r.pageId), fetchedAt: new Date().toISOString(), source: 'confluence-rest', pages: nodes };
  await writeJson(treePath(module!), manifest);

  for (const n of nodes) console.log(`${'  '.repeat(n.depth)}${n.skipped ? '⊘' : n.type === 'folder' ? '▸' : '•'} ${n.title} (${n.pageId})${n.version ? ` v${n.version}` : ''}${n.skipped ? ` – skipped: ${n.skipped}` : ''}`);
  console.log(`✔ ${snapshots.length} page(s) → requirements/brd/${module}/  ·  tree → ${treePath(module!)}`);
})().catch((e) => fail(e instanceof Error ? e.message : String(e)));
