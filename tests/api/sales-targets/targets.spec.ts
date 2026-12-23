/**
 * My Page targets: list, summary, options, details, assign, stage changes and reopen.
 * Sources: BRD 3.5.11.12 to 3.5.11.19, 2.8.7; flow 2.8.24.
 * Runs as the BRD's actors:
 *   - the SuperAdmin assigns (it may assign to anyone) and runs the input checks, where the role does not matter;
 *   - the Sales Executive, as the assignee, works their own target: stage changes and reopen (BRD 3.5.11.18/19);
 *   - the Sales Manager and the Sales Head assign within their own downline (last describe). That downline is built
 *     there: the SuperAdmin invites an Executive under the Sales Manager and a Manager under the Sales Head (BRD 2.8.7).
 * The hooks set up and clean up as the SuperAdmin.
 *
 * A target cannot be deleted: every one is moved to Lost and its QA prospect archived.
 * The write budget is 20 requests per user, route and minute, so the tests of this file run one after the other.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { deactivateUser, newSalesUser } from '../../../config/apps/banking/test-users';
import { prospectReviewer, roleOf, userIdOf } from '../../../config/apps/banking/routing';

const SUMMARY = '/api/v1/sales/targets/summary';
const REOPEN = '/api/v1/sales/targets/{targetId}/reopen';
const STALE = `"tg1.${'A'.repeat(43)}"`;
const META = '/api/v1/tenants/prospect-metadata';
const PROSPECTS = '/api/v1/sales/prospects';
const PROSPECT = '/api/v1/sales/prospects/{prospectId}';
const ARCHIVE = '/api/v1/sales/prospects/{prospectId}/archive';

interface Bank {
  prospectId: string;
  tenantId: string;
  tenantCode: string;
}

/** A complete Create Prospect body for a new QA bank, with reference ids from the metadata read. */
async function prospectBody(api: ApiClient) {
  const res = await api.get(META);
  await expect(res).toHaveStatus(200);
  const { data } = await res.json();
  return {
    bank: { name: `QA Bank ${random.string(8)}`, bankTypeId: data.bankTypes[0].id, registrationNumber: `QA_${random.string(12).toUpperCase()}`, headOfficeLocation: 'QA Head Office', website: null },
    address: { streetAddress: '1 QA Street', stateId: data.states[0].id, city: 'QA City', district: 'QA District', pinCode: '411001' },
    organisation: { branchCount: 2, employeeCount: 10, coreBankingSolutionId: data.coreBankingSolutions[0].id, existingMisSolution: null },
    primaryContact: { name: 'QA Contact', designation: 'QA Manager', email: random.email(), countryCode: '+91', mobileNumber: `98${random.digits(8)}`, officePhone: null },
    sales: { leadSourceId: data.leadSources[0].id, leadRating: 'WARM', notes: null },
  };
}

/** Creates a bank as a Super Admin: ACCEPTED at once, still a PROSPECT. */
async function newProspect(api: ApiClient): Promise<Bank> {
  const res = await api.post(PROSPECTS, { data: await prospectBody(api), headers: { 'Idempotency-Key': random.uuid() } });
  await expect(res).toHaveStatus(201);
  const { prospectId, tenantId, tenantCode } = (await res.json()).data;
  return { prospectId, tenantId, tenantCode };
}

/** Clean-up: a prospect cannot be deleted, so it is archived. */
async function archiveProspect(api: ApiClient, prospectId: string) {
  const read = await api.get(PROSPECT, { pathParams: { prospectId } });
  await api.post(ARCHIVE, { pathParams: { prospectId }, data: { reasonNote: 'QA clean-up' }, headers: { 'If-Match': read.headers()['etag'] ?? '', 'Idempotency-Key': random.uuid() } });
}
const ASSIGNEES = '/api/v1/sales/targets/eligible-assignees';
const PERIODS = '/api/v1/sales/targets/periods';
const TARGETS = '/api/v1/sales/targets';
const TARGET = '/api/v1/sales/targets/{targetId}';
const STAGE = '/api/v1/sales/targets/{targetId}/stage';

/** Gives a prospect an open target, at stage NEW, for the first eligible person (or the one named). */
async function newTarget(api: ApiClient, prospectId: string, assigneeUserId?: string): Promise<string> {
  const people = await api.get(ASSIGNEES, { params: { limit: 100 } });
  await expect(people).toHaveStatus(200);
  const periods = await api.get(PERIODS, { params: { type: 'QUARTERLY' } });
  await expect(periods).toHaveStatus(200);
  const assignee = assigneeUserId ?? (await people.json()).data.items[0]?.userId;
  expect(assignee, 'the environment needs an eligible Sales user to assign a target to').toBeTruthy();
  const res = await api.post(TARGETS, {
    data: { name: `QA Target ${random.string(6)}`, periodType: 'QUARTERLY', periodLabel: (await periods.json()).data.periods.at(-1).periodLabel, priority: 'MEDIUM', assigneeUserId: assignee, prospectIds: [prospectId] },
    headers: { 'Idempotency-Key': random.uuid() },
  });
  await expect(res).toHaveStatus(201);
  return (await res.json()).data.items[0].targetId;
}

