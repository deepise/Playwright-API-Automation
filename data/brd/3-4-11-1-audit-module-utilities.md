---
pageId: "89915401"
title: "3.4.11.1. Audit Module Utilities"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-23T05:28:28.172Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/89915401/3.4.11.1.+Audit+Module+Utilities"
parentId: "7208961"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.11. Audit & Compliance Service"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.11.1. Audit Module Utilities

|  |
| --- |

# 1\. Purpose

This page defines Audit-specific utilities, services, policy evaluators, persistence components, protection components, query components, archival components, and orchestration services.

These components encode Audit-specific behavior such as:

```text
Audit event ingestion

Audit document construction

Audit event validation

Idempotent persistence

Cosmos partition-key generation

Audit PII protection

Audit IP protection

Payload-size enforcement

Tenant-scoped Audit querying

Cross-tenant Audit querying

Sensitive-field projection

Full-IP access-window enforcement

Audit-of-Audit event generation

Archive path generation

Archive serialization

Archive integrity verification

Active-retention eligibility

Archive-retention eligibility

Archive lifecycle processing

Audit reconciliation
```

Generic technical capabilities remain under:

```text
3.4.1. Global Utilities
```

Audit consumes shared capabilities such as:

```text
generateUuid()

hmacSha256()

encryptAesGcm()

decryptAesGcm()

normalizeIpAddress()

maskEmail()

getUtcNow()

safeJsonSerialize()

SecretProvider

AuditEventContract

AuditContextBuilder

AuditPublisher

SensitiveDataRedactor
```

but owns Audit-specific persistence, protection, access, retention, and archive policy.

* * *

# 2\. Audit Module Utilities / Services

| Utility / Service | Purpose |
| --- | --- |
| `AuditService` | Main application-facing facade for Audit search, detail retrieval, and future export/archive retrieval capabilities |
| `AuditEventIngestionService` | Coordinates validation, protection, document construction, and idempotent persistence of published Audit events |
| `AuditEventValidator` | Validates incoming Audit events against the Audit contract and document requirements |
| `AuditDocumentFactory` | Converts the shared Audit event contract into the immutable `audit_events` Cosmos document |
| `AuditPartitionKeyBuilder` | Generates `<tenant-or-platform>\\\|<yyyyMM>` partition keys |
| `AuditIdempotencyService` | Prevents duplicate Audit documents when at-least-once publication retries occur |
| `AuditPiiProtectionService` | Protects Audit PII using encryption/masking rules |
| `AuditIpProtectionService` | Normalizes, encrypts, masks, and deterministically protects Audit IP addresses |
| `AuditChangeSanitizer` | Sanitizes/redacts values in `changes[]` before persistence |
| `AuditMetadataSanitizer` | Sanitizes module-specific `metadata` before persistence |
| `AuditPayloadSizeValidator` | Enforces Audit event, metadata, and changes payload-size limits |
| `AuditQueryService` | Coordinates tenant-scoped and privileged cross-tenant Audit searches |
| `AuditPartitionResolver` | Resolves which monthly Audit partitions are relevant for a bounded query period |
| `AuditAccessProjectionService` | Projects raw Audit documents according to tenant, role, PII, and investigation-window access policy |
| `AuditAccessProjectionService` | Projects Audit events according to the caller's scope, sensitive-data eligibility (decided through 3.5.2.I3) and the investigation-window policy |
| `AuditReadScopeResolver` | Resolves the caller's authorized lookup scope (tenant keys, platform-only or cross-tenant) before any query; uses `authorize()` for operations, `evaluate()` (I3) for eligibility; never imports Authorization internals |
| `AuditActiveRetentionPolicy` | The single inclusive read cutoff (now minus `AUDIT_ACTIVE_RETENTION_YEARS`), shared with retention eligibility so that "eligible for archive" means exactly "not visible" |
| `AuditEventPublicMapper` | Maps the stored/domain event to the published summary and detail DTOs |
| `AuditMetadataProjection` | Applies the closed, bounded metadata schema and the `failure.reasonCode` allow-list per `(sourceModule, eventType)` |
| `AuditQueryIndexReadiness` | Merges and verifies the query indexes and reports endpoint readiness as `/health` detail only |
| `AuditQueryDeadline` | One abort signal per request, shared by every query page, count, lookup chunk and SDK retry |
| `AuditFullIpAccessPolicyEvaluator` | Determines whether an authorized consumer may decrypt/view the full IP value |
| `AuditArchivePathBuilder` | Builds deterministic Azure Blob archive paths |
| `AuditArchiveSerializer` | Serializes Audit documents into the configured archival format |
| `AuditArchiveIntegrityService` | Generates/verifies archive checksums and archive manifest integrity |
| `AuditArchiveService` | Coordinates active Audit archival into Azure Blob |
| `AuditRetentionEligibilityEvaluator` | Determines whether active or archived Audit data is eligible for lifecycle processing |
| `AuditRetentionService` | Coordinates controlled deletion only after retention and archive requirements are satisfied |
| `AuditModuleAuditPublisher` | Publishes Audit-module-owned events such as Audit searches, detail views, exports, archival, and retention actions |
| `AuditReconciliationService` | Detects inconsistencies in Audit ingestion/archive/retention lifecycle and supports safe recovery |

* * *

# 3\. `AuditService`

`AuditService` should be the primary application-facing facade for Audit operations.

Conceptually:

```typescript
interface AuditService {
  search(
    request: AuditSearchRequest,
    principal: AuthenticatedPrincipal,
  ): Promise<PaginatedResult<AuditEventSummaryDto>>;

  getById(
    auditEventId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<AuditEventDetailDto>;

  requestExport?(
    request: AuditExportRequest,
    principal: AuthenticatedPrincipal,
  ): Promise<AuditExportRequestResult>;

  requestArchiveRetrieval?(
    request: AuditArchiveRetrievalRequest,
    principal: AuthenticatedPrincipal,
  ): Promise<AuditArchiveRetrievalResult>;
}
```

Phase 1 primarily requires:

```text
search()

getById()
```

Phase 2 may introduce:

```text
requestExport()

requestArchiveRetrieval()
```

The service should coordinate:

```text
Authorization

Tenant isolation

Date-range validation

Partition resolution

Cosmos querying

Sensitive-field projection

Audit-of-Audit publishing
```

Controllers should not query Cosmos directly.

* * *

# 4\. `AuditEventIngestionService`

Purpose:

```text
Persist one standardized published Audit event
as one immutable Cosmos document.
```

Conceptually:

```typescript
interface AuditEventIngestionService {
  ingest(
    event: AuditEventContract
  ): Promise<AuditIngestionResult>;
}
```

Processing flow:

```text
AuditEventContract
        ↓
AuditEventValidator
        ↓
AuditChangeSanitizer
        ↓
AuditMetadataSanitizer
        ↓
AuditPiiProtectionService
        ↓
AuditIpProtectionService
        ↓
AuditDocumentFactory
        ↓
AuditPayloadSizeValidator
        ↓
AuditIdempotencyService
        ↓
Cosmos Persistence
```

The ingestion service must not contain:

```text
Identity business rules

Authorization business rules

Notification business rules

Tenant business rules
```

Those semantics are determined by the publishing module before the Audit event reaches ingestion.

* * *

# 5\. Ingestion Reliability Boundary

Audit ingestion receives events through:

```text
Durable Asynchronous Publication
```

with:

```text
At-Least-Once Delivery
```

Therefore:

```text
Duplicate delivery
```

is expected and must be safe.

The ingestion service must not assume:

