---
pageId: "106037307"
title: "3.5.2.6. Deactivate Role API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-16T02:15:48.553Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/106037307/3.5.2.6.+Deactivate+Role+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.6. Deactivate Role API Specification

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

interface DeactivateRoleHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: RoleDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Deactivate Role completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "roleCode": "BANK_FINANCE_REVIEWER",
    "roleName": "Bank Finance Reviewer",
    "description": "Read financial reports within assigned scopes",
    "roleCategory": "EXTERNAL",
    "roleOrigin": "CUSTOM",
    "status": "INACTIVE",
    "isProtected": false,
    "permissionVersion": 2,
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

Deactivate Role

## 2\. Purpose

Stop a role from contributing access and accepting new assignments while retaining operational history.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API + application service |
| API exposure | BOTH — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | POST /api/v1/authorization/roles/{roleId}/deactivate |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.ROLE.DEACTIVATE |
| Scope | Platform configuration: the required permission must be granted through an eligible PLATFORM-scoped assignment. Tenant-scoped grants cannot mutate shared global role, permission or delegation definitions. |

Every required permission must itself have eligible scope coverage. Composite permissions are AND, not OR. Normal application logic never authorizes from a role name.

## 6\. Delegation and protected-role policy

A delegation rule is not a general permission grant. This operation applies centralized protected-role/anti-lockout policy wherever its impact can alter protected access; check the complete impact set under transaction concurrency controls.

**Anti-lockout proof rule.** The protected permanent administration path is defined by the survivor in 3.5.2.0 §9 item 11: at least one Identity-eligible unrestricted user with a currently effective permanent PLATFORM path covering the complete 14-permission `AUTHORIZATION_ANTI_LOCKOUT_PERMISSIONS` set.

No operation is blanket-exempt. The post-change survivor check may be skipped only when central policy proves, from committed state read under the locks, that the operation cannot reduce that path. For this API family the proof holds only when one of these applies:

- **(a) The operation is eligibility-non-reducing:** create, metadata update, activation, or grant.

- **(b) Deactivate Role:** the target role is not protected AND holds no ACTIVE mapping to any of the 14 anti-lockout permissions.

- **(c) Revoke Permission from Role:** the permission revoked is not one of the 14.

In every other case the survivor check runs **after** the proposed change, under `security:protected-administration`, inside the mutation transaction. If no survivor would remain, the result is 409/2019.

Regardless of the proof, a protected role never loses an anti-lockout permission and its definition is never deactivated: both are 409/2019.

## 7\. Step-up MFA and approval

Evaluate permission/scope/policy first, then require current Identity assurance when permissions.requires\_step\_up\_mfa is true. isSensitive alone does not imply MFA. Identity owns proof and freshness; no OTP/proof flag is accepted in this DTO. Approval cannot be fabricated by this service: a required but incomplete prerequisite blocks execution with non-ALLOW/2010. No business mutation or 202 acceptance is invented without an actual approved workflow.

## 8\. Request and response headers

| Header | Behavior |
| --- | --- |
| Authorization | Bearer access token required. |
| x-correlation-id | Optional valid UUID; response traceId and x-correlation-id use trusted request context. |
| Cache-Control | Response no-store; no shared intermediary cache of administrative data or capabilities. |
| Content-Type | application/json when this endpoint has a DTO body; no body for bodyless commands. |
| If-Match | Required: the role's strong ETag from Get Role (3.5.2.2), or rowVersion from List Roles. Missing is 428/2025; malformed is 400/0001; stale is 412/2014. |
| Idempotency-Key | No new replay key required; resource precondition and lifecycle semantics govern repeats. |
| ETag (response) | The role's current strong ETag: new after an actual change, unchanged after an equal-value PATCH. |

Bearer-only Authorization routes do not acquire an unconditional Origin requirement. Retain configured CORS, trusted proxy handling and the approved shared CSRF policy; these endpoints issue or clear no refresh cookie. Mutation responses expose ETag of the addressed resource, except role-permission writes return the parent-role ETag and scope addition returns the parent-assignment ETag.

## 9\. Path parameters

| Name | Validation |
| --- | --- |
| roleId | UUID, strict scalar; malformed value is 400/0001. |

## 10\. Query parameters and pagination

None; reject every query parameter.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

No JSON body. Reject body properties rather than silently accepting them.

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- CUSTOM and non-protected SYSTEM role definitions may be deactivated (3.5.2.0 §9 item 16). 409/2004 applies only to the metadata Update Role API.

- A protected role definition, such as SUPER\_ADMIN, is never deactivatable: 409/2019. The check is keyed on `is_protected`, not on a role code.

