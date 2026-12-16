---
pageId: "112361473"
title: "3.5.3.1. List Users API Specification"
spaceKey: "MIDAS"
version: 13
lastModified: "2026-10-29T01:15:02.257Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112361473/3.5.3.1.+List+Users+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.1. List Users API Specification

**Table of Contents**

> **Info**
>
> Release 1 amendment, PO-approved 2026-10-28

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> Published development specification. Apply the approved reconciliation for limits and public errors. Implementation and CI status are independently verified gates.

## 1\. API Name

List Users

## 2\. Purpose

Paginated Sales employee directory, separate from KPI cards and the narrower My Team workload view. Release 1 flat directory: every Sales caller (the Super Admin root, Sales Heads, Sales Managers and Sales Executives) sees the whole Sales organization, including the root. No field is hidden by caller. Directory read visibility never expands mutation authority; each item's advisory allowedActions shows what the caller may do.

## 3\. Interface, Exposure and Transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API |
| Exposure | PUBLIC HTTP (authentication requirement below) |
| Consumer | React frontend; approved backend orchestration uses owning application ports |
| Method / endpoint | GET /api/v1/users |
| Owner | User Management |

## 4\. Authentication and Restricted Sessions

Global Identity guard validates current user/session/device and credential generation. Unrestricted principal required; restricted sessions get 1043. No role or tenant JWT claim is authority. Bearer-only GET adds no unconditional Origin requirement.

## 5\. Authorization and Scope

| Actor with current scoped permission | User Management Sales directory | My Team |
| --- | --- | --- |
| Super Admin | Every Sales member (Heads, Managers, Executives), including the root | Caller/root plus all Sales descendants |
| Sales Head | Every Sales member, including the root | Caller plus own direct/indirect reports |
| Sales Manager | Every Sales member, including the root | Caller plus own direct/indirect reports |
| Sales Executive | Every Sales member, including the root (USER.READ granted to SALES\_EXECUTIVE at PLATFORM); read-only | Self only; no other team directory |
| Other role only | 403/2008 for this Sales directory without an independently eligible Sales/root actor context | No team authority inferred from USER.READ; future non-Sales use requires a separate policy |

Directory requires current effective PLATFORM USER.READ plus a Sales actor path: the Super Admin root, a Sales Head, a Sales Manager or a Sales Executive. Anyone else receives 403/2008. Executives hold USER.READ through the explicit SALES\_EXECUTIVE grant in the role-permission catalogue. Every caller sees the whole Sales organization, including the root, and no field is hidden by caller. My Team requires current effective PLATFORM USER\_MANAGEMENT.TEAM.READ and is unchanged. Actor reporting profile and current assignments are resolved by owning policies, not token role flags. Read visibility grants no action: mutation authority stays restricted to the caller's write downline. Tenant-scoped USER.READ cannot grant platform Sales visibility. Unavailable owning validation returns 503, never an allow/empty fallback.

- One member is one userId, counted once, independent of the number of access roles. The primary business position is the KPI classification; roles are not counted as people. Directory contains Sales positions plus the root (Release 1). My Team is UNION(caller, current reporting descendants), excluding bank users and unrelated support profiles. Only a Super Admin caller contributes PLATFORM\_ADMIN/root to that team's total; do not fabricate a root for a Sales user.

- Current ACTIVE and PENDING reporting edges participate in read-only discovery. PENDING means an outstanding placement intent, not effective permissions; expired invitation links do not silently remove that placement. Revoked/superseded ENDED pending placements do not participate.

- Retain inactive members in authorized reads. If no current edge exists, the latest effective historical edge ended specifically USER\_DEACTIVATED may serve as their read-only placement until an explicit newer placement supersedes it. Never resurrect an ended revoked invitation edge or an older branch after reassignment. This read rule grants no manager, invitation or mutation authority.

- Use bounded recursive traversal with cycle/depth integrity detection; repeated user IDs are deduplicated, and corrupt graphs return500/0000 with integrity telemetry. Do not silently truncate a subtree or change its manager.

- Search, role, reporting-manager and status filters intersect the authorized cohort before count/order/paging. reportingManagerUserId means direct parent equality, not subtree expansion. My Team establishes the full caller subtree first. A well-formed filter matching no authorized member returns an empty page; filters cannot broaden visibility.

- KPIs always use the unfiltered authorized cohort, including Pending/Active/Inactive accounts. Summary endpoints reject table search/filter/page parameters400/0001. List meta.total counts filtered rows. KPI cards remain unchanged when table filters change.

- Related summaries and list requests may observe different moments. Each response states evaluatedAt; never promise one snapshot across separate HTTP calls. Within a directory response counts and membership use one SQL statement over the same rowset, including an anchor total on empty pages.

## 6\. Step-up MFA and Approval

