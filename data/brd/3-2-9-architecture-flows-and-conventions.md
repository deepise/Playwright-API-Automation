---
pageId: "130875393"
title: "3.2.9. Architecture Flows and Conventions"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-27T10:24:13.436Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/130875393/3.2.9.+Architecture+Flows+and+Conventions"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.9. Architecture Flows and Conventions

Audience: new developers. Statements come from code and ADRs in this repository (paths cited). Items that could not be proven are marked **\[unverified\]**. ADRs are in `docs/adr/`.

## A. Layered architecture and allowed import directions

Source: ADR-0006 (layers), ADR-0021 + `eslint.config.mjs` (enforcement), ADR-0024 (public-api). A violation is a lint error (`boundaries/dependencies`), not a review comment.

```
                         src/main.ts, src/app.module.ts   (not lint-classified; review-enforced, ADR-0021 "known gap")
                                       |
        +------------------------------+-------------------------------+
        |                                                              |
  src/infrastructure  (infra-root)                         src/modules/<name>/  (one per bounded context)
  src/config          (config)                              |
  src/shared          (shared)                              |   <name>.module.ts  ("module" element)
        ^                                                   |       may import: own api/application/infrastructure/
        |  everyone may import these                        |       domain/public-api; OTHER modules' public-api
        |  (default: allow)                                 |       and module root (for imports:[OtherModule])
        |  they may NOT import any module                   |
        |  (domain/application/infrastructure/              |   api/            controllers, DTOs, guards
        |   api/public-api/module)                          |      -> own application, own domain, any module's public-api
        |                                                   |   application/    use cases / services
        |                                                   |      -> own domain, shared, config, any module's public-api
        |                                                   |   domain/         entities, ports, exceptions
        |                                                   |      -> nothing in other layers (shared/config only)
        |                                                   |   infrastructure/ repositories, adapters (Prisma, Cosmos)
        |                                                   |      -> own domain only (implements its ports), shared, config
        |                                                   |   public-api/     index.ts facade
        |                                                   |      -> re-export own application/domain only
        |
  src/generated/prisma (generated): importable by infrastructure and shared;
                                    BLOCKED for domain and application (ADR-0039)
```

Direction summary:

| From | May import | May NOT import |
| --- | --- | --- |
| `domain` | `shared`, `config` | any other module layer, `generated` |
| `application` | own `domain`, `shared`, `config`, any module's `public-api` | other modules' `domain`; any `application`/`infrastructure`/`api`/`module`/`generated` |
| `infrastructure` (module) | own `domain`, `shared`, `config`, `generated` | other modules' `domain`; any `application`/`infrastructure`/`api`/`public-api`/`module` |
| `api` | own `application` + `domain`, `shared`, `config`, any `public-api` | other modules' `application`/`domain`; any `infrastructure`/`api`/`module` |
| `public-api` | own `application` + `domain` | other modules; `infrastructure`, `api`, `module` |
| `<name>.module.ts` | own layers, other modules' `public-api` / module root | other modules' `api`/`application`/`infrastructure`/`domain` |
| `shared`, `config`, `src/infrastructure` | each other, npm packages | every module element |

Cross-module reality check: when a module cannot import another (cycle, or direction), the contract is a type + DI token in `src/shared/<area>/` implemented by the owner and provided globally, e.g. `INVITATION_ASSIGNMENT_PORT` (`src/shared/authorization/invitation-assignment-port.ts`, implemented by Authorization, provided from `AuthorizationPortsModule`), `USER_DIRECTORY`, `REPORTING_PLACEMENT`. Published read views (ADR-0006 addenda) are the DB-level equivalent; they remain a shared-database dependency.

Persistence rule (ADR-0038/0039): repository port + `UnitOfWork` in `domain`; Prisma-backed implementation in `infrastructure`; the module binds `{ provide: X_REPOSITORY, useClass: XRepository }`; application injects the token.

## B. HTTP request lifecycle (in order)

Verified from `src/main.ts`, `src/app.module.ts`, `src/shared/request-context/request-context.module.ts`, `src/modules/identity/identity.module.ts` and each file's header. Steps 1-8 are Express middleware registered in `main.ts` in that order; Nest module middleware (9-10) is applied when the app initialises.

