---
pageId: "89784341"
title: "3.3.11.2. Non-Secret Config"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-10-26T03:57:27.502Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/89784341/3.3.11.2.+Non-Secret+Config"
parentId: "89784332"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.11. Audit"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.11.2. Non-Secret Config

|  |
| --- |

* * *

# Audit Non-Secret Runtime Configuration

These values are configurable and may differ by environment, but disclosure does not itself compromise platform security.

* * *

# General / Audit Module

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Variable | Local | DEV | QA | UAT | PROD | Description |
| `AUDIT_MODULE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables the Audit module. When false, Audit reads return 403/7006 before any query; no read ever succeeds unaudited. |
| `AUDIT_QUERY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables Audit search/query capability. When false, search and detail return 403/7006. |
| `AUDIT_INGESTION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables persistence of published Audit events |
| `AUDIT_ARCHIVAL_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables active-to-archive lifecycle processing |
| `AUDIT_RETENTION_DELETION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables controlled retention-based deletion after applicable archive/retention requirements are satisfied |

* * *

# Cosmos DB

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_COSMOS_DATABASE_NAME` | `insightbox-audit-local` | `insightbox-audit-dev` | `insightbox-audit-qa` | `insightbox-audit-uat` | `insightbox-audit-prod` | Cosmos logical database used by the Audit module |
| `AUDIT_COSMOS_CONTAINER_NAME` | `audit_events` | `audit_events` | `audit_events` | `audit_events` | `audit_events` | Cosmos container containing immutable Audit events |
| `AUDIT_COSMOS_PARTITION_KEY_PATH` | `/partition_key` | Same | Same | Same | Same | Cosmos partition-key path |
| `AUDIT_COSMOS_CAPACITY_MODE` | `EMULATOR` | `SERVERLESS` | `SERVERLESS` | `SERVERLESS` | `SERVERLESS` | Initial Cosmos capacity mode |

For Year 1:

```text
PROD
    → SERVERLESS
```

based on:

```text
≤ 200 active users

~30,000 Audit events/day planning volume

Intermittent / bursty Audit workload

Low sustained utilization
```

The platform should review:

```text
RU consumption

Peak RU/s

429 throttling

P95 / P99 latency

Storage growth

Query RU

Outbox backlog
```

before migrating to provisioned/autoscale.

Capacity migration should be driven by observed workload rather than calendar year.

* * *

# Partitioning

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_PARTITION_BUCKET_FORMAT` | `yyyyMM` | `yyyyMM` | `yyyyMM` | `yyyyMM` | `yyyyMM` | Time-bucket format used in the synthetic partition key |

The partition-key format remains:

```text
<tenant-or-platform>|<yyyyMM>
```

Examples:

```text
tenant-123|202609

platform|202609
```

* * *

# Active Retention

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_ACTIVE_RETENTION_YEARS` | `5` | `5` | `5` | `5` | `5` | Number of years Audit data remains searchable in active Cosmos storage |
| `AUDIT_ARCHIVE_RETENTION_YEARS` | `2` | `2` | `2` | `2` | `2` | Additional years Audit data remains in Azure Blob after active Cosmos retention |
| `AUDIT_RETENTION_POLICY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables Audit retention lifecycle enforcement |
| `AUDIT_ARCHIVE_BEFORE_DELETE_REQUIRED` | `true` | `true` | `true` | `true` | `true` | Prevents active Audit deletion until archive success is confirmed |

Initial lifecycle:

```text
5 Years
    → Cosmos

+

2 Years
    → Blob Archive

=

7 Years Total
```

These durations are configurable so future compliance changes do not require code modifications.

`AUDIT_ACTIVE_RETENTION_YEARS` also defines read visibility. Events that occurred before now (UTC) minus N calendar years (inclusive cutoff) are invisible to search (422/7007) and to detail (404/7001), whether or not cleanup has run.

* * *

# Cosmos TTL

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_COSMOS_TTL_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents automatic Cosmos TTL deletion from bypassing archive verification |

Phase 1 must use:

```text
AUDIT_COSMOS_TTL_ENABLED = false
```

because:

```text
Archive
    ↓
Verify
    ↓
