---
pageId: "126222339"
title: "3.6.13. Platform Infrastructure Data Model"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-26T05:18:22.611Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/126222339/3.6.13.+Platform+Infrastructure+Data+Model"
parentId: "4816905"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.13. Platform Infrastructure Data Model

> **Info**
>
> Documented 2026-10-23 from `prisma/schema.prisma` and the baseline migration `20261017120000_baseline` (ADR-0058 for the first four tables). This inventory covers four shared infrastructure tables and the Identity-owned notification outbox; shared repository placement does not transfer business ownership. They were previously described only in the repository. They are implemented in the baseline migration; CI and deployment are not verified by this page. All timestamps are DATETIME2(3) in UTC. Prisma `@@map` names are the table names.

# 1\. Purpose

This page is the data model for the platform infrastructure tables: scheduled job leases, shared rate-limit counters, the idempotency replay ledger, the Audit outbox and the Identity notification outbox. Business entities are under 3.6.1 to 3.6.12.

## Entity summary

| Entity (table) | Owner | Purpose |
| --- | --- | --- |
| `scheduled_job_leases` | shared/jobs | One row per scheduled job: which instance holds its lease and the last run's outcome. |
| `rate_limit_counters` | shared/rate-limit | Fixed-window counters shared by every app instance. |
| `idempotency_records` | shared/idempotency | Replay ledger for creation requests that carry an Idempotency-Key. |
| `audit_outbox` | shared/audit | Audit events written in the producer's transaction, relayed to Audit's Cosmos store after commit. |
| `identity_notification_outbox` | identity | Security notifications owed to a user, written in the change's transaction and relayed to Notifications after commit. |

* * *

# 2\. scheduled\_job\_leases

One row per scheduled job; the job runner claims it with a time-bounded lease so only one instance runs a job at a time. Retention and relay jobs in every module use it. Instances are controlled by JOBS\_ENABLED and JOB\_LEASE\_SECONDS (3.3.1.1).

| Column | Type | Null | Default | Description |
| --- | --- | --- | --- | --- |
| `job_name` | VARCHAR(100) | No |  | Primary key. The job's stable name, for example idempotency.retention. Maximum 100 characters. |
| `leased_by` | VARCHAR(100) | Yes |  | The instance holding the lease. |
| `lease_until` | DATETIME2(3) | Yes |  | When the lease lapses and another instance may take the job over. |
| `last_started_at` | DATETIME2(3) | Yes |  | Start of the latest run. |
| `last_finished_at` | DATETIME2(3) | Yes |  | End of the latest run. |
| `last_outcome` | VARCHAR(20) | Yes |  | SUCCEEDED or FAILED (CHECK CK\_scheduled\_job\_leases\_last\_outcome; null before the first run). Code constant SCHEDULED\_JOB\_OUTCOME. |
| `last_error` | NVARCHAR(1000) | Yes |  | Failure message of the latest failed run, truncated to the stored-error length (1000). |
| `created_at` | DATETIME2(3) | No | SYSUTCDATETIME() | Creation time. |
| `updated_at` | DATETIME2(3) | No | SYSUTCDATETIME() | Last change. |
| `row_version` | rowversion | Yes | automatic | Concurrency token. |

Keys and indexes: primary key `scheduled_job_leases_pkey` (job\_name).

* * *

# 3\. rate\_limit\_counters

One row per limited key and fixed window, incremented by one atomic statement so every instance shares the same counts. The key is stored only as its SHA-256 (64 hex digits), never as the IP or user id it names. Rows are purged in batches once their window passes (RATE\_LIMIT\_PURGE\_BATCH\_SIZE).

| Column | Type | Null | Default | Description |
| --- | --- | --- | --- | --- |
| `key_hash` | CHAR(64) | No |  | SHA-256 of the limiter key. Part of the primary key. |
| `window_start` | DATETIME2(3) | No |  | Start of the fixed window. Part of the primary key. |
| `hit_count` | INT | No |  | Actions counted in the window. CHECK hit\_count is at least 1. |
| `expires_at` | DATETIME2(3) | No |  | When the window ends and the row may be purged. CHECK expires\_at is after window\_start. |

Keys and indexes: primary key `rate_limit_counters_pkey` (key\_hash, window\_start); index `IX_rate_limit_counters_expires` (expires\_at). If this store is unreachable, a rate-limited operation is refused with the owning module's own 503 code and never allowed. Most modules map any limiter failure to that code (Audit 7008, Approvals 5013, Identity 1042/1045/1053/1056/1074/1075, Sales CRM 4107, Tenants 4016, Users 3010/3019/3027). Authorization (2020) and the Notifications inbox (6008) map only a recognised database-unavailable error; any other error is 500 / 0000. Login, identity context, session and device limits use the platform throttler's counters, not this table.

