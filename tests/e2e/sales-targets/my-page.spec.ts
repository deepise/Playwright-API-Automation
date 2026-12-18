/**
 * My Page journeys: from assignment to a paid bank, and the detours on the way.
 * Sources: BRD 2.8.24, 2.8.25, 3.5.11.13 to 3.5.11.24.
 * Runs as the BRD's actors: the SuperAdmin assigns, confirms payment (Super Admin only, BRD 3.5.11.24) and reassigns;
 * the Sales Executive, as the assignee, works their own target: stages, hold, reopen and sending the payment details
 * (BRD 3.5.11.18, 3.5.11.19, 3.5.11.23). Creates the second Sales user it needs. Needs saved organisation details.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { deactivateUser, newSalesUser } from '../../../config/apps/banking/test-users';
import { userIdOf } from '../../../config/apps/banking/routing';

const SUMMARY = '/api/v1/sales/targets/summary';
const REOPEN = '/api/v1/sales/targets/{targetId}/reopen';
const REASSIGN = '/api/v1/sales/targets/{targetId}/reassign';
const CLIENT = '/api/v1/sales/clients/{tenantId}';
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
const PAYMENT_SEND = '/api/v1/sales/targets/{targetId}/payment-details/send';
const PAYMENT_CONFIRM = '/api/v1/sales/targets/{targetId}/payment/confirm';
const CLIENT_DEACTIVATE = '/api/v1/sales/clients/{tenantId}/deactivate';

/** Takes a new bank through the sales flow until Confirm Payment makes it ACTIVE (BRD 2.8.24). Needs the organisation details. */
async function newActiveBank(api: ApiClient): Promise<Bank & { targetId: string }> {
  const bank = await newProspect(api);
  const targetId = await newTarget(api, bank.prospectId);
  await moveStage(api, targetId, 'SUBSCRIPTION_REQUESTED');
  const sent = await api.post(PAYMENT_SEND, { pathParams: { targetId }, data: { recipient: 'PRIMARY' }, headers: { 'Idempotency-Key': random.uuid() } });
  await expect(sent).toHaveStatus(200);
  const paid = await api.post(PAYMENT_CONFIRM, { pathParams: { targetId }, headers: { 'If-Match': await targetEtag(api, targetId) } });
  await expect(paid).toHaveStatus(200);
  return { ...bank, targetId };
}

/** Clean-up: an active bank cannot be deleted, so it is archived (INACTIVE). */
async function archiveClient(api: ApiClient, tenantId: string) {
  await api.post(CLIENT_DEACTIVATE, { pathParams: { tenantId }, headers: { 'Idempotency-Key': random.uuid() } });
}

