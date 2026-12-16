---
pageId: "96763905"
title: "3.5.10.1. Search Audit Events"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-16T11:22:24.330Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96763905/3.5.10.1.+Search+Audit+Events"
parentId: "90308696"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.10. Audit API Index"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.10.1. Search Audit Events

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved Audit read-API decisions below supersede conflicting text on this page. Error codes in earlier revisions are superseded: archive required is 422/7007 (was 7002), scope not authorized is 403/7004 (was 7003), and service unavailable is 503/7008 (was 503/7004). 7002 and 7003 remain Audit ingestion codes and are never returned by the read APIs. Public messages are defined only in the canonical table on 3.5.10 Audit API Index. Publishing this design does not verify the repository, CI, deployed Cosmos indexes or provider-backed tests.

|  |
| --- |

# 1\. API Name

Search Audit Events

* * *

# 2\. Purpose

The Search Audit Events API returns a paginated, filtered view of immutable Audit events visible to the authenticated caller.

It is responsible for:

```text
Authenticating the caller

Authorizing Audit read access

Resolving the caller's permitted organizational scope

Enforcing tenant isolation

Supporting explicit cross-tenant access where authorized

Validating a bounded Audit date/time range

Validating supported search filters

Deriving applicable Cosmos partition buckets

Querying active searchable Audit history

Applying privilege-aware sensitive-data projection

Returning a lightweight Audit summary projection

Recording significant Audit-search activity
```

The endpoint is intended for consumers such as:

```text
Super Admin

Bank Auditor

Compliance User

Platform Support

Internal Security / Operations

Bank Director / CxO
```

subject to their assigned Authorization permissions and scope.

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

The endpoint is exposed to authenticated and authorized platform users.

It is not an anonymous API.

* * *

# 5\. Primary Consumers

Expected consumers include:

```text
Audit / Compliance UI

Security Operations UI

Super Admin UI

Bank Audit / Governance UI

Support / Investigation UI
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
GET /api/v1/audit/events
```

The legacy stub route `GET /api/v1/audit-logs` is removed once no consumer depends on it. It is not an alias of this endpoint.

* * *

# 9\. Authentication Requirement

```text
Authenticated Access Token Required
```

The normal Identity authentication/session-validation pipeline applies.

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
Audit Search
```

The endpoint must not trust JWT signature/expiry alone if the platform session policy requires current server-side session validity.

* * *

# 10\. Authorization Requirement

The caller must hold a current `AUDIT.READ` grant, decided through 3.5.2.I1 Authorize Operation from current grants and never from role names. The searched scope is resolved from the caller's current permission and scope grants, never from role names. Scope rules (the full request contract, response meta, examples and required tests are in §25):

- Neither tenantId nor tenantScope supplied means the caller's normal, non-escalated scope, in this order: a trusted active tenant for which current grants authorize AUDIT.READ → that tenant; otherwise platform-level AUDIT.READ in current grants → platform-level events only; otherwise, when the caller holds tenant-scoped AUDIT.READ but no trusted active tenant is established, 400/0001 with a field error on tenantId: "tenantId is required when no active tenant is established", even when only one tenant is eligible (the tenant is never selected silently); otherwise the applicable authorization error. An active-tenant selector alone proves no authority. "All tenants" is never inferred. Unavailable authorization or tenant dependencies return 503/2020 (503/1073 for Identity session validation) and never fall back to platform scope.

- PLATFORM-scoped `AUDIT.READ` without `AUDIT.CROSS_TENANT.READ` reads platform-level events only. PLATFORM scope alone never grants tenant events.

- **A supplied** `tenantId` is a selector, never proof of authority. A tenant-scoped caller requesting a tenant outside its authorized scope receives 403/7004. A caller whose authority covers only platform-level events must obtain `AUDIT.CROSS_TENANT.READ` with fresh MFA before a supplied `tenantId` is searched. A caller holding several grants may use whichever grant legitimately authorizes the requested scope.

- `tenantScope=ALL` is the explicit all-tenants search. It requires `AUDIT.READ` plus `AUDIT.CROSS_TENANT.READ` with fresh MFA. `tenantScope` accepts only `ALL`: any other value returns 400/0001, and `tenantScope=ALL` combined with `tenantId` returns 400/0001.

- Every `AUDIT.CROSS_TENANT.READ` check is made through 3.5.2.I1 Authorize Operation **before** the query runs: permission missing → 403/2008; no recent MFA → 403/2009; Authorization unavailable → 503/2020. Authorization records these refusals.

- TENANT-scoped `AUDIT.READ` reads that tenant's events only. When tenant authority cannot be established (for example while the Tenant hierarchy is unavailable), the request returns 503/2020. There is no permissive tenant stub.

- REGION and BRANCH scopes, and the `regionId` and `branchId` filters, are deferred.

- These rules do not waive any MFA requirement attached to `AUDIT.READ` itself.

The Authorization model already identifies `AUDIT.READ` as an appropriate capability for roles such as `BANK_AUDITOR`. :chatgpt-content-reference{index="2"}

Authorization must additionally determine:

```text
Applicable Scope

Tenant Boundary

Region / Branch Boundary where applicable

Cross-Tenant Access Eligibility
```

* * *

# 11\. Required Permission

Current recommended permission:

```text
AUDIT.READ
```

This permission represents the capability to:

```text
Search Audit Events

View Audit Event Summaries
```

The more sensitive detail and decryption behaviour of `GET /api/v1/audit/events/{auditEventId}` is specified in 3.5.10.2 Get Audit Event.

* * *

# 12\. Applicable Scope

Audit read scope is determined by Authorization.

Typical cases:

```text
Super Admin
    → PLATFORM scope + AUDIT.CROSS_TENANT.READ + fresh MFA
    → may search across tenants, explicitly, with tenantScope=ALL

Bank Auditor
    → TENANT scope
    → own tenant only (the active tenant when tenantId is omitted)
    → 503/2020 while the Tenant hierarchy is unavailable

Bank Director / CxO
    → TENANT scope (REGION / BRANCH deferred)
    → 503/2020 while the Tenant hierarchy is unavailable

Platform Support
    → PLATFORM-scoped AUDIT.READ
    → platform-level events only (tenantId omitted)

Caller holding both PLATFORM- and TENANT-scoped AUDIT.READ
    → the active tenant, when one is established and current grants authorize it
    → otherwise platform-level events (tenantId omitted)
```

The API must never infer scope from:

```text
Role Name Alone
```

It must use the standard Authorization capability/scope model.

* * *

# 13\. Cross-Tenant Access

Cross-tenant search is a deliberate platform-level capability.

It must be:

```text
Explicitly Authorized

Explicitly Implemented

Audited
```

A caller never gains cross-tenant access because `tenantId` is omitted. When neither `tenantId` nor `tenantScope` is supplied, the caller's normal, non-escalated scope is resolved from current permission and scope grants (never role names), in this order:

```text
Trusted active tenant, current grants authorize AUDIT.READ for it
    → that tenant (searchScope TENANT)

Otherwise, current grants authorize platform-level AUDIT.READ
    → platform-level events only (searchScope PLATFORM)

Otherwise, tenant-scoped AUDIT.READ but no trusted active tenant
(one or several eligible tenants)
    → 400 / 0001, field error on tenantId; never selected silently

Otherwise
    → the applicable authorization error

Authorization or tenant authority unavailable
    → 503 / 2020 (503 / 1073 for Identity session validation),
      never a platform-scope fallback
