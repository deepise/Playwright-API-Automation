---
pageId: "130711554"
title: "3.2.5. Dependencies and Versions"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-27T08:13:33.317Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/130711554/3.2.5.+Dependencies+and+Versions"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.5. Dependencies and Versions

Snapshot of branch `chore/merge-dev-and-safe-deps` on 2026-10-27. Versions come from `package.json` and `pnpm-lock.yaml` (the `importers` section); regenerate this page when either changes. Only DIRECT dependencies are listed (74: 39 prod, 35 dev). Transitive dependencies are out of scope.

## 1\. Runtime and platform versions

| Item | Value | Source |
| --- | --- | --- |
| Node.js | 24 (`engines.node` `>=24 <25`; `.nvmrc` = `24`) | `package.json`, `.nvmrc`, ADR-0018 |
| pnpm | 11.21.0 exactly (`packageManager`); `engines.pnpm` `>=11 <12` | `package.json`, ADR-0002, ADR-0018 |
| TypeScript | `~6.0.2`, resolved 6.0.3 (compile target ES2022) | `package.json`, `tsconfig.json`, ADR-0020 |
| Container base image (build and runtime) | `node:24-alpine`, three stages `deps`, `build`, `runtime`; installs with `pnpm install --frozen-lockfile --ignore-scripts`, runs `prisma generate` then `pnpm run build` | `Dockerfile` |
| Local SQL Server | `mcr.microsoft.com/mssql/server:2022-latest`, host port 14330 mapped to 1433 | `docker-compose.yml` |
| Local Cosmos DB emulator | `mcr.microsoft.com/cosmosdb/linux/azure-cosmos-emulator:vnext-latest`; not started by a bare `docker compose up -d` (Cosmos is optional) | `docker-compose.yml` |
| CI SQL Server service | `mcr.microsoft.com/mssql/server:2022-latest` | `.github/workflows/ci.yml` |
| CI Node | `node-version: 24`; pnpm version read from `packageManager` | `.github/workflows/ci.yml` |
| Semgrep (SAST job) | `pip install semgrep==1.181.0` on Python 3.14, pinned on purpose (see comments in the workflow) | `.github/workflows/security.yml` |

Note: the image tags `2022-latest` and `vnext-latest` float; they are not pinned to a digest. Verified by reading the files only, not by pulling images.

### GitHub Actions (pinned by commit SHA, version in a trailing comment)

| Action | Version | Where |
| --- | --- | --- |
| `actions/checkout` | v7.0.1 | ci.yml, security.yml and other workflows |
| `actions/setup-node` | v7.1.0 | ci.yml, security.yml |
| `pnpm/action-setup` | v6.1.0 | ci.yml, security.yml |
| `actions/upload-artifact` | v7.0.2 | ci.yml, security.yml |
| `actions/download-artifact` | v8.0.2 | ci.yml |
| `actions/setup-python` | v7.0.0 | security.yml (Semgrep) |
| `azure/login` | v3.1.0 | ci.yml (azure/login steps) |
| `SonarSource/sonarqube-scan-action` | v8.3.0 | ci.yml |
| `aquasecurity/trivy-action` | v0.36.0 | ci.yml (docker job, image scan) |

Versions were taken by grep over `.github/workflows/*.yml`; the "Where" column is a summary and was not checked job by job.

## 2\. Direct dependencies by area

Column notes: "Declared range" is the specifier in `package.json`; "Resolved" is the version in `pnpm-lock.yaml`; "Related ADR" lists ADRs that mention the package (text search, then curated; not exhaustive). A range without `^` or `~` is an exact pin. `pnpm-workspace.yaml` forces `@opentelemetry/resources` to `^2.10.0`, so the lockfile importer specifier differs from `package.json` for that one package (resolved 2.12.0 either way).

