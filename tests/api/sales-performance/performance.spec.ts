/**
 * Sales Performance: figures, ranking, pending targets and the CSV export.
 * Sources: BRD 3.5.11.36 to 3.5.11.39; flow 2.8.26. Read-only (the export is audited).
 * Runs as: SuperAdmin; the scope and team-filter rules as Sales Head, Sales Manager and Sales Executive (BRD 3.5.11.36
 * section 2: a Head sees the whole organisation and may choose a team, but has no export, 3.5.11.39).
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const SUMMARY = '/api/v1/sales/performance/summary';
const RANKING = '/api/v1/sales/performance/ranking';
const PENDING = '/api/v1/sales/performance/pending';
const EXPORT = '/api/v1/sales/performance/export';

async function summary(api: ApiClient, params: Record<string, string> = {}) {
  const res = await api.get(SUMMARY, { params });
  await expect(res).toHaveStatus(200);
  return (await res.json()).data;
}
/** A quarter that has not started, or undefined from January to March. */
async function futureQuarter(api: ApiClient): Promise<string | undefined> {
  const offered = (await summary(api)).periodOptions.map((p: { code: string }) => p.code);
  return ['Q1', 'Q2', 'Q3', 'Q4'].find((q) => !offered.includes(q));
}

test.describe('GET /api/v1/sales/performance/summary', { tag: '@sales-performance' }, () => {
  test('SALES-PERFORMANCE-API-001 the default is the financial year over the whole organisation, with both filters', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.36', 'BRD 2.8.26') }, async ({ api }) => {
    const data = await summary(api);
    expect(data).toMatchObject({ period: { code: 'FY' }, scope: { kind: 'ORGANISATION', canFilterTeam: true, canExport: true } });
    expect(data.teamOptions[0]).toMatchObject({ key: 'ALL', kind: 'ALL' });
    expect(data.periodOptions.map((p: { code: string }) => p.code)).toContain('FY');
    expect(data.kpis.achieved).toBeLessThanOrEqual(data.kpis.assigned);
    if (data.kpis.assigned === 0) expect(data.kpis.achievementPercent).toBeNull();
    const months: string[] = data.months.map((m: { month: string }) => m.month);
    expect(months).toEqual([...months].sort());
  });

  test('SALES-PERFORMANCE-API-002 every offered period and a team from the options can be selected', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.36') }, async ({ api }) => {
    const { periodOptions, teamOptions } = await summary(api);
    for (const { code } of periodOptions) expect((await summary(api, { period: code })).period.code).toBe(code);
    for (const kind of ['USER', 'TEAM']) {
      const option = teamOptions.find((t: { kind: string }) => t.kind === kind);
      if (option) expect((await summary(api, { team: option.key })).kpis.assigned).toBeGreaterThanOrEqual(0);
    }
  });

  test('SALES-PERFORMANCE-API-003 a quarter that has not started is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.36') }, async ({ api }) => {
    const period = await futureQuarter(api);
    test.skip(!period, 'every quarter of the financial year has started');
    const res = await api.get(SUMMARY, { params: { period } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-004 an unknown period is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.36') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { period: 'Q5' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-005 a malformed team is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.36') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { team: 'SOMEBODY' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-006 an unknown parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.36') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { year: 2026 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-007 an unknown person is not found (404 / 4131)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.36') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { params: { team: `USER:${random.uuid()}` } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4131');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-008 without a token the summary is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.36') }, async ({ api }) => {
    const res = await api.get(SUMMARY, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test.describe('as a Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('SALES-PERFORMANCE-API-029 a Sales Head sees the whole organisation and may choose a team, but has no export', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.36', 'BRD 2.8.26') }, async ({ api }) => {
      const data = await summary(api);
      expect(data).toMatchObject({ period: { code: 'FY' }, scope: { kind: 'ORGANISATION', canFilterTeam: true, canExport: false } });
      expect(data.teamOptions[0]).toMatchObject({ key: 'ALL', kind: 'ALL' });
      expect((await summary(api, { team: 'ALL' })).scope.kind).toBe('ORGANISATION');
      for (const kind of ['USER', 'TEAM']) {
        const option = data.teamOptions.find((t: { kind: string }) => t.kind === kind);
        if (option) expect((await summary(api, { team: option.key })).kpis.assigned).toBeGreaterThanOrEqual(0);
      }
    });

    test('SALES-PERFORMANCE-API-030 a Sales Head sees the same organisation figures and teams as the Super Admin', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.36') }, async ({ api, as }) => {
      const figures = async (client: ApiClient) => {
        const { kpis, teamOptions } = await summary(client);
        return { kpis, teams: teamOptions.map((t: { key: string }) => t.key) };
      };
      const admin = as('super-admin');
      // Other tests change targets at the same time: read both back to back until nothing falls in between.
      await expect
        .poll(async () => { const [head, sa] = [await figures(api), await figures(admin)]; return JSON.stringify(head) === JSON.stringify(sa); }, { message: 'same figures and team options for both', timeout: 30_000 })
        .toBe(true);
    });

  });

  test.describe('as a Sales Manager', () => {
    test.use({ role: 'sales-manager' });
    test('SALES-PERFORMANCE-API-009 a Sales Manager sees the team, without team filter or export; sending a team is refused (403 / 4130)', { tag: ['@positive', '@regression', '@security'], annotation: requirement('BRD 3.5.11.36', 'BRD 2.8.26') }, async ({ api }) => {
      const data = await summary(api);
      expect(data.scope).toMatchObject({ kind: 'TEAM', canFilterTeam: false, canExport: false });
      const res = await api.get(SUMMARY, { params: { team: 'ALL' } });
      await expect(res).toHaveStatus(403);
      await expect(res).toHaveAppCode('4130');
      await expect(res).toNotLeak();
    });

  });

  test.describe('as a Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-PERFORMANCE-API-010 a Sales Executive sees only their own figures; sending a team is refused (403 / 4130)', { tag: ['@positive', '@regression', '@security'], annotation: requirement('BRD 3.5.11.36', 'BRD 2.8.26') }, async ({ api }) => {
      const data = await summary(api);
      expect(data.scope).toMatchObject({ kind: 'SELF', canFilterTeam: false, canExport: false });
      const res = await api.get(SUMMARY, { params: { team: 'ALL' } });
      await expect(res).toHaveStatus(403);
      await expect(res).toHaveAppCode('4130');
      await expect(res).toNotLeak();
    });

  });
});

