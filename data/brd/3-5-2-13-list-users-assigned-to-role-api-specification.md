---
pageId: "106135587"
title: "3.5.2.13. List Users Assigned to Role API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-16T15:53:44.098Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/106135587/3.5.2.13.+List+Users+Assigned+to+Role+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.13. List Users Assigned to Role API Specification

**Table of Contents**

> **Info**
>
> Reviewed contract for this release — reconciliation approved on 2026-10-15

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
interface ScopeDto {
  scopeId: string; assignmentId: string; scopeType: 'PLATFORM' | 'TENANT' | 'REGION' | 'BRANCH' | 'SELF';
  tenantId: string | null; regionId: string | null; branchId: string | null;
  status: 'ACTIVE' | 'REVOKED'; assignedAt: string; revokedAt: string | null;
  revokeReason: string | null; rowVersion: string;
}
// One item per visible ASSIGNMENT; a user can appear more than once. No email, contact or security fields.
interface RoleUserItemDto {
  user: { userId: string; displayName: string; status: string }; // actual Identity status
  assignment: AssignmentDto;
  visibleScopes: ScopeDto[];
  effective: boolean;
}
interface PageMetaDto { page: number; limit: number; total: number; }
// total = visible assignment items, counted after visibility filtering (ADR-0051).

interface ListUsersAssignedToRoleHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: RoleUserItemDto[];   // empty result is []
  meta: PageMetaDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "List Users Assigned to Role completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "user": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403", "displayName": "Priya Sharma", "status": "ACTIVE" },
      "assignment": {
        "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
        "status": "ACTIVE", "validFrom": null, "validUntil": null,
        "sourceType": "ADMIN_ASSIGNMENT", "sourceId": null,
        "assignedAt": "2026-10-10T15:30:00.000Z", "activatedAt": "2026-10-10T15:30:00.000Z",
        "revokedAt": null, "revokeReason": null, "rowVersion": "AAAAAAAAAAE="
      },
      "visibleScopes": [
        {
          "scopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
          "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
          "scopeType": "PLATFORM", "tenantId": null, "regionId": null, "branchId": null,
          "status": "ACTIVE", "assignedAt": "2026-10-10T15:30:00.000Z",
          "revokedAt": null, "revokeReason": null, "rowVersion": "AAAAAAAAAAE="
        }
      ],
      "effective": true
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

Also returned when the statement's missing-row diagnostic finds an assignment in the caller's authorized query population whose user has no row in `identity_user_account_eligibility`. The whole request fails. No internal count or identifier is exposed.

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

List Users Assigned to Role

## 2\. Purpose

Support authorized role impact analysis while retaining assignment and scope context.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API |
| API exposure | PUBLIC — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | GET /api/v1/authorization/roles/{roleId}/users |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.ASSIGNMENT.READ |
| Scope | Scoped read through AUTHORIZATION.ASSIGNMENT.READ.<br>- A PLATFORM-scoped grant covers every assignment and scope of the role.<br>    <br>- A SELF-scoped grant covers only the reader's own SELF-scoped assignments and scopes, never another user and never a PLATFORM assignment.<br>    <br>- When the reader's only grants are TENANT, REGION or BRANCH, deciding coverage needs authoritative Tenant Management / User Management data. While that data is unavailable the read returns 503/2020 (3.5.2.0 §8 item 8); it never fabricates an empty page or a 404.<br>    <br>Scope filtering applies before paging, joins, counts and response projection. targetUserId alone and an active-tenant header prove no authority. |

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

Accept exactly one scalar `status`, default `ACTIVE`; there is no implicit ALL mode. Reject repeated parameters, unknown parameter names and unsupported values with 400/0001. `effectiveOnly` accepts only the literal strings `true` or `false`. `effectiveOnly=true` returns only genuinely effective assignments (§13).

## 11\. Request body / input contract

No JSON body. Reject body properties rather than silently accepting them.

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- **Role resolution.** The role is resolved only after read authority is established. An unknown role returns 404/2002.

- **Inactive roles.** An inactive (DEACTIVATED) role definition does not hide its historical assignments; they are listed according to the `status` filter.

- **effectiveOnly.** `effectiveOnly=true` returns only genuinely effective assignments: role ACTIVE; assignment ACTIVE and inside its validity window; at least one ACTIVE visible scope; and the user's Identity account eligible (`is_account_eligible` from the Identity-owned published read view `identity_user_account_eligibility`, joined in the same statement; §9 item 21). All of this is applied before counting and paging. `effective` and `user.status` on each item come from that same statement, so `effective=true` never appears with an ineligible status.

