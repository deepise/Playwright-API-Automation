---
pageId: "130809857"
title: "3.2.6. Development Practices and Tooling"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-27T10:25:21.609Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/130809857/3.2.6.+Development+Practices+and+Tooling"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.6. Development Practices and Tooling

Verified against the repository (branch `chore/merge-dev-and-safe-deps`, 2026-10-27): `package.json`, `.husky/`, `eslint.config.mjs`, `scripts/`, `.github/`, `.claude/`, `CONTRIBUTING.md`, `README.md`, `ONBOARDING.md`, `CLAUDE.md`, `docs/adr/`. Anything not verified is listed in section 19.

## 1\. The quality pipeline at a glance

```
 your editor        git commit                    git push                 Pull request / push to
 (Prettier,         ──────────                    ─────────                dev | qa | uat | main
  ESLint,           pre-commit: lint-staged       pre-push:                ────────────────────────
  EditorConfig)     commit-msg: commitlint        pnpm validate            CI  (check, docker, deploy)
       │                  │                             │                  Security (audit, gitleaks, semgrep)
       ▼                  ▼                             ▼                  PR description check
  fast feedback     staged files only             check + unit tests       + Teams notify
                                                  (no integration/e2e)
```

| Layer | Runs | Scope | Speed |
| --- | --- | --- | --- |
| Editor | continuously | open file | instant |
| `pre-commit` | each commit | staged files | seconds |
| `commit-msg` | each commit | the message | instant |
| `pre-push` | each push | whole repo: `pnpm validate` | minutes |
| Local gate | before a PR | fresh DB, no `.env`, CI-equivalent | longest |
| GitHub Actions | PR and push to promotion branches | everything, incl. integration, e2e, security | server side |

## 2\. Husky Git hooks (`.husky/`)

Installed automatically by `pnpm install` (the `prepare` script runs `husky`; `.husky/_` is generated and gitignored).

| Hook | Command (verified) | What it does |
| --- | --- | --- |
| `pre-commit` | `pnpm exec lint-staged` | Fixes and formats only staged files (ADR-0023). |
| `commit-msg` | `pnpm exec commitlint --edit "$1"` | Rejects a message that is not Conventional Commits (ADR-0010). |
| `pre-push` | `pnpm validate` | `check` (format:check, lint, lint:names, lint:migrations, typecheck, build) + `test` (unit). Same named script family CI uses so the two cannot drift. It tests the working tree, not the commit: stash or commit work in progress first. |

Never bypass with `--no-verify` (team rule; also blocked for Claude by permission denies and a hook).

### 2.1 lint-staged (`.lintstagedrc.json`)

| Glob | Commands |
| --- | --- |
| `*.ts` | `eslint --fix`, `prettier --write` |
| `*.{json,md,yml,yaml,html}` | `prettier --write` |
| `prisma/migrations/**/*.sql` | `node scripts/validate-migration-sql.mjs --fix` |

Troubleshooting: the glob `*.ts` is repo-wide, broader than `pnpm lint`'s default scope. Run `pnpm exec lint-staged` yourself to see what a failing commit is checking.

## 3\. ESLint (`eslint.config.mjs`) and boundary enforcement

| Area | Rule (verified) | Severity |
| --- | --- | --- |
| Base | `eslint` recommended + `typescript-eslint` `recommendedTypeChecked`; `eslint-config-prettier` disables style rules | error |
| Types | `no-explicit-any`, `no-floating-promises` | error |
| Logging | `no-console` (use the pino logger) | error |
| Unused code | `unused-imports/no-unused-imports`, `unused-imports/no-unused-vars` (ignore names starting `_`) | error |
| Naming | `@typescript-eslint/naming-convention`: camelCase default; variables camelCase/UPPER\_CASE; types, classes PascalCase; **interfaces must not start with `I`**; enum members PascalCase | error |
| Imports | `simple-import-sort` (groups: side-effect, `node:`, packages, path aliases, relative) for imports and exports | error |
| Cycles | `import-x/no-cycle` on `src/**` | error |
| Size/complexity | `complexity 15`, `max-depth 4`, `max-params 4`, `max-lines 300`, `max-lines-per-function 60` | warn |
| Tests | a separate override block applies to `*.spec.ts`, `*.integration-spec.ts`, `*.e2e-spec.ts` (relaxed rules) | n/a |