Read-only discovery never creates an MFA challenge or approval request. Administrative mutations independently enforce their current assurance and approval requirements. Discovering a role/reason/user is not authority to act.

## 7\. Request and Response Headers

- Authorization: Bearer <access-token> for authenticated routes; x-correlation-id optional UUID.

- Return x-correlation-id matching traceId; Cache-Control: no-store. Trusted proxy settings govern server IP.

- 429 responses carry Retry-After in whole seconds, rounded up, minimum 1. No tokens or evidence in headers.

## 8\. Path, Query and Request DTO

```typescript
interface UserListQueryDto {
 page?:number;limit?:number;search?:string;roleId?:string;
 reportingManagerUserId?:string;tenantId?:string;
 stateId?:string; // Release 1: catalogue state UUID or the synthetic selector 'ALL_INDIA'
 status?:'INVITED'|'REGISTERED'|'ACTIVE'|'INACTIVE'|'LOCKED'|'SUSPENDED'|'DEACTIVATED';
 directoryStatus?:'PENDING'|'ACTIVE'|'INACTIVE';
 sort?:'displayName'|'-displayName'|'employeeCode'|'-employeeCode'|'dateOfJoining'|'-dateOfJoining';
}
// Existing GET /users also accepts tenantId syntactically, but tenant-specific directory
// resolution remains 503/3010 until the authoritative Tenant Management contract exists.
// The new My Team route does not accept tenantId or a client-supplied root/actor ID.
```

| Input | Validation |
| --- | --- |
| page / limit | Integers page1–10000(default1); limit1–100(default20). Empty/noncanonical/repeated values rejected. |
| search | Trim Unicode whitespace,1–100 characters; case-insensitive literal display/first/middle/last name, email or employee code. SQL wildcards treated as text; no regex/executable input. |
| roleId | One canonical role UUID (roles.role\_id), resolved to the primary business-position role. The SUPER\_ADMIN role's UUID returns the root. Unknown/unrepresented valid UUID yields an empty page; malformed 400/0001. Not invitation delegation filtering. |
| stateId (Release 1) | One value: a UUID of Tenants' State and Union Territory catalogue (geographic\_subdivisions), or the synthetic selector ALL\_INDIA, which matches users with no state (stateId IS NULL). A repeated or unknown value is 400/0001. State is descriptive only and grants no authority, visibility or default filter. |
| reportingManagerUserId | One UUID; direct-parent equality inside the already authorized population. Unknown/hidden IDs produce no matches without disclosure. |
| status / directoryStatus | One canonical Identity status OR one PENDING/ACTIVE/INACTIVE display category; both together400/0001. |
| sort | Allowlist above; userId is immutable tie-breaker. Null joining dates last in either direction. EMP suffix sorts numerically, not lexically. No workload sorting in this slice. |

No request body, unknown/repeated scalar parameters or implicit boolean/date coercion. Static routes /summary, /filter-options and /me/team must be registered before any /:userId catch-all.

## 9\. Request JSON and HTTP Example