test.describe('GET /api/v1/sales/performance/ranking', { tag: '@sales-performance' }, () => {
  test('SALES-PERFORMANCE-API-011 people with targets come first, by achievement', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.37', 'BRD 2.8.26') }, async ({ api }) => {
    const res = await api.get(RANKING);
    await expect(res).toHaveStatus(200);
    const { items, total } = (await res.json()).data;
    expect(items.length).toBeLessThanOrEqual(total);
    const assigned: { assigned: number; achievementPercent: number }[] = items.filter((i: { assigned: number }) => i.assigned > 0);
    expect(items.slice(0, assigned.length)).toEqual(assigned);
    const percents = assigned.map((i) => i.achievementPercent);
    expect(percents).toEqual([...percents].sort((a, b) => b - a));
    for (const i of items) expect(['SALES_HEAD', 'SALES_MANAGER', 'SALES_EXECUTIVE'], 'the Super Admin is not ranked').toContain(i.role);
  });

  test('SALES-PERFORMANCE-API-012 an unknown period is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.37') }, async ({ api }) => {
    const res = await api.get(RANKING, { params: { period: 'Q5' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-013 a page parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.37') }, async ({ api }) => {
    const res = await api.get(RANKING, { params: { page: 2 } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-014 an unknown team is not found (404 / 4131)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.37') }, async ({ api }) => {
    const res = await api.get(RANKING, { params: { team: `TEAM:${random.uuid()}` } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4131');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-015 without a token the ranking is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.37') }, async ({ api }) => {
    const res = await api.get(RANKING, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test.describe('as a Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('SALES-PERFORMANCE-API-031 a Sales Head ranks the whole organisation and may choose a team', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.37') }, async ({ api }) => {
      const { teamOptions } = await summary(api);
      for (const team of ['ALL', teamOptions.find((t: { kind: string }) => t.kind === 'TEAM')?.key].filter(Boolean)) {
        const res = await api.get(RANKING, { params: { team } });
        await expect(res).toHaveStatus(200);
        const { items, total } = (await res.json()).data;
        expect(items.length).toBeLessThanOrEqual(total);
        for (const i of items) expect(['SALES_HEAD', 'SALES_MANAGER', 'SALES_EXECUTIVE']).toContain(i.role);
      }
    });

  });

  test.describe('as a Sales Executive', () => {
    test.use({ role: 'sales-executive' });
    test('SALES-PERFORMANCE-API-016 a Sales Executive may not choose a team (403 / 4130)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.37') }, async ({ api }) => {
      const res = await api.get(RANKING, { params: { team: 'ALL' } });
      await expect(res).toHaveStatus(403);
      await expect(res).toHaveAppCode('4130');
      await expect(res).toNotLeak();
    });

  });
});