**Module boundaries** (`eslint-plugin-boundaries`, ADR-0006 and ADR-0021). Element types: `domain`, `application`, `infrastructure`, `api`, `public-api` (each `src/modules/<module>/<layer>`), `module` (the `*.module.ts` root), `shared`, `config`, `infra-root`, `generated`, `test-support`. `boundaries/no-unknown-dependencies` is an error.

| From | May import | May NOT import |
| --- | --- | --- |
| `domain` | itself, `shared`/`config` per default allow | application, infrastructure, api, public-api, module, generated (no framework coupling) |
| `application` | `domain` of the **same** module | other modules' domain, application, infrastructure, api, module, generated |
| `infrastructure` | `domain` of the same module | other modules' domain; application, infrastructure, api, public-api, module |
| `api` | `application` and `domain` of the same module | other modules' application/domain; infrastructure, api, module |
| `public-api` | `application` and `domain` of the same module | other modules' internals; infrastructure, api, public-api, module |
| `module` (`*.module.ts`) | all layers of its own module; **other modules' `public-api` and `module`** | other modules' api, application, infrastructure, domain |
| `shared`, `config`, `infra-root` | (default allow) | any module layer |

```
            api ───────────────┐
                                ▼
 *.module.ts ──► application ──► domain  ◄── infrastructure
      │                                          (implements domain ports)
      └──► other module's public-api  (the only cross-module door)
 shared / config / infrastructure(root) ──✗──► modules
```

Practical meaning: a module talks to another module only through that module's `public-api` (or an in-process shared port in `src/shared/`), never by reaching into its internals.

## 4\. Prettier and EditorConfig

| Tool | Settings (verified) | Commands |
| --- | --- | --- |
| Prettier (`prettier.config.mjs`) | no semicolons, single quotes, trailing commas everywhere, 100 columns, 2 spaces, LF | `pnpm format`, `pnpm format:check` (scope: `src/**`, `test/**`, `scripts/**` `*.ts`; lint-staged also formats json/md/yml/html) |
| `.editorconfig` | utf-8, LF, final newline, trim whitespace (not `.md`), 2-space indent | editor plugin |
| `.gitattributes` | `* text=auto eol=lf` so local and CI formatting agree | n/a |

Windows note (team rule): do not rewrite repo files with PowerShell 5.1 `Get-Content`/`Set-Content` (corrupts UTF-8, adds a BOM). Use the editor, or Python with explicit UTF-8.

## 5\. Commit convention and commitlint

Format (`commitlint.config.mjs` extends `@commitlint/config-conventional`; skill `commit-convention`):

```
<type>(<optional scope>): <short imperative summary>

<optional body: why, not what>
```

| Type | Use for |
| --- | --- |
| `feat` | new feature (SemVer minor signal) |
| `fix` | bug fix (patch signal) |
| `docs` | documentation only |
| `style` | formatting only |
| `refactor` | neither fix nor feature |
| `perf` | performance |
| `test` | tests |
| `chore` | tooling, config, dependencies |

Rules: imperative, lowercase, no trailing period, about 72 characters; one logical change per commit. Versioning is manual: bump `package.json` `version` in the PR that causes it (`fix` patch, `feat` minor, `BREAKING CHANGE` or breaking tooling change major; `docs/style/refactor/test/chore` need no bump), per ADR-0010 and CONTRIBUTING.

## 6\. Repository validators (`scripts/`)

