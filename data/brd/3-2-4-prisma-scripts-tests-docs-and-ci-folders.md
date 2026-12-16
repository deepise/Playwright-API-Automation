---
pageId: "130940929"
title: "3.2.4. Prisma, Scripts, Tests, Docs and CI Folders"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-27T08:12:44.710Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/130940929/3.2.4.+Prisma+Scripts+Tests+Docs+and+CI+Folders"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.4. Prisma, Scripts, Tests, Docs and CI Folders

Snapshot of branch `chore/merge-dev-and-safe-deps`, 2026-10-27. Every path below was listed on disk. Behaviour statements come from file headers, `package.json` scripts and the ADRs cited.

## 1\. `prisma/` and `prisma.config.ts`

| Path | What it is |
| --- | --- |
| `prisma/schema.prisma` | The single schema (52 `model` blocks at the time of writing). Generator provider `prisma-client`; datasource provider `sqlserver`. The generated client is written under `src/generated/` (not committed; `postinstall` runs `prisma generate`). |
| `prisma/migrations/` | Migration history plus `migration_lock.toml` (provider `mssql`). Currently one folder: `20261017120000_baseline`. |
| `prisma.config.ts` (repo root) | Prisma CLI config: schema path, migrations path, and `DATABASE_URL` read from `.env` through `dotenv/config`. `DATABASE_URL` is optional there so `prisma generate` works without a database. |

Rules (from `docs/adr/0037-orm-and-migration-tooling.md`, `docs/decisions/2026-10-17-migration-baseline-squash.md` and the `db-migration` skill):

- **Naming**: `<YYYYMMDDHHMMSS>_<short_description>` (see `20261017120000_baseline`). Create with `pnpm db:migrate --name <short_description>`, which runs `prisma migrate dev --create-only`, then `pnpm lint:migrations:fix`, then `prisma migrate dev`.

- **Baseline**: on 2026-10-17 all 31 earlier migrations were squashed into the baseline (PO decision). Never squash again. The decision record says that until `feat/user-management` merges into `dev`, schema changes may go into the open baseline; after that, history is append-only. Check the current state of that merge before editing the baseline.

- **Append-only**: never edit a migration that any environment has applied; renames, type changes and backfills get a new migration with preflight checks.

- **Deploy**: CI and deploys use `prisma migrate deploy` (`pnpm db:migrate:deploy`); `migrate dev` is local only. Never run `prisma migrate reset` or touch a shared database (`.claude/rules/team-workflow.md`).

- **Precision**: timestamps are `DATETIME2(3)`. `pnpm lint:migrations` (`scripts/validate-migration-sql.mjs`) rejects anything else; `--fix` rewrites it, and the pre-commit hook fixes staged `prisma/migrations/**/*.sql`.

- **Snapshot isolation** is a per-database runbook step, not a migration: `docs/deployment/sql-snapshot-isolation.md`.

### Seeders

Seeders are module-owned and registered centrally (ADR-0059; `src/shared/seeding/README.md`):

- Contract and runner: `src/shared/seeding/data-seeder.ts`, `seed-runner.ts`.

- Registry: `scripts/seed.ts` lists every seeder in dependency order (Authorization roles and permissions, Tenant reference data, Sales CRM lead sources, role permissions and assignment rules, Users departments and mappings, Notification types, channels and templates).

- Seeder classes live in the owning module (`application/` when they use repository ports, `infrastructure/` for raw SQL), for example `src/modules/authorization/application/system-role-seeder.ts`.

- Notification template bodies: `src/modules/notifications/seed/templates/<template-name>/` (for example `login-otp/email`). Template files carry no file header comment, because the content ships in real emails (`.claude/rules/documentation.md`).

- Run: `pnpm seed`. Seeders are idempotent. Super Admin is separate: `pnpm bootstrap:super-admin` (see scripts below).

## 2\. `scripts/`

