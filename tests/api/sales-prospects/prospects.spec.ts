/**
 * Sales Pipeline prospects: list, summary, details, create, edit, owner, archive and restore.
 * Sources: BRD 3.5.11.1 to 3.5.11.5, 3.5.11.8 to 3.5.11.11, 2.8.7; flow 2.8.23.
 * Runs as the BRD's actors: the SuperAdmin (creates directly: ACCEPTED at once; restore is Super Admin only) for
 * most cases, the input checks included, where the role does not matter; the Sales Head and the Sales Manager with
 * their own rules in the last describe (create, owner choice within their downline, edit, archive, archived list),
 * on a downline invited there (BRD 2.8.7). Submissions for review are in submissions.spec.ts.
 * The hooks set up and clean up as the SuperAdmin.
 *
 * Prospects cannot be deleted: everything created here is archived at the end.
 * One worker and shared prospects, because the BRD allows 20 writes per user, route and minute.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { deactivateUser, newSalesUser } from '../../../config/apps/banking/test-users';
import { userIdOf } from '../../../config/apps/banking/routing';

const SUMMARY = '/api/v1/sales/prospects/summary';
const OWNERS = '/api/v1/sales/prospects/eligible-owners';
const ASSIGN = '/api/v1/sales/prospects/{prospectId}/assign-owner';
const RESTORE = '/api/v1/sales/prospects/{prospectId}/restore';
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

/** A well-formed strong ETag that no prospect has. */
const STALE = `"tp1.${'A'.repeat(43)}"`;

const created: string[] = [];
let shared: Bank = { prospectId: '', tenantId: '', tenantCode: '' };
let archived: Bank = { prospectId: '', tenantId: '', tenantCode: '' };

const both = (etag: string) => ({ 'If-Match': etag, 'Idempotency-Key': random.uuid() });