Delete
```

must occur in that order.

* * *

# Archive Storage

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_ARCHIVE_STORAGE_PROVIDER` | `AZURE_BLOB` | `AZURE_BLOB` | `AZURE_BLOB` | `AZURE_BLOB` | `AZURE_BLOB` | Storage provider used for long-term Audit archive |
| `AUDIT_ARCHIVE_CONTAINER_NAME` | `audit-archive-local` | `audit-archive-dev` | `audit-archive-qa` | `audit-archive-uat` | `audit-archive-prod` | Blob container containing archived Audit files |
| `AUDIT_ARCHIVE_PATH_PREFIX` | `audit` | `audit` | `audit` | `audit` | `audit` | Root path prefix for archived Audit data |
| `AUDIT_ARCHIVE_FORMAT` | `JSONL` | `JSONL` | `JSONL` | `JSONL` | `JSONL` | Selected archive serialization format |
| `AUDIT_ARCHIVE_COMPRESSION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables compression for archive files |
| `AUDIT_ARCHIVE_COMPRESSION` | `GZIP` | `GZIP` | `GZIP` | `GZIP` | `GZIP` | Selected archive compression mechanism |
| `AUDIT_ARCHIVE_VERIFY_BEFORE_DELETE` | `true` | `true` | `true` | `true` | `true` | Requires archive verification before deleting active Cosmos documents |

Archive hierarchy:

```text
audit/
    <year>/
        <month>/
            <tenant-or-platform>/
```

Example:

```text
audit/2021/09/tenant-123/
```

Archive files:

```text
*.jsonl.gz
```

* * *

# Archive Batching

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_ARCHIVE_BATCH_SIZE` | `1000` | `1000` | `5000` | `5000` | `5000` | Maximum Audit events processed in one archival batch |
| `AUDIT_ARCHIVE_MAX_FILE_RECORDS` | `10000` | `10000` | `25000` | `25000` | `25000` | Maximum records written to one logical archive file before rolling over |
| `AUDIT_ARCHIVE_CHECKSUM_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables integrity verification of generated archive files |
| `AUDIT_ARCHIVE_MANIFEST_ENABLED` | `true` | `true` | `true` | `true` | `true` | Creates archive metadata/manifest information needed to verify successful archival |

Archive processing must remain:

```text
Batch-Oriented

Idempotent

Restartable
```

* * *

# Event Payload Limits

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_MAX_EVENT_SIZE_KB` | `64` | `64` | `64` | `64` | `64` | Maximum allowed serialized Audit event size |
| `AUDIT_MAX_METADATA_SIZE_KB` | `16` | `16` | `16` | `16` | `16` | Maximum serialized `metadata` size |
| `AUDIT_MAX_CHANGES_SIZE_KB` | `32` | `32` | `32` | `32` | `32` | Maximum serialized `changes[]` size |

Expected typical event size:

```text
4–8 KB
```

Maximum:

```text
64 KB
```

Do not increase this merely because Cosmos supports larger documents.

Audit should remain a concise compliance record rather than a document dump.

* * *

# IP / Investigation Window

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_FULL_IP_ACCESS_DAYS` | `90` | `90` | `90` | `90` | `90` | Number of days privileged investigators may access/decrypt the full IP representation |
| `AUDIT_IP_MASKING_ENABLED` | `true` | `true` | `true` | `true` | `true` | Requires masked IP representation in Audit documents |
| `AUDIT_IP_DETERMINISTIC_HASH_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables deterministic protected IP correlation value |
| `AUDIT_FULL_IP_ENCRYPTION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Requires complete IP address to be encrypted before Audit persistence |

The immutable Cosmos document stores:

```text
ip_address_encrypted

ip_address_masked

ip_address_hash
```

The 90-day window controls:

```text
Decryption / presentation
```

not:

```text
Mutation of the Cosmos document
```

* * *

# PII Protection

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_EMAIL_ENCRYPTION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Requires actor email snapshot to be encrypted where stored |
| `AUDIT_EMAIL_MASKED_COPY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Stores masked email alongside encrypted email |
| `AUDIT_DISPLAY_NAME_MASKING_ENABLED` | `true` | `true` | `true` | `true` | `true` | Stores masked actor display-name snapshots |
| `AUDIT_CLIENT_DEVICE_ID_ENCRYPTION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Requires client device identifier to be encrypted |
| `AUDIT_SENSITIVE_CHANGE_REDACTION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Removes/protects prohibited sensitive values from `changes[]` |
| `AUDIT_METADATA_SANITIZATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Sanitizes module-specific Audit metadata before persistence |

These should remain enabled in every environment.

Do not disable protection in DEV or QA merely for debugging convenience.

* * *

# Cryptographic Key Versions

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_PII_ENCRYPTION_KEY_VERSION` | `v1` | `v1` | `v1` | `v1` | `v1` | Identifies the active Audit PII encryption-key version used when encrypting protected Audit fields |
| `AUDIT_IP_HMAC_KEY_VERSION` | `v1` | `v1` | `v1` | `v1` | `v1` | Identifies the active HMAC-key version used to generate deterministic protected IP correlation values. Approved21 October amendment: active value must be1–20 alphanumeric characters; v1 unchanged; historical key resolution preserved. |

These values are:

```text
Non-Secret
```

They identify:

```text
Which cryptographic key version was used
```