| File | What it does | When to use |
| --- | --- | --- |
| `scripts/setup.mjs` (`pnpm setup`) | Installs dependencies from the lockfile, then runs every repository validation; stops on the first failure | First day on a fresh clone |
| `scripts/run-local.mjs` (`pnpm run:local`) | Installs missing dependencies, starts docker-compose's SQL Server best-effort, starts the app in watch mode. `.env` optional (Local defaults) | Daily "just start the app" |
| `scripts/seed.ts` (`pnpm seed`) | Seed registry and entry point (see above) | After migrations on any database |
| `scripts/bootstrap-super-admin.ts` (`pnpm bootstrap:super-admin`, `:validate`) | Creates the first Super Admin once per environment, otherwise validates it; `--validate` never writes | Setting up an environment; CI/deploy runs the validate mode |
| `scripts/generate-openapi-spec.ts` (`pnpm spec:generate`) | Boots `AppModule` without a listener and writes `openapi.json` at the repo root (a regenerated artifact) | Before `spec:lint`, `lint:routes`; reviewing Swagger output |
| `scripts/new-endpoint.mjs` (`pnpm new:endpoint`) | Scaffolds DTOs, application service, unit spec and e2e spec in the standard shape; places `TODO(new:endpoint)` markers; never overwrites | Starting a new route (see `api-endpoint` skill) |
| `scripts/validate-routes.mjs` (`pnpm lint:routes`) | Checks each route in `openapi.json` has a status-index row, an e2e spec naming it and a README route-table entry; known gaps are in `scripts/route-conformance-baseline.json` | Part of `pnpm spec:check` |
| `scripts/validate-file-names.mjs` (`pnpm lint:names`) | Checks file and folder names under `src/` against ADR-0008 and ADR-0023 | Part of `pnpm lint:all` |
| `scripts/validate-migration-sql.mjs` (`pnpm lint:migrations`, `:fix`) | Enforces SQL conventions Prisma cannot express (DATETIME2(3)) | After generating a migration |
| `scripts/validate-pr-description.mjs` | Checks a PR description fills the PR template (run by `.github/workflows/pr-description.yml`; accepts `PR_BODY` or a file path locally) | Rarely by hand |
| `scripts/audit-policy.mjs` | Dependency-audit policy: a clean audit or an unexpired exception from `security/audit-exceptions.json` | Run by the `dependency-audit` job; see `security/README.md` |
| `scripts/audit-replay-dead-letters.ts` (`pnpm audit:replay-dead-letters`) | Lists, or with `--operator` and `--reason` replays, dead-lettered audit events | Operations, after fixing the cause of dead letters |
| `scripts/audit-index-policy.ts` (`pnpm audit:index-policy <plan\|apply\|verify>`) | Plans, applies (emulator only) and verifies the Audit Cosmos container's index merge | Release runbook step: `docs/deployment/notifications-audit-release-runbook.md` |
| `scripts/build-geoip-fixture.mjs` | Writes tiny MMDB fixtures to `test/fixtures/geoip/` for Audit GeoIP unit tests | Only when changing GeoIP fixtures |
| `scripts/route-conformance-baseline.json` | Baseline of routes exempt from `lint:routes` until fixed (code-owned by the Architect) | Remove an entry when you fix the route; do not add |

### `scripts/sql/`

Read-only or manual SQL for operators; none is part of the migration history.

