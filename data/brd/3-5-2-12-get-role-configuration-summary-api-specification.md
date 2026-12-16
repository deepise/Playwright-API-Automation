---
pageId: "105906395"
title: "3.5.2.12. Get Role Configuration Summary API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-16T15:53:42.586Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105906395/3.5.2.12.+Get+Role+Configuration+Summary+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.12. Get Role Configuration Summary API Specification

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
interface RoleDto {
  roleId: string; roleCode: string; roleName: string; description: string | null;
  roleCategory: 'INTERNAL' | 'EXTERNAL'; roleOrigin: 'SYSTEM' | 'CUSTOM';
  status: 'ACTIVE' | 'INACTIVE'; isProtected: boolean; permissionVersion: number;
  createdAt: string; updatedAt: string; rowVersion: string;
}
interface RoleConfigurationDto { role: RoleDto; activePermissionCount: number; activeRuleCount: number; activeAssignmentCount: number; effectiveUserCount: number; permissionsUrl: string; rulesUrl: string; usersUrl: string; evaluatedAt: string; }

interface GetRoleConfigurationSummaryHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: RoleConfigurationDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Get Role Configuration Summary completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "role": {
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
    },
    "activePermissionCount": 1,
    "activeRuleCount": 0,
    "activeAssignmentCount": 0,
    "effectiveUserCount": 0,
    "permissionsUrl": "/api/v1/authorization/roles/7ed1b478-f3d8-466f-9216-3e10eaa31401/permissions",
    "rulesUrl": "/api/v1/authorization/role-assignment-rules?assignerRoleId=7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "usersUrl": "/api/v1/authorization/roles/7ed1b478-f3d8-466f-9216-3e10eaa31401/users",
    "evaluatedAt": "2026-10-10T15:30:00.000Z"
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

Get Role Configuration Summary

## 2\. Purpose

Return a bounded consolidated platform configuration read model without replacing the dedicated mutation APIs.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API |
| API exposure | PUBLIC — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | GET /api/v1/authorization/roles/{roleId}/configuration |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.ROLE.READ + AUTHORIZATION.PERMISSION.READ + AUTHORIZATION.RULE.READ + AUTHORIZATION.ASSIGNMENT.READ |
| Scope | Platform configuration: the required permission must be granted through an eligible PLATFORM-scoped assignment. Tenant-scoped grants cannot mutate shared global role, permission or delegation definitions. |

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
| roleId | UUID, strict scalar; malformed value is 400/0001. |

## 10\. Query parameters and pagination

None.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

No JSON body. Reject body properties rather than silently accepting them.

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- This aggregate requires all four read permissions with PLATFORM scope, because it contains global delegation and impact counts. ROLE.READ alone is insufficient.

- The response contains only bounded counts and links; there are no embedded arrays. Every count, including `effectiveUserCount` through Identity’s published view `identity_user_account_eligibility`, is computed in ONE read-only SQL statement that runs as its own autocommit transaction at SNAPSHOT isolation (`SET TRANSACTION ISOLATION LEVEL SNAPSHOT;` and the statement in one batch through the SQL execution wrapper, outside any unit of work). Every table, view and subquery in it sees one transactional point-in-time view. `evaluatedAt` is captured in that statement with `SYSUTCDATETIME()`; it is an evaluation timestamp, not a separately obtained exact snapshot-start timestamp. No count is read through an application port. Session 2 reports that the SQL execution wrapper restores the previous isolation level when the batch returns; pooled-connection reset is a required test. Where the database does not allow SNAPSHOT isolation, SQL Server refuses the data-reading statement (3952) and the API returns 503/2020, with no fallback to mixed counts. The unit of work gains no isolation option; mutations remain READ COMMITTED.

- **Counts (D12):**

    - `activePermissionCount`: ACTIVE mappings of this role to ACTIVE permission definitions.

    - `activeRuleCount`: ACTIVE rules with this role as assigner, matching `rulesUrl`.

    - `activeAssignmentCount`: stored ACTIVE assignments of this role. This is a storage count, kept distinct from `effectiveUserCount`.

- `effectiveUserCount` is the DISTINCT users whose assignment of this role is effective at `evaluatedAt` under Authorization's own eligibility semantics:

    `effectiveUserCount` uses the same effective semantics as 3.5.2.13’s `effective` (including an ACTIVE scope of an enabled scope type), so the two agree for the same role at the same moment.

    - the assignment is ACTIVE and inside its validity window;

    - the role is ACTIVE, and not a CUSTOM role while custom-role use is off;

    - it has at least one ACTIVE scope of an enabled scope type;

    - the user's Identity account is eligible (`is_account_eligible = 1` in `identity_user_account_eligibility`, 3.6.1.13). This is account eligibility only; the stricter security-eligibility projection used by the survivor check does not apply here.

    Unverified grants are never counted.

- **Failures.**

    - When an organizational or Identity fact that eligibility needs cannot be established (dependency unavailable, timeout, incomplete or ambiguous bulk response), the result is 503/2020; a zero is never invented.

    - A referenced user with no view row is an integrity failure, detected before counting with a LEFT JOIN, as in 3.5.2.13: 500/0000 "Unexpected system failure", with bounded telemetry. No internal count or identifier is exposed.

- **Links.**

    - `permissionsUrl` is List Role Permissions (3.5.2.9).

    - `rulesUrl` is List Role Assignment Rules (3.5.2.22) filtered by `assignerRoleId`.

    - `usersUrl` is List Users Assigned to Role (3.5.2.13, page 106135587); its path equals that specification’s Method/endpoint, `GET /api/v1/authorization/roles/{roleId}/users`.