```

An active-tenant selector alone proves no authority. "All tenants" is never inferred. A search across all tenants is requested explicitly with `tenantScope=ALL` and requires `AUDIT.READ` plus `AUDIT.CROSS_TENANT.READ` with fresh MFA, authorized through 3.5.2.I1 Authorize Operation before the query runs (§25).

* * *

# 14\. Tenant Isolation Rule

The frontend may request:

```text
tenantId
```

but the server remains authoritative.

The required rule is:

```text
Requested Scope
    ⊆
Authorized Scope
```

Example:

```text
Caller Scope:
TENANT-100

Requested tenantId:
TENANT-100
    → Allowed

Requested tenantId:
TENANT-200
    → Denied
```

The caller must not be able to inspect another tenant's existence or audit history through filter manipulation.

* * *

# 15\. Platform-Level Events

Platform-level Audit events may have:

```text
tenant_id = NULL
```

Internally they use `platform|yyyyMM` (`AUDIT_PARTITION_PLATFORM_SCOPE`) and are stored with `tenant: null`. Platform-only searches select the platform partitions and apply `(NOT IS_DEFINED(c.tenant) OR IS_NULL(c.tenant))`, because the partition prefix alone cannot separate platform events from a tenant whose id is `platform`.

Tenant-scoped callers should not automatically receive platform-level events unless their Authorization permits them.

Platform-level scope and tenant-level scope are separate concerns.

* * *

# 16\. Query Parameters

Recommended query DTO:

```typescript
class SearchAuditEventsQueryDto {
  from: string;

  to: string;

  tenantId?: string;
  tenantScope?: 'ALL';

  actorId?: string;

  affectedUserId?: string;

  actorType?: 'USER' | 'SYSTEM' | 'SERVICE';

  eventType?: string;

  eventCategory?: string;

  sourceModule?: string;

  resourceType?: string;

  resourceId?: string;

  correlationId?: string;

  sessionId?: string;

  result?: 'SUCCESS' | 'FAILED' | 'DENIED';
  page?: number;

  limit?: number;

  sortDirection?: 'ASC' | 'DESC';
}
```

The exact DTO implementation may use enums/constants rather than literal unions.

`tenantScope` accepts only `ALL`, the explicit all-tenants search; any other value, or `tenantScope=ALL` combined with `tenantId`, returns 400/0001 (§25). `regionId` and `branchId` are deferred and are rejected as unknown parameters (400/0001). Length bounds: identifier filters (`tenantId`, `actorId`, `affectedUserId`, `resourceId`, `correlationId`, `sessionId`) are at most 255 characters; `eventType`, `eventCategory`, `sourceModule` and `resourceType` are at most 100 characters matching `[A-Za-z0-9_.:-]`. `resourceId` requires `resourceType`. `sourceModule` matches the stored value exactly, with no case folding. Violations return 400/0001.

* * *

# 17\. Required Query Parameters

Required:

```text
from

to
```

A bounded date/time range should be mandatory for Audit search.

This prevents accidental unbounded scans across:

```text
All Tenants

All 5 Years

All Monthly Partitions
```

* * *

# 18\. Date / Time Format

Use:

```text
ISO 8601 UTC
```

Example:

```text
from=2026-09-01T00:00:00.000Z

to=2026-09-30T23:59:59.999Z
```

Audit persistence and processing use the platform UTC standard. The global constants define UTC as the backend persistence standard. :chatgpt-content-reference{index="3"}

* * *

# 19\. Time Range Semantics

Recommended semantics:

```text
from
    → Inclusive

to
    → Inclusive
```

Conceptually:

```text
occurred_at >= from

AND

occurred_at <= to
```

Alternatively, implementation may internally normalize to:

```text
[from, toExclusive)
```

as long as the public API contract remains consistent.

* * *

# 20\. Valid Time Range

Validation must ensure:

```text
from is valid ISO 8601

to is valid ISO 8601

from <= to
```

An invalid range must fail before querying Cosmos.

A missing, malformed or inverted (`from > to`) range returns 400/0001. A range longer than `AUDIT_QUERY_MAX_RANGE_DAYS` (365) returns 400/7005.

Example invalid request:

```text
from = 2026-10-10

to = 2026-10-01
```

* * *

# 21\. Supported Search Windows

Typical supported ranges include:

```text
Last 24 Hours

Last 7 Days

Last 30 Days

Quarter

One Year

Specific Calendar Year

Custom Date/Time Window
```

These are UI conveniences.

The API receives concrete:

```text
from