but do not contain the actual cryptographic key material.

The actual keys remain in:

```text
3.3.11.3. Secret Config
```

as:

```text
AUDIT_PII_ENCRYPTION_KEY

AUDIT_IP_HMAC_KEY
```

* * *

## Why Key Versions Are Required

Audit records are immutable and retained for:

```text
5 Years Active
+
2 Years Archive
```

During that period, cryptographic keys may need to rotate.

For example:

```text
Year 1
    ↓
AUDIT_PII_ENCRYPTION_KEY_VERSION = v1

Year 3
    ↓
Key Rotation

AUDIT_PII_ENCRYPTION_KEY_VERSION = v2
```

New Audit events use:

```text
v2
```

while historical events encrypted using:

```text
v1
```

remain unchanged.

The Audit document therefore needs enough cryptographic version context to determine which historical key version is required when an authorized decryption operation occurs.

* * *

## PII Encryption Key Version

`AUDIT_PII_ENCRYPTION_KEY_VERSION` applies to protected Audit fields such as:

```text
actor.email_encrypted

network_context.ip_address_encrypted

client_context.client_device_id_encrypted
```

Conceptually:

```text
Plain Value
    ↓
AUDIT_PII_ENCRYPTION_KEY_VERSION = v1
    ↓
Shared Encryption Utility
    ↓
Encrypted Value
```

The persisted encrypted representation should retain or otherwise be associated with the key version required by the shared encryption utility.

Example conceptually:

```json
{
  "email_encrypted": "<ciphertext>",
  "encryption_key_version": "v1"
}
```

The exact encrypted-envelope structure should follow the existing shared platform encryption utility rather than introducing an Audit-specific encryption format.

* * *

## IP HMAC Key Version

`AUDIT_IP_HMAC_KEY_VERSION` applies to:

```text
network_context.ip_address_hash
```

Conceptually:

```text
Normalized IP
    ↓
AUDIT_IP_HMAC_KEY_VERSION = v1
    ↓
HMAC
    ↓
Deterministic Protected IP Value
```

Example:

```text
203.0.113.47
        ↓
HMAC using v1 key
        ↓
<protected deterministic value>
```

If the HMAC key later rotates:

```text
v1
    ↓
v2
```

new Audit events use:

```text
v2
```

while existing Audit records remain immutable.

* * *

## Key Rotation Principle

Key rotation must follow:

```text
New Key Version Introduced
        ↓
Update Active Key Version Config
        ↓
New Audit Events Use New Key
        ↓
Historical Audit Events Remain Unchanged
        ↓
Historical Key Versions Remain Available
for Approved Access
```

Do not:

```text
Re-encrypt historical Cosmos documents

Re-HMAC historical Audit events

Modify archived Audit files
```

solely because the active key version changes.

* * *

## Version vs Secret

The distinction is:

```text
AUDIT_PII_ENCRYPTION_KEY_VERSION
AUDIT_IP_HMAC_KEY_VERSION
        ↓
Non-Secret Config
```

because values such as:

```text
v1

v2
```

do not provide cryptographic access.

Whereas:

```text
AUDIT_PII_ENCRYPTION_KEY
AUDIT_IP_HMAC_KEY
        ↓
Secret Config
```

contain cryptographic material and must remain protected through:

```text
Azure Key Vault
```

or the approved local secret provider.

* * *

