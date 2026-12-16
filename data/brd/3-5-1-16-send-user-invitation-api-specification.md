---
pageId: "105742356"
title: "3.5.1.16. Send User Invitation API Specification"
spaceKey: "MIDAS"
version: 19
lastModified: "2026-12-01T15:19:54.243Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105742356/3.5.1.16.+Send+User+Invitation+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.16. Send User Invitation API Specification

**Table of Contents**

note598b2af9eefdpanel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Manager default.** When a Sales Manager invites a Sales Executive and omits `reportingManagerUserId`, the manager defaults to the inviting Manager, if she is an eligible manager. Otherwise the answer is `400/0001` with the validation message `reportingManagerUserId is required for this position`, the same answer other APIs give when a required reporting manager is missing; there is no separate error code. A Manager may invite only Executives under herself (`403/3012`).

- **stateId.** Optional `stateId`: a UUID of one `ACTIVE` row of the Tenants State and Union Territory catalogue (`geographic_subdivisions`), or `null` for All India. Anything else is `400/0001`. `ALL_INDIA` is a filter selector only and is not accepted here. State is descriptive metadata and grants no authority, visibility or default filter.

- **Role identifiers.** `roleId` values are Authorization role UUIDs (`roles.role_id`).

- **Re-inviting.** An `INVITED` user with no credential, or with a credential retired by 3.5.1.I3 (Reactivate User), may be re-invited. The same rule applies to 3.5.1.17 Resend and 3.5.1.18 Revoke.

- **Reporting managers offered (ruling 8).** Every level is offered at once, within the caller's reach: Super Admin adding a Head → the Super Admin; adding a Manager → every Sales Head; adding an Executive → every Sales Head and Manager. Sales Head adding a Manager → herself; adding an Executive → herself and her Managers. Sales Manager adding an Executive → herself. The Super Admin is never offered for a Manager or an Executive. Replaces the "nearest eligible ancestor / fallback" rule below.

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Manager default.** When a Sales Manager invites a Sales Executive and omits `reportingManagerUserId`, the manager defaults to the inviting Manager, if she is an eligible manager. Otherwise the answer is `400/0001` with the validation message `reportingManagerUserId is required for this position`, the same answer other APIs give when a required reporting manager is missing; there is no separate error code. A Manager may invite only Executives under herself (`403/3012`).

- **stateId.** Optional `stateId`: a UUID of one `ACTIVE` row of the Tenants State and Union Territory catalogue (`geographic_subdivisions`), or `null` for All India. Anything else is `400/0001`. `ALL_INDIA` is a filter selector only and is not accepted here. State is descriptive metadata and grants no authority, visibility or default filter.

- **Role identifiers.** `roleId` values are Authorization role UUIDs (`roles.role_id`).

- **Re-inviting.** An `INVITED` user with no credential, or with a credential retired by 3.5.1.I3 (Reactivate User), may be re-invited. The same rule applies to 3.5.1.17 Resend and 3.5.1.18 Revoke.

- **Reporting managers offered (ruling 8).** Every level is offered at once, within the caller's reach: Super Admin adding a Head → the Super Admin; adding a Manager → every Sales Head; adding an Executive → every Sales Head and Manager. Sales Head adding a Manager → herself; adding an Executive → herself and her Managers. Sales Manager adding an Executive → herself. The Super Admin is never offered for a Manager or an Executive. Replaces the "nearest eligible ancestor / fallback" rule below.

note272b6ffa01c0panel\_c1

**Amendment 2026-11-01 (Built in Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A17, ADR-0066). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **This API is unchanged.** `UserInvitationService` still refuses every `EXTERNAL` role, bank roles included, with `503/1056`; `TENANT_HIERARCHY_PORT` stays bound to `UnavailableTenantHierarchyAdapter`; the `USER.INVITE` delegation rules are untouched; the existing unit and e2e specs asserting `1056` for a bank role remain valid.

- **The one exception is not this route.** The bank's first user, the existing role `BANK_HR_HEAD` ("HR Admin" is a UI label), is invited by Sales CRM (Invite HR Admin, 3.5.11.31) through the controlled Identity port `BANK_FIRST_USER_PORT` (3.5.1.I4 [[3.5.1.I4. Bank First User Contract Specification]]), only for a bank that is `ACTIVE` and only for exactly the role `BANK_HR_HEAD` at exactly a tenant scope on exactly that bank. It reuses the `USER_INVITATION` template, token service, outbox and resend limits of this page's family but does not pass through `UserInvitationService`.

- The Bank HR Head can be invited, accept, set a password and sign in; tenant-scoped authorization decisions keep answering `503/2020` until a real hierarchy adapter ships.

- **One bank per user (PO ruling 2026-11-01, A29, D33; built in slice 3).** A bank user belongs to exactly one bank, and no user mixes an internal role with a bank role. This API therefore never reuses an `INVITED`\-only user who holds a tenant-targeted invitation (`user_invitations.target_tenant_id` set): the invitation is refused `409/1054`, so an internal invitation can never attach to a bank user's account. A user past `INVITED` is already `409/1054`. Bank roles through this route still answer `503/1056`. A separate login per bank (or for the internal role) needs a different email address and is outside this batch. This is a ruling, not a database constraint (decision record Risk 6); later external-user and bank-role assignment APIs must refuse a second tenant or a mix of internal and bank roles.

