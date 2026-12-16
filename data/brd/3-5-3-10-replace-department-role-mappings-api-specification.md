---
pageId: "117145647"
title: "3.5.3.10. Replace Department Role Mappings API Specification"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-11-02T03:30:35.112Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117145647/3.5.3.10.+Replace+Department+Role+Mappings+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.10. Replace Department Role Mappings API Specification

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. API name and purpose

Replace Department Role Mappings — Full replacement of this Department’s ACTIVE mapping set. mappings length 0–100; no duplicate roleId; strict booleans. Empty clears eligible non-Sales mappings. All references must be current active eligible roles; SUPER\_ADMIN refused. Reuse existing pair rows; omit→INACTIVE/default false. New default atomically clears the old default for that role (possibly another Department), advances both parent stamps and records each actual transition. Fixed SALES policy cannot change. Response activeMappings is bounded by mapping max; header ETag is the addressed Department stamp, not a child stamp.

## 2\. Interface and ownership

| Property | Contract |
| --- | --- |
| Owner | User Management |
| Interface / exposure | HTTP API / PUBLIC |
| Method / endpoint | PUT /api/v1/users/departments/{departmentId}/role-mappings |
| Consumer | Super Admin metadata administration |
| Release state | Approved design; NOT STARTED |

## 3\. Authentication, authorization and scope

Bearer-only current unrestricted principal; Identity guard validates account/session/device and credential generation. 401/1020 invalid; 403/1043 restricted; 503/1073 authentication dependency unavailable. No unconditional Origin requirement or cookie authentication. Current effective explicit PLATFORM SUPER\_ADMIN assignment plus PLATFORM USER\_MANAGEMENT.DEPARTMENT\_MAPPING.UPDATE. The owning Authorization policy establishes authority before missing-resource disclosure. Department does not inherit tenant scope.

## 4\. Step-up MFA and approvals

Fresh Identity MFA required for mutations, returning 403/2009 if missing. Pure reads require no new MFA challenge. No approval workflow is introduced for department management; future Approvals module does not permit returning a fictional pending approval success.

## 5\. Request headers

| Header | Requirement |
| --- | --- |
| Authorization | Bearer access token |
| x-correlation-id | Optional UUID; response traceId matches trusted correlation |
| Content-Type | application/json for body routes |
| If-Match | Required current strong quoted base64 parent Department rowVersion. Missing428/3017; weak/malformed/repeated400/0001; stale412/3016. |

## 6\. Path, query and request DTO

```typescript
interface DepartmentPathDto {departmentId:string;} // canonical UUID
```

```typescript
interface ReplaceDepartmentRoleMappingsRequestDto {mappings:Array<{roleId:string;isDefault:boolean}>;}
```

Reject unknown/repeated scalar query keys, bodies on no-body routes, malformed UUIDs and implicit coercion. page≥1 default1, limit1–100 default20 where paged. Path IDs are selectors, not authority. Request body maximum32 KiB where applicable.

## 7\. Request JSON / invocation

```http
PUT /api/v1/users/departments/{departmentId}/role-mappings
```

```json
{
  "mappings": [
    {
      "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31002",
      "isDefault": true
    }
  ]
}
```

## 8\. Business validation and processing

Full replacement of this Department’s ACTIVE mapping set. mappings length 0–100; no duplicate roleId; strict booleans. Empty clears eligible non-Sales mappings. All references must be current active eligible roles; SUPER\_ADMIN refused. Reuse existing pair rows; omit→INACTIVE/default false. New default atomically clears the old default for that role (possibly another Department), advances both parent stamps and records each actual transition. Fixed SALES policy cannot change. Response activeMappings is bounded by mapping max; header ETag is the addressed Department stamp, not a child stamp.

- Departments are a shared metadata catalogue owned by User Management. A department never grants permissions, tenant access or reporting authority. An authoritative role-to-department mapping controls permitted new selections.

- SALES\_HEAD, SALES\_MANAGER and SALES\_EXECUTIVE have fixed SALES placement, automatically selected and read-only. Their mapping to active SALES is invariant and cannot be removed, moved, made inactive or made non-default by catalogue management.

- Other roles can have multiple eligible departments and at most one active default. A multi-role bank user chooses one primary department from the union of departments permitted by the selected roles. Conflicting distinct Sales-position roles in one invitation remain refused.

- Existing assignments are retained after department/mapping deactivation; they are not silently moved. New invitations and activation require current eligibility. No automatic reparenting or grant changes occur.