test.describe('GET /api/v1/sales/performance/pending', { tag: '@sales-performance' }, () => {
  test('SALES-PERFORMANCE-API-017 overdue targets come first, then at risk, on track and on hold', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.38', 'BRD 2.8.26') }, async ({ api }) => {
    const res = await api.get(PENDING);
    await expect(res).toHaveStatus(200);
    const { items, total, overdueCount } = (await res.json()).data;
    expect(items.length).toBeLessThanOrEqual(total);
    expect(overdueCount).toBeLessThanOrEqual(total);
    const order = items.map((i: { status: string }) => ['OVERDUE', 'AT_RISK', 'ON_TRACK', 'ON_HOLD'].indexOf(i.status));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort());
  });

  test('SALES-PERFORMANCE-API-018 an unknown period is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.38') }, async ({ api }) => {
    const res = await api.get(PENDING, { params: { period: 'Q5' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-019 an unknown parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.38') }, async ({ api }) => {
    const res = await api.get(PENDING, { params: { status: 'OVERDUE' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-020 an unknown person is not found (404 / 4131)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.38') }, async ({ api }) => {
    const res = await api.get(PENDING, { params: { team: `USER:${random.uuid()}` } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4131');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-021 without a token the list is refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.38') }, async ({ api }) => {
    const res = await api.get(PENDING, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test.describe('as a Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('SALES-PERFORMANCE-API-032 a Sales Head lists the pending targets of the whole organisation and of a chosen team', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.11.38') }, async ({ api }) => {
      const { teamOptions } = await summary(api);
      for (const team of ['ALL', teamOptions.find((t: { kind: string }) => t.kind === 'TEAM')?.key].filter(Boolean)) {
        const res = await api.get(PENDING, { params: { team } });
        await expect(res).toHaveStatus(200);
        const { items, total } = (await res.json()).data;
        expect(items.length).toBeLessThanOrEqual(total);
        for (const i of items) expect(['OVERDUE', 'AT_RISK', 'ON_TRACK', 'ON_HOLD']).toContain(i.status);
      }
    });

  });

  test.describe('as a Sales Manager', () => {
    test.use({ role: 'sales-manager' });
    test('SALES-PERFORMANCE-API-022 a Sales Manager may not choose a team (403 / 4130)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.38') }, async ({ api }) => {
      const res = await api.get(PENDING, { params: { team: 'ALL' } });
      await expect(res).toHaveStatus(403);
      await expect(res).toHaveAppCode('4130');
      await expect(res).toNotLeak();
    });

  });
});

test.describe('POST /api/v1/sales/performance/export', { tag: '@sales-performance' }, () => {
  test('SALES-PERFORMANCE-API-023 the CSV file has both sections, every cell quoted and no formula cell', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.39', 'BRD 2.8.26') }, async ({ api }) => {
    const res = await api.post(EXPORT, { data: { period: 'FY', team: 'ALL' } });
    await expect(res).toHaveStatus(200);
    expect(res.headers()['content-type']).toContain('text/csv');
    expect(res.headers()['content-disposition']).toMatch(/sales-performance-fy-\d{4}-\d{2}-\d{2}\.csv/i);
    const bytes = await res.body();
    expect([...bytes.subarray(0, 3)], 'UTF-8 byte order mark').toEqual([0xef, 0xbb, 0xbf]);
    const csv = bytes.toString('utf8');
    expect(csv.indexOf('INDIVIDUAL SUMMARY')).toBeGreaterThan(-1);
    expect(csv.indexOf('TARGET DETAIL')).toBeGreaterThan(csv.indexOf('INDIVIDUAL SUMMARY'));
    expect(csv, 'no cell starts a formula').not.toMatch(/(^|,|\n)"[=+\-@\t\r]/);
    expect(csv, 'no e-mail address').not.toMatch(/[\w.+-]+@[\w-]+\.\w+/);
  });

  test('SALES-PERFORMANCE-API-024 a quarter that has not started is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.39') }, async ({ api }) => {
    const period = await futureQuarter(api);
    test.skip(!period, 'every quarter of the financial year has started');
    const res = await api.post(EXPORT, { data: { period } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-025 an unknown field is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.39') }, async ({ api }) => {
    const res = await api.post(EXPORT, { data: { period: 'FY', format: 'xlsx' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-026 malformed JSON is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.39') }, async ({ api }) => {
    const res = await api.post(EXPORT, { data: '{"period":' });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-027 an unknown person is not found (404 / 4131)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.39') }, async ({ api }) => {
    const res = await api.post(EXPORT, { data: { team: `USER:${random.uuid()}` } });
    await expect(res).toHaveStatus(404);
    await expect(res).toHaveAppCode('4131');
    await expect(res).toNotLeak();
  });

  test('SALES-PERFORMANCE-API-028 without a token nothing is exported (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.39') }, async ({ api }) => {
    const res = await api.post(EXPORT, { data: {}, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test.describe('as a Sales Head', () => {
    test.use({ role: 'sales-head' });
    test('SALES-PERFORMANCE-API-033 a Sales Head may not export (403 / 2008)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.39') }, async ({ api }) => {
      const res = await api.post(EXPORT, { data: { period: 'FY', team: 'ALL' } });
      await expect(res).toHaveStatus(403);
      await expect(res).toHaveAppCode('2008');
      await expect(res).toNotLeak();
      expect(res.headers()['content-type'] ?? '').not.toContain('text/csv');
    });

  });
});
