/**
 * Deciding real prospect review requests: details, approve, reject, reassign and bulk approve.
 * Sources: BRD 3.5.12.2 to 3.5.12.6, 3.5.12.0 D6; flow 2.8.23.
 * Runs as the BRD's actors: the Sales Executive submits; the Sales Head, the nearest one in the executive's reporting
 * line, is the routed reviewer and decides; a Sales Manager the request is not routed to is refused; the SuperAdmin
 * oversees, reassigns the reviewer (Super Admin only) and may override (decide a request routed to someone else).
 * Needs: the Sales Head test user is the nearest Sales Head above the Sales Executive test user.
 *
 * Only a submission of another role creates a request, so the tests are serial steps that share one set: after a
 * failure the remaining ones are skipped. Approved prospects end archived, the pending one withdrawn; a rejected
 * one stays rejected (there is no other way out).
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';
import { prospectReviewer, userIdOf } from '../../../config/apps/banking/routing';

const APPROVALS = '/api/v1/approvals';
const APPROVAL = '/api/v1/approvals/{approvalRequestId}';
const APPROVE = '/api/v1/approvals/{approvalRequestId}/approve';
const REJECT = '/api/v1/approvals/{approvalRequestId}/reject';
const REASSIGN = '/api/v1/approvals/{approvalRequestId}/reassign';
const BULK = '/api/v1/approvals/bulk-approve';
const WITHDRAW = '/api/v1/sales/prospects/{prospectId}/withdraw';
const STALE = `ap1.${'A'.repeat(43)}`;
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

async function request(api: ApiClient, approvalRequestId: string) {
  const res = await api.get(APPROVAL, { pathParams: { approvalRequestId } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}
async function prospect(api: ApiClient, prospectId: string) {
  const res = await api.get(PROSPECT, { pathParams: { prospectId } });
  await expect(res).toHaveStatus(200);
  return { data: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}
const headers = (version: string, key = random.uuid()) => ({ 'X-Approval-Version': version, 'Idempotency-Key': key });

// On its own, so that a failure here does not skip the serial steps below.
test.describe('GET /api/v1/approvals', { tag: '@approvals' }, () => {
  test.use({ role: 'sales-executive' });
  test('APPROVALS-API-053 the maker finds a withdrawn submission as cancelled', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.12.1', 'BRD 3.5.11.6') }, async ({ api }) => {
    const s = await submit(api);
    const off = await api.post(WITHDRAW, { pathParams: { prospectId: s.prospectId }, data: {}, headers: { 'If-Match': (await prospect(api, s.prospectId)).etag, 'Idempotency-Key': random.uuid() } });
    await expect(off).toHaveStatus(200);
    const res = await api.get(APPROVALS, { params: { context: 'SUBMITTED', status: 'CANCELLED', search: s.name } });
    await expect(res).toHaveStatus(200);
    const { items } = (await res.json()).data;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ approvalRequestId: s.approvalRequestId, prospectId: s.prospectId, status: 'CANCELLED' });
  });
});

test.describe('Decisions on submitted prospects', { tag: '@approvals' }, () => {
  test.describe.configure({ mode: 'serial' });
  let pending: Submission;
  let toApprove: Submission;
  let toReject: Submission;
  let toBulk: Submission[];
  let cancelled: Submission;
  let toOverride: Submission;

  test.describe('GET /api/v1/approvals', () => {
    test.describe('as the Sales Executive', () => {
      test.use({ role: 'sales-executive' });
      test('APPROVALS-API-034 the maker finds a pending submission', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.12.1', 'BRD 2.8.23') }, async ({ api }) => {
        pending = await submit(api);
        toApprove = await submit(api);
        toReject = await submit(api);
        toBulk = [await submit(api), await submit(api)];
        cancelled = await submit(api);
        toOverride = await submit(api);
        const off = await api.post(WITHDRAW, { pathParams: { prospectId: cancelled.prospectId }, data: {}, headers: { 'If-Match': (await prospect(api, cancelled.prospectId)).etag, 'Idempotency-Key': random.uuid() } });
        await expect(off).toHaveStatus(200);
        const res = await api.get(APPROVALS, { params: { context: 'SUBMITTED', search: pending.name } });
        await expect(res).toHaveStatus(200);
        const { items } = (await res.json()).data;
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({ approvalRequestId: pending.approvalRequestId, prospectId: pending.prospectId, status: 'PENDING', leadRating: 'WARM', branchCount: 2 });
      });

    });

    test('APPROVALS-API-035 a Super Admin oversees the request; the row has its version but no contact or note', { tag: ['@positive', '@regression', '@security'], annotation: requirement('BRD 3.5.12.1') }, async ({ api }) => {
      const res = await api.get(APPROVALS, { params: { context: 'OVERSIGHT', search: pending.name } });
      await expect(res).toHaveStatus(200);
      const { items } = (await res.json()).data;
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({ approvalRequestId: pending.approvalRequestId, tenantCode: pending.tenantCode, submitterPositionCode: 'SALES_EXECUTIVE' });
      expect(items[0].approvalVersion).toBe((await request(api, pending.approvalRequestId)).approvalVersion);
      expect(JSON.stringify(items[0])).not.toMatch(/mobileNumber|example\.test|"notes?"/);
    });

    test.describe('as the Sales Head', () => {
      test.use({ role: 'sales-head' });
      test('APPROVALS-API-054 the request is routed to the nearest Sales Head in the maker\'s line, who finds it to review', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.12.1', 'BRD 3.5.11.1', 'BRD 3.5.12.0') }, async ({ api, as }) => {
        const me = await userIdOf(api);
        const admin = as('super-admin');
        const maker = (await request(admin, pending.approvalRequestId)).submittedBy.userId;
        expect(await prospectReviewer(admin, maker), 'the nearest Sales Head above the maker is the Sales Head test user').toBe(me);
        const res = await api.get(APPROVALS, { params: { context: 'REVIEW', search: pending.name } });
        await expect(res).toHaveStatus(200);
        const { items } = (await res.json()).data;
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({ approvalRequestId: pending.approvalRequestId, status: 'PENDING', approver: { userId: me } });
      });

    });

  });

  test.describe('GET /api/v1/approvals/{approvalRequestId}', () => {
    test.use({ role: 'sales-head' });
    test('APPROVALS-API-036 the request shows the submitted bank, its contact and the first routing', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.12.2') }, async ({ api }) => {
      const res = await api.get(APPROVAL, { pathParams: { approvalRequestId: pending.approvalRequestId } });
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data).toMatchObject({ status: 'PENDING', requestType: 'PROSPECT_CREATE', prospectId: pending.prospectId, subject: { bankName: pending.name, admissionState: 'PENDING_REVIEW', currentOwner: null, primaryContact: { name: 'QA Contact' } } });
      expect(data.approvalVersion).toMatch(/^ap1\.[A-Za-z0-9_-]{43}$/);
      expect(data.routingHistory[0].reason).toBe('INITIAL_ROUTING');
      expect(data.decisions).toEqual([]);
      expect(res.headers()['etag'], 'the version is not an ETag').toBeUndefined();
    });

  });

  test.describe('POST /api/v1/approvals/{approvalRequestId}/approve', () => {
    test.use({ role: 'sales-head' });
    const approve = (api: ApiClient, s: Submission, h: Record<string, string>, data: unknown = {}) => api.post(APPROVE, { pathParams: { approvalRequestId: s.approvalRequestId }, data, headers: h });

    test('APPROVALS-API-037 a stale version is refused (412 / 5011)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
      const res = await approve(api, pending, headers(STALE));
      await expect(res).toHaveStatus(412);
      await expect(res).toHaveAppCode('5011');
      await expect(res).toNotLeak();
    });

    test('APPROVALS-API-038 the version and the Idempotency-Key are required; If-Match does not replace the version (428 / 5010)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
      const { approvalVersion } = await request(api, pending.approvalRequestId);
      for (const h of [{ 'Idempotency-Key': random.uuid() }, { 'X-Approval-Version': approvalVersion }, { 'If-Match': `"${approvalVersion}"`, 'Idempotency-Key': random.uuid() }] as Record<string, string>[]) {
        const res = await approve(api, pending, h);
        await expect(res).toHaveStatus(428);
        await expect(res).toHaveAppCode('5010');
        await expect(res).toNotLeak();
      }
    });

    test('APPROVALS-API-039 a quoted, wildcard or wrongly prefixed version is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
      const { approvalVersion } = await request(api, pending.approvalRequestId);
      for (const version of [`"${approvalVersion}"`, '*', approvalVersion.replace('ap1.', 'tp1.')]) {
        const res = await approve(api, pending, headers(version));
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      }
    });

    test('APPROVALS-API-040 a withdrawn submission can no longer be approved (409 / 5002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
      const { approvalVersion } = await request(api, cancelled.approvalRequestId);
      const res = await approve(api, cancelled, headers(approvalVersion));
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('5002');
      await expect(res).toNotLeak();
    });

    test('APPROVALS-API-041 approving accepts the prospect at New with its maker as owner', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.12.3', 'BRD 2.8.23') }, async ({ api }) => {
      const { approvalVersion, submittedBy } = await request(api, toApprove.approvalRequestId);
      const key = random.uuid();
      const res = await approve(api, toApprove, headers(approvalVersion, key), { reviewNote: 'QA approved' });
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data).toMatchObject({ approvalRequestId: toApprove.approvalRequestId, status: 'APPROVED', admissionState: 'ACCEPTED', prospectId: toApprove.prospectId });
      expect((await prospect(api, toApprove.prospectId)).data).toMatchObject({ admissionState: 'ACCEPTED', salesStage: 'NEW', currentOwner: { userId: submittedBy.userId } });

      const replay = await approve(api, toApprove, headers(approvalVersion, key), { reviewNote: 'QA approved' });
      await expect(replay).toHaveStatus(200);
      expect((await replay.json()).data).toEqual(data);
      const other = await approve(api, toApprove, headers(approvalVersion, key), { reviewNote: 'QA other' });
      await expect(other).toHaveStatus(409);
      await expect(other).toHaveAppCode('5015');
      await expect(other).toNotLeak();
      expect((await request(api, toApprove.approvalRequestId)).decisions).toHaveLength(1);
    });

    test('APPROVALS-API-042 an approved request cannot be approved again (409 / 5002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
      const { approvalVersion } = await request(api, toApprove.approvalRequestId);
      const res = await approve(api, toApprove, headers(approvalVersion));
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('5002');
      await expect(res).toNotLeak();
    });

    test.describe('as a Sales Manager', () => {
      test.use({ role: 'sales-manager' });
      test('APPROVALS-API-055 a Sales Manager the request is not routed to can neither approve nor reject it (404 / 5001)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.12.3', 'BRD 3.5.12.4', 'BRD 3.5.12.0') }, async ({ api, as }) => {
        const { approvalVersion, approver } = await request(as('super-admin'), pending.approvalRequestId);
        expect(approver.userId, 'a prospect review is routed to a Sales Head, never to a Manager').not.toBe(await userIdOf(api));
        const approved = await approve(api, pending, headers(approvalVersion));
        await expect(approved).toHaveStatus(404);
        await expect(approved).toHaveAppCode('5001');
        await expect(approved).toNotLeak();
        const rejected = await api.post(REJECT, { pathParams: { approvalRequestId: pending.approvalRequestId }, data: { reasonCode: 'INVALID_DETAILS', reviewNote: 'QA rejected' }, headers: headers(approvalVersion) });
        await expect(rejected).toHaveStatus(404);
        await expect(rejected).toHaveAppCode('5001');
        await expect(rejected).toNotLeak();
      });

    });

    test.describe('as the SuperAdmin', () => {
      test.use({ role: 'super-admin' });
      test('APPROVALS-API-056 the Super Admin may approve a request routed to the Sales Head', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.12.3') }, async ({ api }) => {
        const me = await userIdOf(api);
        const { approvalVersion, approver } = await request(api, toOverride.approvalRequestId);
        expect(approver.userId, 'routed to the Sales Head, not to the Super Admin').not.toBe(me);
        const res = await approve(api, toOverride, headers(approvalVersion));
        await expect(res).toHaveStatus(200);
        expect((await res.json()).data).toMatchObject({ status: 'APPROVED', admissionState: 'ACCEPTED', prospectId: toOverride.prospectId });
        expect((await request(api, toOverride.approvalRequestId)).decisions[0]).toMatchObject({ decision: 'APPROVED', actorUserId: me });
        await archiveProspect(api, toOverride.prospectId);
      });

    });

  });

  test.describe('POST /api/v1/approvals/{approvalRequestId}/reject', () => {
    test.use({ role: 'sales-head' });
    const reject = (api: ApiClient, s: Submission, h: Record<string, string>) => api.post(REJECT, { pathParams: { approvalRequestId: s.approvalRequestId }, data: { reasonCode: 'INVALID_DETAILS', reviewNote: 'QA rejected' }, headers: h });

    test('APPROVALS-API-043 a stale version is refused (412 / 5011)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.4') }, async ({ api }) => {
      const res = await reject(api, pending, headers(STALE));
      await expect(res).toHaveStatus(412);
      await expect(res).toHaveAppCode('5011');
      await expect(res).toNotLeak();
    });

    test('APPROVALS-API-044 the version is required (428 / 5010)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.4') }, async ({ api }) => {
      const res = await reject(api, pending, { 'Idempotency-Key': random.uuid() });
      await expect(res).toHaveStatus(428);
      await expect(res).toHaveAppCode('5010');
      await expect(res).toNotLeak();
    });

    test('APPROVALS-API-045 rejecting leaves the prospect rejected without an owner, with the reason on record', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.12.4', 'BRD 2.8.23') }, async ({ api }) => {
      const { approvalVersion } = await request(api, toReject.approvalRequestId);
      const res = await reject(api, toReject, headers(approvalVersion));
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data).toMatchObject({ status: 'REJECTED', admissionState: 'REJECTED', prospectId: toReject.prospectId });
      expect((await request(api, toReject.approvalRequestId)).decisions[0]).toMatchObject({ decision: 'REJECTED', reasonCode: 'INVALID_DETAILS', reviewNote: 'QA rejected' });
    });

    test('APPROVALS-API-046 a decided request cannot be rejected (409 / 5002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.4') }, async ({ api }) => {
      const { approvalVersion } = await request(api, toApprove.approvalRequestId);
      const res = await reject(api, toApprove, headers(approvalVersion));
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('5002');
      await expect(res).toNotLeak();
    });

  });

  // Reassigning the reviewer is for the actual Super Admin only (BRD 3.5.12.5).
  test.describe('POST /api/v1/approvals/{approvalRequestId}/reassign', () => {
    test.use({ role: 'super-admin' });
    const reassign = (api: ApiClient, s: Submission, h: Record<string, string>) => api.post(REASSIGN, { pathParams: { approvalRequestId: s.approvalRequestId }, data: { reasonCode: 'HIERARCHY_CHANGED' }, headers: h });

    test('APPROVALS-API-047 while the same reviewer is still right nothing changes', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.12.5') }, async ({ api }) => {
      const before = await request(api, pending.approvalRequestId);
      const res = await reassign(api, pending, headers(before.approvalVersion));
      await expect(res).toHaveStatus(200);
      expect((await res.json()).data).toMatchObject({ status: 'PENDING', routingRevision: before.routingRevision, approvalVersion: before.approvalVersion, approver: { userId: before.approver.userId } });
    });

    test('APPROVALS-API-048 a stale version is refused (412 / 5011)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.5') }, async ({ api }) => {
      const res = await reassign(api, pending, headers(STALE));
      await expect(res).toHaveStatus(412);
      await expect(res).toHaveAppCode('5011');
      await expect(res).toNotLeak();
    });

    test('APPROVALS-API-049 the version is required (428 / 5010)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.5') }, async ({ api }) => {
      const res = await reassign(api, pending, { 'Idempotency-Key': random.uuid() });
      await expect(res).toHaveStatus(428);
      await expect(res).toHaveAppCode('5010');
      await expect(res).toNotLeak();
    });

    test('APPROVALS-API-050 a decided request cannot be reassigned (409 / 5002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.12.5') }, async ({ api }) => {
      const { approvalVersion } = await request(api, toApprove.approvalRequestId);
      const res = await reassign(api, toApprove, headers(approvalVersion));
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('5002');
      await expect(res).toNotLeak();
    });

  });

  test.describe('POST /api/v1/approvals/bulk-approve', () => {
    test.use({ role: 'sales-head' });
    test('APPROVALS-API-051 each item is decided alone: two are approved, a decided and a stale one are skipped; a replay repeats it', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.12.6', 'BRD 2.8.23') }, async ({ api, as }) => {
      const item = async (s: Submission) => ({ approvalRequestId: s.approvalRequestId, approvalVersion: (await request(api, s.approvalRequestId)).approvalVersion });
      const good = [await item(toBulk[0]!), await item(toBulk[1]!)];
      const data = { items: [...good, await item(toApprove), { approvalRequestId: pending.approvalRequestId, approvalVersion: STALE }], reviewNote: 'QA bulk' };
      const key = { 'Idempotency-Key': random.uuid() };
      const res = await api.post(BULK, { data, headers: key });
      await expect(res).toHaveStatus(200);
      const out = (await res.json()).data;
      const ids = (list: { approvalRequestId: string }[]) => list.map((i) => i.approvalRequestId).sort();
      expect(ids(out.approved)).toEqual(ids(good));
      const codes = Object.fromEntries(out.skipped.map((s: { approvalRequestId: string; appCode: string }) => [s.approvalRequestId, String(s.appCode)]));
      expect(codes).toEqual({ [toApprove.approvalRequestId]: '5002', [pending.approvalRequestId]: '5011' });
      for (const s of toBulk) expect((await prospect(api, s.prospectId)).data.admissionState).toBe('ACCEPTED');
      expect((await request(api, pending.approvalRequestId)).status).toBe('PENDING');

      const replay = await api.post(BULK, { data, headers: key });
      await expect(replay).toHaveStatus(200);
      for (const a of (await replay.json()).data.approved) expect(a.replayed).toBe(true);
      for (const s of [toApprove, ...toBulk]) await archiveProspect(as('super-admin'), s.prospectId);
    });

  });

  test.describe('GET /api/v1/approvals/{approvalRequestId} as the maker', () => {
    test.use({ role: 'sales-executive' });
    test('APPROVALS-API-052 the maker reads the rejection and withdraws the request that is still pending', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.12.2', 'BRD 3.5.11.6') }, async ({ api }) => {
      expect((await request(api, toReject.approvalRequestId)).decisions[0].reviewNote).toBe('QA rejected');
      const off = await api.post(WITHDRAW, { pathParams: { prospectId: pending.prospectId }, data: {}, headers: { 'If-Match': (await prospect(api, pending.prospectId)).etag, 'Idempotency-Key': random.uuid() } });
      await expect(off).toHaveStatus(200);
      expect((await request(api, pending.approvalRequestId)).status).toBe('CANCELLED');
    });

  });
});
