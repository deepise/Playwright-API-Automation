/**
 * Bank details and fact sheet of one bank.
 * Sources: BRD 3.5.4.10 to 3.5.4.13; flow 2.8.33.
 * Runs as: SuperAdmin.
 *
 * Only an ACTIVE bank has these screens, so the file onboards its own QA bank through the sales flow and archives
 * it at the end. A second QA bank stays a PROSPECT for the 403 / 4002 cases.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const DETAILS = '/api/v1/tenants/{tenantId}/bank-details';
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

/** Well-formed strong ETags that nothing has. */
const STALE_BP = `"bp1.${'A'.repeat(43)}"`;
const STALE_FS = `"fs1.${'A'.repeat(43)}"`;
const FACTS = ['regulatoryLicenceNumber', 'registeredUnder', 'regulatoryTier', 'scheduledStatus', 'areaOfOperation', 'yearOfEstablishment', 'chairman', 'ceoManagingDirector', 'statutoryAuditor', 'auditClassification', 'supervisoryAction', 'fswm'];

let bank = { prospectId: '', tenantId: '', tenantCode: '' };
let prospect = { prospectId: '', tenantId: '', tenantCode: '' };

async function details(api: ApiClient) {
  const res = await api.get(DETAILS, { pathParams: { tenantId: bank.tenantId } });
  await expect(res).toHaveStatus(200);
  return { data: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}
async function sheet(api: ApiClient) {
  const res = await api.get(FACT_SHEET, { pathParams: { tenantId: bank.tenantId } });
  await expect(res).toHaveStatus(200);
  return { data: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}
/** PATCH with the current ETag. */
const patchDetails = async (api: ApiClient, data: unknown) => api.patch(DETAILS, { pathParams: { tenantId: bank.tenantId }, data, headers: { 'If-Match': (await details(api)).etag } });
const patchSheet = async (api: ApiClient, data: unknown) => api.patch(FACT_SHEET, { pathParams: { tenantId: bank.tenantId }, data, headers: { 'If-Match': (await sheet(api)).etag } });

test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ api }) => {
  test.setTimeout(240_000);
  prospect = await newProspect(api);
  bank = await newActiveBank(api);
  await waitForWorkspace(api, bank.tenantId);
});

test.afterAll(async ({ api }) => {
  if (bank.tenantId) await archiveClient(api, bank.tenantId);
  if (prospect.prospectId) await archiveProspect(api, prospect.prospectId);
});

