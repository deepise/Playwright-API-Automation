---
pageId: "117211388"
title: "3.5.3.13. List My Team API Specification"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-12-07T11:05:08.253Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117211388/3.5.3.13.+List+My+Team+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.13. List My Team API Specification

**Table of Contents**

> **Info**
>
> Approved design on 2026-10-17

## 1\. API name and purpose

3.5.3.13. List My Team API Specification — Self-inclusive, paginated Sales team and each member's personal current workload.

## 2\. Interface and release state

| Property | Contract |
| --- | --- |
| Owner | User Management |
| Method | GET |
| Endpoint | /api/v1/users/me/team |
| Exposure / consumer | PUBLIC HTTP/REST; authenticated frontend |
| Release state | Approved specification; NOT STARTED |

## 3\. Authentication, permissions and visibility

Current unrestricted bearer principal; shared Identity guard validates current session/account/device/credential generation. Restricted sessions403/1043; invalid sessions401/1020; authentication dependency503/1073.

| Actor with current scoped permission | User Management Sales directory | My Team |
| --- | --- | --- |
| Super Admin | All Sales Head/Manager/Executive profiles; root excluded | Caller/root plus all Sales descendants |
| Sales Head | All Sales Heads/Managers/Executives, including peers and other Heads' branches | Caller plus own direct/indirect reports |
| Sales Manager | Own reporting descendants; caller excluded | Caller plus own direct/indirect reports |
| Sales Executive | No User Management directory or summary | Self only; no other team directory |
| Other role only | 403/2008 for this Sales directory without an independently eligible Sales/root actor context | No team authority inferred from USER.READ; future non-Sales use requires a separate policy |

Directory requires current effective PLATFORM USER.READ and eligible actor context. My Team requires current effective PLATFORM USER\_MANAGEMENT.TEAM.READ. Actor reporting profile and current assignments are resolved by owning policies, not token role flags. The broad Sales Head rule permits directory/contact reads only, never peer edits/invites, hierarchy changes or Sales workload outside the caller's own team. Tenant-scoped USER.READ cannot grant platform Sales visibility. Multiple actor roles use an independently eligible authority path; every resource restriction still applies. Unavailable owning validation returns503, never an allow/empty fallback.

## 4\. Cohort and counting rules

- One member is one userId, counted once, independent of the number of access roles. The primary business position is the KPI classification; roles are not counted as people. Directory contains Sales positions only. My Team is UNION(caller, current reporting descendants), excluding bank users and unrelated support profiles. Only a Super Admin caller contributes PLATFORM\_ADMIN/root to that team's total; do not fabricate a root for a Sales user.

- Current ACTIVE and PENDING reporting edges participate in read-only discovery. PENDING means an outstanding placement intent, not effective permissions; expired invitation links do not silently remove that placement. Revoked/superseded ENDED pending placements do not participate.

- Retain inactive members in authorized reads. If no current edge exists, the latest effective historical edge ended specifically USER\_DEACTIVATED may serve as their read-only placement until an explicit newer placement supersedes it. Never resurrect an ended revoked invitation edge or an older branch after reassignment. This read rule grants no manager, invitation or mutation authority.

- Use bounded recursive traversal with cycle/depth integrity detection; repeated user IDs are deduplicated, and corrupt graphs return500/0000 with integrity telemetry. Do not silently truncate a subtree or change its manager.

- Search, role, reporting-manager and status filters intersect the authorized cohort before count/order/paging. reportingManagerUserId means direct parent equality, not subtree expansion. My Team establishes the full caller subtree first. A well-formed filter matching no authorized member returns an empty page; filters cannot broaden visibility.

- KPIs always use the unfiltered authorized cohort, including Pending/Active/Inactive accounts. Summary endpoints reject table search/filter/page parameters400/0001. List meta.total counts filtered rows. KPI cards remain unchanged when table filters change.

- Related summaries and list requests may observe different moments. Each response states evaluatedAt; never promise one snapshot across separate HTTP calls. Within a directory response counts and membership use one SQL statement over the same rowset, including an anchor total on empty pages.

