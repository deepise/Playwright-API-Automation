---
pageId: "90308696"
title: "3.5.10. Audit API Index"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-23T05:28:50.865Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/90308696/3.5.10.+Audit+API+Index"
parentId: "5505026"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.5. API Specification"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.10. Audit API Index

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved Audit read-API decisions below supersede conflicting text on this page. Error codes in earlier revisions are superseded: archive required is 422/7007 (was 7002), scope not authorized is 403/7004 (was 7003), and service unavailable is 503/7008 (was 503/7004). 7002 and 7003 remain Audit ingestion codes and are never returned by the read APIs. Public messages are defined only in the canonical table on 3.5.10 Audit API Index. Publishing this design does not verify the repository, CI, deployed Cosmos indexes or provider-backed tests.

|  |
| --- |

# 1\. Purpose

This page provides the master index of APIs and application contracts owned by the **Audit module**.

The Audit module is responsible for:

```text
Immutable audit-event persistence

Audit-event ingestion

Audit-event normalization

Audit-event validation

Security-sensitive event history

Business-action event history

Cross-module event correlation

Tenant-scoped audit visibility

Platform-wide audit visibility

Actor / affected-user traceability

Resource traceability

Audit event search

Audit event detail retrieval

PII-aware audit projection

Long-term audit retention

Audit archival

Audit lifecycle processing
```

Audit provides immutable compliance/security history for events produced by modules such as:

```text
Identity

Authorization

User Management

Tenant Management

Data Ingestion

Data Aggregation

Data Visualization

Data Export

Notifications

Sales / CRM

System Health
```

Audit is not intended to replace:

```text
Application Logs

Operational Logs

Application Insights

OpenTelemetry

Module-Specific Operational History
```

Audit records significant:

```text
Security Events

Business Actions

Administrative Actions

Denied Actions

Sensitive Reads where explicitly required

System / Service Actions
```

The shared audit infrastructure already establishes:

```text
AuditEventContract

AuditContextBuilder

AuditPublisher
```

as the platform-wide publication mechanism. Modules must publish through that contract rather than directly writing arbitrary Cosmos DB documents. :chatgpt-content-reference{index="1"}

* * *

# 2\. Base Route

All externally exposed Audit HTTP APIs use:

```text
/api/v1/audit
```

Examples:

```text
/api/v1/audit/events

/api/v1/audit/events/{auditEventId}
```

The Audit ingestion capability is not exposed as an internal HTTP endpoint in the current modular monolith.

Preferred architecture:

```text
Business Module
        ↓
AuditPublisher
        ↓
Durable Audit Ingestion
        ↓
Audit Module
        ↓
Cosmos DB
```

not:

```text
Business Module
        ↓ HTTP
/internal/audit/events
```

* * *

# 3\. API Exposure Classification

The following values are used throughout this index:

| API Exposure | Meaning |
| --- | --- |
| `PUBLIC` | Exposed through HTTP to authorized platform/frontend consumers |
| `INTERNAL` | Used only by backend modules through in-process application contracts/services |
| `BOTH` | Available both through HTTP and an internal application contract |

Important:

```text
INTERNAL
```

does not mean:

```text
Internal HTTP API
```

in the current modular monolith.

Preferred internal invocation remains:

```text
Module
    ↓
Shared Audit Contract
    ↓
AuditPublisher
    ↓
Audit Module
```

* * *

# 4\. Audit API & Contract Catalogue

| # | API / Contract | Interface Type | Method | Endpoint / Contract | API Exposure | Primary Consumer | Transport | Purpose |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Search Audit Events | HTTP API | `GET` | `/api/v1/audit/events` | `PUBLIC` | Authorized Audit / Compliance / Security Users | HTTP/REST | Search and filter active audit history |
| 2 | Get Audit Event | HTTP API | `GET` | `/api/v1/audit/events/{auditEventId}` | `PUBLIC` | Authorized Audit / Compliance / Security Users | HTTP/REST | Retrieve one audit event with privilege-aware sensitive-data projection |
| 3 | Publish Audit Event | Application Contract | — | `AuditPublisher` / `AuditEventContract` | `INTERNAL` | All Auditable Backend Modules | In-Process + Durable Async | Publish a standardized immutable audit event |

Current total:

Dependencies (owned by Authorization and not counted here): 3.5.2.I1 Authorize Operation decides every explicit Audit operation; 3.5.2.I3 Evaluate Authorization decides response-widening eligibility (sensitive fields and detail cross-tenant visibility). Implementation status is tracked on 3.5.0 API Implementation Status Index.

```text
2 HTTP APIs

1 Internal Application Contract

3 Current-Phase Audit Contracts
```

* * *

# 5\. Deferred Phase 2 APIs

The following are deliberately not included in the current count:

```text
Request Audit Export

Retrieve / Download Audit Export
```

Possible future routes may be:

```text
POST /api/v1/audit/exports

GET /api/v1/audit/exports/{exportId}
```

or equivalent.

These will be designed in Phase 2 when Audit export/download requirements are finalized.

