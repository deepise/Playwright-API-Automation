/**
 * Reassigning a target, sending the payment details and confirming the payment.
 * Sources: BRD 3.5.11.20, 3.5.11.21, 3.5.11.23, 3.5.11.24, 2.8.7; flow 2.8.24.
 * Runs as the BRD's actors:
 *   - the SuperAdmin assigns, reassigns any target (also one awaiting payment), confirms payments (Super Admin only)
 *     and runs the input checks, where the role does not matter;
 *   - the Sales Executive, as the assignee, works their own target and sends its payment details (BRD 3.5.11.23);
 *   - the Sales Manager and the Sales Head reassign only their own target, to their own downline (last describe),
 *     which is built there: an Executive invited under the Sales Manager, a Manager under the Sales Head (BRD 2.8.7).
 * The hooks set up and clean up as the SuperAdmin. Needs saved organisation details (else 409 / 4120).
 *
 * Payment mails go to example.test addresses only. Open targets end Lost with an archived prospect; a confirmed
 * payment cannot be undone, so that QA bank is archived as a client.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { deactivateUser, newSalesUser } from '../../../config/apps/banking/test-users';
import { userIdOf } from '../../../config/apps/banking/routing';

const REASSIGNEES = '/api/v1/sales/targets/{targetId}/eligible-reassignees';
const REASSIGN = '/api/v1/sales/targets/{targetId}/reassign';
const STALE = `"tg1.${'A'.repeat(43)}"`;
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
 * Takes a new bank through the sales flow until Confirm Payment makes it ACTIVE (BRD 2.8.24): the Super Admin (`api`)
 * assigns it to the assignee, who works it and sends the payment details; the Super Admin confirms. Needs the
 * organisation details.
 */