async function create(api: ApiClient, data: unknown, key: string = random.uuid()) {
  const res = await api.post(PROSPECTS, { data, headers: { 'Idempotency-Key': key } });
  if (res.status() === 201) created.push((await res.json()).data.prospectId);
  return res;
}
async function add(api: ApiClient) {
  const bank = await newProspect(api);
  created.push(bank.prospectId);
  return bank;
}
async function current(api: ApiClient, prospectId = shared.prospectId) {
  const res = await api.get(PROSPECT, { pathParams: { prospectId } });
  await expect(res).toHaveStatus(200);
  return { data: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}
/** The five sections of a prospect as it is now, to send back in an edit. */
async function editBody(api: ApiClient, prospectId = shared.prospectId) {
  const { data, etag } = await current(api, prospectId);
  return { etag, body: { bank: data.bank, address: data.address, organisation: data.organisation, primaryContact: data.primaryContact, sales: { leadSourceId: data.leadSource.id, leadRating: data.leadRating } } };
}
const edit = (api: ApiClient, data: unknown, etag: string, prospectId = shared.prospectId) => api.patch(PROSPECT, { pathParams: { prospectId }, data, headers: both(etag) });
const archive = (api: ApiClient, data: unknown, etag: string, prospectId = shared.prospectId) => api.post(ARCHIVE, { pathParams: { prospectId }, data, headers: both(etag) });
const restore = (api: ApiClient, data: unknown, etag: string, prospectId = archived.prospectId) => api.post(RESTORE, { pathParams: { prospectId }, data, headers: both(etag) });
const assign = (api: ApiClient, ownerUserId: unknown, etag: string, prospectId = shared.prospectId) => api.post(ASSIGN, { pathParams: { prospectId }, data: { ownerUserId }, headers: both(etag) });

async function owners(api: ApiClient): Promise<{ userId: string; displayName: string; positionCode: string }[]> {
  const res = await api.get(OWNERS, { params: { limit: 100 } });
  await expect(res).toHaveStatus(200);
  const { items } = (await res.json()).data;
  expect(items.length, 'the environment has an eligible Sales owner').toBeGreaterThan(0);
  return items;
}

test.describe.configure({ mode: 'default' });

// `as('super-admin')`: a hook runs as the role of the test it serves, which may be another role here.
test.beforeAll(async ({ as }) => {
  const api = as('super-admin');
  shared = await add(api);
  archived = await add(api);
  const res = await archive(api, { reasonNote: 'QA archive' }, (await current(api, archived.prospectId)).etag, archived.prospectId);
  await expect(res).toHaveStatus(200);
});

test.afterAll(async ({ as }) => {
  const api = as('super-admin');
  for (const prospectId of created.splice(0)) await archiveProspect(api, prospectId);
});

test.describe('GET /api/v1/sales/prospects', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-001 a new prospect is listed at stage NEW, without contacts or notes', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.2', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await api.get(PROSPECTS, { params: { search: shared.tenantCode, archiveStatus: 'ACTIVE' } });
    await expect(res).toHaveStatus(200);
    const { data, meta } = await res.json();
    expect(meta).toMatchObject({ page: 1, limit: 20 });
    const row = data.items.find((i: { prospectId: string }) => i.prospectId === shared.prospectId);
    expect(row).toMatchObject({ tenantCode: shared.tenantCode, admissionState: 'ACCEPTED', salesStage: 'NEW', prospectStatus: 'PROSPECT', leadRating: 'WARM', archivedAt: null, target: null, nextFollowUpAt: null });
    for (const key of ['primaryContact', 'secondaryContact', 'notes']) expect(row).not.toHaveProperty(key);
  });

  test('SALES-PROSPECTS-API-002 filters narrow the list and combine', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.2', 'BRD 2.8.23') }, async ({ api }) => {
    const { data: p } = await current(api);
    const params = { search: p.bankName, stateId: p.address.stateId, bankTypeId: p.bank.bankTypeId, tierCode: p.tier.code, branchBand: 'UP_TO_10', backlog: 'true', archiveStatus: 'ACTIVE' };
    const match = await api.get(PROSPECTS, { params: { ...params, leadRating: p.leadRating } });
    await expect(match).toHaveStatus(200);
    expect((await match.json()).data.items.map((i: { prospectId: string }) => i.prospectId)).toEqual([shared.prospectId]);
    const none = await api.get(PROSPECTS, { params: { ...params, leadRating: p.leadRating === 'HOT' ? 'COLD' : 'HOT' } });
    await expect(none).toHaveStatus(200);
    expect(await none.json()).toMatchObject({ data: { items: [] }, meta: { total: 0 } });
  });

  test('SALES-PROSPECTS-API-003 an archived prospect is only under the ARCHIVED and ALL statuses', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.2', 'BRD 2.8.23') }, async ({ api }) => {
    for (const [archiveStatus, listed] of [['ACTIVE', false], ['ARCHIVED', true], ['ALL', true]] as const) {
      const res = await api.get(PROSPECTS, { params: { search: archived.tenantCode, archiveStatus } });
      await expect(res).toHaveStatus(200);
      const ids = (await res.json()).data.items.map((i: { prospectId: string }) => i.prospectId);
      expect(ids.includes(archived.prospectId), archiveStatus).toBe(listed);
    }
  });

  test('SALES-PROSPECTS-API-004 sorts by branch count in both directions', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.2') }, async ({ api }) => {
    for (const [sortDirection, sign] of [['ASC', 1], ['DESC', -1]] as const) {
      const res = await api.get(PROSPECTS, { params: { sortBy: 'branchCount', sortDirection, archiveStatus: 'ACTIVE', limit: 50 } });
      await expect(res).toHaveStatus(200);
      const counts: number[] = (await res.json()).data.items.map((i: { branchCount: number }) => i.branchCount);
      expect(counts).toEqual([...counts].sort((a, b) => sign * (a - b)));
    }
  });

  test('SALES-PROSPECTS-API-005 an unknown state id is an empty page, not an error', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.2', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await api.get(PROSPECTS, { params: { stateId: random.uuid() } });
    await expect(res).toHaveStatus(200);
    expect(await res.json()).toMatchObject({ data: { items: [] }, meta: { total: 0 } });
  });

  test('SALES-PROSPECTS-API-006 without archiveStatus the list also holds the pending submissions the caller may see', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.2') }, async ({ api }) => {
    test.fixme(true, 'conflict: BRD 3.5.11.2 (2026-10-30) returns accepted plus pending when archiveStatus is omitted, the spec says ACTIVE by default');
    const pending = await api.get(PROSPECTS, { params: { archiveStatus: 'PENDING', limit: 1 } });
    await expect(pending).toHaveStatus(200);
    const active = await api.get(PROSPECTS, { params: { archiveStatus: 'ACTIVE', limit: 1 } });
    await expect(active).toHaveStatus(200);
    const all = await api.get(PROSPECTS, { params: { limit: 1 } });
    await expect(all).toHaveStatus(200);
    expect((await all.json()).meta.total).toBe((await pending.json()).meta.total + (await active.json()).meta.total);
  });

  test('SALES-PROSPECTS-API-007 an unknown query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.2', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await api.get(PROSPECTS, { params: { owner: 'me' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-008 a blank search is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.2', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await api.get(PROSPECTS, { params: { search: '' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-009 an unknown branch band is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.2') }, async ({ api }) => {
    const res = await api.get(PROSPECTS, { params: { branchBand: 'FROM_50' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-010 a backlog value other than true or false is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.2') }, async ({ api }) => {
    const res = await api.get(PROSPECTS, { params: { backlog: 'yes' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-011 a limit over 100 is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.2') }, async ({ api }) => {
    const res = await api.get(PROSPECTS, { params: { limit: 101 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-012 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.2') }, async ({ api }) => {
    const res = await api.get(PROSPECTS, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/prospects/summary', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-013 returns the four cards; hot leads and pending are part of the total', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.3', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await api.get(SUMMARY);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    for (const card of ['totalProspects', 'totalBranches', 'hotLeads', 'pendingApproval']) expect(data[card], card).toBeGreaterThanOrEqual(0);
    expect(data.hotLeads).toBeLessThanOrEqual(data.totalProspects);
    expect(data.pendingApproval).toBeLessThanOrEqual(data.totalProspects);
    expect(Date.parse(data.evaluatedAt)).not.toBeNaN();
  });

  test('SALES-PROSPECTS-API-014 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.3', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { leadRating: 'HOT' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-015 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.3') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/prospects/eligible-owners', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-016 lists eligible Sales people with their position and no contact data', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.5', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await api.get(OWNERS, { params: { limit: 100 } });
    await expect(res).toHaveStatus(200);
    const { items } = (await res.json()).data;
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(Object.keys(item).sort()).toEqual(['displayName', 'employeeCode', 'positionCode', 'userId']);
      expect(['SALES_HEAD', 'SALES_MANAGER', 'SALES_EXECUTIVE']).toContain(item.positionCode);
    }
  });

  test('SALES-PROSPECTS-API-017 search narrows the options by name', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.5') }, async ({ api }) => {
    const [first] = await owners(api);
    const res = await api.get(OWNERS, { params: { search: first!.displayName, limit: 100 } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data.items.map((i: { userId: string }) => i.userId)).toContain(first!.userId);
  });

  test('SALES-PROSPECTS-API-018 a state filter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.5') }, async ({ api }) => {
    const res = await api.get(OWNERS, { params: { stateId: random.uuid() } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-019 page 0 is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.5') }, async ({ api }) => {
    const res = await api.get(OWNERS, { params: { page: 0 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-020 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.5') }, async ({ api }) => {
    const res = await api.get(OWNERS, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/sales/prospects/{prospectId}', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-021 returns the five sections, the tier and a strong ETag', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.4', 'BRD 2.8.23') }, async ({ api }) => {
    const { data, etag } = await current(api);
    expect(etag).toMatch(/^"tp1\..+"$/);
    expect(data).toMatchObject({ prospectId: shared.prospectId, tenantCode: shared.tenantCode, admissionState: 'ACCEPTED', salesStage: 'NEW', secondaryContact: null, target: null, historyTruncated: false });
    for (const section of ['bank', 'address', 'organisation', 'primaryContact', 'leadSource', 'tier']) expect(data[section], section).toBeTruthy();
  });

  test('SALES-PROSPECTS-API-022 an unknown prospect is not found (404 / 4101)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.4', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await api.get(PROSPECT, { pathParams: { prospectId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4101');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-023 an id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.4') }, async ({ api }) => {
    const res = await api.get(PROSPECT, { pathParams: { prospectId: 'not-a-uuid' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-024 a query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.4') }, async ({ api }) => {
    const res = await api.get(PROSPECT, { pathParams: { prospectId: shared.prospectId }, params: { view: 'full' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-025 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.4') }, async ({ api }) => {
    const res = await api.get(PROSPECT, { pathParams: { prospectId: shared.prospectId }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/sales/prospects/{prospectId}', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-026 edits an accepted prospect in place and moves its version', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11', 'BRD 2.8.23') }, async ({ api }) => {
    const { etag, body } = await editBody(api);
    const name = `QA Bank ${random.string(8)}`;
    const res = await edit(api, { ...body, bank: { ...body.bank, name }, sales: { ...body.sales, leadRating: 'HOT' } }, etag);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ prospectId: shared.prospectId, tenantCode: shared.tenantCode, admissionState: 'ACCEPTED' });
    const after = await current(api);
    expect(after.data).toMatchObject({ bankName: name, leadRating: 'HOT', tenantCode: shared.tenantCode });
    expect(after.etag).toBe(res.headers()['etag']);
    expect(after.etag).not.toBe(etag);
  });

  test('SALES-PROSPECTS-API-027 the secondary contact is added, kept when left out and removed with null', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11') }, async ({ api }) => {
    const contact = { name: 'QA Second', designation: null, email: random.email(), countryCode: '+91', mobileNumber: `97${random.digits(8)}`, officePhone: null };
    const { etag, body } = await editBody(api);
    const added = await edit(api, { ...body, secondaryContact: contact }, etag);
    await expect(added).toHaveStatus(200);
    const kept = await edit(api, body, added.headers()['etag'] ?? '');
    await expect(kept).toHaveStatus(200);
    expect((await current(api)).data.secondaryContact).toMatchObject({ name: contact.name, email: contact.email });
    const removed = await edit(api, { ...body, secondaryContact: null }, kept.headers()['etag'] ?? '');
    await expect(removed).toHaveStatus(200);
    expect((await current(api)).data.secondaryContact).toBeNull();
  });

  test('SALES-PROSPECTS-API-028 the registration number cannot change (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11', 'BRD 2.8.23') }, async ({ api }) => {
    const { etag, body } = await editBody(api);
    const res = await edit(api, { ...body, bank: { ...body.bank, registrationNumber: `QA_${random.string(8)}` } }, etag);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-029 an owner cannot be named in an edit (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11', 'BRD 2.8.23') }, async ({ api }) => {
    const { etag, body } = await editBody(api);
    const res = await edit(api, { ...body, sales: { ...body.sales, proposedOwnerUserId: random.uuid() } }, etag);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-030 the same email for both contacts is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11') }, async ({ api }) => {
    const { etag, body } = await editBody(api);
    const res = await edit(api, { ...body, secondaryContact: { ...body.primaryContact, name: 'QA Second', email: ` ${body.primaryContact.email.toUpperCase()} ` } }, etag);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-031 an unknown lead source is refused (422 / 4012)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11', 'BRD 2.8.23') }, async ({ api }) => {
    const { etag, body } = await editBody(api);
    const res = await edit(api, { ...body, sales: { ...body.sales, leadSourceId: random.uuid() } }, etag);
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('4012');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-032 an archived prospect must be restored first (409 / 4103)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11', 'BRD 2.8.23') }, async ({ api }) => {
    const { etag, body } = await editBody(api, archived.prospectId);
    const res = await edit(api, body, etag, archived.prospectId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-033 a stale If-Match is refused (412 / 4105)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11') }, async ({ api }) => {
    const { body } = await editBody(api);
    const res = await edit(api, body, STALE);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4105');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-034 a missing If-Match is refused (428 / 4104)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11') }, async ({ api }) => {
    const { body } = await editBody(api);
    const res = await api.patch(PROSPECT, { pathParams: { prospectId: shared.prospectId }, data: body, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-035 an unknown prospect is not found (404 / 4101)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11') }, async ({ api }) => {
    const { body } = await editBody(api);
    const res = await edit(api, body, STALE, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4101');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-036 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.11') }, async ({ api }) => {
    const res = await api.patch(PROSPECT, { pathParams: { prospectId: shared.prospectId }, data: {}, headers: both(STALE), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/prospects', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-037 a Super Admin creates an ACCEPTED prospect with a TEN code; exactly the first tier\'s maximum stays in that tier', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1', 'BRD 2.8.23') }, async ({ api }) => {
    const meta = await api.get(META);
    await expect(meta).toHaveStatus(200);
    const [tier] = (await meta.json()).data.tierScheme.ranges;
    const body = await prospectBody(api);
    const res = await create(api, { ...body, organisation: { ...body.organisation, branchCount: tier.maxBranches } });
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ admissionState: 'ACCEPTED', approvalRequestId: null, currentOwner: null, tier: { code: tier.code } });
    expect(data.tenantCode).toMatch(/^TEN-\d+$/);
  });

  test('SALES-PROSPECTS-API-038 the optional fields may be left out and an eligible owner named', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1', 'BRD 2.8.23') }, async ({ api }) => {
    const body = await prospectBody(api);
    const [owner] = await owners(api);
    const res = await create(api, {
      bank: { name: body.bank.name, bankTypeId: body.bank.bankTypeId, headOfficeLocation: 'QA Head Office' },
      address: { stateId: body.address.stateId },
      organisation: { branchCount: 1 },
      primaryContact: { name: 'QA Contact', email: random.email(), countryCode: '+91', mobileNumber: `98${random.digits(8)}` },
      sales: { leadSourceId: body.sales.leadSourceId, leadRating: 'COLD', proposedOwnerUserId: owner!.userId },
    });
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    expect(data.currentOwner.userId).toBe(owner!.userId);
    const { data: p } = await current(api, data.prospectId);
    expect(p.bank.registrationNumber).toBeNull();
    expect(p.organisation.coreBankingSolutionId).toBeNull();
    expect(p.ownershipHistory).toEqual([expect.objectContaining({ reason: 'INITIAL_ASSIGNMENT', toOwnerUserId: owner!.userId, fromOwner: null })]);
  });

  test('SALES-PROSPECTS-API-039 an exact replay returns the first bank, another body under the key is refused (409 / 4109)', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1', 'BRD 2.8.23') }, async ({ api }) => {
    const body = await prospectBody(api);
    const key = random.uuid();
    const first = await create(api, body, key);
    await expect(first).toHaveStatus(201);
    const replay = await api.post(PROSPECTS, { data: body, headers: { 'Idempotency-Key': key } });
    await expect(replay).toHaveStatus(201);
    expect((await replay.json()).data.prospectId).toBe((await first.json()).data.prospectId);
    const other = await create(api, { ...body, organisation: { ...body.organisation, branchCount: 3 } }, key);
    await expect(other).toHaveStatus(409);
    await expect(other).toHaveAppCode('4109');
    await expect(other).toNotLeak();
  });

  test('SALES-PROSPECTS-API-040 a registration number another bank holds is refused, an archived one included (409 / 4102)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1', 'BRD 2.8.23') }, async ({ api }) => {
    const body = await prospectBody(api);
    const { registrationNumber } = (await current(api, archived.prospectId)).data.bank;
    const res = await create(api, { ...body, bank: { ...body.bank, registrationNumber } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4102');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-041 a blank registration number is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1') }, async ({ api }) => {
    const body = await prospectBody(api);
    const res = await create(api, { ...body, bank: { ...body.bank, registrationNumber: ' ' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-042 no branch at all is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1') }, async ({ api }) => {
    const body = await prospectBody(api);
    const res = await create(api, { ...body, organisation: { ...body.organisation, branchCount: 0 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-043 a missing state is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1') }, async ({ api }) => {
    const body = await prospectBody(api);
    const res = await create(api, { ...body, address: { ...body.address, stateId: undefined } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-044 a PIN code starting with 0 is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1') }, async ({ api }) => {
    const body = await prospectBody(api);
    const res = await create(api, { ...body, address: { ...body.address, pinCode: '011001' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-045 an unknown bank type is refused (422 / 4012)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1') }, async ({ api }) => {
    const body = await prospectBody(api);
    const res = await create(api, { ...body, bank: { ...body.bank, bankTypeId: random.uuid() } });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('4012');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-046 an owner who is not eligible is refused (422 / 4106)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1') }, async ({ api }) => {
    const body = await prospectBody(api);
    const res = await create(api, { ...body, sales: { ...body.sales, proposedOwnerUserId: random.uuid() } });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('4106');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-047 a missing Idempotency-Key is refused (428 / 4104)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.1') }, async ({ api }) => {
    const res = await api.post(PROSPECTS, { data: await prospectBody(api) });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-048 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.1') }, async ({ api }) => {
    const res = await api.post(PROSPECTS, { data: {}, headers: { 'Idempotency-Key': random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/prospects/{prospectId}/assign-owner', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-049 gives a first owner, transfers to another and treats the same owner as a no-op', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10', 'BRD 2.8.23') }, async ({ api, mail }) => {
    const { prospectId } = await add(api);
    const [a] = await owners(api);
    const b = await newSalesUser(api, mail);
    try {
      const first = await assign(api, a!.userId, (await current(api, prospectId)).etag, prospectId);
      await expect(first).toHaveStatus(200);
      expect((await first.json()).data).toMatchObject({ prospectId, currentOwner: { userId: a!.userId }, previousOwnerUserId: null });
      const second = await assign(api, b.userId, first.headers()['etag'] ?? '', prospectId);
      await expect(second).toHaveStatus(200);
      expect((await second.json()).data).toMatchObject({ currentOwner: { userId: b.userId }, previousOwnerUserId: a!.userId });
      const etag = second.headers()['etag'] ?? '';
      const same = await assign(api, b.userId, etag, prospectId);
      await expect(same).toHaveStatus(200);
      expect(same.headers()['etag']).toBe(etag);
      const { data } = await current(api, prospectId);
      expect(data.historyTotal).toBe(2);
      expect(data.ownershipHistory.map((h: { reason: string }) => h.reason)).toEqual(['MANUAL_ASSIGNMENT', 'MANUAL_ASSIGNMENT']);
    } finally {
      await archiveProspect(api, prospectId);
      await deactivateUser(api, b.userId);
    }
  });

  test('SALES-PROSPECTS-API-050 a prospect with an open target cannot change owner here (409 / 4124)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10', 'BRD 2.8.23') }, async ({ api }) => {
    const { prospectId } = await add(api);
    const [a] = await owners(api);
    const targetId = await newTarget(api, prospectId);
    const res = await assign(api, a!.userId, (await current(api, prospectId)).etag, prospectId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4124');
    await expect(res).toNotLeak();
    await moveStage(api, targetId, 'LOST', 'QA clean-up');
  });

  test('SALES-PROSPECTS-API-051 a user who is not an eligible owner is refused (422 / 4106)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10') }, async ({ api }) => {
    const res = await assign(api, random.uuid(), (await current(api)).etag);
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('4106');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-052 an archived prospect is refused (409 / 4103)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10') }, async ({ api }) => {
    const [a] = await owners(api);
    const res = await assign(api, a!.userId, (await current(api, archived.prospectId)).etag, archived.prospectId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-053 a stale If-Match is refused (412 / 4105)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10') }, async ({ api }) => {
    const res = await assign(api, random.uuid(), STALE);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4105');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-054 an owner id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10') }, async ({ api }) => {
    const res = await assign(api, 'not-a-uuid', STALE);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-055 a missing If-Match is refused (428 / 4104)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10') }, async ({ api }) => {
    const res = await api.post(ASSIGN, { pathParams: { prospectId: shared.prospectId }, data: { ownerUserId: random.uuid() }, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-056 a missing Idempotency-Key is refused (428 / 4104)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10') }, async ({ api }) => {
    const res = await api.post(ASSIGN, { pathParams: { prospectId: shared.prospectId }, data: { ownerUserId: random.uuid() }, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-057 an unknown prospect is not found (404 / 4101)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10') }, async ({ api }) => {
    const res = await assign(api, random.uuid(), STALE, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4101');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-058 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.10') }, async ({ api }) => {
    const res = await api.post(ASSIGN, { pathParams: { prospectId: shared.prospectId }, data: { ownerUserId: random.uuid() }, headers: both(STALE), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/prospects/{prospectId}/archive', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-059 archives with a reason and keeps the prospect', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8', 'BRD 2.8.23') }, async ({ api }) => {
    const { prospectId } = await add(api);
    const res = await archive(api, { reasonNote: 'QA dropped' }, (await current(api, prospectId)).etag, prospectId);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual({ prospectId, archiveStatus: 'ARCHIVED' });
    const after = await current(api, prospectId);
    expect(after.data).toMatchObject({ archiveReason: 'QA dropped', admissionState: 'ACCEPTED' });
    expect(after.data.archivedAt).toBeTruthy();
    expect(after.etag).toBe(res.headers()['etag']);
  });

  test('SALES-PROSPECTS-API-060 a prospect with an open target cannot be archived (409 / 4103)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8', 'BRD 2.8.23') }, async ({ api }) => {
    const { prospectId } = await add(api);
    const targetId = await newTarget(api, prospectId);
    const res = await archive(api, { reasonNote: 'QA dropped' }, (await current(api, prospectId)).etag, prospectId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
    await moveStage(api, targetId, 'LOST', 'QA clean-up');
  });

  test('SALES-PROSPECTS-API-061 an archived prospect cannot be archived again (409 / 4103)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8') }, async ({ api }) => {
    const res = await archive(api, { reasonNote: 'QA again' }, (await current(api, archived.prospectId)).etag, archived.prospectId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-062 a missing reason is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await archive(api, {}, STALE);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-063 a blank reason is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8') }, async ({ api }) => {
    const res = await archive(api, { reasonNote: ' ' }, STALE);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-064 a reason over 500 characters is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8', 'BRD 2.8.23') }, async ({ api }) => {
    const res = await archive(api, { reasonNote: 'x'.repeat(501) }, STALE);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-065 a stale If-Match is refused (412 / 4105)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8') }, async ({ api }) => {
    const res = await archive(api, { reasonNote: 'QA stale' }, STALE);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4105');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-066 a missing If-Match is refused (428 / 4104)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8') }, async ({ api }) => {
    const res = await api.post(ARCHIVE, { pathParams: { prospectId: shared.prospectId }, data: { reasonNote: 'QA' }, headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-067 an unknown prospect is not found (404 / 4101)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.8') }, async ({ api }) => {
    const res = await archive(api, { reasonNote: 'QA' }, STALE, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4101');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-068 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.8') }, async ({ api }) => {
    const res = await api.post(ARCHIVE, { pathParams: { prospectId: shared.prospectId }, data: { reasonNote: 'QA' }, headers: both(STALE), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/sales/prospects/{prospectId}/restore', { tag: '@sales-prospects' }, () => {
  test('SALES-PROSPECTS-API-069 restores an archived prospect without a note and clears its archive fields', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.9', 'BRD 2.8.23') }, async ({ api }) => {
    const { prospectId } = await add(api);
    const off = await archive(api, { reasonNote: 'QA dropped' }, (await current(api, prospectId)).etag, prospectId);
    await expect(off).toHaveStatus(200);
    const res = await restore(api, {}, off.headers()['etag'] ?? '', prospectId);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual({ prospectId, archiveStatus: 'ACTIVE' });
    expect((await current(api, prospectId)).data).toMatchObject({ archivedAt: null, archivedBy: null, archiveReason: null });
  });

  test('SALES-PROSPECTS-API-070 a prospect that is not archived is refused (409 / 4103)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.9') }, async ({ api }) => {
    const res = await restore(api, {}, (await current(api)).etag, shared.prospectId);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('4103');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-071 a note over 500 characters is a validation error (400 / 0001)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.9') }, async ({ api }) => {
    const res = await restore(api, { reasonNote: 'x'.repeat(501) }, STALE);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-072 a stale If-Match is refused (412 / 4105)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.9') }, async ({ api }) => {
    const res = await restore(api, {}, STALE);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4105');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-073 a missing Idempotency-Key is refused (428 / 4104)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.9') }, async ({ api }) => {
    const res = await api.post(RESTORE, { pathParams: { prospectId: archived.prospectId }, data: {}, headers: { 'If-Match': STALE } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-074 an unknown prospect is not found (404 / 4101)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.9') }, async ({ api }) => {
    const res = await restore(api, {}, STALE, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4101');
    await expect(res).toNotLeak();
  });

  test('SALES-PROSPECTS-API-075 no token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.9') }, async ({ api }) => {
    const res = await api.post(RESTORE, { pathParams: { prospectId: archived.prospectId }, data: {}, headers: both(STALE), auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

const WITHDRAW = '/api/v1/sales/prospects/{prospectId}/withdraw';

/**
 * The Sales Head's and the Sales Manager's own rules (BRD 3.5.11.1, 3.5.11.2, 3.5.11.5, 3.5.11.8, 3.5.11.10,
 * 3.5.11.11):
 *   - a Head creates directly (ACCEPTED) and may name as owner themself or a Manager or Executive of their downline;
 *     edits an accepted prospect in place but not a pending submission (409 / 4103); archives; sees archived prospects;
 *   - a Manager may make owner themself or an Executive of their downline, never a Head (422 / 4106); their archived
 *     list is empty.
 * The downline is built here (BRD 2.8.7): an Executive invited under the Sales Manager, a Manager under the Sales Head.
 * Serial steps that share it: after a failure the remaining ones are skipped.
 */
test.describe('As the Sales Head and the Sales Manager', { tag: '@sales-prospects' }, () => {
  test.describe.configure({ mode: 'serial' });
  const invited: string[] = [];
  let downlineExecutive = '';
  let downlineManager = '';
  let ownedByDownline: Bank = { prospectId: '', tenantId: '', tenantCode: '' };
  let headsProspect = '';
  let headsTenantCode = '';
  let pending = '';

  test.afterAll(async ({ as }) => {
    if (pending) await withdrawPending(as('sales-executive'), pending);
    const admin = as('super-admin');
    for (const userId of invited.splice(0)) await deactivateUser(admin, userId);
  });

  test('SALES-PROSPECTS-API-098 set-up, Super Admin: a downline for the Sales Manager and the Sales Head, a prospect their Executive owns, and a pending submission', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 2.8.7', 'BRD 3.5.11.1') }, async ({ api, as, mail }) => {
    downlineExecutive = (await newSalesUser(api, mail, { managerUserId: await userIdOf(as('sales-manager')) })).userId;
    invited.push(downlineExecutive);
    downlineManager = (await newSalesUser(api, mail, { roleCode: 'SALES_MANAGER', managerUserId: await userIdOf(as('sales-head')) })).userId;
    invited.push(downlineManager);
    const body = await prospectBody(api);
    const res = await create(api, { ...body, sales: { ...body.sales, proposedOwnerUserId: downlineExecutive } });
    await expect(res).toHaveStatus(201);
    ownedByDownline = (await res.json()).data;
    // A submission of the Sales Executive, still waiting for review (BRD 3.5.11.1); withdrawn by its maker at the end.
    const maker = as('sales-executive');
    const submitted = await maker.post(PROSPECTS, { data: await prospectBody(maker), headers: { 'Idempotency-Key': random.uuid() } });
    await expect(submitted).toHaveStatus(201);
    pending = (await submitted.json()).data.prospectId;
  });

  test.describe('as the Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('SALES-PROSPECTS-API-099 a Head may choose as owner themself or a Manager or Executive of their downline, never another Head', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.5') }, async ({ api }) => {
      const me = await userIdOf(api);
      const items = await owners(api);
      expect(items.map((p) => p.userId)).toContain(downlineManager);
      for (const p of items.filter((o) => o.userId !== me)) expect(['SALES_MANAGER', 'SALES_EXECUTIVE']).toContain(p.positionCode);
    });

    test('SALES-PROSPECTS-API-100 a Head creates an ACCEPTED prospect at once, owned by a Manager of their downline', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.11.1', 'BRD 2.8.23') }, async ({ api }) => {
      const body = await prospectBody(api);
      const res = await create(api, { ...body, sales: { ...body.sales, proposedOwnerUserId: downlineManager } });
      await expect(res).toHaveStatus(201);
      const { data } = await res.json();
      expect(data).toMatchObject({ admissionState: 'ACCEPTED', approvalRequestId: null, currentOwner: { userId: downlineManager } });
      headsProspect = data.prospectId;
      headsTenantCode = data.tenantCode;
    });

    test('SALES-PROSPECTS-API-101 a Head edits an accepted prospect in place', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.11') }, async ({ api }) => {
      const { etag, body } = await editBody(api, headsProspect);
      const res = await edit(api, { ...body, sales: { ...body.sales, leadRating: 'HOT' } }, etag, headsProspect);
      await expect(res).toHaveStatus(200);
      expect((await current(api, headsProspect)).data).toMatchObject({ leadRating: 'HOT', admissionState: 'ACCEPTED' });
    });

    test('SALES-PROSPECTS-API-102 a Head cannot edit a submission that waits for review (409 / 4103)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.11') }, async ({ api }) => {
      const { etag, body } = await editBody(api, pending);
      const res = await edit(api, body, etag, pending);
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('4103');
      await expect(res).toNotLeak();
    });

    test('SALES-PROSPECTS-API-103 a Head archives a prospect and finds it among the archived ones', { tag: ['@positive', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.11.8', 'BRD 3.5.11.2') }, async ({ api }) => {
      const res = await archive(api, { reasonNote: 'QA archived by the Head' }, (await current(api, headsProspect)).etag, headsProspect);
      await expect(res).toHaveStatus(200);
      const list = await api.get(PROSPECTS, { params: { search: headsTenantCode, archiveStatus: 'ARCHIVED' } });
      await expect(list).toHaveStatus(200);
      expect((await list.json()).data.items.map((i: { prospectId: string }) => i.prospectId)).toEqual([headsProspect]);
    });

  });

  test.describe('as the Sales Manager', () => {
    test.use({ role: 'sales-manager' });
    test('SALES-PROSPECTS-API-104 a Manager may choose as owner themself or an Executive of their downline', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.5') }, async ({ api }) => {
      const me = await userIdOf(api);
      const items = await owners(api);
      expect(items.map((p) => p.userId)).toContain(downlineExecutive);
      for (const p of items.filter((o) => o.userId !== me)) expect(p.positionCode).toBe('SALES_EXECUTIVE');
    });

    test('SALES-PROSPECTS-API-105 a Manager cannot make a Sales Head the owner (422 / 4106)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.10') }, async ({ api, as }) => {
      const res = await assign(api, await userIdOf(as('sales-head')), (await current(api, ownedByDownline.prospectId)).etag, ownedByDownline.prospectId);
      await expect(res).toHaveStatus(422);
      await expect(res).toHaveAppCode('4106');
      await expect(res).toNotLeak();
    });

    test('SALES-PROSPECTS-API-106 a Manager takes over a prospect of their downline', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.11.10', 'BRD 2.8.23') }, async ({ api }) => {
      const me = await userIdOf(api);
      const res = await assign(api, me, (await current(api, ownedByDownline.prospectId)).etag, ownedByDownline.prospectId);
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data).toMatchObject({ prospectId: ownedByDownline.prospectId, currentOwner: { userId: me }, previousOwnerUserId: downlineExecutive });
    });

    test('SALES-PROSPECTS-API-107 a Manager\'s list of archived prospects is empty', { tag: ['@positive', '@regression', '@security'], annotation: requirement('BRD 3.5.11.2') }, async ({ api }) => {
      const res = await api.get(PROSPECTS, { params: { search: headsTenantCode, archiveStatus: 'ARCHIVED' } });
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data.items).toEqual([]);
    });

  });
});

/** Clean-up: the maker withdraws a submission that still waits for review. */
async function withdrawPending(maker: ApiClient, prospectId: string) {
  const read = await maker.get(PROSPECT, { pathParams: { prospectId } });
  if (read.status() !== 200 || (await read.json()).data.admissionState !== 'PENDING_REVIEW') return;
  await maker.post(WITHDRAW, { pathParams: { prospectId }, data: {}, headers: both(read.headers()['etag'] ?? '') });
}