```text
One message
=
One delivery attempt
```

Instead:

```text
One event_id
=
At most one immutable Audit document
```

* * *

# 6\. `AuditEventValidator`

Purpose:

```text
Validate that a published Audit event contains
the mandatory structural and semantic fields
required for persistence.
```

Conceptually:

```typescript
validateAuditEvent(
  event: AuditEventContract
): AuditValidationResult
```

Validation should cover:

```text
event_id exists

event_category valid

event_type present

source_module present

result valid

actor context valid

occurred_at valid UTC timestamp

tenant scope consistent

resource context valid where supplied

correlation/request/session identifiers structurally valid

changes[] structurally valid

metadata structurally valid
```

The validator should not determine:

```text
Whether LOGIN_FAILED was the correct business event

Whether ROLE_ASSIGNED should have occurred

Whether a Notification should have been delivered
```

Those remain responsibilities of the producing module.

* * *

# 7\. Actor Validation

Examples:

For:

```text
actor_type = USER
```

normally require:

```text
actor_user_id
```

except events such as:

```text
failed unauthenticated login
```

where the platform may know that a human initiated the request but not know the actual user identity.

For:

```text
actor_type = SYSTEM
```

allow:

```text
actor_user_id = null
actor_service = null
```

For:

```text
actor_type = SERVICE
```

require a stable:

```text
actor_service
```

identifier.

* * *

# 8\. `AuditDocumentFactory`

Purpose:

```text
Construct the immutable Cosmos representation
from the validated/protected Audit event.
```

Conceptually:

```typescript
buildAuditDocument(
  event: ProtectedAuditEvent
): AuditEventDocument
```

Responsibilities include:

```text
id = event_id

schema_version

partition_key

event classification

actor structure

affected_user_id

tenant snapshot

resource

changes[]

request context

client context

network context

failure context

metadata

occurred_at

recorded_at
```

The factory should use:

```text
getUtcNow()
```

for:

```text
recorded_at
```

and preserve the source-provided:

```text
occurred_at
```

unchanged after validation.

* * *

# 9\. `recorded_at`

`recorded_at` represents:

```text
Successful Audit persistence time
```

It must not replace:

```text
occurred_at
```

Example:

```text
occurred_at
    = 10:00:00.100

recorded_at
    = 10:00:02.850
```

This difference can be used for:

```text
Audit publication lag monitoring
```

* * *

# 10\. `AuditPartitionKeyBuilder`

Purpose:

```text
Generate the immutable synthetic Cosmos partition key.
```

Rule:

```text
<tenant-or-platform>|<yyyyMM>
```

Conceptually:

```typescript
buildAuditPartitionKey(
  tenantId: string | null,
  occurredAt: Date
): string
```

Examples:

```text
tenant-123 + September 2026
        ↓
tenant-123|202609
```

Platform event:

```text
null + September 2026
        ↓
platform|202609
```

The month must come from:

```text
occurred_at
```

not:

```text
recorded_at
```

* * *

# 11\. Partition Key Requirements

`AuditPartitionKeyBuilder` must:

```text
Use UTC

Use yyyyMM

Use AUDIT_PARTITION_PLATFORM_SCOPE

Reject invalid occurred_at values

Produce deterministic output
```

Do not construct partition keys manually throughout the module.

Correct:

```text
AuditPartitionKeyBuilder
```

Incorrect:

```text
`${tenantId}|${year}${month}`
```

scattered across repositories/services/jobs.

* * *

# 12\. `AuditIdempotencyService`

Purpose:

```text
Prevent duplicate immutable Audit documents
during publication retry/replay.
```

The governing identity is:

```text
event_id
```

and:

```text
Cosmos id = event_id
```

Conceptually:

```typescript
persistIdempotently(
  document: AuditEventDocument
): Promise<AuditPersistenceResult>
```

Expected outcomes:

```text
CREATED

ALREADY_EXISTS
```

`ALREADY_EXISTS` for the same immutable event should generally be treated as:

```text
Successful idempotent replay
```

rather than:

```text
Business failure
```

* * *

# 13\. Duplicate Conflict Safety

If an existing document has:

```text
same id
+
same partition_key
```

the retry should not create another document.

If the same:

```text
event_id
```

is presented with inconsistent immutable content, the platform should:

```text
Reject

Log Security/Operational Error

Raise Reconciliation Alert
```

rather than overwrite the existing event.

Audit persistence must never perform:

```text
upsert that mutates historical content
```

as normal idempotency behavior.

* * *

# 14\. `AuditPiiProtectionService`

Purpose:

```text
Apply Audit-specific PII encryption/masking policy
before persistence.
```

Current protected fields include:

```text
Actor Email

Full IP Address

Client Device Identifier
```

Display name is stored as:

```text
Masked Snapshot
```

The component should reuse shared:

```text
encryptAesGcm()

decryptAesGcm()

maskEmail()

SecretProvider
```

rather than implementing cryptography itself.

* * *

# 15\. Email Protection

Conceptually:

```text
email
    ↓
normalize where applicable
    ↓
encryptAesGcm()
        → email_encrypted

+
maskEmail()
        → email_masked
```

Audit stores:

```text
email_encrypted

email_masked
```

It must not store:

```text
email_plaintext
```

as a separate Audit property.

* * *

# 16\. Display Name Protection

Audit stores:

```text
display_name_masked
```

plus:

```text
actor_user_id
```

It should not store an encrypted full display name under the current requirements.

The masking policy should be stable and testable.

Example conceptually:

```text
Hardik Patel
        ↓
H***** P****
```

The exact masking behavior should remain centralized within the Audit protection component or an already-approved shared masking primitive if one exists.

* * *

# 17\. Client Device Protection

For:

```text
client_device_id
```

Audit should store:

```text
client_device_id_encrypted
```

using:

```text
AUDIT_PII_ENCRYPTION_KEY
```

and:

```text
AUDIT_PII_ENCRYPTION_KEY_VERSION
```

through the existing platform encryption utility.

The Audit module does not own:

```text
Device registration

Device revocation

Device trust
```

Those remain Identity responsibilities.

* * *

# 18\. Cryptographic Key Versioning

`AuditPiiProtectionService` must associate protected values with the appropriate active:

```text
AUDIT_PII_ENCRYPTION_KEY_VERSION
```

Historical values remain immutable.

Conceptually:

```text
Audit Event 2026
    → key version v1

Audit Event 2028
    → key version v2
```

Do not:

```text
rewrite 2026 Audit documents
```

solely because:

```text
v2
```

becomes active.

* * *

# 19\. `AuditIpProtectionService`

Purpose:

```text
Create all approved protected IP representations.
```

Conceptually:

```typescript
protectIpAddress(
  ipAddress: string
): Promise<ProtectedAuditIp>
```

Result conceptually:

```text
ip_address_encrypted

ip_address_masked

ip_address_hash

ip_hmac_key_version
```

Processing:

```text
Raw Server-Observed IP
        ↓
normalizeIpAddress()
        ↓
Normalized IP
        ├── encryptAesGcm()
        │       ↓
        │   encrypted IP
        │
        ├── Audit IP masking
        │       ↓
        │   masked IP
        │
        └── hmacSha256()
                ↓
            deterministic protected value
```

* * *

# 20\. IP Normalization Before Protection

All three IP representations must derive from the same:

```text
Normalized IP
```

Otherwise semantically equivalent values may generate inconsistent HMAC values.

Use the existing shared:

```text
normalizeIpAddress()
```

before:

```text
Encryption

Masking

HMAC
```

* * *

