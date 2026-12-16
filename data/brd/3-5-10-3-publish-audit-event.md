---
pageId: "97091585"
title: "3.5.10.3. Publish Audit Event"
spaceKey: "MIDAS"
version: 16
lastModified: "2026-12-01T15:20:41.829Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/97091585/3.5.10.3.+Publish+Audit+Event"
parentId: "90308696"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.10. Audit API Index"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.10.3. Publish Audit Event

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# 1\. Contract Name

Publish Audit Event

* * *

# 2\. Purpose

The Publish Audit Event contract provides the standard internal mechanism through which platform modules submit immutable Audit events.

It is responsible for:

```text
Accepting standardized Audit event intent

Combining module-specific event semantics
with common request / actor context

Validating required Audit fields

Validating shared Audit taxonomy

Validating module-owned event type

Normalizing common identifiers/context

Protecting sensitive information

Rejecting prohibited secret fields

Applying PII protection policy

Applying changed-field protection

Generating / validating audit_event_id

Applying schema_version

Building the Audit partition key

Enforcing event-size limits

Submitting the event to durable asynchronous Audit ingestion

Supporting idempotent delivery / deduplication

Returning durable-acceptance acknowledgment
to the producing module
```

The contract does not require the producing module to wait for:

```text
Final Cosmos DB persistence
```

after the event has been safely accepted into the platform's durable Audit publication mechanism.

* * *

# 3\. Interface Type

```text
Internal Application Contract
```

This is not a frontend HTTP endpoint.

* * *

# 4\. API Exposure

```text
INTERNAL
```

* * *

# 5\. Primary Consumers

Every auditable backend module may use this contract.

Examples:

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

* * *

# 6\. Transport

Current modular-monolith transport:

```text
In-Process Application Contract
+
Durable Asynchronous Publication
```

Conceptually:

```text
Business Module
        ↓
AuditPublisher
        ↓
Durable Outbox / Queue Boundary
        ↓
Audit Processing
        ↓
Cosmos DB
```

It is deliberately not:

```text
Business Module
        ↓ HTTP
/api/internal/audit
```

in the current architecture.

* * *

# 7\. Contract Entry Point

Recommended abstraction:

```typescript
AuditPublisher.publish(event)
```

or equivalent.

The shared utility design already establishes `AuditPublisher` as the reusable publication abstraction. :chatgpt-content-reference{index="1"}

* * *

# 8\. Shared Components

The publication flow uses:

```text
AuditEventContract

AuditContextBuilder

AuditPublisher
```

The shared utilities already define these platform-wide responsibilities. :chatgpt-content-reference{index="2"}

* * *

# 9\. Producer Responsibility

The producing module is responsible for:

```text
Selecting the correct module-specific event type

Selecting the appropriate global event category

Selecting the event result

Providing affected-resource context

Providing affected_user_id where applicable

Providing changed fields where applicable

Providing business metadata where approved

Publishing at the correct point in the business lifecycle

Avoiding prohibited secrets
```

The producer must not implement:

```text
Cosmos persistence

Audit partition construction

Audit encryption mechanics

Long-term retention

Archive handling

IP aging/privacy reduction

Audit document mutation
```

* * *

# 10\. Audit Module Responsibility

Audit infrastructure is responsible for:

```text
Validating common structure

Normalizing common context

Validating schema version

Protecting PII

Redacting prohibited fields

Encrypting configured sensitive fields

Masking configured fields

Hashing configured correlation fields

Building partition key

Enforcing payload size

Deduplicating publication

Persisting immutable event

Managing active retention

Managing archival

Managing privacy reduction
```

* * *

# 11\. Contract Input

Conceptually:

```typescript
interface AuditEventContract {
  auditEventId?: string;

  schemaVersion?: string;

  eventCategory: string;

  eventType: string;

  result: 'SUCCESS' | 'FAILED' | 'DENIED';

  sourceModule: string;

  actor?: {
    actorType: 'USER' | 'SYSTEM' | 'SERVICE';
    actorId?: string;
    displayName?: string;
    email?: string;
  };

  affectedUserId?: string;

  tenantId?: string;
  tenantName?: string;

  regionId?: string;
  regionName?: string;

  branchId?: string;
  branchName?: string;

  resourceType?: string;
  resourceId?: string;

  sessionId?: string;

  device?: {
    deviceId?: string;
    clientDeviceId?: string;
    deviceType?: string;
    platformType?: string;
    browserName?: string;
    browserVersion?: string;
    osName?: string;
    osVersion?: string;
    userAgent?: string;
  };

  network?: {
    ipAddress?: string;
  };

  geo?: {
    country?: string;
    region?: string;
    city?: string;
  };

  changes?: Array<{
    field: string;
    before?: unknown;
    after?: unknown;
  }>;

  requestId?: string;
  correlationId?: string;
  traceId?: string;

  occurredAt?: string;

  metadata?: Record<string, unknown>;
}
```

This is conceptual.

The final TypeScript interface should align with the finalized Audit document model.

* * *

# 12\. Required Fields

At minimum, publication should require:

```text
eventCategory

eventType

result

sourceModule

actorType

occurredAt
```

or allow infrastructure to safely derive:

```text
occurredAt
```

from platform UTC time.

Additional required fields may depend on event type.

Example:

```text
USER_STATUS_CHANGED
```

should normally include:

```text
resourceType = USER

resourceId

affectedUserId

changes[]
```

* * *

# 13\. Event Category

Use the global:

```text
AUDIT_EVENT_CATEGORY
```

The shared constant catalogue owns the common Audit taxonomy. :chatgpt-content-reference{index="3"}

Examples:

```text
IDENTITY

AUTHORIZATION

USER_MANAGEMENT

TENANT_MANAGEMENT

NOTIFICATION
```

Producing modules must not invent ad hoc category strings.

* * *

# 14\. Event Type

Each module owns its module-specific:

```text
*_AUDIT_EVENT_TYPE
```

catalogue.

Example:

```text
IDENTITY_AUDIT_EVENT_TYPE.LOGIN_SUCCEEDED

AUTHORIZATION_AUDIT_EVENT_TYPE.ROLE_ASSIGNED
```

The shared layer owns the event shape, while each business module owns which events it can generate. :chatgpt-content-reference{index="4"}

* * *

# 15\. Event Result

Use:

```text
AUDIT_EVENT_RESULT
```

values:

```text
SUCCESS

FAILED

DENIED
```

These shared meanings are already defined globally. :chatgpt-content-reference{index="5"}

* * *

# 16\. Actor Type

Use:

```text
AUDIT_ACTOR_TYPE
```

values:

```text
USER

SYSTEM

SERVICE
```

The shared constants define these globally. :chatgpt-content-reference{index="6"}

* * *

# 17\. Actor Context

Actor represents:

```text
Who initiated the audited action?
```

Examples:

```text
USER
    → authenticated human user

SYSTEM
    → platform-generated action

SERVICE
    → identifiable backend/service actor
```

Do not infer:

```text
actorType = SYSTEM
```

merely because:

```text
tenantId = NULL
```

A platform-level action may still be user-triggered.

* * *

# 18\. Common Context Auto-Population

`AuditContextBuilder` should populate common context from:

```text
RequestContext

AuthenticatedPrincipal
```

where available.

The shared utility design explicitly says modules should not manually recreate:

```text
actor

IP

session

device

correlation ID

timestamp
```

for every event. :chatgpt-content-reference{index="7"}

* * *

# 19\. RequestContext Usage

Common context may include:

```text
requestId

correlationId

traceId

actorUserId

actorType

tenantId

sessionId

deviceId

ipAddress

userAgent
```

The shared RequestContext already exists specifically so modules do not independently parse these values. :chatgpt-content-reference{index="8"}

* * *

# 20\. AuthenticatedPrincipal Usage

For authenticated user actions, derive where possible:

```text
actorId

sessionId

deviceId

activeTenantId

activeRegionId

activeBranchId
```

from:

```text
AuthenticatedPrincipal
```

rather than trusting business payload fields.

The shared authenticated principal is intended to provide authenticated identity/session context, not permissions. :chatgpt-content-reference{index="9"}

* * *

# 21\. Affected User

Use:

```text
affectedUserId
```

when the event directly affects another user.

Example:

```text
Actor:
HR100

Event:
USER_SUSPENDED

Affected User:
U200
```

Do not force consumers to derive this from:

```text
metadata
```

if the relationship is a first-class event concept.

* * *

# 22\. Resource Context

Use:

```text
resourceType

resourceId
```

to identify the principal business/security resource affected by the event.

Examples:

```text
USER / U200

ROLE / ROLE-123

SESSION / SESSION-456

TENANT / TENANT-789
```

* * *

# 23\. Correlation Context

Preserve:

```text
correlationId

requestId

traceId
```

where available.

This allows one business operation to be traced across:

```text
Identity

Authorization

Notifications

Audit

other modules
```

* * *

# 24\. Session Context

For authenticated actions:

```text
sessionId
```

should be included where available and meaningful.

Do not include:

```text
Access Token

Refresh Token
```

* * *

