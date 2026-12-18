/**
 * Active Clients: list, summary, filter options, details, edit, archive and restore.
 * Sources: BRD 3.5.11.27 to 3.5.11.30, 3.5.11.33 to 3.5.11.35; flow 2.8.25.
 * Runs as: SuperAdmin (edit, archive and restore are Super Admin only). The clients belong to the sales-executive test
 * user, who works the target and sends the payment details; the Super Admin confirms the payment. Needs saved
 * organisation details. Who else sees contacts or invites: hr-admin-invitation.spec.ts.
 *
 * A client cannot be deleted: every QA bank is left archived (INACTIVE). Tests run one after the other because they
 * share two banks and the write budget (20 requests per user, route and minute).
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { userIdOf } from '../../../config/apps/banking/routing';

const CLIENTS = '/api/v1/sales/clients';
const SUMMARY = '/api/v1/sales/clients/summary';
const FILTERS = '/api/v1/sales/clients/filter-options';
const CLIENT = '/api/v1/sales/clients/{tenantId}';
const CLIENT_RESTORE = '/api/v1/sales/clients/{tenantId}/restore';
const STALE = `"tp1.${'A'.repeat(43)}"`;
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

test.describe.configure({ mode: 'default' });

type Client = Awaited<ReturnType<typeof newActiveBank>>;
const key = () => ({ 'Idempotency-Key': random.uuid() });

async function details(api: ApiClient, tenantId: string) {
  const res = await api.get(CLIENT, { pathParams: { tenantId } });
  await expect(res).toHaveStatus(200);
  return { data: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}
/** The Edit Client body that changes nothing. */
async function editBody(api: ApiClient, tenantId: string) {
  const { data, etag } = await details(api, tenantId);
  const o = data.organisation;
  const c = data.primaryContact;
  return {
    etag,
    body: {
      bank: { name: data.bankName, bankTypeId: o.bankType.id, registrationNumber: o.registrationNumber, headOfficeLocation: o.headOfficeLocation, website: o.website },
      address: { streetAddress: o.streetAddress, stateId: data.location.state.id, city: data.location.city, district: data.location.district, pinCode: data.location.pinCode },
      organisation: { branchCount: o.branchCount, employeeCount: o.employeeCount, coreBankingSolutionId: o.coreBankingSolution?.id ?? null, existingMisSolution: o.existingMisSolution },
      primaryContact: { name: c.name, designation: c.designation, email: c.email, countryCode: c.countryCode, mobileNumber: c.mobileNumber, officePhone: c.officePhone },
    },
  };
}
const edit = (api: ApiClient, tenantId: string, etag: string, data: unknown) => api.patch(CLIENT, { pathParams: { tenantId }, data, headers: { 'If-Match': etag, ...key() } });
const deactivate = (api: ApiClient, tenantId: string, headers: Record<string, string> = key()) => api.post(CLIENT_DEACTIVATE, { pathParams: { tenantId }, headers });
const restore = (api: ApiClient, tenantId: string, headers: Record<string, string> = key()) => api.post(CLIENT_RESTORE, { pathParams: { tenantId }, headers });

/** An active client, an archived one and a bank that is still a prospect. */
let active: Client;
let archived: Client;
let prospect: Bank;

// `as`: a hook runs as the role of the test it serves.
test.beforeAll(async ({ as }) => {
  const api = as('super-admin');
  active = await newActiveBank(api, as('sales-executive'));
  archived = await newActiveBank(api, as('sales-executive'));
  await expect(await deactivate(api, archived.tenantId)).toHaveStatus(200);
  prospect = await newProspect(api);
});

test.afterAll(async ({ as }) => {
  const api = as('super-admin');
  if (active) await archiveClient(api, active.tenantId);
  if (prospect) await archiveProspect(api, prospect.prospectId);
});

