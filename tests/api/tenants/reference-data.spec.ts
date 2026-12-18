/**
 * Prospect creation metadata and the bank tier scheme.
 * Sources: BRD 3.5.4.1, 3.5.4.8, 3.5.4.9; flow 2.8.32.
 * Runs as: SuperAdmin.
 *
 * The tier scheme is shared by the whole platform, so no test publishes a different one: the positive case
 * republishes the active scheme (a documented no-op), and a refusal that is wrongly accepted is put back.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const META = '/api/v1/tenants/prospect-metadata';
const TIERS = '/api/v1/tenants/tier-scheme';
/** A well-formed strong ETag that no scheme has. */
const STALE = `"ts1.${'A'.repeat(43)}"`;

async function activeScheme(api: ApiClient) {
  const res = await api.get(TIERS);
  await expect(res).toHaveStatus(200);
  return { scheme: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}

const publish = (api: ApiClient, ranges: unknown, etag: string, key: string = random.uuid()) =>
  api.put(TIERS, { data: { ranges }, headers: { 'If-Match': etag, 'Idempotency-Key': key } });

/** Publishes ranges the API must refuse. If it accepts them, the original scheme is published again. */
async function publishInvalid(api: ApiClient, change: (ranges: any[]) => any[]) {
  const { scheme, etag } = await activeScheme(api);
  const res = await publish(api, change(structuredClone(scheme.ranges)), etag);
  if (res.status() === 200) await publish(api, scheme.ranges, res.headers()['etag'] ?? '');
  return res;
}

test.describe.configure({ mode: 'default' });

test.describe('GET /api/v1/tenants/prospect-metadata', { tag: '@tenants' }, () => {
  test('TENANTS-API-001 returns every list the Add Prospect form needs', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.4.1') }, async ({ api }) => {
    const res = await api.get(META);
    await expect(res).toHaveStatus(200);
    expect(res.headers()['cache-control']).toContain('no-store');
    const { data } = await res.json();
    for (const list of ['bankTypes', 'coreBankingSolutions', 'states', 'leadSources']) {
      expect(data[list].length, list).toBeGreaterThan(0);
      expect(data[list][0], list).toMatchObject({ id: expect.any(String), code: expect.any(String), name: expect.any(String) });
    }
    expect([...data.leadRatings].sort()).toEqual(['COLD', 'HOT', 'WARM']);
    expect(data.metadataVersion).toMatch(/^metadata-v1\./);
  });

  test('TENANTS-API-002 stages, statuses and priorities are the fixed vocabularies, in order', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.4.1') }, async ({ api }) => {
    const { data } = await (await api.get(META)).json();
    expect(data.prospectStages.map((s: { code: string; prospectStatus: string }) => `${s.code}:${s.prospectStatus}`)).toEqual([
      'NEW:PROSPECT', 'CONTACTED:PROSPECT', 'DEMO_REQUESTED:PROSPECT', 'PROPOSAL_SENT:PROSPECT', 'UNDER_NEGOTIATION:PROSPECT', 'SUBSCRIPTION_REQUESTED:PROSPECT',
      'SUBSCRIBED:ACTIVE', 'LIVE:ACTIVE', 'LOST:LOST', 'ON_HOLD:ON_HOLD', 'REJECTED:LOST',
    ]);
    expect(data.prospectStatuses.map((s: { code: string }) => s.code)).toEqual(['PROSPECT', 'ACTIVE', 'INACTIVE', 'ON_HOLD', 'LOST']);
    expect(data.targetPriorities).toEqual([{ code: 'HIGH', label: 'High' }, { code: 'MEDIUM', label: 'Medium' }, { code: 'LOW', label: 'Low' }]);
  });

  test('TENANTS-API-003 the metadata carries the active tier scheme', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.4.1', 'BRD 3.5.4.8') }, async ({ api }) => {
    const { data } = await (await api.get(META)).json();
    const { scheme } = await activeScheme(api);
    expect(data.tierScheme).toMatchObject({ version: scheme.version, ranges: scheme.ranges });
  });

  test('TENANTS-API-004 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.1') }, async ({ api }) => {
    const res = await api.get(META, { params: { page: 1 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-005 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.1') }, async ({ api }) => {
    const res = await api.get(META, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/tenants/tier-scheme', { tag: '@tenants' }, () => {
  test('TENANTS-API-006 the scheme covers every branch count from 1, without gaps or overlaps', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.4.8', 'BRD 2.8.32') }, async ({ api }) => {
    const { scheme, etag } = await activeScheme(api);
    expect(etag).toMatch(/^"ts1\..+"$/);
    const { ranges } = scheme;
    expect(ranges[0].minBranches).toBe(1);
    for (let i = 1; i < ranges.length; i++) expect(ranges[i].minBranches, ranges[i].code).toBe(ranges[i - 1].maxBranches + 1);
    expect(ranges.filter((r: { maxBranches: number | null }) => r.maxBranches === null)).toEqual([ranges.at(-1)]);
    expect(new Set(ranges.map((r: { code: string }) => r.code)).size).toBe(ranges.length);
  });

  test('TENANTS-API-007 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.8') }, async ({ api }) => {
    const res = await api.get(TIERS, { params: { version: 1 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-008 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.8') }, async ({ api }) => {
    const res = await api.get(TIERS, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PUT /api/v1/tenants/tier-scheme', { tag: '@tenants' }, () => {
  test('TENANTS-API-009 publishing the active scheme again, in any order, changes nothing', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9', 'BRD 2.8.32') }, async ({ api }) => {
    const { scheme, etag } = await activeScheme(api);
    const res = await publish(api, [...scheme.ranges].reverse(), etag);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual({ schemeId: scheme.schemeId, version: scheme.version });
    expect(res.headers()['etag']).toBe(etag);
    expect((await activeScheme(api)).scheme).toEqual(scheme);
  });

  test('TENANTS-API-010 a gap between two ranges is refused (409 / 4015)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const res = await publishInvalid(api, (r) => [{ ...r[0], minBranches: 1, maxBranches: 5 }, { ...r.at(-1), minBranches: 7, maxBranches: null }]);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4015');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-011 overlapping ranges are refused (409 / 4015)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const res = await publishInvalid(api, (r) => [{ ...r[0], minBranches: 1, maxBranches: 5 }, { ...r.at(-1), minBranches: 5, maxBranches: null }]);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4015');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-012 a scheme that does not start at 1 is refused (409 / 4015)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const res = await publishInvalid(api, (r) => [{ ...r[0], minBranches: 2 }, ...r.slice(1)]);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4015');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-013 a bounded last range is refused (409 / 4015)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const res = await publishInvalid(api, (r) => [...r.slice(0, -1), { ...r.at(-1), maxBranches: 1_000_000 }]);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4015');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-014 a repeated tier code is refused (409 / 4015)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const res = await publishInvalid(api, (r) => [{ ...r[0], code: r[1].code }, ...r.slice(1)]);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4015');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-015 no ranges at all is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const res = await publishInvalid(api, () => []);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-016 a lower-case tier code is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await publishInvalid(api, (r) => [{ ...r[0], code: 'tier_x' }, ...r.slice(1)]);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-017 a pricing field is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9', 'BRD 2.8.32') }, async ({ api }) => {
    const { scheme, etag } = await activeScheme(api);
    const res = await api.put(TIERS, { data: { ranges: scheme.ranges, price: 100 }, headers: { 'If-Match': etag, 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-018 a stale If-Match is refused even when nothing would change (412 / 4014)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9', 'BRD 2.8.32') }, async ({ api }) => {
    const { scheme } = await activeScheme(api);
    const res = await publish(api, scheme.ranges, STALE);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4014');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-019 a weak If-Match is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const { scheme, etag } = await activeScheme(api);
    const res = await publish(api, scheme.ranges, `W/${etag}`);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-020 a missing If-Match is refused (428 / 4013)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const { scheme } = await activeScheme(api);
    const res = await api.put(TIERS, { data: { ranges: scheme.ranges }, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4013');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-021 a missing Idempotency-Key is refused (428 / 4013)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const { scheme, etag } = await activeScheme(api);
    const res = await api.put(TIERS, { data: { ranges: scheme.ranges }, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4013');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-022 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.9') }, async ({ api }) => {
    const res = await api.put(TIERS, { data: { ranges: [{ code: 'TIER_1', name: 'Tier 1', minBranches: 1, maxBranches: null }] }, headers: { 'If-Match': STALE, 'Idempotency-Key': random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
