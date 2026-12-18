/**
 * Roles: list, read, create, update, activate, deactivate and the configuration summary.
 * Sources: BRD 3.5.2.1 to 3.5.2.6, 3.5.2.12; flows 2.8.11, 2.8.17.
 * Runs as: SuperAdmin (writes need PLATFORM-scoped permissions and step-up MFA).
 *
 * Roles cannot be deleted: every role created here is deactivated at the end and holds no permission.
 * The BRD allows 20 writes per user, route and minute, so tests share one role per run of the file where they
 * can: each test reads the role's current ETag and sets the state it needs.
 * Not tested: deactivating SUPER_ADMIN (409 / 2019). If the safeguard failed, the environment would be locked out.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const ROLES = '/api/v1/authorization/roles';
const ROLE = '/api/v1/authorization/roles/{roleId}';
const ACTIVATE = '/api/v1/authorization/roles/{roleId}/activate';
const DEACTIVATE = '/api/v1/authorization/roles/{roleId}/deactivate';
const SUMMARY = '/api/v1/authorization/roles/{roleId}/configuration';
/** A well-formed strong ETag that no role has. */
const SOME_ETAG = '"AAAAAAAAAAE="';

const validBody = () => ({
  roleCode: `QA_${random.string(10).toUpperCase()}`,
  roleName: `QA ${random.string(8)}`,
  description: 'Created by an automated API test',
  roleCategory: 'INTERNAL',
});

/** Roles created by this file; deactivated in afterAll. */
const created = new Set<string>();
let shared = { roleId: '', roleCode: '' };

async function create(api: ApiClient, data: unknown, idempotencyKey: string = random.uuid()) {
  const res = await api.post(ROLES, { data, headers: { 'Idempotency-Key': idempotencyKey } });
  if (res.status() === 201) created.add((await res.json()).data.roleId);
  return res;
}

/** The role as it is now, with its ETag. */
async function current(api: ApiClient, roleId: string) {
  const res = await api.get(ROLE, { pathParams: { roleId } });
  await expect(res).toHaveStatus(200);
  return { role: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}

async function setStatus(api: ApiClient, roleId: string, status: 'ACTIVE' | 'INACTIVE') {
  const { etag } = await current(api, roleId);
  const opts = { pathParams: { roleId }, headers: { 'If-Match': etag } };
  const res = status === 'ACTIVE' ? await api.post(ACTIVATE, opts) : await api.post(DEACTIVATE, opts);
  await expect(res).toHaveStatus(200);
  return { role: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}

async function systemRole(api: ApiClient, roleCode: string) {
  const res = await api.get(ROLES, { params: { search: roleCode, roleOrigin: 'SYSTEM' } });
  await expect(res).toHaveStatus(200);
  const role = (await res.json()).data.find((r: { roleCode: string }) => r.roleCode === roleCode);
  expect(role, `${roleCode} must be an active system role`).toBeDefined();
  return role;
}

// In order, in one worker: one beforeAll, and no burst over the BRD's 20 writes per user, route and minute.
test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ api }) => {
  const body = validBody();
  const res = await create(api, body);
  await expect(res).toHaveStatus(201);
  shared = { roleId: (await res.json()).data.roleId, roleCode: body.roleCode };
});

test.afterAll(async ({ api }) => {
  for (const roleId of created) {
    const read = await api.get(ROLE, { pathParams: { roleId } });
    await api.post(DEACTIVATE, { pathParams: { roleId }, headers: { 'If-Match': read.headers()['etag'] ?? '' } });
  }
  created.clear();
});

