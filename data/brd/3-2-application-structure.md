---
pageId: "5701670"
title: "3.2. Application Structure"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-27T10:22:14.080Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/5701670/3.2.+Application+Structure"
parentId: "5079051"
rootPageId: "5079051"
depth: 1
ancestors: ["3. Backend Platform"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2. Application Structure

This is the index for how the `brownbox-node-blueprint` repository is organised: what each folder and file is for, what each module does (and does not do), the dependencies and versions in use, the development practices and tooling, and where to look when you work on or fix something. A new developer should be able to read this tree and know how the project fits together and how to contribute.

Written from the repository on branch `chore/merge-dev-and-safe-deps`, snapshot **2026-10-27**. The code is the source of truth: if a page here and the code disagree, trust the code and correct the page. Each child page ends with a "not verified" or "open points" list that says what was only read, not run.

## 1\. Read this first

| If you are... | Start with |
| --- | --- |
| New to the team | 3.2.10 Onboarding Quickstart [[3.2.10. Onboarding Quickstart: From Clone to a Running App]], then this page, then 3.2.3 Module Reference [[3.2.3. Module Reference]] |
| About to change something and unsure where | 3.2.7 Where Do I Look? [[3.2.7. Where Do I Look? Task-Based Guide]] |
| Reading code and hitting unfamiliar words | 3.2.8 Glossary [[3.2.8. Glossary]] |
| Ready to open a PR | 3.2.6 Development Practices and Tooling [[3.2.6. Development Practices and Tooling]] |

## 2\. Pages in this section

| Page | What it covers |
| --- | --- |
| 3.2.1 Root Files and Configuration [[3.2.1. Root Files and Configuration]] | Every root-level file: `package.json` scripts, TypeScript/ESLint/Prettier configs, `.env.example` variable groups, Docker, pnpm settings, generated output |
| 3.2.2 src Core [[3.2.2. src Core: Bootstrap, Config, Infrastructure and Shared]] | `main.ts` bootstrap order, `app.module.ts`, `src/config`, `src/generated`, `src/infrastructure`, and every one of the 25 `src/shared` folders with what each is and is not for |
| 3.2.3 Module Reference [[3.2.3. Module Reference]] | The eight business modules: purpose, owned tables, routes, key files, ports, what each is not responsible for, seeders, jobs, error codes, tests, "start here if you are fixing X"; plus the module dependency map |
| 3.2.4 Prisma, Scripts, Tests, Docs and CI Folders [[3.2.4. Prisma, Scripts, Tests, Docs and CI Folders]] | `prisma/` rules, every file in `scripts/`, the `test/` layout and where a new test goes, `docs/`, `.github/`, `.husky/`, `security/` |
| 3.2.5 Dependencies and Versions [[3.2.5. Dependencies and Versions]] | All 74 direct dependencies with declared and resolved versions, runtime and CI versions, pnpm overrides, the governance policy and how to add or upgrade a dependency |
| 3.2.6 Development Practices and Tooling [[3.2.6. Development Practices and Tooling]] | Husky, lint-staged, ESLint and module boundaries, Prettier, commit rules, validators, test tiers and coverage gates, Sonar/Semgrep/Gitleaks/audit, CI workflows, branching, the local gate, documentation, logging, database and team rules, `.claude/`, PR expectations, Do/Don't |
| 3.2.7 Where Do I Look? [[3.2.7. Where Do I Look? Task-Based Guide]] | 35 common tasks mapped to the exact files, skill and ADR to read |
| 3.2.8 Glossary [[3.2.8. Glossary]] | Project vocabulary: appCode, port, outbox, maker-checker, gate, promotion branch and more |
| 3.2.9 Architecture Flows and Conventions [[3.2.9. Architecture Flows and Conventions]] | Layering and allowed imports, the HTTP request lifecycle step by step, a traced example request, the error contract, tenancy, outbox and events, scheduled jobs, naming and envelope conventions |
| 3.2.10 Onboarding Quickstart [[3.2.10. Onboarding Quickstart: From Clone to a Running App]] | Clone to running app, running tests, your first change, troubleshooting |

## 3\. The repository at a glance

```
brownbox-node-blueprint/
├── src/                      application code
│   ├── main.ts               process entry: HTTP server setup
│   ├── app.module.ts         composition root: config, global filter/guard/interceptor, all modules
│   ├── config/               Joi env schema + typed config loaders (one per module)
│   ├── infrastructure/       app-wide HTTP plumbing: filters, guards, interceptors, decorators, health, Swagger
│   ├── shared/               cross-cutting libraries and cross-module ports (no business rules)
│   ├── modules/              the 8 business modules (below)
│   └── generated/            Prisma client output (generated, git-ignored)
├── test/                     e2e, integration, contract and security specs + builders/support/fixtures
├── prisma/                   schema.prisma + migrations (single baseline, append-only)
├── scripts/                  seed, bootstrap, validators, OpenAPI generator, endpoint scaffolder, ops CLIs
├── docs/                     adr/ (decisions), decisions/ (PO rulings), blueprint/, deployment/, API status index
├── security/                 reviewed, expiring dependency-audit exceptions
├── .claude/                  shared Claude Code rules, skills, agents, hooks
├── .github/                  CI/CD workflows, CODEOWNERS, Dependabot, PR template
├── .husky/                   git hooks (pre-commit, commit-msg, pre-push)
└── root config files         package.json, tsconfig*, eslint, prettier, docker, sonar, env example ...
```

## 4\. The eight modules

| Module | One line | What it is NOT |
| --- | --- | --- |
| `identity` | Login with OTP, sessions, tokens, refresh, password recovery, invitations, devices, and the global access-token guard | Roles, permissions, business profile, sending emails |
| `authorization` | Roles, permissions, assignments, scopes, delegation rules and the permit/deny decision engine | Authentication, sessions, business hierarchy |
| `users` | Business profile (position, department, employee code), Sales reporting hierarchy, departments, user directory and edit lifecycle | Accounts and credentials, roles, prospects |
| `tenants` | Bank identity (`TEN-<n>`) and its reference data: bank types, core banking solutions, states, tier schemes | Prospect pipeline, approvals, operational tenant provisioning (not built) |
| `sales-crm` | Prospect aggregate over a bank identity: ownership, contact, notes, lead sources | Bank identity record, approval decisions, user hierarchy |
| `approvals` | Typed maker-checker for Executive prospect submissions: routing, decisions, reassignment | A generic approval engine, the prospect data itself |
| `notifications` | EMAIL, PUSH and in-app inbox: types, templates, audiences, deliveries, preferences | Deciding who to notify or what the content means |
| `audit` | Platform audit log in Cosmos DB, fed by the SQL outbox; search and detail APIs | Deciding what to audit (producers do), application logs |

Modules reach each other only through a module's `public-api/index.ts` or a shared port in `src/shared/`; lint enforces it. Full detail and the dependency map are on 3.2.3 [[3.2.3. Module Reference]].

## 5\. How a request flows (summary)

```
HTTP request
  -> middleware (trust proxy, helmet, HTTPS, CORS, body limits, correlation id, request context)
  -> global guards (throttler, discovery budget, access token / principal)
  -> ValidationPipe (DTO, unknown fields rejected)
  -> controller (thin: rate-limit admit, build command)
  -> application service (permission check, idempotency, ONE SQL transaction)
       -> repository (Prisma)        -> AuditPublisher -> audit_outbox   (same transaction)
  -> SuccessResponseInterceptor (envelope)   |  GlobalExceptionFilter (error contract + appCode)

later, asynchronously: audit relay job -> validate, protect PII -> Cosmos DB (dead-letter on failure)
```

Step-by-step detail with the file for each step, and a traced `POST /api/v1/users/departments`, is on 3.2.9 [[3.2.9. Architecture Flows and Conventions]].

## 6\. Rules that apply to every contribution

- **Spec first.** Confluence is the source of truth for contracts; numbered decisions go to the PO before code.

- **Layering.** Respect the module boundaries; import another module only through its `public-api` or a shared port.

- **Audit and logging.** Decide audit events and log lines up front; publish audit in the same SQL transaction; never log secrets or personal data.

- **Tests.** 100% coverage gate on `domain/` and `application/`; e2e through a real login; never lower a gate or skip a test.

- **Database.** Disposable, uniquely named local databases only; never reset or drop `brownbox_dev`; migrations are append-only.

- **Docs.** File header and JSDoc on every new file and function; update module README, error-code catalogue, `.env.example` and the API status index with the change.

- **Process.** Conventional Commits; feature branch from `dev`; squash into `dev`; promotions use merge commits; push and PRs only when the developer asks.

The full list, with the reasons and the tools that enforce each rule, is on 3.2.6 [[3.2.6. Development Practices and Tooling]].

## 7\. Known gaps in the repository (found while writing these pages)

| Item | Detail |
| --- | --- |
| `.env` at startup | The README says both that no `.env` is needed and that the Identity signing key is required at startup locally; the code only requires it in deployed environments (login needs it) |
| Designed, not built | Tenant resolver and cross-tenant access policy, Azure Service Bus, Redis cache, Blob storage client, in-process domain events (nothing emits one), `FeatureFlagsService` (no module uses it), `TENANT_HIERARCHY_PORT` (stub) |
| Not built yet (APIs) | Users: My Team, Preview/Deactivate User, List User Assigned Tenants; Sales CRM: Archive/Restore; Audit: export APIs (deferred) |

## 8\. Keeping these pages correct

- Each page carries the snapshot date and branch. When you change structure, a command, a dependency, a module boundary or a convention, update the matching page in the same change as the code (the README rule in `CLAUDE.md` still applies to `README.md`).

- The dependency table (3.2.5 [[3.2.5. Dependencies and Versions]]) is derived from `package.json` and `pnpm-lock.yaml`; regenerate it after dependency bumps.

- Module status and API counts live in the API Implementation Status Index (3.5.0) and `docs/api-implementation-status.md`, not here.

- Page 3.2 and its children are not the API status index, so the standing edit approval for that page does not cover them; follow the usual team process for further Confluence changes.

- Last reviewed 2026-10-27: licence, Dependabot cadence and stale-doc notes updated to match PR docs/license-dependabot-stale-docs.