to
```

values.

* * *

# 22\. Active Retention Boundary

The normal Search Audit Events API searches:

```text
Active Cosmos History
```

Current Audit design:

```text
5 Years Active Retention
```

followed by:

```text
2 Years Archive
```

in Azure Blob.

The normal search API must not transparently query archived Blob data.

If a requested range includes archived-only history:

```text
Phase 2 Audit Export / Retrieval
```

will handle that workflow.

* * *

# 23\. Archived Data Behavior

Search reads active Cosmos history only. A request whose `from` is before the active-retention cutoff is rejected with 422/7007, whether the range lies entirely or partly before the cutoff. There is no clamping and no partial result, because silent partial results are dangerous for compliance users.

* * *

# 24\. Archive-Required Error

Use 422/7007. The message is in the canonical table on 3.5.10.

The cutoff is now (UTC) minus `AUDIT_ACTIVE_RETENTION_YEARS` calendar years (29 February clamps to 28 February), and the boundary is inclusive: `from` equal to the cutoff is accepted, and `from` before it returns 7007. The query also carries `occurred_at >= cutoff`. Visibility never depends on whether archival or deletion has run. Search never queries the Blob archive.

The frontend may map 7007 to: "Historical audit data must be requested through archive/export."

* * *

# 25\. `tenantId`, `tenantScope` and the Searched Scope

Both parameters are optional. The searched scope is resolved from the caller's current permission and scope grants, never from role names.

**Neither** `tenantId` **nor** `tenantScope` **supplied.** The caller's normal, non-escalated scope, resolved in this order:

1. A trusted active tenant is established and current grants authorize `AUDIT.READ` for that tenant → that tenant only; `meta.searchScope = { type: TENANT, tenantId }`.

2. Otherwise, current grants authorize platform-level `AUDIT.READ` → platform-level events only; `meta.searchScope = { type: PLATFORM }`.

3. Otherwise, when the caller holds tenant-scoped `AUDIT.READ` and no trusted active tenant is established → 400/0001 with a field error on `tenantId`: "tenantId is required when no active tenant is established". This applies even when exactly one tenant is eligible; that tenant is never selected silently. In any other case the applicable authorization error is returned: 403/2008 means missing permission, never a missing tenant selector. A caller whose only grants are deferred REGION/BRANCH scopes gets 503/2020.

An active-tenant selector alone proves no authority: an active tenant that current grants do not authorize is never searched. `ALL_TENANTS` is never inferred, for any combination of grants. Unavailable authorization or tenant dependencies never fall back to platform scope: they return 503/2020, or 503/1073 when Identity session validation is unavailable, and no query runs. An explicit `tenantId` and `tenantScope=ALL` keep the checks below.

**Supplied** `tenantId`**.** A selector, never proof of authority.

- A tenant-scoped caller requesting a tenant outside its authorized scope → 403/7004.

- A caller whose authority covers only platform-level events must obtain `AUDIT.CROSS_TENANT.READ` with fresh MFA, through 3.5.2.I1 Authorize Operation, before a supplied `tenantId` is searched: permission missing → 403/2008; no recent MFA → 403/2009.

- A caller holding several grants may use whichever grant legitimately authorizes the requested scope.

`tenantScope=ALL`**.** An explicit search across all tenants. It requires `AUDIT.READ` plus `AUDIT.CROSS_TENANT.READ` with fresh MFA, authorized through 3.5.2.I1 before the query runs (403/2008 or 403/2009 when refused). `tenantScope` accepts only `ALL`: any other value returns 400/0001, and `tenantScope=ALL` combined with `tenantId` returns 400/0001.

When tenant authority cannot be established, the request returns 503/2020. It never falls back to platform scope, even for a caller who also holds platform-level `AUDIT.READ`.

`ALL_TENANTS` is one logical search scope that may span many physical partitions. Search applies no cap on the number of tenant scopes, and the absence of that cap does not remove the independent safeguards: partition keys bounded by the date range and the retention cutoff, deduplicated and chunked wherever a key list is used; the 10-second total query deadline; the 10,000 result window; and provider-backed verification of these limits.

**Response meta.** Every successful search returns `meta.searchScope` alongside the existing pagination meta (`page`, `limit`, `total`). It describes the scope actually searched; `tenantId` is present only when `type` is `TENANT`.

```typescript
searchScope: { type: 'PLATFORM' | 'TENANT' | 'ALL_TENANTS'; tenantId?: string };
```

**Examples.**

| Caller | Request | `meta.searchScope` |
| --- | --- | --- |
| Platform Support (PLATFORM-scoped `AUDIT.READ`, no `AUDIT.CROSS_TENANT.READ`) | `tenantId` omitted | `{ "type": "PLATFORM" }` |
| Super Admin with `AUDIT.CROSS_TENANT.READ` and fresh MFA | `tenantScope=ALL` | `{ "type": "ALL_TENANTS" }` |
| Tenant-scoped caller whose active tenant is `tenant-123` | `tenantId` omitted | `{ "type": "TENANT", "tenantId": "tenant-123" }` |
| Caller holding PLATFORM- and TENANT-scoped `AUDIT.READ`, active tenant `tenant-123` authorized | `tenantId` omitted | `{ "type": "TENANT", "tenantId": "tenant-123" }` |
| Same caller with no active tenant, or with an active tenant its current grants do not authorize | `tenantId` omitted | `{ "type": "PLATFORM" }` |

**Required tests.**

1. Neither `tenantId` nor `tenantScope`, PLATFORM authority only → platform-level events only, no tenant event, `searchScope.type = PLATFORM`.

2. Neither supplied, TENANT authority with an authorized active tenant → that tenant only, `searchScope = { type: TENANT, tenantId }`.

3. Neither supplied, tenant-scoped `AUDIT.READ`, no trusted active tenant and no platform-level `AUDIT.READ` → 400/0001 with the `tenantId` field error, both with several eligible tenants and with exactly one (the single tenant is not selected, and no tenant is authorized or searched).

4. Caller holding both PLATFORM- and TENANT-scoped `AUDIT.READ`, neither parameter supplied:

    - (a) active tenant established and authorized → `TENANT` with that `tenantId`;

    - (b) no active tenant → `PLATFORM`;

    - (c) active tenant set but not authorized by current grants → `PLATFORM`, and the active tenant is not searched;

    - (d) tenant authority dependency unavailable → 503/2020; no platform-scope fallback and no query runs.

5. Neither supplied never searches all tenants (`ALL_TENANTS`), for any combination of grants.

6. An active-tenant selector without authority is never searched; Authorization unavailable → 503/2020 and Identity session validation unavailable → 503/1073, never a platform-scope fallback.

7. `tenantScope=ALL` with `AUDIT.CROSS_TENANT.READ` and fresh MFA → `ALL_TENANTS`; permission missing → 403/2008; no recent MFA → 403/2009; Authorization unavailable → 503/2020; no query runs before the decision.

8. `tenantScope` with any value other than `ALL` → 400/0001; `tenantScope=ALL` with `tenantId` → 400/0001.

9. A tenant-scoped caller naming a tenant outside its scope → 403/7004.

10. A platform-only caller naming a `tenantId` → `AUDIT.CROSS_TENANT.READ` is authorized before the query; 403/2008 or 403/2009 when refused, and no query runs.

11. Tenant authority that cannot be established → 503/2020, with no platform-scope fallback.

12. Scope decisions use current grants, never role names.

* * *

# 26\. `actorId`

Filters by the actor who initiated the audited action.

Example:

```text
actorId = U100
```

may return events where:

```text
U100 logged in

U100 invited another user

U100 granted a role

U100 viewed sensitive Audit information
```

This is distinct from:

```text
affectedUserId
```

* * *

# 27\. `affectedUserId`

Filters events where the specified user was directly affected by another actor or system action.

Example:

```text
actorId = HR100

affectedUserId = U200
```

for:

```text
HR100 suspended U200
```

The Audit design intentionally treats `affected_user_id` as a first-class optional field.

* * *

# 28\. `actorType`

Supported values come from the global:

```text
AUDIT_ACTOR_TYPE
```

Values:

```text
USER

SYSTEM

SERVICE
```

The platform already defines these shared values and their semantics. :chatgpt-content-reference{index="5"}

* * *

# 29\. `eventType`

Filters by the module-owned event type.

Examples:

```text
LOGIN_SUCCEEDED

PASSWORD_RESET_COMPLETED

ROLE_ASSIGNED

TENANT_SUSPENDED
```

Each business module owns its event-type catalogue.

Audit does not invent or redefine module-specific event names.

* * *

# 30\. `eventCategory`

Uses the shared:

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

The shared constants define the common Audit category vocabulary. :chatgpt-content-reference{index="6"}

* * *

# 31\. `sourceModule`

Identifies the module/service that produced the Audit event.

This differs from:

```text
eventCategory
```

The selected design intentionally keeps:

```text
event_category
    → global Audit taxonomy

source_module
    → producing module
```

as separate concepts.

* * *

# 32\. `resourceType`

Filters by logical affected resource type.

Examples:

```text
USER

ROLE

TENANT

SESSION

REPORT

NOTIFICATION
```

* * *

# 33\. `resourceId`

Filters by the identifier of the affected business/resource entity.

Recommended behavior:

```text
resourceId without resourceType
    → allowed only if global uniqueness is guaranteed
```

Since that may not always be true across resource types, I recommend requiring:

```text
resourceType
```

when:

```text
resourceId
```

is supplied.

That gives a clear query:

```text
USER + U100
```

instead of an ambiguous:

```text
U100
```

* * *

# 34\. `correlationId`

Filters all events participating in the same distributed/application operation.

Useful for:

```text
Login Flow

Invitation Flow

Password Reset

Role Assignment

Notification Processing

Data Ingestion Pipeline
```

This is one of the primary cross-module investigation filters.

* * *

# 35\. `sessionId`

Filters events associated with an authenticated Identity session.

Useful for:

```text
What did this session do?

Which events were generated before this session was revoked?

Which security events belong to this login session?
```

* * *

# 36\. `result`

Supported values:

```text
SUCCESS

FAILED

DENIED
```

The global Audit constants already define these semantics. :chatgpt-content-reference{index="7"}

Meaning:

```text
SUCCESS
    → operation completed

