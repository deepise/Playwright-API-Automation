/**
 * A target's way into the performance figures of its assignee.
 * Sources: BRD 2.8.26, 3.5.11.36, 3.5.11.38, 3.5.11.18.
 * Runs as: SuperAdmin (assigns the target), the Sales Executive it is assigned to (works it, BRD 3.5.11.18) and the
 * Sales Head (reads the figures of one person, a team filter only a Super Admin or Head has, BRD 3.5.11.36).
 *
 * Other tests may assign targets to the same person at the same time, so the figures are compared as "at least".
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { userIdOf } from '../../../config/apps/banking/routing';

const SUMMARY = '/api/v1/sales/performance/summary';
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

test.describe('Performance figures', { tag: '@sales-performance' }, () => {
  test('SALES-PERFORMANCE-E2E-001 a target at Subscription Requested counts as assigned and achieved for its assignee', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.26', 'BRD 3.5.11.36') }, async ({ api, as }) => {
    const executive = as('sales-executive');
    const head = as('sales-head');
    const userId = await userIdOf(executive);
    const kpis = async () => {
      const res = await head.get(SUMMARY, { params: { team: `USER:${userId}` } });
      await expect(res).toHaveStatus(200);
      return (await res.json()).data.kpis;
    };
    const before = await kpis();

    const periods = await api.get(PERIODS, { params: { type: 'MONTHLY' } });
    await expect(periods).toHaveStatus(200);
    const bank = await newProspect(api);
    const assigned = await api.post(TARGETS, {
      data: { name: `QA Target ${random.string(6)}`, periodType: 'MONTHLY', periodLabel: (await periods.json()).data.periods[0].periodLabel, priority: 'LOW', assigneeUserId: userId, prospectIds: [bank.prospectId] },
      headers: { 'Idempotency-Key': random.uuid() },
    });
    await expect(assigned).toHaveStatus(201);
    const { targetId } = (await assigned.json()).data.items[0];
    await moveStage(executive, targetId, 'SUBSCRIPTION_REQUESTED');
    const after = await kpis();
    expect(after.assigned).toBeGreaterThanOrEqual(before.assigned + 1);
    expect(after.achieved).toBeGreaterThanOrEqual(before.achieved + 1);
    await moveStage(executive, targetId, 'LOST', 'QA clean-up');
    await archiveProspect(api, bank.prospectId);
  });
});
