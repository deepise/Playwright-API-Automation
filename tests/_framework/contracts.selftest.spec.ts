import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildEndpointIndex } from '../../src/contracts/endpoint-index';
import { dereference, type OpenApiDoc } from '../../src/contracts/openapi-loader';
import { diffIndexes } from '../../src/contracts/spec-diff';
import { ContractValidator } from '../../src/contracts/contract-validator';

const load = (f: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', f), 'utf8')) as OpenApiDoc;

test.describe('framework › contracts', () => {
  test('endpoint index flattens $refs, params and nested fields', async () => {
    const idx = buildEndpointIndex(await dereference(load('openapi.v1.json')));
    const ep = idx.endpoints['POST /transfers']!;
    expect(ep.operationId).toBe('createTransfer');
    expect(ep.security).toEqual(['oauth2']);
    expect(ep.parameters.map((p) => `${p.in}:${p.name}`)).toEqual(['header:Idempotency-Key']);
    const amount = ep.requestBody!.fields.find((f) => f.path === 'amount')!;
    expect(amount).toMatchObject({ type: 'string', required: true, format: 'decimal' });
    expect(ep.responses['201']!.fields.find((f) => f.path === 'failureReason')!.type).toBe('string|null');
  });

  test('diff classifies breaking / warning / info changes for the test suite', async () => {
    const a = buildEndpointIndex(await dereference(load('openapi.v1.json')));
    const b = buildEndpointIndex(await dereference(load('openapi.v2.json')));
    const d = diffIndexes(a, b);
    const kinds = d.changes.map((c) => `${c.severity}:${c.kind}:${c.endpoint}:${c.location ?? ''}`);

    expect(kinds).toContain('breaking:endpoint.removed:GET /transfers/{transferId}/receipt:');
    expect(kinds).toContain('info:endpoint.added:POST /transfers/{transferId}/cancel:');
    expect(kinds).toContain('breaking:field.added-required:POST /transfers:purposeCode');
    expect(kinds).toContain('warning:constraint.maxLength-changed:POST /transfers:reference');
    expect(kinds).toContain('breaking:enum.values-removed:POST /transfers:201:status');
    expect(kinds).toContain('info:field.added:GET /transfers/{transferId}:200:fee');
    expect(d.summary.breaking).toBeGreaterThanOrEqual(4);
    // Severity ordering: breaking first
    expect(d.changes[0]!.severity).toBe('breaking');
  });

  test('identical specs produce no drift', async () => {
    const a = buildEndpointIndex(await dereference(load('openapi.v1.json')));
    expect(diffIndexes(a, a).changes).toEqual([]);
  });

  test('contract validator handles OAS 3.0 nullable, formats and undocumented statuses', async () => {
    const v = new ContractValidator(await dereference(load('openapi.v1.json')));
    const ok = v.check('GET', '/transfers/{transferId}', 200, { transferId: 't1', status: 'COMPLETED', amount: '10.00', failureReason: null });
    expect(ok).toMatchObject({ checked: true, valid: true, statusDocumented: true });

    const bad = v.check('GET', '/transfers/{transferId}', 200, { transferId: 't1', status: 'UNKNOWN', amount: 10 });
    expect(bad.valid).toBe(false);
    expect(bad.errors.join('\n')).toMatch(/status|amount/);

    const undocumented = v.check('GET', '/transfers/{transferId}', 500, {});
    expect(undocumented.statusDocumented).toBe(false);
  });
});