FAILED
    → operation was attempted but did not complete

DENIED
    → platform deliberately prevented the operation
```

* * *

# 37\. `regionId` and `branchId`

Deferred. These filters are not accepted in this release and are rejected as unknown parameters (400/0001). REGION and BRANCH grants return 503/2020 until the Tenant hierarchy exists.

* * *

# 38\. Pagination

Use the shared pagination contract:

```text
page

limit
```

Defaults:

```text
page = 1

limit = 20
```

Maximum:

```text
100
```

The platform global constants already define:

```text
DEFAULT_PAGE_SIZE = 20

MAX_PAGE_SIZE = 100
```

:chatgpt-content-reference{index="8"}

* * *

# 39\. Sorting

Supported:

```text
sortDirection = ASC | DESC
```

Default:

```text
DESC
```

using the shared:

```text
DEFAULT_SORT_DIRECTION
```

global constant. :chatgpt-content-reference{index="9"}

`sortDirection=DESC` (the default) orders by `occurred_at DESC, id DESC, partition_key DESC`; `ASC` uses the same keys ascending. The partition key is an internal tie-breaker, because event ids are unique only within a partition, and it is never returned.

Duplicate ids are detected within a returned page only. If one page contains the same `auditEventId` on two distinct documents, the request fails with 500/0000 and a bounded integrity alert. Duplicates on different pages are not detectable by search, and no global uniqueness sweep is performed or claimed; 3.5.10.2 Get Audit Event always detects duplicates of the id it is asked for.

The container needs the matching three-path composite indexes, ascending and descending. Until the deployed index is verified (policy read back, index transformation at 100%, probe queries passing), this endpoint returns 503/7008.

* * *

# 40\. Query Validation Summary

| Query Field | Required | Validation |
| --- | --- | --- |
| `from` | Yes | Valid ISO 8601 UTC timestamp |
| `to` | Yes | Valid ISO 8601 UTC timestamp; `to >= from` |
| `tenantId` | No | Valid tenant identifier; must be within authorized scope |
| `actorId` | No | Valid actor/user identifier |
| `affectedUserId` | No | Valid user identifier |
| `actorType` | No | Valid `AUDIT_ACTOR_TYPE` |
| `eventType` | No | Non-empty supported event type |
| `eventCategory` | No | Valid `AUDIT_EVENT_CATEGORY` |
| `sourceModule` | No | Valid source-module value |
| `resourceType` | No | Valid resource type |
| `resourceId` | No | Valid resource identifier; preferably requires `resourceType` |
| `correlationId` | No | Valid correlation identifier |
| `sessionId` | No | Valid session identifier |
| `result` | No | `SUCCESS`, `FAILED`, or `DENIED` |
| `regionId` | No | Valid region identifier and authorized scope |
| `branchId` | No | Valid branch identifier and authorized scope |
| `page` | No | Integer `>= 1`; default `1` |
| `limit` | No | Integer `1..100`; default `20` |
| `sortDirection` | No | `ASC` or `DESC`; default `DESC` |

* * *

# 41\. Unknown Query Parameters

Unknown query parameters should be rejected through the platform validation policy.

This prevents clients from silently believing unsupported filters were applied.

Example:

```text
?email=user@example.com
```

should not be silently ignored if:

```text
email
```

is not a supported Audit search filter.

* * *

# 42\. Email Search

Current Audit search requirements did not establish:

```text
Search by email
```

as a first-class filter.

The finalized search patterns include:

```text
Actor ID

Affected User ID
```

rather than an email hash/search field.

The design explicitly chose:

```text
Do not add email hash
Use user_id
```

for reliable identity-based search.

Therefore this API should not add an email query parameter unless a new requirement is explicitly introduced.

* * *

# 43\. IP Search

Current agreed search patterns do not require:

```text
Search by exact IP
```

as a primary public filter.

Audit retains:

```text
IP privacy-reduced data

Deterministic IP hash
```

for long-term security correlation, but the API should not expose a raw IP-search capability until a specific security use case and authorization model are defined.

* * *

# 44\. Search Processing Flow

```text
Receive Request
        ↓
Authenticate User / Session
        ↓
Audit queries enabled?            (no → 403/7006)
        ↓
Search rate budget                (exceeded → 429/7009 + Retry-After)
        ↓
Validate Query DTO / from / to    (→ 400/0001, including the tenantScope rules)
        ↓
Authorize AUDIT.READ              (3.5.2.I1)
        ↓
Resolve Search Scope              (neither tenantId nor tenantScope → authorized active tenant,
                                   else platform-level AUDIT.READ → platform,
                                   else 400/0001 or the authorization error;
                                   dependency unavailable → 503/2020 or 503/1073,
                                   never a platform fallback)
        ↓
Cross-tenant authority needed?    (tenantScope=ALL, or a tenantId under platform-only authority
                                   → authorize AUDIT.CROSS_TENANT.READ, 3.5.2.I1, fresh MFA)
        ↓
Validate Requested Tenant Scope   (→ 403/7004)
        ↓
Validate Range / Result Window    (→ 400/7005)
        ↓
Validate Active Retention         (→ 422/7007)
        ↓
Query Index Verified?             (no → 503/7008)
        ↓
Derive yyyyMM Buckets and Partition Keys (deduplicated)
        ↓
Parameterized Cosmos Query + Count (one 10-second request deadline)
        ↓
Duplicate Id Within Page?         (yes → 500/0000 + integrity alert)
        ↓
Map to Published Summary DTO
        ↓
Durably Record AUDIT_SEARCH_PERFORMED (not accepted → 503/7008, results withheld)
        ↓
Return Paginated Audit Summaries  (meta includes searchScope)
```

* * *

# 45\. Cosmos Partition Strategy

The locked partition key model is:

```text
<tenant-or-platform>|<yyyyMM>
```

Examples:

```text
tenant-123|202610

tenant-123|202611

platform|202610
```

The API must derive partition keys internally.

Clients must never submit:

```text
partitionKey
```

* * *

# 46\. Tenant-Scoped Partition Selection

Example:

```text
tenantId = TENANT-123

from = 2026-08-15

to = 2026-10-03
```

Candidate partitions:

```text
TENANT-123|202608

TENANT-123|202609

TENANT-123|202610
```

The query should fan out only across the required monthly buckets.

* * *

# 47\. Cross-Tenant Partition Selection

An explicit all-tenants search (`tenantScope=ALL`, authorized as in §25) runs a cross-partition query across the tenant and platform monthly partitions for the requested date range. An omitted `tenantId` never triggers it: a caller without `tenantScope=ALL` searches only its normal, non-escalated scope (§25).

Cross-tenant execution is a cross-partition query bounded by the date range (at most 365 days), the retention cutoff, `limit` (at most 100), the result window and the rate budget. It is never an unrestricted container scan. All query work for one request (the page, the count and SDK retries) shares a 10-second total deadline (`AUDIT_QUERY_TIMEOUT_SECONDS`); exceeding it returns 503/7008. The deadline and the result window are documented operational limits pending provider verification.

`ALL_TENANTS` is one logical search scope that may span many physical partitions. Search applies no cap on the number of tenant scopes, and the absence of that cap does not remove the independent safeguards: partition keys bounded by the date range and the retention cutoff, deduplicated and chunked wherever a key list is used; the 10-second total query deadline; the 10,000 result window; and provider-backed verification of these limits.

* * *

# 48\. Do Not Expose Cosmos Mechanics

The frontend must never receive:

```text
partition_key

