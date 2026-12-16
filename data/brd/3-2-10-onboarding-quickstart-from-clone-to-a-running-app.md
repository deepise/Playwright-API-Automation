---
pageId: "130777111"
title: "3.2.10. Onboarding Quickstart: From Clone to a Running App"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-27T08:15:03.285Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/130777111/3.2.10.+Onboarding+Quickstart+From+Clone+to+a+Running+App"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.10. Onboarding Quickstart: From Clone to a Running App

Steps are taken from `README.md` (Prerequisites, Setup, Database, Local development notes, Troubleshooting), `ONBOARDING.md`, `CONTRIBUTING.md`, `package.json`, `scripts/setup.mjs`, `scripts/run-local.mjs`, `docker-compose.yml` and `.env.example`. They were read and cross-checked in the files; **they were not executed** while writing this page. Treat a first run on a clean machine as the real test and correct this page if a step differs.

## 1\. Prerequisites

| Need | Version / detail | Why / source |
| --- | --- | --- |
| Node.js | 24.x (`.nvmrc` = `24`; `engines`: `>=24 <25`) | Use nvm/fnm/volta so `.nvmrc` is picked up |
| pnpm | 11.x via Corepack (`corepack enable`); `packageManager: pnpm@11.21.0` | `engine-strict=true` in `.npmrc` makes a mismatch fail `pnpm install` |
| Docker Desktop (or Docker Engine + Compose plugin) | any recent | Local SQL Server (and optional Cosmos DB emulator) via `docker-compose.yml` |
| Git | with `user.name` set | The file-header convention takes `@author` from `git config user.name` |
| Claude Code (optional but team standard) + Atlassian (Confluence) connector | space **IB** | Needed for the spec-related skills and agents (`ONBOARDING.md`) |
| Recommended VS Code extensions | ESLint, Prettier, EditorConfig, Jest, Claude Code, YAML, GitHub PR and Actions | `.vscode/extensions.json` |
| Apple Silicon note | SQL Server image is `linux/amd64`; enable "Use Rosetta for x86/amd64 emulation" in Docker Desktop if it will not start | README Troubleshooting |

## 2\. Setup flow

```
clone ─► corepack enable ─► pnpm setup ─► docker compose up -d ─► .env (DATABASE_URL)
   ─► pnpm exec prisma migrate dev ─► (SNAPSHOT isolation) ─► pnpm seed
   ─► pnpm bootstrap:super-admin ─► pnpm start:dev ─► http://localhost:3000
```

### Step 1. Clone and install

```powershell
git clone <repo-url> brownbox-node-blueprint
cd brownbox-node-blueprint
corepack enable
pnpm setup
```

No clone URL or access instructions exist in the repository docs, so `<repo-url>` is a placeholder: ask a team member for repository access and the URL.

`pnpm setup` (`scripts/setup.mjs`) runs `pnpm install --frozen-lockfile` (also generates the Prisma client through `postinstall` and installs Husky hooks through `prepare`), then `pnpm run check` (format check, lint, naming, migration SQL check, type-check, build). It stops at the first failure.

Shortcut: `pnpm run:local` (`scripts/run-local.mjs`) installs dependencies if `node_modules` is missing, tries `docker compose up -d` (best effort: warns instead of failing without Docker), then runs `pnpm start:dev`. It does not migrate or seed.

### Step 2. Start the local database

```bash
docker compose up -d
docker compose ps        # wait until mssql shows (healthy): about 15 to 30 s
```

| Item | Value (from `docker-compose.yml`) |
| --- | --- |
| Container | `brownbox-local-sql`, image `mcr.microsoft.com/mssql/server:2022-latest` |
| Host port | `14330` (container 1433) |
| SA password | `LocalDev!SqlPass123` (non-secret local value shown in the repo) |
| Data | named volume `mssql-data` (survives `docker compose down`; `docker compose down -v` wipes it) |
| Cosmos DB emulator (optional, for Audit work) | `docker compose up -d cosmos` (profile `cosmos`; ports 8081, 8080, 1234; slower to become healthy, give it a minute) |

### Step 3. Environment file

