/**
 * Reading the audit trail leaves a trail.
 * Sources: BRD 2.8.20, 3.5.10.1, 3.5.10.2. Runs as: SuperAdmin.
 */
import { test, expect, requirement } from '../../fixtures';

const ME = '/api/v1/identity/me';
const EVENTS = '/api/v1/audit/events';
const EVENT = '/api/v1/audit/events/{auditEventId}';

test.describe('Audit of audit reads', { tag: '@audit' }, () => {
  test('AUDIT-E2E-001 a search and an opened event are recorded for the reader', { tag: ['@e2e', '@regression'], annotation: requirement('BRD 2.8.20', 'BRD 3.5.10.1', 'BRD 3.5.10.2') }, async ({ api }) => {
    test.setTimeout(120_000);
    const me = await api.get(ME);
    await expect(me).toHaveStatus(200);
    const actorId = (await me.json()).data.userId;
    const day = { from: new Date(Date.now() - 86_400_000).toISOString(), to: new Date(Date.now() + 60_000).toISOString() };
    const count = async (eventType: string, from: string) => {
      const res = await api.get(EVENTS, { params: { ...day, from, eventType, actorId, limit: 1 } });
      await expect(res).toHaveStatus(200);
      return (await res.json()).data.length;
    };

    const first = await api.get(EVENTS, { params: { ...day, limit: 1 } });
    await expect(first).toHaveStatus(200);
    const { auditEventId, occurredAt } = (await first.json()).data[0];
    const opened = await api.get(EVENT, { pathParams: { auditEventId } });
    await expect(opened).toHaveStatus(200);
    for (const eventType of ['AUDIT_SEARCH_PERFORMED', 'AUDIT_EVENT_VIEWED']) {
      await expect.poll(() => count(eventType, occurredAt), { message: eventType, timeout: 40_000, intervals: [3_000, 10_000] }).toBe(1);
    }
  });
});