| # | Step | File | Notes |
| --- | --- | --- | --- |
| 0 | Tracing hook | `src/shared/observability/tracing.ts` | Imported first in `main.ts`; patches `http` so the request has a span. |
| 1 | `trust proxy` = 1 | `src/main.ts` | Real client IP / scheme from one `X-Forwarded-*` hop (ADR-0047). |
| 2 | ETag policy | `src/infrastructure/entity-tag-policy.ts` | No automatic weak ETag. |
| 3 | Helmet | `src/main.ts` | Secure headers (ADR-0011). |
| 4 | HTTPS redirect (not in `local`) | `src/infrastructure/https-redirect.ts` | ADR-0047. |
| 5 | CORS | `src/infrastructure/cors-options.ts` | Only configured origins, credentialed. |
| 6 | Route body limits | `src/infrastructure/route-body-limits.ts` | Tighter per-route cap (e.g. 32 KiB preferences) -> `413/0003` before auth. |
| 7 | Global body parsers | `src/infrastructure/body-parsers.ts` | Limit `REQUEST_BODY_LIMIT` (1mb default); malformed JSON -> `400/0001`; too large -> `413/0003`. |
| 8 | (Swagger only) referrer-policy for `/api/docs` | `src/infrastructure/swagger-referrer-policy.ts` | Non-prod only. |
| 9 | Correlation id (`nestjs-pino`) | `src/shared/logging/logging.module.ts` (`resolveCorrelationId`) | Accepts inbound `x-correlation-id` only if a UUID, else mints one; echoes it on the response; also stored in `correlation-context.ts`. This is the request `id`/`traceId`. |
| 10 | Request context | `src/shared/request-context/request-context-middleware.ts` (+ `request-context.module.ts`) | Opens the AsyncLocalStorage store: request id, correlation id, trace id, client IP, raw User-Agent. Runs after pino (a global module's middleware is applied first, per file header). |
| 11 | Global guards, in registration order | `AppThrottlerGuard` (`src/infrastructure/guards/app-throttler.guard.ts`, from `AppModule`); `DiscoveryIpBudgetGuard` then `AccessTokenGuard` (`src/modules/identity/api/`, from `IdentityModule`) | Throttler: global limit, `429/0000` or route's `@ThrottledAs`. Discovery guard: per-IP quota before auth (must stay before `AccessTokenGuard`; comment in `identity.module.ts`). `AccessTokenGuard`: Bearer JWT + persisted session + client-IP observation + principal build; failure `401/1020`, dependency failure `503/1073`, must-change-password `403/1043`; skipped for `@Public()`. It attaches the principal (`attachPrincipal`) so the request context can read actor/session lazily. Exact interleaving of AppModule's vs IdentityModule's global guards across modules **\[unverified at runtime\]**; the code comment states global guards run in registration order. |
| 12 | Controller/route guards | e.g. `TrustedOriginGuard` (`src/infrastructure/guards/trusted-origin.guard.ts`) | CSRF origin policy on Web cookie flows -> `403/0005`. |
| 13 | Global interceptors (before) | `SuccessResponseInterceptor`, `SessionActivityInterceptor` | The success interceptor does its work after the handler. Session activity renews the idle window only once a non-passive request has succeeded (`@PassiveSessionRead()` opts out). Relative order of the two **\[unverified\]**. |
| 14 | Pipes | global `ValidationPipe({whitelist, forbidNonWhitelisted, transform})` in `src/main.ts` | Validates/coerces `@Body/@Query/@Param` DTOs. Failures become an `HttpException` carrying a message array. |
| 15 | Handler | controller in `<module>/api/*.controller.ts` | Thin: rate-limit admit, build command, call application service. Permission checks are made inside application services (see C). |
| 16 | Interceptors (after) | `src/infrastructure/interceptors/success-response.interceptor.ts` | Wraps value in `{httpStatus, message, traceId, data}` (+ `meta` for paginated); message from `@SuccessMessage()`. |
| 17 | Exception filter (on any throw from 11-15) | `src/infrastructure/filters/global-exception.filter.ts` | Single error shape (section D); sets `Retry-After` for cooldown/rate-limit exceptions. |
| 18 | Response |  | `x-correlation-id` header, plus the envelope. Controller-set headers (e.g. `ETag`, `Cache-Control: no-store`) are preserved. |

Health routes: `/health`, `/health/live`, `/health/ready` are outside the `api` prefix and version; the two probes are `@Public()`; `/health` needs a session (`src/infrastructure/README.md`). Errors raised in steps 1-8 (before pino) can legitimately carry `traceId: "unknown"` (filter header comment).

## C. Traced example: `POST /api/v1/users/departments` (Create Department)

Chosen because it touches every layer. Files are under `src/modules/users/`. Traced by reading the code, not by running it.

```
Client  POST /api/v1/users/departments   (Authorization: Bearer ..., Idempotency-Key: ..., body {departmentCode,name,description?})
  |
  | [middleware] body parser -> correlation id -> request context
  | [guards]     AppThrottlerGuard -> DiscoveryIpBudgetGuard(no-op) -> AccessTokenGuard (principal attached)
  | [pipe]       ValidationPipe -> CreateDepartmentRequestDto (+ NoQueryParametersDto for query)
  v
api/departments.controller.ts  create()
  |  setHeader Cache-Control: no-store
  |  this.admit('departments.create','WRITE',principal,request)       -> department-rate-limiter (SqlRateLimiter, shared/rate-limit)
  |  readIdempotencyKey(headers['idempotency-key'])                   -> shared/request-context/precondition-headers.ts
  v
application/department-command.service.ts  create(command)
  |  authority.require(actor, DEPARTMENT_PERMISSION.CREATE)           -> permission gate (shared/authorization port); 2008 / 2009 (step-up MFA)
  |  IdempotencyLedger.fingerprint(...)                               -> shared/idempotency/idempotency-ledger.ts
  |  ledger.execute(scope, fingerprint, ttl, { replay, perform })
  |        replay -> re-check authority, return stored 201 + ETag
  |        perform -> inside ONE SQL transaction opened by prisma.transaction()   (shared/database/prisma.service.ts)
  v
  createWithin(command, tx)                         (tx is a UnitOfWork)
  |  enter(): acquire catalogue gate lock (TransactionLockService) + confirmSuperAdmin(actor, tx)
  |  departments.create(row, tx)       -> domain port DEPARTMENT_REPOSITORY
  v
infrastructure/departments.repository.ts  create(department, uow)
  |  resolvePrismaClient(prisma, uow).department.create(...)           -> Azure SQL, inside tx
  |  unique violation (P2002) -> returns ALREADY_EXISTS -> service throws DepartmentCodeAlreadyExistsException (3014)
  v
  versionedOrMissing(id, tx)   (re-read with row version -> ETag)
  |  audit.publish({eventType: DEPARTMENT_CREATED, actorUserId, resourceType, resourceId, metadata}, tx)
  v
application/user-management-audit-publisher.ts -> shared/audit/audit-publisher.ts  AuditPublisher.publish(event, uow)
  |  applyRequestContextSnapshot, publish-time checks (secrets/PII, structure, size)
  |  AuditOutboxRepository.enqueue(event, uow)  -> INSERT into table audit_outbox (model AuditOutboxEvent)   SAME TRANSACTION
  |  failure to queue -> throws -> whole transaction rolls back (change and audit are atomic)
  v
  commit  ->  receipt {status:201, body: department, headers:{ETag}} stored by the ledger in the same tx
  v
controller: replied(response, receipt)  -> 201 + ETag
  v
SuccessResponseInterceptor -> { httpStatus:201, message:"Create Department completed", traceId, data:{...} }

--- later, asynchronously, no request involved ---
Audit module job  audit.outbox-relay (every AUDIT_OUTBOX_RELAY_INTERVAL_SECONDS, default 5 s)
  application/audit-outbox-relay.service.ts: findDue -> AuditEventIngestionService.ingest()
  (validate -> sanitize -> encrypt/mask PII & IP -> store in Cosmos DB) -> delete outbox row
  failures: reschedule with backoff, or dead-letter (replay: pnpm audit:replay-dead-letters)
```

Notes: refusals/denials that change nothing are published after rollback without a unit of work (`publishDepartmentRefusal`, `user-management-audit-publisher.ts` header). Other modules have their own audit publishers wrapping the same shared `AuditPublisher` (e.g. `authorization-audit-publisher.ts`).

## D. Error handling and the `appCode` contract

Sources: ADR-0013, ADR-0035, `docs/blueprint/error-codes.md`, `src/infrastructure/filters/global-exception.filter.ts`, `src/shared/errors/business.exception.ts`.

Error body (every error, produced only by `GlobalExceptionFilter`):

```json
{ "httpStatus": 409, "httpError": "Conflict", "appCode": "3014", "message": "...", "traceId": "<correlation id>", "data": [] }
```

| Thrown | Result |
| --- | --- |
| `BusinessException` subclass (`appCode`, `httpStatus`, optional `retryAfterSeconds`) | its own `appCode`/status/message; `data: []`; `Retry-After` header when `retryAfterSeconds` set (whole seconds, min 1) |
| `HttpException` with a message **array** (ValidationPipe) | `appCode "0001"`, message `Validation failed`, messages in `data` |
| Other `HttpException` | status's system code (`404` -> `0002`, `413` -> `0003`, else `0000`) |
| `http-errors`\-shaped error (body-parser) | status's system code; message shown only if `expose` (4xx) |
| Anything else | `500`, `0000`, `Unexpected system failure` |

Rules for developers:

- Domain/application code throws a `BusinessException` subclass (no Nest imports; extends `Error`). Define it in the owning module's `domain/`; cross-module ones live in `src/shared/errors/`.

- `appCode` is always a real 4-digit code from the owner's range, never a repeat of the HTTP status. Ranges: `0000-0999` system, `1000-1999` identity, `2000-2999` authorization, `3000-3999` users, `4000-4999` tenants (`4100-4199` sales-crm), `5000-5999` approvals, `6000-6999` notifications, `7000-7999` audit.

- System codes: `0000` uncategorized (also platform throttler on a route without `@ThrottledAs`), `0001` validation / malformed JSON, `0002` no route, `0003` payload too large, `0005` untrusted origin (`0004` reserved, never returned).

- Add the code to `docs/blueprint/error-codes.md` in the same change. Each route documents its errors with `@ApiErrors(...)`; `pnpm run spec:generate` (CI) fails on a route missing its error contract (`src/main.ts` comment).

- Unexpected errors never leak internals; the full exception is logged server-side with the `traceId` (the same id the client sees).

## E. Multi-tenancy and request context

ADR-0042 (model), ADR-0043 (Super Admin policy), ADR-0055 (request context), `src/shared/request-context/`, `src/shared/tenancy/`.

| Topic | What is true today |
| --- | --- |
| Isolation model | Shared schema, `tenantId`/tenant column (ADR-0042). `tenants` rows are permanent bank identities with an immutable `TEN-<n>` code; a PROSPECT is non-operational and grants no tenant access (ADR-0042 addendum 2026-10-18). |
| `TenantContext` | `{ tenantId, tenantCode }` in `src/shared/tenancy/tenant-context.ts`, via `AsyncLocalStorage` (`runWithTenantContext`, `getTenantContext`). |
| Tenant Resolver | **Designed, not implemented.** A grep of `src` finds no caller of `runWithTenantContext`/`getTenantContext` outside the file itself. Design (ADR-0042): read tenant from the authenticated principal, never from a header/body; reject non-operational tenants (`4001` not found, `4002` suspended) before any repository call. |
| Cross-tenant access | ADR-0043: reserved platform role, explicit separately-named repository methods, logged at `warn`. Policy only; no code attaches to it yet. |
| `RequestContext` | `getRequestContext()` returns a frozen object or `undefined` outside HTTP (jobs, relays, seeders: nothing fabricated). Holds request/correlation/trace ids, client IP (`getClientIp`, never parses `X-Forwarded-For` itself), User-Agent, and the actor/session/device read lazily from the principal the access-token guard attached. |
| Trust rule | Active tenant/region/branch fields in the context are the client's requested context, not proof of access; Authorization checks independently. `X-Request-Id`, `X-Session-Id`, `X-Device-Id`, `X-Client-*`, `X-Geo-*` headers are never read (middleware header). |
| Authenticated principal | `AuthenticatedPrincipal` (`authenticated-principal.types.ts`) has no roles/permissions/scopes; set once, non-writable, by `attachPrincipal`. Handlers get it with `@CurrentPrincipal()`. |

## F. Transactional outbox, domain events and async messaging

| Mechanism | State | Evidence |
| --- | --- | --- |
| Audit outbox (SQL table `audit_outbox`) | **Built and live.** Event queued in the caller's transaction; relay job ingests to Cosmos. | `src/shared/audit/audit-publisher.ts`, `audit-outbox.repository.ts`, `src/modules/audit/application/audit-outbox-relay.service.ts`, ADR-0031 (addendum 2026-10-06), ADR-0058 |
| Other module outboxes | Identity (`identity.notification-outbox`) and Approvals (`approvals.notification-relay`, off unless `APPROVAL_NOTIFICATION_RELAY_ENABLED` and `JOBS_ENABLED`) relay notification effects the same way. | `identity-notification-outbox-relay.service.ts`, `approval-notification-relay.service.ts`, `src/config/README.md` |
| In-process domain events | `EventEmitterModule.forRoot()` is registered (ADR-0024). The only subscriber in `src` is `DomainEventLoggerService` (`onAny`, logs every event; ADR-0044). A grep of `src` (non-spec) finds no `emit(` call, i.e. no module emits domain events today (grep-level evidence). ADR-0024/0031 describe the plain-class-event design and "fire once, no retry" semantics. |  |
| Real message bus (Azure Service Bus) | **Not built.** `src/shared/messaging/README.md` is a placeholder; ADR-0028 describes the migration. |  |
| Notification delivery | Notifications module jobs (`notification.dispatch`, etc.), see section G. | `src/modules/notifications/application/notification-jobs.service.ts` |

Rules: a state change and its audit event must commit together (publish with the transaction's `UnitOfWork`); an event queue failure must roll the change back; consumers must be idempotent; dead letters are never deleted, only replayed.

## G. Scheduled jobs

Runner: `ScheduledJobsService` (`src/shared/jobs/scheduled-jobs.service.ts`, ADR-0058). A module imports `JobsModule` and calls `register(job)` in `onModuleInit`. Timers use `@nestjs/schedule`'s `SchedulerRegistry`; they start only when `JOBS_ENABLED` is on, the job's own `enabled` is true and a database is configured. One instance at a time per job via a SQL lease (`scheduled_job_leases`, one `MERGE ... WITH (HOLDLOCK)` claim; `JOB_LEASE_SECONDS` default 300). A failing run is logged and recorded `FAILED`, never thrown; a run that may outlast the lease calls `lease.renew()`. Jobs must be bounded and tolerate a repeat.

| Job name | Owner | Source |
| --- | --- | --- |
| `audit.outbox-relay` | Audit | `src/modules/audit/application/audit-outbox-relay.service.ts` |
| `audit.dead-letter-monitor` | Audit | `audit-dead-letter-monitor.ts` |
| audit GeoIP refresh (`AUDIT_GEOIP_JOB.REFRESH`) | Audit | `application/geoip/audit-geoip-refresh.service.ts` |
| `notification.dispatch`, `.retries`, `.expiry`, `.reconciliation`, `.attempt-retention`, `.secret-purge` | Notifications | `notification-jobs.service.ts` |
| `identity.notification-outbox`, `identity.notification-outbox-monitor` | Identity | `identity-notification-outbox-relay.service.ts` |
| `identity.password-reset-attempt-retention` | Identity | `password-reset-attempt-retention.service.ts` |
| `approvals.notification-relay` | Approvals | `approval-notification-relay.service.ts` |
| `idempotency.retention` (hourly) | shared | `src/shared/idempotency/idempotency.module.ts` |
| `rate-limit.retention` | shared | `src/shared/rate-limit/rate-limit.module.ts` |

This list comes from the `register()` call sites. The job table in `src/shared/jobs/README.md` now lists all registered jobs (resolved on branch `docs/license-dependabot-stale-docs`, PR into `feat/user-management`; applies once merged).

## H. Conventions cheat sheet

| Topic | Rule | ADR |
| --- | --- | --- |
| Files | kebab-case with a role suffix: `.controller.ts`, `.service.ts`, `.module.ts`, `.repository.ts`, `.dto.ts`, `.entity.ts`, `.guard.ts`, `.interceptor.ts`, `.types.ts`, `.validation.ts`; tests `*.spec.ts`, `*.e2e-spec.ts`; files with no role suffix must be a single kebab segment. Checked by `scripts/validate-file-names.mjs` (`pnpm lint:names`). | 0008 (+ addendum 2026-08-18) |
| Classes/types | PascalCase matching the file role (`UsersService` in `users.service.ts`); interfaces have **no** `I` prefix (lint-enforced). | 0008, 0023 |
| Other identifiers | camelCase; variables may be UPPER\_CASE; enum members PascalCase (ESLint naming-convention). | 0008, 0023 |
| DB | snake\_case, plural tables; env vars SCREAMING\_SNAKE\_CASE. | 0008, 0037 |
| DTOs | class ends in `Dto`, one per file, `kebab-case.dto.ts` -> `KebabCaseDto` (e.g. `create-department-request.dto.ts`). | 0023 |
| Layout | `domain` / `application` / `infrastructure` / `api` / `public-api` per module. | 0006, 0021, 0024 |
| Repository | port + DI token (Symbol) in domain; `XRepository` in infrastructure; mapper separate; no Prisma types past infrastructure; repository methods never open their own transaction. | 0038, 0039 |
| Success envelope | `{ httpStatus, message, traceId, data }`; `meta` only for paginated lists, as a sibling of `data`; message set with `@SuccessMessage()`; Swagger via `@ApiSuccessResponse()`. | 0053 |
| Error envelope | `{ httpStatus, httpError, appCode, message, traceId, data }`; 4-digit `appCode` from the owner's range. | 0013, 0035 |
| Pagination | `page` (1-based, default 1) and `limit` (default 20, max 100 unless documented); response `data` + `meta {page, limit, total}`; helpers `buildPagination`/`buildPageMeta` (`src/shared/utils/pagination.ts`). Small static catalogues may stay bare arrays. | 0051 |
| Validation messages | Prefer class-validator defaults; messages read `"{field} must (not) be ..."`; `@IsNotEmpty({ message: '$property must not be empty' })`; custom text only for business-specific rules; field names stay camelCase. Unknown properties are rejected (`forbidNonWhitelisted`). | 0036 |
| API versioning | URI version `/api/v1/...`; Swagger at `/api/docs` outside prod. | 0022 |
| Audit fields | `createdAt/createdBy/updatedAt/updatedBy` on persisted entities; soft-delete convention. | 0041 |
| Logging | No `console.*` (lint); structured pino; redaction of credential/banking/PII field names; `payload` field redacted outside local. | 0033, 0044, 0045 |
| Security baseline | Helmet, trust proxy, CORS allow-list, HTTPS, rate limiting. | 0011, 0047 |
| Health | `/health/live` (no dependency checks), `/health/ready` (503 on error/shutting down), `/health`. | 0046 |
| Config | New env var -> `env.validation.ts` first; Local default in the loader. | 0007, 0034, 0057 |
| Documentation in code | File header (`@fileoverview`, `@description`, `@copyright`, `@author`), JSDoc on every class/function (`.claude/rules/documentation.md`). | n/a |
| Complexity (warnings) | complexity 15, depth 4, params 4, file 300 lines, function 60 lines (`warn`, not errors). | 0023 |

## I. Sources

`src/main.ts`, `src/app.module.ts`, `src/infrastructure/**`, `src/shared/**`, `src/modules/identity/{identity.module.ts,api/access-token.guard.ts,api/discovery-ip-budget.guard.ts}`, `src/modules/users/{api/departments.controller.ts,application/department-command.service.ts,infrastructure/departments.repository.ts}`, `eslint.config.mjs`, `docs/blueprint/error-codes.md`, ADR-0006/0007/0008/0011/0013/0021/0022/0023/0024/0028/0031/0033/0034/0035/0036/0038/0039/0041/0042/0043/0044/0045/0046/0047/0051/0053/0055/0057/0058.
