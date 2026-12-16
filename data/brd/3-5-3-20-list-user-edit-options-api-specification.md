---
pageId: "117145953"
title: "3.5.3.20. List User Edit Options API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-01T15:01:39.181Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117145953/3.5.3.20.+List+User+Edit+Options+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.20. List User Edit Options API Specification

**Table of Contents**

> **Info**
>
> Approved user-lifecycle design on 2026-10-18

> **Info**
>
> **Release 1 amendment — PO-approved 2026-10-28 (ruling 8).** kind=REPORTING\_MANAGER offers every selectable level at once within the actor's reach, by the target's (proposed) position: Head → the Super Admin; Manager → every Sales Head (a Sales Head actor: herself); Executive → every Sales Head and Manager (a Sales Head actor: herself and her Managers; a Sales Manager actor: herself). The Super Admin is never offered for a Manager or an Executive. Replaces the earlier preferred/fallback (nearest eligible ancestor) rule. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

> **Info**
>
> **Amendment 2026-12-01 (Jira IB-29), PO-approved 2026-12-01 (docs/decisions/2026-12-01-role-change-refusals.md).** For kind=REPORTING\_MANAGER, a proposed role that the target's direct reports (ACTIVE, PENDING and invited ones) cannot follow is now 409/3032 (`data[0]` = `{ newPosition, directReportCount, reports: [{ userId, position }] }`, blocking reports only) instead of 409/3023, so the frontend can tell the user which reports to move before saving the role. A proposed role that differs from the current one and has no manager to offer within the actor's reach is 409/3033 (`data[0]` = `{ newPosition }`). A request that keeps the current role and has no candidates still returns an empty page. 409/3023 stays for a non-ACTIVE target and an ambiguous primary assignment. Same codes and data as Update User (3.5.3.17); registered in 3.3.4.1. Implementation status: see 3.5.0 API Implementation Status Index (built locally on fix/ib-10-login-lockout-threshold; not pushed or deployed). List User Edit Options builds the same errors but publishes no audit event (Update User audits them; see 3.5.3.17).

## 1\. API purpose and interface

