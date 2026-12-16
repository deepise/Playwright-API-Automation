---
pageId: "89161729"
title: "3.6.10. Audit"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-23T05:28:52.214Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/89161729/3.6.10.+Audit"
parentId: "4816905"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.10. Audit

|  |
| --- |

## 1\. Purpose

This page is the central data-model and persistence architecture index for the **Audit module**.

The Audit module provides the platform-wide immutable historical record of significant:

```text
Security Events

Authentication Events

Authorization Events

Administrative Changes

Configuration Changes

Business-Critical Changes

Sensitive Data Access

Audit Access

System / Service Actions
```

The Audit module answers questions such as:

```
WHAT happened?

WHEN did it happen?

WHO performed the action?

WAS the action performed by a USER, SYSTEM, or SERVICE?

WHO was affected?

WHICH tenant / bank did the event belong to?

WHICH region / branch applied?

WHICH module produced the event?

WHICH business resource was affected?

WHAT changed?

DID the action succeed, fail, or get denied?

WHICH request / session / device caused it?

WHICH IP / geographic context applied?

WHICH related platform events belong to the same workflow?
```

Audit provides:

```
Immutable Compliance History
```

and must remain separate from:

```
Operational Logs

Application Logs

Security Telemetry

Module Operational History

Notification Delivery Attempts

Login Attempt Enforcement State

Current Business Entity State
```

* * *

## 2\. Audit Data Store

The active Audit store uses:

```
Azure Cosmos DB for NoSQL
```

because Audit records are:

```
Append-only

Document-oriented

Cross-module

Schema-evolving

High-volume over time

Historically retained

Frequently queried by multiple dimensions
```

Audit is intentionally not stored in the operational SQL databases owned by individual business modules.

Conceptually:

```
Identity
Authorization
User Management
Tenant Management
Data Ingestion
Data Aggregation
Data Visualization
Data Export
Notification
Audit
Sales / CRM
System Health
        ↓
Publish Audit Event
        ↓
Durable Audit Ingestion
        ↓
Azure Cosmos DB
```

* * *

## 3\. Audit Document Index

| # | Document Name | Data Store | Purpose | Status | Documentation |
| --- | --- | --- | --- | --- | --- |
| 1 | `audit_events` | Cosmos DB / NoSQL | Stores immutable platform security, business, administrative and compliance audit events | 🟡 To Define | Audit Events |

Total Audit primary document models:

```
1
```

At this stage, no additional Cosmos document types are required.

The following do **not** require separate Audit document collections:

```
Actors

Affected Users

Resources

Changed Fields

Network Context

Device Context

Geo Context

Correlation Context

PII Display Values
```

These are modeled as properties/nested objects within:

```
audit_events
```

* * *

## 4\. Why One Primary Audit Document Model

Audit events are naturally self-contained historical records.

A single event may contain:

```
Event Identity

Event Classification

Actor

Affected User

Tenant Context

Region / Branch Context

Resource

Changed Fields

Request Context

Session Context

Device Context

Network Context

Geo Context

Correlation

Result

Failure Context

Metadata
```

Splitting this information across multiple Cosmos containers would introduce:

```
Cross-container joins

Additional read operations

More RU consumption

More complicated retention

More complicated archival

Greater consistency complexity
```

Cosmos DB should therefore store one denormalized immutable event document per auditable action.

* * *

## 5\. Audit Event Lifecycle

Audit events follow:

```
Business / Security Action
        ↓
Audit Event Created
        ↓
Durable Publication Intent
        ↓
Asynchronous Audit Publisher
        ↓
Cosmos DB Active Store
        ↓
5-Year Active Retention
        ↓
Azure Blob Archive
        ↓
2-Year Archive Retention
        ↓
Permanent Deletion
```

Retention periods must be configurable.

Initial policy:

```
Active Cosmos Retention:
5 years

Archive Retention:
2 additional years

Total Historical Retention:
7 years
```

* * *

