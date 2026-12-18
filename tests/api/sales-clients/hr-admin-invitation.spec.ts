/**
 * Inviting a client's first user (the Bank HR Head, "HR Admin" on screen) and resending the invitation.
 * Sources: BRD 3.5.11.31, 3.5.11.32; flow 2.8.25.
 * Runs as: SuperAdmin. Needs an eligible Sales user and saved organisation details.
 *
 * Invitations go to example.test addresses. They cannot be withdrawn here: the QA banks end archived, so an
 * invitation cannot be accepted, and it expires on its own. Budget: 10 invitation requests per user and minute.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const CLIENT = '/api/v1/sales/clients/{tenantId}';
const INVITE = '/api/v1/sales/clients/{tenantId}/hr-admin-invitation';
const RESEND = '/api/v1/sales/clients/{tenantId}/hr-admin-invitation/resend';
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

test.describe.configure({ mode: 'default' });

type Client = Awaited<ReturnType<typeof newActiveBank>>;
const key = () => ({ 'Idempotency-Key': random.uuid() });
const person = () => ({ firstName: 'QA', lastName: `Admin ${random.string(5)}`, email: random.email(), countryCode: '+91', mobileNumber: `98${random.digits(8)}` });
const invite = (api: ApiClient, tenantId: string, data: unknown = person(), headers: Record<string, string> = key()) => api.post(INVITE, { pathParams: { tenantId }, data, headers });
const resend = (api: ApiClient, tenantId: string, headers: Record<string, string> = key()) => api.post(RESEND, { pathParams: { tenantId }, headers });
async function details(api: ApiClient, tenantId: string) {
  const res = await api.get(CLIENT, { pathParams: { tenantId } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}

const clients: Client[] = [];
async function client(api: ApiClient): Promise<Client> {
  const c = await newActiveBank(api);
  clients.push(c);
  return c;
}

/** A client nobody is invited for, one with a pending invitation, an archived one and a bank that is still a prospect. */
let fresh: Client;
let invited: Client & { email: string };
let archived: Client;
let prospect: Bank;

test.beforeAll(async ({ api }) => {
  fresh = await client(api);
  const who = person();
  invited = { ...(await client(api)), email: who.email };
  await expect(await invite(api, invited.tenantId, who)).toHaveStatus(201);
  archived = await newActiveBank(api);
  await archiveClient(api, archived.tenantId);
  prospect = await newProspect(api);
});

test.afterAll(async ({ api }) => {
  for (const { tenantId } of clients.splice(0)) await archiveClient(api, tenantId);
  if (prospect) await archiveProspect(api, prospect.prospectId);
});

