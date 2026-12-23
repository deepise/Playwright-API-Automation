/**
 * A bank's life as a client, and what an executive sees of a client that is not theirs.
 * Sources: BRD 2.8.25, 3.5.11.27 to 3.5.11.35.
 * Runs as: SuperAdmin and Sales Executive. The assignee works the target and sends the payment details; the Super Admin
 * confirms it, archives and restores. Creates the executive who owns the client. Needs saved organisation details.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { userIdOf } from '../../../config/apps/banking/routing';
import { deactivateUser, newSalesUser } from '../../../config/apps/banking/test-users';

const CLIENTS = '/api/v1/sales/clients';
const CLIENT = '/api/v1/sales/clients/{tenantId}';
const CLIENT_RESTORE = '/api/v1/sales/clients/{tenantId}/restore';
const INVITE = '/api/v1/sales/clients/{tenantId}/hr-admin-invitation';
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

/**
 * Takes a new bank through the sales flow until Confirm Payment makes it ACTIVE (BRD 2.8.24). Needs the organisation
 * details. The Super Admin (`api`) assigns the target and confirms the payment (Super Admin only, BRD 3.5.11.24). The
 * assignee works the target and sends the payment details (BRD 3.5.11.18, 3.5.11.23): pass their client; a user id
 * (someone a test invited, who cannot sign in) or nothing leaves that to the Super Admin, who may act on any target.
 */
async function newActiveBank(api: ApiClient, assignee?: ApiClient | string): Promise<Bank & { targetId: string }> {
  const worker = typeof assignee === 'object' ? assignee : api;
  const assigneeUserId = typeof assignee === 'object' ? await userIdOf(assignee) : assignee;
  const bank = await newProspect(api);
  const targetId = await newTarget(api, bank.prospectId, assigneeUserId);
  await moveStage(worker, targetId, 'SUBSCRIPTION_REQUESTED');
  const sent = await worker.post(PAYMENT_SEND, { pathParams: { targetId }, data: { recipient: 'PRIMARY' }, headers: { 'Idempotency-Key': random.uuid() } });
  await expect(sent).toHaveStatus(200);
  const paid = await api.post(PAYMENT_CONFIRM, { pathParams: { targetId }, headers: { 'If-Match': await targetEtag(api, targetId) } });
  await expect(paid).toHaveStatus(200);
  return { ...bank, targetId };
}

/** Clean-up: an active bank cannot be deleted, so it is archived (INACTIVE). */
async function archiveClient(api: ApiClient, tenantId: string) {
  await api.post(CLIENT_DEACTIVATE, { pathParams: { tenantId }, headers: { 'Idempotency-Key': random.uuid() } });
}

const key = () => ({ 'Idempotency-Key': random.uuid() });
const person = () => ({ firstName: 'QA', lastName: 'Admin', email: random.email(), countryCode: '+91', mobileNumber: `98${random.digits(8)}` });
async function details(api: ApiClient, tenantId: string) {
  const res = await api.get(CLIENT, { pathParams: { tenantId } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}

test.describe('Client lifecycle', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-E2E-001 a client gets an HR Admin invitation, is archived and comes back with it', { tag: ['@e2e', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 2.8.25', 'BRD 3.5.11.31', 'BRD 3.5.11.34', 'BRD 3.5.11.35') }, async ({ api, as }) => {
    const { tenantId, tenantCode } = await newActiveBank(api, as('sales-executive'));
    const invited = await api.post(INVITE, { pathParams: { tenantId }, data: person(), headers: key() });
    await expect(invited).toHaveStatus(201);
    const { invitationId } = (await invited.json()).data;

    const off = await api.post(CLIENT_DEACTIVATE, { pathParams: { tenantId }, headers: key() });
    await expect(off).toHaveStatus(200);
    const gone = await api.get(CLIENTS, { params: { search: tenantCode } });
    await expect(gone).toHaveStatus(200);
    expect((await gone.json()).data).toEqual([]);
    expect((await details(api, tenantId)).hrAdmin.invitation, 'archiving leaves the invitation pending').toMatchObject({ invitationId, status: 'PENDING' });

    const on = await api.post(CLIENT_RESTORE, { pathParams: { tenantId }, headers: key() });
    await expect(on).toHaveStatus(200);
    const back = await api.get(CLIENTS, { params: { search: tenantCode } });
    await expect(back).toHaveStatus(200);
    expect((await back.json()).data[0]).toMatchObject({ tenantId, status: 'ACTIVE', hrAdminState: 'INVITED' });
    await archiveClient(api, tenantId);
  });
});

// @security on the flow, not on one step: a step run alone has nothing from the steps before it.
test.describe('A client seen by another role', { tag: ['@sales-clients', '@security'] }, () => {
  test.describe.configure({ mode: 'serial' });
  // Each step runs as its own role; a beforeAll would run as the role of the first test it serves.
  let owner = '';
  let bank: Awaited<ReturnType<typeof newActiveBank>> | undefined;

  // Also after a failed step. `as`: a hook runs as the role of the test it serves.
  test.afterAll(async ({ as }) => {
    const admin = as('super-admin');
    if (bank) await archiveClient(admin, bank.tenantId);
    if (owner) await deactivateUser(admin, owner);
  });

  test.describe('step 1, Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-CLIENTS-E2E-002 step 1, Sales Executive: opens the client list', { tag: ['@e2e', '@regression'], annotation: requirement('BRD 2.8.25') }, async ({ api }) => {
      const res = await api.get(CLIENTS);
      await expect(res).toHaveStatus(200);
    });

  });

  test('SALES-CLIENTS-E2E-003 step 2, Super Admin: onboards a client that belongs to a new executive', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.25') }, async ({ api, mail }) => {
    owner = (await newSalesUser(api, mail)).userId;
    bank = await newActiveBank(api, owner);
    expect((await details(api, bank.tenantId)).relationship.executive.userId).toBe(owner);
  });

  test.describe('step 3, Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-CLIENTS-E2E-004 step 3, Sales Executive: sees the client with masked contacts and cannot invite its HR Admin (403 / 2008)', { tag: ['@e2e', '@regression'], annotation: requirement('BRD 3.5.11.27', 'BRD 3.5.11.30', 'BRD 3.5.11.31') }, async ({ api }) => {
      const res = await api.get(CLIENT, { pathParams: { tenantId: bank!.tenantId } });
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data.contactsMasked).toBe(true);
      expect(data.primaryContact.email).not.toMatch(/^qa.*@example\.test$/i);
      expect(data.primaryContact.mobileNumber).toBeNull();
      expect(data.allowedActions).toEqual([]);
      const invite = await api.post(INVITE, { pathParams: { tenantId: bank!.tenantId }, data: person(), headers: key() });
      await expect(invite).toHaveStatus(403);
      await expect(invite).toHaveAppCode('2008');
      await expect(invite).toNotLeak();
    });

  });
});