## 6\. Immutability

Audit events are immutable.

Allowed operations:

```
INSERT
    → Allowed
```

Normal operations prohibited:

```
UPDATE
    → Never

DELETE
    → Never during active retention
```

Deletion is permitted only through controlled retention processing after:

```
Successful Archive

+

Applicable Retention Period
```

has completed.

Application APIs must not expose:

```
Update Audit Event

Delete Audit Event
```

operations.

* * *

## 7\. Active and Archive Storage

### Active Store

```
Azure Cosmos DB
```

Used for:

```
Normal Audit Search

Investigation

Compliance Review

Security Review

Administrative Review

Tenant Audit Access
```

Active duration:

```
5 years
```

configurable.

* * *

### Archive Store

```
Azure Blob Storage
```

Used for:

```
Long-term compliance archive

Export

Download

On-demand historical retrieval
```

Archive duration:

```
2 years
```

configurable.

Archived data is not part of normal Audit API search.

* * *

## 8\. Archive Organization

Recommended Blob hierarchy:

```
audit/
    <year>/
        <month>/
            <tenant-or-platform>/
                ...
```

Example:

```
audit/
    2026/
        09/
            tenant-123/
                ...
```

Platform events:

```
audit/
    2026/
        09/
            platform/
                ...
```

Recommended archive format:

```
JSON Lines / NDJSON
```

with compression where appropriate:

```
.jsonl.gz
```

* * *

## 9\. Archive Access Model

Archive retrieval is:

```
On Demand
```

not:

```
Normal Real-Time Audit Search
```

Typical future flow:

```
Authorized User Requests Archived Audit Data
        ↓
Archive Retrieval Job
        ↓
Locate Blob Archive
        ↓
Prepare Export
        ↓
Generate Temporary Secure Download
or
Send Through Approved Notification Flow
```

Normal Audit APIs should query only active Cosmos data.

Archive retrieval/export is Phase 2 capability.

* * *

## 10\. Cosmos Capacity Mode

Initial capacity mode:

```
SERVERLESS
```

Reason:

```
Year-1 user population:
≤ 200 users

Audit traffic:
Low average utilization

Workload:
Bursty rather than continuously high-volume

Expected long idle periods:
Yes

Cost optimization:
Important during early adoption
```

Capacity mode must be reviewed using actual runtime metrics.

Potential future evolution:

```
Serverless
    ↓
Provisioned Throughput
    ↓
Autoscale
```

Migration should occur only when actual workload, cost, latency, or throughput requirements justify it.

* * *

## 11\. Year-1 Capacity Assumption

Initial planning assumptions:

```
Active Users:
≤ 200

Planning Audit Volume:
~30,000 events/day

Stress Volume:
~150,000 events/day

Normal Sustained Ingestion:
5–10 events/second

Expected Burst:
25–50 events/second

Stress-Test Burst:
100 events/second
```

These are capacity-planning limits rather than expected everyday traffic.

Typical Audit document size:

```
4–8 KB
```

Maximum allowed event size:

```
64 KB
```

* * *

## 12\. Event Payload Limits

Initial limits:

```
Maximum Audit Event:
64 KB

Maximum Metadata:
16 KB

Maximum Changes Payload:
32 KB
```

Audit must not become a generic payload dump.

Do not store:

```
HTTP Request Body

HTTP Response Body

Complete Database Entity Snapshots

Large Arbitrary JSON Documents

Raw Files

Binary Content
```

Modules should publish only business/security context required for historical Audit purposes.

* * *

## 13\. Cosmos Database / Container Strategy

Exact infrastructure names remain environment-specific and should be defined later through configuration/infrastructure standards.

Conceptually:

```
Cosmos Account
    ↓
Audit Database
    ↓
audit_events Container
```

Recommended logical container:

```
audit_events
```

One container is sufficient for the currently defined Audit model.

Do not create:

```
identity_audit_events

authorization_audit_events

notification_audit_events

tenant_audit_events
```