- A non-protected role that holds any ACTIVE anti-lockout mapping triggers the post-change survivor check (§6 proof rule (b)): 409/2019 if no survivor would remain.

- **Sales hierarchy impact.** When the role is a Sales role definition, User Management assesses the deactivation through `assessSalesRoleRemoval(uow, { kind: 'ROLE_DEFINITION_DEACTIVATION', roleId })`, under the UM hierarchy coordination lock.

    - Authorization supplies the authoritative post-change grant facts through an Authorization-owned contract that answers which users still hold a qualifying Sales grant after this change. User Management never reads Authorization tables.

    - All affected holders are assessed. ACTIVE direct reporting relationships, and still-live PENDING invitation placements, that would lose an eligible manager are protected. Cancelled or ended plans, and definitively expired invitations, are not counted.

    - BLOCKED\_REPORTING\_DEPENDENCY → 409/2015, with no counts disclosed. UNAVAILABLE → 503/2020.

    - A holder who keeps an independently valid qualifying grant does not block. The system never silently reparents; explicit reassignment comes first.

- ACTIVE→INACTIVE removes the role's effective grants at the next evaluation. Assignment, scope and mapping rows and their history are preserved: no lifecycle cascade, no delete. Users stay authenticated and may have authority through other roles.

- An already-INACTIVE role, with current authority and a current If-Match, returns 200 with no event and no version change. A stale If-Match is 412/2014.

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

1. Authorize ROLE.DEACTIVATE at PLATFORM scope plus required assurance; resolve the role (404/2002); check If-Match.

2. Read-only pre-pass: is the role protected, a Sales role, or holding anti-lockout mappings?

3. Acquire the locks §18 names, in canonical order, and recompute.

4. Refuse a protected role (409/2019). Run the Sales assessment (409/2015, 503/2020) and, where §6 requires, the survivor check (409/2019).

5. In one transaction, apply a row-version compare-and-set ACTIVE→INACTIVE, increment `permissionVersion` once, and accept ROLE\_DEACTIVATED; then commit.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
| role\_permissions | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Canonical durable event acceptance for actual security transitions. |

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. The API bounds and throttles in 3.5.2.0 §4, approved where §9 says so, apply to this endpoint and are validated at startup. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService, ProtectedRolePolicyEvaluator, PermissionVersionService. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 17\. Transaction boundary

The transaction runs at READ COMMITTED; NOLOCK and READ UNCOMMITTED are never used. Inside one SQL transaction, the operation:

1. acquires the locks §18 lists, in canonical order;

2. revalidates the actor's authority and the target's security state from committed data;

3. applies the conditional write (row-version compare-and-set or database uniqueness);

4. advances `rowVersion`/`permissionVersion` as §25 requires;

5. durably accepts the canonical Audit event and, where this API requires one, the idempotency receipt.

Any failure rolls back all of it. No cache-invalidation message is part of this contract. No Cosmos or provider I/O happens inside SQL locks.

## 18\. Concurrency and preconditions

**Check order (3.5.2.0 §9 item 9):**

1. authenticate and validate the request structure;

2. establish operation authority (permission, PLATFORM scope and required MFA);

3. return the safe missing-resource error (unknown role 404/2002);

4. check the role's If-Match: missing is 428/2025, malformed (not exactly one strong ETag) is 400/0001, stale is 412/2014;

5. apply lifecycle, custom-role switch, hierarchy and protected-role policy;

6. revalidate inside the SQL mutation boundary.

Current authority and a current If-Match are required for no-op responses too: a stale If-Match is 412/2014 even when nothing would change. ETags and lifecycle state are never disclosed before step 2 succeeds. The If-Match comparison is a row-version compare-and-set on the role inside the transaction.

**Locks.** The operation follows the shared protected-continuity protocol:

- Canonical order: User Management `user-management:hierarchy` → `security:protected-administration` → Authorization `protectedRole(roleId)` / `delegation(roleId)` (ascending roleId; protectedRole before delegation) → `assignment(userId, roleId)`.

- A read-only pre-pass computes the lock set. The locks are acquired in order, and the impact set is recomputed from committed state.

- If the recomputed set needs a lock that is not held, or one earlier in the order, the transaction rolls back and restarts with the expanded set. After at most 3 attempts it returns 503/2020.

- A lock wait beyond `DATABASE_LOCK_TIMEOUT_MS`, or a deadlock-victim error, is 503/2020.

The page-specific paragraph below lists which locks this API takes.

## 19\. Idempotency and retry