# 21\. IP Masking

Audit-specific masking should produce the approved long-term display form.

IPv4 example:

```text
203.0.113.47
        ↓
203.0.113.xxx
```

IPv6 should follow one stable documented masking policy.

Do not mask differently across:

```text
Query API

Export

Audit UI

Archive retrieval
```

* * *

# 22\. Deterministic IP Protection

For long-term IP correlation:

```text
Normalized IP
        ↓
hmacSha256(
    AUDIT_IP_HMAC_KEY,
    normalizedIp
)
```

Do not use:

```text
sha256(ip)
```

alone.

The key version should be tracked through:

```text
AUDIT_IP_HMAC_KEY_VERSION
```

* * *

# 23\. `AuditChangeSanitizer`

Purpose:

```text
Protect and validate changes[] before Audit persistence.
```

Conceptually:

```typescript
sanitizeChanges(
  changes: AuditChange[]
): AuditChange[]
```

It should:

```text
Reject prohibited fields

Remove prohibited secret values

Preserve non-sensitive changed values

Preserve before/after semantics
```

* * *

# 24\. Prohibited Change Values

Never persist:

```text
password

password_hash

password history hashes

OTP

access token

refresh token

reset token

invitation token

push token

private key

API secret

connection string

provider credential
```

Example prohibited:

```json
{
  "field": "password_hash",
  "before": "...",
  "after": "..."
}
```

Prefer semantic alternatives such as:

```json
{
  "field": "credential_version",
  "before": 4,
  "after": 5
}
```

* * *

# 25\. `AuditMetadataSanitizer`

Purpose:

```text
Protect module-specific metadata from
becoming an uncontrolled payload dump.
```

Conceptually:

```typescript
sanitizeMetadata(
  metadata: Record<string, unknown>
): Record<string, unknown>
```

It should reuse shared:

```text
SensitiveDataRedactor

safeJsonSerialize()
```

where applicable.

Audit metadata may contain:

```text
Role code

Scope type

Authentication method

Failure reason

Archive period

Result count
```

but must not contain:

```text
Complete request DTO

Complete response DTO

Database entity dump

Provider response dump

Raw tokens/secrets
```

* * *

# 26\. `AuditPayloadSizeValidator`

Purpose:

```text
Enforce Audit payload-size policy
before Cosmos persistence.
```

Configured limits:

```text
AUDIT_MAX_EVENT_SIZE_KB = 64

AUDIT_MAX_METADATA_SIZE_KB = 16

AUDIT_MAX_CHANGES_SIZE_KB = 32
```

Conceptually:

```typescript
validatePayloadSize(
  document: AuditEventDocument
): AuditPayloadValidationResult
```

It must validate:

```text
Serialized full document size

Serialized metadata size

Serialized changes[] size
```

using the same serialization semantics used for actual persistence as closely as practical.

* * *

# 27\. Oversized Audit Events

Do not silently truncate:

```text
event identity

actor

tenant

resource

result

timestamps

critical changed fields
```

If optional metadata causes the event to exceed limits:

```text
Reject / reduce optional metadata before publication
```

according to the publishing contract.

If a required Audit event cannot satisfy the defined storage contract:

```text
Ingestion Failure
        ↓
Retry where appropriate
        ↓
DLQ
        ↓
Operational Alert
```

Do not:

```text
Store partial misleading Audit history
```

silently.

* * *

# 28\. `AuditQueryService`

Purpose:

```text
Execute authorized bounded Audit searches.
```

Conceptually:

```typescript
interface AuditQueryService {
  searchTenant(
    tenantId: string,
    query: AuditSearchCriteria,
  ): Promise<PaginatedAuditResult>;

  searchAcrossTenants(
    query: AuditSearchCriteria,
  ): Promise<PaginatedAuditResult>;

  // Reads until two distinct documents (by partition key and id) are found or every chunk is
  // exhausted; throws AuditIntegrityError when two or more distinct documents share the id.
  findVisibleById(
    auditEventId: string,
    scope: AuditReadScope,
    cutoff: Date,
    deadline: AbortSignal,
  ): Promise<AuditEvent | undefined>;
}
```

The cross-tenant method must remain explicit.

Do not implement one generic:

```text
search(query)
```

that silently becomes cross-tenant when:

```text
tenantId = null
```

* * *

# 29\. Tenant-Scoped Search

For Bank users:

```text
Authenticated Tenant Context
        ↓
AuditQueryService
        ↓
Tenant-Specific Partition Resolution
        ↓
Cosmos Query
```

The tenant must come from:

```text
Authorized Principal / Tenant Context
```

not merely from a frontend-provided query parameter.

* * *

# 30\. Cross-Tenant Search

Cross-tenant Audit search is privileged.

Correct:

```text
Explicit Super Admin Permission
        ↓
searchAcrossTenants()
```

Cross-tenant searches must still require:

```text
Bounded time range
```

and should themselves generate:

```text
AUDIT_SEARCH_PERFORMED
```

* * *

# 31\. `AuditPartitionResolver`

Purpose:

```text
Determine the set of monthly partition buckets
that overlap a requested Audit time range.
```

Example:

```text
Tenant:
tenant-123

From:
2026-07-15

To:
2026-09-10
```

Result:

```text
tenant-123|202607

tenant-123|202608

tenant-123|202609
```

For platform scope:

```text
platform|202607

platform|202608

platform|202609
```

This component understands Audit partitioning and therefore belongs in Audit rather than Shared.

* * *

# 32\. Query Range Validation

The resolver/query service should enforce:

```text
AUDIT_QUERY_REQUIRE_DATE_RANGE

AUDIT_QUERY_MAX_RANGE_DAYS
```

Initial maximum:

```text
365 days
```

Normal Audit APIs should not allow:

```text
unbounded 5-year cross-partition query
```

Future exports may use separate asynchronous processing for larger ranges.

* * *

# 33\. `AuditAccessProjectionService`

Purpose:

```text
Convert raw internal Audit documents into
viewer-authorized Audit representations.
```

Conceptually:

```typescript
projectForViewer(
  document: AuditEventDocument,
  accessContext: AuditAccessContext
): Promise<AuditEventView>
```

This is where Audit enforces:

```text
Tenant access

PII visibility

Full-email visibility

Full-IP visibility

Masked projection for viewers not eligible for disclosure

Sensitive field projection
```

Raw Cosmos documents must not be returned directly from controllers.

* * *

# 34\. Email Projection

Example:

Privileged Super Admin:

```text
Authorized for full email
        ↓
decrypt email_encrypted
        ↓
full email returned
```

Support / lower-privileged viewer:

```text
email_masked
```

Do not:

```text
Decrypt first for every user
then mask afterward
```

when the stored masked representation already satisfies the access policy.

A decryption failure for a field selected for an authorized disclosure returns 503/7008 with a high-severity alert. The value is never shown masked as if complete, and ciphertext is never returned.

* * *

# 35\. `AuditFullIpAccessPolicyEvaluator`

Purpose:

```text
Determine whether full IP decryption is allowed
for a specific Audit event and viewer.
```

Inputs may include:

```text
Viewer permissions

Viewer role/context

occurred_at

Current UTC time

AUDIT_FULL_IP_ACCESS_DAYS
```

Conceptually:

```typescript
canRevealFullIp(
  event: AuditEventDocument,
  accessContext: AuditAccessContext
): boolean
```

Initial access window:

```text
90 days
```

* * *

# 36\. Full IP Access Rule

Conceptually:

