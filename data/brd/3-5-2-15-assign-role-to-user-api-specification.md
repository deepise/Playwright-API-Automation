---
pageId: "105840871"
title: "3.5.2.15. Assign Role to User API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-11-01T12:29:07.130Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105840871/3.5.2.15.+Assign+Role+to+User+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.15. Assign Role to User API Specification

**Table of Contents**

> **Info**
>
> **Reviewed contract for this release — reconciliation approved on 15 October 2026.** This page specifies required behavior; publication does not establish implementation or test completion. The release reconciliation recorded in 3.5.2.0 governs this page. Publication records the design; implementation and CI verification remain separate.

noted9117726c149panel\_c1

**Amendment 2026-11-01 (Built in Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A17, ADR-0066). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Section 13 (tenant hierarchy): the adapter stays unavailable.** `TENANT_HIERARCHY_PORT` remains bound to `UnavailableTenantHierarchyAdapter`, which answers `UNAVAILABLE` for every position; tenant, region and branch positions elsewhere still answer `503/2020`, and assigning a bank role through the generic role-assignment APIs is unchanged.

- **Bypassed only for the controlled invite path (built).** The in-process invitation port `INVITATION_ASSIGNMENT_PORT` gains a narrow `controlled` option on `validate` and `plan`: `controlled: { purpose: 'BANK_FIRST_USER', tenantId }` (`INVITATION_CONTROLLED_PURPOSE`, decided by `ControlledInvitationPolicy`). For exactly the role `BANK_HR_HEAD` (an `ACTIVE` role) at exactly one `TENANT` scope on exactly that tenant with no validity window, it (i) replaces the `USER.INVITE` delegation check by a re-confirmation of the actor's authority as `SALES_CRM.CLIENT.INVITE_HR_ADMIN` through an eligible grant (a `USER.INVITE` grant never counts) with step-up MFA checked last (the actor's authority to invite is Sales CRM's rule), and (ii) replaces the hierarchy confirmation by a status check through `TENANT_OPERATIONAL_STATUS_PORT` (3.5.4.I2 [[3.5.4.I2. Tenant Operational Status Contract Specification]]): the tenant must be `ACTIVE` at plan time; the target user must be `INVITED` or `REGISTERED`. `PROSPECT`, `INACTIVE`, unknown or unreadable still refuse (`1056` / the typed outcomes). Without the option nothing changes: the generic plan of the same role stays `UNAVAILABLE`. Region and branch positions, every other external role and the generic Send User Invitation stay `503`.

- Caller: `BANK_FIRST_USER_PORT.invite` (3.5.1.I4 [[3.5.1.I4. Bank First User Contract Specification]]), in the caller's unit of work, with the lock order invitee email (1), user gate (2), tenant lifecycle (2a), role locks (7), assignment lock (8). The HTTP behaviour of this API is unchanged.

**Amendment 2026-11-01 (Built in Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A17, ADR-0066). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Section 13 (tenant hierarchy): the adapter stays unavailable.** `TENANT_HIERARCHY_PORT` remains bound to `UnavailableTenantHierarchyAdapter`, which answers `UNAVAILABLE` for every position; tenant, region and branch positions elsewhere still answer `503/2020`, and assigning a bank role through the generic role-assignment APIs is unchanged.

