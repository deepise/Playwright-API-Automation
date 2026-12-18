/**
 * Approval requests: list and summary, and the refusals that need no request.
 * Sources: BRD 3.5.12.1 to 3.5.12.7; flow 2.8.23. Decisions on a real request: decisions.spec.ts.
 * Runs as: SuperAdmin (oversight, and input checks where the role does not matter); the summary also as the Sales Head.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const APPROVALS = '/api/v1/approvals';
const APPROVAL = '/api/v1/approvals/{approvalRequestId}';
const SUMMARY = '/api/v1/approvals/summary';
const APPROVE = '/api/v1/approvals/{approvalRequestId}/approve';
const REJECT = '/api/v1/approvals/{approvalRequestId}/reject';
const REASSIGN = '/api/v1/approvals/{approvalRequestId}/reassign';
const BULK = '/api/v1/approvals/bulk-approve';
/** Well-formed, but the version of no request. */
const VERSION = `ap1.${'A'.repeat(43)}`;

const headers = (version = VERSION) => ({ 'X-Approval-Version': version, 'Idempotency-Key': random.uuid() });
const approve = (api: ApiClient, approvalRequestId: string, data: unknown = {}) => api.post(APPROVE, { pathParams: { approvalRequestId }, data, headers: headers() });
const reject = (api: ApiClient, approvalRequestId: string, data: unknown = { reasonCode: 'OTHER', reviewNote: 'QA' }) => api.post(REJECT, { pathParams: { approvalRequestId }, data, headers: headers() });
const reassign = (api: ApiClient, approvalRequestId: string, data: unknown = { reasonCode: 'HIERARCHY_CHANGED' }) => api.post(REASSIGN, { pathParams: { approvalRequestId }, data, headers: headers() });
const bulk = (api: ApiClient, data: unknown) => api.post(BULK, { data, headers: { 'Idempotency-Key': random.uuid() } });