containers.

All modules publish into the same platform Audit model using:

```
event_category

source_module

tenant context

resource context
```

to distinguish records.

* * *

## 14\. Partition Key

The agreed partition strategy is a synthetic monthly tenant/time key:

```
<tenant-or-platform>|<yyyyMM>
```

Examples:

```
tenant-123|202609

tenant-456|202609

platform|202609
```

Recommended document field:

```
partition_key
```

Cosmos partition path:

```
/partition_key
```

* * *

## 15\. Why Tenant + Monthly Partitioning

The platform requires both:

```
Tenant-Scoped Searches

Cross-Tenant Super Admin Searches
```

and typical searches always contain a time range.

Common query windows include:

```
Last 24 Hours

Last 7 Days

Last 30 Days

Quarter

1 Year

Specific Year

Custom Time Range
```

Plain:

```
/tenant_id
```

would create indefinitely growing tenant/platform partitions.

Plain:

```
/yearMonth
```

would lose tenant query locality.

The synthetic key provides:

```
Tenant locality
+
Bounded partition growth
+
Time-aligned archival
+
Predictable monthly partitions
```

* * *

## 16\. Platform-Level Events

Platform events use:

```
tenant_id = null
```

and:

```
partition_key = platform|<yyyyMM>
```

Example:

```
platform|202609
```

This includes events such as:

```
Super Admin platform configuration

Global Authorization configuration

System jobs

Platform security activity

Service-generated events
```

* * *

## 17\. Tenant Isolation

Tenant isolation is mandatory.

Bank users may query only:

```
Their own tenant's Audit events
```

Super Admin may perform:

```
Cross-Tenant Audit Searches
```

through explicitly privileged APIs/repository methods.

Tenant isolation must be enforced through:

```
Authorization

Repository Query Contracts

Tenant Context

Audit Access Policy
```

not merely through frontend filtering.

* * *

## 18\. Audit Consumers

Initial Audit consumers:

```
Super Admin

Bank Auditor

Bank Directors / CxOs

Compliance Users

Platform Support

Internal Security / Operations
```

Authorization determines:

```
Which tenant(s)

Which event categories

Which sensitive fields

Which date ranges

Which export capabilities
```

each actor may access.

* * *

## 19\. Event Classification

Every Audit event should have both:

```
event_category
```

and:

```
source_module
```

These are intentionally separate.

### `event_category`

Represents:

```
Platform-wide Audit taxonomy
```

Examples:

```
IDENTITY

AUTHORIZATION

NOTIFICATION

USER_MANAGEMENT

TENANT_MANAGEMENT
```

Values come from:

```
AUDIT_EVENT_CATEGORY
```

* * *

### `source_module`

Represents:

```
The module/service that produced the event
```

Examples:

```
identity

authorization

notification
```

These values may often correspond closely to `event_category`, but they represent different semantics.

* * *

## 20\. Actor Model

Every event identifies how the action was initiated.

Actor types:

```
USER

SYSTEM

SERVICE
```

Recommended structure:

```
actor
    actor_type
    actor_user_id
    actor_service
```

Examples:

User action:

```
actor_type = USER
actor_user_id = U100
actor_service = null
```

System action:

```
actor_type = SYSTEM
actor_user_id = null
actor_service = null
```

Service action:

```
actor_type = SERVICE
actor_user_id = null
actor_service = NOTIFICATION_WORKER
```

This distinguishes user-triggered activity from automated processing without requiring an additional:

```
is_system_generated
```

flag.

* * *

## 21\. Affected User

`affected_user_id` is a first-class optional Audit property.

Example:

```
Bank HR Head U100
assigns role
to U200
```

Audit context:

```
actor_user_id = U100

affected_user_id = U200
```

Self-service example:

```
User U100 changes own password

actor_user_id = U100

affected_user_id = U100
```

System example:

```
Temporary role expires automatically

actor_type = SYSTEM

affected_user_id = U200
```