```text
Viewer has approved privileged permission?
        ↓ NO
Masked Only

        ↓ YES

Event within full-IP investigation window?
        ↓ NO
Masked + Hash Only

        ↓ YES
Full IP may be decrypted/displayed
```

The evaluator must never mutate the Audit document.

After 90 days:

```text
encrypted full IP remains immutable in storage
```

but:

```text
normal application projection does not reveal it.
```

* * *

# 37\. `AuditModuleAuditPublisher`

Purpose:

```text
Publish Audit-module-owned Audit events
through the same shared Audit infrastructure
used by other modules.
```

Examples:

```text
AUDIT_SEARCH_PERFORMED

AUDIT_EVENT_VIEWED

AUDIT_EXPORT_REQUESTED

AUDIT_EXPORT_COMPLETED

AUDIT_EXPORT_FAILED

ARCHIVE_RETRIEVAL_REQUESTED

ARCHIVE_RETRIEVAL_COMPLETED

ARCHIVE_RETRIEVAL_FAILED

AUDIT_ARCHIVAL_COMPLETED

AUDIT_ACTIVE_RETENTION_DELETION_COMPLETED

AUDIT_ARCHIVE_RETENTION_DELETION_COMPLETED
```

Conceptually:

```text
Audit Module
        ↓
AuditModuleAuditPublisher
        ↓
Shared AuditPublisher
        ↓
Durable Audit Publication
```

* * *

# 38\. Avoid Audit Recursion

Audit-of-Audit behavior must remain controlled.

Example:

```text
User performs Audit Search
        ↓
1 AUDIT_SEARCH_PERFORMED
```

Do not create:

```text
one Audit event
for every Audit record returned.
```

Likewise, internal ingestion of:

```text
AUDIT_SEARCH_PERFORMED
```

must not itself generate another:

```text
AUDIT_SEARCH_PERFORMED
```

event.

Audit persistence is not an auditable user read action.

The audited action is:

```text
the user's sensitive Audit access
```

not:

```text
the internal storage operation
```

* * *

# 39\. `AuditArchivePathBuilder`

Purpose:

```text
Build deterministic long-term archive paths.
```

Archive rule:

```text
audit/
    <year>/
        <month>/
            <tenant-or-platform>/
```

Conceptually:

```typescript
buildArchivePath(
  scope: string,
  year: number,
  month: number,
  fileName: string,
): string
```

Example:

```text
audit/2021/09/tenant-123/audit-events-001.jsonl.gz
```

Platform:

```text
audit/2021/09/platform/audit-events-001.jsonl.gz
```

* * *

# 40\. Archive Path Safety

Archive paths must use:

```text
Validated technical identifiers
```

and must not directly incorporate uncontrolled:

```text
Tenant Name

User Input

Email

Display Name
```

The path should remain stable even when:

```text
Tenant Name Changes
```

Therefore use:

```text
tenant ID
```

or:

```text
platform
```

not display names.

* * *

# 41\. `AuditArchiveSerializer`

Purpose:

```text
Serialize immutable Audit documents into
the configured archive representation.
```

Initial format:

```text
JSONL
```

Compression:

```text
GZIP
```

Conceptually:

```typescript
serialize(
  documents: AuditEventDocument[]
): AsyncIterable<Buffer>;
```

or equivalent streaming implementation.

Avoid constructing very large archive batches entirely in memory.

* * *

# 42\. Archive Serialization Requirements

Serializer must preserve:

```text
Complete immutable Audit document

Schema version

Event identity

Partition context

Protected PII representation

Original timestamps
```

Archival must not:

```text
Change event semantics

Decrypt protected values

Remove required fields

Rewrite event IDs
```

The archived event should remain logically equivalent to the active Audit document.

* * *

# 43\. `AuditArchiveIntegrityService`

Purpose:

```text
Verify that archival completed correctly
before Cosmos deletion is permitted.
```

Possible responsibilities:

```text
Record count

File checksum

Manifest generation

Archive file existence verification

Archive period/scope verification
```

Conceptually:

```typescript
verifyArchive(
  manifest: AuditArchiveManifest
): Promise<AuditArchiveVerificationResult>
```

Only:

```text
Verified Archive
```

may become eligible for active-store deletion.

* * *

# 44\. Archive Manifest

The archive manifest may contain:

```text
Archive period

Tenant/platform scope

Record count

File references

Checksums

Started timestamp

Completed timestamp

Schema/version information
```

It must not contain:

```text
Encryption keys

Storage credentials

SAS secrets

Decrypted PII
```

Whether the manifest is stored as Blob metadata or a dedicated archive artifact is an implementation concern.

It does not require another Cosmos Audit domain entity.

* * *

# 45\. `AuditArchiveService`

Purpose:

```text
Coordinate controlled active-to-archive processing.
```

Conceptually:

```text
Find Archive-Eligible Period/Batch
        ↓
Read Immutable Audit Events
        ↓
Serialize
        ↓
Compress
        ↓
Write Azure Blob
        ↓
Generate / Verify Integrity
        ↓
Mark Batch Process Successful
```

The service does not itself schedule execution.

Scheduling belongs to:

```text
Audit Background Jobs / Cron
```

* * *

# 46\. Archive Service Must Be Restartable

If archival stops halfway:

```text
Do not delete partially archived Cosmos data.
```

Correct behavior:

```text
Resume / Re-run Safely
        ↓
Verify Complete Archive
        ↓
Only Then Permit Deletion
```

The archive operation should therefore be:

```text
Idempotent

Batch-Oriented

Restartable
```

* * *

# 47\. `AuditRetentionEligibilityEvaluator`

Purpose:

```text
Determine whether Audit data is eligible for
active archival/deletion or archive deletion.
```

Inputs include:

```text
occurred_at

AUDIT_ACTIVE_RETENTION_YEARS

AUDIT_ARCHIVE_RETENTION_YEARS

Archive verification status
```

Conceptually:

```typescript
isEligibleForActiveArchive(...)
```

```typescript
isEligibleForActiveDeletion(...)
```

```typescript
isEligibleForArchiveDeletion(...)
```

* * *

# 48\. Active Retention Rule

Initial policy:

```text
5 Years Active
```

After the active-retention boundary:

```text
Eligible for archive
```

not automatically:

```text
Eligible for immediate delete
```

Deletion requires:

```text
Archive Success
+
Archive Verification
```

* * *

# 49\. Archive Retention Rule

Initial archive retention:

```text
2 Additional Years
```

Conceptually:

```text
Event Occurred
        ↓
5 Years Cosmos
        ↓
2 Years Blob Archive
        ↓
Eligible for Permanent Deletion
```

All periods come from runtime configuration.

* * *

# 50\. `AuditRetentionService`

Purpose:

```text
Coordinate controlled retention-based deletion.
```

The service should expose operations used by background jobs such as:

```text
deleteVerifiedArchivedBatch()

deleteExpiredArchiveBatch()
```

It must enforce:

```text
Archive-before-delete
```

for active Cosmos data.

Never provide a generic:

```text
deleteAuditEvent(eventId)
```

business capability.

* * *

# 51\. Active Delete Safety

Before deleting active Cosmos events, verify:

```text
Retention age reached

Archive required

Archive exists

Archive verification succeeded

Expected record count matches

Deletion scope/batch is exact
```

Failure of any check:

```text
Do Not Delete
```

* * *

# 52\. Archive Delete Safety

Before deleting archived data:

```text
Archive retention age reached

Archive artifact identified

Authorized lifecycle job

No current retrieval process depends on it
```

Then permanent deletion may proceed according to configured policy.

There is no user-facing manual hard-delete operation.

