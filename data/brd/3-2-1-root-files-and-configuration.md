---
pageId: "130777089"
title: "3.2.1. Root Files and Configuration"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-27T10:23:14.536Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/130777089/3.2.1.+Root+Files+and+Configuration"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.1. Root Files and Configuration

Every statement on this page was checked against the repository root (branch `chore/merge-dev-and-safe-deps`, snapshot 2026-10-27). Paths are relative to the repo root (`brownbox-node-blueprint/`). "Touch it when" lists the situations in which a developer should edit the file. Parent page: 3.2. Application Structure.

## 1\. Root layout at a glance

```
brownbox-node-blueprint/
├── src/                     application code (modules, shared, config, infrastructure)
├── test/                    e2e, integration contract and security specs + builders/support/fixtures
├── prisma/                  schema.prisma + migrations/ (baseline 20261017120000_baseline)
├── scripts/                 seed, bootstrap, validators, OpenAPI generator, scaffolder, CLIs
├── docs/                    adr/, blueprint/, decisions/, deployment/, api-implementation-status.md
├── security/                audit-exceptions.json + README (dependency-audit exceptions)
├── .claude/                 shared Claude Code rules, skills, agents, hooks, settings
├── .github/                 workflows/, CODEOWNERS, dependabot.yml, pull_request_template.md
├── .husky/                  Git hooks (pre-commit, commit-msg, pre-push)
├── .vscode/                 extensions.json (recommended extensions only)
├── package.json  pnpm-lock.yaml  pnpm-workspace.yaml  .npmrc  .nvmrc
├── tsconfig.json  tsconfig.build.json  tsconfig.jest.json  nest-cli.json
├── eslint.config.mjs  prettier.config.mjs  .prettierignore  .editorconfig  .gitattributes
├── commitlint.config.mjs  .lintstagedrc.json
├── .env.example  (.env = local, gitignored)
├── docker-compose.yml  Dockerfile  .dockerignore
├── sonar-project.properties  .spectral.yml  .gitleaksignore
├── prisma.config.ts  openapi.json (generated, gitignored)
├── README.md  CONTRIBUTING.md  ONBOARDING.md  CLAUDE.md  SECURITY.md  THIRD_PARTY_NOTICES.md
└── dist/  coverage/  coverage-e2e/  node_modules/  src/generated/   (generated, gitignored)
```

## 2\. Documentation and governance files

| File | Purpose | Touch it when |
| --- | --- | --- |
| `README.md` | Setup, scripts table, quality workflow, hooks, CI, Docker, database, local development notes, project structure, troubleshooting. CLAUDE.md requires it to stay in sync with repo behaviour. | You change setup, prerequisites, commands, source structure, import conventions, environments, build output, validation or developer workflow. Do not document planned work as implemented. |
| `CONTRIBUTING.md` | Branching/promotion flow, commit messages, code style gates, tests, versioning (SemVer by hand in `package.json`), documentation, PR rules. | The team process changes. |
| `ONBOARDING.md` | Day-one guide, "where the truth lives" table, 11-step flow of a piece of work, Claude Code overview, newcomer surprises, first week. | The onboarding path or the tooling it points to changes. |
| `CLAUDE.md` | Index of `.claude/rules/` and `.claude/skills/`, the two agents, the guardrail hooks, README-maintenance rule. | You add, rename or remove a rule, skill, agent or hook. `.github/CODEOWNERS` routes `CLAUDE.md` and `.claude/` to the owner. |
| `SECURITY.md` | Policy: report vulnerabilities privately through GitHub private vulnerability reporting (Security tab, "Report a vulnerability"); never a public issue. | Rarely; the reporting process changes. |
| `THIRD_PARTY_NOTICES.md` | Attribution required by licences of third-party data/content. Currently lists DB-IP "IP to City Lite" (CC BY 4.0) used for Audit GeoIP enrichment. Software dependencies are not repeated here. | You add third-party data or content that needs attribution. |

## 3\. Package and runtime configuration

### 3.1 `package.json`

| Field | Value (verified) |
| --- | --- |
| name / version | `brownbox-node-blueprint` / `0.1.0` (bumped manually per SemVer, CONTRIBUTING "Versioning") |
| `engines` | `node >=24 <25`, `pnpm >=11 <12` |
| `packageManager` | `pnpm@11.21.0` |
| `private` / `license` | `true` / `UNLICENSED` |