| Property | Contract |
| --- | --- |
| API | 3.5.3.20 List User Edit Options |
| Method / endpoint | GET /api/v1/users/{userId}/edit-options |
| Owner / consumer | User Management / authenticated frontend |
| Exposure / release | PUBLIC HTTP/REST; BUILT; Release 1 ruling 8 change on feat/r1-user-management (PR #140 into dev), unit tests only per the 3.5.0 index; not yet deployed |

Target-specific paged role and manager selectors for Edit, independent of invitation discovery.

## 2\. Authentication and authorization

USER.UPDATE+target policy+fresh MFA. Returned choices never grant mutation authority.

| Actor with current scoped permission | View | Edit / Deactivate |
| --- | --- | --- |
| Super Admin | All Sales users; self/root profile by separate self/team read policy | Other Sales users across the organisation; root/self-deactivation not permitted |
| Sales Head | All Sales users, including peers | Managers/Executives in own downline only |
| Sales Manager | Own downline; self through TEAM.READ self ownership | Own reporting Executives only |
| Sales Executive | Own user through TEAM.READ+ownership; no generic directory | No administrative edits or deactivation |
| Other/non-Sales-only | No new Sales visibility | No new administrative authority |

Current grants and business scope both apply; role names/profile labels alone are not authority. Multi-role actors may use an independently eligible current path, but peer directory visibility never grants edit/transfer rights. Generic directory authority is USER.READ; own/team profile reads may instead use TEAM.READ with the same self/subtree policy. Unauthorized/absent target details use404/3001 after entry authority, without existence disclosure. Missing operation authority403/2008.

## 3\. Headers and data classification

Bearer-only current Identity guard; HTTPS,no-store,x-correlation-id. No unconditional Origin check/cookie mutation. Disable automatic weak ETags. Only core GET/PATCH emits strong user management ETag. No credentials,tokens,OTP,counters or raw notes in responses/logs. Reads do not renew session idle time. Preview/edit-options deliberately require fresh assurance for their sensitive management permission; ordinary directory/static reads remain unchanged.

PATCH/POST body maximum32KiB. Required If-Match on writes; Deactivate also requires Idempotency-Key. Invalid current session401/1020,restricted403/1043,authentication dependency503/1073. Owning Authorization unavailable503/2020.

## 4\. Request DTO and validation

```typescript
interface UserEditOptionsQueryDto {
 kind:'ROLE'|'REPORTING_MANAGER';primaryRoleId?:string;search?:string;page?:number;limit?:number;
} // UUID userId path. primaryRoleId required only for REPORTING_MANAGER; ROLE rejects it.
```

Strict canonical UUIDs,exact enums,unknown/repeated scalar/body fields400/0001. Paged helpers:page1–10000,limit1–100/default20 using validated config; optional search1–100 where specified. Static /configuration registers before /:userId. Entry permission precedes target disclosure. Missing/foreign target share404/3001 after allowed entry.

## 5\. Request JSON and HTTP example

```http
GET /api/v1/users/7ed1b478-f3d8-466f-9216-3e10eaa31403/edit-options?kind=ROLE&page=1&limit=20
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON:not applicable; no body.

## 6\. Business rules and processing

ROLE lists the current canonical Sales role as a no-change option plus active assignable alternative Sales roles under USER\_UPDATE delegation; never SUPER\_ADMIN/non-Sales. A no-change option is not a regrant. REPORTING\_MANAGER applies proposed-role simulation, existing direct-child compatibility, actor branch constraints and cycle exclusion, and offers every selectable level at once (SELECTABLE\_MANAGER\_POSITIONS: SALES\_HEAD → \[PLATFORM\_ADMIN\]; SALES\_MANAGER → \[SALES\_HEAD\]; SALES\_EXECUTIVE → \[SALES\_MANAGER, SALES\_HEAD\]) within the actor's reach (a Sales Head or Manager only within her own branch; the Super Admin every tree). The Super Admin is never offered for a Manager or an Executive; there is no nearest-level default or fallback (PO ruling 2026-10-28). Reject a non-ACTIVE target 409/3023; direct reports that cannot follow the proposed role 409/3032 and a changed role with no manager to offer 409/3033 (IB-29, 2026-12-01); invalid/unassignable plan403/2008. Search literal name/code1–100; deterministic name+roleId/userId ordering. Current stored values remain visible in core GET even if unselectable. Do not reuse USER.INVITE-gated endpoints; PATCH revalidates all choices.

## 7\. Concurrency and transactions

Read current authorized data and filter before count/paging. No NOLOCK/READ UNCOMMITTED; no new SNAPSHOT prerequisite. Source failures never become empty success.

## 8\. Success DTO

```typescript
type UserEditOptionDto =
 | {kind:'ROLE';roleId:string;roleCode:'SALES_HEAD'|'SALES_MANAGER'|'SALES_EXECUTIVE';name:string}
 | {kind:'REPORTING_MANAGER';userId:string;displayName:string;positionCode:string};
interface UserEditOptionsDataDto {
 kind:'ROLE'|'REPORTING_MANAGER';items:UserEditOptionDto[];
 fixedDepartment:{departmentId:string;departmentCode:'SALES';name:string};
}
// Full envelope:{httpStatus:200,message:string,traceId:string,data:<endpoint DTO>}; top-level meta:{page,limit,total,evaluatedAt?}.
```

## 9\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "List User Edit Options completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "kind": "ROLE",
    "items": [
      {
        "kind": "ROLE",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
        "roleCode": "SALES_EXECUTIVE",
        "name": "Sales Executive"
      }
    ],
    "fixedDepartment": {
      "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
      "departmentCode": "SALES",
      "name": "Sales"
    }
  },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1
  }
}
```

## 10\. Error contract

```typescript
interface ApiErrorResponseDto {httpStatus:number;httpError:string;appCode:string;message:string;traceId:string;data:string[];}
```

| HTTP | appCode | Message |
| --- | --- | --- |
| 500 | 0000 | Unexpected system failure |
| 400 | 0001 | Validation failed |
| 401 | 1020 | Authenticated session is invalid or expired |
| 403 | 1043 | Password change required |
| 503 | 1073 | Authentication validation temporarily unavailable |
| 403 | 2008 | Operation not permitted |
| 503 | 2020 | Authorization operation temporarily unavailable |
| 403 | 2009 | Recent MFA assurance required |
| 404 | 3001 | User not found |
| 429 | 3011 | User directory rate limit exceeded |
| 409 | 3023 | User update is not permitted in the current state |
| 409 | 3032 | User has direct reports who cannot report to the new role. |
| 409 | 3033 | No eligible reporting manager exists for the new role. |
| 503 | 3027 | User management operation temporarily unavailable |
| 409 | 3026 | User management action cannot be performed |
| 503 | 3010 | User directory temporarily unavailable |

3022–3028 are approved DESIGN allocations; verify against the current repo registry before exposure. Existing3001 not-found,3017 precondition,3021 replay meanings stay central. Preserve exact existing global/Identity/Authorization wording; do not silently renumber collisions.

## 11\. Error JSON examples and Swagger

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

### HTTP 400 / 0001

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    "Request contains an invalid or unsupported field"
  ]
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

### HTTP 403 / 2009

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "2009",
  "message": "Recent MFA assurance required",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 404 / 3001

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "3001",
  "message": "User not found",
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