| Command | Script | Checks | Runs in |
| --- | --- | --- | --- |
| `pnpm lint:names` | `validate-file-names.mjs` | File and folder names under `src` are kebab-case with an approved role suffix (`.module`, `.controller`, `.service`, `.repository`, `.dto`, `.entity`, `.guard`, `.interceptor`, `.config`, `.types`, `.validation`, `.spec`, `.e2e-spec`, `.integration-spec` ...); an unrecognised suffix is rejected (ADR-0008/0023) | `pnpm check`, `lint:all`, CI |
| `pnpm lint:migrations` / `:fix` | `validate-migration-sql.mjs` | `prisma/migrations/**/migration.sql` uses `DATETIME2(3)` (Prisma cannot express precision; `migrate dev` emits `DATETIME2` default 7) | `lint:all`, lint-staged (`--fix`), `db:migrate` |
| `pnpm lint:routes` | `validate-routes.mjs` | Every route in `openapi.json` has (1) a row in `docs/api-implementation-status.md`, (2) an e2e spec naming it as `METHOD /path` in its header or calling its literal path, (3) a route-table entry in a README under `src/`; and no `TODO(new:endpoint)` marker remains. Legacy gaps are listed in `scripts/route-conformance-baseline.json`; the check also fails when a baselined route has since been fixed, so the list only shrinks | `spec:check`, CI |
| `pnpm spec:check` | `generate-openapi-spec.ts` + Spectral + `lint:routes` | Regenerates `openapi.json`, lints with `.spectral.yml` (`spectral:oas`), then route conformance | CI `check` job |
| PR description | `validate-pr-description.mjs` | Each section of `.github/pull_request_template.md` filled; Evidence reports local, GitHub CI, deployed and real-provider separately; "None"/"Not run" valid, untouched placeholder invalid; skipped for promotion PRs (head `dev`, `qa`, `uat`) and bot PRs | `.github/workflows/pr-description.yml` |
| `pnpm new:endpoint` | `new-endpoint.mjs` | Scaffolds DTOs, application service (permission check + transaction), unit spec and e2e spec; never overwrites; leaves `TODO(new:endpoint)` markers that `lint:routes` rejects until resolved | you |

## 7\. Testing tiers and coverage gates

| Tier | Files | Runs against | Command | Config |
| --- | --- | --- | --- | --- |
| Unit | `*.spec.ts` beside source | hand-rolled fakes, no I/O | `pnpm test`, `pnpm test:cov` | `package.json#jest` |
| Integration | `*.integration-spec.ts` (infrastructure layer and `test/`, incl. `test/contracts/`) | real SQL Server / Cosmos emulator / Azurite; **skips** without `DATABASE_URL` | `pnpm test:integration` | `test/jest-integration.json` (1 worker, 30 s per test) |
| e2e | `test/*.e2e-spec.ts` | whole `AppModule` + real database, protected routes called with a real session (login + MFA helper `test/support/authenticated-session.ts`) | `pnpm test:e2e` / `test:e2e:cov` | `test/jest-e2e.json` (1 worker; LCOV in `coverage-e2e/`) |
| Security | `test/security/*.security-spec.ts` | no database; audit-policy and request-parsing regressions | `pnpm test:security` | `test/jest-security.json` |

Coverage gate (`package.json#jest.coverageThreshold`, enforced by `pnpm test:cov`): **100%** statements, branches, functions and lines on `src/modules/*/domain/**` and `src/modules/*/application/**`, plus a listed set of `src/shared/audit/audit-*.ts` files. `api/`, `infrastructure/` and `*.module.ts` are not gated (covered by integration and e2e). Never lower a threshold, add an exclusion, skip a test or bypass hooks. Unreachable branches are usually dead code: remove them. Skipped is not passed.

Test conventions (skill `writing-tests`): hand-rolled fakes (no mocking library) via `test/builders/port-fakes.builder.ts`; shared builders in `test/builders/`; every application service test covers success, each refusal, permission denied, the no-op path and the audit event; each module has a `<module>-vocabulary-drift.spec.ts` keeping constants, SQL CHECK constraints and Joi rules aligned; never mock the database in an integration test. Known environment issue: Windows Smart App Control can intermittently block the `argon2` native module, making `password-hasher.spec.ts`, `password-history-validator.spec.ts` and every e2e suite fail together; report it as environmental.

## 8\. Static and security analysis