# Request / Response Capture

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_REQUEST_BODY_CAPTURE_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents raw API request bodies from being persisted in Audit |
| `AUDIT_RESPONSE_BODY_CAPTURE_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents raw API response bodies from being persisted in Audit |

These should remain:

```text
false
```

platform-wide.

* * *

# Ingestion

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_INGESTION_BATCH_SIZE` | `100` | `250` | `500` | `500` | `500` | Number of Audit publication records processed per worker batch |
| `AUDIT_INGESTION_WORKER_CONCURRENCY` | `2` | `2` | `5` | `5` | `5` | Maximum concurrent Audit ingestion operations per worker instance |
| `AUDIT_IDEMPOTENCY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Ensures retried publication does not create duplicate immutable events |
| `AUDIT_AT_LEAST_ONCE_DELIVERY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Declares durable Audit publication semantics |
| `AUDIT_DLQ_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables dead-letter handling when Audit persistence retries are exhausted |

The platform's initial Year-1 planning volume is:

```text
~30,000 Audit Events / Day
```

with stress testing up to:

```text
~150,000 Events / Day
```

These batch/concurrency values are starting defaults and should be tuned using telemetry.

* * *

# Retry / Failure Handling

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_PERSIST_RETRY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables retries for transient Cosmos persistence failures |
| `AUDIT_PERSIST_MAX_RETRY_ATTEMPTS` | `5` | `5` | `5` | `5` | `5` | Maximum application-level persistence retries before DLQ handling |
| `AUDIT_PERSIST_RETRY_INITIAL_DELAY_SECONDS` | `2` | `2` | `2` | `2` | `2` | Initial application retry delay |
| `AUDIT_PERSIST_RETRY_BACKOFF_MULTIPLIER` | `2` | `2` | `2` | `2` | `2` | Exponential retry multiplier |
| `AUDIT_PERSIST_RETRY_MAX_DELAY_SECONDS` | `60` | `60` | `60` | `60` | `60` | Maximum application retry delay |
| `AUDIT_PERSIST_RETRY_JITTER_ENABLED` | `true` | `true` | `true` | `true` | `true` | Adds jitter to reduce synchronized retry storms |

Ensure these application-level retries are coordinated with Cosmos SDK retries so the platform does not accidentally multiply retry duration excessively.

* * *

# Query Defaults

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_QUERY_DEFAULT_RANGE_DAYS` | `7` | `7` | `7` | `7` | `7` | Default Audit search period when the API contract permits an omitted range |
| `AUDIT_QUERY_MAX_RANGE_DAYS` | `365` | `365` | `365` | `365` | `365` | Maximum range allowed in one normal active-store Audit query |
| `AUDIT_QUERY_REQUIRE_DATE_RANGE` | `true` | `true` | `true` | `true` | `true` | Requires Audit searches to use a bounded date/time range |
| `AUDIT_CROSS_TENANT_QUERY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables explicit privileged cross-tenant query capability. When false, an explicit cross-tenant search returns 403/7004. |
| `AUDIT_QUERY_MAX_RESULT_WINDOW` | `10000` | `10000` | `10000` | `10000` | `10000` | Deepest result (page × limit) a search may reach; beyond it → 400/7005. Documented operational limit pending provider-backed RU measurement; lowered by configuration if measurement requires it. |
| `AUDIT_QUERY_TIMEOUT_SECONDS` | `10` | `10` | `10` | `10` | `10` | Total deadline for all query work of one Audit read (pages, count, lookup chunks, SDK retries). Exceeded → 503/7008. Documented operational limit pending provider verification. |
| `AUDIT_SEARCH_RATE_LIMIT_PER_IP` | `30` | `30` | `30` | `30` | `30` | Search requests per IP per window; over budget → 429/7009 with `Retry-After` |
| `AUDIT_SEARCH_RATE_LIMIT_PER_USER` | `15` | `15` | `15` | `15` | `15` | Search requests per user per window; over budget → 429/7009 with `Retry-After` |
| `AUDIT_SEARCH_RATE_LIMIT_WINDOW_SECONDS` | `60` | `60` | `60` | `60` | `60` | Search budget window |
| `AUDIT_DETAIL_RATE_LIMIT_PER_IP` | `120` | `120` | `120` | `120` | `120` | Detail requests per IP per window; over budget → 429/7009 with `Retry-After` |
| `AUDIT_DETAIL_RATE_LIMIT_PER_USER` | `60` | `60` | `60` | `60` | `60` | Detail requests per user per window; over budget → 429/7009 with `Retry-After` |
| `AUDIT_DETAIL_RATE_LIMIT_WINDOW_SECONDS` | `60` | `60` | `60` | `60` | `60` | Detail budget window |
| `AUDIT_QUERY_DEFAULT_PAGE_SIZE` | `20` | `20` | `20` | `20` | `20` | Default Audit list page size |
| `AUDIT_QUERY_MAX_PAGE_SIZE` | `100` | `100` | `100` | `100` | `100` | Maximum Audit query page size |

The rate budgets use the shared SQL rate limiter. If its store is unavailable, Audit reads return 503/7008; they never pass silently.

For pagination values, I actually recommend reusing:

```text
DEFAULT_PAGE_SIZE

MAX_PAGE_SIZE
```

from Global rather than introducing:

```text
AUDIT_QUERY_DEFAULT_PAGE_SIZE

AUDIT_QUERY_MAX_PAGE_SIZE
```

unless the Audit UI later genuinely needs different pagination.

**Recommended:** omit the two Audit-specific pagination variables initially.

* * *

# Query Range Policy

The typical expected query windows are:

```text
24 Hours

7 Days

30 Days

Quarter

1 Year

Specific Year

Custom Time Window
```

A single normal Audit query should initially be capped at:

```text
365 Days
```

If a user requires:

```text
Multiple Years

Entire 5-Year History
```

the frontend/API may issue controlled segmented queries or use a future export workflow rather than running one extremely broad cross-partition query.

This protects:

```text
RU Consumption

Latency

