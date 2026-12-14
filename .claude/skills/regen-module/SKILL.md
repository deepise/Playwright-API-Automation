---
name: regen-module
description: Regenerate/realign every spec of a module after a Swagger (OpenAPI) change, driven by the spec diff.
argument-hint: <module> [OpenAPI tag, defaults to module's openApiTags]
disable-model-invocation: true
---

Regenerate the suite for module: $ARGUMENTS

**1. Swagger** — `npm run spec:fetch && npm run spec:diff`. Read `reports/spec-diff/spec-diff.json`.
   Keep only changes on endpoints whose tags are in `traceability/<module>.map.yaml › openApiTags`.
   If there are none, report "no drift for <module>" and stop.

**2. BRD** — run the `fetch-brd` skill for `<module>` (whole page tree from the map's `brd.roots`).
   Note requirements added / removed / reworded per page, new or removed child pages, and stale snapshots.

**3. Reconcile** — `npm run trace:reconcile -- <module> --live`. Update the map for endpoint
   renames/removals and new fields. Do not delete mappings for removed endpoints: set
   `status: needs-clarification` with a note.

**4. Regenerate**, per changed endpoint, by `testImpact` from the diff:
   - `update-tests` → fix every affected spec listed under "Affected specs" (removed fields, type/enum
     changes, new required fields → add them to `validBody()` and add a negative "missing <field>" row).
   - `review-boundaries` → regenerate only the BOUNDARY section from the new constraints.
   - `add-tests` → new endpoint: create its spec from `templates/endpoint.spec.template.ts`
     (contract-only tests if no requirement maps to it); new field/status → add coverage.
   - Endpoint removed → delete its spec file and any flow step using it; list them.
   Then update `src/app/clients/<domain>/` (and `src/app/clients/index.ts`) to match the spec.

**5. Flows** — find `tests/e2e/*.flow.spec.ts` whose `endpoint` lists include changed endpoints; update
   the affected steps (keep compensation/invariants intact).

**6. Verify** — `npm run typecheck && npm run trace:check && npx playwright test --list`.
   Do NOT run `spec:accept`; the PR reviewer does that after approving.

**7. Summarise** (CLAUDE.md shape) plus a table: diff change → action taken → file.
