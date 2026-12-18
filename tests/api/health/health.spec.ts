/**
 * Health overview and the two orchestrator probes.
 * Sources: BRD 3.2.9; the spec. Runs as: SuperAdmin (overview) and without a login (probes).
 */
import { test, expect, requirement } from '../../fixtures';

const HEALTH = '/health';
const LIVE = '/health/live';
const READY = '/health/ready';

test.describe('GET /health', { tag: '@health' }, () => {
  test('HEALTH-API-001 a signed-in user gets the overview', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.2.9') }, async ({ api }) => {
    const res = await api.get(HEALTH);
    await expect(res).toHaveStatus(200);
  });

  test('HEALTH-API-002 without a token the overview is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.2.9') }, async ({ api }) => {
    const res = await api.get(HEALTH, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('HEALTH-API-003 with an invalid token the overview is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.2.9') }, async ({ api }) => {
    const res = await api.get(HEALTH, { auth: 'invalid' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('GET /health/live', { tag: '@health' }, () => {
  test('HEALTH-API-004 the liveness probe answers without a login', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.2.9') }, async ({ api }) => {
    const res = await api.get(LIVE, { auth: 'none' });
    await expect(res).toHaveStatus(200);
  });
});

test.describe('GET /health/ready', { tag: '@health' }, () => {
  test('HEALTH-API-005 the readiness probe answers without a login and names no dependency', { tag: ['@positive', '@smoke', '@regression', '@security'], annotation: requirement('BRD 3.2.9') }, async ({ api }) => {
    const res = await api.get(READY, { auth: 'none' });
    await expect(res).toHaveStatus(200);
    const { data } = await res.json();
    expect(Object.keys(data).sort()).toEqual(['status', 'timestamp']);
    expect(data.status).toBe('ok');
    expect(Number.isNaN(Date.parse(data.timestamp))).toBe(false);
  });
});
