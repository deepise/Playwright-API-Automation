/**
 * Regions and branches of a bank, and their import.
 * Sources: BRD 3.5.4.14 to 3.5.4.20; flow 2.8.34.
 * Runs as: SuperAdmin.
 *
 * The file onboards its own QA bank through the sales flow and archives it at the end (regions and branches
 * cannot be deleted). Tests run in order in one worker and share a region and a branch, because the BRD allows
 * 20 writes per user, route and minute.
 * Not tested: 409 / 4208 (users assigned to the unit); a test cannot create an ACTIVE bank user.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const REGIONS = '/api/v1/tenants/{tenantId}/regions';
const REGION = '/api/v1/tenants/{tenantId}/regions/{regionId}';
const BRANCHES = '/api/v1/tenants/{tenantId}/regions/{regionId}/branches';
const BRANCH = '/api/v1/tenants/{tenantId}/branches/{branchId}';
const VALIDATE = '/api/v1/tenants/{tenantId}/regions-branches/import/validate';
const APPLY = '/api/v1/tenants/{tenantId}/regions-branches/import/apply';
const FACT_SHEET = '/api/v1/tenants/{tenantId}/fact-sheet';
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

/** Well-formed values that nothing has. */
const STALE_RG = `"rg1.${'A'.repeat(43)}"`;
const STALE_BR = `"br1.${'A'.repeat(43)}"`;
const DIGEST = `vd1.${'A'.repeat(43)}`;

const code = () => `QA_${random.string(8).toUpperCase()}`;
const regionBody = () => ({ regionCode: code(), regionName: `QA Region ${random.string(8)}` });
const branchBody = () => ({ branchCode: code(), branchName: `QA Branch ${random.string(8)}`, address: '1 QA Street', city: 'QA City', pincode: '411001' });
const importRow = () => ({ ...regionBody(), ...branchBody() });

let bank = { prospectId: '', tenantId: '', tenantCode: '' };
let prospect = { prospectId: '', tenantId: '', tenantCode: '' };
let region = { regionId: '', regionCode: '', regionName: '' };
let branch = { branchId: '', branchCode: '', branchName: '' };

const inBank = (extra: Record<string, string> = {}) => ({ tenantId: bank.tenantId, ...extra });
const key = () => ({ 'Idempotency-Key': random.uuid() });

const createRegion = (api: ApiClient, data: unknown) => api.post(REGIONS, { pathParams: inBank(), data, headers: key() });
const createBranch = (api: ApiClient, data: unknown, regionId = region.regionId) => api.post(BRANCHES, { pathParams: inBank({ regionId }), data, headers: key() });

async function newRegion(api: ApiClient) {
  const res = await createRegion(api, regionBody());
  await expect(res).toHaveStatus(201);
  return { ...(await res.json()).data, etag: res.headers()['etag'] ?? '' };
}
async function newBranch(api: ApiClient, regionId = region.regionId) {
  const res = await createBranch(api, branchBody(), regionId);
  await expect(res).toHaveStatus(201);
  return { ...(await res.json()).data, etag: res.headers()['etag'] ?? '' };
}

interface Unit {
  regionId: string;
  regionCode: string;
  regionName: string;
  status: string;
  version: string;
  branches: { branchId: string; branchCode: string; status: string; version: string }[];
}
async function list(api: ApiClient, params: Record<string, string | number> = { status: 'ALL', limit: 200 }) {
  const res = await api.get(REGIONS, { pathParams: inBank(), params });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data as { regions: Unit[]; counts: Record<'regions' | 'branches', Record<'total' | 'active' | 'inactive', number>>; nextCursor: string | null; returned: { regions: number } };
}
/** The unit's current version, to send as If-Match. */
const regionVersion = async (api: ApiClient, regionId = region.regionId) => (await list(api)).regions.find((r) => r.regionId === regionId)?.version ?? '';
const branchVersion = async (api: ApiClient, branchId = branch.branchId) => (await list(api)).regions.flatMap((r) => r.branches).find((b) => b.branchId === branchId)?.version ?? '';

