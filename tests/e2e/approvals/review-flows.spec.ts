/**
 * Review journeys between an executive and the reviewer.
 * Sources: BRD 2.8.23, 2.8.24, 3.5.11.7, 3.5.11.22, 3.5.12.3, 3.5.12.4, 3.5.12.0 D6.
 * Runs as the BRD's actors, each step as its own role, in order: the Sales Executive asks; the routed reviewer
 * decides (a prospect: the nearest Sales Head; a target reassignment: the executive's direct Sales Manager, else the
 * Sales Head). The SuperAdmin only sets up (a new colleague, a target) and cleans up.
 * Needs: the Sales Head test user is the nearest Sales Head above the executive, and the executive's reassignment
 * reviewer is one of the test users. The colleague of the reassignment flow is created by the flow itself.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { deactivateUser, managerOf, newSalesUser } from '../../../config/apps/banking/test-users';
import { prospectReviewer, reassignmentReviewer, roleOf, userIdOf } from '../../../config/apps/banking/routing';

const ME = '/api/v1/identity/me';
const APPROVALS = '/api/v1/approvals';
const APPROVAL = '/api/v1/approvals/{approvalRequestId}';
const APPROVE = '/api/v1/approvals/{approvalRequestId}/approve';
const REJECT = '/api/v1/approvals/{approvalRequestId}/reject';
const RESUBMIT = '/api/v1/sales/prospects/{prospectId}/resubmit';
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
interface Submission {
  prospectId: string;
  tenantCode: string;
  name: string;
  approvalRequestId: string;
}

/** A Sales Executive's new prospect: PENDING_REVIEW, with a review request for their Sales Head (BRD 3.5.11.1). */
async function submit(api: ApiClient): Promise<Submission> {
  const body = await prospectBody(api);
  const res = await api.post(PROSPECTS, { data: body, headers: { 'Idempotency-Key': random.uuid() } });
  await expect(res).toHaveStatus(201);
  const { prospectId, tenantCode, approvalRequestId } = (await res.json()).data;
  return { prospectId, tenantCode, approvalRequestId, name: body.bank.name };
}

async function request(api: ApiClient, approvalRequestId: string) {
  const res = await api.get(APPROVAL, { pathParams: { approvalRequestId } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}
async function headers(api: ApiClient, approvalRequestId: string) {
  return { 'X-Approval-Version': (await request(api, approvalRequestId)).approvalVersion as string, 'Idempotency-Key': random.uuid() };
}

// @smoke on the flow, not on one step: a step run alone has nothing from the steps before it.
test.describe('A rejected prospect is corrected and approved', { tag: ['@approvals', '@smoke'] }, () => {
  test.describe.configure({ mode: 'serial' });
  let mine: Submission;

  test.describe('step 1, Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('APPROVALS-E2E-001 step 1, Sales Executive: submits a prospect for review', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.23', 'BRD 3.5.11.1') }, async ({ api }) => {
      mine = await submit(api);
      expect((await request(api, mine.approvalRequestId)).status).toBe('PENDING');
    });

  });

  test.describe('step 2, Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('APPROVALS-E2E-002 step 2, Sales Head: the request is routed to them, and they reject it with a reason', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.23', 'BRD 3.5.12.4', 'BRD 3.5.12.0') }, async ({ api, as }) => {
      const me = await userIdOf(api);
      const asked = await request(api, mine.approvalRequestId);
      expect(asked.approver.userId, 'routed to the nearest Sales Head').toBe(me);
      expect(await prospectReviewer(as('super-admin'), asked.submittedBy.userId)).toBe(me);
      const res = await api.post(REJECT, { pathParams: { approvalRequestId: mine.approvalRequestId }, data: { reasonCode: 'INVALID_DETAILS', reviewNote: 'QA: correct the name' }, headers: await headers(api, mine.approvalRequestId) });
      await expect(res).toHaveStatus(200);
    });

  });

  test.describe('step 3, Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('APPROVALS-E2E-003 step 3, Sales Executive: sees the rejection, corrects the prospect and resubmits it', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.23', 'BRD 3.5.11.7') }, async ({ api }) => {
      const read = await api.get(PROSPECT, { pathParams: { prospectId: mine.prospectId } });
      await expect(read).toHaveStatus(200);
      const { data } = await read.json();
      expect(data.admissionState).toBe('REJECTED');
      const body = await prospectBody(api);
      const res = await api.post(RESUBMIT, {
        pathParams: { prospectId: mine.prospectId },
        data: { ...body, bank: { ...body.bank, registrationNumber: data.bank.registrationNumber } },
        headers: { 'If-Match': read.headers()['etag'] ?? '', 'Idempotency-Key': random.uuid() },
      });
      await expect(res).toHaveStatus(200);
      const next = (await res.json()).data;
      expect(next).toMatchObject({ admissionState: 'PENDING_REVIEW', submissionRevision: 2 });
      expect(next.approvalRequestId).not.toBe(mine.approvalRequestId);
      mine = { ...mine, name: body.bank.name, approvalRequestId: next.approvalRequestId };
    });

  });

  test.describe('step 4, Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('APPROVALS-E2E-004 step 4, Sales Head: approves the new revision and can assign a target to it', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.23', 'BRD 3.5.12.3', 'BRD 3.5.11.13') }, async ({ api, as }) => {
      const res = await api.post(APPROVE, { pathParams: { approvalRequestId: mine.approvalRequestId }, data: {}, headers: await headers(api, mine.approvalRequestId) });
      await expect(res).toHaveStatus(200);
      const read = await api.get(PROSPECT, { pathParams: { prospectId: mine.prospectId } });
      await expect(read).toHaveStatus(200);
      const { data } = await read.json();
      expect(data).toMatchObject({ admissionState: 'ACCEPTED', bank: { name: mine.name } });
      const targetId = await newTarget(api, mine.prospectId, data.currentOwner.userId);
      const admin = as('super-admin');
      await moveStage(admin, targetId, 'LOST', 'QA clean-up');
      await archiveProspect(admin, mine.prospectId);
    });

  });
});

