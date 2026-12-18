/**
 * Tenant journeys across endpoints.
 * Sources: BRD 2.8.24, 2.8.25, 2.8.32 to 2.8.36.
 * Runs as: SuperAdmin. Every bank created here is archived at the end.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const DETAILS = '/api/v1/tenants/{tenantId}/bank-details';
const FACT_SHEET = '/api/v1/tenants/{tenantId}/fact-sheet';
const REGIONS = '/api/v1/tenants/{tenantId}/regions';
const REGION = '/api/v1/tenants/{tenantId}/regions/{regionId}';
const BRANCHES = '/api/v1/tenants/{tenantId}/regions/{regionId}/branches';
const BRANCH = '/api/v1/tenants/{tenantId}/branches/{branchId}';
const INVITE = '/api/v1/tenants/{tenantId}/user-invitations';
const USERS = '/api/v1/tenants/{tenantId}/users';
const SUMMARY = '/api/v1/tenants/{tenantId}/users/summary';
const CLIENT_RESTORE = '/api/v1/sales/clients/{tenantId}/restore';
const CATALOGUE = '/api/v1/tenants/catalogues/{catalogue}';
const CATALOGUE_OFF = '/api/v1/tenants/catalogues/{catalogue}/{entryId}/deactivate';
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
async function newActiveBank(api: ApiClient, assigneeUserId?: string): Promise<Bank & { targetId: string }> {
  const bank = await newProspect(api);
  const targetId = await newTarget(api, bank.prospectId, assigneeUserId);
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

/** The bank's workspace is provisioned in the background: 503 / 4200 until it is ready (BRD 2.8.33). */
async function waitForWorkspace(api: ApiClient, tenantId: string) {
  await expect
    .poll(async () => (await api.get(FACT_SHEET, { pathParams: { tenantId } })).status(), { message: 'bank workspace ready', timeout: 120_000, intervals: [2_000, 5_000] })
    .toBe(200);
}

const key = () => ({ 'Idempotency-Key': random.uuid() });
const active: string[] = [];

test.afterEach(async ({ api }) => {
  for (const tenantId of active.splice(0)) await archiveClient(api, tenantId);
});