Archived audit data is not intended to remain part of the normal searchable Cosmos API surface.

* * *

# 6\. Audit Query APIs

Current public Audit APIs are:

```text
GET /api/v1/audit/events

GET /api/v1/audit/events/{auditEventId}
```

These APIs operate on:

```text
Active Searchable Audit History
```

stored in:

```text
Azure Cosmos DB
```

Archived history is handled separately through:

```text
Azure Blob Storage
```

and future on-demand export/retrieval workflows.

* * *

# 7\. Audit Consumers

Expected Audit consumers include:

```text
Super Admin

Bank Auditor

Compliance Users

Internal Security / Operations

Platform Support

Bank Directors / CxOs
```

Not all consumers receive the same:

```text
Tenant Scope

PII Visibility

Event Detail

Cross-Tenant Access
```

Authorization must be applied before Audit data is returned.

* * *

# 8\. Authentication Requirement

All public Audit HTTP APIs require:

```text
Authenticated User
```

Normal Identity session validation applies.

Conceptually:

```text
Access Token
        ↓
Identity Session Validation
        ↓
AuthenticatedPrincipal
        ↓
Authorization
        ↓
Audit API
```

There are no anonymous Audit query endpoints.

* * *

# 9\. Authorization Requirement

Audit access is permission-controlled.

The Audit module must not rely solely on:

```text
Authenticated User
```

because Audit records may contain:

```text
Security Information

PII

Administrative Actions

Cross-User History

Cross-Tenant History
```

Authorization determines whether the caller may:

```text
Search Audit

View Audit Detail

Access Tenant-Specific Audit

Access Cross-Tenant Audit

View Sensitive / Decrypted PII
```

Permissions:

- `AUDIT.READ` is required for every Audit read.

- `AUDIT.CROSS_TENANT.READ` with fresh MFA is required for cross-tenant visibility.

- `AUDIT.SENSITIVE_DATA.READ` with fresh MFA is required for the full email, the full IP and the IP hash. Without it the masked projection is returned, and a masked response never produces an access-denied or step-up event.

Explicit operations use 3.5.2.I1 Authorize Operation; response-widening eligibility (sensitive fields, detail cross-tenant visibility) uses 3.5.2.I3 Evaluate Authorization.

PLATFORM-scoped `AUDIT.READ` without `AUDIT.CROSS_TENANT.READ` reads platform-level events only. On search, when neither `tenantId` nor `tenantScope` is supplied, the caller's normal, non-escalated scope applies: the trusted active tenant when current grants authorize `AUDIT.READ` for it; otherwise platform-level events when current grants authorize platform-level `AUDIT.READ`; otherwise the tenant-selection requirement (400/0001) or the applicable authorization error. An active-tenant selector alone proves no authority, and "all tenants" is never inferred. Unavailable authorization or tenant dependencies return 503/2020 (503/1073 for Identity session validation) and never fall back to platform scope. A search across all tenants is requested explicitly with `tenantScope=ALL` and needs `AUDIT.CROSS_TENANT.READ` with fresh MFA (3.5.10.1 §25). REGION and BRANCH scopes are deferred. While tenant or hierarchy validation is unavailable, a read that needs it returns 503/2020. Grants are always evaluated from current Authorization state, never from role names.

* * *

# 10\. Tenant Visibility Model

Audit follows tenant isolation rules.

Bank-scoped users may query:

```text
Their Authorized Tenant Scope
```

They must not query:

```text
Other Bank Tenants
```

Super Admin may query:

```text
Across Tenants
```

subject to explicit Authorization permission.

Platform-level events may use:

```text
tenant_id = NULL
```

while still clearly identifying whether the actor was:

```text
USER

SYSTEM

SERVICE
```

The global Audit actor taxonomy already defines these actor types. :chatgpt-content-reference{index="2"}

* * *

# 11\. Search Audit Events

Endpoint:

```text
GET /api/v1/audit/events
```

Purpose:

```text
Search active searchable Audit history
using authorized filter combinations
```

The search API should support the query patterns already identified for Audit:

```text
Tenant

Actor / User

Affected User

Event Type

Event Category

Source Module

Resource Type

Resource ID

Correlation ID

Session ID

Date / Time Range

Result
```

Possible additional supported filters may include:

```text
Actor Type

Region

Branch
```

where those values exist on the audit document and are authorized for the caller.

* * *

# 12\. Time Range Is a First-Class Audit Filter

Audit search is fundamentally time-oriented.

Typical search ranges include:

```text
Last 24 Hours

Last 7 Days

Last 30 Days

Quarter

1 Year

Specific Calendar Year

Custom Date / Time Window
```

Audit query design should require or derive a bounded time range rather than encourage unrestricted full-history scans.

This aligns with the selected time-bucketed partitioning approach.

* * *

# 13\. Search Result Ordering

Default ordering should be:

```text
occurred_at DESC
```

Most recent events first.

The order is `occurred_at, id, partition_key`, in the requested direction (ASC or DESC; DESC by default). `id` alone is not unique across partitions (Cosmos enforces it only within a logical partition), so the partition key is the final tie-breaker. It is internal and never returned. This gives a deterministic order without claiming that event ids are globally unique.

