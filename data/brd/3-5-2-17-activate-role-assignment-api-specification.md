---
pageId: "105840910"
title: "3.5.2.17. Activate Role Assignment API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-11-01T12:29:22.906Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105840910/3.5.2.17.+Activate+Role+Assignment+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.17. Activate Role Assignment API Specification

**Table of Contents**

> **Info**
>
> **Reviewed contract for this release — reconciliation approved on 15 October 2026.** This page specifies required behavior; publication does not establish implementation or test completion. The release reconciliation recorded in 3.5.2.0 governs this page. Publication records the design; implementation and CI verification remain separate.

notef009f218f004panel\_c1

**Amendment 2026-11-01 (Built in Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A17, ADR-0066). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Section 13 (tenant hierarchy): the adapter stays unavailable.** `TENANT_HIERARCHY_PORT` remains bound to `UnavailableTenantHierarchyAdapter` (`UNAVAILABLE` for every position, `503/2020`); activating a tenant-scoped assignment still fails closed for every other caller. The HTTP route of this API stays deferred.

- **Bypassed only for the controlled invite path (built).** On the in-process `INVITATION_ASSIGNMENT_PORT`, `activate` accepts the invitation's `targetTenantId` (the column `user_invitations.target_tenant_id`). `InvitationAssignmentService.activate` with `targetTenantId` takes the tenant lifecycle lock before any Authorization lock. For exactly the role `BANK_HR_HEAD` at exactly a `TENANT` scope on that tenant, the hierarchy confirmation is replaced by a status check through `TENANT_OPERATIONAL_STATUS_PORT` (3.5.4.I2 [[3.5.4.I2. Tenant Operational Status Contract Specification]]): the tenant must be `ACTIVE` again at activation (it was checked at plan time); not `ACTIVE` means the assignment is not activated (`SCOPE_NOT_ELIGIBLE`), unreadable is `UNAVAILABLE`. `PROSPECT`, `INACTIVE`, unknown or unreadable still refuse with the typed outcomes. Region and branch positions and every other external role stay refused. See 3.5.2.15 [[3.5.2.15. Assign Role to User API Specification]] for the matching `validate` and `plan` option.

- Callers: Verify Activation MFA (3.5.1.14) for an invitation with a `target_tenant_id`. A Bank HR Head who activates can authenticate, but tenant-scoped authorization decisions keep answering `503/2020` until a real hierarchy adapter ships.

**Amendment 2026-11-01 (Built in Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A17, ADR-0066). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Section 13 (tenant hierarchy): the adapter stays unavailable.** `TENANT_HIERARCHY_PORT` remains bound to `UnavailableTenantHierarchyAdapter` (`UNAVAILABLE` for every position, `503/2020`); activating a tenant-scoped assignment still fails closed for every other caller. The HTTP route of this API stays deferred.

- **Bypassed only for the controlled invite path (built).** On the in-process `INVITATION_ASSIGNMENT_PORT`, `activate` accepts the invitation's `targetTenantId` (the column `user_invitations.target_tenant_id`). `InvitationAssignmentService.activate` with `targetTenantId` takes the tenant lifecycle lock before any Authorization lock. For exactly the role `BANK_HR_HEAD` at exactly a `TENANT` scope on that tenant, the hierarchy confirmation is replaced by a status check through `TENANT_OPERATIONAL_STATUS_PORT` ([3.5.4.I2](/wiki/spaces/IB/pages/138477578/3.5.4.I2.+Tenant+Operational+Status+Contract+Specification)): the tenant must be `ACTIVE` again at activation (it was checked at plan time); not `ACTIVE` means the assignment is not activated (`SCOPE_NOT_ELIGIBLE`), unreadable is `UNAVAILABLE`. `PROSPECT`, `INACTIVE`, unknown or unreadable still refuse with the typed outcomes. Region and branch positions and every other external role stay refused. See [3.5.2.15](/wiki/spaces/IB/pages/105840871/3.5.2.15.+Assign+Role+to+User+API+Specification) for the matching `validate` and `plan` option.

- Callers: Verify Activation MFA (3.5.1.14) for an invitation with a `target_tenant_id`. A Bank HR Head who activates can authenticate, but tenant-scoped authorization decisions keep answering `503/2020` until a real hierarchy adapter ships.