| Tool | Where | What it does | Failure behaviour |
| --- | --- | --- | --- |
| SonarQube Cloud | `ci.yml` `check` job (step runs only if secret `SONAR_TOKEN` is set); config `sonar-project.properties` | Analyses `src` using unit LCOV (`coverage/lcov.info`) and e2e LCOV (`coverage-e2e/lcov.info`) | **Report-only** (ADR-0049), not blocking |
| Semgrep (SAST) | `security.yml` job `sast`, `semgrep==1.181.0` | Rulesets `p/security-audit`, `p/owasp-top-ten`, `p/typescript`; excludes `node_modules`, `dist`, `src/generated`, seeded notification templates; templates scanned in a second pass that skips only `var-in-href`; `--error`, `--metrics off` | Fails the job on any finding (ADR-0048) |
| Gitleaks | `security.yml` job `secret-scan` (v8.30.1, SHA-256 verified) | `gitleaks detect --source . --redact --verbose` over full history (`fetch-depth: 0`) | Fails on a finding; reviewed false positives go in `.gitleaksignore` by fingerprint with a comment |
| Dependency audit | `security.yml` job `dependency-audit` | `pnpm audit --audit-level=high --json`, uploads raw output + exit code as an artifact, then `scripts/audit-policy.mjs` | Fails on any high/critical advisory unless a non-expired record in `security/audit-exceptions.json` matches advisory, package, installed version and paths; also fails on malformed/expired/stale records or audit/network errors (ADR-0025). Lift transitive versions with `pnpm-workspace.yaml` `overrides` |
| Docker image scan | `ci.yml` job `docker` (push only) | Trivy on the built image, severity `HIGH,CRITICAL`, `exit-code: 1` | Blocks deploy |
| Dependabot | `.github/dependabot.yml` | npm and github-actions updates into `dev`, monthly cron (`59 23 28 * *`, Asia/Kolkata), 7-day cooldown, grouped; `ua-parser-js` major updates ignored | PRs only |
| Dependency review reminder | `dependency-review-reminder.yml` | Monthly issue (cron `29 18 28 * *` UTC) plus manual dispatch | Reminder |

Merge blocking: per README the org is on a plan where GitHub branch protection is unavailable on a private repo, so `check`, `dependency-audit`, `secret-scan`, `sast` report as status checks but are not enforced as required (ADR-0015 addendum 2026-08-27). Treat them as mandatory anyway.

## 9\. GitHub Actions workflows (`.github/workflows/`)

| Workflow | Triggers | Jobs and key steps |
| --- | --- | --- |
| `ci.yml` "CI" | `push` and `pull_request` on `dev`, `qa`, `uat`, `main`; concurrency cancels superseded PR runs | **`check`** (ubuntu, 25 min): SQL Server 2022 service container, `DATABASE_URL` to throwaway `brownbox_ci`; `pnpm install --frozen-lockfile`; `prisma migrate deploy`; enable SNAPSHOT isolation; `pnpm seed`; `pnpm run validate:ci`; `pnpm run test:security`; `pnpm run spec:check`; SonarQube scan if token configured. **`docker`** (push only, needs `check`): build image with OCI label build args, Trivy scan, save image. **`deploy`** (push only, needs `docker`; GitHub environment per branch, `main` maps to `prod`): check environment variables exist (skip if Azure not configured), Azure login via OIDC, push to ACR, open SQL firewall for runner, `migrate deploy` + `seed` + `bootstrap:super-admin`, close firewall, point App Service at the image, wait for `/health/ready`. **`api-automation`** (after a non-skipped deploy to `dev`): repository dispatch `dev-repo-pr-merged` to the QA automation repo. **`notify`** (always): Teams |
| `security.yml` "Security" | same triggers as CI | `dependency-audit`, `secret-scan`, `sast`, then `notify` |
| `pr-description.yml` "PR description" | `pull_request` into `dev/qa/uat/main`, types opened, edited, reopened, synchronize | Job `template`: runs `scripts/validate-pr-description.mjs` |
| `bootstrap-super-admin.yml` | `workflow_dispatch` with inputs `environment` and `mode` (`create` or `validate`) | Azure login, SQL firewall open, run bootstrap, firewall close. GitHub lists it only once the file is on `main` |
| `dependency-review-reminder.yml` | monthly `schedule` + `workflow_dispatch` | Creates a monthly dependency-review issue (`issues: write`) |
| `notify-teams.yml` | `workflow_call` (reusable) | Posts outcome to Microsoft Teams if repository secret `TEAMS_WEBHOOK_URL` is set; skipped otherwise (ADR-0050) |