Search detects duplicate ids only within a returned page: two distinct documents with the same id on one page fail the request with 500/0000 and a bounded integrity alert. No global uniqueness sweep is performed or claimed.

Audit ordering does not require a custom global sequence number.

The existing design uses:

```text
Timestamp

Event ID

Correlation Context
```

as sufficient ordering/correlation information.

* * *

# 14\. Search Pagination

Audit search must be paginated.

Platform defaults:

```text
page = 1

limit = 20
```

Maximum:

```text
100
```

using the global pagination constants. :chatgpt-content-reference{index="3"}

Response pattern:

```json
{
  "httpStatus": 200,
  "message": "Audit events retrieved successfully",
  "traceId": "...",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 137
  }
}
```

Search keeps the external page/limit contract: `limit` is 1–100, and a value above 100 returns 400/0001. Internally the query uses OFFSET/LIMIT, and continuation tokens are never exposed. A page whose last position exceeds the result window (10,000) returns 400/7005. The result window is a documented operational limit pending provider verification, not a Cosmos guarantee.

* * *

# 15\. Search Projection

Search/list results return a summary projection rather than the complete audit payload. The published summary DTO is defined in 3.5.10.1 §50:

```text
auditEventId

occurredAt

eventCategory

eventType

sourceModule (the producer's registered value, exactly as stored)

result (SUCCESS / FAILED / DENIED)

actor { actorType, actorId?, displayName? (always masked) }

affectedUser? { userId }

tenant? { tenantId, tenantName? }

region? { regionId?, regionName? } (event-time snapshot, display only)

branch? { branchId?, branchName? } (event-time snapshot, display only)

resource? { resourceType, resourceId? }

correlationId?

sessionId?
```

Audit stores only the masked display name, and that value is returned to every authorized viewer (3.5.10.1 §52). There is no free-text summary or action-description field.

Large fields such as:

```text
before / after change structures

large metadata

full user-agent snapshot

sensitive encrypted fields
```

should normally be reserved for the detail endpoint.

* * *

# 16\. Get Audit Event

Endpoint:

```text
GET /api/v1/audit/events/{auditEventId}
```

Purpose:

```text
Retrieve the complete authorized projection
of one immutable audit event
```

The event may include:

```text
Actor

Affected User

Tenant Context

Region / Branch Context

Source Module

Event Category

Event Type

Result

Resource Context

Changed Fields

Correlation Context

Session Context

Device Context

Network Context

Geo Context

Metadata

Schema Version

Occurred Timestamp
```

The exact projection depends on the caller's Authorization and sensitive-data visibility.

* * *

# 17\. Audit Event Identity

Each audit event has a first-class:

```text
audit_event_id
```

This is the stable identifier used by:

```text
GET /api/v1/audit/events/{auditEventId}
```

The event identifier also contributes to:

```text
Deduplication

Traceability

Deterministic Ordering
```

* * *

# 18\. Actor Model

Audit supports the common actor types:

```text
USER

SYSTEM

SERVICE
```

These values are global/shared rather than Audit-module-specific. :chatgpt-content-reference{index="4"}

Conceptually:

```text
USER
    → human actor

SYSTEM
    → platform-initiated behavior without
      separate service identity

SERVICE
    → identifiable application/service actor
```

Audit consumers should be able to distinguish:

```text
User-Actioned Event

System-Triggered Event

Service-Triggered Event
```

* * *

# 19\. Affected User

Audit supports an optional first-class:

```text
affected_user_id
```

This differs from:

```text
actor_id
```

Example:

```text
HR Admin
    → actor

Suspends User U200
    → affected_user_id = U200
```

This supports direct queries by:

```text
Who performed the action?

Who was affected?
```

without requiring consumers to inspect unstructured metadata.

* * *

# 20\. Event Category vs Source Module

These represent different concepts.

```text
event_category
    → global audit taxonomy / business-security category

source_module
    → module/service that produced the event
```

They may often have related values but must not be treated as interchangeable.

The platform global constants define shared audit vocabulary, while each business module owns the event types representing actions in that module. :chatgpt-content-reference{index="5"}

* * *

# 21\. Audit Event Results

Global result values include:

```text
SUCCESS

FAILED

DENIED
```

The distinction is:

```text
SUCCESS
    → action completed

FAILED
    → action was attempted but could not complete

DENIED
    → platform deliberately prevented the operation
      because authorization/security/policy rejected it
```

These shared meanings are already defined in the global constant catalogue. :chatgpt-content-reference{index="6"}

* * *

# 22\. Successful and Failed Events

Audit should preserve significant:

```text
Successful Actions

Failed Actions

Denied Actions
```

where the action is security/compliance relevant.

Audit is not a:

```text
Success-Only History
```

and is not a:

```text
Failure-Only Security Log
```

Both outcomes matter for investigation and compliance.

* * *

# 23\. Ordinary Reads

Ordinary business reads are not audited by default.

