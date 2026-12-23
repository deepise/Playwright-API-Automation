/**
 * A rejection reaches its maker in the app.
 * Sources: BRD 2.8.19, 2.8.23, 3.5.12.4. Runs as: Sales Executive (maker) and Sales Head (the routed reviewer), one step after the other.
 * Needs a Sales Head above the executive. The rejected QA prospect stays rejected.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const INBOX = '/api/v1/notifications';
const READ = '/api/v1/notifications/{notificationDeliveryId}/read';
const ARCHIVE_ITEM = '/api/v1/notifications/{notificationDeliveryId}/archive';
const APPROVAL = '/api/v1/approvals/{approvalRequestId}';
const REJECT = '/api/v1/approvals/{approvalRequestId}/reject';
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
interface Submission {
  prospectId: string;
  tenantCode: string;
  name: string;
  approvalRequestId: string;
}

/** A Sales Executive's new prospect: PENDING_REVIEW, with a review request for their Sales Head (BRD 3.5.11.1). */
async function submit(api: ApiClient): Promise<Submission> {
  const body = await prospectBody(api);
  const res = await api.post(PROSPECTS, { data: body, headers: { 'Idempotency-Key': random.uuid() } });
  await expect(res).toHaveStatus(201);
  const { prospectId, tenantCode, approvalRequestId } = (await res.json()).data;
  return { prospectId, tenantCode, approvalRequestId, name: body.bank.name };
}

// @smoke on the flow, not on one step: a step run alone has nothing from the steps before it.
test.describe('Rejection notice', { tag: ['@notifications', '@smoke'] }, () => {
  test.describe.configure({ mode: 'serial' });
  let mine: Submission;
  let decidedAt = '';

  test.describe('step 1, Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('NOTIFICATIONS-E2E-001 step 1, Sales Executive: submits a prospect for review', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.23') }, async ({ api }) => {
      mine = await submit(api);
      expect(mine.approvalRequestId).toBeTruthy();
    });

  });

  // The routed reviewer of an executive's prospect is the nearest Sales Head (BRD 3.5.11.1, 3.5.12.0 D6).
  test.describe('step 2, Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('NOTIFICATIONS-E2E-002 step 2, Sales Head: rejects it', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.23', 'BRD 3.5.12.4') }, async ({ api }) => {
      const request = await api.get(APPROVAL, { pathParams: { approvalRequestId: mine.approvalRequestId } });
      await expect(request).toHaveStatus(200);
      const res = await api.post(REJECT, {
        pathParams: { approvalRequestId: mine.approvalRequestId },
        data: { reasonCode: 'OTHER', reviewNote: 'QA rejected' },
        headers: { 'X-Approval-Version': (await request.json()).data.approvalVersion, 'Idempotency-Key': random.uuid() },
      });
      await expect(res).toHaveStatus(200);
      decidedAt = (await res.json()).data.decidedAt;
    });

  });

  test.describe('step 3, Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('NOTIFICATIONS-E2E-003 step 3, Sales Executive: finds the rejection in the inbox, reads and archives it', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.19', 'BRD 3.5.12.4') }, async ({ api }) => {
      test.setTimeout(120_000);
      const params = { notificationType: 'APPROVAL_REJECTED', inAppStatus: 'UNREAD', from: decidedAt };
      let notificationDeliveryId = '';
      await expect
        .poll(
          async () => {
            const res = await api.get(INBOX, { params });
            await expect(res).toHaveStatus(200);
            notificationDeliveryId = (await res.json()).data[0]?.notificationDeliveryId ?? '';
            return notificationDeliveryId;
          },
          { message: 'rejection notice', timeout: 60_000, intervals: [2_000, 5_000] },
        )
        .not.toBe('');
      const opened = await api.post(READ, { pathParams: { notificationDeliveryId } });
      await expect(opened).toHaveStatus(200);
      const archived = await api.post(ARCHIVE_ITEM, { pathParams: { notificationDeliveryId } });
      await expect(archived).toHaveStatus(200);
      expect((await archived.json()).data.inAppStatus).toBe('ARCHIVED');
    });

  });
});
