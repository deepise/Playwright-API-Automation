---
pageId: "130809878"
title: "3.2.2. src Core: Bootstrap, Config, Infrastructure and Shared"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-27T08:09:18.167Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/130809878/3.2.2.+src+Core+Bootstrap+Config+Infrastructure+and+Shared"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.2. src Core: Bootstrap, Config, Infrastructure and Shared

Audience: new developers. Everything here was read from the repository (paths given). ADR numbers refer to `docs/adr/`. Path aliases (from `tsconfig.json`): `@app/*`\=`src/*`, `@modules/*`, `@shared/*`, `@config/*`, `@infrastructure/*`, `@test/*`. Module internals are on page 3.2.3; request flow on page 3.2.9.

## 1\. Top-level map of `src/`

| Path | What it is |
| --- | --- |
| `src/main.ts` | Process entry point; `bootstrap()` configures the HTTP server. |
| `src/app.module.ts` | The composition root (`AppModule`): global config, filters, interceptors, guards, and every feature module. |
| `src/config/` | Typed configuration loaders and the Joi environment schema. |
| `src/generated/` | Prisma client output. Generated, git-ignored, never hand-edited. |
| `src/infrastructure/` | App-wide HTTP/platform plumbing (not a module's own `infrastructure/` layer). |
| `src/shared/` | Cross-cutting libraries and cross-module contracts (ports). No business rules. |
| `src/modules/` | The bounded contexts: `identity`, `authorization`, `users`, `tenants`, `sales-crm`, `approvals`, `notifications`, `audit` (page 3.2.3). |

**Common mix-up:** `decorators`, `dto`, `filters`, `guards`, `health`, `interceptors`, `lifecycle` and `validators` are **not** under `src/shared/`. They live in `src/infrastructure/` (section 5). `src/shared/` has exactly these 25 subdirectories: approvals, audit, authorization, cache, constants, contact, cosmos, crypto, database, directory, errors, feature-flags, idempotency, jobs, logging, messaging, observability, rate-limit, readiness, request-context, security, seeding, storage, tenancy, utils.

## 2\. Bootstrap: `main.ts` and `app.module.ts`

### 2.1 `src/main.ts`

First statement: `import '@shared/observability/tracing'` (must run before Nest/Express load so OpenTelemetry can patch `http`). Then `bootstrap()` does, in this order:

| # | Step | Notes / ADR |
| --- | --- | --- |
| 1 | `NestFactory.create(AppModule, { bufferLogs: true, abortOnError: false })` | `abortOnError:false` so every bootstrap failure reaches the single `fatal` log path (ADR-0033 addendum). |
| 2 | `app.useLogger(app.get(Logger))` | Switches to nestjs-pino. |
| 3 | `app.set('trust proxy', 1)` | One proxy hop (Azure), ADR-0047. |
| 4 | `applyEntityTagPolicy(app)` | Turns off Express auto-ETag (`infrastructure/entity-tag-policy.ts`). |
| 5 | `helmet(...)` | On in every env; CSP disabled outside `prod` so Swagger UI works (ADR-0011). |
| 6 | `createHttpsRedirectMiddleware()` | All envs except `local` (ADR-0047). |
| 7 | `applyCorsPolicy(app, cors.origins)` | Credentialed CORS for configured origins only; warns if none. |
| 8 | `applyRouteBodyLimits(app, limit)` then `applyBodyParsers(app, limit)` | Capped route parsers first; global JSON/urlencoded parsers + error translation (413/0003, 400/0001). |
| 9 | `app.setGlobalPrefix('api', { exclude: ['health','health/{*path}'] })` | Health stays at plain `/health*`. |
| 10 | `app.enableVersioning({ type: URI, defaultVersion: '1' })` | Routes are `/api/v1/...` (ADR-0022). |
| 11 | `app.useGlobalPipes(new ValidationPipe({ whitelist:true, forbidNonWhitelisted:true, transform:true }))` | Unknown field = 400 (ADR-0011). |
| 12 | Swagger at `/api/docs` when `env !== 'prod'` | Referrer-policy middleware + `buildSwaggerDocument`; a missing error contract only warns locally (CI `spec:generate` fails on it). |
| 13 | `app.listen(app.port)` |  |
| 14 | `installGracefulShutdown(app, {gracePeriodMs, flushTelemetry}, logger)` | Not Nest's `enableShutdownHooks()` (it would disconnect the DB before stopping HTTP), ADR-0057. |

A bootstrap failure is logged at `fatal` and sets `process.exitCode = 1` (does not call `process.exit`, so the log drains).

### 2.2 `src/app.module.ts` (`AppModule`)

| Concern | What is registered |
| --- | --- |
| Config | `ConfigModule.forRoot({ isGlobal, load: [configuration, loadAzureAppConfiguration, loadFeatureFlagsConfig, loadIdentityConfig, loadAuthorizationConfig, loadNotificationConfig, loadAuditConfig, loadUserManagementConfig, loadTenantManagementConfig, loadSalesCrmConfig, loadApprovalsConfig], validationSchema: envValidationSchema, validationOptions: { abortEarly: false } })` |
| Events | `EventEmitterModule.forRoot()` |
| Rate limit | `ThrottlerModule.forRootAsync` from `app.throttle.ttlSeconds` / `app.throttle.limit` |
| Platform modules | `LifecycleModule`, `LoggingModule`, `RequestContextModule`, `SecurityModule`, `DatabaseModule`, `CosmosModule`, `ReadinessModule`, `AuditPublishingModule`, `FeatureFlagsModule`, `HealthModule` |
| Feature modules | `IdentityModule`, `AuthorizationModule`, `AuthorizationPortsModule`, `UsersModule`, `TenantsModule`, `SalesCrmModule`, `ApprovalsModule`, `NotificationsModule`, `AuditModule.register({ imports: [AuthorizationModule] })` |
| Global enhancers | `APP_FILTER` -> `GlobalExceptionFilter`; `APP_INTERCEPTOR` -> `SuccessResponseInterceptor`; `APP_GUARD` -> `AppThrottlerGuard` |

`IdentityModule` additionally registers `APP_GUARD` `DiscoveryIpBudgetGuard` and `AccessTokenGuard`, and `APP_INTERCEPTOR` `SessionActivityInterceptor` (`src/modules/identity/identity.module.ts`).

Boundary note (ADR-0021): `main.ts` and `app.module.ts` are not classified by `eslint-plugin-boundaries`, so lint does not stop them importing a module's internals. Code review must (accepted known gap).

## 3\. `src/config/`

Rule (ADR-0007, ADR-0034): every environment variable is declared in `env.validation.ts` first; each module loader gives non-secret values a Local default so the app boots without a `.env`; secrets are read verbatim with no default. Full detail: `src/config/README.md`.

| File | Namespace / role |
| --- | --- |
| `env.validation.ts` | Joi schema for all env vars, validated at startup (`abortEarly:false`). `NODE_ENV` in `local/dev/qa/uat/prod/test`; on Azure App Service (`WEBSITE_SITE_NAME` set) `NODE_ENV` must be dev/qa/uat/prod. In deployed envs requires `DATABASE_URL`, `APP_URL`, and the keys/settings of every enabled feature. In `prod` refuses weakening settings (auth enforcement must stay on, password min >= 12, etc.). Identity/Authorization approved-crypto and enforcement rules also enforced (ADR-0054/0055/0056/0057). |
| `configuration.ts` | `app` (env, port, shutdown grace, request body limit, throttle), `security` (Key Vault URL + read retries), `database` (URL, transaction/lock limits), `jobs` (`JOBS_ENABLED`, `JOB_LEASE_SECONDS`), `cosmos`, `cors`. |
| `azure-app-configuration.config.ts` | `dynamicConfig`: plain-string settings from Azure App Configuration when `AZURE_APP_CONFIGURATION_ENDPOINT` is set (via `DefaultAzureCredential`), empty otherwise. |
| `feature-flags.config.ts` | `featureFlags`: parses every `FEATURE_<NAME>` env var. Read by `shared/feature-flags`. |
| `identity.config.ts`, `authorization.config.ts`, `notification.config.ts`, `audit.config.ts` | `identity`, `authorization`, `notification`, `audit` namespaces, from each module's Confluence config pages. |
| `user-management.config.ts`, `tenant-management.config.ts`, `sales-crm.config.ts`, `approvals.config.ts` | `userManagement`, `tenantManagement`, `salesCrm`, `approvals` namespaces. The last three share the eight bounded API settings defined once in `module-api-settings.ts`; Approvals adds `notificationRelay`. |
| `module-api-settings.ts` | Shared shape, loader, defaults and Joi rules of the bounded API settings. |
| `env-parsers.ts` | Small fail-safe env readers used by every loader (e.g. `versionedValues()` for rotating keys). |
| `app-version.ts` | Reads `package.json` `version` (used by `/health` and tracing). |
| `bootstrap.config.ts` | `bootstrap` namespace, loaded only by `scripts/bootstrap-super-admin.ts`, never by the app. |

Not for: reading `process.env` anywhere else in app code. Add the variable to `env.validation.ts` and a loader.

## 4\. `src/generated/`

| Fact | Evidence |
| --- | --- |
| Contains Prisma's generated client (`client.ts`, `models/`, `enums.ts`, `browser.ts`, `internal/`...). | `src/generated/prisma/` |
| Generated by `prisma generate` (`provider = "prisma-client"`, `output = "../src/generated/prisma"`). Runs on `postinstall`; also `pnpm run db:generate`. | `prisma/schema.prisma` lines 34-37, `package.json` |
| Git-ignored (`/src/generated/prisma`): a build artifact. | `.gitignore` |
| Excluded from ESLint; classified `generated` for boundaries, so `infrastructure`/`shared` may import it but `domain`/`application` may not (ADR-0039). | `eslint.config.mjs` |

Never hand-edit. To change it, edit `prisma/schema.prisma` (see the `db-migration` skill / ADR-0037) and regenerate.

## 5\. `src/infrastructure/` (app-wide, not a module layer)

Do not confuse with `src/modules/<name>/infrastructure/` (a module's repositories/adapters). Lint element type here is `infra-root`; it may never import a module (ADR-0021). Detail: `src/infrastructure/README.md`.

| Subdir / file | Purpose |
| --- | --- |
| `decorators/` | Route markers and params: `@Public()`, `@AllowPendingPasswordChange()`, `@PassiveSessionRead()` (read by Identity's `AccessTokenGuard`), `@CurrentPrincipal()`, `@SuccessMessage()` (envelope message), `@ThrottledAs()` (per-route 429 error), and Swagger helpers `@ApiErrors()` / `@ApiSuccessResponse()`. |
| `dto/` | Shared DTOs: `ErrorResponseDto`, `SuccessResponseDto`, `PaginationMetaDto` (ADR-0051/0053), `NoQueryParametersDto`, `NoRequestBodyDto`, `AssignmentScopeInputDto`. |
| `filters/` | `GlobalExceptionFilter`: the single error contract (ADR-0013/0035). |
| `guards/` | `AppThrottlerGuard` (global HTTP throttler), `TrustedOriginGuard` (CSRF policy for Web cookie flows -> `403/0005`). |
| `interceptors/` | `SuccessResponseInterceptor`: wraps 2xx in the envelope (ADR-0053). |
| `health/` | `HealthModule` + `HealthController`: `GET /health/live`, `/health/ready`, `/health` (ADR-0046). |
| `lifecycle/` | `LifecycleModule` (global), `ShutdownStateService`, `installGracefulShutdown` (ADR-0057). |
| `validators/` | `@IsSlug`, `@MatchesProperty`, strict query-scalar conversions (`query-scalars.ts`). |
| root files | `body-parsers.ts`, `route-body-limits.ts`, `cors-options.ts`, `https-redirect.ts`, `entity-tag-policy.ts`; Swagger: `swagger-document.ts`, `swagger-error-contract.ts`, `swagger-success-messages.ts`, `swagger-bearer-security.ts`, `swagger-route-handlers.ts`, `swagger-referrer-policy.ts`; `api-error-contract.ts` (vocabulary routes use to document errors). |

Not for: business logic or anything that needs a module's classes. If it must be called by modules, it belongs in `shared`.

## 6\. `src/shared/`: every subdirectory

Lint element type `shared`: may be imported by every layer (including `domain`), may import no module (ADR-0006/0021; restated in ADR-0058). Most directories have a README; read it first.

| Dir | What it does / key files | Used by | NOT for |
| --- | --- | --- | --- |
| `approvals/` | Typed seams between Sales CRM and Approvals: `approval-submission-port.ts` (`APPROVAL_SUBMISSION_PORT`, owned by Approvals), `prospect-admission-port.ts` (`PROSPECT_ADMISSION_PORT`, owned by Sales CRM), `prospect-review-subject-reader.ts`. Types + DI tokens only (ADR-0027 addendum). | Sales CRM, Approvals | A generic approval API; only `PROSPECT_CREATE` is registered. |
| `audit/` | Shared publication side of Audit: `AuditPublisher.publish(event, uow?)` (checks then writes SQL outbox), `AuditEventContract`, `AuditOutboxRepository`, validator, content policy (secret/PII refusal), `audit-context.ts` builders, `AuditPublishingModule` (global), metrics. | Every module that audits | Persisting/querying audit events (that is the `audit` module). |
| `authorization/` | Ports Authorization offers to modules that cannot import it: `invitation-assignment-port`, `-reader`, `operation-permission-gate`, `platform-super-admin-authority`, `approval-reviewer-eligibility`, `sales-owner-eligibility`, `user-update-role-port`, `assignment-scope.ts`. | Identity, Users, Tenants, Sales CRM, Approvals | Authorization logic itself. |
| `cache/` | **Placeholder** (README only) for a future Azure Redis client. Not wired. | nobody yet | Per-module caches (caching is deferred platform-wide). |
| `constants/` | `audit-vocabulary.ts` (category/result/actor/resource value sets), `environments.ts` (`DEPLOYED_ENVIRONMENTS`, `NODE_ENVIRONMENTS`), `global-defaults.ts` (`DEFAULT_PAGE_SIZE=20`, `MAX_PAGE_SIZE=100`, `SYSTEM_ACTOR`, locale/timezone...), `http-headers.ts` (`X-Correlation-Id`, `X-Request-Id`). | all | Module-specific constants. |
| `contact/` | `phone-number.ts` `normalizePhoneNumber()`: the platform's one phone validation (libphonenumber-js). | Identity, Users | Proving ownership, uniqueness, login identity. |
| `cosmos/` | `CosmosService` (wraps `@azure/cosmos`, connects only if `COSMOS_ENDPOINT`), `getContainer()` (idempotent provisioning), global `CosmosModule`. | Audit | Business queries; modules call `getContainer` from their infrastructure layer. |
| `crypto/` | `hash.ts` (`sha256`), `hmac.ts`, `encryption.ts` (AES-256-GCM, `<keyVersion>:<ciphertext>`), `random.ts` (CSPRNG, `generateUuid`), `timing-safe.ts`, `key-material.ts`. Built on `node:crypto` (ADR-0055). | Approvals, Audit, Identity, Notifications, Tenants, Users | Key policy/rotation (callers own which key and version); password hashing (Identity). |
| `database/` | `PrismaService` (Prisma + MSSQL adapter, `transaction()`), global `DatabaseModule`, `UnitOfWork` marker, `resolvePrismaClient`, `runInUnitOfWork`, `transaction-lock`(+service), `lock-order.ts` (canonical lock order), `row-version.ts`, `deadlock-retry.ts`, `snapshot-read.ts`, `sql-deadline.ts`, `json-columns.ts`, `persistence-values.ts`, `like-pattern.ts`, `clearable-patch.types.ts`. | every repository | Business queries and entities (stay in modules). |
| `directory/` | Ports for asking about users/roles without importing the owner: `user-directory.ts` (`USER_DIRECTORY`, by Identity), `role-directory.ts` (by Authorization), `reporting-ancestry.ts`, `reporting-placement.ts`, `sales-actor-path.ts`, `department-eligibility.ts`, `sales-cohort.ts`, `sales-workload.ts` (no adapter bound yet), `employee-code-allocator.ts`, etc. (ADR-0058, ADR-0006 addenda). | Identity, Users, Notifications, Tenants, Sales CRM, Approvals | Direct table access to another module. |
| `errors/` | `BusinessException` (abstract, extends `Error`, no Nest import; carries `appCode`, `httpStatus`, optional `retryAfterSeconds`) and cross-module exceptions: `OperationNotPermittedException` (2008), `StepUpRequiredException` (2009), `AuthorizationFeatureDisabledException` (2022), `AuthorizationUnavailableException` (2020), `ReportingManagerNotEligibleException` (3012), `RequestOriginRejectedException` (0005), etc. | all domain layers; mapped by `GlobalExceptionFilter` | Module-specific errors (define in that module's `domain/`). |
| `feature-flags/` | `FeatureFlagsService.isEnabled(name, default?)` backed by `FEATURE_<NAME>` env vars; global module. A change needs a redeploy today. | no module imports it today (grep of `src/modules`); available globally | A dynamic flag store (not built). |
| `idempotency/` | `IdempotencyLedger.execute()/fingerprint()/purgeExpired()`, `IdempotencyModule` (hourly `idempotency.retention` job). Retried creation POSTs with `Idempotency-Key` get the original response. | Approvals, Authorization, Sales CRM, Tenants, Users | Key validation and error mapping (the adapter does that). |
| `jobs/` | `ScheduledJobsService.register()/run()`, SQL lease table repository (`scheduled_job_leases`), `ScheduledJob` contract, `JobsModule` (not global). | any module owning a job | Business logic of the job. |
| `logging/` | `LoggingModule` (nestjs-pino; reads/mints `x-correlation-id`, mixes in trace ids, redacts), `correlation-context.ts` (AsyncLocalStorage), `log-redaction.ts`, `DomainEventLoggerService` (logs every `EventEmitter2` event), `error-name.ts`. ADR-0033/0044/0045. | whole app | `console.*` (lint-banned). |
| `messaging/` | **Placeholder** (README only) for Azure Service Bus. Not wired; in-process events use `@nestjs/event-emitter` (ADR-0024/0028). | nobody yet | Cross-module calls today. |
| `observability/` | `tracing.ts` (OpenTelemetry NodeSDK, first import in `main.ts`), `redacting-span-exporter.ts`, `trace-context.ts`, `url-secret-redaction.ts`. ADR-0012. | `main.ts`, logging | Metrics/logging config. |
| `rate-limit/` | `RateLimiter.consume(key, limit, windowSeconds)` contract; `SqlRateLimiter` (counts in `rate_limit_counters`, `MERGE ... HOLDLOCK`, key stored as SHA-256), `RateLimitModule` (retention job). Counts commit outside the caller's transaction. | Approvals, Audit, Authorization, Identity, Notifications, Sales CRM, Tenants, Users | The global HTTP throttler (that is `AppThrottlerGuard`). |
| `readiness/` | `EndpointReadinessRegistry` (`register(name, probe)`), global `ReadinessModule`. Reported only on authenticated `GET /health` `endpoints`; never part of liveness/readiness. | Audit (`auditQueryIndex`), `HealthController` | Whole-instance readiness. |
| `request-context/` | `RequestContext` store (AsyncLocalStorage; `getRequestContext()`), `RequestContextMiddleware`, `RequestContextModule`, `getClientIp()`, `parseUserAgent()`, `attachPrincipal()/principalOf()`, `AuthenticatedPrincipal` type, `precondition-headers.ts` (If-Match / Idempotency-Key grammar). | Identity guard, Audit publisher, all controllers | Proof of anything: org fields are client-requested, not authorization. |
| `security/` | `KeyVaultService` (`getSecret`/`findSecret`), `versioned-keys.ts` (key-ring loading), `sensitive-field-names.ts` + `sensitive-data-redactor.ts`, `ProtectedAdministrationGate` (`security:protected-administration` lock). Global `SecurityModule`. | Identity, Audit, Notifications, Authorization | Per-module key policy. |
| `seeding/` | `DataSeeder` contract, `runSeeders()` (`pnpm seed`), `insertMissing()` (insert-only reference-data policy), `catalogue-checks.ts`. ADR-0059. | Authorization, Notifications, Sales CRM, Tenants, Users seeders | Updating existing reference rows. |
| `storage/` | **Placeholder** (README only) for Azure Blob Storage. Not wired. | nobody yet | n/a |
| `tenancy/` | `TenantContext` + `runWithTenantContext()/getTenantContext()` (AsyncLocalStorage), `tenant-prospect-port.ts`, `reference-catalogue.ts`. The Tenant Resolver is not built (see page 3.2.9). | `TenantProspectPort`: Approvals, Tenants. `TenantContext`/`runWithTenantContext`: no caller in `src` | Tenant resolution (not implemented). |
| `utils/` | Domain-agnostic helpers: `time.ts` (`getUtcNow`, always use it), `objects.ts` (`withoutUndefined`), `retry-backoff.ts`, `validation.ts` (`isValidUuid`, `normalizeIpAddress`), `pagination.ts` (`buildPagination`, `buildPageMeta`), `canonical-json.ts`, `compare.ts`, `deadline.ts`, `environment.ts`, `masking.ts`, `normalization.ts`, `serialization.ts`, `template.ts`. | all | Business rules. |

## 7\. When does code belong in `shared` vs a module?

Derived from ADR-0006, ADR-0021, ADR-0024, ADR-0058 and the eslint boundary policies:

| Question | If yes |
| --- | --- |
| Is it a technical, module-agnostic capability (crypto, time, logging, DB plumbing)? | `shared` |
| Is it a contract (type + DI token) that one module implements and another must call, and the caller cannot import the implementer (cycle or boundary)? | `shared/<area>` port, provided globally by the owning module (e.g. `INVITATION_ASSIGNMENT_PORT`, `USER_DIRECTORY`, `REPORTING_PLACEMENT`). |
| Does it need to import any module class? | It cannot be in `shared` (shared/config/infra-root may not import `domain/application/infrastructure/api/public-api/module`). Keep it in the module. |
| Is it a business rule, entity, repository or HTTP route? | Module. |
| Is one module reaching into another? | Only via that module's `public-api/index.ts` or a domain event (ADR-0024); ADR-0006's original "via api layer" wording is superseded by that. |
| Stateless piece that lived in a module but `shared` code needs it? | Move it down to `shared` (precedent: AuditEventValidator and friends moved to `src/shared/audit/`, ADR-0058). |

Caching: do not build per-module caches; `shared/cache` is a placeholder and caching is deferred platform-wide.

## 8\. Sources

`src/main.ts`, `src/app.module.ts`, `src/config/README.md`, `src/infrastructure/README.md`, each `src/shared/*/README.md`, `eslint.config.mjs`, `prisma/schema.prisma`, `.gitignore`, ADR-0006/0007/0011/0012/0013/0021/0024/0033/0034/0035/0037/0039/0046/0047/0053/0055/0057/0058/0059.