# 25\. Device Context

Relevant device context may include:

```text
deviceId

deviceType

platformType

browserName

browserVersion

osName

osVersion

userAgent
```

The shared user-agent utility already normalizes common browser/OS/device fields. :chatgpt-content-reference{index="10"}

* * *

# 26\. `clientDeviceId`

Where required for Audit investigation, `clientDeviceId` may be provided to Audit infrastructure.

It must then be handled according to the established Audit sensitive-data policy.

It must not be stored in plaintext merely because the producer supplied it.

* * *

# 27\. Network Context

Client IP must come from:

```text
Trusted Server / Proxy Context
```

using:

```text
getClientIp()
```

The shared utility explicitly states that arbitrary client-supplied `X-Forwarded-For` must not be trusted. :chatgpt-content-reference{index="11"}

* * *

# 28\. Geo Context

Allowed Audit geo context:

```text
Country

Region / State

City
```

Do not publish:

```text
Latitude

Longitude
```

into the Audit event under the finalized Audit geo policy.

* * *

# 29\. Changes Array

For mutations, use:

```text
changes[]
```

containing changed fields only.

Example:

```json
[
  {
    "field": "status",
    "before": "ACTIVE",
    "after": "SUSPENDED"
  }
]
```

Do not submit:

```text
Full User Object Before

Full User Object After
```

when only one or two values changed.

* * *

# 30\. Sensitive Changed Fields

If a changed field is sensitive:

```text
changes[]
```

should preserve the structural change but allow Audit protection policy to:

```text
Mask

Encrypt

Redact
```

the values.

Example conceptual producer input:

```json
{
  "field": "email",
  "before": "old@example.com",
  "after": "new@example.com"
}
```

Audit infrastructure may persist:

```text
Encrypted + Masked Representations
```

according to the Audit PII policy.

The producing module should not invent its own encryption format.

* * *

# 31\. Metadata

`metadata` is intended for:

```text
Event-Specific Structured Context
```

that does not merit a first-class global field.

Examples:

```text
reasonCode

policyDecision

approvalId

businessOperationSubtype
```

Metadata must not become:

```text
A generic dumping ground

Raw request body

Raw response body

Entire database entity snapshot
```

* * *

# 32\. Prohibited Values

Audit events must never contain secrets such as:

```text
Password

Current Password

New Password

OTP

OTP Verifier

Access Token

Refresh Token

Refresh Token Hash

Invitation Token

Reset Token

Private Key

API Key

Client Secret

Connection String

Cookie / Authorization Header
```

The shared logging redaction utility already identifies these categories as prohibited sensitive keys. :chatgpt-content-reference{index="12"}

* * *

# 33\. Safe Serialization

Before durable publication, event payloads should pass through:

```text
safeJsonSerialize()
```

and/or:

```text
SensitiveDataRedactor
```

as appropriate.

The shared utility catalogue already defines `safeJsonSerialize()` as a serializer that excludes prohibited sensitive data. :chatgpt-content-reference{index="13"}

* * *

# 34\. Request / Response Body Capture

Do not support:

```text
requestBody

responseBody
```

as generic Audit fields.

If a meaningful business change needs auditing:

```text
Promote the relevant fields into structured Audit context
```

rather than storing the transport payload.

* * *

# 35\. Event Payload Size

Audit publication must enforce the configured maximum Audit event size.

The exact maximum value should come from the finalized Audit configuration.

Do not hard-code the size in:

```text
AuditPublisher

Business Modules

Controllers
```

If the serialized event exceeds the configured limit:

```text
Reject publication
```

or apply only an explicitly approved safe-truncation strategy.

Do not silently drop arbitrary fields.

* * *

# 36\. Event Size Failure

Recommended internal failure classification:

```text
AUDIT_EVENT_TOO_LARGE
```

This is an internal contract failure, not a frontend `700x` HTTP error because Publish Audit Event is not a public API.

The producing module should receive a typed internal failure.

* * *

# 37\. `auditEventId`

Each event has a first-class:

```text
auditEventId
```

Recommended behavior:

```text
Generate once before durable publication
```

so:

```text
Outbox Retry

Queue Redelivery

Worker Retry
```

all carry the same event identifier.

This enables:

```text
Deduplication
```

* * *

# 38\. Who Generates `auditEventId`

Preferred:

```text
Shared Audit publication infrastructure
```

generates it before the event enters the durable boundary.

The producing business module should not need to manually generate an ID for normal publication.

However, infrastructure should preserve a supplied valid `auditEventId` when replay/recovery requires it.

Current producers generate UUIDv4 ids. Ids are not time-ordered, do not encode the partition, and are unique only within a partition. A valid id is any non-blank string of at most 255 characters containing none of `/ \ ? #`; the read APIs accept the same contract.

* * *

# 39\. Schema Version

Every event should carry:

```text
schemaVersion
```

The Audit module owns the current event-document schema version.

The producer should normally not hard-code:

```text
"v1"
```

inside business logic.

Preferred:

```text
AuditPublisher
    → injects current schema version
```

* * *

# 40\. `occurredAt`

Represents:

```text
When the audited business/security action occurred
```

Use UTC.

For normal synchronous publication:

```text
occurredAt
    → current UTC at the event-producing point
```

If a legitimate delayed event is published:

```text
preserve actual event occurrence time
```

where known.

* * *

# 41\. Publication Timestamp vs Occurrence Timestamp

Do not confuse:

```text
occurredAt
```

with:

```text
persistedAt / ingestedAt
```

Conceptually:

```text
occurredAt
    → business event time

ingestedAt
    → Audit processing/storage time
```

The Audit module may record ingestion metadata internally if required.

* * *

# 42\. Partition Key

The producer does not provide:

```text
partitionKey
```

Audit builds:

```text
<tenant-or-platform>|<yyyyMM>
```

using:

```text
tenantId

occurredAt
```

Example:

```text
tenant-123|202610
```

or:

```text
PLATFORM|202610
```

* * *

# 43\. Tenantless Events

If:

```text
tenantId = NULL
```

the Audit module uses the platform partition designation.

This is valid for:

```text
Platform Actions

Pre-Tenant Actions

System Actions

Cross-Tenant Platform Operations
```

Actor type remains independent.

* * *

# 44\. Partition Key Must Not Be Caller-Controlled

Producing modules must never submit arbitrary:

```text
partition_key
```

because that could:

```text
Break Tenant Isolation

Break Query Locality

Corrupt Retention Processing

Create Hot/Incorrect Partitions
```

* * *

# 45\. PII Protection

Audit infrastructure owns PII treatment.

Depending on field policy it may store:

```text
Plain

Masked

Encrypted

Encrypted + Masked

Hashed
```

representations.

Producing modules should provide the legitimate raw business value only where the Audit contract permits it.

They must not implement ad hoc masking that destroys required compliance detail unless explicitly directed by the contract.

* * *

# 46\. Email Protection

Where email is Audit-approved:

```text
Audit infrastructure
    → stores encrypted value
    → stores masked representation
```

according to the finalized Audit policy.

Do not require every module to call encryption directly.

* * *

# 47\. IP Protection

On ingestion, the Audit module may initially preserve:

```text
Full IP
```

for the investigation window.

It should additionally generate:

```text
Deterministic IP Hash
```

according to the Audit policy.

Long-term privacy reduction occurs later through Audit lifecycle processing.

* * *

# 48\. Client Device Protection

Where:

```text
clientDeviceId
```

is included:

```text
Audit infrastructure
    → applies configured encryption/protection
```

Do not let business modules store their own ciphertext schema.

* * *

# 49\. Encryption Keys

Encryption/HMAC keys are provided through the approved:

```text
SecretProvider

Azure Key Vault
```

pattern.

Producing modules must never receive Audit encryption keys merely to publish events.

* * *

# 50\. Durable Publication Boundary

The critical success criterion for `AuditPublisher.publish()` is:

```text
Event has been durably accepted for Audit processing
```

not:

```text
Cosmos document is already visible
```

Conceptually:

```text
Business Operation
        ↓
Audit Event Prepared
        ↓
Durable Outbox / Queue Acceptance
        ↓
publish() Success
        ↓
Audit Worker
        ↓
Cosmos Persistence
```

* * *

# 51\. Why Publication Is Asynchronous

Cosmos availability must not become part of every transactional business request.

This reduces coupling between:

```text
Business Availability

and

Audit Storage Availability
```

while preserving durability.

* * *

# 52\. Outbox-Style Reliability

For events tied to a SQL transactional business operation, prefer:

```text
Business State Change
+
Durable Audit Publication Record
```

within the same reliability boundary where feasible.

Conceptually:

```text
Begin Transaction

Business Mutation

Create Durable Outbox Audit Message

Commit

Worker
    ↓
AuditPublisher / Audit Processing
    ↓
Cosmos
```

The precise outbox implementation belongs to infrastructure.

* * *

# 53\. Fail-Closed Security Operations

Some operations may be classified as:

```text
Audit-Critical
```

where the business action must not complete unless Audit publication can be durably established.

Examples may include:

```text
Certain privileged administrative actions

Security-policy changes

Compliance-significant operations
```

This policy must be explicit.

Do not make every ordinary audited event fail closed by default.

* * *

# 54\. Audit Criticality

I recommend allowing the internal publisher call to carry or derive an internal publication criticality:

```text
REQUIRED

BEST_EFFORT
```

or equivalent.

However, this classification should be standardized by platform policy rather than chosen ad hoc by every developer.

If such a constant does not already exist in your Audit design, treat this as a future refinement rather than inventing it silently in implementation.

* * *

# 55\. Normal Publication Success Result

Recommended contract output:

```typescript
interface AuditPublishResult {
  auditEventId: string;

  accepted: true;

  correlationId?: string;
}
```

Meaning:

```text
accepted = true
```

indicates:

```text
Durable Audit publication has been established
```

not necessarily:

```text
Cosmos persistence completed
```

* * *

# 56\. Publication Result Example

```json
{
  "auditEventId":
    "ae7d5c41-65f4-44e7-9ef1-321f296f78bb",

  "accepted": true,

  "correlationId":
    "9f04a778-c6f4-4c81-9ce3-e0eef95e212e"
}
```

This is:

```text
Internal application data
```

not an HTTP response envelope.

* * *

# 57\. No HTTP Success Envelope

Because this is an internal application contract, do not wrap it in:

```json
{
  "httpStatus": 200,
  "message": "...",
  "traceId": "...",
  "data": {}
}
```

The platform HTTP SuccessResponseInterceptor contract applies only at HTTP boundaries.

* * *

# 58\. Internal Failure Contract

Internal publication should use:

```text
Typed Errors / Result Types
```

rather than:

```text
Frontend appCodes
```

Examples:

```text
AUDIT_EVENT_VALIDATION_FAILED

AUDIT_EVENT_TOO_LARGE

AUDIT_EVENT_CONTAINS_PROHIBITED_DATA

AUDIT_DURABLE_PUBLICATION_FAILED

AUDIT_SERIALIZATION_FAILED

AUDIT_ENCRYPTION_FAILED
```

These are internal failure semantics.

They do not consume:

```text
7000–7999
```

unless a future HTTP API needs to expose them.

* * *

# 59\. Validation Failure

Reject publication when required fields are missing or invalid.

Examples:

```text
Missing eventCategory

Missing eventType

Invalid result

Invalid actorType

Invalid occurredAt

Invalid changes structure
```

* * *

# 60\. Unsupported Event Category

If:

```text
eventCategory
```

is not part of:

```text
AUDIT_EVENT_CATEGORY
```

publication fails.

Do not silently store unknown values.

* * *

# 61\. Unsupported Event Result

If:

```text
result
```

is not one of:

```text
SUCCESS

FAILED

DENIED
```

publication fails.

* * *

# 62\. Unsupported Actor Type

If:

```text
actorType
```

is not one of:

```text
USER

SYSTEM

SERVICE
```

publication fails.

* * *

# 63\. Module Event-Type Validation

Where feasible, the module-specific wrapper should prevent invalid event types before the shared Audit layer is called.

Example:

```text
IdentityAuditPublisher
```

should accept:

```text
IDENTITY_AUDIT_EVENT_TYPE
```

rather than arbitrary strings.

Authorization already follows the pattern of a module-specific Audit publisher delegating to the shared publisher. :chatgpt-content-reference{index="14"}

* * *

# 64\. Recommended Module Wrapper Pattern

Example:

```text
IdentityAuditPublisher
        ↓
Shared AuditPublisher
```

and:

```text
AuthorizationAuditPublisher
        ↓
Shared AuditPublisher
```

The wrapper owns:

```text
Module-Specific Event Semantics
```

The shared publisher owns:

```text
Cross-Platform Audit Mechanics
```

* * *

# 65\. Prohibited Data Detection

If the event contains a prohibited secret key/value:

```text
Reject or redact according to the explicit safe policy
```

For secrets such as:

```text
password

otp

refreshToken

privateKey
```

the preferred behavior is:

```text
Prevent Persistence
+
Raise Internal Security/Development Error
```

rather than silently persisting masked variants of data that should never have entered Audit.

* * *

# 66\. Redaction vs Rejection

Recommended distinction:

```text
Expected PII
    → protect according to policy

Prohibited Secret
    → reject / remove and alert

Large Optional Metadata
    → enforce payload-size policy
```

Do not treat all three cases identically.

* * *

# 67\. Serialization Failure

If:

```text
metadata

changes

other structured payload
```

cannot be safely serialized:

```text
AUDIT_SERIALIZATION_FAILED
```

should be raised internally.

Do not write malformed or partial Cosmos documents.

* * *

# 68\. Encryption Failure

If required PII encryption cannot be completed before durable Audit persistence:

```text
AUDIT_ENCRYPTION_FAILED
```

must be handled according to Audit publication criticality/retry policy.

Do not persist plaintext merely because encryption infrastructure is temporarily unavailable.

* * *

# 69\. Durable Publication Failure

If the event cannot be accepted into the durable publication mechanism:

```text
AUDIT_DURABLE_PUBLICATION_FAILED
```

must be returned to the caller.

This differs from:

```text
Cosmos temporarily unavailable after durable acceptance
```

which should be retried asynchronously.

* * *

# 70\. Cosmos Persistence Failure After Acceptance

Flow:

```text
Audit Event Accepted Durably
        ↓
Audit Worker
        ↓
Cosmos Write Fails Temporarily
```

Expected:

```text
Retry
```

The original business module is not synchronously called back with failure.

* * *

# 71\. Retry Policy

Retry should apply to transient infrastructure failures such as:

```text
Cosmos throttling

Temporary Cosmos unavailability

Temporary network failure

Transient Key Vault access failure where safe/retryable
```

Permanent validation/security failures must not be retried indefinitely.

* * *

# 72\. Dead-Letter / Poison Event Handling

If an event repeatedly fails processing due to a permanent issue:

```text
Do Not Drop Silently
```

It should be routed through the platform's approved:

```text
Dead-Letter / Poison Message Handling

Operational Alerting

Manual Investigation / Reprocessing
```

mechanism.

* * *

# 73\. Deduplication

Audit delivery is:

```text
At-Least-Once
```

compatible, but persistence must behave:

```text
Effectively Once Per auditEventId
```

Retries carrying the same:

```text
auditEventId
```

must not create duplicate Audit documents.

* * *

# 74\. Duplicate Delivery

Example:

```text
Audit Event E1
        ↓
Queue Delivery #1
        ↓
Cosmos Persisted
        ↓
Worker crashes before ACK
        ↓
Queue Delivery #2
```

Expected:

```text
E1 already exists
        ↓
Treat as successful duplicate
        ↓
Do not create E1 again
```

* * *

# 75\. Duplicate vs Conflicting Event

If the same:

```text
auditEventId
```

is received with a materially different payload:

```text
Do Not Overwrite Existing Audit Event
```

This is a serious integrity condition.

Recommended:

```text
Reject

Alert operational/security monitoring
```

Audit is immutable.

* * *

# 76\. Cosmos Persistence

Audit worker persists:

```text
One immutable Audit document
```

into the configured:

```text
Audit Cosmos container
```

using the internally generated partition key.

* * *

# 77\. Insert-Only Semantics

Normal persistence supports:

```text
INSERT
```

only.

Do not implement normal:

```text
UPDATE existing Audit document

DELETE active Audit document
```

through AuditPublisher.

* * *

# 78\. Immutable Duplicate Handling

Do not implement:

```text
UPSERT
```

in a way that silently modifies an already-persisted Audit event.

If Cosmos upsert is used technically, it must still enforce immutable same-ID/same-content semantics.

Prefer an insert/create strategy with explicit duplicate handling.

* * *

# 79\. Active Retention

The Audit module applies configured active retention.

Current design:

```text
5 Years
```

The producing module does not set:

```text
TTL

Retention Days

Archive Date
```

per event.

* * *

# 80\. Archive Retention

After active retention:

```text
Audit lifecycle processing
```

moves data into:

```text
Azure Blob Storage
```

for the configured additional archive period.

Current design:

```text
2 Years
```

Producers do not control archival.

* * *

# 81\. No Legal-Hold Field

The current design deliberately excludes:

```text
application-level legal hold
```

from the Audit event structure.

Do not add:

```text
legalHold = true
```

to producer contracts.

* * *

# 82\. Publication Timing

Publish the Audit event at the point where the business result is known.

Examples:

```text
LOGIN_FAILED
    → after failure outcome is determined

ROLE_ASSIGNED
    → after assignment succeeds

ACCESS_DENIED
    → when Authorization returns DENY

PASSWORD_RESET_COMPLETED
    → after password reset transaction succeeds
```

Do not publish success before the underlying operation has actually succeeded.

* * *

# 83\. Failed and Denied Events

The publisher must support:

```text
FAILED

DENIED
```

events, not only successful business actions.

Examples:

```text
LOGIN_FAILED

ACCESS_DENIED

SECURITY_POLICY_BLOCKED
```

* * *