- Each row shows personal current workload: currentAssignedTenants, incompleteTargets and overdueTargets. A Manager's row does not roll up Executive assignments. Zero is valid only after a successful authoritative lookup finds no matching records.

- Current assigned tenants counts distinct prospect/bank tenant IDs currently owned directly by the member, including an Active Client if ownership remains. Unassigned prospects and former-owner access do not count. Department/reporting membership never implies ownership.

- Incomplete targets are the member's OPEN targets (not completed, not closed), On Hold ones included. Overdue is the subset that is Overdue by the global target status rule: open, not On Hold, and today (India time) is after the period end, whatever the stage. An On Hold target stops its clock and adds 0 to overdueTargets; closed (Lost, Rejected) and completed targets are neither incomplete nor overdue. Transfers preserve original dates. At a date-only deadline, overdue begins at 00:00 Asia/Kolkata on the next day; timestamp deadlines use expires/endAt<=evaluatedAt. The owning Sales CRM contract must record which representation is used; no runtime interpretation of an ambiguous date. (Amended 2026-11-02, PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T6.)

- Team overdue KPI counts distinct underlying target IDs that are Overdue by the global rule (open, not On Hold, due date before today in India time) over the unfiltered self-inclusive team, once each. One target is not counted at both Manager and Executive after distribution. Do not add overdue to incomplete. Team membership does not alter historical completion credit.

- Sales CRM owns assignments/targets and their query implementation. User Management calls its batch and cohort aggregate ports, not foreign repositories. Team routes depend on a real provider-backed adapter; until it exists they are NOT STARTED/unavailable, not built with mock zeros. Any required metric failure returns503/3010; no partial success disguised as complete data.

- Membership/contact data and workload can be observed at different source times. Return workloadEvaluatedAt separately, document no cross-provider atomic snapshot, and revalidate the authorized team before serialization if a membership change is detected.

Uses MY\_TEAM cohort and USER\_MANAGEMENT.TEAM.READ. An Executive sees only self; Head/Manager see self+descendants; root sees self+Sales descendants. isSelf is returned, but self follows the requested filters and normal sort position rather than being artificially pinned. No rootUserId/actorId/tenantId selectors. A zero-member filtered page is allowed even though the unfiltered team always contains the caller.

## 5\. Headers and passive read behaviour

Use existing USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_IP=120, PER\_USER=60 and WINDOW\_SECONDS=60; distributed atomic SQL counters are per route/context where documented, IP before authentication and actor after. No browser Origin requirement for bearer-only reads; no cookies. Cache-Control:no-store and x-correlation-id are required; disable automatic weak ETag for these routes. No session idle renewal, notifications, business audit events or database mutation from these reads. Security denials use the existing registered volume policy.

## 6\. Request DTO and validation

```typescript
interface UserListQueryDto {
 page?:number;limit?:number;search?:string;roleId?:string;
 reportingManagerUserId?:string;
 status?:'INVITED'|'REGISTERED'|'ACTIVE'|'INACTIVE'|'LOCKED'|'SUSPENDED'|'DEACTIVATED';
 directoryStatus?:'PENDING'|'ACTIVE'|'INACTIVE';
 sort?:'displayName'|'-displayName'|'employeeCode'|'-employeeCode'|'dateOfJoining'|'-dateOfJoining';
}
// Existing GET /users also accepts tenantId syntactically, but tenant-specific directory
// resolution remains503/3010 until the authoritative Tenant Management contract exists.
// The new My Team route does not accept tenantId or a client-supplied root/actor ID.
```