- Super Admin catalogue administration requires a current effective explicit PLATFORM SUPER\_ADMIN assignment and the documented PLATFORM permission, checked through Authorization-owned policy; no role flag in the token is authority. Writes also require fresh Identity MFA.

- Tenant-specific employment and department membership is a separate future model. Do not put bank departments in a global Sales profile or add department\_id to Identity users. Bank invitations requiring unavailable Tenant Management still fail closed.

## 9\. Transaction and concurrency

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Read-only APIs perform no mutations, session renewal or business events. Mutation: revalidate authority/role metadata under owning policy; begin shared SQL UOW, acquire required catalogue gate in canonical order, resolve safe resource, verify If-Match where required, re-read current state and invariants, apply conditional writes, advance actual parent stamps, accept Audit and replay receipt, commit. No provider I/O or independent module commit.

## 10\. Idempotency and retry

No durable replay key on this route. For addressed mutations the current If-Match is always required: a stale tag returns3016 even if the requested state is already reached. An authorized exact no-op with current tag returns200 and no stamp/event change. A lost successful mutation response requires GET refresh before deliberate retry. GETs are passive.

## 11\. Success response DTO

```typescript
interface DepartmentDto { departmentId:string; departmentCode:string; name:string; description:string|null; status:'ACTIVE'|'INACTIVE'; createdAt:string; updatedAt:string; rowVersion:string; }
interface DepartmentRoleMappingDto { mappingId:string; roleId:string; roleCode:string; roleName:string; isDefault:boolean; status:'ACTIVE'|'INACTIVE'; rowVersion:string; }
// Standard envelope: {httpStatus,message,traceId,data}; paged routes add top-level meta:{page,limit,total}. UUID IDs; UTC ISO dates; base64 rowVersion.
```

```typescript
interface PaginationMetaDto {page:number;limit:number;total:number;}
interface DepartmentRoleMappingsResultDto {departmentId:string;rowVersion:string;activeMappings:DepartmentRoleMappingDto[];}
interface ReplaceDepartmentRoleMappingsHttpResponseDto {
  httpStatus:200;
  message:string;traceId:string;
  data:DepartmentRoleMappingsResultDto;
}
```