Examples generally not requiring immutable Audit:

```text
Open normal dashboard

Fetch ordinary list

Read standard business data
```

However, specifically sensitive reads may be audited.

Examples may include:

```text
Audit viewing itself

Highly sensitive PII access

Security-sensitive administrative detail access
```

where policy requires it.

* * *

# 24\. Audit Viewing Must Be Auditable

Viewing/searching Audit itself is security-sensitive.

Every successful search and every successful detail view, masked or not, publishes exactly one access event: `AUDIT_SEARCH_PERFORMED` or `AUDIT_EVENT_VIEWED`. The event must be durably accepted before the response is returned; otherwise the result is withheld and the request returns 503/7008. No configuration switch disables this.

Care must be taken to avoid recursive uncontrolled auditing such as:

```text
Audit view event
        ↓
Viewing the new audit view event
        ↓
Infinite recursion
```

The module should explicitly control which Audit-management actions generate secondary Audit events.

* * *

# 25\. PII Projection

Audit may contain sensitive context, but query responses must be projected based on caller privilege.

Examples:

```text
Email

Display Name

IP Address

Client Device Identifier
```

may require:

```text
Masked View

Encrypted / Decrypted View

Long-Term Privacy-Reduced View
```

depending on:

```text
Caller Permission

Retention Stage

Field Classification
```

The raw stored representation and API-visible representation are separate concerns.

* * *

# 26\. Email Handling

Where email is retained in Audit:

```text
Encrypted Email
+
Masked Email
```

may be stored according to the established Audit privacy design.

Example visibility:

```text
Super Admin with sensitive-data permission
    → may receive decrypted email

Lower-privileged Support / Audit Consumer
    → receives masked email
```

The Audit API must never send encrypted ciphertext directly to frontend as if it were display content.

* * *

# 27\. IP Address Handling

Audit IP privacy changes over time.

Early investigative window:

```text
First 30–90 Days
    → full IP may be retained
```

Longer-term period:

```text
Mask exact IP

+
Retain deterministic IP hash
```

for security/trend correlation.

API projection must reflect whichever privacy stage the event currently occupies.

Do not attempt to reconstruct an exact IP once the lifecycle job has privacy-reduced it.

* * *

# 28\. Geo Information

Audit may retain:

```text
Country

Region / State

City
```

It must not retain:

```text
Latitude

Longitude
```

as part of the finalized Audit geo policy.

* * *

# 29\. Device Information

Audit may retain plain contextual information such as:

```text
Browser

Operating System

Device Type
```

A sensitive:

```text
client_device_id
```

should use approved protected/encrypted handling according to the Audit model.

* * *

# 30\. Changed Fields

For update/change events, Audit records:

```text
Changed Fields Only
```

rather than full arbitrary request/response bodies.

Preferred structure:

```text
changes: [
  {
    "field": "...",
    "before": "...",
    "after": "..."
  }
]
```

`changes[]` holds validated plaintext and has no encrypted representation in this release. Ingestion's rejection of prohibited personal data and secrets is unchanged. Permitted non-sensitive changes are returned through the established safe response projection. Sensitive changes support, if introduced later, requires a separately documented storage and disclosure contract.

* * *

# 31\. Request and Response Bodies

Audit must not capture raw:

```text
HTTP Request Body

HTTP Response Body
```

as a general mechanism.

Audit events should be deliberately constructed using:

```text
Structured Event Fields

Changed Fields

Approved Metadata
```

This prevents accidental long-term storage of:

```text
Passwords

Tokens

Secrets

Large Payloads

Unnecessary PII
```

* * *

# 32\. Audit Payload Size

Audit event size is bounded.

Producing modules must not treat the Audit contract as a generic arbitrary document dump.

Large payloads should be rejected, truncated according to an explicit safe policy, or represented through:

```text
Resource Identifiers

Change Summaries

Approved Metadata
```

rather than embedding large business documents.

The exact maximum event-size configuration belongs to the Audit configuration and will be enforced by the internal publication contract.

* * *

# 33\. Internal Publish Audit Event Contract

The platform-wide internal publication mechanism is:

```text
AuditPublisher
```

using:

```text
AuditEventContract
```

The shared utility catalogue explicitly defines both as reusable platform capabilities. :chatgpt-content-reference{index="7"}

Typical event fields include:

```text
eventCategory

eventType

result

actorType

actorId

tenantId

regionId

branchId

resourceType

resourceId

sessionId

deviceId

ipAddress

location

requestId

correlationId

traceId

occurredAt

metadata
```

The finalized Audit contract may additionally include:

```text
auditEventId

affectedUserId

sourceModule

changes

schemaVersion

partitionKey
```

according to the Audit data model.

* * *

# 34\. Publisher Responsibility

Producing modules are responsible for:

```text
Selecting the correct module-owned event type

Providing business-specific resource context

Providing result

Providing affected-user context where relevant

Providing changed-field information where relevant

Avoiding prohibited secrets

Using the shared Audit publication contract
```

Producing modules must not:

```text
Write Cosmos directly

Choose arbitrary Cosmos partition keys

Encrypt fields ad hoc

Implement their own retention

Implement their own Audit schema
```

* * *

# 35\. Audit Module Responsibility

Audit is responsible for:

```text
Validating shared event structure

Generating / validating audit_event_id

Normalizing common context

Applying sensitive-data policy

Applying encryption/masking policy

Building storage partition key

Enforcing event-size limits

Preventing duplicate persistence

Persisting immutable Cosmos document

Managing retention / archive lifecycle
```

* * *

# 36\. Durable Asynchronous Publication

Audit publication uses:

```text
Durable Asynchronous / Outbox-Style Reliability
```

Audit Cosmos availability must not normally become part of every transactional business request.

Conceptually:

```text
Business Transaction
        ↓
Durable Audit Publication State
        ↓
Business Request Can Complete
        ↓
Audit Worker
        ↓
Cosmos DB
```

The exact durable implementation may use the platform's approved queue/outbox infrastructure.

* * *

# 37\. No Direct Cosmos Writes From Business Modules

Do not implement:

```text
IdentityRepository
    → Cosmos Audit Container

AuthorizationService
    → Cosmos Audit Container

NotificationService
    → Cosmos Audit Container
```

Instead:

```text
Identity
Authorization
Notifications
...
        ↓
AuditPublisher
        ↓
Audit Module
        ↓
Cosmos DB
```

This principle is already part of the shared utilities specification. :chatgpt-content-reference{index="8"}

* * *

# 38\. Event Deduplication

Audit persistence must prevent duplicate events caused by:

```text
Outbox Retry

Queue Redelivery

Worker Retry

Transient Cosmos Failure
```

The first-class:

```text
audit_event_id
```

should participate in idempotent persistence.

Conceptually:

```text
Same audit_event_id
        ↓
Persist At Most Once
```

* * *

# 39\. Audit Immutability

Active Audit events follow:

```text
INSERT
    → Allowed

UPDATE
    → Never

DELETE
    → Never during active retention
```

The public HTTP APIs therefore expose:

```text
GET only
```

for current-phase Audit history.

There are no:

```text
POST Update Audit Event

PUT Audit Event

PATCH Audit Event

DELETE Audit Event
```

public APIs.

Lifecycle privacy/archival processing is controlled system behavior, not ordinary CRUD mutation.

* * *

# 40\. Active Retention

Current Audit retention design:

```text
5 Years Active Retention
```

During active retention:

```text
Audit events remain searchable
through the Audit HTTP APIs
```

The period is runtime configurable.

Read-time visibility uses one inclusive cutoff per request: now (UTC) minus `AUDIT_ACTIVE_RETENTION_YEARS` calendar years (29 February clamps to 28 February). An event that occurred before the cutoff is not visible, even if cleanup has not yet removed it. Cleanup lag never extends visibility.

* * *

# 41\. Archive Retention

After active retention:

```text
Audit events are archived
to Azure Blob Storage
```

for:

```text
2 Additional Years
```

The archive period is also configurable.

Archive structure conceptually follows:

```text
audit/<year>/<month>/<tenant-or-platform>/...
```

or the finalized equivalent.

Archived audit is:

```text
On-Demand Retrieval / Export
```

not part of normal Cosmos search.

* * *

# 42\. Final Deletion

After:

```text
5 Years Active

+

2 Years Archive
```

the archived data becomes eligible for permanent deletion according to configured retention policy.

The current design does not implement:

```text
Custom Application-Level Legal Hold
```

inside the Audit document model.

* * *

# 43\. Tenant Offboarding

Tenant offboarding does not immediately delete Audit history.

Audit events remain for the configured:

```text
Compliance Retention Period
```

even if the originating tenant is no longer active on the platform.

* * *

# 44\. Cosmos Partitioning

The selected logical partition strategy is:

```text
partition_key =
<tenant-or-platform>|<yyyyMM>
```

Examples:

```text
tenant-123|202609

tenant-456|202609

platform|202609
```

This provides:

```text
Tenant locality

Time-bounded partition growth

Natural alignment with common query windows

Support for platform-level events
```

The application should build this partition key internally.

Callers must not submit or control it.

* * *

# 45\. Platform-Level Events

For events with no tenant:

```text
tenant_id = NULL
```

The partition dimension uses `platform|<yyyyMM>` (`AUDIT_PARTITION_PLATFORM_SCOPE` = `platform`). Platform documents are stored with `tenant: null`; the document contract also permits `tenant` to be omitted, and readers treat both forms identically. Platform reads select the platform partition keys **and** apply `(NOT IS_DEFINED(c.tenant) OR IS_NULL(c.tenant))`. The partition key alone is not enough, because a tenant id of `platform` is permitted.

Actor fields still distinguish:

```text
USER

SYSTEM

SERVICE
```

so:

```text
tenant_id = NULL
```

does not imply:

```text
system-generated event
```

* * *

# 46\. Cross-Tenant Queries

Cross-tenant Audit access is an explicitly authorized operation.

Super Admin may perform:

```text
Cross-Tenant Search

Cross-Tenant Event Detail
```

only when Authorization grants the relevant platform-level permission.

Cross-tenant access should be:

```text
Explicitly implemented

Explicitly authorized

Audited
```

rather than accidentally enabled by omitting a tenant filter.

Search requests all tenants only explicitly, with `tenantScope=ALL`, which needs `AUDIT.READ` plus `AUDIT.CROSS_TENANT.READ` with fresh MFA. When neither `tenantId` nor `tenantScope` is supplied, the caller's normal, non-escalated scope applies (the authorized active tenant, otherwise platform-level events), and all tenants are never inferred.

`ALL_TENANTS` is one logical search scope that may span many physical partitions. Search applies no cap on the number of tenant scopes, and the absence of that cap does not remove the independent safeguards: partition keys bounded by the date range and the retention cutoff, deduplicated and chunked wherever a key list is used; the 10-second total query deadline; the 10,000 result window; and provider-backed verification of these limits.

Details: 3.5.10.1 §25 and §47.

* * *

# 47\. Tenant-Scoped Queries

For ordinary bank-scoped consumers:

```text
Tenant Scope
```

must be injected/enforced by backend authorization context.

The client must not gain cross-tenant visibility merely by submitting:

```text
tenantId = some-other-bank
```

The backend validates:

```text
Requested Tenant Filter
        ⊆
Authorized Tenant Scope
```

* * *

# 48\. Audit Search Filters

The detailed Search Audit Events specification should support at minimum:

```text
from

to

tenantId

actorId

affectedUserId

eventType

eventCategory

sourceModule

resourceType

resourceId

correlationId

sessionId

result

page

limit
```

Potential additional filters:

```text
actorType

regionId

branchId
```

where justified by UI/use cases.

* * *

# 49\. Mandatory Time Bounds

Recommended:

```text
from
+
to
```

as required or policy-derived query inputs.

Audit search should not expose an accidental:

```text
Scan all 5 years across all tenants
```

query by default.

If the frontend selects a named range such as:

```text
Last 7 Days
```

the frontend/backend converts it into concrete:

```text
from

to
```

timestamps.

* * *

# 50\. Get-by-ID and Partition Lookup

`auditEventId` does not encode the physical partition, so the lookup is resolved server-side.

- The caller's currently authorized scope is established before any query. Explicit operations are authorized through 3.5.2.I1 Authorize Operation. Cross-tenant visibility is included only when 3.5.2.I3 Evaluate Authorization finds the caller eligible and the cross-tenant lookup is then authorized through 3.5.2.I1.

- Only that scope's active-history partitions are queried. A cross-tenant lookup is a cross-partition query bounded by the retention cutoff.

- Results are read until two distinct documents are found or the scope is exhausted. Nothing is returned before uniqueness within the visible scope is established. Two or more distinct documents with one id return 500/0000 with a bounded integrity alert.

- No broader lookup is made to learn whether a missing id exists elsewhere. Absent, out-of-scope and expired events all return the identical 404/7001, and an unsuccessful lookup never triggers another authorization call.

The external API remains `GET /api/v1/audit/events/{auditEventId}` and never exposes partitioning. Details: 3.5.10.2 §23.

* * *

# 51\. Cosmos Storage Is Internal

Public/API consumers must not be exposed to:

```text
Cosmos Container Name

Partition Key

RU Consumption

Continuation Token Internals

Cosmos ETags

Cosmos Resource IDs
```

Those are infrastructure concerns.

The API returns domain-level Audit representations.

* * *

# 52\. Privilege-Aware Detail Projection

The same stored Audit event may produce different API projections depending on caller permission.

Conceptually:

```text
Stored Event
        ↓
Authorization / PII Projection Policy
        ├── Super Admin
        │       → permitted sensitive projection
        │
        └── Lower Privilege
                → masked projection
```

This filtering must happen server-side.

Frontend masking alone is insufficient.

* * *

# 53\. Archive Is Not Transparently Searched

Normal endpoint:

```text
GET /api/v1/audit/events
```

queries:

```text
Active Cosmos History
```

It must not silently fan out into Blob archive and perform expensive ad-hoc archive searches.

If requested date ranges extend beyond active searchable history:

```text
Phase 2 Export / Archive Retrieval
```

will handle that workflow explicitly.

* * *

# 54\. Phase 2 Audit Export Model

Future flow conceptually:

```text
Authorized User
        ↓
Request Export
        ↓
Validate Scope / Date Range
        ↓
Locate Active + / or Archived Audit Data
        ↓
Generate Export
        ↓
Store Temporary Export Artifact
        ↓
Notify User / Provide Secure Download
```

This is deliberately deferred.

No Phase 1 API should invent partial export behavior.

* * *

# 55\. Search and Detail Audit Events

Audit search/detail access itself should be traceable.

Conceptually:

```text
Authorized User
        ↓
Searches Audit
        ↓
Audit Access Event
```

and:

```text
Authorized User
        ↓
Views Sensitive Audit Detail
        ↓
Audit Access Event
```

Audit-view event design must prevent recursive noise.