Read with 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

No request-body DTO: this endpoint does not accept a JSON body. Supply only the documented path/query selectors and headers.

### Request JSON

Not applicable — send no JSON request body. An empty object is not a required request payload.

### Response DTO

```typescript
interface AssignmentDto {
  assignmentId: string; userId: string; roleId: string;
  status: 'PENDING' | 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  validFrom: string | null; validUntil: string | null;
  sourceType: 'INVITATION' | 'ADMIN_ASSIGNMENT' | 'TEMPORARY_DELEGATION' | 'SYSTEM_BOOTSTRAP';
  sourceId: string | null; assignedAt: string; activatedAt: string | null;
  revokedAt: string | null; revokeReason: string | null; rowVersion: string;
}

interface ActivateRoleAssignmentHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: AssignmentDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Activate Role Assignment completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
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

HTTP 409 / 2015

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

HTTP 428 / 2025

```json
{
  "httpStatus": 428,
  "httpError": "Precondition Required",
  "appCode": "2025",
  "message": "Required resource precondition is missing.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

## 1\. API / Contract Name

Activate Role Assignment

## 2\. Purpose

Transition an eligible PENDING assignment to ACTIVE after authoritative onboarding/workflow prerequisites pass.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API + application service |
| API exposure | BOTH — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | POST /api/v1/authorization/role-assignments/{assignmentId}/activate |

**Release exposure: HTTP route deferred — not registered or exposed in this release.** The HTTP sections below preserve the future contract and do not authorize public administrative activation now. Trusted Identity onboarding uses the internal transaction-aware activation port, which checks source correlation, current eligibility, scopes, validity and protected policy in the caller's SQL unit of work. Approval-backed public activation remains deferred; no blanket activation of every PENDING row.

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
| If-Match | Required strong ETag from assignment read. |
| Idempotency-Key | No new replay key required; resource precondition and lifecycle semantics govern repeats. |

Bearer-only Authorization routes do not acquire an unconditional Origin requirement. Retain configured CORS, trusted proxy handling and the approved shared CSRF policy; these endpoints issue or clear no refresh cookie. Mutation responses expose ETag of the addressed resource, except role-permission writes return the parent-role ETag and scope addition returns the parent-assignment ETag.

## 9\. Path parameters

| Name | Validation |
| --- | --- |
| assignmentId | UUID, strict scalar; malformed value is 400/0001. |

## 10\. Query parameters and pagination

None; reject every query parameter.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

No JSON body. Reject body properties rather than silently accepting them.

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

Protected SUPER\_ADMIN activation requires explicit PLATFORM scope and no validUntil. A future validFrom assignment remains non-effective until its start and cannot satisfy the current permanent-administration anti-lockout invariant.

- No client status, approvalAccepted, userActivated or MFA proof flag is accepted. Identity supplies user eligibility; any required Approval capability supplies workflow evidence.

- Activation rechecks current role, at least one eligible active scope, validity window and trusted prerequisite correlation. Missing prerequisite means no mutation; no HTTP success claiming activation.

- HTTP administrative activation also revalidates current delegation rule and every scope to prevent granting authority after policy revocation. A trusted Identity activation callback verifies the original source correlation and current lifecycle/protection policy; it does not impersonate the original inviter or bypass prerequisite checks.

- REVOKED/EXPIRED cannot be revived. Already ACTIVE with matching ETag is a no-op after eligibility checks. Future validFrom alone permits ACTIVE, but runtime still enforces the start.

- The Identity activation caller can join its existing SQL transaction through an explicit unit-of-work port so user activation and eligible assignment activation cannot partially commit.

## 14\. Processing flow

1. Resolve and authorize actor/workflow; validate current assignment ETag and every prerequisite through owning ports.

2. Conditionally PENDING→ACTIVE; set activated\_at once; enqueue user invalidation and ROLE\_ASSIGNMENT\_ACTIVATED.

3. Commit with caller unit of work when present; failure rolls back all participating transitions.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignment\_scopes | Authorization-owned SQL state; only Authorization repositories may access it. |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| role\_assignment\_rules | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Canonical durable event acceptance for actual security transitions. |

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService, AssignmentLifecycleService, RoleAssignmentValidator. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

Within one SQL transaction, revalidate actor and target security state, apply the conditional/unique protected write, update required version/aggregate stamp, and durably accept Audit plus invalidation/replay obligations. Any failure rolls back all changes. No Cosmos/provider I/O inside SQL locks; dispatch after commit with retries and actionable permanent failures.

## 18\. Concurrency and preconditions

Use database uniqueness and documented security lock order, not in-memory checks. Require If-Match of the assignment; missing is 428/2025, malformed is 400/0001, stale is 412/2014. Check caller authority before revealing concurrency details. Role-permission writes atomically advance parent role permissionVersion; scope mutations update parent aggregate stamp. Anti-lockout changes serialize over the protected administration impact set.

## 19\. Idempotency and retry

A same-state lifecycle repeat with a matching current precondition produces no duplicate transition event/version change. Network retry with a stale precondition returns 412; fetch current state and reconcile rather than silently rerunning. Internal lifecycle callbacks use stable source/event identity for replay safety.

## 20\. Success status and response contract

200 OK with the platform success envelope.

```typescript
interface AssignmentDto {
  assignmentId: string; userId: string; roleId: string;
  status: 'PENDING' | 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  validFrom: string | null; validUntil: string | null;
  sourceType: 'INVITATION' | 'ADMIN_ASSIGNMENT' | 'TEMPORARY_DELEGATION' | 'SYSTEM_BOOTSTRAP';
  sourceId: string | null; assignedAt: string; activatedAt: string | null;
  revokedAt: string | null; revokeReason: string | null; rowVersion: string;
}
```

## 21\. Example response / result

```json
{
  "httpStatus": 200,
  "message": "Activate Role Assignment completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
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
| 2011 | 404 | Role assignment not found / unavailable to caller. |
| 2010 | 409 | Required approval is not complete; operation not executed. |
| 2015 | 409 | Requested lifecycle transition cannot be performed. |
| 2016 | 422 | Requested scope or validity window is not eligible. |
| 2019 | 409 | Protected-role safeguard prevents this change. |
| 2014 | 412 | Resource changed; fetch current representation and retry deliberately. |
| 2025 | 428 | Required resource precondition is missing. |

## 23\. Resource disclosure and security

Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.

## 24\. Audit events and context

For actual committed transitions publish ROLE\_ASSIGNMENT\_ACTIVATED. No-op/replay creates no duplicate transition audit. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 25\. Permission-version and current-state impact

Effective role lifecycle/permission mapping changes increment roles.permission\_version once in the same transaction. Metadata-only changes do not. Assignment/scope/rule changes invalidate affected user/rule policy state without inventing a user authorization-version column. No change revokes Identity sessions or forces login.

Next evaluation must see committed revocation/lifecycle changes. v1 baseline reads current SQL security state; cache can optimize only with coherent freshness verification of all grant dependencies. Durable post-commit invalidation is retained for recovery, but TTL or message delivery cannot authorize stale positive grants. Fail unavailable with 503 when safe state cannot be resolved.

## 26\. Rate limits and operational behavior

Use distributed atomic per-route minute counters. Read defaults: 120/IP and 60/validated user. Mutation defaults: 60/IP and 20/validated user. IP comes from trusted server/proxy context; client headers cannot select limiter identity. Return 429/2021 and Retry-After. Pre-auth IP throttling and post-auth user throttling are separate; no token/email as raw cache key.

## 27\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 28\. Example request / invocation

```text
POST /api/v1/authorization/role-assignments/{assignmentId}/activate
Authorization: Bearer <access-token>
If-Match: "<current-assignment-rowVersion>"
```

## 29\. Verification and acceptance criteria

- A forged approval flag or Identity source cannot activate an assignment.

- Activation racing expiry/revocation cannot resurrect a terminal assignment.

- Identity activation failure rolls back eligible assignment activation in the joined transaction.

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

- 3.6.2.4. User Role Assignments [[3.6.2.4. User Role Assignments]]

- 3.6.2.5. User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]]

- 3.6.2.1. Roles [[3.6.2.1. Roles]]

- 3.6.2.6. Role Assignment Rules [[3.6.2.6. Role Assignment Rules]]

Activate Role Assignment: POST /api/v1/authorization/role-assignments/{assignmentId}/activate. Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.
