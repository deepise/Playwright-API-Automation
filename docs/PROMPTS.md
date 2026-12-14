# Ready-made prompts for Claude Code

Each prompt is a project **slash command** in `.claude/skills/<name>/SKILL.md`, so day to day you type the
short form. The long forms are self-contained copies for contexts without the skills (another repo, a
scheduler, a teammate's setup). Every prompt covers the **BRD page-tree fetch**, the **Swagger fetch**,
the **template** and the **output location/naming**.

Placeholders: `<module>` = a module with `traceability/<module>.map.yaml`; `<parentPageId>` = numeric
Confluence ID of the BRD's parent page; `<childPageId>` = one child page to focus on. Examples use the
current banking app (module `payments`, parent page `900100`).

---

## 1. Generate / update tests for one endpoint

**Short:** `/gen-endpoint-tests "POST /transfers" payments 998877`   *(998877 = child page to focus on; optional)*

**Long:**
```text
Generate or update tests for endpoint "POST /transfers" (module: payments), focusing on BRD child page 998877. Follow CLAUDE.md.
1. SWAGGER: `npm run spec:fetch`, then `npm run spec:endpoint -- "POST /transfers" --live` and `npm run spec:diff -- --endpoint="POST /transfers"`.
2. BRD: with the Atlassian MCP, walk the page tree under the parent page(s) in traceability/payments.map.yaml › brd.roots (e.g. 900100): write every page to requirements/brd/payments/<pageId>.md with the CLAUDE.md front-matter and write _tree.json; run `npm run brd:ingest -- payments`. Use requirements from child page 998877 that concern this endpoint.
3. RECONCILE: update traceability/payments.map.yaml for those requirements (endpoints, field refs, hash, status); run `npm run trace:reconcile -- payments --live` and list findings for this endpoint.
4. TEMPLATE: create/update tests/api/payments/create-transfer.spec.ts from templates/endpoint.spec.template.ts (replace every placeholder) — positive, negative, boundary, schema, auth, idempotency sections; literal titles "[REQ-ID] POST /transfers › <type> › <behaviour>" with trace({...}); apply active pack rules. Add missing client methods in src/app/clients/payments/.
5. VERIFY: `npm run typecheck && npm run trace:check && npx playwright test --list --project=api`. Don't run against the environment.
6. Summarise: sources (spec version/sha, BRD pages + versions), changes, mismatches, gaps/questions, commands run.
```

---

## 2. Regenerate a module after a Swagger change

**Short:** `/regen-module payments`

**Long:**
```text
Regenerate the test suite for module "payments" after an OpenAPI change. Follow CLAUDE.md.
1. SWAGGER: `npm run spec:fetch && npm run spec:diff`; read reports/spec-diff/spec-diff.json and keep changes on endpoints tagged with traceability/payments.map.yaml › openApiTags.
2. BRD: with the Atlassian MCP, re-walk the page tree under the map's brd.roots → requirements/brd/payments/<pageId>.md + _tree.json → `npm run brd:ingest -- payments`; note requirements added/removed/reworded per page and child pages added/removed.
3. RECONCILE: `npm run trace:reconcile -- payments --live`; update the map (removed endpoints → needs-clarification, never deleted).
4. TEMPLATE: per change, by testImpact — update-tests: fix affected specs; review-boundaries: regenerate only BOUNDARY sections; add-tests: new spec from templates/endpoint.spec.template.ts at tests/api/payments/<operation-id-kebab>.spec.ts; endpoint removed: delete its spec + flow steps. Update src/app/clients/payments/ and tests/e2e/*.flow.spec.ts touching changed endpoints.
5. VERIFY: `npm run typecheck && npm run trace:check && npx playwright test --list`. Do NOT run spec:accept.
6. Summarise with a table: diff change → action → file.
```

---

## 3. Build a chained E2E flow

**Short:** `/build-e2e-flow account-lifecycle accounts -- create customer → open account → fund → transfer to second account → verify balances → close account`

**Long:**
```text
Build a chained E2E test "account-lifecycle" (module: accounts) for the flow:
create customer → open account → fund → transfer to second account → verify balances → close account. Follow CLAUDE.md.
1. SWAGGER: `npm run spec:fetch`; map each step to exactly one operation and show it with `npm run spec:endpoint -- "<METHOD /path>" --live`. If a step (or a compensation, e.g. a reversal) has no operation, stop and ask.
2. BRD: with the Atlassian MCP, walk the page tree under traceability/accounts.map.yaml › brd.roots → requirements/brd/accounts/ + _tree.json → `npm run brd:ingest -- accounts`; collect requirement IDs per step (from whichever child pages describe it) and any rollback/atomicity/limit rules.
3. DESIGN: table of step → endpoint → requirement IDs → compensation → resolveOutcome; list invariants (nothing left behind after rollback, state restored to baseline, plus active pack rules).
4. TEMPLATE: create tests/e2e/account-lifecycle.flow.spec.ts from templates/e2e-flow.spec.template.ts — typed Ctx, one shared Flow builder, cleanup.add after every create, a happy-path variant, and one injected-failure variant per state-changing step using insertBefore/replace + run({ expectFailureAt, expectedError }).
5. VERIFY: `npm run typecheck && npm run trace:check && npx playwright test --list --project=e2e`.
6. Summarise including the design table.
```

---

## 4. Review existing tests against the latest Swagger (read-only)

**Short:** `/review-drift tests/api/payments payments`

**Long:**
```text
Review the tests in tests/api/payments against the latest Swagger and BRD and flag drift. READ-ONLY: do not edit specs. Follow CLAUDE.md.
1. SWAGGER: `npm run spec:fetch && npm run spec:diff`.
2. BRD: with the Atlassian MCP, re-walk the page tree under traceability/payments.map.yaml › brd.roots → requirements/brd/payments/ + _tree.json → `npm run brd:ingest -- payments`; then `npm run trace:reconcile -- payments --live`.
3. STATIC: `npm run trace:check -- --dir=tests/api/payments`.
4. Compare every spec (templates/endpoint.spec.template.ts is the expected shape) with the live endpoint index and requirements: removed/new required fields, statuses/enums/error codes not in spec, stale boundaries, REQ_CHANGED/removed requirements, requirements from child pages that left the tree, coverage gaps, convention violations.
5. OUTPUT: reports/drift-review/tests-api-payments.md — table: severity (breaking|stale|gap|style) | file:line | test | finding | evidence | suggested fix; plus "Coverage gaps" and "Questions for BA/API team".
6. Summarise counts and the top 5 issues, with the /regen-module or /gen-endpoint-tests command that fixes each breaking one.
```

---

## 5. Reconcile BRD vs Swagger (no test generation)

**Short:** `/reconcile-module payments 900100`   *(900100 = parent page ID; omit if the map already has it)*

**Long:**
```text
Reconcile the BRD for module "payments" (parent Confluence page 900100 and all its child pages) against the live Swagger. Do not generate tests. Follow CLAUDE.md.
1. SWAGGER: `npm run spec:fetch`.
2. BRD: with the Atlassian MCP, walk the page tree under 900100 → requirements/brd/payments/<pageId>.md per page + _tree.json → `npm run brd:ingest -- payments`.
3. MAP: create/update traceability/payments.map.yaml from traceability/_template.map.yaml (brd.roots: 900100; openApiTags from the spec). Map every requirement to endpoints + field refs with hash and status; use needs-clarification when a BRD term has no confident schema match.
4. RUN `npm run trace:reconcile -- payments --live` and iterate until only genuine mismatches remain.
5. REPORT findings grouped as: BRD has it / spec doesn't; spec has it / BRD doesn't; BRD changed or low quality — each with requirement ID, BRD page path, endpoint, field and a one-line question for the BA or API team.
```

---

### Helpers
- `/fetch-brd <module> [parentPageId ...] [focus]` — snapshot a BRD page tree + extract requirements.
- `/sync-clients [domain]` — align `src/app/clients` with the spec.

### Running prompts unattended
- Locally/cron: `claude -p "/regen-module payments" --allowedTools "..."` (see ci/*).
- GitHub: `claude-test-maintenance.yml` → *Run workflow* → prompt `/review-drift tests/api/payments payments`.
