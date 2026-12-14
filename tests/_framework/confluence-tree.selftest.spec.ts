import { test, expect } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ConfluenceRestSource } from '../../src/requirements/brd-source';

/**
 * Mock of the Confluence Cloud REST v2 endpoints the tree walker uses:
 *   GET /wiki/api/v2/pages/{id}?body-format=storage
 *   GET /wiki/api/v2/pages/{id}/direct-children   (paginated via _links.next; pages + folders)
 *   GET /wiki/api/v2/folders/{id}/direct-children
 * Tree:  Payments BRD (1)
 *          ├─ Funds Transfer (2)
 *          │    └─ Limits (5)
 *          ├─ Third-party [folder 10]
 *          │    └─ Beneficiaries (3)
 *          └─ Archive – 2024 (4)          ← ignored by title pattern
 */
const pages: Record<string, { title: string; parentId: string | null; body: string }> = {
  '1': { title: 'Payments BRD', parentId: null, body: '<h1>Payments BRD</h1><p>Overview only.</p>' },
  '2': { title: 'Funds Transfer', parentId: '1', body: '<h2>Business Rules</h2><ul><li><p>BRD-PAY-001: Transfers must be atomic.</p></li></ul>' },
  '3': { title: 'Beneficiaries', parentId: '10', body: '<h2>Requirements</h2><ul><li><p>BRD-PAY-020: Add beneficiary.</p></li></ul>' },
  '4': { title: 'Archive – 2024', parentId: '1', body: '<p>old</p>' },
  '5': { title: 'Limits', parentId: '2', body: '<h2>Rules</h2><ul><li><p>Daily limit applies.</p></li></ul>' },
};
const children: Record<string, { id: string; title: string; type: string; childPosition: number }[]> = {
  'pages/1': [
    { id: '2', title: 'Funds Transfer', type: 'page', childPosition: 0 },
    { id: '10', title: 'Third-party', type: 'folder', childPosition: 1 },
    { id: '4', title: 'Archive – 2024', type: 'page', childPosition: 2 },
  ],
  'pages/2': [{ id: '5', title: 'Limits', type: 'page', childPosition: 0 }],
  'folders/10': [{ id: '3', title: 'Beneficiaries', type: 'page', childPosition: 0 }],
};

let server: Server;
let base: string;
const seen: string[] = [];

test.beforeAll(async () => {
  server = createServer((req, res) => {
    const url = new URL(req.url!, 'http://x');
    seen.push(url.pathname + url.search);
    const send = (code: number, body: unknown) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.headers.authorization !== `Basic ${Buffer.from('bot@example.com:tok').toString('base64')}`) return send(401, {});
    let m = /^\/wiki\/api\/v2\/(pages|folders)\/(\d+)\/direct-children$/.exec(url.pathname);
    if (m) {
      const all = children[`${m[1]}/${m[2]}`] ?? [];
      // paginate 2 at a time to exercise _links.next
      const start = Number(url.searchParams.get('cursor') ?? 0);
      const next = start + 2 < all.length ? `/wiki/api/v2/${m[1]}/${m[2]}/direct-children?limit=250&cursor=${start + 2}` : undefined;
      return send(200, { results: all.slice(start, start + 2), _links: next ? { next } : {} });
    }
    m = /^\/wiki\/api\/v2\/pages\/(\d+)$/.exec(url.pathname);
    if (m && pages[m[1]!]) {
      const p = pages[m[1]!]!;
      return send(200, { id: m[1], title: p.title, spaceId: '42', parentId: p.parentId, version: { number: 3 }, body: { storage: { value: p.body } }, _links: { webui: `/spaces/BRD/pages/${m[1]}` } });
    }
    send(404, {});
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/wiki`;
});
test.afterAll(() => new Promise<void>((r) => server.close(() => r())));

test.describe('framework › Confluence page tree (REST fallback)', () => {
  test('walks parent → children → grandchildren and folders in tree order, honouring ignore patterns', async () => {
    const src = new ConfluenceRestSource(base, 'bot@example.com', 'tok');
    const { snapshots, nodes } = await src.getTree('payments', '1', { ignoreTitlePatterns: ['^archive'] });

    expect(snapshots.map((s) => s.title)).toEqual(['Payments BRD', 'Funds Transfer', 'Limits', 'Beneficiaries']);
    const limits = snapshots.find((s) => s.pageId === '5')!;
    expect(limits).toMatchObject({ parentId: '2', rootPageId: '1', ancestors: ['Payments BRD', 'Funds Transfer'], childCount: 0 });
    expect(snapshots.find((s) => s.pageId === '3')!.ancestors).toEqual(['Payments BRD', 'Third-party']);
    expect(snapshots[0]!.childCount).toBe(3);
    expect(limits.markdown).toContain('- Daily limit applies.');

    expect(nodes.find((n) => n.pageId === '10')).toMatchObject({ type: 'folder', depth: 1 });
    expect(nodes.find((n) => n.pageId === '4')!.skipped).toMatch(/ignorePageTitlePatterns/);
    expect(seen.some((u) => u.includes('cursor=2'))).toBe(true);   // pagination followed
  });

  test('honours maxDepth and excludePageIds', async () => {
    const src = new ConfluenceRestSource(base, 'bot@example.com', 'tok');
    const { snapshots, nodes } = await src.getTree('payments', '1', { maxDepth: 1, excludePageIds: ['10'] });
    expect(snapshots.map((s) => s.pageId)).toEqual(['1', '2', '4']);
    expect(nodes.find((n) => n.pageId === '5')!.skipped).toMatch(/maxDepth/);
    expect(nodes.find((n) => n.pageId === '10')!.skipped).toBe('excluded by map');
  });
});
