---
pageId: "117374992"
title: "3.5.3.15. List User Filter Options API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-29T01:14:59.602Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117374992/3.5.3.15.+List+User+Filter+Options+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.15. List User Filter Options API Specification

**Table of Contents**

> **Info**
>
> Release 1 amendment, PO-approved 2026-10-28

> **Info**
>
> Approved design on 2026-10-17

## 1\. API name and purpose

3.5.3.15. List User Filter Options API Specification — Paged, read-authorized filter options for the DIRECTORY or MY\_TEAM table; independent of invite eligibility.

## 2\. Interface and release state

| Property | Contract |
| --- | --- |
| Owner | User Management |
| Method | GET |
| Endpoint | /api/v1/users/filter-options |
| Exposure / consumer | PUBLIC HTTP/REST; authenticated frontend |
| Release state | Approved specification. Implementation status: BUILT (existing API); Release 1 amendment partly implemented on feat/r1-user-management (PR #140 into dev; local unit tests only per the 3.5.0 index); not yet deployed. See 3.5.0 API Implementation Status Index. |

## 3\. Authentication, permissions and visibility

Current unrestricted bearer principal; shared Identity guard validates current session/account/device/credential generation. Restricted sessions403/1043; invalid sessions401/1020; authentication dependency503/1073.

| Actor with current scoped permission | User Management Sales directory | My Team |
| --- | --- | --- |
| Super Admin | Every Sales member (Heads, Managers, Executives), including the root | Caller/root plus all Sales descendants |
| Sales Head | Every Sales member, including the root | Caller plus own direct/indirect reports |
| Sales Manager | Every Sales member, including the root | Caller plus own direct/indirect reports |
| Sales Executive | Every Sales member, including the root (USER.READ granted to SALES\_EXECUTIVE at PLATFORM) | Self only; no other team directory |
| Other role only | 403/2008 for this Sales directory without an independently eligible Sales/root actor context | No team authority inferred from USER.READ; future non-Sales use requires a separate policy |

DIRECTORY context requires current effective PLATFORM USER.READ plus a Sales actor path: the Super Admin root, a Sales Head, a Sales Manager or a Sales Executive. Anyone else receives 403/2008. Executives hold USER.READ through the explicit SALES\_EXECUTIVE grant in the role-permission catalogue. Every caller sees the whole Sales organization, including the root, and no field is hidden by caller. MY\_TEAM requires current effective PLATFORM USER\_MANAGEMENT.TEAM.READ and is unchanged. Actor reporting profile and current assignments are resolved by owning policies, not token role flags. Read visibility grants no action. Tenant-scoped USER.READ cannot grant platform Sales visibility. Unavailable owning validation returns 503, never an allow/empty fallback.

## 4\. Cohort and counting rules

- One member is one userId, counted once, independent of the number of access roles. The primary business position is the KPI classification; roles are not counted as people. Directory contains Sales positions plus the root (Release 1). My Team is UNION(caller, current reporting descendants), excluding bank users and unrelated support profiles. Only a Super Admin caller contributes PLATFORM\_ADMIN/root to that team's total; do not fabricate a root for a Sales user.

- Current ACTIVE and PENDING reporting edges participate in read-only discovery. PENDING means an outstanding placement intent, not effective permissions; expired invitation links do not silently remove that placement. Revoked/superseded ENDED pending placements do not participate.

- Retain inactive members in authorized reads. If no current edge exists, the latest effective historical edge ended specifically USER\_DEACTIVATED may serve as their read-only placement until an explicit newer placement supersedes it. Never resurrect an ended revoked invitation edge or an older branch after reassignment. This read rule grants no manager, invitation or mutation authority.

- Use bounded recursive traversal with cycle/depth integrity detection; repeated user IDs are deduplicated, and corrupt graphs return500/0000 with integrity telemetry. Do not silently truncate a subtree or change its manager.

- Search, role, reporting-manager and status filters intersect the authorized cohort before count/order/paging. reportingManagerUserId means direct parent equality, not subtree expansion. My Team establishes the full caller subtree first. A well-formed filter matching no authorized member returns an empty page; filters cannot broaden visibility.

- KPIs always use the unfiltered authorized cohort, including Pending/Active/Inactive accounts. Summary endpoints reject table search/filter/page parameters400/0001. List meta.total counts filtered rows. KPI cards remain unchanged when table filters change.

- Related summaries and list requests may observe different moments. Each response states evaluatedAt; never promise one snapshot across separate HTTP calls. Within a directory response counts and membership use one SQL statement over the same rowset, including an anchor total on empty pages.

context and kind are required exact enums; repeated/unknown keys 400/0001. page/limit bounds match directory; search 1–100 is allowed for ROLE labels/codes and REPORTING\_MANAGER name/code only; search for STATUS or STATE is 400/0001. Reject row-level role/manager/status/state filters: options derive from the unfiltered authorized context.

DIRECTORY requires the List Users (3.5.3.1) authorization above; MY\_TEAM requires TEAM.READ plus self-inclusive team policy. ROLE returns role UUIDs with labels for the distinct primary-position roles represented in that cohort, including SUPER\_ADMIN for the root in DIRECTORY context (Release 1); these are not assignable invitation roles. Reporting managers are distinct parent IDs referenced by visible members, including the root when a visible member reports to it; do not expose their email/phone through this endpoint. STATE (Release 1) returns one option per ACTIVE catalogue state in catalogue order, then the synthetic ALL\_INDIA option. ROLE order name+roleId; manager order displayName+userId; STATUS order PENDING,ACTIVE,INACTIVE. STATUS options always return the three fixed permitted display categories, without counts.

Do not use /eligible-reporting-managers or /authorization/me/assignable-roles for these read filters; those implement invitation authority. Omitting a filter means All; ALL is a UI choice and is not an accepted roleId/status value. Parent choices can legitimately be outside the member cohort, but only because a visible row references them. This endpoint does not depend on Sales CRM workload.

## 5\. Headers and passive read behaviour

Use existing USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_IP=120, PER\_USER=60 and WINDOW\_SECONDS=60; distributed atomic SQL counters are per route/context where documented, IP before authentication and actor after. No browser Origin requirement for bearer-only reads; no cookies. Cache-Control:no-store and x-correlation-id are required; disable automatic weak ETag for these routes. No session idle renewal, notifications, business audit events or database mutation from these reads. Security denials use the existing registered volume policy.

## 6\. Request DTO and validation

```typescript
interface UserFilterOptionsQueryDto {
 context:'DIRECTORY'|'MY_TEAM'; kind:'ROLE'|'REPORTING_MANAGER'|'STATUS'|'STATE'; // STATE: Release 1
 search?:string;page?:number;limit?:number; // search with STATUS or STATE: 400/0001
}
```

No body. Reject unknown/repeated query properties; an empty query is required on summary routes. Validate canonical UUIDs, exact enums and bounded scalar strings before lookup.

## 7\. Request JSON and invocation

Request JSON: not applicable; GET has no request body.

```http
GET /api/v1/users/filter-options?context=DIRECTORY&kind=ROLE&page=1&limit=20
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

## 8\. Processing flow

Authenticate; validate input; resolve current owning Authorization decision and business cohort; apply authorized search/filters where allowed; compute statement-consistent total/page or aggregate; batch source-owned display/workload projections; validate completeness; serialize the DTO. Never fetch unauthorized rows and filter them in the frontend.

## 9\. Success DTO

```typescript
type UserFilterOptionDto =
 | {kind:'ROLE';roleId:string;roleCode:string;name:string} // roleId is a role UUID; includes SUPER_ADMIN in DIRECTORY
 | {kind:'REPORTING_MANAGER';userId:string;displayName:string;employeeCode:string|null;positionCode:string}
 | {kind:'STATUS';code:'PENDING'|'ACTIVE'|'INACTIVE';labelKey:string}
 | {kind:'STATE';value:string;label:string;synthetic?:true}; // Release 1: value = catalogue stateId, or 'ALL_INDIA' (synthetic, last)
interface ListUserFilterOptionsHttpResponseDto {
 httpStatus:200;message:string;traceId:string;
 data:{context:'DIRECTORY'|'MY_TEAM';kind:'ROLE'|'REPORTING_MANAGER'|'STATUS'|'STATE';items:UserFilterOptionDto[]};
 meta:{page:number;limit:number;total:number;evaluatedAt:string};
}
```

## 10\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Request completed successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "context": "DIRECTORY",
    "kind": "ROLE",
    "items": [
      {
        "kind": "ROLE",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
        "roleCode": "SALES_EXECUTIVE",
        "name": "Sales Executive"
      },
      {
        "kind": "ROLE",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31002",
        "roleCode": "SALES_HEAD",
        "name": "Sales Head"
      },
      {
        "kind": "ROLE",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31003",
        "roleCode": "SALES_MANAGER",
        "name": "Sales Manager"
      },
      {
        "kind": "ROLE",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31005",
        "roleCode": "SUPER_ADMIN",
        "name": "Super Admin"
      }
    ]
  },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 4,
    "evaluatedAt": "2026-10-17T18:00:00.000Z"
  }
}
```

## 11\. Response field semantics

UUID identifiers; nonnegative integer counts; UTC ISO-8601 timestamps with Z; dateOfJoining is date-only YYYY-MM-DD. Success has no appCode. Paged responses use top-level meta; summaries have no pagination meta. Example values are illustrative; real page length/total must reconcile with its returned cohort.

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

Profile photos are self-managed through a future profile workflow, not an Add User input. Initial release returns avatar:null and the frontend renders initials from displayName; no uploaded-photo support or storage entity is claimed. Contract shape is avatar:{url:string,updatedAt:string}|null for later owning-profile integration; do not accept arbitrary external URLs or return expired access links. Photo upload/security/Blob lifecycle needs its own future specification.

## 12\. Errors and JSON examples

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

## 13\. Read consistency and ownership

One SQL statement determines membership, authorized predicates, filtered total and page; a total anchor preserves correct counts on empty pages. Scope and query predicates must be pushed into the read contract BEFORE pagination; never fetch a page then remove unauthorized rows. This is statement consistency, not a transaction-wide frozen snapshot. Source-owned role display or workload projections read afterwards cannot change membership/total; detect missing Identity/profile rows as integrity failure500/0000. No NOLOCK/READ UNCOMMITTED. No new SNAPSHOT provisioning prerequisite is introduced for these routes. Separate requests and separate providers are not atomically consistent.

## 14\. Entities, published projections and ports

Identity owns names/email/phone/status/activated\_at via its published directory projection. User Management owns employee code/Department/primary position/reporting history and cohort resolution. Authorization owns permission and role metadata. Sales CRM alone owns workload metrics. All joins/projections use documented contracts; no foreign repository imports, direct foreign writes or loopback HTTP. See 3.6.3.5 Directory/Team Read Model [[3.6.3.5. User Directory and Team Read Model]] and 3.6.1.14 Identity view [[3.6.1.14. User Directory Projection (Published Read View)]].

## 15\. Privacy, actions and frontend integration

Return only authorized business-contact data, never credentials/tokens/OTP/security counters/client device identifiers. Redact query/PII telemetry. A directory row, role label or parent ID grants no mutation rights. CTA visibility uses capabilities plus current target policy; every action reauthorizes server-side. Do not introduce edit/deactivate/photo-upload endpoints from table icons. Load cards once and refresh deliberately after relevant changes; table filters only reload the list. A KPI call never receives those filters.

## 16\. Limits, caches and jobs

Page20/default100/max,10s default query deadline bounded1–30s, recursive depth16 default/max64; no positive-authority caching. SQL indexes and provider plans are measured against real volume; timeout503/3010 rather than truncated success. No new cron, notification, secret, retry ledger or infrastructure service is required. Existing lifecycle and cleanup jobs remain independent of read eligibility.

## 17\. Dependencies and acceptance criteria

- Real SQL tests for Super Admin, two unrelated Heads, a Manager and an Executive each receiving organization-wide DIRECTORY options including the root (Release 1), non-Sales denial 403/2008, multi-role actors and tenant-scoped grants; STATE order with ALL\_INDIA last and search refused.

- Self included exactly once, Head+2Managers+5Executives gives8, pending placements, inactive members, revoked invite exclusion, explicit reassignment excludes the former branch.

- Literal name/email/code search, unknown IDs, repeated/unknown params, invalid sorts, null dates, stable ties, empty-page total anchor, unauthorized option/count leakage.

- Summary unchanged by table filters; each person counted by primary position once, sum of position buckets equals total, unavailable sources never become zeros.

- First activation sets joining date once; null pending dates; reactivation preserves; UTC midnight boundary; avatars null/initials and no upload claim.

- Batch workload/no N+1; direct ownership vs manager rollup; deduplicated targets, overdue boundary, archived/Lost/OnHold inclusion, transfer excludes previous owner.

- Real Audit adapter/guard errors and Swagger machine-readable contracts. Measure query plans on high-volume hierarchy, names/email/code search and counts before release. Local gates, GitHub CI, migrated environments and real-provider evidence reported separately.

Implementation status: see the 3.5.0 API Implementation Status Index (Get Users Summary and List User Filter Options are BUILT; List My Team and Get My Team Summary remain NOT STARTED). Directory/summary/options may proceed without Sales CRM; team list/summary cannot be exposed with fabricated workload. The Identity published view and first-activation projection must be available before the revised directory ships.

## Related published feature contracts

3.5.3.0 §12 approved decisions [[3.5.3.0. Create User and Department Contract Decisions]]; 3.5.3.1 List Users [[3.5.3.1. List Users API Specification]]; 3.6.1.14 Identity directory view [[3.6.1.14. User Directory Projection (Published Read View)]]; 3.6.3.5 Directory/Team read model [[3.6.3.5. User Directory and Team Read Model]]; 3.4.12.1 Sales CRM workload port [[3.4.12.1. Sales Workload Query Contract for My Team]].

## Filter-option availability and parent semantics — 18 October 2026

MY\_TEAM filter options can be implemented/exposed without the workload routes, using TEAM.READ and current membership. Do not return400 merely because CRM is deferred.

Release 1 (replaces the 18 October rule that refused Executives): Sales-directory entry requires current PLATFORM USER.READ plus a Sales actor path (the Super Admin root, a Sales Head, a Sales Manager or a Sales Executive). Non-Sales-only actors, including Platform Support, receive 403/2008 instead of empty 200 or automatic broad directory access. Evaluate the complete current actor context: an additional non-Sales role must not cancel a legitimate Sales authority path. Unrelated future support/bank use cases need their own policy. My Team uses TEAM.READ, never USER.READ, plus its own eligible actor/cohort policy.

In DIRECTORY context the root appears as a REPORTING\_MANAGER option when visible members report directly to it, and as a member through the SUPER\_ADMIN ROLE option (Release 1). Selecting it as reporting manager in List Users filters visible rows by direct-parent equality. No unrelated administrator enumeration/contact disclosure. No proof of invitation-manager eligibility is implied.

Default sort is displayName ASC, then userId as deterministic tie-breaker. Employee-code numeric suffixes sort numerically. NULL employeeCode and joining dates sort last in both directions. Search is case-insensitive and accent-sensitive literal matching; verify/document a supported actual column collation rather than assuming the database default. No blanket CI\_AI conversion or change to normalized-email uniqueness. Benchmark any necessary collation/index adjustment. Unknown valid role IDs yield empty pages; malformed UUID 400/0001. roleId matches primary business position, never secondary grants; the SUPER\_ADMIN role UUID returns only the root (Release 1), and PLATFORM\_SUPPORT or other filters cannot introduce non-Sales directory members.

Use validated USER\_MANAGEMENT\_API\_PAGE\_DEFAULT/MAX (20/100 defaults, hard maximum100), reusing prerequisite configuration work. Reuse USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_\* settings but use distinct SQL counter keys per route. Filter-option per-user keys also separate DIRECTORY/MY\_TEAM contexts; per-IP route quota stays shared. Detected cycle or configured depth overflow500/0000 with integrity telemetry; query/provider timeout503/3010. No new configuration switch can widen authority.

## Administrative edit selectors are separate

This route remains read-only table filter metadata. It is not Edit eligibility. 3.5.3.20 List User Edit Options [[3.5.3.20. List User Edit Options API Specification]] requires USER.UPDATE,target policy and fresh MFA; invite selectors retain USER.INVITE. Do not reuse one operation's grant or options as another operation's authority.

## Release 1 amendment (28 October 2026)

PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).

- DIRECTORY context authorization is the List Users (3.5.3.1) text: USER.READ at PLATFORM plus a Sales actor path (Super Admin root, Head, Manager or Executive); anyone else 403/2008. Every caller sees the whole Sales organization, including the root. The earlier rules that refused Executives and limited Managers to their own branch are withdrawn.

- ROLE: role UUIDs with labels, including SUPER\_ADMIN.

- STATE (new option set): one option per ACTIVE catalogue state of Tenants' State and Union Territory catalogue (geographic\_subdivisions), in catalogue order; then { "value": "ALL\_INDIA", "label": "All India", "synthetic": true }. ALL\_INDIA is a synthetic selector, not a catalogue row; in List Users it maps to stateId IS NULL. Search with STATE is 400/0001.

- State is descriptive only: it grants no authority, no visibility and no default filter.

```json
{
  "context": "DIRECTORY",
  "kind": "STATE",
  "items": [
    { "kind": "STATE", "value": "7ed1b478-f3d8-466f-9216-3e10eaa31501", "label": "Andhra Pradesh" },
    { "kind": "STATE", "value": "ALL_INDIA", "label": "All India", "synthetic": true }
  ]
}
```