const patchRegion = async (api: ApiClient, data: unknown, regionId = region.regionId) => api.patch(REGION, { pathParams: inBank({ regionId }), data, headers: { 'If-Match': await regionVersion(api, regionId) } });
const patchBranch = async (api: ApiClient, data: unknown, branchId = branch.branchId) => api.patch(BRANCH, { pathParams: inBank({ branchId }), data, headers: { 'If-Match': await branchVersion(api, branchId) } });
const validate = (api: ApiClient, rows: unknown) => api.post(VALIDATE, { pathParams: inBank(), data: { rows } });
const apply = (api: ApiClient, rows: unknown, validationDigest: unknown) => api.post(APPLY, { pathParams: inBank(), data: { rows, validationDigest }, headers: key() });

test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ api }) => {
  test.setTimeout(240_000);
  prospect = await newProspect(api);
  bank = await newActiveBank(api);
  await waitForWorkspace(api, bank.tenantId);
  region = await newRegion(api);
  branch = await newBranch(api);
});

test.afterAll(async ({ api }) => {
  if (bank.tenantId) await archiveClient(api, bank.tenantId);
  if (prospect.prospectId) await archiveProspect(api, prospect.prospectId);
});

test.describe('GET /api/v1/tenants/{tenantId}/regions', { tag: '@tenants' }, () => {
  test('TENANTS-API-126 lists the regions with their branches nested, with versions and bank-wide counts', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.4.14', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await api.get(REGIONS, { pathParams: inBank() });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ status: 'ACTIVE', limit: 50, nextCursor: null, capReached: false });
    const found = data.regions.find((r: Unit) => r.regionId === region.regionId);
    expect(found).toMatchObject({ regionCode: region.regionCode, status: 'ACTIVE', assignedUserCount: 0, version: expect.stringMatching(/^"rg1\..+"$/) });
    expect(found.branches).toContainEqual(expect.objectContaining({ branchId: branch.branchId, branchCode: branch.branchCode, version: expect.stringMatching(/^"br1\..+"$/) }));
    for (const unit of ['regions', 'branches']) expect(data.counts[unit].total).toBe(data.counts[unit].active + data.counts[unit].inactive);
  });

  test('TENANTS-API-127 a branch search returns its region with only the matching branch', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.4.14', 'BRD 2.8.34') }, async ({ api }) => {
    const data = await list(api, { q: branch.branchCode.toLowerCase(), status: 'ALL' });
    expect(data.regions.map((r) => r.regionId)).toEqual([region.regionId]);
    expect(data.regions[0]?.branches.map((b) => b.branchId)).toEqual([branch.branchId]);
  });

  test('TENANTS-API-128 regions are paged in code order through the cursor', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.14', 'BRD 2.8.34') }, async ({ api }) => {
    await newRegion(api);
    const all = await list(api);
    const codes: string[] = [];
    let cursor: string | null = null;
    do {
      const page: Awaited<ReturnType<typeof list>> = await list(api, { status: 'ALL', limit: 1, ...(cursor ? { cursor } : {}) });
      expect(page.returned.regions).toBe(1);
      codes.push(page.regions[0]!.regionCode);
      cursor = page.nextCursor;
    } while (cursor && codes.length < all.regions.length + 1);
    expect(codes).toEqual(all.regions.map((r) => r.regionCode));
  });

  test('TENANTS-API-129 a lower-case status is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.14') }, async ({ api }) => {
    const res = await api.get(REGIONS, { pathParams: inBank(), params: { status: 'active' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-130 a limit over 200 is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.14', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await api.get(REGIONS, { pathParams: inBank(), params: { limit: 201 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-131 a malformed cursor is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.14', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await api.get(REGIONS, { pathParams: inBank(), params: { cursor: 'not-a-cursor' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-132 a search over 100 characters is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.14') }, async ({ api }) => {
    const res = await api.get(REGIONS, { pathParams: inBank(), params: { q: 'x'.repeat(101) } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-133 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.14') }, async ({ api }) => {
    const res = await api.get(REGIONS, { pathParams: { tenantId: prospect.tenantId } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-134 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.14') }, async ({ api }) => {
    const res = await api.get(REGIONS, { pathParams: { tenantId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-135 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.14') }, async ({ api }) => {
    const res = await api.get(REGIONS, { pathParams: inBank(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/{tenantId}/regions', { tag: '@tenants' }, () => {
  test('TENANTS-API-136 creates an ACTIVE region; the code is trimmed and upper-cased', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15', 'BRD 2.8.34') }, async ({ api }) => {
    const data = regionBody();
    const res = await createRegion(api, { ...data, regionCode: ` ${data.regionCode.toLowerCase()} ` });
    await expect(res).toHaveStatus(201);
    const created = (await res.json()).data;
    expect(created).toMatchObject({ ...data, status: 'ACTIVE', activeBranchCount: 0, assignedUserCount: 0 });
    expect(res.headers()['etag']).toBe(await regionVersion(api, created.regionId));
  });

  test('TENANTS-API-137 an exact replay returns the original region, another body under the key is refused (409 / 4203)', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15', 'BRD 2.8.34') }, async ({ api }) => {
    const headers = key();
    const data = regionBody();
    const first = await api.post(REGIONS, { pathParams: inBank(), data, headers });
    await expect(first).toHaveStatus(201);
    const replay = await api.post(REGIONS, { pathParams: inBank(), data, headers });
    await expect(replay).toHaveStatus(201);
    expect((await replay.json()).data.regionId).toBe((await first.json()).data.regionId);
    const other = await api.post(REGIONS, { pathParams: inBank(), data: regionBody(), headers });
    await expect(other).toHaveStatus(409);
    await expect(other).toHaveAppCode('4203');
    await expect(other).toNotLeak();
  });

  test('TENANTS-API-138 a region code in use is refused (409 / 4206)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await createRegion(api, { ...regionBody(), regionCode: region.regionCode });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4206');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-139 a region name in use is refused, whatever the letter case (409 / 4206)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15', 'BRD 2.8.34') }, async ({ api }) => {
    const name = (await list(api)).regions.find((r) => r.regionId === region.regionId)!.regionName;
    const res = await createRegion(api, { ...regionBody(), regionName: name.toUpperCase() });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4206');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-140 a code with a space inside is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await createRegion(api, { ...regionBody(), regionCode: 'QA 1' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-141 a code over 30 characters is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await createRegion(api, { ...regionBody(), regionCode: `QA_${'X'.repeat(28)}` });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-142 a missing name is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15') }, async ({ api }) => {
    const res = await createRegion(api, { regionCode: code() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-143 an unknown property is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15') }, async ({ api }) => {
    const res = await createRegion(api, { ...regionBody(), status: 'INACTIVE' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-144 a missing Idempotency-Key is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await api.post(REGIONS, { pathParams: inBank(), data: regionBody() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-145 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15') }, async ({ api }) => {
    const res = await api.post(REGIONS, { pathParams: { tenantId: prospect.tenantId }, data: regionBody(), headers: key() });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-146 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.15') }, async ({ api }) => {
    const res = await api.post(REGIONS, { pathParams: { tenantId: random.uuid() }, data: regionBody(), headers: key() });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-147 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.15') }, async ({ api }) => {
    const res = await api.post(REGIONS, { pathParams: inBank(), data: regionBody(), headers: key(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/tenants/{tenantId}/regions/{regionId}', { tag: '@tenants' }, () => {
  test('TENANTS-API-148 renames a region; the same name again is a no-op', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16', 'BRD 2.8.34') }, async ({ api }) => {
    const regionName = `QA Region ${random.string(8)}`;
    const res = await patchRegion(api, { regionName });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ changedFields: ['regionName'], region: { regionId: region.regionId, regionCode: region.regionCode, regionName } });
    const etag = res.headers()['etag'] ?? '';
    const again = await api.patch(REGION, { pathParams: inBank({ regionId: region.regionId }), data: { regionName }, headers: { 'If-Match': etag } });
    await expect(again).toHaveStatus(200);
    expect((await again.json()).data.changedFields).toEqual([]);
    expect(again.headers()['etag']).toBe(etag);
  });

  test('TENANTS-API-149 deactivates an empty region and reactivates it', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16', 'BRD 2.8.34') }, async ({ api }) => {
    const { regionId } = await newRegion(api);
    const off = await patchRegion(api, { status: 'INACTIVE' }, regionId);
    await expect(off).toHaveStatus(200);
    expect((await off.json()).data).toMatchObject({ changedFields: ['status'], region: { status: 'INACTIVE' } });
    expect((await list(api, { status: 'ACTIVE', limit: 200 })).regions.map((r) => r.regionId)).not.toContain(regionId);
    const on = await patchRegion(api, { status: 'ACTIVE' }, regionId);
    await expect(on).toHaveStatus(200);
    expect((await on.json()).data.region.status).toBe('ACTIVE');
  });

  test('TENANTS-API-150 a region with ACTIVE branches cannot be deactivated (409 / 4214)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await patchRegion(api, { status: 'INACTIVE' });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4214');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-151 another region\'s name is refused (409 / 4206)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16', 'BRD 2.8.34') }, async ({ api }) => {
    const other = await newRegion(api);
    const res = await patchRegion(api, { regionName: other.regionName.toLowerCase() });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4206');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-152 the region code cannot be changed (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await patchRegion(api, { regionCode: code() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-153 an empty body is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16') }, async ({ api }) => {
    const res = await patchRegion(api, {});
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-154 an unknown status is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16') }, async ({ api }) => {
    const res = await patchRegion(api, { status: 'DELETED' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-155 a stale If-Match is refused (412 / 4202)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await api.patch(REGION, { pathParams: inBank({ regionId: region.regionId }), data: { regionName: 'QA Stale' }, headers: { 'If-Match': STALE_RG } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4202');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-156 a missing If-Match is refused (428 / 4201)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16') }, async ({ api }) => {
    const res = await api.patch(REGION, { pathParams: inBank({ regionId: region.regionId }), data: { regionName: 'QA Missing' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4201');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-157 a weak If-Match is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16') }, async ({ api }) => {
    const res = await api.patch(REGION, { pathParams: inBank({ regionId: region.regionId }), data: { regionName: 'QA Weak' }, headers: { 'If-Match': `W/${STALE_RG}` } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-158 an unknown region is not found (404 / 4211)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await api.patch(REGION, { pathParams: inBank({ regionId: random.uuid() }), data: { regionName: 'QA Unknown' }, headers: { 'If-Match': STALE_RG } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4211');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-159 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.16') }, async ({ api }) => {
    const res = await api.patch(REGION, { pathParams: { tenantId: prospect.tenantId, regionId: region.regionId }, data: { regionName: 'QA Prospect' }, headers: { 'If-Match': STALE_RG } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-160 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.16') }, async ({ api }) => {
    const res = await api.patch(REGION, { pathParams: inBank({ regionId: region.regionId }), data: { regionName: 'QA None' }, headers: { 'If-Match': STALE_RG }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/{tenantId}/regions/{regionId}/branches', { tag: '@tenants' }, () => {
  test('TENANTS-API-161 creates an ACTIVE branch under the region', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.17', 'BRD 2.8.34') }, async ({ api }) => {
    const data = branchBody();
    const res = await createBranch(api, data);
    await expect(res).toHaveStatus(201);
    const created = (await res.json()).data;
    expect(created).toMatchObject({ ...data, regionId: region.regionId, regionCode: region.regionCode, status: 'ACTIVE', assignedUserCount: 0 });
    expect(res.headers()['etag']).toBe(await branchVersion(api, created.branchId));
  });

  test('TENANTS-API-162 a branch code in use is refused, in another region too (409 / 4207)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.17', 'BRD 2.8.34') }, async ({ api }) => {
    const other = await newRegion(api);
    const res = await createBranch(api, { ...branchBody(), branchCode: branch.branchCode }, other.regionId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4207');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-163 an INACTIVE region takes no branch (409 / 4210)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.17', 'BRD 2.8.34') }, async ({ api }) => {
    const { regionId } = await newRegion(api);
    const off = await patchRegion(api, { status: 'INACTIVE' }, regionId);
    await expect(off).toHaveStatus(200);
    const res = await createBranch(api, branchBody(), regionId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4210');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-164 a pincode starting with 0 is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.17', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await createBranch(api, { ...branchBody(), pincode: '011001' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-165 a missing address is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.17') }, async ({ api }) => {
    const res = await createBranch(api, { ...branchBody(), address: undefined });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-166 a status property is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.17', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await createBranch(api, { ...branchBody(), status: 'INACTIVE' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-167 a missing Idempotency-Key is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.17') }, async ({ api }) => {
    const res = await api.post(BRANCHES, { pathParams: inBank({ regionId: region.regionId }), data: branchBody() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-168 an unknown region is not found (404 / 4211)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.17', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await createBranch(api, branchBody(), random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4211');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-169 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.17') }, async ({ api }) => {
    const res = await api.post(BRANCHES, { pathParams: { tenantId: prospect.tenantId, regionId: region.regionId }, data: branchBody(), headers: key() });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-170 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.17') }, async ({ api }) => {
    const res = await api.post(BRANCHES, { pathParams: inBank({ regionId: region.regionId }), data: branchBody(), headers: key(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/tenants/{tenantId}/branches/{branchId}', { tag: '@tenants' }, () => {
  test('TENANTS-API-171 edits the name and address', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18', 'BRD 2.8.34') }, async ({ api }) => {
    const data = { branchName: `QA Branch ${random.string(8)}`, address: '2 QA Street', city: 'QA Town', pincode: '411002' };
    const res = await patchBranch(api, data);
    await expect(res).toHaveStatus(200);
    const out = (await res.json()).data;
    expect(out).toMatchObject({ branch: { ...data, branchId: branch.branchId, branchCode: branch.branchCode }, regionMove: null });
    expect(out.changedFields).toContain('branchName');
  });

  test('TENANTS-API-172 moves a branch to another region and reports the move', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18', 'BRD 2.8.34') }, async ({ api }) => {
    const target = await newRegion(api);
    const moved = await newBranch(api);
    const res = await patchBranch(api, { regionId: target.regionId }, moved.branchId);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({
      changedFields: ['regionId'],
      branch: { regionId: target.regionId },
      regionMove: { fromRegionId: region.regionId, toRegionId: target.regionId, toRegionCode: target.regionCode, regionalManagersLosingReach: 0, regionalManagersGainingReach: 0 },
    });
  });

  test('TENANTS-API-173 deactivates and reactivates a branch', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18', 'BRD 2.8.34') }, async ({ api }) => {
    const { branchId } = await newBranch(api);
    const off = await patchBranch(api, { status: 'INACTIVE' }, branchId);
    await expect(off).toHaveStatus(200);
    expect((await off.json()).data).toMatchObject({ changedFields: ['status'], branch: { status: 'INACTIVE' } });
    const on = await patchBranch(api, { status: 'ACTIVE' }, branchId);
    await expect(on).toHaveStatus(200);
    expect((await on.json()).data.branch.status).toBe('ACTIVE');
  });

  test('TENANTS-API-174 a branch cannot move to an INACTIVE region (409 / 4210)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18', 'BRD 2.8.34') }, async ({ api }) => {
    const { regionId } = await newRegion(api);
    const off = await patchRegion(api, { status: 'INACTIVE' }, regionId);
    await expect(off).toHaveStatus(200);
    const res = await patchBranch(api, { regionId });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4210');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-175 a move together with a status is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await patchBranch(api, { regionId: random.uuid(), status: 'INACTIVE' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-176 a move to an unknown region is not found (404 / 4211)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await patchBranch(api, { regionId: random.uuid() });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4211');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-177 the branch code cannot be changed (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18') }, async ({ api }) => {
    const res = await patchBranch(api, { branchCode: code() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-178 an empty body is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18') }, async ({ api }) => {
    const res = await patchBranch(api, {});
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-179 a stale If-Match is refused (412 / 4202)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18') }, async ({ api }) => {
    const res = await api.patch(BRANCH, { pathParams: inBank({ branchId: branch.branchId }), data: { city: 'QA Stale' }, headers: { 'If-Match': STALE_BR } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4202');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-180 a missing If-Match is refused (428 / 4201)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18') }, async ({ api }) => {
    const res = await api.patch(BRANCH, { pathParams: inBank({ branchId: branch.branchId }), data: { city: 'QA Missing' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4201');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-181 an unknown branch is not found (404 / 4212)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.18', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await api.patch(BRANCH, { pathParams: inBank({ branchId: random.uuid() }), data: { city: 'QA Unknown' }, headers: { 'If-Match': STALE_BR } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4212');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-182 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.18') }, async ({ api }) => {
    const res = await api.patch(BRANCH, { pathParams: inBank({ branchId: branch.branchId }), data: { city: 'QA None' }, headers: { 'If-Match': STALE_BR }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/{tenantId}/regions-branches/import/validate', { tag: '@tenants' }, () => {
  test('TENANTS-API-183 a correct file can be applied; a repeated region counts once and nothing is written', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.4.19', 'BRD 2.8.34') }, async ({ api }) => {
    const before = await list(api);
    const row = importRow();
    const res = await validate(api, [row, { ...row, ...branchBody() }, { ...regionBody(), branchCode: '', branchName: '', address: '', city: '', pincode: '' }]);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ valid: true, canApply: true, rowCount: 3, errors: [], errorTotal: 0, counts: { regions: { create: 2, skipped: 0 }, branches: { create: 2, skipped: 0 } }, tierLimit: { adding: 2, exceeded: false } });
    expect(data.validationDigest).toMatch(/^vd1\.[A-Za-z0-9_-]{43}$/);
    expect((await list(api)).counts).toEqual(before.counts);
  });

  test('TENANTS-API-184 row problems are data in a 200, with the CSV line, column and reason', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.4.19', 'BRD 2.8.34') }, async ({ api }) => {
    const row = importRow();
    const res = await validate(api, [
      { ...row, pincode: '12' },
      { ...row, branchName: `QA ${random.string(8)}` },
      { ...importRow(), regionCode: '' },
      { ...importRow(), city: '' },
      { ...importRow(), branchName: 'x'.repeat(151) },
    ]);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ valid: false, canApply: false, counts: null, tierLimit: null, validationDigest: null });
    expect(data.errorTotal).toBe(data.errors.length);
    for (const [line, field, reason] of [[2, 'pincode', 'INVALID_FORMAT'], [3, 'branchCode', 'DUPLICATE_BRANCH_CODE'], [4, 'regionCode', 'REQUIRED'], [5, 'city', 'PARTIAL_BRANCH'], [6, 'branchName', 'TOO_LONG']]) {
      expect(data.errors).toContainEqual(expect.objectContaining({ row: line, field, reason }));
    }
  });

  test('TENANTS-API-185 a code that exists with other details is a row error', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.4.19', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await validate(api, [{ ...importRow(), regionCode: region.regionCode, branchCode: '', branchName: '', address: '', city: '', pincode: '' }]);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data.errors).toContainEqual(expect.objectContaining({ row: 2, reason: 'EXISTS_DIFFERENT' }));
  });

  test('TENANTS-API-186 a file past the tier\'s branch limit is valid but cannot be applied', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.4.19', 'BRD 2.8.34') }, async ({ api }) => {
    const one = await validate(api, [importRow()]);
    await expect(one).toHaveStatus(200);
    const { limit, current } = (await one.json()).data.tierLimit;
    test.skip(limit === null || limit > 2000, 'the tier of the QA bank has no limit a file can exceed');
    const shared = regionBody();
    const res = await validate(api, Array.from({ length: limit - current + 1 }, () => ({ ...shared, ...branchBody() })));
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ valid: true, canApply: false, tierLimit: { limit, current, adding: limit - current + 1, exceeded: true } });
  });

  test('TENANTS-API-187 an empty file is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.19', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await validate(api, []);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-188 more than 2000 rows is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.19', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await validate(api, Array.from({ length: 2001 }, () => ({ regionCode: 'Q', regionName: 'Q', branchCode: '', branchName: '', address: '', city: '', pincode: '' })));
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-189 a missing cell is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.19', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await validate(api, [{ ...importRow(), city: undefined }]);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-190 a null cell is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.19', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await validate(api, [{ ...importRow(), city: null }]);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-191 an extra column is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.19', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await validate(api, [{ ...importRow(), status: 'ACTIVE' }]);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-192 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.19') }, async ({ api }) => {
    const res = await api.post(VALIDATE, { pathParams: { tenantId: prospect.tenantId }, data: { rows: [importRow()] } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-193 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.19') }, async ({ api }) => {
    const res = await api.post(VALIDATE, { pathParams: { tenantId: random.uuid() }, data: { rows: [importRow()] } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-194 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.19') }, async ({ api }) => {
    const res = await api.post(VALIDATE, { pathParams: inBank(), data: { rows: [importRow()] }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/{tenantId}/regions-branches/import/apply', { tag: '@tenants' }, () => {
  test('TENANTS-API-195 applies a validated file; the same file again adds nothing', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.20', 'BRD 2.8.34') }, async ({ api }) => {
    const unit = importRow();
    const rows = [unit];
    const check = await validate(api, rows);
    await expect(check).toHaveStatus(200);
    const res = await apply(api, rows, (await check.json()).data.validationDigest);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ applied: true, counts: { regions: { create: 1, skipped: 0 }, branches: { create: 1, skipped: 0 } } });
    const found = await list(api, { q: unit.branchCode });
    expect(found.regions[0]).toMatchObject({ regionCode: unit.regionCode, branches: [{ branchCode: unit.branchCode, status: 'ACTIVE' }] });

    const recheck = await validate(api, rows);
    await expect(recheck).toHaveStatus(200);
    const again = await apply(api, rows, (await recheck.json()).data.validationDigest);
    await expect(again).toHaveStatus(200);
    expect((await again.json()).data).toMatchObject({ applied: false, counts: { regions: { create: 0, skipped: 1 }, branches: { create: 0, skipped: 1 } } });
  });

  test('TENANTS-API-196 rows other than the validated ones are refused (409 / 4209)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.20', 'BRD 2.8.34') }, async ({ api }) => {
    const check = await validate(api, [importRow()]);
    await expect(check).toHaveStatus(200);
    const unit = importRow();
    const rows = [unit];
    const res = await apply(api, rows, (await check.json()).data.validationDigest);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4209');
    await expect(res).toNotLeak();
    expect((await list(api, { q: unit.regionCode, status: 'ALL' })).regions).toEqual([]);
  });

  test('TENANTS-API-197 a structure changed since Validate is refused (409 / 4209)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.20', 'BRD 2.8.34') }, async ({ api }) => {
    const unit = importRow();
    const rows = [unit];
    const check = await validate(api, rows);
    await expect(check).toHaveStatus(200);
    await newRegion(api);
    const res = await apply(api, rows, (await check.json()).data.validationDigest);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4209');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-198 a missing digest is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.20') }, async ({ api }) => {
    const res = await apply(api, [importRow()], undefined);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-199 a malformed digest is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.20') }, async ({ api }) => {
    const res = await apply(api, [importRow()], 'vd1.short');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-200 a missing Idempotency-Key is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.20', 'BRD 2.8.34') }, async ({ api }) => {
    const res = await api.post(APPLY, { pathParams: inBank(), data: { rows: [importRow()], validationDigest: DIGEST } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-201 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.20') }, async ({ api }) => {
    const res = await api.post(APPLY, { pathParams: { tenantId: prospect.tenantId }, data: { rows: [importRow()], validationDigest: DIGEST }, headers: key() });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-202 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.20') }, async ({ api }) => {
    const res = await api.post(APPLY, { pathParams: inBank(), data: { rows: [importRow()], validationDigest: DIGEST }, headers: key(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