A same-state lifecycle repeat with a matching current precondition produces no duplicate transition event/version change. Network retry with a stale precondition returns 412; fetch current state and reconcile rather than silently rerunning. Internal lifecycle callbacks use stable source/event identity for replay safety.

## 20\. Success status and response contract

200 OK with the platform success envelope.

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
  "httpStatus": 200,
  "message": "Deactivate Role completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
    "roleCode": "BANK_FINANCE_REVIEWER",
    "roleName": "Bank Finance Reviewer",
    "description": "Read financial reports within assigned scopes",
    "roleCategory": "EXTERNAL",
    "roleOrigin": "CUSTOM",
    "status": "INACTIVE",
    "isProtected": false,
    "permissionVersion": 2,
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
| 2002 | 404 | Role not found / unavailable to caller (existing semantic). |
| 2019 | 409 | Protected-role safeguard prevents this change (protected definition, or no anti-lockout survivor). |
| 2014 | 412 | Resource changed; fetch current representation and retry deliberately. |
| 2025 | 428 | Required request precondition is missing |
| 2010 | 409 | Required approval is not complete; operation not executed. |
| 2015 | 409 | Requested lifecycle transition cannot be performed (reporting dependency). |

## 23\. Resource disclosure and security

Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.

## 24\. Audit events and context

For actual committed transitions publish ROLE\_DEACTIVATED. No-op/replay creates no duplicate transition audit. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 25\. Permission-version and current-state impact

The role has two independent counters.

- `roles.row_version` **(SQL ROWVERSION).** Exposed as `rowVersion` and as the strong ETag, it is the concurrency token. It advances on every actual write to the role row, including metadata edits. Every actual permission grant, reactivation or revocation also updates the parent role row in the same transaction, so `rowVersion` advances then too.

- `roles.permission_version`**.** The effective-access version. It increments exactly once, atomically in the same transaction, on an actual lifecycle change (ACTIVE↔INACTIVE) or an actual permission grant, reactivation or revocation.

Metadata-only changes advance `rowVersion` but not `permissionVersion`. No-ops advance neither. The no-ops are: an equal-value PATCH, activate or deactivate on a role already in that state, granting an already-ACTIVE mapping, and revoking an absent or already-REVOKED mapping.

Versioning cannot be switched off. `AUTHORIZATION_PERMISSION_VERSIONING_ENABLED` is retired. A leftover value has no effect: the application logs one startup warning naming the key (never its value), and deployment does not fail solely because the key is still provisioned.

Assignment, scope and rule changes do not change `roles.permission_version`, and no user authorization-version column is introduced. No change revokes Identity sessions or forces login.

This release evaluates current SQL security state on every authorization decision. No positive-grant cache exists, so no cache invalidation is performed or claimed. Fail with 503/2020 when safe state cannot be resolved.

## 26\. Rate limits and operational behavior

Use distributed atomic per-route minute counters. Read defaults: 120/IP and 60/validated user. Mutation defaults: 60/IP and 20/validated user. IP comes from trusted server/proxy context; client headers cannot select limiter identity. Return 429/2021 and Retry-After. Pre-auth IP throttling and post-auth user throttling are separate; no token/email as raw cache key.

## 27\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 28\. Example request / invocation

```text
POST /api/v1/authorization/roles/{roleId}/deactivate
Authorization: Bearer <access-token>
If-Match: "<current-role-rowVersion>"
```

## 29\. Verification and acceptance criteria

- -   Holders lose this role's access on their next authorization decision, without logout.

    - SUPER\_ADMIN deactivation is 409/2019. A non-protected SYSTEM role deactivates and reactivates with its assignments, scopes and mappings unchanged.

    - A non-protected role holding anti-lockout permissions cannot be deactivated when no survivor would remain (409/2019). This includes two concurrent attempts.

    - A Sales role deactivation that would orphan direct reports is 409/2015, with no counts. It is allowed when each holder keeps an independently valid qualifying grant. User Management unavailable is 503/2020.

    - Real-SQL races: deactivation against a concurrent Assign Role of the same role; deactivation against a concurrent reporting-line change; lock timeout mapped to 503/2020.

- Two concurrent changes cannot remove all viable protected administration paths.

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

- 3.6.2.4. User Role Assignments [[3.6.2.4. User Role Assignments]]

- 3.6.2.3. Role Permissions [[3.6.2.3. Role Permissions]]

Deactivate Role: POST /api/v1/authorization/roles/{roleId}/deactivate. Authenticate through Identity; enforce current permission + scoped assignment + policy. Reviewed for this release (3.5.2.0 §9); implement and validate separately.