test.describe('GET /api/v1/approvals', { tag: '@approvals' }, () => {
  test('APPROVALS-API-001 the default list holds pending prospect reviews only', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
    const res = await api.get(APPROVALS);
    await expect(res).toHaveStatus(200);
    for (const item of (await res.json()).data.items) expect(item).toMatchObject({ status: 'PENDING', requestType: 'PROSPECT_CREATE' });
  });

  test('APPROVALS-API-002 oversight returns the status, type and order that were asked for', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
    for (const [status, requestType, sortDirection] of [['APPROVED', 'PROSPECT_CREATE', 'ASC'], ['REJECTED', 'PROSPECT_CREATE', 'DESC'], ['PENDING', 'TARGET_REASSIGNMENT', 'ASC']] as const) {
      const res = await api.get(APPROVALS, { params: { context: 'OVERSIGHT', status, requestType, sortDirection, limit: 50 } });
      await expect(res).toHaveStatus(200);
      const { items } = (await res.json()).data;
      for (const item of items) expect(item).toMatchObject({ status, requestType });
      const times: string[] = items.map((i: { submittedAt: string }) => i.submittedAt);
      const sorted = [...times].sort();
      expect(times).toEqual(sortDirection === 'ASC' ? sorted : sorted.reverse());
    }
  });

  test('APPROVALS-API-003 a submitter or a search that matches nothing is an empty page', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
    for (const params of [{ submitterUserId: random.uuid() }, { search: `QA${random.string(20)}` }]) {
      const res = await api.get(APPROVALS, { params: { context: 'OVERSIGHT', ...params } });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data.items).toEqual([]);
    }
  });

  test('APPROVALS-API-004 reassignment requests take neither a search nor a lead rating (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
    for (const params of [{ search: 'QA' }, { leadRating: 'HOT' }]) {
      const res = await api.get(APPROVALS, { params: { context: 'OVERSIGHT', requestType: 'TARGET_REASSIGNMENT', ...params } });
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    }
  });

  test('APPROVALS-API-005 without a token the list is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
    const res = await api.get(APPROVALS, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-006 an unknown context is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
    const res = await api.get(APPROVALS, { params: { context: 'ALL' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-007 an unknown status is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
    const res = await api.get(APPROVALS, { params: { status: 'OPEN' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-008 a limit over 100 is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
    const res = await api.get(APPROVALS, { params: { limit: 101 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-009 an approver filter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
    const res = await api.get(APPROVALS, { params: { approverId: random.uuid() } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/approvals/summary', { tag: '@approvals' }, () => {
  test('APPROVALS-API-010 managers\' and executives\' requests make up what is waiting', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.12.7', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await api.get(SUMMARY);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.fromManagers + data.fromExecutives).toBeLessThanOrEqual(data.waiting);
    expect(data.hotLeads).toBeLessThanOrEqual(data.waiting);
    expect(data.evaluatedAt).toBeTruthy();
  });

  test.describe('as the Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('APPROVALS-API-057 the Sales Head sees the same figures as the Super Admin', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.12.7') }, async ({ api, as }) => {
      const figures = async (client: ApiClient) => {
        const res = await client.get(SUMMARY);
        await expect(res).toHaveStatus(200);
        const { waiting, fromManagers, fromExecutives, hotLeads } = (await res.json()).data;
        return { waiting, fromManagers, fromExecutives, hotLeads };
      };
      const admin = as('super-admin');
      // Other tests submit at the same time: read both back to back until no submission falls in between.
      await expect
        .poll(async () => { const [head, sa] = [await figures(api), await figures(admin)]; return JSON.stringify(head) === JSON.stringify(sa); }, { message: 'same figures for both', timeout: 30_000 })
        .toBe(true);
    });

  });

  test('APPROVALS-API-011 without a token the summary is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.12.7') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-012 a query parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.7') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { status: 'PENDING' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/approvals/{approvalRequestId}', { tag: '@approvals' }, () => {
  test('APPROVALS-API-013 without a token a request is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.12.2') }, async ({ api }) => {
    const res = await api.get(APPROVAL, { pathParams: { approvalRequestId: random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-014 an unknown request is not found (404 / 5001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.2') }, async ({ api }) => {
    const res = await api.get(APPROVAL, { pathParams: { approvalRequestId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('5001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-015 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.2') }, async ({ api }) => {
    const res = await api.get(APPROVAL, { pathParams: { approvalRequestId: 'abc' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-016 a query parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.2') }, async ({ api }) => {
    const res = await api.get(APPROVAL, { pathParams: { approvalRequestId: random.uuid() }, params: { x: '1' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/approvals/{approvalRequestId}/approve', { tag: '@approvals' }, () => {
  test('APPROVALS-API-017 without a token nothing is approved (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
    const res = await api.post(APPROVE, { pathParams: { approvalRequestId: random.uuid() }, data: {}, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-018 an unknown request is not found (404 / 5001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
    const res = await approve(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('5001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-019 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
    const res = await approve(api, 'abc');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-020 a note over 500 characters is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
    const res = await approve(api, random.uuid(), { reviewNote: 'Q'.repeat(501) });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-021 an unknown field is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
    const res = await approve(api, random.uuid(), { approved: true });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/approvals/{approvalRequestId}/reject', { tag: '@approvals' }, () => {
  test('APPROVALS-API-022 without a token nothing is rejected (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.12.4') }, async ({ api }) => {
    const res = await api.post(REJECT, { pathParams: { approvalRequestId: random.uuid() }, data: {}, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-023 an unknown request is not found (404 / 5001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.4') }, async ({ api }) => {
    const res = await reject(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('5001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-024 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.4') }, async ({ api }) => {
    const res = await reject(api, 'abc');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-025 a reason and a note of 1 to 500 characters are required (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.4') }, async ({ api }) => {
    for (const data of [{ reviewNote: 'QA' }, { reasonCode: 'OTHER' }, { reasonCode: 'OTHER', reviewNote: '  ' }, { reasonCode: 'OTHER', reviewNote: 'Q'.repeat(501) }, { reasonCode: 'QA', reviewNote: 'QA' }]) {
      const res = await reject(api, random.uuid(), data);
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    }
  });
});

test.describe('POST /api/v1/approvals/{approvalRequestId}/reassign', { tag: '@approvals' }, () => {
  test('APPROVALS-API-026 without a token nothing is reassigned (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.12.5') }, async ({ api }) => {
    const res = await api.post(REASSIGN, { pathParams: { approvalRequestId: random.uuid() }, data: {}, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-027 an unknown request is not found (404 / 5001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.5') }, async ({ api }) => {
    const res = await reassign(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('5001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-028 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.5') }, async ({ api }) => {
    const res = await reassign(api, 'abc');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-029 an unknown reason and a named reviewer are refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.5') }, async ({ api }) => {
    for (const data of [{}, { reasonCode: 'QA' }, { reasonCode: 'HIERARCHY_CHANGED', approverUserId: random.uuid() }]) {
      const res = await reassign(api, random.uuid(), data);
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    }
  });
});

test.describe('POST /api/v1/approvals/bulk-approve', { tag: '@approvals' }, () => {
  test('APPROVALS-API-030 an unknown request is skipped with its own code, not refused', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.12.6') }, async ({ api }) => {
    const approvalRequestId = random.uuid();
    const res = await bulk(api, { items: [{ approvalRequestId, approvalVersion: VERSION }] });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.approved).toEqual([]);
    expect(data.skipped).toHaveLength(1);
    expect(data.skipped[0].approvalRequestId).toBe(approvalRequestId);
    expect(String(data.skipped[0].appCode)).toBe('5001');
  });

  test('APPROVALS-API-031 an empty, repeated, too long or malformed list is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.6') }, async ({ api }) => {
    const item = { approvalRequestId: random.uuid(), approvalVersion: VERSION };
    const bad: Record<string, unknown> = {
      'no items': { items: [] },
      'repeated request': { items: [item, item] },
      'over 50 items': { items: Array.from({ length: 51 }, () => ({ ...item, approvalRequestId: random.uuid() })) },
      'malformed version': { items: [{ ...item, approvalVersion: 'abc' }] },
      'note over 500 characters': { items: [item], reviewNote: 'Q'.repeat(501) },
      'unknown field': { items: [item], all: true },
    };
    for (const [name, data] of Object.entries(bad)) {
      await test.step(name, async () => {
        const res = await bulk(api, data);
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      });
    }
  });

  test('APPROVALS-API-032 the Idempotency-Key is required (428 / 5010)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.6') }, async ({ api }) => {
    const res = await api.post(BULK, { data: { items: [{ approvalRequestId: random.uuid(), approvalVersion: VERSION }] } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('5010');
    await expect(res).toNotLeak();
  });

  test('APPROVALS-API-033 without a token nothing is approved (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.12.6') }, async ({ api }) => {
    const res = await api.post(BULK, { data: { items: [] }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
