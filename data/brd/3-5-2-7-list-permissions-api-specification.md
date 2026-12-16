---
pageId: "106004519"
title: "3.5.2.7. List Permissions API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-16T02:23:53.921Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/106004519/3.5.2.7.+List+Permissions+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.7. List Permissions API Specification

**Table of Contents**

> **Info**
>
> **Reviewed contract for this release — reconciliation approved on 15 October 2026 (3.5.2.0 §9).** This page specifies required behavior; publication does not establish implementation or test completion. The release reconciliation recorded in 3.5.2.0 §9 governs this page. Publication records the design; implementation and CI verification remain separate.

Read with 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

No request-body DTO: this endpoint does not accept a JSON body. Supply only the documented path/query selectors and headers.

### Request JSON

Not applicable — send no JSON request body. An empty object is not a required request payload.

### Response DTO

```typescript
interface PermissionDto {
      permissionId: string; permissionCode: string; permissionName: string;
      description: string | null; resourceCode: string; actionCode: string;
      status: 'ACTIVE' | 'INACTIVE'; isSensitive: boolean; requiresStepUpMfa: boolean;
    }
    interface PageMetaDto { page: number; limit: number; total: number; }
    // total counts only records visible to this actor. An empty result is data: [].

    interface ListPermissionsHttpResponseDto {
      httpStatus: 200;
      message: string;
      traceId: string;
      data: PermissionDto[];
      meta: PageMetaDto;
    }
```

### Response JSON

```json
{
      "httpStatus": 200,
      "message": "List Permissions completed",
      "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
      "data": [
        {
          "permissionId": "7ed1b478-f3d8-466f-9216-3e10eaa31402",
          "permissionCode": "REPORT.READ",
          "permissionName": "Read Reports",
          "description": "Read authorized reports",
          "resourceCode": "REPORT",
          "actionCode": "READ",
          "status": "ACTIVE",
          "isSensitive": false,
          "requiresStepUpMfa": false
        }
      ],
      "meta": { "page": 1, "limit": 20, "total": 1 }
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

Use the reviewed error mappings in 3.5.2.0 (§3, §8 and §9). That includes 2003, 2004 and 2006, approved by §9 on 15 October 2026, and the 2025 precondition extension. Repository registration and tests must match this contract.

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

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

## 1\. API / Contract Name

List Permissions

## 2\. Purpose

Return the governed system-defined permission catalogue for configuration; no arbitrary definitions can be created through this API.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API |
| API exposure | PUBLIC — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | GET /api/v1/authorization/permissions |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.PERMISSION.READ |
| Scope | Catalogue read: the required permission must be contributed by an eligible assignment with an explicit valid scope. This permits shared role/permission metadata visibility, not platform mutation, assignment visibility, tenant discovery or counts. |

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

None.

## 10\. Query parameters and pagination

page, limit, search, resourceCode, actionCode, status, isSensitive, requiresStepUpMfa; sort=permissionCode or -permissionCode (default permissionCode).

- **Paging.** `page` ≥ 1 (default 1). `limit` is 1 to `AUTHORIZATION_API_PAGE_MAX` (100), default `AUTHORIZATION_API_PAGE_DEFAULT` (20).

- **Validation.** Each parameter is a single scalar. Repeated parameters, unknown names, unsupported sort values and malformed values are 400/0001. Booleans accept only the literals `true` and `false`.

- **Status.** Exactly one of ACTIVE (default) or INACTIVE; there is no implicit ALL mode.

- **Search.** A literal, parameterized, LIKE-escaped match within `permissionCode` or `permissionName` (D10).

- **Unknown codes.** A well-formed `resourceCode`/`actionCode` that matches nothing returns 200 with `data: []` and `meta.total: 0`.

- **Order.** Stable: `permissionCode` ascending, or descending with `-permissionCode`, with `permissionId` as the tie-breaker.

- **Consistency.** Authority is decided before any read. Count and items come from one consistent snapshot. Pagination between requests is not a frozen export.

Reject repeated parameters, unsupported sort/filter names and unknown properties. Filter authorization before counting and paging. Count and items use one consistent read snapshot; pagination between requests is not a frozen export.

## 11\. Request body / input contract

| Field | Required | Validation / meaning |
| --- | --- | --- |
| search | optional | Trimmed literal string, 1–150 characters. |
| resourceCode / actionCode | optional | Exact stable code, 1–100 ASCII code characters; unknown code yields an empty filtered result. |
| isSensitive / requiresStepUpMfa | optional | Single literal true or false; repeated or malformed values rejected. |
| status | optional | ACTIVE (default) or INACTIVE. |

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- Return permission security metadata explicitly; isSensitive and requiresStepUpMfa have different meanings. Do not infer one from the other.

- Only seeded, executable system permission definitions can grant capabilities. Catalogue reflection must not expose unrelated constants or configuration.

## 14\. Processing flow

1. Authenticate the actor and resolve the required read authority from current eligible assignments.

2. Resolve resource visibility and safe filters through current SQL and owning-module ports.

3. Read a consistent projection; apply scope filtering before joins, counts and paging.

4. Return only documented DTO fields with no-store and current resource concurrency token where applicable.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| permissions | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Operational read telemetry; no immutable event for every ordinary catalogue/poll read. |

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. The API bounds and throttles in 3.5.2.0 §4, approved where §9 says so, apply to this endpoint and are validated at startup. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

The route uses its own distributed per-IP and per-user read quotas (`AUTHORIZATION_API_READ_RATE_IP_PER_MINUTE` 120, `AUTHORIZATION_API_READ_RATE_USER_PER_MINUTE` 60, 429/2021 with Retry-After) instead of the generic platform throttle.

## 17\. Transaction boundary

Read-only consistent projection. No assignment activation/expiry housekeeping or hidden grant mutation occurs as a side effect of this read. Revalidate current visibility before exposing data if relevant authoritative state changed during the query; do not fabricate empty results from dependency failures.

## 18\. Concurrency and preconditions

Read row\_version as an opaque base64 8-byte SQL token where the DTO contains it. rowVersion is not permissionVersion and is never a claim of access. Lists use stable ordering with UUID tie-breakers.

## 19\. Idempotency and retry

Repeated GETs return current state. Do not issue tokens, renew cookies, activate assignments or treat previous frontend projection as authority.

## 20\. Success status and response contract

200 OK with the platform success envelope. `data` is an array of PermissionDto, and `meta {page, limit, total}` is at the top level (ADR-0051; the same envelope as List Roles 3.5.2.1 and List Role Permissions 3.5.2.9).

```typescript
interface PermissionDto {
  permissionId: string; permissionCode: string; permissionName: string;
  description: string | null; resourceCode: string; actionCode: string;
  status: 'ACTIVE' | 'INACTIVE'; isSensitive: boolean; requiresStepUpMfa: boolean;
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
      "message": "List Permissions completed",
      "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
      "data": [
        {
          "permissionId": "7ed1b478-f3d8-466f-9216-3e10eaa31402",
          "permissionCode": "REPORT.READ",
          "permissionName": "Read Reports",
          "description": "Read authorized reports",
          "resourceCode": "REPORT",
          "actionCode": "READ",
          "status": "ACTIVE",
          "isSensitive": false,
          "requiresStepUpMfa": false
        }
      ],
      "meta": { "page": 1, "limit": 20, "total": 1 }
    }