# 84\. Ordinary Reads

Do not publish an Audit event for every ordinary read.

Audit only:

```text
Sensitive Reads

Audit Views

PII-Sensitive Reads

Explicitly Compliance-Relevant Reads
```

according to policy.

This keeps Audit useful and prevents excessive noise.

* * *

# 85\. Audit-of-Audit Events

The Audit module may itself publish event types such as:

```text
AUDIT_SEARCH_PERFORMED

AUDIT_EVENT_VIEWED
```

through the same publication infrastructure.

However:

```text
Persisting an Audit event
```

must not automatically generate:

```text
another Audit event
```

or an infinite recursion would result.

* * *

# 86\. Recursive Publication Guard

Recommended rule:

```text
Explicit Auditable User / System Action
    → may publish Audit event

Audit Infrastructure Persisting That Event
    → does not publish another event
```

The Audit worker must not audit its own low-level persistence as a business action.

* * *

# 87\. Example — Identity Login Success

Conceptually:

```typescript
await identityAuditPublisher.publish({
  eventType: 'LOGIN_SUCCEEDED',
  result: 'SUCCESS',
  resourceType: 'SESSION',
  resourceId: sessionId,
});
```

The module wrapper/shared infrastructure adds:

```text
eventCategory = IDENTITY

sourceModule = identity

actor

tenant

session

device

IP

correlation

occurredAt

auditEventId

schemaVersion
```

where appropriate.

* * *

# 88\. Example Resulting Event — Conceptual

```json
{
  "auditEventId":
    "ae7d5c41-65f4-44e7-9ef1-321f296f78bb",

  "schemaVersion": "v1",

  "eventCategory": "IDENTITY",

  "eventType": "LOGIN_SUCCEEDED",

  "sourceModule": "identity",

  "result": "SUCCESS",

  "actor": {
    "actorType": "USER",
    "actorId": "u-100"
  },

  "tenantId": "tenant-123",

  "resourceType": "SESSION",

  "resourceId": "session-987",

  "sessionId": "session-987",

  "correlationId":
    "9f04a778-c6f4-4c81-9ce3-e0eef95e212e",

  "occurredAt":
    "2026-10-03T09:00:00.000Z"
}
```

The actual persisted event may additionally contain Audit-managed:

```text
partition key

PII protection fields

IP hash

ingestion metadata
```

which are not the producer's responsibility.

* * *

# 89\. Example — User Status Change

```typescript
await userManagementAuditPublisher.publish({
  eventType: 'USER_STATUS_CHANGED',
  result: 'SUCCESS',

  affectedUserId: targetUserId,

  resourceType: 'USER',
  resourceId: targetUserId,

  changes: [
    {
      field: 'status',
      before: 'ACTIVE',
      after: 'SUSPENDED',
    },
  ],
});
```

This is preferable to:

```text
metadata.beforeUser = whole user

metadata.afterUser = whole user
```

* * *

# 90\. Example — Authorization Denial

```typescript
await authorizationAuditPublisher.publish({
  eventType: 'ACCESS_DENIED',
  result: 'DENIED',

  resourceType: 'REPORT',
  resourceId: reportId,

  metadata: {
    requiredPermission: 'REPORT.READ',
    denyReason: 'SCOPE_MISMATCH',
  },
});
```

Authorization already uses module-specific Audit wrappers delegating to the shared publisher. :chatgpt-content-reference{index="15"}

* * *

# 91\. Sensitive Failure Reasons

Internal security reasons may be written where appropriate for protected Audit consumers.

Example:

```text
SCOPE_MISMATCH

INVALID_CREDENTIALS

ACCOUNT_LOCKED
```

However, never use Audit as justification to persist:

```text
secret values
```

associated with those failures.

* * *

# 92\. Logging Requirements

Audit publication logs may contain:

```text
auditEventId

eventCategory

eventType

result

sourceModule

correlationId

publication status

retry count

processing latency
```

Do not log:

```text
Sensitive event payload

Decrypted email

Full metadata indiscriminately

Raw IP unnecessarily

Tokens

Secrets

Encryption keys
```

* * *

# 93\. Operational Telemetry

Recommended telemetry:

```text
Events Published

Events Accepted

Events Persisted

Duplicate Deliveries

Publish Failures

Validation Failures

Payload-Size Failures

Encryption Failures

Cosmos Retries

Cosmos RU Consumption

Dead-Letter Count

Processing Latency

Queue Lag
```

This is:

```text
Operational Observability
```

not immutable business Audit history.

* * *

# 94\. Transaction Boundary

For an audited SQL business mutation:

```text
Business transaction
+
durable Audit publication state
```

should be coordinated through the approved outbox-style reliability model where feasible.

Do not implement:

```text
SQL Commit
        ↓
Best-effort fire-and-forget Audit call
```

for compliance-significant events.

* * *

# 95\. Caller Should Not Await Cosmos

Correct:

```text
await AuditPublisher.publish()
    → returns after durable acceptance
```

Incorrect:

```text
await AuditPublisher.publish()
    → waits for Cosmos write, archive policy,
      indexing and final persistence confirmation
```

* * *

# 96\. Backpressure

If durable Audit publication infrastructure cannot accept more work:

```text
Do not silently discard events
```

Apply:

```text
Backpressure

Failure

Retry
```

according to publication criticality and platform resilience policy.

* * *

# 97\. Event Ordering

Strict global ordering is not required.

The current Audit design relies on:

```text
occurredAt

auditEventId

correlationId

sessionId
```

for investigation and ordering context.

Do not introduce an expensive global sequence number.

* * *

# 98\. Same-Correlation Ordering

Multiple events may share:

```text
correlationId
```

Example:

```text
LOGIN_ATTEMPTED

MFA_CHALLENGE_CREATED

MFA_VERIFIED

SESSION_CREATED

LOGIN_SUCCEEDED
```

Use:

```text
occurredAt
+
auditEventId
```

for deterministic display where timestamps collide.

* * *

# 99\. Cross-Module Correlation

All modules should propagate:

```text
correlationId
```

through downstream work when feasible.

Example:

```text
Identity
    ↓
Notification
    ↓
Audit
```

related to one Login flow should remain correlatable.

* * *

# 100\. Security Considerations

The internal Audit publication contract must:

```text
Prevent direct Cosmos writes by business modules

Validate global taxonomy

Validate event structure

Protect PII centrally

Reject prohibited secrets

Enforce payload-size policy

Use server-trusted context

Generate stable event identifiers

Deduplicate retries

Preserve immutable history

Use durable asynchronous publication

Avoid recursive Audit generation

Avoid silent event loss
```

* * *

# 101\. Configuration Used

The publisher/processor should consume finalized Audit configuration for areas such as:

```text
Audit Enabled

Schema Version

Maximum Event Payload Size

Cosmos Database / Container

Active Retention

Archive Retention

PII Encryption

PII Encryption Key Version

IP HMAC Key Version

IP Privacy Window

Retry / Processing Settings
```

Do not hard-code these values inside business modules.

* * *

# 102\. Secrets Used

Audit infrastructure may require secret material for:

```text
PII Encryption

IP HMAC
```

These must be supplied via:

```text
SecretProvider

Azure Key Vault
```

Business modules should not fetch these secrets directly.

* * *

# 103\. Utilities Used

Shared:

```text
AuditEventContract

AuditContextBuilder

AuditPublisher

RequestContext

AuthenticatedPrincipal

getClientIp()

parseUserAgent()

sanitizeForLogging()

safeJsonSerialize()

getUtcNow()

normalizeIpAddress()

validateConstantValue()

generateCorrelationId()
```

The shared utilities documentation already establishes these common abstractions. :chatgpt-content-reference{index="16"}

Audit-specific internal services may include:

```text
AuditEventValidator

AuditPayloadSizeValidator

AuditSensitiveDataProtector

AuditPartitionKeyBuilder

AuditDeduplicationService

AuditPersistenceService

AuditSchemaVersionProvider
```

or their finalized equivalents.

* * *

# 104\. Constants Used

Global:

```text
AUDIT_EVENT_CATEGORY

AUDIT_EVENT_RESULT

AUDIT_ACTOR_TYPE
```

Module-specific:

```text
<module>_AUDIT_EVENT_TYPE
```

Audit-specific constants should cover only Audit-owned policy/lifecycle concepts.

* * *

# 105\. No Frontend appCode

Because Publish Audit Event is not an HTTP API:

```text
No frontend appCode contract applies.
```

Publisher failures stay typed internal failures (`AuditPublicationException` codes, or `accepted: false` when Audit is switched off) and consume no appCode. The Audit read APIs use 7005, 7006, 7007, 7008 and 7009 (canonical table on 3.5.10). 7002 and 7003 are ingestion-side and must not leak through the read endpoints.

When a read cannot durably accept its own access event (`DURABLE_PUBLICATION_FAILED`, or `accepted: false`), the read API withholds its result with 503/7008. The Identity relays' disabled / permanent / retryable classification is unchanged.

* * *

# 106\. No Swagger / OpenAPI

This contract is:

```text
INTERNAL

In-Process
```