Copy `.env.example` to `.env` (gitignored) only to override settings. For the local database, uncomment/add the line from `.env.example` (it matches the compose file exactly):

```
DATABASE_URL=sqlserver://localhost:14330;database=brownbox_dev;user=SA;password=LocalDev!SqlPass123;trustServerCertificate=true
```

`trustServerCertificate=true` is required for the container's self-signed certificate. For Cosmos locally, uncomment `COSMOS_ENDPOINT=http://localhost:8081` and the emulator's fixed public `COSMOS_KEY` (both shown in `.env.example`).

Per the README, `DATABASE_URL` is optional: without it the app boots, `GET /health` reports the database as `not_configured`, and integration tests skip.

What the code confirms about `.env`: in `src/config/env.validation.ts` the Identity secrets (`IDENTITY_ACCESS_TOKEN_SIGNING_PRIVATE_KEY`, `IDENTITY_MFA_OTP_HMAC_KEY`, `IDENTITY_LOGIN_IDENTIFIER_HMAC_KEY`) are `requiredWhenDeployed`, that is, enforced only in deployed environments. The app is therefore not blocked at startup locally by a missing key; signing in does need the keys (step 8). The README sentence that says the signing key is required at startup locally is unclear and should be reconciled by the maintainers.

### Step 4. Migrate the database

```bash
pnpm exec prisma migrate dev      # applies prisma/migrations (baseline 20261017120000_baseline)
```

Then, once per new local database (the README notes a new database has SNAPSHOT isolation off and "Get Role Configuration Summary" answers `503 / 2020` without it):

```bash
echo "ALTER DATABASE CURRENT SET ALLOW_SNAPSHOT_ISOLATION ON;" | npx prisma db execute --stdin
```

Do not use `prisma migrate reset`, and never reset or drop the shared `brownbox_dev` database.

### Step 5. Seed reference data

```bash
pnpm seed
```

Applies, in dependency order, the system data: Authorization roles and permissions, Tenant Management and Sales CRM reference data, role permissions and delegation rules, User Management departments and mappings, notification types and templates (`scripts/seed.ts`, ADR-0059). Idempotent; safe to re-run. Needs `DATABASE_URL`.

### Step 6. Create the initial Super Admin (local, once)

Set these in your shell or `.env` (use a mailbox you control and a strong password: 12+ characters, upper and lower case, digit and symbol, not containing your email or name; never commit it):

```
BOOTSTRAP_SUPER_ADMIN_EMAIL=you@example.com
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME=Local
BOOTSTRAP_SUPER_ADMIN_LAST_NAME=Administrator
BOOTSTRAP_SUPER_ADMIN_INITIAL_PASSWORD=<generated locally>
```

```bash
pnpm bootstrap:super-admin            # creates user, credential, SUPER_ADMIN assignment, PLATFORM scope
pnpm bootstrap:super-admin:validate   # read-only check, no password needed
pnpm bootstrap:super-admin            # again: "No changes required"
```

To bootstrap again locally, recreate the database (`docker compose down -v`, then repeat from step 2). The account must change its initial password on first use (see step 8).

### Step 7. Run the app

```bash
pnpm start:dev        # hot reload; port 3000 (PORT)
```

| URL | What |
| --- | --- |
| `http://localhost:3000/health/live`, `/health/ready` | Public probes (outside the `/api/v1` prefix) |
| `http://localhost:3000/api/docs` | Swagger UI, when enabled for the environment (not in prod) |
| `http://localhost:3000/api/v1/...` | API routes |

Every route except sign-in, recovery and probe routes needs a bearer session token.

### Step 8. Logging in locally (only if you need to call protected routes)

