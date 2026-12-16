---
pageId: "105939097"
title: "3.5.2.21. Revoke Assignment Scope API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-11-02T03:28:04.126Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105939097/3.5.2.21.+Revoke+Assignment+Scope+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.21. Revoke Assignment Scope API Specification

**Table of Contents**

> **Info**
>
> Reviewed contract for this release — reconciliation approved on 2026-10-15

Read with 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface RevokeAssignmentScopeRequestDto {
  reason: 'ADMIN_REMOVED' | 'USER_TRANSFERRED' | 'ROLE_CHANGED' | 'RESPONSIBILITY_CHANGED' | 'ORGANIZATION_CHANGED' | 'TEMPORARY_COVERAGE_ENDED' | 'SECURITY_POLICY' | 'SUPERSEDED';
}
```

`INVITATION_CANCELLED` is deliberately excluded. It is source-bound and applied only by Identity's invitation cancellation; a client that sends it gets 400/0001.

`TEMPORARY_COVERAGE_ENDED` stays client-selectable. It records why the administrator removed the scope. It does not let the client change validity dates, assert automatic expiry, or bypass authority.

Only these body fields are accepted. UUIDs, bounds, enum values, date ordering and required-property rules are validated as specified below; unknown properties are rejected. Optional means omitted, and null is accepted only where explicitly typed.

### Request JSON

```json
{
  "reason": "ADMIN_REMOVED"
}
```

### Response DTO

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

interface RevokeAssignmentScopeHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: ScopeDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Revoke Assignment Scope completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "scopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
    "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
    "scopeType": "TENANT",
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407",
    "regionId": null,
    "branchId": null,
    "status": "REVOKED",
    "assignedAt": "2026-10-10T15:30:00.000Z",
    "revokedAt": "2026-10-10T15:30:00.000Z",
    "revokeReason": "ADMIN_REMOVED",
    "rowVersion": "AAAAAAAAAAE="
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

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "2015",
  "message": "Requested lifecycle transition cannot be performed.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Use the reviewed error mappings in 3.5.2.0 (§3, §8 and §9). Repository registration and tests must match this contract.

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

HTTP 409 / 2010

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "2010",
  "message": "Required approval is not complete; operation not executed.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 404 / 2011

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "2011",
  "message": "Role assignment not found / unavailable to caller.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 404 / 2012

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "2012",
  "message": "Assignment scope not found / unavailable to caller.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 412 / 2014

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "2014",
  "message": "Resource changed; fetch current representation and retry deliberately.",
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
  "message": "Authorization operation temporarily unavailable",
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

HTTP 428 / 2025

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

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

## 1\. API / Contract Name

Revoke Assignment Scope

## 2\. Purpose

Remove one authorized scope without overwriting the assignment’s other organizational responsibilities.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API + application service |
| API exposure | BOTH — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | POST /api/v1/authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.SCOPE.UPDATE |
| Scope | Scoped administration. AUTHORIZATION.SCOPE.UPDATE must cover the addressed scope (this operation's impact set).<br>**SELF self-revoke.** A SELF-scoped SCOPE.UPDATE grant may remove a SELF scope of the actor's own assignment only when explicitly granted and covering the impact set. Authority is never inferred from ownership, and SELF never administers another user.<br>PLATFORM is explicit and never inferred from NULL. Coverage needing unavailable authoritative Tenant Management hierarchy returns 503/2020. For a SUPER\_ADMIN assignment's scope, Block S's caller definition (PLATFORM SCOPE.UPDATE) also applies. |

Every required permission must itself have eligible scope coverage. Composite permissions are AND, not OR. Normal application logic never authorizes from a role name.

## 6\. Delegation and protected-role policy

**No delegation rule is required to remove a scope.** Removal requires explicit SCOPE.UPDATE, coverage of the addressed scope, the required assurance, and business/protected policy. An INACTIVE target role, or a REVOKED delegation rule, never makes an existing scope unremovable.

**SUPER\_ADMIN scope removal** requires all of: Block S's protected-administrator caller policy with PLATFORM SCOPE.UPDATE; fresh MFA; and the post-change survivor check.

## 7\. Step-up MFA and approval

Evaluate permission/scope/policy first, then require current Identity assurance when permissions.requires\_step\_up\_mfa is true. isSensitive alone does not imply MFA. Identity owns proof and freshness; no OTP/proof flag is accepted in this DTO. Approval cannot be fabricated by this service: a required but incomplete prerequisite blocks execution with non-ALLOW/2010. No business mutation or 202 acceptance is invented without an actual approved workflow.

AUTHORIZATION.SCOPE.UPDATE is seeded with requires\_step\_up\_mfa = true (403/2009 without fresh assurance).

## 8\. Request and response headers

| If-Match | Required strong ETag of the addressed child scope (from List Assignment Scopes rowVersion), not the parent assignment's ETag. Missing 428/2025, malformed 400/0001, stale 412/2014. The response ETag is the scope's new ETag, or its current ETag for a no-op. |
| --- | --- |
| Idempotency-Key | Not used. Revoke has no durable replay contract (§19). |

## 9\. Path parameters

| Name | Validation |
| --- | --- |
| assignmentId | UUID, strict scalar; malformed value is 400/0001. |
| scopeId | UUID, strict scalar; malformed value is 400/0001. |

## 10\. Query parameters and pagination

None; reject every query parameter.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

| Field | Required | Validation / meaning |
| --- | --- | --- |
| reason | required | Published AUTHORIZATION\_SCOPE\_REVOKE\_REASON value. |

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- **Lifecycle.**

    - An ACTIVE scope becomes REVOKED with server reason/time/actor. In the same transaction the parent assignment's ROWVERSION/updated\_at advances.

    - An already REVOKED scope (including one ended with its revoked or expired parent), with current authority and a valid current If-Match, returns 200 with the current representation. Neither the scope nor the parent advances, the original fields are kept and no event is written.

    - Scopes have no EXPIRED state.

- **Invitation-owned PENDING.** A scope of a PENDING assignment with sourceType INVITATION cannot be removed over HTTP: 409/2015. Cancellation belongs to Identity's Revoke Invitation through the source-bound transaction-aware port.

- **Sales hierarchy.** Block H, with `proposedMutation.kind = 'SCOPE_REMOVAL'`. It is evaluated against the post-change grant state, so removing a scope is not blocked when an independently valid qualifying grant remains.

- **Last scope.** When the last ACTIVE scope is removed, the parent keeps its status but grants zero authorization. PLATFORM or SELF is never inferred from missing or null scopes. Other scopes remain intact.

- **Protected policy.** Block S (409/2019).

An ACTIVE scope of a REVOKED or EXPIRED parent returns 409/2015.

## 14\. Processing flow

1. Validate structure. Establish SCOPE.UPDATE authority over the addressed scope (and Block S's caller definition for a SUPER\_ADMIN assignment) and required MFA. Return 404/2011 for an absent or invisible parent, or 404/2012 for an absent, invisible or mismatched scope. Check the scope's If-Match.

2. Read-only pre-pass (Block P): protected role, or survivor proof failing? Sales-qualifying grant?

3. Open one READ COMMITTED transaction and acquire the needed subset in canonical order: `user-management:hierarchy` → `security:protected-administration` → `protectedRole(roleId)` → `assignment(userId, roleId)`. Never take the Identity gate.

4. Recompute the impact set. If it needs a lock not held or earlier in the order, roll back and restart (at most 3 attempts, then 503/2020).

5. Revalidate authority, the If-Match and the lifecycle. Apply the invitation-source rule, Block H and Block S.

6. For an actual transition: conditionally revoke the scope (row-version compare), advance the parent assignment's ROWVERSION, durably accept ROLE\_ASSIGNMENT\_SCOPE\_REVOKED, commit. For an authorized no-op, change nothing.

7. Return the ScopeDto with no-store and the scope's ETag.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignment\_scopes | Authorization-owned SQL state; only Authorization repositories may access it. |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal and MFA assurance; plus Identity's security-eligibility projection for the Block S checks, read in this transaction's unit of work. No foreign repository imports. |
| User Management port | `assessSalesRoleRemoval(uow, proposedMutation)` (Block H) under `user-management:hierarchy`. Authorization never reads or writes User Management tables. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Canonical durable event acceptance for actual security transitions. |

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService, AssignmentScopeService, ProtectedRolePolicyEvaluator, ProtectedRoleContinuityChecker (extended to Block S), the shared protected-administration gate, and the Authorization-owned Sales grant snapshot contract. Lock timeout: DATABASE\_LOCK\_TIMEOUT\_MS. No new configuration. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

Within one SQL transaction, revalidate actor and target security state, apply the conditional/unique protected write, update required version/aggregate stamp, and Within one READ COMMITTED SQL transaction, under Block P: revalidate actor and target security state; apply the conditional row-version write; advance the parent stamp (actual transitions only); and durably accept Audit. Any failure rolls back all changes. There is no cache-invalidation or replay obligation. No Cosmos/provider I/O happens inside SQL locks. Any failure rolls back all changes. No Cosmos/provider I/O inside SQL locks; dispatch after commit with retries and actionable permanent failures.

## 18\. Concurrency and preconditions

Require If-Match of the child scope: missing 428/2025, malformed 400/0001, stale 412/2014 (even when the scope is already REVOKED). Check caller authority before revealing concurrency details. An actual transition advances the parent assignment's ROWVERSION in the same transaction, so a concurrent Add Scope or Revoke Role Assignment holding the earlier parent ETag gets 412/2014. An authorized no-op advances neither row.

## 19\. Idempotency and retry

There is no Idempotency-Key and no durable replay receipt.

- A repeat against an already REVOKED scope, with current authority and a valid current If-Match, returns 200: neither the scope nor the parent advances, and no event is written.

- A retry with the pre-revocation scope ETag returns 412/2014.

## 20\. Success status and response contract

200 OK with the platform success envelope.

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

## 21\. Example response / result

```json
{
  "httpStatus": 200,
  "message": "Revoke Assignment Scope completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "scopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
    "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
    "scopeType": "TENANT",
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407",
    "regionId": null,
    "branchId": null,
    "status": "REVOKED",
    "assignedAt": "2026-10-10T15:30:00.000Z",
    "revokedAt": "2026-10-10T15:30:00.000Z",
    "revokeReason": "ADMIN_REMOVED",
    "rowVersion": "AAAAAAAAAAE="
  }
}
```

## 22\. Errors / non-ALLOW results

Apply the reviewed error allocations in 3.5.2.0 and reconcile the repository registry without renumbering or collisions.

| appCode | HTTP | Safe public meaning |
| --- | --- | --- |
| 0001 | 400 | Validation failed |
| 1020 | 401 | Authenticated session invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 2021 | 429 | Rate limit exceeded |
| 0000 | 500 | Unexpected system failure |
| 2011 | 404 | Role assignment not found / unavailable to caller. |
| 2012 | 404 | Assignment scope not found / unavailable to caller. |
| 2019 | 409 | Protected-role safeguard prevents this change. |
| 2014 | 412 | Resource changed; fetch current representation and retry deliberately. |
| 2025 | 428 | Required request precondition is missing |
| 2010 | 409 | Required approval is not complete; operation not executed. |
| 2015 | 409 | Requested lifecycle transition cannot be performed (invitation-owned PENDING parent, ended parent with an ACTIVE scope, or Sales reporting dependency). |

## 23\. Resource disclosure and security

Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.

## 24\. Audit events and context

For actual committed transitions publish ROLE\_ASSIGNMENT\_SCOPE\_REVOKED with the revoke reason and the affected user. No-op repeats and refusals create no transition event. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 25\. Permission-version and current-state impact

Scope removal does not change roles.permission\_version and invents no user authorization-version column. No change revokes Identity sessions or forces login.

## 26\. Rate limits and operational behavior

Use distributed atomic per-route minute counters. Read defaults: 120/IP and 60/validated user. Mutation defaults: 60/IP and 20/validated user. IP comes from trusted server/proxy context; client headers cannot select limiter identity. Return 429/2021 and Retry-After. Pre-auth IP throttling and post-auth user throttling are separate; no token/email as raw cache key.

## 27\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 28\. Example request / invocation

```text
POST /api/v1/authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke
Authorization: Bearer <access-token>
If-Match: "<current-scope-rowVersion>"
Content-Type: application/json