so it does not require:

```text
Swagger

OpenAPI Route Documentation
```

Instead it requires:

```text
TypeScript Contract Documentation

Developer Guidelines

Unit Tests

Integration Tests

Architecture Documentation
```

* * *

# 107\. Testing Requirements

At minimum test:

```text
Valid event accepted

Invalid category rejected

Invalid result rejected

Invalid actor type rejected

Missing required fields rejected

Prohibited secret detection

Oversized event rejected

PII protection applied

Changed-field structure preserved

Partition key generated correctly

Platform tenantless event partitioned correctly

Same auditEventId deduplicated

Conflicting duplicate rejected

Transient persistence failure retried

Poison event handled safely

Correlation context preserved

Audit worker does not recursively audit persistence
```

* * *

# 108\. Integration Testing

Integration tests should verify:

```text
Producer
    ↓
Durable Publication
    ↓
Audit Worker
    ↓
Cosmos Event
```

without requiring individual business modules to know Cosmos implementation details.

* * *

# 109\. Developer Guidelines

## Use Module-Specific Wrappers

Prefer:

```text
IdentityAuditPublisher

AuthorizationAuditPublisher

NotificationAuditPublisher
```

over scattering raw event strings throughout business services.

* * *

## Never Write Cosmos Directly

Business modules must never bypass:

```text
AuditPublisher
```

* * *

## Never Put Secrets in Audit

Audit is long-lived compliance history.

A leaked secret in Audit becomes a long-lived security problem.

* * *

## Publish Structured Context

Prefer:

```text
resourceType

resourceId

affectedUserId

changes[]
```

over unstructured metadata.

* * *

## Keep Metadata Small

Metadata is supplementary, not the entire business object.

* * *

## Preserve Correlation

Always propagate:

```text
correlationId
```

where available.

* * *

## Publish Outcome at the Correct Time

Do not publish:

```text
SUCCESS
```

until the action actually succeeds.

* * *

## Do Not Fire-and-Forget Compliance Events

Use durable publication.

* * *

## Never Upsert Mutable History

Audit is immutable.

* * *

# 110\. Contract Summary

```text
Contract:
Publish Audit Event

Interface:
Internal Application Contract

Exposure:
INTERNAL

HTTP Endpoint:
None

Primary Abstraction:
AuditPublisher

Input:
AuditEventContract

Common Context:
AuditContextBuilder

Producers:
All Auditable Modules

Persistence:
Azure Cosmos DB

Publication:
Durable Asynchronous / Outbox-Style

Producer Waits For Cosmos:
No

Success Boundary:
Durable Acceptance

Event ID:
auditEventId

Schema Version:
Required / Infrastructure Managed

Partition Key:
<tenant-or-platform>|<yyyyMM>

Partition Key Supplied By Producer:
No

Deduplication:
auditEventId

Mutation:
Insert Only

PII Protection:
Audit-Owned

Email:
Encrypted + Masked where configured

IP:
Full during investigation window
+
deterministic hash
+
later privacy reduction

client_device_id:
Protected / encrypted

Geo:
Country / Region / City only

Changes:
Changed fields only

Request/Response Body:
Never captured generically

Secrets:
Prohibited

Payload Size:
Configurable maximum

Retries:
Yes for transient infrastructure failure

Duplicate Delivery:
Safe / idempotent

Frontend appCode:
Not Applicable

Swagger:
Not Applicable
```

* * *

# 111\. Final Principle

Publish Audit Event follows:

```text
Business / Security Action
        ↓
Module-Specific Audit Publisher
        ↓
Structured Event Intent
        ↓
AuditContextBuilder
        ↓
Shared AuditEventContract
        ↓
Validation
        ↓
Sensitive-Data Protection
        ↓
Event ID / Schema Version
        ↓
Durable Publication
        ↓
Producer Continues
        ↓
Audit Worker
        ↓
Deduplication
        ↓
Partition-Key Construction
        ↓
Immutable Cosmos Persistence
```

The producing module owns:

```text
What happened
```

while Audit owns:

```text
How it is protected

How it is transported

How it is persisted

How it is deduplicated

How long it is retained

How it is archived
```

The central rule is:

```text
Business modules publish Audit meaning.

They do not own Audit storage.
```

## Registered Notifications cancellation-denial producer event

The Notifications producer registers `NOTIFICATION_CANCELLATION_DENIED` under category `NOTIFICATION`, result `DENIED`, source module `NOTIFICATIONS`. This is a Notifications-owned producer event, not an Audit self-event. Use resource `NOTIFICATION` plus id, and safe metadata reason `NOT_OWNING_MODULE`, requesting/owning module codes and optional approved cancellationReason. Trusted user actor applies only when one exists; otherwise a SERVICE actor identifies the bound caller without inventing a user UUID. Exclude email, payload, secrets and raw request/response bodies. Publish durably outside the refused mutation; Audit outage never authorizes cancellation. Repository event registration/mapping and real publish-time validation must be verified before merge.

The Notifications producer registers `NOTIFICATION_CANCELLATION_DENIED` under category `NOTIFICATION`, result `DENIED`, source module `notifications`.

| Event | When | Result | Context |
| --- | --- | --- | --- |
| `NOTIFICATION_CANCELLED` | A cancellation is applied, in the same transaction | `SUCCESS` | Actor (user or caller module as a service), notification, optional `cancellationReason` |
| `NOTIFICATION_CANCELLATION_DENIED` (producer event registered in the linked catalogue documentation; repository validation registration remains required) | A module tried to cancel a notification it doesn't own; written durably outside the refused change | `DENIED` | Safe metadata reason `NOT_OWNING_MODULE`; resource `NOTIFICATION` and its id; metadata `requestingModule`, `owningModule`, `cancellationReason`; no payload or secret |

## User Management producer registration

The User Management constants page defines USER\_BUSINESS\_PROFILE\_CREATED, USER\_BUSINESS\_PROFILE\_UPDATED, USER\_REPORTING\_LINE\_CREATED, USER\_REPORTING\_LINE\_ACTIVATED and USER\_REPORTING\_LINE\_ENDED as producer events. Registration of these older User Management events is a separate, deferred reconciliation task: establish exact producer/source pairs, payload schemas and regression tests. They retain their existing structural validation in this slice; do not bind the entire users source to a new closed catalogue. They do not belong to Audit-owned AUDIT\_EVENT\_TYPE. Persist safe structured changes and relationship/source IDs; exclude identity credentials, secrets and full user payloads. Acceptance of the business write and durable audit obligation is atomic; no Cosmos network I/O inside SQL locks.

## User Management View/Edit/Deactivate publication mapping

| Event | source\_module / category | Resource / permitted data |
| --- | --- | --- |
| USER\_UPDATED | identity / IDENTITY | USER; trusted affected user; bounded changedFields names only,not raw contact before/after |
| USER\_DEACTIVATED | identity / IDENTITY | USER; status ACTIVE→DEACTIVATED; safe action correlation; no private notes |
| USER\_DEACTIVATION\_COMPLETED | users / USER\_MANAGEMENT | USER\_MANAGEMENT\_ACTION/actionId; safe reasonCode and transfer/report counts only |
| USER\_REPORTING\_LINE\_CHANGE\_REFUSED | users / USER\_MANAGEMENT; DENIED | USER / real target user ID; affectedUserId matches; explicit caller; optional proposedManagerUserId; seven closed reasons (five in v2; REPORTS\_INCOMPATIBLE and NO\_ELIGIBLE\_MANAGER added 2026-12-01, Jira IB-29, PO-approved). |
| DEPARTMENT\_CHANGE\_REFUSED | users / USER\_MANAGEMENT; DENIED | DEPARTMENT / actual parent Department ID; explicit caller; no affectedUserId or metadata; two closed reasons in v2. |

Existing USER\_BUSINESS\_PROFILE\_UPDATED,reporting-line and Authorization assignment events describe actual owning transitions,not duplicate summary actions. Register the two refusal events as per-event publication rules in the shared event validator (not as AUDIT\_PRODUCER\_CATALOGUE entries); older User Management event registrations are a deferred reconciliation task. Identity security invalidations use their existing resource/reason mappings. No raw reasonNote,names,phones,token/device data in generic Audit payloads; restricted note lives in the action table. CRM item-transfer history/events need their own approved concrete model before exposure.

Publish durable handoffs in the same SQL UOW as user/role/reporting/ownership/action state. A rejected or unavailable handoff aborts the command; no success followed by missing Audit. Private reason note is stored only in User Management actions,not metadata or generic changes\[\]. No-op/replay has no new event; preview has no business event. CRM adapter/history must be concrete and verified before deactivation exposure.

## 18 October 2026 — producer validation versus metadata projection

Producer ingestion validation and read-side disclosure registration are separate controls. The registration discussed here includes the per-source/event read-side metadata allow-list in audit-metadata-projection.ts. Passing publish-time validation does not by itself make metadata visible in Audit responses.

The implementation session reports a pre-existing read-projection gap for older User Management profile, reporting-line and Department events. Reconcile every already approved producer event against its source/event metadata allow-list and verify stored-event to public-read projection. This is a pending correctness follow-up, not proof that those entries are implemented.

