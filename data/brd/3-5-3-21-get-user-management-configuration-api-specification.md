---
pageId: "117309563"
title: "3.5.3.21. Get User Management Configuration API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-29T01:09:39.492Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117309563/3.5.3.21.+Get+User+Management+Configuration+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.21. Get User Management Configuration API Specification

**Table of Contents**

> **Info**
>
> Release 1, PO-approved 2026-10-28

> **Info**
>
> Approved user-lifecycle design on 2026-10-18

## 1\. API purpose and interface

| Property | Contract |
| --- | --- |
| API | 3.5.3.21 Get User Management Configuration |
| Method / endpoint | GET /api/v1/users/configuration |
| Owner / consumer | User Management / authenticated frontend |
| Exposure / release | PUBLIC HTTP/REST; BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |

Safe metadata for reason dropdowns,immutable fields and UI limits.

## 2\. Authentication and authorization

USER.READ+eligible Sales/root directory policy; no fresh MFA. Metadata grants no management authority.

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
interface UserManagementConfigurationQueryDto {} // No query/body.
```

Strict canonical UUIDs,exact enums,unknown/repeated scalar/body fields400/0001. Paged helpers:page1–10000,limit1–100/default20 using validated config; optional search1–100 where specified. Static /configuration registers before /:userId. Entry permission precedes target disclosure. Missing/foreign target share404/3001 after allowed entry.

## 5\. Request JSON and HTTP example

```http
GET /api/v1/users/configuration
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON:not applicable; no body.

## 6\. Business rules and processing

Closed allowlist,never raw environment/secret values. Return actual startup-validated limits. General editable fields are not an authorization promise for every target/lifecycle state. No new Identity password/invitation configuration endpoint. Target options/mutations independently enforce current policy.

## 7\. Concurrency and transactions

Read current authorized data and filter before count/paging. No NOLOCK/READ UNCOMMITTED; no new SNAPSHOT prerequisite. Source failures never become empty success.

## 8\. Success DTO

```typescript
interface UserManagementConfigurationDto {
 deactivationReasons:Array<{code:string;labelKey:string;requiresNote:boolean}>;
 readOnlyFields:string[];editableFields:string[];
 limits:{reasonNoteMaxLength:number;bodyMaxBytes:number;defaultPageSize:number;maxPageSize:number};
 features:{approvalsRequired:false;profilePhotoUploadAvailable:false};
}
// Full envelope:{httpStatus:200,message:string,traceId:string,data:<endpoint DTO>}.
```