This supports direct:

```
Affected User Search
```

without relying on metadata parsing.

* * *

## 22\. Resource Model

Affected business resources use:

```
resource_type

resource_id
```

Examples:

```
USER / U100

ROLE / R100

USER_ROLE_ASSIGNMENT / URA500

NOTIFICATION_TEMPLATE / NT100

TENANT / T100
```

Do not introduce parent-resource fields until a real query requirement exists.

* * *

## 23\. Changed Fields Model

Audit stores:

```
Changed Fields Only
```

not full entity snapshots.

Recommended structure:

```json
{
  "changes": [
    {
      "field": "status",
      "before": "ACTIVE",
      "after": "SUSPENDED"
    },
    {
      "field": "roleCode",
      "before": "BRANCH_MANAGER",
      "after": "REGIONAL_MANAGER"
    }
  ]
}
```

Benefits:

```
Smaller documents

Lower RU usage

Lower storage

Clear UI rendering

Clear export model

Simpler field-level redaction
```

* * *

## 24\. Sensitive Data in Changes

Sensitive fields must be:

```
Removed

Encrypted

Masked
```

according to platform data-classification policy before the Audit event reaches Cosmos.

Audit must never contain:

```
Passwords

Password Hashes

Password History Hashes

OTP Values

Refresh Tokens

Reset Tokens

Invitation Tokens

Cryptographic Keys

Signing Keys

API Secrets

Provider Credentials

Push Tokens
```

* * *

## 25\. PII Handling

Audit may contain selected PII where required for historical traceability.

### Email

Store:

```
email_encrypted

email_masked
```

Example:

```
email_masked =
h***k@example.com
```

No email hash is required because Audit searches should use:

```
user_id
```

rather than email address.

Only explicitly authorized privileged users may decrypt full email values.

* * *

### User Display Name

Store:

```
masked historical display name
```

plus:

```
user_id
```

Do not store encrypted full display name unless a future compliance requirement requires it.

* * *

### Tenant / Region / Branch Names

May remain plaintext snapshots.

Store IDs and names where applicable:

```
tenant_id
tenant_name

region_id
region_name

branch_id
branch_name
```

This preserves historical readability even after future renames or tenant offboarding.

* * *

## 26\. IP Address Handling

Audit stores three IP representations:

```
ip_address_encrypted

ip_address_masked

ip_address_hash
```

Example masked IPv4:

```
203.0.113.xxx
```

`ip_address_hash` is deterministic and supports long-term correlation without requiring exposure of the original IP.

* * *

## 27\. IP Investigation Window

The full-IP investigation access window is configurable.

Recommended starting value:

```
90 days
```

Conceptually:

```
First 90 Days
    ↓
Authorized Security / Super Admin path
may decrypt full IP

After Investigation Window
    ↓
Consumers receive only:
masked IP
+
deterministic hash
```

Because Audit documents are immutable:

```
The original Cosmos event is not modified after 90 days.
```

Instead:

```
Access policy
```

controls whether full encrypted IP may be decrypted.

* * *

## 28\. Geographic Context

Audit may preserve:

```
country

region_state

city
```

Do not persist:

```
latitude

longitude
```

Geo information represents:

```
Observed request/security context
```

and must not be treated as authoritative user location.

* * *

## 29\. Device / Client Context

Audit may store:

```
browser

operating_system

device_type
```

in plaintext.

`client_device_id` should be stored using protected representations according to platform encryption policy.

`session_id` remains:

```
Plain opaque identifier
```

because it is an explicit Audit search dimension.

* * *

## 30\. Event Result

Audit captures significant:

```
Successful Actions

Failed Actions

Denied Actions
```

using:

```
AUDIT_EVENT_RESULT
```

Examples:

```
SUCCESS

FAILED

DENIED
```

Examples of events:

```
LOGIN_SUCCEEDED

LOGIN_FAILED

ROLE_ASSIGNED

ROLE_ASSIGNMENT_FAILED

ACCESS_DENIED
```