**Amendment 2026-11-01 (Built in Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A17, ADR-0066). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **This API is unchanged.** `UserInvitationService` still refuses every `EXTERNAL` role, bank roles included, with `503/1056`; `TENANT_HIERARCHY_PORT` stays bound to `UnavailableTenantHierarchyAdapter`; the `USER.INVITE` delegation rules are untouched; the existing unit and e2e specs asserting `1056` for a bank role remain valid.

- **The one exception is not this route.** The bank's first user, the existing role `BANK_HR_HEAD` ("HR Admin" is a UI label), is invited by Sales CRM (Invite HR Admin, 3.5.11.31) through the controlled Identity port `BANK_FIRST_USER_PORT` ([3.5.1.I4](/wiki/spaces/IB/pages/137560304/3.5.1.I4.+Bank+First+User+Contract+Specification)), only for a bank that is `ACTIVE` and only for exactly the role `BANK_HR_HEAD` at exactly a tenant scope on exactly that bank. It reuses the `USER_INVITATION` template, token service, outbox and resend limits of this page's family but does not pass through `UserInvitationService`.

- The Bank HR Head can be invited, accept, set a password and sign in; tenant-scoped authorization decisions keep answering `503/2020` until a real hierarchy adapter ships.

- **One bank per user (PO ruling 2026-11-01, A29, D33; built in slice 3).** A bank user belongs to exactly one bank, and no user mixes an internal role with a bank role. This API therefore never reuses an `INVITED`\-only user who holds a tenant-targeted invitation (`user_invitations.target_tenant_id` set): the invitation is refused `409/1054`, so an internal invitation can never attach to a bank user's account. A user past `INVITED` is already `409/1054`. Bank roles through this route still answer `503/1056`. A separate login per bank (or for the internal role) needs a different email address and is outside this batch. This is a ruling, not a database constraint (decision record Risk 6); later external-user and bank-role assignment APIs must refuse a second tenant or a mix of internal and bank roles.

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> Approved design contract. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. Required code and migration changes are implementation work.

## Flexible Sales placement: current rule

> **Info**
>
> Current design decision (PO-approved 2026-10-28): every selectable reporting level is offered at once within the caller's reach (SELECTABLE\_MANAGER\_POSITIONS: SALES\_HEAD → \[PLATFORM\_ADMIN\]; SALES\_MANAGER → \[SALES\_HEAD\]; SALES\_EXECUTIVE → \[SALES\_MANAGER, SALES\_HEAD\]). A level is no longer reached only as a fallback when no nearer-level manager exists. Design publication does not verify code, migrations or CI.

| Caller | Adding a Head | Adding a Manager | Adding an Executive |
| --- | --- | --- | --- |
| Super Admin | the Super Admin | every Sales Head | every Sales Head and Manager |
| Sales Head | n/a | herself | herself and her Managers |
| Sales Manager | n/a | n/a | herself |

- Reach: a Sales Head or Sales Manager may choose only within her own branch (herself and the placed users below her); the Super Admin (USER.INVITE at PLATFORM) may choose in every reporting tree. A chosen manager must be placed, ACTIVE and hold the role matching its position.

- There is no nearest-eligible default or availability-based fallback: any offered level is a valid choice, and the Super Admin is never accepted as the chosen manager of a new Manager or Executive. SALES\_POSITION\_PARENTS stays the wider validity matrix (a Manager or Executive may still stand under the Super Admin when Deactivate User moves them there).

- No automatic reparenting when a new intermediate joins. Explicit authorized reporting-line change closes old history and opens new line.

- User can have multiple Authorization roles but one primary business Sales position. Reporting parent never supplies role grants.

- Authorization permission, delegation rule, scope witness and business placement policy all pass independently. Super Admin reporting root is an actual eligible user ID, not a role code or fabricated record.

- Internal invitation creates PENDING reporting intent in shared UOW; activation (3.5.1.14 Verify Activation MFA) revalidates the pending line against the wider placement matrix SALES\_POSITION\_PARENTS (isAcceptableManager), not against the choosable list, before ACTIVE. If a newly available intermediate appears, do not silently reparent; require explicit reviewed reassignment.

- Concurrent selection/create/activation/reparent serialize on stable organization/branch hierarchy coordination plus consistent affected-user lock order; manager eligibility must be revalidated within commit.

- Tenant/prospect creation by authorized Super Admin/Head/Manager/Executive starts unassigned: created\_by is provenance, not owner/target. Later assignment does not change reporting lines.

This supersedes the prior strict adjacent-only instruction and the later nearest-eligible / fallback rule (PO ruling 2026-10-28). It is a design update, not evidence of deployment. Structural missing/malformed manager and safe business eligibility refusal remain distinct.

## Current invitation-form integration and implementation state