### Framework (NestJS core)

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `@nestjs/common` | `^11.2.7` | 11.2.7 | prod | Decorators, pipes, exceptions, Logger base (the NestJS core API) | ADR-0003, ADR-0019 |
| `@nestjs/core` | `^11.2.7` | 11.2.7 | prod | DI container, app factory, module system | ADR-0003, ADR-0019 |
| `@nestjs/platform-express` | `^11.2.7` | 11.2.7 | prod | Express HTTP adapter (body parsers, CORS, helmet wiring) | ADR-0003, ADR-0019 |
| `@nestjs/config` | `^4.0.0` | 4.0.4 | prod | ConfigModule; typed configuration loaded and validated at boot | ADR-0007, ADR-0034 |
| `@nestjs/event-emitter` | `^3.1.0` | 3.1.0 | prod | In-process events. Registered in `AppModule`; today the only subscriber is `DomainEventLoggerService` and no module emits events (see page 3.2.9) | ADR-0024, ADR-0028, ADR-0044 |
| `@nestjs/schedule` | `^6.1.3` | 6.1.3 | prod | Scheduled jobs (used by the shared job runner: Audit relay, dead-letter monitor and GeoIP refresh, Notifications jobs, Identity and Approvals relays) | ADR-0058 |
| `@nestjs/swagger` | `^11.4.7` | 11.4.7 | prod | OpenAPI document and Swagger UI | ADR-0022, ADR-0053 |
| `@nestjs/throttler` | `^6.7.1` | 6.7.1 | prod | HTTP rate limiting (`src/infrastructure/guards/app-throttler.guard.ts`) | ADR-0047 |
| `reflect-metadata` | `^0.2.2` | 0.2.2 | prod | Decorator metadata polyfill required by Nest and class-transformer | n/a |
| `rxjs` | `^7.8.1` | 7.8.2 | prod | Observables used by Nest interceptors and event handling | n/a |

### Database and ORM

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `@prisma/client` | `^7.10.1` | 7.10.1 | prod | Generated Prisma client (generator provider "prisma-client", output under `src/generated`) | ADR-0037 |
| `@prisma/adapter-mssql` | `^7.10.1` | 7.10.1 | prod | Prisma driver adapter for SQL Server | ADR-0037, ADR-0040 |
| `mssql` | `^12.7.9` | 12.7.9 | prod | SQL Server driver used by the adapter | ADR-0037, ADR-0040 |

### Auth, crypto and identity helpers

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `argon2` | `^0.45.1` | 0.45.1 | prod | Argon2id password hashing (its build script is blocked in `pnpm-workspace.yaml`; prebuilt binaries are used) | ADR-0055 |
| `jose` | `^6.2.12` | 6.2.12 | prod | JWT signing and verification for access tokens (`src/modules/identity/application/access-token.service.ts`) | ADR-0055 |
| `ua-parser-js` | `^1.0.41` | 1.0.41 | prod | User-agent parsing for request context (`src/shared/request-context/user-agent.ts`). Held on 1.x: 2.x is AGPL-3.0 (`.github/dependabot.yml`) | ADR-0055 |
| `libphonenumber-js` | `1.13.10` | 1.13.10 | prod | Phone number parsing and normalisation (`src/shared/contact/phone-number.ts`); pinned exactly | n/a |

### Validation and configuration

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `class-validator` | `^0.15.1` | 0.15.1 | prod | DTO validation decorators | ADR-0013, ADR-0035, ADR-0036 |
| `class-transformer` | `^0.5.1` | 0.5.1 | prod | DTO transformation used with the validation pipe | n/a |
| `joi` | `^18.2.9` | 18.2.9 | prod | Environment variable schema validation (`src/config/env.validation.ts`) and bootstrap config | ADR-0034 |

### Logging and observability

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `pino` | `^10.4.0` | 10.4.0 | prod | Structured JSON logger | ADR-0033, ADR-0045 |
| `nestjs-pino` | `^5.3.1` | 5.3.1 | prod | Nest integration for pino (request logging, correlation id) | ADR-0033 |
| `pino-pretty` | `^13.2.0` | 13.2.0 | prod | Human-readable log output; declared as a runtime dependency | ADR-0033 |
| `@opentelemetry/api` | `^1.9.1` | 1.9.1 | prod | Tracing API | ADR-0012 |
| `@opentelemetry/auto-instrumentations-node` | `^0.81.1` | 0.81.1 | prod | Automatic instrumentation | ADR-0012 |
| `@opentelemetry/resources` | `^2.12.0` | 2.12.0 (lockfile importer specifier ^2.10.0) | prod | OpenTelemetry resource attributes | ADR-0012 |
| `@opentelemetry/sdk-node` | `^0.223.0` | 0.223.0 | prod | OpenTelemetry Node SDK | ADR-0012 |
| `@opentelemetry/sdk-trace-base` | `^2.12.0` | 2.12.0 | prod | OpenTelemetry trace SDK base | n/a |
| `@opentelemetry/semantic-conventions` | `^1.43.0` | 1.43.0 | prod | OpenTelemetry attribute names | ADR-0012 |
| `@azure/monitor-opentelemetry-exporter` | `1.0.0-beta.32` | 1.0.0-beta.32 | prod | Exports telemetry to Azure Monitor; pinned exactly (beta release) | ADR-0012 |