* * *

# 4\. idempotency\_records

One row per (actor, operation, Idempotency-Key), keyed by the SHA-256 of that triple. A row is reserved IN\_PROGRESS inside the mutation's own transaction and completed with the accepted response before commit, so only COMPLETED rows are ever committed. A retry with the same key and the same request fingerprint replays the stored response; the same key with a different request is refused (each module's idempotency-key-reused code). The hourly `idempotency.retention` job deletes rows past `expires_at` in batches (IDEMPOTENCY\_PURGE\_BATCH\_SIZE, 1000). Retention hours are set per module (for example USER\_MANAGEMENT\_DEPARTMENT\_IDEMPOTENCY\_TTL\_HOURS).

| Column | Type | Null | Default | Description |
| --- | --- | --- | --- | --- |
| `scope_hash` | CHAR(64) | No |  | Primary key. SHA-256 of actor, operation and key. |
| `actor_user_id` | UNIQUEIDENTIFIER | No |  | The acting user. |
| `operation` | VARCHAR(100) | No |  | The operation name the key belongs to. |
| `fingerprint` | CHAR(64) | No |  | SHA-256 of the canonical request (keys sorted, dates as ISO strings), used to detect key reuse with a different request. |
| `status` | VARCHAR(20) | No |  | IN\_PROGRESS or COMPLETED (CHECK CK\_idempotency\_records\_status). |
| `response_status` | INT | Yes |  | HTTP status of the stored response. Required once COMPLETED. |
| `response_body` | NVARCHAR(max) | Yes |  | The accepted response body to replay. Required once COMPLETED. |
| `response_headers` | NVARCHAR(2000) | Yes |  | Response headers to replay. |
| `created_at` | DATETIME2(3) | No | SYSUTCDATETIME() | Reservation time. |
| `completed_at` | DATETIME2(3) | Yes |  | When the receipt was completed. Required once COMPLETED (CHECK CK\_idempotency\_records\_completed). |
| `expires_at` | DATETIME2(3) | No |  | Completion time plus the retention hours; the retention job deletes the row after it. |

Keys and indexes: primary key `idempotency_records_pkey` (scope\_hash); index `IX_idempotency_records_status_expires` (status, expires\_at).

* * *

# 5\. audit\_outbox

Audit events are inserted in the same transaction as the change they record, then relayed to Audit's Cosmos store by the Audit outbox relay job. A row is deleted once Audit has stored the event. A permanently refused event (unreadable payload, rejected, or an id conflict) is dead-lettered immediately. A transient failure is retried with backoff while attemptCount is at most AUDIT\_PERSIST\_MAX\_RETRY\_ATTEMPTS (default 5), then dead-lettered; with AUDIT\_PERSIST\_RETRY\_ENABLED false every failure is dead-lettered, and with AUDIT\_DLQ\_ENABLED false the row is held and retried at the maximum delay instead. A DEAD\_LETTER row stays until replayed and is surfaced by the dead-letter monitor. The payload is the durable snapshot including request context; the relay never reads request-scoped state.

| Column | Type | Null | Default | Description |
| --- | --- | --- | --- | --- |
| `outbox_event_id` | UNIQUEIDENTIFIER | No | NEWSEQUENTIALID() | Primary key. |
| `event_id` | VARCHAR(255) | No |  | The Audit event's id; unique (UX\_audit\_outbox\_event\_id), which makes publication idempotent. |
| `source_module` | VARCHAR(100) | No |  | Producer module id. |
| `event_type` | VARCHAR(100) | No |  | Registered event type. |
| `payload` | NVARCHAR(max) | No |  | The serialized event contract. |
| `status` | VARCHAR(20) | No | PENDING | PENDING or DEAD\_LETTER (CHECK CK\_audit\_outbox\_status). |
| `attempt_count` | INT | No | 0 | Relay attempts so far. CHECK at least 0. |
| `next_attempt_at` | DATETIME2(3) | No | SYSUTCDATETIME() | Earliest time of the next relay attempt (backoff). |
| `last_error` | NVARCHAR(1000) | Yes |  | Latest failure message. |
| `dead_lettered_at` | DATETIME2(3) | Yes |  | Set exactly when status is DEAD\_LETTER (CHECK CK\_audit\_outbox\_dead\_letter). |
| `created_at` | DATETIME2(3) | No | SYSUTCDATETIME() | Insert time. |
| `updated_at` | DATETIME2(3) | No | SYSUTCDATETIME() | Last change. |
| `row_version` | rowversion | Yes | automatic | Concurrency token. |

