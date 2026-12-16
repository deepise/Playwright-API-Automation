---
pageId: "96960513"
title: "3.5.10.2. Get Audit Event"
spaceKey: "MIDAS"
version: 12
lastModified: "2026-12-01T15:17:47.262Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96960513/3.5.10.2.+Get+Audit+Event"
parentId: "90308696"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.10. Audit API Index"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.10.2. Get Audit Event

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved Audit read-API decisions below supersede conflicting text on this page. Error codes in earlier revisions are superseded: archive required is 422/7007 (was 7002), scope not authorized is 403/7004 (was 7003), and service unavailable is 503/7008 (was 503/7004). 7002 and 7003 remain Audit ingestion codes and are never returned by the read APIs. Public messages are defined only in the canonical table on 3.5.10 Audit API Index. Publishing this design does not verify the repository, CI, deployed Cosmos indexes or provider-backed tests.

|  |
| --- |

# 1\. API Name

Get Audit Event

* * *

# 2\. Purpose

The Get Audit Event API retrieves the authorized detail view of one immutable Audit event.

It is responsible for:

```text
Authenticating the caller

Authorizing Audit read access

Resolving the caller's organizational scope

Locating the requested Audit event

Enforcing tenant / platform scope

Preventing cross-tenant event-existence leakage

Applying privilege-aware sensitive-data projection

Decrypting approved sensitive fields where permitted

Masking protected fields for lower-privileged callers

Returning changed-field detail

Returning actor / affected-user context

Returning resource / correlation / session context

Returning network / geo / device context where permitted

Recording Audit-event viewing itself
```

The endpoint returns:

```text
One Audit Event
```

not:

```text
A list

An archive export

A raw Cosmos document
```

* * *

# 3\. Interface Type

```text
HTTP API
```

* * *

# 4\. API Exposure

```text
PUBLIC
```

The endpoint is available only to authenticated and authorized Audit consumers.

* * *

# 5\. Primary Consumers

Expected consumers include:

```text
Super Admin

Bank Auditor

Compliance User

Internal Security / Operations

Platform Support

Bank Director / CxO
```

subject to:

```text
AUDIT.READ

Authorized Scope

Sensitive-Data Permissions
```

* * *

# 6\. Transport

```text
HTTP / REST
```

* * *

# 7\. HTTP Method

```text
GET
```

* * *

# 8\. Endpoint

```text
GET /api/v1/audit/events/{auditEventId}
```

* * *

# 9\. Path Parameter

```text
auditEventId
```

represents the immutable Audit event identifier.

Example:

```text
GET /api/v1/audit/events/
ae7d5c41-65f4-44e7-9ef1-321f296f78bb
```

* * *

# 10\. Authentication Requirement

```text
Authenticated Access Token Required
```

The normal Identity session-validation pipeline applies.

Conceptually:

```text
Access Token
        ↓
Session Validation
        ↓
AuthenticatedPrincipal
        ↓
Authorization
        ↓
Audit Detail
```

* * *

# 11\. Authorization Requirement

The caller must hold a current `AUDIT.READ` grant, decided through 3.5.2.I1 Authorize Operation from current grants and never from role names.

The Authorization model already uses `AUDIT.READ` as the example read capability for `BANK_AUDITOR`. :chatgpt-content-reference{index="2"}

Authorization must additionally determine:

```text
Tenant Scope

Region / Branch Scope where applicable

Platform Scope

Sensitive-PII Visibility
```

* * *

# 12\. Required Permission

Baseline:

```text
AUDIT.READ
```

This grants access to:

```text
Authorized Audit Event Detail
```

It does not automatically grant:

```text
Cross-Tenant Access

Sensitive PII Decryption

Unmasked Device Identifiers

Other Restricted Security Fields
```

Those require applicable scope/policy/permission.

* * *

# 13\. Sensitive-Data Permission

The detail endpoint may return more sensitive information than the search endpoint.

Visibility follows the Search scope rules: PLATFORM-scoped `AUDIT.READ` without `AUDIT.CROSS_TENANT.READ` sees platform-level events only; TENANT scope needs the Tenant hierarchy and returns 503/2020 while it is unavailable; REGION and BRANCH scopes are deferred.

Visibility uses the caller's currently authorized scope, established before the query. Cross-tenant visibility on detail is included only when the caller is currently eligible (evaluated without auditing through 3.5.2.I3) and the cross-tenant lookup's operation authority is then enforced. An ID not found in the visible scope is 404/7001; an unsuccessful lookup never triggers a step-up challenge. Sensitive fields are revealed only when 3.5.2.I3 allows `AUDIT.SENSITIVE_DATA.READ`; otherwise the masked projection is returned.

`AUDIT.SENSITIVE_DATA.READ` requires fresh MFA. It reveals the full email, the full IP (only within `AUDIT_FULL_IP_ACCESS_DAYS`) and the IP hash. When 3.5.2.I3 returns DENY or STEP\_UP\_MFA\_REQUIRED, the masked projection is returned with no error and no access-denied or step-up event. When Authorization is unavailable, the request returns 503/2020. `device.deviceId` (the server device UUID) is returned when present to any reader permitted to read the event. The client installation ID is never returned.

Conceptually:

```text
AUDIT.READ
    → basic authorized Audit detail

AUDIT.SENSITIVE_DATA.READ
    → additionally reveal approved
      decrypted / unmasked sensitive fields
```

Do not overload:

```text
SUPER_ADMIN role name
```

as the permission check.

Use Authorization capability/policy.

* * *

# 14\. Applicable Scope

Scope is determined server-side.

Examples:

```text
Super Admin
    → PLATFORM scope + AUDIT.CROSS_TENANT.READ + fresh MFA
    → may view cross-tenant events

Bank Auditor
    → TENANT scope
    → own tenant only
    → 503/2020 while the Tenant hierarchy is unavailable

Bank Director
    → TENANT scope (REGION / BRANCH deferred)
    → 503/2020 while the Tenant hierarchy is unavailable

Platform Support
    → PLATFORM-scoped AUDIT.READ
    → platform-level events only
```

* * *

# 15\. Resource Ownership / Scope Rule

The caller must be authorized for the Audit event's effective scope.

Conceptually:

```text
Audit Event Scope
        ⊆
Caller Authorized Scope
```

If not:

```text
Do Not Return Event Data
```

* * *

# 16\. Event Existence Privacy

A caller must not be able to discover that an Audit event exists outside their authorized scope.

Example:

```text
Tenant A User

requests Audit Event belonging to Tenant B
```

Do not respond with:

```text
403
Event exists but you cannot access it
```

if that confirms cross-tenant existence.

Recommended public behavior:

```text
404 / 7001
```

for both:

```text
Event does not exist

Event exists but is outside caller's authorized scope
```

This prevents cross-tenant information leakage.

* * *

# 17\. Audit Event Not Found

The existing platform error catalogue already assigns:

```text
7001
AuditLogEntryNotFoundException
```

HTTP:

```text
404
```

for:

```text
No Audit event exists with the requested identifier
```

:chatgpt-content-reference{index="3"}

Use the same public result for an event outside caller scope where existence must remain concealed.

* * *

# 18\. Request Headers

Required:

```text
Authorization: Bearer <access-token>
```

Standard:

```text
x-correlation-id
```

No request body is required.

* * *

# 19\. Request Body

```text
None
```

* * *

# 20\. Path Parameter Validation

`auditEventId` must be:

```text
auditEventId follows the same contract as the Audit publisher: non-blank, at most 255
characters ( AUDIT_FIELD_LIMITS.EVENT_ID ), and containing none of / , \ , ? , # . It is not
required to be a UUID: current producers emit UUIDv4, but other valid stored ids exist and must
stay reachable. Anything else returns 400/0001.
```

