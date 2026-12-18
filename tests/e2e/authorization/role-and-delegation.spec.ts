/**
 * Flows: configure a custom role; delegate, assign and take it away; save the Capabilities table.
 * Sources: BRD 2.8.17, 2.8.21, and 2.8.12 + 2.8.14 + 2.8.15 + 2.8.18.
 * Runs as: SuperAdmin. Only roles created here are changed. Roles cannot be deleted: they end
 * INACTIVE, without permissions, rules or assignments.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const ROLES = '/api/v1/authorization/roles';
const ROLE = '/api/v1/authorization/roles/{roleId}';
const ROLE_PERMISSIONS = '/api/v1/authorization/roles/{roleId}/permissions';
const ROLE_PERMISSION = '/api/v1/authorization/roles/{roleId}/permissions/{permissionId}';
const ROLE_DEACTIVATE = '/api/v1/authorization/roles/{roleId}/deactivate';
const RULE = '/api/v1/authorization/role-assignment-rules/{ruleId}';
const RULE_REVOKE = '/api/v1/authorization/role-assignment-rules/{ruleId}/revoke';
const USER_ASSIGNMENTS = '/api/v1/authorization/users/{userId}/role-assignments';
const ASSIGNMENT = '/api/v1/authorization/role-assignments/{assignmentId}';
const ASSIGNMENT_REVOKE = '/api/v1/authorization/role-assignments/{assignmentId}/revoke';
const SCOPES = '/api/v1/authorization/role-assignments/{assignmentId}/scopes';

async function createRole(api: ApiClient): Promise<{ roleId: string; etag: string }> {
  const res = await api.post(ROLES, {
    headers: { 'Idempotency-Key': random.uuid() },
    data: { roleCode: `QA_${random.string(10).toUpperCase()}`, roleName: `QA ${random.string(8)}`, description: 'Created by an automated API test', roleCategory: 'INTERNAL' },
  });
  await expect(res).toHaveStatus(201);
  return { roleId: (await res.json()).data.roleId, etag: res.headers()['etag'] ?? '' };
}

/** Two read permissions that are not Authorization administration. */
async function twoPermissions(api: ApiClient): Promise<[string, string]> {
  const res = await api.get('/api/v1/authorization/permissions', { params: { search: 'READ', limit: 100 } });
  await expect(res).toHaveStatus(200);
  const ids = (await res.json()).data.filter((p: { permissionCode: string }) => !p.permissionCode.startsWith('AUTHORIZATION.')).map((p: { permissionId: string }) => p.permissionId);
  expect(ids.length, 'the catalogue must have two read permissions outside AUTHORIZATION').toBeGreaterThanOrEqual(2);
  return [ids[0], ids[1]];
}

async function mapped(api: ApiClient, roleId: string): Promise<string[]> {
  const res = await api.get(ROLE_PERMISSIONS, { pathParams: { roleId } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data.map((m: { permission: { permissionId: string } }) => m.permission.permissionId);
}

const etagOf = async (api: ApiClient, roleId: string) => (await api.get(ROLE, { pathParams: { roleId } })).headers()['etag'] ?? '';

/** Cleanup: reported by the API's own checks, never failing the flow. */
async function retireRole(api: ApiClient, roleId: string) {
  for (const permissionId of await mapped(api, roleId)) await api.delete(ROLE_PERMISSION, { pathParams: { roleId, permissionId }, headers: { 'If-Match': await etagOf(api, roleId) } });
  await api.post(ROLE_DEACTIVATE, { pathParams: { roleId }, headers: { 'If-Match': await etagOf(api, roleId) } });
}

test.describe('Custom role configuration', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-E2E-001 a Super Admin creates a role, gives it permissions, renames it, retires it and brings it back', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.17') }, async ({ api }) => {
    const [permA, permB] = await twoPermissions(api);
    const role = await createRole(api);
    const pathParams = { roleId: role.roleId };
    let etag = role.etag;
    try {
      await test.step('grant two permissions, each with the ETag of the previous answer', async () => {
        for (const permissionId of [permA, permB]) {
          const res = await api.post(ROLE_PERMISSIONS, { pathParams, headers: { 'If-Match': etag }, data: { permissionId } });
          await expect(res).toHaveStatus(200);
          expect((await res.json()).data).toMatchObject({ changed: true, status: 'ACTIVE' });
          etag = res.headers()['etag'] ?? '';
        }
      });

      await test.step('the summary counts them', async () => {
        const res = await api.get('/api/v1/authorization/roles/{roleId}/configuration', { pathParams });
        await expect(res).toHaveStatus(200);
        expect((await res.json()).data).toMatchObject({ activePermissionCount: 2, activeAssignmentCount: 0, effectiveUserCount: 0 });
      });

      await test.step('rename: the permissions stay', async () => {
        const roleName = `QA ${random.string(8)} renamed`;
        const res = await api.patch(ROLE, { pathParams, headers: { 'If-Match': etag }, data: { roleName } });
        await expect(res).toHaveStatus(200);
        expect((await res.json()).data).toMatchObject({ roleName, status: 'ACTIVE' });
        etag = res.headers()['etag'] ?? '';
        expect((await mapped(api, role.roleId)).sort()).toEqual([permA, permB].sort());
      });

      await test.step('deactivate: the permissions are kept', async () => {
        const res = await api.post(ROLE_DEACTIVATE, { pathParams, headers: { 'If-Match': etag } });
        await expect(res).toHaveStatus(200);
        expect((await res.json()).data.status).toBe('INACTIVE');
        etag = res.headers()['etag'] ?? '';
        expect(await mapped(api, role.roleId)).toHaveLength(2);
      });

      await test.step('activate: the role is usable again with the same permissions', async () => {
        const res = await api.post('/api/v1/authorization/roles/{roleId}/activate', { pathParams, headers: { 'If-Match': etag } });
        await expect(res).toHaveStatus(200);
        expect((await res.json()).data.status).toBe('ACTIVE');
        etag = res.headers()['etag'] ?? '';
        expect(await mapped(api, role.roleId)).toHaveLength(2);
      });

      await test.step('revoke one permission: only the other is left', async () => {
        const res = await api.delete(ROLE_PERMISSION, { pathParams: { roleId: role.roleId, permissionId: permA }, headers: { 'If-Match': etag } });
        await expect(res).toHaveStatus(200);
        expect(await mapped(api, role.roleId)).toEqual([permB]);
      });
    } finally {
      await test.step('clean up: no permission, role INACTIVE', () => retireRole(api, role.roleId));
    }
  });
});