```http
GET /api/v1/users?page=1&limit=20
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable. Query/path DTOs above describe selectors, never client authority.

## 10\. Business Validation

Resolve current USER.READ/actor context, Department/Sales primary-position cohort and hierarchy through owning read contracts. Only then apply literal search, primary-position roleId, direct reporting-manager equality and account/display status filters. Duplicate/conflicting parameters400/0001. Current valid target-role filter cannot introduce actors outside the cohort. Bank tenantId resolution remains503/3010 until authoritative tenant support exists.

Release 1: the stateId filter is applied with the other row filters inside the authorized cohort. ALL\_INDIA maps to stateId IS NULL; a repeated or unknown value is 400/0001.

## 11\. Processing Flow

Authenticate and validate; resolve scope; build one parameterized authorized query over profiles/current read hierarchy and Identity's published view; detect missing Identity projections before filters; compute filtered total/page from the same rowset; batch Authorization display roles; serialize the complete row. No Sales CRM dependency for this endpoint.

## 12\. Response DTO

```typescript
interface UserDirectoryDto {
  userId:string; employeeCode:string|null; firstName:string; middleName:string|null;
  lastName:string; displayName:string; email:string;
  avatar:{url:string;updatedAt:string}|null; // null until self-profile photo workflow ships
  countryCode:string|null; mobileNumber:string|null;
  primaryPosition:{code:'PLATFORM_ADMIN'|'SALES_HEAD'|'SALES_MANAGER'|'SALES_EXECUTIVE';name:string};
  department:{departmentId:string;departmentCode:string;name:string;status:'ACTIVE'|'INACTIVE'}|null;
  reportingManager:{userId:string;displayName:string;employeeCode:string|null;positionCode:string;
    reportingLineStatus:'PENDING'|'ACTIVE'|'ENDED'}|null; // Release 1: ENDED = retained manager of a DEACTIVATED user
  joinedAt:string|null; dateOfJoining:string|null;
  status:'INVITED'|'REGISTERED'|'ACTIVE'|'INACTIVE'|'LOCKED'|'SUSPENDED'|'DEACTIVATED';
  directoryStatus:'PENDING'|'ACTIVE'|'INACTIVE';
  roles:Array<{roleId:string;roleCode:string;name:string}>; // owning display projection; not authority
}
// Release 1 additions on List Users items (not on My Team members)
interface ListUsersItemDto extends UserDirectoryDto {
  state:{stateId:string;code:string;name:string;kind:string;status:'ACTIVE'|'INACTIVE'}|null; // null = All India
  allowedActions:Array<'EDIT'|'DEACTIVATE'|'REACTIVATE'|'RESEND_INVITATION'>; // advisory, sorted in this order
  pendingInvitationId:string|null; // uuid; newest PENDING or EXPIRED invitation, set only while allowedActions includes RESEND_INVITATION (ruling 9)
}
interface UserTeamMemberDto extends UserDirectoryDto {
  isSelf:boolean;
  workload:{currentAssignedTenants:number;incompleteTargets:number;overdueTargets:number};
}
interface ListUsersHttpResponseDto {
 httpStatus:200;message:string;traceId:string;data:ListUsersItemDto[];
 meta:{page:number;limit:number;total:number;evaluatedAt:string};
}
// List Users carries no ETag.
```

## 13\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Users retrieved successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
      "employeeCode": "EMP-2001",
      "firstName": "Asha",
      "middleName": null,
      "lastName": "Mehta",
      "displayName": "Asha Mehta",
      "email": "asha@example.invalid",
      "avatar": null,
      "countryCode": "+91",
      "mobileNumber": "9876543210",
      "primaryPosition": {
        "code": "SALES_HEAD",
        "name": "Sales Head"
      },
      "department": {
        "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
        "departmentCode": "SALES",
        "name": "Sales",
        "status": "ACTIVE"
      },
      "reportingManager": {
        "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
        "displayName": "Platform Administrator",
        "employeeCode": null,
        "positionCode": "PLATFORM_ADMIN",
        "reportingLineStatus": "ACTIVE"
      },
      "joinedAt": "2026-10-17T10:00:00.000Z",
      "dateOfJoining": "2026-10-17",
      "status": "ACTIVE",
      "directoryStatus": "ACTIVE",
      "roles": [
        {
          "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31002",
          "roleCode": "SALES_HEAD",
          "name": "Sales Head"
        }
      ],
      "state": {
        "stateId": "7ed1b478-f3d8-466f-9216-3e10eaa31501",
        "code": "IN-MH",
        "name": "Maharashtra",
        "kind": "STATE",
        "status": "ACTIVE"
      },
      "allowedActions": ["EDIT", "DEACTIVATE"],
      "pendingInvitationId": null
    },
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
      "employeeCode": "EMP-2005",
      "firstName": "Neha",
      "middleName": null,
      "lastName": "Joshi",
      "displayName": "Neha Joshi",
      "email": "neha@example.invalid",
      "avatar": null,
      "countryCode": "+91",
      "mobileNumber": "9876543215",
      "primaryPosition": {
        "code": "SALES_EXECUTIVE",
        "name": "Sales Executive"
      },
      "department": {
        "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
        "departmentCode": "SALES",
        "name": "Sales",
        "status": "ACTIVE"
      },
      "reportingManager": {
        "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
        "displayName": "Asha Mehta",
        "employeeCode": "EMP-2001",
        "positionCode": "SALES_HEAD",
        "reportingLineStatus": "PENDING"
      },
      "joinedAt": null,
      "dateOfJoining": null,
      "status": "INVITED",
      "directoryStatus": "PENDING",
      "roles": [
        {
          "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
          "roleCode": "SALES_EXECUTIVE",
          "name": "Sales Executive"
        }
      ],
      "state": null,
      "allowedActions": ["EDIT", "DEACTIVATE", "RESEND_INVITATION"],
      "pendingInvitationId": "7ed1b478-f3d8-466f-9216-3e10eaa31601"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 2,
    "evaluatedAt": "2026-10-17T18:00:00.000Z"
  }
}
```

## 14\. Errors and Public Disclosure

Use the complete registered error contract below. Collections with no authorized matches return200 with empty data and correct total. Authorization503/2020 is not a directory outage remapping. Integrity gaps500/0000; own read-store/query timeout503/3010.

## 15\. Error DTO and JSON Examples

```typescript
interface ApiErrorResponseDto {httpStatus:number;httpError:string;appCode:string;message:string;traceId:string;data:string[];}
```

