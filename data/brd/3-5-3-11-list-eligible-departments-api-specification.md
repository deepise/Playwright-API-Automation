---
pageId: "117276704"
title: "3.5.3.11. List Eligible Departments API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-11-02T03:30:47.622Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117276704/3.5.3.11.+List+Eligible+Departments+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.11. List Eligible Departments API Specification

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. API name and purpose

List Eligible Departments — Minimal invitation-form selector, no catalogue-read permission. Ask Authorization to validate the entire target role plan/delegation first. SUPER\_ADMIN excluded. Actor matrix and tenant-specific authority apply. Without tenant context return only safe internal-role choices; bank-role requests require tenantId and authoritative tenant resolution, otherwise400/0001 for missing tenantId or503/3010 when the required tenant resolver is unavailable. An Authorization dependency outage remains503/2020. No mock hierarchy. Sales roles fix SALES. Others union eligible mapped departments; one unambiguous default or null. Total is over all candidates before paging; default/fixed IDs can be outside the requested page. Read-only discovery creates no step-up challenge and never waives assurance at Send.

## 2\. Interface and ownership

| Property | Contract |
| --- | --- |
| Owner | User Management |
| Interface / exposure | HTTP API / PUBLIC |
| Method / endpoint | GET /api/v1/users/eligible-departments |
| Consumer | Authenticated invitation form |
| Release state | Approved design; NOT STARTED |

## 3\. Authentication, authorization and scope

Bearer-only current unrestricted principal; Identity guard validates account/session/device and credential generation. 401/1020 invalid; 403/1043 restricted; 503/1073 authentication dependency unavailable. No unconditional Origin requirement or cookie authentication. USER.INVITE plus current target-role delegation/scope/hierarchy. No privilege inferred from a role name or Department mapping. Sales Executive never has this invitation capability.

## 4\. Step-up MFA and approvals

Fresh Identity MFA required for mutations, returning 403/2009 if missing. Pure reads require no new MFA challenge. No approval workflow is introduced for department management; future Approvals module does not permit returning a fictional pending approval success.

## 5\. Request headers

| Header | Requirement |
| --- | --- |
| Authorization | Bearer access token |
| x-correlation-id | Optional UUID; response traceId matches trusted correlation |
| Content-Type | application/json for body routes |

## 6\. Path, query and request DTO

```typescript
interface EligibleDepartmentsQueryDto {roleIds:string;tenantId?:string;page?:number;limit?:number;}
// roleIds: one comma-separated scalar of 1–20 canonical UUIDs; reject duplicates.
```

Reject unknown/repeated scalar query keys, bodies on no-body routes, malformed UUIDs and implicit coercion. page≥1 default1, limit1–100 default20 where paged. Path IDs are selectors, not authority. Request body maximum32 KiB where applicable.

## 7\. Request JSON / invocation

```http
GET /api/v1/users/eligible-departments?roleIds=7ed1b478-f3d8-466f-9216-3e10eaa31002
```

Request JSON: not applicable; no body accepted.

## 8\. Business validation and processing

Minimal invitation-form selector, no catalogue-read permission. Ask Authorization to validate the entire target role plan/delegation first. SUPER\_ADMIN excluded. Actor matrix and tenant-specific authority apply. Without tenant context return only safe internal-role choices; bank-role requests require tenantId and authoritative tenant resolution, otherwise400/0001 for missing tenantId or503/3010 when the required tenant resolver is unavailable. An Authorization dependency outage remains503/2020. No mock hierarchy. Sales roles fix SALES. Others union eligible mapped departments; one unambiguous default or null. Total is over all candidates before paging; default/fixed IDs can be outside the requested page. Read-only discovery creates no step-up challenge and never waives assurance at Send.

- Departments are a shared metadata catalogue owned by User Management. A department never grants permissions, tenant access or reporting authority. An authoritative role-to-department mapping controls permitted new selections.

