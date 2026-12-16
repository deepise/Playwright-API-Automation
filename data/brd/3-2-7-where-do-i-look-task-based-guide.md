---
pageId: "130973697"
title: "3.2.7. Where Do I Look? Task-Based Guide"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-27T08:14:16.753Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/130973697/3.2.7.+Where+Do+I+Look+Task-Based+Guide"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.7. Where Do I Look? Task-Based Guide

Snapshot of branch `chore/merge-dev-and-safe-deps`, 2026-10-27. Paths were checked on disk. "Skill" means a folder under `.claude/skills/` (load it in Claude Code; the same file is readable as a plain checklist). Module layout used below: `src/modules/<module>/{api,application,domain,infrastructure,public-api}`; shared code in `src/shared/`; app-wide HTTP plumbing in `src/infrastructure/`; configuration in `src/config/`. Modules: approvals, audit, authorization, identity, notifications, sales-crm, tenants, users.

Start with `CLAUDE.md`, `ONBOARDING.md` and `docs/blueprint/00-overview.md`. For any API work the spec in Confluence comes first (skill `contract-reconciliation`). Terms are explained on page 3.2.8.

| # | Task | Where to look / edit | Skill | Read |
| --- | --- | --- | --- | --- |
| 1 | Start work from a Confluence spec | The 3.5.x page; `docs/decisions/` for earlier PO rulings; `docs/api-implementation-status.md` | `contract-reconciliation` | `.claude/rules/team-workflow.md` |
| 2 | Add an HTTP endpoint | Scaffold with `pnpm new:endpoint` (`scripts/new-endpoint.mjs`); controller in `src/modules/<m>/api/`, service in `application/`; reference module `src/modules/users` (Departments) | `api-endpoint` | ADR-0013, ADR-0053, ADR-0022 |
| 3 | Add or change a DTO field | `src/modules/<m>/api/dto/*.dto.ts` (validation decorators; wording per ADR-0036); update the Swagger decorators; run `pnpm spec:generate` | `api-endpoint` | ADR-0036, ADR-0013 |
| 4 | Change the database schema | `prisma/schema.prisma`, then `pnpm db:migrate --name <desc>` creating a folder in `prisma/migrations/` | `db-migration` | ADR-0037 (addendum 2026-10-17), `docs/decisions/2026-10-17-migration-baseline-squash.md`, ADR-0041 |
| 5 | Add or change a repository | Port and token in `src/modules/<m>/domain/*.repository.ts`; Prisma implementation in `infrastructure/`; integration spec beside it | `api-endpoint`, `writing-tests` | ADR-0039, ADR-0038, ADR-0040 |
| 6 | Add an error code (appCode) and exception | Exception class in the module's `domain/*.exception.ts` extending `BusinessException` (`src/shared/errors/business.exception.ts`); map it in `api/*-route-errors.ts`; add to the catalogue in `docs/blueprint/error-codes.md` (module ranges: identity 1xxx, authorization 2xxx, users 3xxx, tenants 4xxx with sales-crm 41xx, approvals 5xxx, notifications 6xxx, audit 7xxx) | `api-endpoint` | ADR-0035, `docs/blueprint/error-codes.md` |
| 7 | Add a permission | `src/modules/authorization/domain/system-permission-catalogue.ts`, grant it to roles in `system-role-permission-catalogue.ts`; checked in the application service via the operation permission gate (`src/shared/authorization/operation-permission-gate.ts`); seeders run with `pnpm seed` | `api-endpoint`, `db-migration` (seeders) | ADR-0056, ADR-0059 |
| 8 | Add a role or role assignment rule | `system-role-catalogue.ts`, `system-role-assignment-rule-catalogue.ts` in `src/modules/authorization/domain/` | `db-migration` | ADR-0056, `docs/decisions/2026-10-14-authorization-assignments-scopes-rules.md` |
| 9 | Add an audit event | Event type constant in the module's `domain/*-audit-event-type.ts` (identity, authorization, users, notifications, audit have one); producer registration in `src/shared/audit/audit-producer-catalogue.ts`; publish through `AuditPublisher` inside the business transaction; contract specs in `test/contracts/` | `logging-and-audit` | ADR-0030, ADR-0031, `src/shared/audit/README.md` |
| 10 | Decide log lines for an operation | `src/shared/logging/`; pino via nestjs-pino; never log PII or secrets | `logging-and-audit` | ADR-0033, ADR-0044, ADR-0045 |
| 11 | Add a seeder or reference data | Implement `DataSeeder` (`src/shared/seeding/data-seeder.ts`) in the module (`application/` for ports, `infrastructure/` for raw SQL); register in dependency order in `scripts/seed.ts`; add an integration spec | `db-migration` | ADR-0059, `src/shared/seeding/README.md` |
| 12 | Add a scheduled job | In a provider of a module importing `JobsModule`, call `jobs.register({ name, intervalMs, enabled, run })` in `onModuleInit`; examples: `src/modules/audit/application/audit-outbox-relay.service.ts`; the lease table keeps one instance running a job | `logging-and-audit` (jobs are audited and logged) | ADR-0058, `src/shared/jobs/README.md` |
| 13 | Add a notification type, channel binding or template | Catalogues in `src/modules/notifications/domain/system-notification-type-catalogue.ts`, `system-notification-type-channel-catalogue.ts`, `system-notification-template-catalogue.ts`; template content under `src/modules/notifications/seed/templates/<name>/`; seeders in `infrastructure/` | `db-migration` | ADR-0029, `docs/decisions/2026-10-10-notifications-internal-contracts.md` |
| 14 | Add a configuration variable | Joi rule in `src/config/env.validation.ts`; typed loader in the module's `src/config/<m>.config.ts`; document it in `.env.example` and `src/config/README.md`; Local default so the app starts without `.env` | `db-migration` if it has a database-side vocabulary | ADR-0034, ADR-0057, ADR-0007 |
| 15 | Add a feature flag | `FEATURE_<NAME>` env var read by `src/config/feature-flags.config.ts`; ask `FeatureFlagsService.isEnabled(name)` (`src/shared/feature-flags/`) | none | `src/shared/feature-flags/README.md` |
| 16 | Add a rate limit | Per-operation SQL limiter: `src/shared/rate-limit/sql-rate-limiter.ts`, wrapped in the module's `application/*-rate-limiter.ts`; coarse per-IP HTTP limit is `@nestjs/throttler` in `src/app.module.ts` with `src/infrastructure/guards/app-throttler.guard.ts` and `decorators/throttled-as.decorator.ts`; a 429 needs an appCode | `api-endpoint` | ADR-0047, `src/shared/rate-limit/README.md` |
| 17 | Make a POST idempotent | `src/shared/idempotency/idempotency-ledger.ts` (`Idempotency-Key` header, 1 to 100 chars) | `api-endpoint` | `src/shared/idempotency/README.md` |
| 18 | Support optimistic concurrency (ETag / If-Match) | `row_version` column in the schema; `src/infrastructure/entity-tag-policy.ts`; precondition exceptions in the module's `domain/` | `api-endpoint`, `db-migration` | ADR-0041, ADR-0051 |
| 19 | Add pagination or filtering to a list | Shared DTOs in `src/infrastructure/dto/`; follow the convention | `api-endpoint` | ADR-0051 |
| 20 | Call another module | Only through its `public-api/index.ts` or a shared port in `src/shared/` (for example `src/shared/authorization/invitation-assignment-port.ts`); lint boundaries enforce it. In-process domain events are not used by any module today (page 3.2.9, section F) | `api-endpoint` | ADR-0006, ADR-0021, ADR-0024 |
| 21 | Add a maker-checker (approval) flow | `src/modules/approvals/`, ports in `src/shared/approvals/` | `api-endpoint` | ADR-0027, `docs/decisions/2026-10-18-tenant-prospect-approvals.md` |
| 22 | Write unit, integration or e2e tests | Unit `*.spec.ts` beside source; integration `*.integration-spec.ts`; e2e `test/<module>-<feature>.e2e-spec.ts`; builders in `test/builders/`, helpers in `test/support/` | `writing-tests` | ADR-0014 |
| 23 | Fix a failing e2e test | Run alone: `pnpm test:e2e -- test/<file>` against a throwaway migrated and seeded database (never the shared `brownbox_dev`); check `test/support/login-test-environment.ts` and `test/support/authenticated-session.ts` for the login/MFA setup; e2e runs with one worker | `writing-tests`, `local-gate` | ADR-0014, `.claude/rules/team-workflow.md` |
| 24 | Fix a failing coverage gate | Add behavioural tests; never lower thresholds or exclude files; the 100% gate covers `domain/` and `application/` | `writing-tests` | `docs/decisions/2026-10-15-coverage-quality-gate.md`, ADR-0014 |
| 25 | Run the full pre-push gate | Fresh disposable database, migrate, seed, no `.env`; `pnpm validate:ci` equivalent; remember `pnpm lint:names` and `pnpm lint:migrations` are in `lint:all` | `local-gate` | ADR-0015 |
| 26 | Add a dependency | `pnpm add`, then lockfile, `allowBuilds` review, audit | `adr` (if choosing between libraries) | ADR-0052, ADR-0025; page 3.2.5 |
| 27 | Update the API status index | `docs/api-implementation-status.md` and Confluence page 113344599, in the same change; recount the summary | `api-endpoint` | `.claude/rules/api-status-index.md` |
| 28 | Write an ADR | Copy `docs/adr/template.md` to the next `NNNN-title.md`; update `docs/adr/README.md` index | `adr` | ADR-0000, `docs/adr/README.md` |
| 29 | Record a PO ruling | New dated file in `docs/decisions/` (D1, D2 numbering) | `contract-reconciliation` | `docs/decisions/README.md` |
| 30 | Write a commit message or PR | Conventional Commits; PR body must fill `.github/pull_request_template.md` (checked by CI on PRs) | `commit-convention` | ADR-0010 |
| 31 | Review a PR or your own diff | Checklist plus `/code-review` | `pr-review` | `.claude/agents/branch-reviewer.md` |
| 32 | Change CORS, security headers or HTTPS rules | `src/infrastructure/cors-options.ts`, `https-redirect.ts`, helmet setup in `src/main.ts` | `api-endpoint` | ADR-0011, ADR-0047 |
| 33 | Change request or response error shape | `src/infrastructure/filters/global-exception.filter.ts`, `api-error-contract.ts`, `swagger-error-contract.ts` | `api-endpoint` | ADR-0035, `docs/decisions/2026-10-17-swagger-error-contract.md` |
| 34 | Deploy or set up an environment | `docs/deployment/azure-environment-setup.md`; `.github/workflows/ci.yml`; cloud changes need PO approval | none | ADR-0032, `docs/decisions/2026-10-12-azure-dev-hosting.md` |
| 35 | Respond to a security-scan failure or advisory | `security/audit-exceptions.json`, `pnpm-workspace.yaml` overrides, `scripts/audit-policy.mjs` | `adr` if policy changes | ADR-0025, ADR-0048, ADR-0052, `docs/decisions/2026-10-12-security-scan-exceptions.md` |

Docs to update with almost every change: the module README under `src/modules/<m>/` (route tables are checked by `pnpm lint:routes`), `README.md` when commands or structure change (`CLAUDE.md`), and every new file needs the file header from `.claude/rules/documentation.md`.

## Not verified on this page

- Skill assignments in the table come from each skill's description; they were not exercised.

- File pointers for tasks 18 and 19 (`entity-tag-policy.ts`, `src/infrastructure/dto/`), the `src/config/<m>.config.ts` pattern and the notification catalogue file names were located by listing, not by reading their contents.