async function newActiveBank(api: ApiClient, assignee: ApiClient): Promise<Bank & { targetId: string }> {
  const bank = await newProspect(api);
  const targetId = await newTarget(api, bank.prospectId, await userIdOf(assignee));
  await moveStage(assignee, targetId, 'SUBSCRIPTION_REQUESTED');
  const sent = await assignee.post(PAYMENT_SEND, { pathParams: { targetId }, data: { recipient: 'PRIMARY' }, headers: { 'Idempotency-Key': random.uuid() } });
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

const used: { bank: Bank; targetId: string }[] = [];
/**
 * A new QA prospect with an open target, assigned by `api` to the person named (or its first option); when a stage is
 * given, `worker` (the assignee, BRD 3.5.11.18; default `api`) moves it there.
 */
async function openTarget(api: ApiClient, stage?: string, assigneeUserId?: string, worker: ApiClient = api) {
  const bank = await newProspect(api);
  const targetId = await newTarget(api, bank.prospectId, assigneeUserId);
  used.push({ bank, targetId });
  if (stage) await moveStage(worker, targetId, stage);
  return targetId;
}
async function details(api: ApiClient, targetId: string) {
  const res = await api.get(TARGET, { pathParams: { targetId } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}
const reassign = (api: ApiClient, targetId: string, etag: string, data: unknown) => api.post(REASSIGN, { pathParams: { targetId }, data, headers: { 'If-Match': etag } });
const send = (api: ApiClient, targetId: string, data: unknown = { recipient: 'PRIMARY' }, key = random.uuid()) => api.post(PAYMENT_SEND, { pathParams: { targetId }, data, headers: { 'Idempotency-Key': key } });
const confirm = (api: ApiClient, targetId: string, etag: string) => api.post(PAYMENT_CONFIRM, { pathParams: { targetId }, headers: { 'If-Match': etag } });

/** A target that stays open at New, one that stays Lost and a bank whose payment is confirmed. */
let open: string;
let lost: string;
let paid: Awaited<ReturnType<typeof newActiveBank>>;
/** A new Executive, whom no other test assigns anything to. */
let colleague = '';

// `as('super-admin')`: a hook runs as the role of the test it serves, which may be another role here.
test.beforeAll(async ({ as, mail }) => {
  const api = as('super-admin');
  colleague = (await newSalesUser(api, mail)).userId;
  open = await openTarget(api);
  lost = await openTarget(api);
  await moveStage(api, lost, 'LOST', 'QA lost');
  paid = await newActiveBank(api, as('sales-executive'));
});

test.afterAll(async ({ as }) => {
  const api = as('super-admin');
  if (paid) await archiveClient(api, paid.tenantId);
  for (const { bank, targetId } of used.splice(0)) {
    const { targetStatus } = await details(api, targetId);
    if (targetStatus === 'COMPLETED') {
      await archiveClient(api, bank.tenantId);
      continue;
    }
    if (targetStatus === 'OPEN') await moveStage(api, targetId, 'LOST', 'QA clean-up');
    await archiveProspect(api, bank.prospectId);
  }
  if (colleague) await deactivateUser(api, colleague);
  colleague = '';
});

test.describe('GET /api/v1/sales/targets/{targetId}/eligible-reassignees', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-API-064 the options leave out the current assignee', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
    const { assignee } = await details(api, open);
    const res = await api.get(REASSIGNEES, { pathParams: { targetId: open }, params: { limit: 100 } });
    await expect(res).toHaveStatus(200);
    const { items } = (await res.json()).data;
    const ids = items.map((p: { userId: string }) => p.userId);
    expect(ids).toContain(colleague);
    expect(ids).not.toContain(assignee.userId);
    for (const p of items) expect(['SALES_HEAD', 'SALES_MANAGER', 'SALES_EXECUTIVE']).toContain(p.positionCode);
  });

  test('SALES-TARGETS-API-065 a search without a match returns no option', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
    const res = await api.get(REASSIGNEES, { pathParams: { targetId: open }, params: { search: `QA${random.string(20)}` } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data.items).toEqual([]);
  });

  test('SALES-TARGETS-API-066 a closed target has no options (409 / 4115)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
    const res = await api.get(REASSIGNEES, { pathParams: { targetId: lost } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4115');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-067 an unknown target is not found (404 / 4113)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
    const res = await api.get(REASSIGNEES, { pathParams: { targetId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4113');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-068 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
    const res = await api.get(REASSIGNEES, { pathParams: { targetId: 'abc' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-069 an unknown parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
    const res = await api.get(REASSIGNEES, { pathParams: { targetId: open }, params: { role: 'x' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-070 without a token the options are refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
    const res = await api.get(REASSIGNEES, { pathParams: { targetId: open }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/targets/{targetId}/reassign', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-API-071 the target and the prospect move to the new assignee, with a new priority', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.21', 'BRD 2.8.24') }, async ({ api }) => {
    const targetId = await openTarget(api);
    const before = await details(api, targetId);
    const assigneeUserId = colleague;
    const res = await reassign(api, targetId, await targetEtag(api, targetId), { assigneeUserId, priority: 'HIGH', reason: 'QA reassign' });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ targetId, assignee: { userId: assigneeUserId }, reassignedFrom: { userId: before.assignee.userId }, priority: 'HIGH', stage: { code: 'NEW' }, dueDate: before.dueDate });
    const prospect = await api.get(PROSPECT, { pathParams: { prospectId: before.prospectId } });
    await expect(prospect).toHaveStatus(200);
    expect((await prospect.json()).data.currentOwner.userId).toBe(assigneeUserId);
    expect((await details(api, targetId)).events.map((e: { eventType: string }) => e.eventType)).toContain('REASSIGNED');
  });

  test('SALES-TARGETS-API-072 a Super Admin may reassign a target that awaits payment; its stage stays', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.21') }, async ({ api }) => {
    const targetId = await openTarget(api, 'SUBSCRIPTION_REQUESTED');
    const assigneeUserId = colleague;
    const res = await reassign(api, targetId, await targetEtag(api, targetId), { assigneeUserId });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ assignee: { userId: assigneeUserId }, stage: { code: 'SUBSCRIPTION_REQUESTED' }, priority: 'MEDIUM' });
  });

  test('SALES-TARGETS-API-073 the current assignee and an unknown person are refused (422 / 4106)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.21') }, async ({ api }) => {
    const { assignee } = await details(api, open);
    const etag = await targetEtag(api, open);
    for (const assigneeUserId of [assignee.userId, random.uuid()]) {
      const res = await reassign(api, open, etag, { assigneeUserId });
      await expect(res).toHaveStatus(422);
      await expect(res).toHaveAppCode('4106');
      await expect(res).toNotLeak();
    }
  });

  test('SALES-TARGETS-API-074 a closed target cannot be reassigned (409 / 4115)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.21') }, async ({ api }) => {
    const res = await reassign(api, lost, await targetEtag(api, lost), { assigneeUserId: colleague });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4115');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-075 a stale If-Match is refused (412 / 4121)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.21') }, async ({ api }) => {
    const res = await reassign(api, open, STALE, { assigneeUserId: colleague });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4121');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-076 invalid bodies are refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.21') }, async ({ api }) => {
    const etag = await targetEtag(api, open);
    const assigneeUserId = random.uuid();
    for (const data of [{}, { assigneeUserId: 'abc' }, { assigneeUserId, priority: 'URGENT' }, { assigneeUserId, reason: '' }, { assigneeUserId, extra: true }]) {
      const res = await reassign(api, open, etag, data);
      await expect(res).toHaveStatus(400);
      await expect(res).toHaveAppCode('0001');
      await expect(res).toNotLeak();
    }
  });

  test('SALES-TARGETS-API-077 the If-Match is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.21') }, async ({ api }) => {
    const res = await api.post(REASSIGN, { pathParams: { targetId: open }, data: { assigneeUserId: random.uuid() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-078 an unknown target is not found (404 / 4113)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.21') }, async ({ api }) => {
    const res = await reassign(api, random.uuid(), STALE, { assigneeUserId: random.uuid() });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4113');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-079 without a token nothing is reassigned (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.21') }, async ({ api }) => {
    const res = await api.post(REASSIGN, { pathParams: { targetId: open }, data: { assigneeUserId: random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/targets/{targetId}/payment-details/send', { tag: '@sales-targets' }, () => {
  // The assignee sends the payment details of their own target (BRD 3.5.11.23; 2.8.24 step 6).
  test.describe('as the assignee, a Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-TARGETS-API-080 the payment details go to the primary contact and the target awaits payment', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.23', 'BRD 2.8.24') }, async ({ api, as }) => {
      const targetId = await openTarget(as('super-admin'), 'SUBSCRIPTION_REQUESTED', await userIdOf(api), api);
      const key = random.uuid();
      const res = await send(api, targetId, { recipient: 'PRIMARY' }, key);
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data).toMatchObject({ targetId, recipient: 'PRIMARY', paymentState: 'SENT', displayStatus: 'AWAITING_PAYMENT' });
      expect(data.paymentSentAt).toBeTruthy();

      const replay = await send(api, targetId, { recipient: 'PRIMARY' }, key);
      await expect(replay).toHaveStatus(200);
      const sentEvents = (await details(api, targetId)).events.filter((e: { eventType: string }) => e.eventType === 'PAYMENT_SENT');
      expect(sentEvents, 'the replay sends nothing').toHaveLength(1);
      expect(sentEvents[0].recipientKind).toBe('PRIMARY');
      const other = await send(api, targetId, { recipient: 'SECONDARY' }, key);
      await expect(other).toHaveStatus(409);
      await expect(other).toHaveAppCode('4109');
      await expect(other).toNotLeak();
    });

    test('SALES-TARGETS-API-081 a resend with a new key keeps the time of the first one', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.23') }, async ({ api, as }) => {
      const targetId = await openTarget(as('super-admin'), 'SUBSCRIPTION_REQUESTED', await userIdOf(api), api);
      const first = await send(api, targetId);
      await expect(first).toHaveStatus(200);
      const again = await send(api, targetId);
      await expect(again).toHaveStatus(200);
      expect((await again.json()).data.paymentSentAt).toBe((await first.json()).data.paymentSentAt);
    });

    test('SALES-TARGETS-API-082 a bank without a secondary contact cannot be mailed there (409 / 4117)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.23') }, async ({ api, as }) => {
      const targetId = await openTarget(as('super-admin'), 'SUBSCRIPTION_REQUESTED', await userIdOf(api), api);
      const res = await send(api, targetId, { recipient: 'SECONDARY' });
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('4117');
      await expect(res).toNotLeak();
    });

  });

  test('SALES-TARGETS-API-083 a target before Subscription Requested is refused (409 / 4117)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.23') }, async ({ api }) => {
    const res = await send(api, open);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4117');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-084 a closed target is refused (409 / 4115)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.23') }, async ({ api }) => {
    const res = await send(api, lost);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4115');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-085 a completed target is refused (409 / 4115)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.23') }, async ({ api }) => {
    const res = await send(api, paid.targetId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4115');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-086 an unknown target is not found (404 / 4113)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.23') }, async ({ api }) => {
    const res = await send(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4113');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-087 an unknown recipient is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.23') }, async ({ api }) => {
    const res = await send(api, open, { recipient: 'OTHER' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-088 an address in the body is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.23') }, async ({ api }) => {
    const res = await send(api, open, { recipient: 'PRIMARY', email: random.email() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-089 the Idempotency-Key is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.23') }, async ({ api }) => {
    const res = await api.post(PAYMENT_SEND, { pathParams: { targetId: open }, data: { recipient: 'PRIMARY' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-090 without a token nothing is sent (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.23') }, async ({ api }) => {
    const res = await api.post(PAYMENT_SEND, { pathParams: { targetId: open }, data: { recipient: 'PRIMARY' }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/targets/{targetId}/payment/confirm', { tag: '@sales-targets' }, () => {
  test('SALES-TARGETS-API-091 confirming the payment completes the target', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.24', 'BRD 2.8.24') }, async ({ api, as }) => {
    const executive = as('sales-executive');
    const targetId = await openTarget(api, 'SUBSCRIPTION_REQUESTED', await userIdOf(executive), executive);
    const sent = await send(executive, targetId);
    await expect(sent).toHaveStatus(200);
    const res = await confirm(api, targetId, await targetEtag(api, targetId));
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ targetId, targetStatus: 'COMPLETED', displayStatus: 'COMPLETED', paymentState: 'CONFIRMED' });
    const after = await details(api, targetId);
    expect(after.paymentConfirmedAt).toBeTruthy();
    expect(after.completedAt).toBeTruthy();
    expect(after.events.map((e: { eventType: string }) => e.eventType)).toContain('PAYMENT_CONFIRMED');
  });

  test('SALES-TARGETS-API-092 the bank becomes Subscribed until its HR Admin signs in', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.24') }, async ({ api }) => {
    test.fixme(true, 'conflict: BRD 3.5.11.24 (IB-51) sets the stage SUBSCRIBED on confirmation, the spec says LIVE');
    expect((await details(api, paid.targetId)).stage.code).toBe('SUBSCRIBED');
  });

  test('SALES-TARGETS-API-093 a payment whose details were never sent is refused (409 / 4118)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.24') }, async ({ api, as }) => {
    const executive = as('sales-executive');
    const targetId = await openTarget(api, 'SUBSCRIPTION_REQUESTED', await userIdOf(executive), executive);
    const res = await confirm(api, targetId, await targetEtag(api, targetId));
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4118');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-094 a payment cannot be confirmed twice (409 / 4119)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.24') }, async ({ api }) => {
    const res = await confirm(api, paid.targetId, await targetEtag(api, paid.targetId));
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4119');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-095 a closed target is refused (409 / 4115)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.24') }, async ({ api }) => {
    const res = await confirm(api, lost, await targetEtag(api, lost));
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4115');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-096 a stale If-Match is refused and nothing is confirmed (412 / 4121)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.24') }, async ({ api, as }) => {
    const executive = as('sales-executive');
    const targetId = await openTarget(api, 'SUBSCRIPTION_REQUESTED', await userIdOf(executive), executive);
    const sent = await send(executive, targetId);
    await expect(sent).toHaveStatus(200);
    const res = await confirm(api, targetId, STALE);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4121');
    await expect(res).toNotLeak();
    expect((await details(api, targetId)).paymentState).toBe('SENT');
  });

  test('SALES-TARGETS-API-097 an unknown target is not found (404 / 4113)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.24') }, async ({ api }) => {
    const res = await confirm(api, random.uuid(), STALE);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4113');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-098 the If-Match is required (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.24') }, async ({ api }) => {
    const res = await api.post(PAYMENT_CONFIRM, { pathParams: { targetId: open } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-099 a body field is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.24') }, async ({ api }) => {
    const res = await api.post(PAYMENT_CONFIRM, { pathParams: { targetId: open }, data: { amount: 1 }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-TARGETS-API-100 without a token nothing is confirmed (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.24') }, async ({ api }) => {
    const res = await api.post(PAYMENT_CONFIRM, { pathParams: { targetId: open }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

/**
 * Reassigning as a Sales Manager and a Sales Head (BRD 3.5.11.20, 3.5.11.21): each only a target assigned to themself,
 * only to their own downline (a Manager: Executives; a Head: Managers and Executives), never to themself or a Head
 * (422 / 4106); a target awaiting payment only the Super Admin may reassign (409 / 4115); a downline member's target
 * is out of scope (404 / 4113).
 * Set-up: the Super Admin invites an Executive under the Sales Manager and a Manager under the Sales Head (BRD 2.8.7),
 * and gives the Manager and the Head targets of their own (only a Super Admin assigns to a Head, BRD 3.5.11.13).
 * Serial steps that share it: after a failure the remaining ones are skipped.
 */
test.describe('Reassigning within a downline', { tag: '@sales-targets' }, () => {
  test.describe.configure({ mode: 'serial' });
  const invited: string[] = [];
  let downlineExecutive = '';
  let downlineManager = '';
  let managersTarget = '';
  let managersAwaiting = '';
  let headsTarget = '';

  // The invited users are deactivated here; the file's afterAll then closes every target, whoever holds it now.
  test.afterAll(async ({ as }) => {
    const admin = as('super-admin');
    for (const userId of invited.splice(0)) await deactivateUser(admin, userId);
  });

  test('SALES-TARGETS-API-125 set-up, Super Admin: a downline for the Sales Manager and the Sales Head, and targets of their own', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 2.8.7', 'BRD 3.5.11.13') }, async ({ api, as, mail }) => {
    const manager = as('sales-manager');
    const head = as('sales-head');
    downlineExecutive = (await newSalesUser(api, mail, { managerUserId: await userIdOf(manager) })).userId;
    invited.push(downlineExecutive);
    downlineManager = (await newSalesUser(api, mail, { roleCode: 'SALES_MANAGER', managerUserId: await userIdOf(head) })).userId;
    invited.push(downlineManager);
    managersTarget = await openTarget(api, undefined, await userIdOf(manager));
    // The Manager works their own target up to Awaiting Payment (BRD 3.5.11.18, 3.5.11.23).
    managersAwaiting = await openTarget(api, 'SUBSCRIPTION_REQUESTED', await userIdOf(manager), manager);
    await expect(await send(manager, managersAwaiting)).toHaveStatus(200);
    headsTarget = await openTarget(api, undefined, await userIdOf(head));
  });

  test.describe('as the Sales Manager', () => {
    test.use({ role: 'sales-manager' });
    test('SALES-TARGETS-API-126 a Manager is offered the Executives of their downline for their own target, never themself', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
      const me = await userIdOf(api);
      const res = await api.get(REASSIGNEES, { pathParams: { targetId: managersTarget }, params: { limit: 100 } });
      await expect(res).toHaveStatus(200);
      const { items } = (await res.json()).data as { items: { userId: string; positionCode: string }[] };
      expect(items.map((p) => p.userId)).toContain(downlineExecutive);
      expect(items.map((p) => p.userId)).not.toContain(me);
      for (const p of items) expect(p.positionCode).toBe('SALES_EXECUTIVE');
    });

    test('SALES-TARGETS-API-127 a Manager cannot hand their target to a Sales Head (422 / 4106)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.21') }, async ({ api, as }) => {
      const res = await reassign(api, managersTarget, await targetEtag(api, managersTarget), { assigneeUserId: await userIdOf(as('sales-head')) });
      await expect(res).toHaveStatus(422);
      await expect(res).toHaveAppCode('4106');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-128 a Manager hands their own target to an Executive of their downline, who becomes the owner', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.11.21', 'BRD 2.8.24') }, async ({ api, as }) => {
      const res = await reassign(api, managersTarget, await targetEtag(api, managersTarget), { assigneeUserId: downlineExecutive, reason: 'QA hand-over' });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data).toMatchObject({ targetId: managersTarget, assignee: { userId: downlineExecutive }, reassignedFrom: { userId: await userIdOf(api) } });
      const { prospectId } = await details(as('super-admin'), managersTarget);
      const prospect = await as('super-admin').get(PROSPECT, { pathParams: { prospectId } });
      await expect(prospect).toHaveStatus(200);
      expect((await prospect.json()).data.currentOwner.userId).toBe(downlineExecutive);
    });

    test('SALES-TARGETS-API-129 a Manager can no longer touch the target now held by their downline (404 / 4113)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.20', 'BRD 3.5.11.21') }, async ({ api, as }) => {
      const options = await api.get(REASSIGNEES, { pathParams: { targetId: managersTarget } });
      await expect(options).toHaveStatus(404);
      await expect(options).toHaveAppCode('4113');
      await expect(options).toNotLeak();
      const res = await reassign(api, managersTarget, await targetEtag(as('super-admin'), managersTarget), { assigneeUserId: downlineExecutive });
      await expect(res).toHaveStatus(404);
      await expect(res).toHaveAppCode('4113');
      await expect(res).toNotLeak();
    });

    test('SALES-TARGETS-API-130 a Manager\'s own target awaiting payment is for the Super Admin to reassign (409 / 4115)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.20', 'BRD 3.5.11.21') }, async ({ api }) => {
      const options = await api.get(REASSIGNEES, { pathParams: { targetId: managersAwaiting } });
      await expect(options).toHaveStatus(409);
      await expect(options).toHaveAppCode('4115');
      await expect(options).toNotLeak();
      const res = await reassign(api, managersAwaiting, await targetEtag(api, managersAwaiting), { assigneeUserId: downlineExecutive });
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('4115');
      await expect(res).toNotLeak();
    });

  });

  test.describe('as the Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('SALES-TARGETS-API-131 a Head is offered the Managers and Executives of their downline for their own target, never a Head', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.20') }, async ({ api }) => {
      const me = await userIdOf(api);
      const res = await api.get(REASSIGNEES, { pathParams: { targetId: headsTarget }, params: { limit: 100 } });
      await expect(res).toHaveStatus(200);
      const { items } = (await res.json()).data as { items: { userId: string; positionCode: string }[] };
      expect(items.map((p) => p.userId)).toContain(downlineManager);
      expect(items.map((p) => p.userId)).not.toContain(me);
      for (const p of items) expect(['SALES_MANAGER', 'SALES_EXECUTIVE']).toContain(p.positionCode);
    });

    test('SALES-TARGETS-API-132 a Head hands their own target to a Manager of their downline', { tag: ['@positive', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.11.21') }, async ({ api }) => {
      const res = await reassign(api, headsTarget, await targetEtag(api, headsTarget), { assigneeUserId: downlineManager, priority: 'HIGH' });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data).toMatchObject({ targetId: headsTarget, assignee: { userId: downlineManager }, reassignedFrom: { userId: await userIdOf(api) }, priority: 'HIGH' });
    });

    test('SALES-TARGETS-API-133 a Head can no longer reassign the target now held by their downline (404 / 4113)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.21') }, async ({ api, as }) => {
      const res = await reassign(api, headsTarget, await targetEtag(as('super-admin'), headsTarget), { assigneeUserId: downlineManager });
      await expect(res).toHaveStatus(404);
      await expect(res).toHaveAppCode('4113');
      await expect(res).toNotLeak();
    });

  });
});