Keep unknown or prohibited metadata redacted by default; do not fix the gap by a wildcard or disabling PII/secret validation. Register only the explicitly approved non-sensitive keys. Restricted reason notes and raw contacts remain excluded. Verify the new lifecycle events and existing events separately before reporting registration complete.

## 18 October 2026 — Tenant/Prospect/Approval producer contract

Register the safe transition events and producer IDs in the linked module constant pages before exposure. Publisher validation and Audit read-side metadata projection must both register them. Tenant source tenants/category TENANT\_MANAGEMENT; CRM source sales-crm/category SALES\_CRM; Approval source approvals/category APPROVAL. Safe metadata is bounded IDs, submission/routing revisions, status, reasonCode and counts; raw bank contact names/email/phone, note/review/archive text and full approval payload are prohibited.

Tenant transitions [[3.3.5.1. Tenant Management Code Constants]] · CRM transitions [[3.3.12.1. Sales CRM Code Constants]] · Approval transitions [[3.3.13.1. Approvals Code Constants]]. Domain request/resource IDs are not clientDeviceId. Use shared actor/request context, durable same-UOW handoff, and publish only actual transitions. Notify after commit; no duplicate business events on replay/no-op. No provider credentials or generic allow-list wildcard.

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

2.1 Population. A request-scoped context (AsyncLocalStorage) is created once per HTTP request:

- requestId; correlationId and traceId under their existing validation and trust rules (correlation id: valid inbound UUID or generated; traceId: the active OpenTelemetry trace);

- ipAddress: the server-observed client IP under the existing trusted-proxy rule;

- userAgent: the raw User-Agent header, client-supplied and untrusted (parsed only for display: browser, OS, device type);

- actorUserId, sessionId, deviceId (server device UUID): only from the principal validated by the access-token guard, and only when one exists. Unauthenticated requests carry none of them. Background jobs, relays and seeders have no request context; no values are fabricated. X-Session-Id, X-Device-Id, X-Client-\* and X-Geo-\* headers are not authoritative evidence and are never copied into Audit.

2.2 Snapshot at publish. The shared AuditPublisher copies the approved non-actor request-context fields into the event contract before the event is written to the SQL audit outbox in the producer's transaction. The outbox payload is the durable snapshot; the relay and ingestion use only the persisted snapshot, never their own AsyncLocalStorage.

2.3 Trusted-context rules. Trusted producer overrides never include `network_context.geo_source`. Ingestion discards any producer-supplied value; only the ingestion GeoIP lookup may set it, and only when an enabled geo field is derived. The producer explicitly determines the event actor; the publisher never fills an omitted actor from request context. An event whose producer names no actor records `SYSTEM`. Automatic sessionId/deviceId stamping requires the producer-named user actor to equal the validated signed-in principal. A different actor or SYSTEM never inherits that principal’s session/device context. Unauthenticated login and MFA-verify paths carry neither; SESSION\_CREATED and LOGIN\_\* events published on those paths therefore have `request_context.device_id=null` (and no automatic sessionId). This does not change an event’s registered resource type: the session/device relationship remains in the existing Identity event resources and device linkage; USER\_DEVICE is the existing device-resource identifier. Refresh retains its reviewed explicit trusted session/device context, validated inside the refresh transaction for the same producer-named user; this is not an unauthenticated-context fallback.

- Authenticated identity (actorUserId, sessionId, deviceId) and server-observed network context (ipAddress) come only from the validated principal, the server-observed request, or explicit trusted producer context (2.3, 3.3.2). Request DTOs, query parameters and arbitrary headers can never override them.

- A producer may intentionally supply or override request-context fields only through the trusted producer API (for example a delegated or system event naming its actual actor, or a refresh supplying session evidence without an access-token principal); such overrides are explicit in code and reviewed per producer. They never infer a missing actor or associate another actor with the current principal’s session/device; refresh evidence is validated for the same named actor.

- userAgent remains untrusted descriptive data in every case.

2.4 Audit document. request\_context.device\_id is added (server device UUID). It is a linkable account/session identifier, kept distinct from client\_device\_id\_encrypted (the client-supplied installation id), and disclosed only through the existing scoped Audit read rules. request\_context.trace\_id is now filled. IP protection is unchanged: encrypted full value, masked form, keyed HMAC with key version; full IP visible 90 days to AUDIT.SENSITIVE\_DATA.READ with fresh MFA; retention 5 years active + 2 years archive (3.4.11.1 §19–22, §35–36).

4.2 When and where. During Audit ingestion in the outbox relay (ADR-0058), using the raw IP of the persisted snapshot before protection, through the already-loaded in-memory MMDB reader. No download, Blob access, retry sleep or external lookup ever happens per event, on an HTTP request or inside a business transaction.

geo\_source is Audit-owned ingestion provenance. Request DTOs cannot claim a DB-IP release or override verified evidence. Retain only explicit reviewed producer overrides; never associate unverified producer labels with DB-IP provenance. Preserve existing durable outbox protection/retention; never copy raw context into generic logs.

- Request context: authenticated, unauthenticated and background population; no fabricated values; trusted-override rules (including refresh-supplied context); snapshot persisted in the outbox and used by the relay (no ALS reads at ingestion).

- Session IP change: canonical equivalence (IPv6 forms, IPv4-mapped IPv6); null-previous initialization without event; one committed transition under concurrent same-IP observations; A→B→A yields two events; observation commits independently of a failing handler; refresh observation commits only with a successful refresh; transition and outbox entry roll back together; no update of expired/revoked/invalid sessions; /me and refresh do not extend idle expiry; renewal no longer writes the IP.

- Disclosure: previousIpHash absent for ordinary readers, present for privileged readers with fresh MFA, and counted as a sensitive reveal; previousIpMasked visible to permitted readers; publish-time rejection of malformed or over-length values.

- Geo: disabled switch and field gates; non-public addresses; no match; partial results; stale dataset used with warning; missing or corrupt file (no reader); lookup failure; reader-reload failure keeps last-known-good; SHA-256 mismatch rejected; no coordinates persisted; geo\_source only when a field is derived.

- Refresh: bounded download, redirect, timeout and decompression caps; pinned schema fixture; partial sample records accepted; conditional create (no overwrite); failed refresh keeps last-known-good.

- Reported separately: local validation, GitHub CI, deployed verification, real Azure Blob and Cosmos provider checks, and measured peak memory during the reader swap.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].

## User Management Audit source-module naming —

User Management’s source module renamed from `USER_MANAGEMENT` to `users`; category unchanged. The producer/metadata allow-list key form is `users:<eventType>`, for example `users:USER_DEACTIVATION_COMPLETED`. `USER_MANAGEMENT` remains valid where it names the Audit category, a registered resource type, a permission namespace or a dependency owner. This is a source-module contract correction; it does not rename those identifiers.

2026-10-27

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

### A. Refusal ownership and endpoint policy

A1. The module that EVALUATES a rule is not necessarily the module that OWNS its refusal event. Ownership follows the typed internal outcome, never the public appCode. Public responses are unchanged; no new public appCode.

A2. Authorization owns Update User's genuine permission denials and step-up requirements: ACCESS\_DENIED or STEP\_UP\_MFA\_REQUIRED, DENIED, recorded durably outside the rolled-back business transaction through an explicit Authorization-owned refusal-recording step that Update User calls after rollback. User Management never duplicates them.

A3. User Management owns OUTSIDE\_AUTHORITY, MANAGER\_OUTSIDE\_AUTHORITY, PROTECTED\_TARGET and ROLE\_UNAVAILABLE (including a non-Sales position), even when Authorization supplies the typed decision, plus MANAGER\_NOT\_ELIGIBLE. Authorization records no ACCESS\_DENIED for them.

A4. One refusal produces exactly one owning event. Never both an Authorization event and a User Management event, and never both STEP\_UP\_MFA\_REQUIRED and ROLE\_ASSIGNED/DENIED for one refusal.

A5. Update User NOT\_PERMITTED -> Authorization ACCESS\_DENIED failure.reasonCode:

\- the actual safe Authorization deny reason when the typed outcome carries it;

\- PERMISSION\_MISSING only where that is established;

\- the internal Audit reason NOT\_PERMITTED only where the existing outcome has genuinely lost that detail (the collapsed Update User outcome). Public 403/2008 unchanged. NOT\_PERMITTED is registered in the Authorization-owned Audit reason catalogue and allowed for authorization:ACCESS\_DENIED only. It is an internal Audit reason, not a public appCode.

A6. Purity: the I2/I3 contracts and the shared validator publish nothing (separate rule from endpoint audit policy).

A7. Edit Options (GET): explicit endpoint-specific coverage exception. No refusal Audit events from Edit Options in this slice. This is an endpoint decision, not a consequence of GET semantics or of I2/I3 purity (read endpoints can have Audit side effects).

### B. USER\_REPORTING\_LINE\_CHANGE\_REFUSED