### Azure, Cosmos and messaging providers

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `@azure/cosmos` | `^4.10.1` | 4.10.1 | prod | Cosmos DB client (Audit store) | ADR-0030 |
| `@azure/identity` | `^4.14.0` | 4.14.0 | prod | Azure credential chain for Key Vault, App Configuration, Storage, Cosmos | ADR-0034 |
| `@azure/keyvault-secrets` | `^4.11.2` | 4.11.2 | prod | Key Vault secrets (`src/shared/security/key-vault.service.ts`) | ADR-0034 |
| `@azure/app-configuration` | `^1.13.0` | 1.13.0 | prod | Azure App Configuration loading (`src/config/azure-app-configuration.config.ts`) | n/a |
| `@azure/storage-blob` | `12.34.0` | 12.34.0 | prod | Blob storage for the GeoIP dataset (`src/modules/audit/infrastructure/geoip/audit-geoip-datasets.repository.ts`); pinned exactly | ADR-0062 |
| `@azure/communication-email` | `^1.1.0` | 1.1.0 | prod | Azure Communication Services email provider (`src/modules/notifications/infrastructure/acs-email-provider.ts`) | ADR-0029 |
| `firebase-admin` | `^14.5.0` | 14.5.0 | prod | FCM push provider (`src/modules/notifications/infrastructure/fcm-push-provider.ts`) | ADR-0029 |
| `maxmind` | `5.0.7` | 5.0.7 | prod | Reads the DB-IP City Lite MMDB for Audit GeoIP (`audit-geoip-mmdb-opener.ts`); pinned exactly | ADR-0062 |

### HTTP and security

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `helmet` | `^8.3.0` | 8.3.0 | prod | Security response headers | ADR-0011, ADR-0047 |

### Testing

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `jest` | `^30.5.2` | 30.5.2 | dev | Test runner (unit, integration, e2e and security configs) | ADR-0014 |
| `ts-jest` | `^29.4.15` | 29.4.15 | dev | TypeScript transform for Jest (`tsconfig.jest.json`) | ADR-0014 |
| `supertest` | `^7.3.1` | 7.3.1 | dev | HTTP assertions in e2e tests | ADR-0014 |
| `@nestjs/testing` | `^11.2.7` | 11.2.7 | dev | Nest testing module utilities | ADR-0014 |
| `@types/jest` | `^30.0.0` | 30.0.0 | dev | Types for Jest | n/a |
| `@types/supertest` | `^7.2.1` | 7.2.1 | dev | Types for supertest | n/a |