Cross-Partition Fan-Out
```

* * *

# Audit-of-Audit Access

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_EXPORT_ACTION_AUDITING_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables Audit events for future export requests/results |
| `AUDIT_SEARCH_PER_RESULT_AUDITING_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents one new Audit event per row returned by an Audit search |

Retired 2026-10-15: `AUDIT_ACCESS_AUDITING_ENABLED`, `AUDIT_SEARCH_ACTION_AUDITING_ENABLED` and `AUDIT_DETAIL_VIEW_AUDITING_ENABLED`. Access auditing of every successful Audit search and detail view is mandatory and cannot be configured off. A leftover value of these keys is ignored and produces one startup warning naming the key (never the value). `AUDIT_EXPORT_ACTION_AUDITING_ENABLED` is unchanged; export is deferred.

Example:

```text
Search returns 1,000 records

        ↓

1 AUDIT_SEARCH_PERFORMED

not

1,000 AUDIT_EVENT_VIEWED
```

* * *

# Geo Context

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_GEO_CONTEXT_ENABLED` | `true` | `true` | `true` | `true` | `true` | Allows approved coarse geographic context in Audit |
| `AUDIT_GEO_COUNTRY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Stores country where available |
| `AUDIT_GEO_REGION_STATE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Stores region/state where available |
| `AUDIT_GEO_CITY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Stores city where available |
| `AUDIT_GEO_PRECISE_COORDINATES_ENABLED` | `false` | `false` | `false` | `false` | `false` | Explicitly prevents latitude/longitude storage |

Audit must never persist:

```text
latitude

longitude
```

under the current design.

* * *

# Indexing Policy Controls

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_SELECTIVE_INDEXING_ENABLED` | `true` | `true` | `true` | `true` | `true` | Uses an explicit Cosmos indexing policy rather than unnecessarily indexing every large property |
| `AUDIT_INDEX_CHANGES_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents broad indexing of `changes[]` |
| `AUDIT_INDEX_METADATA_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents arbitrary module metadata from being broadly indexed |
| `AUDIT_INDEX_ENCRYPTED_PII_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents indexing encrypted PII values |

Actual Cosmos indexing paths should be infrastructure-defined and version controlled.

These flags exist only if you want indexing behavior controlled through deployment configuration.

My stronger recommendation is:

```text
Indexing Policy
    → Infrastructure / IaC definition
```

rather than runtime application variables.

Therefore these four variables can be omitted from `.env` and documented under the Audit Cosmos infrastructure policy instead.

Required additions to the Audit container's indexing policy: included path `/actor/actor_type/?`, and composite indexes `(/occurred_at, /id, /partition_key)` ascending and descending. Existing containers are updated by an additive merge that never removes a path and never changes other container settings.

Until the policy is read back, the index transformation reports 100% and the probe queries pass, the Audit search and detail endpoints return 503/7008. This readiness is reported only as detail on the authenticated `/health` endpoint. It never affects liveness, overall readiness, Identity or Notifications.

* * *

# Archive Retrieval

Archive retrieval is Phase 2.

For forward configuration provision:

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_ARCHIVE_RETRIEVAL_ENABLED` | `false` | `false` | `false` | `false` | `false` | Enables on-demand retrieval of Audit data from long-term archive |
| `AUDIT_ARCHIVE_TEMP_DOWNLOAD_ENABLED` | `false` | `false` | `false` | `false` | `false` | Enables generation of temporary secure downloads for archived data |
| `AUDIT_ARCHIVE_EMAIL_DELIVERY_ENABLED` | `false` | `false` | `false` | `false` | `false` | Enables future delivery of completed archive retrieval through approved Notification flow |

These remain disabled until Phase 2 is implemented.

* * *

# Export

Audit export is Phase 2.

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_EXPORT_ENABLED` | `false` | `false` | `false` | `false` | `false` | Enables Audit export capability |
| `AUDIT_EXPORT_ASYNC_ENABLED` | `true` | `true` | `true` | `true` | `true` | Requires potentially large Audit exports to execute asynchronously |
| `AUDIT_EXPORT_MAX_RANGE_DAYS` | `365` | `365` | `365` | `365` | `365` | Initial maximum active-store range for one export request |

The exact Phase 2 export formats can be introduced when the export capability is designed.

Do not pre-configure unsupported:

```text
CSV

XLSX

PDF
```

until those implementations actually exist.

* * *

# Operational Monitoring

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_PUBLICATION_LAG_WARNING_SECONDS` | `30` | `30` | `30` | `30` | `30` | Warning threshold for `recorded_at - occurred_at` |
| `AUDIT_PUBLICATION_LAG_CRITICAL_SECONDS` | `300` | `300` | `300` | `300` | `300` | Critical threshold for Audit ingestion lag |
| `AUDIT_DLQ_ALERT_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables alerting when Audit events enter dead-letter processing |
| `AUDIT_DLQ_CRITICAL_THRESHOLD` | `1` | `1` | `1` | `1` | `1` | Any permanently failed Audit publication should be treated as operationally significant |

