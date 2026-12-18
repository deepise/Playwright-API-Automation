/**
 * Prospects a Sales Executive submits for review: create, edit, withdraw and resubmit.
 * Sources: BRD 3.5.11.1, 3.5.11.4, 3.5.11.6, 3.5.11.7, 3.5.11.11; flow 2.8.23.
 * Runs as: Sales Executive (the maker). Needs a Sales Head in the executive's reporting line, who reviews.
 *
 * A submission cannot be deleted: every one is left WITHDRAWN, which takes it off the reviewer's list and frees
 * its registration number.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const META = '/api/v1/tenants/prospect-metadata';
const PROSPECTS = '/api/v1/sales/prospects';
const PROSPECT = '/api/v1/sales/prospects/{prospectId}';
const WITHDRAW = '/api/v1/sales/prospects/{prospectId}/withdraw';
const RESUBMIT = '/api/v1/sales/prospects/{prospectId}/resubmit';
const STALE = `"tp1.${'A'.repeat(43)}"`;

test.use({ role: 'sales-executive' });

async function submissionBody(api: ApiClient) {
  const res = await api.get(META);
  await expect(res).toHaveStatus(200);
  const { data } = await res.json();
  return {
    bank: { name: `QA Bank ${random.string(8)}`, bankTypeId: data.bankTypes[0].id, registrationNumber: `QA_${random.string(12).toUpperCase()}`, headOfficeLocation: 'QA Head Office' },
    address: { stateId: data.states[0].id, city: 'QA City' },
    organisation: { branchCount: 2 },
    primaryContact: { name: 'QA Contact', email: random.email(), countryCode: '+91', mobileNumber: `98${random.digits(8)}` },
    sales: { leadSourceId: data.leadSources[0].id, leadRating: 'WARM' },
  };
}

const created: string[] = [];
const both = (etag: string) => ({ 'If-Match': etag, 'Idempotency-Key': random.uuid() });

async function submit(api: ApiClient) {
  const body = await submissionBody(api);
  const res = await api.post(PROSPECTS, { data: body, headers: { 'Idempotency-Key': random.uuid() } });
  await expect(res).toHaveStatus(201);
  const { data } = await res.json();
  created.push(data.prospectId);
  return { body, data, prospectId: data.prospectId as string };
}
async function current(api: ApiClient, prospectId: string) {
  const res = await api.get(PROSPECT, { pathParams: { prospectId } });
  await expect(res).toHaveStatus(200);
  return { data: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}
const withdraw = (api: ApiClient, prospectId: string, etag: string, data: unknown = {}) => api.post(WITHDRAW, { pathParams: { prospectId }, data, headers: both(etag) });
const resubmit = (api: ApiClient, prospectId: string, etag: string, data: unknown) => api.post(RESUBMIT, { pathParams: { prospectId }, data, headers: both(etag) });

/** A submission that stays PENDING_REVIEW, and one that stays WITHDRAWN, for reads and refusals. */
let pending: Awaited<ReturnType<typeof submit>>;
let withdrawn: Awaited<ReturnType<typeof submit>>;

test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ api }) => {
  pending = await submit(api);
  withdrawn = await submit(api);
  await expect(await withdraw(api, withdrawn.prospectId, (await current(api, withdrawn.prospectId)).etag)).toHaveStatus(200);
});

test.afterAll(async ({ api }) => {
  for (const prospectId of created.splice(0)) {
    const read = await api.get(PROSPECT, { pathParams: { prospectId } });
    if (read.status() === 200 && (await read.json()).data.admissionState === 'PENDING_REVIEW') await withdraw(api, prospectId, read.headers()['etag'] ?? '');
  }
});