test.describe('POST /api/v1/sales/clients/{tenantId}/hr-admin-invitation', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-API-052 the invitation is queued and shown on the client; a replay sends nothing new', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.31', 'BRD 2.8.25') }, async ({ api }) => {
    const { tenantId } = await client(api);
    const who = person();
    const headers = key();
    const res = await invite(api, tenantId, who, headers);
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ tenantId, hrAdminState: 'INVITED', deliveryStatus: 'QUEUED' });
    expect(new Date(data.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(JSON.stringify(data), 'neither token nor link is returned').not.toMatch(/token|https?:/i);

    const replay = await invite(api, tenantId, who, headers);
    await expect(replay).toHaveStatus(201);
    expect((await replay.json()).data.invitationId).toBe(data.invitationId);
    const c = await details(api, tenantId);
    expect(c.hrAdmin).toMatchObject({ state: 'INVITED', email: who.email, userId: data.userId, invitationsSent: 1, invitation: { status: 'PENDING', resendCount: 0 } });
    expect(c.allowedActions).toContain('RESEND_HR_ADMIN_INVITE');
    expect(c.allowedActions).not.toContain('INVITE_HR_ADMIN');
    const other = await invite(api, tenantId, person(), headers);
    await expect(other).toHaveStatus(409);
    await expect(other).toHaveAppCode('4109');
    await expect(other).toNotLeak();
  });

  test('SALES-CLIENTS-API-053 a second HR Admin is refused while one is invited (409 / 4128)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.31') }, async ({ api }) => {
    const res = await invite(api, invited.tenantId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4128');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-054 an archived client is refused (409 / 4126)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.31') }, async ({ api }) => {
    const res = await invite(api, archived.tenantId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4126');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-055 a bank that is still a prospect is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.31') }, async ({ api }) => {
    const res = await invite(api, prospect.tenantId);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-056 an unknown client is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.31') }, async ({ api }) => {
    const res = await invite(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-057 the email of an active user is refused (409 / 1054)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.31') }, async ({ api, user }) => {
    const res = await invite(api, fresh.tenantId, { ...person(), email: user.email });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('1054');
    await expect(res).toNotLeak();
    expect((await details(api, fresh.tenantId)).hrAdmin?.state ?? 'NOT_INVITED').toBe('NOT_INVITED');
  });

  test('SALES-CLIENTS-API-058 invalid bodies are refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.31') }, async ({ api }) => {
    const ok = person();
    const bad: Record<string, unknown> = {
      'no first name': { ...ok, firstName: undefined },
      'malformed email': { ...ok, email: 'not-an-email' },
      'malformed phone': { ...ok, mobileNumber: '12' },
      'unknown field': { ...ok, designation: 'QA' },
    };
    for (const [name, data] of Object.entries(bad)) {
      await test.step(name, async () => {
        const res = await invite(api, fresh.tenantId, data);
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      });
    }
  });

  test('SALES-CLIENTS-API-059 the Idempotency-Key is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.31') }, async ({ api }) => {
    const res = await invite(api, fresh.tenantId, person(), {});
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-060 without a token nobody is invited (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.31') }, async ({ api }) => {
    const res = await api.post(INVITE, { pathParams: { tenantId: fresh.tenantId }, data: person(), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/clients/{tenantId}/hr-admin-invitation/resend', { tag: '@sales-clients' }, () => {
  test('SALES-CLIENTS-API-061 after the cooldown the same invitation is sent again; at once it is refused (429 / 1059)', { tag: ['@positive', '@smoke', '@regression', '@destructive', '@slow'], annotation: requirement('BRD 3.5.11.32', 'BRD 2.8.25') }, async ({ api }) => {
    const { hrAdmin } = await details(api, invited.tenantId);
    const wait = Math.max(0, new Date(hrAdmin.invitation.nextResendAt).getTime() - Date.now()) + 1_000;
    test.setTimeout(wait + 90_000);
    await new Promise((r) => setTimeout(r, wait));
    const res = await resend(api, invited.tenantId);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ tenantId: invited.tenantId, invitationId: hrAdmin.invitation.invitationId, resendCount: hrAdmin.invitation.resendCount + 1, resendsRemaining: hrAdmin.invitation.resendsRemaining - 1, deliveryStatus: 'QUEUED' });
    const again = await resend(api, invited.tenantId);
    await expect(again).toHaveStatus(429);
    await expect(again).toHaveAppCode('1059');
    await expect(again).toNotLeak();
    expect(again.headers()['retry-after']).toBeTruthy();
  });

  test('SALES-CLIENTS-API-062 a client nobody is invited for is refused (409 / 4129)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.32') }, async ({ api }) => {
    const res = await resend(api, fresh.tenantId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4129');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-063 an archived client is refused (409 / 4126)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.32') }, async ({ api }) => {
    const res = await resend(api, archived.tenantId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4126');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-064 an unknown client is not found (404 / 4125)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.32') }, async ({ api }) => {
    const res = await resend(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4125');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-065 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.32') }, async ({ api }) => {
    const res = await resend(api, 'abc');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-066 a body is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.32') }, async ({ api }) => {
    const res = await api.post(RESEND, { pathParams: { tenantId: invited.tenantId }, data: { email: random.email() }, headers: key() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-067 the Idempotency-Key is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.32') }, async ({ api }) => {
    const res = await resend(api, invited.tenantId, {});
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-CLIENTS-API-068 without a token nothing is sent (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.32') }, async ({ api }) => {
    const res = await api.post(RESEND, { pathParams: { tenantId: invited.tenantId }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