| Field | Required value |
| --- | --- |
| sourceModule / category / result | `users / USER_MANAGEMENT / DENIED` |
| resource | `USER`; resourceId equals affectedUserId, both the real target user ID |
| actor | Explicit caller through userAuditActor |
| metadata | Optional proposedManagerUserId, UUID\_ID; no primaryRoleChangeRequested or other keys |
| failure.reasonCode | Exactly one of the seven closed USER\_REPORTING\_LINE\_REFUSAL\_REASON values below |

| Typed outcome | Internal reason / unchanged public response |
| --- | --- |
| Target outside caller downline | `OUTSIDE_AUTHORITY`; 403/2008 or undisclosing 404/3001 |
| Simulation: manager outside authority | `MANAGER_OUTSIDE_AUTHORITY`; 403/2008 |
| Protected target, including primary-role port | `PROTECTED_TARGET`; 403/2008 |
| Unassignable role or non-Sales position | `ROLE_UNAVAILABLE`; 403/2008 |
| Simulation manager ineligible / invitation NOT\_ELIGIBLE | `MANAGER_NOT_ELIGIBLE`; existing 403/3012, subject to durable target identity condition |
| Direct reports cannot follow the new role | `REPORTS_INCOMPATIBLE`; 409/3032 |
| No eligible reporting manager for the new role | `NO_ELIGIBLE_MANAGER`; 409/3033 |

The 404/3001 OUTSIDE\_AUTHORITY outcome is audited with the same reason and the public response stays undisclosing. Genuine unknown-user outcomes are not audited as OUTSIDE\_AUTHORITY. Only approved identifiers are recorded; no foreign profile/contact data is loaded to enrich the event. Not audited by this event: MANAGER\_REQUIRED, POSITION\_CONFLICT, 3022, 3023, 3026 (deferred to a general user-management refusal contract), TARGET\_NOT\_FOUND, outages. For these new User Management refusals, do not publish existing successful-transition event types with FAILED. Existing registered Authorization FAILED producers keep their documented contracts. primaryRoleChangeRequested is not a metadata key. Publication: from UserUpdateService.update's catch block after rollback, via the existing durable refusal-publication policy (no refused business unit of work is passed; an awaited independent durable-acceptance attempt, best-effort as to outcome; a publish failure is logged with event type and reason only and never masks the refusal). Invitations: published only when the target identity existed durably before the refused transaction (for example a reused invited identity). A user ID allocated inside the rolled-back transaction does not qualify; no ID is invented and no email replaces it. New-invitee placement refusals are EXCLUDED from this event in this slice. Identity may invoke the User Management refusal publisher after rollback; the event stays sourceModule users / USER\_MANAGEMENT; ownership does not move to Identity. Successful reporting-line events keep resourceType USER\_REPORTING\_LINE and the real line ID.

USER\_REPORTING\_LINE\_REFUSAL\_REASON contains exactly the seven symbolic values in the table. Added 2026-12-01 (Jira IB-29), PO-approved: REPORTS\_INCOMPATIBLE and NO\_ELIGIBLE\_MANAGER. The publisher may use its own independent persistence boundary for the Audit outbox; “no unit of work” never means that the failed business transaction is reused or durable acceptance is skipped. No fire-and-forget publication. A logged publication failure is an Audit gap, not an accepted event; it preserves the original refusal.

### C. DEPARTMENT\_CHANGE\_REFUSED

| Field | Required value |
| --- | --- |
| sourceModule / category / result | `users / USER_MANAGEMENT / DENIED` |
| resource | `DEPARTMENT`; resourceId is the real parent Department ID |
| actor / affected user | Explicit caller; no affectedUserId |
| metadata | No metadata keys |
| failure.reasonCode | Closed reasons: `SALES_DEPARTMENT_PROTECTED`, `FIXED_SALES_ROLE_MAPPING_PROTECTED` |

Deactivate Sales Department -> SALES\_DEPARTMENT\_PROTECTED fixed Sales role mapped outside Sales / as non-default -> FIXED\_SALES\_ROLE\_MAPPING\_PROTECTED active fixed Sales role omitted from Sales' mappings -> FIXED\_SALES\_ROLE\_MAPPING\_PROTECTED Operational diagnostics only (structured, redacted; no raw payloads, request bodies or Idempotency-Key values): 3014, 3016, 3013, 3021, DEFAULT\_ON\_INACTIVE\_DEPARTMENT (routine state validation), routine 0001 such as an inactive role. A 0001 refusal because the actor lacks delegation/assignment authority is a policy denial and follows section A. 3018 is never classified by its code alone.

Apply this event only to the three typed protected-rule conditions above, with the actual parent Department ID. Ordinary catalogue validation on other routes does not become an auditable refusal merely because it shares appCode 3018. New events follow the approved independent refusal-publication boundary and failure-preserves-refusal policy.

### Publish-time validation

Register these two events as per-event publication rules (`source:eventType`, keyed like the read-side registry), implemented in `src/shared/audit/audit-event-publication-rules.ts` and called by the shared event validator. They are NOT entries in `AUDIT_PRODUCER_CATALOGUE`: a users entry there would bind the whole source to one closed event list and change validation of the older User Management events. Only `USER_REPORTING_LINE_CHANGE_REFUSED` and `DEPARTMENT_CHANGE_REFUSED` are checked by these new rules; every other users event keeps its existing structural validation. Registration of the older User Management events is a separate, deferred reconciliation task (exact producer/source pairs, payload schemas and regression tests); the producer catalogue is not complete. Require users/USER\_MANAGEMENT/DENIED and an explicit caller. USER\_REPORTING\_LINE\_CHANGE\_REFUSED requires USER, resourceId equal to affectedUserId and one of its seven reasons (REPORTS\_INCOMPATIBLE and NO\_ELIGIBLE\_MANAGER added 2026-12-01, Jira IB-29, PO-approved); only optional proposedManagerUserId metadata is allowed under UUID\_ID. DEPARTMENT\_CHANGE\_REFUSED requires DEPARTMENT, the actual parent Department ID, no affectedUserId, no metadata keys and one of its two reasons. Reject unknown reasons and malformed/non-approved producer payloads before durable acceptance. Preserve secret/PII rejection.

Publish validation and read projection are separate. Historical readable events with missing/invalid/unregistered fields are projected safely and still returned. failure.message is never exposed.

### D. Exact projection registry and producer availability

D1. Three separate controls: (1) publish-time event/payload validation (producer requirements); (2) metadata registration per (sourceModule, eventType); (3) failure.reasonCode registration per (sourceModule, eventType). Exact keys (users, authorization), no wildcards, failure.message never exposed. Read-side registration does not authorize new publication or wiring of unused services or routes. The registry is an internal projection contract, not a discovery API.

D2. Read-side behaviour: every metadata key is optional in projection. A missing, invalid, over- length or non-matching value is omitted; the rest of the event still returns; it is never an error for the event. Producer requirements are stated separately below.

D3. Exact validation rules (new shared constants in the projection; existing rows unchanged): UUID\_ID string, exactly 36 chars, ^\[0-9A-Fa-f\]{8}-\[0-9A-Fa-f\]{4}-\[0-9A-Fa-f\]{4}-\[0-9A-Fa-f\]{4}-\[0-9A-Fa-f\]{12}$ (all ids here are SQL uniqueidentifier values) PERMISSION\_CODE string, max 150, ^\[A-Z\]\[A-Z0-9\_\]\*(\\.\[A-Z\]\[A-Z0-9\_\]\*)+$ (syntactic only; it does not prove the permission exists in the catalogue) ISO\_TIMESTAMP existing isoTimestamp kind, value as toISOString(): YYYY-MM-DDTHH:mm:ss.sssZ ENUM exact listed values, case-sensitive Projection limits unchanged: depth 3, 32 keys, 512-char strings. This changes projection only, not POST /authorization/check input validation (a matching value is syntactically valid only).

UUID\_ID, PERMISSION\_CODE, ISO\_TIMESTAMP and ENUM above are explicit schema labels for the new registrations. Existing registrations are unchanged: this does not globally replace their ID bounds or require all historical identifiers to be UUIDs. Each new SQL-ID field is exactly 36 characters under UUID\_ID. ISO\_TIMESTAMP uses the existing validated kind and canonical UTC toISOString form, including milliseconds. Result/path annotations below describe producer payloads and availability; every metadata key is optional during projection. Invalid or absent values are omitted without failing the readable event.

