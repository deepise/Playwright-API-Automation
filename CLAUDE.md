# CLAUDE.md — API test framework

You maintain the API test suite in this repo. The framework is **application-agnostic**; everything
specific to the application under test is in:

| What | Where |
|---|---|
| App name, tag vocabulary (domains), error envelope, BRD ID patterns, active packs | `config/project.config.ts` |
| Environments, auth strategies, pack settings | `config/environments/<env>.ts` |
| API clients, request builders, merged `expect` | `src/app/` |
| Domain pack rules (only if the pack is active) | `src/packs/<pack>/RULES.md` (imported below) |

Read `config/project.config.ts` at the start of every task. Use only the domains/types/suites/modifiers it defines.

## Sources of truth (always fetch fresh — never work from memory)

| What | How you get it | Where it lands |
|---|---|---|
| API contract | `npm run spec:fetch` (live OpenAPI URL from the env config) | `.cache/openapi/endpoint-index.live.json` |
| Accepted baseline | committed | `contracts/endpoint-index.json` |
| Business requirements | **Atlassian MCP** → Confluence **page tree** (parent + child pages) | `requirements/brd/<module>/<pageId>.md` + `_tree.json` → `npm run brd:ingest -- <module>` → `requirements/<module>/<pageId>.requirements.json` |
| Req ↔ endpoint mapping | you propose, humans approve | `traceability/<module>.map.yaml` |

Read endpoints with `npm run spec:endpoint -- "<METHOD /path>"` (add `--live` for the live spec).
**Do not read the raw OpenAPI JSON** unless the index lacks something you need.

### Fetching a BRD (Confluence page tree) with the Atlassian MCP
BRDs are a **parent page with child pages** (possibly grandchildren and folders), always referenced by
**page ID**. A module's roots are in `traceability/<module>.map.yaml › brd.roots`.
1. For each root page ID: fetch the page, then walk its descendants depth-first in Confluence tree
   order (use the MCP's child/descendant-page tools; traverse folders, they have no body).
   Honour `includeDescendants`, `maxDepth`, `excludePageIds`, and skip children whose title matches
   `config/project.config.ts › brd.ignorePageTitlePatterns` (record them as skipped).
2. For **every page** fetch the body **as Markdown** with its version, URL and parent, and write
   `requirements/brd/<module>/<pageId>.md` (flat, one file per page) with exactly this front-matter:
   ```
   ---
   pageId: "<id>"
   title: "<page title>"
   spaceKey: "<space key>"
   version: <page version number>
   url: "<page url>"
   fetchedAt: "<ISO timestamp>"
   source: atlassian-mcp
   module: <module>
   parentId: "<parent page id>"        # null for a root
   rootPageId: "<root page id>"
   ancestors: ["<root title>", "..."]   # titles from root down to the parent
   childCount: <number of child pages/folders>
   ---
   ```
3. Write `requirements/brd/<module>/_tree.json` (`BrdTreeManifest` in `src/requirements/types.ts`):
   every node with pageId, title, type (page|folder), parentId, depth, version, path, and `skipped` reason.
4. Run `npm run brd:ingest -- <module>` and read its warnings: Δ per page, IDs duplicated across child
   pages, stale snapshots (pages removed from the tree) and pages missing a snapshot.
5. If a task names a single child page or section, still refresh the whole module tree (cheap, and keeps
   `_tree.json` truthful), then restrict your work to that page/section.
6. If the MCP is unavailable: interactively, say so and stop — never invent requirements. In headless CI
   (`CI=true`) the workflow has already refreshed the tree with `npm run brd:fetch-rest -- <module>`; use it.

## Non-negotiable rules

1. **Templates.** New specs start from `templates/endpoint.spec.template.ts` or
   `templates/e2e-flow.spec.template.ts`. Keep section order. Replace every placeholder
   (`api.example`, `/resources`, `REQ-XXX-nnn`, domain `example`) and remove every `FILL` marker.
2. **Traceability.** Every test: literal title `[REQ-ID] METHOD /path › <type> › <behaviour>` and a
   `trace({...})` details object with *literal* values. Requirement IDs must exist in
   `requirements/**`; endpoint keys in the endpoint index. Never invent a requirement ID.
3. **No requirement → no business assertion.** Spec behaviour the BRD doesn't describe gets contract-only
   tests (status, schema, auth), listed under "Gaps" and proposed under `schemaOnly`.
4. **BRD vs spec conflict → don't pick a side.** Write the test to the BRD, add modifier `quarantine` and
   `test.fixme(...)` with a comment naming the conflict, and report it.
5. **Never weaken an assertion to make a test pass.** Never change expected statuses/codes without a BRD
   or spec reason you can cite (requirement ID or spec diff line).
6. **State:** every created entity → `cleanup.add(...)` on the next line. State-changing tests get
   `destructive`; tests using the seeded pool get `seeded`. Non-idempotent POSTs carry an idempotency key
   when the API supports one.
7. **Clients:** tests call `api.<domain>.<operationId>()`; never `request.fetch` directly. Missing operation →
   add it under `src/app/clients/<domain>/` following the conventions in `_example/example.client.ts`.
8. **Secrets/PII:** never read `.env`, never hard-code tokens, real identifiers or personal data.
9. **Baseline:** never run `npm run spec:accept` unless the prompt explicitly says to.
10. **Scope:** framework core (`src/core`, `src/contracts`, `src/requirements`, `src/traceability`,
    `src/flows`, `src/assertions`, `src/fixtures`) is application-agnostic — never put app or domain
    logic there; it belongs in `src/app/` or a pack.

## File naming & tags (detail: docs/CONVENTIONS.md)

- Single endpoint: `tests/api/<domain>/<operation-id-kebab>.spec.ts` (one file per operation)
- Flows: `tests/e2e/<flow-name-kebab>.flow.spec.ts`
- `type` / `suites` / `domain` / `modifiers`: exactly the values in `config/project.config.ts › tags`

## Definition of done (run all; fix until green)

```
npm run typecheck
npm run trace:check
npx playwright test --list --project=api --project=e2e   # specs load
npm run trace:reconcile -- <module>                      # when you touched a module
```
Do NOT run tests against the environment unless the prompt says so.

## Your final summary (always this shape)

1. **Sources** – spec version + sha (`.cache/openapi/live.meta.json`); BRD root page(s), pages used + versions.
2. **Changes** – files created/updated, tests added/updated/removed per type.
3. **Mismatches** – BRD↔spec findings (reconcile codes), each with requirement ID, page and endpoint.
4. **Gaps / questions for the BA or API team.**
5. **Commands run** and their result.

## Active domain packs
Rules of the packs listed in `config/project.config.ts › packs`. Remove the import line when a pack is
deactivated; add one per new pack.

@src/packs/banking/RULES.md
