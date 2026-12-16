---
pageId: "106004692"
title: "3.5.2.27. Get My Effective Capabilities API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-17T18:17:31.408Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/106004692/3.5.2.27.+Get+My+Effective+Capabilities+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.27. Get My Effective Capabilities API Specification

**Table of Contents**

> **Info**
>
> **Published design draft — awaiting CTO review.** This page specifies required behavior; publication does not establish implementation or test completion. New policy choices, proposed error allocations and configuration additions are review items in the shared decisions page.

Read with 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

No request-body DTO: this endpoint does not accept a JSON body. Supply only the documented path/query selectors and headers.

### Request JSON

Not applicable — send no JSON request body. An empty object is not a required request payload.

### Response DTO

```typescript
interface CapabilityGrantDto {
  permissionCode: string; roleId: string; assignmentId: string; scopeId: string;
  scope: { scopeType: 'PLATFORM' | 'TENANT' | 'REGION' | 'BRANCH' | 'SELF';
    tenantId: string | null; regionId: string | null; branchId: string | null };
  requiresStepUpMfa: boolean; validFrom: string | null; validUntil: string | null;
}
interface MyCapabilitiesDto { userId: string; evaluatedAt: string;
  grants: CapabilityGrantDto[]; nextCursor: string | null;
}

interface GetMyEffectiveCapabilitiesHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: MyCapabilitiesDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Get My Effective Capabilities completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
    "evaluatedAt": "2026-10-10T15:30:00.000Z",
    "grants": [
      {
        "permissionCode": "REPORT.READ",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
        "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "scopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
        "scope": {
          "scopeType": "TENANT",
          "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407",
          "regionId": null,
          "branchId": null
        },
        "requiresStepUpMfa": false,
        "validFrom": null,
        "validUntil": null
      }
    ],
    "nextCursor": null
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

Authorization 2008–2025 remain proposed review allocations in this published design draft; these examples do not change their approval or implementation status.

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

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

## 1\. API / Contract Name

Get My Effective Capabilities

## 2\. Purpose

Return scope-preserving effective grants for frontend UX and internal self-context queries without granting authority through the returned DTO.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API + application service |
| API exposure | BOTH — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | GET /api/v1/authorization/me/capabilities |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | None beyond valid unrestricted self authentication |
| Scope | Self only: actor.userId from the current validated principal; no userId or tenant targeting. |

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

limit (1–100, default 100), cursor (optional opaque canonical continuation, max 2048 ASCII characters); reject all other query properties.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

No JSON body. Reject body properties rather than silently accepting them.

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- No administrative read permission is required, avoiding a circular bootstrap dependency for users with no grants. A valid unrestricted user with no effective grants receives 200 with grants=\[\].

- Preserve permission+assignment+scope association. Do not independently union all permissions and all scopes: REPORT.READ in BANK\_A plus USER.UPDATE in BANK\_B does not permit USER.UPDATE in BANK\_A.

- Pagination uses a deterministic tuple (permissionCode,assignmentId,scopeId) and re-evaluates current state on every page. Cursor is not a capability proof and no module-specific signing secret is introduced. A changed grant set can require the client to restart discovery; it never delays backend revocation.

- Do not apply administrative action MFA gates merely to read own capability metadata. requiresStepUpMfa describes later operation assurance; capability presence is not permission to skip MFA.

- Restricted mustChangePassword sessions receive 403/1043 at the global guard; /identity/me is their allowed minimal bootstrap projection.

- Frontend refreshes capabilities after relevant changes or a 403; do not force logout for ordinary permission changes. Clear authentication on 401/1020.

- If AUTHORIZATION\_FRONTEND\_CAPABILITY\_PROJECTION\_ENABLED, AUTHORIZATION\_FRONTEND\_INCLUDE\_PERMISSIONS or AUTHORIZATION\_FRONTEND\_INCLUDE\_SCOPES is false, return 409/2022, Requested Authorization feature is disabled. Never represent a disabled projection as successful empty grants. A fully enabled projection with no effective grants returns a valid empty 200 response.

## 14\. Processing flow

1. Authenticate the actor and resolve the required read authority from current eligible assignments.

2. Resolve resource visibility and safe filters through current SQL and owning-module ports.

3. Read a consistent projection; apply scope filtering before joins, counts and paging.

4. Return only documented DTO fields with no-store and current resource concurrency token where applicable.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| permissions | Authorization-owned SQL state; only Authorization repositories may access it. |
| role\_permissions | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignment\_scopes | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Operational read telemetry; no immutable event for every ordinary catalogue/poll read. |

## 16\. Configuration and utilities

AUTHORIZATION\_FRONTEND\_CAPABILITY\_PROJECTION\_ENABLED, AUTHORIZATION\_FRONTEND\_INCLUDE\_PERMISSIONS, AUTHORIZATION\_FRONTEND\_INCLUDE\_SCOPES. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService, EffectiveAuthorizationResolver, AuthorizationCapabilityProjectionService, AssignmentEligibilityEvaluator. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

Read-only consistent projection. No assignment activation/expiry housekeeping or hidden grant mutation occurs as a side effect of this read. Revalidate current visibility before exposing data if relevant authoritative state changed during the query; do not fabricate empty results from dependency failures.

## 18\. Concurrency and preconditions

Read row\_version as an opaque base64 8-byte SQL token where the DTO contains it. rowVersion is not permissionVersion and is never a claim of access. Lists use stable ordering with UUID tie-breakers.

## 19\. Idempotency and retry

Repeated GETs return current state. Do not issue tokens, renew cookies, activate assignments or treat previous frontend projection as authority.

## 20\. Success status and response contract

200 OK with the platform success envelope.

```typescript
interface CapabilityGrantDto {
  permissionCode: string; roleId: string; assignmentId: string; scopeId: string;
  scope: { scopeType: 'PLATFORM' | 'TENANT' | 'REGION' | 'BRANCH' | 'SELF';
    tenantId: string | null; regionId: string | null; branchId: string | null };
  requiresStepUpMfa: boolean; validFrom: string | null; validUntil: string | null;
}
interface MyCapabilitiesDto { userId: string; evaluatedAt: string;
  grants: CapabilityGrantDto[]; nextCursor: string | null;
}
```

## 21\. Example response / result

```json
{
  "httpStatus": 200,
  "message": "Get My Effective Capabilities completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
    "evaluatedAt": "2026-10-10T15:30:00.000Z",
    "grants": [
      {
        "permissionCode": "REPORT.READ",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
        "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "scopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
        "scope": {
          "scopeType": "TENANT",
          "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407",
          "regionId": null,
          "branchId": null
        },
        "requiresStepUpMfa": false,
        "validFrom": null,
        "validUntil": null
      }
    ],
    "nextCursor": null
  }
}
```

## 22\. Errors / non-ALLOW results

New Authorization numbers below are proposed review allocations; verify and register centrally before implementation. No raw SQL details, tenant membership, internal deny reason, policy witness or security counters are exposed.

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
| 2022 | 409 | Requested Authorization feature is disabled. |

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
GET /api/v1/authorization/me/capabilities
Authorization: Bearer <access-token>
```