Actions are pinned by commit SHA. Feature branches get **no** CI workflows (team workflow); CI runs on the four promotion branches and PRs into them. Environment setup for Azure: `docs/deployment/azure-environment-setup.md`; Notifications + Audit release has its own runbook `docs/deployment/notifications-audit-release-runbook.md`.

## 10\. Branching and promotion strategy

```
 feature/*  ──squash merge──►  dev ──merge commit──►  qa ──merge commit──►  uat ──merge commit──►  main
                               │                       │                     │                      │
                               ▼                       ▼                     ▼                      ▼
                          dev (auto deploy)       qa env (approval)     uat env (approval)     prod (approval)
 hotfix: branch from main, merged back through the same stages (never skipping).
```

| Rule | Source |
| --- | --- |
| Long-lived branches: `dev`, `qa`, `uat`, `main` (ADR-0026 supersedes ADR-0009) | CONTRIBUTING |
| Feature branches cut from `dev`; PR back into `dev`; **Squash and merge** | CONTRIBUTING |
| Promotion PRs (`dev`\->`qa`, `qa`\->`uat`, `uat`\->`main`): **"Create a merge commit"**, never squash or rebase (squashing breaks ancestry and recreates conflicts) | CONTRIBUTING, ADR-0026 |
| Environment mapping `dev`\->dev, `qa`\->qa, `uat`\->uat, `main`\->prod; only `dev` deploys without manual approval (qa/uat/prod via GitHub Environments with required reviewers) | README, `ci.yml`, ADR-0032 |
| Force-pushing a promotion branch is forbidden | `.claude` guardrail, team workflow |
| Stacked/integration branches may exist (for example a PR into an integration branch gets no CI); push and PRs happen only when the developer asks | `team-workflow.md` |

## 11\. Local gate procedure (skill `local-gate`)

Why: the shared `brownbox_dev` database already holds a Super Admin and seeded data, hiding failures CI will find. The final gate always uses a **new, uniquely named** database and **no `.env`**.

```bash
git status --short ; docker compose up -d                  # clean tree, SQL Server healthy
mv .env .env.gate-backup
export DATABASE_URL="sqlserver://localhost:14330;database=brownbox_gate_<n>;user=SA;password=<local SA password>;trustServerCertificate=true"
pnpm exec prisma migrate deploy
echo "ALTER DATABASE CURRENT SET ALLOW_SNAPSHOT_ISOLATION ON;" | pnpm exec prisma db execute --stdin
DOTENV_CONFIG_PATH=/nonexistent pnpm seed
pnpm run validate:ci          # format, lint, names, migrations, typecheck, build, test:cov, integration, e2e:cov
pnpm spec:check
# optional provider suites (Cosmos emulator, Azurite) reported separately
# drop brownbox_gate_<n>, verify with: SELECT name FROM sys.databases ; then restore .env
```

Report evidence in **four separate parts**: Local (fresh DB, no `.env`), GitHub CI, Deployed, Real provider. Say "not run" where applicable; skipped is not passed. Integration suites that show "skipped" mean `DATABASE_URL` was not exported in that shell.

## 12\. Documentation rules (`.claude/rules/documentation.md`)

| Rule | Detail |
| --- | --- |
| File header | Every source file that supports comments (`.ts`, `.js`, `.mjs`, `.html`, YAML with `#`) starts with a block: `@fileoverview` (one line), `@description` (2-4 sentences), `@copyright Copyright (c) <year> Brownbox Consulting. All rights reserved.`, `@author` (from `git config user.name`, title-cased; add extra `@author` lines for later authors; ask if unset). Not for `.json`, lock files, `.md`, generated files, or content shipped as output (email templates, template bodies seeded into DB rows) |
| Class/interface | JSDoc `@class` above every exported class and exported interface. When the file has a single export, bare `@class`; add `@description` only for multi-export files or when behaviour has nuance |
| Types/constants | One-line `/** @description ... */` for exported type aliases and constants (never `@class`) |
| Functions | A JSDoc block on **every** function and method (private helpers, controller handlers, callbacks): `@description`, `@param {Type} name - ...`, `@returns {Type} ...` (omit `@param` if none, `@returns` if void), `@throws {ErrorType} when` for deliberately thrown errors |
| Other docs | Keep `README.md` in sync (setup, commands, structure); module READMEs, `docs/blueprint/error-codes.md`, `src/config/README.md`; ADRs per the `adr` skill (append-only; supersede, do not rewrite); PO rulings go in `docs/decisions/` |
| API status index | Whenever an API or in-process contract is created, changed, stubbed, deferred or deleted, update `docs/api-implementation-status.md` and Confluence page 113344599 in the same change; recount the Summary table from the module tables |
| TypeScript naming (`typescript.md`) | kebab-case files with role suffix, PascalCase classes, DTO class ends in `Dto`, services `<Name>Service`, repositories `<Name>Repository`, no `I` prefix; strict mode; type-checked lint |