* * *

## 31\. Read Auditing Policy

Ordinary read operations are not audited.

Do not create Audit events for routine operations such as:

```
Dashboard viewed

User list viewed

Role list viewed

Normal entity fetched
```

Sensitive reads should be audited.

Examples:

```
Audit search performed

Audit event explicitly viewed

Audit export requested

Sensitive report downloaded

Sensitive security configuration viewed
```

The originating module determines which read actions are sufficiently sensitive to require Audit.

* * *

## 32\. Auditing Audit Access

Audit access itself is auditable.

Recommended behavior:

```
Audit Search/List
    → One AUDIT_SEARCH_PERFORMED event

Explicit Audit Event Detail View
    → AUDIT_EVENT_VIEWED

Audit Export
    → AUDIT_EXPORT_REQUESTED
    → AUDIT_EXPORT_COMPLETED
```

Do not emit:

```
One Audit event for every row returned by an Audit search.
```

Example:

```
Search returns 1,000 events
```

Correct:

```
1 AUDIT_SEARCH_PERFORMED event
```

not:

```
1,000 view events
```

* * *

## 33\. Event Identity

Every Audit event has a source-generated globally unique:

```
event_id
```

The same value should be used as the Cosmos document:

```
id
```

Conceptually:

```
event_id generated by source/outbox
        ↓
Audit ingestion
        ↓
Cosmos document id = event_id
```

This provides:

```
Immutable identity

Natural idempotency

Duplicate prevention
```

without introducing multiple unrelated event identifiers.

* * *

## 34\. Idempotency

Audit ingestion is:

```
At Least Once
```

and therefore must support idempotency.

If the publisher retries:

```
event_id = EVT100
```

Audit must not create:

```
Two immutable Audit records
```

for the same source event.

Conceptually:

```
Same event_id
        ↓
Existing Cosmos document
        ↓
Treat as duplicate publication
```

* * *

## 35\. Schema Version

Every Audit document must include:

```
schema_version
```

Example:

```
schema_version = 1
```

Historical records are not rewritten when the Audit schema evolves.

Consumers must support the schema versions they understand.

* * *

## 36\. Event Timestamps

Audit uses at least two timestamps.

### `occurred_at`

Represents:

```
When the business/security action actually happened
```

### `recorded_at`

Represents:

```
When the Audit event was successfully persisted
in Cosmos DB
```

Example:

```
occurred_at
    = 2026-09-25T10:00:00.100Z

recorded_at
    = 2026-09-25T10:00:02.850Z
```

The difference may be used to monitor:

```
Audit publication latency
```

* * *

## 37\. Correlation

Audit preserves:

```
correlation_id
```

across module boundaries.

Example:

```
Invite User
    ↓
Identity.USER_INVITED

    ↓ same correlation_id

Authorization.ROLE_ASSIGNED

    ↓ same correlation_id

Notification.NOTIFICATION_CREATED
```

This allows one end-to-end business workflow to be reconstructed.

* * *

## 38\. Request / Trace Context

Where available, Audit may preserve:

```
request_id

correlation_id

trace_id

session_id
```

These values assist:

```
Troubleshooting

Security Investigation

Distributed Trace Correlation

Cross-Module Reconstruction
```

* * *

## 39\. Audit Search Patterns

Initial supported query dimensions:

```
Tenant

Actor User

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

All normal Audit searches should include a bounded time range.

Typical windows:

```
24 Hours

7 Days

30 Days

Quarter

1 Year

Specific Year

Custom Period
```

* * *

## 40\. Cosmos Indexing Policy

Index first-class fields required by supported queries.

Recommended indexed fields include:

```
partition_key

tenant_id

actor.user_id

affected_user_id

event_type

event_category

source_module

resource_type

resource_id

correlation_id

session_id

occurred_at

recorded_at