> **Info**
>
> Reporting-manager field and frontend discovery contracts are newly specified; implementation/CI not independently verified. Identity owns invitations; User Management owns employee hierarchy; Authorization owns access scopes.

Assignable role selector [[3.5.2.28. List My Assignable Roles API Specification]]

Eligible reporting managers [[3.5.3.2. List Eligible Reporting Managers API Specification]]

Invitation administration list [[3.5.1.24. List User Invitations API Specification]]

Password policy [[3.5.1.26. Get Password Policy API Specification]]

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface SendUserInvitationRequestDto {
  email: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  countryCode: string;
  mobileNumber: string;
  departmentId: string; // required Department selection; Sales is fixed SALES
  reportingManagerUserId?: string; // INTERNAL Sales context; validated by User Management
  assignments: InvitationAssignmentInput[];
}
// Approved HTTP projection of Authorization input; owned by Authorization.
interface InvitationAssignmentInput {
  roleId: string;
  scopes: AssignmentScopeInput[];
  validFrom?: string;
  validUntil?: string;
}

type AssignmentScopeInput =
  | { scopeType: 'PLATFORM' | 'SELF'; tenantId?: never; regionId?: never; branchId?: never }
  | { scopeType: 'TENANT'; tenantId: string; regionId?: never; branchId?: never }
  | { scopeType: 'REGION'; tenantId: string; regionId: string; branchId?: never }
  | { scopeType: 'BRANCH'; tenantId: string; regionId: string; branchId: string };
```

### Request JSON

```json
{
  "email": "priya@samplebank.com",
  "firstName": "Priya",
  "lastName": "Sharma",
  "assignments": [
    {
      "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "scopes": [
        {
          "scopeType": "TENANT",
          "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31400"
        }
      ]
    }
  ],
  "countryCode": "+91",
  "mobileNumber": "9876543210",
  "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001"
}
```

### Response DTO

```typescript
interface SendUserInvitationResponseDto { userId: string; employeeCode: string; invitationId: string; invitationStatus: 'PENDING'; deliveryStatus: 'QUEUED'; expiresAt: string; }

interface SendUserInvitationHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: SendUserInvitationResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "User invitation created",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "employeeCode": "EMP-2001",
    "invitationId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "invitationStatus": "PENDING",
    "deliveryStatus": "QUEUED",
    "expiresAt": "2026-10-12T06:55:00.000Z"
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

HTTP 409 / 1054

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "1054",
  "message": "User cannot be invited in the current state",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1055

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1055",
  "message": "Invitation management rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1056

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1056",
  "message": "Invitation management temporarily unavailable",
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

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Send User Invitation

# 2\. Purpose

Create an invite-only user and invitation together with validated pending multi-role/scope assignments, then arrange durable delivery. Identity owns onboarding; Authorization owns assignment intent and policy.

# 3\. Interface Type

HTTP API + in-process application contract

# 4\. API Exposure

BOTH

# 5\. Primary Consumer

React Web Application; approved backend modules through the application port

# 6\. Transport

HTTP / REST externally; in-process service internally, no self-HTTP calls

# 7\. HTTP Method

POST

# 8\. Endpoint

`POST /api/v1/identity/invitations`

# 9\. Authentication Requirement

Global APP\_GUARD; signature, RS256, issuer, audience, expiry and required claims followed by authoritative user/session/device/credential validation. Invalid authentication returns 401 / 1020.

# 10\. Authorization Requirement

Authorization decision on the trusted resource and requested assignment intent; default deny. Identity does not read Authorization persistence.

# 11\. Required Permission

USER.INVITE

# 12\. Applicable Scope

All requested assignment targets through Authorization; no caller-selected scope bypass.

# 13\. Step-Up MFA Requirement

Apply permission metadata via Authorization; recent MFA does not itself grant authority.

# 14\. Request Headers

Authorization: Bearer <access-token>

Content-Type: application/json

`x-correlation-id`: optional UUID. Use server-observed IP and sanitized User-Agent. This route uses an explicit Bearer token; no unconditional Origin/Referer CSRF guard applies.

# 15\. Response Headers

x-correlation-id matches traceId; Cache-Control: no-store. Retry-After is included for cooldown/rate-limit rejection where a safe delay is known. No sensitive state in headers.

# 16\. Path and Query Parameters

| Field | Required | Validation |
| --- | --- | --- |
| email | Yes | Valid email ≤320; normalize through existing shared identifier contract |
| firstName / lastName | Yes | Nonempty trimmed text ≤100 each |
| middleName | No | Text ≤100 |
| countryCode / mobileNumber | Yes | Required paired international phone inputs; E.164-compatible total ≤15 digits after normalization; no India-only ten-digit assumption. |
| assignments | Yes | 1–20 approved cap; no duplicates; validated entirely by Authorization |
| assignment.roleId | Yes | UUID; ACTIVE assignable role |
| assignment.scopes | Yes | 1–20 current cap; exact scope DTO and required IDs validated by Authorization |
| validFrom / validUntil | No | UTC ISO timestamps; ordered validity window |
| departmentId | Yes | UUID of active applicable Department; selected through 3.5.3.11. Fixed SALES for Sales positions. New missing/malformed400/0001; ineligible422/3015; unavailable owning validation503/1056. |

