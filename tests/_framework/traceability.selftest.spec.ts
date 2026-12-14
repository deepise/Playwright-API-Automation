import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildEndpointIndex } from '../../src/contracts/endpoint-index';
import { dereference, type OpenApiDoc } from '../../src/contracts/openapi-loader';
import { extractRequirements } from '../../src/requirements/brd-parser';
import { parseSnapshot, storageToMarkdown } from '../../src/requirements/brd-source';
import { MappingFileSchema } from '../../src/traceability/mapping';
import { reconcile } from '../../src/traceability/reconcile';
import { scanSource } from '../../src/traceability/spec-scanner';
import { trace } from '../../src/traceability/trace';

const fixture = (f: string) => readFileSync(join(__dirname, 'fixtures', f), 'utf8');

test.describe('framework › BRD + traceability', () => {
  test('BRD parser handles explicit IDs (table + inline) and derives stable IDs for the rest', () => {
    const set = extractRequirements(parseSnapshot(fixture('brd-tree/998877.md'), 'payments'));
    const ids = set.requirements.map((r) => r.id);

    expect(ids).toEqual(expect.arrayContaining(['BRD-PAY-001', 'BRD-PAY-002', 'BRD-PAY-003', 'BRD-PAY-010']));
    expect(ids).toContain('DRV-998877-business-rules-1');      // un-numbered business rule
    expect(ids).toContain('DRV-998877-validation-rules-1');
    expect(set.requirements.find((r) => r.id === 'BRD-PAY-001')!.priority).toBe('Must');
    expect(set.requirements.find((r) => r.id === 'BRD-PAY-010')!.kind).toBe('business-rule');
    expect(set.requirements.find((r) => r.id === 'BRD-PAY-001')!.mentions.fields).toEqual(expect.arrayContaining(['sourceAccountId', 'destinationAccountId']));
    expect(set.warnings.join()).toMatch(/Mixed ID scheme/);

    // Page context from the BRD tree is carried on every requirement
    expect(set.requirements[0]!.pagePath).toBe('Payments BRD > Funds Transfer');
    expect(set.requirements[0]!.pageId).toBe('998877');

    // Re-parsing is deterministic (IDs + hashes stable)
    const again = extractRequirements(parseSnapshot(fixture('brd-tree/998877.md'), 'payments'));
    expect(again.requirements.map((r) => r.id + r.contentHash)).toEqual(set.requirements.map((r) => r.id + r.contentHash));
  });

  test('reconciliation flags BRD↔schema mismatches in both directions', async () => {
    const set = extractRequirements(parseSnapshot(fixture('brd-tree/998877.md'), 'payments'));
    const index = buildEndpointIndex(await dereference(JSON.parse(fixture('openapi.v2.json')) as OpenApiDoc));
    const remarksReq = set.requirements.find((r) => r.text.includes('remarks'))!;
    const map = MappingFileSchema.parse({
      module: 'payments', brd: { roots: [{ pageId: '900100' }] }, openApiTags: ['Payments'],
      mappings: [
        { req: 'BRD-PAY-001', endpoints: ['POST /transfers'], fields: ['request:sourceAccountId', 'request:destinationAccountId'], status: 'mapped' },
        { req: 'BRD-PAY-003', hash: 'stale-hash', endpoints: ['POST /transfers'], fields: ['request:amount'], status: 'mapped' },
        { req: remarksReq.id, endpoints: ['POST /transfers'], fields: ['request:remarks'], status: 'mapped' },
        { req: 'BRD-PAY-999', endpoints: ['POST /payments/bulk'], status: 'mapped' },
      ],
    });
    const r = reconcile('payments', [set], index, map);
    const codes = r.findings.map((f) => `${f.code}:${f.req ?? f.endpoint}:${f.field ?? ''}`);

    expect(codes).toContain(`MAP_UNKNOWN_FIELD:${remarksReq.id}:request:remarks`);          // BRD field, not in schema
    expect(codes).toContain('MAP_UNKNOWN_REQ:BRD-PAY-999:');
    expect(codes).toContain('MAP_UNKNOWN_ENDPOINT:BRD-PAY-999:');
    expect(codes).toContain('REQ_CHANGED:BRD-PAY-003:');
    expect(codes).toContain('REQ_UNMAPPED:BRD-PAY-002:');
    expect(codes).toContain('SCHEMA_ENDPOINT_NO_REQ:POST /transfers/{transferId}/cancel:'); // schema endpoint, no BRD
    expect(codes).toContain('SCHEMA_REQUIRED_FIELD_NO_REQ:POST /transfers:request:purposeCode');
    expect(r.counts.error).toBeGreaterThanOrEqual(3);
  });

  test('parent overview page yields no requirements and no warning; nested child keeps its ancestry', () => {
    const parent = extractRequirements(parseSnapshot(fixture('brd-tree/900100.md'), 'payments'));
    expect(parent.requirements).toEqual([]);
    expect(parent.warnings).toEqual([]);
    const child = extractRequirements(parseSnapshot(fixture('brd-tree/998879.md'), 'payments'));
    expect(child.requirements.map((r) => r.id)).toEqual(['BRD-PAY-020', 'BRD-PAY-001', 'DRV-998879-validation-rules-1']);
    expect(child.requirements[0]!.pagePath).toBe('Payments BRD > Third-party > Beneficiary Management');
    expect(child.requirements.at(-1)!.mentions.quantities).toContain('50 characters');
  });

  test('map schema requires numeric root page IDs', () => {
    expect(() => MappingFileSchema.parse({ module: 'x', brd: { roots: [{ pageId: 'Payments BRD' }] }, mappings: [] })).toThrow(/numeric/);
    expect(() => MappingFileSchema.parse({ module: 'x', brd: {}, mappings: [] })).toThrow(/at least one root/);
  });

  test('Confluence storage format converts to parseable markdown', () => {
    const md = storageToMarkdown('<h2>Business Rules</h2><ul><li><p>BRD-X-1: Must reject <code>amount</code> &lt;= 0</p></li></ul><table><tbody><tr><th>ID</th><th>Description</th></tr><tr><td>FR-7</td><td>Shall log audit</td></tr></tbody></table>');
    expect(md).toContain('## Business Rules');
    expect(md).toContain('- BRD-X-1: Must reject `amount` <= 0');
    expect(md).toContain('| FR-7 | Shall log audit |');
  });

  test('trace() emits tags + annotations, scanner enforces conventions', () => {
    const d = trace({ req: 'BRD-PAY-001', endpoint: 'POST /transfers', type: 'positive', suites: ['smoke', 'regression'], domain: 'payments', modifiers: ['critical'] });
    expect(d.tag).toEqual(['@positive', '@smoke', '@regression', '@payments', '@critical']);
    expect(d.annotation).toContainEqual({ type: 'requirement', description: 'BRD-PAY-001' });

    const good = `test('[BRD-PAY-001] POST /transfers › positive › moves money', trace({ req: 'BRD-PAY-001', endpoint: 'POST /transfers', type: 'positive', suites: ['smoke'], domain: 'payments' }), async () => {});`;
    expect(scanSource('x.spec.ts', good)[0]!.problems).toEqual([]);

    const bad = `test('moves money', trace({ req: 'BRD-PAY-001', endpoint: 'POST /transfers', type: 'happy', suites: [], domain: 'payments' }), async () => {});\ntest('untraced', async () => {});`;
    const problems = scanSource('x.spec.ts', bad).flatMap((t) => t.problems).join(' | ');
    expect(problems).toMatch(/invalid type "happy"/);
    expect(problems).toMatch(/no suite tag/);
    expect(problems).toMatch(/title must start with \[BRD-PAY-001\]/);
    expect(problems).toMatch(/1 test\(s\) declared without trace\(\)/);
  });
});