test.describe('GET /api/v1/sales/clients', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-API-001 a paid bank is listed as an active client, found by its Bank ID', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.27', 'BRD 2.8.25') }, async ({ api }) => {
    const res = await api.get(CLIENTS, { params: { search: active.tenantCode } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ tenantId: active.tenantId, tenantCode: active.tenantCode, status: 'ACTIVE', hrAdminState: 'NOT_INVITED', branchCount: 2 });
    expect(data[0].onboardedAt).toBeTruthy();
    expect(data[0].executive.userId).toBeTruthy();
  });

  test('SALES-CLIENTS-API-002 a row carries no contact', { tag: ['@positive', '@regression', '@security'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    const res = await api.get(CLIENTS, { params: { search: active.tenantCode } });
    await expect(res).toHaveStatus(200);
    expect(JSON.stringify((await res.json()).data)).not.toMatch(/email|phone|mobileNumber|contact/i);
  });

  test('SALES-CLIENTS-API-003 archived clients are listed with INACTIVE or its alias ARCHIVED only', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    for (const [status, found] of [[undefined, 0], ['ACTIVE', 0], ['INACTIVE', 1], ['ARCHIVED', 1]] as const) {
      const res = await api.get(CLIENTS, { params: { search: archived.tenantCode, status } });
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data, `status=${status}`).toHaveLength(found);
      if (found) expect(data[0].status).toBe('INACTIVE');
    }
  });

  test('SALES-CLIENTS-API-004 a bank that is still a prospect is not a client', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    const res = await api.get(CLIENTS, { params: { search: prospect.tenantCode } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual([]);
  });

  test('SALES-CLIENTS-API-005 a state or executive that matches nothing is an empty page', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    for (const params of [{ stateId: random.uuid() }, { executiveUserId: random.uuid() }]) {
      const res = await api.get(CLIENTS, { params });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data).toEqual([]);
    }
  });

  test('SALES-CLIENTS-API-006 newest onboarded first by default; branch count can be sorted both ways', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    const times = async (params: Record<string, string>, field: string) => {
      const res = await api.get(CLIENTS, { params: { limit: 100, ...params } });
      await expect(res).toHaveStatus(200);
      return (await res.json()).data.map((c: Record<string, unknown>) => c[field]);
    };
    const onboarded: string[] = (await times({}, 'onboardedAt')).map((t: string) => new Date(t).toISOString());
    expect(onboarded).toEqual([...onboarded].sort().reverse());
    const up: number[] = await times({ sortBy: 'branchCount', sortDirection: 'ASC' }, 'branchCount');
    expect(up).toEqual([...up].sort((a, b) => a - b));
    const down: number[] = await times({ sortBy: 'branchCount', sortDirection: 'DESC' }, 'branchCount');
    expect(down).toEqual([...down].sort((a, b) => b - a));
  });

  test('SALES-CLIENTS-API-007 without a token the list is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    const res = await api.get(CLIENTS, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-008 an unknown status is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    const res = await api.get(CLIENTS, { params: { status: 'PROSPECT' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-009 an unknown sort field is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    const res = await api.get(CLIENTS, { params: { sortBy: 'city' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-010 a search over 100 characters is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    const res = await api.get(CLIENTS, { params: { search: 'q'.repeat(101) } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-011 a limit over 100 is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    const res = await api.get(CLIENTS, { params: { limit: 101 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-012 an unknown parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.27') }, async ({ api }) => {
    const res = await api.get(CLIENTS, { params: { unknown: 'x' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/clients/summary', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-API-013 the figures cover the active clients and never exceed them', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.28', 'BRD 2.8.25') }, async ({ api }) => {
    const res = await api.get(SUMMARY);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.totalClients).toBeGreaterThanOrEqual(1);
    expect(data.branches).toBeGreaterThanOrEqual(2);
    expect(data.hrAdminInvited + data.hrAdminActive).toBeLessThanOrEqual(data.totalClients);
  });

  test('SALES-CLIENTS-API-014 without a token the summary is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.28') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-015 a query parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.28') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { status: 'ACTIVE' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/clients/filter-options', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-API-016 the options hold the state and the owner of active and archived clients', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.29') }, async ({ api }) => {
    const res = await api.get(FILTERS);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    for (const { tenantId } of [active, archived]) {
      const c = (await details(api, tenantId)).data;
      expect(data.states.map((s: { id: string }) => s.id)).toContain(c.location.state.id);
      expect(data.executives.map((e: { userId: string }) => e.userId)).toContain(c.relationship.executive.userId);
    }
    for (const e of data.executives) expect(['SALES_EXECUTIVE', 'SALES_MANAGER', 'SALES_HEAD', 'SUPER_ADMIN']).toContain(e.role);
  });

  test('SALES-CLIENTS-API-017 without a token the options are refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.29') }, async ({ api }) => {
    const res = await api.get(FILTERS, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-018 a status parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.29') }, async ({ api }) => {
    const res = await api.get(FILTERS, { params: { status: 'INACTIVE' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/clients/{tenantId}', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-API-019 a Super Admin sees the contacts in full, the subscription year and the next actions', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.30', 'BRD 2.8.25') }, async ({ api }) => {
    const { data, etag } = await details(api, active.tenantId);
    expect(data).toMatchObject({ contactsMasked: false, primaryContact: { name: 'QA Contact', countryCode: '+91' }, sales: { leadRating: 'WARM' } });
    expect(data.primaryContact.email).toMatch(/@example\.test$/);
    expect([...data.allowedActions].sort()).toEqual(['DEACTIVATE', 'EDIT', 'INVITE_HR_ADMIN']);
    expect(etag).toMatch(/^"tp1\./);
    const { onboardedAt, subscriptionStartDate, subscriptionEndDate } = data.relationship;
    expect(new Date(subscriptionStartDate).getTime()).toBe(new Date(onboardedAt).getTime());
    expect(new Date(subscriptionEndDate).getUTCFullYear()).toBe(new Date(subscriptionStartDate).getUTCFullYear() + 1);
  });

  test('SALES-CLIENTS-API-020 an archived client is readable and can only be restored', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.30') }, async ({ api }) => {
    const { data } = await details(api, archived.tenantId);
    expect(data.allowedActions).toEqual(['RESTORE']);
  });

  test('SALES-CLIENTS-API-021 without a token the details are refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.30') }, async ({ api }) => {
    const res = await api.get(CLIENT, { pathParams: { tenantId: active.tenantId }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-022 an unknown client is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.30') }, async ({ api }) => {
    const res = await api.get(CLIENT, { pathParams: { tenantId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-023 a bank that is still a prospect is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.30') }, async ({ api }) => {
    const res = await api.get(CLIENT, { pathParams: { tenantId: prospect.tenantId } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-024 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.30') }, async ({ api }) => {
    const res = await api.get(CLIENT, { pathParams: { tenantId: 'abc' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-025 a query parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.30') }, async ({ api }) => {
    const res = await api.get(CLIENT, { pathParams: { tenantId: active.tenantId }, params: { x: '1' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/sales/clients/{tenantId}', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-API-026 name, registration number, branches and contact are corrected under a new version', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.33', 'BRD 2.8.25') }, async ({ api }) => {
    const { body, etag } = await editBody(api, active.tenantId);
    const name = `QA Bank ${random.string(8)}`;
    const registrationNumber = `QA_${random.string(12).toUpperCase()}`;
    const res = await edit(api, active.tenantId, etag, { ...body, bank: { ...body.bank, name, registrationNumber }, organisation: { ...body.organisation, branchCount: 3 }, primaryContact: { ...body.primaryContact, name: 'QA Contact Two' } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ bankName: name, organisation: { registrationNumber, branchCount: 3 }, primaryContact: { name: 'QA Contact Two' } });
    expect(res.headers()['etag']).not.toBe(etag);
  });

  test('SALES-CLIENTS-API-027 an edit without the sales section leaves the lead rating; with it the rating changes', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.33') }, async ({ api }) => {
    const before = await editBody(api, active.tenantId);
    const { sales } = (await details(api, active.tenantId)).data;
    const same = await edit(api, active.tenantId, before.etag, before.body);
    await expect(same).toHaveStatus(200);
    expect((await same.json()).data.sales).toEqual(sales);
    const res = await edit(api, active.tenantId, same.headers()['etag'] ?? '', { ...before.body, sales: { leadSourceId: sales.leadSource.id, leadRating: 'HOT' } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data.sales.leadRating).toBe('HOT');
  });

  test('SALES-CLIENTS-API-028 a registration number of another bank is refused (409 / 4102)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.33') }, async ({ api }) => {
    const { body, etag } = await editBody(api, active.tenantId);
    const { registrationNumber } = (await details(api, archived.tenantId)).data.organisation;
    const res = await edit(api, active.tenantId, etag, { ...body, bank: { ...body.bank, registrationNumber } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4102');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-029 an unknown bank type or state is refused (422 / 4012)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.33') }, async ({ api }) => {
    const { body, etag } = await editBody(api, active.tenantId);
    for (const data of [{ ...body, bank: { ...body.bank, bankTypeId: random.uuid() } }, { ...body, address: { ...body.address, stateId: random.uuid() } }]) {
      const res = await edit(api, active.tenantId, etag, data);
      await expect(res).toHaveStatus(422);
      await expect(res).toHaveAppCode('4012');
      await expect(res).toNotLeak();
    }
  });

  test('SALES-CLIENTS-API-030 invalid bodies are refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.33') }, async ({ api }) => {
    const { body, etag } = await editBody(api, active.tenantId);
    const { leadSource } = (await details(api, active.tenantId)).data.sales;
    const bad: Record<string, unknown> = {
      'registration number cleared': { ...body, bank: { ...body.bank, registrationNumber: null } },
      'no contact': { ...body, primaryContact: undefined },
      'no branches': { ...body, organisation: { ...body.organisation, branchCount: 0 } },
      'malformed phone': { ...body, primaryContact: { ...body.primaryContact, mobileNumber: 'abc' } },
      'malformed PIN code': { ...body, address: { ...body.address, pinCode: '012' } },
      'owner named': { ...body, sales: { leadSourceId: leadSource.id, leadRating: 'HOT', proposedOwnerUserId: random.uuid() } },
      'tier sent': { ...body, tier: 'T1' },
    };
    for (const [name, data] of Object.entries(bad)) {
      await test.step(name, async () => {
        const res = await edit(api, active.tenantId, etag, data);
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      });
    }
  });

  test('SALES-CLIENTS-API-031 an archived client cannot be edited (409 / 4126)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.33') }, async ({ api }) => {
    const { body, etag } = await editBody(api, archived.tenantId);
    const res = await edit(api, archived.tenantId, etag, body);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4126');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-032 a stale If-Match is refused (412 / 4105)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.33') }, async ({ api }) => {
    const { body } = await editBody(api, active.tenantId);
    const res = await edit(api, active.tenantId, STALE, body);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4105');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-033 If-Match and Idempotency-Key are required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.33') }, async ({ api }) => {
    const { body, etag } = await editBody(api, active.tenantId);
    for (const headers of [key(), { 'If-Match': etag }] as Record<string, string>[]) {
      const res = await api.patch(CLIENT, { pathParams: { tenantId: active.tenantId }, data: body, headers });
      await expect(res).toHaveStatus(428);
      await expect(res).toHaveAppCode('4104');
      await expect(res).toNotLeak();
    }
  });

  test('SALES-CLIENTS-API-034 an unknown client is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.33') }, async ({ api }) => {
    const res = await edit(api, random.uuid(), STALE, {});
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-035 without a token nothing is edited (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.33') }, async ({ api }) => {
    const res = await api.patch(CLIENT, { pathParams: { tenantId: active.tenantId }, data: {}, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/clients/{tenantId}/deactivate', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-API-036 an archived client leaves the active list; a replay returns the same answer', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.34', 'BRD 2.8.25') }, async ({ api }) => {
    await restore(api, archived.tenantId);
    const headers = key();
    const res = await deactivate(api, archived.tenantId, headers);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ tenantId: archived.tenantId, status: 'INACTIVE' });
    expect(data.inactivatedAt).toBeTruthy();
    const replay = await deactivate(api, archived.tenantId, headers);
    await expect(replay).toHaveStatus(200);
    expect((await replay.json()).data).toEqual(data);
    const list = await api.get(CLIENTS, { params: { search: archived.tenantCode } });
    await expect(list).toHaveStatus(200);
    expect((await list.json()).data).toEqual([]);
  });

  test('SALES-CLIENTS-API-037 an archived client cannot be archived again (409 / 4126)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.34') }, async ({ api }) => {
    const res = await deactivate(api, archived.tenantId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4126');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-038 a bank that is still a prospect is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.34') }, async ({ api }) => {
    const res = await deactivate(api, prospect.tenantId);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-039 an unknown client is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.34') }, async ({ api }) => {
    const res = await deactivate(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-040 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.34') }, async ({ api }) => {
    const res = await deactivate(api, 'abc');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-041 a body is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.34') }, async ({ api }) => {
    const res = await api.post(CLIENT_DEACTIVATE, { pathParams: { tenantId: archived.tenantId }, data: { reason: 'QA' }, headers: key() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-042 the Idempotency-Key is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.34') }, async ({ api }) => {
    const res = await deactivate(api, archived.tenantId, {});
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-043 without a token nothing is archived (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.34') }, async ({ api }) => {
    const res = await api.post(CLIENT_DEACTIVATE, { pathParams: { tenantId: archived.tenantId }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/clients/{tenantId}/restore', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-API-044 a restored client is active again with its onboarding date', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.35', 'BRD 2.8.25') }, async ({ api }) => {
    const before = (await details(api, archived.tenantId)).data;
    const res = await restore(api, archived.tenantId);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ tenantId: archived.tenantId, status: 'ACTIVE' });
    const after = (await details(api, archived.tenantId)).data;
    expect(after.relationship.onboardedAt).toBe(before.relationship.onboardedAt);
    expect(after.allowedActions).toContain('DEACTIVATE');
    const back = await deactivate(api, archived.tenantId);
    await expect(back).toHaveStatus(200);
  });

  test('SALES-CLIENTS-API-045 an active client cannot be restored (409 / 4127)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.35') }, async ({ api }) => {
    const res = await restore(api, active.tenantId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4127');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-046 a bank that is still a prospect is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.35') }, async ({ api }) => {
    const res = await restore(api, prospect.tenantId);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-047 an unknown client is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.35') }, async ({ api }) => {
    const res = await restore(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-048 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.35') }, async ({ api }) => {
    const res = await restore(api, 'abc');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-049 a body is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.35') }, async ({ api }) => {
    const res = await api.post(CLIENT_RESTORE, { pathParams: { tenantId: active.tenantId }, data: { reason: 'QA' }, headers: key() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-050 the Idempotency-Key is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.35') }, async ({ api }) => {
    const res = await restore(api, active.tenantId, {});
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-051 without a token nothing is restored (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.35') }, async ({ api }) => {
    const res = await api.post(CLIENT_RESTORE, { pathParams: { tenantId: active.tenantId }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