### HTTP 409 / 3023

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3023",
  "message": "User update is not permitted in the current state",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 3032

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3032",
  "message": "User has direct reports who cannot report to the new role.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "newPosition": "SALES_MANAGER",
      "directReportCount": 2,
      "reports": [
        { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31411", "position": "SALES_MANAGER" },
        { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31412", "position": "SALES_MANAGER" }
      ]
    }
  ]
}
```

### HTTP 409 / 3033

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3033",
  "message": "No eligible reporting manager exists for the new role.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [{ "newPosition": "SALES_MANAGER" }]
}
```

### HTTP 503 / 3027

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "3027",
  "message": "User management operation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Swagger appCode enum per status and one example per code/status.429 includes Retry-After. Central registry wording wins if an existing historical message differs.

### HTTP 409 / 3026

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3026",
  "message": "User management action cannot be performed",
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

## 12\. Models and owning services

Identity:users/contact/status/security; User Management:profiles/reporting/Department/user\_management\_actions; Authorization:primary assignment/delegation/survivor; CRM:ownership/target/history through owning ports. Reuse shared UOW,locks,clock,replay ledger and durable Audit. No foreign repository writes/loopback HTTP. See3.6.3.6,3.6.3.7,3.4.12.2.

## 13\. Audit, notifications and approvals

Register exact owning events before implementation:USER\_UPDATED for Identity contact transitions,existing USER\_BUSINESS\_PROFILE\_UPDATED/reporting events for User Management,Authorization's true assignment events,USER\_DEACTIVATED and USER\_DEACTIVATION\_COMPLETED for the actual deactivation and action summary. Source modules retain registered casing. Only safe field-name indicators,reason code,counts and actionId in generic Audit payloads; never raw names/phone/reasonNote. Typed actor/affected-user/resource/correlation fields and durable SQL outbox acceptance are mandatory. No duplicate event on no-op/replay. Reads have no business events; existing security-denial/step-up audit remains. No new email/template or Approval workflow is introduced.

## 14\. Limits, configuration, secrets and jobs

Reads reuse directory quotas120/IP60/user/window60 per route. Mutations use60/IP20/user/window60 per route from validated USER\_MANAGEMENT\_MUTATION\_RATE\_LIMIT\_\* config. Preview/options use read quotas despite fresh MFA. Deactivation counts owned bank rows+incomplete target rows+direct-report rewrites:default1000/hard10000 synchronous items. Above capacity409/3026 requires a separately reviewed controlled process, not partial commits. Shared SQL/UOW timeout applies; provider/lock/Audit unavailability503/3027. Receipt TTL24h/default,max168h. No new secret,preview signing key,background transfer job or notification.

## 15\. Frontend behaviour

Email/code/joining date disabled; Sales Department read-only. Retain first/middle/last names. Use configuration for reasons and target edit-options for roles/managers. Fetch assigned-tenants independently with section-level permission/loading/errors. Deactivation confirmation displays exact recipient/counts and reason;3025 requires a new preview,412 requires refreshed user state. No optimistic success before commit. No reactivation,self-profile photo,email change or generic status endpoint is added.

## 16\. Acceptance and release gates

- Real permission/actor matrix including Head peer-view but no peer edit,Manager own Executive,Executive self-view,non-Sales denial,multi-role authority and safe target disclosure.

- Immutable/unknown inputs,pair phone normalization,name bounds,target lifecycle,current no-op versus stale If-Match,ambiguous primary assignment and preservation of secondary roles.

- Role/parent simulation, every-level-at-once manager choices within the actor's reach (Super Admin never offered for a Manager or Executive), existing-report incompatibility, pending source-plan migration, cycle prevention and no portfolio movement on Edit.

- Preview/commit races:same counts with changed IDs,manager/account deactivation,new assignments,report changes,rule revocation; one compatible winner and complete rollback.

- Session/refresh/challenge invalidation,login blocked after deactivation,protected administrator survivor races,dates/completion credit preserved.

- Concurrent exact replay/body conflict,failed Audit/CRM rollback,one action row/event set per real success. Real SQL lock-order and actual CRM atomicity/provider tests before exposure.

- Swagger DTO/error appCode enums and one JSON per code/status; measure queries and transaction volume. Local validation,CI,migrations and providers are separate gates.

Core view/contact edit/configuration may proceed after prior foundations. Role/reporting edits require the published USER\_UPDATE Authorization adapter and hierarchy simulation. Assigned-tenants,preview andDeactivate remain unexposed until actual CRM ownership/target/transfer persistence and atomic adapters exist. No stop-gap model or fake zero/null workload. One migration owner; retained environments need forward migrations. Publication does not mark implementation built.

## Related lifecycle specifications and implementation boundaries

