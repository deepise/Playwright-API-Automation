/**
 * Role assignments and their scopes: list, read, assign, revoke, add and revoke a scope, users of a role.
 * Sources: BRD 3.5.2.13 to 3.5.2.16, 3.5.2.18 to 3.5.2.21; flows 2.8.14, 2.8.15, 2.8.18.
 * Runs as: SuperAdmin.
 *
 * Assigning needs an ACTIVE user, which a test cannot create (an invitation must be accepted by mail),
 * so the assignments are made to the logged-in Super Admin. They are harmless: the role is created
 * here and holds no permission. One role and one delegation rule per run of the file. Each test uses its own
 * future validity window, so assignments of one role never overlap. Every assignment is revoked.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const USER_ASSIGNMENTS = '/api/v1/authorization/users/{userId}/role-assignments';
const ASSIGNMENT = '/api/v1/authorization/role-assignments/{assignmentId}';
const REVOKE = '/api/v1/authorization/role-assignments/{assignmentId}/revoke';
const SCOPES = '/api/v1/authorization/role-assignments/{assignmentId}/scopes';
const REVOKE_SCOPE = '/api/v1/authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke';
const ROLE_USERS = '/api/v1/authorization/roles/{roleId}/users';
const ROLES = '/api/v1/authorization/roles';
const RULES = '/api/v1/authorization/role-assignment-rules';
const SOME_ETAG = '"AAAAAAAAAAE="';
const HOUR = 3_600_000;

let userId = '';
let roleId = '';
let ruleId = '';
const assignments = new Set<string>();
let slot = 0;
/** An assignment for tests that only read it or are refused; no test changes it. */
let shared: Awaited<ReturnType<typeof newAssignment>>;

/** A one-hour window in the future that no other test of this file uses. */
const nextWindow = () => {
  const start = Math.ceil(Date.now() / HOUR) * HOUR + (48 + slot++ * 2) * HOUR;
  return { validFrom: new Date(start).toISOString(), validUntil: new Date(start + HOUR).toISOString() };
};

async function assign(api: ApiClient, data: object, idempotencyKey: string = random.uuid(), user = userId) {
  const res = await api.post(USER_ASSIGNMENTS, { pathParams: { userId: user }, headers: { 'Idempotency-Key': idempotencyKey }, data });
  if (res.status() === 201) assignments.add((await res.json()).data.assignment.assignmentId);
  return res;
}

/** A new ACTIVE assignment with one PLATFORM scope. */
async function newAssignment(api: ApiClient) {
  const res = await assign(api, { roleId, scopes: [{ scopeType: 'PLATFORM' }], ...nextWindow() });
  await expect(res).toHaveStatus(201);
  const { data } = await res.json();
  return { assignment: data.assignment, scope: data.scopes[0], etag: res.headers()['etag'] ?? '' };
}

async function current(api: ApiClient, assignmentId: string) {
  const res = await api.get(ASSIGNMENT, { pathParams: { assignmentId } });
  await expect(res).toHaveStatus(200);
  return { assignment: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}

const revoke = (api: ApiClient, assignmentId: string, ifMatch: string, reason = 'ADMIN_REMOVED') =>
  api.post(REVOKE, { pathParams: { assignmentId }, headers: { 'If-Match': ifMatch }, data: { reason } });
const addScope = (api: ApiClient, assignmentId: string, ifMatch: string, scope: unknown, key: string = random.uuid()) =>
  api.post(SCOPES, { pathParams: { assignmentId }, headers: { 'If-Match': ifMatch, 'Idempotency-Key': key }, data: { scope } });
const revokeScope = (api: ApiClient, assignmentId: string, scopeId: string, ifMatch: string, reason = 'ADMIN_REMOVED') =>
  api.post(REVOKE_SCOPE, { pathParams: { assignmentId, scopeId }, headers: { 'If-Match': ifMatch }, data: { reason } });

// In order, in one worker: one beforeAll, and no burst over the BRD's 20 writes per user, route and minute.
test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ api }) => {
  const me = await api.get('/api/v1/authorization/me/capabilities', { params: { limit: 1 } });
  await expect(me).toHaveStatus(200);
  userId = (await me.json()).data.userId;

  const role = await api.post(ROLES, {
    headers: { 'Idempotency-Key': random.uuid() },
    data: { roleCode: `QA_${random.string(10).toUpperCase()}`, roleName: `QA ${random.string(8)}`, description: 'Created by an automated API test', roleCategory: 'INTERNAL' },
  });
  await expect(role).toHaveStatus(201);
  roleId = (await role.json()).data.roleId;

  const superAdmin = await api.get(ROLES, { params: { search: 'SUPER_ADMIN', roleOrigin: 'SYSTEM' } });
  await expect(superAdmin).toHaveStatus(200);
  const assignerRoleId = (await superAdmin.json()).data.find((r: { roleCode: string }) => r.roleCode === 'SUPER_ADMIN').roleId;
  const rule = await api.post(RULES, { headers: { 'Idempotency-Key': random.uuid() }, data: { assignerRoleId, targetRoleId: roleId, scopeRule: 'ANY_SCOPE' } });
  await expect(rule).toHaveStatus(201);
  ruleId = (await rule.json()).data.ruleId;
  shared = await newAssignment(api);
});

