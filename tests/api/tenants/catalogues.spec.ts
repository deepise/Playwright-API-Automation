/**
 * Reference data catalogues: bank types, core banking solutions and lead sources.
 * Sources: BRD 3.5.4.2 to 3.5.4.7; flow 2.8.32.
 * Runs as: SuperAdmin (writes need step-up MFA).
 *
 * Entries cannot be deleted: every entry created here ends INACTIVE, so no form offers it.
 * Tests share one bank type where they can (20 writes per user, route and minute) and set the state they need.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const LIST = '/api/v1/tenants/catalogues/{catalogue}';
const ENTRY = '/api/v1/tenants/catalogues/{catalogue}/{entryId}';
const ACTIVATE = '/api/v1/tenants/catalogues/{catalogue}/{entryId}/activate';
const DEACTIVATE = '/api/v1/tenants/catalogues/{catalogue}/{entryId}/deactivate';
/** A well-formed strong ETag that no entry has. */
const STALE = `"mc1.${'A'.repeat(43)}"`;
const TYPES = 'bank-types';

const body = () => ({ code: `QA_${random.string(10).toUpperCase()}`, name: `QA ${random.string(8)}`, description: 'Created by an automated API test', sortOrder: 99_000 });

const created: { catalogue: string; entryId: string }[] = [];
let shared = { entryId: '', code: '' };

async function create(api: ApiClient, catalogue: string, data: unknown, key: string = random.uuid()) {
  const res = await api.post(LIST, { pathParams: { catalogue }, data, headers: { 'Idempotency-Key': key } });
  if (res.status() === 201) created.push({ catalogue, entryId: (await res.json()).data.entryId });
  return res;
}

async function current(api: ApiClient, entryId: string, catalogue = TYPES) {
  const res = await api.get(ENTRY, { pathParams: { catalogue, entryId } });
  await expect(res).toHaveStatus(200);
  return { entry: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}

const both = (etag: string) => ({ 'If-Match': etag, 'Idempotency-Key': random.uuid() });
const path = (entryId: string, catalogue = TYPES) => ({ catalogue, entryId });

test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ api }) => {
  const data = body();
  const res = await create(api, TYPES, data);
  await expect(res).toHaveStatus(201);
  shared = { entryId: (await res.json()).data.entryId, code: data.code };
});

test.afterAll(async ({ api }) => {
  for (const pathParams of created.splice(0)) {
    const read = await api.get(ENTRY, { pathParams });
    await api.post(DEACTIVATE, { pathParams, data: {}, headers: both(read.headers()['etag'] ?? '') });
  }
});