* * *

# 53\. `AuditReconciliationService`

Purpose:

```text
Detect inconsistent Audit lifecycle state
without mutating immutable Audit event content.
```

Examples:

```text
Outbox event repeatedly fails to persist

Archive file exists but manifest verification failed

Archived record count differs from source batch count

Archive verified but Cosmos deletion never completed

Retention deletion attempted without verified archive

Duplicate event replay has conflicting payload

Archive artifact unexpectedly missing
```

The service should:

```text
Detect

Log

Metric

Alert

Queue deterministic recovery where safe
```

* * *

# 54\. Reconciliation Must Not Rewrite Audit Events

Audit reconciliation may repair:

```text
Operational processing state

Archive workflow state

Queue/replay state
```

but must not modify:

```text
Historical Audit Event Content
```

If an immutable event appears semantically incorrect:

```text
Do not silently repair it.
```

Future corrective-event semantics may be introduced if required by compliance policy.

* * *

# 55\. Cosmos Persistence Boundary

Audit module should own a repository abstraction such as:

```text
AuditEventRepository
```

Conceptually:

```typescript
interface AuditEventRepository {
  create(
    document: AuditEventDocument
  ): Promise<CreateAuditEventResult>;

  findById(
    partitionKey: string,
    eventId: string
  ): Promise<AuditEventDocument | null>;

  searchTenant(
    request: TenantAuditSearchRequest
  ): Promise<PaginatedAuditDocuments>;

  searchAcrossTenants(
    request: CrossTenantAuditSearchRequest
  ): Promise<PaginatedAuditDocuments>;

  deleteArchivedBatch(
    request: VerifiedArchiveDeletionRequest
  ): Promise<DeletionResult>;
}
```

```typescript
// Ingestion idempotency keeps using findById(partitionKey, eventId).

  findByIdInPartitions(
    eventId: string,
    partitionKeys: string[],   // deduplicated, at most 128 per query
    predicate: AuditScopePredicate,
    signal: AbortSignal,
  ): Promise<AuditEventDocument[]>;   // TOP 2; iterator read to two distinct documents or exhaustion

  findByIdAcrossPartitions(
    eventId: string,
    cutoff: Date,
    signal: AbortSignal,
  ): Promise<AuditEventDocument[]>;   // TOP 2; iterator read to two distinct documents or exhaustion
```

The repository owns:

```text
Cosmos SDK interaction

Query construction

Partition-aware data access
```

It does not own:

```text
Viewer authorization

PII projection

Full-IP policy

Retention policy
```

* * *

# 56\. No Update Repository Operation

Do not expose normal repository methods such as:

```text
update()

patch()

replace()
```

for Audit events.

This makes immutability explicit at the application/repository boundary.

Controlled retention requires:

```text
delete
```

but only through lifecycle-specific operations.

* * *

# 57\. Blob Archive Boundary

Audit should use an archive-storage abstraction such as:

```text
AuditArchiveStore
```

Conceptually:

```typescript
interface AuditArchiveStore {
  write(
    path: string,
    stream: AsyncIterable<Buffer>,
    metadata: ArchiveMetadata,
  ): Promise<ArchiveWriteResult>;

  exists(
    path: string
  ): Promise<boolean>;

  read?(
    path: string
  ): Promise<ArchiveReadResult>;

  delete(
    path: string
  ): Promise<void>;
}
```

Implementation:

```text
AzureBlobAuditArchiveStore
```

Audit business logic should not scatter Azure Blob SDK calls throughout services.

* * *

# 58\. Managed Identity Boundary

Cosmos and Blob access should use:

```text
Managed Identity
```

in Azure environments wherever supported.

The module should consume credentials/authentication through infrastructure adapters.

Audit domain/application services must not handle:

```text
Storage Account Keys

Cosmos Master Keys

Credential-Bearing Connection Strings
```

directly.

* * *

# 59\. Audit and Authorization Boundary

Authorization owns:

```text
Who may:

Search tenant Audit

Search across tenants

View Audit detail

View encrypted PII

View full IP during investigation window

Request export

Request archive retrieval
```

Audit owns:

```text
How authorized access is projected and executed.
```

Audit must not implement role-name checks such as:

```text
if role === SUPER_ADMIN
```

throughout services.

Instead consume normalized Authorization decisions/permissions.

* * *

# 60\. Audit and Identity Boundary

Identity owns:

```text
Users

Sessions

Devices

Authentication

User lifecycle
```

Audit may snapshot:

```text
actor_user_id

session_id

masked display name

encrypted/masked email

encrypted client device ID
```

but must not query Identity tables merely to reconstruct historical Audit display values.

Historical Audit context should remain self-contained where required.

* * *

# 61\. Audit and Tenant Management Boundary

Tenant Management owns:

```text
Tenant

Region

Branch

Organizational hierarchy
```

Audit may snapshot:

```text
tenant_id

tenant_name

region_id

region_name

branch_id

branch_name
```

at event time.

Do not depend on future live Tenant data to make historical Audit records readable.

* * *

# 62\. Audit and Notification Boundary

Notifications may eventually deliver:

```text
Archive retrieval ready

Audit export ready
```

communications.

Audit owns:

```text
Export/retrieval lifecycle
```

Notifications owns:

```text
Message delivery
```

Audit should call:

```text
NotificationService
```

rather than send email directly.

* * *

# 63\. Audit and Global Utilities Boundary

Shared owns:

```text
UUID generation

AES-GCM primitive

HMAC-SHA-256 primitive

SecretProvider

UTC time

IP normalization

Email masking

Request context

Correlation

Safe serialization

SensitiveDataRedactor

AuditEventContract

AuditContextBuilder

AuditPublisher
```

Audit owns:

```text
Audit partitioning

Audit PII policy

Audit IP policy

Audit payload limits

Audit search policy

Audit sensitive-field projection

Audit archive layout

Audit retention policy

Audit persistence

Audit reconciliation
```

* * *

# 64\. No New Shared Utilities Required

The current Audit requirements do not require changes to:

```text
3.4.1. Global Utilities
```

Audit should consume existing shared capabilities rather than introduce new generic abstractions solely for itself.

If another module later needs an identical low-level capability, extraction can be reconsidered then.

* * *

# 65\. Recommended Audit Structure

```text
src/modules/audit/
│
├── constants/
│
├── config/
│
├── api/
│
├── domain/
│   ├── audit-event.document.ts
│   ├── audit-change.ts
│   └── audit-access-context.ts
│
├── repositories/
│   └── audit-event.repository.interface.ts
│
├── services/
│   ├── audit.service.ts
│   ├── audit-event-ingestion.service.ts
│   ├── audit-query.service.ts
│   ├── audit-archive.service.ts
│   └── audit-retention.service.ts
│
├── validation/
│   ├── audit-event.validator.ts
│   └── audit-payload-size.validator.ts
│
├── factories/
│   └── audit-document.factory.ts
│
├── partitioning/
│   ├── audit-partition-key.builder.ts
│   └── audit-partition.resolver.ts
│
├── protection/
│   ├── audit-pii-protection.service.ts
│   ├── audit-ip-protection.service.ts
│   ├── audit-change.sanitizer.ts
│   └── audit-metadata.sanitizer.ts
│
├── access/
│   ├── audit-access-projection.service.ts
│   └── audit-full-ip-access-policy.evaluator.ts
│
├── idempotency/
│   └── audit-idempotency.service.ts
│
├── archive/
│   ├── audit-archive-path.builder.ts
│   ├── audit-archive.serializer.ts
│   ├── audit-archive-integrity.service.ts
│   ├── audit-archive-store.interface.ts
│   └── azure-blob-audit-archive.store.ts
│
├── retention/
│   └── audit-retention-eligibility.evaluator.ts
│
├── audit/
│   └── audit-module-audit.publisher.ts
│
└── reconciliation/
    └── audit-reconciliation.service.ts
```

