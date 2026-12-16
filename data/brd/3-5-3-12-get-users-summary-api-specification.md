---
pageId: "117506111"
title: "3.5.3.12. Get Users Summary API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-29T01:15:00.901Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117506111/3.5.3.12.+Get+Users+Summary+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.12. Get Users Summary API Specification

**Table of Contents**

> **Info**
>
> Release 1 amendment, PO-approved 2026-10-28

> **Info**
>
> Approved design on 2026-10-17

## 1\. API name and purpose

3.5.3.12. Get Users Summary API Specification — Unfiltered KPI cards for the Sales directory. Release 1: every Sales caller sees the whole Sales organization, including the root, and each card is split into active, pending and inactive counts (statusCounts).

## 2\. Interface and release state

| Property | Contract |
| --- | --- |
| Owner | User Management |
| Method | GET |
| Endpoint | /api/v1/users/summary |
| Exposure / consumer | PUBLIC HTTP/REST; authenticated frontend |
| Release state | Approved specification. Implementation status: see 3.5.0 API Implementation Status Index. Release 1 statusCounts: implemented locally, not deployed. |

## 3\. Authentication, permissions and visibility

Current unrestricted bearer principal; shared Identity guard validates current session/account/device/credential generation. Restricted sessions403/1043; invalid sessions401/1020; authentication dependency503/1073.

| Actor with current scoped permission | User Management Sales directory | My Team |
| --- | --- | --- |
| Super Admin | Every Sales member (Heads, Managers, Executives), including the root | Caller/root plus all Sales descendants |
| Sales Head | Every Sales member, including the root | Caller plus own direct/indirect reports |
| Sales Manager | Every Sales member, including the root | Caller plus own direct/indirect reports |
| Sales Executive | Every Sales member, including the root (USER.READ granted to SALES\_EXECUTIVE at PLATFORM) | Self only; no other team directory |
| Other role only | 403/2008 for this Sales directory without an independently eligible Sales/root actor context | No team authority inferred from USER.READ; future non-Sales use requires a separate policy |

Directory requires current effective PLATFORM USER.READ plus a Sales actor path: the Super Admin root, a Sales Head, a Sales Manager or a Sales Executive. Anyone else receives 403/2008. Executives hold USER.READ through the explicit SALES\_EXECUTIVE grant in the role-permission catalogue. Every caller sees the whole Sales organization, including the root, and no field is hidden by caller. My Team requires current effective PLATFORM USER\_MANAGEMENT.TEAM.READ and is unchanged. Actor reporting profile and current assignments are resolved by owning policies, not token role flags. Read visibility grants no action: mutation authority stays restricted to the caller's write downline. Tenant-scoped USER.READ cannot grant platform Sales visibility. Unavailable owning validation returns 503, never an allow/empty fallback.

## 4\. Cohort and counting rules

- One member is one userId, counted once, independent of the number of access roles. The primary business position is the KPI classification; roles are not counted as people. Directory contains Sales positions plus the root (Release 1). My Team is UNION(caller, current reporting descendants), excluding bank users and unrelated support profiles. Only a Super Admin caller contributes PLATFORM\_ADMIN/root to that team's total; do not fabricate a root for a Sales user.

- Current ACTIVE and PENDING reporting edges participate in read-only discovery. PENDING means an outstanding placement intent, not effective permissions; expired invitation links do not silently remove that placement. Revoked/superseded ENDED pending placements do not participate.

- Retain inactive members in authorized reads. If no current edge exists, the latest effective historical edge ended specifically USER\_DEACTIVATED may serve as their read-only placement until an explicit newer placement supersedes it. Never resurrect an ended revoked invitation edge or an older branch after reassignment. This read rule grants no manager, invitation or mutation authority.

- Use bounded recursive traversal with cycle/depth integrity detection; repeated user IDs are deduplicated, and corrupt graphs return500/0000 with integrity telemetry. Do not silently truncate a subtree or change its manager.