- **One item per assignment.** A user may appear several times, and `meta.total` counts visible assignment items. (The Configuration Summary's `effectiveUserCount` is a separate DISTINCT-user count.)

- **User display data** (`displayName`) comes afterwards from Identity's directory projection, a dedicated Identity-owned bulk port taking the page's user IDs, documented as "as read"; it never changes membership, `meta.total`, `effective` or `user.status`. It returns userId, displayName and actual Identity status per ID, with no email, credential or security internals.

    - Neither `findUserContacts` nor the frontend user-directory endpoint is used.

    - Security-eligibility fields never flow into this DTO.

    - There are no direct Identity repository imports.

- **Projection results.** For each ID the projection reports FOUND or MISSING (authoritatively absent). For the batch as a whole it may report INCOMPLETE/UNAVAILABLE.

    - Any MISSING fails the whole page with 500/0000 "Unexpected system failure", plus bounded operational telemetry/alert carrying safe references (assignment ID, user ID, trace ID). No partial page is returned.

    - INCOMPLETE/UNAVAILABLE, a timeout or an ambiguous bulk answer returns 503/2020.

    - An existing inactive user (for example DEACTIVATED) is FOUND and returned with their actual status as a valid historical projection.

- **Filtering.** Visibility and eligibility filtering happen in the query, so items and totals agree. The service never pages or counts first and then discards rows.

- **Redaction.** Out-of-authority scopes of a multi-scope assignment are redacted and never counted.

## 14\. Processing flow

1. Authenticate the actor and resolve the required read authority from current eligible assignments.

2. Resolve resource visibility and safe filters through current SQL and owning-module ports.

3. Read a consistent projection; apply scope filtering before joins, counts and paging.

4. Return only documented DTO fields with no-store and current resource concurrency token where applicable.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignment\_scopes | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal and MFA assurance; plus the Identity-owned directory projection (FOUND / MISSING per ID, INCOMPLETE/UNAVAILABLE per batch; userId, displayName, actual status; no email or security internals). No foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Operational read telemetry; no immutable event for every ordinary catalogue/poll read. |

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService, AssignmentEligibilityEvaluator, the read-reach resolution already used by List User Role Assignments, and Identity's directory projection. Page bounds come from AUTHORIZATION\_API\_PAGE\_DEFAULT / AUTHORIZATION\_API\_PAGE\_MAX and read quotas from AUTHORIZATION\_API\_READ\_RATE\_\*. No new configuration. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

Read-only consistent projection. No assignment activation/expiry housekeeping or hidden grant mutation occurs as a side effect of this read. Revalidate current visibility before exposing data if relevant authoritative state changed during the query; do not fabricate empty results from dependency failures.

Items, `effective`, `user.status`, `meta.total` and the missing-row diagnostic come from one statement at READ COMMITTED (no dirty reads). **One statement, diagnostic and total independent of page rows (rev 3c).** The statement LEFT JOINs the Identity-owned published read view `identity_user_account_eligibility` (3.6.1.13). Over the caller's whole authorized query population, before the `effectiveOnly` filter and before paging, window functions compute `missing_count` (population rows with no view row) and `total` (rows in the result set). Result rows sort first, so the first row (rn = 1) is an anchor that always exists when the population is non-empty. It carries `missing_count` and `total` even when `effectiveOnly` removes every candidate or the requested page is empty; it is discarded unless it is itself a page row. An empty population returns no rows, meaning missing 0 and total 0. All values come from one scan of one rowset, so the diagnostic, the total and the page agree. `missing_count > 0` → 500/0000 "Unexpected system failure" with bounded telemetry carrying safe references; the response never exposes the count or any identifier. `effective` and `user.status` come from the same rows, so `effective=true` never appears with an ineligible status. Only `displayName` is read afterwards from the Identity directory projection for the page's user IDs, documented as "as read"; it never changes membership, `total`, `effective` or `user.status`.

Reference shape:

```sql
WITH pop AS (               -- the caller's authorized query population; effectiveOnly NOT applied here
  SELECT a.*, v.[user_id] AS v_user_id, v.[account_status], v.[is_account_eligible],
         CASE WHEN <Authorization eligibility of a> AND v.[is_account_eligible] = 1 THEN 1 ELSE 0 END AS is_effective
  FROM [dbo].[user_role_assignments] a
  LEFT JOIN [dbo].[identity_user_account_eligibility] v ON v.[user_id] = a.[user_id]
  WHERE a.[role_id] = @roleId AND a.[status] = @status AND <visibility of a for the caller>),
ranked AS (
  SELECT p.*,
         CASE WHEN @effectiveOnly = 0 OR p.is_effective = 1 THEN 1 ELSE 0 END AS in_result,
         SUM(CASE WHEN p.v_user_id IS NULL THEN 1 ELSE 0 END) OVER () AS missing_count,
         SUM(CASE WHEN @effectiveOnly = 0 OR p.is_effective = 1 THEN 1 ELSE 0 END) OVER () AS total,
         ROW_NUMBER() OVER (ORDER BY CASE WHEN @effectiveOnly = 0 OR p.is_effective = 1 THEN 0 ELSE 1 END,
                                     <sort>, p.[user_role_assignment_id]) AS rn
  FROM pop p)
SELECT * FROM ranked WHERE rn = 1 OR (in_result = 1 AND rn BETWEEN @first AND @last) ORDER BY rn;
```

## 18\. Concurrency and preconditions

Read row\_version as an opaque base64 8-byte SQL token where the DTO contains it. rowVersion is not permissionVersion and is never a claim of access. Lists use stable ordering with UUID tie-breakers.

## 19\. Idempotency and retry

Repeated GETs return current state. Do not issue tokens, renew cookies, activate assignments or treat previous frontend projection as authority.

## 20\. Success status and response contract

```typescript
interface AssignmentDto {
  assignmentId: string; userId: string; roleId: string;
  status: 'PENDING' | 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  validFrom: string | null; validUntil: string | null;
  sourceType: 'INVITATION' | 'ADMIN_ASSIGNMENT' | 'TEMPORARY_DELEGATION' | 'SYSTEM_BOOTSTRAP';
  sourceId: string | null; assignedAt: string; activatedAt: string | null;
  revokedAt: string | null; revokeReason: string | null; rowVersion: string;
}
interface ScopeDto {
  scopeId: string; assignmentId: string; scopeType: 'PLATFORM' | 'TENANT' | 'REGION' | 'BRANCH' | 'SELF';
  tenantId: string | null; regionId: string | null; branchId: string | null;
  status: 'ACTIVE' | 'REVOKED'; assignedAt: string; revokedAt: string | null;
  revokeReason: string | null; rowVersion: string;
}
// One item per visible ASSIGNMENT; a user can appear more than once. No email, contact or security fields.
interface RoleUserItemDto {
  user: { userId: string; displayName: string; status: string }; // actual Identity status
  assignment: AssignmentDto;
  visibleScopes: ScopeDto[];
  effective: boolean;
}
interface PageMetaDto { page: number; limit: number; total: number; }
// total = visible assignment items, counted after visibility filtering (ADR-0051).

interface ListUsersAssignedToRoleHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: RoleUserItemDto[];   // empty result is []
  meta: PageMetaDto;
}
```

## 21\. Example response / result

```json
{
  "httpStatus": 200,
  "message": "List Users Assigned to Role completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "user": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403", "displayName": "Priya Sharma", "status": "ACTIVE" },
      "assignment": {
        "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
        "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
        "status": "ACTIVE", "validFrom": null, "validUntil": null,
        "sourceType": "ADMIN_ASSIGNMENT", "sourceId": null,
        "assignedAt": "2026-10-10T15:30:00.000Z", "activatedAt": "2026-10-10T15:30:00.000Z",
        "revokedAt": null, "revokeReason": null, "rowVersion": "AAAAAAAAAAE="
      },
      "visibleScopes": [
        {
          "scopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
          "assignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
          "scopeType": "PLATFORM", "tenantId": null, "regionId": null, "branchId": null,
          "status": "ACTIVE", "assignedAt": "2026-10-10T15:30:00.000Z",
          "revokedAt": null, "revokeReason": null, "rowVersion": "AAAAAAAAAAE="
        }
      ],
      "effective": true
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1 }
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
| 0000 | 500 | Unexpected system failure (also when the statement’s missing-row diagnostic, or Identity’s directory projection, finds an assignment holder with no Identity row). |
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
GET /api/v1/authorization/roles/{roleId}/users
Authorization: Bearer <access-token>
```

## 29\. Verification and acceptance criteria

- BANK\_A reader cannot infer BANK\_B assignment counts or hidden scope IDs.

- Multiple same-role assignments remain separate and paging is stable.

    - The response is array `data` plus `meta`; no email, contact or security field appears.

    - Projection MISSING fails the page with 500/0000 "Unexpected system failure" and emits telemetry. INCOMPLETE/UNAVAILABLE returns 503/2020. An inactive user appears with their actual status.

    - A deactivated role's assignments are listed; `effectiveOnly=true` excludes them and any assignment that is not genuinely effective.

    - A reader with only TENANT/REGION/BRANCH grants gets 503/2020 while organizational data is unavailable. A SELF reader sees only their own SELF-scoped assignments.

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

- 3.6.2.4. User Role Assignments [[3.6.2.4. User Role Assignments]]

- 3.6.2.5. User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]]

List Users Assigned to Role: GET /api/v1/authorization/roles/{roleId}/users. Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.
