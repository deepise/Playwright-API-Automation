---
name: reconcile-module
description: Reconcile a module's BRD pages against the live Swagger, propose traceability-map updates, and produce a mismatch report for the BA/API teams.
argument-hint: <module> [root page id ...]
disable-model-invocation: true
---

Reconcile BRD vs Swagger for: $ARGUMENTS

**1. Swagger** — `npm run spec:fetch`.
**2. BRD** — run `fetch-brd` for the module (root page IDs from the arguments, else the map's `brd.roots`).
**3. Map** — create `traceability/<module>.map.yaml` from `_template.map.yaml` if missing (set `brd.roots`
   to the given parent page IDs and `openApiTags` from the spec). For every
   requirement, propose a mapping (endpoints + field refs + `hash` + status). Use the requirement's
   `mentions` and the endpoint index; when a BRD term doesn't match a schema field name, map it to the
   closest field only if you are confident and say why in `notes`; otherwise use
   `status: needs-clarification`.
**4. Run** `npm run trace:reconcile -- <module> --live` and iterate on the map until the only remaining
   findings are genuine mismatches (not mapping mistakes).
**5. Report** the remaining findings grouped as:
   - **BRD has it, spec doesn't** (MAP_UNKNOWN_FIELD, BRD_MENTION_NOT_IN_SCHEMA, BRD_ENDPOINT_NOT_IN_SCHEMA)
   - **Spec has it, BRD doesn't** (SCHEMA_ENDPOINT_NO_REQ, SCHEMA_REQUIRED_FIELD_NO_REQ)
   - **BRD changed / quality** (REQ_CHANGED, BRD_QUALITY, unmapped requirements)
   Each with requirement ID, the BRD page it came from (page path), endpoint, field, and a one-line
   question to the BA or API team.
Do not generate tests in this skill.