- SALES\_HEAD, SALES\_MANAGER and SALES\_EXECUTIVE have fixed SALES placement, automatically selected and read-only. Their mapping to active SALES is invariant and cannot be removed, moved, made inactive or made non-default by catalogue management.

- Other roles can have multiple eligible departments and at most one active default. A multi-role bank user chooses one primary department from the union of departments permitted by the selected roles. Conflicting distinct Sales-position roles in one invitation remain refused.

- Existing assignments are retained after department/mapping deactivation; they are not silently moved. New invitations and activation require current eligibility. No automatic reparenting or grant changes occur.

- Super Admin catalogue administration requires a current effective explicit PLATFORM SUPER\_ADMIN assignment and the documented PLATFORM permission, checked through Authorization-owned policy; no role flag in the token is authority. Writes also require fresh Identity MFA.

- Tenant-specific employment and department membership is a separate future model. Do not put bank departments in a global Sales profile or add department\_id to Identity users. Bank invitations requiring unavailable Tenant Management still fail closed.

## 9\. Transaction and concurrency

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Read-only APIs perform no mutations, session renewal or business events. Filter eligibility/visibility before totals and paging; metadata returned is advisory.

## 10\. Idempotency and retry

No durable replay key on this route. For addressed mutations the current If-Match is always required: a stale tag returns3016 even if the requested state is already reached. An authorized exact no-op with current tag returns200 and no stamp/event change. A lost successful mutation response requires GET refresh before deliberate retry. GETs are passive.

## 11\. Success response DTO

```typescript
interface EligibleDepartmentDto {departmentId:string;departmentCode:string;name:string;applicableRoleIds:string[];}
interface EligibleDepartmentsDataDto {items:EligibleDepartmentDto[];fixedDepartmentId:string|null;defaultDepartmentId:string|null;selectionMode:'FIXED'|'SELECTABLE';}
// meta.total is the authorized union count before paging. Fixed/default IDs remain global selectors, not permission.
// Standard envelope: {httpStatus,message,traceId,data}; paged routes add top-level meta:{page,limit,total}. UUID IDs; UTC ISO dates; base64 rowVersion.
```

```typescript
interface PaginationMetaDto {page:number;limit:number;total:number;}
interface ListEligibleDepartmentsHttpResponseDto {
  httpStatus:200;
  message:string;traceId:string;
  data:EligibleDepartmentsDataDto;
  meta:PaginationMetaDto;
}
```

## 12\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "List Eligible Departments completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "items": [
      {
        "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
        "departmentCode": "SALES",
        "name": "Sales",
        "applicableRoleIds": [
          "7ed1b478-f3d8-466f-9216-3e10eaa31002"
        ]
      }
    ],
    "fixedDepartmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
    "defaultDepartmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
    "selectionMode": "FIXED"
  },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1
  }
}
```

## 13\. Response headers

Cache-Control: no-store; x-correlation-id. No ETag. No automatic/weak ETag. Retry-After on429; no secret/token headers.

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
| 503 | 3010 | User directory temporarily unavailable |
| 429 | 3011 | User directory rate limit exceeded |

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

## Final selector outcomes and rate-limit ownership

Directory quota policy applies per route:429/3011 with Retry-After. Own database/Department resolver or unavailable tenant resolver503/3010; Authorization outage503/2020; Identity validation outage503/1073. Do not collapse independent dependency meanings or return empty options on failure.

Malformed role UUIDs, duplicates, more than one Sales position, or Sales mixed with non-Sales roles400/0001. Syntactically valid SUPER\_ADMIN/unknown/inactive/unassignable roles403/2008 without existence disclosure. Bank plan missing tenantId400/0001; resolved bank employment unavailable503/3010. Definitive ineligible explicit Department selection belongs to Send422/3015; this read only discovers current eligible candidates.

Retain page/limit and top-level meta in this contract; no unbounded dropdown. Fixed/default IDs are computed over all authorized candidates before paging. Frontend can fetch the page containing a selected candidate or continue paging. When no active eligible default exists, require explicit selection; never choose an arbitrary candidate.