### Lint, format and tooling

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `eslint` | `^10.12.0` | 10.12.0 | dev | Linter (`eslint.config.mjs`) | ADR-0023 |
| `@eslint/js` | `^10.0.1` | 10.0.1 | dev | ESLint core config | ADR-0023 |
| `typescript-eslint` | `^8.71.2` | 8.71.2 | dev | TypeScript lint rules | ADR-0023 |
| `eslint-config-prettier` | `^10.1.8` | 10.1.8 | dev | Disables rules that clash with Prettier | ADR-0023 |
| `eslint-plugin-boundaries` | `^7.2.0` | 7.2.0 | dev | Enforces module boundaries | ADR-0021, ADR-0024 |
| `eslint-plugin-import-x` | `^4.17.1` | 4.17.1 | dev | Import rules | ADR-0023 |
| `eslint-import-resolver-typescript` | `^4.4.5` | 4.4.5 | dev | Resolves tsconfig path aliases for lint | ADR-0021 |
| `eslint-plugin-simple-import-sort` | `^14.0.0` | 14.0.0 | dev | Import ordering | ADR-0023 |
| `eslint-plugin-unused-imports` | `^4.4.1` | 4.4.1 | dev | Removes unused imports | ADR-0023 |
| `globals` | `^17.13.0` | 17.13.0 | dev | Global variable sets used by `eslint.config.mjs` | n/a |
| `prettier` | `^3.9.10` | 3.9.10 | dev | Formatter (`prettier.config.mjs`) | ADR-0023 |
| `husky` | `^9.1.7` | 9.1.7 | dev | Git hooks (`.husky/`) | ADR-0023 |
| `lint-staged` | `^17.6.0` | 17.6.0 | dev | Runs fixers on staged files (`.lintstagedrc.json`) | ADR-0023 |
| `@commitlint/cli` | `^21.2.3` | 21.2.3 | dev | Conventional Commits check (commit-msg hook) | ADR-0010 |
| `@commitlint/config-conventional` | `^21.2.3` | 21.2.3 | dev | Conventional Commits ruleset (`commitlint.config.mjs`) | ADR-0010 |
| `@stoplight/spectral-cli` | `^6.17.0` | 6.17.0 | dev | Lints the generated `openapi.json` (`.spectral.yml`, `pnpm spec:lint`) | ADR-0022 |
| `@nestjs/cli` | `^11.0.0` | 11.0.24 | dev | `nest build` / `nest start` | ADR-0019 |
| `@nestjs/schematics` | `^11.0.0` | 11.1.0 | dev | Nest CLI code generators | ADR-0019 |
| `prisma` | `^7.10.1` | 7.10.1 | dev | Prisma CLI (generate, migrate) | ADR-0037 |
| `dotenv` | `^17.4.2` | 17.4.2 | dev | Loads `.env` for `prisma.config.ts` and tests | ADR-0007 |
| `parse5` | `^7.3.0` | 7.3.0 | dev | HTML parsing for notification template content checks (`src/modules/notifications/infrastructure/notification-template-content-checks.ts`); listed as dev but imported from `src` | ADR-0029 |
| `ts-node` | `^10.9.2` | 10.9.2 | dev | Runs `scripts/*.ts` (seed, bootstrap, audit CLIs) | ADR-0059 |
| `tsconfig-paths` | `^4.2.0` | 4.2.0 | dev | Resolves path aliases under ts-node | n/a |
| `ts-loader` | `^9.5.1` | 9.6.2 | dev | No direct import found in the repo (UNVERIFIED purpose; probably Nest CLI tooling) | n/a |
| `source-map-support` | `^0.5.21` | 0.5.21 | dev | No direct import found in the repo (UNVERIFIED purpose) | n/a |

### Language and types

| Package | Declared range | Resolved | Prod/Dev | Purpose in this repo | Related ADR |
| --- | --- | --- | --- | --- | --- |
| `typescript` | `~6.0.2` | 6.0.3 | dev | TypeScript compiler, tilde-pinned to the 6.0 line | ADR-0004, ADR-0020 |
| `@types/node` | `^24.13.3` | 24.13.3 | dev | Node typings (24 line) | ADR-0018 |
| `@types/express` | `^5.0.0` | 5.0.6 | dev | Express typings | n/a |
| `@types/ua-parser-js` | `^0.7.39` | 0.7.39 | dev | Typings for ua-parser-js 1.x | ADR-0055 |

## 3\. pnpm configuration and overrides

`package.json`'s own `pnpm.overrides` is not read as of pnpm 11; the settings live in `pnpm-workspace.yaml` (its header says so).

- `overrides` (transitive-dependency security patches, each commented in the file with the advisory and when to remove it): `@nestjs/platform-express>multer` 2.5.0, `express>body-parser` 2.4.0, `qs`, `mysql2`, `deepmerge-ts`, `fast-uri`, scoped `js-yaml` entries (`@istanbuljs/load-nyc-config`, `cosmiconfig`, `@nestjs/swagger`), `proxy-addr`, `handlebars`, `fast-copy`, `@opentelemetry/core`, `@opentelemetry/resources`, `brace-expansion@1` and `brace-expansion@2`.

- `auditConfig.ignoreGhsas`: GHSA-vfj7-8cjw-p6xm (braces, dev tooling only, no fix published). Time-limited exceptions are tracked in `security/audit-exceptions.json` and enforced by `scripts/audit-policy.mjs` (see `security/README.md`).

- `onlyBuiltDependencies`: `unrs-resolver`.

- `allowBuilds` (install scripts are blocked unless listed): allowed for `@prisma/engines`, `prisma`, `protobufjs`, `unrs-resolver`, `@parcel/watcher`; blocked for `@scarf/scarf`, `@firebase/util`, `argon2`.