| Input | Validation |
| --- | --- |
| page / limit | Integers page1–10000(default1); limit1–100(default20). Empty/noncanonical/repeated values rejected. |
| search | Trim Unicode whitespace,1–100 characters; case-insensitive literal display/first/middle/last name, email or employee code. SQL wildcards treated as text; no regex/executable input. |
| roleId | One canonical UUID, resolved to the primary business-position role. Unknown/unrepresented/hidden valid UUID yields an empty page; malformed400/0001. Not invitation delegation filtering. |
| reportingManagerUserId | One UUID; direct-parent equality inside the already authorized population. Unknown/hidden IDs produce no matches without disclosure. |
| status / directoryStatus | One canonical Identity status OR one PENDING/ACTIVE/INACTIVE display category; both together400/0001. |
| sort | Allowlist above; userId is immutable tie-breaker. Null joining dates last in either direction. EMP suffix sorts numerically, not lexically. No workload sorting in this slice. |

No request body, unknown/repeated scalar parameters or implicit boolean/date coercion. Static routes /summary, /filter-options and /me/team must be registered before any /:userId catch-all.

## 7\. Request JSON and invocation

Request JSON: not applicable; GET has no request body.

```http
GET /api/v1/users/me/team?page=1&limit=20
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

## 8\. Processing flow

Authenticate; validate input; resolve current owning Authorization decision and business cohort; apply authorized search/filters where allowed; compute statement-consistent total/page or aggregate; batch source-owned display/workload projections; validate completeness; serialize the DTO. Never fetch unauthorized rows and filter them in the frontend.

## 9\. Success DTO

```typescript
interface UserDirectoryDto {
  userId:string; employeeCode:string|null; firstName:string; middleName:string|null;
  lastName:string; displayName:string; email:string;
  avatar:{url:string;updatedAt:string}|null; // null until self-profile photo workflow ships
  countryCode:string|null; mobileNumber:string|null;
  primaryPosition:{code:'PLATFORM_ADMIN'|'SALES_HEAD'|'SALES_MANAGER'|'SALES_EXECUTIVE';name:string};
  department:{departmentId:string;departmentCode:string;name:string;status:'ACTIVE'|'INACTIVE'}|null;
  reportingManager:{userId:string;displayName:string;employeeCode:string|null;positionCode:string}|null;
  joinedAt:string|null; dateOfJoining:string|null;
  status:'INVITED'|'REGISTERED'|'ACTIVE'|'INACTIVE'|'LOCKED'|'SUSPENDED'|'DEACTIVATED';
  directoryStatus:'PENDING'|'ACTIVE'|'INACTIVE';
  roles:Array<{roleId:string;roleCode:string;name:string}>; // owning display projection; not authority
}
interface UserTeamMemberDto extends UserDirectoryDto {
  isSelf:boolean;
  workload:{currentAssignedTenants:number;incompleteTargets:number;overdueTargets:number};
}
interface ListMyTeamHttpResponseDto {httpStatus:200;message:string;traceId:string;data:UserTeamMemberDto[];
 meta:{page:number;limit:number;total:number;evaluatedAt:string;workloadEvaluatedAt:string};}