Exact placement may be adapted to the final modular-monolith folder convention.

Avoid creating:

```text
audit-utils.ts

helpers.ts

common.ts
```

containing unrelated Audit behavior.

Prefer focused components with explicit responsibilities.

* * *

# 66\. Audit vs Shared Decision Rule

Use this rule whenever a new capability is introduced:

```text
Does the component know anything about:

audit_events

Audit partition keys

Audit retention

Audit archives

Audit PII policy

Audit IP investigation windows

Audit queries

Audit access projection

Audit idempotency

Audit document schema

Audit archive verification

        YES
         ↓
Audit Module
```

Otherwise ask:

```text
Can Identity, Authorization,
Notification, Tenant Management,
Data Ingestion, Export, and other
modules use it without knowing
anything about Audit semantics?

        YES
         ↓
Global / Shared
```

* * *

# 67\. Developer Guidelines

## Keep Audit Policy Inside Audit

Do not move:

```text
Partition policy

Retention policy

Archive layout

PII projection

Full-IP access window

Audit payload limits
```

into Shared.

* * *

## Do Not Let Business Modules Write Cosmos Audit Documents

Business modules publish:

```text
AuditEventContract
```

through:

```text
AuditPublisher
```

They must not import:

```text
AuditEventRepository

Cosmos SDK

AuditArchiveStore
```

* * *

## Protect Before Persisting

Sensitive values must be:

```text
Encrypted

Masked

Redacted

Sanitized
```

before final Cosmos persistence.

Do not persist plaintext and plan to clean it later.

* * *

## Never Fall Back to Plaintext

If encryption/HMAC key resolution fails:

```text
Audit ingestion fails safely
```

It must never switch to plaintext storage.

* * *

## Preserve Immutability

Do not:

```text
update

patch

replace
```

existing Audit documents.

* * *

## Retry With the Same Event Identity

A retry must preserve:

```text
event_id

partition_key
```

Do not generate another ID.

* * *

## Keep Search Time-Bounded

All normal Audit searches must include a bounded period.

* * *

## Separate Tenant and Cross-Tenant Repository Paths

Do not let:

The same rule holds at the API boundary. When neither `tenantId` nor `tenantScope` is supplied, the caller's normal, non-escalated scope applies: the trusted active tenant when current grants authorize `AUDIT.READ` for it; otherwise platform-level events when current grants authorize platform-level `AUDIT.READ`. An active-tenant selector alone proves no authority, and unavailable authorization or tenant dependencies return 503/2020 (503/1073 for Identity session validation) instead of falling back to platform scope. `searchAcrossTenants()` is reached only through an explicit `tenantScope=ALL` request, authorized with `AUDIT.CROSS_TENANT.READ` and fresh MFA through 3.5.2.I1 (3.5.10.1 §25).

```text
tenantId = null
```

implicitly mean:

```text
query all tenants
```

* * *

## Never Return Raw Cosmos Documents Directly

Always apply:

```text
Authorization

Tenant isolation

Sensitive-field projection

Investigation-window policy
```

before generating API responses.

* * *

## Do Not Use Audit Metadata as a Dump

Metadata must remain:

```text
Purposeful

Small

Structured

Sanitized
```

* * *

## Archive Before Delete

Never delete active Audit data before archive verification succeeds.

* * *

## Avoid One Audit Event Per Search Result

Audit:

```text
the sensitive search action
```

not:

```text
every row returned by that search.
```

* * *

## Test Failure and Replay Paths

Audit reliability tests should cover:

```text
Duplicate event delivery

Cosmos transient failure

DLQ/replay

Conflicting duplicate event

Encryption failure

HMAC failure

Oversized metadata

Oversized changes

Invalid actor context

Tenant query isolation

Cross-tenant authorization

Expired full-IP access window

Archive write failure

Archive checksum mismatch

Partial archive completion

Retention deletion without archive verification
```

* * *

# 68\. Summary

```text
Audit Module
------------

Audit facade

Audit ingestion orchestration

Audit event validation

Immutable document construction

Partition-key generation

Partition resolution

Idempotent persistence

PII encryption/masking

IP encryption/masking/HMAC

Change sanitization

Metadata sanitization

Payload-size validation

Tenant Audit querying

Cross-tenant Audit querying

Sensitive-field projection

Full-IP access policy

Audit-of-Audit publishing

Archive path generation

Archive serialization

Archive integrity verification

Active-to-archive orchestration

Retention eligibility

Controlled retention deletion

Cosmos persistence boundary

Blob archive abstraction

Audit reconciliation
```

The governing principle is:

> **Business modules own what happened and why it is auditable. Shared infrastructure owns generic cryptography, request context, and Audit publication. The Audit module owns immutable persistence, protection, querying, tenant isolation, sensitive-field projection, partitioning, retention, archival, and Audit-access lifecycle.**

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

### Shared context and handoff

2.1 Population. A request-scoped context (AsyncLocalStorage) is created once per HTTP request: `requestId` is server-generated per request; inbound `X-Request-Id` is ignored.

- requestId; correlationId and traceId under their existing validation and trust rules (correlation id: valid inbound UUID or generated; traceId: the active OpenTelemetry trace);

- ipAddress: the server-observed client IP under the existing trusted-proxy rule;

- userAgent: the raw User-Agent header, client-supplied and untrusted (parsed only for display: browser, OS, device type);

- actorUserId, sessionId, deviceId (server device UUID): only from the principal validated by the access-token guard, and only when one exists. Unauthenticated requests carry none of them. Background jobs, relays and seeders have no request context; no values are fabricated. X-Session-Id, X-Device-Id, X-Client-\* and X-Geo-\* headers are not authoritative evidence and are never copied into Audit.

2.2 Snapshot at publish. The shared AuditPublisher copies the approved non-actor request-context fields into the event contract before the event is written to the SQL audit outbox in the producer's transaction. The outbox payload is the durable snapshot; the relay and ingestion use only the persisted snapshot, never their own AsyncLocalStorage.

2.3 Trusted-context rules. The producer explicitly determines the event actor; the publisher never fills an omitted actor from request context. An event whose producer names no actor records `SYSTEM`. Automatic sessionId/deviceId stamping requires the producer-named user actor to equal the validated signed-in principal. A different actor or SYSTEM never inherits that principal’s session/device context. Unauthenticated login and MFA-verify paths carry neither; SESSION\_CREATED and LOGIN\_\* events published on those paths therefore have `request_context.device_id=null` (and no automatic sessionId). This does not change an event’s registered resource type: the session/device relationship remains in the existing Identity event resources and device linkage; USER\_DEVICE is the existing device-resource identifier. Refresh retains its reviewed explicit trusted session/device context, validated inside the refresh transaction for the same producer-named user; this is not an unauthenticated-context fallback.

- Authenticated identity (actorUserId, sessionId, deviceId) and server-observed network context (ipAddress) come only from the validated principal, the server-observed request, or explicit trusted producer context (2.3, 3.3.2). Request DTOs, query parameters and arbitrary headers can never override them.

- A producer may intentionally supply or override request-context fields only through the trusted producer API (for example a delegated or system event naming its actual actor, or a refresh supplying session evidence without an access-token principal); such overrides are explicit in code and reviewed per producer. They never infer a missing actor or associate another actor with the current principal’s session/device; refresh evidence is validated for the same named actor.