* * *

# 56\. Public Success Response Contract

All Audit HTTP APIs use the platform success envelope:

```json
{
  "httpStatus": 200,
  "message": "Audit events retrieved successfully",
  "traceId": "a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "data": {}
}
```

Paginated search adds:

```json
{
"meta": {
  "page": 1,
  "limit": 20,
  "total": 137
}
}
```

Search also returns `meta.searchScope: { type: 'PLATFORM' | 'TENANT' | 'ALL_TENANTS', tenantId? }` alongside the pagination meta. It describes the scope actually searched; `tenantId` is present only when `type` is `TENANT`. Details: 3.5.10.1 §25.

The global:

```text
SuccessResponseInterceptor
```

owns HTTP envelope creation.

* * *

# 57\. Error Response Contract

Audit APIs use the platform error envelope:

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "<audit-or-shared-code>",
  "message": "Audit access denied",
  "traceId": "a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "data": []
}
```

Validation errors use:

```text
0001
```

Payload-size errors use the platform-standard code.

Unexpected system failures use the platform-standard generic code.

The Audit-specific numeric appCode range should be finalized when the first detailed Audit API is designed rather than guessed in this Index.

* * *

# 58\. API Message and Frontend Localization Contract

As with the other platform APIs:

```text
appCode
    → stable frontend behavior/localization key

message
    → developer-readable API execution description
```

Frontend must not directly display:

```text
message
```

as localized UI copy.

Example:

```text
API:
appCode = 7004
message = Requested audit scope is not authorized
```

Frontend:

```text
en.json
<code> = "You do not have permission to view this audit information."

hi.json
<code> = "<Hindi localized equivalent>"
```

However, API messages are externally observable and must still avoid exposing unauthorized:

```text
Tenant Information

PII

Event Existence

Sensitive Security Context
```

* * *

# 59\. Unauthorized Resource Existence

For:

```text
GET /audit/events/{auditEventId}
```

the API must avoid revealing that an event exists outside the caller's authorized scope.

Example:

```text
User from Tenant A
requests event belonging to Tenant B
```

The response should not disclose:

```text
Event exists but access is forbidden
```

if that distinction would reveal cross-tenant information.

3.5.10.2 Get Audit Event returns the identical 404/7001 for an event that does not exist, is outside the caller's authorized scope, is a platform event the caller cannot see, or is outside active retention. The service never queries outside the caller's scope to tell these cases apart.

* * *

# 60\. Public Audit DTO Principle

Audit list/detail DTOs must expose only authorized, purposeful fields.

Do not expose:

```text
Encryption Ciphertext

Encryption Nonce

Encryption Authentication Tag

HMAC Secret Information

Partition Key Internals

Cosmos Metadata

Raw Provider / Queue Metadata

Internal Processing State
```

The frontend receives:

```text
Readable Domain Projection
```

not persistence internals.

* * *

# 61\. Internal Publish Contract Input Principle

Business modules publish:

```text
Event Meaning

Business Context

Actor / Resource / Result Context

Changed Fields where applicable
```

They should not construct:

```text
Cosmos Document

Partition Key

Encryption Metadata

Archive Metadata

Retention Metadata
```

Those are Audit-module responsibilities.

* * *

# 62\. Internal Publish Contract Output Principle

Normal callers should need only acknowledgment that the Audit event has been:

```text
Accepted Into Durable Publication Flow
```

Possible result conceptually:

```text
auditEventId

accepted = true

correlationId
```

The caller must not wait synchronously for:

```text
Cosmos write confirmation
```

if the durable asynchronous contract has already accepted the event safely.

* * *

# 63\. Publish Failure Principle

A producing business operation should distinguish between:

```text
Audit publication durably accepted
```

and:

```text
Audit infrastructure unavailable before durable acceptance
```

For security/compliance-critical operations, failure to establish durable Audit publication may require:

```text
Fail Closed
```

depending on the event/policy.

For other cases, approved outbox-based transactional durability should prevent temporary Cosmos availability from breaking the business request.

The detailed internal Publish Audit Event contract will classify these semantics explicitly.

* * *

# 64\. Audit Schema Version

Each Audit document includes:

```text
schema_version
```

This permits:

```text
Backward-Compatible Evolution

Archived Event Interpretation

Migration-Free Historical Reads
```

The query API must tolerate supported historical schema versions and project them into a stable API DTO where practical.

* * *

# 65\. Audit Document Versioning vs Mutation

```text
schema_version
```

does not mean Audit records are mutable.

It identifies:

```text
Which Audit Document Schema Was Used
When The Immutable Event Was Created
```

Historical events retain their original event content.

* * *

# 66\. No Custom Legal Hold API

The current Audit design intentionally does not include:

```text
Create Legal Hold

Release Legal Hold

Update Legal Hold
```

application APIs.

If legal-hold functionality becomes required later, it should be designed explicitly rather than embedded implicitly into ordinary Audit event documents.

* * *

# 67\. Audit Background Jobs Are Not APIs

The following are not part of the API count:

```text
Audit Retention Processing