# 17\. Request DTO

```typescript
interface SendUserInvitationRequestDto {
  email: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  countryCode: string;
  mobileNumber: string;
  departmentId: string; // required Department selection; Sales is fixed SALES
  reportingManagerUserId?: string; // INTERNAL Sales context; validated by User Management
  assignments: InvitationAssignmentInput[];
}
// Approved HTTP projection of Authorization input; owned by Authorization.
interface InvitationAssignmentInput {
  roleId: string;
  scopes: Array<{ scopeType: 'PLATFORM' | 'TENANT' | 'REGION' | 'BRANCH' | 'SELF'; tenantId?: string; regionId?: string; branchId?: string }>;
  validFrom?: string;
  validUntil?: string;
}
```

# 18\. Field Validation Summary

Strict DTO UUID/scalar bounds;20 assignments and20 scopes per assignment. countryCode/mobileNumber required paired international number inputs. reportingManagerUserId is optional syntactically but required by effective business placement policy; a Head may default to the acting eligible administrator root.

| Field | Business rule |
| --- | --- |
| reportingManagerUserId | Actual eligible parent from the choosable list within the caller's reach: Head→Super Admin; Manager→a Sales Head; Executive→a Sales Manager or Sales Head (all levels offered at once; Super Admin never for a Manager or Executive). No fabricated root, peer/self/cycle.<br>**Release 1 Manager default.** When a Sales Manager invites a Sales Executive and omits reportingManagerUserId, the manager defaults to the inviting Manager, if she is an eligible manager; otherwise 400/0001 with the validation message "reportingManagerUserId is required for this position" (the missing-field row of the reporting-manager error contract; no separate error code). A Manager may invite only Executives under herself (403/3012). |
| tenant context | Only assignments\[\].scopes hierarchy IDs; Bank HR does not acquire a Sales reporting relation. |
| refusal | Missing/malformed structural selector400/0001; authoritative ineligible/forbidden placement403/3012. User Management outage during Send503/1056.<br>**stateId** (Release 1, optional): UUID of an `ACTIVE` State and Union Territory catalogue row, or `null` for All India. Anything else is 400/0001. Stored on the user's business profile; grants no authority. |

# 19\. Authorization policy

Authorize USER.INVITE using current scoped actor assignment, delegation rule and protected policy. PLATFORM is explicit but does not waive internal Sales downline or bank ownership constraints. Resolve current reporting/position context through User Management; unavailable authoritative hierarchy blocks the affected invitation, not an allow-all fallback.

# 20\. Step-up enforcement

Apply USER.INVITE permission metadata and policy; where requires\_step\_up\_mfa is true and freshness fails, return the existing Authorization assurance decision. No grant of authority follows merely from possessing a recent OTP. This batch does not invent a public step-up endpoint.

# 21\. Multiple assignments

Validate the entire requested assignment plan atomically: 1–20 assignments and 1–20 scopes per assignment, with no duplicate normalized role/scope/window requests. PLATFORM/SELF have no organization IDs; TENANT requires tenant; REGION adds region; BRANCH adds branch. EXTERNAL bank roles require tenant-bearing scopes. Tenant/region/branch context must be resolved by Tenant Management; until available, those flows return invitation unavailable 503/1056. An internal Sales invitation initially uses explicit PLATFORM scope with independent hierarchy enforcement.

# 22\. New-user baseline

Create a new INVITED identity, or reuse an eligible existing INVITED-only identity with no established credential, or with a retired credential (3.5.1.I3), and no live invitation. Preserve immutable userId and previous invitation history. Never reuse ACTIVE/REGISTERED/ineligible identities or a still-live invitation: safely return 409/1054 after actor authorization. Expired outstanding invitations normally use Resend. A revoked invite may be reissued as a new invitation/source record after current authorization; old revoked/superseded assignments stay terminal and new intent is separately validated. No automatic profile/role overwrite or account merging.

**Amendment 2026-11-01 (one bank per user).** The reuse rule above never reuses an INVITED-only identity that has a tenant-targeted invitation: safely return 409/1054 (Active Clients A29, D33).

# 23\. Race-safe uniqueness

Unique normalized\_email and conditional invitation-state constraints are the database arbiters. Resolve/reuse under the shared per-user or normalized-identifier creation gate, then recheck credential and active-invitation state. Concurrent create/reinvite produces one accepted plan; replay returns original result only under its idempotency contract and current actor authority. Conflicting intent never silently merges.

# 24\. Assignment provenance

Authorization pending source assignments use stable invitationId. User Management creates business profile and PENDING reporting intent with invitation provenance in the same SQL UOW; activation revalidates the pending line against the wider placement matrix (SALES\_POSITION\_PARENTS) before ACTIVE. Identity does not store employee/reporting hierarchy or duplicate tenant-role authority. Revoke/reissue ends old pending intent; no history resurrection.

# 25\. Token and expiry