Cosmos _rid

Cosmos _etag

Cosmos _self

RU Charge

Continuation Token Internals

Container Name
```

The response is a domain DTO.

* * *

# 49\. Pagination Implementation Note

Externally, preserve the platform contract:

```json
"meta": {
  "page": 1,
  "limit": 20,
  "total": 137
}
```

Internally, Cosmos may use:

```text
Continuation Tokens

Cross-Partition Query State
```

where required.

The infrastructure implementation can differ from the public API model.

If exact total-count calculation later proves too RU-expensive at scale, changing the public pagination contract would require a deliberate platform-wide decision rather than an Audit-only silent change.

`limit` above 100 returns 400/0001. A page whose last position exceeds `AUDIT_QUERY_MAX_RESULT_WINDOW` (10,000) returns 400/7005. Continuations are internal, and documents skipped by OFFSET are still charged. The result window and every RU figure are documented operational limits pending provider verification; if measurement shows the deepest page is too expensive, the window is lowered by configuration only.

* * *

# 50\. Search Result DTO

Recommended summary DTO:

```typescript
class AuditEventSummaryDto {
  auditEventId: string;
  occurredAt: string;
  eventCategory: string;
  eventType: string;
  sourceModule: string;      // the producer's registered value, exactly as stored (e.g. "identity")
  result: 'SUCCESS' | 'FAILED' | 'DENIED';
  actor: { actorType: 'USER' | 'SYSTEM' | 'SERVICE'; actorId?: string; displayName?: string /* always masked */ };
  affectedUser?: { userId: string };
  tenant?: { tenantId: string; tenantName?: string };
  region?: { regionId?: string; regionName?: string };   // event-time snapshot, display only
  branch?: { branchId?: string; branchName?: string };   // event-time snapshot, display only
  resource?: { resourceType: string; resourceId?: string };
  correlationId?: string;
  sessionId?: string;
}
```

The exact property naming should align with the finalized Audit document DTO conventions.

* * *

# 51\. Search Projection Is Intentionally Lightweight

The search API should not normally return:

```text
Complete before/after change arrays

Full metadata payload

Encrypted field representation

Full network/device snapshot

Raw user-agent

Full sensitive context
```

Those belong primarily to:

```text
Get Audit Event
```

This reduces:

```text
Payload Size

PII Exposure

Cosmos RU / Projection Cost

Frontend Complexity
```

* * *

# 52\. Display Name Handling

The agreed Audit privacy model allows:

```text
User Display Name
```

to be masked where required.

The search API should return the authorized projected value.

Example:

```text
Audit stores only the masked display name (for example H***** P**** ), and that value is returned
to every authorized viewer. The full display name is not stored in Audit.
```

The frontend must not perform the primary masking decision.

* * *

# 53\. Email in Search Results

Recommended baseline:

```text
Do Not Include Email
```

in normal Audit search summaries.

Reason:

```text
Search results may contain many events

Email is not required for the locked primary search patterns

User ID + projected display name are sufficient for list view
```

If email is needed, it should be considered in the detail API under sensitive-data projection policy.

* * *

# 54\. IP in Search Results

Recommended baseline:

```text
Do Not Include Full IP
```

in standard search summaries.

A security-focused detail view may expose an authorized privacy-stage projection through:

```text
Get Audit Event
```

This reduces unnecessary PII exposure in broad list results.

* * *

# 55\. Result Set Empty

No matching Audit events is:

```text
Successful Search
```

not:

```text
404 Not Found
```

Return:

```text
200 OK

data = []

meta.total = 0
```

Do not use:

```text
7001 AuditLogEntryNotFoundException
```

for an empty search.

`7001` remains appropriate for the single-event detail endpoint. The current platform error catalogue already assigns `7001` to Audit log entry not found. :chatgpt-content-reference{index="10"}

* * *

# 56\. Success HTTP Status

```text
200 OK
```

* * *

# 57\. Success Message

Recommended developer-facing message:

```text
Audit events retrieved successfully
```

Decorator:

```typescript
@SuccessMessage('Audit events retrieved successfully')
```

The frontend should not use the API success message as localized UI copy.

* * *

# 58\. Success Response

Example:

```json
{
  "httpStatus": 200,
  "message": "Audit events retrieved successfully",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": [
    {
      "auditEventId": "ae7d5c41-65f4-44e7-9ef1-321f296f78bb",
      "occurredAt": "2026-10-03T06:40:15.214Z",
      "eventCategory": "IDENTITY",
      "eventType": "LOGIN_SUCCEEDED",
      "sourceModule": "identity",
      "result": "SUCCESS",
      "actor": {
        "actorType": "USER",
        "actorId": "u-100",
        "displayName": "H***** P****"
      },
      "tenant": {
        "tenantId": "tenant-123",
        "tenantName": "Example Bank"
      },
      "resource": {
        "resourceType": "SESSION",
        "resourceId": "session-987"
      },
      "correlationId": "9f04a778-c6f4-4c81-9ce3-e0eef95e212e",
      "sessionId": "session-987"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "searchScope": {
      "type": "TENANT",
      "tenantId": "tenant-123"
    }
  }
}
```

* * *

# 59\. Empty Success Response

```json
{
  "httpStatus": 200,
  "message": "Audit events retrieved successfully",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "searchScope": {
      "type": "PLATFORM"
    }
  }
}
```

* * *

# 60\. Audit-Specific Application Error Codes

The Audit module owns:

```text
7000–7999
```

and the existing catalogue already assigns:

```text
7001
    → Audit event not found
```

:chatgpt-content-reference{index="11"}

Search Audit Events returns:

| appCode | HTTP | Condition |
| --- | --- | --- |
| `7004` | `403` | A tenant-scoped caller requests a tenant outside its authorized scope; cross-tenant search disabled (`AUDIT_CROSS_TENANT_QUERY_ENABLED=false`) |
| `7005` | `400` | Range longer than `AUDIT_QUERY_MAX_RANGE_DAYS`, or a page beyond the result window |
| `7006` | `403` | `AUDIT_MODULE_ENABLED` or `AUDIT_QUERY_ENABLED` is off |
| `7007` | `422` | `from` before the active-retention cutoff |
| `7008` | `503` | Query storage or configuration unavailable; query index not yet verified; query deadline exceeded; rate-limit store unavailable; access event not durably accepted |
| `7009` | `429` | Search rate budget exceeded; the response carries `Retry-After` |

Messages: see the canonical table on 3.5.10. 7002 and 7003 are Audit ingestion codes and are never returned by this endpoint. `7001` is not used by this endpoint for empty results.

* * *

# 61\. Why `7004` Is Needed

A scope violation is not ordinary input validation.

Example:

```text
Caller authorized for TENANT-100

Requests tenantId = TENANT-200
```

The DTO may be structurally valid, but the operation is not authorized.

Therefore:

```text
403
+
7003
```

is appropriate.

Developer message:

```text
Requested audit scope is not authorized
```

The message should not disclose details about the unauthorized tenant.

* * *

# 62\. Why `7007` Is Needed

A valid date range may nevertheless fall outside:

```text
Active searchable Cosmos retention
```

That is not:

```text
400 malformed request
```

and not:

```text
404 no events
```

It means:

```text
Use archived-data retrieval / export workflow
```

Therefore:

```text
422 / 7002
```

is a useful distinct contract.

* * *

# 63\. Why `7008` Is Needed

Expected temporary failures may occur in:

```text
Cosmos query service

