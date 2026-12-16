---
pageId: "126320691"
title: "3.4.1.1. Shared Utilities and Infrastructure Catalogue (Addendum to Global Utilities)"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-26T05:18:21.404Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/126320691/3.4.1.1.+Shared+Utilities+and+Infrastructure+Catalogue+Addendum+to+Global+Utilities"
parentId: "81199105"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.1. Global Utilities"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.1.1. Shared Utilities and Infrastructure Catalogue (Addendum to Global Utilities)

> **Info**
>
> Documented 2026-10-23 from `src/shared/**` on the repository branch this page was written from. It adds what is in code but not in the 3.4.1 catalogue and records which 3.4.1 names are not in code under that name. This page is retained as the physical implementation catalogue linked from 3.4.1; do not duplicate its inventory into the parent. Documentation is not deployment evidence.

# 1\. Purpose

3.4.1. Global Utilities is the design catalogue of domain-agnostic shared capabilities. The build added more shared utilities than that catalogue lists, mainly for SQL concurrency, idempotency, jobs, readiness and request preconditions. This page lists them with their source files. Same rule as 3.4.1: shared code knows no business concept; module policy stays in the module.

* * *

# 2\. Utilities in code, not in the 3.4.1 catalogue

| Utility / Component | Source | Purpose |
| --- | --- | --- |
| `compareCodeUnits()` | utils/compare.ts | Orders strings by UTF-16 code unit, the same order as Array sort without a compare function; used wherever a deterministic order is part of a contract. |
| `withDeadline()` and `DeadlineExceededError` | utils/deadline.ts | Runs work and rejects with DeadlineExceededError when it has not settled in time; used for module query timeouts. |
| `isDeployedEnvironment()` | utils/environment.ts | Whether an environment name is dev, qa, uat or prod. |
| `normalizeId()` | utils/normalization.ts | Trims and lower-cases an id for comparison or key building (the form Prisma returns GUIDs in). |
| `withoutUndefined()` | utils/objects.ts | Copies a record without its undefined entries. |
| `buildPageMeta()` | utils/pagination.ts | Builds the ADR-0051 meta block (page, limit, total and so on) for a paginated list. Companion to buildPagination(), which resolves the requested page, limit and offset against the default and maximum page size, with per-list overrides (PaginationLimits). |
| `retryDelaySeconds()` | utils/retry-backoff.ts | retryDelaySeconds() is called by the Audit outbox relay (audit-outbox-relay.service.ts:199), the Identity notification outbox relay (identity-notification-outbox-relay.service.ts:277) and Notifications delivery retry (notification-retry-policy-evaluator.ts:154). The Approvals notification relay does not use it: it has its own curve (approvalRelayJitteredDelaySeconds: 60 s doubling, capped at 3600 s, deterministic jitter up to 20%). Held states (a feature switched off, or dead-lettering off) use a fixed or maximum delay. |
| `escapeHtml()` | utils/template.ts | Escapes & < > " ' so a value renders as text in an HTML template. renderTemplate leaves a placeholder with a missing, null or undefined value unchanged. |
| `normalizePhoneNumber()` | contact/phone-number.ts | Validates a calling code and national number and returns the canonical form or the reason it was refused (never throws for bad input). |
| `getClientIp()` | request-context/client-ip.ts | Normalized client IP of a request under the trusted-proxy rule (already in the 3.4.1 catalogue; its framework-free ClientAddressSource input is noted here). |
| `generateSecureRandomInt()`, `serializeEncryptedValue()`, `parseEncryptedValue()`, `decodeKey()` | crypto/random.ts, encryption.ts, key-material.ts | Uniform secure random integer; the stored form of an AES-GCM value; strict key decoding against AES\_256\_KEY\_BYTES (32) and MIN\_HMAC\_KEY\_BYTES (32). MIN\_SECURE\_TOKEN\_BYTES is 16. |
| `runWithCorrelationId()`, `setCorrelationId()`, `getCorrelationId()` | logging/correlation-context.ts | Request-scoped correlation id store (AsyncLocalStorage); the built form of the catalogue's correlation utilities. |
| `redactLogObject()`, `redactRequestUrl()`, `censorSensitiveLogField()` | logging/log-redaction.ts | pino formatters that protect sensitive fields at any depth and redact secrets in request URLs; the built form of the catalogue's logging redaction. SensitiveDataRedactor and the sensitive field names live in security/. |
| `entityTagOf()`, `parseEntityTag()`, `digestEntityTagOf()`, `parseDigestEntityTag()`, `readIfMatch()`, `readDigestIfMatch()`, `readIdempotencyKey()` | request-context/precondition-headers.ts | Strong ETag and If-Match handling for row versions and digest versions, and Idempotency-Key parsing; malformed or repeated headers are 400 / 0001. |