## 9\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Get User Management Configuration completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "deactivationReasons": [
      {
        "code": "LEFT_ORGANISATION",
        "labelKey": "userManagement.deactivationReason.leftOrganisation",
        "requiresNote": false
      },
      {
        "code": "ROLE_NO_LONGER_REQUIRED",
        "labelKey": "userManagement.deactivationReason.roleNoLongerRequired",
        "requiresNote": false
      },
      {
        "code": "DUPLICATE_ACCOUNT",
        "labelKey": "userManagement.deactivationReason.duplicateAccount",
        "requiresNote": false
      },
      {
        "code": "SECURITY_POLICY",
        "labelKey": "userManagement.deactivationReason.securityPolicy",
        "requiresNote": false
      },
      {
        "code": "OTHER",
        "labelKey": "userManagement.deactivationReason.other",
        "requiresNote": true
      }
    ],
    "readOnlyFields": [
      "employeeCode",
      "email",
      "joinedAt",
      "dateOfJoining",
      "departmentId",
      "status",
      "directoryStatus",
      "avatar"
    ],
    "editableFields": [
      "firstName",
      "middleName",
      "lastName",
      "countryCode",
      "mobileNumber",
      "primaryRoleId",
      "reportingManagerUserId"
    ],
    "limits": {
      "reasonNoteMaxLength": 500,
      "bodyMaxBytes": 32768,
      "defaultPageSize": 20,
      "maxPageSize": 100
    },
    "features": {
      "approvalsRequired": false,
      "profilePhotoUploadAvailable": false
    }
  }
}
```

### Release 1 amendment: lifecycleReasons

ADD `lifecycleReasons` to the response. It is additive; the fields above are not changed by this amendment. Clients display the label and send the code. The same codes are accepted by Deactivate User (3.5.3.19 [[3.5.3.19. Deactivate User API Specification]]) and Reactivate User (3.5.3.23).

```typescript
lifecycleReasons: {
  deactivation: Array<{ code: string; label: string }>;
  reactivation: Array<{ code: string; label: string }>;
}
```

| Operation | Code | Label |
| --- | --- | --- |
| Deactivate | `LEFT_ORGANISATION` | Left the organisation |
| Deactivate | `ROLE_NO_LONGER_REQUIRED` | Role no longer required |
| Deactivate | `DUPLICATE_ACCOUNT` | Duplicate account |
| Deactivate | `SECURITY_POLICY` | Security policy |
| Deactivate | `OTHER` | Other |
| Reactivate | `RETURNED_TO_ORGANISATION` | Returned to the organisation |
| Reactivate | `DEACTIVATED_IN_ERROR` | Deactivated in error |
| Reactivate | `OTHER` | Other |

**Reason note.** `reasonNote` is 1–500 characters after trimming and is required when the code is `OTHER`. It is stored only on the `user_management_actions` row, is never written to Audit `metadata` or `changes`, and is never logged.

```json
"lifecycleReasons": {
  "deactivation": [
    { "code": "LEFT_ORGANISATION", "label": "Left the organisation" },
    { "code": "ROLE_NO_LONGER_REQUIRED", "label": "Role no longer required" },
    { "code": "DUPLICATE_ACCOUNT", "label": "Duplicate account" },
    { "code": "SECURITY_POLICY", "label": "Security policy" },
    { "code": "OTHER", "label": "Other" }
  ],
  "reactivation": [
    { "code": "RETURNED_TO_ORGANISATION", "label": "Returned to the organisation" },
    { "code": "DEACTIVATED_IN_ERROR", "label": "Deactivated in error" },
    { "code": "OTHER", "label": "Other" }
  ]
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
| 503 | 3010 | User directory temporarily unavailable |
| 429 | 3011 | User directory rate limit exceeded |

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

Swagger appCode enum per status and one example per code/status.429 includes Retry-After. Central registry wording wins if an existing historical message differs.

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

- Role/parent simulation,preferred/fallback manager rules,existing-report incompatibility,pending source-plan migration,cycle prevention and no portfolio movement on Edit.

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
| 3.5.3.20. List User Edit Options API Specification [[3.5.3.20. List User Edit Options API Specification]] | GET /api/v1/users/{userId}/edit-options |
| 3.5.3.21. Get User Management Configuration API Specification | GET /api/v1/users/configuration |
| 3.5.3.22. List User Assigned Tenants API Specification [[3.5.3.22. List User Assigned Tenants API Specification]] | GET /api/v1/users/{userId}/assigned-tenants |
| 3.6.3.6. User Management Actions [[3.6.3.6. User Management Actions]] | New SQL action history |
| 3.6.3.7. User Management Version and Deactivation Impact Read Model [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] | Logical version/impact model |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] | Future CRM transfer adapter contract |

3.5.3.0 §14 approved lifecycle decisions [[3.5.3.0. Create User and Department Contract Decisions]]; constants/errors/Audit [[3.3.4.1. User Management Code Constants]]; non-secret limits [[3.3.4.2. User Management Non-Secret Configuration]]; owning utilities and exact replay order [[3.4.4.2. User Management Module Utilities and Contracts]]; AuthorizationI2 USER_UPDATE extension [[3.5.2.I2. Validate Role Assignment Contract Specification]]. Implementation status per route: see the 3.5.0 API Implementation Status Index. The four core lifecycle/helper APIs, Deactivate User and Reactivate User are BUILT (Release 1 on feat/r1-user-management, PR #140 into dev, 2026-10-29; not yet deployed); Preview and Assigned Tenants remain NOT STARTED/unexposed.

## 18 October 2026 — implementation evidence boundary

Reported implemented on local feat/user-lifecycle from feat/user-management at 2b16942. No push or pull request yet; GitHub Actions and deployed migrations have not run for this slice. This records the implementation session's report, not an independent repository review. Canonical implementation status is in 3.5.0.
