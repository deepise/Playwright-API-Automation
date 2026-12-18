/**
 * Which notifications a user receives on each channel.
 * Sources: BRD 3.5.9.7, 3.5.9.8; flow 2.8.19.
 * Runs as: SuperAdmin, on the user's own settings.
 *
 * The one test that saves a preference picks a target without a saved value, saves the value that already applies and
 * resets it, so what the user receives never changes. The PUT tests share the user's settings, so they run one after
 * another.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const PREFERENCES = '/api/v1/notifications/preferences';

interface Preference {
  preferenceScope: 'TYPE' | 'CATEGORY';
  notificationType: string | null;
  category: string | null;
  channel: string;
  effectiveEnabled: boolean;
  userPreference: boolean | null;
  isMandatory: boolean;
  isConfigurable: boolean;
  preferenceId: string | null;
  rowVersion: string | null;
  source: string;
}

async function preferences(api: ApiClient): Promise<Preference[]> {
  const res = await api.get(PREFERENCES);
  await expect(res).toHaveStatus(200);
  return (await res.json()).data.preferences;
}
const same = (a: Preference) => (b: Preference) => a.preferenceScope === b.preferenceScope && a.channel === b.channel && (a.preferenceScope === 'TYPE' ? a.notificationType === b.notificationType : a.category === b.category);
const item = (p: Preference, isEnabled: unknown, rowVersion: string | null = p.rowVersion) => ({
  preferenceScope: p.preferenceScope,
  ...(p.preferenceScope === 'TYPE' ? { notificationType: p.notificationType } : { category: p.category }),
  channel: p.channel,
  isEnabled,
  rowVersion,
});
const save = (api: ApiClient, ...items: unknown[]) => api.put(PREFERENCES, { data: { preferences: items } });

test.describe('GET /api/v1/notifications/preferences', { tag: '@notifications' }, () => {
  test('NOTIFICATIONS-API-033 the settings list every target; mandatory channels are on and locked', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.9.7', 'BRD 2.8.19') }, async ({ api }) => {
    const all = await preferences(api);
    expect(all.length).toBeGreaterThan(0);
    for (const p of all.filter((x) => x.isMandatory)) expect(p).toMatchObject({ isConfigurable: false, effectiveEnabled: true, source: 'MANDATORY_CHANNEL' });
    const alert = all.find((p) => p.notificationType === 'SECURITY_ALERT' && p.channel === 'IN_APP');
    expect(alert?.isMandatory).toBe(true);
  });

  test('NOTIFICATIONS-API-034 a target that was never saved has no row of its own', { tag: ['@positive', '@regression'], annotation: requirement('BRD 3.5.9.7') }, async ({ api }) => {
    for (const p of (await preferences(api)).filter((x) => x.preferenceId === null)) expect(p).toMatchObject({ rowVersion: null, userPreference: null });
  });

  test('NOTIFICATIONS-API-035 without a token the settings are refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.9.7') }, async ({ api }) => {
    const res = await api.get(PREFERENCES, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});

test.describe('PUT /api/v1/notifications/preferences', { tag: '@notifications' }, () => {
  // One user's settings: 036 and 038 pick the same unsaved target, so in parallel 038 could read 036's value.
  // In order, one worker; a failure does not skip the others.
  test.describe.configure({ mode: 'default' });

  test('NOTIFICATIONS-API-036 a preference is saved, needs its row version to change and goes back to the default', { tag: ['@positive', '@smoke', '@regression', '@destructive'], annotation: requirement('BRD 3.5.9.8', 'BRD 2.8.19') }, async ({ api }) => {
    const before = (await preferences(api)).find((p) => p.isConfigurable && p.preferenceId === null);
    test.skip(!before, 'every configurable target already has a saved value');
    const target = before!;
    const res = await save(api, item(target, target.effectiveEnabled));
    await expect(res).toHaveStatus(200);
    const stored = ((await res.json()).data.preferences as Preference[]).find(same(target))!;
    try {
      expect(stored).toMatchObject({ userPreference: target.effectiveEnabled, effectiveEnabled: target.effectiveEnabled });
      expect(stored.source).toMatch(/_OVERRIDE$/);
      expect(stored.rowVersion).toBeTruthy();
      const blind = await save(api, item(stored, target.effectiveEnabled, null));
      await expect(blind).toHaveStatus(409);
      await expect(blind).toHaveAppCode('6007');
      await expect(blind).toNotLeak();
    } finally {
      const reset = await save(api, item(stored, null));
      await expect(reset).toHaveStatus(200);
    }
    expect((await preferences(api)).find(same(target))).toMatchObject({ userPreference: null, effectiveEnabled: target.effectiveEnabled, source: target.source });
  });

  test('NOTIFICATIONS-API-037 a mandatory channel cannot be changed, not even to its own value (409 / 6006)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.8', 'BRD 2.8.19') }, async ({ api }) => {
    const locked = (await preferences(api)).find((p) => p.isMandatory)!;
    const res = await save(api, item(locked, true));
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('6006');
    await expect(res).toNotLeak();
  });

  test('NOTIFICATIONS-API-038 one invalid item refuses the whole request (409 / 6006)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.8') }, async ({ api }) => {
    const all = await preferences(api);
    const free = all.find((p) => p.isConfigurable && p.preferenceId === null);
    test.skip(!free, 'every configurable target already has a saved value');
    const res = await save(api, item(free!, free!.effectiveEnabled), item(all.find((p) => p.isMandatory)!, true));
    await expect(res).toHaveStatus(409);
    await expect(res).toHaveAppCode('6006');
    await expect(res).toNotLeak();
    expect((await preferences(api)).find(same(free!))?.userPreference, 'nothing was saved').toBeNull();
  });

  test('NOTIFICATIONS-API-039 invalid bodies are refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.9.8') }, async ({ api }) => {
    const ok = { preferenceScope: 'TYPE', notificationType: 'REPORT_READY', channel: 'IN_APP', isEnabled: true };
    const bad: Record<string, unknown[]> = {
      'no items': [],
      'duplicate target': [ok, ok],
      'over 100 items': Array.from({ length: 101 }, () => ok),
      'unknown type': [{ ...ok, notificationType: `QA_${random.digits(8)}` }],
      'unknown channel': [{ ...ok, channel: 'FAX' }],
      'type scope without a type': [{ ...ok, notificationType: undefined }],
      'category scope without a category': [{ preferenceScope: 'CATEGORY', channel: 'EMAIL', isEnabled: true }],
      'isEnabled is text': [{ ...ok, isEnabled: 'yes' }],
      'unknown field': [{ ...ok, extra: true }],
    };
    for (const [name, items] of Object.entries(bad)) {
      await test.step(name, async () => {
        const res = await save(api, ...items);
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak();
      });
    }
  });

  test('NOTIFICATIONS-API-040 without a token nothing is saved (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.9.8') }, async ({ api }) => {
    const res = await api.put(PREFERENCES, { data: { preferences: [] }, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