Scripts (all from `package.json`):

| Script | What it runs | Use it to |
| --- | --- | --- |
| `setup` | `node scripts/setup.mjs`: `pnpm install --frozen-lockfile` then `pnpm run check` | First-time clone validation (also installs Husky hooks). |
| `run:local` | `node scripts/run-local.mjs`: installs deps if `node_modules` missing, best-effort `docker compose up -d`, then `pnpm start:dev` | Fastest "just run it". |
| `postinstall` | `prisma generate` | Automatic; creates `src/generated/prisma`. |
| `prepare` | `husky` | Automatic; installs Git hooks on `pnpm install`. |
| `db:generate` | `prisma generate` | Regenerate the Prisma client after a schema change. |
| `db:migrate` | `prisma migrate dev --create-only && pnpm run lint:migrations:fix && prisma migrate dev` | Create a migration locally: generate, fix `DATETIME2(3)` precision, then apply. Pass `--name <desc>`. |
| `db:migrate:deploy` | `prisma migrate deploy` | Apply committed migrations (CI/CD and fresh gate databases). Never `migrate dev` outside local. |
| `seed` | `ts-node -r tsconfig-paths/register scripts/seed.ts` | Apply every module's system seed data (idempotent). Needs `DATABASE_URL`. |
| `bootstrap:super-admin` | `scripts/bootstrap-super-admin.ts` | Create the initial Super Admin once per environment; later runs only validate. |
| `bootstrap:super-admin:validate` | same, with `--validate` | Read-only check, no password needed. |
| `audit:replay-dead-letters` | `scripts/audit-replay-dead-letters.ts` | List, or (with `--operator --reason --event-id/--all`) replay dead-lettered audit events. |
| `audit:index-policy` | `scripts/audit-index-policy.ts` | Plan / apply (local emulator only) / verify the Audit Cosmos index merge. |
| `build` | `nest build` | Compile `src/` to `dist/` (`deleteOutDir: true`). |
| `start` / `start:dev` / `start:debug` | `nest start` / `--watch` / `--debug --watch` | Run the app. |
| `start:prod` | `node dist/main.js` | Run the compiled build. |
| `format` / `format:check` | Prettier write / check on `src`, `test`, `scripts` `*.ts` | Format code. |
| `lint` / `lint:fix` | ESLint on `{src,test,scripts}/**/*.ts` | Lint (type-checked rules, boundaries, naming). |
| `lint:names` | `node scripts/validate-file-names.mjs` | Validate file/folder naming (ADR-0008, ADR-0023). |
| `lint:migrations` / `lint:migrations:fix` | `node scripts/validate-migration-sql.mjs [--fix]` | Enforce `DATETIME2(3)` in migration SQL. |
| `lint:routes` | `node scripts/validate-routes.mjs` | Route conformance against generated `openapi.json`. |
| `lint:all` | `lint` + `lint:names` + `lint:migrations` | Everything lint-like. |
| `typecheck` | `tsc -b --noEmit` | Type-check without emitting. |
| `check` | `format:check` + `lint:all` + `typecheck` + `build` | The pre-PR static gate. |
| `validate` | `check` + `test` | What the pre-push hook runs. |
| `validate:ci` | `check` + `test:cov` + `test:integration` + `test:e2e:cov` | What CI's `check` job runs. |
| `test` / `test:watch` / `test:cov` | Jest unit tests (config in `package.json#jest`) | Unit tests; `test:cov` enforces the coverage gates. |
| `test:integration` | `jest --config ./test/jest-integration.json --passWithNoTests --forceExit` | Real-database integration specs (skip without `DATABASE_URL`). |
| `test:e2e` / `test:e2e:cov` | `jest --config ./test/jest-e2e.json --forceExit [--coverage]` | HTTP e2e specs; `:cov` writes LCOV to `coverage-e2e/`. |
| `test:security` | `jest --config ./test/jest-security.json --forceExit` | Dependency-advisory and request-parsing security specs; no database. |
| `spec:generate` | `scripts/generate-openapi-spec.ts` | Write `openapi.json` from the app's decorators. |
| `spec:lint` | `spectral lint openapi.json --ruleset .spectral.yml` | Lint the spec. |
| `spec:check` | `spec:generate` + `spec:lint` + `lint:routes` | Spec + route conformance (runs in CI). |
| `new:endpoint` | `node scripts/new-endpoint.mjs` | Scaffold DTOs, service, unit spec and e2e spec for a route (`--help`). |

