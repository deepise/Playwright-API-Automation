/**
 * Permissions of a role: list, grant one, revoke one, and the bulk update of the Capabilities screen.
 * Sources: BRD 3.5.2.9, 3.5.2.10, 3.5.2.11, 3.5.2.29; flows 2.8.17, 2.8.21.
 * Runs as: SuperAdmin. Only roles created here are changed; nobody holds them, and they end INACTIVE
 * without permissions. Tests share one role per run of the file (20 writes per user, route and minute).
 * Not tested: revoking an anti-lockout permission from SUPER_ADMIN (409 / 2019). If the safeguard
 * failed, the environment would be locked out.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const ROLE = '/api/v1/authorization/roles/{roleId}';
const ROLE_PERMISSIONS = '/api/v1/authorization/roles/{roleId}/permissions';
const ROLE_PERMISSION = '/api/v1/authorization/roles/{roleId}/permissions/{permissionId}';
const BULK = '/api/v1/authorization/role-permissions';
const SOME_ETAG = '"AAAAAAAAAAE="';

let roleId = '';
/** Two ordinary read permissions (not part of the anti-lockout set). */
let permA = '';
let permB = '';

async function setRoleStatus(api: ApiClient, status: 'activate' | 'deactivate') {
  const headers = { 'If-Match': await etag(api) };
  const res =
    status === 'activate'
      ? await api.post('/api/v1/authorization/roles/{roleId}/activate', { pathParams: { roleId }, headers })
      : await api.post('/api/v1/authorization/roles/{roleId}/deactivate', { pathParams: { roleId }, headers });
  await expect(res).toHaveStatus(200);
}