{
  "reason": "ADMIN_REMOVED"
}
```

## 29\. Verification and acceptance criteria

- A BANK\_A admin can remove only BANK\_A scope of a multi-bank assignment, never BANK\_B.

- Last-scope removal leaves zero access and protected last-admin scope removal is blocked atomically.

- Validate structural errors, missing permission, stale/revoked principal, resource disclosure and dependency outage behavior.

- Force audit/idempotency/invalidation persistence failure and verify transaction rollback; inspect stored canonical audit shape.

- Test current actor permission/rule/scope being revoked concurrently with the protected mutation, plus stale ETag and replay handling.

These are required implementation tests, not tests executed by publishing this documentation.

- A BANK\_A administrator can remove only the BANK\_A scope of a multi-bank assignment, never BANK\_B.

- Last-scope removal leaves zero access with the parent status unchanged.

- SUPER\_ADMIN scope removal requires a Block S caller with PLATFORM SCOPE.UPDATE and fresh MFA, and is blocked atomically without a survivor (409/2019).

- A scopeId under a different assignment returns 404/2012; an absent parent returns 404/2011.

- An actual transition makes a previously read parent ETag stale. An already-REVOKED no-op with a valid If-Match advances neither the scope nor the parent and writes no event. A stale If-Match returns 412/2014. Test both cases.

- With no delegation rule, an inactive role or a revoked rule, an authorized administrator can still remove the scope.

- Invitation-owned PENDING returns 409/2015. The Sales dependency returns 409/2015 with no counts; UNAVAILABLE returns 503/2020.

- Real-SQL race tests (i), (ii), (iii), (vi) and (vii) as for 3.5.2.18, applied to scope removal.

- Force an audit persistence failure and verify rollback; inspect the stored canonical audit shape.

## 30\. Developer guidelines and dependencies

Keep controllers thin and domain orchestration in Authorization. Other modules use ports/application contracts, never Authorization tables or loopback HTTP. Use server-owned UTC clock, deterministic scope shape, current-state eligibility, database concurrency guards and canonical durable Audit. Complete the shared review items, error-catalogue reconciliation, configuration validation, SQL constraints and owning-module ports before exposing this API.

## 31\. Source documents and contract summary

- 3.5.2. RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]

- 3.3.3.1. Code Constants [[3.3.3.1. Code Constants]]

- 3.3.3.2. Non-Secret Config [[3.3.3.2. Non-Secret Config]]

- 3.3.3.3. Secret Config [[3.3.3.3. Secret Config]]

- 3.4.3.1. Authorization Module Utilities [[3.4.3.1. Authorization Module Utilities]]

- 3.7.2. Permission Data Seeder [[3.7.2. Permission Data Seeder]]

- 3.6.2.4. User Role Assignments [[3.6.2.4. User Role Assignments]]

- 3.6.2.5. User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]]

- 3.6.2.1. Roles [[3.6.2.1. Roles]]

Revoke Assignment Scope: POST /api/v1/authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke. Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.

## Block P — Concurrency protocol

**Isolation.** Every participating transaction runs at READ COMMITTED (RCSI is off in this database). NOLOCK and READ UNCOMMITTED are never used. Reads inside the transaction take normal shared locks. Safety comes from the protocol locks serializing every relevant writer, followed by re-reading committed state after the locks are held.

**Lock order used by this API.** This list is a subset of steps 1, 2, 6, 7, 8 and 9 of the canonical lock order (3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]]). Its numbers 1 to 6 are local to Block P (and to every "Block P step n" and "steps 3–6" reference on this page) and are not platform step numbers: 1 is canonical step 1, 2 is step 2, 3 is step 6, 4 is step 7, 5 is step 8 and 6 is step 9. Each transaction acquires only the subset it needs, always in this order and never out of order:

1. Identity invitee-email lock (where used).

2. Identity per-user security gate(s). When there is more than one user, ascending normalized userId.

3. User Management `user-management:hierarchy` (global).

4. `security:protected-administration` (global, SQL application lock, Exclusive, transaction-owned, timeout DATABASE\_LOCK\_TIMEOUT\_MS).

5. Authorization `protectedRole(roleId)` / `delegation(roleId)`. For several roles, ascending normalized roleId; protectedRole comes before delegation for the same role.

6. Authorization `assignment(userId, roleId)`. For several, ascending (userId, roleId).

Authorization transactions never take Identity gates (step 2). They take only the subset of steps 3–6 that they need.

**Impact-set discovery and bounded retry.**

1. A read-only pre-pass computes the lock set: whether a protected role or a Sales-qualifying grant is involved, and which roles, users and assignments are affected.

2. Acquire that set in canonical order.

3. Recompute the impact set from committed state.

4. If the recomputed set needs a lock that is not held, or one earlier in the order (for example, the mutation is now Sales-affecting but the hierarchy lock is not held), roll back and restart with the expanded set.

At most 3 attempts are made; after that the result is 503/2020. Locks are transaction-owned, so a rollback releases them.

**Timeouts.** A lock wait longer than DATABASE\_LOCK\_TIMEOUT\_MS, or being chosen as SQL deadlock victim, returns 503/2020. Nothing is retried silently beyond the bounded retry.

**Authority.** The caller's authority, including protected-administrator facts, is revalidated inside the transaction after all locks are held.

## Block S — Protected administration

**Protected-administrator caller (revocation path only).** To revoke an assignment of the protected SYSTEM SUPER\_ADMIN role, or to remove any scope of such an assignment, the caller must currently have all of the following:

1. an ACTIVE assignment of the protected SYSTEM SUPER\_ADMIN role;

2. an explicit ACTIVE PLATFORM scope on that assignment;

3. validFrom reached (when set) and validUntil = NULL;

4. the operation's permission granted at PLATFORM scope: AUTHORIZATION.ASSIGNMENT.REVOKE for assignment revocation, AUTHORIZATION.SCOPE.UPDATE for scope removal;

5. an unrestricted authenticated session and the required fresh MFA.

No client-supplied provenance, role-name-only bypass or delegation rule substitutes for any of these. The path does not authorize ordinary SUPER\_ADMIN assignment, delegation-rule creation, or deactivation of the protected SUPER\_ADMIN role definition.

**Anti-lockout survivor.** The change is allowed only if, AFTER the proposed mutation, at least one Identity-eligible unrestricted user remains with a currently effective permanent PLATFORM administration path covering the complete AUTHORIZATION\_ANTI\_LOCKOUT\_PERMISSIONS set. The set has 14 permissions: AUTHORIZATION.ROLE.READ, ROLE.CREATE, ROLE.UPDATE, ROLE.DEACTIVATE, PERMISSION.READ, PERMISSION.GRANT, PERMISSION.REVOKE, ASSIGNMENT.READ, ASSIGNMENT.CREATE, ASSIGNMENT.REVOKE, SCOPE.READ, SCOPE.UPDATE, RULE.READ and RULE.UPDATE. Each permission must be associated with its own PLATFORM scope through the same assignment; unrelated permissions and scopes are never combined.

Eligibility comes from Identity's security-eligibility projection, read in this transaction's unit of work. "Eligible" means all of the following:

- Identity status ACTIVE;

- a usable credential present;

- no mandatory password-change restriction;

- no administrative hold. Status LOCKED, SUSPENDED, DEACTIVATED or INACTIVE disqualifies. A temporary credential lockout (`locked_until`) is reported separately and does NOT disqualify.

The survivor need not be logged in. A second SUPER\_ADMIN row alone is not sufficient.

The check runs while `security:protected-administration` (Block P step 4) and `protectedRole(roleId)` are held, and is revalidated inside the mutation transaction. When the safeguard blocks the change the result is 409/2019.

**When the survivor check may be skipped (D9).** There is no blanket exemption. The check may be skipped only when central policy proves the mutation cannot reduce any protected permanent administration path. That proof holds when:

- the assignment's role is not protected, AND

- the role currently has no ACTIVE mapping to any of the 14 anti-lockout permissions, OR none of the grants being removed is PLATFORM-scoped.

Otherwise take `security:protected-administration` and run the survivor check.

The protected-administrator policy is checked in full, never from the role name alone: an effective, permanent SUPER\_ADMIN assignment (ACTIVE, validFrom reached, validUntil = NULL) with an explicit ACTIVE PLATFORM scope; the operation’s permission at PLATFORM scope; an unrestricted Identity session; and the required fresh MFA. The check order is:

1. Missing operation permission or scope: 403/2008 (or the endpoint’s safe missing-resource answer, 404/2011 or 404/2012, when the caller cannot reach the resource).

2. Required fresh MFA missing: 403/2009.

3. Operation authority established, but protected-administrator eligibility fails: 409/2019.

4. Eligible caller, but the removal would leave no administrator survivor: 409/2019.

Both 2019 cases use the canonical message "Protected-role safeguard prevents this change." with `data: []`. The response never discloses survivor identities or counts, nor which eligibility condition failed. This applies equally to Revoke Role Assignment (3.5.2.18) and Revoke Assignment Scope (3.5.2.21).

## Block H — Sales hierarchy guard

When the read-only pre-pass shows the mutation removes a grant that qualifies a User Management position, Authorization takes `user-management:hierarchy` (Block P step 3) before any Authorization lock. The qualifying role per position is POSITION\_ROLE\_CODE: SALES\_HEAD, SALES\_MANAGER, SALES\_EXECUTIVE.

It then calls User Management's transaction-aware port `assessSalesRoleRemoval(uow, proposedMutation)`, where `proposedMutation` is one of:

- `{ kind: 'ASSIGNMENT_REMOVAL', assignmentId, userId, roleId }`

- `{ kind: 'SCOPE_REMOVAL', assignmentId, scopeId, userId, roleId }`

- `{ kind: 'ROLE_DEFINITION_DEACTIVATION', roleId }`

Authorization supplies authoritative post-change grant information through an Authorization-owned contract (for example a `SalesGrantSnapshotProvider` answering "which users would still hold a qualifying Sales grant after this mutation"). User Management never imports Authorization repositories.

The port returns one of:

- **ALLOWED**;

- **BLOCKED\_REPORTING\_DEPENDENCY**, with bounded internal diagnostics that are never exposed;

- **UNAVAILABLE**.

The assessment checks actual post-change manager eligibility and any independently remaining qualifying grant. It protects:

- ACTIVE direct reporting relationships, and

- still-live PENDING invitation placements that would lose an eligible manager.

It does not count cancelled or ended plans, or definitively expired invitations, merely because a reporting row still says PENDING. Role-definition deactivation assesses all affected holders.

BLOCKED\_REPORTING\_DEPENDENCY maps to 409/2015 with no counts or reasons in the response. UNAVAILABLE maps to 503/2020. Explicit reassignment is required first; nothing is silently reparented.

## Block C — Check order

1. Authenticate and validate request structure.

2. Establish operation authority and resource visibility.

3. Return safe missing-resource errors.

4. Check If-Match.

5. Apply lifecycle, source ownership, hierarchy and protected policy.

6. Revalidate everything inside the SQL mutation boundary, under Block P.

Current authority must hold even for no-op responses. Foreign resource state is never disclosed through ETag or lifecycle errors.

## Block N — Repeat revoke and no-op

The next evaluation sees the committed change, because v1 reads current SQL security state on every authorization decision. There is no authorization cache in this release and no cache invalidation is performed or claimed. A future cache may optimize only with coherent freshness verification of every grant dependency; TTL or message delivery can never authorize a stale positive grant. Fail with 503 when safe state cannot be resolved.
