/**
 * GET /api/v1/authorization/me/assignable-roles as a Sales Manager.
 * Source: BRD 3.5.2.28 (invitation actor matrix: "Manager sees Executive").
 * Runs as: Sales Manager. Read-only.
 */
import { test, expect, requirement } from '../../fixtures';

test.describe('GET /api/v1/authorization/me/assignable-roles', { tag: '@authorization' }, () => {
  test.use({ role: 'sales-manager' });

  test('AUTHORIZATION-API-019 a Sales Manager can invite a Sales Executive but nobody above', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.2.28') }, async ({ api }) => {
    const res = await api.get('/api/v1/authorization/me/assignable-roles', { params: { purpose: 'INVITATION', limit: 100 } });
    await expect(res).toHaveStatus(200);
    const codes = (await res.json()).data.map((r: { roleCode: string }) => r.roleCode);
    expect(codes).toContain('SALES_EXECUTIVE');
    expect(codes).not.toContain('SUPER_ADMIN');
    expect(codes).not.toContain('SALES_HEAD');
  });
});