test.afterAll(async ({ api }) => {
  for (const id of assignments) {
    const { assignment, etag } = await current(api, id);
    if (assignment.status === 'ACTIVE') await revoke(api, id, etag);
  }
  assignments.clear();
  if (ruleId) {
    const rule = await api.get('/api/v1/authorization/role-assignment-rules/{ruleId}', { pathParams: { ruleId } });
    await api.post('/api/v1/authorization/role-assignment-rules/{ruleId}/revoke', { pathParams: { ruleId }, headers: { 'If-Match': rule.headers()['etag'] ?? '' }, data: { reason: 'ADMIN_REMOVED' } });
  }
  if (roleId) {
    const role = await api.get('/api/v1/authorization/roles/{roleId}', { pathParams: { roleId } });
    await api.post('/api/v1/authorization/roles/{roleId}/deactivate', { pathParams: { roleId }, headers: { 'If-Match': role.headers()['etag'] ?? '' } });
  }
});

test.describe('POST /api/v1/authorization/users/{userId}/role-assignments', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-140 a role covered by a delegation rule is assigned to a user as ACTIVE', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.15', 'BRD 2.8.14') }, async ({ api }) => {
    const validity = nextWindow();
    const res = await assign(api, { roleId, scopes: [{ scopeType: 'PLATFORM' }], ...validity });
    await expect(res).toHaveStatus(201);
    const { assignment, scopes } = (await res.json()).data;
    expect(assignment).toMatchObject({ userId, roleId, status: 'ACTIVE', sourceType: 'ADMIN_ASSIGNMENT', revokedAt: null });
    expect(Date.parse(assignment.validFrom)).toBe(Date.parse(validity.validFrom));
    expect(Date.parse(assignment.validUntil)).toBe(Date.parse(validity.validUntil));
    expect(scopes).toHaveLength(1);
    expect(scopes[0]).toMatchObject({ assignmentId: assignment.assignmentId, scopeType: 'PLATFORM', tenantId: null, regionId: null, branchId: null, status: 'ACTIVE' });
    expect(res.headers()['location']).toContain(assignment.assignmentId);
    expect(res.headers()['etag']).toBe(`"${assignment.rowVersion}"`);
  });

  test('AUTHORIZATION-API-141 resending the same assignment with the same key returns the original', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.15', 'BRD 2.8.14') }, async ({ api }) => {
    const body = { roleId, scopes: [{ scopeType: 'PLATFORM' }], ...nextWindow() };
    const key = random.uuid();
    const first = await assign(api, body, key);
    await expect(first).toHaveStatus(201);
    const replay = await assign(api, body, key);
    await expect(replay).toHaveStatus(201);
    expect((await replay.json()).data).toEqual((await first.json()).data);
  });

  test('AUTHORIZATION-API-142 the same role and scope for an overlapping period is refused (409 / 2017)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.15', 'BRD 2.8.14') }, async ({ api }) => {
    const { validFrom, validUntil } = shared.assignment;
    const res = await assign(api, { roleId, scopes: [{ scopeType: 'PLATFORM' }], validFrom, validUntil });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2017');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-143 reusing an Idempotency-Key for a different assignment is refused (409 / 2023)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.15', 'BRD 2.8.14') }, async ({ api }) => {
    const key = random.uuid();
    const first = await assign(api, { roleId, scopes: [{ scopeType: 'PLATFORM' }], ...nextWindow() }, key);
    await expect(first).toHaveStatus(201);
    const res = await assign(api, { roleId, scopes: [{ scopeType: 'PLATFORM' }], ...nextWindow() }, key);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2023');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-144 a PLATFORM scope that names a tenant is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.15', 'BRD 2.8.14') }, async ({ api }) => {
    const res = await assign(api, { roleId, scopes: [{ scopeType: 'PLATFORM', tenantId: random.uuid() }], ...nextWindow() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-145 the same scope twice is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.15', 'BRD 2.8.14') }, async ({ api }) => {
    const res = await assign(api, { roleId, scopes: [{ scopeType: 'SELF' }, { scopeType: 'SELF' }], ...nextWindow() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-146 an assignment without scopes is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.15') }, async ({ api }) => {
    const res = await assign(api, { roleId, scopes: [] });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-147 a temporary delegation without an end date is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 2.8.14') }, async ({ api }) => {
    const res = await assign(api, { roleId, scopes: [{ scopeType: 'PLATFORM' }], sourceType: 'TEMPORARY_DELEGATION' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-148 a client cannot claim an INVITATION source (400 / 0001)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.15') }, async ({ api }) => {
    const res = await assign(api, { roleId, scopes: [{ scopeType: 'PLATFORM' }], ...nextWindow(), sourceType: 'INVITATION' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-149 assigning an unknown role is refused (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.15', 'BRD 2.8.14') }, async ({ api }) => {
    const res = await assign(api, { roleId: random.uuid(), scopes: [{ scopeType: 'PLATFORM' }], ...nextWindow() });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-150 assigning a role to an unknown user is refused (404 / 2026)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.15', 'BRD 2.8.14') }, async ({ api }) => {
    const res = await assign(api, { roleId, scopes: [{ scopeType: 'PLATFORM' }], ...nextWindow() }, random.uuid(), random.uuid());
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2026');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-151 assigning a role without an Idempotency-Key is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.15', 'BRD 2.8.14') }, async ({ api }) => {
    const res = await api.post(USER_ASSIGNMENTS, { pathParams: { userId }, data: { roleId, scopes: [{ scopeType: 'PLATFORM' }], ...nextWindow() } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-152 assigning a role without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.15') }, async ({ api }) => {
    const res = await api.post(USER_ASSIGNMENTS, { auth: 'none', pathParams: { userId: random.uuid() }, headers: { 'Idempotency-Key': random.uuid() }, data: { roleId: random.uuid(), scopes: [{ scopeType: 'PLATFORM' }] } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/users/{userId}/role-assignments', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-153 a user\'s ACTIVE assignments are listed and filtered by role', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.2.14', 'BRD 2.8.15') }, async ({ api }) => {
    const { assignment } = shared;
    const res = await api.get(USER_ASSIGNMENTS, { pathParams: { userId }, params: { roleId, limit: 100 } });
    await expect(res).toHaveStatus(200);
    const { data, meta } = await res.json();
    expect(data.map((a: { assignmentId: string }) => a.assignmentId)).toContain(assignment.assignmentId);
    for (const a of data) expect(a).toMatchObject({ userId, roleId, status: 'ACTIVE' });
    expect(meta.total).toBe(data.length);
  });

  test('AUTHORIZATION-API-154 a role filter that matches no role gives an empty page', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.14') }, async ({ api }) => {
    const res = await api.get(USER_ASSIGNMENTS, { pathParams: { userId }, params: { roleId: random.uuid() } });
    await expect(res).toHaveStatus(200);
    expect(await res.json()).toMatchObject({ data: [], meta: { total: 0 } });
  });

  test('AUTHORIZATION-API-155 the assignments of an unknown user are not found (404 / 2026)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.14', 'BRD 2.8.15') }, async ({ api }) => {
    const res = await api.get(USER_ASSIGNMENTS, { pathParams: { userId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2026');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-156 an unsupported assignment status is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.14') }, async ({ api }) => {
    const res = await api.get(USER_ASSIGNMENTS, { pathParams: { userId }, params: { status: 'ALL' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-157 listing a user\'s assignments without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.14') }, async ({ api }) => {
    const res = await api.get(USER_ASSIGNMENTS, { auth: 'none', pathParams: { userId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/role-assignments/{assignmentId}', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-158 an assignment is returned with its ETag', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.16', 'BRD 2.8.15') }, async ({ api }) => {
    const { assignment, etag } = await current(api, shared.assignment.assignmentId);
    expect(assignment).toEqual(shared.assignment);
    expect(etag).toBe(`"${assignment.rowVersion}"`);
  });

  test('AUTHORIZATION-API-159 an unknown assignment is not found (404 / 2011)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.16', 'BRD 2.8.15') }, async ({ api }) => {
    const res = await api.get(ASSIGNMENT, { pathParams: { assignmentId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2011');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-160 an assignment id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.16') }, async ({ api }) => {
    const res = await api.get(ASSIGNMENT, { pathParams: { assignmentId: 'not-a-uuid' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-161 reading an assignment without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.16') }, async ({ api }) => {
    const res = await api.get(ASSIGNMENT, { auth: 'none', pathParams: { assignmentId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/roles/{roleId}/users', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-162 the users of a role are listed per assignment, and a future one is not effective yet', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.13', 'BRD 2.8.11') }, async ({ api }) => {
    const { assignment, scope } = shared;
    const res = await api.get(ROLE_USERS, { pathParams: { roleId }, params: { limit: 100 } });
    await expect(res).toHaveStatus(200);
    const item = (await res.json()).data.find((i: { assignment: { assignmentId: string } }) => i.assignment.assignmentId === assignment.assignmentId);
    expect(item).toMatchObject({ user: { userId, status: 'ACTIVE' }, effective: false });
    expect(item.visibleScopes.map((s: { scopeId: string }) => s.scopeId)).toEqual([scope.scopeId]);
    expect(item.user.email).toBeUndefined();

    const effective = await api.get(ROLE_USERS, { pathParams: { roleId }, params: { effectiveOnly: 'true' } });
    await expect(effective).toHaveStatus(200);
    expect(await effective.json()).toMatchObject({ data: [], meta: { total: 0 } });
  });

  test('AUTHORIZATION-API-163 the users of an unknown role are not found (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.13') }, async ({ api }) => {
    const res = await api.get(ROLE_USERS, { pathParams: { roleId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-164 an effectiveOnly value other than true or false is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.13') }, async ({ api }) => {
    const res = await api.get(ROLE_USERS, { pathParams: { roleId }, params: { effectiveOnly: '1' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-165 listing the users of a role without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.13') }, async ({ api }) => {
    const res = await api.get(ROLE_USERS, { auth: 'none', pathParams: { roleId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/role-assignments/{assignmentId}/scopes', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-166 the scopes of an assignment are listed and filtered by type', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.19', 'BRD 2.8.15') }, async ({ api }) => {
    const { assignment, scope } = shared;
    const pathParams = { assignmentId: assignment.assignmentId };
    const res = await api.get(SCOPES, { pathParams });
    await expect(res).toHaveStatus(200);
    expect(await res.json()).toMatchObject({ data: [scope], meta: { page: 1, limit: 20, total: 1 } });

    const self = await api.get(SCOPES, { pathParams, params: { scopeType: 'SELF' } });
    await expect(self).toHaveStatus(200);
    expect((await self.json()).data).toEqual([]);
  });

  test('AUTHORIZATION-API-167 the scopes of an unknown assignment are not found (404 / 2011)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.19', 'BRD 2.8.15') }, async ({ api }) => {
    const res = await api.get(SCOPES, { pathParams: { assignmentId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2011');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-168 an unknown scope type is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.19') }, async ({ api }) => {
    const res = await api.get(SCOPES, { pathParams: { assignmentId: random.uuid() }, params: { scopeType: 'COUNTRY' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-169 listing scopes without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.19') }, async ({ api }) => {
    const res = await api.get(SCOPES, { auth: 'none', pathParams: { assignmentId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/role-assignments/{assignmentId}/scopes', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-170 adding a scope returns it with the assignment\'s new ETag', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.20', 'BRD 2.8.15') }, async ({ api }) => {
    const { assignment, etag } = await newAssignment(api);
    const res = await addScope(api, assignment.assignmentId, etag, { scopeType: 'SELF' });
    await expect(res).toHaveStatus(201);
    expect((await res.json()).data).toMatchObject({ assignmentId: assignment.assignmentId, scopeType: 'SELF', status: 'ACTIVE' });
    const parent = await current(api, assignment.assignmentId);
    expect(parent.etag).not.toBe(etag);
    expect(res.headers()['etag']).toBe(parent.etag);
  });

  test('AUTHORIZATION-API-171 a scope that is already active on the assignment is refused (409 / 2024)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.20', 'BRD 2.8.15') }, async ({ api }) => {
    const res = await addScope(api, shared.assignment.assignmentId, shared.etag, { scopeType: 'PLATFORM' });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2024');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-172 adding a scope with an ETag the assignment does not have is refused (412 / 2014)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.20', 'BRD 2.8.15') }, async ({ api }) => {
    const res = await addScope(api, shared.assignment.assignmentId, SOME_ETAG, { scopeType: 'SELF' });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-173 a scope cannot be added to a revoked assignment (409 / 2015)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.20', 'BRD 2.8.15') }, async ({ api }) => {
    const { assignment, etag } = await newAssignment(api);
    const revoked = await revoke(api, assignment.assignmentId, etag);
    await expect(revoked).toHaveStatus(200);
    const res = await addScope(api, assignment.assignmentId, revoked.headers()['etag'] ?? '', { scopeType: 'SELF' });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2015');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-174 adding a scope to an unknown assignment is refused (404 / 2011)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.20', 'BRD 2.8.15') }, async ({ api }) => {
    const res = await addScope(api, random.uuid(), SOME_ETAG, { scopeType: 'SELF' });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2011');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-175 a TENANT scope without a tenant is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.20', 'BRD 2.8.15') }, async ({ api }) => {
    const res = await addScope(api, random.uuid(), SOME_ETAG, { scopeType: 'TENANT' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-176 adding a scope without If-Match is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.20', 'BRD 2.8.15') }, async ({ api }) => {
    const res = await api.post(SCOPES, { pathParams: { assignmentId: random.uuid() }, headers: { 'Idempotency-Key': random.uuid() }, data: { scope: { scopeType: 'SELF' } } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-177 adding a scope without an Idempotency-Key is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.20', 'BRD 2.8.15') }, async ({ api }) => {
    const res = await api.post(SCOPES, { pathParams: { assignmentId: random.uuid() }, headers: { 'If-Match': SOME_ETAG }, data: { scope: { scopeType: 'SELF' } } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-178 adding a scope without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.20') }, async ({ api }) => {
    const res = await api.post(SCOPES, { auth: 'none', pathParams: { assignmentId: random.uuid() }, headers: { 'If-Match': SOME_ETAG, 'Idempotency-Key': random.uuid() }, data: { scope: { scopeType: 'SELF' } } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-179 revoking the last scope keeps the assignment ACTIVE and makes its ETag stale', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.21', 'BRD 2.8.18') }, async ({ api }) => {
    const { assignment, scope, etag } = await newAssignment(api);
    const res = await revokeScope(api, assignment.assignmentId, scope.scopeId, `"${scope.rowVersion}"`, 'RESPONSIBILITY_CHANGED');
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ scopeId: scope.scopeId, status: 'REVOKED', revokeReason: 'RESPONSIBILITY_CHANGED' });
    expect(res.headers()['etag']).toBe(`"${data.rowVersion}"`);
    const parent = await current(api, assignment.assignmentId);
    expect(parent.assignment.status).toBe('ACTIVE');
    expect(parent.etag).not.toBe(etag);
  });

  test('AUTHORIZATION-API-180 revoking a revoked scope again changes neither the scope nor the assignment', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.21', 'BRD 2.8.18') }, async ({ api }) => {
    const { assignment, scope } = await newAssignment(api);
    const first = await revokeScope(api, assignment.assignmentId, scope.scopeId, `"${scope.rowVersion}"`);
    await expect(first).toHaveStatus(200);
    const parent = await current(api, assignment.assignmentId);
    const res = await revokeScope(api, assignment.assignmentId, scope.scopeId, first.headers()['etag'] ?? '', 'SUPERSEDED');
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual((await first.json()).data);
    expect((await current(api, assignment.assignmentId)).etag).toBe(parent.etag);
  });

  test('AUTHORIZATION-API-181 the assignment\'s ETag is not accepted for its scope (412 / 2014)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.21', 'BRD 2.8.18') }, async ({ api }) => {
    const { assignment, scope, etag } = shared;
    expect(etag, 'assignment and scope have their own row versions').not.toBe(`"${scope.rowVersion}"`);
    const res = await revokeScope(api, assignment.assignmentId, scope.scopeId, etag);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-182 a scope the assignment does not have is not found (404 / 2012)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.21', 'BRD 2.8.18') }, async ({ api }) => {
    const res = await revokeScope(api, shared.assignment.assignmentId, random.uuid(), SOME_ETAG);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2012');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-183 revoking a scope of an unknown assignment is refused (404 / 2011)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.21') }, async ({ api }) => {
    const res = await revokeScope(api, random.uuid(), random.uuid(), SOME_ETAG);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2011');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-184 INVITATION_CANCELLED is not a reason a client may give for a scope (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.21', 'BRD 2.8.18') }, async ({ api }) => {
    const res = await revokeScope(api, random.uuid(), random.uuid(), SOME_ETAG, 'INVITATION_CANCELLED');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-185 revoking a scope without If-Match is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.21', 'BRD 2.8.18') }, async ({ api }) => {
    const { assignment, scope } = shared;
    const res = await api.post(REVOKE_SCOPE, { pathParams: { assignmentId: assignment.assignmentId, scopeId: scope.scopeId }, data: { reason: 'ADMIN_REMOVED' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-186 revoking a scope without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.21') }, async ({ api }) => {
    const res = await api.post(REVOKE_SCOPE, { auth: 'none', pathParams: { assignmentId: random.uuid(), scopeId: random.uuid() }, headers: { 'If-Match': SOME_ETAG }, data: { reason: 'ADMIN_REMOVED' } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/role-assignments/{assignmentId}/revoke', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-187 revoking an assignment ends its scopes with the matching reason', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.18', 'BRD 2.8.18') }, async ({ api }) => {
    const { assignment, scope, etag } = await newAssignment(api);
    const res = await revoke(api, assignment.assignmentId, etag, 'SCOPE_CHANGED');
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ assignmentId: assignment.assignmentId, status: 'REVOKED', revokeReason: 'SCOPE_CHANGED' });
    expect(Date.parse(data.revokedAt)).not.toBeNaN();
    expect(res.headers()['etag']).toBe(`"${data.rowVersion}"`);

    const scopes = await api.get(SCOPES, { pathParams: { assignmentId: assignment.assignmentId }, params: { status: 'REVOKED' } });
    await expect(scopes).toHaveStatus(200);
    // SCOPE_CHANGED on the assignment becomes SUPERSEDED on its scopes (2.8.18 "Rules to know").
    expect((await scopes.json()).data).toEqual([expect.objectContaining({ scopeId: scope.scopeId, status: 'REVOKED', revokeReason: 'SUPERSEDED' })]);
  });

  test('AUTHORIZATION-API-188 revoking a revoked assignment again keeps the original reason and time', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.18', 'BRD 2.8.18') }, async ({ api }) => {
    const { assignment, etag } = await newAssignment(api);
    const first = await revoke(api, assignment.assignmentId, etag, 'SECURITY_POLICY');
    await expect(first).toHaveStatus(200);
    const res = await revoke(api, assignment.assignmentId, first.headers()['etag'] ?? '');
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual((await first.json()).data);
  });

  test('AUTHORIZATION-API-189 repeating a revoke with the old ETag is refused (412 / 2014)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.18', 'BRD 2.8.18') }, async ({ api }) => {
    const { assignment, etag } = await newAssignment(api);
    const first = await revoke(api, assignment.assignmentId, etag);
    await expect(first).toHaveStatus(200);
    const res = await revoke(api, assignment.assignmentId, etag);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-190 INVITATION_CANCELLED is not a reason a client may give for an assignment (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.18', 'BRD 2.8.18') }, async ({ api }) => {
    const res = await revoke(api, random.uuid(), SOME_ETAG, 'INVITATION_CANCELLED');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-191 revoking an unknown assignment is refused (404 / 2011)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.18', 'BRD 2.8.18') }, async ({ api }) => {
    const res = await revoke(api, random.uuid(), SOME_ETAG);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2011');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-192 revoking an assignment without If-Match is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.18', 'BRD 2.8.18') }, async ({ api }) => {
    const { assignment } = shared;
    const res = await api.post(REVOKE, { pathParams: { assignmentId: assignment.assignmentId }, data: { reason: 'ADMIN_REMOVED' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-193 revoking an assignment without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.18') }, async ({ api }) => {
    const res = await api.post(REVOKE, { auth: 'none', pathParams: { assignmentId: random.uuid() }, headers: { 'If-Match': SOME_ETAG }, data: { reason: 'ADMIN_REMOVED' } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
