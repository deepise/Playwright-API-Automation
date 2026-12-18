/**
 * The organisation's legal and bank details that the payment mail carries.
 * Sources: BRD 3.5.11.25, 3.5.11.26; flow 2.8.24.
 * Runs as: SuperAdmin.
 *
 * There is one shared record and it is real configuration, so no test changes it: the only accepted save sends back
 * exactly what was read. The tests are skipped when the details were never saved.
 */
import { test, expect, random, requirement, type ApiClient } from '../../fixtures';

const DETAILS = '/api/v1/sales/organisation-details';
const STALE = `"od1.${'A'.repeat(43)}"`;

/** The saved record as a save body, with its ETag. */
async function saved(api: ApiClient) {
  const res = await api.get(DETAILS);
  test.skip(res.status() === 409, 'the organisation details were never saved in this environment');
  await expect(res).toHaveStatus(200);
  const { version, updatedAt, ...body } = (await res.json()).data;
  return { body, version: version as string, updatedAt, etag: res.headers()['etag'] ?? '' };
}
const save = (api: ApiClient, etag: string, data: unknown) => api.put(DETAILS, { data, headers: { 'If-Match': etag } });

test.describe('GET /api/v1/sales/organisation-details', { tag: '@sales-organisation-details' }, () => {
  test('SALES-ORGANISATION-DETAILS-API-001 the details carry the bank account and the version as ETag', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.25', 'BRD 2.8.24') }, async ({ api }) => {
    const { body, version, etag } = await saved(api);
    expect(body.legalName).toBeTruthy();
    for (const field of ['beneficiaryName', 'bankName', 'branch', 'accountNumber', 'ifsc', 'accountType']) expect(Boolean(body.bank[field]), field).toBe(true);
    expect(/^[0-9]{9,18}$/.test(body.bank.accountNumber), 'the account number is not masked').toBe(true);
    expect(version).toMatch(/^od1\./);
    expect(etag).toBe(`"${version}"`);
  });

  test('SALES-ORGANISATION-DETAILS-API-002 without a token the details are refused (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.25') }, async ({ api }) => {
    const res = await api.get(DETAILS, { auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });

  test('SALES-ORGANISATION-DETAILS-API-003 a query parameter is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.25') }, async ({ api }) => {
    const res = await api.get(DETAILS, { params: { x: '1' } });
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });
});

test.describe('PUT /api/v1/sales/organisation-details', { tag: '@sales-organisation-details' }, () => {
  test('SALES-ORGANISATION-DETAILS-API-004 saving the unchanged details succeeds and changes nothing', { tag: ['@positive', '@smoke', '@regression'], annotation: requirement('BRD 3.5.11.26') }, async ({ api }) => {
    const { body, etag } = await saved(api);
    const res = await save(api, etag, body);
    await expect(res).toHaveStatus(200);
    const after = await saved(api);
    expect(JSON.stringify(after.body) === JSON.stringify(body), 'the details are unchanged').toBe(true);
  });

  test('SALES-ORGANISATION-DETAILS-API-005 a stale If-Match is refused (412 / 4122)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.26') }, async ({ api }) => {
    const { body } = await saved(api);
    const res = await save(api, STALE, body);
    await expect(res).toHaveStatus(412);
    await expect(res).toHaveAppCode('4122');
    await expect(res).toNotLeak();
  });

  test('SALES-ORGANISATION-DETAILS-API-006 the If-Match is required once the details exist (428 / 4104)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.26') }, async ({ api }) => {
    const { body } = await saved(api);
    const res = await api.put(DETAILS, { data: body });
    await expect(res).toHaveStatus(428);
    await expect(res).toHaveAppCode('4104');
    await expect(res).toNotLeak();
  });

  test('SALES-ORGANISATION-DETAILS-API-007 a malformed If-Match is refused (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.26') }, async ({ api }) => {
    const { body } = await saved(api);
    const res = await save(api, 'abc', body);
    await expect(res).toHaveStatus(400);
    await expect(res).toHaveAppCode('0001');
    await expect(res).toNotLeak();
  });

  test('SALES-ORGANISATION-DETAILS-API-008 each field is validated, and the answer never repeats the value (400 / 0001)', { tag: ['@negative', '@regression'], annotation: requirement('BRD 3.5.11.26') }, async ({ api }) => {
    const { body } = await saved(api);
    // The stale If-Match makes sure that nothing is saved, whatever the validation does.
    const marker = `QA${random.string(10)}`;
    const bad: Record<string, unknown> = {
      'no legal name': { ...body, legalName: undefined },
      'legal name over 200 characters': { ...body, legalName: 'Q'.repeat(201) },
      'no bank': { ...body, bank: undefined },
      'account number too short': { ...body, bank: { ...body.bank, accountNumber: '12345678' } },
      'account number with letters': { ...body, bank: { ...body.bank, accountNumber: marker } },
      'malformed IFSC': { ...body, bank: { ...body.bank, ifsc: marker } },
      'unknown account type': { ...body, bank: { ...body.bank, accountType: marker } },
      'malformed GSTIN': { ...body, gstin: marker },
      'malformed PAN': { ...body, pan: marker },
      'malformed CIN': { ...body, cin: marker },
      'malformed PIN code': { ...body, pincode: '012345' },
      'malformed e-mail': { ...body, billingEmail: marker },
      'unknown field': { ...body, extra: true },
    };
    for (const [name, data] of Object.entries(bad)) {
      await test.step(name, async () => {
        const res = await save(api, STALE, data);
        await expect(res).toHaveStatus(400);
        await expect(res).toHaveAppCode('0001');
        await expect(res).toNotLeak([marker]);
      });
    }
  });

  test('SALES-ORGANISATION-DETAILS-API-009 without a token nothing is saved (401 / 1020)', { tag: ['@negative', '@regression', '@security'], annotation: requirement('BRD 3.5.11.26') }, async ({ api }) => {
    const res = await api.put(DETAILS, { data: {}, auth: 'none' });
    await expect(res).toHaveStatus(401);
    await expect(res).toHaveAppCode('1020');
    await expect(res).toNotLeak();
  });
});