Malformed identifier syntax is:

```text
400 / 0001
```

not:

```text
7001
```

Example:

```text
/audit/events/not-a-valid-id
```

should fail validation.

* * *

# 21\. Processing Flow

```text
Receive Request
        ↓
Authenticate User / Session
        ↓
Audit queries enabled?                 (no → 403/7006)
        ↓
Detail rate budget                     (exceeded → 429/7009 + Retry-After)
        ↓
Validate auditEventId                  (→ 400/0001)
        ↓
Authorize AUDIT.READ                   (3.5.2.I1)
        ↓
Query Index Verified?                  (no → 503/7008)
        ↓
Establish Authorized Lookup Scope      (before any query; see §23)
        ↓
Look Up Id Within That Scope Only
        ↓
Distinct Documents Found?
    ├── 0 → 404 / 7001 (no further authorization call)
    ├── 2 or more → 500 / 0000 + integrity alert
    └── 1
          ↓
      Re-check Scope and Retention
          ↓
      Sensitive Projection             (3.5.2.I3 AUDIT.SENSITIVE_DATA.READ)
          ↓
      Map to Published Detail DTO
          ↓
      Durably Record AUDIT_EVENT_VIEWED (not accepted → 503/7008, response withheld)
          ↓
      Return 200
```

* * *

# 22\. Event Lookup Strategy

The external endpoint uses only:

```text
auditEventId
```

The frontend must not be required to know:

```text
tenantId

yearMonth

partitionKey
```

to retrieve an event.

Cosmos lookup mechanics remain internal.

* * *

# 23\. Partition Lookup

The id does not encode the partition, so the server establishes the caller's currently authorized lookup scope **before** any query and queries only that scope.

1. **Operation.** `AUDIT.READ` is authorized through 3.5.2.I1 Authorize Operation: DENY → 403/2008; STEP\_UP\_MFA\_REQUIRED → 403/2009; unavailable → 503/2020.

2. **Scope.** Start from the scope the caller is independently authorized for (its authorized TENANT and platform scopes). Then evaluate `AUDIT.CROSS_TENANT.READ` (target PLATFORM) through 3.5.2.I3 Evaluate Authorization. When the evaluation returns DENY or STEP\_UP\_MFA\_REQUIRED, the lookup scope is not widened; no step-up is requested and no event is published.

    Audit detail lookup (consumer example): when `evaluate(AUDIT.CROSS_TENANT.READ)` returns ALLOW, Audit calls `authorize(AUDIT.CROSS_TENANT.READ)` before any cross-tenant query. If that returns DENY or STEP\_UP\_MFA\_REQUIRED, Audit keeps only the scope the caller is independently authorized for and runs the lookup there; without independently authorized narrower access the request is denied or requires step-up. This is specific to Audit's lookup scope and is not a general fallback for protected operations. A dependency failure propagates 503/2020.

    When `authorize(AUDIT.CROSS_TENANT.READ)` returns ALLOW, the authorized cross-tenant lookup runs.

3. **Lookup.** All inputs are parameterized.

    - Tenant and platform scopes: `id = @id` constrained to the scope's `<scope>|yyyyMM` keys, from the cutoff month to the current month, plus the next month within the ingestion clock-skew allowance. The combined key list is deduplicated before it is split into chunks of at most 128 keys.

    - Each scope class keeps its own predicate: platform → `(NOT IS_DEFINED(c.tenant) OR IS_NULL(c.tenant))`; tenant T → `c.tenant.tenant_id = @T`. A document is visible when it is in a selected partition and matches at least one class predicate for that partition. Scopes can overlap: a tenant whose id is `platform` produces keys with the same prefix as the platform scope.

    - Cross-tenant: a cross-partition `id = @id AND occurred_at >= @cutoff` lookup.

    - Results are read until two distinct documents are found or every chunk is exhausted. A page that is empty, or holds one result while more results are pending, proves neither absence nor uniqueness. All query work shares the 10-second request deadline; exceeding it returns 503/7008.

4. **No match** → 404/7001 "Audit event could not be found". Absent, outside the caller's scope, a platform event without platform scope, and outside retention all return the identical 404/7001. An unsuccessful lookup never triggers another authorization call and never escalates.

5. **One document** → the scope and retention are re-checked in code; the sensitive projection is decided through 3.5.2.I3; the access event is durably recorded; 200 is returned.

6. **Two or more distinct documents** → 500/0000 "Unexpected system failure". Nothing is returned, neither match is chosen, and a bounded integrity alert is raised. Documents are identified internally by partition key and id, so the same physical document seen through two overlapping scopes or two chunks counts once and is never reported as a duplicate.

No broader lookup is ever made to learn whether the id exists outside the caller's scope. A caller whose current grants resolve to more than 25 tenant scopes without cross-tenant authority receives 503/7008, and operators are alerted. The 25-scope cap, the 128-key chunk and the 10-second deadline are documented operational limits pending provider verification, not Cosmos guarantees.

The public contract remains `GET /audit/events/{auditEventId}`.

* * *

# 24\. Do Not Expose Partition Mechanics

The API must not return:

```text
partition_key

Cosmos _rid

Cosmos _etag

Cosmos _self

Cosmos _attachments

RU Charge

Container Name
```

* * *

# 25\. Response Detail Scope

The detail endpoint may return:

```text
Audit Identity

Timestamp

Schema Version

Event Category

Event Type

Source Module

Result

Actor Context

Affected User Context

Tenant Context

Region / Branch Context

Resource Context

Changed Fields

Correlation Context

Session Context

Request Context

Device Context

Network Context

Geo Context

Approved Metadata
```

subject to projection policy.

* * *

# 26\. Recommended Response DTO

Conceptually:

```typescript
class AuditEventDetailDto {
  auditEventId: string;
  schemaVersion: string;              // "v1"
  occurredAt: string;
  eventCategory: string;
  eventType: string;
  sourceModule: string;               // the producer's registered value, exactly as stored (e.g. "identity")
  result: 'SUCCESS' | 'FAILED' | 'DENIED';
  actor: AuditActorDto;               // §34: actorType, actorId?, displayName? (masked), email? (masked unless sensitiveDataRevealed)
  affectedUser?: { userId: string };
  tenant?: AuditTenantContextDto;     // tenantId, tenantName?
  region?: AuditRegionContextDto;     // regionId?, regionName? — event-time snapshot
  branch?: AuditBranchContextDto;     // branchId?, branchName? — event-time snapshot
  resource?: AuditResourceContextDto; // resourceType, resourceId?
  changes?: AuditFieldChangeDto[];    // field, before, after — validated plaintext (§43)
  correlation?: AuditCorrelationContextDto; // correlationId?, requestId?, traceId?
  session?: AuditSessionContextDto;   // sessionId
  device?: AuditDeviceContextDto;     // deviceType?, browserName?, browserVersion?, osName?, osVersion?
  network?: AuditNetworkContextDto;   // ipAddress? (masked unless revealed), ipHash? (revealed only), userAgent?
  geo?: AuditGeoContextDto; // country?, region?, city?, source? (approved additive amendment)
  failure?: { reasonCode: string };   // only when the reason code is allow-listed (§57)
  metadata?: Record<string, unknown>; // closed, bounded schema per (sourceModule, eventType) (§57)
  sensitiveDataRevealed: boolean;     // true only when a full email, full IP or IP hash is included
}
```

This is a logical representation.

Do not mirror the raw Cosmos document blindly.

* * *

# 27\. Event Identity

Return:

```text
auditEventId
```

This is the stable application-level event identifier.

Example:

```json
{
"auditEventId":
"ae7d5c41-65f4-44e7-9ef1-321f296f78bb"
}
```

* * *

