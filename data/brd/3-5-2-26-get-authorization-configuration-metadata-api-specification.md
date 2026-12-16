---
pageId: "106004661"
title: "3.5.2.26. Get Authorization Configuration Metadata API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-16T02:17:34.837Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/106004661/3.5.2.26.+Get+Authorization+Configuration+Metadata+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.26. Get Authorization Configuration Metadata API Specification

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
interface AuthorizationMetadataDto { schemaVersion: 1; roleCategories: string[]; roleOrigins: string[]; roleStatuses: string[]; assignmentStatuses: string[]; scopeTypes: string[]; scopeRules: string[]; httpAssignmentSourceTypes: string[]; limits: { pageDefault: number; pageMax: number; scopesPerAssignmentMax: number }; }

interface GetAuthorizationConfigurationMetadataHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: AuthorizationMetadataDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Get Authorization Configuration Metadata completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "schemaVersion": 1,
    "roleCategories": [
      "INTERNAL",
      "EXTERNAL"
    ],
    "roleOrigins": [
      "SYSTEM",
      "CUSTOM"
    ],
    "roleStatuses": [
      "ACTIVE",
      "INACTIVE"
    ],
    "assignmentStatuses": [
      "PENDING",
      "ACTIVE",
      "REVOKED",
      "EXPIRED"
    ],
    "scopeTypes": [
      "PLATFORM",
      "TENANT",
      "REGION",
      "BRANCH",
      "SELF"
    ],
    "scopeRules": [
      "ANY_SCOPE",
      "WITHIN_ASSIGNED_SCOPE",
      "SAME_TENANT",
      "SAME_SCOPE",
      "CHILD_SCOPE"
    ],
    "httpAssignmentSourceTypes": [
      "ADMIN_ASSIGNMENT",
      "TEMPORARY_DELEGATION"
    ],
    "limits": {
      "pageDefault": 20,
      "pageMax": 100,
      "scopesPerAssignmentMax": 20
    }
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

Get Authorization Configuration Metadata

## 2\. Purpose

Expose a deliberate, versioned vocabulary for role and scope selectors without reflecting deployment configuration or secrets.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API |
| API exposure | PUBLIC — PUBLIC means externally exposed, not unauthenticated. |
| Primary consumer | Administration/frontend UI; authorized backend workflows for BOTH |
| Transport | HTTP/REST externally; in-process application service for BOTH |
| Method / endpoint | GET /api/v1/authorization/configuration |

## 4\. Authentication requirement

Global guard validates JWT signature/claims plus persisted user/session/device/credential state. Invalid or expired authentication is 401/1020; authentication dependency failure is 503/1073. A current mustChangePassword restriction returns 403/1043 on this route, including Super Admin. No JWT role claim or active-tenant header substitutes for authority.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | AUTHORIZATION.ROLE.READ |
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

None; reject every query parameter.

Reject undocumented parameters. No query field selects actor authority or replaces current persisted state.

## 11\. Request body / input contract

No JSON body. Reject body properties rather than silently accepting them.

## 12\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 13\. Business validation and lifecycle rules

- Whitelist every response field; no process.env, secret names/values, cache endpoints, internal reasons, raw feature switches or internal INVITATION/SYSTEM\_BOOTSTRAP source options.

- Metadata is vocabulary and safe UI bounds, not a declaration that the caller can select or use every value. API-specific permission, role and scope validation still applies.

- -   The UX projection omits disabled options:

        - `roleOrigins` omits CUSTOM while `AUTHORIZATION_CUSTOM_ROLES_ENABLED=false`. With only `AUTHORIZATION_CUSTOM_ROLE_CREATION_ENABLED=false`, CUSTOM stays listed, because existing custom roles remain usable.

        - `features.customRoleCreationEnabled: boolean` = `AUTHORIZATION_CUSTOM_ROLES_ENABLED AND AUTHORIZATION_CUSTOM_ROLE_CREATION_ENABLED`. It describes feature availability, not the caller's permission; the frontend also checks capabilities and the server independently enforces permission, scope and MFA. Disabling creation neither hides nor prevents management of existing custom roles.

        - `scopeTypes` lists only enabled scope types.

        - `httpAssignmentSourceTypes` includes TEMPORARY\_DELEGATION only while temporary assignments are enabled.

        Changing metadata can never weaken server validation.

    - `limits.pageDefault` and `limits.pageMax` are `AUTHORIZATION_API_PAGE_DEFAULT` (20) and `AUTHORIZATION_API_PAGE_MAX` (100).

    - `limits.scopesPerAssignmentMax` is the single authoritative `AUTHORIZATION_API_SCOPES_PER_ASSIGNMENT_MAX` (default 20; 3.5.2.0 §9 item 18). It is the maximum number of scopes in one requested assignment, not a cumulative cap. The same value is enforced by Assign Role to User (3.5.2.15), Validate Role Assignment (I2) and invitation assignment validation.

## 14\. Processing flow

1. Authenticate the actor and resolve the required read authority from current eligible assignments.

2. Resolve resource visibility and safe filters through current SQL and owning-module ports.

3. Read a consistent projection; apply scope filtering before joins, counts and paging.

4. Return only documented DTO fields with no-store and current resource concurrency token where applicable.

## 15\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Operational read telemetry; no immutable event for every ordinary catalogue/poll read. |

## 16\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. The API bounds and throttles in 3.5.2.0 §4, approved where §9 says so, apply to this endpoint and are validated at startup. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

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
interface AuthorizationMetadataDto { schemaVersion: 1; roleCategories: string[]; roleOrigins: string[]; roleStatuses: string[]; assignmentStatuses: string[]; scopeTypes: string[]; scopeRules: string[]; httpAssignmentSourceTypes: string[]; limits: { pageDefault: number; pageMax: number; scopesPerAssignmentMax: number }; }
```

## 21\. Example response / result

```json
{
  "httpStatus": 200,
  "message": "Get Authorization Configuration Metadata completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "schemaVersion": 1,
    "roleCategories": [
      "INTERNAL",
      "EXTERNAL"
    ],
    "roleOrigins": [
      "SYSTEM",
      "CUSTOM"
    ],
    "roleStatuses": [
      "ACTIVE",
      "INACTIVE"
    ],
    "assignmentStatuses": [
      "PENDING",
      "ACTIVE",
      "REVOKED",
      "EXPIRED"
    ],
    "scopeTypes": [
      "PLATFORM",
      "TENANT",
      "REGION",
      "BRANCH",
      "SELF"
    ],
    "scopeRules": [
      "ANY_SCOPE",
      "WITHIN_ASSIGNED_SCOPE",
      "SAME_TENANT",
      "SAME_SCOPE",
      "CHILD_SCOPE"
    ],
    "httpAssignmentSourceTypes": [
      "ADMIN_ASSIGNMENT",
      "TEMPORARY_DELEGATION"
    ],
    "limits": {
      "pageDefault": 20,
      "pageMax": 100,
      "scopesPerAssignmentMax": 20
    }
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
GET /api/v1/authorization/configuration
Authorization: Bearer <access-token>
```

## 29\. Verification and acceptance criteria

- Snapshot of allowed keys prevents arbitrary constant/env reflection.

- A selector advertising PLATFORM cannot make a tenant caller authorize a platform assignment.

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

Get Authorization Configuration Metadata: GET /api/v1/authorization/configuration. Authenticate through Identity; enforce current permission + scoped assignment + policy. Reviewed for this release (3.5.2.0 §9); implement and validate separately.