test.describe('Capabilities table', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-E2E-002 a Super Admin changes two roles in one save, and a save from an old table is refused whole', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.21') }, async ({ api }) => {
    const [permA, permB] = await twoPermissions(api);
    const one = await createRole(api);
    const two = await createRole(api);
    const save = (roles: Array<{ roleId: string; ifMatch: string; permissions: Array<{ permissionId: string; granted: boolean }> }>) =>
      api.patch('/api/v1/authorization/role-permissions', { data: { roles } });
    try {
      await test.step('save three ticks on two roles', async () => {
        const res = await save([
          { roleId: one.roleId, ifMatch: one.etag, permissions: [{ permissionId: permA, granted: true }, { permissionId: permB, granted: true }] },
          { roleId: two.roleId, ifMatch: two.etag, permissions: [{ permissionId: permA, granted: true }] },
        ]);
        await expect(res).toHaveStatus(200);
        expect((await res.json()).data.changedCount).toBe(3);
        expect((await mapped(api, one.roleId)).sort()).toEqual([permA, permB].sort());
        expect(await mapped(api, two.roleId)).toEqual([permA]);
      });

      await test.step('a save with one stale role version changes neither role', async () => {
        const res = await save([
          { roleId: one.roleId, ifMatch: await etagOf(api, one.roleId), permissions: [{ permissionId: permA, granted: false }] },
          { roleId: two.roleId, ifMatch: two.etag, permissions: [{ permissionId: permA, granted: false }] },
        ]);
        await expect(res).toHaveStatus(412);
        await expect(res).toHaveAppCode('2014');
        await expect(res).toNotLeak();
        expect(await mapped(api, one.roleId)).toContain(permA);
        expect(await mapped(api, two.roleId)).toContain(permA);
      });

      await test.step('after reloading the table the same save goes through', async () => {
        const res = await save([
          { roleId: one.roleId, ifMatch: await etagOf(api, one.roleId), permissions: [{ permissionId: permA, granted: false }] },
          { roleId: two.roleId, ifMatch: await etagOf(api, two.roleId), permissions: [{ permissionId: permA, granted: false }] },
        ]);
        await expect(res).toHaveStatus(200);
        expect((await res.json()).data.changedCount).toBe(2);
        expect(await mapped(api, one.roleId)).toEqual([permB]);
        expect(await mapped(api, two.roleId)).toEqual([]);
      });
    } finally {
      await test.step('clean up: no permissions, roles INACTIVE', async () => {
        await retireRole(api, one.roleId);
        await retireRole(api, two.roleId);
      });
    }
  });
});