Jest unit config lives inside `package.json#jest` (`rootDir: src`, `testRegex: .*\\.spec\\.ts$`, `@app/@modules/@shared/@config/@infrastructure/@test` path mappers, `jose` ESM transform exception, output `coverage/`). Coverage thresholds (100% statements/branches/functions/lines) apply to `src/modules/*/domain/**/*.ts`, `src/modules/*/application/**/*.ts`, and a listed set of `src/shared/audit/audit-*.ts` files.

Runtime stack: NestJS 11, Prisma 7 with `@prisma/adapter-mssql`, Azure SDKs (Cosmos, Key Vault, App Configuration, Storage Blob, Communication Email), OpenTelemetry, pino, argon2, jose, Joi, class-validator, firebase-admin. Dev stack: TypeScript ~6.0, ESLint 10, Jest 30, Prettier, Husky, lint-staged, commitlint, Spectral. Full list: page 3.2.5.

Touch it when: you add/remove a dependency or script, or bump the version. `CODEOWNERS` requires review from `@hardik-bbc` and `@Raj-Pratap-Singh-26` for `package.json`, `pnpm-lock.yaml`, `Dockerfile`, `prisma/schema.prisma`. Update the README scripts table in the same change.

### 3.2 `pnpm-lock.yaml`

Locked dependency graph. CI and `pnpm setup` use `--frozen-lockfile`; a mismatch must be fixed by regenerating and committing the lockfile, never by dropping the flag (README Troubleshooting). Do not hand-edit. Excluded from Prettier (`.prettierignore`) and the header convention.

### 3.3 `pnpm-workspace.yaml`

pnpm 11 reads settings here (not `package.json#pnpm`).

| Key | Meaning |
| --- | --- |
| `overrides` | Forces patched versions of transitive dependencies (e.g. `@nestjs/platform-express>multer: 2.5.0`, `express>body-parser: 2.4.0`, `qs`, `fast-uri`, `proxy-addr`, `handlebars`, scoped `js-yaml` entries). Each carries a comment naming the advisory and when to remove it. |
| `auditConfig.ignoreGhsas` | An advisory with no fixed release yet (currently `GHSA-vfj7-8cjw-p6xm`). |
| `allowBuilds` | Per-package decision on whether install/postinstall scripts may run (`prisma`, `@prisma/engines`, `protobufjs`, `unrs-resolver`, `@parcel/watcher` true; `@scarf/scarf`, `@firebase/util`, `argon2` false). |
| `onlyBuiltDependencies` | `unrs-resolver`. |