- A missing role is 404/2002, after authority.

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
| role\_assignment\_rules | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignment\_scopes | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal and required MFA assurance. |
| Identity published read view | `identity_user_account_eligibility` (3.6.1.13): a shared-database read contract and recorded ADR-0006 exception, read only through its published columns inside this API’s SNAPSHOT statement. It supplies `effectiveUserCount` account eligibility. Identity tables and repositories, `findUserContacts` and frontend directory endpoints are never used. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Operational read telemetry; no immutable event for every ordinary catalogue/poll read. |

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. The API bounds and throttles in 3.5.2.0 §4, approved where §9 says so, apply to this endpoint and are validated at startup. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

Every count, including `effectiveUserCount` through Identity’s published view `identity_user_account_eligibility`, is computed in ONE read-only SQL statement that runs as its own autocommit transaction at SNAPSHOT isolation (`SET TRANSACTION ISOLATION LEVEL SNAPSHOT;` and the statement in one batch through the SQL execution wrapper, outside any unit of work). Every table, view and subquery in it sees one transactional point-in-time view. `evaluatedAt` is captured in that statement with `SYSUTCDATETIME()`; it is an evaluation timestamp, not a separately obtained exact snapshot-start timestamp. No count is read through an application port. Session 2 reports that the SQL execution wrapper restores the previous isolation level when the batch returns; pooled-connection reset is a required test. Where the database does not allow SNAPSHOT isolation, SQL Server refuses the data-reading statement (3952) and the API returns 503/2020, with no fallback to mixed counts. The unit of work gains no isolation option; mutations remain READ COMMITTED. No application locks or writes; no NOLOCK or READ UNCOMMITTED. **Provisioning prerequisite.** `ALLOW_SNAPSHOT_ISOLATION ON` must be read back per environment. Azure SQL Database enables it by default; verify the setting rather than assume it. Local and CI SQL Server databases require `ALTER DATABASE CURRENT SET ALLOW_SNAPSHOT_ISOLATION ON` when it is not enabled (repository runbook `docs/deployment/sql-snapshot-isolation.md`). This release does not change RCSI. The provisioning test must read a table: a SNAPSHOT statement touching no table can succeed even when the data-reading statement is refused.

**Reported provider findings (Session 2, SQL Server 2022 / Prisma 7.10 / @prisma/adapter-mssql):** the adapter rejects Snapshot for interactive transactions; a separate raw SET executed through sp\_executesql does not survive that call; switching an already-open transaction to SNAPSHOT is refused. The single batch above avoids those paths. These local findings do not verify deployed databases.

## 18\. Concurrency and preconditions

Read row\_version as an opaque base64 8-byte SQL token where the DTO contains it. rowVersion is not permissionVersion and is never a claim of access. Lists use stable ordering with UUID tie-breakers.

## 19\. Idempotency and retry

Repeated GETs return current state. Do not issue tokens, renew cookies, activate assignments or treat previous frontend projection as authority.

## 20\. Success status and response contract

200 OK with the platform success envelope.

```typescript
interface RoleDto {
  roleId: string; roleCode: string; roleName: string; description: string | null;
  roleCategory: 'INTERNAL' | 'EXTERNAL'; roleOrigin: 'SYSTEM' | 'CUSTOM';
  status: 'ACTIVE' | 'INACTIVE'; isProtected: boolean; permissionVersion: number;
  createdAt: string; updatedAt: string; rowVersion: string;
}
interface RoleConfigurationDto { role: RoleDto; activePermissionCount: number; activeRuleCount: number; activeAssignmentCount: number; effectiveUserCount: number; permissionsUrl: string; rulesUrl: string; usersUrl: string; evaluatedAt: string; }
```

## 21\. Example response / result

```json
{
  "httpStatus": 200,
  "message": "Get Role Configuration Summary completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "role": {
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
    },
    "activePermissionCount": 1,
    "activeRuleCount": 0,
    "activeAssignmentCount": 0,
    "effectiveUserCount": 0,
    "permissionsUrl": "/api/v1/authorization/roles/7ed1b478-f3d8-466f-9216-3e10eaa31401/permissions",
    "rulesUrl": "/api/v1/authorization/role-assignment-rules?assignerRoleId=7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "usersUrl": "/api/v1/authorization/roles/7ed1b478-f3d8-466f-9216-3e10eaa31401/users",
    "evaluatedAt": "2026-10-10T15:30:00.000Z"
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
| 2020 | 503 | Authorization operation temporarily unavailable (including when eligibility for a count cannot be established, or SNAPSHOT isolation is not available). |
| 2021 | 429 | Rate limit exceeded |
| 0000 | 500 | Unexpected system failure |
| 2002 | 404 | Role not found / unavailable to caller (existing semantic). |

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
GET /api/v1/authorization/roles/{roleId}/configuration
Authorization: Bearer <access-token>
```

## 29\. Verification and acceptance criteria

- No sensitive impact counts are disclosed to tenant-scoped ROLE.READ alone.

- Counts and links are bounded and do not imply that inactive permissions are effective.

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

- 3.6.2.1. Roles [[3.6.2.1. Roles]]

- 3.6.2.2. Permissions [[3.6.2.2. Permissions]]

- 3.6.2.3. Role Permissions [[3.6.2.3. Role Permissions]]

- 3.6.2.6. Role Assignment Rules [[3.6.2.6. Role Assignment Rules]]

- 3.6.2.4. User Role Assignments [[3.6.2.4. User Role Assignments]]

- 3.6.2.5. User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]]

Get Role Configuration Summary: GET /api/v1/authorization/roles/{roleId}/configuration. Authenticate through Identity; enforce current permission + scoped assignment + policy. Reviewed for this release (3.5.2.0 §9); implement and validate separately.