| File | Purpose |
| --- | --- |
| `notifications-in-app-check-preflight.sql` | Read-only preflight counting rows that would stop migration `20261016120000_notification_deliveries_in_app_checks` (the migration is named in the script's header; it does not exist in the squashed `prisma/migrations/` listing today) |
| `notifications-in-app-check-verification.sql` | Read-only post-migration check that the in-app CHECK constraints exist and are trusted |
| `notifications-preference-data-checks.sql` | Read-only checks Q1 to Q10 on notification categories, types and preferences, to run per deployed environment |
| `non-production/inbox-perf-seed.sql` | WRITES DATA. Seeds synthetic inbox volume for the query-plan check. Non-production only |
| `non-production/inbox-query-plan.sql`, `inbox-query-plan-clear.sql`, `inbox-query-benchmark.sql` | Capture, reset and benchmark the in-app inbox query plans (results in `docs/deployment/inbox-query-plan-results.md`). Non-production only |

## 3\. `test/` and test layout

| Tier | File pattern | Location | Config | Command |
| --- | --- | --- | --- | --- |
| Unit | `*.spec.ts` | Beside the source in `src/` | `jest` block in `package.json` (rootDir `src`) | `pnpm test`, `pnpm test:cov` |
| Integration | `*.integration-spec.ts` | Beside infrastructure code in `src/`, or in `test/` (`test/contracts/` for cross-module contract and drift checks) | `test/jest-integration.json` | `pnpm test:integration` |
| e2e | `*.e2e-spec.ts` | `test/<module>-<feature>.e2e-spec.ts` | `test/jest-e2e.json` (one worker, coverage to `coverage-e2e`) | `pnpm test:e2e`, `pnpm test:e2e:cov` |
| Security | `*.security-spec.ts` | `test/security/` | `test/jest-security.json` | `pnpm test:security` |

Details:

- Unit tests use hand-rolled fakes; integration tests use a real SQL Server (and Cosmos emulator or Azurite where relevant) and are skipped when `DATABASE_URL` is unset. Skipped is not passed (`.claude/rules/team-workflow.md`). Source: `.claude/skills/writing-tests/SKILL.md`, ADR-0014.

- Coverage gate: 100% on `src/modules/*/domain/**` and `src/modules/*/application/**` and a listed set of `src/shared/audit` files (`package.json` `coverageThreshold`). Never lower it or add exclusions.

- `test/builders/`: shared builders and fakes, imported as `@test/builders/...`. Naming `<module>-config|entities|rows|fakes|key-provider.builder.ts`, plus `port-fakes.builder.ts` (`fakeOf`, `fakePrisma`), `audit-event.builder.ts`, `vocabulary.builder.ts`, `versioned-key.builder.ts`, `uuid-v5.builder.ts`.

- `test/support/`: e2e helpers: `create-test-app.ts` (app bootstrap), `authenticated-session.ts` (real login plus MFA), `role-grants.ts`, `login-test-environment.ts` (test-only env, jest `setupFiles` for e2e), `swagger-paths.ts`, user-management and lifecycle data helpers, `audit-cosmos-test-target.ts`.

- `test/contracts/`: integration specs that guard cross-module contracts (audit event catalogue and drift, request context, Super Admin bootstrap, user directory).

- `test/fixtures/geoip/`: MMDB fixtures built by `scripts/build-geoip-fixture.mjs`.

- Each module also has a `<module>-vocabulary-drift.spec.ts` keeping constants, CHECK constraints and Joi rules aligned.

- **Where to put a new test**: logic in `domain/` or `application/` goes in a `.spec.ts` next to it; a repository, raw SQL, seeder or lock goes in an `.integration-spec.ts` next to it; every route gets a `test/<module>-<feature>.e2e-spec.ts` whose header names `METHOD /path` (`lint:routes` looks for that). Load the `writing-tests` skill first.

- Use throwaway databases for all of these (see the `local-gate` skill).

## 4\. `docs/`

| Folder or file | What it is for | How to use it |
| --- | --- | --- |
| `docs/adr/` | Architecture Decision Records 0000 to 0062, plus `README.md` (index) and `template.md` | Read before assuming a past decision still holds; add a new numbered file for a decision expensive to reverse; never edit old ADRs except dated addenda or status. `adr` skill |
| `docs/decisions/` | Product Owner rulings on contract and behaviour, one dated file per batch (D1, D2 ...); `README.md` explains decision record versus ADR | Check here before asking the PO a question they may have answered; Confluence stays the source of truth |
| `docs/blueprint/` | `00-overview.md` (start here), phase checklists 1 to 7, `error-codes.md` (appCode catalogue and module ranges), `module-ownership.md` | Overview for the big picture; error-codes when adding a business exception |
| `docs/deployment/` | Runbooks: `azure-environment-setup.md`, `sql-snapshot-isolation.md`, `notifications-audit-release-runbook.md`, `inbox-query-plan-results.md` | Follow the runbook, but cloud changes need PO approval (`team-workflow.md`) |
| `docs/implementation-notes/` | Working notes: `audit-follow-ups.md` (open audit work), `internal-identity-authorization-contracts.md` | Background for the named area; not authoritative contracts |
| `docs/api-implementation-status.md` | Repository copy of Confluence 3.5.0 API Implementation Status Index (page 113344599) | Update it and the Confluence page in the same change whenever an API or internal contract changes (`.claude/rules/api-status-index.md`) |

## 5\. `.github/`, `.husky/`, `.vscode/`, `security/`

### `.github/`

- `workflows/ci.yml` (name CI): triggers on push and pull request for `dev`, `qa`, `uat`, `main` only. Jobs: `check` (with a throwaway SQL Server service container: migrate deploy, seed, `validate:ci`\-style steps), `docker`, `deploy`, `api-automation`, `notify`. Feature branches get no CI (ADR-0026, ADR-0015).

- `workflows/security.yml` (Security): same triggers; jobs `dependency-audit`, `secret-scan`, `sast` (Semgrep), `notify`.

- `workflows/pr-description.yml`: validates the PR body with `scripts/validate-pr-description.mjs`.

- `workflows/dependency-review-reminder.yml`: monthly reminder issue (ADR-0052).

- `workflows/bootstrap-super-admin.yml`: manual run to create or validate an environment's Super Admin.

- `workflows/notify-teams.yml`: reusable workflow for Teams notifications (ADR-0050).

- `pull_request_template.md`: sections Summary, Specification, Decisions, Logging and audit, Database and configuration, Evidence, Checklist, Follow-ups. Evidence must report local, GitHub CI, deployed and real-provider results separately.

- `CODEOWNERS`: `@hardik-bbc` owns audit, logging, security, `prisma/`, `docs/adr/`, `docs/decisions/`, `.claude/`, `.github/`; `@hardik-bbc` and `@Raj-Pratap-Singh-26` own `package.json`, `pnpm-lock.yaml`, `Dockerfile`, `prisma/schema.prisma`, `dependabot.yml`. Review enforcement is not active (ADR-0052).

- `dependabot.yml`: see page 3.2.5.

- Promotion flow: feature branch -> `dev` -> `qa` -> `uat` -> `main` (ADR-0026).

Full workflow detail is on page 3.2.6.

### `.husky/`

- `pre-commit`: `pnpm exec lint-staged` (`.lintstagedrc.json`: eslint --fix and prettier on `*.ts`, prettier on json/md/yml/html, migration SQL fixer).

- `commit-msg`: commitlint, Conventional Commits (ADR-0010, `commitlint.config.mjs`).

- `pre-push`: `pnpm validate` (check plus tests; it tests the worktree, so stash unfinished work before pushing).

- Never bypass with `--no-verify` (blocked by a hook and by `team-workflow.md`).

### `.vscode/`

Only `extensions.json` (recommended extensions: ESLint, Prettier, EditorConfig, Jest, GitHub Actions, YAML, Claude Code and others).

### `security/`

`audit-exceptions.json` and its `README.md`: reviewed, expiring exceptions to the dependency audit (ADR-0052).

### `.claude/` (pointers only; page 3.2.6 details it)

`.claude/rules/` (always-on rules), `.claude/skills/` (workflows: adr, api-endpoint, commit-convention, contract-reconciliation, db-migration, local-gate, logging-and-audit, pr-review, writing-tests), `.claude/agents/` (spec-reconciler, branch-reviewer), `.claude/hooks/` (command guard, endpoint reminder), `.claude/settings.json`; entry point `CLAUDE.md`.

## 6\. Unverified or to confirm

- Whether the schema's model count (52) and the "append-only vs open baseline" state are still current at publish time.

- Exact job-by-job content of `ci.yml` (only job names, triggers and a few comments were read by the author of this page; page 3.2.6 has the fuller reading).

- The in-app CHECK migration named by `scripts/sql/notifications-in-app-check-*.sql` is not present under `prisma/migrations/` (only the baseline exists); the baseline SQL does mention in\_app (10 matches) but whether it holds those exact CHECK constraints was not verified.