result
```

Avoid broadly indexing large or sensitive properties unless a concrete search requirement exists.

Candidates for exclusion include:

```
changes

metadata

email_encrypted

ip_address_encrypted

user_agent

large contextual objects
```

This reduces:

```
Write RU

Index Storage

Long-term Cosmos Cost
```

* * *

## 41\. Durable Audit Publication

Business modules must not synchronously depend on Cosmos availability for normal transactional completion.

The required model is:

```
Business Transaction
        ↓
Commit Business State
+
Durably Persist Audit Publication Intent
        ↓
Return Business Success
        ↓
Background Audit Publisher
        ↓
Cosmos DB
```

Audit publication must not be:

```
Fire-and-forget
```

The design requires:

```
Durable asynchronous publication

At-least-once delivery

Idempotent Audit ingestion
```

The exact transactional outbox implementation belongs to application/infrastructure design.

* * *

## 42\. Audit Publication Failure

If Audit publication repeatedly fails:

```
Retry
    ↓
Dead-Letter Queue
    ↓
Operational Alert
    ↓
Replay / Recovery
```

Audit event loss must be treated as a high-severity operational condition.

Failure of Cosmos persistence should not silently discard compliance events.

* * *

## 43\. Audit Ordering

Strict global ordering is not required.

Ordering is reconstructed using:

```
occurred_at

event_id

correlation_id
```

No platform-wide sequential event number is required.

This avoids unnecessary coordination across independently scalable modules/services.

* * *

## 44\. Module Ownership Boundary

Business modules own:

```
WHAT happened

WHY it is auditable

Business-specific event type

Business-specific metadata

Changed fields
```

Shared Audit infrastructure owns:

```
Common Audit contract

Context building

Redaction

Publishing

Durable delivery contract
```

Audit module owns:

```
Immutable persistence

Idempotent ingestion

Audit querying

Tenant isolation

PII presentation policy

Retention

Archive lifecycle

Audit-access auditing

Future export
```

* * *

## 45\. Audit vs Operational History

Audit must not replace module operational history.

Examples:

```
Identity.login_attempts
    → Operational security state/history

notification_delivery_attempts
    → Provider operational history

Audit.audit_events
    → Immutable significant historical record
```

Not every operational event belongs in Audit.

For example:

```
Every FCM retry
    → Not Audit

Every email provider attempt
    → Not Audit

Every successful authorization check
    → Not Audit
```

Significant events such as:

```
Repeated authentication failure

Access denied

Role assignment

User suspension

Notification configuration change

Sensitive Audit access
```

may belong in Audit.

* * *

## 46\. Tenant Offboarding

Tenant offboarding does not remove Audit history.

Conceptually:

```
Tenant Offboarded
        ↓
Operational Tenant Data
may be deactivated / removed according to policy

Audit History
        ↓
Remains until Audit retention completes
```

This is why Audit should snapshot relevant:

```
tenant_name

region_name

branch_name
```

rather than relying exclusively on live tenant records.

* * *

## 47\. No Legal-Hold Model Yet

No custom application-level legal-hold capability is included in the current Audit document structure.

If legal-hold requirements arise later, they should be designed deliberately rather than overloading the Audit event model now.

* * *

## 48\. No SIEM Integration Yet

Phase 1 uses:

```
Cosmos DB
```

as the compliance Audit store.

No current requirement exists to publish Audit events to:

```
Microsoft Sentinel

External SIEM

Third-Party Security Analytics
```

The design should not prevent future integration, but no SIEM-specific properties are required now.

* * *

## 49\. Audit Export

Audit export is:

```
Phase 2
```

Potential formats may include:

```
CSV

Excel

PDF

Archive Download
```

Export should not require changing the core `audit_events` document model.

* * *

## 50\. Retention Processing

Retention must not rely solely on Cosmos TTL because the platform must archive before deleting active data.

Required lifecycle:

```sql
Audit Event reaches Active Retention Limit
        ↓
Export / Archive Successfully
        ↓
