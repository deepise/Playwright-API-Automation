# API Test Framework (Playwright + TypeScript)

An **application-agnostic** API test automation framework. **Claude Code** generates and maintains the
specs from two live sources of truth — the **OpenAPI (Swagger) JSON** fetched by URL and the **BRD page
trees in Confluence** fetched through the **Atlassian MCP** — using fixed templates, so everything it
produces is consistent, traceable and reviewable.

Currently configured for: **Banking Platform** (`config/project.config.ts`, with the `banking` pack active).
To use it for another application, see [docs/ADOPTING.md](docs/ADOPTING.md).

## Three layers

```
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│ PROJECT PROFILE   config/project.config.ts  ·  config/environments/*  ·  src/app/*          │  ← changes per application
│                   app name, tag vocabulary, error envelope, BRD ID patterns, packs,        │
│                   environments + auth, API clients, request builders                        │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ DOMAIN PACKS      src/packs/<pack>/   (optional; e.g. banking)                              │  ← reusable per industry
│                   money rules, domain matchers, formats, PII masking, rules for Claude Code │
├───────────────────────────────────────────────────────────────────────────────────────────┤
│ CORE              src/core · contracts · requirements · traceability · flows · assertions  │  ← never app-specific
│                   · fixtures · scripts · templates · CI                                      │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

## How the pieces connect

```
 Confluence BRD page tree ──(Atlassian MCP · REST in CI)──▶ requirements/brd/<module>/<pageId>.md  (one per page)
   Parent page                                              requirements/brd/<module>/_tree.json    (hierarchy)
    ├─ Child page                                                    │ npm run brd:ingest
    │   └─ Grandchild                                                ▼
    └─ Folder ─ Child                          requirements/<module>/<pageId>.requirements.json ─┐
                                                                                                  │ npm run trace:reconcile
 Live OpenAPI URL ──spec:fetch──▶ .cache/openapi/endpoint-index.live.json ────────────────────────┤ (BRD ↔ spec mismatches)
                      spec:diff ▲ vs contracts/endpoint-index.json (baseline)                     ▼
                                └── breaking / warning / info drift                traceability/<module>.map.yaml
                                                                                                  │
            templates/*.template.ts ──(Claude Code skills)──▶ tests/api/** · tests/e2e/** ◀───────┘
                                                                  │ trace({ req, endpoint, type, suites, domain })
                                                                  ▼
                                            trace:check · Allure / HTML / JUnit · trace:matrix
```

## Quick start

```bash
npm ci                                   # API-only: no browsers to install
cp .env.example .env                     # fill dev URLs + auth secrets (never commit .env)
npm run verify                           # typecheck + trace:check + 19 offline framework self-tests

npm run spec:fetch && npm run spec:accept && npm run spec:types     # first baseline from the live spec

# Connect the Atlassian MCP once (docs/ATLASSIAN_MCP_SETUP.md), then in Claude Code:
/reconcile-module payments 900100                    # 900100 = parent page ID of the Payments BRD
/gen-endpoint-tests "POST /transfers" payments
```

## Folder structure

```
config/
  project.config.ts          PROJECT PROFILE: app name, tags, error envelope, BRD rules, active packs
  project.schema.ts          its schema
  environments/dev.ts        URLs, auth strategies (OAuth2 client/user, API key), pack settings
src/
  core/http/                 BaseApiClient: auth injection, safe retries, 401 re-auth, correlation &
                             idempotency headers, masked logging, contract validation hook
  core/auth/                 OAuth2 client-credentials + persona tokens + API key, worker-scoped cache
  contracts/                 live spec fetch, normalized endpoint index, drift diff, Ajv validator
  requirements/              BRD page-tree sources (MCP snapshots / Confluence REST) + requirement parser
  traceability/              trace() helper, map schema, BRD↔spec reconciler, static spec scanner
  flows/                     chained E2E engine: steps, compensation, invariants, ambiguous outcomes
  assertions/                generic matchers: toHaveStatus, toMatchContract, toBeApiError, toNotLeakSensitiveData
  data/                      builders helpers, boundaries, seeded pool, cleanup registry
  fixtures/                  the ONLY `test`/`expect` specs import
  app/                       APPLICATION LAYER: clients/<domain>/, data/, expect.ts (core + pack matchers)
  packs/<pack>/              DOMAIN PACKS (banking: money, conservation, formats, rules, examples)
tests/
  api/<domain>/<operation-id>.spec.ts      single-endpoint specs (generated)
  e2e/<flow-name>.flow.spec.ts             chained flows (generated)
  _framework/                              offline self-tests + sample spec / BRD-tree fixtures
templates/                   endpoint.spec.template.ts · e2e-flow.spec.template.ts (generic)
contracts/                   committed OpenAPI baseline + endpoint index
requirements/                BRD page snapshots + _tree.json + extracted requirement sets
traceability/                <module>.map.yaml (BRD roots, requirement ↔ endpoint/field), _template.map.yaml
test-data/seeded/            pre-provisioned entities (hybrid data strategy)
scripts/                     CLI used by Claude Code and CI (spec:*, brd:*, trace:*)
.claude/skills/              the reusable prompts as slash commands
CLAUDE.md                    rules Claude Code follows (imports active pack rules)
.mcp.json                    project-scoped Atlassian MCP server
.github/workflows/           api-tests.yml · claude-test-maintenance.yml
ci/                          Jenkins · Azure DevOps · GitLab equivalents
```

## Commands

| Command | Purpose |
|---|---|
| `npm test` / `test:smoke` / `test:regression` / `test:e2e` | run subsets (tagging: docs/CONVENTIONS.md) |
| `npm run test:tags -- "@payments"` | any tag expression |
| `spec:fetch` · `spec:diff [--fail-on=breaking]` · `spec:accept` · `spec:endpoint -- "<METHOD /path>"` · `spec:types` | OpenAPI ingestion, drift, baseline |
| `brd:fetch-rest -- <module>` · `brd:ingest [-- <module> [pageId]]` | BRD page tree → requirements |
| `trace:reconcile -- <module> [--live]` · `trace:check` · `trace:matrix` | traceability |
| `report:allure` · `report:open` | Allure report |

## Docs
- [docs/ADOPTING.md](docs/ADOPTING.md) — point the framework at another application
- [docs/CONVENTIONS.md](docs/CONVENTIONS.md) — naming, tagging, traceability, BRD trees, data rules
- [docs/PROMPTS.md](docs/PROMPTS.md) — the copy-paste prompts for Claude Code
- [docs/CI.md](docs/CI.md) — PR / nightly / drift-maintenance pipelines and where reports land
- [docs/ATLASSIAN_MCP_SETUP.md](docs/ATLASSIAN_MCP_SETUP.md) — connecting Confluence
- [src/packs/README.md](src/packs/README.md) — domain packs
