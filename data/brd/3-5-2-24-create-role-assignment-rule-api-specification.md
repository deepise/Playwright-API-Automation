---
pageId: "105939134"
title: "3.5.2.24. Create Role Assignment Rule API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-15T03:10:01.281Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105939134/3.5.2.24.+Create+Role+Assignment+Rule+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.24. Create Role Assignment Rule API Specification

**Table of Contents**

> **Info**
>
> **Reviewed contract for this release — reconciliation approved on 15 October 2026.** This page specifies required behavior; publication does not establish implementation or test completion. The release reconciliation recorded in 3.5.2.0 governs this page. Publication records the design; implementation and CI verification remain separate.

Read with 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface CreateRoleAssignmentRuleRequestDto {
  assignerRoleId: string; targetRoleId: string; scopeRule: 'ANY_SCOPE' | 'WITHIN_ASSIGNED_SCOPE' | 'SAME_TENANT' | 'SAME_SCOPE' | 'CHILD_SCOPE';
}
```

Only these body fields are accepted. UUIDs, bounds, enum values, date ordering and required-property rules are validated as specified below; unknown properties are rejected. Optional means omitted, and null is accepted only where explicitly typed.

### Request JSON

```json
{
  "assignerRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31410",
  "targetRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
  "scopeRule": "SAME_TENANT"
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

interface CreateRoleAssignmentRuleHttpResponseDto {
  httpStatus: 200 | 201;
  message: string;
  traceId: string;
  data: RuleDto;
}
```

### Response JSON

```json
{
  "httpStatus": 201,
  "message": "Create Role Assignment Rule completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "ruleId": "7ed1b478-f3d8-466f-9216-3e10eaa31406",
    "assignerRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31410",
    "targetRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "scopeRule": "SAME_TENANT",
    "status": "ACTIVE",
    "createdAt": "2026-10-10T15:30:00.000Z",
    "revokedAt": null,
    "revokeReason": null,
    "rowVersion": "AAAAAAAAAAE="
  }
}
```

### Response JSON / reactivated rule

```json
{
  "httpStatus": 200,
  "message": "Create Role Assignment Rule completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "ruleId": "7ed1b478-f3d8-466f-9216-3e10eaa31406",
    "assignerRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31410",
    "targetRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "scopeRule": "SAME_TENANT",
    "status": "ACTIVE",
    "createdAt": "2026-10-10T15:30:00.000Z",
    "revokedAt": null,
    "revokeReason": null,
    "rowVersion": "AAAAAAAAAAE="
  }
}
```

201 creates a new rule; 200 reactivates the existing revoked tuple with its stable ruleId. An already active tuple returns the documented conflict, not a second rule.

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

HTTP 409 / 2018

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "2018",
  "message": "Equivalent rule already exists as ACTIVE.",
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

Create Role Assignment Rule

## 2\. Purpose

Create or reactivate one controlled assigner-role→target-role delegation rule.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API + application service |
| API exposure | BOTH — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | POST /api/v1/authorization/role-assignment-rules |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.RULE.UPDATE |
| Scope | Platform configuration: the required permission must be granted through an eligible PLATFORM-scoped assignment. Tenant-scoped grants cannot mutate shared global role, permission or delegation definitions. |

Every required permission must itself have eligible scope coverage. Composite permissions are AND, not OR. Normal application logic never authorizes from a role name.

## 6\. Delegation and protected-role policy

A delegation rule is not a general permission grant. This operation applies centralized protected-role/anti-lockout policy wherever its impact can alter protected access; check the complete impact set under transaction concurrency controls.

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

None.

## 10\. Query parameters and pagination

None; reject every query parameter.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

| Field | Required | Validation / meaning |
| --- | --- | --- |
| assignerRoleId / targetRoleId | required | UUIDs of ACTIVE roles; equality is allowed only if protected/delegation policy explicitly permits it. |
| scopeRule | required | ANY\_SCOPE, WITHIN\_ASSIGNED\_SCOPE, SAME\_TENANT, SAME\_SCOPE or CHILD\_SCOPE; no executable expression. |

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- Unique (assigner\_role\_id,target\_role\_id,scope\_rule) covers all lifecycle states. Missing tuple inserts ACTIVE; REVOKED tuple reuses the row and clears revoked fields; ACTIVE tuple is 409/2018 unless exact idempotency replay.

- Rule creation controls powerful delegation policy. An ANY\_SCOPE rule for a non-protected role does not bypass platform/protected policy or permit EXTERNAL PLATFORM assignments.

- In this release the generic Create Role Assignment Rule route refuses every protected target role with 409/2019, including for a Super Admin caller and when reactivating a revoked tuple. It cannot establish SUPER\_ADMIN delegation. Any future protected appointment path requires a separately reviewed contract; this restriction supersedes the broader draft provenance allowance.

- Changing semantics uses revoke old rule and create a new tuple; no PATCH expression or silent replacement is offered.

## 14\. Processing flow

1. Authorize platform RULE.UPDATE and MFA; validate both roles and protected delegation constraints.

2. Serialize unique tuple insert/reactivation; emit the corresponding canonical event and durable rule-policy invalidation.

3. Commit; rule changes affect future validation, not existing assignments.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| role\_assignment\_rules | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Canonical durable event acceptance for actual security transitions. |

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService, RoleAssignmentRuleService, ProtectedRolePolicyEvaluator. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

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
  "httpStatus": 201,
  "message": "Create Role Assignment Rule completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "ruleId": "7ed1b478-f3d8-466f-9216-3e10eaa31406",
    "assignerRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31410",
    "targetRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "scopeRule": "SAME_TENANT",
    "status": "ACTIVE",
    "createdAt": "2026-10-10T15:30:00.000Z",
    "revokedAt": null,
    "revokeReason": null,
    "rowVersion": "AAAAAAAAAAE="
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
| 2018 | 409 | Equivalent rule already exists as ACTIVE. |
| 2019 | 409 | Protected-role safeguard prevents this change. |
| 2023 | 409 | Idempotency key reused for a different request. |
| 2025 | 428 | Required request precondition is missing |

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

For actual committed transitions publish ROLE\_ASSIGNMENT\_RULE\_CREATED, ROLE\_ASSIGNMENT\_RULE\_REACTIVATED. No-op/replay creates no duplicate transition audit. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 25\. Permission-version and current-state impact

Effective role lifecycle/permission mapping changes increment roles.permission\_version once in the same transaction. Metadata-only changes do not. Assignment/scope/rule changes invalidate affected user/rule policy state without inventing a user authorization-version column. No change revokes Identity sessions or forces login.

Next evaluation must see committed revocation/lifecycle changes. v1 baseline reads current SQL security state; cache can optimize only with coherent freshness verification of all grant dependencies. Durable post-commit invalidation is retained for recovery, but TTL or message delivery cannot authorize stale positive grants. Fail unavailable with 503 when safe state cannot be resolved.

## 26\. Rate limits and operational behavior

Use distributed atomic per-route minute counters. Read defaults: 120/IP and 60/validated user. Mutation defaults: 60/IP and 20/validated user. IP comes from trusted server/proxy context; client headers cannot select limiter identity. Return 429/2021 and Retry-After. Pre-auth IP throttling and post-auth user throttling are separate; no token/email as raw cache key.

## 27\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 28\. Example request / invocation

```text
POST /api/v1/authorization/role-assignment-rules
Authorization: Bearer <access-token>
Idempotency-Key: authz-example-001
Content-Type: application/json

{
  "assignerRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31410",
  "targetRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
  "scopeRule": "SAME_TENANT"
}
```

## 29\. Verification and acceptance criteria

- Concurrent same tuple creates yield one ACTIVE rule.

- Reactivation preserves original creation history and resets revoked fields, with one reactivation event.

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

- 3.6.2.6. Role Assignment Rules [[3.6.2.6. Role Assignment Rules]]

Create Role Assignment Rule: POST /api/v1/authorization/role-assignment-rules. Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.