| HTTP | appCode | Canonical message |
| --- | --- | --- |
| 400 | 0001 | Validation failed |
| 401 | 1020 | Authenticated session is invalid or expired |
| 403 | 1043 | Password change required |
| 403 | 2008 | Operation not permitted |
| 429 | 3011 | User directory rate limit exceeded |
| 503 | 1073 | Authentication validation temporarily unavailable |
| 503 | 2020 | Authorization operation temporarily unavailable |
| 503 | 3010 | User directory temporarily unavailable |
| 500 | 0000 | Unexpected system failure |

### HTTP 400 / 0001

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 401 / 1020

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1020",
  "message": "Authenticated session is invalid or expired",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 1043

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1043",
  "message": "Password change required",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 2008

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "2008",
  "message": "Operation not permitted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 429 / 3011

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "3011",
  "message": "User directory rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 1073

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1073",
  "message": "Authentication validation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 2020

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "2020",
  "message": "Authorization operation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 3010

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "3010",
  "message": "User directory temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 500 / 0000

```json
{
  "httpStatus": 500,
  "httpError": "Internal Server Error",
  "appCode": "0000",
  "message": "Unexpected system failure",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Swagger declares appCode enum and a distinct example per status/code. Retry-After is required for429. No2009: these passive reads do not initiate fresh-MFA challenges. No404 for an empty authorized collection. Dependency unavailability cannot become denial, empty results or zero metrics.

## 16\. Pagination and Ordering

| Input | Validation |
| --- | --- |
| page / limit | Integers page1–10000(default1); limit1–100(default20). Empty/noncanonical/repeated values rejected. |
| search | Trim Unicode whitespace,1–100 characters; case-insensitive literal display/first/middle/last name, email or employee code. SQL wildcards treated as text; no regex/executable input. |
| roleId | One canonical role UUID (roles.role\_id), resolved to the primary business-position role. The SUPER\_ADMIN role's UUID returns the root. Unknown/unrepresented valid UUID yields an empty page; malformed 400/0001. Not invitation delegation filtering. |
| stateId (Release 1) | One value: a UUID of Tenants' State and Union Territory catalogue (geographic\_subdivisions), or the synthetic selector ALL\_INDIA, which matches users with no state (stateId IS NULL). A repeated or unknown value is 400/0001. State is descriptive only and grants no authority, visibility or default filter. |
| reportingManagerUserId | One UUID; direct-parent equality inside the already authorized population. Unknown/hidden IDs produce no matches without disclosure. |
| status / directoryStatus | One canonical Identity status OR one PENDING/ACTIVE/INACTIVE display category; both together400/0001. |
| sort | Allowlist above; userId is immutable tie-breaker. Null joining dates last in either direction. EMP suffix sorts numerically, not lexically. No workload sorting in this slice. |

No request body, unknown/repeated scalar parameters or implicit boolean/date coercion. Static routes /summary, /filter-options and /me/team must be registered before any /:userId catch-all.

Apply all row predicates before total and page. Primary-position role classification is independent from access-role count; one user appears once. Use evaluatedAt and a total anchor on empty pages. Summary cards are obtained separately from3.5.3.12 and deliberately ignore row filters.

## 17\. Entities and Module Boundaries

3.6.1.14 Identity-owned directory read view [[3.6.1.14. User Directory Projection (Published Read View)]] + User Management profiles, departments and reportin [[3.6.1.14. User Directory Projection (Published Read View)]]g read policy compose the 3.6.3.5 logical read model [[3.6.3.5. User Directory and Team Read Model]]. The query adapter may SELECT only exported view fie [[3.6.3.5. User Directory and Team Read Model]]lds across the module boundary; this is an explicit read-only shared-database exception, never a foreign repository import or write. Current Authorization role labels use owning metadata ports.

## 18\. Configuration and Constants

- Proposed user directory page and distributed read quotas

- Identity status constants; no new secret

Limits are server-enforced. Display metadata does not disable enforcement. No module-specific secret is introduced by this endpoint.

## 19\. Utilities and Application Contracts

- UserDirectoryQueryService

- Hierarchy/membership resolver

- Identity public projection port

- Authorization current-role projector

## 20\. Transaction, Consistency and Concurrency

One SQL statement determines membership, authorized predicates, filtered total and page; a total anchor preserves correct counts on empty pages. Scope and query predicates must be pushed into the read contract BEFORE pagination; never fetch a page then remove unauthorized rows. This is statement consistency, not a transaction-wide frozen snapshot. Source-owned role display or workload projections read afterwards cannot change membership/total; detect missing Identity/profile rows as integrity failure500/0000. No NOLOCK/READ UNCOMMITTED. No new SNAPSHOT provisioning prerequisite is introduced for these routes. Separate requests and separate providers are not atomically consistent.

## 21\. Idempotency and Retry

GET is side-effect free; retries read current state. A result is request-scoped discovery, not a reusable authorization ticket. Infrastructure errors are safely retryable; do not automatically retry mutations using this response.

## 22\. Rate Limits and Workload Bounds

Use USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_IP=120, USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_USER=60 and USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_WINDOW\_SECONDS=60. Per-route shared SQL atomic counters; 429/3011 with Retry-After. Scope filtering and bounded paging precede response projection.

## 23\. Audit and Telemetry

Do not publish an immutable business event for every directory/configuration poll. Log bounded sanitized operational telemetry; security denials use registered owning-module Audit vocabulary under existing volume policy. Never record credentials, tokens, verifiers, full invitation URLs or unrestricted PII.

## 24\. Security and Data Classification

- Return only fields deliberately authorized for the use case.

- Do not expose unfiltered totals, foreign-tenant identities or delegation internals.

- No password hash, credential version, counters, OTP, token/hash, raw client-device identifier or signing/encryption settings.

## 25\. Cookies, Notifications and Background Jobs

Creates no session/token/cookie/notification. No new cron job is required for this read endpoint. Owning lifecycle jobs may update its source state; reads enforce expiry/eligibility independently of cleanup.

## 26\. Frontend Integration

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

Profile photos are self-managed through a future profile workflow, not an Add User input. Initial release returns avatar:null and the frontend renders initials from displayName; no uploaded-photo support or storage entity is claimed. Contract shape is avatar:{url:string,updatedAt:string}|null for later owning-profile integration; do not accept arbitrary external URLs or return expired access links. Photo upload/security/Blob lifecycle needs its own future specification.

Load cards separately from /users/summary; table search/filter changes reload only /users. Load filter options with context=DIRECTORY. Add User and other page-level actions stay on GET /authorization/me/capabilities plus the current invitation target policy. Row actions (Edit, Deactivate, Reactivate, Resend invitation) follow each item's advisory allowedActions; Resend uses the item's pendingInvitationId (POST /identity/invitations/{invitationId}/resend). Every mutation re-authorizes under its own locks. Release 1: Executives see the directory read-only, so their items carry no actions.

## 27\. Acceptance Criteria

- Real SQL tests for Super Admin, two unrelated Heads, a Manager and an Executive each seeing the whole Sales organization including the root (Release 1), non-Sales denial 403/2008, multi-role actors and tenant-scoped grants; stateId and ALL\_INDIA filtering; allowedActions per role and target status.

- Self included exactly once, Head+2Managers+5Executives gives8, pending placements, inactive members, revoked invite exclusion, explicit reassignment excludes the former branch.

- Literal name/email/code search, unknown IDs, repeated/unknown params, invalid sorts, null dates, stable ties, empty-page total anchor, unauthorized option/count leakage.

- Summary unchanged by table filters; each person counted by primary position once, sum of position buckets equals total, unavailable sources never become zeros.

- First activation sets joining date once; null pending dates; reactivation preserves; UTC midnight boundary; avatars null/initials and no upload claim.

- Batch workload/no N+1; direct ownership vs manager rollup; deduplicated targets, overdue boundary, archived/Lost/OnHold inclusion, transfer excludes previous owner.

- Real Audit adapter/guard errors and Swagger machine-readable contracts. Measure query plans on high-volume hierarchy, names/email/code search and counts before release. Local gates, GitHub CI, migrated environments and real-provider evidence reported separately.

## 28\. Implementation and Release Dependencies

Implementation status: BUILT, including the expanded field/visibility/date/query contract (see 3.5.0 API Implementation Status Index). The Release 1 amendment is not BUILT: partly implemented on feat/r1-user-management (PR #140 into dev; local unit tests only per the 3.5.0 index; um2 rework pending); not yet deployed. New Identity read view/ADR addendum, permission definitions and SQL plan tests must pass. This endpoint does not wait for Sales CRM, photo upload or a future user-edit workflow.

## 29\. Developer Guidelines

Thin controller, shared strict validation and platform envelopes. Keep policy in application services. No role-name shortcut, raw constant reflection, fabricated fallback values or empty success on dependency outage. Test real module adapters and concurrency-sensitive source behavior.

## 30\. Related Specifications

Identity API index [[3.5.1. Identity & Authentication API Index]]

Identity decisions [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]

Authorization [[3.5.2. RBAC & Authorization API Index]] API index [[3.5.1. Identity & Authentication API Index]]

Author [[3.5.1. Identity & Authentication API Index]]iz [[3.5.2.0. Authorization API Contract Decisions and Review Findings]]ation decisions [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]

## D [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]ate-of-joining serializat [[3.5.2. RBAC & Authorization API Index]]ion [[3.5.2.0. Authorization API Contract Decisions and Review Findings]]

dateOfJoining means [[3.5.2.0. Authorization API Contract Decisions and Review Findings]] platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

## Department display projection

For internal business profiles return department object {departmentId,departmentCode,name,status} or null for root/legacy unknown. Existing inactive departments remain displayable; no eligibility inference from display. Phone is exposed only through the current authorized business-contact projection; Identity security fields remain excluded. Future bank department projection must come through tenant membership ownership, not a global profile guess. Failure of the needed owning projection returns existing3010, not successful partial fabricated data.

## Employee-code search and UI status filters

- Keep Identity user\_id and user\_business\_profile\_id as UUID primary keys. Replace the optional, unspecified employee\_id field with employee\_code in the fresh baseline; the public field is employeeCode. Do not retain two aliases for the same generated value.

- User Management allocates EMP-2001, EMP-2002, … from one database-wide BIGINT SQL sequence user\_management\_employee\_code\_seq, START WITH 2001, INCREMENT BY 1, NO CYCLE. Prefix EMP- and sequence start are schema/code policy, not runtime configuration. Gaps after rollback or allocation failure are expected; never promise contiguous numbering.

- Generate once when the first ordinary INTERNAL business profile is created, in the invitation SQL unit of work. Every non-bootstrap internal profile, including PLATFORM\_SUPPORT, requires a unique code. The designated PLATFORM\_ADMIN bootstrap root may have employee\_code=NULL. Bank employee identifiers belong to future tenant membership; do not allocate internal codes to bank invitees.

- Employee code is server-owned, immutable, never recycled after revocation/deactivation, and not a login identifier or permission grant. Clients must not submit employeeCode/employeeId in Send, Accept or resend requests. Normalized email remains the unique login identifier.

- Resend, activation, exact retry and authorized re-invitation of the same eligible INVITED identity reuse its profile and employeeCode. A failed Send rolls back the profile, account and durable handoffs; a sequence gap may remain. Never use COUNT+1, MAX+1, a process-local counter or a seeder sequence reset.

- Send success adds employeeCode:string for this release's supported internal invitees. List Users adds employeeCode:string|null and matches search against name, email or code within authorized visibility. Case-insensitive literal code search; no SQL wildcard interpretation. Return the persisted value, never derive it from page position.

- Employee code is business personal data: expose only in authorized user projections. Do not add it to access tokens, notification secrets or generic Audit metadata. No new secret or background job is needed.

Identity owns the persisted status and lifecycle; User Management exposes a derived directoryStatus. Do not create another user-status table, add PENDING to Identity's SQL CHECK, or persist a competing profile status.

| Canonical Identity status | directoryStatus / UI | Meaning |
| --- | --- | --- |
| INVITED | PENDING | Invitation-stage account; its invitation may separately be PENDING, EXPIRED, REVOKED or SUPERSEDED. |
| REGISTERED | PENDING | Password established; activation MFA incomplete. |
| ACTIVE | ACTIVE | Account activated; permissions and session validation still apply. |
| INACTIVE / LOCKED / SUSPENDED / DEACTIVATED | INACTIVE | Disabled or administratively held account; preserve the exact status for permitted UI explanation. |

- Use USER\_DIRECTORY\_STATUS={PENDING,ACTIVE,INACTIVE} as a code constant only. The existing status query continues to accept one canonical Identity status. Add directoryStatus=PENDING|ACTIVE|INACTIVE for the three UI filter options; supplying both filters returns400/0001. Omitted means all authorized lifecycle states, not all platform users.

- Send creates INVITED, Accept moves to REGISTERED, Verify Activation MFA moves to ACTIVE, atomically with each owning workflow. Resend/revoke/expiry do not fabricate a new account status. Revoking an invitation leaves the reusable identity INVITED under the existing contract.

- Temporary failed-password lockout is credential.lockedUntil and does not set users.status=LOCKED or directoryStatus=INACTIVE. LOCKED is an administrative/security hold. No arbitrary client status field is accepted by Invite/Accept.

- Return status and directoryStatus together. UI Pending means onboarding incomplete, not necessarily a currently usable invitation. Release 1 (ruling 9, 2026-10-28): the Resend row action is shown when allowedActions includes RESEND\_INVITATION and calls POST /identity/invitations/{pendingInvitationId}/resend with the item's pendingInvitationId; invitationStatus and expiresAt remain available from the invitation APIs.

- Existing USER.READ/resource visibility, no-store, top-level pagination meta and dependency errors remain. The subsequent directory/team amendment approves HeadReleare 1 rrplacts rheyearlier Hea peer-dreads, snclusive Mywith thadfletaKPIs. Joi:neveiy Salns cgller, inclu ing Executivedatee s the whode Sasef organrzation and thm root. first acsttys self-iiclusive withation. Profile photo upload remains a separate future workflow.

## Current directory feature references

| New document | Reference |
| --- | --- |
| 3.5.3.12 Get Users Summary | API specification [[3.5.3.12. Get Users Summary API Specification]] |
| 3.5.3.13 List My Team | API s [[3.5.3.13. List My Team API Specification]]pecification [[3.5.3.12. Get Users Summary API Specification]] |
| 3.5.3.14 Get My Team Summary | API specificati [[3.5.3.13. List My Team API Specification]]on [[3.5.3.14. Get My Team Summary API Specification]] |
| 3.5.3.15 List User Filter Options [[3.5.3.14. Get My Team Summary API Specification]] | API specif [[3.5.3.14. Get My Team Summary API Specification]]ication [[3.5.3.15. List User Filter Options API Specification]] |
| 3.6.1.14 Identity Directory Projection [[3.5.3.15. List User Filter Options API Specification]] | Publi [[3.5.3.15. List User Filter Options API Specification]]shed read view [[3.6.1.14. User Directory Projection (Published Read View)]] |
| 3.6.3.5 Directory/Team Read Model [[3.6.1.14. User Directory Projection (Published Read View)]] | Logical re [[3.6.1.14. User Directory Projection (Published Read View)]]ad model [[3.6.3.5. User Directory and Team Read Model]] |
| 3.4.12.1 Sales Workload Query Contract [[3.6.3.5. User Directory and Team Read Model]] | Ownin [[3.6.3.5. User Directory and Team Read Model]]g Sales CRM port [[3.4.12.1. Sales Workload Query Contract for My Team]] |

## Implementation clarifications — 18 October 2026 [[3.4.12.1. Sales Workload Query Contract for My Team]]

Release 1 (replaces the 18 October rule that refused Executives): Sales-directory entry requires current PLATFORM USER.READ plus a Sales actor path (the Super Admin root, a Sales Head, a Sales Manager or a Sales Executive). Non-Sales-only actors, including Platform Support, receive 403/2008 instead of empty 200 or automatic broad directory access. Evaluate the complete current actor context: an additional non-Sales role must not cancel a legitimate Sales authority path. Unrelated future support/bank use cases need their own policy. My Team uses TEAM.READ, never USER.READ, plus its own eligible actor/cohort policy.

The Sales directory contains otherwise valid Sales primary-position profiles and the root, even without a current reporting edge; return reportingManager=null. A revoked/expired invitation does not delete the identity/profile. A DEACTIVATED user shows the retained manager with reportingLineStatus ENDED. My Team descendants require the documented current or narrowly retained inactive read path; no path means no descendant membership. My Team still includes its caller. Absence of a reporting edge is not a missing Identity-row integrity error.

Current child edges always win. Retaining an inactive Manager's own last USER\_DEACTIVATED placement is read-only and never resurrects their former children. If the owning deactivation workflow reparents Executives to a Head, traverse those new Head edges and ignore ended Manager edges. No reparent/target-transfer workflow is introduced by this read batch. Business profile membership/display is independent from secondary access roles; a member does not silently disappear when their access role ends, while callers still need current authority.

Default sort is displayName ASC, then userId as deterministic tie-breaker. Employee-code numeric suffixes sort numerically. NULL employeeCode and joining dates sort last in both directions. Search is case-insensitive and accent-sensitive literal matching; verify/document a supported actual column collation rather than assuming the database default. No blanket CI\_AI conversion or change to normalized-email uniqueness. Benchmark any necessary collation/index adjustment. Unknown/hidden valid role IDs yield empty pages; malformed U0001. roleId matches primary business position, n ever secondary grants; SUPER\_ADMIN/PLATFORM\_SUPPORT filters cannot introducethe non-Sales role UUID returns only the root (Release 1), and irectory members or other.

Use validated USER\_MANAGEMENT\_API\_PAGE\_DEFAULT/MAX (20/100 defaults, hard maximum100), reusing prerequisite configuration work. Reuse USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_\* settings but use distinct SQL counter keys per route. Filter-option per-user keys also separate DIRECTORY/MY\_TEAM contexts; per-IP route quota stays shared. Detected cycle or configured depth overflow500/0000 with integrity telemetry; query/provider timeout503/3010. No new configuration switch can widen authority.

Return joinedAt plus UTC dateOfJoining only on List Users/My Team as specified. Send Invitation keeps its existing success contract including employeeCode; do not add null joining fields. UTC joining-date projection and Asia/Kolkata date-only Sales deadlines intentionally express different concepts. Avatar remains{url,updatedAt}|null and always null in this release; phone is returned only to fully authorized business-contact readers with no-store and PII-safe telemetry.

Canonical decisions 3.5.3.0 §13 [[3.5.3.0. Create User and Department Contract Decisions]]. USER.READ is non-sensitive/no-step-up; preserve reg [[3.5.3.0. Create User and Department Contract Decisions]]istered dependency error ownership. No2009 and no blanket exemption for sensitive reads elsewhere.

## View/Edit/Deactivate integration

View row uses 3.5.3.16 core detail [[3.5.3.16. Get User Details API Specification]], which in Release 1 also returns state, allowedActio [[3.5.3.16. Get User Details API Specification]]ns and assignedBanks; 3.5.3.22 [[3.5.3.22. List User Assigned Tenants API Specification]] remains a separate contract. Read visibility does no [[3.5.3.22. List User Assigned Tenants API Specification]]t grant assignment/edit/deactivation. Edit/deactivation/reactivation actions require their current sensitive permissions plus write-downline/target lifecycle rules and fresh MFA. Reason dropdown comes from configuration [[3.5.3.21. Get User Management Configuration API Specification]]; role/manager choices come from target [[3.5.3.20. List User Edit Options API Specification]] edit options, [[3.5.3.21. Get User Management Configuration API Specification]] not invitation selectors. Employee/email/joining da [[3.5.3.20. List User Edit Options API Specification]]te/SALES remain immutable. No BUILT claim for these new routes.

## Release 1 amendment (28 October 2026)

PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md), including ruling 9 (pendingInvitationId). These rules come from the Release 1 shared definitions on the 3.5.3 User Management API Index page. Implementation status: not BUILT for Release 1. Partly implemented on feat/r1-user-management (PR #140 into dev; local unit tests only per the 3.5.0 index): state and the stateId / ALL\_INDIA filter, and pendingInvitationId with RESEND\_INVITATION only for an open invitation; um2 rework pending; not yet deployed. See 3.5.0.

### Authorization and visibility

- USER.READ at PLATFORM plus a Sales actor path: the Super Admin root, a Sales Head, a Sales Manager or a Sales Executive. Anyone else: 403/2008.

- Executives hold USER.READ through the explicit SALES\_EXECUTIVE grant in the role-permission catalogue.

- Every caller sees the whole Sales organization, including the root. No field is hidden by caller. Read visibility grants no action.

- The earlier rules that refused Executives and limited Managers to their own branch are withdrawn.

### Filters

- roleId is a role UUID (roles.role\_id). The SUPER\_ADMIN role's UUID returns the root.

- stateId accepts a catalogue UUID or ALL\_INDIA. ALL\_INDIA is a synthetic selector, not a catalogue row, and maps to stateId IS NULL. A repeated or unknown value is 400/0001.

### State

- stateId references one row of Tenants' State and Union Territory catalogue (geographic\_subdivisions, 36 rows, codes IN-XX); null means All India.

- Representation: state: { stateId, code, name, kind, status } | null. A stored state that later becomes INACTIVE is still shown, with its status.

- State grants no authority, no visibility and no default filter.

### allowedActions (advisory, permission-aware)

allowedActions: ("EDIT" | "DEACTIVATE" | "REACTIVATE" | "RESEND\_INVITATION")\[\], sorted in that order. An action is listed only when all three conditions hold:

1. Permission: the caller holds the action's permission at PLATFORM (EDIT: USER.UPDATE; DEACTIVATE and REACTIVATE: USER.DEACTIVATE; RESEND\_INVITATION: USER.INVITE).

2. Authority: the target is in the caller's write downline (for a DEACTIVATED target, through the retained placement).

3. Status: EDIT for INVITED, REGISTERED or ACTIVE; DEACTIVATE for any status except DEACTIVATED; REACTIVATE for DEACTIVATED; RESEND\_INVITATION for INVITED with a PENDING or EXPIRED invitation (an invitee with no open invitation is not offered a resend).

It ignores MFA freshness, Sales obligations and recipient availability. It is advisory only: every mutation re-authorizes under its own locks. Page-level actions (Add User) stay on GET /authorization/me/capabilities.

**pendingInvitationId (PO ruling 9, 2026-10-28).** Each item carries pendingInvitationId: string (uuid) | null — the newest PENDING or EXPIRED invitation of the user, set only while allowedActions includes RESEND\_INVITATION, so the screen's Resend row action calls POST /identity/invitations/{invitationId}/resend directly; null otherwise. Identity serves it through a new read on its existing USER\_CONTACT\_PORT (findOpenInvitations), an extension of an existing internal contract, not a new API; the page reads it once, not per row. Implemented locally (unit tests only), not deployed; see 3.5.0.

### Retained manager and ETag

- A DEACTIVATED user shows its retained manager (the manager of the line ended with USER\_DEACTIVATED) with reportingLineStatus ENDED.

- List Users carries no ETag. Get User Details carries the caller-specific um2 ETag.