```

## 22\. Errors / non-ALLOW results

Apply the reviewed error allocations in 3.5.2.0 (§3, §8 and §9) and reconcile the repository registry without renumbering or collisions. No raw SQL details, tenant membership, internal deny reason, policy witness or security counters are exposed.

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

## 23\. Resource disclosure and security

Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.

## 24\. Audit events and context

Ordinary reads use operational request telemetry; do not create an immutable event per catalogue/capability poll. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 25\. Permission-version and current-state impact

Authorization evaluation is read-only and never increments a version.

The next evaluation must see committed revocation and lifecycle changes. This release evaluates current SQL security state on every authorization decision. No positive-grant cache exists, so no cache invalidation is performed or claimed. Any future cache needs a separately reviewed freshness design for every grant dependency, and TTL or message delivery can never authorize a stale positive grant. Fail with 503/2020 when safe state cannot be resolved.

## 26\. Rate limits and operational behavior

Use distributed atomic per-route minute counters. Read defaults: 120/IP and 60/validated user. Mutation defaults: 60/IP and 20/validated user. IP comes from trusted server/proxy context; client headers cannot select limiter identity. Return 429/2021 and Retry-After. Pre-auth IP throttling and post-auth user throttling are separate; no token/email as raw cache key.

## 27\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 28\. Example request / invocation

```text
GET /api/v1/authorization/permissions
Authorization: Bearer <access-token>
```

## 29\. Verification and acceptance criteria

- Read-only support can inspect metadata but cannot grant permissions.

- Inactive definitions can be inspected when requested but cannot contribute effective grants.

- Validate structural errors, missing permission, stale/revoked principal, resource disclosure and dependency outage behavior.

These are required implementation tests, not tests executed by publishing this documentation.

## 30\. Developer guidelines and dependencies

Keep controllers thin and domain orchestration in Authorization. Other modules use ports/application contracts, never Authorization tables or loopback HTTP. Use server-owned UTC clock, deterministic scope shape, current-state eligibility, database concurrency guards and canonical durable Audit. Complete the 3.5.2.0 §9 implementation gates (error registry, validated configuration, SQL concurrency methods, owning-module ports) before exposing this API.

## 31\. Source documents and contract summary

- 3.5.2. RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]

- 3.3.3.1. Code Constants [[3.3.3.1. Code Constants]]

- 3.3.3.2. Non-Secret Config [[3.3.3.2. Non-Secret Config]]

- 3.3.3.3. Secret Config [[3.3.3.3. Secret Config]]

- 3.4.3.1. Authorization Module Utilities [[3.4.3.1. Authorization Module Utilities]]

- 3.7.2. Permission Data Seeder [[3.7.2. Permission Data Seeder]]

- 3.6.2.2. Permissions [[3.6.2.2. Permissions]]

List Permissions: GET /api/v1/authorization/permissions. Authenticate through Identity; enforce current permission + scoped assignment + policy. Reviewed for this release (3.5.2.0 §9); implement and validate separately.