# 28\. Schema Version

Return:

```text
schemaVersion
```

because Audit supports historical schema evolution.

Example:

```json
{
"schemaVersion": "v1"
}
```

The API should normalize supported historical schemas into a stable DTO wherever practical.

* * *

# 29\. Timestamp

Return:

```text
occurredAt
```

in:

```text
ISO 8601 UTC
```

Example:

```json
{
"occurredAt":
"2026-10-03T06:40:15.214Z"
}
```

UTC is the platform's standard persistence/time basis. :chatgpt-content-reference{index="4"}

* * *

# 30\. Event Category

Return:

```text
eventCategory
```

using:

```text
AUDIT_EVENT_CATEGORY
```

Examples:

```text
IDENTITY

AUTHORIZATION

USER_MANAGEMENT

TENANT_MANAGEMENT

NOTIFICATION
```

The shared global constants define the Audit category vocabulary. :chatgpt-content-reference{index="5"}

* * *

# 31\. Event Type

Return:

```text
eventType
```

Examples:

```text
LOGIN_SUCCEEDED

PASSWORD_RESET_COMPLETED

ROLE_ASSIGNED

USER_SUSPENDED
```

Each source module owns its event types.

* * *

# 32\. Source Module

Return:

```text
sourceModule
```

Example:

```text
identity
```

Remember:

```text
eventCategory
```

and:

```text
sourceModule
```

are separate concepts.

* * *

# 33\. Result

Return:

```text
result
```

using global values:

```text
SUCCESS

FAILED

DENIED
```

The platform already defines their standard meanings. :chatgpt-content-reference{index="6"}

* * *

# 34\. Actor Context

Conceptual DTO:

```typescript
class AuditActorDto {
  actorType: 'USER' | 'SYSTEM' | 'SERVICE';

  actorId?: string;

  displayName?: string;

  email?: string;
}
```

`actorType` uses:

```text
USER

SYSTEM

SERVICE
```

from the global Audit actor taxonomy. :chatgpt-content-reference{index="7"}

* * *

# 35\. User Actor

For:

```text
actorType = USER
```

the response may include:

```text
actorId

displayName

email
```

subject to sensitive-data projection.

* * *

# 36\. System Actor

For:

```text
actorType = SYSTEM
```

example:

```json
{
  "actorType": "SYSTEM",
  "displayName": "SYSTEM"
}
```

A human user ID is not required.

* * *

# 37\. Service Actor

For:

```text
actorType = SERVICE
```

the response may include:

```text
service identity / name

service actor ID
```

where recorded.

* * *

# 38\. Affected User

If the event directly affects a user separate from the actor:

```text
affectedUser
```

may be returned.

Example:

```json
{
  "userId": "u-200"
}
```

This supports scenarios such as:

```text
HR Admin suspends user

Super Admin resets another user's access

Manager changes user's role
```

* * *

# 39\. Tenant Context

Where applicable:

```json
{
  "tenantId": "tenant-123",
  "tenantName": "Example Bank"
}
```

For platform events:

```text
tenantId may be absent / null
```

The event may still have:

```text
USER

SYSTEM

SERVICE
```

actor context.

* * *

# 40\. Region / Branch Context

Where applicable, return:

```text
region

branch
```

such as:

```json
{
  "region": {
    "regionId": "region-10",
    "regionName": "West"
  },
  "branch": {
    "branchId": "branch-20",
    "branchName": "Pune Main"
  }
}
```

Only if:

```text
Stored

Relevant

Authorized
```

* * *

# 41\. Resource Context

Conceptually:

```json
{
  "resourceType": "USER",
  "resourceId": "u-200"
}
```

This identifies the business/security resource affected by the event.

* * *

# 42\. Changed Fields

The Audit design uses:

```text
Changed Fields Only
```

rather than full request/response bodies.

Return:

```text
changes[]
```

where applicable.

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

* * *

# 43\. Sensitive Changed Fields

`changes[]` holds validated plaintext and has no encrypted representation in this release. Ingestion's rejection of prohibited personal data and secrets is unchanged. Permitted non-sensitive changes are returned through the established safe response projection. Sensitive changes support, if introduced later, requires a separately documented storage and disclosure contract.

No `changes[]` value is ever decrypted. A decryption failure (503/7008, §64 and §87) concerns only the supported encrypted fields elsewhere in the detail response, never `changes[]`.

* * *

# 44\. Prohibited Change Values

Even privileged Audit readers must never receive secrets that should not exist in Audit in the first place.

Never return:

```text
Password

Password Hash

OTP

OTP Verifier

Access Token

Refresh Token

Refresh Token Hash

Reset Token

Invitation Token

Private Keys

API Secrets
```

Identity security documents already prohibit tokens/secrets from being written into Audit context. :chatgpt-content-reference{index="8"}

* * *

# 45\. Correlation Context

Conceptual response:

```json
{
  "correlationId":
    "9f04a778-c6f4-4c81-9ce3-e0eef95e212e",

  "requestId":
    "req-123",

  "traceId":
    "8424c72e-9651-4d76-8913-a59ccf565a49"
}
```

Return only fields actually stored for the event.

* * *

# 46\. Session Context

Where applicable:

```json
{
  "sessionId": "session-987"
}
```

Session ID remains useful for security investigations.

It should not be confused with:

```text
Access Token

Refresh Token
```

* * *

# 47\. Device Context

Conceptual:

```json
{
  "deviceType": "DESKTOP",
  "browserName": "Edge",
  "browserVersion": "154",
  "osName": "Windows",
  "osVersion": "11"
}
```

Device/browser/OS information is contextual, not proof of physical-device identity. The Identity device model explicitly makes this distinction. :chatgpt-content-reference{index="9"}

* * *

# 48\. `client_device_id`

The design treats:

```text
client_device_id
```

as sensitive/confidential device information. :chatgpt-content-reference{index="10"}

If Audit stores it:

```text
Encrypted Representation
+
Permitted Projection
```

should be used.

Recommended default:

```text
Do Not Return client_device_id
```

for ordinary `AUDIT.READ`.

Not returned in this release, for any permission. This restriction applies to `client_device_id`, the client installation ID. It does not restrict `device.deviceId`, the server device UUID, which is returned when present to any permitted event reader.

* * *

# 49\. Network Context

Conceptually:

```json
{
  "ipAddress": "...",
  "ipHash": "...",
  "userAgent": "..."
}
```

but projection depends on:

```text
Privacy Stage

Caller Permission
```

* * *

# 50\. IP Privacy Stage

The Audit design distinguishes:

```text
Recent Investigation Window

Long-Term Retention
```

Recent event:

```text
Full IP may still exist
```

Older event:

```text
Exact IP may already be masked / privacy-reduced
```

The API must respect the current stored privacy state.

It must not try to reconstruct an exact IP after privacy reduction.

* * *

# 51\. IP Projection

Recommended behavior:

```text
AUDIT.SENSITIVE_DATA.READ not ALLOW (3.5.2.I3)
    → masked IP, no IP hash

AUDIT.SENSITIVE_DATA.READ ALLOW, event within AUDIT_FULL_IP_ACCESS_DAYS
    → full IP + IP hash

AUDIT.SENSITIVE_DATA.READ ALLOW, event older than AUDIT_FULL_IP_ACCESS_DAYS
    → masked IP + IP hash
```

Example:

```text
10.25.14.xxx
```

* * *

# 52\. Deterministic IP Hash

The deterministic IP hash is primarily for:

```text
Security Correlation

Trend Analysis
```

Recommended baseline:

```text
Do Not Expose ipHash to normal frontend users
```

`ipHash` is returned only on this endpoint, and only when 3.5.2.I3 returns ALLOW for `AUDIT.SENSITIVE_DATA.READ` with fresh MFA. It is never returned in search results.