test.describe('POST /api/v1/sales/prospects', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-076 an executive\'s prospect waits for review: no owner and an approval request', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1', 'BRD 2.8.23') }, async ({ api }) => {
    const { data, prospectId } = await submit(api);
    expect(data).toMatchObject({ admissionState: 'PENDING_REVIEW', currentOwner: null, submissionRevision: 1 });
    expect(data.approvalRequestId).toBeTruthy();
    const { data: p } = await current(api, prospectId);
    expect(p).toMatchObject({ admissionState: 'PENDING_REVIEW', currentOwner: null, approval: { approvalRequestId: data.approvalRequestId, status: 'PENDING' } });
  });

  test('SALES-PROSPECTS-API-077 an executive cannot name another owner (403 / 2008)', { tag: ['@negative', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.11.1') }, async ({ api }) => {
    const body = await submissionBody(api);
    const res = await api.post(PROSPECTS, { data: { ...body, sales: { ...body.sales, proposedOwnerUserId: random.uuid() } }, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('2008');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/prospects', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-078 the maker finds their pending and withdrawn submissions, never in the backlog', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.2', 'BRD 2.8.23') }, async ({ api }) => {
    for (const [s, params] of [[pending, { archiveStatus: 'PENDING' }], [withdrawn, {}]] as const) {
      const res = await api.get(PROSPECTS, { params: { search: s.data.tenantCode, ...params } });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data.items.map((i: { prospectId: string }) => i.prospectId), s.data.tenantCode).toContain(s.prospectId);
    }
    const backlog = await api.get(PROSPECTS, { params: { search: pending.data.tenantCode, backlog: 'true', archiveStatus: 'ACTIVE' } });
    await expect(backlog).toHaveStatus(200);
    expect((await backlog.json()).data.items).toEqual([]);
  });
});