test.describe('GET /api/v1/tenants/catalogues/{catalogue}', { tag: '@tenants' }, () => {
  test('TENANTS-API-023 lists ACTIVE entries by default, ordered by sortOrder', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.4.2', 'BRD 2.8.32') }, async ({ api }) => {
    for (const catalogue of ['bank-types', 'core-banking-solutions', 'lead-sources']) {
      const res = await api.get(LIST, { pathParams: { catalogue }, params: { limit: 100 } });
      await expect(res).toHaveStatus(200);
      const { data, meta } = await res.json();
      expect(meta, catalogue).toMatchObject({ page: 1, limit: 100 });
      expect(data.items.length, catalogue).toBeGreaterThan(0);
      for (const entry of data.items) expect(entry.status, catalogue).toBe('ACTIVE');
      const orders = data.items.map((e: { sortOrder: number }) => e.sortOrder);
      expect(orders, catalogue).toEqual([...orders].sort((a, b) => a - b));
    }
  });

  test('TENANTS-API-024 search finds an entry by its code, case-insensitively', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.4.2', 'BRD 2.8.32') }, async ({ api }) => {
    const { entry } = await current(api, shared.entryId);
    const res = await api.get(LIST, { pathParams: { catalogue: TYPES }, params: { search: shared.code, status: entry.status } });
    await expect(res).toHaveStatus(200);
    const { data, meta } = await res.json();
    expect(data.items).toEqual([entry]);
    expect(meta.total).toBe(1);
  });

  test('TENANTS-API-025 search is literal: a wildcard matches nothing', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.4.2') }, async ({ api }) => {
    const res = await api.get(LIST, { pathParams: { catalogue: TYPES }, params: { search: `QA%${random.string(6)}` } });
    await expect(res).toHaveStatus(200);
    expect(await res.json()).toMatchObject({ data: { items: [] }, meta: { total: 0 } });
  });

  test('TENANTS-API-026 an unknown catalogue is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.2', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await api.get(LIST, { pathParams: { catalogue: 'states' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-027 an unknown status is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.2') }, async ({ api }) => {
    const res = await api.get(LIST, { pathParams: { catalogue: TYPES }, params: { status: 'ALL' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-028 a limit over 100 is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.2', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await api.get(LIST, { pathParams: { catalogue: TYPES }, params: { limit: 101 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-029 a search over 100 characters is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 2.8.32') }, async ({ api }) => {
    const res = await api.get(LIST, { pathParams: { catalogue: TYPES }, params: { search: 'x'.repeat(101) } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-030 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.2') }, async ({ api }) => {
    const res = await api.get(LIST, { pathParams: { catalogue: TYPES }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/tenants/catalogues/{catalogue}/{entryId}', { tag: '@tenants' }, () => {
  test('TENANTS-API-031 returns the entry with its strong ETag', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.4.3', 'BRD 2.8.32') }, async ({ api }) => {
    const { entry, etag } = await current(api, shared.entryId);
    expect(entry).toMatchObject({ entryId: shared.entryId, code: shared.code });
    expect(etag).toMatch(/^"mc1\..+"$/);
  });

  test('TENANTS-API-032 another catalogue\'s entry is not found (404 / 4010)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.3', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await api.get(ENTRY, { pathParams: path(shared.entryId, 'lead-sources') });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4010');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-033 an unknown entry is not found (404 / 4010)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.3') }, async ({ api }) => {
    const res = await api.get(ENTRY, { pathParams: path(random.uuid()) });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4010');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-034 an entry id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.3') }, async ({ api }) => {
    const res = await api.get(ENTRY, { pathParams: path('not-a-uuid') });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-035 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.3', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await api.get(ENTRY, { pathParams: path(shared.entryId), params: { status: 'ACTIVE' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-036 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.3') }, async ({ api }) => {
    const res = await api.get(ENTRY, { pathParams: path(shared.entryId), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/catalogues/{catalogue}', { tag: '@tenants' }, () => {
  test('TENANTS-API-037 creates an ACTIVE core banking solution, with sortOrder 0 and no description by default', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.4', 'BRD 2.8.32') }, async ({ api }) => {
    const { code, name } = body();
    const res = await create(api, 'core-banking-solutions', { code, name });
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ code, name, description: null, sortOrder: 0, status: 'ACTIVE' });
    expect(res.headers()['etag']).toBe((await current(api, data.entryId, 'core-banking-solutions')).etag);
  });

  test('TENANTS-API-038 a new lead source is offered by the prospect metadata', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.4', 'BRD 3.5.4.1') }, async ({ api }) => {
    const data = body();
    const res = await create(api, 'lead-sources', data);
    await expect(res).toHaveStatus(201);
    const { entryId } = (await res.json()).data;
    const meta = await api.get('/api/v1/tenants/prospect-metadata');
    await expect(meta).toHaveStatus(200);
    expect((await meta.json()).data.leadSources).toContainEqual(expect.objectContaining({ id: entryId, code: data.code, name: data.name }));
  });

  test('TENANTS-API-039 an exact replay returns the original entry, another body under the key is refused (409 / 4018)', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.4', 'BRD 2.8.32') }, async ({ api }) => {
    const key = random.uuid();
    const data = body();
    const first = await create(api, TYPES, data, key);
    await expect(first).toHaveStatus(201);
    const replay = await api.post(LIST, { pathParams: { catalogue: TYPES }, data, headers: { 'Idempotency-Key': key } });
    await expect(replay).toHaveStatus(201);
    expect((await replay.json()).data).toEqual((await first.json()).data);
    expect(replay.headers()['etag']).toBe(first.headers()['etag']);
    const other = await create(api, TYPES, { ...data, name: `${data.name} 2` }, key);
    await expect(other).toHaveStatus(409);
    await expect(other).toHaveAppCode('4018');
    await expect(other).toNotLeak();
  });

  test('TENANTS-API-040 a code the catalogue already has is refused (409 / 4011)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.4', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await create(api, TYPES, { ...body(), code: shared.code });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4011');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-041 a lower-case code is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 2.8.32') }, async ({ api }) => {
    const res = await create(api, TYPES, { ...body(), code: `qa_${random.string(6).toLowerCase()}` });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-042 a one-character code is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 2.8.32') }, async ({ api }) => {
    const res = await create(api, TYPES, { ...body(), code: 'Q' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-043 a name over 150 characters is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 2.8.32') }, async ({ api }) => {
    const res = await create(api, TYPES, { ...body(), name: `QA ${'x'.repeat(148)}` });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-044 a sortOrder over 100000 is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 2.8.32') }, async ({ api }) => {
    const res = await create(api, TYPES, { ...body(), sortOrder: 100_001 });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-045 a missing name is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.4') }, async ({ api }) => {
    const res = await create(api, TYPES, { code: body().code });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-046 the server-owned status is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.4') }, async ({ api }) => {
    const res = await create(api, TYPES, { ...body(), status: 'INACTIVE' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-047 an unknown catalogue is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.4') }, async ({ api }) => {
    const res = await create(api, 'states', body());
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-048 a missing Idempotency-Key is refused (428 / 4013)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.4') }, async ({ api }) => {
    const res = await api.post(LIST, { pathParams: { catalogue: TYPES }, data: body() });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4013');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-049 a malformed Idempotency-Key is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.4') }, async ({ api }) => {
    const res = await create(api, TYPES, body(), 'not allowed!');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-050 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.4') }, async ({ api }) => {
    const res = await api.post(LIST, { pathParams: { catalogue: TYPES }, data: body(), headers: { 'Idempotency-Key': random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/tenants/catalogues/{catalogue}/{entryId}', { tag: '@tenants' }, () => {
  test('TENANTS-API-051 edits the name and clears the description; the code stays and the ETag moves', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.5', 'BRD 2.8.32') }, async ({ api }) => {
    const { etag } = await current(api, shared.entryId);
    const name = `QA ${random.string(8)}`;
    const res = await api.patch(ENTRY, { pathParams: path(shared.entryId), data: { name, description: null }, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ code: shared.code, name, description: null });
    expect(res.headers()['etag']).not.toBe(etag);
    expect((await current(api, shared.entryId)).etag).toBe(res.headers()['etag']);
  });

  test('TENANTS-API-052 the same values change nothing and keep the ETag', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.5') }, async ({ api }) => {
    const { entry, etag } = await current(api, shared.entryId);
    const res = await api.patch(ENTRY, { pathParams: path(shared.entryId), data: { name: entry.name }, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(200);
    expect(res.headers()['etag']).toBe(etag);
  });

  test('TENANTS-API-053 an empty body is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.5', 'BRD 2.8.32') }, async ({ api }) => {
    const { etag } = await current(api, shared.entryId);
    const res = await api.patch(ENTRY, { pathParams: path(shared.entryId), data: {}, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-054 a null name is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.5', 'BRD 2.8.32') }, async ({ api }) => {
    const { etag } = await current(api, shared.entryId);
    const res = await api.patch(ENTRY, { pathParams: path(shared.entryId), data: { name: null }, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-055 the code cannot be changed (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.5', 'BRD 2.8.32') }, async ({ api }) => {
    const { etag } = await current(api, shared.entryId);
    const res = await api.patch(ENTRY, { pathParams: path(shared.entryId), data: { code: body().code }, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-056 a stale If-Match is refused even when nothing would change (412 / 4014)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.5') }, async ({ api }) => {
    const { entry } = await current(api, shared.entryId);
    const res = await api.patch(ENTRY, { pathParams: path(shared.entryId), data: { name: entry.name }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4014');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-057 a missing If-Match is refused (428 / 4013)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.5') }, async ({ api }) => {
    const res = await api.patch(ENTRY, { pathParams: path(shared.entryId), data: { sortOrder: 99_001 } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4013');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-058 a wildcard If-Match is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.5') }, async ({ api }) => {
    const res = await api.patch(ENTRY, { pathParams: path(shared.entryId), data: { sortOrder: 99_001 }, headers: { 'If-Match': '*' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-059 an unknown entry is not found (404 / 4010)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.5') }, async ({ api }) => {
    const res = await api.patch(ENTRY, { pathParams: path(random.uuid()), data: { sortOrder: 99_001 }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4010');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-060 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.5') }, async ({ api }) => {
    const res = await api.patch(ENTRY, { pathParams: path(shared.entryId), data: { sortOrder: 99_001 }, headers: { 'If-Match': STALE }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/catalogues/{catalogue}/{entryId}/deactivate', { tag: '@tenants' }, () => {
  test('TENANTS-API-061 a deactivated entry leaves the default list but stays readable', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.7', 'BRD 2.8.32') }, async ({ api }) => {
    const { etag } = await current(api, shared.entryId);
    const res = await api.post(DEACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(etag) });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual({ entryId: shared.entryId, status: 'INACTIVE' });
    const { entry } = await current(api, shared.entryId);
    expect(entry.status).toBe('INACTIVE');
    const active = await api.get(LIST, { pathParams: { catalogue: TYPES }, params: { search: shared.code } });
    expect((await active.json()).data.items).toEqual([]);
    const inactive = await api.get(LIST, { pathParams: { catalogue: TYPES }, params: { search: shared.code, status: 'INACTIVE' } });
    expect((await inactive.json()).data.items).toEqual([entry]);
  });

  test('TENANTS-API-062 deactivating an INACTIVE entry changes nothing', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.7', 'BRD 2.8.32') }, async ({ api }) => {
    const first = await current(api, shared.entryId);
    const off = await api.post(DEACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(first.etag) });
    await expect(off).toHaveStatus(200);
    const etag = off.headers()['etag'] ?? '';
    const again = await api.post(DEACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(etag) });
    await expect(again).toHaveStatus(200);
    expect((await again.json()).data.status).toBe('INACTIVE');
    expect(again.headers()['etag']).toBe(etag);
  });

  test('TENANTS-API-063 a stale If-Match is refused (412 / 4014)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.7', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(STALE) });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4014');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-064 a missing If-Match is refused (428 / 4013)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.7') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4013');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-065 a missing Idempotency-Key is refused (428 / 4013)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.7') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4013');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-066 a body property is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.7', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: path(shared.entryId), data: { reason: 'QA' }, headers: both(STALE) });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-067 an unknown entry is not found (404 / 4010)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.7') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: path(random.uuid()), data: {}, headers: both(STALE) });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4010');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-068 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.7') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(STALE), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/catalogues/{catalogue}/{entryId}/activate', { tag: '@tenants' }, () => {
  test('TENANTS-API-069 an INACTIVE entry becomes selectable again', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.6', 'BRD 2.8.32') }, async ({ api }) => {
    const first = await current(api, shared.entryId);
    const off = await api.post(DEACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(first.etag) });
    await expect(off).toHaveStatus(200);
    const res = await api.post(ACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(off.headers()['etag'] ?? '') });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual({ entryId: shared.entryId, status: 'ACTIVE' });
    expect(await current(api, shared.entryId)).toMatchObject({ entry: { status: 'ACTIVE' }, etag: res.headers()['etag'] });
  });

  test('TENANTS-API-070 activating an ACTIVE entry changes nothing', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.6', 'BRD 2.8.32') }, async ({ api }) => {
    const first = await current(api, shared.entryId);
    const on = await api.post(ACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(first.etag) });
    await expect(on).toHaveStatus(200);
    const etag = on.headers()['etag'] ?? '';
    const again = await api.post(ACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(etag) });
    await expect(again).toHaveStatus(200);
    expect(again.headers()['etag']).toBe(etag);
  });

  test('TENANTS-API-071 a stale If-Match is refused (412 / 4014)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.6', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(STALE) });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4014');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-072 a missing If-Match is refused (428 / 4013)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.6') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4013');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-073 a missing Idempotency-Key is refused (428 / 4013)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.6') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4013');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-074 a body property is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.6', 'BRD 2.8.32') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { pathParams: path(shared.entryId), data: { status: 'ACTIVE' }, headers: both(STALE) });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-075 an unknown entry is not found (404 / 4010)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.6') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { pathParams: path(random.uuid()), data: {}, headers: both(STALE) });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4010');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-076 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.6') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { pathParams: path(shared.entryId), data: {}, headers: both(STALE), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
