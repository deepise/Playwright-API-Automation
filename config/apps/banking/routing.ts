/**
 * Who reviews an approval request, by the BRD's routing rules, so that a test decides it as the reviewer the
 * request is routed to and not as the Super Admin (who may decide anything, BRD 3.5.12.3).
 *
 *   const reviewer = await prospectReviewer(as('super-admin'), makerUserId);   // userId, or null: the Super Admin
 *   const decider = as(await roleOf(as, reviewer));
 *
 * Rules:
 *   - A submitted prospect (an Executive's or a Manager's) goes to the nearest Sales Head in the maker's reporting
 *     line; without one, to the Super Admin at the root. Never to a Manager. (BRD 3.5.11.1, 3.5.12.0 D6)
 *   - A target reassignment (an Executive's) goes to the direct manager when that is a Sales Manager, otherwise
 *     to the nearest Sales Head, then the root. (BRD 3.5.12 "Reviewer routing")
 * The reporting line is read with a Super Admin client. Eligibility (an inactive manager is skipped) is not
 * modelled: the test users are active.
 */
import { expect, type ApiClient } from '../../../src/runner/fixtures';

const ME = '/api/v1/identity/me';
const USER = '/api/v1/users/{userId}';

export interface Manager {
  userId: string;
  positionCode: string | null;
}

/** The logged-in user's id. */
export async function userIdOf(api: ApiClient): Promise<string> {
  const res = await api.get(ME);
  await expect(res).toHaveStatus(200);
  return (await res.json()).data.userId;
}

/** The user's managers, nearest first, up to the top of the line. */
export async function reportingLine(admin: ApiClient, userId: string): Promise<Manager[]> {
  const line: Manager[] = [];
  for (let id = userId; line.length < 10; ) {
    const res = await admin.get(USER, { pathParams: { userId: id } });
    await expect(res).toHaveStatus(200);
    const manager = (await res.json()).data.reportingManager;
    if (!manager?.userId || line.some((m) => m.userId === manager.userId)) break;
    line.push({ userId: manager.userId, positionCode: manager.positionCode ?? null });
    id = manager.userId;
  }
  return line;
}

/** The reviewer of a prospect submitted by `makerUserId`: the nearest Sales Head, or null (the Super Admin). */
export async function prospectReviewer(admin: ApiClient, makerUserId: string): Promise<string | null> {
  return (await reportingLine(admin, makerUserId)).find((m) => m.positionCode === 'SALES_HEAD')?.userId ?? null;
}

/** The reviewer of a target reassignment asked by `makerUserId`: a Sales Manager directly above, else as a prospect. */
export async function reassignmentReviewer(admin: ApiClient, makerUserId: string): Promise<string | null> {
  const line = await reportingLine(admin, makerUserId);
  if (line[0]?.positionCode === 'SALES_MANAGER') return line[0].userId;
  return line.find((m) => m.positionCode === 'SALES_HEAD')?.userId ?? null;
}

/**
 * The role (profile `roles.list` key) whose test user is `userId`; null means the Super Admin at the root.
 * Fails when the reviewer is none of the configured test users: the environment's reporting line does not match.
 */
export async function roleOf(as: (role: string) => ApiClient, userId: string | null, roles = ['sales-manager', 'sales-head', 'super-admin']): Promise<string> {
  if (userId === null) return 'super-admin';
  for (const role of roles) if ((await userIdOf(as(role))) === userId) return role;
  expect(userId, `the reviewer ${userId} is not one of the test users (${roles.join(', ')}): check their reporting lines`).toBe('a configured test user');
  return '';
}