- Read the comment beside an entry before changing it: several say "remove once X publishes Y".

## 4\. Dependency governance policy (ADR-0052)

Source: `docs/adr/0052-dependency-governance-policy.md` (Accepted, dated 2026-08-27).

- **Owners**: Architect (Hardik Patel) and Tech Lead (Raj Pratap Singh). Both are code owners for `package.json`, `pnpm-lock.yaml`, `.github/dependabot.yml`, `Dockerfile` and `prisma/schema.prisma` in `.github/CODEOWNERS`. Either can review; it is not a dual sign-off. Enforcement through branch protection is not active (GitHub plan limitation, ADR-0015/0052).

- **Automation**: Dependabot (`.github/dependabot.yml`) targets `dev`, runs monthly (cron on the 28th, Asia/Kolkata), groups updates into one PR per ecosystem, waits a 7-day cooldown, and ignores `ua-parser-js` major bumps (2.x is AGPL-3.0). A reminder issue (`.github/workflows/dependency-review-reminder.yml`, monthly) carries the manual review checklist.

- **Vulnerability response SLA** (CVE in an already-merged dependency): Critical 48 hours, High 7 days, Medium 30 days (next monthly review), Low no forced timeline.

- **Gate on every PR** (ADR-0025): `pnpm audit --audit-level=high` in the `dependency-audit` job of `security.yml`, plus secret scan and SAST. An exception needs an unexpired, exactly matching record in `security/audit-exceptions.json`.

- **Upgrade policy for pinned platform dependencies**: evaluate within about one quarter of the trigger (read the changelog, spike on a throwaway branch, run `pnpm run validate:ci`, then write or update the ADR, or document the blocker and defer).

    - Node.js: next LTS line once it reaches Active LTS (current pin Node 24).

    - NestJS: within a quarter of a new major, or immediately when a Node/TypeScript upgrade needs it.

    - TypeScript: quarterly, minors included (hence the tilde pin); immediately if the frontend blueprint changes its pin.

    - Prisma: only once a new major leaves release-candidate status; `prisma`, `@prisma/client`, `@prisma/adapter-mssql` and `mssql` move together, and the spike must also run `prisma migrate dev` and `migrate deploy` against a real database.

    - Security-driven upgrades skip the quarterly cadence and follow the SLA.

- **Deprecated libraries**: a replacement evaluation starts on an npm deprecation, an archived or 12-month-silent repository, or no security patches; the replacement lands as its own ADR or an addendum.

## 5\. How to add or upgrade a dependency

1. Check first: is it needed, is the licence compatible (precedent: ua-parser-js 2.x is AGPL), is there already a library or helper in `src/shared/`?

2. Use pnpm only (ADR-0002): `pnpm add <pkg>` or `pnpm add -D <pkg>`. Never npm or yarn, and never hand-edit `pnpm-lock.yaml`. Commit `package.json` and `pnpm-lock.yaml` together.

3. If install reports a blocked build script, do not blanket-approve it. Review the script and add an entry with a reason to `allowBuilds` in `pnpm-workspace.yaml`, as the existing ones do.

4. Run `pnpm audit --audit-level=high` and the local gate (`local-gate` skill; `pnpm run validate:ci` is the CI-equivalent sequence). For Prisma changes, also run migrations on a disposable database.

5. A choice between competing libraries, or a change to an enforced convention, needs an ADR (`adr` skill, `docs/adr/template.md`). Routine bumps and bug fixes do not (`docs/adr/README.md`).

6. For a security-driven bump, follow the SLA above; if an override is needed, add it to `pnpm-workspace.yaml` with a comment saying when to remove it.

7. The PR touches code-owner paths (`package.json`, lockfile), so expect review from the Architect or Tech Lead. `THIRD_PARTY_NOTICES.md` exists at the repo root; whether it must be updated for a new dependency was not checked.

## 6\. Open points to verify

- `ts-loader` and `source-map-support` have no direct import under `src/`, `scripts/`, `test/` or the config files; their role is unconfirmed.

- Image tags `2022-latest` and `vnext-latest` float.

- `parse5` is a devDependency but is imported by production source (`notification-template-content-checks.ts`); the Docker runtime stage installs with `--prod`. Whether that file runs in the image was not verified.