test.describe('PATCH /api/v1/sales/prospects/{prospectId}', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-079 editing a pending submission opens the next revision with a new review request', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11', 'BRD 2.8.23') }, async ({ api }) => {
    const s = await submit(api);
    const { etag } = await current(api, s.prospectId);
    const res = await api.patch(PROSPECT, { pathParams: { prospectId: s.prospectId }, data: { ...s.body, bank: { ...s.body.bank, name: `QA Bank ${random.string(8)}` } }, headers: both(etag) });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ prospectId: s.prospectId, admissionState: 'PENDING_REVIEW', submissionRevision: 2 });
    expect(data.approvalRequestId).not.toBe(s.data.approvalRequestId);
  });

  test('SALES-PROSPECTS-API-080 a withdrawn submission cannot be edited (409 / 4103)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11') }, async ({ api }) => {
    const { etag } = await current(api, withdrawn.prospectId);
    const res = await api.patch(PROSPECT, { pathParams: { prospectId: withdrawn.prospectId }, data: withdrawn.body, headers: both(etag) });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/prospects/{prospectId}/withdraw', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-081 the maker withdraws with a note: the review request is cancelled, code and number are kept', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.6', 'BRD 2.8.23') }, async ({ api }) => {
    const s = await submit(api);
    const res = await withdraw(api, s.prospectId, (await current(api, s.prospectId)).etag, { reasonNote: 'QA withdrawal' });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ prospectId: s.prospectId, admissionState: 'WITHDRAWN', approvalStatus: 'CANCELLED' });
    expect((await current(api, s.prospectId)).data).toMatchObject({ admissionState: 'WITHDRAWN', tenantCode: s.data.tenantCode, currentOwner: null, bank: { registrationNumber: s.body.bank.registrationNumber } });
  });

  test('SALES-PROSPECTS-API-082 an exact replay returns the original result although the If-Match is used up', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.6', 'BRD 2.8.23') }, async ({ api }) => {
    const s = await submit(api);
    const headers = both((await current(api, s.prospectId)).etag);
    const first = await api.post(WITHDRAW, { pathParams: { prospectId: s.prospectId }, data: {}, headers });
    await expect(first).toHaveStatus(200);
    const replay = await api.post(WITHDRAW, { pathParams: { prospectId: s.prospectId }, data: {}, headers });
    await expect(replay).toHaveStatus(200);
    expect((await replay.json()).data).toEqual((await first.json()).data);
  });

  test('SALES-PROSPECTS-API-083 a withdrawn submission cannot be withdrawn again (409 / 4103)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.6') }, async ({ api }) => {
    const res = await withdraw(api, withdrawn.prospectId, (await current(api, withdrawn.prospectId)).etag);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-084 a blank note is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.6') }, async ({ api }) => {
    const res = await withdraw(api, pending.prospectId, STALE, { reasonNote: ' ' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-085 a stale If-Match is refused (412 / 4105)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.6') }, async ({ api }) => {
    const res = await withdraw(api, pending.prospectId, STALE);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4105');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-086 a missing If-Match is refused (428 / 4104)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.6') }, async ({ api }) => {
    const res = await api.post(WITHDRAW, { pathParams: { prospectId: pending.prospectId }, data: {}, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-087 an unknown prospect is not found (404 / 4101)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.6') }, async ({ api }) => {
    const res = await withdraw(api, random.uuid(), STALE);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4101');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-088 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.6') }, async ({ api }) => {
    const res = await api.post(WITHDRAW, { pathParams: { prospectId: pending.prospectId }, data: {}, headers: both(STALE), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/prospects/{prospectId}/resubmit', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-089 a withdrawn submission goes back to review with corrections, under the same bank code', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.7', 'BRD 2.8.23') }, async ({ api }) => {
    const s = await submit(api);
    const off = await withdraw(api, s.prospectId, (await current(api, s.prospectId)).etag);
    await expect(off).toHaveStatus(200);
    const name = `QA Bank ${random.string(8)}`;
    const res = await resubmit(api, s.prospectId, (await current(api, s.prospectId)).etag, { ...s.body, bank: { ...s.body.bank, name } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ prospectId: s.prospectId, tenantId: s.data.tenantId, tenantCode: s.data.tenantCode, admissionState: 'PENDING_REVIEW', submissionRevision: 2 });
    expect(data.approvalRequestId).not.toBe(s.data.approvalRequestId);
    expect((await current(api, s.prospectId)).data.bankName).toBe(name);
  });

  test('SALES-PROSPECTS-API-090 the registration number cannot change (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.7', 'BRD 2.8.23') }, async ({ api }) => {
    const { etag } = await current(api, withdrawn.prospectId);
    const res = await resubmit(api, withdrawn.prospectId, etag, { ...withdrawn.body, bank: { ...withdrawn.body.bank, registrationNumber: `QA_${random.string(8)}` } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-091 the maker may propose only themselves as owner (403 / 2008)', { tag: ['@negative', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.11.7', 'BRD 2.8.23') }, async ({ api }) => {
    const { etag } = await current(api, withdrawn.prospectId);
    const res = await resubmit(api, withdrawn.prospectId, etag, { ...withdrawn.body, sales: { ...withdrawn.body.sales, proposedOwnerUserId: random.uuid() } });
    await expect(res).toHaveStatus(403);
    await expect(res).toHaveAppCode('2008');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-092 an unknown state is refused (422 / 4012)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.7') }, async ({ api }) => {
    const { etag } = await current(api, withdrawn.prospectId);
    const res = await resubmit(api, withdrawn.prospectId, etag, { ...withdrawn.body, address: { stateId: random.uuid() } });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('4012');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-093 a pending submission cannot be resubmitted (409 / 4103)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.7') }, async ({ api }) => {
    const { etag } = await current(api, pending.prospectId);
    const res = await resubmit(api, pending.prospectId, etag, pending.body);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-094 a stale If-Match is refused (412 / 4105)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.7') }, async ({ api }) => {
    const res = await resubmit(api, withdrawn.prospectId, STALE, withdrawn.body);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4105');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-095 a missing If-Match is refused (428 / 4104)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.7') }, async ({ api }) => {
    const res = await api.post(RESUBMIT, { pathParams: { prospectId: withdrawn.prospectId }, data: withdrawn.body, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-096 an unknown prospect is not found (404 / 4101)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.7') }, async ({ api }) => {
    const res = await resubmit(api, random.uuid(), STALE, withdrawn.body);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4101');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-097 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.7') }, async ({ api }) => {
    const res = await api.post(RESUBMIT, { pathParams: { prospectId: withdrawn.prospectId }, data: withdrawn.body, headers: both(STALE), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