Do not expose it simply because it exists in storage.

* * *

# 53\. User-Agent

User-Agent can be returned where useful for:

```text
Security Investigation

Device Context
```

However, normalized fields such as:

```text
Browser

OS

Device Type
```

are generally easier for normal UI consumption.

The shared user-agent parser already normalizes those fields. :chatgpt-content-reference{index="11"}

* * *

# 54\. Geo Context

Audit geo detail may include:

```text
Country

Region / State

City
```

Example:

```json
{
  "country": "IN",
  "region": "Maharashtra",
  "city": "Pune"
}
```

Do not return:

```text
Latitude

Longitude
```

because those are intentionally excluded from the finalized Audit geo design.

* * *

# 55\. Email Handling

Audit email handling follows:

```text
Encrypted Value

+
Masked Value
```

where stored.

Recommended projection:

```text
3.5.2.I3 returns ALLOW for AUDIT.SENSITIVE_DATA.READ (fresh MFA)
    → decrypt the email

DENY or STEP_UP_MFA_REQUIRED
    → masked email, no error, no step-up event

Authorization unavailable
    → 503/2020
```

Example masked value:

```text
h*****@example.com
```

* * *

# 56\. Display Name

Display name may remain:

```text
Plain

or

Masked
```

depending on the caller's projection policy.

Do not assume:

```text
Authenticated
```

means:

```text
May view all PII
```

* * *

# 57\. Metadata

`metadata` may contain event-specific context.

The API must:

```text
Whitelist / project approved keys

Apply redaction

Apply sensitive-field rules
```

Do not return the raw stored metadata object blindly.

Metadata is returned only for keys registered for the event's `(sourceModule, eventType)`, each with a typed schema: string with a maximum length, integer or number, boolean, ISO timestamp, enum, bounded array, or closed object.

- Every schema is closed and bounded: nesting depth at most 3, at most 32 keys per object, strings at most 512 characters unless the schema says otherwise, bounded arrays, and at most 4 KiB per projected metadata object.

- Unknown keys, type mismatches and out-of-bound values are dropped and counted. They are never returned and never cause an error. Values are still screened for secret keys.

- Metadata of an event type with no registered schema is dropped.

- `failure.reasonCode` is returned only when it is in the explicit allow-list of safe reason codes for the event's `(sourceModule, eventType)`; otherwise it is omitted. `failure.message` is never returned.

- Internal values such as partition keys are never metadata.

Audit's own events:

| Event | Key | Schema |
| --- | --- | --- |
| `AUDIT_SEARCH_PERFORMED` | `scope` | enum `TENANT` \| `PLATFORM` \| `CROSS_TENANT` |
|  | `targetTenantId` | string(255) |
|  | `from`, `to` | ISO timestamp |
|  | `filters` | closed object, at most 12 keys: `eventType`, `eventCategory`, `sourceModule`, `resourceType` as string(100); `resourceId`, `actorId`, `affectedUserId`, `correlationId`, `sessionId` as string(255); `actorType`, `result` as enum; `sortDirection` as enum `ASC` \| `DESC` |
|  | `page`, `limit`, `resultCount`, `totalCount` | integer |
| `AUDIT_EVENT_VIEWED` | `viewedEventType` | string(100), successful views only |
|  | `viewedTenantId` | string(255), successful views only |
|  | `sensitiveDataRevealed` | boolean |
|  | `sensitiveProjection` | enum `REVEALED` \| `NOT_AUTHORIZED` \| `STEP_UP_REQUIRED` |
|  | `lookupScope` | enum `TENANT` \| `PLATFORM` \| `CROSS_TENANT`, unsuccessful lookups only |

Other producers' keys are shown only after the owning module registers their schemas.

* * *

# 58\. Metadata Size

The Audit module already enforces event-payload size limits during publication.

The detail API should nevertheless avoid excessive payload amplification.

Large metadata should be:

```text
Bounded

Projected

Safe to serialize
```

* * *

# 59\. Request / Response Bodies

Audit does not store raw:

```text
HTTP Request Body

HTTP Response Body
```

as a general pattern.

Therefore this API should not attempt to reconstruct or expose them.

* * *

# 60\. Full Event Example

Example authorized detail response:

```json
{
  "httpStatus": 200,
  "message": "Audit event retrieved successfully",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": {
    "auditEventId": "ae7d5c41-65f4-44e7-9ef1-321f296f78bb",
    "schemaVersion": "v1",
    "occurredAt": "2026-10-03T06:40:15.214Z",
    "eventCategory": "USER_MANAGEMENT",
    "eventType": "USER_STATUS_CHANGED",
    "sourceModule": "users",
    "result": "SUCCESS",
    "actor": {
      "actorType": "USER",
      "actorId": "u-100",
      "displayName": "H***** P****",
      "email": "h*****@example.com"
    },
    "affectedUser": {
      "userId": "u-200"
    },
    "tenant": {
      "tenantId": "tenant-123",
      "tenantName": "Example Bank"
    },
    "region": {
      "regionId": "region-10",
      "regionName": "West"
    },
    "branch": {
      "branchId": "branch-20",
      "branchName": "Pune Main"
    },
    "resource": {
      "resourceType": "USER",
      "resourceId": "u-200"
    },
    "changes": [
      {
        "field": "status",
        "before": "ACTIVE",
        "after": "SUSPENDED"
      }
    ],
    "correlation": {
      "correlationId": "9f04a778-c6f4-4c81-9ce3-e0eef95e212e",
      "requestId": "req-123",
      "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49"
    },
    "session": {
      "sessionId": "session-987"
    },
    "device": {
      "deviceType": "DESKTOP",
      "browserName": "Edge",
      "browserVersion": "154",
      "osName": "Windows",
      "osVersion": "11"
    },
    "network": {
      "ipAddress": "10.25.14.xxx"
    },
    "geo": {
      "country": "IN",
      "region": "Maharashtra",
      "city": "Pune"
    },
    "metadata": {
      "reason": "Administrative security action"
    },
    "sensitiveDataRevealed": false
  }
}
```

* * *

# 61\. Success HTTP Status

```text
200 OK
```

* * *

# 62\. Success Message

Recommended developer-facing message:

```text
Audit event retrieved successfully
```

Decorator:

```typescript
@SuccessMessage(
  'Audit event retrieved successfully',
)
```

* * *

# 63\. Audit Event Not Found Error

Use the already assigned:

```text
7001
```

HTTP:

```text
404 Not Found
```

Developer-facing message:

```text
Audit event could not be found
```

This covers:

```text
Event does not exist

Event is not visible in caller's authorized scope
```

where existence must remain concealed.

* * *

# 64\. Temporary Service Failure

Use 503/7008 for:

- Cosmos, query or configuration unavailability;

- a supported encrypted field (the email or the full IP) selected for an authorized disclosure whose decryption key is unavailable (never `changes[]`, which holds no encrypted values);

- a query index not yet verified;

- an exceeded query deadline;

- a rate-limit store outage;

- an access event that cannot be durably accepted;

- a scope set beyond the 25-tenant-scope operational limit.

Duplicate matches for one id are an integrity failure and return 500/0000. `7004` remains the registered 403 scope code and is not used by this endpoint. Messages: see the canonical table on 3.5.10.

* * *

# 65\. Sensitive-Data Access Denied

There are two reasonable models:

```text
A. Return event with masked projection

B. Reject entire event detail request
```

I recommend:

```text
A. Return the event with masked projection
```

when the caller has:

```text
AUDIT.READ
```

but lacks:

```text
AUDIT.SENSITIVE_DATA.READ
```

This gives legitimate Audit readers useful event context without unnecessarily failing the whole request.

Therefore:

```text
No separate appCode
```

is needed merely because sensitive fields are masked.

The decision uses 3.5.2.I3 Evaluate Authorization, so a masked response publishes no access-denied or step-up event. `AUDIT_EVENT_VIEWED` records `sensitiveProjection` (`NOT_AUTHORIZED` or `STEP_UP_REQUIRED`) so security can see that masking happened.

* * *

# 66\. Missing `AUDIT.READ`

If the caller lacks:

```text
AUDIT.READ
```

use the standard Authorization-module denial contract.

Do not create:

```text
700x
```

just to duplicate an Authorization failure.

* * *

# 67\. Scope Violation Behavior

For direct event lookup:

```text
Event exists outside caller scope
```

should return:

```text
404 / 7001
```

the same blocks with `403 / 7004`.

because the direct identifier lookup could otherwise confirm the existence of another tenant's event.

This intentionally differs from:

```text
Search Audit Events
```

where a caller explicitly submits an unauthorized tenant/scope filter and receives:

```text
403 / 7003
```

* * *

# 68\. Error-Code Usage Summary

| appCode | HTTP | Used by this API | Condition |
| --- | --- | --- | --- |
| `7001` | `404` | Yes | Not found, not visible, or outside retention |
| `7006` | `403` | Yes | Audit queries disabled |
| `7008` | `503` | Yes | See §64 |
| `7009` | `429` | Yes | Detail rate budget exceeded; the response carries `Retry-After` |
| `0001` | `400` | Yes | Path validation failed |
| `2008` / `2009` / `2020` | `403` / `403` / `503` | Yes | Authorization contract for `AUDIT.READ` and the cross-tenant lookup |
| `1073` | `503` | Yes | Identity session validation outage |
| `0000` | `500` | Yes | Integrity failure (duplicate id) or unexpected failure |

`7002` and `7003` (ingestion), `7004` and `7005` (search only) and `7007` (search range) are never returned by this API. Messages: see the canonical table on 3.5.10.

* * *

# 69\. Internal vs Public Failure Mapping

| Internal condition | HTTP | appCode |
| --- | --- | --- |
| `auditEventId` blank, longer than 255 characters, or containing `/ \ ? #` | `400` | `0001` |
| Missing `AUDIT.READ` | `403` | `2008` |
| `AUDIT.READ` requires fresh MFA the caller lacks | `403` | `2009` |
| Audit queries disabled | `403` | `7006` |
| Event does not exist | `404` | `7001` |
| Event outside the caller's authorized scope (never queried) | `404` | `7001` |
| Platform-level event, caller lacks platform scope (never queried) | `404` | `7001` |
| Event older than the active-retention cutoff | `404` | `7001` |
| Caller not eligible for sensitive data (3.5.2.I3 DENY or STEP\_UP) | `200` | — (masked projection) |
| Detail rate budget exceeded (`Retry-After` set) | `429` | `7009` |
| Identity session validation outage | `503` | `1073` |
| Tenant hierarchy or Authorization unavailable | `503` | `2020` |
| Query storage or configuration unavailable; index not verified; deadline exceeded; limiter store unavailable; scope set beyond limit | `503` | `7008` |
| Decryption key unavailable for a supported encrypted field selected for an authorized disclosure (not `changes[]`) | `503` | `7008` |
| Access event not durably accepted | `503` | `7008` |
| Two or more distinct documents for one id (integrity) | `500` | `0000` |
| Unexpected system failure | `500` | `0000` |

Messages: see the canonical table on 3.5.10.

* * *

# 70\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | appCode | `data` |
| --- | --- | --- | --- |
| Request validation failure | `400` | `0001` | Validation messages |
| Permission missing / recent MFA required | `403` | `2008` / `2009` | `[]` |
| Audit queries disabled | `403` | `7006` | `[]` |
| Audit event unavailable or not visible | `404` | `7001` | `[]` |
| Rate budget exceeded (`Retry-After` set) | `429` | `7009` | `[]` |
| Identity session validation unavailable | `503` | `1073` | `[]` |
| Tenant hierarchy or Authorization unavailable | `503` | `2020` | `[]` |
| Audit service temporarily unavailable | `503` | `7008` | `[]` |
| Integrity failure or unexpected failure | `500` | `0000` | `[]` |

Each `message` is the canonical text on 3.5.10.

Missing `AUDIT.READ` follows the shared Authorization error contract.

* * *

# 71\. Example Not Found Response

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "7001",
  "message": "Audit event could not be found",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": []
}
```

This same response may be used when:

```text
The event does not exist

or

The event exists but is outside caller's authorized scope
```

* * *

# 72\. Example Validation Failure

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": [
    "auditEventId must be a non-blank identifier of at most 255 characters without / \\ ? #"
  ]
}
```

* * *

# 73\. Example Temporary Failure

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "7008",
  "message": "Audit service temporarily unavailable",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": []
}
```

* * *

# 74\. Frontend Localization Contract

As already established:

```text
appCode
    → frontend localization / behavior

message
    → developer-facing API execution description
```

Example:

```text
7001
```

Frontend:

```text
en.json

"7001":
"Audit event could not be found."
```

The frontend must not directly display:

```text
message
```

as product UI text.

* * *

# 75\. Audit of Audit Viewing

Viewing one Audit event is itself a:

```text
Sensitive Read
```

and should be audited.

Recommended event type:

```text
AUDIT_EVENT_VIEWED
```

* * *

# 76\. `AUDIT_EVENT_VIEWED` Context

- **Every successful view**, masked or revealed, publishes `AUDIT_EVENT_VIEWED` with resource `AUDIT_EVENT` and the viewed id. Metadata: `viewedEventType`, `viewedTenantId`, `sensitiveDataRevealed`, `sensitiveProjection` (`REVEALED` | `NOT_AUTHORIZED` | `STEP_UP_REQUIRED`).

- The event must be durably accepted before the response; otherwise the response is withheld with 503/7008.

- No switch disables this: `AUDIT_ACCESS_AUDITING_ENABLED` and `AUDIT_DETAIL_VIEW_AUDITING_ENABLED` are retired, and a leftover value is ignored.

- **An unsuccessful lookup** publishes `AUDIT_EVENT_VIEWED` with `result = FAILED`, failure reason code `NOT_FOUND_OR_NOT_VISIBLE`, the requested id as `resourceId`, and only `lookupScope` (`TENANT` | `PLATFORM` | `CROSS_TENANT`) as metadata. It never carries another event's tenant, type or partition, because the service never determines whether the id exists outside the caller's scope. A failure to record it never changes the 404.

Do not duplicate the entire viewed Audit event into the new Audit event.

* * *

# 77\. Sensitive Data View Audit

If:

```text
Decrypted Email

Full IP

Decrypted client_device_id
```

or other high-sensitivity fields are revealed, capture:

```text
sensitive_data_revealed = true
```

or equivalent metadata.

Do not store:

```text
the decrypted sensitive values themselves
```

inside the access Audit event.

* * *

# 78\. Failed Audit Detail Access

Security-relevant attempts should be auditable where appropriate.

Examples:

```text
Every unsuccessful lookup is recorded as NOT_FOUND_OR_NOT_VISIBLE (§76). The service cannot
tell an absent id from one outside the caller's scope, and it never runs a broader query to find
out, so it never records a "cross-tenant lookup attempt" for an event that may not exist.
```

Ordinary malformed:

```text
invalid UUID
```

may remain operational logging only.

* * *

# 79\. Recursive Audit Protection

Viewing an:

```text
AUDIT_EVENT_VIEWED
```

event may itself generate another:

```text
AUDIT_EVENT_VIEWED
```

This is acceptable if deliberate, but avoid recursive processing at persistence level.

The rule is:

```text
User view action
    → audited

