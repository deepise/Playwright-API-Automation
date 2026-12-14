---
name: review-drift
description: Read-only review of existing tests in a folder against the latest Swagger and BRD; reports drift without changing tests.
argument-hint: <tests folder, e.g. tests/api/payments> [module]
disable-model-invocation: true
---

Review tests in $ARGUMENTS against the latest Swagger and flag drift. **Read-only: do not edit any spec.**

**1. Swagger** — `npm run spec:fetch && npm run spec:diff`.
**2. BRD** — run `fetch-brd` for the module (infer it from the folder name if not given; the page tree
   comes from `traceability/<module>.map.yaml › brd.roots`), then `npm run trace:reconcile -- <module> --live`.
**3. Static checks** — `npm run trace:check -- --dir=<folder>`.
**4. Review every spec in the folder** against the live endpoint index and the requirements:
   - requests sending fields that no longer exist / missing new required fields
   - asserted statuses, enum values or error codes not in the live spec
   - boundary values that no longer match min/max/length/pattern
   - tests tied to REQ_CHANGED or removed requirements, or to child pages that left the BRD tree
   - documented statuses / endpoints in this domain with no test (coverage gaps)
   - convention violations (missing cleanup, no idempotency key where the API supports one, assertions on
     volatile values, plus rules of active domain packs)

**5. Write** `reports/drift-review/<folder-slug>.md`: a table with
   `severity | spec file:line | test title | finding | evidence (diff line / requirement) | suggested fix`,
   then a "Coverage gaps" list and a "Questions for BA/API team" list. Severity: `breaking` (test will fail
   or assert wrong behaviour), `stale` (passes but tests outdated behaviour), `gap`, `style`.

**6. Summarise** the counts by severity and the top 5 issues. Suggest the exact `/regen-module` or
   `/gen-endpoint-tests` command that would fix each breaking issue.