Per the README, locally you need these in `.env` (generate each as base64 of 32 random bytes with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`): `IDENTITY_LOGIN_IDENTIFIER_HMAC_KEY`, `IDENTITY_MFA_OTP_HMAC_KEY`, plus an RSA signing key in `IDENTITY_ACCESS_TOKEN_SIGNING_PRIVATE_KEY` (one line with literal `\n`; generated with `openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048`), and the Notifications email settings (ACS sender and credential, `NOTIFICATION_SECRET_VARIABLE_ENCRYPTION_KEY`) so the MFA code can be emailed. Login (`POST /api/v1/identity/login`) and MFA verify (`POST /api/v1/identity/mfa/verify`) require a trusted `Origin` header (locally `http://localhost:5173`, or whatever `CORS_ORIGINS` lists); `curl` sends none, so add `-H "Origin: http://localhost:5173"`. To use Swagger UI add the API's own origin to `CORS_ORIGINS` (e.g. `http://localhost:5173,http://localhost:3000`). The bootstrapped Super Admin has `mustChangePassword: true`: until `POST /api/v1/identity/password/change` succeeds it may only call `GET /api/v1/identity/me` (everything else `403 / 1043`). Change Password revokes all sessions; log in again. Details: `src/modules/identity/api/README.md`.

## 3\. Running the checks and tests

| Goal | Command | Needs |
| --- | --- | --- |
| Format + lint + names + migrations + types + build | `pnpm check` | nothing |
| Unit tests | `pnpm test` / `pnpm test:cov` (100% gate on `domain/` and `application/`) | nothing |
| Integration tests | `pnpm test:integration` | `DATABASE_URL` exported (skips otherwise) |
| End-to-end tests | `pnpm test:e2e` | migrated and seeded database (`DATABASE_URL`) |
| Security regression tests | `pnpm test:security` | nothing |
| What pre-push runs | `pnpm validate` (= `check` + unit tests) |  |
| What CI runs | `pnpm validate:ci`, then `pnpm test:security` and `pnpm spec:check` | fresh migrated + seeded DB |
| Spec and route conformance | `pnpm spec:check` |  |

Before opening a PR run the `local-gate` procedure (fresh uniquely named database, **no `.env`**, CI-equivalent steps; see page 3.2.6, section 11). Keep your day-to-day `brownbox_dev` separate from the gate database.

## 4\. Your first change (condensed from `ONBOARDING.md`)

| Step | Action |
| --- | --- |
| 1 | Read `docs/blueprint/00-overview.md`, skim `docs/adr/README.md`, read `CONTRIBUTING.md` |
| 2 | Open `src/modules/users` (Departments) end to end: `api/` to `application/` to `domain/` with `infrastructure/` implementing domain ports |
| 3 | Pick a small API from `docs/api-implementation-status.md` (NOT STARTED or PARTIAL); reconcile the Confluence spec, agree numbered decisions with the PO |
| 4 | Branch from `dev`; scaffold with `pnpm new:endpoint`; build with permissions in the service, appCodes, transactions, audit events in the same transaction |
| 5 | Write unit (100% on domain/application), e2e (through a real login) and integration tests |
| 6 | Update status index (repo + Confluence 113344599), module README, `docs/blueprint/error-codes.md`, `src/config/README.md` as touched |
| 7 | `pnpm spec:check`, then the local gate; open a PR with every template section filled; ask the `branch-reviewer` agent to review first |

## 5\. Troubleshooting (from `README.md` and the `.claude` skills)

| Symptom | Cause and fix |
| --- | --- |
| `pnpm install` fails with a Node/pnpm version error | `engine-strict=true` enforces `engines`. Use nvm/fnm/volta or `corepack enable`. On macOS a permission error from `corepack enable` usually means installer/Homebrew Node: switch to nvm/fnm/volta or run `sudo corepack enable` once |
| `pnpm install --frozen-lockfile` fails | `pnpm-lock.yaml` out of sync with `package.json`. Regenerate and commit the lockfile; do not drop the flag (CI uses it) |
| Every `pnpm run`/`pnpm exec` fails with `ERR_PNPM_IGNORED_BUILDS` after adding a dependency | pnpm blocks install scripts; it wrote a placeholder in `pnpm-workspace.yaml` `allowBuilds`. Read that package's install script, set it `true` or `false` with a comment; do not blanket-approve |
| `Cannot find module '@app/generated/prisma/client'` | Prisma client not generated (normally automatic via `postinstall`). Run `pnpm db:generate` |
| `docker compose up` fails or `docker` not found | Docker Desktop not installed or running. `pnpm run:local`'s Docker step is best effort; the app still boots but database-backed features will not work |
| SQL container slow or will not start on Apple Silicon | Image is amd64 only; runs under emulation. Enable Rosetta for x86/amd64 emulation in Docker Desktop |
| Prisma migrate or integration tests cannot connect right after `docker compose up -d` | SQL Server needs about 15 to 30 s; wait for `docker compose ps` to show `(healthy)` |
| Prisma connection error mentioning TLS/certificate | `DATABASE_URL` lacks `trustServerCertificate=true`. Copy the exact line from `.env.example` |
| `pnpm test:integration` reports tests skipped | Expected when `DATABASE_URL` is not set in that shell. Export it (the `local-gate` skill notes the same for "skipped" integration suites) |
| `docker compose up -d` does not start Cosmos | Expected: it is behind the `cosmos` profile. `docker compose up -d cosmos` (slow first start) |
| HTTP 429 while testing locally | The global rate limit (100 requests per minute per client, ADR-0047) applies locally. Wait or restart the app |
| Browser frontend cannot send `Idempotency-Key`/`If-Match` or read `ETag` | Its origin must be in `CORS_ORIGINS` (`src/infrastructure/cors-options.ts` allows and exposes those headers) |
| `403 / 0005` on Login, MFA or password-recovery calls | Missing trusted `Origin`/`Referer`. Send `Origin: http://localhost:5173` (or a configured origin) |
| `403 / 1043` on most calls after bootstrap login | `mustChangePassword`: call Change Password first |
| `503 / 2020` from Get Role Configuration Summary | SNAPSHOT isolation is off on your database (step 4) |
| A commit is blocked by lint in a file you did not expect | `.lintstagedrc.json` globs are repo-wide. Run `pnpm exec lint-staged` to see what it checks |
| Commit rejected by commitlint | Use `<type>(<scope>): <imperative summary>` with a type from the list on page 3.2.6, section 5 |
| Push is slow or fails | `pre-push` runs `pnpm validate` on the working tree (not the commit); fix failures, never `--no-verify`; stash WIP first |
| Password-hasher specs and every e2e suite fail at once on Windows | Smart App Control intermittently blocks the `argon2` native module. Environmental; confirm the rest with `jest --testPathIgnorePatterns password-hasher password-history-validator` and report it |
| Files look corrupted (mojibake, BOM) on Windows | Do not edit with PowerShell 5.1 `Get-Content`/`Set-Content`; use the editor or UTF-8 Python |
| Audit GeoIP locally | Off by default. To try it set `AUDIT_GEOIP_ENABLED=true` and `AUDIT_GEOIP_LOCAL_FILE=test/fixtures/geoip/dbip-city-lite-fixture.mmdb`; the fixture only loads until 30 December 2026 (databases older than 90 days are rejected; rebuild with `node scripts/build-geoip-fixture.mjs`) |
| Jobs seem to do nothing | Jobs need `DATABASE_URL`; `JOBS_ENABLED=false` switches them off; tests run with them off. Apply migrations so the outbox tables exist |

## 6\. Where to read next

| Question | Source |
| --- | --- |
| What should an API do? | Confluence 3.5.x pages; data model 3.3.x |
| What is built? | `docs/api-implementation-status.md` (mirrors Confluence 113344599) |
| Why built this way? | `docs/adr/` and `docs/decisions/` (PO rulings) |
| Which error code? | `docs/blueprint/error-codes.md` |
| How does module X work? | `src/modules/<x>/README.md` and each layer's README; page 3.2.3 |
| Which env variables? | `src/config/README.md`, `.env.example`; page 3.2.1 |
| Azure setup / release runbooks | `docs/deployment/` |

## 7\. Not verified

| Item | Note |
| --- | --- |
| Commands were not executed | The steps are cross-read from README, ONBOARDING, scripts and compose; a dry run on a clean machine is recommended |
| `prisma migrate dev` creating the database | The `local-gate` skill says `migrate deploy` creates a missing database; the same was assumed for `migrate dev` and not tested |
| Clone URL and repository access | Not documented in the repo; `<repo-url>` is a placeholder |
