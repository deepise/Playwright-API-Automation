/**
 * Delegation rules: list, read, create, revoke.
 * Sources: BRD 3.5.2.22 to 3.5.2.25; flows 2.8.12, 2.8.18.
 * Runs as: SuperAdmin. Rules only name roles created here (one pair per run of the file), so no real
 * delegation path changes; the rules end REVOKED and the roles INACTIVE.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const RULES = '/api/v1/authorization/role-assignment-rules';
const RULE = '/api/v1/authorization/role-assignment-rules/{ruleId}';
const REVOKE = '/api/v1/authorization/role-assignment-rules/{ruleId}/revoke';
const ROLES = '/api/v1/authorization/roles';
const SOME_ETAG = '"AAAAAAAAAAE="';

let assignerRoleId = '';
let targetRoleId = '';
const createdRules = new Set<string>();

async function createRole(api: ApiClient): Promise<string> {
  const res = await api.post(ROLES, {
    headers: { 'Idempotency-Key': random.uuid() },
    data: { roleCode: `QA_${random.string(10).toUpperCase()}`, roleName: `QA ${random.string(8)}`, description: 'Created by an automated API test', roleCategory: 'INTERNAL' },
  });
  await expect(res).toHaveStatus(201);
  return (await res.json()).data.roleId;
}

async function create(api: ApiClient, data: unknown, idempotencyKey: string = random.uuid()) {
  const res = await api.post(RULES, { data, headers: { 'Idempotency-Key': idempotencyKey } });
  if ([200, 201].includes(res.status())) createdRules.add((await res.json()).data.ruleId);
  return res;
}

async function current(api: ApiClient, ruleId: string) {
  const res = await api.get(RULE, { pathParams: { ruleId } });
  await expect(res).toHaveStatus(200);
  return { rule: (await res.json()).data, etag: res.headers()['etag'] ?? '' };
}

const revoke = (api: ApiClient, ruleId: string, ifMatch: string, reason = 'ADMIN_REMOVED') => api.post(REVOKE, { pathParams: { ruleId }, headers: { 'If-Match': ifMatch }, data: { reason } });

/** The rule for this scope rule, ACTIVE: created or, when an earlier test revoked it, reactivated. */
async function activeRule(api: ApiClient, scopeRule: string) {
  const body = { assignerRoleId, targetRoleId, scopeRule };
  const list = await api.get(RULES, { params: body });
  await expect(list).toHaveStatus(200);
  const existing = (await list.json()).data[0];
  if (existing) return current(api, existing.ruleId);
  const res = await create(api, body);
  await expect(res).toHaveStatus([200, 201]);
  return current(api, (await res.json()).data.ruleId);
}

// In order, in one worker: one beforeAll, and no burst over the BRD's 20 writes per user, route and minute.
test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ api }) => {
  assignerRoleId = await createRole(api);
  targetRoleId = await createRole(api);
});

test.afterAll(async ({ api }) => {
  for (const ruleId of createdRules) {
    const { rule, etag } = await current(api, ruleId);
    if (rule.status === 'ACTIVE') await revoke(api, ruleId, etag);
  }
  createdRules.clear();
  for (const roleId of [assignerRoleId, targetRoleId].filter(Boolean)) {
    const read = await api.get('/api/v1/authorization/roles/{roleId}', { pathParams: { roleId } });
    await api.post('/api/v1/authorization/roles/{roleId}/deactivate', { pathParams: { roleId }, headers: { 'If-Match': read.headers()['etag'] ?? '' } });
  }
});