async function details(api: ApiClient, targetId: string) {
  const res = await api.get(TARGET, { pathParams: { targetId } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}

test.describe('My Page flows', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-E2E-001 the assignee works a prospect through the stages and sends the payment details; the Super Admin confirms it and it becomes a client', { tag: ['@e2e', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 2.8.24', 'BRD 2.8.25', 'BRD 3.5.11.23', 'BRD 3.5.11.24') }, async ({ api, as }) => {
    const executive = as('sales-executive');
    const bank = await newProspect(api);
    const notYet = await api.get(CLIENT, { pathParams: { tenantId: bank.tenantId } });
    await expect(notYet).toHaveStatus(404);
    await expect(notYet).toHaveAppCode('4125');
    await expect(notYet).toNotLeak();

    const targetId = await newTarget(api, bank.prospectId, await userIdOf(executive));
    for (const stage of ['CONTACTED', 'DEMO_REQUESTED', 'PROPOSAL_SENT', 'UNDER_NEGOTIATION', 'SUBSCRIPTION_REQUESTED']) {
      expect((await moveStage(executive, targetId, stage)).stage.code).toBe(stage);
    }
    const sent = await executive.post(PAYMENT_SEND, { pathParams: { targetId }, data: { recipient: 'PRIMARY' }, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(sent).toHaveStatus(200);
    expect((await details(executive, targetId)).displayStatus).toBe('AWAITING_PAYMENT');
    const paid = await api.post(PAYMENT_CONFIRM, { pathParams: { targetId }, headers: { 'If-Match': await targetEtag(api, targetId) } });
    await expect(paid).toHaveStatus(200);

    const client = await api.get(CLIENT, { pathParams: { tenantId: bank.tenantId } });
    await expect(client).toHaveStatus(200);
    expect((await client.json()).data.hrAdmin?.state ?? 'NOT_INVITED').toBe('NOT_INVITED');
    const listed = await api.get(TARGETS, { params: { search: bank.tenantCode } });
    await expect(listed).toHaveStatus(200);
    expect((await listed.json()).data.items, 'a completed target leaves My Page').toEqual([]);
    await archiveClient(api, bank.tenantId);
  });

  test('SALES-TARGETS-E2E-002 the assignee puts a target on hold, resumes it, loses it and reopens it for themself', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.24', 'BRD 3.5.11.18', 'BRD 3.5.11.19') }, async ({ api, as }) => {
    const executive = as('sales-executive');
    const me = await userIdOf(executive);
    const bank = await newProspect(api);
    const targetId = await newTarget(api, bank.prospectId, me);
    await moveStage(executive, targetId, 'CONTACTED');
    await moveStage(executive, targetId, 'ON_HOLD', 'QA hold');
    expect((await moveStage(executive, targetId, 'DEMO_REQUESTED')).targetStatus, 'resumed at a later stage').toBe('OPEN');
    await moveStage(executive, targetId, 'LOST', 'QA lost');

    const back = await executive.post(REOPEN, { pathParams: { targetId }, data: { reason: 'QA back' }, headers: { 'If-Match': await targetEtag(executive, targetId) } });
    await expect(back).toHaveStatus(200);
    const after = await details(executive, targetId);
    expect(after).toMatchObject({ targetStatus: 'OPEN', stage: { code: 'NEW' }, assignee: { userId: me } });
    expect(after.events.map((e: { eventType: string }) => e.eventType)).toEqual(expect.arrayContaining(['STAGE_CHANGED', 'CLOSED', 'REOPENED']));
    await moveStage(api, targetId, 'LOST', 'QA clean-up');
    await archiveProspect(api, bank.prospectId);
  });

  test('SALES-TARGETS-E2E-003 a reassigned target moves to the new person\'s figures', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.24', 'BRD 3.5.11.16', 'BRD 3.5.11.21') }, async ({ api, mail }) => {
    const { userId: next } = await newSalesUser(api, mail);
    const bank = await newProspect(api);
    const targetId = await newTarget(api, bank.prospectId);
    try {
      const owns = async (assigneeUserId: string) => {
        const res = await api.get(TARGETS, { params: { search: bank.tenantCode, assigneeUserId } });
        await expect(res).toHaveStatus(200);
        return (await res.json()).data.items.length;
      };
      const first = (await details(api, targetId)).assignee.userId;
      expect([await owns(first), await owns(next)]).toEqual([1, 0]);
      const moved = await api.post(REASSIGN, { pathParams: { targetId }, data: { assigneeUserId: next }, headers: { 'If-Match': await targetEtag(api, targetId) } });
      await expect(moved).toHaveStatus(200);
      expect([await owns(first), await owns(next)]).toEqual([0, 1]);
      const summary = await api.get(SUMMARY, { params: { assigneeUserId: next } });
      await expect(summary).toHaveStatus(200);
      expect((await summary.json()).data.total).toBeGreaterThanOrEqual(1);
    } finally {
      await moveStage(api, targetId, 'LOST', 'QA clean-up');
      await archiveProspect(api, bank.prospectId);
      await deactivateUser(api, next);
    }
  });
});