Required sensitive-data projection dependency

Required tenant-scope resolver

Audit read infrastructure
```

If the condition is known to be transient/operational:

```text
503 / 7008
```

provides a stable frontend contract.

Truly unclassified defects remain:

```text
500 / 0000
```

* * *

# 64\. Internal vs Public Failure Mapping

| Internal condition | HTTP | appCode |
| --- | --- | --- |
| Missing, malformed or inverted dates; unknown parameter; bad enum; limit > 100; length bound; resourceId without resourceType; tenantScope other than ALL; tenantScope=ALL with tenantId; neither tenantId nor tenantScope supplied, with tenant-scoped AUDIT.READ, no trusted active tenant and no platform-level AUDIT.READ (one or several eligible tenants) | `400` | `0001` |
| Range longer than 365 days, or page beyond the result window | `400` | `7005` |
| Missing `AUDIT.READ`, or missing `AUDIT.CROSS_TENANT.READ` for `tenantScope=ALL` or for a `tenantId` under platform-only authority | `403` | `2008` |
| `tenantScope=ALL`, or a `tenantId` under platform-only authority, without fresh MFA | `403` | `2009` |
| Tenant-scoped caller requests a tenant outside its scope; cross-tenant search disabled | `403` | `7004` |
| Audit queries disabled | `403` | `7006` |
| `from` before the retention cutoff | `422` | `7007` |
| Search rate budget exceeded (`Retry-After` set) | `429` | `7009` |
| Identity session validation outage | `503` | `1073` |
| Tenant authority cannot be established (Tenant hierarchy unavailable), or Authorization unavailable; never a platform-scope fallback | `503` | `2020` |
| Storage or configuration unavailable; index not verified; deadline exceeded; limiter store unavailable; access event not durably accepted | `503` | `7008` |
| Same `auditEventId` on two distinct documents in one page (integrity) | `500` | `0000` |
| No matching records | `200` | — |
| Unexpected failure | `500` | `0000` |

Messages: see the canonical table on 3.5.10.

* * *

# 65\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | `data` |
| --- | --- | --- | --- |
| Request/query validation failure | `400` | `0001` | Validation messages |
| Range or result window exceeded | `400` | `7005` | `[]` |
| Permission missing | `403` | `2008` | `[]` |
| Recent MFA required for `tenantScope=ALL` or a cross-tenant `tenantId` | `403` | `2009` | `[]` |
| Requested scope unauthorized | `403` | `7004` | `[]` |
| Audit queries disabled | `403` | `7006` | `[]` |
| Requested range requires archived history | `422` | `7007` | `[]` |
| Rate budget exceeded (`Retry-After` set) | `429` | `7009` | `[]` |
| Identity session validation unavailable | `503` | `1073` | `[]` |
| Tenant hierarchy or Authorization unavailable | `503` | `2020` | `[]` |
| Audit service temporarily unavailable | `503` | `7008` | `[]` |
| Integrity failure or unexpected failure | `500` | `0000` | `[]` |

Each `message` is the canonical text on 3.5.10.

No:

```text
404
```

is returned merely because a search matched zero events.

* * *

# 66\. Frontend Localization Contract

As already established platform-wide:

```text
appCode
    → frontend behavior/localization key

message
    → developer-facing execution description
```

Example:

```text
API:
7007
Requested range requires archived audit history
```

Frontend:

```text
en.json
"7002": "This period is no longer available in online audit search. Request archived audit data instead."

hi.json
"7002": "<Hindi localized equivalent>"
```

The frontend must not display the API `message` directly as product UI copy.

* * *

# 67\. Authentication Failure Contract

Authentication/session failures are handled by the shared Identity/authentication pipeline.

The Audit endpoint should not invent Audit-specific appCodes for:

```text
Access Token Missing

Access Token Expired

Session Revoked

Session Expired

Device Security State Invalid
```

Those conditions should use the established shared authenticated-session contract.

* * *

# 68\. Authorization Failure vs Audit Scope Failure

There are two conceptually distinct authorization cases.

## Missing Audit Permission

Example:

```text
Caller lacks AUDIT.READ
```

This is a standard Authorization-module denial.

It should use the Authorization error contract.

## Has Audit Permission But Requests Out-of-Scope Audit Data

Example:

```text
Caller has AUDIT.READ for TENANT-100

Requests TENANT-200
```

This endpoint returns 403/7004, because the Search Audit Events operation itself rejected an out-of-scope query. A missing permission, or a missing fresh MFA for an explicit cross-tenant search, is an Authorization refusal and returns 403/2008 or 403/2009.

* * *

# 69\. Sensitive Data Projection

Search results must be projected according to:

```text
Caller Permission

Caller Scope

Field Classification

Audit Privacy Stage
```

The server—not the frontend—must decide whether a field is:

```text
Visible

Masked

Omitted

Decrypted
```

* * *

# 70\. Search Results Should Prefer Masked PII

Recommended baseline for this list endpoint:

```text
Display Name
    → masked or permitted projection

Email
    → omitted

Full IP
    → omitted

client_device_id
    → omitted
```

The detailed Audit event API can apply the richer authorized projection.

This keeps the list endpoint appropriate for broad result sets.

* * *

# 71\. Audit of Audit Search

Searching Audit itself is security-sensitive.

Event type `AUDIT_SEARCH_PERFORMED` (category `AUDIT`, source module `audit`).

- Every successful search is audited. No configuration switch disables it: `AUDIT_ACCESS_AUDITING_ENABLED` and `AUDIT_SEARCH_ACTION_AUDITING_ENABLED` are retired, and a leftover value is ignored.

- The event must be durably accepted into the Audit outbox before results are returned. Otherwise the results are withheld and the request returns 503/7008.

- An Audit-owned scope denial publishes `AUDIT_SEARCH_PERFORMED` with `result = DENIED` and failure reason code `SCOPE_NOT_AUTHORIZED`. Permission and step-up refusals of an explicit request are recorded by Authorization, and Audit does not publish a second event.

- A failure to record a denial never turns the refusal into a success.

- Validation errors and rate-limit refusals go to telemetry only.

- Metadata follows the closed schema registered for `AUDIT_SEARCH_PERFORMED` (see 3.5.10.2 §57).

Context may include:

```text
actor_user_id

tenant scope

date range

filters used

result count

cross_tenant = true / false

correlation_id

session_id

timestamp
```

Do not include:

```text
Full Result Set

Decrypted PII

Secrets
```

* * *

# 72\. Failed Search Audit

Security-relevant denied searches should also be auditable.

Examples:

```text
Cross-tenant search denied

Unauthorized tenant requested

Sensitive scope violation
```

A validation typo such as:

```text
page = abc
```

does not necessarily need an immutable Audit event.

The distinction should remain:

```text
Security-Relevant Denial
    → Audit

Ordinary Input Error
    → Operational Logging
```

* * *

# 73\. Avoid Recursive Audit Noise

Searching Audit may itself create:

```text
AUDIT_SEARCH_PERFORMED
```

But the system must avoid uncontrolled recursive behavior.

Example to avoid:

```text
Search Audit
    ↓
AUDIT_SEARCHED created
    ↓
Audit worker treats persistence of AUDIT_SEARCHED
as another AUDIT_SEARCHED
    ↓
...
```

Only deliberate user/security actions should generate Audit-of-Audit events.

Audit persistence itself is not recursively audited as a new user action.

* * *

# 74\. Logging Requirements

Application logs may include:

```text
traceId