test.describe('GET /api/v1/authorization/role-assignment-rules', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-114 rules are filtered by assigner, target and scope rule', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.22', 'BRD 2.8.12') }, async ({ api }) => {
    const { rule } = await activeRule(api, 'SAME_SCOPE');
    const res = await api.get(RULES, { params: { assignerRoleId, targetRoleId, scopeRule: 'SAME_SCOPE' } });
    await expect(res).toHaveStatus(200);
    const body = await res.json();
    expect(body.data).toEqual([rule]);
    expect(body.meta).toMatchObject({ page: 1, limit: 20, total: 1 });
  });

  test('AUTHORIZATION-API-115 a role id that does not exist matches no rule', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.22', 'BRD 2.8.12') }, async ({ api }) => {
    const res = await api.get(RULES, { params: { assignerRoleId: random.uuid() } });
    await expect(res).toHaveStatus(200);
    expect(await res.json()).toMatchObject({ data: [], meta: { total: 0 } });
  });

  test('AUTHORIZATION-API-116 an unsupported status is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.22') }, async ({ api }) => {
    const res = await api.get(RULES, { params: { status: 'ALL' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-117 listing rules without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.22') }, async ({ api }) => {
    const res = await api.get(RULES, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /api/v1/authorization/role-assignment-rules/{ruleId}', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-118 a rule is returned with its ETag', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.23', 'BRD 2.8.12') }, async ({ api }) => {
    const { rule, etag } = await activeRule(api, 'SAME_SCOPE');
    expect(rule).toMatchObject({ assignerRoleId, targetRoleId, scopeRule: 'SAME_SCOPE', status: 'ACTIVE', revokedAt: null, revokeReason: null });
    expect(etag).toBe(`"${rule.rowVersion}"`);
  });

  test('AUTHORIZATION-API-119 an unknown rule is not found (404 / 2013)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.23', 'BRD 2.8.12') }, async ({ api }) => {
    const res = await api.get(RULE, { pathParams: { ruleId: random.uuid() } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2013');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-120 a rule id that is not a UUID is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.23') }, async ({ api }) => {
    const res = await api.get(RULE, { pathParams: { ruleId: 'not-a-uuid' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-121 reading a rule without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.23') }, async ({ api }) => {
    const res = await api.get(RULE, { auth: 'none', pathParams: { ruleId: random.uuid() } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/role-assignment-rules', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-122 a Super Admin creates an ACTIVE delegation rule between two roles', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.24', 'BRD 2.8.12') }, async ({ api }) => {
    const body = { assignerRoleId, targetRoleId, scopeRule: 'WITHIN_ASSIGNED_SCOPE' };
    const res = await create(api, body);
    await expect(res).toHaveStatus(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ ...body, status: 'ACTIVE', revokedAt: null, revokeReason: null });
    expect(res.headers()['location']).toContain(`/api/v1/authorization/role-assignment-rules/${data.ruleId}`);
    expect(res.headers()['etag']).toBe(`"${data.rowVersion}"`);
  });

  test('AUTHORIZATION-API-123 creating a revoked rule again reactivates the same rule', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.24', 'BRD 2.8.12') }, async ({ api }) => {
    const { rule, etag } = await activeRule(api, 'CHILD_SCOPE');
    const revoked = await revoke(api, rule.ruleId, etag);
    await expect(revoked).toHaveStatus(200);
    const res = await create(api, { assignerRoleId, targetRoleId, scopeRule: 'CHILD_SCOPE' });
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toMatchObject({ ruleId: rule.ruleId, createdAt: rule.createdAt, status: 'ACTIVE', revokedAt: null, revokeReason: null });
  });

  test('AUTHORIZATION-API-124 a rule may let a role that is not protected assign itself', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 2.8.12') }, async ({ api }) => {
    const body = { assignerRoleId, targetRoleId: assignerRoleId, scopeRule: 'SAME_SCOPE' };
    const res = await create(api, body);
    await expect(res).toHaveStatus(201);
    expect((await res.json()).data).toMatchObject({ ...body, status: 'ACTIVE' });
  });

  test('AUTHORIZATION-API-125 a rule that is already active is refused (409 / 2018)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.24', 'BRD 2.8.12') }, async ({ api }) => {
    await activeRule(api, 'SAME_SCOPE');
    const res = await create(api, { assignerRoleId, targetRoleId, scopeRule: 'SAME_SCOPE' });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2018');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-126 no rule may target the protected SUPER_ADMIN role (409 / 2019)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.24', 'BRD 2.8.12') }, async ({ api }) => {
    const roles = await api.get(ROLES, { params: { search: 'SUPER_ADMIN', roleOrigin: 'SYSTEM' } });
    await expect(roles).toHaveStatus(200);
    const superAdmin = (await roles.json()).data.find((r: { roleCode: string }) => r.roleCode === 'SUPER_ADMIN');
    const res = await create(api, { assignerRoleId, targetRoleId: superAdmin.roleId, scopeRule: 'SAME_SCOPE' });
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2019');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-127 a rule for an unknown role is refused (404 / 2002)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.24', 'BRD 2.8.12') }, async ({ api }) => {
    const res = await create(api, { assignerRoleId, targetRoleId: random.uuid(), scopeRule: 'SAME_SCOPE' });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2002');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-128 an unknown scope rule is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.24') }, async ({ api }) => {
    const res = await create(api, { assignerRoleId, targetRoleId, scopeRule: 'EVERYWHERE' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-129 a rule without a target role is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.24') }, async ({ api }) => {
    const res = await create(api, { assignerRoleId, scopeRule: 'SAME_SCOPE' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-130 creating a rule without an Idempotency-Key is refused (428 / 2025)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.24', 'BRD 2.8.12') }, async ({ api }) => {
    const res = await api.post(RULES, { data: { assignerRoleId, targetRoleId, scopeRule: 'ANY_SCOPE' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-131 reusing an Idempotency-Key for a different rule is refused (409 / 2023)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.24', 'BRD 2.8.12') }, async ({ api }) => {
    const key = random.uuid();
    const first = await create(api, { assignerRoleId: targetRoleId, targetRoleId: assignerRoleId, scopeRule: 'SAME_SCOPE' }, key);
    await expect(first).toHaveStatus(201);
    const res = await create(api, { assignerRoleId: targetRoleId, targetRoleId: assignerRoleId, scopeRule: 'CHILD_SCOPE' }, key);
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('2023');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-132 creating a rule without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.24') }, async ({ api }) => {
    const res = await api.post(RULES, { auth: 'none', headers: { 'Idempotency-Key': random.uuid() }, data: { assignerRoleId: random.uuid(), targetRoleId: random.uuid(), scopeRule: 'SAME_SCOPE' } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('POST /api/v1/authorization/role-assignment-rules/{ruleId}/revoke', { tag: '@authorization' }, () => {
  test('AUTHORIZATION-API-133 revoking a rule records the reason and moves it to the REVOKED list', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.25', 'BRD 2.8.18') }, async ({ api }) => {
    const { rule, etag } = await activeRule(api, 'SAME_TENANT');
    const res = await revoke(api, rule.ruleId, etag, 'SUPERSEDED');
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(data).toMatchObject({ ruleId: rule.ruleId, status: 'REVOKED', revokeReason: 'SUPERSEDED' });
    expect(Date.parse(data.revokedAt)).not.toBeNaN();
    expect(res.headers()['etag']).not.toBe(etag);

    const listed = await api.get(RULES, { params: { assignerRoleId, targetRoleId, scopeRule: 'SAME_TENANT', status: 'REVOKED' } });
    await expect(listed).toHaveStatus(200);
    expect((await listed.json()).data.map((r: { ruleId: string }) => r.ruleId)).toEqual([rule.ruleId]);
  });

  test('AUTHORIZATION-API-134 revoking a revoked rule again keeps the original reason', { tag: ['@positive', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.25', 'BRD 2.8.18') }, async ({ api }) => {
    const { rule, etag } = await activeRule(api, 'SAME_TENANT');
    const first = await revoke(api, rule.ruleId, etag, 'SECURITY_POLICY');
    await expect(first).toHaveStatus(200);
    const res = await revoke(api, rule.ruleId, first.headers()['etag'] ?? '', 'ADMIN_REMOVED');
    await expect(res).toHaveStatus(200);
    expect((await res.json()).data).toEqual((await first.json()).data);
  });

  test('AUTHORIZATION-API-135 repeating a revoke with the old ETag is refused (412 / 2014)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.25', 'BRD 2.8.18') }, async ({ api }) => {
    const { rule, etag } = await activeRule(api, 'SAME_TENANT');
    const first = await revoke(api, rule.ruleId, etag);
    await expect(first).toHaveStatus(200);
    const res = await revoke(api, rule.ruleId, etag);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('2014');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-136 a reason outside the list is a validation error (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.25', 'BRD 2.8.18') }, async ({ api }) => {
    const res = await revoke(api, random.uuid(), SOME_ETAG, 'INVITATION_CANCELLED');
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-137 revoking an unknown rule is refused (404 / 2013)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.2.25', 'BRD 2.8.18') }, async ({ api }) => {
    const res = await revoke(api, random.uuid(), SOME_ETAG);
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('2013');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-138 revoking a rule without If-Match is refused (428 / 2025)', { tag: ['@negative', '@regression', '@destructive'], annotation: requirement('BRD 3.5.2.25', 'BRD 2.8.18') }, async ({ api }) => {
    const { rule } = await activeRule(api, 'SAME_SCOPE');
    const res = await api.post(REVOKE, { pathParams: { ruleId: rule.ruleId }, data: { reason: 'ADMIN_REMOVED' } });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('2025');
    await expect(res).toNotLeak();
  });

  test('AUTHORIZATION-API-139 revoking a rule without a token is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.2.25') }, async ({ api }) => {
    const res = await api.post(REVOKE, { auth: 'none', pathParams: { ruleId: random.uuid() }, headers: { 'If-Match': SOME_ETAG }, data: { reason: 'ADMIN_REMOVED' } });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