Audit storage of that event
    → not recursively audited
```

* * *

# 80\. Data Store

Active Audit history:

```text
Azure Cosmos DB
```

The endpoint does not query:

```text
Azure Blob Archive
```

in Phase 1.

* * *

# 81\. Archived Event Lookup

If an event has already moved fully out of active Cosmos retention:

```text
GET /audit/events/{auditEventId}
```

cannot retrieve it in Phase 1.

Because the detail endpoint only receives:

```text
auditEventId
```

and not archive date/locator context, I recommend:

```text
404 / 7001
```

whenever the event's `occurred_at` is before the active-retention cutoff (now minus `AUDIT_ACTIVE_RETENTION_YEARS`, inclusive boundary), even if the document is still physically present because cleanup has not run.

Phase 2:

```text
Audit Export / Archive Retrieval
```

will provide archived access.

Do not make this API silently scan Blob archive.

* * *

# 82\. Immutability

This endpoint is strictly:

```text
Read-Only
```

There is no:

```text
PUT

PATCH

DELETE
```

for Audit events.

Active Audit events remain append-only/immutable.

* * *

# 83\. Idempotency

The API is:

```text
Read-Only

Naturally Idempotent
```

Repeated requests should return equivalent projected detail as long as:

```text
Stored Event

Caller Authorization

Privacy Stage
```

have not changed.

Note that projection may change over time because:

```text
IP Privacy Reduction

Authorization Change

Sensitive-Data Permission Change
```

can legitimately alter what the caller is allowed to see.

* * *

# 84\. PII Projection Is Dynamic

The stored Audit document and API response are intentionally not identical.

Conceptually:

```text
Stored Event
        ↓
Caller Authorization
        ↓
Privacy Stage
        ↓
Projection Policy
        ↓
API DTO
```

This allows the same immutable event to remain compliant while visibility changes according to policy.

* * *

# 85\. Encryption Boundary

The API layer must not directly implement ad hoc decryption.

Use:

```text
Approved Audit Sensitive Data Projector

+
Existing Platform Encryption Utility
```

Encryption keys remain:

```text
Azure Key Vault / secure runtime injection
```

and are never returned to the client.

* * *

# 86\. Decryption Failure

If an encrypted field exists but cannot be decrypted due to a temporary infrastructure/key-service issue:

Recommended behavior:

```text
Fail the detail request
```

rather than silently representing:

```text
ciphertext
```

as user data.

Return:

```text
503 / 7004
```

where the condition is recognized as temporary.

* * *

# 87\. Permanent Historical Decryption Issue

If an old event cannot be decrypted because of a permanent historical/key-version issue:

Do not:

```text
Return ciphertext
```

Preferred behavior:

```text
Return safely masked / unavailable representation
```

where policy permits.

Example:

```json
{
"email": "[unavailable]"
}
```

and generate:

```text
Operational Security Alert
```

This should not necessarily make the entire Audit event inaccessible if non-sensitive history remains valid.

* * *

# 88\. Schema Compatibility

The API must support historical Audit schema versions according to the Audit reader/projection compatibility policy.

Unknown fields:

```text
Do not automatically expose
```

Supported known fields:

```text
Normalize into stable DTO
```

* * *

# 89\. Metadata Whitelisting

Do not implement:

```typescript
return auditDocument.metadata;
```

without projection.

Instead:

```text
Read Metadata
        ↓
Apply Approved-Key Policy
        ↓
Redact Sensitive Keys
        ↓
Return Safe Metadata
```

The shared platform already defines logging/serialization redaction concepts for sensitive data. :chatgpt-content-reference{index="12"}

The approved-key policy is the closed, bounded per-`(sourceModule, eventType)` schema in §57.

* * *

# 90\. Logging Requirements

Operational logs may include:

```text
traceId

requested auditEventId

actor user ID

effective authorization scope

projection policy result

sensitiveDataRevealed flag

query duration

Cosmos RU charge
```

Do not log:

**Response caching, budgets, deadline and readiness.**

- Responses carry `Cache-Control: no-store`.

- Detail is limited to 120 requests per IP and 60 per user per minute (configurable; shared SQL limiter). Over budget → 429/7009 with `Retry-After`. If the limiter store is unavailable, the request returns 503/7008; it never passes silently.

- All query work for a request shares the `AUDIT_QUERY_TIMEOUT_SECONDS` (10) total deadline.

- Until the deployed query index is verified, detail returns 503/7008. Index readiness is reported only as detail on the authenticated `/health` endpoint. It never affects liveness, overall readiness, Identity or Notifications.

- The rate budgets, the deadline and the scope and chunk limits are documented operational limits pending provider verification.

```text
Decrypted Email

Full Sensitive Metadata

Full IP unnecessarily

client_device_id

Tokens

Secrets

Encryption Keys
```

* * *

# 91\. Cosmos Diagnostics

The service may capture internal telemetry such as:

```text
RU Charge

Latency

Retry Count

Partition Lookup Method

Throttling
```

These are internal operational diagnostics.

Do not expose them in HTTP response.

* * *

# 92\. Security Considerations

The endpoint must:

```text
Require Authentication

Require AUDIT.READ

Enforce Scope Server-Side

Conceal Out-of-Scope Event Existence

Apply Sensitive-PII Projection Server-Side

Never Return Encryption Metadata

Never Return Raw Secrets

Respect IP Privacy Stage

Keep Archive Separate

Audit Sensitive Audit Viewing

Prevent Direct Cosmos Metadata Exposure
```

* * *

# 93\. Swagger / OpenAPI

Document:

```text
200 Audit Event Retrieved

400 Invalid Audit Event ID (0001)

403 Operation Not Permitted (2008) / Recent MFA Required (2009)
    / Audit Queries Disabled (7006)

404 Audit Event Not Available (7001)

429 Audit Request Rate Limit Exceeded (7009, Retry-After)

500 Unexpected System Failure (0000)

503 Authentication Validation Unavailable (1073)
    / Authorization Unavailable (2020)
    / Audit Service Temporarily Unavailable (7008)
```

Also reference:

```text
Shared Authentication Errors

Shared Authorization Errors
```

Swagger should document the projected domain DTO, not the raw Cosmos document.

* * *

# 94\. Example Request

```http
GET /api/v1/audit/events/ae7d5c41-65f4-44e7-9ef1-321f296f78bb
Authorization: Bearer <access-token>
x-correlation-id: 8424c72e-9651-4d76-8913-a59ccf565a49
```

No request body.

* * *

# 95\. Utilities / Services Used

Conceptually:

```text
AuditQueryService

AuditRepository

AuditScopeResolver

AuditProjectionService

AuditSensitiveDataProjector

AuditEventSchemaAdapter

AuditEventLocator

AuthorizationService

Identity Session Validation

AuditPublisher

getUtcNow()

getRequestCorrelationId()

Audit event id validation (publisher id contract)

safeJsonSerialize()
```

The platform already defines reusable Audit publishing, validation, serialization, correlation, and request-context utilities. :chatgpt-content-reference{index="13"}

* * *

# 96\. Constants Used

Global:

```text
AUDIT_EVENT_CATEGORY

AUDIT_EVENT_RESULT

AUDIT_ACTOR_TYPE

DEFAULT_TIMEZONE

HTTP_HEADER_CORRELATION_ID
```

Shared global Audit vocabulary is already established platform-wide. :chatgpt-content-reference{index="14"}

Audit-specific visibility/masking constants should be used from the Audit module configuration where already defined.

* * *

# 97\. Configuration Used

Relevant Audit configuration includes conceptually:

```text
Audit Module Enabled

Cosmos Database / Container

PII Encryption Enabled

PII Encryption Key Version

IP HMAC Key Version

