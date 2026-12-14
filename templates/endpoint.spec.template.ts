/* ════════════════════════════════════════════════════════════════════════════════════════════
 * TEMPLATE — SINGLE-ENDPOINT SPEC  (application-agnostic)
 * ════════════════════════════════════════════════════════════════════════════════════════════
 * Copy to:   tests/api/<domain>/<operation-id-in-kebab-case>.spec.ts
 *            e.g. operationId createResource → tests/api/<domain>/create-resource.spec.ts
 * One file per OpenAPI operation. Keep the section order; delete sections that genuinely don't
 * apply and leave a one-line comment saying why (e.g. "// idempotency: GET is naturally idempotent").
 *
 * RULES (enforced by `npm run trace:check`):
 *  • import test/expect ONLY from '@fixtures/index'
 *  • every test: literal title "[REQ-ID] METHOD /path › <type> › <behaviour>" + trace({...}) with
 *    literal values; type/suites/domain/modifiers from config/project.config.ts › tags
 *  • req IDs must exist in requirements/<module>/*.requirements.json; endpoint keys in
 *    contracts/endpoint-index.json
 *  • every created entity → cleanup.add(...) on the very next line
 *  • never assert volatile values (timestamps, generated IDs) except their format
 *  • if an active domain pack has rules (CLAUDE.md imports them), they apply on top of this template
 *
 * Placeholders: api.example.* / POST /resources / REQ-XXX-nnn / domain 'example' → replace ALL.
 * A filled-in domain example: src/packs/banking/examples/create-transfer.example.spec.ts
 * ════════════════════════════════════════════════════════════════════════════════════════════ */
import { randomUUID } from 'node:crypto';
import { test, expect, trace } from '@fixtures/index';
import { stringBoundaries } from '../src/data/factories';
import type { ResourceDraft } from '../src/app/clients';

// FILL: a valid request built from the endpoint's request schema (required fields + realistic values).
// If several specs need it, move it to src/app/data/<domain>.factory.ts.
function validBody(overrides: Partial<ResourceDraft> = {}): ResourceDraft {
  return { name: `ATF-${randomUUID().slice(0, 8)}`, description: 'created by API test', ...overrides };
}