Audit event loss is considered:

```text
High-Severity Operational Condition
```

so even one unrecoverable event should be visible to operations.

* * *

# Lifecycle Reconciliation

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUDIT_LIFECYCLE_RECONCILIATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables the Audit lifecycle reconciliation job that detects incomplete, inconsistent, or failed archival and retention-processing state |
| `AUDIT_LIFECYCLE_RECONCILIATION_BATCH_SIZE` | `1000` | `1000` | `1000` | `1000` | `1000` | Maximum number of Audit lifecycle records/scopes evaluated in one reconciliation batch |

The reconciliation job is a safety-net process.

It does not modify immutable:

```text
audit_events
```

documents.

Its purpose is to detect lifecycle inconsistencies such as:

```text
Retention-eligible Audit period with no archive

Archive Blob exists but manifest is missing

Archive record count does not match source count

Archive checksum verification failed

Archive verified but Cosmos data was not deleted

Archive exceeded archive retention but still exists

Required archive is unexpectedly missing

Conflicting archive lifecycle state
```

When an inconsistency is detected, the job should:

```text
Detect
    ↓
Log
    ↓
Emit Metrics
    ↓
Alert
    ↓
Queue Deterministic Recovery Where Safe
```

It must not blindly perform destructive remediation.

For example:

```text
Archive Verified
+
Cosmos Copy Still Present
        ↓
Safe Recovery Candidate
        ↓
Queue Controlled Deletion
```

Whereas:

```text
Cosmos Copy Missing
+
Required Archive Missing
        ↓
Critical Operational / Compliance Incident
```

should result in:

```text
Alert / Investigation
```

rather than automatic reconciliation.

`AUDIT_LIFECYCLE_RECONCILIATION_BATCH_SIZE`

exists to ensure reconciliation remains:

```text
Bounded

Restartable

Observable

Safe as Audit volume grows
```

The initial value:

```text
1000
```

is a conservative starting point and may be tuned later using:

```text
Job duration

Cosmos RU consumption

Archive volume

Memory usage

Operational latency
```

without changing application code.

* * *

# Values Intentionally Reused From Global

Do not duplicate these Audit-independent global settings:

```text
DEFAULT_TIMEZONE

DATE_TIME_STORAGE_STANDARD

HTTP_HEADER_CORRELATION_ID

HTTP_HEADER_REQUEST_ID

SYSTEM_ACTOR

DEFAULT_PAGE_SIZE

MAX_PAGE_SIZE

DEFAULT_SORT_DIRECTION

AUDIT_ENABLED

AUDIT_EVENT_CATEGORY

AUDIT_EVENT_RESULT

AUDIT_ACTOR_TYPE
```

* * *

# Values Intentionally Not Included Because They Are Secrets

The following belong in:

```text
3.3.11.3. Secret Config
```

where applicable:

```text
Cosmos credential / credential-bearing connection string

Blob Storage credential / credential-bearing connection string

Encryption key material

Deterministic IP hashing key / HMAC key

Any SAS signing credential

Any future archive-download signing secret
```

Preferred cloud authentication should continue to use:

```text
Managed Identity

Azure Key Vault

Existing Platform SecretProvider
```

rather than long-lived credentials in ordinary runtime configuration.

* * *

# Recommended Runtime Configuration Set

To avoid over-configuring the module, the initial implementation should prioritize the following variables:

```text
AUDIT_MODULE_ENABLED

AUDIT_INGESTION_ENABLED

AUDIT_QUERY_ENABLED

AUDIT_ARCHIVAL_ENABLED

AUDIT_RETENTION_DELETION_ENABLED

AUDIT_COSMOS_DATABASE_NAME

AUDIT_COSMOS_CONTAINER_NAME

AUDIT_COSMOS_CAPACITY_MODE

AUDIT_COSMOS_REQUEST_TIMEOUT_SECONDS

AUDIT_ACTIVE_RETENTION_YEARS

AUDIT_ARCHIVE_RETENTION_YEARS

AUDIT_ARCHIVE_BEFORE_DELETE_REQUIRED

AUDIT_COSMOS_TTL_ENABLED

AUDIT_ARCHIVE_STORAGE_PROVIDER

AUDIT_ARCHIVE_CONTAINER_NAME

AUDIT_ARCHIVE_PATH_PREFIX

AUDIT_ARCHIVE_FORMAT

AUDIT_ARCHIVE_COMPRESSION_ENABLED

AUDIT_ARCHIVE_COMPRESSION

AUDIT_ARCHIVE_BATCH_SIZE

AUDIT_ARCHIVE_VERIFY_BEFORE_DELETE

AUDIT_MAX_EVENT_SIZE_KB

AUDIT_MAX_METADATA_SIZE_KB

AUDIT_MAX_CHANGES_SIZE_KB

AUDIT_FULL_IP_ACCESS_DAYS

AUDIT_IP_MASKING_ENABLED

AUDIT_IP_DETERMINISTIC_HASH_ENABLED

AUDIT_FULL_IP_ENCRYPTION_ENABLED

AUDIT_EMAIL_ENCRYPTION_ENABLED

AUDIT_EMAIL_MASKED_COPY_ENABLED

AUDIT_DISPLAY_NAME_MASKING_ENABLED

AUDIT_CLIENT_DEVICE_ID_ENCRYPTION_ENABLED

AUDIT_SENSITIVE_CHANGE_REDACTION_ENABLED

AUDIT_METADATA_SANITIZATION_ENABLED

AUDIT_REQUEST_BODY_CAPTURE_ENABLED

AUDIT_RESPONSE_BODY_CAPTURE_ENABLED

AUDIT_INGESTION_BATCH_SIZE

AUDIT_INGESTION_WORKER_CONCURRENCY

AUDIT_IDEMPOTENCY_ENABLED

AUDIT_DLQ_ENABLED

AUDIT_PERSIST_RETRY_ENABLED

AUDIT_PERSIST_MAX_RETRY_ATTEMPTS

AUDIT_QUERY_MAX_RANGE_DAYS

AUDIT_QUERY_REQUIRE_DATE_RANGE

AUDIT_CROSS_TENANT_QUERY_ENABLED

AUDIT_SEARCH_PER_RESULT_AUDITING_ENABLED

AUDIT_QUERY_MAX_RESULT_WINDOW

AUDIT_QUERY_TIMEOUT_SECONDS

AUDIT_SEARCH_RATE_LIMIT_PER_IP

AUDIT_SEARCH_RATE_LIMIT_PER_USER

AUDIT_SEARCH_RATE_LIMIT_WINDOW_SECONDS

AUDIT_DETAIL_RATE_LIMIT_PER_IP

AUDIT_DETAIL_RATE_LIMIT_PER_USER

AUDIT_DETAIL_RATE_LIMIT_WINDOW_SECONDS

AUDIT_GEO_CONTEXT_ENABLED

AUDIT_GEO_PRECISE_COORDINATES_ENABLED

AUDIT_PUBLICATION_LAG_WARNING_SECONDS

AUDIT_PUBLICATION_LAG_CRITICAL_SECONDS

AUDIT_DLQ_ALERT_ENABLED

AUDIT_LIFECYCLE_RECONCILIATION_ENABLED

AUDIT_LIFECYCLE_RECONCILIATION_BATCH_SIZE
```

Phase 2 configuration can remain documented but disabled:

```text
AUDIT_EXPORT_ENABLED

AUDIT_ARCHIVE_RETRIEVAL_ENABLED

AUDIT_ARCHIVE_TEMP_DOWNLOAD_ENABLED

AUDIT_ARCHIVE_EMAIL_DELIVERY_ENABLED
```

* * *

# Final Configuration Principle

Audit configuration should follow:

```text
Stable Vocabulary
        ↓
Code Constants

Environment / Compliance / Operational Policy
        ↓
Non-Secret Config

Credentials / Cryptographic Material
        ↓
Secret Config
```

No value should become an environment variable merely because it might theoretically change one day.

Configuration should be introduced where operators, compliance policy, environment topology, or deployment characteristics may legitimately require different values.

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

