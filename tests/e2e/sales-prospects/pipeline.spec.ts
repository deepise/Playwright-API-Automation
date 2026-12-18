/**
 * Sales Pipeline journeys across endpoints.
 * Sources: BRD 2.8.23, 2.8.24, 3.5.11.1, 3.5.11.2, 3.5.11.11.
 * Runs as: SuperAdmin, Sales Manager and Sales Executive (each test says which); a target is worked by its assignee,
 * the Sales Executive (BRD 3.5.11.18). Everything created is archived or withdrawn.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { userIdOf } from '../../../config/apps/banking/routing';

const ASSIGN = '/api/v1/sales/prospects/{prospectId}/assign-owner';
const OWNERS = '/api/v1/sales/prospects/eligible-owners';
const RESTORE = '/api/v1/sales/prospects/{prospectId}/restore';
const WITHDRAW = '/api/v1/sales/prospects/{prospectId}/withdraw';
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

const both = (etag: string) => ({ 'If-Match': etag, 'Idempotency-Key': random.uuid() });
async function current(api: ApiClient, prospectId: string) {
  const res = await api.get(PROSPECT, { pathParams: { prospectId } });
  await expect(res).toHaveStatus(200);
  return { data: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}
const sections = (p: any, leadRating: string = p.leadRating) => ({ bank: p.bank, address: p.address, organisation: p.organisation, primaryContact: p.primaryContact, sales: { leadSourceId: p.leadSource.id, leadRating } });

test.describe('Sales pipeline as a Super Admin', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-E2E-001 a prospect is created, given an owner, corrected, dropped and brought back with its owner', { tag: ['@e2e', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 2.8.23') }, async ({ api }) => {
    const { prospectId } = await newProspect(api);
    const options = await api.get(OWNERS, { params: { limit: 1 } });
    await expect(options).toHaveStatus(200);
    const ownerUserId = (await options.json()).data.items[0].userId;
    const owned = await api.post(ASSIGN, { pathParams: { prospectId }, data: { ownerUserId }, headers: both((await current(api, prospectId)).etag) });
    await expect(owned).toHaveStatus(200);

    const before = await current(api, prospectId);
    const edited = await api.patch(PROSPECT, { pathParams: { prospectId }, data: sections(before.data, 'HOT'), headers: both(before.etag) });
    await expect(edited).toHaveStatus(200);
    const dropped = await api.post(ARCHIVE, { pathParams: { prospectId }, data: { reasonNote: 'QA dropped' }, headers: both(edited.headers()['etag'] ?? '') });
    await expect(dropped).toHaveStatus(200);
    const back = await api.post(RESTORE, { pathParams: { prospectId }, data: {}, headers: both(dropped.headers()['etag'] ?? '') });
    await expect(back).toHaveStatus(200);
    expect((await current(api, prospectId)).data).toMatchObject({ leadRating: 'HOT', archivedAt: null, currentOwner: { userId: ownerUserId }, admissionState: 'ACCEPTED' });
    await archiveProspect(api, prospectId);
  });

  test('SALES-PROSPECTS-E2E-002 an open target locks the prospect; its assignee losing it returns the prospect to the backlog', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.23', 'BRD 2.8.24', 'BRD 3.5.11.11', 'BRD 3.5.11.18') }, async ({ api, as }) => {
    const executive = as('sales-executive');
    const { prospectId, tenantCode } = await newProspect(api);
    const inBacklog = async () => {
      const res = await api.get(PROSPECTS, { params: { search: tenantCode, backlog: 'true', archiveStatus: 'ACTIVE' } });
      await expect(res).toHaveStatus(200);
      return (await res.json()).data.items.some((i: { prospectId: string }) => i.prospectId === prospectId);
    };
    expect(await inBacklog()).toBe(true);

    const targetId = await newTarget(api, prospectId, await userIdOf(executive));
    expect(await inBacklog()).toBe(false);
    const locked = await current(api, prospectId);
    expect(locked.data.target.targetId).toBe(targetId);
    expect(locked.data.currentOwner.userId).toBe(locked.data.target.assigneeUserId);
    const rating = await api.patch(PROSPECT, { pathParams: { prospectId }, data: sections(locked.data, 'COLD'), headers: both(locked.etag) });
    await expect(rating).toHaveStatus(409);
    await expect(rating).toHaveAppCode('4112');
    await expect(rating).toNotLeak();
    const drop = await api.post(ARCHIVE, { pathParams: { prospectId }, data: { reasonNote: 'QA' }, headers: both(locked.etag) });
    await expect(drop).toHaveStatus(409);
    await expect(drop).toHaveAppCode('4103');
    await expect(drop).toNotLeak();

    // The assignee works the target (BRD 3.5.11.18).
    await moveStage(executive, targetId, 'LOST', 'QA lost');
    expect(await inBacklog()).toBe(true);
    expect((await current(api, prospectId)).data).toMatchObject({ salesStage: 'LOST', prospectStatus: 'LOST', target: null });
    await archiveProspect(api, prospectId);
  });
});

test.describe('Sales pipeline across roles', { tag: '@sales-prospects' }, () => {
  test.describe.configure({ mode: 'serial' });
  // Each step runs as its own role. (A beforeAll would run as the role of the first test it serves, not of its describe.)
  let bank: Bank = { prospectId: '', tenantId: '', tenantCode: '' };

  test('SALES-PROSPECTS-E2E-003 step 1, Super Admin: creates an active prospect', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.23', 'BRD 3.5.11.1') }, async ({ api }) => {
    bank = await newProspect(api);
    expect((await current(api, bank.prospectId)).data).toMatchObject({ admissionState: 'ACCEPTED', archivedAt: null });
  });

  test.describe('step 2, Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-PROSPECTS-E2E-004 step 2, Sales Executive: opens an active prospect that somebody else created', { tag: ['@e2e', '@regression'], annotation: requirement('BRD 3.5.11.2', 'BRD 3.5.11.4') }, async ({ api }) => {
      test.fixme(true, 'conflict: BRD 3.5.11.2 and 3.5.11.4 (2026-10-30) show every active prospect to every Sales role, the spec and BRD 2.8.23 limit an executive to their own');
      const res = await api.get(PROSPECT, { pathParams: { prospectId: bank.prospectId } });
      await expect(res).toHaveStatus(200);
    });

  });

  test('SALES-PROSPECTS-E2E-005 step 3, Super Admin: archives the prospect again', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8') }, async ({ api }) => {
    await archiveProspect(api, bank.prospectId);
    expect((await current(api, bank.prospectId)).data.archivedAt).toBeTruthy();
  });
});

test.describe('Sales pipeline as a Sales Manager', { tag: '@sales-prospects' }, () => {
  test.use({ role: 'sales-manager' });
  test('SALES-PROSPECTS-E2E-006 a manager\'s prospect is submitted for review', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1', 'BRD 3.5.11.0') }, async ({ api }) => {
    test.fixme(true, 'conflict: BRD 3.5.11.1 and 3.5.11.0 A1 send a manager\'s prospect to review, the spec and BRD 2.8.23 create it ACCEPTED');
    const res = await api.post(PROSPECTS, { data: await prospectBody(api), headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ admissionState: 'PENDING_REVIEW', currentOwner: null });
    const off = await api.post(WITHDRAW, { pathParams: { prospectId: data.prospectId }, data: {}, headers: both((await current(api, data.prospectId)).etag) });
    await expect(off).toHaveStatus(200);
  });
});