* * *

# 3\. Shared infrastructure components not in the catalogue

| Component | Source | Purpose |
| --- | --- | --- |
| Unit of work | database/unit-of-work.ts, run-in-unit-of-work.ts | UnitOfWork type for repository calls that may join an existing transaction; runInUnitOfWork() runs work in the supplied unit or opens a new transaction (ADR-0038, ADR-0039). |
| Deadlock retry | database/deadlock-retry.ts, persistence-values.ts | retryOnDeadlock() re-runs rolled-back work up to DEADLOCK\_MAX\_ATTEMPTS; isRolledBackTransaction(), isDeadlock(), isUniqueViolation() classify Prisma and SQL Server failures. |
| Transaction application locks | database/transaction-lock.ts, lock-order.ts, security/protected-administration-gate.ts | acquireTransactionLock() takes an exclusive transaction-owned lock (TransactionLockNotGrantedError when refused); findLockOrderViolation() and lockOrderRank() check the canonical order (3.3.1.3). |
| Row-version concurrency | database/row-version.ts | readWithRowVersion(), readPageWithRowVersion(), updateIfRowVersion(), deleteIfRowVersion(), isRowVersion(), rowVersionToBase64(), rowVersionFromBase64(): optimistic concurrency by SQL rowversion, published on HTTP as ETag and If-Match. |
| Snapshot reads and availability | database/snapshot-read.ts, database-availability.ts | readAtSnapshot() runs one read as its own SNAPSHOT transaction (isSnapshotIsolationRefused() when the database disallows it); isDatabaseUnavailable() with TRANSIENT\_DATABASE\_CODES and UNAVAILABLE\_DATABASE\_ERRORS identifies a temporarily unavailable database. |
| Persistence helpers | database/json-columns.ts, like-pattern.ts, persistence-values.ts, clearable-patch.types.ts | parseJsonObject(), parseStringArray(), toJsonColumn(), toStringArrayColumn(); containsLikePattern() with LIKE\_ESCAPE\_CHARACTER; omitNulls() and toUpdateData() (undefined leaves a column alone, null clears it). |
| Idempotency ledger | idempotency/idempotency-ledger.ts, idempotency.module.ts | IdempotencyLedger.execute() reserves, completes and replays creation receipts; IdempotencyKeyReusedError when a key is reused for a different request; canonicalJson() builds the fingerprint; hourly job idempotency.retention. Table: 3.6.13. |
| Scheduled jobs | jobs/scheduled-jobs.service.ts, scheduled-job-leases.repository.ts | Lease-based job runner: one instance runs a named job at a time; JOBS\_ENABLED and JOB\_LEASE\_SECONDS (3.3.1.1). Table: 3.6.13. |
| SQL rate limiter | rate-limit/sql-rate-limiter.ts | Shared fixed-window limiter over rate\_limit\_counters, with an expired-row purge job; each module chooses its keys and budgets. The shared layer implements the RateLimiter, RateLimitStore and RateLimitResult idea of 3.4.1 section 26 in SQL. |
| Audit publishing | audit/audit-publisher.ts, audit-event-validator.ts, audit-outbox.repository.ts, audit-context.ts | Shared AuditPublisher validates an event, snapshots request context and inserts it into audit\_outbox in the producer's transaction (3.6.13). buildAuditContext() is the built AuditContextBuilder. |
| Endpoint readiness registry | readiness/endpoint-readiness-registry.ts | Modules register probes for an endpoint precondition (for example Audit index readiness); the state is reported only as detail on the authenticated health endpoint. |
| Feature flags | feature-flags/feature-flags.service.ts | FeatureFlagsService reads the FEATURE\_ variables (3.3.1.1). |
| Key Vault and versioned keys | security/key-vault.service.ts, versioned-keys.ts | KeyVaultService reads secrets with retry (KeyVaultUnavailableError names the secret, never a value); loadVersionedKeys() loads active and retained key versions; missingDeployedKeysError() is the startup refusal for missing keys in a deployed environment. This is the built SecretProvider of 3.4.1 section 12. |
| Cosmos client | cosmos/cosmos.service.ts | One shared Cosmos client configured by the COSMOS\_ variables (3.3.1.1). |
| Tenant context | tenancy/tenant-context.ts | runWithTenantContext() and getTenantContext() carry the resolved tenant through an async call chain; deliberately excludes tenant status (ADR-0042). |
| Tracing | observability/tracing.ts, redacting-span-exporter.ts, url-secret-redaction.ts | OpenTelemetry export to Application Insights (or console) with secrets in URLs redacted from spans. |
| Seeding | seeding/seed-runner.ts, data-seeder.ts, catalogue-checks.ts | runSeeders() runs seeders in order and returns a summary; textProblems() and duplicateKeys() validate catalogue data against column limits and case-insensitive uniqueness. |
| Shared cross-module ports and directory reads | authorization/\*.ts, directory/\*.ts, errors/\*.ts | Ports and read contracts other modules call (for example operation permission gate, invitation assignment port, reporting placement, user directory, department eligibility, employee code allocator) and the shared exception types (BusinessException and its subclasses). Each is specified by the owning module's utilities page. |

