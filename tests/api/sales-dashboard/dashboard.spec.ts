/**
 * Sales Dashboard: one read with a section per permission.
 * Sources: BRD 3.5.11.40; flow 2.8.31. Read-only.
 * Runs as: SuperAdmin; the scope tests as Sales Head, Sales Manager and Sales Executive (BRD 2.8.31 "Who sees what").
 */
import { test, expect, requirement } from '../../fixtures';

const DASHBOARD = '/api/v1/sales/dashboard';

test.describe('GET /api/v1/sales/dashboard', { tag: '@sales-dashboard' }, () => {
  test('SALES-DASHBOARD-API-001 a Super Admin sees every section over the whole organisation', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.40', 'BRD 2.8.31') }, async ({ api }) => {
    const res = await api.get(DASHBOARD);
    await expect(res).toHaveStatus(200);
    const { data, meta } = await res.json();
    expect(meta.evaluatedAt).toBeTruthy();
    expect(data.scope).toBe('ALL');
    for (const section of ['activeClients', 'backlog', 'achievement', 'needsAttention', 'myPage', 'salesTeam', 'userManagement']) {
      expect(data[section]?.scope, section).toBe('ALL');
    }
  });

  test('SALES-DASHBOARD-API-002 the figures of a section add up', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.40', 'BRD 2.8.31') }, async ({ api }) => {
    const res = await api.get(DASHBOARD);
    await expect(res).toHaveStatus(200);
    const { activeClients, backlog, needsAttention } = (await res.json()).data;
    expect(activeClients.live + activeClients.onboarding).toBe(activeClients.total);
    expect(backlog.hot + backlog.warm + backlog.cold).toBe(backlog.total);
    expect(backlog.awaitingApproval).toBeLessThanOrEqual(backlog.total);
    expect(needsAttention.items).toHaveLength(Math.min(needsAttention.count, 100));
  });

  test('SALES-DASHBOARD-API-003 needs attention lists overdue targets before those at risk', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.40', 'BRD 2.8.31') }, async ({ api }) => {
    const res = await api.get(DASHBOARD);
    await expect(res).toHaveStatus(200);
    const statuses: string[] = (await res.json()).data.needsAttention.items.map((i: { status: string }) => i.status);
    expect(statuses).toEqual([...statuses].sort().reverse());
    for (const s of statuses) expect(['OVERDUE', 'AT_RISK']).toContain(s);
  });

  test('SALES-DASHBOARD-API-004 the achievement months run from April without a gap and have no percentage when nothing is due', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.40', 'BRD 2.8.31') }, async ({ api }) => {
    const res = await api.get(DASHBOARD);
    await expect(res).toHaveStatus(200);
    const { months } = (await res.json()).data.achievement;
    expect(months.length).toBeGreaterThan(0);
    expect(months.length).toBeLessThanOrEqual(12);
    months.forEach((m: { month: string; due: number; percent: number | null }, i: number) => {
      expect(m.month).toMatch(new RegExp(`-${String(((3 + i) % 12) + 1).padStart(2, '0')}$`));
      if (m.due === 0) expect(m.percent).toBeNull();
    });
  });

  test('SALES-DASHBOARD-API-005 a query parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.40') }, async ({ api }) => {
    const res = await api.get(DASHBOARD, { params: { period: 'Q1' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-DASHBOARD-API-006 without a token the dashboard is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.40') }, async ({ api }) => {
    const res = await api.get(DASHBOARD, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test.describe('as a Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('SALES-DASHBOARD-API-009 a Sales Head sees the achievement of the whole organisation but only their own targets', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.40', 'BRD 2.8.31') }, async ({ api }) => {
      const res = await api.get(DASHBOARD);
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data).toMatchObject({
        scope: 'ALL',
        achievement: { scope: 'ALL' },
        needsAttention: { scope: 'ALL' },
        myPage: { scope: 'OWN' },
        salesTeam: { scope: 'ALL' },
        activeClients: { scope: 'ALL' },
        backlog: { scope: 'ALL' },
        userManagement: { scope: 'ALL' },
      });
    });

    test('SALES-DASHBOARD-API-010 a Sales Head sees the same clients, backlog and users as the Super Admin', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.40', 'BRD 2.8.31') }, async ({ api, as }) => {
      const figures = async (client: typeof api) => {
        const res = await client.get(DASHBOARD);
        await expect(res).toHaveStatus(200);
        const { activeClients, backlog, userManagement } = (await res.json()).data;
        return { activeClients, backlog, userManagement };
      };
      const admin = as('super-admin');
      // Other tests create banks and users at the same time: read both back to back until nothing falls in between.
      await expect
        .poll(async () => { const [head, sa] = [await figures(api), await figures(admin)]; return JSON.stringify(head) === JSON.stringify(sa); }, { message: 'same organisation-wide sections for both', timeout: 30_000 })
        .toBe(true);
    });

  });

  test.describe('as a Sales Manager', () => {
    test.use({ role: 'sales-manager' });
    test('SALES-DASHBOARD-API-007 a Sales Manager sees the achievement of the team and their own targets, but all clients and the whole backlog', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.40', 'BRD 2.8.31') }, async ({ api }) => {
      const res = await api.get(DASHBOARD);
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data).toMatchObject({ scope: 'TEAM', achievement: { scope: 'TEAM' }, needsAttention: { scope: 'TEAM' }, myPage: { scope: 'OWN' }, activeClients: { scope: 'ALL' }, backlog: { scope: 'ALL' } });
    });

  });

  test.describe('as a Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-DASHBOARD-API-008 a Sales Executive sees only their own achievement and their own targets, but all clients and the whole backlog', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.40', 'BRD 2.8.31') }, async ({ api }) => {
      const res = await api.get(DASHBOARD);
      await expect(res).toHaveStatus(200);
      const { data } = await res.json();
      expect(data).toMatchObject({ scope: 'OWN', achievement: { scope: 'OWN' }, needsAttention: { scope: 'OWN' }, myPage: { scope: 'OWN' }, activeClients: { scope: 'ALL' }, backlog: { scope: 'ALL' } });
    });

  });
});
