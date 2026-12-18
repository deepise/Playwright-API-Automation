/**
 * Flow: a Department from creation to retirement
 * Sources: BRD 2.8.30 (the flow), 3.5.3.3, 3.5.3.5 to 3.5.3.10 (each step's endpoint).
 * Runs as: SuperAdmin (the default role; the catalogue needs a PLATFORM SUPER_ADMIN assignment).
 *
 * Every write sends the ETag the previous write returned, as the BRD tells the frontend to do.
 * The role is mapped as non-default, so its real default Department does not change.
 * Departments cannot be deleted: the flow leaves one INACTIVE Department without active mappings.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const DEPARTMENTS = '/api/v1/users/departments';
const DEPARTMENT = '/api/v1/users/departments/{departmentId}';
const ACTIVATE = '/api/v1/users/departments/{departmentId}/activate';
const DEACTIVATE = '/api/v1/users/departments/{departmentId}/deactivate';
const ROLE_MAPPINGS = '/api/v1/users/departments/{departmentId}/role-mappings';

/** A seeded role that is neither SUPER_ADMIN nor a fixed Sales role (BRD 3.7.10). */
const ROLE_CODE = 'PLATFORM_SUPPORT';

/** Ids of the Departments with this code in the ACTIVE or INACTIVE list. */
async function listedIds(api: ApiClient, code: string, status: 'ACTIVE' | 'INACTIVE'): Promise<string[]> {
  const res = await api.get(DEPARTMENTS, { params: { status, search: code } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data.map((d: { departmentId: string }) => d.departmentId);
}

async function mappings(api: ApiClient, departmentId: string, status: 'ACTIVE' | 'INACTIVE') {
  const res = await api.get(ROLE_MAPPINGS, { pathParams: { departmentId }, params: { status } });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}

test.describe('Department lifecycle', { tag: '@users' }, () => {
  test(
    'USERS-E2E-001 a Super Admin creates, edits, maps a role to, deactivates and reactivates a department',
    { tag: ['@e2e', '@regression', '@destructive'], annotation: requirement('BRD 2.8.30') },
    async ({ api }, testInfo) => {
      const departmentCode = `QA_${random.string(8).toUpperCase()}`;
      const edited = { name: `QA ${random.string(8)} edited`, description: 'Edited by an automated API test' };
      let departmentId = '';
      let etag = '';
      let roleId = '';

      await test.step('create: the department is ACTIVE', async () => {
        const body = { departmentCode, name: `QA ${random.string(8)}`, description: 'Created by an automated API test' };
        const res = await api.post(DEPARTMENTS, { data: body, headers: { 'Idempotency-Key': random.uuid() } });
        await expect(res).toHaveStatus(201);
        const { data } = await res.json();
        departmentId = data.departmentId;
        etag = res.headers()['etag'] ?? '';
        expect(data).toMatchObject({ ...body, status: 'ACTIVE' });
      });

      try {
        await test.step('it is in the active list only', async () => {
          expect(await listedIds(api, departmentCode, 'ACTIVE')).toEqual([departmentId]);
          expect(await listedIds(api, departmentCode, 'INACTIVE')).toEqual([]);
        });

        await test.step('edit: name and description change, code and status do not, and the ETag is new', async () => {
          const res = await api.patch(DEPARTMENT, { pathParams: { departmentId }, headers: { 'If-Match': etag }, data: edited });
          await expect(res).toHaveStatus(200);
          expect((await res.json()).data).toMatchObject({ ...edited, departmentId, departmentCode, status: 'ACTIVE' });
          const newEtag = res.headers()['etag'] ?? '';
          expect(newEtag).toBeTruthy();
          expect(newEtag).not.toBe(etag);
          etag = newEtag;
        });

        await test.step(`map the ${ROLE_CODE} role: it is the only active mapping, and the ETag is new`, async () => {
          const roles = await api.get('/api/v1/authorization/roles', { params: { search: ROLE_CODE } });
          await expect(roles).toHaveStatus(200);
          const role = (await roles.json()).data.find((r: { roleCode: string }) => r.roleCode === ROLE_CODE);
          expect(role, `${ROLE_CODE} must be an active role`).toBeDefined();
          roleId = role.roleId;

          const res = await api.put(ROLE_MAPPINGS, { pathParams: { departmentId }, headers: { 'If-Match': etag }, data: { mappings: [{ roleId, isDefault: false }] } });
          await expect(res).toHaveStatus(200);
          const { data } = await res.json();
          expect(data.departmentId).toBe(departmentId);
          expect(data.activeMappings).toHaveLength(1);
          expect(data.activeMappings[0]).toMatchObject({ roleId, roleCode: ROLE_CODE, isDefault: false, status: 'ACTIVE' });
          const newEtag = res.headers()['etag'] ?? '';
          expect(newEtag).toBeTruthy();
          expect(newEtag).not.toBe(etag);
          etag = newEtag;
        });

        await test.step('deactivate: it moves to the inactive list and keeps its mapping', async () => {
          const res = await api.post(DEACTIVATE, { pathParams: { departmentId }, headers: { 'If-Match': etag } });
          await expect(res).toHaveStatus(200);
          expect((await res.json()).data).toMatchObject({ ...edited, departmentId, status: 'INACTIVE' });
          etag = res.headers()['etag'] ?? '';
          expect(await listedIds(api, departmentCode, 'ACTIVE')).toEqual([]);
          expect(await listedIds(api, departmentCode, 'INACTIVE')).toEqual([departmentId]);
          const active = await mappings(api, departmentId, 'ACTIVE');
          expect(active).toHaveLength(1);
          expect(active[0]).toMatchObject({ roleId, isDefault: false });
        });

        await test.step('activate: it is back in the active list with the same mapping', async () => {
          const res = await api.post(ACTIVATE, { pathParams: { departmentId }, headers: { 'If-Match': etag } });
          await expect(res).toHaveStatus(200);
          expect((await res.json()).data).toMatchObject({ ...edited, departmentId, status: 'ACTIVE' });
          etag = res.headers()['etag'] ?? '';
          expect(await listedIds(api, departmentCode, 'ACTIVE')).toEqual([departmentId]);
          const active = await mappings(api, departmentId, 'ACTIVE');
          expect(active).toHaveLength(1);
          expect(active[0]).toMatchObject({ roleId, isDefault: false });
        });

        await test.step('remove the role: its mapping becomes INACTIVE', async () => {
          const res = await api.put(ROLE_MAPPINGS, { pathParams: { departmentId }, headers: { 'If-Match': etag }, data: { mappings: [] } });
          await expect(res).toHaveStatus(200);
          expect((await res.json()).data.activeMappings).toEqual([]);
          const inactive = await mappings(api, departmentId, 'INACTIVE');
          expect(inactive).toHaveLength(1);
          expect(inactive[0]).toMatchObject({ roleId, isDefault: false, status: 'INACTIVE' });
        });
      } finally {
        await test.step('clean up: no active mapping, department INACTIVE', async () => {
          // Re-read the ETag: a failed step may have left a stale one. Reported, not failed, so the
          // step that really failed stays visible. Both writes are no-ops when already done.
          const ifMatch = async () => ({ 'If-Match': (await api.get(DEPARTMENT, { pathParams: { departmentId } })).headers()['etag'] ?? '' });
          const cleared = await api.put(ROLE_MAPPINGS, { pathParams: { departmentId }, headers: await ifMatch(), data: { mappings: [] } });
          const retired = await api.post(DEACTIVATE, { pathParams: { departmentId }, headers: await ifMatch() });
          if (cleared.status() !== 200 || retired.status() !== 200) {
            testInfo.annotations.push({ type: 'cleanup', description: `department ${departmentId} not cleaned up (mappings ${cleared.status()}, deactivate ${retired.status()})` });
          }
        });
      }
    },
  );
});