* * *

# 4\. Names in 3.4.1 not found in code under that name

Checked against src on 2026-10-23. These are design names that were built differently or not built. The parent 3.4.1 now links this physical-name catalogue. The buildSort and endpoint-sorting statement below is updated to the reported ef6fe20 review; no new shared helper is required.

| 3.4.1 name | Status in code |
| --- | --- |
| `generateCorrelationId()`, `getRequestCorrelationId()` | Not present. Correlation is resolved by the logging layer and read with getCorrelationId() (section 2). |
| `sanitizeForLogging()` | Not present. Built as redactLogObject() and SensitiveDataRedactor. |
| `createSecurityError()` | Not present. Errors are BusinessException subclasses and the shared exceptions in src/shared/errors. |
| `buildSort()` | buildSort(): Not present as a shared helper. At integration commit ef6fe20 (contains PR #128), every sortable list endpoint validates sort or sortBy against a module-owned closed list in its query DTO (@IsIn), and the repository maps it to a fixed column. Unknown query parameters are refused by the global ValidationPipe (whitelist and forbidNonWhitelisted), 400 / 0001. Lists with no sort parameter use a fixed order. |

## Implementation assertions — review reported at ef6fe20 —

The implementation session reports reviewing these claims at integration commit ef6fe20 (contains PR #128). The source locations and test scope below are that session's evidence; this publication did not independently inspect the checkout or execute tests. Line references apply to that commit. Unit-test confirmation does not establish HTTP/e2e outage coverage, CI or deployment.

| Claim | Required evidence / current state |
| --- | --- |
| Every module enforces its own sort whitelist | buildSort(): Not present as a shared helper. At integration commit ef6fe20 (contains PR #128), every sortable list endpoint validates sort or sortBy against a module-owned closed list in its query DTO (@IsIn), and the repository maps it to a fixed column. Unknown query parameters are refused by the global ValidationPipe (whitelist and forbidNonWhitelisted), 400 / 0001. Lists with no sort parameter use a fixed order. |
| Outbox relays use retryDelaySeconds | retryDelaySeconds() is called by the Audit outbox relay (audit-outbox-relay.service.ts:199), the Identity notification outbox relay (identity-notification-outbox-relay.service.ts:277) and Notifications delivery retry (notification-retry-policy-evaluator.ts:154). The Approvals notification relay does not use it: it has its own curve (approvalRelayJitteredDelaySeconds: 60 s doubling, capped at 3600 s, deterministic jitter up to 20%). Held states (a feature switched off, or dead-lettering off) use a fixed or maximum delay. |
| Dead-lettering occurs after a retry budget | Reported reviewed at ef6fe20. Dead-lettering occurs after its relay's own limit, or immediately on a permanent refusal, with the documented feature-disabled/DLQ-disabled held states. Audit and Identity transitions are specified in 3.6.13; Approvals in 3.6.12.4. No universal retry budget is implied. |
| Limiter-store outages fail closed | Verified at ef6fe20 by per-module unit tests, as reported by the implementation session; no HTTP or e2e outage test exists. Audit search and detail map any limiter failure to 503 / 7008 (audit-api-rate-limiter.ts:78-82, audit.controller.ts:163,208). |