test.describe('Delegation and role assignment', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-E2E-003 a role can be assigned only while a delegation rule allows it, and revoking the rule keeps the assignment', { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.12', 'BRD 2.8.14', 'BRD 2.8.15', 'BRD 2.8.18') }, async ({ api }) => {
    // The only ACTIVE user a test knows is the logged-in one; the role holds no permission.
    const me = await api.get('/api/v1/authorization/me/capabilities', { params: { limit: 1 } });
    await expect(me).toHaveStatus(200);
    const userId: string = (await me.json()).data.userId;
    const superAdmin = await api.get(ROLES, { params: { search: 'SUPER_ADMIN', roleOrigin: 'SYSTEM' } });
    await expect(superAdmin).toHaveStatus(200);
    const assignerRoleId = (await superAdmin.json()).data.find((r: { roleCode: string }) => r.roleCode === 'SUPER_ADMIN').roleId;

    const role = await createRole(api);
    let ruleId = '';
    let assignmentId = '';
    const assign = (scope: string) =>
      api.post(USER_ASSIGNMENTS, { pathParams: { userId }, headers: { 'Idempotency-Key': random.uuid() }, data: { roleId: role.roleId, scopes: [{ scopeType: scope }] } });
    const revokeRule = async () => {
      const read = await api.get(RULE, { pathParams: { ruleId } });
      return api.post(RULE_REVOKE, { pathParams: { ruleId }, headers: { 'If-Match': read.headers()['etag'] ?? '' }, data: { reason: 'ADMIN_REMOVED' } });
    };
    const revokeAssignment = async () => {
      const read = await api.get(ASSIGNMENT, { pathParams: { assignmentId } });
      return api.post(ASSIGNMENT_REVOKE, { pathParams: { assignmentId }, headers: { 'If-Match': read.headers()['etag'] ?? '' }, data: { reason: 'ADMIN_REMOVED' } });
    };
    try {
      await test.step('without a delegation rule the role cannot be assigned', async () => {
        const res = await assign('PLATFORM');
        await expect(res).toHaveStatus(403);
        await expect(res).toHaveAppCode('2008');
        await expect(res).toNotLeak();
      });

      await test.step('create the rule: SUPER_ADMIN may assign the role', async () => {
        const res = await api.post('/api/v1/authorization/role-assignment-rules', { headers: { 'Idempotency-Key': random.uuid() }, data: { assignerRoleId, targetRoleId: role.roleId, scopeRule: 'ANY_SCOPE' } });
        await expect(res).toHaveStatus(201);
        ruleId = (await res.json()).data.ruleId;
      });

      await test.step('assign it: the assignment is ACTIVE and in the user\'s list', async () => {
        const res = await assign('PLATFORM');
        await expect(res).toHaveStatus(201);
        const { assignment } = (await res.json()).data;
        assignmentId = assignment.assignmentId;
        expect(assignment.status).toBe('ACTIVE');
        const list = await api.get(USER_ASSIGNMENTS, { pathParams: { userId }, params: { roleId: role.roleId } });
        await expect(list).toHaveStatus(200);
        expect((await list.json()).data.map((a: { assignmentId: string }) => a.assignmentId)).toEqual([assignmentId]);
      });

      await test.step('add a SELF scope: the assignment has two scopes', async () => {
        const read = await api.get(ASSIGNMENT, { pathParams: { assignmentId } });
        const res = await api.post(SCOPES, { pathParams: { assignmentId }, headers: { 'If-Match': read.headers()['etag'] ?? '', 'Idempotency-Key': random.uuid() }, data: { scope: { scopeType: 'SELF' } } });
        await expect(res).toHaveStatus(201);
        const list = await api.get(SCOPES, { pathParams: { assignmentId } });
        await expect(list).toHaveStatus(200);
        expect((await list.json()).data.map((s: { scopeType: string }) => s.scopeType).sort()).toEqual(['PLATFORM', 'SELF']);
      });

      await test.step('revoke the rule: the assignment stays ACTIVE', async () => {
        const res = await revokeRule();
        await expect(res).toHaveStatus(200);
        const read = await api.get(ASSIGNMENT, { pathParams: { assignmentId } });
        await expect(read).toHaveStatus(200);
        expect((await read.json()).data.status).toBe('ACTIVE');
      });

      await test.step('the assignment can still be revoked, which ends every scope', async () => {
        const res = await revokeAssignment();
        await expect(res).toHaveStatus(200);
        expect((await res.json()).data.status).toBe('REVOKED');
        const active = await api.get(SCOPES, { pathParams: { assignmentId } });
        await expect(active).toHaveStatus(200);
        expect((await active.json()).data).toEqual([]);
      });

      await test.step('without the rule the role cannot be assigned again', async () => {
        const res = await assign('PLATFORM');
        await expect(res).toHaveStatus(403);
        await expect(res).toHaveAppCode('2008');
        await expect(res).toNotLeak();
      });
    } finally {
      await test.step('clean up: assignment and rule revoked, role INACTIVE', async () => {
        // Both revokes are no-ops (200) when the flow already did them.
        if (assignmentId) await revokeAssignment();
        if (ruleId) await revokeRule();
        await retireRole(api, role.roleId);
      });
    }
  });
});
