---
pageId: "106004626"
title: "3.5.2.25. Revoke Role Assignment Rule API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-11-02T03:28:05.727Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/106004626/3.5.2.25.+Revoke+Role+Assignment+Rule+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.25. Revoke Role Assignment Rule API Specification

**Table of Contents**

> **Info**
>
> Reviewed contract for this release — reconciliation approved on 2026-10-15

Read with 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface RevokeRoleAssignmentRuleRequestDto {
  reason: 'ADMIN_REMOVED' | 'SECURITY_POLICY' | 'SUPERSEDED';
}
```

Only these body fields are accepted. UUIDs, bounds, enum values, date ordering and required-property rules are validated as specified below; unknown properties are rejected. Optional means omitted, and null is accepted only where explicitly typed.

### Request JSON

```json
{
  "reason": "ADMIN_REMOVED"
}
```

### Response DTO

```typescript
interface AssignmentRuleDto {
  ruleId: string; assignerRoleId: string; targetRoleId: string;
  scopeRule: 'ANY_SCOPE' | 'WITHIN_ASSIGNED_SCOPE' | 'SAME_TENANT' | 'SAME_SCOPE' | 'CHILD_SCOPE';
  status: 'ACTIVE' | 'REVOKED'; createdAt: string; revokedAt: string | null;
  revokeReason: string | null; rowVersion: string;
}

interface RevokeRoleAssignmentRuleHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: AssignmentRuleDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Revoke Role Assignment Rule completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "ruleId": "7ed1b478-f3d8-466f-9216-3e10eaa31406",
    "assignerRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31410",
    "targetRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "scopeRule": "SAME_TENANT",
    "status": "REVOKED",
    "createdAt": "2026-10-10T15:30:00.000Z",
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

HTTP 404 / 2013

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "2013",
  "message": "Role assignment rule not found / unavailable to caller.",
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

Revoke Role Assignment Rule

## 2\. Purpose

Disable a delegation rule for future role/scope grants without retroactively revoking existing assignments.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API + application service |
| API exposure | BOTH — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | POST /api/v1/authorization/role-assignment-rules/{ruleId}/revoke |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.RULE.UPDATE |
| Scope | Platform configuration: the required permission must be granted through an eligible PLATFORM-scoped assignment. Tenant-scoped grants cannot mutate shared global role, permission or delegation definitions. |

Every required permission must itself have eligible scope coverage. Composite permissions are AND, not OR. Normal application logic never authorizes from a role name.

## 6\. Delegation and protected-role policy

A delegation rule is not a general permission grant. Revoking a rule removes only a delegation path for future grants; it changes no assignment, scope or role-permission mapping. Central policy (D9) therefore proves it cannot reduce any protected permanent administration path:

- no runtime or seeded rule may target a protected role (3.5.2.0 §8 item 3);

- creating a rule again needs only PLATFORM-scoped RULE.UPDATE, not a delegation rule.

The survivor check, `security:protected-administration` and 2019 do not apply. Rule revocation is not Sales-affecting (no grant is removed), so no User Management assessment applies. A revoked rule never makes existing assignments or scopes unremovable (3.5.2.18 and 3.5.2.21 §6).

## 7\. Step-up MFA and approval

Evaluate permission/scope/policy first, then require current Identity assurance when permissions.requires\_step\_up\_mfa is true. isSensitive alone does not imply MFA. Identity owns proof and freshness; no OTP/proof flag is accepted in this DTO. Approval cannot be fabricated by this service: a required but incomplete prerequisite blocks execution with non-ALLOW/2010. No business mutation or 202 acceptance is invented without an actual approved workflow.

AUTHORIZATION.RULE.UPDATE is seeded with requires\_step\_up\_mfa = true (403/2009 without fresh assurance).

## 8\. Request and response headers

| If-Match | Required strong ETag of the addressed rule (Get/List Role Assignment Rule rowVersion). Missing 428/2025, malformed 400/0001, stale 412/2014. The response ETag is the rule's new ETag, or its current ETag for a no-op. |
| --- | --- |
| Idempotency-Key | Not used. Revoke has no durable replay contract (§19). |

## 9\. Path parameters

| Name | Validation |
| --- | --- |
| ruleId | UUID, strict scalar; malformed value is 400/0001. |

## 10\. Query parameters and pagination

None; reject every query parameter.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