Verify Archive
        ↓
Delete from Active Cosmos
```

Then:

```sql
Archived Event reaches Archive Retention Limit
        ↓
Delete from Archive
```

All periods are configurable.

* * *

## 51\. Cosmos TTL

Container-level automatic TTL should not be used as the authoritative:

```
5-Year Active Retention
```

mechanism if it could delete an event before archival is confirmed.

Retention/deletion should be handled through controlled Audit lifecycle processing.

TTL may only be introduced later where it cannot bypass archival guarantees.

* * *

## 52\. Cosmos Physical Design Summary

```
Azure Cosmos DB for NoSQL
│
└── Audit Database
    │
    └── audit_events
        │
        ├── Partition Key:
        │   <tenant-or-platform>|<yyyyMM>
        │
        ├── Capacity:
        │   Serverless initially
        │
        ├── Retention:
        │   5 years active
        │
        ├── Immutable:
        │   Yes
        │
        └── Archive:
            Azure Blob Storage
            +
            2 years
```

* * *

## 53\. Data Model Summary

```
Audit Module
│
└── audit_events
      │
      ├── Identity
      ├── Classification
      ├── Actor
      ├── Affected User
      ├── Tenant / Region / Branch
      ├── Resource
      ├── Changed Fields
      ├── Request / Correlation Context
      ├── Session / Device Context
      ├── IP / Geo Context
      ├── Result
      ├── Metadata
      ├── Schema Version
      └── Timestamps
```

Total primary Audit document models:

```
1
```

* * *

## 54\. Documentation Status

| Document | Status |
| --- | --- |
| `audit_events` | ⬜ Pending Detailed Definition |

* * *

## 55\. Detailed Audit Document Standard

The detailed `audit_events` page should contain:

```
1. Document Name

2. Purpose

3. Cosmos Document Structure

4. Property Definitions

5. Example Documents

6. Event Identity / Idempotency

7. Partitioning

8. Actor Model

9. Tenant Context

10. Resource Context

11. Change Model

12. PII / Encryption / Masking

13. Network / Geo Context

14. Correlation / Session Context

15. Result / Failure Model

16. Payload Limits

17. Indexing Policy

18. Immutability

19. Retention

20. Archive Lifecycle

21. Module Boundaries

22. Security Requirements

23. Developer Guidelines

24. Document Summary
```

Because this is Cosmos DB rather than SQL, use a JSON/document-oriented schema instead of the SQL table-definition format used by Identity, Authorization, and Notifications.

* * *

## 56\. Final Principle

The Audit platform should follow:

```
Business / Security Action
        ↓
Module Determines Audit Significance
        ↓
Shared Audit Contract
        ↓
Sensitive Data Protection
        ↓
Durable Asynchronous Publication
        ↓
Idempotent Audit Ingestion
        ↓
Immutable Cosmos Event
        ↓
5-Year Active Retention
        ↓
2-Year Blob Archive
        ↓
Controlled Deletion
```

The resulting Audit capability must remain:

```
Immutable

Tenant-Isolated

Cross-Module

Correlation-Aware

Security-Aware

PII-Aware

Idempotent

Durable

Queryable

Cost-Conscious

Retention-Managed

Archive-Ready

Microservice-Ready
```

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

3.6.10.1 Audit Events: request\_context.device\_id (string, nullable), request\_context.trace\_id (filled), network\_context.geo\_source (string ≤ 40, nullable). No index change; no backfill (geography is never derived retroactively). 3.6.10 summarizes and links this change. Get Audit Event: geo.source (read-only); request deviceId under the existing scoped disclosure; SESSION\_IP\_CHANGED metadata: previousIpMasked and firstSeenAt for any permitted reader, previousIpHash only under the network.ipHash privileged projection (3.6).

3.6.10.1 is authoritative for detailed fields, projections and additive compatibility. No new physical entity, collection or HTTP API. The reference dataset is operational input in private Blob Storage, not an Identity table.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].