## 13\. Logging and audit rules (`.claude/rules/logging-and-audit.md`, skill `logging-and-audit`)

| Question | Rule |
| --- | --- |
| Audit | If a bank auditor needs to know who did what, to what, when, from where and with what result, publish an audit event through the module's audit publisher **inside the same SQL transaction** as the change (audit outbox, relayed to Cosmos by a scheduled job). Audit successful changes, `DENIED` and `FAILED` outcomes on protected operations; a no-op is **not** audited |
| Log | If an operator needs to see it, log it using the level table in `src/shared/logging/README.md`: `error` needs investigation, `warn` handled/degraded, `log` normal operation or job summary, `debug` off by default |
| PII/secrets | Never put a secret, token, OTP, password, full IP, email or other personal data in a log string or in audit `metadata`/`changes`. Personal data goes only in the audit contract's dedicated fields (encrypted or masked at ingestion) |
| Decide up front | Decide the audit event and log lines before writing code; the PR template has a "Logging and audit" table per route |
| Dead letters | An audit event the relay cannot store is dead-lettered, never deleted; an operator replays with `pnpm audit:replay-dead-letters` after fixing the cause |

## 14\. Database rules

| Rule | Source |
| --- | --- |
| Never run `prisma migrate reset`; never drop, reset or re-seed `brownbox_dev` or any shared/deployed database | `team-workflow.md`, hook |
| Use disposable, uniquely named local databases for tests and gates; confirm they are really gone before saying cleaned up | `team-workflow.md`, `local-gate` |
| Migration history is append-only (single baseline `20261017120000_baseline`); never edit an applied migration | `db-migration`, README |
| `prisma migrate dev` locally (`pnpm db:migrate --name <desc>`), `prisma migrate deploy` in CI/CD; no `db push` in real environments | README, `db-migration` |
| Timestamps `DATETIME2(3)` (`lint:migrations`); tables carry `created_at/by`, `updated_at/by`, `row_version` where clients edit; `status` instead of `deleted_at` | `db-migration`, ADR-0041 |
| Delete Prisma's known false drift from generated SQL (`row_version` NOT NULL changes; computed `notification_attachments.storage_reference_hash` and indexes); review generated SQL by hand | README, `db-migration` |
| `ALLOW_SNAPSHOT_ISOLATION ON` is a per-database step (not in a migration); needed or Get Role Configuration Summary returns `503 / 2020` | README, `docs/deployment/sql-snapshot-isolation.md` |
| Seeders are module-owned, registered in `scripts/seed.ts`, idempotent, never undo admin changes, publish no audit events; value lists live in a constant, a CHECK constraint and a Joi rule (drift specs) | `db-migration` |
| Commit a migration in the same PR as its schema change; `prisma/schema.prisma` needs CODEOWNERS review | README, CODEOWNERS |

## 15\. Team workflow guardrails (`.claude/rules/team-workflow.md`)