| Field | Required | Validation / meaning |
| --- | --- | --- |
| reason | required | Controlled rule revoke reason ADMIN\_REMOVED, SECURITY\_POLICY or SUPERSEDED; Required. One of the reviewed AUTHORIZATION\_ROLE\_ASSIGNMENT\_RULE\_REVOKE\_REASON values ADMIN\_REMOVED, SECURITY\_POLICY or SUPERSEDED (3.5.2.0 §8 item 4); maximum 50 characters. Any other value is 400/0001. |

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- -   **Lifecycle.** ACTIVE → REVOKED sets server actor, time and reason. An already REVOKED rule, with current authority and a valid current If-Match, returns 200 with the current representation; the original fields are kept and no event is written. Rules have no EXPIRED state.

    - **Existing assignments** remain subject to their own status, time, scope and permission policy. Rule revocation is not a bulk assignment revoke and never blocks later revocation of those assignments.

    - **Serialization.** Rule revocation and assignment creation serialize on `delegation(targetRoleId)` (Block P step 5), so a rule observed before the transaction cannot authorize a new grant after revocation.

- Existing user assignments remain subject to their own status/time/scope and permission policy. Rule revocation is not a bulk assignment revoke.

- Serialize validation/assignment creation with rule revocation so a rule observed stale before the transaction cannot authorize a new grant after revocation.

## 14\. Processing flow

1. 1.  Validate structure. Establish PLATFORM-scoped RULE.UPDATE authority and required MFA. Return 404/2013 for an absent rule. Check the rule's If-Match.

    2. Open one READ COMMITTED transaction and acquire `delegation(targetRoleId)`. Revalidate authority, the If-Match and the lifecycle.

    3. For an actual transition: conditionally revoke the rule (row-version compare) with server reason/time/actor, durably accept ROLE\_ASSIGNMENT\_RULE\_REVOKED, commit. For an authorized no-op, change nothing.

    4. Return the AssignmentRuleDto with no-store and the rule's ETag. A lock timeout or deadlock returns 503/2020.

2. Resolve resource visibility and safe filters through current SQL and owning-module ports.

3. Read a consistent projection; apply scope filtering before joins, counts and paging.

4. Return only documented DTO fields with no-store and current resource concurrency token where applicable.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| role\_assignment\_rules | Authorization-owned SQL state; only Authorization repositories may access it. |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Canonical durable event acceptance for actual security transitions. |

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService and RoleAssignmentRuleService. No new configuration. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

Within one SQL transaction, revalidate actor and target security state, apply the conditional/unique protected write, update required version/aggregate stamp, and Within one READ COMMITTED SQL transaction: revalidate actor and target state; apply the conditional row-version write; and durably accept Audit. Any failure rolls back all changes. There is no cache-invalidation or replay obligation. No Cosmos/provider I/O happens inside SQL locks. Any failure rolls back all changes. No Cosmos/provider I/O inside SQL locks; dispatch after commit with retries and actionable permanent failures.

## 18\. Concurrency and preconditions

Use database uniqueness and documented security lock order, not in-memory checks. Require If-Match of the rule; missing is 428/2025, malformed is 400/0001, stale is 412/2014. Check caller authority before revealing concurrency details. Rule revocation serializes with assignment creation on the target role's delegation lock (canonical order step 5, ascending roleId when several). A stale If-Match is 412/2014 even when the rule is already REVOKED.

## 19\. Idempotency and retry

There is no Idempotency-Key and no durable replay receipt.

- A repeat against an already REVOKED rule, with current authority and a valid current If-Match, returns 200: the original fields are kept, no version advances and no event is written.

- A retry with the pre-revocation ETag returns 412/2014.

## 20\. Success status and response contract

200 OK with the platform success envelope.

```typescript
interface AssignmentRuleDto {
  ruleId: string; assignerRoleId: string; targetRoleId: string;
  scopeRule: 'ANY_SCOPE' | 'WITHIN_ASSIGNED_SCOPE' | 'SAME_TENANT' | 'SAME_SCOPE' | 'CHILD_SCOPE';
  status: 'ACTIVE' | 'REVOKED'; createdAt: string; revokedAt: string | null;
  revokeReason: string | null; rowVersion: string;
}
```

## 21\. Example response / result