## 29\. Verification and acceptance criteria

- Two banks with disjoint permission grants stay disjoint in the response.

- A warmed cache cannot retain revoked scope/permission or an expired temporary assignment.

- A user with zero assignments gets a valid empty projection, while a restricted user gets 1043.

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

- 3.6.2.1. Roles [[3.6.2.1. Roles]]

- 3.6.2.2. Permissions [[3.6.2.2. Permissions]]

- 3.6.2.3. Role Permissions [[3.6.2.3. Role Permissions]]

- 3.6.2.4. User Role Assignments [[3.6.2.4. User Role Assignments]]

- 3.6.2.5. User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]]

Get My Effective Capabilities: GET /api/v1/authorization/me/capabilities. Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.

## Cursor serialization contract

Use the complete deterministic sort tuple (permissionCode, assignmentId, scopeId), not permissionCode alone. The opaque cursor is unpadded base64url of UTF-8 JSON containing exactly a three-string array in that order, for example \["REPORT.READ","7ed1b478-f3d8-466f-9216-3e10eaa31404","7ed1b478-f3d8-466f-9216-3e10eaa31405"\]. Encode with no JSON whitespace; UUID strings use canonical lowercase form. Decode strictly and require re-encoding equality to the submitted cursor. Reject padding, invalid alphabet/UTF-8/JSON/tuple length/types/noncanonical UUIDs or excess input length with 400/0001. Retain the documented 2048-character bound.

The cursor is an untrusted exclusive lower bound, never a grant or actor selector. Each page is scoped to the current authenticated user and re-evaluates current grants; parameterize the tuple comparison and fetch limit+1. Return nextCursor from the last returned tuple only when another visible item exists, otherwise null. Concurrent grant changes can require a fresh first-page read; do not cache a stale ALLOW. No signing secret or cross-page snapshot guarantee is introduced. If the implementation uses a different serialization, reconcile it to this exact contract and test multiple scopes for one permission before merge.

## User Management and My Team navigation

The feature introduces USER\_MANAGEMENT.TEAM.READ as a distinct capability for My Team. A Sales Executive can receive it for self-only workload without receiving USER.READ or USER.INVITE. Directory visibility and row actions require their own current business cohort/target policy; capabilities are UI hints, not a substitute for server authorization. A Head's broad directory access does not expose another branch's workload or confer Edit/Invite authority. No new capability endpoint or fabricated role-name shortcut is introduced.