| Guardrail | Meaning |
| --- | --- |
| Specification first | Confluence is the source of truth. Ambiguities and deviations go to the PO as numbered decisions (D1, D2...) before code |
| Confluence edits through the PO | Draft the exact amendment; do not edit pages directly. Sole standing exception: API Implementation Status Index (page 113344599) |
| Databases | Disposable local DBs only (see section 14) |
| Cloud resources | No Azure resource, role, network or App Service setting change without PO approval per environment; prepare runbook and commands, the PO applies them |
| Push, PRs, deploys | Only when the developer asks; feature branches get no CI; `ci.yml` runs on `dev/qa/uat/main` |
| Evidence | Report local, GitHub CI, deployed and real-provider results separately; skipped is not passed |
| Quality gates | Never lower a coverage threshold, add an exclusion, skip a test, or use `--no-verify` |
| Placeholders | Keep documented future-work code (no-op listeners, deferred stubs, ports for on-hold designs) during cleanups |
| Windows editing | No PowerShell 5.1 `Get-Content`/`Set-Content` on repo files |

## 16\. The `.claude/` directory

Shared via Git; every Claude Code session follows the same conventions. Personal preferences go in `.claude/settings.local.json` (gitignored). `CODEOWNERS` routes changes in `.claude/` and `CLAUDE.md` to the owner. Change a convention by changing its rule, skill or hook in a PR.

### 16.1 Rules (`.claude/rules/`, auto-loaded)

| File | Applies | Effect |
| --- | --- | --- |
| `documentation.md` | always | File headers and JSDoc (section 12) |
| `typescript.md` | `.ts` files (`paths: **/*.ts`) | Naming, strictness, lint scope |
| `api-status-index.md` | always | Keep `docs/api-implementation-status.md` and Confluence 113344599 in sync on every API/contract change |
| `logging-and-audit.md` | `src/**/*.ts` | Decide audit events and log lines up front |
| `team-workflow.md` | always | Section 15 |

### 16.2 Skills (`.claude/skills/<name>/SKILL.md`, loaded on demand or run as `/name`)

| Skill | Use it when |
| --- | --- |
| `contract-reconciliation` | Starting work from a Confluence spec, or spec and code disagree |
| `api-endpoint` | Adding or changing a route or in-process contract (layering, DTOs, permissions, errors, transactions, idempotency, rate limits, tests, docs) |
| `logging-and-audit` | Deciding and implementing audit events and log lines |
| `writing-tests` | Writing unit, integration or e2e tests |
| `db-migration` | Changing schema, migrations or seeders |
| `adr` | A change needs (or might need) an Architecture Decision Record |
| `local-gate` | Before pushing or opening a PR: fresh-database CI-equivalent run |
| `commit-convention` | Writing a commit message or PR title/description |
| `pr-review` | Reviewing a PR or your own diff (alongside the built-in `/code-review`) |

### 16.3 Agents (`.claude/agents/`, both read-only)

| Agent | Purpose |
| --- | --- |
| `spec-reconciler` | Reads Confluence spec pages and the code; returns a gap table, numbered PO decisions (D1, D2...) and exact Confluence amendments. Needs the Atlassian connector |
| `branch-reviewer` | Reviews a branch/PR against the `pr-review` checklist (contract fidelity, layering, permissions, errors, transactions, logging and audit, migrations, tests, docs); reports ranked, verifiable findings |

### 16.4 Settings and hooks

| Item | Behaviour (verified in `.claude/settings.json` and `.claude/hooks/`) |
| --- | --- |
| Permission denies | `prisma migrate reset` (several spellings), `git push/commit --no-verify`, force-push of `dev`/`qa`/`uat`/`main` |
| `hooks/guard-commands.mjs` (PreToolUse on Bash and PowerShell) | Denies `prisma migrate reset`, dropping `brownbox_dev`, `--no-verify`, force-pushing a promotion branch, and Azure CLI **write** verbs (create, delete, update, set, assign, add, remove, purge, restart, stop, start, deploy, swap, import, reset, regenerate, renew); **asks** before dropping any other database. Catches the commands inside pipes, `&&` chains and wrappers |
| `hooks/endpoint-reminder.mjs` (PostToolUse on Write/Edit) | When a module controller (`src/modules/*/api/*.controller.ts`) gains a `@Get/@Post/@Put/@Patch/@Delete`, reminds the session to follow the `api-endpoint` and `logging-and-audit` skills, scaffold with `pnpm new:endpoint` and finish with `pnpm spec:check`. Never blocks |
| `settings.local.json` | Personal, gitignored |