Approved D1: 32 CSPRNG bytes, canonical base64url delivery, SHA-256 binary verifier, 48-hour persisted expiry. Token uniqueness and single pending invitation are database-enforced where supported. No token or full URL in the response.

# 26\. Delivery semantics

Persist a protected invitation-delivery obligation before success. Raw token is not placed in general Identity rows, audit, logs or an unencrypted outbox. Reuse the approved secret-bearing delivery pipeline; encrypted short-lived payload access/retention must be implemented before endpoint completion. USER\_INVITATION requires invitationUrl and expiresInHours.

# 27\. Email acceptance

QUEUED means a durable notification obligation exists, not that the provider delivered it. Template validation/handoff failures before durable acceptance roll back; post-commit provider failures remain visible and retryable.

# 28\. Internal caller contract

In-process invite(command, actorContext, unitOfWork?) executes the same validation and policy. Trusted workload identity may invoke only separately approved service authority; it may not supply an arbitrary user ID to impersonate an inviter.

# 29\. Processing Flow

- Validate guard, restricted-session gate, DTO, CSRF where required and distributed administrative budget.

- Validate the entire role/scope plan through Authorization and reportingManagerUserId through User Management; required MFA assurance comes from Identity.

- Under shared SQL unit of work and consistent security/policy locks, revalidate actor, target, hierarchy and duplicate state.

- Create/reuse eligible INVITED identity; create PENDING invitation; persist Authorization pending source assignments and required User Management reporting intent through their ports.

- Persist durable Audit and encrypted immediate invitation Notifications work in the same transaction. Commit all or none.

- Dispatch after commit; job recovers missed dispatch. Return safe IDs/status/expiry, never token or full URL.

# 30\. Rate Limiting

Apply the endpoint policy from approved decision D7. Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 31\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 32\. Transaction Boundary

One SQL unit of work covers Identity user/invitation, Authorization pending assignment/scope intent, User Management reporting/business context, durable Audit and encrypted Notifications request. Each owning port enlists without independently committing. No provider/Cosmos network calls inside SQL. If a required port cannot enlist or revalidate, refuse release of the affected flow and document a concrete durable alternative.

# 33\. Concurrency

Recheck permission/assignment decisions at commit using supported Authorization concurrency/version controls. Protect normalized-email uniqueness and one active invitation; all-or-nothing assignment creation. Administrative policy changes must not race an unchecked stale decision.

# 34\. Idempotency and Retry

No client Idempotency-Key contract is introduced in this baseline. A lost-response duplicate returns the safe target-state conflict. Durable notification dispatch is idempotent by invitation ID/send generation.

# 35\. Success HTTP Status

200 OK. Durable delivery acceptance is represented explicitly as QUEUED; success does not assert provider delivery.

# 36\. Success Message

`User invitation created`

`@SuccessMessage('User invitation created')`

# 37\. Success Response DTO

```typescript
interface SendUserInvitationResponseDto { userId: string; employeeCode: string; invitationId: string; invitationStatus: 'PENDING'; deliveryStatus: 'QUEUED'; expiresAt: string; }
```