test.describe('A target reassignment is requested and approved', { tag: ['@approvals', '@smoke'] }, () => {
  test.describe.configure({ mode: 'serial' });
  let executive = '';
  let bank: Bank | undefined;
  let targetId = '';
  let colleague = '';
  let approvalRequestId = '';

  // Also after a failed step. `as`: a hook runs as the role of the test it serves.
  test.afterAll(async ({ as }) => {
    const admin = as('super-admin');
    if (targetId) await moveStage(admin, targetId, 'LOST', 'QA clean-up');
    if (bank) await archiveProspect(admin, bank.prospectId);
    if (colleague) await deactivateUser(admin, colleague);
  });

  test.describe('step 1, Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('APPROVALS-E2E-005 step 1, Sales Executive: lists their own reassignment requests', { tag: ['@e2e', '@regression'], annotation: requirement('BRD 2.8.24', 'BRD 3.5.12.1') }, async ({ api }) => {
      const me = await api.get(ME);
      await expect(me).toHaveStatus(200);
      executive = (await me.json()).data.userId;
      const res = await api.get(APPROVALS, { params: { context: 'SUBMITTED', requestType: 'TARGET_REASSIGNMENT' } });
      await expect(res).toHaveStatus(200);
      for (const item of (await res.json()).data.items) expect(item.submittedBy.userId).toBe(executive);
    });

  });

  test('APPROVALS-E2E-006 step 2, Super Admin: gives the executive a target and a new colleague under the same manager', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.24', 'BRD 3.5.11.13', 'BRD 2.8.7', 'BRD 2.8.9') }, async ({ api, mail }) => {
    colleague = (await newSalesUser(api, mail, { managerUserId: await managerOf(api, executive) })).userId;
    bank = await newProspect(api);
    targetId = await newTarget(api, bank.prospectId, executive);
    expect(targetId).toBeTruthy();
  });

  test.describe('step 3, Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('APPROVALS-E2E-007 step 3, Sales Executive: asks to hand the target to a colleague', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.24', 'BRD 3.5.11.22') }, async ({ api }) => {
      const options = await api.get(REASSIGNEES, { pathParams: { targetId }, params: { limit: 100 } });
      await expect(options).toHaveStatus(200);
      expect((await options.json()).data.items.map((p: { userId: string }) => p.userId)).toContain(colleague);
      const res = await api.post(REQUESTS, { pathParams: { targetId }, data: { assigneeUserId: colleague, reason: 'QA hand-over' } });
      await expect(res).toHaveStatus(201);
      approvalRequestId = (await res.json()).data.approvalRequestId;
    });

  });

  test('APPROVALS-E2E-008 step 4, the routed reviewer (the direct Sales Manager, else the Sales Head): approves it and the target moves to the colleague', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.24', 'BRD 3.5.12.3', 'BRD 3.5.12') }, async ({ api, as }) => {
    const expected = await reassignmentReviewer(api, executive);
    const reviewer = as(await roleOf(as, expected));
    const asked = await request(reviewer, approvalRequestId);
    expect(asked).toMatchObject({ requestType: 'TARGET_REASSIGNMENT', status: 'PENDING', subject: null, approver: { userId: expected }, targetReassignment: { targetId, currentAssignee: { userId: executive }, proposedAssignee: { userId: colleague }, reason: 'QA hand-over' } });
    const res = await reviewer.post(APPROVE, { pathParams: { approvalRequestId }, data: {}, headers: await headers(reviewer, approvalRequestId) });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ status: 'APPROVED', admissionState: null });
    const target = await api.get(TARGET, { pathParams: { targetId } });
    await expect(target).toHaveStatus(200);
    expect((await target.json()).data).toMatchObject({ assignee: { userId: colleague }, pendingReassignment: null });
  });
});
