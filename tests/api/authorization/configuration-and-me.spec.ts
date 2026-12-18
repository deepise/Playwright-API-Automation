/**
 * The Authorization configuration and the caller's own authority.
 * GET configuration (BRD 3.5.2.26, 2.8.11), GET me/assignable-roles (3.5.2.28, 2.8.7),
 * GET me/capabilities (3.5.2.27, 2.8.3), POST check (deprecated in BRD 2.8.3: contract only).
 * Runs as: SuperAdmin. Read-only.
 */
import { test, expect, random, requirement } from '../../fixtures';

const CONFIGURATION = '/api/v1/authorization/configuration';
const ASSIGNABLE = '/api/v1/authorization/me/assignable-roles';
const CAPABILITIES = '/api/v1/authorization/me/capabilities';
const CHECK = '/api/v1/authorization/check';

test.describe('GET /api/v1/authorization/configuration', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-001 the configuration lists the role and scope vocabulary and the page limits', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.2.26', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(CONFIGURATION);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.schemaVersion).toBe(1);
    expect(data.roleCategories).toEqual(expect.arrayContaining(['INTERNAL', 'EXTERNAL']));
    expect(data.roleOrigins).toContain('SYSTEM');
    expect(data.roleStatuses).toEqual(expect.arrayContaining(['ACTIVE', 'INACTIVE']));
    expect(data.scopeRules).toEqual(expect.arrayContaining(['ANY_SCOPE', 'WITHIN_ASSIGNED_SCOPE', 'SAME_TENANT', 'SAME_SCOPE', 'CHILD_SCOPE']));
    expect(data.scopeTypes).toContain('PLATFORM');
    expect(data.limits).toMatchObject({ pageDefault: 20, pageMax: 100, scopesPerAssignmentMax: 20 });
    expect(typeof data.features.customRoleCreationEnabled).toBe('boolean');
    // Internal sources are never offered to a client (3.5.2.26 section 13).
    expect(data.httpAssignmentSourceTypes).toContain('ADMIN_ASSIGNMENT');
    expect(data.httpAssignmentSourceTypes).not.toContain('INVITATION');
    expect(data.httpAssignmentSourceTypes).not.toContain('SYSTEM_BOOTSTRAP');
  });

  test('AUTHORIZATION-API-002 the configuration takes no query parameter (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.26', 'BRD 2.8.11') }, async ({ api }) => {
    const res = await api.get(CONFIGURATION, { params: { page: 1 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-003 reading the configuration without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.26') }, async ({ api }) => {
    const res = await api.get(CONFIGURATION, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/me/assignable-roles', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-004 a Super Admin can invite into roles, but never into SUPER_ADMIN', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.2.28') }, async ({ api }) => {
    const res = await api.get(ASSIGNABLE, { params: { purpose: 'INVITATION', limit: 100 } });
    await expect(res).toHaveStatus(200);
    const { data, meta } = await res.json();
    expect(data.length).toBeGreaterThan(0);
    expect(meta).toMatchObject({ page: 1, limit: 100 });
    expect(data.map((r: { roleCode: string }) => r.roleCode)).not.toContain('SUPER_ADMIN');
    for (const role of data) {
      expect(role.allowedScopeTypes.length).toBeGreaterThan(0);
      expect(typeof role.requiresStepUpMfa).toBe('boolean');
    }
  });

  test('AUTHORIZATION-API-005 search narrows the assignable roles by role code', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.28') }, async ({ api }) => {
    const res = await api.get(ASSIGNABLE, { params: { purpose: 'INVITATION', search: 'SALES_HEAD' } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.map((r: { roleCode: string }) => r.roleCode)).toEqual(['SALES_HEAD']);
    expect(data[0].allowedScopeTypes).toContain('PLATFORM');
  });

  test('AUTHORIZATION-API-006 listing assignable roles without a purpose is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.28') }, async ({ api }) => {
    const res = await api.get(ASSIGNABLE);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-007 an unknown purpose is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.28') }, async ({ api }) => {
    const res = await api.get(ASSIGNABLE, { params: { purpose: 'ASSIGNMENT' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-008 listing assignable roles without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.28') }, async ({ api }) => {
    const res = await api.get(ASSIGNABLE, { auth: 'none', params: { purpose: 'INVITATION' } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/me/capabilities', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-009 the caller sees their own grants, each with its assignment and scope', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.2.27', 'BRD 2.8.3') }, async ({ api }) => {
    const res = await api.get(CAPABILITIES);
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data.userId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(Date.parse(data.evaluatedAt)).not.toBeNaN();
    expect(data.grants.length).toBeGreaterThan(0);
    for (const grant of data.grants) {
      expect(grant.permissionCode).toBeTruthy();
      expect(grant.assignmentId).toMatch(/^[0-9a-f-]{36}$/i);
      expect(['PLATFORM', 'TENANT', 'REGION', 'BRANCH', 'SELF']).toContain(grant.scope.scopeType);
    }
  });

  test('AUTHORIZATION-API-010 the cursor returns the next grants without repeating any', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.27') }, async ({ api }) => {
    const first = await api.get(CAPABILITIES, { params: { limit: 2 } });
    await expect(first).toHaveStatus(200);
    const page1 = (await first.json()).data;
    expect(page1.grants).toHaveLength(2);
    expect(page1.nextCursor, 'a Super Admin has more than 2 grants').toBeTruthy();

    const second = await api.get(CAPABILITIES, { params: { limit: 2, cursor: page1.nextCursor } });
    await expect(second).toHaveStatus(200);
    const page2 = (await second.json()).data;
    const key = (g: { permissionCode: string; assignmentId: string; scopeId: string }) => `${g.permissionCode}|${g.assignmentId}|${g.scopeId}`;
    const seen = page1.grants.map(key);
    expect(page2.grants.length).toBeGreaterThan(0);
    for (const grant of page2.grants) expect(seen).not.toContain(key(grant));
  });

  test('AUTHORIZATION-API-011 a cursor the API did not issue is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.27', 'BRD 2.8.3') }, async ({ api }) => {
    const res = await api.get(CAPABILITIES, { params: { cursor: 'not-a-cursor' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-012 a limit above 100 is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.27') }, async ({ api }) => {
    const res = await api.get(CAPABILITIES, { params: { limit: 101 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-013 reading capabilities without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.27') }, async ({ api }) => {
    const res = await api.get(CAPABILITIES, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/check', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-014 checking a permission answers with a decision', { tag: ['@positive', '@regression'], annotation: [{ type: 'notes', description: 'Contract-only: BRD 2.8.3 marks this route deprecated and gives no rules; status and shape from the spec.' }] }, async ({ api }) => {
    const res = await api.post(CHECK, { data: { permission: 'AUTHORIZATION.ROLE.READ', target: { resourceType: 'ROLE' } } });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(typeof data.allowed).toBe('boolean');
    expect(['ALLOW', 'DENY', 'STEP_UP_MFA_REQUIRED', 'PENDING_APPROVAL']).toContain(data.decision);
  });

  test('AUTHORIZATION-API-015 checking a permission without a target is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: [{ type: 'notes', description: 'Contract-only: from the spec, no BRD rule.' }] }, async ({ api }) => {
    const res = await api.post(CHECK, { data: { permission: 'AUTHORIZATION.ROLE.READ' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-016 a blank permission is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: [{ type: 'notes', description: 'Contract-only: from the spec, no BRD rule.' }] }, async ({ api }) => {
    const res = await api.post(CHECK, { data: { permission: '   ', target: { resourceType: 'ROLE' } } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-017 a target id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: [{ type: 'notes', description: 'Contract-only: from the spec, no BRD rule.' }] }, async ({ api }) => {
    const res = await api.post(CHECK, { data: { permission: 'AUTHORIZATION.ROLE.READ', target: { resourceType: 'ROLE', tenantId: `qa-${random.string(6)}` } } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-018 checking a permission without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: [{ type: 'notes', description: 'Contract-only: from the spec, no BRD rule.' }] }, async ({ api }) => {
    const res = await api.post(CHECK, { auth: 'none', data: { permission: 'AUTHORIZATION.ROLE.READ', target: { resourceType: 'ROLE' } } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
