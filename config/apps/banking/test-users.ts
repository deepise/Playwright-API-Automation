/**
 * Users that tests create for themselves, instead of depending on whoever exists in the environment.
 *
 *   const colleague = await newSalesUser(api, mail, { managerUserId: await managerOf(api, executiveId) });
 *   ...
 *   await deactivateUser(api, colleague.userId);
 *
 * How: invite (BRD 2.8.7) -> link from the mail -> set a password (BRD 2.8.9) -> ACTIVE. Every user gets its own
 * address in the test mailbox (mail.address()). All calls need a Super Admin client: `api`, or `as('super-admin')`.
 */
import type { APIResponse } from '@playwright/test';
import { expect, random, type ApiClient, type TestMail } from '../../../src/runner/fixtures';

const INVITATIONS = '/api/v1/identity/invitations';
const ACCEPT = '/api/v1/identity/invitations/accept';
const ASSIGNABLE_ROLES = '/api/v1/authorization/me/assignable-roles';
const DEPARTMENTS = '/api/v1/users/eligible-departments';
const MANAGERS = '/api/v1/users/eligible-reporting-managers';
const USER = '/api/v1/users/{userId}';
const DEACTIVATE = '/api/v1/users/{userId}/deactivate';

/** The link in the invitation mail: {APP_URL}/invitation/accept?token=<token>. */
const INVITATION_TOKEN = /invitation\/accept\?token=([A-Za-z0-9._~%-]+)/;

export interface TestUser {
  userId: string;
  email: string;
}

/** Sends an invitation with `send`, opens its mail and sets a password: the invited user is ACTIVE afterwards. */
export async function inviteAndActivate(api: ApiClient, mail: TestMail, email: string, send: () => Promise<APIResponse>): Promise<TestUser> {
  const { response, value } = await mail.read(send, { to: email, pattern: INVITATION_TOKEN, label: 'invitation mail' });
  const { userId } = (await response.json()).data;
  const newPassword = `Qx7!${random.string(20)}#5k`;
  const accepted = await api.post(ACCEPT, { auth: 'none', data: { token: decodeURIComponent(value), newPassword, confirmPassword: newPassword } });
  await expect(accepted).toHaveStatus(200);
  expect((await accepted.json()).data.activated, 'the invited user is active').toBe(true);
  return { userId, email };
}

/**
 * A new ACTIVE Sales user, an Executive by default, under the given manager (default: the first eligible one).
 * The name starts with "ZZ QA", so lists sorted by name show these short-lived users last and no other test picks one.
 */
export async function newSalesUser(api: ApiClient, mail: TestMail, o: { roleCode?: 'SALES_EXECUTIVE' | 'SALES_MANAGER'; managerUserId?: string } = {}): Promise<TestUser> {
  const roleCode = o.roleCode ?? 'SALES_EXECUTIVE';
  const roles = await api.get(ASSIGNABLE_ROLES, { params: { purpose: 'INVITATION', limit: 100 } });
  await expect(roles).toHaveStatus(200);
  const role = (await roles.json()).data.find((r: { roleCode: string }) => r.roleCode === roleCode);
  expect(role, `the Super Admin may invite a ${roleCode}`).toBeTruthy();

  const departments = await api.get(DEPARTMENTS, { params: { roleIds: role.roleId } });
  await expect(departments).toHaveStatus(200);
  const { fixedDepartmentId } = (await departments.json()).data;

  let { managerUserId } = o;
  if (!managerUserId) {
    const managers = await api.get(MANAGERS, { params: { targetRoleId: role.roleId } });
    await expect(managers).toHaveStatus(200);
    managerUserId = (await managers.json()).data[0]?.userId;
    expect(managerUserId, `the environment has a manager for a ${roleCode}`).toBeTruthy();
  }

  const email = mail.address();
  return inviteAndActivate(api, mail, email, () =>
    api.post(INVITATIONS, {
      data: {
        email,
        firstName: 'ZZ QA',
        lastName: `User ${random.digits(6)}`,
        countryCode: '+91',
        mobileNumber: `98${random.digits(8)}`,
        departmentId: fixedDepartmentId,
        reportingManagerUserId: managerUserId,
        assignments: [{ roleId: role.roleId, scopes: [{ scopeType: 'PLATFORM' }] }],
      },
    }),
  );
}

/** The user's direct reporting manager. */
export async function managerOf(api: ApiClient, userId: string): Promise<string> {
  const res = await api.get(USER, { pathParams: { userId } });
  await expect(res).toHaveStatus(200);
  const manager = (await res.json()).data.reportingManager;
  expect(manager?.userId, 'the user has a reporting manager').toBeTruthy();
  return manager.userId;
}

/** Clean-up: a user cannot be deleted. Their prospects and open targets move to their manager (BRD 3.5.3.19). */
export async function deactivateUser(api: ApiClient, userId: string): Promise<void> {
  const read = await api.get(USER, { pathParams: { userId } });
  await expect(read).toHaveStatus(200);
  const res = await api.post(DEACTIVATE, {
    pathParams: { userId },
    data: { reasonCode: 'ROLE_NO_LONGER_REQUIRED' },
    headers: { 'If-Match': read.headers()['etag'] ?? '', 'Idempotency-Key': random.uuid() },
  });
  await expect(res).toHaveStatus(200);
}
