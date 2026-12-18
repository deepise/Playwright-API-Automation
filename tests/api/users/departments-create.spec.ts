/**
 * POST /api/v1/users/departments: Create Department
 * Sources: spec operation DepartmentsController_create_v1; BRD 3.5.3.5, 2.8.30, 3.6.3.3.
 * Runs as: SuperAdmin (the default role; the catalogue needs a PLATFORM SUPER_ADMIN assignment).
 * Departments cannot be deleted, so every one created here is deactivated after its test.
 * The BRD allows 20 creates per user per minute (3.3.4.2); this file sends about 17.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const PATH = '/api/v1/users/departments';
const DEPARTMENT = '/api/v1/users/departments/{departmentId}';
const BRD = requirement('BRD 3.5.3.5', 'BRD 2.8.30');

const validBody = () => ({
  departmentCode: `QA_${random.string(8).toUpperCase()}`,
  name: `QA ${random.string(8)}`,
  description: 'Created by an automated API test',
});

/** Departments the current test created (a worker runs its tests one at a time). */
const created = new Set<string>();

/** Send a create request; a Department it creates (even unexpectedly) is cleaned up after the test. */
async function create(api: ApiClient, data: unknown, idempotencyKey: string = random.uuid()) {
  const res = await api.post(PATH, { data, headers: { 'Idempotency-Key': idempotencyKey } });
  if (res.status() === 201) created.add((await res.json()).data.departmentId);
  return res;
}

async function deactivate(api: ApiClient, departmentId: string) {
  const current = await api.get(DEPARTMENT, { pathParams: { departmentId } });
  return api.post('/api/v1/users/departments/{departmentId}/deactivate', {
    pathParams: { departmentId },
    headers: { 'If-Match': current.headers()['etag'] ?? '' },
  });
}

test.describe('POST /api/v1/users/departments', { tag: '@users' }, () => {
  test.afterEach(async ({ api }, testInfo) => {
    const ids = [...created];
    created.clear();
    for (const id of ids) {
      const res = await deactivate(api, id);
      // Reported, not failed: deactivation is not what these tests check.
      if (res.status() !== 200) testInfo.annotations.push({ type: 'cleanup', description: `department ${id} was not deactivated (${res.status()})` });
    }
  });

  test('USERS-API-001 a Super Admin creates an ACTIVE department with no role mappings', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: BRD }, async ({ api }) => {
    const body = validBody();
    const res = await create(api, body);
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ ...body, status: 'ACTIVE' });
    expect(data.departmentId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(Date.parse(data.createdAt)).not.toBeNaN();
    expect(Date.parse(data.updatedAt)).not.toBeNaN();
    // The ETag is the strong, quoted rowVersion; the response is never cached (3.5.3.5 section 13).
    expect(res.headers()['etag']).toBe(`"${data.rowVersion}"`);
    expect(res.headers()['cache-control']).toContain('no-store');

    await test.step('the department can be read back', async () => {
      const read = await api.get(DEPARTMENT, { pathParams: { departmentId: data.departmentId } });
      await expect(read).toHaveStatus(200);
      expect((await read.json()).data).toMatchObject({ ...body, departmentId: data.departmentId, status: 'ACTIVE' });
    });

    await test.step('no role is mapped to it', async () => {
      const mappings = await api.get('/api/v1/users/departments/{departmentId}/role-mappings', { pathParams: { departmentId: data.departmentId } });
      await expect(mappings).toHaveStatus(200);
      expect((await mappings.json()).data).toEqual([]);
    });
  });

  test('USERS-API-002 a department without a description is created with none, and its name is trimmed', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 2.8.30') }, async ({ api }) => {
    const { departmentCode, name } = validBody();
    const res = await create(api, { departmentCode, name: `  ${name}  ` });
    await expect(res).toHaveStatus(201);
    expect((await res.json()).data).toMatchObject({ departmentCode, name, description: null, status: 'ACTIVE' });
  });

  test('USERS-API-003 resending the same body with the same key returns the original department and ETag', { tag: ['@positive', '@regression', '@destructive'], annotation: BRD }, async ({ api }) => {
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

  test('USERS-API-004 a missing department code is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
    const { name, description } = validBody();
    const res = await create(api, { name, description });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('USERS-API-005 a lower-case department code is refused, not converted (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 2.8.30', 'BRD 3.6.3.3') }, async ({ api }) => {
    const body = validBody();
    const res = await create(api, { ...body, departmentCode: body.departmentCode.toLowerCase() });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('USERS-API-006 a blank name is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 2.8.30', 'BRD 3.6.3.3') }, async ({ api }) => {
    const res = await create(api, { ...validBody(), name: '   ' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('USERS-API-007 a name longer than 100 characters is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 2.8.30') }, async ({ api }) => {
    const res = await create(api, { ...validBody(), name: `QA ${random.string(98)}` });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('USERS-API-008 sending the server-owned status is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
    const res = await create(api, { ...validBody(), status: 'INACTIVE' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('USERS-API-009 a malformed Idempotency-Key is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
    const res = await create(api, validBody(), 'not a valid key!');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('USERS-API-010 creating without an Idempotency-Key is refused (428 / 3017)', { tag: ['@negative', '@regression'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(PATH, { data: validBody() });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('3017');
    await expect(res).toNotLeak();
  });

  test('USERS-API-011 a code another department already has is refused (409 / 3014)', { tag: ['@negative', '@regression', '@destructive'], annotation: BRD }, async ({ api }) => {
    const existing = validBody();
    await expect(await create(api, existing)).toHaveStatus(201);

    const res = await create(api, { ...validBody(), departmentCode: existing.departmentCode });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('3014');
    await expect(res).toNotLeak();
  });

  test('USERS-API-012 a code held by an inactive department is refused too (409 / 3014)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 2.8.30') }, async ({ api }) => {
    const existing = validBody();
    const first = await create(api, existing);
    await expect(first).toHaveStatus(201);
    const departmentId: string = (await first.json()).data.departmentId;
    const deactivated = await deactivate(api, departmentId);
    await expect(deactivated).toHaveStatus(200);
    expect((await deactivated.json()).data.status).toBe('INACTIVE');
    created.delete(departmentId); // already inactive: nothing left for afterEach to clean up

    const res = await create(api, { ...validBody(), departmentCode: existing.departmentCode });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('3014');
    await expect(res).toNotLeak();
  });

  test('USERS-API-013 reusing an Idempotency-Key for a different body is refused (409 / 3021)', { tag: ['@negative', '@regression', '@destructive'], annotation: BRD }, async ({ api }) => {
    const key = random.uuid();
    await expect(await create(api, validBody(), key)).toHaveStatus(201);

    const res = await create(api, validBody(), key);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('3021');
    await expect(res).toNotLeak();
  });

  test('USERS-API-014 creating a department without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: BRD }, async ({ api }) => {
    const res = await api.post(PATH, { auth: 'none', data: validBody(), headers: { 'Idempotency-Key': random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
