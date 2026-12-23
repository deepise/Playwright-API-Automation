/**
 * In-app inbox: list, badge, details, read, archive and dismiss.
 * Sources: BRD 3.5.9.1 to 3.5.9.6; flow 2.8.19.
 * Runs as: Sales Executive (the inbox) and Sales Head (the routed reviewer approves, which is what creates the
 * notifications). Needs the Sales Head test user to be the nearest Sales Head above the executive.
 *
 * The second part consists of serial steps on two notifications of its own: after a failure the remaining ones are
 * skipped. It needs a Sales Head above the executive, as every submission does.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const INBOX = '/api/v1/notifications';
const ITEM = '/api/v1/notifications/{notificationDeliveryId}';
const UNREAD = '/api/v1/notifications/unread-count';
const READ = '/api/v1/notifications/{notificationDeliveryId}/read';
const ARCHIVE_ITEM = '/api/v1/notifications/{notificationDeliveryId}/archive';
const DISMISS = '/api/v1/notifications/{notificationDeliveryId}/dismiss';
const APPROVAL = '/api/v1/approvals/{approvalRequestId}';
const APPROVE = '/api/v1/approvals/{approvalRequestId}/approve';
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

const read = (api: ApiClient, notificationDeliveryId: string) => api.post(READ, { pathParams: { notificationDeliveryId } });
const archive = (api: ApiClient, notificationDeliveryId: string) => api.post(ARCHIVE_ITEM, { pathParams: { notificationDeliveryId } });
const dismiss = (api: ApiClient, notificationDeliveryId: string) => api.post(DISMISS, { pathParams: { notificationDeliveryId } });

test.describe('GET /api/v1/notifications', { tag: '@notifications' }, () => {
  test('NOTIFICATIONS-API-001 the inbox shows unread and read items, newest first', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.9.1', 'BRD 2.8.19') }, async ({ api }) => {
    const res = await api.get(INBOX, { params: { limit: 50 } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    for (const n of data) expect(['UNREAD', 'READ']).toContain(n.inAppStatus);
    const times: string[] = data.map((n: { createdAt: string }) => new Date(n.createdAt).toISOString());
    expect(times).toEqual([...times].sort().reverse());
  });

  test('NOTIFICATIONS-API-002 status and category filters keep matching items; a range before the 90 days is empty', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.9.1', 'BRD 2.8.19') }, async ({ api }) => {
    for (const params of [{ inAppStatus: 'ARCHIVED' }, { inAppStatus: 'DISMISSED' }, { category: 'SYSTEM' }]) {
      const res = await api.get(INBOX, { params });
      await expect(res).toHaveStatus(200);
      for (const n of (await res.json()).data) expect(n).toMatchObject(params);
    }
    const old = await api.get(INBOX, { params: { from: '2020-01-01T00:00:00Z', to: '2020-01-02T00:00:00Z' } });
    await expect(old).toHaveStatus(200);
    expect((await old.json()).data).toEqual([]);
  });

  test('NOTIFICATIONS-API-003 from after to is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.1') }, async ({ api }) => {
    const res = await api.get(INBOX, { params: { from: '2026-02-02T00:00:00Z', to: '2026-02-01T00:00:00Z' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-004 a date without an offset is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.1') }, async ({ api }) => {
    const res = await api.get(INBOX, { params: { from: '2026-02-01T00:00:00' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-005 an unknown notification type is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.1') }, async ({ api }) => {
    const res = await api.get(INBOX, { params: { notificationType: 'QA_UNKNOWN' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-006 an unknown status is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.1') }, async ({ api }) => {
    const res = await api.get(INBOX, { params: { inAppStatus: 'NEW' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-007 a limit over 100 is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.1') }, async ({ api }) => {
    const res = await api.get(INBOX, { params: { limit: 101 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-008 without a token the inbox is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.9.1') }, async ({ api }) => {
    const res = await api.get(INBOX, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/notifications/unread-count', { tag: '@notifications' }, () => {
  test('NOTIFICATIONS-API-009 the badge is a whole number', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.9.6', 'BRD 2.8.19') }, async ({ api }) => {
    const res = await api.get(UNREAD);
    await expect(res).toHaveStatus(200);
    const { unreadCount } = (await res.json()).data;
    expect(Number.isInteger(unreadCount) && unreadCount >= 0).toBe(true);
  });

  test('NOTIFICATIONS-API-010 without a token the badge is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.9.6') }, async ({ api }) => {
    const res = await api.get(UNREAD, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/notifications/{notificationDeliveryId}', { tag: '@notifications' }, () => {
  test('NOTIFICATIONS-API-011 an unknown notification is not found (404 / 6001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.2') }, async ({ api }) => {
    const res = await api.get(ITEM, { pathParams: { notificationDeliveryId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('6001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-012 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.2') }, async ({ api }) => {
    const res = await api.get(ITEM, { pathParams: { notificationDeliveryId: 'abc' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-013 without a token a notification is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.9.2') }, async ({ api }) => {
    const res = await api.get(ITEM, { pathParams: { notificationDeliveryId: random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/notifications/{notificationDeliveryId}/read', { tag: '@notifications' }, () => {
  test('NOTIFICATIONS-API-014 an unknown notification is not found (404 / 6001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.3') }, async ({ api }) => {
    const res = await read(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('6001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-015 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.3') }, async ({ api }) => {
    const res = await read(api, 'abc');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-016 without a token nothing is read (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.9.3') }, async ({ api }) => {
    const res = await api.post(READ, { pathParams: { notificationDeliveryId: random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/notifications/{notificationDeliveryId}/archive', { tag: '@notifications' }, () => {
  test('NOTIFICATIONS-API-017 an unknown notification is not found (404 / 6001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.4') }, async ({ api }) => {
    const res = await archive(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('6001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-018 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.4') }, async ({ api }) => {
    const res = await archive(api, 'abc');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-019 without a token nothing is archived (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.9.4') }, async ({ api }) => {
    const res = await api.post(ARCHIVE_ITEM, { pathParams: { notificationDeliveryId: random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/notifications/{notificationDeliveryId}/dismiss', { tag: '@notifications' }, () => {
  test('NOTIFICATIONS-API-020 an unknown notification is not found (404 / 6001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.5') }, async ({ api }) => {
    const res = await dismiss(api, random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('6001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-021 a malformed id is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.5') }, async ({ api }) => {
    const res = await dismiss(api, 'abc');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-022 without a token nothing is dismissed (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.9.5') }, async ({ api }) => {
    const res = await api.post(DISMISS, { pathParams: { notificationDeliveryId: random.uuid() }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('States of a notification', { tag: '@notifications' }, () => {
  test.describe.configure({ mode: 'serial' });
  const submissions: Submission[] = [];
  let since = '';
  /** One notification to read and archive, one to dismiss. */
  let first = '';
  let second = '';

  test.describe('GET /api/v1/notifications/unread-count', () => {
    test.use({ role: 'sales-executive' });
    test('NOTIFICATIONS-API-023 the maker submits two prospects; the badge still answers', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.9.6', 'BRD 3.5.11.1') }, async ({ api }) => {
      submissions.push(await submit(api), await submit(api));
      const res = await api.get(UNREAD);
      await expect(res).toHaveStatus(200);
      expect(Number.isInteger((await res.json()).data.unreadCount)).toBe(true);
    });

  });

  // The routed reviewer of an executive's prospect is the nearest Sales Head (BRD 3.5.11.1, 3.5.12.0 D6).
  test.describe('POST /api/v1/approvals/{approvalRequestId}/approve', () => {
    test.use({ role: 'sales-head' });
    test('NOTIFICATIONS-API-024 the Sales Head, their reviewer, approves both submissions', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.12.3', 'BRD 2.8.19') }, async ({ api, as }) => {
      for (const { approvalRequestId, prospectId } of submissions) {
        const request = await api.get(APPROVAL, { pathParams: { approvalRequestId } });
        await expect(request).toHaveStatus(200);
        const res = await api.post(APPROVE, { pathParams: { approvalRequestId }, data: {}, headers: { 'X-Approval-Version': (await request.json()).data.approvalVersion, 'Idempotency-Key': random.uuid() } });
        await expect(res).toHaveStatus(200);
        since ||= (await res.json()).data.decidedAt;
        await archiveProspect(as('super-admin'), prospectId);
      }
    });

  });

  test.describe('GET /api/v1/notifications', () => {
    test.use({ role: 'sales-executive' });
    test('NOTIFICATIONS-API-025 the approvals arrive unread in the maker\'s inbox', { tag: ['@positive', '@smoke', '@regression', '@security', '@destructive'], annotation: requirement('BRD 3.5.9.1', 'BRD 2.8.19') }, async ({ api }) => {
      test.setTimeout(120_000);
      const params = { notificationType: 'APPROVAL_APPROVED', inAppStatus: 'UNREAD', from: since };
      const arrived = async () => {
        const res = await api.get(INBOX, { params });
        await expect(res).toHaveStatus(200);
        return (await res.json()).data as { notificationDeliveryId: string; readAt: string | null }[];
      };
      await expect.poll(async () => (await arrived()).length, { message: 'two notifications', timeout: 60_000, intervals: [2_000, 5_000] }).toBeGreaterThanOrEqual(2);
      const [a, b] = await arrived();
      first = a!.notificationDeliveryId;
      second = b!.notificationDeliveryId;
      expect(a!.readAt).toBeNull();
    });

  });

  test.describe('GET /api/v1/notifications/{notificationDeliveryId}', () => {
    test.describe('as the owner', () => {
      test.use({ role: 'sales-executive' });
      test('NOTIFICATIONS-API-026 opening an item does not mark it read', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.9.2', 'BRD 2.8.19') }, async ({ api }) => {
        for (let i = 0; i < 2; i++) {
          const res = await api.get(ITEM, { pathParams: { notificationDeliveryId: first } });
          await expect(res).toHaveStatus(200);
          expect((await res.json()).data).toMatchObject({ notificationDeliveryId: first, notificationType: 'APPROVAL_APPROVED', inAppStatus: 'UNREAD', readAt: null });
        }
      });

    });

    test('NOTIFICATIONS-API-027 another user, even a Super Admin, does not find it (404 / 6001)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.9.2', 'BRD 2.8.19') }, async ({ api }) => {
      const res = await api.get(ITEM, { pathParams: { notificationDeliveryId: first } });
      await expect(res).toHaveStatus(404);
      await expect(res).toHaveAppCode('6001');
      await expect(res).toNotLeak();
    });

  });

  test.describe('POST /api/v1/notifications/{notificationDeliveryId}/archive', () => {
    test.use({ role: 'sales-executive' });
    test('NOTIFICATIONS-API-028 an unread item cannot be archived (409 / 6002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.4', 'BRD 2.8.19') }, async ({ api }) => {
      const res = await archive(api, first);
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('6002');
      await expect(res).toNotLeak();
    });

  });

  test.describe('POST /api/v1/notifications/{notificationDeliveryId}/read', () => {
    test.use({ role: 'sales-executive' });
    test('NOTIFICATIONS-API-029 reading an item sets the time once', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.9.3', 'BRD 2.8.19') }, async ({ api }) => {
      const res = await read(api, first);
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data).toMatchObject({ notificationDeliveryId: first, inAppStatus: 'READ' });
      expect(data.readAt).toBeTruthy();
      const again = await read(api, first);
      await expect(again).toHaveStatus(200);
      expect((await again.json()).data.readAt).toBe(data.readAt);
    });

  });

  test.describe('POST /api/v1/notifications/{notificationDeliveryId}/dismiss', () => {
    test.use({ role: 'sales-executive' });
    test('NOTIFICATIONS-API-030 a read item cannot be dismissed (409 / 6002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.5', 'BRD 2.8.19') }, async ({ api }) => {
      const res = await dismiss(api, first);
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('6002');
      await expect(res).toNotLeak();
    });

    test('NOTIFICATIONS-API-031 an unread item is dismissed without being read, and then cannot be read or archived (409 / 6002)', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.9.5', 'BRD 2.8.19') }, async ({ api }) => {
      const res = await dismiss(api, second);
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data).toMatchObject({ notificationDeliveryId: second, inAppStatus: 'DISMISSED' });
      const again = await dismiss(api, second);
      await expect(again).toHaveStatus(200);
      expect((await again.json()).data.dismissedAt).toBe(data.dismissedAt);
      const item = await api.get(ITEM, { pathParams: { notificationDeliveryId: second } });
      await expect(item).toHaveStatus(200);
      expect((await item.json()).data.readAt).toBeNull();
      for (const refused of [await read(api, second), await archive(api, second)]) {
        await expect(refused).toHaveStatus(409);
        await expect(refused).toHaveAppCode('6002');
        await expect(refused).toNotLeak();
      }
    });

  });

  test.describe('POST /api/v1/notifications/{notificationDeliveryId}/archive after reading', () => {
    test.use({ role: 'sales-executive' });
    test('NOTIFICATIONS-API-032 a read item is archived, keeps its read time and leaves the default inbox', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.9.4', 'BRD 2.8.19') }, async ({ api }) => {
      const res = await archive(api, first);
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data).toMatchObject({ notificationDeliveryId: first, inAppStatus: 'ARCHIVED' });
      expect(data.readAt).toBeTruthy();
      for (const repeat of [await archive(api, first), await read(api, first)]) {
        await expect(repeat).toHaveStatus(200);
        expect((await repeat.json()).data.readAt).toBe(data.readAt);
      }
      const ids = async (params: Record<string, string>) => {
        const list = await api.get(INBOX, { params: { notificationType: 'APPROVAL_APPROVED', from: since, limit: 100, ...params } });
        await expect(list).toHaveStatus(200);
        return (await list.json()).data.map((n: { notificationDeliveryId: string }) => n.notificationDeliveryId);
      };
      expect(await ids({})).not.toContain(first);
      expect(await ids({ inAppStatus: 'ARCHIVED' })).toContain(first);
      expect(await ids({ inAppStatus: 'DISMISSED' })).toContain(second);
    });

  });
});