- userAgent remains untrusted descriptive data in every case.

2.4 Audit document. request\_context.device\_id is added (server device UUID). It is a linkable account/session identifier, kept distinct from client\_device\_id\_encrypted (the client-supplied installation id), and disclosed only through the existing scoped Audit read rules. request\_context.trace\_id is now filled. IP protection is unchanged: encrypted full value, masked form, keyed HMAC with key version; full IP visible 90 days to AUDIT.SENSITIVE\_DATA.READ with fresh MFA; retention 5 years active + 2 years archive (3.4.11.1 §19–22, §35–36).

### IP protection and transition mapping

3.6 Content. Network context = the new IP, protected as in 2.4, with geography per section 4; request context per section 2. Event-specific metadata, with explicit publish-time validation and read-side registration for this event only (generic metadata rules are not loosened):

- previousIpMasked: string, 1–45 characters; the masked form of the previous IP. Visible to any reader allowed to read the event.

- previousIpHash: string, "<keyVersion>:<64 lower-case hex>", maximum 85 characters (key version 1–20 alphanumeric characters; AUDIT\_IP\_HMAC\_KEY\_VERSION is constrained to that length). It is privileged: projected only under the same disclosure policy as network.ipHash (AUDIT.SENSITIVE\_DATA.READ with fresh MFA, decided through 3.5.2.I3), and returning it counts as a sensitive reveal in the reader's own AUDIT\_EVENT\_VIEWED access event. Registering the key in the metadata allow-list does not expose it to ordinary readers: publish-time validation, read-side registration and privileged field projection are three separate controls.

- firstSeenAt: ISO-8601 UTC; the server's transition-observation time, not proof that this IP was never seen before. The previous full IP is not duplicated. Earlier events may help reconstruct a session's network history, but full-IP recovery depends on retention, disclosure policy and event availability and is not guaranteed.

| Metadata key | New-event publish validation | Read projection |
| --- | --- | --- |
| previousIpMasked | Required; string1–45; existing Audit masker output | Permitted scoped event reader |
| previousIpHash | Required; ^\[A-Za-z0-9\]{1,20}:\[a-f0-9\]{64}$; max85 including colon | Same privilege/fresh-MFA as network.ipHash; sensitiveDataRevealed + mandatory AUDIT\_EVENT\_VIEWED |
| firstSeenAt | Required; valid server UTC ISO8601 string, max35; observation timestamp | Permitted scoped event reader |

### Geo lookup and field gates

4.1 Source and attribution. DB-IP "IP to City Lite" (CC BY 4.0), monthly MMDB, reduced accuracy. Attribution "IP geolocation by DB-IP" linking https://db-ip.com is required on every page that displays or uses its results (2.8.20 Audit Event Viewer), in THIRD\_PARTY\_NOTICES.md and in the Swagger geo field descriptions.

4.2 When and where. During Audit ingestion in the outbox relay (ADR-0058), using the raw IP of the persisted snapshot before protection, through the already-loaded in-memory MMDB reader. No download, Blob access, retry sleep or external lookup ever happens per event, on an HTTP request or inside a business transaction.

4.3 Gates. AUDIT\_GEOIP\_ENABLED (default false) must be true, and the existing AUDIT\_GEO\_CONTEXT\_ENABLED / AUDIT\_GEO\_COUNTRY\_ENABLED / AUDIT\_GEO\_REGION\_STATE\_ENABLED / AUDIT\_GEO\_CITY\_ENABLED gates remain authoritative per field. Coordinates are never persisted (AUDIT\_GEO\_PRECISE\_COORDINATES\_ENABLED stays false), even though the MMDB contains them.

4.4 Result. country = ISO 3166-1 alpha-2; region\_state = first subdivision's English name; city = English name. Labels are deterministic (English names only). Partial results are kept. network\_context.geo\_source = the dataset release (e.g. "dbip-city-lite-2026-10") when at least one enabled geo field was derived; otherwise null. Get Audit Event exposes it read-only as geo.source. Locations are approximate and never used for security decisions. Country is the ISO 3166-1 alpha-2 code (for example `GB`), never the English country name. The detail DTO uses `geo.country` (for example `IN`), `geo.region` (English subdivision, for example Maharashtra) and `geo.city` (English name, for example Mumbai).

4.5 Outcomes and telemetry (counter audit.geo.lookup by outcome; no raw IP in any log or metric; failure logs rate-limited): DISABLED, NON\_PUBLIC, NO\_MATCH (normal skips); MATCHED (flagged STALE\_DATASET when the release is past the stale threshold); NO\_READER (warning); LOOKUP\_FAILED (error). Only NO\_READER and LOOKUP\_FAILED are failures. In every case the event is stored under the existing Audit durability rules; enrichment never dead-letters or rejects an event.

4.6 Stale versus missing. A stale dataset stays in use as last-known-good with a warning (log, metric, health detail) once older than AUDIT\_GEOIP\_STALE\_AFTER\_DAYS. Enrichment is skipped only when no usable reader exists or a lookup fails. The authenticated `/health` detail reports `auditGeoIp: { enabled, readerPresent, activeRelease, stale }`. GeoIP status never affects readiness. This adds detail to the existing authenticated surface and must not expose resource URLs, filesystem paths, credentials or request network data.

### Dataset refresh, deployment and operational runbook

5.1 Refresh job audit.geoip-refresh on the shared job runner (scheduled\_job\_leases; one instance at a time). Effective enablement = JOBS\_ENABLED AND AUDIT\_GEOIP\_REFRESH\_ENABLED (default false). Checks daily; acts only when the configured monthly release is not yet stored. Runs outside any HTTP request and SQL transaction.

5.2 Bounded download. HTTPS only from the approved DB-IP host; at most 3 redirects, each to that host; overall timeout AUDIT\_GEOIP\_DOWNLOAD\_TIMEOUT\_SECONDS; compressed size ≤ AUDIT\_GEOIP\_MAX\_DOWNLOAD\_MB; decompression streamed with a hard cap of AUDIT\_GEOIP\_MAX\_FILE\_MB, aborting as soon as it is exceeded. When `AUDIT_GEOIP_REFRESH_ENABLED=true`, `AUDIT_GEOIP_DOWNLOAD_TIMEOUT_SECONDS` must be strictly less than `JOB_LEASE_SECONDS`; startup refuses an invalid combination. With the default 300-second download timeout, configure a lease of at least 600 seconds in environments enabling refresh. This download-to-lease check does not bound validation/upload time: lease renewal, ownership checks and fencing must cover the entire job, with no unfenced side effects after lease loss. Each scheduled-job run receives its SQL lease. `lease.renew()` extends expiry to `JOB_LEASE_SECONDS` from the renewal time only while this instance still owns an unexpired lease; otherwise it fails with `ScheduledJobLeaseLostError`. GeoIP refresh renews after download and after validation, so validation and upload each start with a full lease. PO decision 2026-10-23