test.describe('Tenant flows', { tag: '@tenants' }, () => {
  test('TENANTS-E2E-001 a new bank is onboarded, builds its structure and invites its first branch manager', { tag: ['@e2e', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 2.8.24', 'BRD 2.8.33', 'BRD 2.8.34', 'BRD 2.8.35', 'BRD 2.8.36') }, async ({ api }) => {
    test.setTimeout(300_000);
    const bank = await newProspect(api);
    const refused = await api.get(DETAILS, { pathParams: { tenantId: bank.tenantId } });
    await expect(refused).toHaveStatus(403);
    await expect(refused).toHaveAppCode('4002');
    await expect(refused).toNotLeak();

    await archiveProspect(api, bank.prospectId);
    const live = await newActiveBank(api);
    active.push(live.tenantId);
    const pathParams = { tenantId: live.tenantId };
    await waitForWorkspace(api, live.tenantId);

    const region = await api.post(REGIONS, { pathParams, data: { regionCode: `QA_${random.string(8).toUpperCase()}`, regionName: `QA Region ${random.string(6)}` }, headers: key() });
    await expect(region).toHaveStatus(201);
    const { regionId } = (await region.json()).data;
    const branch = await api.post(BRANCHES, {
      pathParams: { ...pathParams, regionId },
      data: { branchCode: `QA_${random.string(8).toUpperCase()}`, branchName: `QA Branch ${random.string(6)}`, address: '1 QA Street', city: 'QA City', pincode: '411001' },
      headers: key(),
    });
    await expect(branch).toHaveStatus(201);
    const { branchId } = (await branch.json()).data;

    const details = await api.get(DETAILS, { pathParams });
    await expect(details).toHaveStatus(200);
    expect((await details.json()).data).toMatchObject({ organisationStatus: 'ACTIVE', organisation: { branchCount: { value: 1 } } });

    const invited = await api.post(INVITE, {
      pathParams,
      data: { firstName: 'QA', lastName: 'Manager', email: random.email(), countryCode: '+91', mobileNumber: `98${random.digits(8)}`, assignments: [{ roleCode: 'BANK_BRANCH_MANAGER', scopeType: 'BRANCH', branchIds: [branchId] }] },
      headers: key(),
    });
    await expect(invited).toHaveStatus(201);
    const { userId } = (await invited.json()).data;
    const byBranch = await api.get(USERS, { pathParams, params: { branchId } });
    await expect(byBranch).toHaveStatus(200);
    expect((await byBranch.json()).data.map((u: { userId: string }) => u.userId)).toEqual([userId]);
    const summary = await api.get(SUMMARY, { pathParams });
    await expect(summary).toHaveStatus(200);
    expect((await summary.json()).data).toMatchObject({ pending: { total: 1 }, regionCount: 1, branchCount: 1 });
  });

  test('TENANTS-E2E-002 a region is closed: its branch is moved away first, and the branch survives', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.34') }, async ({ api }) => {
    test.setTimeout(300_000);
    const live = await newActiveBank(api);
    active.push(live.tenantId);
    const pathParams = { tenantId: live.tenantId };
    await waitForWorkspace(api, live.tenantId);
    const ids: { regionId: string; etag: string }[] = [];
    for (let i = 0; i < 2; i++) {
      const res = await api.post(REGIONS, { pathParams, data: { regionCode: `QA_${random.string(8).toUpperCase()}`, regionName: `QA Region ${random.string(6)}` }, headers: key() });
      await expect(res).toHaveStatus(201);
      ids.push({ regionId: (await res.json()).data.regionId, etag: res.headers()['etag'] ?? '' });
    }
    const [from, to] = ids as [(typeof ids)[0], (typeof ids)[0]];
    const branch = await api.post(BRANCHES, {
      pathParams: { ...pathParams, regionId: from.regionId },
      data: { branchCode: `QA_${random.string(8).toUpperCase()}`, branchName: `QA Branch ${random.string(6)}`, address: '1 QA Street', city: 'QA City', pincode: '411001' },
      headers: key(),
    });
    await expect(branch).toHaveStatus(201);
    const { branchId } = (await branch.json()).data;

    const close = () => api.patch(REGION, { pathParams: { ...pathParams, regionId: from.regionId }, data: { status: 'INACTIVE' }, headers: { 'If-Match': from.etag } });
    const blocked = await close();
    await expect(blocked).toHaveStatus(409);
    await expect(blocked).toHaveAppCode('4214');
    await expect(blocked).toNotLeak();
    const moved = await api.patch(BRANCH, { pathParams: { ...pathParams, branchId }, data: { regionId: to.regionId }, headers: { 'If-Match': branch.headers()['etag'] ?? '' } });
    await expect(moved).toHaveStatus(200);
    const closed = await close();
    await expect(closed).toHaveStatus(200);

    const list = await api.get(REGIONS, { pathParams });
    await expect(list).toHaveStatus(200);
    const { regions } = (await list.json()).data;
    expect(regions.map((r: { regionId: string }) => r.regionId)).toEqual([to.regionId]);
    expect(regions[0].branches).toEqual([expect.objectContaining({ branchId, status: 'ACTIVE' })]);
  });

  test('TENANTS-E2E-003 archiving a bank closes its administration until it is restored', { tag: ['@e2e', '@regression', '@security', '@destructive'], annotation: requirement('BRD 2.8.25', 'BRD 2.8.33') }, async ({ api }) => {
    test.setTimeout(300_000);
    const live = await newActiveBank(api);
    active.push(live.tenantId);
    const pathParams = { tenantId: live.tenantId };
    const open = await api.get(DETAILS, { pathParams });
    await expect(open).toHaveStatus(200);
    const off = await api.post(CLIENT_DEACTIVATE, { pathParams, headers: key() });
    await expect(off).toHaveStatus(200);
    const refused = await api.get(DETAILS, { pathParams });
    await expect(refused).toHaveStatus(403);
    await expect(refused).toHaveAppCode('4002');
    await expect(refused).toNotLeak();
    const on = await api.post(CLIENT_RESTORE, { pathParams, headers: key() });
    await expect(on).toHaveStatus(200);
    const again = await api.get(DETAILS, { pathParams });
    await expect(again).toHaveStatus(200);
    expect((await again.json()).data.bank.tenantCode.value).toBe(live.tenantCode);
  });

  test('TENANTS-E2E-004 a deactivated lead source is no longer offered and a new prospect cannot use it', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.32', 'BRD 2.8.23') }, async ({ api }) => {
    const made = await api.post(CATALOGUE, { pathParams: { catalogue: 'lead-sources' }, data: { code: `QA_${random.string(10).toUpperCase()}`, name: `QA ${random.string(8)}` }, headers: key() });
    await expect(made).toHaveStatus(201);
    const { entryId } = (await made.json()).data;
    const offered = await api.get(META);
    await expect(offered).toHaveStatus(200);
    expect((await offered.json()).data.leadSources.map((s: { id: string }) => s.id)).toContain(entryId);

    const off = await api.post(CATALOGUE_OFF, { pathParams: { catalogue: 'lead-sources', entryId }, data: {}, headers: { ...key(), 'If-Match': made.headers()['etag'] ?? '' } });
    await expect(off).toHaveStatus(200);
    const after = await api.get(META);
    expect((await after.json()).data.leadSources.map((s: { id: string }) => s.id)).not.toContain(entryId);
    const body = await prospectBody(api);
    const res = await api.post(PROSPECTS, { data: { ...body, sales: { ...body.sales, leadSourceId: entryId } }, headers: key() });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('4012');
    await expect(res).toNotLeak();
  });
});