- **Bypassed only for the controlled invite path (built).** The in-process invitation port `INVITATION_ASSIGNMENT_PORT` gains a narrow `controlled` option on `validate` and `plan`: `controlled: { purpose: 'BANK_FIRST_USER', tenantId }` (`INVITATION_CONTROLLED_PURPOSE`, decided by `ControlledInvitationPolicy`). For exactly the role `BANK_HR_HEAD` (an `ACTIVE` role) at exactly one `TENANT` scope on exactly that tenant with no validity window, it (i) replaces the `USER.INVITE` delegation check by a re-confirmation of the actor's authority as `SALES_CRM.CLIENT.INVITE_HR_ADMIN` through an eligible grant (a `USER.INVITE` grant never counts) with step-up MFA checked last (the actor's authority to invite is Sales CRM's rule), and (ii) replaces the hierarchy confirmation by a status check through `TENANT_OPERATIONAL_STATUS_PORT` ([3.5.4.I2](/wiki/spaces/IB/pages/138477578/3.5.4.I2.+Tenant+Operational+Status+Contract+Specification)): the tenant must be `ACTIVE` at plan time; the target user must be `INVITED` or `REGISTERED`. `PROSPECT`, `INACTIVE`, unknown or unreadable still refuse (`1056` / the typed outcomes). Without the option nothing changes: the generic plan of the same role stays `UNAVAILABLE`. Region and branch positions, every other external role and the generic Send User Invitation stay `503`.

- Caller: `BANK_FIRST_USER_PORT.invite` ([3.5.1.I4](/wiki/spaces/IB/pages/137560304/3.5.1.I4.+Bank+First+User+Contract+Specification)), in the caller's unit of work, with the lock order invitee email (1), user gate (2), tenant lifecycle (2a), role locks (7), assignment lock (8). The HTTP behaviour of this API is unchanged.

Read with 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
type AssignmentScopeInput =
  | { scopeType: 'PLATFORM' | 'SELF'; tenantId?: never; regionId?: never; branchId?: never }
  | { scopeType: 'TENANT'; tenantId: string; regionId?: never; branchId?: never }
  | { scopeType: 'REGION'; tenantId: string; regionId: string; branchId?: never }
  | { scopeType: 'BRANCH'; tenantId: string; regionId: string; branchId: string };

interface AssignRoleToUserRequestDto {
  roleId: string; scopes: AssignmentScopeInput[]; validFrom?: string | null; validUntil?: string | null; sourceType?: 'ADMIN_ASSIGNMENT' | 'TEMPORARY_DELEGATION';
}
```

Only these body fields are accepted. UUIDs, bounds, enum values, date ordering and required-property rules are validated as specified below; unknown properties are rejected. Optional means omitted, and null is accepted only where explicitly typed.

### Request JSON

```json
{
  "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
  "scopes": [
    {
      "scopeType": "TENANT",
      "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
    }
  ],
  "sourceType": "ADMIN_ASSIGNMENT"
}
```

### Response DTO

```typescript
interface ScopeDto {
  scopeId: string; assignmentId: string; scopeType: 'PLATFORM' | 'TENANT' | 'REGION' | 'BRANCH' | 'SELF';
  tenantId: string | null; regionId: string | null; branchId: string | null;
  status: 'ACTIVE' | 'REVOKED'; assignedAt: string; revokedAt: string | null;
  revokeReason: string | null; rowVersion: string;
}

interface AssignmentDto {
  assignmentId: string; userId: string; roleId: string;
  status: 'PENDING' | 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  validFrom: string | null; validUntil: string | null;
  sourceType: 'INVITATION' | 'ADMIN_ASSIGNMENT' | 'TEMPORARY_DELEGATION' | 'SYSTEM_BOOTSTRAP';
  sourceId: string | null; assignedAt: string; activatedAt: string | null;
  revokedAt: string | null; revokeReason: string | null; rowVersion: string;
}
interface AssignmentCreationDto { assignment: AssignmentDto; scopes: ScopeDto[]; }