These guardrails apply to Claude; the same rules apply when you type commands yourself.

## 17\. Pull request expectations

| Item | Requirement |
| --- | --- |
| Title | `<type>(<scope>): <imperative summary>` |
| Description | Every section of `.github/pull_request_template.md`: Summary, Specification (Confluence pages, id), Decisions (what, why, date, who), Logging and audit table, Database and configuration, Evidence (Local / GitHub CI / Deployed / Real provider), Checklist, Follow-ups. Write "None" or "Not run" rather than deleting a section |
| Checklist | Tests (unit, e2e through real login, integration for SQL); status index (repo + Confluence 113344599) updated or edit listed; module READMEs, `docs/blueprint/error-codes.md`, `src/config/README.md`, `README.md`, ADRs updated where touched; file headers and JSDoc |
| Size | One logical change |
| Reviewers | Routed by `.github/CODEOWNERS` (e.g. `/prisma/`, `/src/shared/audit/`, `/src/modules/audit/`, `/src/shared/logging/`, `/src/shared/security/`, `/docs/adr/`, `/docs/decisions/`, `/.claude/`, `/.github/`, `scripts/route-conformance-baseline.json`; `package.json`, `pnpm-lock.yaml`, `Dockerfile`, `prisma/schema.prisma` also need the second owner) |
| Before requesting review | `pnpm check`; for non-trivial changes `pnpm test:cov` and `pnpm test:e2e`; for the final gate the `local-gate` skill |

## 18\. Do / Don't checklist

| Do | Don't |
| --- | --- |
| Read the Confluence spec and `docs/decisions/` first; raise numbered decisions to the PO | Start coding on an open contract question |
| Branch from `dev`; squash-merge feature PRs; use merge commits for promotions | Squash or rebase a promotion PR; force-push `dev/qa/uat/main` |
| Write Conventional Commit messages and PR titles | Use `--no-verify` or skip the hooks |
| Use `pnpm new:endpoint`, then `pnpm spec:check` | Leave `TODO(new:endpoint)` markers, or add a new route to `route-conformance-baseline.json` |
| Run the final gate on a fresh, uniquely named database with no `.env` | Reset, drop or re-seed `brownbox_dev` or any shared database; run `prisma migrate reset` |
| Audit state changes in the same transaction; log with the right level | Log or audit secrets, tokens, OTPs, passwords, full IPs, emails or other PII in strings or `metadata`; audit no-ops |
| Keep 100% coverage on `domain/` and `application/` with meaningful tests | Lower a threshold, add a coverage exclusion, or skip a test |
| Add a file header and JSDoc to every new file and function | Reuse boilerplate descriptions across unrelated files |
| Import another module only through its `public-api` | Reach into another module's `domain`, `application` or `infrastructure` |
| Append new migrations; run `pnpm db:migrate --name ...`; review the SQL | Edit an applied migration; hand-edit `openapi.json` |
| Update `docs/api-implementation-status.md` and Confluence 113344599 together | Edit any other Confluence page without the PO, or change Azure resources without PO approval |
| Report local, CI, deployed and real-provider evidence separately | Merge them into one "all green" or count skipped as passed |
| Keep documented placeholders during cleanups | Remove no-op listeners or deferred stubs because they look unused |
| Add new env variables to `.env.example`, `env.validation.ts`, `src/config/README.md` | Commit `.env` or any real secret |
| On Windows, edit files with the editor/Edit tool/UTF-8 Python | Rewrite files with PowerShell 5.1 `Get-Content`/`Set-Content` |

## 19\. Not verified (for the maintainers)

| Item | Why |
| --- | --- |
| Whether CI jobs are enforced as required checks | README states branch protection is not available on the current GitHub plan; not checked against GitHub settings |
| Contents of `.claude/skills/api-endpoint`, `pr-review`, `adr`, `contract-reconciliation` beyond their front matter | Only headers read; summarised from front matter and README/ONBOARDING |
| ESLint test-file override details (which rules are relaxed) | Block seen but not read to the end |
| Exact required-reviewer configuration of the qa/uat/prod GitHub Environments | Lives in GitHub settings, not in the repo |
