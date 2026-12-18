/**
 * The permission catalogue: GET permissions (BRD 3.5.2.7) and GET permissions/{permissionId} (3.5.2.8); flow 2.8.11.
 * Runs as: SuperAdmin. Read-only: permission definitions are seeded and cannot be changed by the API.
 */
import { test, expect, random, requirement } from '../../fixtures';

const PERMISSIONS = '/api/v1/authorization/permissions';
const PERMISSION = '/api/v1/authorization/permissions/{permissionId}';

interface Permission {
  permissionId: string;
  permissionCode: string;
  requiresStepUpMfa: boolean;
  status: string;
}

test.describe('GET /api/v1/authorization/permissions', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-020 the catalogue lists ACTIVE permissions, 20 per page by default', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.2.7', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(PERMISSIONS);
    await expect(res).toHaveStatus(200);
    const { data, meta }: { data: Permission[]; meta: { total: number } } = await res.json();
    expect(meta).toMatchObject({ page: 1, limit: 20 });
    expect(data.length).toBeGreaterThan(0);
    expect(meta.total).toBeGreaterThanOrEqual(data.length);
    for (const p of data) expect(p.status).toBe('ACTIVE');
    expect(res.headers()['cache-control']).toContain('no-store');
  });

  test('AUTHORIZATION-API-021 pages do not overlap', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.7') }, async ({ api }) => {
    const ids = async (page: number): Promise<string[]> => {
      const res = await api.get(PERMISSIONS, { params: { page, limit: 5 } });
      await expect(res).toHaveStatus(200);
      return (await res.json()).data.map((p: Permission) => p.permissionId);
    };
    const first = await ids(1);
    const second = await ids(2);
    expect(first).toHaveLength(5);
    expect(second.length).toBeGreaterThan(0);
    expect(second.filter((id) => first.includes(id))).toEqual([]);
  });

  test('AUTHORIZATION-API-022 search and the step-up filter narrow the catalogue', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.7', 'BRD 3.5.2.25') }, async ({ api }) => {
    const res = await api.get(PERMISSIONS, { params: { search: 'AUTHORIZATION.RULE.', requiresStepUpMfa: 'true', limit: 100 } });
    await expect(res).toHaveStatus(200);
    const data: Permission[] = (await res.json()).data;
    // AUTHORIZATION.RULE.UPDATE is seeded with requires_step_up_mfa = true (3.5.2.25 section 7).
    expect(data.map((p) => p.permissionCode)).toContain('AUTHORIZATION.RULE.UPDATE');
    for (const p of data) expect(p.requiresStepUpMfa).toBe(true);
  });

  test('AUTHORIZATION-API-023 a resource code that matches nothing gives an empty page', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.7') }, async ({ api }) => {
    const res = await api.get(PERMISSIONS, { params: { resourceCode: `QA_${random.string(8).toUpperCase()}` } });
    await expect(res).toHaveStatus(200);
    expect(await res.json()).toMatchObject({ data: [], meta: { total: 0 } });
  });

  test('AUTHORIZATION-API-024 a limit above 100 is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.7', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(PERMISSIONS, { params: { limit: 101 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-025 a flag filter other than true or false is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.7') }, async ({ api }) => {
    const res = await api.get(PERMISSIONS, { params: { isSensitive: 'yes' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-026 a repeated query parameter is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.7', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(PERMISSIONS, { params: { status: ['ACTIVE', 'INACTIVE'] } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-027 listing permissions without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.7') }, async ({ api }) => {
    const res = await api.get(PERMISSIONS, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/permissions/{permissionId}', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-028 one permission is returned as in the catalogue, without an ETag', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.8') }, async ({ api }) => {
    const list = await api.get(PERMISSIONS, { params: { limit: 1 } });
    await expect(list).toHaveStatus(200);
    const [listed] = (await list.json()).data;
    const res = await api.get(PERMISSION, { pathParams: { permissionId: listed.permissionId } });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual(listed);
    expect(res.headers()['etag']).toBeUndefined();
  });

  test('AUTHORIZATION-API-029 an unknown permission is refused (422 / 2006)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.8', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(PERMISSION, { pathParams: { permissionId: random.uuid() } });
    await expect(res).toHaveStatus(422);
    await expect(res).toHaveAppCode('2006');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-030 a permission id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.8') }, async ({ api }) => {
    const res = await api.get(PERMISSION, { pathParams: { permissionId: 'not-a-uuid' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-031 reading a permission without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.8') }, async ({ api }) => {
    const res = await api.get(PERMISSION, { auth: 'none', pathParams: { permissionId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