actorUserId

effective tenant scope

from

to

selected filter names

page

limit

query result count

query duration

Cosmos diagnostic metadata where operationally safe
```

Do not log:

```text
Decrypted Email

Full Search Result Documents

Raw Sensitive Metadata

Encryption Keys

HMAC Keys

Access Token

Session Token
```

* * *

# 75\. Cosmos RU / Diagnostics Logging

Operational telemetry may record:

```text
RU Charge

Query Duration

Partition Count

Retry Count

Throttling
```

for performance analysis.

These values belong in:

**Response caching, budgets, deadline and readiness.**

- Responses carry `Cache-Control: no-store`.

- Search is limited to 30 requests per IP and 15 per user per minute (configurable; shared SQL limiter). Over budget → 429/7009 with `Retry-After`. If the limiter store is unavailable, the request returns 503/7008; it never passes silently.

- All query work for a request shares the `AUDIT_QUERY_TIMEOUT_SECONDS` (10) total deadline.

- Until the deployed query index is verified, search returns 503/7008. Index readiness is reported only as detail on the authenticated `/health` endpoint. It never affects liveness, overall readiness, Identity or Notifications.

- The rate budgets, the deadline and the result window are documented operational limits pending provider verification.

```text
Internal Operational Telemetry
```

not the public HTTP response.

* * *

# 76\. Query Safety

All Cosmos query inputs must be parameterized.

Do not build query text through raw interpolation such as:

```text
"... WHERE c.actorId = '" + actorId + "'"
```

Use the Cosmos SDK's supported parameterized query form.

* * *

# 77\. Query Fan-Out Control

The endpoint should reduce unnecessary fan-out through:

```text
Mandatory Date Range

Authorized Tenant Scope

Monthly Partition Buckets

Optional Selective Filters

Pagination
```

Do not execute unrestricted:

```text
SELECT * FROM c
```

across the entire Audit container.

* * *

# 78\. Indexing Expectations

The Audit Cosmos indexing policy should support the locked search dimensions, particularly:

```text
occurredAt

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
```

Exact indexing policy belongs to Audit infrastructure/data-model configuration rather than this HTTP contract.

* * *

# 79\. Search Summary Schema Version

Audit documents include:

```text
schema_version
```

The API must project supported historical schema versions into a stable summary DTO where practical.

Frontend clients should not need separate code paths for:

```text
v1

v2

v3
```

Audit storage schemas unless a future breaking semantic change makes that unavoidable.

* * *

# 80\. Unsupported Historical Schema

If an Audit document uses an unsupported schema version:

```text
Do Not Crash Entire Search
```

Recommended handling:

```text
Log operational error

Return a safe minimal projection where possible

or exclude/flag according to explicit policy
```

This is primarily an internal compatibility concern.

Do not expose raw unrecognized Cosmos documents directly.

* * *

# 81\. Idempotency

The Search Audit Events API is:

```text
Read-Only

Naturally Idempotent
```

Repeated identical requests against unchanged data should return an equivalent result set.

New Audit events arriving between requests may naturally change:

```text
total

page contents
```

because Audit is append-only and continuously growing.

* * *

# 82\. Transaction Boundary

There is no mutation transaction for the search itself.

The endpoint performs:

```text
Authorization

Query

Projection

Response
```

The `AUDIT_SEARCH_PERFORMED` event is durably accepted (SQL outbox) before the response is returned. The response never waits for the Cosmos write.

* * *

# 83\. Consistency Expectations

Audit search does not require strict transactional snapshot consistency across:

```text
multiple monthly partitions

newly arriving events
```

Normal read/query consistency is acceptable according to the configured Cosmos consistency level.

The API should not promise that:

```text
page 1 + page 2
```

represent an immutable snapshot if new Audit events are arriving concurrently.

* * *

# 84\. Pagination Consistency Caveat

With:

```text
occurredAt DESC
```

new events arriving between page requests may shift later pages.

This is a normal limitation of offset pagination over a growing event stream.

If this becomes operationally problematic at scale, a future continuation/cursor-based public API may be considered.

The current platform contract remains page/limit.

* * *

# 85\. Performance Expectations

Common searches are expected to be:

```text
24 Hours

7 Days

30 Days

Quarter

1 Year

Specific Year

Custom Time Window
```

The selected monthly partitioning strategy was chosen to support those time-oriented patterns while bounding logical partition growth.

* * *

# 86\. Security Considerations

The Search Audit Events API must:

```text
Require Authentication

Require AUDIT.READ

Enforce Authorized Scope Server-Side

Prevent Cross-Tenant Leakage

Require Bounded Date Range

Reject Unsupported Filters

Avoid Exposing Cosmos Internals

Apply PII Projection Server-Side

Avoid Returning Full Sensitive Detail in Search Results

Parameterize Cosmos Queries

Audit Significant Audit Access

Avoid Recursive Audit Generation
```

* * *

# 87\. Swagger / OpenAPI

Document:

```text
200 Audit Events Retrieved

400 Validation Error (0001) / Range or Window Exceeded (7005)

403 Operation Not Permitted (2008) / Recent MFA Required (2009)
    / Audit Scope Not Authorized (7004) / Audit Queries Disabled (7006)

422 Requested Range Requires Archived History (7007)

429 Audit Request Rate Limit Exceeded (7009, Retry-After)

500 Unexpected System Failure (0000)

503 Authentication Validation Unavailable (1073)
    / Authorization Unavailable (2020)
    / Audit Service Temporarily Unavailable (7008)
```

Authentication/Authorization responses should also reference the shared Identity/Authorization error contracts.

Swagger must document:

```text
All Supported Query Parameters

Required from / to

Default page / limit

Maximum limit

Default sorting

Paginated Success Envelope
```

* * *

# 88\. Example Request — Tenant Search

```http
GET /api/v1/audit/events
    ?from=2026-10-01T00:00:00.000Z
    &to=2026-10-03T23:59:59.999Z
    &eventCategory=IDENTITY
    &result=FAILED
    &page=1
    &limit=20
```

For a tenant-scoped caller, the backend injects/enforces the caller's tenant scope.

* * *

# 89\. Example Request — Specific Actor

```http
GET /api/v1/audit/events
    ?from=2026-09-01T00:00:00.000Z
    &to=2026-09-30T23:59:59.999Z
    &actorId=u-100
    &page=1
    &limit=20
```

* * *

# 90\. Example Request — Affected User

```http
GET /api/v1/audit/events
    ?from=2026-09-01T00:00:00.000Z
    &to=2026-09-30T23:59:59.999Z
    &affectedUserId=u-200
```

* * *

# 91\. Example Request — Resource

```http
GET /api/v1/audit/events
    ?from=2026-08-01T00:00:00.000Z
    &to=2026-10-03T23:59:59.999Z
    &resourceType=USER
    &resourceId=u-200
```

* * *

# 92\. Example Request — Correlation

```http
GET /api/v1/audit/events
    ?from=2026-10-03T00:00:00.000Z
    &to=2026-10-03T23:59:59.999Z
    &correlationId=9f04a778-c6f4-4c81-9ce3-e0eef95e212e
```

This is especially useful for tracing one operation across multiple modules.

* * *

# 93\. Example Request — Super Admin Cross-Tenant

```http
GET /api/v1/audit/events
    ?from=2026-10-01T00:00:00.000Z
    &to=2026-10-03T23:59:59.999Z
    &eventCategory=AUTHORIZATION
    &tenantScope=ALL