- Search, role, reporting-manager and status filters intersect the authorized cohort before count/order/paging. reportingManagerUserId means direct parent equality, not subtree expansion. My Team establishes the full caller subtree first. A well-formed filter matching no authorized member returns an empty page; filters cannot broaden visibility.

- KPIs always use the unfiltered authorized cohort, including Pending/Active/Inactive accounts. Summary endpoints reject table search/filter/page parameters400/0001. List meta.total counts filtered rows. KPI cards remain unchanged when table filters change.

- Related summaries and list requests may observe different moments. Each response states evaluatedAt; never promise one snapshot across separate HTTP calls. Within a directory response counts and membership use one SQL statement over the same rowset, including an anchor total on empty pages.

Uses the DIRECTORY cohort and USER.READ policy. Counts all three lifecycle display categories and distinct people by stored primary Sales position, never access-role assignments. Release 1: totalUsers = salesHeads + salesManagers + salesExecutives + the root, across every lifecycle category; the root has no position group of its own. Every Sales caller receives the same organization-wide counts. State does not change the summary. No Sales CRM dependency.

## 5\. Headers and passive read behaviour

Use existing USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_IP=120, PER\_USER=60 and WINDOW\_SECONDS=60; distributed atomic SQL counters are per route/context where documented, IP before authentication and actor after. No browser Origin requirement for bearer-only reads; no cookies. Cache-Control:no-store and x-correlation-id are required; disable automatic weak ETag for these routes. No session idle renewal, notifications, business audit events or database mutation from these reads. Security denials use the existing registered volume policy.

## 6\. Request DTO and validation

```typescript
interface GetUsersSummaryQueryDto {} // No query parameters or request body.
```

No body. Reject unknown/repeated query properties; an empty query is required on summary routes. Validate canonical UUIDs, exact enums and bounded scalar strings before lookup.

## 7\. Request JSON and invocation

Request JSON: not applicable; GET has no request body.

```http
GET /api/v1/users/summary
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

## 8\. Processing flow

Authenticate; validate input; resolve current owning Authorization decision and business cohort; apply authorized search/filters where allowed; compute statement-consistent total/page or aggregate; batch source-owned display/workload projections; validate completeness; serialize the DTO. Never fetch unauthorized rows and filter them in the frontend.

## 9\. Success DTO

```typescript
interface UsersSummaryStatusCountDto { active:number; pending:number; inactive:number; }
interface UsersSummaryDto {
 totalUsers:number; // salesHeads + salesManagers + salesExecutives + the root
 salesHeads:number;salesManagers:number;salesExecutives:number;
 statusCounts:{ // Release 1, additive
  all:UsersSummaryStatusCountDto; // sums to totalUsers, so it includes the root
  salesHeads:UsersSummaryStatusCountDto;
  salesManagers:UsersSummaryStatusCountDto;
  salesExecutives:UsersSummaryStatusCountDto;
 };
 evaluatedAt:string;
}
interface GetUsersSummaryHttpResponseDto {
 httpStatus:200;message:string;traceId:string;data:UsersSummaryDto;
}
```

## 10\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Request completed successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "totalUsers": 7,
    "salesHeads": 1,
    "salesManagers": 2,
    "salesExecutives": 3,
    "statusCounts": {
      "all":             { "active": 6, "pending": 0, "inactive": 1 },
      "salesHeads":      { "active": 1, "pending": 0, "inactive": 0 },
      "salesManagers":   { "active": 2, "pending": 0, "inactive": 0 },
      "salesExecutives": { "active": 2, "pending": 0, "inactive": 1 }
    },
    "evaluatedAt": "2026-10-28T10:00:00.000Z"
  }
}
```

## 11\. Response field semantics

UUID identifiers; nonnegative integer counts; UTC ISO-8601 timestamps with Z; dateOfJoining is date-only YYYY-MM-DD. Success has no appCode. Paged responses use top-level meta; summaries have no pagination meta. Example values are illustrative; real page length/total must reconcile with its returned cohort.

### statusCounts (Release 1)