| Key | LOCAL | DEV | QA | UAT | PROD | Validation and behaviour |
| --- | --- | --- | --- | --- | --- | --- |
| AUDIT\_GEOIP\_ENABLED | false | false | false | false | false | Boolean; enrich at ingestion only; existing AUDIT\_GEO\_\* field gates also apply |
| AUDIT\_GEOIP\_REFRESH\_ENABLED | false | false | false | false | false | Boolean; effective job enablement=JOBS\_ENABLED AND this switch |
| AUDIT\_GEOIP\_BLOB\_ACCOUNT\_URL | unset | unset | unset | unset | unset | HTTPS Blob account URL; required whenever REFRESH\_ENABLED=true, even if LOCAL\_FILE is set. For lookup-only enablement it is required unless an allowed local/test file supplies the reader |
| AUDIT\_GEOIP\_BLOB\_CONTAINER | geoip | geoip | geoip | geoip | geoip | Validated private container name; no anonymous access |
| AUDIT\_GEOIP\_LOCAL\_FILE | unset | unset; forbidden | unset; forbidden | unset; forbidden | unset; forbidden | Local development/tests only; forbidden in Azure deployments. Does not replace the Blob destination for a refresh/upload job |
| AUDIT\_GEOIP\_DOWNLOAD\_URL\_TEMPLATE | https://download.db-ip.com/free/dbip-city-lite-{yyyy}-{mm}.mmdb.gz | https://download.db-ip.com/free/dbip-city-lite-{yyyy}-{mm}.mmdb.gz | https://download.db-ip.com/free/dbip-city-lite-{yyyy}-{mm}.mmdb.gz | https://download.db-ip.com/free/dbip-city-lite-{yyyy}-{mm}.mmdb.gz | https://download.db-ip.com/free/dbip-city-lite-{yyyy}-{mm}.mmdb.gz | HTTPS approved download.db-ip.com host; validate every redirect; no user-supplied arbitrary host |
| AUDIT\_GEOIP\_DOWNLOAD\_TIMEOUT\_SECONDS | 300 | 300 | 300 | 300 | 300 | Integer30–1800; bounds the whole download; abort real I/O, not only a waiting promise<br>When AUDIT\_GEOIP\_REFRESH\_ENABLED=true, must be strictly less than JOB\_LEASE\_SECONDS; startup refuses otherwise. With the default 300 seconds, set JOB\_LEASE\_SECONDS to at least 600 in environments enabling refresh. The lease must still be renewed/fenced across download, validation and upload.<br>PO decision 2026-10-23 |
| AUDIT\_GEOIP\_MAX\_DOWNLOAD\_MB | 150 | 150 | 150 | 150 | 150 | Integer10–1024; enforce actual compressed byte count while streaming |
| AUDIT\_GEOIP\_MAX\_FILE\_MB | 300 | 300 | 300 | 300 | 300 | Integer50–1024; streamed decompression aborts immediately at the expanded-size cap |
| AUDIT\_GEOIP\_RELOAD\_INTERVAL\_HOURS | 24 | 24 | 24 | 24 | 24 | Integer1–168; bounded instance reload checks |
| AUDIT\_GEOIP\_STALE\_AFTER\_DAYS | 45 | 45 | 45 | 45 | 45 | Integer30–365; warning threshold, not expiry; keep usable stale reader |
| AUDIT\_IP\_HMAC\_KEY\_VERSION | v1 | v1 | v1 | v1 | v1 | Existing non-secret setting; new active-version validation ^\[A-Za-z0-9\]{1,20}$; no silent truncation/fallback/rotation |

Defaults above apply to all five environments; account URLs remain unset until verified. Sizes use MB=1,048,576 bytes consistently. Both enable switches default false. GEO\_CONTEXT/COUNTRY/REGION\_STATE/CITY gates remain authoritative; PRECISE\_COORDINATES stays false. Provider MMDB type/schema is a verified code fixture, not AUDIT\_GEOIP\_DATABASE\_TYPE\_PATTERN configuration. AUDIT\_GEOIP\_STALE\_AFTER\_DAYS is the approved name; do not introduce the earlier MAX\_AGE draft key.

Preflight actual active HMAC key-version strings in every environment before deploying the new length validation; v1 fits. Do not truncate values or replace cryptographic keys. Existing historical network hashes/envelopes and historical key lookup remain readable under their original format; the new85-character SESSION\_IP\_CHANGED field bound must not become a blanket rejection of older Audit documents.

No new secret. Conditional configuration errors follow shared startup validation. A correctly configured but unavailable Blob/dataset provider yields optional-geo warning/no reader, not loss of Audit ingestion. With both switchesfalse no Blob/download/reload work starts.

Validate conditional URL requirements, forbidden cloud local-file use, ranges, host/redirect checks, compressed/decompressed stream caps and active HMAC version bounds. Audit Utilities contains the job and operational runbook. [[3.4.11.1. Audit Module Utilities]]

## Shared Cosmos client configuration —

Client settings are owned by 3.3.1.1 Platform Non-Secret Config [[3.3.1.1. Platform Non-Secret Config]], not by Audit. The following aliases are retired, not fallback overrides. The documented startup contract refuses a nonblank value in an old name and identifies its replacement; do not silently ignore a configured old value. Verify current validation tests against the integration commit before describing the implementation as independently confirmed.

| Retired name | Canonical shared name |
| --- | --- |
| `AUDIT_COSMOS_PREFERRED_REGION` | `COSMOS_PREFERRED_REGION` |
| `AUDIT_COSMOS_REQUEST_TIMEOUT_SECONDS` | `COSMOS_REQUEST_TIMEOUT_SECONDS` |
| `AUDIT_COSMOS_MAX_RETRY_ATTEMPTS` | `COSMOS_MAX_RETRY_ATTEMPTS` |

Audit-specific database/container and query settings remain owned by Audit. No runtime or deployed environment setting is changed by this documentation.