test.describe('POST /resources', () => {                   // FILL: endpoint key

  // ─── POSITIVE ──────────────────────────────────────────────────────────────────────────────
  // One test per distinct business outcome in the BRD (not per field).
  test('[REQ-XXX-001] POST /resources › positive › creates a resource with valid input', trace({
    req: 'REQ-XXX-001', endpoint: 'POST /resources', type: 'positive', suites: ['smoke', 'regression'], domain: 'example', modifiers: ['destructive'],
  }), async ({ api, cleanup }) => {
    const body = validBody();
    const res = await api.example.createResource(body, { idempotencyKey: randomUUID() });
    expect(res).toHaveStatus(201);
    const created = res.as<{ id: string; name: string; status: string }>().body;
    cleanup.add(`delete resource ${created.id}`, () => api.example.deleteResource(created.id));

    expect(res).toMatchContract();
    expect(created.name).toBe(body.name);                   // FILL: assertions from the BRD text
    expect(created.status).toBe('ACTIVE');                  //       (echoed input, initial status, derived values…)
  });

  // ─── NEGATIVE (validation) ─────────────────────────────────────────────────────────────────
  // Table-driven: one row per required field / BRD validation rule. Codes from the spec's error
  // responses + the BRD; if the BRD gives no code, assert status + envelope only.
  const invalid: { name: string; body: Record<string, unknown>; status: number; code?: string; field?: string }[] = [
    { name: 'missing name', body: { name: undefined }, status: 400, field: 'name' },                 // FILL
    { name: 'name of wrong type', body: { name: 12345 }, status: 400, field: 'name' },               // FILL
  ];
  for (const c of invalid) {
    test(`[REQ-XXX-002] POST /resources › negative › rejects ${c.name}`, trace({
      req: 'REQ-XXX-002', endpoint: 'POST /resources', type: 'negative', suites: ['regression'], domain: 'example',
    }), async ({ api }) => {
      const res = await api.example.createResource({ ...validBody(), ...c.body } as ResourceDraft);
      expect(res).toBeApiError(c.status, c.code, c.field);
      expect(res).toMatchContract();
      expect(res).toNotLeakSensitiveData();
    });
  }

  // ─── BOUNDARY ──────────────────────────────────────────────────────────────────────────────
  // From schema constraints (minLength/maxLength/minimum/maximum/pattern) in the endpoint index.
  // When spec:diff reports constraint.*-changed, regenerate ONLY this section.
  for (const b of stringBoundaries(1, 100)) {                // FILL: from name.minLength / maxLength
    test(`[REQ-XXX-002] POST /resources › boundary › name length ${b.label}`, trace({
      req: 'REQ-XXX-002', endpoint: 'POST /resources', type: 'boundary', suites: ['regression'], domain: 'example', modifiers: ['destructive'],
    }), async ({ api, cleanup }) => {
      const res = await api.example.createResource(validBody({ name: b.value }));
      if (b.valid) {
        expect(res).toHaveStatus(201);
        const id = res.as<{ id: string }>().body.id;
        cleanup.add(`delete resource ${id}`, () => api.example.deleteResource(id));
      } else {
        expect(res).toBeApiError(400, undefined, 'name');
      }
    });
  }

  // ─── SCHEMA ────────────────────────────────────────────────────────────────────────────────
  // Every DOCUMENTED status should be reached by at least one test and match its schema.
  test('[REQ-XXX-001] POST /resources › schema › success body matches OpenAPI contract', trace({
    req: 'REQ-XXX-001', endpoint: 'POST /resources', type: 'schema', suites: ['regression'], domain: 'example', modifiers: ['destructive'],
  }), async ({ api, cleanup }) => {
    const res = await api.example.createResource(validBody());
    expect(res).toHaveStatus(201);
    const id = res.as<{ id: string }>().body.id;
    cleanup.add(`delete resource ${id}`, () => api.example.deleteResource(id));
    expect(res).toMatchContract();
  });

  // ─── AUTH ──────────────────────────────────────────────────────────────────────────────────
  // Always: no credentials → 401 and invalid credentials → 401 (for whichever auth the API uses:
  // { kind: 'raw', token } for OAuth/JWT, { kind: 'apiKey', value: 'bad' } for API keys).
  // Plus every authorization rule in the BRD (wrong persona/role → 403, other owner's data → 403/404).
  test('[REQ-XXX-001] POST /resources › auth › rejects missing credentials', trace({
    req: 'REQ-XXX-001', endpoint: 'POST /resources', type: 'auth', suites: ['smoke', 'regression'], domain: 'example',
  }), async ({ api }) => {
    const res = await api.example.createResource(validBody(), { auth: { kind: 'none' } });
    expect(res).toHaveStatus(401);
    expect(res).toNotLeakSensitiveData();
  });

  test('[REQ-XXX-001] POST /resources › auth › rejects invalid credentials', trace({
    req: 'REQ-XXX-001', endpoint: 'POST /resources', type: 'auth', suites: ['regression'], domain: 'example',
  }), async ({ api }) => {
    const res = await api.example.createResource(validBody(), { auth: { kind: 'raw', token: 'eyJhbGciOiJIUzI1NiJ9.e30.invalid' } });
    expect(res).toHaveStatus(401);
  });

  test('[REQ-XXX-003] POST /resources › auth › persona without permission is forbidden', trace({
    req: 'REQ-XXX-003', endpoint: 'POST /resources', type: 'auth', suites: ['regression'], domain: 'example',
  }), async ({ api }) => {
    const res = await api.example.createResource(validBody(), { auth: { kind: 'user', persona: 'FILL-readOnlyPersona' } });
    expect(res).toHaveStatus(403);
  });

  // ─── IDEMPOTENCY (only if the API supports an idempotency key for this operation) ──────────
  test('[REQ-XXX-004] POST /resources › idempotency › replay with the same key returns the original', trace({
    req: 'REQ-XXX-004', endpoint: 'POST /resources', type: 'idempotency', suites: ['regression'], domain: 'example', modifiers: ['destructive'],
  }), async ({ api, cleanup }) => {
    const key = randomUUID();
    const body = validBody();
    const first = await api.example.createResource(body, { idempotencyKey: key });
    const replay = await api.example.createResource(body, { idempotencyKey: key });
    expect(first).toHaveStatus(201);
    const id = first.as<{ id: string }>().body.id;
    cleanup.add(`delete resource ${id}`, () => api.example.deleteResource(id));
    expect(replay).toHaveStatus([200, 201]);
    expect(replay.as<{ id: string }>().body.id).toBe(id);
  });
});