```json
{
  "httpStatus": 200,
  "message": "Revoke Role Assignment Rule completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "ruleId": "7ed1b478-f3d8-466f-9216-3e10eaa31406",
    "assignerRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31410",
    "targetRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "scopeRule": "SAME_TENANT",
    "status": "REVOKED",
    "createdAt": "2026-10-10T15:30:00.000Z",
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
| 2013 | 404 | Role assignment rule not found / unavailable to caller. |
| 2014 | 412 | Resource changed; fetch current representation and retry deliberately. |
| 2025 | 428 | Required request precondition is missing |
| 2010 | 409 | Required approval is not complete; operation not executed. |

## 23\. Resource disclosure and security

Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.

## 24\. Audit events and context

For actual committed transitions publish ROLE\_ASSIGNMENT\_RULE\_REVOKED. No-op/replay creates no duplicate transition audit. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 25\. Permission-version and current-state impact

Rule revocation does not change roles.permission\_version and affects only future grants. No change revokes Identity sessions or forces login.

## 26\. Rate limits and operational behavior

Use distributed atomic per-route minute counters. Read defaults: 120/IP and 60/validated user. Mutation defaults: 60/IP and 20/validated user. IP comes from trusted server/proxy context; client headers cannot select limiter identity. Return 429/2021 and Retry-After. Pre-auth IP throttling and post-auth user throttling are separate; no token/email as raw cache key.

## 27\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 28\. Example request / invocation

```text
POST /api/v1/authorization/role-assignment-rules/{ruleId}/revoke
Authorization: Bearer <access-token>
If-Match: "<current-rule-rowVersion>"
Content-Type: application/json

{
  "reason": "ADMIN_REMOVED"
}
```

## 29\. Verification and acceptance criteria

- Revoking a rule denies the next assignment request but existing eligible users keep their grants.

- Rule revocation racing assignment creation has a documented serial outcome.

- Validate structural errors, missing permission, stale/revoked principal, resource disclosure and dependency outage behavior.

- Force audit/idempotency/invalidation persistence failure and verify transaction rollback; inspect stored canonical audit shape.

- Test current actor permission/rule/scope being revoked concurrently with the protected mutation, plus stale ETag and replay handling.

These are required implementation tests, not tests executed by publishing this documentation.

- Revoking a rule denies the next assignment request, while existing eligible users keep their grants and remain revocable.

- Rule revocation racing assignment creation has a serial outcome under the delegation lock.

- A reason outside the three values returns 400/0001.

- A repeat with a valid If-Match returns 200 with no event; a stale If-Match returns 412/2014.

- Validate structural errors, missing permission, stale/revoked principal, resource disclosure and dependency outage behavior.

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

- 3.6.2.6. Role Assignment Rules [[3.6.2.6. Role Assignment Rules]]

- 3.6.2.1. Roles [[3.6.2.1. Roles]]

Revoke Role Assignment Rule: POST /api/v1/authorization/role-assignment-rules/{ruleId}/revoke. Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.

## Reviewed rule revocation vocabulary

Use `AUTHORIZATION_ROLE_ASSIGNMENT_RULE_REVOKE_REASON`: `ADMIN_REMOVED`, `SECURITY_POLICY`, `SUPERSEDED`. Reject other client-supplied reason values with 400/0001 on the HTTP revoke route. Preserve revoked rows and audit history. See Authorization constants [[3.3.3.1. Code Constants]] and release decisions [[3.5.2.0. Authorization API Contract Decisions and Review Findings]], approved on 2026-10-15

## Block P — Concurrency protocol

**Isolation.** Every participating transaction runs at READ COMMITTED (RCSI is off in this database). NOLOCK and READ UNCOMMITTED are never used. Reads inside the transaction take normal shared locks. Safety comes from the protocol locks serializing every relevant writer, followed by re-reading committed state after the locks are held.

**Lock order used by this API.** This list is a subset of steps 1, 2, 6, 7, 8 and 9 of the canonical lock order (3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]]). Its numbers 1 to 6 are local to Block P (and to every "Block P step n", "canonical order step 5" and "steps 3–6" reference on this page) and are not platform step numbers: 1 is canonical step 1, 2 is step 2, 3 is step 6, 4 is step 7, 5 is step 8 and 6 is step 9. Each transaction acquires only the subset it needs, always in this order and never out of order:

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

Not applicable to Revoke Role Assignment Rule. Rule revocation changes future delegation only; it removes no existing assignment or scope. It does not take `security:protected-administration`, does not run an administrator-survivor check and does not return 2019. Assignment and scope revocation retain their own protected-administrator contract.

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
