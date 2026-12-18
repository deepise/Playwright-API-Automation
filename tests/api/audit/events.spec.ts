/**
 * Audit trail: search and one event.
 * Sources: BRD 3.5.10.1, 3.5.10.2; flow 2.8.20.
 * Runs as: SuperAdmin. Read-only, but every successful read is itself audited.
 *
 * Search budget: 15 requests per user and minute. The tests run one after the other and share their searches; a second
 * run within a minute can answer 429 / 7009.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const EVENTS = '/api/v1/audit/events';
const EVENT = '/api/v1/audit/events/{auditEventId}';
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const search = (api: ApiClient, params: Record<string, string | number> = {}) => api.get(EVENTS, { params: { from: ago(7), to: new Date().toISOString(), ...params } });

interface Summary {
  auditEventId: string;
  occurredAt: string;
  eventType: string;
  result: string;
}

test.describe.configure({ mode: 'default' });

test.describe('GET /api/v1/audit/events', { tag: '@audit' }, () => {
  test('AUDIT-API-001 a search returns platform events, newest first, without addresses or changes', { tag: ['@positive', '@smoke', '@regression', '@security'], annotation: requirement('BRD 3.5.10.1', 'BRD 2.8.20') }, async ({ api }) => {
    const res = await search(api, { limit: 50 });
    await expect(res).toHaveStatus(200);
    const { data, meta } = await res.json();
    expect(meta.searchScope.type).toBe('PLATFORM');
    expect(data.length).toBeGreaterThan(0);
    const times: string[] = data.map((e: Summary) => new Date(e.occurredAt).toISOString());
    expect(times).toEqual([...times].sort().reverse());
    for (const e of data) for (const field of ['network', 'changes', 'metadata']) expect(e).not.toHaveProperty(field);
    expect(JSON.stringify(data)).not.toMatch(/"(email|ipAddress|ipHash)"/);
  });

  test('AUDIT-API-002 event type and result filters keep matching events only', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.10.1', 'BRD 2.8.20') }, async ({ api }) => {
    const res = await search(api, { eventType: 'AUDIT_SEARCH_PERFORMED', result: 'SUCCESS', sortDirection: 'ASC' });
    await expect(res).toHaveStatus(200);
    for (const e of (await res.json()).data as Summary[]) expect(e).toMatchObject({ eventType: 'AUDIT_SEARCH_PERFORMED', result: 'SUCCESS' });
  });

  test('AUDIT-API-003 an explicit search of all tenants says so in its scope', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await search(api, { tenantScope: 'ALL', limit: 1 });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).meta.searchScope.type).toBe('ALL_TENANTS');
  });

  test('AUDIT-API-004 a range over 365 days is refused (400 / 7005)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await search(api, { from: ago(367) });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('7005');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-005 a page beyond 10,000 rows is refused (400 / 7005)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await search(api, { page: 101, limit: 100 });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('7005');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-006 a range older than five years is refused (422 / 7007)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await search(api, { from: ago(6 * 365), to: ago(6 * 365 - 1) });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('7007');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-007 from after to is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await search(api, { from: ago(1), to: ago(2) });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-008 the range is required (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await api.get(EVENTS);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-009 a resource id without its type is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await search(api, { resourceId: random.uuid() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-010 a tenant together with all tenants is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await search(api, { tenantScope: 'ALL', tenantId: random.uuid() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-011 an unknown parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await search(api, { branchId: random.uuid() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-012 without a token the search is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.10.1') }, async ({ api }) => {
    const res = await api.get(EVENTS, { params: { from: ago(1), to: ago(0) }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/audit/events/{auditEventId}', { tag: '@audit' }, () => {
  test('AUDIT-API-013 one event opens with the facts of its search row', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.10.2', 'BRD 2.8.20') }, async ({ api }) => {
    const list = await search(api, { limit: 1 });
    await expect(list).toHaveStatus(200);
    const row = (await list.json()).data[0] as Summary;
    const res = await api.get(EVENT, { pathParams: { auditEventId: row.auditEventId } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ auditEventId: row.auditEventId, eventType: row.eventType, occurredAt: row.occurredAt, result: row.result });
    expect(typeof data.sensitiveDataRevealed).toBe('boolean');
  });

  test('AUDIT-API-014 an unknown event is not found (404 / 7001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.2') }, async ({ api }) => {
    const res = await api.get(EVENT, { pathParams: { auditEventId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('7001');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-015 an id over 255 characters is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.10.2') }, async ({ api }) => {
    const res = await api.get(EVENT, { pathParams: { auditEventId: 'a'.repeat(256) } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUDIT-API-016 without a token an event is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.10.2') }, async ({ api }) => {
    const res = await api.get(EVENT, { pathParams: { auditEventId: random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