# 38\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "User invitation created",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "employeeCode": "EMP-2001",
    "invitationId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "invitationStatus": "PENDING",
    "deliveryStatus": "QUEUED",
    "expiresAt": "2026-10-12T06:55:00.000Z"
  }
}
```

# 39\. Public Application Error Codes

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Structural validation | 400 | 0001 | Validation failed |
| Invalid/expired authentication | 401 | 1020 | Authenticated session is invalid or expired |
| Authentication dependency failure | 503 | 1073 | Authentication validation temporarily unavailable |
| Mandatory password-change restriction | 403 | 1043 | Password change required |
| Target cannot be invited | 409 | 1054 | User cannot be invited in the current state |
| Invitation management throttle | 429 | 1055 | Invitation management rate limit exceeded |
| Dependency failure | 503 | 1056 | Invitation management temporarily unavailable — a dependency failed, including Notifications refusing the invitation email (notifications disabled, or the notification type inactive or invalid). The Notifications codes 6003 / 6004 are never returned by this API. |
| Unexpected failure | 500 | 0000 | Platform-standard generic failure |
| Reporting placement refused | 403 | 3012 | Reporting manager not eligible |
| Department selection is not eligible | 422 | 3015 | Department is not eligible |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 40\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 41\. Failure Example

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "1054",
  "message": "User cannot be invited in the current state",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

# 42\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 43\. Entities Used

users: initial INVITED insert; user\_invitations: PENDING insert; Authorization assignment/scope entities are mutated only through its port in the shared unit of work; durable invitation delivery/audit obligations.

# 44\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 45\. Configuration Used

IDENTITY\_INVITATION\_EXPIRY\_HOURS approved 48; TOKEN\_BYTES=32; SINGLE\_ACTIVE\_TOKEN=true; IDENTITY\_FRONTEND\_URL; approved invitation-management rate limits and bounded DTO caps.

# 46\. Services and Utilities

InvitationService, InvitationTokenService, AuthorizationPort, AssignmentLifecycleService via port, IdentityAuditPublisher; shared email normalization and Notifications provider abstraction.

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 47\. Audit Events

Approved USER\_INVITED and USER\_INVITATION\_SENT (sent means durable send acceptance, not email delivery). Authorization owns its pending-assignment audit publications. Retain actor, target and source IDs, never token/URL.

# 48\. Audit Context

Use trusted actor/target/resource IDs, UTC time, traceId/correlationId, safe normalized reason and actual transition outcome. Durable event IDs/idempotency keys prevent duplicate publication; no Cosmos calls occur while holding the SQL transaction. Verify events against the merged Audit validation contract.

# 49\. Notifications and Delivery

Use the endpoint-specific durable obligation described above. Do not put raw OTP/token/signing key/password in ordinary audit/outbox payloads. Secret-bearing invitation/OTP delivery requires the established protected pipeline and an active type/channel/template. Durable QUEUED is distinct from delivered; permanent/configuration failures remain actionable.

# 50\. Cookie Behavior

No session or cookie is issued by this endpoint. Current-session/device revocation clears the configured refresh cookie only after commit; matching path/domain/name and approved Secure/HttpOnly/SameSite=Lax attributes are preserved. Browser refresh token never appears in JSON.

# 51\. Token Transport

No bearer/refresh token is returned by these remaining endpoints under approved D2. Future normal Login MFA/Refresh retain web access token in response and HttpOnly refresh cookie; this batch does not introduce mobile transport.

# 52\. Security Considerations

HTTPS; no-store; purpose isolation; UTC expiry; request-time lifecycle checks; single-use security artifacts; database-enforced concurrency. No raw secret/token/verifier in logs, traces, metrics, response or Audit. Redact token-bearing routes/activation URLs at proxy/APM and use Referrer-Policy: no-referrer.

# 53\. Browser CSRF and CORS

This bearer-only invitation-management route issues and clears no authentication cookie. It does not require an Origin or Referer header and does not return 403/0005 for its absence. Retain configured CORS, trusted-proxy processing and current authentication/authorization. Public browser authentication, password setup and activation routes keep their separately documented CSRF policy.

# 54\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 55\. Example Request

`POST /api/v1/identity/invitations`

```json
{
  "email": "priya@samplebank.com",
  "firstName": "Priya",
  "lastName": "Sharma",
  "assignments": [
    {
      "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "scopes": [
        {
          "scopeType": "TENANT",
          "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31400"
        }
      ]
    }
  ],
  "countryCode": "+91",
  "mobileNumber": "9876543210",
  "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001"
}
```

Supply `Authorization: Bearer <access-token>`. Origin is optional for this bearer-only route; browser requests remain subject to configured CORS.

# 56\. Verification and Acceptance Criteria

- Sales invitation with valid eligible manager succeeds atomically.

- Manager cannot invite into unrelated downline despite PLATFORM scope.

- Forged/stale/inactive reportingManagerUserId refuses; hierarchy outage never allows.

- Bank HR invitation carries tenant scope only; foreign/missing hierarchy refuses.

- Reinvite revoked INVITED-only identity preserves user/history without reviving assignments.

- 1–20 bounds, concurrent duplicate and idempotency tests.

- Rollback of any owning-port write leaves no partial invitation/assignment/reporting/notification.

# 57\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 58\. Implementation Dependencies

Design-first prerequisites: implement User Management profiles, reporting-line history, the every-level-at-once placement policy (PO ruling 2026-10-28) and transaction-aware port. Reconcile seeding pages3.7.3,3.7.4,3.7.8. Tenant Management remains a separate dependency for bank scopes; do not build full tenant models or permit mock hierarchy merely to finish invitations.

Business profile model [[3.6.3.1. User Business Profiles]]

Reporting lines [[3.6.3.2. User Reporting Lines]]

Constants [[3.3.4. User Management Constants & Configuration]]

Delegation seed [[3.7.4. Role Assignment Rules Data Seeder]]

# 59\. API Summary

Send User Invitation: `POST /api/v1/identity/invitations`. Create an invite-only user and invitation together with validated pending multi-role/scope assignments, then arrange durable delivery. Identity owns onboarding; Authorization owns assignment intent and policy.

# 60\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.

## Frontend request examples: Sales and Bank HR

### Internal Sales

```json
{
  "email": "executive@example.invalid",
  "firstName": "Asha",
  "lastName": "Example",
  "reportingManagerUserId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
  "assignments": [
    {
      "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
      "scopes": [
        {
          "scopeType": "PLATFORM"
        }
      ]
    }
  ],
  "countryCode": "+91",
  "mobileNumber": "9876543210",
  "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001"
}
```

### Bank HR: future Tenant Management integration

```json
{
  "email": "hr@example.invalid",
  "firstName": "Priya",
  "lastName": "Example",
  "assignments": [
    {
      "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31402",
      "scopes": [
        {
          "scopeType": "TENANT",
          "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
        }
      ]
    }
  ],
  "countryCode": "+91",
  "mobileNumber": "9876543210",
  "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001"
}
```

Role IDs are synthetic examples; target role code is resolved by Authorization. No Sales reporting manager is invented for bank HR. First-HR commercial onboarding permission and tenant ownership must be approved and resolved through Sales/Tenant policy.

## Reviewed reporting-manager error contract

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Missing, malformed or forbidden reporting-manager field | 400 | 0001 | Validation failed |
| Unknown, inactive, incompatible or outside permitted reporting placement | 403 | 3012 | Reporting manager not eligible |
| User Management dependency unavailable during Send | 503 | 1056 | Invitation management temporarily unavailable |

Authorize the invitation operation before checking placement. 3012 deliberately does not distinguish missing managers from hidden or ineligible managers; return no hierarchy details. A directory resolver failure is not a permanent manager refusal.

### HTTP 403 / 3012

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "3012",
  "message": "Reporting manager not eligible",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## Authorized placement branch definition

A placement branch is a server-resolved reporting-tree context, not a tenant/region/branch scope and not a client assertion. A Sales Head’s ordinary placement context contains the Head and their current eligible reporting descendants; a Sales Manager places Executives under themselves. Super Admin may choose an eligible parent across authorized Head branches; their context is not limited to a Sales-only subtree, and no client-supplied manager ID creates authority.

Release 1 (PO-approved 2026-10-28): there is no fallback test for absent intermediate levels; every selectable level in the caller's reach is offered at once. A Head may directly receive an Executive whether or not she has Managers. Use ACTIVE effective reporting lines, current Identity eligibility and compatible current role grants, not profile position alone. Never silently reparent existing or pending users. Revalidate source placement within the SQL transaction and serialize against hierarchy changes.

## Create-user amendment: Department, phone and persistence

- Open Add User only when current capabilities and business actor policy allow USER.INVITE. Sales Executives never see or execute Add User, including bank HR invitations.

- Load assignable roles through 3.5.2.28; exclude SUPER\_ADMIN for every actor. Super Admin sees eligible active remaining roles; Head sees Manager/Executive in their authorized branch; Manager sees Executive; Bank HR sees eligible tenant roles in their own bank.

- On role selection load 3.5.3.11 eligible departments. Fixed Sales is selected read-only. For applicable internal Sales roles, load 3.5.3.2 eligible reporting managers based on invitee target role, never a generic directory.

- Submit the existing POST /identity/invitations. First/last names and countryCode/mobileNumber are required; middleName optional. departmentId is required for ordinary invitations, including read-only SALES; reportingManagerUserId follows the existing flexible parent policy.

- The server checks all role/scope/department/hierarchy choices inside the shared SQL unit of work. Identity owns account/invitation; User Management owns business profile/reporting; Authorization owns pending grants; Notifications and Audit accept durable work in that same unit of work. Provider I/O is after commit.

- Accept/activation revalidate department and reporting placement; inactive metadata never grants stale access. The explicitly reset fresh baseline has no legacy invitation backfill. Any retained environment requires its own forward-migration/compatibility plan; never fabricate phone numbers or departments.

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

For internal profiles persist department\_id through User Management in the existing invitation SQL UOW. No independent Department write by Identity. A well-formed but inactive/unmapped Department returns422/3015 without revealing unrelated mappings. Department-service unavailability is503/1056; no600x provider leak. Resend/revoke do not start requiring new contact fields on historical invitations.

### HTTP 422 / 3015

```json
{
  "httpStatus": 422,
  "httpError": "Unprocessable Entity",
  "appCode": "3015",
  "message": "Department is not eligible",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## Employee-code creation, phone replacement and final validation

- Keep Identity user\_id and user\_business\_profile\_id as UUID primary keys. Replace the optional, unspecified employee\_id field with employee\_code in the fresh baseline; the public field is employeeCode. Do not retain two aliases for the same generated value.

- User Management allocates EMP-2001, EMP-2002, … from one database-wide BIGINT SQL sequence user\_management\_employee\_code\_seq, START WITH 2001, INCREMENT BY 1, NO CYCLE. Prefix EMP- and sequence start are schema/code policy, not runtime configuration. Gaps after rollback or allocation failure are expected; never promise contiguous numbering.

- Generate once when the first ordinary INTERNAL business profile is created, in the invitation SQL unit of work. Every non-bootstrap internal profile, including PLATFORM\_SUPPORT, requires a unique code. The designated PLATFORM\_ADMIN bootstrap root may have employee\_code=NULL. Bank employee identifiers belong to future tenant membership; do not allocate internal codes to bank invitees.

- Employee code is server-owned, immutable, never recycled after revocation/deactivation, and not a login identifier or permission grant. Clients must not submit employeeCode/employeeId in Send, Accept or resend requests. Normalized email remains the unique login identifier.

- Resend, activation, exact retry and authorized re-invitation of the same eligible INVITED identity reuse its profile and employeeCode. A failed Send rolls back the profile, account and durable handoffs; a sequence gap may remain. Never use COUNT+1, MAX+1, a process-local counter or a seeder sequence reset.

- Send success adds employeeCode:string for this release's supported internal invitees. List Users adds employeeCode:string|null and matches search against name, email or code within authorized visibility. Case-insensitive literal code search; no SQL wildcard interpretation. Return the persisted value, never derive it from page position.

- Employee code is business personal data: expose only in authorized user projections. Do not add it to access tokens, notification secrets or generic Audit metadata. No new secret or background job is needed.

On success persist INVITED; invitationStatus=PENDING is a separate invitation state. Re-invitation phone replacement follows D4; countryCode/mobileNumber follow D3; the Add User actor check follows the complete actor-context rule in 3.5.3.0 §10 [[3.5.3.0. Create User and Department Contract Decisions]]. Bank plans remain503/1056 until their storage contracts exist.

Phone: countryCode +\[1-9\]\[0-9\]{0,2}, recognized calling code; national digits4–14; total≤15; shared libphonenumber-js possible-number validation. Employee-code allocation failure maps to503/1056 and rolls back all business state. Reject client employeeCode/employeeId/status/directoryStatus as unknown fields.

Fresh-baseline rollout approved for the user's explicitly reset, disposable pre-production databases. Consolidate schema changes before production only after confirming each target is disposable/reset and no retained data depends on old Prisma history. A new baseline creates SALES\_EXECUTIVE directly with the same canonical seeded role UUID, department FK, sequence and current constraints; no rename/backfill DML is needed on an empty database. Update all source/test/comments/DTOs/docs and seed references. Never rewrite migration history on an environment that must retain its data; such an environment requires a forward migration or an explicitly authorized reset. No database was reset or migration applied by this documentation update.

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

### B. USER\_REPORTING\_LINE\_CHANGE\_REFUSED

| Field | Required value |
| --- | --- |
| sourceModule / category / result | `users / USER_MANAGEMENT / DENIED` |
| resource | `USER`; resourceId equals affectedUserId, both the real target user ID |
| actor | Explicit caller through userAuditActor |
| metadata | Optional proposedManagerUserId, UUID\_ID; no primaryRoleChangeRequested or other keys |
| failure.reasonCode | Exactly one of the seven closed USER\_REPORTING\_LINE\_REFUSAL\_REASON values below |

| Typed outcome | Internal reason / unchanged public response |
| --- | --- |
| Target outside caller downline | `OUTSIDE_AUTHORITY`; 403/2008 or undisclosing 404/3001 |
| Simulation: manager outside authority | `MANAGER_OUTSIDE_AUTHORITY`; 403/2008 |
| Protected target, including primary-role port | `PROTECTED_TARGET`; 403/2008 |
| Unassignable role or non-Sales position | `ROLE_UNAVAILABLE`; 403/2008 |
| Simulation manager ineligible / invitation NOT\_ELIGIBLE | `MANAGER_NOT_ELIGIBLE`; existing 403/3012, subject to durable target identity condition |
| Direct reports cannot follow the new role | `REPORTS_INCOMPATIBLE`; 409/3032 |
| No eligible reporting manager for the new role | `NO_ELIGIBLE_MANAGER`; 409/3033 |

The 404/3001 OUTSIDE\_AUTHORITY outcome is audited with the same reason and the public response stays undisclosing. Genuine unknown-user outcomes are not audited as OUTSIDE\_AUTHORITY. Only approved identifiers are recorded; no foreign profile/contact data is loaded to enrich the event. Not audited by this event: a missing required reporting manager (400/0001, validation refusal), POSITION\_CONFLICT, 3022, 3023, 3026 (deferred to a general user-management refusal contract), TARGET\_NOT\_FOUND, outages. For these new User Management refusals, do not publish existing successful-transition event types with FAILED. Existing registered Authorization FAILED producers keep their documented contracts. primaryRoleChangeRequested is not a metadata key. Publication: from UserUpdateService.update's catch block after rollback, via the existing durable refusal-publication policy (no refused business unit of work is passed; an awaited independent durable-acceptance attempt, best-effort as to outcome; a publish failure is logged with event type and reason only and never masks the refusal). Invitations: published only when the target identity existed durably before the refused transaction (for example a reused invited identity). A user ID allocated inside the rolled-back transaction does not qualify; no ID is invented and no email replaces it. New-invitee placement refusals are EXCLUDED from this event in this slice. Identity may invoke the User Management refusal publisher after rollback; the event stays sourceModule users / USER\_MANAGEMENT; ownership does not move to Identity. Successful reporting-line events keep resourceType USER\_REPORTING\_LINE and the real line ID.

USER\_REPORTING\_LINE\_REFUSAL\_REASON contains exactly the seven symbolic values in the table. Added 2026-12-01 (Jira IB-29), PO-approved: REPORTS\_INCOMPATIBLE and NO\_ELIGIBLE\_MANAGER. The publisher may use its own independent persistence boundary for the Audit outbox; “no unit of work” never means that the failed business transaction is reused or durable acceptance is skipped. No fire-and-forget publication. A logged publication failure is an Audit gap, not an accepted event; it preserves the original refusal.

Permission-denial ownership follows section A of the canonical amendment. Reused-identity refusal publication invokes the User Management-owned publisher after rollback; source remains users. No new-invitee event is fabricated. Public responses, invitation identifiers and success events are unchanged.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].