Touch it when: a dependency audit needs a transitive version lifted, or pnpm writes an `ERR_PNPM_IGNORED_BUILDS` placeholder (read the package's install script fully, set `true`/`false` with a comment; never blanket-approve).

### 3.4 `.npmrc`

| Setting | Effect |
| --- | --- |
| `engine-strict=true` | `pnpm install` fails on a Node/pnpm version outside `engines`. |
| `shamefully-hoist=false` | Strict, non-hoisted `node_modules`. |
| `strict-peer-dependencies=false` | Peer-dependency conflicts do not fail install. |
| `min-release-age=7` | Refuses package versions published less than 7 days ago (supply-chain cooldown, same rationale as `dependabot.yml`). |

Touch it when: changing install policy (needs team agreement; it affects CI and Docker).

### 3.5 `.nvmrc`

Contents: `24`. Lets nvm/fnm/volta pick Node 24. Keep aligned with `engines`, the `Dockerfile` (`node:24-alpine`) and `ci.yml` (`node-version: 24`). Touch it when upgrading Node (ADR-0001/0018).

## 4\. TypeScript and build

| File | Purpose | Key verified settings | Touch it when |
| --- | --- | --- | --- |
| `tsconfig.json` | Base compiler config for app, tests and scripts. | CommonJS, target ES2022, decorators + `emitDecoratorMetadata`, `strict` plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals/Parameters`, `noImplicitReturns`; `baseUrl ./`; path aliases `@app/*`, `@modules/*`, `@shared/*`, `@config/*`, `@infrastructure/*` (all `src/...`) and `@test/*` (`test/*`); `incremental: true`. | Adding a path alias (also add it to the Jest mappers in `package.json`, `test/jest-*.json` and ESLint element patterns) or changing strictness (needs an ADR; ADR-0004/0020). |
| `tsconfig.build.json` | Used by `nest build`. | Extends base; `rootDir ./src`, `incremental false`; excludes `test`, `scripts`, `dist`, `**/*spec.ts`, `prisma.config.ts`. | You add a top-level folder that must not ship. |
| `tsconfig.jest.json` | Used by ts-jest in all Jest configs. | Extends base with `allowJs: true`. | Test transform problems. |
| `nest-cli.json` | Nest CLI config. | `sourceRoot: src`, `monorepo: false`, `deleteOutDir: true`. | Rarely. |

Output: `dist/` (gitignored, deleted and rebuilt by `nest build`). Run in production with `node dist/main.js`.

## 5\. Code quality and hygiene

| File | Purpose | Verified details | Touch it when |
| --- | --- | --- | --- |
| `eslint.config.mjs` | Flat ESLint config. | `typescript-eslint` recommended type-checked; `eslint-config-prettier`; `simple-import-sort`; `import-x/no-cycle` (error); `eslint-plugin-boundaries` layering (see 3.2.6); `no-explicit-any`, `no-floating-promises`, `no-console` errors; `unused-imports`; `@typescript-eslint/naming-convention` (camelCase default, PascalCase types, no `I` prefix on interfaces); warn-level `complexity 15`, `max-depth 4`, `max-params 4`, `max-lines 300`, `max-lines-per-function 60`. Ignores `dist`, `coverage`, `src/generated`. | Layering rules change (needs ADR-0021 update), or a new top-level source folder needs a boundary element. |
| `prettier.config.mjs` | Formatting. | `semi: false`, `singleQuote`, `trailingComma: all`, `printWidth 100`, `tabWidth 2`, `endOfLine lf`. | Almost never; changes reformat the repo. |
| `.prettierignore` | Prettier skips. | `dist`, `node_modules`, `pnpm-lock.yaml`, `.pnpm-store`, `*.log`. | A generated file keeps failing `format:check`. |
| `.editorconfig` | Editor defaults. | utf-8, LF, final newline, trim trailing whitespace (not in `.md`), 2-space indent. | Rarely. |
| `.gitattributes` | Line endings. | `* text=auto eol=lf`; images and fonts marked binary. | Adding a binary type. |
| `.lintstagedrc.json` | What the pre-commit hook runs on staged files. | `*.ts`: `eslint --fix` + `prettier --write`; `*.{json,md,yml,yaml,html}`: `prettier --write`; `prisma/migrations/**/*.sql`: `node scripts/validate-migration-sql.mjs --fix`. | You add a file type that must be auto-formatted on commit. |
| `commitlint.config.mjs` | Commit message lint. | Extends `@commitlint/config-conventional` (ADR-0010), run by `.husky/commit-msg`. | Changing allowed types/rules (needs team agreement and an update of the `commit-convention` skill). |
| `.husky/pre-commit`, `commit-msg`, `pre-push` | Git hooks. | `pnpm exec lint-staged`; `pnpm exec commitlint --edit "$1"`; `pnpm validate`. `.husky/_` is generated by `pnpm prepare` and gitignored. | See 3.2.6. Never bypass with `--no-verify`. |
| `.vscode/extensions.json` | Recommended editor extensions only. | ESLint, Prettier, EditorConfig, Jest, Claude Code, ChatGPT, YAML, GitHub PR and Actions. | Adding a recommended extension. |

## 6\. Environment and local infrastructure

### 6.1 `.env.example` (and `.env`)

`.env` is gitignored (also `.env.development/.test/.production`); copy `.env.example` to `.env` only to override settings. dev/qa/uat/prod get values from the deployment platform and Azure Key Vault, never from a file (ADR-0007). The tests and the final local gate run **without** `.env`.

Variable groups in `.env.example` (names only; no secret values are committed; secret slots are left empty):

| Group | Examples (verified names) | Notes |
| --- | --- | --- |
| Core runtime | `NODE_ENV=local`, `PORT=3000`, `APP_URL` | `APP_URL` required in deployed environments. |
| Optional runtime limits (commented, in-code defaults) | `LOG_LEVEL`, `APPLICATIONINSIGHTS_CONNECTION_STRING`, `OTEL_SERVICE_NAME`, `SHUTDOWN_GRACE_PERIOD_MS`, `REQUEST_BODY_LIMIT`, `THROTTLE_LIMIT`, `THROTTLE_TTL_SECONDS`, `DATABASE_TRANSACTION_TIMEOUT_MS`, `DATABASE_TRANSACTION_MAX_WAIT_MS`, `DATABASE_LOCK_TIMEOUT_MS`, `KEY_VAULT_READ_MAX_ATTEMPTS`, `CORS_ORIGINS` | ADR-0012, ADR-0047, ADR-0057. |
| Scheduled jobs | `JOBS_ENABLED`, `JOB_LEASE_SECONDS` | Jobs need `DATABASE_URL`; `JOBS_ENABLED` defaults to false under Jest (ADR-0058). |
| Azure config | `AZURE_KEY_VAULT_URL`, `AZURE_APP_CONFIGURATION_ENDPOINT` | Unset locally; no live Azure needed (ADR-0034). |
| Feature flags | `FEATURE_<NAME>=true\|false` | Read through `FeatureFlagsService`. |
| SQL | `DATABASE_URL` (commented; local value matches docker-compose), `SQL_PASSWORD`, `SQL_CONNECTION_STRING` (reserved, empty) | Local line: `sqlserver://localhost:14330;database=brownbox_dev;user=SA;password=...;trustServerCertificate=true`. |
| Cosmos DB | `COSMOS_ENDPOINT`, `COSMOS_KEY` (emulator's public fixed key, commented), `COSMOS_REQUEST_TIMEOUT_SECONDS`, `COSMOS_MAX_RETRY_ATTEMPTS`, `COSMOS_PREFERRED_REGION`, `COSMOS_CONNECTION_STRING` | Optional; emulator via compose profile. |
| CORS | `CORS_ORIGINS` | Unset locally = `http://localhost:5173`; unset in deployed envs = CORS disabled. |
| Identity and Authentication | `IDENTITY_ENABLED`, `IDENTITY_BASE_URL`, invitation/activation/discovery settings and rate limits, password policy, MFA, login lockout, session/device/logout limits, access/refresh token and cookie settings, password reset, device tracking/geolocation, push, login-attempt retention | Defaults in `src/config/identity.config.ts`. |
| Identity secrets (empty slots) | `IDENTITY_PASSWORD_PEPPER`, `IDENTITY_MFA_OTP_HMAC_KEY`, `IDENTITY_LOGIN_IDENTIFIER_HMAC_KEY`, `IDENTITY_ACCESS_TOKEN_SIGNING_PRIVATE_KEY`, `IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY`, `IDENTITY_FCM_CREDENTIALS`, `EMAIL_PROVIDER_API_KEY`, `GEOIP_API_KEY` | Never commit values. |
| User Management | `USER_MANAGEMENT_*` (directory / department / mutation rate limits, page sizes, query timeout, hierarchy depth, mapping limits, idempotency TTL, deactivation transfer limit) |  |
| Tenant Management / Sales CRM / Approvals | `TENANT_MANAGEMENT_*`, `SALES_CRM_*`, `APPROVAL_*` (same eight API settings each) and `APPROVAL_NOTIFICATION_RELAY_*` | Relay is `APPROVAL_NOTIFICATION_RELAY_ENABLED=false` by default. |
| Authorization | `AUTHORIZATION_*` (enforcement switches, cache, assignments, scopes, rate limits, protected role policy, audit switches) | Several enforcement switches cannot be turned off (README). |
| Notifications | `NOTIFICATION_*` (channels, providers, rate limits, batching, retry, templates, retention, attachments, audit) | Secret slots such as `NOTIFICATION_ACS_CREDENTIAL`, `NOTIFICATION_FCM_CREDENTIALS`, `NOTIFICATION_BLOB_STORAGE_CONNECTION_STRING`, `NOTIFICATION_SECRET_VARIABLE_ENCRYPTION_KEY`. |
| Audit | `AUDIT_*` (Cosmos DB/container, retention, archive, payload limits, PII protection and key versions, outbox relay, retry, query limits and rate limits, GeoIP, export, lifecycle) | PII protection and body capture settings are fixed platform-wide (see header comments in the file). Secrets: `AUDIT_PII_ENCRYPTION_KEY`, `AUDIT_IP_HMAC_KEY`, `AUDIT_ARCHIVE_STORAGE_CONNECTION_STRING`. |
| Bootstrap (documented in README, not in `.env.example`) | `BOOTSTRAP_SUPER_ADMIN_EMAIL`, `_FIRST_NAME`, `_LAST_NAME`, `_INITIAL_PASSWORD` | Set in your shell or `.env`; in deployed envs the password comes from Key Vault secret `bootstrap-super-admin-initial-password`. |

Validation lives in `src/config/env.validation.ts` (Joi) and typed loaders in `src/config/*.config.ts`; the human-readable reference is `src/config/README.md`. Touch `.env.example` when: you add, rename or remove an environment variable (also update `env.validation.ts`, the module config loader, `src/config/README.md`, and note it in the PR "Database and configuration" section).

### 6.2 `docker-compose.yml`

Local backing services only; the app runs on the host.

| Service | Image | Host ports | Notes |
| --- | --- | --- | --- |
| `mssql` (container `brownbox-local-sql`) | `mcr.microsoft.com/mssql/server:2022-latest`, `platform: linux/amd64` | `14330 -> 1433` | Named volume `mssql-data`; healthcheck via `sqlcmd`; SA password is a non-secret local value shown in the file. |
| `cosmos` (container `brownbox-local-cosmos`) | `mcr.microsoft.com/cosmosdb/linux/azure-cosmos-emulator:vnext-latest` | `8081`, `8080`, `1234` | Behind the `cosmos` Compose profile; start with `docker compose up -d cosmos`. |

Redis and Service Bus emulators are intentionally absent (no real implementation yet). Touch it when: a new backing service gets a real implementation (add it in the same change) and update `.env.example` + README.

### 6.3 `Dockerfile` and `.dockerignore`

Multi-stage build on `node:24-alpine` (ADR-0016): `deps` (prod-only install with `--ignore-scripts`), `build` (dev install, `prisma generate`, `pnpm run build`), `runtime` (dist + prod `node_modules` only, npm/npx/corepack removed, non-root user `nestjs`, `EXPOSE 3000`, `HEALTHCHECK` on `/health/live`, `NODE_ENV=prod`, OCI labels from `IMAGE_VERSION/REVISION/CREATED` build args). `.dockerignore` mirrors `.gitignore` and also drops `test`, `docs`, `*.md`, `.git`, `.husky`. No secret is baked in. Touch it when: the runtime, build steps or required files change; CODEOWNERS requires review. CI scans the built image with Trivy.

### 6.4 `prisma.config.ts` and `prisma/`

`prisma.config.ts` is the Prisma CLI config (schema `prisma/schema.prisma`, migrations `prisma/migrations`, datasource URL from `process.env.DATABASE_URL`, loads `.env` through `dotenv/config`, tolerates an unset URL so `prisma generate` works without a database). It is excluded from `tsconfig.build.json`. `prisma/migrations/` currently starts from a single baseline `20261017120000_baseline` (append-only from now, ADR-0037 addendum). Touch them following the `db-migration` skill. Details: page 3.2.4.

## 7\. API contract, quality and security tooling files

| File | Purpose | Verified details | Touch it when |
| --- | --- | --- | --- |
| `openapi.json` | Generated OpenAPI document. | Gitignored; produced by `pnpm spec:generate` (boots `AppModule` without listening); consumed by Spectral and `lint:routes`. | Never edit by hand; regenerate. |
| `.spectral.yml` | Spectral ruleset for `openapi.json`. | `extends: spectral:oas`. | Adding custom API lint rules. |
| `sonar-project.properties` | SonarQube Cloud config. | project key `Insight-Box_brownbox-node-blueprint`, org `insightbox`, sources/tests `src`, excludes generated code and spec files, LCOV from `coverage/lcov.info` and `coverage-e2e/lcov.info`. | Sources layout or report paths change. Report-only today (ADR-0049). |
| `.gitleaksignore` | Gitleaks false-positive allowlist. | One fingerprint (`<commit>:<file>:<rule>:<line>`) per reviewed finding, each with a comment saying why. Currently includes the Cosmos emulator's public key shown in `.env.example`. | A reviewed false positive. Never to hide a real secret. |
| `security/audit-exceptions.json` + `security/README.md` | Reviewed, expiring exceptions to the dependency audit, applied by `scripts/audit-policy.mjs`. | Record fields: advisory id, package, reviewed version, allowed paths, owner, approvedBy, expiresAt, assumptions, removal conditions. Renewal needs a new PO decision in `docs/decisions/`. | An unfixable high/critical advisory needs a temporary exception. Delete the record once fixed (a stale record fails the job). |
| `.github/` | CI/CD workflows, CODEOWNERS, Dependabot, PR template. | See 3.2.6. | Changing pipelines; CODEOWNERS routes to `@hardik-bbc`. |
| `.claude/` | Shared Claude Code rules, skills, agents, hooks, settings. | See 3.2.6. `settings.local.json` and `scheduled_tasks.lock` are gitignored. | Changing team conventions for AI-assisted work. |

## 8\. Other top-level directories

| Directory | Contents | Notes |
| --- | --- | --- |
| `src/` | `main.ts`, `app.module.ts`, `config/`, `infrastructure/`, `modules/` (identity, authorization, users, tenants, sales-crm, approvals, notifications, audit), `shared/`, `generated/` | Layering enforced by ESLint boundaries. See 3.2.2 and 3.2.3. |
| `test/` | `*.e2e-spec.ts`, `*.integration-spec.ts` (cross-module and contract specs), `builders/`, `support/`, `fixtures/`, `contracts/`, `security/`, `jest-e2e.json`, `jest-integration.json`, `jest-security.json` | Three extra Jest configs (e2e, integration, security). |
| `scripts/` | `setup.mjs`, `run-local.mjs`, `seed.ts`, `bootstrap-super-admin.ts`, `generate-openapi-spec.ts`, `new-endpoint.mjs`, `validate-file-names.mjs`, `validate-migration-sql.mjs`, `validate-routes.mjs`, `validate-pr-description.mjs`, `audit-policy.mjs`, `audit-index-policy.ts`, `audit-replay-dead-letters.ts`, `build-geoip-fixture.mjs`, `route-conformance-baseline.json`, `sql/` | `route-conformance-baseline.json` only shrinks: never add a new route to it. |
| `docs/` | `adr/` (0000-0062 + template), `blueprint/` (overview, phase checklists, `error-codes.md`, `module-ownership.md`), `decisions/` (PO rulings), `deployment/`, `implementation-notes/`, `api-implementation-status.md` | Read `docs/blueprint/00-overview.md` first. |

## 9\. Generated and ignored output

| Path | Produced by | Gitignored | Notes |
| --- | --- | --- | --- |
| `dist/` | `pnpm build` | yes | Safe to delete; rebuilt. |
| `coverage/` | `pnpm test:cov` | yes | Unit LCOV; read by Sonar. |
| `coverage-e2e/` | `pnpm test:e2e:cov` | yes | E2E LCOV; read by Sonar. |
| `node_modules/` | `pnpm install` | yes |  |
| `src/generated/prisma` | `prisma generate` (postinstall) | yes | "Cannot find module '@app/generated/prisma/client'" means run `pnpm db:generate`. |
| `openapi.json` | `pnpm spec:generate` | yes |  |
| `prisma.config.js(.map)`, `scripts/*.js(.map)`, `*.tsbuildinfo` | tool caches | yes |  |
| `.husky/_` | `husky` via `prepare` | yes |  |
| `.env`, `.claude/settings.local.json` | you | yes | Personal/local only. |

## 10\. Open inconsistencies found while verifying (for the maintainers)

| Item | Detail |
| --- | --- |
| `.env` needed? | README says no `.env` is needed because every setting has a Local default, but also says the Identity access-token signing key is required at startup when `IDENTITY_ENABLED` is true "Local included". Confirm on a clean clone. |