Keys and indexes: primary key `audit_outbox_pkey` (outbox\_event\_id); unique `UX_audit_outbox_event_id` (event\_id); `IX_audit_outbox_status_next_attempt` (status, next\_attempt\_at); `IX_audit_outbox_status_dead_lettered` (status, dead\_lettered\_at).

* * *

# 6\. identity\_notification\_outbox

Identity's transactional notification outbox: security notifications owed to a user (new-device login, password changed) are written in the transaction of the change and relayed to Notifications after commit by the Identity outbox relay job. The row is deleted once Notifications accepts it. An unreadable payload or a Notifications refusal is dead-lettered at once with the refusal code. Any other failure is retried with backoff and dead-lettered as RETRIES\_EXHAUSTED on the 10th failed attempt (fixed in code). A switched-off Notifications holds the row without dead-lettering. See 3.5.1.2 and 3.5.1.11.

| Column | Type | Null | Default | Description |
| --- | --- | --- | --- | --- |
| `outbox_id` | UNIQUEIDENTIFIER | No | NEWSEQUENTIALID() | Primary key. |
| `idempotency_key` | VARCHAR(200) | No |  | Unique (UX\_identity\_notification\_outbox\_idempotency\_key); stops a notification being queued twice for one change. |
| `notification_type_code` | VARCHAR(100) | No |  | Notification type to raise (3.6.9.1). |
| `user_id` | UNIQUEIDENTIFIER | No |  | Recipient user. Foreign key FK\_identity\_notification\_outbox\_user to users(user\_id). |
| `payload` | NVARCHAR(max) | No |  | Serialized notification variables. |
| `status` | VARCHAR(20) | No | PENDING | PENDING or DEAD\_LETTER (CHECK CK\_identity\_notification\_outbox\_status). |
| `attempt_count` | INT | No | 0 | Relay attempts so far. CHECK at least 0. |
| `next_attempt_at` | DATETIME2(3) | No | SYSUTCDATETIME() | Earliest time of the next attempt. |
| `last_error_code` | VARCHAR(50) | Yes |  | Code of the latest refusal or failure. |
| `last_error` | NVARCHAR(1000) | Yes |  | Latest failure message. |
| `dead_lettered_at` | DATETIME2(3) | Yes |  | Set exactly when status is DEAD\_LETTER (CHECK CK\_identity\_notification\_outbox\_dead\_letter). |
| `created_at` | DATETIME2(3) | No | SYSUTCDATETIME() | Insert time. |
| `updated_at` | DATETIME2(3) | No | SYSUTCDATETIME() | Last change. |
| `row_version` | rowversion | Yes | automatic | Concurrency token. |

Keys and indexes: primary key `identity_notification_outbox_pkey` (outbox\_id); unique `UX_identity_notification_outbox_idempotency_key`; `IX_identity_notification_outbox_status_next_attempt` (status, next\_attempt\_at); `IX_identity_notification_outbox_status_dead_lettered` (status, dead\_lettered\_at); `IX_identity_notification_outbox_user` (user\_id). The Approvals module has its own outbox, documented at 3.6.12.4.

## Review qualification and policy ownership —

The schemas and implementation descriptions above are implementation-session inventory, not an independent review of current code or deployed databases. Runtime policy corrections on this page are reported by the implementation session from integration commit ef6fe20 (contains PR #128), with per-module unit-test evidence. This publication did not independently inspect the checkout or execute tests; no HTTP/e2e outage test exists. Schema metadata and deployed state require their own verification.

Fail closed means a limiter-store outage never permits the protected request and never masquerades as an exceeded quota. Module-specific 503 mappings and the Authorization/Notifications distinction for unexpected errors are specified in §3 above. The implementation session reports unit-test verification at ef6fe20; HTTP and e2e limiter-outage coverage do not exist. This is not CI or deployment evidence.

Rows are dead-lettered after their relay’s own limit, or immediately on a permanent refusal, subject to the explicitly documented disabled/held states. Audit and Identity classifications, attempt boundaries and limits are specified in §5 and §6; Approvals has its own policy in 3.6.12.4. No universal retry budget is implied and no retry policy is changed by this documentation.

`identity_notification_outbox` remains owned by Identity even though listed with infrastructure tables. No new table, migration, API or deployed resource is introduced.
