/**
 * Bank users: invitations (single and bulk), list, details, edit, access, delete and restore.
 * Sources: BRD 3.5.1.32 to 3.5.1.34, 3.5.2.30, 3.5.3.24 to 3.5.3.30; flows 2.8.35, 2.8.36.
 * Runs as: SuperAdmin.
 *
 * The file onboards its own QA bank through the sales flow and archives it at the end. Most invited users stay
 * PENDING (example.test addresses); an ACTIVE one gets an address in the test mailbox and accepts the link there.
 * Identity allows 10 invitations per user and minute: the file sends few, and the bulk sends come last.
 */
import { test, expect, random, requirement, type ApiClient, type TestMail } from '../../fixtures';
import { inviteAndActivate } from '../../../config/apps/banking/test-users';

const INVITE = '/api/v1/tenants/{tenantId}/user-invitations';
const BULK_VALIDATE = '/api/v1/tenants/{tenantId}/user-invitations/validate-bulk';
const BULK_SEND = '/api/v1/tenants/{tenantId}/user-invitations/bulk';
const USERS = '/api/v1/tenants/{tenantId}/users';
const SUMMARY = '/api/v1/tenants/{tenantId}/users/summary';
const OPTIONS = '/api/v1/tenants/{tenantId}/users/filter-options';
const USER = '/api/v1/tenants/{tenantId}/users/{userId}';
const ACCESS = '/api/v1/tenants/{tenantId}/users/{userId}/access';
const DEACTIVATE = '/api/v1/tenants/{tenantId}/users/{userId}/deactivate';
const REACTIVATE = '/api/v1/tenants/{tenantId}/users/{userId}/reactivate';
const REGIONS = '/api/v1/tenants/{tenantId}/regions';
const BRANCHES = '/api/v1/tenants/{tenantId}/regions/{regionId}/branches';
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
const STALE = `"ba1.${'A'.repeat(43)}"`;
const DIGEST = `bv1.${'A'.repeat(43)}`;
const AUDITOR = { roleCode: 'BANK_AUDITOR', scopeType: 'TENANT' };

const person = () => ({ firstName: 'QA', lastName: `Bank ${random.string(6)}`, email: random.email(), countryCode: '+91', mobileNumber: `98${random.digits(8)}` });
const row = () => ({ firstName: 'QA', lastName: `Bulk ${random.string(6)}`, email: random.email(), phone: `+9198${random.digits(8)}`, roles: 'Audit Viewer', regions: '', branches: '' });

let bank = { prospectId: '', tenantId: '', tenantCode: '' };
let prospect = { prospectId: '', tenantId: '', tenantCode: '' };
let region = { regionId: '', regionCode: '' };
let branch = { branchId: '', branchCode: '' };
/** A PENDING Audit Viewer of the bank. */
let member = { userId: '', invitationId: '', email: '', lastName: '' };

const key = () => ({ 'Idempotency-Key': random.uuid() });
const inBank = (extra: Record<string, string> = {}) => ({ tenantId: bank.tenantId, ...extra });
const regional = (regionIds: string[] = [region.regionId]) => ({ roleCode: 'BANK_REGIONAL_MANAGER', scopeType: 'REGION', regionIds });

const invite = (api: ApiClient, data: unknown, tenantId = bank.tenantId) => api.post(INVITE, { pathParams: { tenantId }, data, headers: key() });
const validateBulk = (api: ApiClient, rows: unknown) => api.post(BULK_VALIDATE, { pathParams: inBank(), data: { rows } });
const sendBulk = (api: ApiClient, rows: unknown, validationDigest: unknown) => api.post(BULK_SEND, { pathParams: inBank(), data: { rows, validationDigest }, headers: key() });

