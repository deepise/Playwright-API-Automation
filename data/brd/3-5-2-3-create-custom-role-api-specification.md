---
pageId: "105906296"
title: "3.5.2.3. Create Custom Role API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-16T02:24:06.148Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105906296/3.5.2.3.+Create+Custom+Role+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.3. Create Custom Role API Specification

**Table of Contents**

> **Info**
>
> **Reviewed contract for this release — reconciliation approved on 15 October 2026 (3.5.2.0 §9).** This page specifies required behavior; publication does not establish implementation or test completion. The release reconciliation recorded in 3.5.2.0 §9 governs this page. Publication records the design; implementation and CI verification remain separate.

Read with 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface CreateCustomRoleRequestDto {
  roleCode: string; roleName: string; description?: string | null; roleCategory: 'INTERNAL' | 'EXTERNAL';
}
```

Only these body fields are accepted. UUIDs, bounds, enum values, date ordering and required-property rules are validated as specified below; unknown properties are rejected. Optional means omitted, and null is accepted only where explicitly typed.

### Request JSON

```json
{
  "roleCode": "BANK_FINANCE_REVIEWER",
  "roleName": "Bank Finance Reviewer",
  "roleCategory": "EXTERNAL",
  "description": "Read financial reports within assigned scopes"
}
```

### Response DTO

```typescript
interface RoleDto {
  roleId: string; roleCode: string; roleName: string; description: string | null;
  roleCategory: 'INTERNAL' | 'EXTERNAL'; roleOrigin: 'SYSTEM' | 'CUSTOM';
  status: 'ACTIVE' | 'INACTIVE'; isProtected: boolean; permissionVersion: number;
  createdAt: string; updatedAt: string; rowVersion: string;
}