test.describe('GET /api/v1/tenants/{tenantId}/bank-details', { tag: '@tenants' }, () => {
  test('TENANTS-API-077 returns each fact with its editable flag; code, type, tier and branch count are read-only', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.4.10', 'BRD 2.8.33') }, async ({ api }) => {
    const { data, etag } = await details(api);
    expect(etag).toMatch(/^"bp1\..+"$/);
    expect(data).toMatchObject({ tenantId: bank.tenantId, organisationStatus: 'ACTIVE' });
    expect(data.bank.tenantCode).toEqual({ value: bank.tenantCode, editable: false });
    expect(data.bank.bankType.editable).toBe(false);
    expect(data.organisation.tier.editable).toBe(false);
    expect(data.organisation.branchCount.editable).toBe(false);
    for (const fact of [data.bank.bankName, data.bank.registrationNumber, data.address.city, data.address.state, data.organisation.employeeCount]) expect(fact.editable).toBe(true);
  });

  test('TENANTS-API-078 the branch count is the number of ACTIVE branches, 0 for a new bank, and the tier scheme is included', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.4.10', 'BRD 2.8.33') }, async ({ api }) => {
    const { data } = await details(api);
    expect(data.branches).toEqual({ activeBranchCount: 0, workspaceReady: true });
    expect(data.organisation.branchCount.value).toBe(0);
    expect(data.tierScheme.ranges.map((r: { code: string }) => r.code)).toContain(data.organisation.tier.value.code);
  });

  test('TENANTS-API-079 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.10', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await api.get(DETAILS, { pathParams: { tenantId: prospect.tenantId } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-080 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.10', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await api.get(DETAILS, { pathParams: { tenantId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-081 a tenant id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.10') }, async ({ api }) => {
    const res = await api.get(DETAILS, { pathParams: { tenantId: 'not-a-uuid' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-082 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.10') }, async ({ api }) => {
    const res = await api.get(DETAILS, { pathParams: { tenantId: bank.tenantId }, params: { view: 'full' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-083 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.10') }, async ({ api }) => {
    const res = await api.get(DETAILS, { pathParams: { tenantId: bank.tenantId }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/tenants/{tenantId}/bank-details', { tag: '@tenants' }, () => {
  test('TENANTS-API-084 changes only the facts sent, trimmed, and returns the new version', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const before = await details(api);
    const bankName = `QA Bank ${random.string(8)}`;
    const res = await patchDetails(api, { bankName: `  ${bankName}  `, employeeCount: 25 });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect([...data.update.changedFields].sort()).toEqual(['bankName', 'employeeCount']);
    expect(data.bank.bankName.value).toBe(bankName);
    expect(data.organisation.employeeCount.value).toBe(25);
    expect(data.address.city).toEqual(before.data.address.city);
    const after = await details(api);
    expect(after.etag).toBe(res.headers()['etag']);
    expect(after.etag).not.toBe(before.etag);
  });

  test('TENANTS-API-085 null or a blank string clears an optional fact', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const set = await patchDetails(api, { district: 'QA District', streetAddress: '2 QA Street', website: 'https://qa.example.test' });
    await expect(set).toHaveStatus(200);
    const res = await patchDetails(api, { district: null, streetAddress: ' ', website: null });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.address.district.value).toBeNull();
    expect(data.address.streetAddress.value).toBeNull();
    expect(data.bank.website.value).toBeNull();
  });

  test('TENANTS-API-086 the same value is a no-op: no changed field and the same ETag', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const { data, etag } = await details(api);
    const res = await api.patch(DETAILS, { pathParams: { tenantId: bank.tenantId }, data: { city: data.address.city.value }, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data.update.changedFields).toEqual([]);
    expect(res.headers()['etag']).toBe(etag);
  });

  test('TENANTS-API-087 another bank\'s registration number is refused, whatever the letter case (409 / 4102)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const other = await api.get(PROSPECT, { pathParams: { prospectId: prospect.prospectId } });
    await expect(other).toHaveStatus(200);
    const registrationNumber = (await other.json()).data.bank.registrationNumber.toLowerCase();
    const res = await patchDetails(api, { registrationNumber });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4102');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-088 an unknown state is refused (422 / 4012)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { stateId: random.uuid() });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('4012');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-089 an unknown core banking solution is refused (422 / 4012)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { coreBankingSolutionId: random.uuid() });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('4012');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-090 an empty body is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, {});
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-091 the registration number cannot be cleared (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { registrationNumber: null });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-092 the bank name cannot be null (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { bankName: null });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-093 a bank name over 200 characters is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { bankName: 'x'.repeat(201) });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-094 the tier is not an input (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { tier: 'TIER_2' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-095 the branch count is not an input (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { branchCount: 5 });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-096 a pin code starting with 0 is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { pinCode: '011001' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-097 a website without http or https is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { website: 'ftp://qa.example.test' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-098 a negative employee count is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 2.8.33') }, async ({ api }) => {
    const res = await patchDetails(api, { employeeCount: -1 });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-099 a stale If-Match is refused (412 / 4202)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await api.patch(DETAILS, { pathParams: { tenantId: bank.tenantId }, data: { city: 'QA City' }, headers: { 'If-Match': STALE_BP } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4202');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-100 a missing If-Match is refused (428 / 4201)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await api.patch(DETAILS, { pathParams: { tenantId: bank.tenantId }, data: { city: 'QA City' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4201');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-101 a weak If-Match is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await api.patch(DETAILS, { pathParams: { tenantId: bank.tenantId }, data: { city: 'QA City' }, headers: { 'If-Match': `W/${STALE_BP}` } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-102 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11') }, async ({ api }) => {
    const res = await api.patch(DETAILS, { pathParams: { tenantId: prospect.tenantId }, data: { city: 'QA City' }, headers: { 'If-Match': STALE_BP } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-103 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.11') }, async ({ api }) => {
    const res = await api.patch(DETAILS, { pathParams: { tenantId: random.uuid() }, data: { city: 'QA City' }, headers: { 'If-Match': STALE_BP } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-104 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.11') }, async ({ api }) => {
    const res = await api.patch(DETAILS, { pathParams: { tenantId: bank.tenantId }, data: { city: 'QA City' }, headers: { 'If-Match': STALE_BP }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/tenants/{tenantId}/fact-sheet', { tag: '@tenants' }, () => {
  test('TENANTS-API-105 returns the twelve facts with a strong ETag', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.4.12', 'BRD 2.8.33') }, async ({ api }) => {
    const { data, etag } = await sheet(api);
    for (const fact of FACTS) expect(data).toHaveProperty(fact);
    expect(data).toHaveProperty('updatedAt');
    expect(etag).toMatch(/^"fs1\..+"$/);
  });

  test('TENANTS-API-106 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.12') }, async ({ api }) => {
    const res = await api.get(FACT_SHEET, { pathParams: { tenantId: prospect.tenantId } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-107 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.12') }, async ({ api }) => {
    const res = await api.get(FACT_SHEET, { pathParams: { tenantId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-108 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.4.12') }, async ({ api }) => {
    const res = await api.get(FACT_SHEET, { pathParams: { tenantId: bank.tenantId }, params: { view: 'full' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-109 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.12') }, async ({ api }) => {
    const res = await api.get(FACT_SHEET, { pathParams: { tenantId: bank.tenantId }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/tenants/{tenantId}/fact-sheet', { tag: '@tenants' }, () => {
  test('TENANTS-API-110 saves all twelve facts and records who changed them', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const facts = {
      regulatoryLicenceNumber: `QA-${random.digits(6)}`, registeredUnder: 'QA Act', regulatoryTier: 'TIER_2', scheduledStatus: 'NON_SCHEDULED', areaOfOperation: 'QA Area', yearOfEstablishment: 1990,
      chairman: 'QA Chair', ceoManagingDirector: 'QA Director', statutoryAuditor: 'QA Auditor', auditClassification: 'B', supervisoryAction: 'NONE', fswm: false,
    };
    const res = await patchSheet(api, facts);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject(facts);
    expect(data.update.changedFields).toContain('regulatoryLicenceNumber');
    expect(data.updatedBy).toBeTruthy();
    const after = await sheet(api);
    expect(after.data).toMatchObject(facts);
    expect(after.etag).toBe(res.headers()['etag']);
  });

  test('TENANTS-API-111 null clears a fact, fswm too; an omitted fact is unchanged', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const set = await patchSheet(api, { fswm: true, chairman: 'QA Chair', statutoryAuditor: 'QA Auditor' });
    await expect(set).toHaveStatus(200);
    const res = await patchSheet(api, { fswm: null, chairman: null });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ fswm: null, chairman: null, statutoryAuditor: 'QA Auditor' });
    expect([...data.update.changedFields].sort()).toEqual(['chairman', 'fswm']);
  });

  test('TENANTS-API-112 the same value is a no-op: no changed field and the same ETag', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const set = await patchSheet(api, { areaOfOperation: 'QA Region' });
    await expect(set).toHaveStatus(200);
    const etag = set.headers()['etag'] ?? '';
    const res = await api.patch(FACT_SHEET, { pathParams: { tenantId: bank.tenantId }, data: { areaOfOperation: 'QA Region' }, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data.update.changedFields).toEqual([]);
    expect(res.headers()['etag']).toBe(etag);
  });

  test('TENANTS-API-113 the years 1800 and the current one are accepted', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 2.8.33') }, async ({ api }) => {
    for (const yearOfEstablishment of [1800, new Date().getUTCFullYear()]) {
      const res = await patchSheet(api, { yearOfEstablishment });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data.yearOfEstablishment).toBe(yearOfEstablishment);
    }
  });

  test('TENANTS-API-114 a future year is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchSheet(api, { yearOfEstablishment: new Date().getUTCFullYear() + 1 });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-115 a year before 1800 is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchSheet(api, { yearOfEstablishment: 1799 });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-116 a blank text fact is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchSheet(api, { chairman: ' ' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-117 an unknown regulatory tier is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchSheet(api, { regulatoryTier: 'TIER_5' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-118 the server-owned updatedBy is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchSheet(api, { chairman: 'QA Chair', updatedBy: random.uuid() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-119 an empty body is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await patchSheet(api, {});
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-120 a stale If-Match is refused (412 / 4202)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await api.patch(FACT_SHEET, { pathParams: { tenantId: bank.tenantId }, data: { fswm: true }, headers: { 'If-Match': STALE_FS } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4202');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-121 a missing If-Match is refused (428 / 4201)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13', 'BRD 2.8.33') }, async ({ api }) => {
    const res = await api.patch(FACT_SHEET, { pathParams: { tenantId: bank.tenantId }, data: { fswm: true } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4201');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-122 a wildcard If-Match is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13') }, async ({ api }) => {
    const res = await api.patch(FACT_SHEET, { pathParams: { tenantId: bank.tenantId }, data: { fswm: true }, headers: { 'If-Match': '*' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-123 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13') }, async ({ api }) => {
    const res = await api.patch(FACT_SHEET, { pathParams: { tenantId: prospect.tenantId }, data: { fswm: true }, headers: { 'If-Match': STALE_FS } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-124 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.4.13') }, async ({ api }) => {
    const res = await api.patch(FACT_SHEET, { pathParams: { tenantId: random.uuid() }, data: { fswm: true }, headers: { 'If-Match': STALE_FS } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-125 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.4.13') }, async ({ api }) => {
    const res = await api.patch(FACT_SHEET, { pathParams: { tenantId: bank.tenantId }, data: { fswm: true }, headers: { 'If-Match': STALE_FS }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