5.3 Validation before promotion. A candidate release whose build epoch is more than 90 days old at validation is rejected (PO decision 2026-10-23

- The file opens as an MMDB, and its metadata matches the accepted provider format: the database-type value and record structure are pinned in code to the values observed in the verified DB-IP City Lite release metadata, captured as a test fixture during implementation; they are not a runtime-configurable default. IP version and a recent build epoch are also checked.

- Sample lookups of known public addresses must return records of the expected structure and types: country, when present, has an ISO alpha-2 code; subdivisions and city, when present, have string English names. Missing optional city or subdivision values are valid (partial records, 4.4) and are not evidence of corruption.

- Only a fully validated file is stored and promoted; a failed refresh changes nothing, and the last-known-good dataset stays in use.

5.4 Provenance. Each stored release records blob metadata: release (YYYY-MM), SHA-256 of the decompressed bytes, source URL, downloadedAt and build epoch. The locally computed SHA-256 identifies the acquired bytes; it is not independent proof of publisher authenticity.

5.5 Storage and retention. Per environment, a private Blob container (proposed dev target: account stinsightboxrefdev, container geoip; Entra ID only, no shared keys, no anonymous access, LRS, lifecycle to Cool after 30 days). Files are named dbip-city-lite-YYYY-MM.mmdb and uploaded with a conditional create (If-None-Match: \*), so the application never overwrites a release. This is an application guarantee, not Azure-enforced immutability (which would need a container retention policy and is out of scope). A release is retained for as long as any retained Audit event can reference it: measured from actual last successful ingestion/use time (recorded\_at/recordedAt), with the later retained referencing-event horizon also respected, plus applicable active/archive retention. occurredAt is an action timestamp, not ingestion time; delayed events must not cause early deletion. Never expire a release from its release date. No lifecycle rule deletes releases. For the active `audit_events` container, the last observed use can be read with the query below. Its retention horizon is that last recorded ingestion time plus applicable active and archive retention. An empty result is not proof of no historical use: archived/expired documents and other retained references must also be considered, and a previously recorded last-use watermark must never move backwards. This amendment introduces no release-deletion workflow. The query searches the active audit\_events container only. Once events are archived, check the archive as well before treating a release's last use as known.

```sql
SELECT VALUE MAX(c.recorded_at)
FROM c
WHERE c.network_context.geo_source = @release
```

Cosmos SQL query over the active audit\_events container; it is an observation of available records, not authorization to delete any dataset.

5.6 Access. Runtime lookups need only read access (Storage Blob Data Reader on the container). The refresh job needs write access to create new releases. In this release both run in the same App Service, so the App Service managed identity holds the write role on the container only, and this privilege is stated explicitly. Preferred write role: a custom role allowing blob read, write and add but not delete. Implementation-session evidence (not independently verified infrastructure): the dev App Service identity currently holds Storage Blob Data Contributor on the geoip container, which includes the delete privilege; that privilege remains explicit until a reviewed role change. No role change is authorized by this amendment. The repository runbook's role-assignment commands may run only when that role change is separately authorized. The current dev Contributor assignment remains implementation-session evidence, not independently verified infrastructure state.

5.7 Loading. Each instance loads the newest release at start-up (from Blob, or AUDIT\_GEOIP\_LOCAL\_FILE in local development and tests) and checks for a newer one every AUDIT\_GEOIP\_RELOAD\_INTERVAL\_HOURS. Before promotion it verifies the downloaded bytes against the release's recorded SHA-256 metadata and repeats the 5.3 validation; a new reader is then swapped in atomically. Any failed verification or validation keeps the last-known-good reader. Peak memory during the swap (two readers resident) must be measured on the target App Service plan before enabling. Candidates failing SHA-256 verification or validation are skipped with a warning naming only the release and a bounded reason. Inspect candidates newest-to-oldest; the newest usable release wins. If none is usable, keep the existing last-known-good reader; if none was loaded, continue without geography.

5.8 Manual fallback (runbook). An operator may upload a release manually under the same name and metadata convention (including its SHA-256); the next reload verifies, validates and promotes it like a job-acquired release.

Loading clarification: validate release candidates newest-to-oldest until usable; a corrupt newest file must not hide a valid older release. No usable reader is nonfatal for Audit ingestion. When both GeoIP switches are false, start no Blob/download/reload work. Optional-geo warnings alone do not fail core Audit readiness. Relay retries and dataset refresh never modify an already accepted immutable Audit document.

### Required verification

- Request context: authenticated, unauthenticated and background population; no fabricated values; trusted-override rules (including refresh-supplied context); snapshot persisted in the outbox and used by the relay (no ALS reads at ingestion).

- Session IP change: canonical equivalence (IPv6 forms, IPv4-mapped IPv6); null-previous initialization without event; one committed transition under concurrent same-IP observations; A→B→A yields two events; observation commits independently of a failing handler; refresh observation commits only with a successful refresh; transition and outbox entry roll back together; no update of expired/revoked/invalid sessions; /me and refresh do not extend idle expiry; renewal no longer writes the IP.

- Disclosure: previousIpHash absent for ordinary readers, present for privileged readers with fresh MFA, and counted as a sensitive reveal; previousIpMasked visible to permitted readers; publish-time rejection of malformed or over-length values.

- Geo: disabled switch and field gates; non-public addresses; no match; partial results; stale dataset used with warning; missing or corrupt file (no reader); lookup failure; reader-reload failure keeps last-known-good; SHA-256 mismatch rejected; no coordinates persisted; geo\_source only when a field is derived.

- Refresh: bounded download, redirect, timeout and decompression caps; pinned schema fixture; partial sample records accepted; conditional create (no overwrite); failed refresh keeps last-known-good.

- Reported separately: local validation, GitHub CI, deployed verification, real Azure Blob and Cosmos provider checks, and measured peak memory during the reader swap.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].

### Runbook execution and lease safety

1. Confirm actual account/container/subscription, access and current flags per environment. stinsightboxrefdev/geoip is a proposed target; the reported dev Contributor assignment is unverified session evidence, not a provisioning result.

2. Keep automatic-refresh and lookup flagsfalse until readiness. Seed no database or business rows for GeoIP. Use managed identity and document the container-scoped write/delete privileges actually held.

3. Acquire/renew the shared scheduled\_job\_leases lease through its existing short transactions; do not hold a SQL transaction for HTTP/Blob I/O. Maintain lease/fencing across the bounded download, validation and upload. Conditional create remains required even on lease loss or duplicate workers.

4. For manual bootstrap/fallback, obtain an approved release over HTTPS, validate provider metadata/schema and size, compute expanded-byte SHA-256 and upload conditionally with release, digest, sourceURL, downloadedAt and buildEpoch metadata. Do not overwrite an existing release. A same-name/different-digest collision is an operator issue, not silent replacement.

5. Verify Blob read-back, digest, valid reader loading, exact reported release, staleness behaviour and field-gate tests. Measure steady-state and peak two-reader replacement memory on the actual plan before enabling. Enabling lookup requires verified reader readiness; enabling refresh additionally requires verified writer access and conditional-create behaviour.

6. Rollback enrichment by disabling AUDIT\_GEOIP\_ENABLED; business Audit persistence continues. Disable automatic downloads independently with REFRESH\_ENABLED. Retain artifacts and historical Audit records. Repair a corrupt candidate through controlled operations; preserve last-known-good service.

7. Record local/Azurite, CI, deployed read-back, real Blob/Cosmos and peak-memory evidence separately. No infrastructure operation, role modification or deletion is authorized by this documentation.

### 22 October implementation reconciliation — verification scope

The implementation-session report names commits `01a19a5`, `f9305c0` and `8abd908` on `feat/audit-request-context`. It reports local validation only; this publication does not independently verify the code. The candidate-build limit was superseded by the 90-day PO decision of 23 October 2026. Confirm the clarified 90-day boundary, server-generated request IDs, timeout/lease validation, fallback and health fields against these commits; amend code and rerun affected checks if necessary. Report CI, deployed and real Azure provider evidence separately.