interface CreateCustomRoleHttpResponseDto {
  httpStatus: 201;
  message: string;
  traceId: string;
  data: RoleDto;
}
```

### Response JSON

```json
{
  "httpStatus": 201,
  "message": "Create Custom Role completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "roleCode": "BANK_FINANCE_REVIEWER",
    "roleName": "Bank Finance Reviewer",
    "description": "Read financial reports within assigned scopes",
    "roleCategory": "EXTERNAL",
    "roleOrigin": "CUSTOM",
    "status": "ACTIVE",
    "isProtected": false,
    "permissionVersion": 1,
    "createdAt": "2026-10-10T15:30:00.000Z",
    "updatedAt": "2026-10-10T15:30:00.000Z",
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

### HTTP 428 / 2025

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

HTTP 409 / 2003

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "2003",
  "message": "Role code already exists",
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

Create Custom Role

## 2\. Purpose

Create a reusable global CUSTOM role definition; permissions and delegation rules are configured separately.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API + application service |
| API exposure | BOTH — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | POST /api/v1/authorization/roles |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.ROLE.CREATE |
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
| Idempotency-Key | Required. 1–100 characters from \[A-Za-z0-9.\_:-\]. Missing is 428/2025; malformed, empty or repeated is 400/0001. Recorded in the shared durable idempotency ledger. |
| Location / ETag (response) | `Location: /api/v1/authorization/roles/{roleId}` and the new role's strong ETag. An exact replay returns the original status, body, Location and ETag. |

Bearer-only Authorization routes do not acquire an unconditional Origin requirement. Retain configured CORS, trusted proxy handling and the approved shared CSRF policy; these endpoints issue or clear no refresh cookie. Mutation responses expose ETag of the addressed resource, except role-permission writes return the parent-role ETag and scope addition returns the parent-assignment ETag.

## 9\. Path parameters

None.

## 10\. Query parameters and pagination

None; reject every query parameter.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

| Field | Required | Validation / meaning |
| --- | --- | --- |
| roleCode | required | ASCII uppercase ^\[A-Z\]\[A-Z0-9\_\]{0,99}$; immutable and globally unique; reject rather than silently rename. |
| roleName | required | Trimmed Unicode display name, 1–150 characters. |
| description | optional | String up to 500 characters or null. |
| roleCategory | required | INTERNAL or EXTERNAL; category describes intended population, not assignment scope. |

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- The server fixes `roleOrigin=CUSTOM`, `status=ACTIVE`, `isProtected=false` and `permissionVersion=1`.

- Any other body property is rejected with 400/0001. That includes `roleOrigin` (SYSTEM or otherwise), `isProtected`, `status`, `permissionVersion`, `rowVersion`, any permission/grant/assignment/rule data, `tenantId` and audit fields.

- Creating a custom role grants nothing to anyone. The role has zero permission mappings, no assignments (not even to the creator) and no delegation rules. Permissions come only through Grant Permission to Role (3.5.2.10).

- `roleCode` is unique across every role, SYSTEM or CUSTOM, in any status. A collision is 409/2003, decided by the database unique index; a role is never silently renamed.

- Do not infer read-only behavior from the role name, and do not create an isReadOnly flag.

**Custom-role switches.** Two switches with two meanings, both evaluated after operation authority:

| Operation on a CUSTOM role | `AUTHORIZATION_CUSTOM_ROLE_CREATION_ENABLED=false` | `AUTHORIZATION_CUSTOM_ROLES_ENABLED=false` (creation and use) |
| --- | --- | --- |
| Create Custom Role (3.5.2.3) | 409/2022 | 409/2022 |
| Update Role metadata (3.5.2.4) | allowed | allowed (safe metadata maintenance) |
| Activate Role (3.5.2.5) | allowed | 409/2022 (no new effective activation) |
| Deactivate Role (3.5.2.6) | allowed | allowed |
| Grant Permission to Role (3.5.2.10) | allowed | 409/2022 (no permission expansion) |
| Revoke Permission from Role (3.5.2.11) | allowed | allowed |
| Reads (3.5.2.2, .12, List Roles) | allowed | allowed |

`AUTHORIZATION_CUSTOM_ROLE_PERMISSION_ASSIGNMENT_ENABLED=false` also refuses a grant on a CUSTOM role (409/2022). It never blocks revocation.

**Runtime evaluation while use is off.** An existing ACTIVE assignment of a custom role grants nothing: the role is evaluated as unavailable (fail closed). Its grants disappear from authorization decisions and from Get My Effective Capabilities. No row is changed. Turning the switch back on restores only assignments that are still valid.

## 14\. Processing flow

1. Authenticate; validate the body and the Idempotency-Key.

2. Authorize ROLE.CREATE through an eligible PLATFORM-scoped assignment, then the step-up assurance it requires (403/2008, 403/2009).

3. Look up the idempotency key. An exact replay revalidates current authority and returns the original receipt. The same key with a different request is 409/2023.

4. Check the custom-role switches (409/2022).

5. In one transaction: reserve the key, insert the role (a unique violation is 409/2003), accept ROLE\_CREATED, store the receipt, commit.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Canonical durable event acceptance for actual security transitions. |

## 16\. Configuration and utilities

`AUTHORIZATION_CUSTOM_ROLES_ENABLED` and `AUTHORIZATION_CUSTOM_ROLE_CREATION_ENABLED` (both must be true; see the §13 matrix). `AUTHORIZATION_API_IDEMPOTENCY_TTL_HOURS` (24) governs receipt retention. The API bounds and throttles in 3.5.2.0 §4, approved where §9 says so, apply to this endpoint and are validated at startup. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService, ProtectedRolePolicyEvaluator. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

The transaction runs at READ COMMITTED; NOLOCK and READ UNCOMMITTED are never used. Inside one SQL transaction, the operation:

1. acquires the locks §18 lists, in canonical order;

2. revalidates the actor's authority and the target's security state from committed data;

3. applies the conditional write (row-version compare-and-set or database uniqueness);

4. advances `rowVersion`/`permissionVersion` as §25 requires;

5. durably accepts the canonical Audit event and, where this API requires one, the idempotency receipt.

Any failure rolls back all of it. No cache-invalidation message is part of this contract. No Cosmos or provider I/O happens inside SQL locks.

## 18\. Concurrency and preconditions

There is no pre-existing resource, so there is no If-Match. Concurrent creations of the same `roleCode` serialize on the database unique index: exactly one succeeds and the rest get 409/2003. Requests under the same Idempotency-Key serialize on the ledger reservation in the creating transaction. A lock that is not granted in time is 503/2020.

Creation cannot reduce any administration path, so it takes none of the protected-continuity or hierarchy locks (proof rule (a)).

Role-permission writes atomically advance parent role permissionVersion; scope mutations update parent aggregate stamp. Anti-lockout changes serialize over the protected administration impact set.

## 19\. Idempotency and retry

Creation requires a shared durable idempotency record keyed by actor, operation and key, with a fingerprint of the normalized body. An exact replay first revalidates current authority (ROLE.CREATE at PLATFORM scope plus required assurance). It then returns the original 201 status, body, Location and ETag, with no second role, Audit event or version change. The same key with a different body is 409/2023. The receipt commits atomically with the role. A failed or refused creation leaves no receipt. Completed receipts are kept for 24 hours; in-flight records are never age-deleted. Same-key/same-request replay returns the original accepted result after current authority is revalidated; no duplicate audits, version increments or grants. Different body returns 409/2023. Atomic reservation/result storage and 24-hour retention are release prerequisites.

## 20\. Success status and response contract

201 Created, with `Location: /api/v1/authorization/roles/{roleId}` and the new role's strong ETag. `data` is the RoleDto with `roleOrigin=CUSTOM`, `status=ACTIVE`, `isProtected=false` and `permissionVersion=1`.

```typescript
interface RoleDto {
  roleId: string; roleCode: string; roleName: string; description: string | null;
  roleCategory: 'INTERNAL' | 'EXTERNAL'; roleOrigin: 'SYSTEM' | 'CUSTOM';
  status: 'ACTIVE' | 'INACTIVE'; isProtected: boolean; permissionVersion: number;
  createdAt: string; updatedAt: string; rowVersion: string;
}
```

## 21\. Example response / result

```json
{
  "httpStatus": 201,
  "message": "Create Custom Role completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "roleCode": "BANK_FINANCE_REVIEWER",
    "roleName": "Bank Finance Reviewer",
    "description": "Read financial reports within assigned scopes",
    "roleCategory": "EXTERNAL",
    "roleOrigin": "CUSTOM",
    "status": "ACTIVE",
    "isProtected": false,
    "permissionVersion": 1,
    "createdAt": "2026-10-10T15:30:00.000Z",
    "updatedAt": "2026-10-10T15:30:00.000Z",
    "rowVersion": "AAAAAAAAAAE="
  }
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
| 2003 | 409 | Role code already exists (existing semantic). |
| 2022 | 409 | Requested Authorization feature is disabled. |
| 2023 | 409 | Idempotency key reused for a different request. |
| 0003 | 413 | Request payload too large |
| 2025 | 428 | Required request precondition is missing (Idempotency-Key). |

## 23\. Resource disclosure and security

Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.

## 24\. Audit events and context

For actual committed transitions publish ROLE\_CREATED. No-op/replay creates no duplicate transition audit. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 25\. Permission-version and current-state impact

Creation inserts the role with `permissionVersion=1` and an initial `rowVersion`. Nothing is incremented. `AUTHORIZATION_PERMISSION_VERSIONING_ENABLED` is retired (one startup warning naming the key, never its value). No change revokes Identity sessions or forces login.

This release evaluates current SQL security state on every authorization decision. No positive-grant cache exists, so no cache invalidation is performed or claimed. Fail with 503/2020 when safe state cannot be resolved.

## 26\. Rate limits and operational behavior

Use distributed atomic per-route minute counters. Read defaults: 120/IP and 60/validated user. Mutation defaults: 60/IP and 20/validated user. IP comes from trusted server/proxy context; client headers cannot select limiter identity. Return 429/2021 and Retry-After. Pre-auth IP throttling and post-auth user throttling are separate; no token/email as raw cache key.

## 27\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 28\. Example request / invocation

```text
POST /api/v1/authorization/roles
Authorization: Bearer <access-token>
Idempotency-Key: authz-example-001
Content-Type: application/json

{
  "roleCode": "BANK_FINANCE_REVIEWER",
  "roleName": "Bank Finance Reviewer",
  "roleCategory": "EXTERNAL",
  "description": "Read financial reports within assigned scopes"
}
```

## 29\. Verification and acceptance criteria

- Concurrent same-code creates yield one role and one ROLE\_CREATED; the loser gets 2003.

- -   Attempts to set SYSTEM origin, protection, status or versions, or to inject permission, assignment or rule data, are 400/0001.

    - Either custom-role switch false gives 409/2022, with no row, no Audit event and no receipt.

    - The same key and body returns the original 201, Location and ETag with no second ROLE\_CREATED. A different body under the key is 409/2023. A missing key is 428/2025.

    - Force an Audit or idempotency-receipt persistence failure and verify rollback.

    - After creation the creator's capabilities are unchanged.

- Validate structural errors, missing permission, stale/revoked principal, resource disclosure and dependency outage behavior.

- Force audit/idempotency/invalidation persistence failure and verify transaction rollback; inspect stored canonical audit shape.

- Test current actor permission/rule/scope being revoked concurrently with the protected mutation, plus stale ETag and replay handling.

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

- 3.6.2.1. Roles [[3.6.2.1. Roles]]

Create Custom Role: POST /api/v1/authorization/roles. Authenticate through Identity; enforce current permission + scoped assignment + policy. Reviewed for this release (3.5.2.0 §9); implement and validate separately.