| Page | Purpose |
| --- | --- |
| 3.5.3.16. Get User Details API Specification [[3.5.3.16. Get User Details API Specification]] | GET /api/v1/users/{userId} |
| 3.5.3.17. Update User API Specification [[3.5.3.17. Update User API Specification]] | PATCH /api/v1/users/{userId} |
| 3.5.3.18. Preview User Deactivation API Specification [[3.5.3.18. Preview User Deactivation API Specification]] | GET /api/v1/users/{userId}/deactivation-preview |
| 3.5.3.19. Deactivate User API Specification [[3.5.3.19. Deactivate User API Specification]] | POST /api/v1/users/{userId}/deactivate |
| 3.5.3.20. List User Edit Options API Specification | GET /api/v1/users/{userId}/edit-options |
| 3.5.3.21. Get User Management Configuration API Specification [[3.5.3.21. Get User Management Configuration API Specification]] | GET /api/v1/users/configuration |
| 3.5.3.22. List User Assigned Tenants API Specification [[3.5.3.22. List User Assigned Tenants API Specification]] | GET /api/v1/users/{userId}/assigned-tenants |
| 3.6.3.6. User Management Actions [[3.6.3.6. User Management Actions]] | New SQL action history |
| 3.6.3.7. User Management Version and Deactivation Impact Read Model [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] | Logical version/impact model |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] | Future CRM transfer adapter contract |

3.5.3.0 §14 approved lifecycle decisions [[3.5.3.0. Create User and Department Contract Decisions]]; constants/errors/Audit [[3.3.4.1. User Management Code Constants]]; non-secret limits [[3.3.4.2. User Management Non-Secret Configuration]]; owning utilities and exact replay order [[3.4.4.2. User Management Module Utilities and Contracts]]; AuthorizationI2 USER_UPDATE extension [[3.5.2.I2. Validate Role Assignment Contract Specification]]. Implementation status per route: see the 3.5.0 API Implementation Status Index. The four core lifecycle/helper APIs, Deactivate User and Reactivate User are BUILT (Release 1 on feat/r1-user-management, PR #140 into dev, 2026-10-29; not yet deployed); Preview and Assigned Tenants remain NOT STARTED/unexposed.

Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.

A primary Sales-role edit uses a new trusted internal operationPurpose USER\_UPDATE, fixed to USER.UPDATE, with targetUserId required and one supported Sales-role/PLATFORM plan. It reuses current delegation/protected policy,simulates final hierarchy and revalidates in the caller SQL UOW. Authorization replaces only the unambiguous old primary assignment; preserves unrelated grants and old validity-window bounds; never converts a temporary grant to permanent. USER\_UPDATE is not an assignment source type: use existing ADMIN\_ASSIGNMENT provenance with the owning approved action reference. No free permission string,public purpose override or broad ASSIGNMENT.CREATE/REVOKE grants are added to Sales roles.

## 18 October 2026 — no-change option, target state and read errors

ROLE includes the current canonical Sales role as the no-change choice, subject to the existing target-entry authority and fresh MFA. Including it does not authorize regranting an inactive role or replacing an ambiguous assignment. Alternatives require active USER\_UPDATE delegation; deduplicate the current role, then apply search and paging normally.

Both option kinds require an ACTIVE target; non-ACTIVE returns 409/3023. Self/root returns 409/3026. Use read quotas; read-limiter/directory dependency unavailable is 503/3010, Authorization dependency failure is 503/2020. These are separate from mutation-service 503/3027. Retaining a current value is not a waiver of PATCH validation.

## 18 October 2026 — implementation evidence boundary

Reported implemented on local feat/user-lifecycle from feat/user-management at 2b16942. No push or pull request yet; GitHub Actions and deployed migrations have not run for this slice. This records the implementation session's report, not an independent repository review. Canonical implementation status is in 3.5.0.

## 18 October 2026 — final dependency-error clarification

Get User Details, Update User and List User Edit Options preserve a typed Authorization dependency failure as HTTP 503 / 2020, message Authorization operation temporarily unavailable, whether it occurs at entry, delegation, protected-role checks or response composition. Do not wrap this typed failure as 3010 or 3027. Business DENY/STEP\_UP results remain their documented 403 errors. Use 503/3010 for owning directory/read-model or distributed read-limiter unavailability, and 503/3027 for owning mutation/UOW/lock/Audit availability failures that are not a separately classified dependency error. Preserve the existing 503/1073 authentication-validation boundary. Unknown exceptions remain subject to the central 500/0000 policy.

Both 2020 and 3027 are valid table entries with different causes; the existence of a 3027 row does not authorize remapping every dependency failure. Verify typed propagation and rollback with meaningful tests on both Edit-side routes.