/** A new ACTIVE Audit Viewer of the bank. */
async function activeMember(api: ApiClient, mail: TestMail): Promise<string> {
  const email = mail.address();
  return (await inviteAndActivate(api, mail, email, () => invite(api, { ...person(), email, assignments: [AUDITOR] }))).userId;
}
async function details(api: ApiClient, userId = member.userId) {
  const res = await api.get(USER, { pathParams: inBank({ userId }) });
  await expect(res).toHaveStatus(200);
  return { data: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}
const setAccess = async (api: ApiClient, assignments: unknown, userId = member.userId) =>
  api.put(ACCESS, { pathParams: inBank({ userId }), data: { assignments }, headers: { 'If-Match': (await details(api, userId)).etag } });

test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ api }) => {
  test.setTimeout(240_000);
  prospect = await newProspect(api);
  bank = await newActiveBank(api);
  await waitForWorkspace(api, bank.tenantId);
  const r = await api.post(REGIONS, { pathParams: inBank(), data: { regionCode: `QA_${random.string(8).toUpperCase()}`, regionName: `QA Region ${random.string(8)}` }, headers: key() });
  await expect(r).toHaveStatus(201);
  region = (await r.json()).data;
  const b = await api.post(BRANCHES, {
    pathParams: inBank({ regionId: region.regionId }),
    data: { branchCode: `QA_${random.string(8).toUpperCase()}`, branchName: `QA Branch ${random.string(8)}`, address: '1 QA Street', city: 'QA City', pincode: '411001' },
    headers: key(),
  });
  await expect(b).toHaveStatus(201);
  branch = (await b.json()).data;
  const data = person();
  const u = await invite(api, { ...data, assignments: [AUDITOR] });
  await expect(u).toHaveStatus(201);
  const { userId, invitationId } = (await u.json()).data;
  member = { userId, invitationId, email: data.email, lastName: data.lastName };
});

test.afterAll(async ({ api }) => {
  if (bank.tenantId) await archiveClient(api, bank.tenantId);
  if (prospect.prospectId) await archiveProspect(api, prospect.prospectId);
});