test.describe('GET /api/v1/authorization/roles', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-032 the catalogue lists ACTIVE roles, and SUPER_ADMIN is the only protected system role', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.2.1', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(ROLES, { params: { roleOrigin: 'SYSTEM', limit: 100 } });
    await expect(res).toHaveStatus(200);
    const { data, meta } = await res.json();
    expect(meta).toMatchObject({ page: 1, limit: 100 });
    expect(data.map((r: { roleCode: string }) => r.roleCode)).toEqual(expect.arrayContaining(['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'SALES_EXECUTIVE']));
    for (const role of data) {
      expect(role).toMatchObject({ roleOrigin: 'SYSTEM', status: 'ACTIVE' });
      expect(role.isProtected).toBe(role.roleCode === 'SUPER_ADMIN');
    }
  });

  test('AUTHORIZATION-API-033 search, origin, category and status filters are combined', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.1') }, async ({ api }) => {
    const { role } = await current(api, shared.roleId);
    const match = await api.get(ROLES, { params: { search: shared.roleCode, roleOrigin: 'CUSTOM', roleCategory: 'INTERNAL', status: role.status } });
    await expect(match).toHaveStatus(200);
    const found = await match.json();
    expect(found.data.map((r: { roleId: string }) => r.roleId)).toEqual([shared.roleId]);
    expect(found.meta.total).toBe(1);

    const none = await api.get(ROLES, { params: { search: shared.roleCode, roleOrigin: 'SYSTEM' } });
    await expect(none).toHaveStatus(200);
    expect(await none.json()).toMatchObject({ data: [], meta: { total: 0 } });
  });

  test('AUTHORIZATION-API-034 an unknown query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.1', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(ROLES, { params: { tenantId: random.uuid() } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-035 an unsupported sort is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.1') }, async ({ api }) => {
    const res = await api.get(ROLES, { params: { sort: 'roleName' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-036 listing roles without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.1') }, async ({ api }) => {
    const res = await api.get(ROLES, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/roles/{roleId}', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-037 a role is returned with an ETag equal to its quoted row version', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.2.2') }, async ({ api }) => {
    const res = await api.get(ROLE, { pathParams: { roleId: shared.roleId } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ roleId: shared.roleId, roleCode: shared.roleCode, roleOrigin: 'CUSTOM', isProtected: false });
    expect(res.headers()['etag']).toBe(`"${data.rowVersion}"`);
    expect(res.headers()['cache-control']).toContain('no-store');
  });

  test('AUTHORIZATION-API-038 an inactive role is still readable', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.2', 'BRD 2.8.11') }, async ({ api }) => {
    await setStatus(api, shared.roleId, 'INACTIVE');
    const { role } = await current(api, shared.roleId);
    expect(role).toMatchObject({ roleId: shared.roleId, status: 'INACTIVE' });
  });

  test('AUTHORIZATION-API-039 an unknown role is not found (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.2', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(ROLE, { pathParams: { roleId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-040 a role id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.2') }, async ({ api }) => {
    const res = await api.get(ROLE, { pathParams: { roleId: 'not-a-uuid' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-041 reading a role without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.2') }, async ({ api }) => {
    const res = await api.get(ROLE, { auth: 'none', pathParams: { roleId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/roles', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-042 a Super Admin creates an ACTIVE, unprotected custom role that grants nothing yet', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.3', 'BRD 2.8.17') }, async ({ api }) => {
    const body = validBody();
    const res = await create(api, body);
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ ...body, roleOrigin: 'CUSTOM', status: 'ACTIVE', isProtected: false, permissionVersion: 1 });
    expect(res.headers()['location']).toContain(`/api/v1/authorization/roles/${data.roleId}`);
    expect(res.headers()['etag']).toBe(`"${data.rowVersion}"`);

    const permissions = await api.get('/api/v1/authorization/roles/{roleId}/permissions', { pathParams: { roleId: data.roleId } });
    await expect(permissions).toHaveStatus(200);
    expect((await permissions.json()).data).toEqual([]);
  });

  test('AUTHORIZATION-API-043 resending the same body with the same key returns the original role', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.3', 'BRD 2.8.17') }, async ({ api }) => {
    const body = validBody();
    const key = random.uuid();
    const first = await create(api, body, key);
    await expect(first).toHaveStatus(201);
    const replay = await create(api, body, key);
    await expect(replay).toHaveStatus(201);
    expect((await replay.json()).data).toEqual((await first.json()).data);
    expect(first.headers()['etag']).toBeTruthy();
    expect(replay.headers()['etag']).toBe(first.headers()['etag']);
  });

  test('AUTHORIZATION-API-044 a lower-case role code is refused, not converted (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.3', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await create(api, { ...validBody(), roleCode: `qa_${random.string(8).toLowerCase()}` });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-045 a missing role category is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.3') }, async ({ api }) => {
    const { roleCode, roleName } = validBody();
    const res = await create(api, { roleCode, roleName });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-046 a role name longer than 150 characters is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.3') }, async ({ api }) => {
    const res = await create(api, { ...validBody(), roleName: `QA ${random.string(148)}` });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-047 a client cannot ask for a protected role (400 / 0001)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.3') }, async ({ api }) => {
    const res = await create(api, { ...validBody(), isProtected: true });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-048 creating a role without an Idempotency-Key is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.3', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.post(ROLES, { data: validBody() });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-049 a malformed Idempotency-Key is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.3') }, async ({ api }) => {
    const res = await create(api, validBody(), 'not a valid key!');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-050 a code another role already has is refused (409 / 2003)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.3', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await create(api, { ...validBody(), roleCode: shared.roleCode });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2003');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-051 reusing an Idempotency-Key for a different role is refused (409 / 2023)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.3', 'BRD 2.8.17') }, async ({ api }) => {
    const key = random.uuid();
    const first = await create(api, validBody(), key);
    await expect(first).toHaveStatus(201);
    const res = await create(api, validBody(), key);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2023');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-052 creating a role without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.3') }, async ({ api }) => {
    const res = await api.post(ROLES, { auth: 'none', data: validBody(), headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/authorization/roles/{roleId}', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-053 renaming a custom role changes its ETag but not its permission version', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.4', 'BRD 2.8.17') }, async ({ api }) => {
    const before = await current(api, shared.roleId);
    const roleName = `QA ${random.string(8)} renamed`;
    const res = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': before.etag }, data: { roleName } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ roleName, roleCode: shared.roleCode, description: before.role.description, permissionVersion: before.role.permissionVersion });
    expect(res.headers()['etag']).toBe(`"${data.rowVersion}"`);
    expect(res.headers()['etag']).not.toBe(before.etag);
  });

  test('AUTHORIZATION-API-054 a null description clears it', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.4', 'BRD 2.8.17') }, async ({ api }) => {
    const { etag } = await current(api, shared.roleId);
    const set = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': etag }, data: { description: `QA ${random.string(8)}` } });
    await expect(set).toHaveStatus(200);
    const res = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': set.headers()['etag'] ?? '' }, data: { description: null } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data.description).toBeNull();
  });

  test('AUTHORIZATION-API-055 sending the values the role already has changes nothing', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.4') }, async ({ api }) => {
    const before = await current(api, shared.roleId);
    const res = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': before.etag }, data: { roleName: before.role.roleName } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual(before.role);
    expect(res.headers()['etag']).toBe(before.etag);
  });

  test('AUTHORIZATION-API-056 an update with neither name nor description is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.4', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': SOME_ETAG }, data: {} });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-057 the role code cannot be changed (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.4') }, async ({ api }) => {
    const res = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': SOME_ETAG }, data: { roleCode: `QA_${random.string(8).toUpperCase()}` } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-058 a weak ETag in If-Match is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.4', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': `W/${SOME_ETAG}` }, data: { roleName: `QA ${random.string(8)}` } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-059 updating a role without If-Match is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.4', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, data: { roleName: `QA ${random.string(8)}` } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-060 updating with the ETag from before another change is refused (412 / 2014)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.4', 'BRD 2.8.17') }, async ({ api }) => {
    const { etag } = await current(api, shared.roleId);
    const first = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': etag }, data: { roleName: `QA ${random.string(8)}` } });
    await expect(first).toHaveStatus(200);
    const res = await api.patch(ROLE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': etag }, data: { roleName: `QA ${random.string(8)}` } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-061 a system role cannot be renamed (409 / 2004)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.4', 'BRD 2.8.17') }, async ({ api }) => {
    // Sends the role's own name, so nothing could change even if the rule failed.
    const role = await systemRole(api, 'PLATFORM_SUPPORT');
    const res = await api.patch(ROLE, { pathParams: { roleId: role.roleId }, headers: { 'If-Match': `"${role.rowVersion}"` }, data: { roleName: role.roleName } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2004');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-062 updating an unknown role is refused (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.4') }, async ({ api }) => {
    const res = await api.patch(ROLE, { pathParams: { roleId: random.uuid() }, headers: { 'If-Match': SOME_ETAG }, data: { roleName: `QA ${random.string(8)}` } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-063 updating a role without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.4') }, async ({ api }) => {
    const res = await api.patch(ROLE, { auth: 'none', pathParams: { roleId: random.uuid() }, headers: { 'If-Match': SOME_ETAG }, data: { roleName: `QA ${random.string(8)}` } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/roles/{roleId}/deactivate', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-064 deactivating a role makes it INACTIVE and advances its permission version once', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.6', 'BRD 2.8.17') }, async ({ api }) => {
    const before = await setStatus(api, shared.roleId, 'ACTIVE');
    const res = await api.post(DEACTIVATE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': before.etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ roleId: shared.roleId, status: 'INACTIVE', permissionVersion: before.role.permissionVersion + 1 });
    expect(res.headers()['etag']).not.toBe(before.etag);
  });

  test('AUTHORIZATION-API-065 deactivating an inactive role changes nothing', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.6') }, async ({ api }) => {
    const before = await setStatus(api, shared.roleId, 'INACTIVE');
    const res = await api.post(DEACTIVATE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': before.etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual(before.role);
    expect(res.headers()['etag']).toBe(before.etag);
  });

  test('AUTHORIZATION-API-066 deactivate takes no body (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.6', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': SOME_ETAG }, data: { reason: 'QA' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-067 deactivating a role without If-Match is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.6', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: { roleId: shared.roleId } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-068 deactivating a role with an ETag it does not have is refused (412 / 2014)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.6', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': SOME_ETAG } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-069 deactivating an unknown role is refused (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.6') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { pathParams: { roleId: random.uuid() }, headers: { 'If-Match': SOME_ETAG } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-070 deactivating a role without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.6') }, async ({ api }) => {
    const res = await api.post(DEACTIVATE, { auth: 'none', pathParams: { roleId: random.uuid() }, headers: { 'If-Match': SOME_ETAG } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/roles/{roleId}/activate', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-071 activating an inactive role makes it ACTIVE and advances its permission version once', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.5', 'BRD 2.8.17') }, async ({ api }) => {
    const before = await setStatus(api, shared.roleId, 'INACTIVE');
    const res = await api.post(ACTIVATE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': before.etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ roleId: shared.roleId, status: 'ACTIVE', permissionVersion: before.role.permissionVersion + 1 });
    expect(res.headers()['etag']).not.toBe(before.etag);
  });

  test('AUTHORIZATION-API-072 activating an active role changes nothing', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.5') }, async ({ api }) => {
    const before = await setStatus(api, shared.roleId, 'ACTIVE');
    const res = await api.post(ACTIVATE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': before.etag } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual(before.role);
    expect(res.headers()['etag']).toBe(before.etag);
  });

  test('AUTHORIZATION-API-073 the protected SUPER_ADMIN role cannot be activated through the API (409 / 2019)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.5') }, async ({ api }) => {
    // It is already ACTIVE, so nothing could change even if the rule failed.
    const role = await systemRole(api, 'SUPER_ADMIN');
    const res = await api.post(ACTIVATE, { pathParams: { roleId: role.roleId }, headers: { 'If-Match': `"${role.rowVersion}"` } });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2019');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-074 activating a role without If-Match is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.5') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { pathParams: { roleId: shared.roleId } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-075 activating a role with an ETag it does not have is refused (412 / 2014)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.5') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { pathParams: { roleId: shared.roleId }, headers: { 'If-Match': SOME_ETAG } });
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-076 activating an unknown role is refused (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.5') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { pathParams: { roleId: random.uuid() }, headers: { 'If-Match': SOME_ETAG } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-077 activating a role without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.5') }, async ({ api }) => {
    const res = await api.post(ACTIVATE, { auth: 'none', pathParams: { roleId: random.uuid() }, headers: { 'If-Match': SOME_ETAG } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/roles/{roleId}/configuration', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-078 the summary of a role nobody holds has zero counts and links to its lists', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.12', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { pathParams: { roleId: shared.roleId } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.role).toMatchObject({ roleId: shared.roleId, roleCode: shared.roleCode });
    expect(data).toMatchObject({ activePermissionCount: 0, activeRuleCount: 0, activeAssignmentCount: 0, effectiveUserCount: 0 });
    expect(data.permissionsUrl).toContain(`/authorization/roles/${shared.roleId}/permissions`);
    expect(data.usersUrl).toContain(`/authorization/roles/${shared.roleId}/users`);
    expect(data.rulesUrl).toContain(`assignerRoleId=${shared.roleId}`);
  });

  test('AUTHORIZATION-API-079 the summary of an unknown role is not found (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.12') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { pathParams: { roleId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-080 the summary takes no query parameter (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.12') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { pathParams: { roleId: shared.roleId }, params: { page: 1 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-081 reading a role summary without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.12') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { auth: 'none', pathParams: { roleId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