Audit Archival

Audit Archive Deletion

IP Privacy Reduction

Lifecycle Reconciliation

Retry / Recovery Processing
```

These are:

```text
Cron Jobs

Background Workers

Lifecycle Processes
```

and are documented separately.

* * *

# 68\. Detailed API Specification Template

Each Audit API should use the same detailed platform specification structure.

At minimum include:

```text
API Name

Purpose

Interface Type

API Exposure

Primary Consumer

Transport

HTTP Method / Contract Name

Endpoint

Authentication Requirement

Authorization Requirement

Required Permission

Applicable Scope

Request Headers

Response Headers

Request DTO / Query DTO

Field Validation

Search Filters

Processing Flow

Cosmos Query Strategy

Tenant-Scope Enforcement

PII Projection

Entities / Documents Used

Configuration Used

Constants Used

Utilities / Services Used

Pagination

Sorting

Transaction / Consistency Boundary

Idempotency where applicable

Success HTTP Status

Success Message

Success Response DTO

HTTP Success Response

Internal Failure Conditions

Public Application Error Codes

Internal vs Public Failure Mapping

Complete Frontend-Visible Error Contract

Audit-of-Audit Behavior

Security Considerations

Logging Requirements

Swagger / OpenAPI

Developer Guidelines

API Summary

Final Principle
```

For the internal publication contract also include:

```text
Input Contract

Required / Optional Event Fields

Actor Context

Affected User

Change Structure

Sensitive Data Rules

Event Size Limit

Schema Version

Idempotency / Deduplication

Durable Acceptance Boundary

Outbox / Queue Semantics

Failure Behavior

Caller Responsibility

Audit Module Responsibility
```

* * *

# 69\. API Specification Sequence

Detailed specifications should be created in this order:

```text
3.5.10.1 Search Audit Events

3.5.10.2 Get Audit Event

3.5.10.3 Publish Audit Event
```

Phase 2 later:

```text
3.5.10.4 Request Audit Export

3.5.10.5 Get / Download Audit Export
```

The Phase 2 numbering may be reserved now but those APIs should not be treated as current implementation scope.

* * *

# 70\. API Count Summary

Current phase:

```text
Public HTTP APIs:
2

Internal Application Contracts:
1

Total Current-Phase Contracts:
3
```

Deferred:

```text
Phase 2 Export APIs:
2
```

Potential eventual total:

```text
5
```

* * *

# 71\. Module Boundary Summary

Producing modules own:

```text
Which Business / Security Event Occurred

Module-Specific Event Type

Resource Context

Business-Specific Changed Fields
```

Shared infrastructure owns:

```text
AuditEventContract

AuditContextBuilder

AuditPublisher
```

The shared utility catalogue already defines this common publication infrastructure. :chatgpt-content-reference{index="9"}

Audit owns:

```text
Audit Event Validation

Sensitive Data Policy

Audit Persistence

Deduplication

Partitioning

Immutable Storage

Search

Detail Projection

Retention

Archival

Privacy Reduction

Audit Lifecycle
```

Authorization owns:

```text
Who May Search Audit

Which Tenant Scope May Be Viewed

Whether Cross-Tenant Access Is Allowed

Whether Sensitive Fields May Be Revealed
```

Identity owns:

```text
Authenticated Principal

Session Validity

Current User / Session / Device Context
```

* * *

# 72\. Final Principle

The Audit API surface intentionally separates:

```text
Audit Consumption
        ↓
PUBLIC HTTP APIs

from

Audit Production
        ↓
INTERNAL Durable Application Contract
```

The architecture is:

```text
Business / Security Action
        ↓
Producing Module
        ↓
AuditEventContract
        ↓
AuditPublisher
        ↓
Durable Publication
        ↓
Audit Module
        ↓
Validate / Protect / Deduplicate
        ↓
Cosmos DB
```

Authorized users then consume:

```text
Search Audit Events
        ↓
Get Audit Event
```

under:

```text
Authentication

Authorization

Tenant Isolation

PII Projection

Retention Policy
```

The governing principles are:

```text
Immutable

Append-Only

Durable

Tenant-Aware

Cross-Module

Searchable During Active Retention

Privacy-Aware

PII-Protected

Schema-Versioned

Archive-Ready

Never Directly Written By Business Modules
```

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

A bank auditor must be able to see, for each audited action, the authenticated session, server device, client software and network it came from, an approximate location of that network, and when a live session moved to a different network.

Precise coordinates; alerts or step-up on IP change; geography in Identity tables; client-reported location headers; bank CSV uploads (separate storage account and design); Azure-enforced immutability of releases; any new HTTP API.

Existing Publish and Get contracts receive internal/additive extensions only. No API/status/count change. This amendment is approved and reported implemented locally on feat/audit-request-context (01a19a5, f9305c0, 8abd908, 197e11d, 34f4b3d, 5a76c4f, 100012f); full fresh-database local gate and real DB-IP verification reported passed; not pushed. GitHub CI, infrastructure/deployed and real-provider evidence remain unverified and separate.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].