## 12\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Replace Department Role Mappings completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
    "rowVersion": "AAAAAAAAAAQ=",
    "activeMappings": [
      {
        "mappingId": "7ed1b478-f3d8-466f-9216-3e10eaa31002",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31002",
        "roleCode": "BANK_TECH_ADMIN",
        "roleName": "Bank Tech Admin",
        "isDefault": true,
        "status": "ACTIVE",
        "rowVersion": "AAAAAAAAAAM="
      }
    ]
  }
}
```

## 13\. Response headers

Cache-Control: no-store; x-correlation-id. ETag is the strong quoted base64 parent Department rowVersion; mapping listing is anchored by the parent aggregate token. No automatic/weak ETag. Retry-After on429; no secret/token headers.

## 14\. Public errors

```typescript
interface ApiErrorResponseDto {httpStatus:number;httpError:string;appCode:string;message:string;traceId:string;data:string[];}
// Swagger narrows appCode to each HTTP status' explicit enum listed on this route.
```

| HTTP | appCode | Canonical message |
| --- | --- | --- |
| 500 | 0000 | Unexpected system failure |
| 400 | 0001 | Validation failed |
| 401 | 1020 | Authenticated session is invalid or expired |
| 403 | 1043 | Password change required |
| 503 | 1073 | Authentication validation temporarily unavailable |
| 403 | 2008 | Operation not permitted |
| 503 | 2020 | Authorization operation temporarily unavailable |
| 413 | 0003 | Request payload too large |
| 403 | 2009 | Recent MFA assurance required |
| 404 | 3013 | Department not found |
| 422 | 3015 | Department is not eligible |
| 412 | 3016 | Department configuration changed; fetch current representation and retry |
| 428 | 3017 | Required User Management request precondition is missing |
| 409 | 3018 | Department policy prevents this change |
| 503 | 3019 | Department management temporarily unavailable |
| 429 | 3020 | Department management rate limit exceeded |

Shared guards may return listed authentication/Authorization failures. No raw SQL/provider error text. Codes3013–3021 require repository collision verification before exposure; definitions are canonical in 3.5.3.0. Create User and Department Contract Decisions [[3.5.3.0. Create User and Department Contract Decisions]]. Malformed JSON is400/0001. No600x provider error escapes this module.

## 15\. Error JSON examples and Swagger

Declare an appCode enum per status plus one example for every code/status below. Existing global wording, including0003, is resolved from the central error registry during generation; never create a competing global message.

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

### HTTP 413 / 0003

```json
{
  "httpStatus": 413,
  "httpError": "Request Entity Too Large",
  "appCode": "0003",
  "message": "Request payload too large",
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

### HTTP 404 / 3013

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "3013",
  "message": "Department not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 422 / 3015

```json
{
  "httpStatus": 422,
  "httpError": "Unprocessable Entity",
  "appCode": "3015",
  "message": "Department is not eligible",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 412 / 3016

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "3016",
  "message": "Department configuration changed; fetch current representation and retry",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 428 / 3017

```json
{
  "httpStatus": 428,
  "httpError": "Precondition Required",
  "appCode": "3017",
  "message": "Required User Management request precondition is missing",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 3018

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3018",
  "message": "Department policy prevents this change",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 3019

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "3019",
  "message": "Department management temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 429 / 3020

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "3020",
  "message": "Department management rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 16\. Audit and notification effects

Reads emit no Department lifecycle events. Actual writes publish the exact events on 3.3.4.1. User Management Code Constants [[3.3.4.1. User Management Code Constants]], with safe changes\[\], trusted actor/resource/correlation and source users, accepted atomically in SQL. No-op and completed replay publish nothing. Catalogue operations send no email or other notification.

## 17\. Entities, configuration and utilities

3.6.3.3. Departments [[3.6.3.3. Departments]], 3.6.3.4. Department Role Mappings [[3.6.3.4. Department Role Mappings]], 3.3.4.2. User Management Non-Secret Configuration [[3.3.4.2. User Management Non-Secret Configuration]], 3.4.4.2. User Management Module Utilities and Contracts [[3.4.4.2. User Management Module Utilities and Contracts]], 3.3.4.3. User Management Secret Configuration [[3.3.4.3. User Management Secret Configuration]]. Roles are read through Authorization-owned published metadata ports; never foreign repositories. Existing durable idempotency/rate-limit infrastructure is reused.

## 18\. Security and frontend behaviour

HTTPS, no-store, strict selectors, no PII in logs; redact request data according to existing policy. FE cannot authorize with Department or role IDs. Show actionable refresh on3016, re-fetch options on3015/3018, respectRetry-After; avoid optimistic invitation success before server acceptance. Inactive records may display on existing users without being selectable.

## 19\. Tests and implementation gates

- Authorized success and every listed error status/code, malformed JSON, unknown/repeated params, body size and strict enums.

- All actor combinations including Executive no-invite, Super Admin not assignable, tenant-bound HR, denied catalogue administration.

- Default union/deduplication, fixed Sales invariants, inactive role/department/mapping, stale selectors and transaction rollback.

- Strong ETag parent/child distinction; no automatic weak tag; stale retry vs no-op. Real SQL concurrent create/default/mapping/invitation races.

- Fresh seed rerun preserving operator data, real Audit validator, no duplicate event/replay. New capabilities stay NOT STARTED until implementation evidence; local/CI/deployed results separately reported.

## Resolved mapping policy, parent concurrency and Audit

Unknown/inactive/SUPER\_ADMIN target roles400/0001. Omission/non-default fixed Sales mappings, a Sales role elsewhere, or defaulting onto an INACTIVE department409/3018. Non-Sales eligible roles may map to SALES. PUT on another INACTIVE department is permitted, without defaults. An inactive department's stored default is not eligible and does not silently revive or move users.

One strong Department ETag covers metadata and mappings. Actual changes advance addressed and any affected old-default parent rowVersion/updatedAt in the same transaction. PATCH invalidates a previously fetched PUT tag412/3016. Current exact no-op updates no stamp and emits no event.

For an actual full replacement publish one DEPARTMENT\_ROLE\_MAPPING\_UPDATED for the addressed department and one DEPARTMENT\_ROLE\_DEFAULT\_CHANGED per changed role with previous/new department IDs. No additional pair-level lifecycle events for this same bulk operation. Replays/no-ops publish nothing. All events must pass registered Audit mapping and commit with writes.

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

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

This route records FIXED\_SALES\_ROLE\_MAPPING\_PROTECTED for a fixed Sales role mapped outside Sales/as non-default, or an active fixed Sales role omitted from Sales mappings. Authorization-owned permission denials are not duplicated by users. Unknown Department 3013, code-taken 3014, stale version 3016, key conflict 3021, inactive-default validation and routine 0001 do not add business events. Authority-related 0001 follows the typed policy decision, never the code alone.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].
