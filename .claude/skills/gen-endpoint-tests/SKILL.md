---
name: gen-endpoint-tests
description: Generate or update the single-endpoint spec for one OpenAPI operation, traced to a BRD section.
argument-hint: "<METHOD /path>" <module> [child page id or section heading to focus on]
disable-model-invocation: true
---

Generate/update tests for: $ARGUMENTS

**1. Swagger** — `npm run spec:fetch`, then `npm run spec:endpoint -- "<METHOD /path>" --live`.
   If the endpoint is missing from the live spec, stop and report. Also run
   `npm run spec:diff -- --endpoint="<METHOD /path>"` and note any drift vs the baseline.

**2. BRD** — run the `fetch-brd` skill for `<module>` (it walks the parent page and all child pages from
   the map's `brd.roots`). Work with requirements that concern this endpoint — only from the given child
   page/section if one was named, otherwise from any page in the module's tree.

**3. Reconcile** — make sure `traceability/<module>.map.yaml` exists (copy `traceability/_template.map.yaml`
   if not). Add or update mapping entries for the relevant requirements (endpoints, field refs,
   `hash` = contentHash, status). Run `npm run trace:reconcile -- <module> --live`; list every
   error/warning that involves this endpoint.

**4. Generate** — target file `tests/api/<domain>/<operation-id-kebab>.spec.ts`.
   - If it exists: update in place. Keep passing tests whose requirement and contract are unchanged.
     Update tests affected by drift or BRD changes (REQ_CHANGED). Remove tests only when their
     requirement or endpoint no longer exists, and list them.
   - If not: start from `templates/endpoint.spec.template.ts`.
   - Cover every template section that applies: positive (one per BRD outcome), negative (table-driven
     from required fields + BRD rules), boundary (from schema constraints), schema, auth (401 ×2 + any
     BRD authorization rule), idempotency (if it creates state and the API supports a key).
   - Apply the rules of every active domain pack (imported in CLAUDE.md).
   - Add any missing client method to `src/app/clients/<domain>/`.

**5. Verify** — `npm run typecheck && npm run trace:check && npx playwright test --list --project=api`.
   Fix until green. Do not run against the environment.

**6. Summarise** using the CLAUDE.md summary shape.
