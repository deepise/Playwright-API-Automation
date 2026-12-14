# Adopting the framework for another application

The core never changes. For a new application you change the **project profile**, the **app layer**
and the **data** — about an hour of setup, after which Claude Code does the rest.

## Checklist

1. **Copy the repo** (or use it as a template repo) and clear app-specific content:
   `src/app/clients/<domain>/` (keep `_example/`), `test-data/seeded/*.json`, `traceability/*.map.yaml`
   (keep `_template.map.yaml`), `requirements/`, `contracts/`, `tests/api/**`, `tests/e2e/**`.
2. **`config/project.config.ts`**
   - `appName`
   - `packs`: `[]` for none, or the packs that fit (e.g. `['banking']`); see `src/packs/README.md`
   - `tags.domains`: your functional areas (usually the OpenAPI tags in kebab-case)
   - `errorEnvelope`: where the error code / message / field details sit in your error responses
     (e.g. RFC 7807 problem+json → `codePath: 'type'`, `messagePath: 'title'`, `detailsPath: 'errors'`)
   - `brd.idPatterns`: regexes for the requirement IDs your BA team uses
   - optionally `sensitiveKeys`, `customFormats`, `brd.ignorePageTitlePatterns`
3. **`config/environments/<env>.ts`** — base URL, OpenAPI URL, Confluence URL/space, and only the auth
   strategies the API uses (`clientCredentials`, `userTokens` with your personas, or `apiKey`) with
   `auth.default`; `packSettings` for active packs. mTLS: add `clientCertificates` in `playwright.config.ts`.
4. **`src/app/expect.ts`** — merge only the active packs' matchers (`export const expect = coreExpect;` for none).
5. **`CLAUDE.md`** — keep one `@src/packs/<pack>/RULES.md` import line per active pack (remove the rest).
6. **Baseline + clients**
   ```bash
   npm ci && npm run spec:fetch && npm run spec:accept && npm run spec:types
   ```
   then in Claude Code: `/sync-clients`
7. **BRDs** — for each module, copy `traceability/_template.map.yaml` to `traceability/<module>.map.yaml`,
   set `brd.roots` to the **parent page ID** of that module's BRD and `openApiTags`, then
   `/reconcile-module <module>`.
8. **Seeded data** (only if some entities can't be created via the API): `test-data/seeded/<env>.json`.
9. **CI** — set the GitHub Environment variables/secrets listed in `docs/CI.md` (or use `ci/` for
   Jenkins / Azure DevOps / GitLab).
10. `npm run verify`, then `/gen-endpoint-tests "<METHOD /path>" <module>` for the first endpoint.

## What stays identical
OpenAPI ingestion + drift, BRD page-tree ingestion, reconciliation, traceability gate, flow engine with
compensation/invariants, safe retries, masking, reporting, Claude Code skills, CI pipelines.

## Writing a new pack
If several applications share a domain (e.g. e-commerce: stock reservations, order state machines,
price/tax rules), put those conventions in `src/packs/<name>/` instead of in each app — see
`src/packs/README.md`.