IP Privacy Reduction Policy

Active Retention

Archive Retention

Sensitive Projection / Masking Policy
```

Use the existing finalized Audit config documents as the implementation source of truth.

Do not hard-code:

```text
Retention Windows

Key Versions

Cosmos Names

Masking Policy
```

inside the controller.

* * *

# 98\. Developer Guidelines

## Never Trust `auditEventId` as Authorization

Knowing an event ID does not grant access.

* * *

## Hide Cross-Tenant Existence

Use:

```text
404 / 7001
```

when the event is unavailable in the caller's scope.

* * *

## Do Not Return Raw Cosmos Documents

Always map through:

```text
AuditProjectionService
```

or equivalent.

* * *

## Mask by Default

If the caller can legitimately read Audit but lacks sensitive visibility:

```text
Return Masked Projection
```

rather than failing the entire event.

* * *

## Never Return Ciphertext

Ciphertext is backend persistence data.

* * *

## Respect Privacy Aging

Older event IP data may be permanently privacy-reduced.

* * *

## Keep Full Change Structure

Preserve:

```text
field

before

after
```

`changes[]` holds validated plaintext; prohibited personal data and secrets are rejected at ingestion (§43).

* * *

## Audit the View

Viewing sensitive Audit detail is itself auditable.

* * *

# 99\. API Summary

```text
API:
Get Audit Event

HTTP:
GET /api/v1/audit/events/{auditEventId}

Exposure:
PUBLIC

Authentication:
Required

Permission:
AUDIT.READ

Sensitive Permission:
AUDIT.SENSITIVE_DATA.READ + fresh MFA
(evaluated through 3.5.2.I3; otherwise masked, no error) Cross-Tenant:
AUDIT.CROSS_TENANT.READ + fresh MFA
(eligibility through 3.5.2.I3, then authorized through 3.5.2.I1;
scope established before the query) Temporary Audit Failure:
503 / 7008

Hierarchy / Authorization Unavailable:
503 / 2020

Rate Limited:
429 / 7009 (Retry-After)

Integrity Failure (duplicate id):
500 / 0000 client_device_id:
Not returned in this release

Scope:
Authorization-controlled

Cross-Tenant:
Platform-scope only

Out-of-Scope Event:
404 / 7001

Event Not Found:
404 / 7001

Validation:
400 / 0001

Temporary Audit Failure:
503 / 7004

Unexpected Failure:
500 / 0000

Data Store:
Active Cosmos Audit Container

Archive:
Not queried in Phase 1

Projection:
Privilege-aware

PII:
Masked / decrypted according to permission

IP:
Subject to retention-stage privacy rules

Email:
Masked unless approved sensitive permission

client_device_id:
Not returned by default

Changes:
Changed fields only

Audit-of-Audit:
AUDIT_EVENT_VIEWED

Success:
200

Success Message:
Audit event retrieved successfully
```

* * *

# 100\. Final Principle

Get Audit Event follows:

```text
Authenticated Caller
        ↓
AUDIT.READ
        ↓
Resolve Authorized Scope
        ↓
Locate Audit Event
        ↓
Scope Match?
    ├── No
    │    → Hide Existence
    │    → 404 / 7001
    │
    └── Yes
         ↓
     Determine Sensitive Visibility
         ↓
     Apply Mask / Decrypt / Omit
         ↓
     Build Stable Audit DTO
         ↓
     Audit the Viewing Action
         ↓
     Return Event Detail
```

The endpoint must separate:

```text
What Exists In Immutable Audit Storage
```

from:

```text
What This Caller Is Allowed To See
```

while preserving:

```text
Tenant Isolation

Sensitive-Data Protection

Historical Integrity

Audit Traceability

PII Privacy