| Exact event key / result | Metadata schema and producer requirements | Closed failureReasonCodes | Reported producer availability |
| --- | --- | --- | --- |
| `users:USER_REPORTING_LINE_CHANGE_REFUSED`<br>Result: DENIED | proposedManagerUserId: UUID\_ID; producer optional | -   `OUTSIDE_AUTHORITY`<br>    <br>- `MANAGER_OUTSIDE_AUTHORITY`<br>    <br>- `PROTECTED_TARGET`<br>    <br>- `ROLE_UNAVAILABLE`<br>    <br>- `MANAGER_NOT_ELIGIBLE`<br>    <br>- `REPORTS_INCOMPATIBLE`<br>    <br>- `NO_ELIGIBLE_MANAGER`<br>    <br>Added 2026-12-01 (Jira IB-29), PO-approved: REPORTS\_INCOMPATIBLE and NO\_ELIGIBLE\_MANAGER. | New refusal event; implementation pending. Update User and reused invited-identity placement only, after rollback. |
| `users:DEPARTMENT_CHANGE_REFUSED`<br>Result: DENIED | None | -   `SALES_DEPARTMENT_PROTECTED`<br>    <br>- `FIXED_SALES_ROLE_MAPPING_PROTECTED` | New refusal event; implementation pending. Actual protected Department/mapping conditions only. |
| `authorization:ACCESS_DENIED`<br>Result: DENIED | requiredPermission: PERMISSION\_CODE; producer always sets it | -   `PERMISSION_MISSING`<br>    <br>- `SCOPE_MISSING`<br>    <br>- `SCOPE_MISMATCH`<br>    <br>- `PERMISSION_INACTIVE`<br>    <br>- `ASSIGNMENT_NOT_YET_EFFECTIVE`<br>    <br>- `ASSIGNMENT_PENDING`<br>    <br>- `ASSIGNMENT_EXPIRED`<br>    <br>- `ASSIGNMENT_REVOKED`<br>    <br>- `ROLE_INACTIVE`<br>    <br>- `TARGET_ROLE_NOT_ASSIGNABLE`<br>    <br>- `TARGET_ROLE_INACTIVE`<br>    <br>- `ROLE_ASSIGNMENT_RULE_MISSING`<br>    <br>- `NOT_PERMITTED` | Engine path live (HTTP); administration publishDenied path has no HTTP caller. New Update User recording step pending; NOT\_PERMITTED is Audit-only and only for the genuinely collapsed Update User outcome. |
| `authorization:STEP_UP_MFA_REQUIRED`<br>Result: DENIED | requiredPermission: PERMISSION\_CODE; producer always sets it | -   `STEP_UP_MFA_REQUIRED` | Engine path live (HTTP); administration publishDenied path has no HTTP caller. Explicit Update User refusal-recording step pending. |
| `authorization:ROLE_ASSIGNED`<br>Result: SUCCESS / DENIED / FAILED | roleId: UUID\_ID (always); sourceType: ENUM {INVITATION, ADMIN\_ASSIGNMENT, TEMPORARY\_DELEGATION, SYSTEM\_BOOTSTRAP} (always); validUntil: ISO\_TIMESTAMP (producer: SUCCESS, optional) | -   `PENDING_DISABLED`<br>    <br>- `TEMPORARY_DISABLED`<br>    <br>- `FUTURE_DISABLED`<br>    <br>- `INVALID_VALIDITY_WINDOW`<br>    <br>- `ALREADY_EXPIRED`<br>    <br>- `SCOPE_REQUIRED`<br>    <br>- `SCOPE_TYPE_DISABLED`<br>    <br>- `MULTIPLE_SCOPES_DISABLED`<br>    <br>- `DUPLICATE_ASSIGNMENT`<br>    <br>- `ROLE_NOT_FOUND`<br>    <br>- `ROLE_INACTIVE`<br>    <br>- `CUSTOM_ROLES_DISABLED`<br>    <br>- `MULTIPLE_ROLES_DISABLED`<br>    <br>- `TARGET_ROLE_NOT_ASSIGNABLE`<br>    <br>- `TARGET_ROLE_INACTIVE`<br>    <br>- `PERMISSION_MISSING`<br>    <br>- `SCOPE_MISSING`<br>    <br>- `ROLE_ASSIGNMENT_RULE_MISSING`<br>    <br>- `SCOPE_MISMATCH`<br>    <br>- `STEP_UP_MFA_REQUIRED` | SUCCESS live: HTTP assign, invitation, Update User. DENIED and FAILED only via administration service (no HTTP caller), per implementation-session inventory. Assignment step-up stays ROLE\_ASSIGNED / DENIED / STEP\_UP\_MFA\_REQUIRED; never duplicate it with a second step-up event. |
| `authorization:ROLE_ASSIGNMENT_SCOPE_ADDED`<br>Result: SUCCESS / FAILED | userRoleAssignmentId: UUID\_ID; scopeType: ENUM {PLATFORM, TENANT, REGION, BRANCH, SELF}. Producer SUCCESS only; FAILED carries no metadata. | -   `ASSIGNMENT_NOT_FOUND`<br>    <br>- `ASSIGNMENT_CLOSED`<br>    <br>- `SCOPE_TYPE_DISABLED`<br>    <br>- `MULTIPLE_SCOPES_DISABLED` | SUCCESS live; FAILED live on HTTP path. |
| `authorization:ROLE_ASSIGNMENT_RULE_CREATED`<br>Result: SUCCESS / FAILED | assignerRoleId: UUID\_ID; targetRoleId: UUID\_ID; scopeRule: ENUM {ANY\_SCOPE, WITHIN\_ASSIGNED\_SCOPE, SAME\_TENANT, SAME\_SCOPE, CHILD\_SCOPE}. FAILED producer payload is exactly these three keys, no createdBy, per reported Omit<NewRoleAssignmentRule,'createdBy'> mapping. | -   `ASSIGNER_ROLE_NOT_FOUND`<br>    <br>- `TARGET_ROLE_NOT_FOUND`<br>    <br>- `PROTECTED_TARGET_ROLE` | SUCCESS and FAILED live (HTTP). Payload source: role-assignment-rule.service.ts:146–155, 456–460; domain/role-assignment-rule.repository.ts:26–30, as reported. |
| `authorization:ROLE_ASSIGNMENT_RULE_CHANGED`<br>Result: SUCCESS / FAILED | assignerRoleId, targetRoleId: UUID\_ID; scopeRule: same ENUM as rule-created; previousRuleId: UUID\_ID (producer SUCCESS only); previousScopeRule: same ENUM (producer SUCCESS and FAILED). | -   `ASSIGNER_ROLE_NOT_FOUND`<br>    <br>- `TARGET_ROLE_NOT_FOUND`<br>    <br>- `PROTECTED_TARGET_ROLE` | SUCCESS and FAILED only via administration service; no HTTP caller. |
| `authorization:PERMISSION_GRANTED`<br>Result: SUCCESS / FAILED | roleId, permissionId: UUID\_ID; permissionCode: PERMISSION\_CODE (producer optional, HTTP command SUCCESS path only) | -   `ROLE_NOT_FOUND`<br>    <br>- `PROTECTED_ROLE`<br>    <br>- `ROLE_INACTIVE`<br>    <br>- `CUSTOM_ROLES_DISABLED`<br>    <br>- `CUSTOM_ROLE_PERMISSIONS_DISABLED`<br>    <br>- `PERMISSION_NOT_FOUND`<br>    <br>- `PERMISSION_INACTIVE` | SUCCESS live (HTTP command); FAILED only through legacy administration path. |
| `authorization:PERMISSION_REVOKED`<br>Result: SUCCESS / FAILED | roleId, permissionId: UUID\_ID; permissionCode: PERMISSION\_CODE (producer optional) | -   `ROLE_NOT_FOUND`<br>    <br>- `PROTECTED_ROLE`<br>    <br>- `PERMISSION_NOT_FOUND`<br>    <br>- `CRITICAL_PERMISSION` | SUCCESS live (HTTP command); FAILED only through legacy administration path. |

ACCESS\_DENIED has exactly 13 registered reasons, including the restricted NOT\_PERMITTED fallback. SECURITY\_POLICY\_BLOCKED is not registered because no producer currently emits it; add it only with its producer, contract and tests. ROLE\_ASSIGNED has exactly 20 registered reasons. No reason is implicitly shared between event types.

Read-side registration does not authorize new publication, wiring of unused services, new routes or a discovery API. No wildcard registrations. Never expose failure.message. A syntactically valid permission code is not proof of catalogue existence; malformed/over-length permission metadata is omitted, without changing POST /authorization/check input validation.

Rolled-back role-replacement events are not resurrected. No additional FAILED ROLE\_ASSIGNED event is introduced for Update User in this slice, conditional on proving T13. Preserve all existing Audit, Identity, users:USER\_DEACTIVATION\_COMPLETED, tenants, sales-crm and approvals registrations.

Source locations supplied by the implementation session: authorization-decision-engine.ts:344–375; authorization-administration.service.ts:653–674, 684–702; assignment-lifecycle.service.ts:595–603, 668–693; assignment-scope.service.ts:285–333; role-assignment-rule.service.ts:133–155, 301–336, 456–460; role-permission.service.ts:163–182, 223–243; role-permission-command.service.ts:166–174, 334–340. Source reachability and payload inventory are reported code-reading evidence, not independent test or deployment evidence from this publication.

The Edit Options exception excludes refusal Audit events from that endpoint; it does not suppress independent Identity session-network observations or other already-approved infrastructure events. Pure I2/I3/validator calls publish no events themselves. Count refusal ownership using matching event types and correlation, not by assuming an HTTP request produces no Audit activity.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].

Implementation evidence (2026-10-27