async function role(api: ApiClient) {
  const res = await api.get(ROLE, { pathParams: { roleId } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}

const etag = async (api: ApiClient) => `"${(await role(api)).rowVersion}"`;

const grant = (api: ApiClient, permissionId: string, ifMatch: string) => api.post(ROLE_PERMISSIONS, { pathParams: { roleId }, headers: { 'If-Match': ifMatch }, data: { permissionId } });
const revoke = (api: ApiClient, permissionId: string, ifMatch: string) => api.delete(ROLE_PERMISSION, { pathParams: { roleId, permissionId }, headers: { 'If-Match': ifMatch } });
const bulk = (api: ApiClient, roles: unknown) => api.patch(BULK, { data: { roles } });

/** Put the shared role's mapping in the state a test needs; returns the ETag after it. */
async function mapping(api: ApiClient, permissionId: string, granted: boolean): Promise<string> {
  const res = granted ? await grant(api, permissionId, await etag(api)) : await revoke(api, permissionId, await etag(api));
  await expect(res).toHaveStatus(200);
  return res.headers()['etag'] ?? '';
}

async function mappedIds(api: ApiClient, status: 'ACTIVE' | 'REVOKED'): Promise<string[]> {
  const res = await api.get(ROLE_PERMISSIONS, { pathParams: { roleId }, params: { status } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data.map((m: { permission: { permissionId: string } }) => m.permission.permissionId);
}

// In order, in one worker: one beforeAll, and no burst over the BRD's 20 writes per user, route and minute.
test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ api }) => {
  const created = await api.post('/api/v1/authorization/roles', {
    headers: { 'Idempotency-Key': random.uuid() },
    data: { roleCode: `QA_${random.string(10).toUpperCase()}`, roleName: `QA ${random.string(8)}`, description: 'Created by an automated API test', roleCategory: 'INTERNAL' },
  });
  await expect(created).toHaveStatus(201);
  roleId = (await created.json()).data.roleId;

  const list = await api.get('/api/v1/authorization/permissions', { params: { search: 'READ', limit: 100 } });
  await expect(list).toHaveStatus(200);
  const ordinary = (await list.json()).data.filter((p: { permissionCode: string }) => !p.permissionCode.startsWith('AUTHORIZATION.'));
  expect(ordinary.length, 'the catalogue must have two read permissions outside AUTHORIZATION').toBeGreaterThanOrEqual(2);
  [permA, permB] = ordinary.map((p: { permissionId: string }) => p.permissionId);
});

test.afterAll(async ({ api }) => {
  if (!roleId) return;
  for (const id of await mappedIds(api, 'ACTIVE')) await revoke(api, id, await etag(api));
  await setRoleStatus(api, 'deactivate');
});

test.describe('GET /api/v1/authorization/roles/{roleId}/permissions', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-082 the ACTIVE and REVOKED lists show a mapping only in its current state', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.9', 'BRD 2.8.11') }, async ({ api }) => {
    await mapping(api, permA, true);
    expect(await mappedIds(api, 'ACTIVE')).toContain(permA);
    expect(await mappedIds(api, 'REVOKED')).not.toContain(permA);

    await mapping(api, permA, false);
    expect(await mappedIds(api, 'ACTIVE')).not.toContain(permA);
    expect(await mappedIds(api, 'REVOKED')).toContain(permA);
  });

  test('AUTHORIZATION-API-083 the permissions of an unknown role are not found (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.9') }, async ({ api }) => {
    const res = await api.get(ROLE_PERMISSIONS, { pathParams: { roleId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-084 an unsupported status filter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.9') }, async ({ api }) => {
    const res = await api.get(ROLE_PERMISSIONS, { pathParams: { roleId }, params: { status: 'INACTIVE' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-085 listing a role\'s permissions without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.9') }, async ({ api }) => {
    const res = await api.get(ROLE_PERMISSIONS, { auth: 'none', pathParams: { roleId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/roles/{roleId}/permissions', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-086 granting a permission maps it and advances the role\'s version once', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.10', 'BRD 2.8.17') }, async ({ api }) => {
    await mapping(api, permA, false);
    const before = await role(api);
    const res = await grant(api, permA, `"${before.rowVersion}"`);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ permissionId: permA, status: 'ACTIVE', changed: true, permissionVersion: before.permissionVersion + 1 });
    expect(data.rolePermissionId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(res.headers()['etag']).toBe(`"${data.roleRowVersion}"`);
    expect(data.roleRowVersion).not.toBe(before.rowVersion);
  });

  test('AUTHORIZATION-API-087 granting a permission the role already has changes nothing', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.10', 'BRD 2.8.17') }, async ({ api }) => {
    const ifMatch = await mapping(api, permA, true);
    const before = await role(api);
    const res = await grant(api, permA, ifMatch);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ changed: false, status: 'ACTIVE', permissionVersion: before.permissionVersion });
    expect(res.headers()['etag']).toBe(ifMatch);
  });

  test('AUTHORIZATION-API-088 an unknown permission cannot be granted (422 / 2006)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.10', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await grant(api, random.uuid(), await etag(api));
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('2006');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-089 a permission cannot be granted to an inactive role (409 / 2015)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.10', 'BRD 2.8.17') }, async ({ api }) => {
    await setRoleStatus(api, 'deactivate');
    try {
      const res = await grant(api, permA, await etag(api));
      await expect(res).toHaveStatus(409);
      await expect(res).toHaveAppCode('2015');
      await expect(res).toNotLeak();
    } finally {
      await setRoleStatus(api, 'activate');
    }
  });

  test('AUTHORIZATION-API-090 granting without a permission id is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.10') }, async ({ api }) => {
    const res = await api.post(ROLE_PERMISSIONS, { pathParams: { roleId }, headers: { 'If-Match': SOME_ETAG }, data: {} });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-091 granting without If-Match is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.10', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.post(ROLE_PERMISSIONS, { pathParams: { roleId }, data: { permissionId: permA } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-092 granting with an ETag the role does not have is refused (412 / 2014)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.10', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await grant(api, permA, SOME_ETAG);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-093 granting to an unknown role is refused (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.10') }, async ({ api }) => {
    const res = await api.post(ROLE_PERMISSIONS, { pathParams: { roleId: random.uuid() }, headers: { 'If-Match': SOME_ETAG }, data: { permissionId: permA } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-094 granting a permission without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.10') }, async ({ api }) => {
    const res = await api.post(ROLE_PERMISSIONS, { auth: 'none', pathParams: { roleId: random.uuid() }, headers: { 'If-Match': SOME_ETAG }, data: { permissionId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('DELETE /api/v1/authorization/roles/{roleId}/permissions/{permissionId}', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-095 revoking a permission keeps the mapping as REVOKED and advances the role\'s version once', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.11', 'BRD 2.8.17') }, async ({ api }) => {
    await mapping(api, permA, true);
    const before = await role(api);
    const res = await revoke(api, permA, `"${before.rowVersion}"`);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ permissionId: permA, status: 'REVOKED', changed: true, permissionVersion: before.permissionVersion + 1 });
    expect(data.rolePermissionId).toBeTruthy();
    expect(res.headers()['etag']).toBe(`"${data.roleRowVersion}"`);
  });

  test('AUTHORIZATION-API-096 revoking a permission that is already revoked changes nothing', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.11', 'BRD 2.8.17') }, async ({ api }) => {
    await mapping(api, permA, true);
    const ifMatch = await mapping(api, permA, false);
    const res = await revoke(api, permA, ifMatch);
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ changed: false, status: 'REVOKED' });
    expect(res.headers()['etag']).toBe(ifMatch);
  });

  test('AUTHORIZATION-API-097 repeating a revoke with the old ETag is refused (412 / 2014)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.11') }, async ({ api }) => {
    const ifMatch = await mapping(api, permA, true);
    const first = await revoke(api, permA, ifMatch);
    await expect(first).toHaveStatus(200);
    const res = await revoke(api, permA, ifMatch);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-098 an unknown permission cannot be revoked (422 / 2006)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.11', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await revoke(api, random.uuid(), await etag(api));
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('2006');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-099 revoke takes no body (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.11', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.delete(ROLE_PERMISSION, { pathParams: { roleId, permissionId: permA }, headers: { 'If-Match': SOME_ETAG }, data: { reason: 'QA' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-100 revoking without If-Match is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.11', 'BRD 2.8.17') }, async ({ api }) => {
    const res = await api.delete(ROLE_PERMISSION, { pathParams: { roleId, permissionId: permA } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-101 revoking from an unknown role is refused (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.11') }, async ({ api }) => {
    const res = await api.delete(ROLE_PERMISSION, { pathParams: { roleId: random.uuid(), permissionId: permA }, headers: { 'If-Match': SOME_ETAG } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-102 revoking a permission without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.11') }, async ({ api }) => {
    const res = await api.delete(ROLE_PERMISSION, { auth: 'none', pathParams: { roleId: random.uuid(), permissionId: random.uuid() }, headers: { 'If-Match': SOME_ETAG } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PATCH /api/v1/authorization/role-permissions', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-103 one save grants and revokes several permissions and advances the role\'s version once', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.29', 'BRD 2.8.21') }, async ({ api }) => {
    await mapping(api, permA, true);
    await mapping(api, permB, false);
    const before = await role(api);
    const res = await bulk(api, [
      {
        roleId,
        ifMatch: `"${before.rowVersion}"`,
        permissions: [
          { permissionId: permA, granted: false },
          { permissionId: permB, granted: true },
        ],
      },
    ]);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.changedCount).toBe(2);
    expect(data.roles).toHaveLength(1);
    expect(data.roles[0]).toMatchObject({ roleId: roleId.toLowerCase(), changed: true, permissionVersion: before.permissionVersion + 1 });
    expect(data.roles[0].etag).toBe(`"${data.roles[0].roleRowVersion}"`);
    expect(await mappedIds(api, 'ACTIVE')).toEqual([permB]);
  });

  test('AUTHORIZATION-API-104 a save of cells that are already as asked changes nothing', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.29', 'BRD 2.8.21') }, async ({ api }) => {
    const ifMatch = await mapping(api, permA, true);
    const res = await bulk(api, [{ roleId, ifMatch, permissions: [{ permissionId: permA, granted: true }] }]);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.changedCount).toBe(0);
    expect(data.roles[0]).toMatchObject({ changed: false, etag: ifMatch });
  });

  test('AUTHORIZATION-API-105 one unknown permission rolls the whole save back (422 / 2006)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.29', 'BRD 2.8.21') }, async ({ api }) => {
    const ifMatch = await mapping(api, permA, false);
    const res = await bulk(api, [
      {
        roleId,
        ifMatch,
        permissions: [
          { permissionId: permA, granted: true },
          { permissionId: random.uuid(), granted: true },
        ],
      },
    ]);
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('2006');
    await expect(res).toNotLeak();
    expect(await mappedIds(api, 'ACTIVE')).not.toContain(permA);
  });

  test('AUTHORIZATION-API-106 a save that names the protected SUPER_ADMIN role is refused whole (409 / 2019)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.29', 'BRD 2.8.21') }, async ({ api }) => {
    // Grants a permission the role already holds, so nothing could change even if the rule failed.
    const roles = await api.get('/api/v1/authorization/roles', { params: { search: 'SUPER_ADMIN', roleOrigin: 'SYSTEM' } });
    await expect(roles).toHaveStatus(200);
    const superAdmin = (await roles.json()).data.find((r: { roleCode: string }) => r.roleCode === 'SUPER_ADMIN');
    const held = await api.get(ROLE_PERMISSIONS, { pathParams: { roleId: superAdmin.roleId }, params: { limit: 1 } });
    await expect(held).toHaveStatus(200);
    const permissionId = (await held.json()).data[0].permission.permissionId;
    const res = await bulk(api, [{ roleId: superAdmin.roleId, ifMatch: `"${superAdmin.rowVersion}"`, permissions: [{ permissionId, granted: true }] }]);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2019');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-107 a save with a stale role version is refused (412 / 2014)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.29', 'BRD 2.8.21') }, async ({ api }) => {
    const res = await bulk(api, [{ roleId, ifMatch: SOME_ETAG, permissions: [{ permissionId: permA, granted: true }] }]);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-108 a save for an unknown role is refused (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.29') }, async ({ api }) => {
    const res = await bulk(api, [{ roleId: random.uuid(), ifMatch: SOME_ETAG, permissions: [{ permissionId: permA, granted: true }] }]);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-109 a save without roles is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.29') }, async ({ api }) => {
    const res = await bulk(api, []);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-110 naming the same role twice in one save is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.29', 'BRD 2.8.21') }, async ({ api }) => {
    const item = { roleId, ifMatch: SOME_ETAG, permissions: [{ permissionId: permA, granted: true }] };
    const res = await bulk(api, [item, { ...item, roleId: roleId.toUpperCase() }]);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-111 more than 50 changes for one role is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.29', 'BRD 2.8.21') }, async ({ api }) => {
    const res = await bulk(api, [{ roleId, ifMatch: SOME_ETAG, permissions: Array.from({ length: 51 }, () => ({ permissionId: random.uuid(), granted: false })) }]);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-112 a role version that is not a strong ETag is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.29') }, async ({ api }) => {
    const res = await bulk(api, [{ roleId, ifMatch: '*', permissions: [{ permissionId: permA, granted: true }] }]);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-113 saving role permissions without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.29') }, async ({ api }) => {
    const res = await api.patch(BULK, { auth: 'none', data: { roles: [{ roleId: random.uuid(), ifMatch: SOME_ETAG, permissions: [{ permissionId: random.uuid(), granted: true }] }] } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