Additive; every existing field is unchanged. The buckets are the existing directory statuses, the same three that List User Filter Options' STATUS returns:

| Bucket | Account statuses |
| --- | --- |
| active | ACTIVE |
| pending | INVITED, REGISTERED |
| inactive | INACTIVE, LOCKED, SUSPENDED, DEACTIVATED |

- For every group, active + pending + inactive equals that group's count.

- statusCounts.all sums to totalUsers, so it includes the root, which has no group of its own.

- The design shows "N active · N inactive". A client that hides pending must still use statusCounts.all for the total. The recommended KPI subtitle adds "· N pending" when the count is not zero, so the subtitle always adds up to the total.

- State does not change the summary.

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

- Real SQL tests for Super Admin, two unrelated Heads, a Manager and an Executive each receiving the organization-wide counts including the root (Release 1), non-Sales denial 403/2008, multi-role actors and tenant-scoped grants.

- Self included exactly once, Head+2Managers+5Executives gives8, pending placements, inactive members, revoked invite exclusion, explicit reassignment excludes the former branch.

- Literal name/email/code search, unknown IDs, repeated/unknown params, invalid sorts, null dates, stable ties, empty-page total anchor, unauthorized option/count leakage.

- Summary unchanged by table filters; each person counted by primary position once; sum of position buckets plus the root equals total; for every group active + pending + inactive equals its count; statusCounts.all equals totalUsers; a deactivated Executive moves from active to inactive; an invitee counts as pending; unavailable sources never become zeros.

- First activation sets joining date once; null pending dates; reactivation preserves; UTC midnight boundary; avatars null/initials and no upload claim.

- Batch workload/no N+1; direct ownership vs manager rollup; deduplicated targets, overdue boundary, archived/Lost/OnHold inclusion, transfer excludes previous owner.

- Real Audit adapter/guard errors and Swagger machine-readable contracts. Measure query plans on high-volume hierarchy, names/email/code search and counts before release. Local gates, GitHub CI, migrated environments and real-provider evidence reported separately.

Implementation status: see the 3.5.0 API Implementation Status Index (Get Users Summary and List User Filter Options are BUILT; List My Team and Get My Team Summary remain NOT STARTED). Directory/summary/options may proceed without Sales CRM; team list/summary cannot be exposed with fabricated workload. The Identity published view and first-activation projection must be available before the revised directory ships.

## Related published feature contracts

3.5.3.0 §12 approved decisions [[3.5.3.0. Create User and Department Contract Decisions]]; 3.5.3.1 List Users [[3.5.3.1. List Users API Specification]]; 3.6.1.14 Identity directory view [[3.6.1.14. User Directory Projection (Published Read View)]]; 3.6.3.5 Directory/Team read model [[3.6.3.5. User Directory and Team Read Model]]; 3.4.12.1 Sales CRM workload port [[3.4.12.1. Sales Workload Query Contract for My Team]].

## Directory cohort clarifications — 18 October 2026

Release 1 (replaces the 18 October rule that refused Executives): Sales-directory entry requires current PLATFORM USER.READ plus a Sales actor path (the Super Admin root, a Sales Head, a Sales Manager or a Sales Executive). Non-Sales-only actors, including Platform Support, receive 403/2008 instead of empty 200 or automatic broad directory access. Evaluate the complete current actor context: an additional non-Sales role must not cancel a legitimate Sales authority path. Unrelated future support/bank use cases need their own policy. My Team uses TEAM.READ, never USER.READ, plus its own eligible actor/cohort policy.

The Sales directory contains otherwise valid Sales primary-position profiles and the root, even without a current reporting edge. A revoked/expired invitation does not delete the identity/profile. My Team descendants require the documented current or narrowly retained inactive read path; no path means no descendant membership. My Team still includes its caller. Absence of a reporting edge is not a missing Identity-row integrity error.

Counts include unplaced Sales profiles, the root and all lifecycle display categories. Release 1: no reporting edge is required, and every Sales caller receives the same organization-wide counts. No CRM dependency. Summary has no search/sort/page filters.