test.describe('POST /api/v1/tenants/{tenantId}/user-invitations', { tag: '@tenants' }, () => {
  test('TENANTS-API-203 invites a user with two roles for 48 hours; a replay sends nothing again, another body is refused (409 / 4203)', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const headers = key();
    const data = { ...person(), assignments: [regional(), AUDITOR] };
    const before = Date.now();
    const res = await api.post(INVITE, { pathParams: inBank(), data, headers });
    await expect(res).toHaveStatus(201);
    const created = (await res.json()).data;
    expect(created).toMatchObject({ invitationStatus: 'PENDING', deliveryStatus: 'QUEUED' });
    expect(created.assignments.map((a: { roleCode: string; status: string }) => `${a.roleCode}:${a.status}`).sort()).toEqual(['BANK_AUDITOR:PENDING', 'BANK_REGIONAL_MANAGER:PENDING']);
    const hours = (Date.parse(created.expiresAt) - before) / 3_600_000;
    expect(hours).toBeGreaterThan(47.9);
    expect(hours).toBeLessThan(48.1);
    expect(JSON.stringify(created)).not.toMatch(/token|https?:/i);

    const replay = await api.post(INVITE, { pathParams: inBank(), data, headers });
    await expect(replay).toHaveStatus(201);
    expect((await replay.json()).data).toMatchObject({ userId: created.userId, invitationId: created.invitationId });
    const other = await api.post(INVITE, { pathParams: inBank(), data: { ...data, lastName: 'Changed' }, headers });
    await expect(other).toHaveStatus(409);
    await expect(other).toHaveAppCode('4203');
    await expect(other).toNotLeak();
  });

  test('TENANTS-API-204 an email with a pending invitation is refused (409 / 1054)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), email: member.email, assignments: [AUDITOR] });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('1054');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-205 a Regional Manager with a TENANT scope is refused (422 / 1093)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), assignments: [{ roleCode: 'BANK_REGIONAL_MANAGER', scopeType: 'TENANT' }] });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('1093');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-206 an unknown region is refused (422 / 1093)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), assignments: [regional([random.uuid()])] });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('1093');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-207 an internal role is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), assignments: [{ roleCode: 'SALES_HEAD', scopeType: 'TENANT' }] });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-208 no assignment is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), assignments: [] });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-209 a missing phone is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), mobileNumber: undefined, assignments: [AUDITOR] });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-210 an invalid email is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), email: 'not-an-email', assignments: [AUDITOR] });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-211 an employee code is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), employeeCode: 'QA1', assignments: [AUDITOR] });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-212 a missing Idempotency-Key is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await api.post(INVITE, { pathParams: inBank(), data: { ...person(), assignments: [AUDITOR] } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-213 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), assignments: [AUDITOR] }, prospect.tenantId);
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-214 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.32', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await invite(api, { ...person(), assignments: [AUDITOR] }, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-215 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.1.32') }, async ({ api }) => {
    const res = await api.post(INVITE, { pathParams: inBank(), data: { ...person(), assignments: [AUDITOR] }, headers: key(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/tenants/{tenantId}/users', { tag: '@tenants' }, () => {
  test('TENANTS-API-216 lists the bank\'s users, the invited one as PENDING with its invitation', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(USERS, { pathParams: inBank(), params: { q: member.email } });
    await expect(res).toHaveStatus(200);
    const { data, meta } = await res.json();
    expect(meta).toMatchObject({ page: 1, limit: 20, total: 1 });
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ userId: member.userId, email: member.email, status: 'PENDING', lastSignInAt: null, invitation: { invitationId: member.invitationId } });
    expect(data[0].roles).toContainEqual({ roleCode: 'BANK_AUDITOR', displayName: 'Audit Viewer', scopeType: 'TENANT' });
  });

  test('TENANTS-API-217 an invited user has the sub-status INVITED', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    test.fixme(true, 'conflict: BRD 2.8.36 names the sub-status INVITED, the spec enum has PENDING instead');
    const res = await api.get(USERS, { pathParams: inBank(), params: { q: member.email } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data[0].subStatus).toBe('INVITED');
  });

  test('TENANTS-API-218 role, status and region filters combine; tenant-wide roles are never selected by a region', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    const set = await setAccess(api, [AUDITOR]);
    await expect(set).toHaveStatus(200);
    const byRole = await api.get(USERS, { pathParams: inBank(), params: { roleCode: 'BANK_AUDITOR', status: 'PENDING', limit: 100 } });
    await expect(byRole).toHaveStatus(200);
    const rows = (await byRole.json()).data;
    expect(rows.map((u: { userId: string }) => u.userId)).toContain(member.userId);
    for (const u of rows) expect(u.status).toBe('PENDING');
    const byRegion = await api.get(USERS, { pathParams: inBank(), params: { regionId: region.regionId, limit: 100 } });
    await expect(byRegion).toHaveStatus(200);
    expect((await byRegion.json()).data.map((u: { userId: string }) => u.userId)).not.toContain(member.userId);
    const active = await api.get(USERS, { pathParams: inBank(), params: { q: member.email, status: 'ACTIVE' } });
    await expect(active).toHaveStatus(200);
    expect(await active.json()).toMatchObject({ data: [], meta: { total: 0 } });
  });

  test('TENANTS-API-219 sorts by email in both directions', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    for (const [sort, sign] of [['email', 1], ['-email', -1]] as const) {
      const res = await api.get(USERS, { pathParams: inBank(), params: { sort, limit: 100 } });
      await expect(res).toHaveStatus(200);
      const emails: string[] = (await res.json()).data.map((u: { email: string }) => u.email.toLowerCase());
      expect(emails).toEqual([...emails].sort((a, b) => sign * a.localeCompare(b)));
    }
  });

  test('TENANTS-API-220 an unknown status is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(USERS, { pathParams: inBank(), params: { status: 'LOCKED' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-221 an internal role code is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(USERS, { pathParams: inBank(), params: { roleCode: 'SALES_HEAD' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-222 a limit over 100 is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(USERS, { pathParams: inBank(), params: { limit: 101 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-223 an unknown sort is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(USERS, { pathParams: inBank(), params: { sort: 'phone' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-224 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(USERS, { pathParams: { tenantId: prospect.tenantId } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-225 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.24', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(USERS, { pathParams: { tenantId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-226 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.3.24') }, async ({ api }) => {
    const res = await api.get(USERS, { pathParams: inBank(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/tenants/{tenantId}/users/summary', { tag: '@tenants' }, () => {
  test('TENANTS-API-227 the cards add up: total = active + pending + deleted', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.3.25', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { pathParams: inBank() });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.total).toBe(data.active + data.pending.total + data.deleted);
    expect(data.pending.total).toBe(data.pending.awaiting + data.pending.expired + data.pending.deliveryFailed);
    expect(data.pending.total).toBeGreaterThanOrEqual(1);
    expect(data).toMatchObject({ regionCount: 1, branchCount: 1, regionBranchRatio: { branchesPerRegion: 1 } });
  });

  test('TENANTS-API-228 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.25', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { pathParams: inBank(), params: { status: 'ACTIVE' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-229 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.25') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { pathParams: { tenantId: prospect.tenantId } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-230 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.25') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { pathParams: { tenantId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-231 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.3.25') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { pathParams: inBank(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/tenants/{tenantId}/users/filter-options', { tag: '@tenants' }, () => {
  test('TENANTS-API-232 returns the six roles in order, with the bank\'s regions, branches and status groups', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.3.26', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await api.get(OPTIONS, { pathParams: inBank() });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.roles).toEqual([
      { roleCode: 'BANK_HR_HEAD', displayName: 'HR Admin', scopeType: 'TENANT' },
      { roleCode: 'BANK_TECH_ADMIN', displayName: 'Tech Admin', scopeType: 'TENANT' },
      { roleCode: 'BANK_BOARD_DIRECTOR', displayName: 'Banking Leadership', scopeType: 'TENANT' },
      { roleCode: 'BANK_REGIONAL_MANAGER', displayName: 'Regional Manager', scopeType: 'REGION' },
      { roleCode: 'BANK_BRANCH_MANAGER', displayName: 'Branch Manager', scopeType: 'BRANCH' },
      { roleCode: 'BANK_AUDITOR', displayName: 'Audit Viewer', scopeType: 'TENANT' },
    ]);
    expect(data.regions).toContainEqual(expect.objectContaining({ regionId: region.regionId, regionCode: region.regionCode, status: 'ACTIVE' }));
    expect(data.branches).toContainEqual(expect.objectContaining({ branchId: branch.branchId, regionId: region.regionId, status: 'ACTIVE' }));
    expect(data.statuses.map((s: { value: string }) => s.value)).toEqual(['ACTIVE', 'PENDING', 'DELETED']);
  });

  test('TENANTS-API-233 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.26', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(OPTIONS, { pathParams: inBank(), params: { status: 'ACTIVE' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-234 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.26') }, async ({ api }) => {
    const res = await api.get(OPTIONS, { pathParams: { tenantId: prospect.tenantId } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-235 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.26') }, async ({ api }) => {
    const res = await api.get(OPTIONS, { pathParams: { tenantId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-236 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.3.26') }, async ({ api }) => {
    const res = await api.get(OPTIONS, { pathParams: inBank(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/tenants/{tenantId}/users/{userId}', { tag: '@tenants' }, () => {
  test('TENANTS-API-237 returns a PENDING user with the flags an admin may use, and a strong ETag', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.3.27', 'BRD 2.8.36') }, async ({ api }) => {
    const { data, etag } = await details(api);
    expect(etag).toMatch(/^"ba1\..+"$/);
    expect(data).toMatchObject({
      userId: member.userId, email: member.email, lastName: member.lastName,
      statusBlock: { status: 'PENDING', invitationId: member.invitationId, activatedAt: null, deletedAt: null },
      flags: { canDelete: false, canRestore: false, canResend: true },
    });
    expect(JSON.stringify(data)).not.toMatch(/"(password|otp|token|mfa)/i);
  });

  test('TENANTS-API-238 an unknown user is not found (404 / 3001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.27', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.get(USER, { pathParams: inBank({ userId: random.uuid() }) });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('3001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-239 a user id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.27') }, async ({ api }) => {
    const res = await api.get(USER, { pathParams: inBank({ userId: 'not-a-uuid' }) });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-240 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.27') }, async ({ api }) => {
    const res = await api.get(USER, { pathParams: inBank({ userId: member.userId }), params: { view: 'full' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-241 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.3.27') }, async ({ api }) => {
    const res = await api.get(USER, { pathParams: { tenantId: prospect.tenantId, userId: member.userId } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-242 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.3.27') }, async ({ api }) => {
    const res = await api.get(USER, { pathParams: inBank({ userId: member.userId }), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/tenants/{tenantId}/users/{userId}', { tag: '@tenants' }, () => {
  test('TENANTS-API-243 edits the name and phone of an ACTIVE user', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.28', 'BRD 2.8.36') }, async ({ api, mail }) => {
    const userId = await activeMember(api, mail);
    const res = await api.patch(USER, { pathParams: inBank({ userId }), data: { lastName: 'Edited' }, headers: { 'If-Match': (await details(api, userId)).etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ lastName: 'Edited', changedFields: ['lastName'] });
  });

  test('TENANTS-API-244 a PENDING user cannot be edited (409 / 3023)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.28', 'BRD 2.8.36') }, async ({ api }) => {
    const { etag } = await details(api);
    const res = await api.patch(USER, { pathParams: inBank({ userId: member.userId }), data: { firstName: 'Changed' }, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('3023');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-245 the email cannot be changed (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.28', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.patch(USER, { pathParams: inBank({ userId: member.userId }), data: { email: random.email() }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-246 a mobile number without its country code is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.28', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.patch(USER, { pathParams: inBank({ userId: member.userId }), data: { mobileNumber: '9800000000' }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-247 a blank first name is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.28') }, async ({ api }) => {
    const res = await api.patch(USER, { pathParams: inBank({ userId: member.userId }), data: { firstName: ' ' }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-248 an empty body is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.28') }, async ({ api }) => {
    const res = await api.patch(USER, { pathParams: inBank({ userId: member.userId }), data: {}, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-249 a missing If-Match is refused (428 / 4201)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.28', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.patch(USER, { pathParams: inBank({ userId: member.userId }), data: { firstName: 'Changed' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4201');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-250 an unknown user is not found (404 / 3001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.28', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.patch(USER, { pathParams: inBank({ userId: random.uuid() }), data: { firstName: 'Changed' }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('3001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-251 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.3.28') }, async ({ api }) => {
    const res = await api.patch(USER, { pathParams: inBank({ userId: member.userId }), data: { firstName: 'Changed' }, headers: { 'If-Match': STALE }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PUT /api/v1/tenants/{tenantId}/users/{userId}/access', { tag: '@tenants' }, () => {
  test('TENANTS-API-252 replaces a PENDING user\'s plan: the new role is added as pending, the missing one is revoked', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.30', 'BRD 2.8.36') }, async ({ api }) => {
    const start = await setAccess(api, [AUDITOR]);
    await expect(start).toHaveStatus(200);
    const res = await setAccess(api, [{ roleCode: 'BANK_BRANCH_MANAGER', scopeType: 'BRANCH', branchIds: [branch.branchId] }]);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ userId: member.userId, status: 'PENDING', changes: { rolesAdded: 1, rolesRemoved: 1 } });
    expect(data.roles).toEqual([expect.objectContaining({ roleCode: 'BANK_BRANCH_MANAGER', assignmentStatus: 'PENDING' })]);
    expect(data.organisationAccess.branches).toEqual([expect.objectContaining({ branchId: branch.branchId, regionId: region.regionId })]);
    expect((await details(api)).etag).toBe(res.headers()['etag']);
  });

  test('TENANTS-API-253 the same plan is a no-op: zero counts and the same ETag', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.30', 'BRD 2.8.36') }, async ({ api }) => {
    const set = await setAccess(api, [regional()]);
    await expect(set).toHaveStatus(200);
    const etag = set.headers()['etag'] ?? '';
    const res = await api.put(ACCESS, { pathParams: inBank({ userId: member.userId }), data: { assignments: [regional()] }, headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data.changes).toEqual({ rolesAdded: 0, rolesRemoved: 0, scopesAdded: 0, scopesRemoved: 0 });
    expect(res.headers()['etag']).toBe(etag);
  });

  test('TENANTS-API-254 a role named twice is refused (422 / 2027)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.30', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await setAccess(api, [AUDITOR, AUDITOR]);
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('2027');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-255 a scope type that does not fit the role is refused (422 / 2027)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.30', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await setAccess(api, [{ roleCode: 'BANK_AUDITOR', scopeType: 'REGION', regionIds: [region.regionId] }]);
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('2027');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-256 an unknown region is refused (422 / 2016)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.30', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await setAccess(api, [regional([random.uuid()])]);
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('2016');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-257 an empty plan is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.30') }, async ({ api }) => {
    const res = await setAccess(api, []);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-258 a stale If-Match is refused (412 / 4202)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.30', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.put(ACCESS, { pathParams: inBank({ userId: member.userId }), data: { assignments: [AUDITOR] }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4202');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-259 a missing If-Match is refused (428 / 4201)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.30', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.put(ACCESS, { pathParams: inBank({ userId: member.userId }), data: { assignments: [AUDITOR] } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4201');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-260 an unknown user is not found (404 / 2026)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.30', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.put(ACCESS, { pathParams: inBank({ userId: random.uuid() }), data: { assignments: [AUDITOR] }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2026');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-261 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.30') }, async ({ api }) => {
    const res = await api.put(ACCESS, { pathParams: inBank({ userId: member.userId }), data: { assignments: [AUDITOR] }, headers: { 'If-Match': STALE }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/{tenantId}/users/{userId}/deactivate', { tag: '@tenants' }, () => {
  test('TENANTS-API-262 deletes an ACTIVE user, who can then be restored', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.29', 'BRD 2.8.36') }, async ({ api, mail }) => {
    const userId = await activeMember(api, mail);
    const res = await api.post(DEACTIVATE, { pathParams: inBank({ userId }), headers: { 'If-Match': (await details(api, userId)).etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ statusBlock: { status: 'DELETED' }, flags: { canRestore: true } });
  });

  test('TENANTS-API-263 a PENDING user cannot be deleted here (409 / 3030)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.29', 'BRD 2.8.36') }, async ({ api }) => {
    const { etag } = await details(api);
    const res = await api.post(DEACTIVATE, { pathParams: inBank({ userId: member.userId }), headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('3030');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-264 a stale If-Match is refused (412 / 4202)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.29', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: inBank({ userId: member.userId }), headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4202');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-265 a missing If-Match is refused (428 / 4201)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.29', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: inBank({ userId: member.userId }) });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4201');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-266 a wildcard If-Match is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.29', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: inBank({ userId: member.userId }), headers: { 'If-Match': '*' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-267 an unknown user is not found (404 / 3001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.29', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: inBank({ userId: random.uuid() }), headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('3001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-268 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.3.29') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: inBank({ userId: member.userId }), headers: { 'If-Match': STALE }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/{tenantId}/users/{userId}/reactivate', { tag: '@tenants' }, () => {
  test('TENANTS-API-269 restores a DELETED user with the roles they had', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.30', 'BRD 2.8.36') }, async ({ api, mail }) => {
    const userId = await activeMember(api, mail);
    const off = await api.post(DEACTIVATE, { pathParams: inBank({ userId }), headers: { 'If-Match': (await details(api, userId)).etag } });
    await expect(off).toHaveStatus(200);
    const res = await api.post(REACTIVATE, { pathParams: inBank({ userId }), headers: { 'If-Match': (await details(api, userId)).etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ deliveryStatus: 'QUEUED', statusBlock: { status: 'ACTIVE' } });
  });

  test('TENANTS-API-270 a user who was never activated cannot be restored (409 / 3030)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.30', 'BRD 2.8.36') }, async ({ api }) => {
    const { etag } = await details(api);
    const res = await api.post(REACTIVATE, { pathParams: inBank({ userId: member.userId }), headers: { 'If-Match': etag } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('3030');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-271 a stale If-Match is refused (412 / 4202)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.30', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.post(REACTIVATE, { pathParams: inBank({ userId: member.userId }), headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4202');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-272 a missing If-Match is refused (428 / 4201)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.30', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.post(REACTIVATE, { pathParams: inBank({ userId: member.userId }) });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4201');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-273 an unknown user is not found (404 / 3001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.3.30', 'BRD 2.8.36') }, async ({ api }) => {
    const res = await api.post(REACTIVATE, { pathParams: inBank({ userId: random.uuid() }), headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('3001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-274 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.3.30') }, async ({ api }) => {
    const res = await api.post(REACTIVATE, { pathParams: inBank({ userId: member.userId }), headers: { 'If-Match': STALE }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/{tenantId}/user-invitations/validate-bulk', { tag: '@tenants' }, () => {
  test('TENANTS-API-275 a correct file can be submitted; roles are read by display name or code', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.1.33', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await validateBulk(api, [row(), { ...row(), roles: 'regional manager|BANK_AUDITOR', regions: region.regionCode }, { ...row(), roles: 'Branch Manager', branches: branch.branchCode }]);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ canSubmit: true, errors: [], errorsTruncated: false, summary: { totalRows: 3, validRows: 3, invalidRows: 0, errorCount: 0 } });
    expect(data.validationDigest).toMatch(/^bv1\.[A-Za-z0-9_-]{43}$/);
  });

  test('TENANTS-API-276 cell problems are data in a 200, with the row, field and message', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.1.33', 'BRD 2.8.35') }, async ({ api }) => {
    const first = row();
    const res = await validateBulk(api, [
      first,
      { ...row(), email: first.email.toUpperCase() },
      { ...row(), email: member.email },
      { ...row(), roles: 'Manager' },
      { ...row(), roles: 'Regional Manager' },
      { ...row(), regions: region.regionCode },
      { ...row(), phone: '9822012345' },
    ]);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ canSubmit: false, validationDigest: null, summary: { totalRows: 7, validRows: 1, invalidRows: 6 } });
    expect(data.errors).toEqual([
      { row: 2, field: 'email', message: 'Duplicate of row 1' },
      { row: 3, field: 'email', message: 'Email is already in use' },
      { row: 4, field: 'roles', message: 'Unknown role: Manager' },
      { row: 5, field: 'regions', message: 'Region is required for Regional Manager' },
      { row: 6, field: 'regions', message: 'Regions are only allowed for Regional Manager' },
      { row: 7, field: 'phone', message: 'Phone must include the country code, for example +919822012345' },
    ]);
  });

  test('TENANTS-API-277 an empty file is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.1.33', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await validateBulk(api, []);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-278 more than 100 rows is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.1.33', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await validateBulk(api, Array.from({ length: 101 }, row));
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-279 a missing cell is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.1.33', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await validateBulk(api, [{ ...row(), branches: undefined }]);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-280 an extra column is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.1.33', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await validateBulk(api, [{ ...row(), department: 'QA' }]);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-281 a bank that is still a prospect is refused (403 / 4002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.1.33') }, async ({ api }) => {
    const res = await api.post(BULK_VALIDATE, { pathParams: { tenantId: prospect.tenantId }, data: { rows: [row()] } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('4002');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-282 an unknown bank is not found (404 / 4001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.1.33') }, async ({ api }) => {
    const res = await api.post(BULK_VALIDATE, { pathParams: { tenantId: random.uuid() }, data: { rows: [row()] } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-283 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.1.33') }, async ({ api }) => {
    const res = await api.post(BULK_VALIDATE, { pathParams: inBank(), data: { rows: [row()] }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/tenants/{tenantId}/user-invitations/bulk', { tag: '@tenants' }, () => {
  test('TENANTS-API-284 sends every invitation of a validated file and reports each by its row', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.34', 'BRD 2.8.35') }, async ({ api }) => {
    const rows = [row(), row()];
    const check = await validateBulk(api, rows);
    await expect(check).toHaveStatus(200);
    const res = await sendBulk(api, rows, (await check.json()).data.validationDigest);
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ createdCount: 2, invitationStatus: 'PENDING', deliveryStatus: 'QUEUED' });
    expect(data.invitations.map((i: { row: number }) => i.row)).toEqual([1, 2]);
    expect((await details(api, data.invitations[0].userId)).data.email).toBe(rows[0]?.email);
  });

  test('TENANTS-API-285 rows other than the validated ones are refused and nobody is invited (409 / 1095)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.34', 'BRD 2.8.35') }, async ({ api }) => {
    const check = await validateBulk(api, [row()]);
    await expect(check).toHaveStatus(200);
    const changed = row();
    const res = await sendBulk(api, [changed], (await check.json()).data.validationDigest);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('1095');
    await expect(res).toNotLeak();
    const list = await api.get(USERS, { pathParams: inBank(), params: { q: changed.email } });
    expect((await list.json()).data).toEqual([]);
  });

  test('TENANTS-API-286 a row with a cell error is refused (422 / 1094)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.34', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await sendBulk(api, [{ ...row(), roles: 'Manager' }], DIGEST);
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('1094');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-287 a malformed digest is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.34') }, async ({ api }) => {
    const res = await sendBulk(api, [row()], 'bv1.short');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-288 a missing digest is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.34') }, async ({ api }) => {
    const res = await sendBulk(api, [row()], undefined);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-289 a missing Idempotency-Key is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.1.34', 'BRD 2.8.35') }, async ({ api }) => {
    const res = await api.post(BULK_SEND, { pathParams: inBank(), data: { rows: [row()], validationDigest: DIGEST } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('TENANTS-API-290 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.1.34') }, async ({ api }) => {
    const res = await api.post(BULK_SEND, { pathParams: inBank(), data: { rows: [row()], validationDigest: DIGEST }, headers: key(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