```

A search across all tenants is requested explicitly with `tenantScope=ALL`. The caller needs `AUDIT.READ` plus `AUDIT.CROSS_TENANT.READ` with fresh MFA, authorized through 3.5.2.I1 before the query runs (403/2008 or 403/2009 otherwise). The response carries `"searchScope": { "type": "ALL_TENANTS" }` in `meta`.

Without `tenantScope=ALL`, an omitted `tenantId` searches only the caller's normal, non-escalated scope: the trusted active tenant when current grants authorize `AUDIT.READ` for it, otherwise platform-level events when current grants authorize platform-level `AUDIT.READ` (§25). "All tenants" is never inferred from an omitted `tenantId`.

`ALL_TENANTS` is one logical search scope that may span many physical partitions. Search applies no cap on the number of tenant scopes, and the absence of that cap does not remove the independent safeguards: partition keys bounded by the date range and the retention cutoff, deduplicated and chunked wherever a key list is used; the 10-second total query deadline; the 10,000 result window; and provider-backed verification of these limits.

* * *

# 94\. Example Validation Failure

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": [
    "from must be a valid ISO 8601 date-time",
    "to must be greater than or equal to from"
  ]
}
```

* * *

# 95\. Example Unauthorized Scope Response

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "7004",
  "message": "Requested audit scope is not authorized", "appCode": "7007",
  "message": "Requested range requires archived audit history", "appCode": "7008",
  "message": "Audit service temporarily unavailable",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": []
}
```

Do not include:

```text
Requested Tenant Name

Other Tenant Details

Whether the target tenant exists
```

* * *

# 96\. Example Archive-Required Response

```json
{
  "httpStatus": 422,
  "httpError": "Unprocessable Entity",
  "appCode": "7002",
  "message": "Requested audit range is outside active searchable retention",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": []
}
```

* * *

# 97\. Example Temporary Failure

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "7004",
  "message": "Audit search service temporarily unavailable",
  "traceId": "8424c72e-9651-4d76-8913-a59ccf565a49",
  "data": []
}
```

* * *

# 98\. Utilities / Services Used

Conceptually:

```text
AuditQueryService

AuditRepository

AuditScopeResolver

AuditProjectionService

AuditSensitiveDataProjector

AuditPartitionKeyBuilder

AuditDateBucketBuilder

Identity / Session Validation

AuthorizationService

AuditPublisher

buildPagination()

buildSort()

getUtcNow()

validateConstantValue()

getRequestCorrelationId()
```

The shared platform already defines reusable pagination, sorting, validation, correlation, and Audit publication infrastructure. :chatgpt-content-reference{index="12"}

* * *

# 99\. Constants Used

Global:

```text
DEFAULT_TIMEZONE

DEFAULT_PAGE_SIZE

MAX_PAGE_SIZE

DEFAULT_SORT_DIRECTION

AUDIT_EVENT_CATEGORY

AUDIT_EVENT_RESULT

AUDIT_ACTOR_TYPE
```

These are defined as shared platform constants. :chatgpt-content-reference{index="13"}

Audit-module-specific query/config constants should be used where already defined in the Audit configuration documents.

Do not duplicate global constants inside Audit.

* * *

# 100\. Data Store Used

```text
Azure Cosmos DB
```

for active searchable Audit history.

Archive:

```text
Azure Blob Storage
```

is not queried by this Phase-1 endpoint.

* * *

# 101\. Audit Document Usage

The endpoint reads immutable:

```text
Audit Event Documents
```

It does not modify them.

Audit remains:

```text
Append-Only

Immutable During Active Retention
```

* * *

# 102\. Developer Guidelines

## Always Enforce Scope Server-Side

Never trust:

```text
tenantId

regionId

branchId
```

because the frontend supplied them.

* * *

## Require Time Bounds

Do not allow:

```text
GET /audit/events
```

with no:

```text
from

to
```

unless a future explicit default-window policy is introduced.

* * *

## Empty Results Are Success

Do not throw:

```text
AuditLogEntryNotFoundException
```

for an empty list.

* * *

## Use `7001` Only for Detail Lookup

The existing:

```text
7001
```

is already reserved for:

```text
AuditLogEntryNotFoundException
```

and should be used by:

```text
GET /api/v1/audit/events/{auditEventId}
```

not search.

* * *

## Keep Search Projection Small

Do not return full Audit documents from list/search.

* * *

## Do Not Decrypt Sensitive PII Unnecessarily

Search results should prefer:

```text
Masked

Minimal

Summary
```

projections.

* * *

## Do Not Expose Partition Keys

Partition mechanics are internal.

* * *

## Audit Significant Audit Access

Audit search itself is a sensitive read and should be recorded according to policy.

* * *

# 103\. API Summary

```text
Scope:
Authorization-controlled; neither tenantId nor tenantScope = the caller's normal, non-escalated scope
(authorized active tenant → that tenant; otherwise platform-level AUDIT.READ → platform-level events;
otherwise 400/0001 or the authorization error; dependency unavailable → 503/2020 or 503/1073,
never a platform fallback)

Cross-Tenant:
Explicit only: tenantScope=ALL, or a tenantId under platform-only authority,
with AUDIT.CROSS_TENANT.READ + fresh MFA (3.5.2.I1);
never inferred from an omitted tenantId;
ALL_TENANTS = one logical scope over many physical partitions; no tenant-scope cap,
safeguards kept (partition-key bounds and chunking, 10 s deadline, 10,000 result window,
provider-backed verification)

Response Meta:
page / limit / total / searchScope { type: PLATFORM | TENANT | ALL_TENANTS, tenantId? }
```

```text
Primary Filters:
tenantId
tenantScope (ALL only)
actorId
affectedUserId
actorType
eventType
eventCategory
sourceModule
resourceType
resourceId
correlationId
sessionId
result
(regionId / branchId deferred)
```

```text
Default Sort:
occurred_at DESC
id DESC
partition_key DESC (internal tie-breaker)
```

```text
Validation:
400 / 0001

Range or Window Exceeded:
400 / 7005

Archive Required:
422 / 7007

Scope Unauthorized:
403 / 7004

Audit Queries Disabled:
403 / 7006

Rate Limited:
429 / 7009 (Retry-After)

Hierarchy / Authorization Unavailable:
503 / 2020

Temporary Audit Failure:
503 / 7008

Integrity Failure (duplicate id in a page):
500 / 0000

Unexpected Failure:
500 / 0000
```

```text
Audit-of-Audit:
Yes, every successful search (AUDIT_SEARCH_PERFORMED, durably accepted before the response)
```

# 104\. Final Principle

Search Audit Events follows:

```text
Authenticated User
        ↓
AUDIT.READ
        ↓
Authorized Scope
        ↓
Bounded Time Range
        ↓
Validated Filters
        ↓
Monthly Audit Partitions
        ↓
Immutable Active Audit History
        ↓
Privilege-Aware Summary Projection
        ↓
Paginated Response
```

The endpoint must preserve:

```text
Tenant Isolation

Cross-Tenant Authorization

PII Minimization

Bounded Query Cost

Immutable History

Audit-of-Audit Traceability
```

while ensuring the frontend never controls:

```text
Authorization Scope

Partition Keys

PII Projection

Cosmos Query Mechanics

Archived-Data Retrieval
```