Cross-Tenant Confidentiality
```

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

2.4 Audit document. request\_context.device\_id is added (server device UUID). It is a linkable account/session identifier, kept distinct from client\_device\_id\_encrypted (the client-supplied installation id), and disclosed only through the existing scoped Audit read rules. request\_context.trace\_id is now filled. IP protection is unchanged: encrypted full value, masked form, keyed HMAC with key version; full IP visible 90 days to AUDIT.SENSITIVE\_DATA.READ with fresh MFA; retention 5 years active + 2 years archive (3.4.11.1 §19–22, §35–36).

3.6 Content. Network context = the new IP, protected as in 2.4, with geography per section 4; request context per section 2. Event-specific metadata, with explicit publish-time validation and read-side registration for this event only (generic metadata rules are not loosened):

- previousIpMasked: string, 1–45 characters; the masked form of the previous IP. Visible to any reader allowed to read the event.

- previousIpHash: string, "<keyVersion>:<64 lower-case hex>", maximum 85 characters (key version 1–20 alphanumeric characters; AUDIT\_IP\_HMAC\_KEY\_VERSION is constrained to that length). It is privileged: projected only under the same disclosure policy as network.ipHash (AUDIT.SENSITIVE\_DATA.READ with fresh MFA, decided through 3.5.2.I3), and returning it counts as a sensitive reveal in the reader's own AUDIT\_EVENT\_VIEWED access event. Registering the key in the metadata allow-list does not expose it to ordinary readers: publish-time validation, read-side registration and privileged field projection are three separate controls.

- firstSeenAt: ISO-8601 UTC; the server's transition-observation time, not proof that this IP was never seen before. The previous full IP is not duplicated. Earlier events may help reconstruct a session's network history, but full-IP recovery depends on retention, disclosure policy and event availability and is not guaranteed.

| Metadata key | New-event publish validation | Read projection |
| --- | --- | --- |
| previousIpMasked | Required; string1–45; existing Audit masker output | Permitted scoped event reader |
| previousIpHash | Required; ^\[A-Za-z0-9\]{1,20}:\[a-f0-9\]{64}$; max85 including colon | Same privilege/fresh-MFA as network.ipHash; sensitiveDataRevealed + mandatory AUDIT\_EVENT\_VIEWED |
| firstSeenAt | Required; valid server UTC ISO8601 string, max35; observation timestamp | Permitted scoped event reader |

4.1 Source and attribution. DB-IP "IP to City Lite" (CC BY 4.0), monthly MMDB, reduced accuracy. Attribution "IP geolocation by DB-IP" linking https://db-ip.com is required on every page that displays or uses its results (2.8.20 Audit Event Viewer), in THIRD\_PARTY\_NOTICES.md and in the Swagger geo field descriptions.

4.4 Result. country = ISO 3166-1 alpha-2; region\_state = first subdivision's English name; city = English name. Labels are deterministic (English names only). Partial results are kept. network\_context.geo\_source = the dataset release (e.g. "dbip-city-lite-2026-10") when at least one enabled geo field was derived; otherwise null. Get Audit Event exposes it read-only as geo.source. Locations are approximate and never used for security decisions. Country is the ISO 3166-1 alpha-2 code (for example `GB`), never the English country name. The detail DTO uses `geo.country` (for example `IN`), `geo.region` (English subdivision, for example Maharashtra) and `geo.city` (English name, for example Mumbai).

3.6.10.1 Audit Events: request\_context.device\_id (string, nullable), request\_context.trace\_id (filled), network\_context.geo\_source (string ≤ 40, nullable). No index change; no backfill (geography is never derived retroactively). 3.6.10 summarizes and links this change. Get Audit Event: geo.source (read-only); request deviceId under the existing scoped disclosure; SESSION\_IP\_CHANGED metadata: previousIpMasked and firstSeenAt for any permitted reader, previousIpHash only under the network.ipHash privileged projection (3.6).

AuditDeviceContextDto gains optional deviceId:string|null for the server UUID; never reveal raw client installation ID. AuditGeoContextDto gains optional source:string|null, max40. When returning a geo object without derived provenance, source is null; preserve existing omission of an entirely absent optional geo object. previousIpHash reveal uses the same I3 evaluation, sensitiveDataRevealed flag and mandatory durable access-audit acceptance as network.ipHash. Metadata registration never bypasses this projection.

- Request context: authenticated, unauthenticated and background population; no fabricated values; trusted-override rules (including refresh-supplied context); snapshot persisted in the outbox and used by the relay (no ALS reads at ingestion).

- Session IP change: canonical equivalence (IPv6 forms, IPv4-mapped IPv6); null-previous initialization without event; one committed transition under concurrent same-IP observations; A→B→A yields two events; observation commits independently of a failing handler; refresh observation commits only with a successful refresh; transition and outbox entry roll back together; no update of expired/revoked/invalid sessions; /me and refresh do not extend idle expiry; renewal no longer writes the IP.

- Disclosure: previousIpHash absent for ordinary readers, present for privileged readers with fresh MFA, and counted as a sensitive reveal; previousIpMasked visible to permitted readers; publish-time rejection of malformed or over-length values.

- Geo: disabled switch and field gates; non-public addresses; no match; partial results; stale dataset used with warning; missing or corrupt file (no reader); lookup failure; reader-reload failure keeps last-known-good; SHA-256 mismatch rejected; no coordinates persisted; geo\_source only when a field is derived.

- Refresh: bounded download, redirect, timeout and decompression caps; pinned schema fixture; partial sample records accepted; conditional create (no overwrite); failed refresh keeps last-known-good.

- Reported separately: local validation, GitHub CI, deployed verification, real Azure Blob and Cosmos provider checks, and measured peak memory during the reader swap.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].

### Added detail DTO components

```typescript
interface AuditGeoContextExtension {
  source?: string | null; // max40, server-derived dataset release
}
interface AuditDeviceContextExtension {
  deviceId?: string | null; // max36, server device UUID; not client installation ID
}
// Merge these additive fields into the existing named DTOs; preserve all other fields.
// SESSION_IP_CHANGED.metadata.previousIpHash is conditionally projected, not generally public.
```

### Ordinary versus privileged detail projection

Response data fragments; the existing full response envelope/DTO remains authoritative. Hash is illustrative, not a real IP-derived value. Each successful detail read still requires its own durable access event.

```json
{
  "eventType": "SESSION_IP_CHANGED",
  "device": {
    "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa33001"
  },
  "metadata": {
    "previousIpMasked": "203.0.113.xxx",
    "firstSeenAt": "2026-10-21T12:00:00.000Z"
  },
  "sensitiveDataRevealed": false
}
```

```json
{
  "eventType": "SESSION_IP_CHANGED",
  "device": {
    "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa33001"
  },
  "metadata": {
    "previousIpMasked": "203.0.113.xxx",
    "firstSeenAt": "2026-10-21T12:00:00.000Z",
    "previousIpHash": "v1:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  },
  "sensitiveDataRevealed": true
}
```

## User Management Audit source-module naming —

User Management’s source module renamed from `USER_MANAGEMENT` to `users`; category unchanged. The producer/metadata allow-list key form is `users:<eventType>`, for example `users:USER_DEACTIVATION_COMPLETED`. `USER_MANAGEMENT` remains valid where it names the Audit category, a registered resource type, a permission namespace or a dependency owner. This is a source-module contract correction; it does not rename those identifiers.

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

### D. Exact projection registry and producer availability

User Management projection keys use `users:<eventType>`, for example `users:USER_DEACTIVATION_COMPLETED`, `users:USER_REPORTING_LINE_CHANGE_REFUSED` and `users:DEPARTMENT_CHANGE_REFUSED`. Source identifiers are exact; the category remains `USER_MANAGEMENT`. This key-format clarification changes no producer availability or permission/disclosure policy.

D1. Three separate controls: (1) publish-time event/payload validation (producer requirements); (2) metadata registration per (sourceModule, eventType); (3) failure.reasonCode registration per (sourceModule, eventType). Exact keys (users, authorization), no wildcards, failure.message never exposed. Read-side registration does not authorize new publication or wiring of unused services or routes. The registry is an internal projection contract, not a discovery API.

D2. Read-side behaviour: every metadata key is optional in projection. A missing, invalid, over- length or non-matching value is omitted; the rest of the event still returns; it is never an error for the event. Producer requirements are stated separately below.

D3. Exact validation rules (new shared constants in the projection; existing rows unchanged): UUID\_ID string, exactly 36 chars, ^\[0-9A-Fa-f\]{8}-\[0-9A-Fa-f\]{4}-\[0-9A-Fa-f\]{4}-\[0-9A-Fa-f\]{4}-\[0-9A-Fa-f\]{12}$ (all ids here are SQL uniqueidentifier values) PERMISSION\_CODE string, max 150, ^\[A-Z\]\[A-Z0-9\_\]\*(\\.\[A-Z\]\[A-Z0-9\_\]\*)+$ (syntactic only; it does not prove the permission exists in the catalogue) ISO\_TIMESTAMP existing isoTimestamp kind, value as toISOString(): YYYY-MM-DDTHH:mm:ss.sssZ ENUM exact listed values, case-sensitive Projection limits unchanged: depth 3, 32 keys, 512-char strings. This changes projection only, not POST /authorization/check input validation (a matching value is syntactically valid only).

UUID\_ID, PERMISSION\_CODE, ISO\_TIMESTAMP and ENUM above are explicit schema labels for the new registrations. Existing registrations are unchanged: this does not globally replace their ID bounds or require all historical identifiers to be UUIDs. Each new SQL-ID field is exactly 36 characters under UUID\_ID. ISO\_TIMESTAMP uses the existing validated kind and canonical UTC toISOString form, including milliseconds. Result/path annotations below describe producer payloads and availability; every metadata key is optional during projection. Invalid or absent values are omitted without failing the readable event.

| Exact event key / result | Metadata schema and producer requirements | Closed failureReasonCodes | Reported producer availability |
| --- | --- | --- | --- |
| `users:USER_REPORTING_LINE_CHANGE_REFUSED`<br>Result: DENIED | proposedManagerUserId: UUID\_ID; producer optional | -   `OUTSIDE_AUTHORITY`<br>    <br>- `MANAGER_OUTSIDE_AUTHORITY`<br>    <br>- `PROTECTED_TARGET`<br>    <br>- `ROLE_UNAVAILABLE`<br>    <br>- `MANAGER_NOT_ELIGIBLE`<br>    <br>- `REPORTS_INCOMPATIBLE`<br>    <br>- `NO_ELIGIBLE_MANAGER`<br>    <br>Added 2026-12-01 (Jira IB-29), PO-approved 2026-12-01. | New refusal event; implementation pending. Update User and reused invited-identity placement only, after rollback. |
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

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2.

### Illustrative permitted-reader response fragment

The existing full envelope/DTO remains authoritative. No failure.message is returned and optional fields are not fabricated.

```json
{
  "data": {
    "eventCategory": "USER_MANAGEMENT",
    "eventType": "USER_REPORTING_LINE_CHANGE_REFUSED",
    "sourceModule": "users",
    "result": "DENIED",
    "actor": {
      "actorType": "USER",
      "actorId": "7ed1b478-f3d8-466f-9216-3e10eaa31001"
    },
    "affectedUser": {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa32001"
    },
    "resource": {
      "resourceType": "USER",
      "resourceId": "7ed1b478-f3d8-466f-9216-3e10eaa32001"
    },
    "metadata": {
      "proposedManagerUserId": "7ed1b478-f3d8-466f-9216-3e10eaa33001"
    },
    "failure": {
      "reasonCode": "MANAGER_OUTSIDE_AUTHORITY"
    }
  }
}
```
