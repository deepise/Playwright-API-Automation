---
pageId: "117047370"
title: "3.5.3.5. Create Department API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-11-02T03:31:53.516Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117047370/3.5.3.5.+Create+Department+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.5. Create Department API Specification

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. API name and purpose

Create Department — Require non-empty Idempotency-Key (1–100 characters from \[A-Za-z0-9.\_:-\], one header). Creation permits only code/name/description; status ACTIVE is server-set. Unique immutable code; no role mappings or user assignments are created.

## 2\. Interface and ownership

| Property | Contract |
| --- | --- |
| Owner | User Management |
| Interface / exposure | HTTP API / PUBLIC |
| Method / endpoint | POST /api/v1/users/departments |
| Consumer | Super Admin metadata administration |
| Release state | Approved design; NOT STARTED |

## 3\. Authentication, authorization and scope

Bearer-only current unrestricted principal; Identity guard validates account/session/device and credential generation. 401/1020 invalid; 403/1043 restricted; 503/1073 authentication dependency unavailable. No unconditional Origin requirement or cookie authentication. Current effective explicit PLATFORM SUPER\_ADMIN assignment plus PLATFORM USER\_MANAGEMENT.DEPARTMENT.CREATE. The owning Authorization policy establishes authority before missing-resource disclosure. Department does not inherit tenant scope.

## 4\. Step-up MFA and approvals

Fresh Identity MFA required for mutations, returning 403/2009 if missing. Pure reads require no new MFA challenge. No approval workflow is introduced for department management; future Approvals module does not permit returning a fictional pending approval success.

## 5\. Request headers

| Header | Requirement |
| --- | --- |
| Authorization | Bearer access token |
| x-correlation-id | Optional UUID; response traceId matches trusted correlation |
| Content-Type | application/json for body routes |
| Idempotency-Key | Required; missing428/3017, malformed400/0001; body mismatch409/3021. |

## 6\. Path, query and request DTO

```typescript
interface CreateDepartmentRequestDto {departmentCode:string;name:string;description?:string|null;}
```

Reject unknown/repeated scalar query keys, bodies on no-body routes, malformed UUIDs and implicit coercion. page≥1 default1, limit1–100 default20 where paged. Path IDs are selectors, not authority. Request body maximum32 KiB where applicable.

## 7\. Request JSON / invocation

```http
POST /api/v1/users/departments
```

```json
{
  "departmentCode": "RISK",
  "name": "Risk Management",
  "description": null
}
```

## 8\. Business validation and processing

Require non-empty Idempotency-Key (1–100 characters from \[A-Za-z0-9.\_:-\], one header). Creation permits only code/name/description; status ACTIVE is server-set. Unique immutable code; no role mappings or user assignments are created.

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

Create Department uses the shared durable replay ledger keyed by actor+operation+key and normalized request digest, retained24h. Recheck current authority before completed replay; return original safe status/body/ETag without duplicating records/audit; mismatch→3021. Unavailable ledger→3019, never retry as fresh create.

## 11\. Success response DTO

```typescript
interface DepartmentDto { departmentId:string; departmentCode:string; name:string; description:string|null; status:'ACTIVE'|'INACTIVE'; createdAt:string; updatedAt:string; rowVersion:string; }
interface DepartmentRoleMappingDto { mappingId:string; roleId:string; roleCode:string; roleName:string; isDefault:boolean; status:'ACTIVE'|'INACTIVE'; rowVersion:string; }
// Standard envelope: {httpStatus,message,traceId,data}; paged routes add top-level meta:{page,limit,total}. UUID IDs; UTC ISO dates; base64 rowVersion.
```

```typescript
interface PaginationMetaDto {page:number;limit:number;total:number;}
interface CreateDepartmentHttpResponseDto {
  httpStatus:201;
  message:string;traceId:string;
  data:DepartmentDto;
}
```

## 12\. Success JSON

```json
{
  "httpStatus": 201,
  "message": "Create Department completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
    "departmentCode": "RISK",
    "name": "Risk Management",
    "description": null,
    "status": "ACTIVE",
    "createdAt": "2026-10-17T12:00:00.000Z",
    "updatedAt": "2026-10-17T12:00:00.000Z",
    "rowVersion": "AAAAAAAAAAE="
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
| 409 | 3014 | Department code already exists |
| 428 | 3017 | Required User Management request precondition is missing |
| 503 | 3019 | Department management temporarily unavailable |
| 429 | 3020 | Department management rate limit exceeded |
| 409 | 3021 | Idempotency key reused for a different request |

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

### HTTP 409 / 3014

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3014",
  "message": "Department code already exists",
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

### HTTP 409 / 3021

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3021",
  "message": "Idempotency key reused for a different request",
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

## Idempotency format and replay assurance

Use exactly one Idempotency-Key header,1–100 characters from \[A-Za-z0-9.\_:-\], matching the existing shared mechanism. Missing428/3017; empty/malformed/repeated400/0001; same actor+operation+key with a different normalized body409/3021. Recheck current authority AND fresh MFA before replay. Successful receipts retain24h by default, bounded24–168h. Failed outcomes are not durable cached responses; same-key in-flight requests serialize, and retry cannot duplicate the Department or Audit.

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

This route does not gain a new refusal-producing path merely because the event is registered. Apply only existing typed protected-rule throw sites. Authorization-owned permission denials are not duplicated by users. Unknown Department 3013, code-taken 3014, stale version 3016, key conflict 3021, inactive-default validation and routine 0001 do not add business events. Authority-related 0001 follows the typed policy decision, never the code alone.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].