interface AssignRoleToUserHttpResponseDto {
  httpStatus: 201;
  message: string;
  traceId: string;
  data: AssignmentCreationDto;
}
```

### Response JSON

```json
{
  "httpStatus": 201,
  "message": "Assign Role to User completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "assignment": {
      "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
      "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
      "status": "ACTIVE",
      "validFrom": null,
      "validUntil": null,
      "sourceType": "ADMIN_ASSIGNMENT",
      "sourceId": null,
      "assignedAt": "2026-10-10T15:30:00.000Z",
      "activatedAt": "2026-10-10T15:30:00.000Z",
      "revokedAt": null,
      "revokeReason": null,
      "rowVersion": "AAAAAAAAAAE="
    },
    "scopes": [
      {
        "scopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
        "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "scopeType": "TENANT",
        "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407",
        "regionId": null,
        "branchId": null,
        "status": "ACTIVE",
        "assignedAt": "2026-10-10T15:30:00.000Z",
        "revokedAt": null,
        "revokeReason": null,
        "rowVersion": "AAAAAAAAAAE="
      }
    ]
  }
}
```

### Error response DTO

```typescript
interface ApiErrorResponseDto {
  httpStatus: number; // must match the actual HTTP status
  httpError: string; // standard status name, e.g. 'Bad Request'
  appCode: string; // four digits; preserve leading zeroes
  message: string; // safe developer-facing message, not an internal failure reason
  traceId: string; // same value as x-correlation-id
  data: string[]; // validation messages for 0001; [] for other failures
}
// Errors omit success data, tokens, policy witnesses and pagination metadata.
// Retry-After is an HTTP response header, not a JSON property.
```

### Error JSON examples

Use the reviewed error mappings in 3.5.2.0, including the 2025 precondition extension and endpoint-specific 2026 allocation where documented. Repository registration and tests must match this contract.

HTTP 500 / 0000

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

HTTP 400 / 0001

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

HTTP 413 / 0003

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

HTTP 401 / 1020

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

HTTP 403 / 1043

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

HTTP 503 / 1073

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

HTTP 404 / 2002

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "2002",
  "message": "Role not found / unavailable to caller",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 403 / 2008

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

HTTP 403 / 2009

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

HTTP 422 / 2016

```json
{
  "httpStatus": 422,
  "httpError": "Unprocessable Entity",
  "appCode": "2016",
  "message": "Requested scope or validity window is not eligible.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 409 / 2017

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "2017",
  "message": "Equivalent overlapping role assignment already exists.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 409 / 2019

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "2019",
  "message": "Protected-role safeguard prevents this change.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 2020

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "2020",
  "message": "Authorization temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 2021

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "2021",
  "message": "Rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 409 / 2022

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "2022",
  "message": "Requested Authorization feature is disabled.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 409 / 2023

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "2023",
  "message": "Idempotency key reused for a different request.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

## 1\. API / Contract Name

Assign Role to User

## 2\. Purpose

Create one permanent or temporary assignment with its scopes atomically; invite-originated assignments use the same application capability with trusted source context.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API + application service |
| API exposure | BOTH — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | POST /api/v1/authorization/users/{userId}/role-assignments |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.ASSIGNMENT.CREATE |
| Scope | Scoped administration: resolve target assignment scope and target-user context from authoritative ports. Required administrative permission must cover every affected scope. SELF covers only the actor and does not grant administration of another user. PLATFORM is explicit, never inferred from NULL. |

Every required permission must itself have eligible scope coverage. Composite permissions are AND, not OR. Normal application logic never authorizes from a role name.

## 6\. Delegation and protected-role policy

Require an ACTIVE assigner-role→target-role rule and an eligible actor-role assignment witness for every requested scope. Preserve provenance; ANY\_SCOPE does not waive operation permission, hierarchy or protected policy.

## 7\. Step-up MFA and approval

Evaluate permission/scope/policy first, then require current Identity assurance when permissions.requires\_step\_up\_mfa is true. isSensitive alone does not imply MFA. Identity owns proof and freshness; no OTP/proof flag is accepted in this DTO. Approval cannot be fabricated by this service: a required but incomplete prerequisite blocks execution with non-ALLOW/2010. No business mutation or 202 acceptance is invented without an actual approved workflow.

## 8\. Request and response headers

| Header | Behavior |
| --- | --- |
| Authorization | Bearer access token required. |
| x-correlation-id | Optional valid UUID; response traceId and x-correlation-id use trusted request context. |
| Cache-Control | Response no-store; no shared intermediary cache of administrative data or capabilities. |
| Content-Type | application/json when this endpoint has a DTO body; no body for bodyless commands. |
| If-Match | No pre-existing resource for this creation. |
| Idempotency-Key | Required on creation POST; 1–100 characters from \[A-Za-z0-9.\_:-\]. |

Bearer-only Authorization routes do not acquire an unconditional Origin requirement. Retain configured CORS, trusted proxy handling and the approved shared CSRF policy; these endpoints issue or clear no refresh cookie. Mutation responses expose ETag of the addressed resource, except role-permission writes return the parent-role ETag and scope addition returns the parent-assignment ETag.

Missing required `Idempotency-Key` returns 428/2025. A present but malformed, empty or repeated header returns 400/0001. This is an explicit extension of the shared precondition code.

## 9\. Path parameters

| Name | Validation |
| --- | --- |
| userId | UUID, strict scalar; malformed value is 400/0001. |

## 10\. Query parameters and pagination

None; reject every query parameter.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

| Field | Required | Validation / meaning |
| --- | --- | --- |
| roleId | required | UUID of an ACTIVE role. |
| scopes | required | Array of 1–20 distinct discriminated AssignmentScopeInput values; all scopes must pass delegation, hierarchy and category policy. |
| validFrom / validUntil | optional | UTC ISO-8601 timestamps or null. Start inclusive, end exclusive. If both supplied, validUntil must be later; new validUntil must be future. |
| sourceType | optional, HTTP | ADMIN\_ASSIGNMENT (default) or TEMPORARY\_DELEGATION; the latter requires validUntil. HTTP cannot supply INVITATION, SYSTEM\_BOOTSTRAP or sourceId. |

```typescript
type AssignmentScopeInput =
  | { scopeType: 'PLATFORM' | 'SELF'; tenantId?: never; regionId?: never; branchId?: never }
  | { scopeType: 'TENANT'; tenantId: string; regionId?: never; branchId?: never }
  | { scopeType: 'REGION'; tenantId: string; regionId: string; branchId?: never }
  | { scopeType: 'BRANCH'; tenantId: string; regionId: string; branchId: string };
interface ScopeDto {
  scopeId: string; assignmentId: string; scopeType: 'PLATFORM' | 'TENANT' | 'REGION' | 'BRANCH' | 'SELF';
  tenantId: string | null; regionId: string | null; branchId: string | null;
  status: 'ACTIVE' | 'REVOKED'; assignedAt: string; revokedAt: string | null;
  revokeReason: string | null; rowVersion: string;
}
```

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

For protected SUPER\_ADMIN, require explicit PLATFORM scope and validUntil=null under the initial protected-role policy. Do not allow temporary delegation of the last permanent administration path. Future-dated grants do not count as currently viable paths.

- Validate via I2 using ASSIGNMENT.CREATE for HTTP, or the specifically authorized workflow permission such as USER.INVITE for the Identity invitation port. Source/caller purpose is trusted application context, never a client-chosen permission.

- Permission, active assigner-role rule and requested scope relationship are separate gates. Preserve actor assignment provenance; do not combine an unrelated role’s broad scope with another role’s delegation rule.

- Create ACTIVE if user is ACTIVE and every workflow prerequisite is satisfied; future validFrom alone can remain ACTIVE but contributes nothing until that time. Invitation-originated or approval-dependent assignments remain PENDING.

- Reject EXTERNAL role PLATFORM/SELF scopes in initial policy: EXTERNAL roles require tenant-bearing TENANT/REGION/BRANCH scope. INTERNAL roles may have explicit platform or organizational/self scopes according to policy; category never grants scope automatically.

- Prevent equivalent overlapping user/role/scope assignments under a per-user/role concurrency gate. Distinct scopes or non-overlapping periods are valid; do not add UNIQUE(user\_id,role\_id).

- Internal INVITATION sourceId must be a validated workflow correlation; Identity owns activation and invitation lifecycle. Authorization never activates Identity users.

An absent or non-visible target user returns 404/2026 after operation authority is established. A known ineligible user returns 422/2016 only where current authority permits disclosure; otherwise use the same safe 404/2026. Public HTTP assignment requires an eligible ACTIVE user; invitation PENDING creation is available only through the trusted transaction-aware invitation port.

## 14\. Processing flow

1. Validate authenticated actor, authority, rule, every scope and target user eligibility.

2. Under a shared SQL unit of work, revalidate authority and target context, reject active-equivalent overlapping duplicates, and insert assignment plus all scopes.

3. Set server-owned status/source timestamps; accept ROLE\_ASSIGNED and scope-added audit records plus user invalidation; commit the entire creation or none.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignment\_scopes | Authorization-owned SQL state; only Authorization repositories may access it. |
| role\_assignment\_rules | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Canonical durable event acceptance for actual security transitions. |

If this operation needs authoritative tenant/region/branch eligibility, hierarchy or membership and the Tenant Management port is unavailable or not implemented, return 503/2020. Do not replace this failure with an empty result, 404, fabricated relationship or mock authorization. This is dependency-sensitive: an independently authorized PLATFORM/SELF operation or a global rule-catalogue read that needs no organizational validation remains available. A PLATFORM grant does not waive a required target-visibility check.

## 16\. Configuration and utilities

AUTHORIZATION\_PENDING\_ASSIGNMENTS\_ENABLED, AUTHORIZATION\_TEMPORARY\_ASSIGNMENTS\_ENABLED, AUTHORIZATION\_FUTURE\_ASSIGNMENTS\_ENABLED. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService, RoleAssignmentValidator, RoleAssignmentPolicyEvaluator, AssignmentLifecycleService, AssignmentScopeService. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

Within one SQL transaction, revalidate actor and target security state, apply the conditional/unique protected write, update required version/aggregate stamp, and durably accept Audit plus invalidation/replay obligations. Any failure rolls back all changes. No Cosmos/provider I/O inside SQL locks; dispatch after commit with retries and actionable permanent failures.

## 18\. Concurrency and preconditions

Use database uniqueness and documented security lock order, not in-memory checks. Creation uses shared durable replay protection and database uniqueness; duplicate logical creations serialize. Role-permission writes atomically advance parent role permissionVersion; scope mutations update parent aggregate stamp. Anti-lockout changes serialize over the protected administration impact set.

## 19\. Idempotency and retry

Creation POST requires a shared durable idempotency record scoped to actor+operation+target+normalized body. Same-key/same-request replay returns the original accepted result after current authority is revalidated; no duplicate audits, version increments or grants. Different body returns 409/2023. Atomic reservation/result storage and 24-hour retention are release prerequisites.

Reserve the key uniquely by actor and operation; bind its fingerprint to the normalized path target and body. A changed target or body returns 409/2023. Commit the mutation, durable audit and replay receipt atomically. After revalidating current caller authority, return a completed exact replay's original HTTP status, safe body and relevant headers (including ETag), before applying the original If-Match again. For a new Add Scope execution, If-Match remains mandatory. Rolled-back work is not a completed replay; never delete an in-flight record merely because it is old.

## 20\. Success status and response contract

201 Created for a new role/assignment/scope/rule; rule reactivation returns 200. Initial permission grants use 200 uniformly. Location names the created resource where applicable.

```typescript
interface AssignmentDto {
  assignmentId: string; userId: string; roleId: string;
  status: 'PENDING' | 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  validFrom: string | null; validUntil: string | null;
  sourceType: 'INVITATION' | 'ADMIN_ASSIGNMENT' | 'TEMPORARY_DELEGATION' | 'SYSTEM_BOOTSTRAP';
  sourceId: string | null; assignedAt: string; activatedAt: string | null;
  revokedAt: string | null; revokeReason: string | null; rowVersion: string;
}
interface AssignmentCreationDto { assignment: AssignmentDto; scopes: ScopeDto[]; }
```

## 21\. Example response / result

```json
{
  "httpStatus": 201,
  "message": "Assign Role to User completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "assignment": {
      "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
      "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
      "status": "ACTIVE",
      "validFrom": null,
      "validUntil": null,
      "sourceType": "ADMIN_ASSIGNMENT",
      "sourceId": null,
      "assignedAt": "2026-10-10T15:30:00.000Z",
      "activatedAt": "2026-10-10T15:30:00.000Z",
      "revokedAt": null,
      "revokeReason": null,
      "rowVersion": "AAAAAAAAAAE="
    },
    "scopes": [
      {
        "scopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
        "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "scopeType": "TENANT",
        "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407",
        "regionId": null,
        "branchId": null,
        "status": "ACTIVE",
        "assignedAt": "2026-10-10T15:30:00.000Z",
        "revokedAt": null,
        "revokeReason": null,
        "rowVersion": "AAAAAAAAAAE="
      }
    ]
  }
}
```

## 22\. Errors / non-ALLOW results

Apply the reviewed error allocations in 3.5.2.0 and reconcile the repository registry without renumbering or collisions. No raw SQL details, tenant membership, internal deny reason, policy witness or security counters are exposed.

| appCode | HTTP | Safe public meaning |
| --- | --- | --- |
| 0001 | 400 | Validation failed |
| 1020 | 401 | Authenticated session invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization temporarily unavailable |
| 2021 | 429 | Rate limit exceeded |
| 0000 | 500 | Unexpected platform failure |
| 2002 | 404 | Role not found / unavailable to caller (existing semantic). |
| 2016 | 422 | Requested scope or validity window is not eligible. |
| 2017 | 409 | Equivalent overlapping role assignment already exists. |
| 2019 | 409 | Protected-role safeguard prevents this change. |
| 2022 | 409 | Requested Authorization feature is disabled. |
| 2023 | 409 | Idempotency key reused for a different request. |
| 2026 | 404 | User not found or unavailable to caller |
| 2025 | 428 | Required request precondition is missing |

### HTTP 404 / 2026 example

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "2026",
  "message": "User not found or unavailable to caller",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 428 / 2025 example

```json
{
  "httpStatus": 428,
  "httpError": "Precondition Required",
  "appCode": "2025",
  "message": "Required request precondition is missing",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 23\. Resource disclosure and security

Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.

## 24\. Audit events and context

For actual committed transitions publish ROLE\_ASSIGNED, ROLE\_ASSIGNMENT\_SCOPE\_ADDED. No-op/replay creates no duplicate transition audit. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 25\. Permission-version and current-state impact

Effective role lifecycle/permission mapping changes increment roles.permission\_version once in the same transaction. Metadata-only changes do not. Assignment/scope/rule changes invalidate affected user/rule policy state without inventing a user authorization-version column. No change revokes Identity sessions or forces login.

Next evaluation must see committed revocation/lifecycle changes. v1 baseline reads current SQL security state; cache can optimize only with coherent freshness verification of all grant dependencies. Durable post-commit invalidation is retained for recovery, but TTL or message delivery cannot authorize stale positive grants. Fail unavailable with 503 when safe state cannot be resolved.

## 26\. Rate limits and operational behavior

Use distributed atomic per-route minute counters. Read defaults: 120/IP and 60/validated user. Mutation defaults: 60/IP and 20/validated user. IP comes from trusted server/proxy context; client headers cannot select limiter identity. Return 429/2021 and Retry-After. Pre-auth IP throttling and post-auth user throttling are separate; no token/email as raw cache key.

## 27\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 28\. Example request / invocation

```text
POST /api/v1/authorization/users/{userId}/role-assignments
Authorization: Bearer <access-token>
Idempotency-Key: authz-example-001
Content-Type: application/json

{
  "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
  "scopes": [
    {
      "scopeType": "TENANT",
      "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
    }
  ],
  "sourceType": "ADMIN_ASSIGNMENT"
}
```

## 29\. Verification and acceptance criteria

- One invalid scope rolls back all assignments/scopes/outbox records.

- Concurrent equivalent creates result in one assignment; same role in two distinct authorized banks is allowed.

- PENDING invitation assignment grants no access before Identity activation; future ACTIVE assignment becomes eligible at the exact start without waiting for cron.

- Validate structural errors, missing permission, stale/revoked principal, resource disclosure and dependency outage behavior.

- Force audit/idempotency/invalidation persistence failure and verify transaction rollback; inspect stored canonical audit shape.

- Test current actor permission/rule/scope being revoked concurrently with the protected mutation, plus stale ETag and replay handling.

These are required implementation tests, not tests executed by publishing this documentation.

## 30\. Developer guidelines and dependencies

Keep controllers thin and domain orchestration in Authorization. Other modules use ports/application contracts, never Authorization tables or loopback HTTP. Use server-owned UTC clock, deterministic scope shape, current-state eligibility, database concurrency guards and canonical durable Audit. Complete the shared review items, error-catalogue reconciliation, configuration validation, SQL constraints and owning-module ports before exposing this API.

## 31\. Source documents and contract summary

- 3.5.2. RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]

- 3.3.3.1. Code Constants [[3.3.3.1. Code Constants]]

- 3.3.3.2. Non-Secret Config [[3.3.3.2. Non-Secret Config]]

- 3.3.3.3. Secret Config [[3.3.3.3. Secret Config]]

- 3.4.3.1. Authorization Module Utilities [[3.4.3.1. Authorization Module Utilities]]

- 3.7.2. Permission Data Seeder [[3.7.2. Permission Data Seeder]]

- 3.6.2.1. Roles [[3.6.2.1. Roles]]

- 3.6.2.4. User Role Assignments [[3.6.2.4. User Role Assignments]]

- 3.6.2.5. User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]]

- 3.6.2.6. Role Assignment Rules [[3.6.2.6. Role Assignment Rules]]

Assign Role to User: POST /api/v1/authorization/users/{userId}/role-assignments. Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

The existing assignment path retains ROLE\_ASSIGNED / DENIED / STEP\_UP\_MFA\_REQUIRED where that is its producer mapping. Do not add a second STEP\_UP\_MFA\_REQUIRED event for that refusal. The new Update User path uses the Authorization-owned STEP\_UP\_MFA\_REQUIRED event instead. Read-side registration does not wire unused administration paths or authorize additional FAILED events.

### E. Role-replacement atomicity — correctness gate

Code reading (not yet test-proved): UserUpdateRoleAssignmentService.replace revokes the old assignment and creates the new one in the same unit of work (user-update-role-assignment.service.ts:325-361); a REFUSED creation returns an outcome, User Management throws (user-update.service.ts:559-572), and the transaction callback rejects, so the revocation should roll back (user-update.service.ts:223-240). This is to be PROVED by test T13 before any audit follow-up is deferred. If the old assignment can remain durably revoked after a failed replacement, that is a correctness defect, to be fixed as a defect and not deferred as an Audit follow-up.

T13 is NOT RUN by publication. Do not mark atomicity proved, defer a correctness defect, or close the audit follow-up based on code reading alone. Before wiring A5, inspect which precise safe reason survives the actual Update User typed outcome; preserve it where available. Use NOT\_PERMITTED only where that detail is truly lost. If an available safe reason is missing from the closed registration, reconcile it explicitly rather than replacing it with a false PERMISSION\_MISSING or NOT\_PERMITTED.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].