```

## 10\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Request completed successfully",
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
        "positionCode": "PLATFORM_ADMIN"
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
      "isSelf": true,
      "workload": {
        "currentAssignedTenants": 0,
        "incompleteTargets": 0,
        "overdueTargets": 0
      }
    },
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
      "employeeCode": "EMP-2002",
      "firstName": "Bharat",
      "middleName": null,
      "lastName": "Mehta",
      "displayName": "Bharat Mehta",
      "email": "bharat@example.invalid",
      "avatar": null,
      "countryCode": "+91",
      "mobileNumber": "9876543210",
      "primaryPosition": {
        "code": "SALES_MANAGER",
        "name": "Sales Manager"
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
        "positionCode": "SALES_HEAD"
      },
      "joinedAt": "2026-10-17T10:00:00.000Z",
      "dateOfJoining": "2026-10-17",
      "status": "ACTIVE",
      "directoryStatus": "ACTIVE",
      "roles": [
        {
          "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31003",
          "roleCode": "SALES_MANAGER",
          "name": "Sales Manager"
        }
      ],
      "isSelf": false,
      "workload": {
        "currentAssignedTenants": 3,
        "incompleteTargets": 2,
        "overdueTargets": 2
      }
    },
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
      "employeeCode": "EMP-2003",
      "firstName": "Chitra",
      "middleName": null,
      "lastName": "Mehta",
      "displayName": "Chitra Mehta",
      "email": "chitra@example.invalid",
      "avatar": null,
      "countryCode": "+91",
      "mobileNumber": "9876543210",
      "primaryPosition": {
        "code": "SALES_MANAGER",
        "name": "Sales Manager"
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
        "positionCode": "SALES_HEAD"
      },
      "joinedAt": "2026-10-17T10:00:00.000Z",
      "dateOfJoining": "2026-10-17",
      "status": "ACTIVE",
      "directoryStatus": "ACTIVE",
      "roles": [
        {
          "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31003",
          "roleCode": "SALES_MANAGER",
          "name": "Sales Manager"
        }
      ],
      "isSelf": false,
      "workload": {
        "currentAssignedTenants": 1,
        "incompleteTargets": 0,
        "overdueTargets": 0
      }
    },
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31406",
      "employeeCode": "EMP-2004",
      "firstName": "Disha",
      "middleName": null,
      "lastName": "Mehta",
      "displayName": "Disha Mehta",
      "email": "disha@example.invalid",
      "avatar": null,
      "countryCode": "+91",
      "mobileNumber": "9876543210",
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
        "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "displayName": "Bharat Mehta",
        "employeeCode": "EMP-2002",
        "positionCode": "SALES_MANAGER"
      },
      "joinedAt": "2026-10-17T10:00:00.000Z",
      "dateOfJoining": "2026-10-17",
      "status": "ACTIVE",
      "directoryStatus": "ACTIVE",
      "roles": [
        {
          "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
          "roleCode": "SALES_EXECUTIVE",
          "name": "Sales Executive"
        }
      ],
      "isSelf": false,
      "workload": {
        "currentAssignedTenants": 4,
        "incompleteTargets": 2,
        "overdueTargets": 1
      }
    },
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31407",
      "employeeCode": "EMP-2005",
      "firstName": "Eshan",
      "middleName": null,
      "lastName": "Mehta",
      "displayName": "Eshan Mehta",
      "email": "eshan@example.invalid",
      "avatar": null,
      "countryCode": "+91",
      "mobileNumber": "9876543210",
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
        "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "displayName": "Bharat Mehta",
        "employeeCode": "EMP-2002",
        "positionCode": "SALES_MANAGER"
      },
      "joinedAt": "2026-10-17T10:00:00.000Z",
      "dateOfJoining": "2026-10-17",
      "status": "ACTIVE",
      "directoryStatus": "ACTIVE",
      "roles": [
        {
          "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
          "roleCode": "SALES_EXECUTIVE",
          "name": "Sales Executive"
        }
      ],
      "isSelf": false,
      "workload": {
        "currentAssignedTenants": 3,
        "incompleteTargets": 1,
        "overdueTargets": 0
      }
    },
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31408",
      "employeeCode": "EMP-2006",
      "firstName": "Farah",
      "middleName": null,
      "lastName": "Mehta",
      "displayName": "Farah Mehta",
      "email": "farah@example.invalid",
      "avatar": null,
      "countryCode": "+91",
      "mobileNumber": "9876543210",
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
        "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "displayName": "Bharat Mehta",
        "employeeCode": "EMP-2002",
        "positionCode": "SALES_MANAGER"
      },
      "joinedAt": "2026-10-17T10:00:00.000Z",
      "dateOfJoining": "2026-10-17",
      "status": "ACTIVE",
      "directoryStatus": "ACTIVE",
      "roles": [
        {
          "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
          "roleCode": "SALES_EXECUTIVE",
          "name": "Sales Executive"
        }
      ],
      "isSelf": false,
      "workload": {
        "currentAssignedTenants": 3,
        "incompleteTargets": 2,
        "overdueTargets": 1
      }
    },
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31409",
      "employeeCode": "EMP-2007",
      "firstName": "Girish",
      "middleName": null,
      "lastName": "Mehta",
      "displayName": "Girish Mehta",
      "email": "girish@example.invalid",
      "avatar": null,
      "countryCode": "+91",
      "mobileNumber": "9876543210",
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
        "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "displayName": "Bharat Mehta",
        "employeeCode": "EMP-2002",
        "positionCode": "SALES_MANAGER"
      },
      "joinedAt": "2026-10-17T10:00:00.000Z",
      "dateOfJoining": "2026-10-17",
      "status": "ACTIVE",
      "directoryStatus": "ACTIVE",
      "roles": [
        {
          "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
          "roleCode": "SALES_EXECUTIVE",
          "name": "Sales Executive"
        }
      ],
      "isSelf": false,
      "workload": {
        "currentAssignedTenants": 3,
        "incompleteTargets": 2,
        "overdueTargets": 0
      }
    },
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa3140a",
      "employeeCode": "EMP-2008",
      "firstName": "Hari",
      "middleName": null,
      "lastName": "Mehta",
      "displayName": "Hari Mehta",
      "email": "hari@example.invalid",
      "avatar": null,
      "countryCode": "+91",
      "mobileNumber": "9876543210",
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
        "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "displayName": "Bharat Mehta",
        "employeeCode": "EMP-2002",
        "positionCode": "SALES_MANAGER"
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
      "isSelf": false,
      "workload": {
        "currentAssignedTenants": 0,
        "incompleteTargets": 0,
        "overdueTargets": 0
      }
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 8,
    "evaluatedAt": "2026-10-17T18:00:00.000Z",
    "workloadEvaluatedAt": "2026-10-17T18:00:00.000Z"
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

- Real SQL tests for Super Admin, two unrelated Heads, Manager downline, Executive directory denial/self-team, multi-role actors and tenant-scoped grants.

- Self included exactly once, Head+2Managers+5Executives gives8, pending placements, inactive members, revoked invite exclusion, explicit reassignment excludes the former branch.

- Literal name/email/code search, unknown IDs, repeated/unknown params, invalid sorts, null dates, stable ties, empty-page total anchor, unauthorized option/count leakage.

- Summary unchanged by table filters; each person counted by primary position once, sum of position buckets equals total, unavailable sources never become zeros.

- First activation sets joining date once; null pending dates; reactivation preserves; UTC midnight boundary; avatars null/initials and no upload claim.

- Batch workload/no N+1; direct ownership vs manager rollup; deduplicated targets, overdue boundary, On Hold included in incompleteTargets but never overdue, Lost/Rejected and completed excluded from both, transfer excludes previous owner.

- Real Audit adapter/guard errors and Swagger machine-readable contracts. Measure query plans on high-volume hierarchy, names/email/code search and counts before release. Local gates, GitHub CI, migrated environments and real-provider evidence reported separately.

New routes remain NOT STARTED. Directory/summary/options may proceed without Sales CRM; team list/summary cannot be exposed with fabricated workload. The Identity published view and first-activation projection must be available before the revised directory ships.

## Related published feature contracts

3.5.3.0 §12 approved decisions [[3.5.3.0. Create User and Department Contract Decisions]]; 3.5.3.1 List Users [[3.5.3.1. List Users API Specification]]; 3.6.1.14 Identity directory view [[3.6.1.14. User Directory Projection (Published Read View)]]; 3.6.3.5 Directory/Team read model [[3.6.3.5. User Directory and Team Read Model]]; 3.4.12.1 Sales CRM workload port [[3.4.12.1. Sales Workload Query Contract for My Team]].

## Release and membership clarifications — 18 October 2026

Release sequencing: design the authoritative Sales CRM prospect/target/deadline/ownership/transfer model first; no stop-gap persistence. Directory, Users Summary, context-aware filter options and shared team-membership/query infrastructure may proceed after the prerequisite invitation/Department batch integrates. List My Team and My Team Summary remain unexposed and NOT STARTED until a real workload adapter satisfies the complete contract. Do not add nullable-workload success responses, fake zeros or intentionally dead exposed503 routes. Frontend-only development fixtures may match the published DTO but are not backend implementation.

Sales-directory entry requires both current PLATFORM USER.READ and an independently eligible Sales Head/Manager or actual Super Admin actor context. Executive-only and non-Sales-only actors, including Platform Support, receive403/2008 instead of empty200 or automatic broad directory access. Evaluate the complete current actor context: an additional Executive/non-Sales role must not cancel a legitimate Head/Manager/Super Admin authority path. This intentionally replaces the reported legacy catch-all USER.READ behaviour for the Sales directory; unrelated future support/bank use cases need their own policy. My Team uses TEAM.READ, never USER.READ, plus its own eligible actor/cohort policy.

Current child edges always win. Retaining an inactive Manager's own last USER\_DEACTIVATED placement is read-only and never resurrects their former children. If the owning deactivation workflow reparents Executives to a Head, traverse those new Head edges and ignore ended Manager edges. No reparent/target-transfer workflow is introduced by this read batch. Business profile membership/display is independent from secondary access roles; a member does not silently disappear when their access role ends, while callers still need current authority.

Default sort is displayName ASC, then userId as deterministic tie-breaker. Employee-code numeric suffixes sort numerically. NULL employeeCode and joining dates sort last in both directions. Search is case-insensitive and accent-sensitive literal matching; verify/document a supported actual column collation rather than assuming the database default. No blanket CI\_AI conversion or change to normalized-email uniqueness. Benchmark any necessary collation/index adjustment. Unknown/hidden valid role IDs yield empty pages; malformed UUID400/0001. roleId matches primary business position, never secondary grants; SUPER\_ADMIN/PLATFORM\_SUPPORT filters cannot introduce non-Sales directory members.

Use validated USER\_MANAGEMENT\_API\_PAGE\_DEFAULT/MAX (20/100 defaults, hard maximum100), reusing prerequisite configuration work. Reuse USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_\* settings but use distinct SQL counter keys per route. Filter-option per-user keys also separate DIRECTORY/MY\_TEAM contexts; per-IP route quota stays shared. Detected cycle or configured depth overflow500/0000 with integrity telemetry; query/provider timeout503/3010. No new configuration switch can widen authority.

Return joinedAt plus UTC dateOfJoining only on List Users/My Team as specified. Send Invitation keeps its existing success contract including employeeCode; do not add null joining fields. UTC joining-date projection and Asia/Kolkata date-only Sales deadlines intentionally express different concepts. Avatar remains{url,updatedAt}|null and always null in this release; phone is returned only to fully authorized business-contact readers with no-store and PII-safe telemetry.

## Release status — 27 October 2026 (D1)

No contract change. The PO reaffirmed on 2026-10-27

## Contract amendment — 29 October 2026 (supersedes the 27 October D1 note and conflicting sections 3, 4 and 9)

PO decision of 2026-10-29. The route is registered and shipped now; status PARTIAL.

- **Team membership (replaces the section 3 My Team column and the section 4 visibility rule).** Super Admin: self plus every Sales descendant. Sales Head: self, all direct and indirect reports, and the person they report to. Sales Manager: self, all reports, and the person they report to. Sales Executive: self, their reporting manager and their same-position peers. A Head or Manager does not see peers or other branches. The person someone reports to may be the Super Admin, who then counts in platformAdministrators and teamSize.

- **No masking.** Phone and email are shown to every member of the team.

- **Target counts.** workload.incompleteTargets and workload.overdueTargets are real counts (the interim 0 held only until My Page shipped the target model). incompleteTargets counts the member's OPEN targets, On Hold ones included; overdueTargets counts those that are Overdue by the global rule (open, not On Hold, due date before today in India time), so an On Hold target adds 0 to overdueTargets. Ownership (currentAssignedTenants) and bank names are real. A failed ownership or bank lookup is still 503 / 3010.

- **Section 9 DTO.** UserTeamMemberDto omits allowedActions and pendingInvitationId, and adds state, assignedBanks: {prospectId, bankName, relation}\[\] (owned banks only, \[\] until assigned) and directReports: {userId, displayName}\[\] (direct reports who are also in the caller's team).

Decision record: docs/decisions/2026-10-29-my-team-release.md.

## Contract amendment — 2 November 2026 (On Hold status rule)

Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T6/T7). One global derived target status rule applies. An On Hold target (open, prospect stage On Hold) stops its clock and is never Overdue or At Risk; it stays in assigned totals and counts as incomplete. incompleteTargets counts the member's OPEN targets, On Hold included; overdueTargets counts the targets that are Overdue by that rule (open, not On Hold, today after the period end in India time, whatever the stage), so an On Hold target adds 0. Closed and completed targets are neither. This supersedes the 29 October interim-zero note and the earlier "Archived/Lost/On Hold can be overdue" wording.

# Contract amendment - 6 December 2026 (Jira IB-58, opening a member)

PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D24 to D27). This API is unchanged. Each row it returns can now be opened with the new read-only route `GET /api/v1/users/me/team/{userId}` (Get My Team Member Details, no numbered specification page yet), which serves the User details modal of the Sales Team page (2.8.22). Scope is exactly the cohort this API returns: an id outside the caller's team, or an unknown id, is `404 / 3001`; the permission is `USER_MANAGEMENT.TEAM.READ` at PLATFORM plus an eligible actor path (`403 / 2008`). The view carries identity, contact, employee code, primary role, department, state, reporting manager with `positionName`, date of joining and `assignedBanks` (state, branch count, stage, target display status from Sales CRM through `SALES_USER_BANK_PORTFOLIO_PORT`); it has no `allowedActions` or ETag, and nothing is audited. Built and tested locally on fix/ib-41-50-51-59-defect-batch (PR #196); GitHub CI and deployment unverified.

# Contract amendment - 7 December 2026 (Sales Team membership: the whole organisation of the caller's Sales Head)

PO-approved 2026-12-07 (docs/decisions/2026-12-07-sales-team-head-organisation.md). This supersedes decision 3 of the 29 October amendment and the "who is in my team" wording of sections 3 and 4 wherever it conflicts. The route, its permission (`USER_MANAGEMENT.TEAM.READ` at PLATFORM plus an eligible actor path), filters, row shape, errors and the 29 October no-masking rule are unchanged.

| Caller | Team returned |
| --- | --- |
| Super Admin | Themself and every Sales descendant (unchanged). |
| Sales Head | Themself and every Sales descendant: the whole organisation of this Head. |
| Sales Manager | The whole organisation of their Sales Head: the nearest Sales Head above them (the Head), the Head's Managers and all Executives under the Head, themself included. |
| Sales Executive | The same organisation as their Sales Head's: the Head, every Manager and every Executive under that Head, themself included. |

Example: Sales Head 1 has Sales Managers 1 and 2; Executives 1 and 2 report to Manager 1 and Executives 3 and 4 to Manager 2. Head 1, both Managers and all four Executives each receive the same seven people. A different Sales Head's organisation is a separate team and is never visible to them. The Super Admin is not part of a Head's, Manager's or Executive's team, so `platformAdministrators` (see 3.5.3.14) is 1 only for a Super Admin caller. A caller with no Sales Head above them (for example an Executive placed directly under the Super Admin) receives themself and their own Sales descendants; no manager, peers or root are invented. `directReports` still lists only reports who are in the caller's team. The Sales Team page and the User details modal (Get My Team Member Details) use the same team. The User Management directory (3.5.3.1) is unchanged: it stays flat for every Sales role. Built on feat/sales-team-head-organisation (PR into pre-dev). Local gate on a fresh database passed on 2026-12-07 (validate:ci: unit 694 suites / 7,710 tests, integration 73 suites passed with 3 skipped, end to end 89 suites / 756 tests; spec:check OK); GitHub CI and deployment unverified.