async function targetEtag(api: ApiClient, targetId: string): Promise<string> {
  const res = await api.get(TARGET, { pathParams: { targetId } });
  await expect(res).toHaveStatus(200);
  return res.headers()['etag'] ?? '';
}

async function moveStage(api: ApiClient, targetId: string, toStage: string, reason?: string) {
  const res = await api.post(STAGE, { pathParams: { targetId }, data: reason ? { toStage, reason } : { toStage }, headers: { 'If-Match': await targetEtag(api, targetId) } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}

test.describe.configure({ mode: 'default' });

const banks: Bank[] = [];
const targets: string[] = [];

async function prospect(api: ApiClient): Promise<Bank> {
  const bank = await newProspect(api);
  banks.push(bank);
  return bank;
}
/** A complete Assign Target body in the current quarter, for the person named or the caller's first option. */
async function targetBody(api: ApiClient, prospectIds: string[], assigneeUserId?: string) {
  const people = await api.get(ASSIGNEES);
  await expect(people).toHaveStatus(200);
  const periods = await api.get(PERIODS, { params: { type: 'QUARTERLY' } });
  await expect(periods).toHaveStatus(200);
  return { name: `QA Target ${random.string(6)}`, periodType: 'QUARTERLY', periodLabel: (await periods.json()).data.periods[0].periodLabel, priority: 'MEDIUM', assigneeUserId: assigneeUserId ?? (await people.json()).data.items[0].userId, prospectIds };
}
const assign = (api: ApiClient, data: unknown, key = random.uuid()) => api.post(TARGETS, { data, headers: { 'Idempotency-Key': key } });
/** A new QA prospect with an open target at New, assigned by `api` to the person named (or its first option). */
async function openTarget(api: ApiClient, assigneeUserId?: string) {
  const bank = await prospect(api);
  const body = await targetBody(api, [bank.prospectId], assigneeUserId);
  const res = await assign(api, body);
  await expect(res).toHaveStatus(201);
  const targetId = (await res.json()).data.items[0].targetId as string;
  targets.push(targetId);
  return { bank, body, targetId };
}
async function details(api: ApiClient, targetId: string) {
  const res = await api.get(TARGET, { pathParams: { targetId } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}
const change = (api: ApiClient, targetId: string, etag: string, data: unknown) => api.post(STAGE, { pathParams: { targetId }, data, headers: { 'If-Match': etag } });
const reopen = (api: ApiClient, targetId: string, etag: string, data: unknown = {}) => api.post(REOPEN, { pathParams: { targetId }, data, headers: { 'If-Match': etag } });

/** Read-only fixtures: a target that stays open at New, one that stays Lost, a prospect without a target and an archived one. */
let open: Awaited<ReturnType<typeof openTarget>>;
let lost: Awaited<ReturnType<typeof openTarget>>;
let free: Bank;
let archived: Bank;

// `as('super-admin')`: a hook runs as the role of the test it serves, which may be another role here.
test.beforeAll(async ({ as }) => {
  const admin = as('super-admin');
  open = await openTarget(admin);
  lost = await openTarget(admin);
  await moveStage(admin, lost.targetId, 'LOST', 'QA lost');
  free = await prospect(admin);
  archived = await prospect(admin);
  await archiveProspect(admin, archived.prospectId);
});

test.afterAll(async ({ as }) => {
  const admin = as('super-admin');
  for (const targetId of targets.splice(0)) {
    if ((await details(admin, targetId)).targetStatus === 'OPEN') await moveStage(admin, targetId, 'LOST', 'QA clean-up');
  }
  for (const bank of banks.splice(0)) await archiveProspect(admin, bank.prospectId);
});

test.describe('GET /api/v1/sales/targets', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-API-001 the list shows an open target with its row, actions and version', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.15', 'BRD 2.8.24') }, async ({ api }) => {
    const res = await api.get(TARGETS, { params: { search: open.bank.tenantCode } });
    await expect(res).toHaveStatus(200);
    const body = await res.json();
    expect(body.data.items).toHaveLength(1);
    expect(body.data.items[0]).toMatchObject({
      targetId: open.targetId,
      prospectId: open.bank.prospectId,
      tenantCode: open.bank.tenantCode,
      name: open.body.name,
      priority: 'MEDIUM',
      periodLabel: open.body.periodLabel,
      targetStatus: 'OPEN',
      stage: { code: 'NEW' },
      paymentState: 'NOT_SENT',
      assignee: { userId: open.body.assigneeUserId },
      pendingReassignment: null,
    });
    expect(body.data.items[0].allowedActions).toEqual(expect.arrayContaining(['UPDATE_STAGE', 'REASSIGN']));
    expect(body.data.items[0].version).toBe((await details(api, open.targetId)).version);
  });

  test('SALES-TARGETS-API-002 closed targets are listed unless includeClosed is false', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.15', 'BRD 2.8.24') }, async ({ api }) => {
    for (const [includeClosed, found] of [[undefined, 1], ['true', 1], ['false', 0]] as const) {
      const res = await api.get(TARGETS, { params: { search: lost.bank.tenantCode, includeClosed } });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data.items, `includeClosed=${includeClosed}`).toHaveLength(found);
    }
  });

  test('SALES-TARGETS-API-003 stage, status, priority and assignee filters keep matching targets only', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.15') }, async ({ api }) => {
    const row = { search: open.bank.tenantCode };
    for (const [params, found] of [
      [{ stage: 'NEW' }, 1],
      [{ stage: 'CONTACTED' }, 0],
      [{ status: 'CLOSED' }, 0],
      [{ priority: 'MEDIUM' }, 1],
      [{ priority: 'HIGH' }, 0],
      [{ assigneeUserId: open.body.assigneeUserId }, 1],
      [{ assigneeUserId: random.uuid() }, 0],
    ] as const) {
      const res = await api.get(TARGETS, { params: { ...row, ...params } });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data.items, JSON.stringify(params)).toHaveLength(found);
    }
  });

  test('SALES-TARGETS-API-004 completed targets are never listed', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.15') }, async ({ api }) => {
    const res = await api.get(TARGETS, { params: { status: 'COMPLETED' } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data.items).toEqual([]);
  });

  test('SALES-TARGETS-API-005 rows are ordered by due date and paged', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.15') }, async ({ api }) => {
    const res = await api.get(TARGETS, { params: { limit: 5, page: 1 } });
    await expect(res).toHaveStatus(200);
    const due = (await res.json()).data.items.map((i: { dueDate: string }) => i.dueDate);
    expect(due.length).toBeLessThanOrEqual(5);
    expect(due).toEqual([...due].sort());
  });

  test('SALES-TARGETS-API-006 without a token the list is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.15') }, async ({ api }) => {
    const res = await api.get(TARGETS, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-007 an unknown stage is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.15') }, async ({ api }) => {
    const res = await api.get(TARGETS, { params: { stage: 'QA' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-008 an assignee that is not a UUID is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.15') }, async ({ api }) => {
    const res = await api.get(TARGETS, { params: { assigneeUserId: 'abc' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-009 a limit over 100 is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.15') }, async ({ api }) => {
    const res = await api.get(TARGETS, { params: { limit: 101 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-010 an unknown parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.15') }, async ({ api }) => {
    const res = await api.get(TARGETS, { params: { unknown: 'x' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/targets/summary', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-API-011 every target is counted once, so the statuses add up to the total', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.16', 'BRD 2.8.24') }, async ({ api }) => {
    const res = await api.get(SUMMARY);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.onTrack + data.atRisk + data.overdue + data.awaitingPayment + data.onHold + data.completed + data.closed).toBe(data.total);
    expect(data.total).toBeGreaterThanOrEqual(2);
    expect(data.closed).toBeGreaterThanOrEqual(1);
  });

  test('SALES-TARGETS-API-012 an assignee nobody knows has zero everywhere', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.16') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { assigneeUserId: random.uuid() } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ total: 0, onTrack: 0, atRisk: 0, overdue: 0, awaitingPayment: 0, onHold: 0, completed: 0, closed: 0 });
  });

  test('SALES-TARGETS-API-013 without a token the summary is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.16') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-014 an assignee that is not a UUID is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.16') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { assigneeUserId: 'abc' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-015 an unknown parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.16') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { stage: 'NEW' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/targets/periods', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-API-016 every period type lists periods that have not ended, earliest first', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.12') }, async ({ api }) => {
    for (const [type, label] of [
      ['MONTHLY', /^[A-Z][a-z]{2} \d{4}$/],
      ['QUARTERLY', /^Q[1-4] \d{4}$/],
      ['BI_ANNUAL', /^H[12] \d{4}$/],
      ['ANNUAL', /^\d{4}$/],
    ] as const) {
      const res = await api.get(PERIODS, { params: { type } });
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data.type).toBe(type);
      expect(data.periods.length, type).toBeGreaterThan(0);
      const starts = data.periods.map((p: { startDate: string }) => p.startDate);
      expect(starts, type).toEqual([...starts].sort());
      for (const p of data.periods) {
        expect(p.periodType).toBe(type);
        expect(p.periodLabel).toMatch(label);
        expect(p.endDate >= data.today, `${p.periodLabel} has not ended`).toBe(true);
      }
    }
  });

  test('SALES-TARGETS-API-017 without a token the periods are refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.12') }, async ({ api }) => {
    const res = await api.get(PERIODS, { params: { type: 'MONTHLY' }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-018 the type is required (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.12') }, async ({ api }) => {
    const res = await api.get(PERIODS);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-019 an unknown type is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.12') }, async ({ api }) => {
    const res = await api.get(PERIODS, { params: { type: 'WEEKLY' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-020 an unknown parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.12') }, async ({ api }) => {
    const res = await api.get(PERIODS, { params: { type: 'MONTHLY', year: 2026 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/targets/eligible-assignees', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-API-021 the options are Sales people with their position', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
    const res = await api.get(ASSIGNEES, { params: { limit: 100 } });
    await expect(res).toHaveStatus(200);
    const { items } = (await res.json()).data;
    expect(items.length).toBeGreaterThan(0);
    for (const p of items) expect(['SALES_HEAD', 'SALES_MANAGER', 'SALES_EXECUTIVE']).toContain(p.positionCode);
  });

  test('SALES-TARGETS-API-022 a prospect without a target keeps the options, a search without a match empties them', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
    const named = await api.get(ASSIGNEES, { params: { prospectIds: free.prospectId } });
    await expect(named).toHaveStatus(200);
    expect((await named.json()).data.items.length).toBeGreaterThan(0);
    const none = await api.get(ASSIGNEES, { params: { search: `QA${random.string(20)}` } });
    await expect(none).toHaveStatus(200);
    expect((await none.json()).data.items).toEqual([]);
  });

  test('SALES-TARGETS-API-023 without a token the options are refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
    const res = await api.get(ASSIGNEES, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-024 an unknown prospect is refused (404 / 4101)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
    const res = await api.get(ASSIGNEES, { params: { prospectIds: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4101');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-025 an archived prospect is refused (409 / 4103)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
    const res = await api.get(ASSIGNEES, { params: { prospectIds: archived.prospectId } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-026 a prospect with an open target is refused (409 / 4111)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
    const res = await api.get(ASSIGNEES, { params: { prospectIds: open.bank.prospectId } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4111');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-027 a malformed prospect id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
    const res = await api.get(ASSIGNEES, { params: { prospectIds: 'abc' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-028 an unknown parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
    const res = await api.get(ASSIGNEES, { params: { role: 'x' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/targets', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-API-029 one call gives two prospects a target; the assignee becomes their owner', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.13', 'BRD 2.8.24') }, async ({ api }) => {
    const pair = [await prospect(api), await prospect(api)];
    const body = { ...(await targetBody(api, pair.map((b) => b.prospectId))), priority: 'HIGH' };
    const res = await assign(api, body);
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    targets.push(...data.items.map((i: { targetId: string }) => i.targetId));
    expect(data).toMatchObject({ assigneeUserId: body.assigneeUserId, priority: 'HIGH', periodType: 'QUARTERLY', periodLabel: body.periodLabel });
    expect(data.items.map((i: { prospectId: string }) => i.prospectId).sort()).toEqual([...body.prospectIds].sort());
    for (const b of pair) {
      const read = await api.get(PROSPECT, { pathParams: { prospectId: b.prospectId } });
      await expect(read).toHaveStatus(200);
      expect((await read.json()).data).toMatchObject({ salesStage: 'NEW', currentOwner: { userId: body.assigneeUserId } });
    }
  });

  test('SALES-TARGETS-API-030 a Lost prospect restarts at New with a new target', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
    const t = await openTarget(api);
    await moveStage(api, t.targetId, 'LOST', 'QA lost');
    const res = await assign(api, t.body);
    await expect(res).toHaveStatus(201);
    const { targetId } = (await res.json()).data.items[0];
    targets.push(targetId);
    expect(targetId).not.toBe(t.targetId);
    expect(await details(api, targetId)).toMatchObject({ targetStatus: 'OPEN', stage: { code: 'NEW' } });
    expect((await details(api, t.targetId)).targetStatus).toBe('CLOSED');
  });

  test('SALES-TARGETS-API-031 an exact replay returns the first result, another body on the key is refused (409 / 4109)', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
    const bank = await prospect(api);
    const body = await targetBody(api, [bank.prospectId]);
    const key = random.uuid();
    const first = await assign(api, body, key);
    await expect(first).toHaveStatus(201);
    const { data } = await first.json();
    targets.push(data.items[0].targetId);
    const again = await assign(api, body, key);
    await expect(again).toHaveStatus(201);
    expect((await again.json()).data.items).toEqual(data.items);
    const other = await assign(api, { ...body, priority: 'LOW' }, key);
    await expect(other).toHaveStatus(409);
    await expect(other).toHaveAppCode('4109');
    await expect(other).toNotLeak();
  });

  test('SALES-TARGETS-API-032 one prospect with an open target refuses the whole batch (409 / 4111)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
    const res = await assign(api, await targetBody(api, [free.prospectId, open.bank.prospectId]));
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4111');
    await expect(res).toNotLeak();
    const read = await api.get(TARGETS, { params: { search: free.tenantCode } });
    await expect(read).toHaveStatus(200);
    expect((await read.json()).data.items, 'nothing was assigned').toEqual([]);
  });

  test('SALES-TARGETS-API-033 an archived prospect is refused (409 / 4103)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
    const res = await assign(api, await targetBody(api, [archived.prospectId]));
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-034 an unknown prospect is refused (404 / 4101)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
    const res = await assign(api, await targetBody(api, [random.uuid()]));
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4101');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-035 an assignee who is not eligible is refused (422 / 4106)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
    const res = await assign(api, { ...(await targetBody(api, [free.prospectId])), assigneeUserId: random.uuid() });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('4106');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-036 the Idempotency-Key is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
    const res = await api.post(TARGETS, { data: await targetBody(api, [free.prospectId]) });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-037 invalid bodies are refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
    const ok = await targetBody(api, [free.prospectId]);
    const bad: Record<string, unknown> = {
      'no name': { ...ok, name: undefined },
      'name over 150 characters': { ...ok, name: 'Q'.repeat(151) },
      'unknown priority': { ...ok, priority: 'URGENT' },
      'ended period': { ...ok, periodLabel: 'Q1 2020' },
      'period of another type': { ...ok, periodType: 'ANNUAL' },
      'no prospects': { ...ok, prospectIds: [] },
      'duplicate prospects': { ...ok, prospectIds: [free.prospectId, free.prospectId] },
      'over 100 prospects': { ...ok, prospectIds: Array.from({ length: 101 }, () => random.uuid()) },
      'unknown field': { ...ok, extra: true },
    };
    for (const [name, data] of Object.entries(bad)) {
      await test.step(name, async () => {
        const res = await assign(api, data);
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      });
    }
  });

  test('SALES-TARGETS-API-038 without a token nothing is assigned (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
    const res = await api.post(TARGETS, { data: {}, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/targets/{targetId}', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-API-039 the details carry the contacts, the history and the ETag a write needs', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.17') }, async ({ api }) => {
    const res = await api.get(TARGET, { pathParams: { targetId: open.targetId } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ targetId: open.targetId, targetStatus: 'OPEN', stage: { code: 'NEW' }, contacts: { primary: { name: 'QA Contact' } } });
    expect(data.allowedNextStages).toContain('CONTACTED');
    expect(data.version).toMatch(/^tg1\./);
    expect(res.headers()['etag']).toBe(`"${data.version}"`);
  });

  test('SALES-TARGETS-API-040 a closed target stays readable with the closing event', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.17') }, async ({ api }) => {
    const data = await details(api, lost.targetId);
    expect(data).toMatchObject({ targetStatus: 'CLOSED', displayStatus: 'CLOSED', stage: { code: 'LOST' } });
    expect(data.closedAt).toBeTruthy();
    expect(data.events.map((e: { eventType: string }) => e.eventType)).toContain('CLOSED');
  });

  test('SALES-TARGETS-API-041 without a token the details are refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.17') }, async ({ api }) => {
    const res = await api.get(TARGET, { pathParams: { targetId: open.targetId }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-042 an unknown target is not found (404 / 4113)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.17') }, async ({ api }) => {
    const res = await api.get(TARGET, { pathParams: { targetId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4113');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-043 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.17') }, async ({ api }) => {
    const res = await api.get(TARGET, { pathParams: { targetId: 'abc' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-044 a query parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.17') }, async ({ api }) => {
    const res = await api.get(TARGET, { pathParams: { targetId: open.targetId }, params: { x: '1' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/targets/{targetId}/stage', { tag: '@sales-targets' }, () => {
  // The assignee works their own target (BRD 3.5.11.18: a Head, Manager or Executive only their own).
  test.describe('as the assignee, a Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-TARGETS-API-045 the stage moves forward and may skip steps, with a new version each time', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.18', 'BRD 2.8.24') }, async ({ api, as }) => {
      const { targetId } = await openTarget(as('super-admin'), await userIdOf(api));
      const etag = await targetEtag(api, targetId);
      const res = await change(api, targetId, etag, { toStage: 'PROPOSAL_SENT' });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data).toMatchObject({ targetId, targetStatus: 'OPEN', stage: { code: 'PROPOSAL_SENT' } });
      expect(res.headers()['etag']).not.toBe(etag);
      expect((await moveStage(api, targetId, 'UNDER_NEGOTIATION')).stage.code).toBe('UNDER_NEGOTIATION');
      const { events } = await details(api, targetId);
      expect(events.map((e: { fromStage: string; toStage: string }) => `${e.fromStage}>${e.toStage}`)).toEqual(expect.arrayContaining(['NEW>PROPOSAL_SENT', 'PROPOSAL_SENT>UNDER_NEGOTIATION']));
    });

    test('SALES-TARGETS-API-046 Rejected closes the target and keeps the reason', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.18', 'BRD 2.8.24') }, async ({ api, as }) => {
      const { targetId } = await openTarget(as('super-admin'), await userIdOf(api));
      expect(await moveStage(api, targetId, 'REJECTED', 'QA rejected')).toMatchObject({ targetStatus: 'CLOSED', displayStatus: 'CLOSED', stage: { code: 'REJECTED' } });
      expect((await details(api, targetId)).events.map((e: { reason: string | null }) => e.reason)).toContain('QA rejected');
    });

    test('SALES-TARGETS-API-047 the stage cannot go back, stay the same or be set to a system stage (409 / 4114)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.18') }, async ({ api, as }) => {
      const { targetId } = await openTarget(as('super-admin'), await userIdOf(api));
      await moveStage(api, targetId, 'DEMO_REQUESTED');
      const etag = await targetEtag(api, targetId);
      for (const toStage of ['CONTACTED', 'DEMO_REQUESTED', 'NEW', 'LIVE']) {
        await test.step(toStage, async () => {
          const res = await change(api, targetId, etag, { toStage });
          await expect(res).toHaveStatus(409);
          await expect(res).toHaveAppCode('4114');
          await expect(res).toNotLeak();
        });
      }
    });

  });

  test('SALES-TARGETS-API-048 a closed target cannot change stage (409 / 4115)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.18') }, async ({ api }) => {
    const res = await change(api, lost.targetId, await targetEtag(api, lost.targetId), { toStage: 'CONTACTED' });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4115');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-049 Lost, Rejected and On Hold need a reason (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.18') }, async ({ api }) => {
    const etag = await targetEtag(api, open.targetId);
    for (const toStage of ['LOST', 'REJECTED', 'ON_HOLD']) {
      await test.step(toStage, async () => {
        const res = await change(api, open.targetId, etag, { toStage });
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      });
    }
  });

  test('SALES-TARGETS-API-050 invalid bodies are refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.18') }, async ({ api }) => {
    const etag = await targetEtag(api, open.targetId);
    const bad: Record<string, unknown> = {
      'no stage': {},
      'unknown stage': { toStage: 'QA' },
      'reason with a normal stage': { toStage: 'CONTACTED', reason: 'QA' },
      'reason over 500 characters': { toStage: 'LOST', reason: 'Q'.repeat(501) },
      'unknown field': { toStage: 'CONTACTED', extra: true },
    };
    for (const [name, data] of Object.entries(bad)) {
      await test.step(name, async () => {
        const res = await change(api, open.targetId, etag, data);
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      });
    }
  });

  test('SALES-TARGETS-API-051 a stale If-Match is refused (412 / 4121)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.18') }, async ({ api }) => {
    const res = await change(api, open.targetId, STALE, { toStage: 'CONTACTED' });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4121');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-052 the If-Match is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.18') }, async ({ api }) => {
    const res = await api.post(STAGE, { pathParams: { targetId: open.targetId }, data: { toStage: 'CONTACTED' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-053 an unknown target is not found (404 / 4113)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.18') }, async ({ api }) => {
    const res = await change(api, random.uuid(), STALE, { toStage: 'CONTACTED' });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4113');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-054 without a token the stage is not changed (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.18') }, async ({ api }) => {
    const res = await api.post(STAGE, { pathParams: { targetId: open.targetId }, data: { toStage: 'CONTACTED' }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/targets/{targetId}/reopen', { tag: '@sales-targets' }, () => {
  // The assignee reopens their own target (BRD 3.5.11.19: a Head, Manager or Executive only their own).
  test.describe('as the assignee, a Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-TARGETS-API-055 a target on hold returns to the stage it was held at', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.19', 'BRD 2.8.24') }, async ({ api, as }) => {
      const { targetId } = await openTarget(as('super-admin'), await userIdOf(api));
      await moveStage(api, targetId, 'PROPOSAL_SENT');
      expect((await moveStage(api, targetId, 'ON_HOLD', 'QA hold')).displayStatus).toBe('ON_HOLD');
      const res = await reopen(api, targetId, await targetEtag(api, targetId));
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data).toMatchObject({ targetStatus: 'OPEN', stage: { code: 'PROPOSAL_SENT' } });
      expect((await details(api, targetId)).events.map((e: { eventType: string }) => e.eventType)).toContain('REOPENED');
    });

    test('SALES-TARGETS-API-056 a Lost target opens again at New with the same assignee, priority and due date', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.19', 'BRD 2.8.24') }, async ({ api, as }) => {
      const me = await userIdOf(api);
      const { targetId } = await openTarget(as('super-admin'), me);
      const before = await moveStage(api, targetId, 'LOST', 'QA lost');
      const res = await reopen(api, targetId, await targetEtag(api, targetId), { reason: 'QA reopened' });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data).toMatchObject({ targetStatus: 'OPEN', stage: { code: 'NEW' }, assignee: { userId: me }, priority: before.priority, dueDate: before.dueDate });
    });

    test('SALES-TARGETS-API-057 a Lost target that was replaced by a newer one stays closed (409 / 4115)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.19') }, async ({ api, as }) => {
      const admin = as('super-admin');
      const old = await openTarget(admin, await userIdOf(api));
      await moveStage(api, old.targetId, 'LOST', 'QA lost');
      const next = await assign(admin, old.body);
      await expect(next).toHaveStatus(201);
      targets.push((await next.json()).data.items[0].targetId);
      const res = await reopen(api, old.targetId, await targetEtag(api, old.targetId));
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('4115');
      await expect(res).toNotLeak();
    });

  });

  test('SALES-TARGETS-API-058 an open target at New cannot be reopened (409 / 4114)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.19') }, async ({ api }) => {
    const res = await reopen(api, open.targetId, await targetEtag(api, open.targetId));
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4114');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-059 a blank or too long reason and an unknown field are refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.19') }, async ({ api }) => {
    const etag = await targetEtag(api, lost.targetId);
    for (const data of [{ reason: ' ' }, { reason: 'Q'.repeat(501) }, { toStage: 'NEW' }]) {
      const res = await reopen(api, lost.targetId, etag, data);
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    }
  });

  test('SALES-TARGETS-API-060 a stale If-Match is refused (412 / 4121)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.19') }, async ({ api }) => {
    const res = await reopen(api, lost.targetId, STALE);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4121');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-061 the If-Match is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.19') }, async ({ api }) => {
    const res = await api.post(REOPEN, { pathParams: { targetId: lost.targetId }, data: {} });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-062 an unknown target is not found (404 / 4113)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.19') }, async ({ api }) => {
    const res = await reopen(api, random.uuid(), STALE);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4113');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-063 without a token nothing is reopened (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.19') }, async ({ api }) => {
    const res = await api.post(REOPEN, { pathParams: { targetId: lost.targetId }, data: {}, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

const APPROVAL = '/api/v1/approvals/{approvalRequestId}';
const APPROVE = '/api/v1/approvals/{approvalRequestId}/approve';

/**
 * A prospect the Sales Executive created and still owns: they submit it and its routed reviewer approves it, so they
 * become its owner (BRD 3.5.11.1, 3.5.12.3). Rule C22 is about exactly such prospects.
 */
async function executiveProspect(as: (role: string) => ApiClient, executive: string): Promise<Bank> {
  const maker = as('sales-executive');
  const res = await maker.post(PROSPECTS, { data: await prospectBody(maker), headers: { 'Idempotency-Key': random.uuid() } });
  await expect(res).toHaveStatus(201);
  const { prospectId, tenantId, tenantCode, approvalRequestId } = (await res.json()).data;
  const reviewer = as(await roleOf(as, await prospectReviewer(as('super-admin'), executive)));
  const request = await reviewer.get(APPROVAL, { pathParams: { approvalRequestId } });
  await expect(request).toHaveStatus(200);
  const approved = await reviewer.post(APPROVE, { pathParams: { approvalRequestId }, data: {}, headers: { 'X-Approval-Version': (await request.json()).data.approvalVersion, 'Idempotency-Key': random.uuid() } });
  await expect(approved).toHaveStatus(200);
  const bank = { prospectId, tenantId, tenantCode };
  banks.push(bank);
  return bank;
}

/**
 * Assigning as a Sales Manager and a Sales Head (BRD 3.5.11.13, 3.5.11.14, amendments IB-40 and IB-41):
 * a Manager names only an Executive in their downline, may not restart a Lost prospect (403 / 4133) and gives an
 * Executive-created prospect only to its creator (409 / 4123); a Head names a Manager or Executive in their downline,
 * may restart and is not bound by C22; neither names themself (422 / 4106), and neither reads or works a downline
 * member's target (404 / 4113, BRD 3.5.11.17/18).
 * The downline is built here (BRD 2.8.7): an Executive invited under the Sales Manager, a Manager under the Sales Head.
 * Serial steps that share it: after a failure the remaining ones are skipped.
 */
test.describe('Assigning targets within a downline', { tag: '@sales-targets' }, () => {
  test.describe.configure({ mode: 'serial' });
  const invited: string[] = [];
  let downlineExecutive = '';
  let downlineManager = '';
  let forManager: Bank;
  let spare: Bank;
  let closed: Bank;
  let byExecutive: Bank;
  let executive = '';
  let managersTarget = '';
  let headsTarget = '';

  // The invited users are deactivated here (their open targets move to their manager, BRD 3.5.3.19); the file's
  // afterAll then closes every target and archives every prospect, whoever holds it now.
  test.afterAll(async ({ as }) => {
    const admin = as('super-admin');
    for (const userId of invited.splice(0)) await deactivateUser(admin, userId);
  });

  test('SALES-TARGETS-API-112 set-up, Super Admin: a downline for the Sales Manager and the Sales Head, and the prospects to assign', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 2.8.7', 'BRD 3.5.11.13') }, async ({ api, as, mail }) => {
    executive = await userIdOf(as('sales-executive'));
    downlineExecutive = (await newSalesUser(api, mail, { managerUserId: await userIdOf(as('sales-manager')) })).userId;
    invited.push(downlineExecutive);
    downlineManager = (await newSalesUser(api, mail, { roleCode: 'SALES_MANAGER', managerUserId: await userIdOf(as('sales-head')) })).userId;
    invited.push(downlineManager);
    forManager = await prospect(api);
    spare = await prospect(api);
    // A prospect back in the backlog after its assignee lost it (stage LOST, no open target).
    const lostOne = await openTarget(api, executive);
    await moveStage(as('sales-executive'), lostOne.targetId, 'LOST', 'QA lost');
    closed = lostOne.bank;
    byExecutive = await executiveProspect(as, executive);
  });

  test.describe('as the Sales Manager', () => {
    test.use({ role: 'sales-manager' });
    test('SALES-TARGETS-API-113 a Manager is offered the Executives of their downline only, never themself', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
      const me = await userIdOf(api);
      const res = await api.get(ASSIGNEES, { params: { limit: 100 } });
      await expect(res).toHaveStatus(200);
      const { items } = (await res.json()).data as { items: { userId: string; positionCode: string }[] };
      expect(items.map((p) => p.userId)).toContain(downlineExecutive);
      expect(items.map((p) => p.userId)).not.toContain(me);
      for (const p of items) expect(p.positionCode).toBe('SALES_EXECUTIVE');
    });

    test('SALES-TARGETS-API-114 for an Executive-created prospect a Manager is offered its creator only', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
      const res = await api.get(ASSIGNEES, { params: { prospectIds: byExecutive.prospectId, limit: 100 } });
      await expect(res).toHaveStatus(200);
      // The creator, or nobody when the creator is outside this Manager's downline.
      for (const p of (await res.json()).data.items as { userId: string }[]) expect(p.userId).toBe(executive);
    });

    test('SALES-TARGETS-API-115 a Manager gives a target to an Executive of their downline, who becomes the owner', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.11.13', 'BRD 2.8.24') }, async ({ api, as }) => {
      const res = await assign(api, await targetBody(api, [forManager.prospectId], downlineExecutive));
      await expect(res).toHaveStatus(201);
      const { data } = await res.json();
      managersTarget = data.items[0].targetId;
      targets.push(managersTarget);
      expect(data.assigneeUserId).toBe(downlineExecutive);
      const read = await as('super-admin').get(PROSPECT, { pathParams: { prospectId: forManager.prospectId } });
      await expect(read).toHaveStatus(200);
      expect((await read.json()).data).toMatchObject({ salesStage: 'NEW', currentOwner: { userId: downlineExecutive } });
    });

    test('SALES-TARGETS-API-116 a Manager cannot name themself or a Sales Head (422 / 4106)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.13') }, async ({ api, as }) => {
      for (const [who, userId] of [['themself', await userIdOf(api)], ['a Sales Head', await userIdOf(as('sales-head'))]] as const) {
        await test.step(who, async () => {
          const res = await assign(api, await targetBody(api, [spare.prospectId], userId));
          await expect(res).toHaveStatus(422);
          await expect(res).toHaveAppCode('4106');
          await expect(res).toNotLeak();
        });
      }
    });

    test('SALES-TARGETS-API-117 a Manager cannot restart a Lost prospect (403 / 4133)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
      const res = await assign(api, await targetBody(api, [closed.prospectId], downlineExecutive));
      await expect(res).toHaveStatus(403);
      await expect(res).toHaveAppCode('4133');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-118 a Manager gives an Executive-created prospect only to its creator (409 / 4123)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
      const res = await assign(api, await targetBody(api, [byExecutive.prospectId], downlineExecutive));
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('4123');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-119 a Manager neither reads nor works the target of their downline (404 / 4113)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.17', 'BRD 3.5.11.18') }, async ({ api, as }) => {
      const read = await api.get(TARGET, { pathParams: { targetId: managersTarget } });
      await expect(read).toHaveStatus(404);
      await expect(read).toHaveAppCode('4113');
      await expect(read).toNotLeak();
      const moved = await change(api, managersTarget, await targetEtag(as('super-admin'), managersTarget), { toStage: 'CONTACTED' });
      await expect(moved).toHaveStatus(404);
      await expect(moved).toHaveAppCode('4113');
      await expect(moved).toNotLeak();
    });

  });

  test.describe('as the Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('SALES-TARGETS-API-120 a Head is offered the Managers and Executives of their downline, never a Head', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.14') }, async ({ api }) => {
      const me = await userIdOf(api);
      const res = await api.get(ASSIGNEES, { params: { limit: 100 } });
      await expect(res).toHaveStatus(200);
      const { items } = (await res.json()).data as { items: { userId: string; positionCode: string }[] };
      expect(items.map((p) => p.userId)).toContain(downlineManager);
      expect(items.map((p) => p.userId)).not.toContain(me);
      for (const p of items) expect(['SALES_MANAGER', 'SALES_EXECUTIVE']).toContain(p.positionCode);
    });

    test('SALES-TARGETS-API-121 a Head restarts a Lost prospect at New for a Manager of their downline', { tag: ['@positive', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.11.13') }, async ({ api, as }) => {
      const res = await assign(api, await targetBody(api, [closed.prospectId], downlineManager));
      await expect(res).toHaveStatus(201);
      headsTarget = (await res.json()).data.items[0].targetId;
      targets.push(headsTarget);
      expect(await details(as('super-admin'), headsTarget)).toMatchObject({ targetStatus: 'OPEN', stage: { code: 'NEW' }, assignee: { userId: downlineManager } });
    });

    test('SALES-TARGETS-API-122 a Head may give an Executive-created prospect to someone else in their downline', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
      const res = await assign(api, await targetBody(api, [byExecutive.prospectId], downlineManager));
      await expect(res).toHaveStatus(201);
      targets.push((await res.json()).data.items[0].targetId);
    });

    test('SALES-TARGETS-API-123 a Head cannot name themself (422 / 4106)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.13') }, async ({ api }) => {
      const res = await assign(api, await targetBody(api, [spare.prospectId], await userIdOf(api)));
      await expect(res).toHaveStatus(422);
      await expect(res).toHaveAppCode('4106');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-124 a Head neither reads nor works the target of their downline (404 / 4113)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.17', 'BRD 3.5.11.18') }, async ({ api, as }) => {
      const read = await api.get(TARGET, { pathParams: { targetId: headsTarget } });
      await expect(read).toHaveStatus(404);
      await expect(read).toHaveAppCode('4113');
      await expect(read).toNotLeak();
      const moved = await change(api, headsTarget, await targetEtag(as('super-admin'), headsTarget), { toStage: 'CONTACTED' });
      await expect(moved).toHaveStatus(404);
      await expect(moved).toHaveAppCode('4113');
      await expect(moved).toNotLeak();
    });

  });
});
