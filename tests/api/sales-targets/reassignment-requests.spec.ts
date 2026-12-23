/**
 * An executive asks to hand a target to a colleague.
 * Sources: BRD 3.5.11.22; flow 2.8.24.
 * Runs as: Sales Executive, with a SuperAdmin step that creates a second Executive under the same manager and gives
 * both a target. Needs a manager (or Head) above the executive to review.
 *
 * The tests are serial steps that share those targets: after a failure the remaining ones are skipped.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { deactivateUser, managerOf, newSalesUser } from '../../../config/apps/banking/test-users';

const ME = '/api/v1/identity/me';
const SUMMARY = '/api/v1/sales/targets/summary';
const REASSIGNEES = '/api/v1/sales/targets/{targetId}/eligible-reassignees';
const REQUESTS = '/api/v1/sales/targets/{targetId}/reassignment-requests';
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

const ask = (api: ApiClient, targetId: string, data: unknown) => api.post(REQUESTS, { pathParams: { targetId }, data });

test.describe('Executive reassignment requests', { tag: '@sales-targets' }, () => {
  test.describe.configure({ mode: 'serial' });
  let executive = '';
  let mine: Bank & { targetId: string };
  let other: Bank & { targetId: string };
  let colleague = '';
  const toClose: { prospectId: string; targetId: string }[] = [];

  // Also after a failed test. `as`: a hook runs as the role of the test it serves.
  test.afterAll(async ({ as }) => {
    const admin = as('super-admin');
    for (const t of toClose.splice(0)) {
      await moveStage(admin, t.targetId, 'LOST', 'QA clean-up');
      await archiveProspect(admin, t.prospectId);
    }
    if (colleague) await deactivateUser(admin, colleague);
  });

  test.describe('GET /api/v1/sales/targets/summary', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-TARGETS-API-101 an executive\'s summary covers their own targets only', { tag: ['@positive', '@smoke', '@regression', '@security'], annotation: requirement('BRD 3.5.11.16') }, async ({ api }) => {
      const me = await api.get(ME);
      await expect(me).toHaveStatus(200);
      executive = (await me.json()).data.userId;
      const all = await api.get(SUMMARY);
      await expect(all).toHaveStatus(200);
      const own = await api.get(SUMMARY, { params: { assigneeUserId: executive } });
      await expect(own).toHaveStatus(200);
      expect((await all.json()).data.total).toBe((await own.json()).data.total);
    });

  });

  test.describe('POST /api/v1/sales/targets', () => {
    test('SALES-TARGETS-API-102 a Super Admin gives the executive a target, and a new colleague under the same manager another one', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.11.13') }, async ({ api, mail }) => {
      colleague = (await newSalesUser(api, mail, { managerUserId: await managerOf(api, executive) })).userId;
      const bank = await newProspect(api);
      mine = { ...bank, targetId: await newTarget(api, bank.prospectId, executive) };
      toClose.push(mine);
      const second = await newProspect(api);
      other = { ...second, targetId: await newTarget(api, second.prospectId, colleague) };
      toClose.push(other);
      const read = await api.get(TARGET, { pathParams: { targetId: mine.targetId } });
      await expect(read).toHaveStatus(200);
      expect((await read.json()).data.assignee.userId).toBe(executive);
    });

  });

  test.describe('GET /api/v1/sales/targets/{targetId}', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-TARGETS-API-103 an executive opens their own target without the Reassign action, never a colleague\'s (404 / 4113)', { tag: ['@positive', '@regression', '@security'], annotation: requirement('BRD 3.5.11.17', 'BRD 2.8.24') }, async ({ api }) => {
      const own = await api.get(TARGET, { pathParams: { targetId: mine.targetId } });
      await expect(own).toHaveStatus(200);
      expect((await own.json()).data.allowedActions).not.toContain('REASSIGN');
      const foreign = await api.get(TARGET, { pathParams: { targetId: other.targetId } });
      await expect(foreign).toHaveStatus(404);
      await expect(foreign).toHaveAppCode('4113');
      await expect(foreign).toNotLeak();
    });

  });

  test.describe('GET /api/v1/sales/targets/{targetId}/eligible-reassignees', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-TARGETS-API-104 an executive is offered the colleague, and executives only', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
      const res = await api.get(REASSIGNEES, { pathParams: { targetId: mine.targetId }, params: { limit: 100 } });
      await expect(res).toHaveStatus(200);
      const { items } = (await res.json()).data;
      for (const p of items) expect(p.positionCode).toBe('SALES_EXECUTIVE');
      const ids = items.map((p: { userId: string }) => p.userId);
      expect(ids).toContain(colleague);
      expect(ids).not.toContain(executive);
    });

  });

  test.describe('POST /api/v1/sales/targets/{targetId}/reassignment-requests', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-TARGETS-API-105 the executive cannot propose themself (422 / 4106)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.22') }, async ({ api }) => {
      const res = await ask(api, mine.targetId, { assigneeUserId: executive, reason: 'QA request' });
      await expect(res).toHaveStatus(422);
      await expect(res).toHaveAppCode('4106');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-106 an unknown person is refused (422 / 4106)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.22') }, async ({ api }) => {
      const res = await ask(api, mine.targetId, { assigneeUserId: random.uuid(), reason: 'QA request' });
      await expect(res).toHaveStatus(422);
      await expect(res).toHaveAppCode('4106');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-107 a missing, blank or too long reason and an unknown field are refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.22') }, async ({ api }) => {
      const assigneeUserId = random.uuid();
      for (const data of [{ assigneeUserId }, { assigneeUserId, reason: ' ' }, { assigneeUserId, reason: 'Q'.repeat(501) }, { reason: 'QA request' }, { assigneeUserId, reason: 'QA request', extra: true }]) {
        const res = await ask(api, mine.targetId, data);
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      }
    });

    test('SALES-TARGETS-API-108 a colleague\'s target is not found (404 / 4113)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.22') }, async ({ api }) => {
      const res = await ask(api, other.targetId, { assigneeUserId: random.uuid(), reason: 'QA request' });
      await expect(res).toHaveStatus(404);
      await expect(res).toHaveAppCode('4113');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-109 an unknown target is not found (404 / 4113)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.22') }, async ({ api }) => {
      const res = await ask(api, random.uuid(), { assigneeUserId: random.uuid(), reason: 'QA request' });
      await expect(res).toHaveStatus(404);
      await expect(res).toHaveAppCode('4113');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-110 without a token nothing is requested (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.22') }, async ({ api }) => {
      const res = await api.post(REQUESTS, { pathParams: { targetId: mine.targetId }, data: {}, auth: 'none' });
      await expect(res).toHaveStatus(401);
      await expect(res).toHaveAppCode('1020');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-111 the request waits for review and changes nothing yet; a second one is refused (409 / 4116)', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.22', 'BRD 2.8.24') }, async ({ api }) => {
      const data = { assigneeUserId: colleague, reason: 'QA request' };
      const res = await ask(api, mine.targetId, data);
      await expect(res).toHaveStatus(201);
      const request = (await res.json()).data;
      expect(request).toMatchObject({ status: 'PENDING', proposedAssignee: { userId: colleague } });
      const read = await api.get(TARGET, { pathParams: { targetId: mine.targetId } });
      await expect(read).toHaveStatus(200);
      expect((await read.json()).data).toMatchObject({ assignee: { userId: executive }, pendingReassignment: { approvalRequestId: request.approvalRequestId, proposedAssignee: { userId: colleague } } });
      const second = await ask(api, mine.targetId, data);
      await expect(second).toHaveStatus(409);
      await expect(second).toHaveAppCode('4116');
      await expect(second).toNotLeak();
    });

  });
});
