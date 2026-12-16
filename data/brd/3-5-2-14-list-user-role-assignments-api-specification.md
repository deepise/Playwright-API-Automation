---
pageId: "106102928"
title: "3.5.2.14. List User Role Assignments API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-15T03:10:05.840Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/106102928/3.5.2.14.+List+User+Role+Assignments+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.14. List User Role Assignments API Specification

**Table of Contents**

> **Info**
>
> **Reviewed contract for this release — reconciliation approved on 15 October 2026.** This page specifies required behavior; publication does not establish implementation or test completion. The release reconciliation recorded in 3.5.2.0 governs this page. Publication records the design; implementation and CI verification remain separate.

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
interface PageDto<T> {
  items: T[]; page: number; limit: number; total: number;
}
// total counts only records visible to this actor. An empty result is items: [].

interface ListUserRoleAssignmentsHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: PageDto<AssignmentDto>;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "List User Role Assignments completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "items": [
      {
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
    ],
    "page": 1,
    "limit": 20,
    "total": 1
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

HTTP 404 / 2011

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

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

## 1\. API / Contract Name

List User Role Assignments

## 2\. Purpose

Return administratively visible role assignments for one target user; self capability projection remains a separate endpoint.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API + application service |
| API exposure | BOTH — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | GET /api/v1/authorization/users/{userId}/role-assignments |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.ASSIGNMENT.READ |
| Scope | Scoped read: return only assignment/scope records covered by the actor’s administrative read permission; targetUserId alone and an active-tenant header prove no authority. Scope filtering applies before paging, joins, counts and response projection. |

Every required permission must itself have eligible scope coverage. Composite permissions are AND, not OR. Normal application logic never authorizes from a role name.

## 6\. Delegation and protected-role policy

A delegation rule is not a general permission grant. Catalogue/resource visibility does not imply power to assign, modify or deactivate the referenced role.

## 7\. Step-up MFA and approval

Read current permission metadata and applicable policy; apply MFA only when the required read permission/policy requires it. Reading own capabilities returns assurance requirements for future operations and does not itself trigger an action’s step-up challenge.

## 8\. Request and response headers

| Header | Behavior |
| --- | --- |
| Authorization | Bearer access token required. |
| x-correlation-id | Optional valid UUID; response traceId and x-correlation-id use trusted request context. |
| Cache-Control | Response no-store; no shared intermediary cache of administrative data or capabilities. |

Bearer-only Authorization routes do not acquire an unconditional Origin requirement. Retain configured CORS, trusted proxy handling and the approved shared CSRF policy; these endpoints issue or clear no refresh cookie. Mutation responses expose ETag of the addressed resource, except role-permission writes return the parent-role ETag and scope addition returns the parent-assignment ETag.

## 9\. Path parameters

| Name | Validation |
| --- | --- |
| userId | UUID, strict scalar; malformed value is 400/0001. |

## 10\. Query parameters and pagination

page, limit, roleId, status (default ACTIVE); sort=assignedAt or -assignedAt (default -assignedAt).

Administrative lists use page≥1 (default 1), limit=1–100 (default 20), with a deterministic ID tie-breaker. Reject repeated parameters, unsupported sort/filter names and unknown properties. Filter authorization before counting and paging. Count and items use one consistent read snapshot; pagination between requests is not a frozen export.

Accept exactly one scalar `status`, default `ACTIVE`; there is no implicit ALL mode. Reject repeated parameters, unknown parameter names and unsupported status values with 400/0001. A syntactically valid UUID role filter that matches no role returns 200 with an empty page and visible total 0, without a separate existence disclosure. Retain this endpoint's documented sort and stable UUID tie-breaker; apply visibility before paging and totals.

## 11\. Request body / input contract

No JSON body. Reject body properties rather than silently accepting them.

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- After actor authority, resolve Identity-owned existence/eligibility and independently establish target visibility through the owning User Management hierarchy or Tenant Management membership port. Existing assignments alone do not establish visibility. A foreign or absent user returns the same safe 404/2026.

- Do not automatically allow this administrative API merely because userId equals the actor. A user without ASSIGNMENT.READ can use /me/capabilities.

- Each result contains only safe assignment fields; users with no visible assignments return an empty page if the target user is independently visible to this actor.

## 14\. Processing flow

1. Authenticate the actor and resolve the required read authority from current eligible assignments.

2. Resolve resource visibility and safe filters through current SQL and owning-module ports.

3. Read a consistent projection; apply scope filtering before joins, counts and paging.

4. Return only documented DTO fields with no-store and current resource concurrency token where applicable.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignment\_scopes | Authorization-owned SQL state; only Authorization repositories may access it. |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Operational read telemetry; no immutable event for every ordinary catalogue/poll read. |

If this operation needs authoritative tenant/region/branch eligibility, hierarchy or membership and the Tenant Management port is unavailable or not implemented, return 503/2020. Do not replace this failure with an empty result, 404, fabricated relationship or mock authorization. This is dependency-sensitive: an independently authorized PLATFORM/SELF operation or a global rule-catalogue read that needs no organizational validation remains available. A PLATFORM grant does not waive a required target-visibility check.

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

Read-only consistent projection. No assignment activation/expiry housekeeping or hidden grant mutation occurs as a side effect of this read. Revalidate current visibility before exposing data if relevant authoritative state changed during the query; do not fabricate empty results from dependency failures.

## 18\. Concurrency and preconditions

Read row\_version as an opaque base64 8-byte SQL token where the DTO contains it. rowVersion is not permissionVersion and is never a claim of access. Lists use stable ordering with UUID tie-breakers.

## 19\. Idempotency and retry

Repeated GETs return current state. Do not issue tokens, renew cookies, activate assignments or treat previous frontend projection as authority.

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
interface PageDto<T> {
  items: T[]; page: number; limit: number; total: number;
}
// total counts only records visible to this actor. An empty result is items: [].
```

## 21\. Example response / result

```json
{
  "httpStatus": 200,
  "message": "List User Role Assignments completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "items": [
      {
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
    ],
    "page": 1,
    "limit": 20,
    "total": 1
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
| 2026 | 404 | User not found or unavailable to caller |

## 23\. Resource disclosure and security

Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.

## 24\. Audit events and context

Ordinary reads use operational request telemetry; do not create an immutable event per catalogue/capability poll. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 25\. Permission-version and current-state impact

Authorization evaluation is read-only and never increments a version.

Next evaluation must see committed revocation/lifecycle changes. v1 baseline reads current SQL security state; cache can optimize only with coherent freshness verification of all grant dependencies. Durable post-commit invalidation is retained for recovery, but TTL or message delivery cannot authorize stale positive grants. Fail unavailable with 503 when safe state cannot be resolved.

## 26\. Rate limits and operational behavior

Use distributed atomic per-route minute counters. Read defaults: 120/IP and 60/validated user. Mutation defaults: 60/IP and 20/validated user. IP comes from trusted server/proxy context; client headers cannot select limiter identity. Return 429/2021 and Retry-After. Pre-auth IP throttling and post-auth user throttling are separate; no token/email as raw cache key.

## 27\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 28\. Example request / invocation

```text
GET /api/v1/authorization/users/{userId}/role-assignments
Authorization: Bearer <access-token>
```

## 29\. Verification and acceptance criteria

- Self access without administrative permission is denied.

- A partially visible multi-scope assignment does not reveal hidden organizational IDs.

- Validate structural errors, missing permission, stale/revoked principal, resource disclosure and dependency outage behavior.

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

List User Role Assignments: GET /api/v1/authorization/users/{userId}/role-assignments. Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.
