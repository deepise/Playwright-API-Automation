---
pageId: "105840661"
title: "3.5.1.14. Verify Activation MFA API Specification"
spaceKey: "MIDAS"
version: 17
lastModified: "2026-11-23T11:18:01.811Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105840661/3.5.1.14.+Verify+Activation+MFA+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.14. Verify Activation MFA API Specification

**Table of Contents**

noteef6375bc0cfcpanel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Placement re-check kept.** Activation keeps its existing placement re-check (activateForInvitation). The manager must still be an eligible manager for the invitee's position within the hierarchy; otherwise activation fails and nothing is activated. The re-check uses the wider placement matrix (SALES\_POSITION\_PARENTS, isAcceptableManager), not the list of managers an administrator may choose (PO ruling 8, 2026-10-28), so a pending line that Deactivate User moved under the Super Admin stays valid.

- **Manager source.** The manager is always taken from the user's current `PENDING` reporting line, never from the invitation row or the inviter. The invitation's `invited_by_user_id` is history only and grants nothing.

- **Invitation.** Activation resolves the newest `ACCEPTED` invitation. A user whose invitation was restarted by Reactivate User (3.5.1.I3 `restartInvitation`) has earlier invitation rows kept as history.

- **activated\_at** is written only when it is empty. A user activating after an invitation restart gets it for the first time; it is never overwritten.

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Placement re-check kept.** Activation keeps its existing placement re-check (activateForInvitation). The manager must still be an eligible manager for the invitee's position within the hierarchy; otherwise activation fails and nothing is activated. The re-check uses the wider placement matrix (SALES\_POSITION\_PARENTS, isAcceptableManager), not the list of managers an administrator may choose (PO ruling 8, 2026-10-28), so a pending line that Deactivate User moved under the Super Admin stays valid.

- **Manager source.** The manager is always taken from the user's current `PENDING` reporting line, never from the invitation row or the inviter. The invitation's `invited_by_user_id` is history only and grants nothing.

- **Invitation.** Activation resolves the newest `ACCEPTED` invitation. A user whose invitation was restarted by Reactivate User (3.5.1.I3 `restartInvitation`) has earlier invitation rows kept as history.

- **activated\_at** is written only when it is empty. A user activating after an invitation restart gets it for the first time; it is never overwritten.

> **Warning**
>
> **RETIRED 2026-11-23.** This API no longer exists: `POST /api/v1/identity/activation/mfa/verify` answers `404`. Accept Invitation (3.5.1.13) now activates the account itself (moving the user `INVITED` to `ACTIVE` with the activation steps described in sections 24 and 25 below) and issues no activation challenge, and no account is left in the `REGISTERED` state, so there is no code to verify. Login no longer starts activation: its `nextStep` is always `VERIFY_LOGIN_MFA`. Error codes 1046 to 1053 are retired and will not be reused. Decision record: docs/decisions/2026-11-23-retire-activation-mfa.md (Jira IB-3). The text below is kept as history only. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

note9dd4a0def42epanel\_c1

**Amendment 2026-11-01 (Gate built in Active Clients slice 2; controlled-port re-check and bank lock built in slice 3, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A15, A20, ADR-0065, ADR-0066); the gate is built in slice 2 ("Build log: slice 2" in the record, migration `20261101120000_external_tenant_gate` adds `user_invitations.target_tenant_id`) and the lock and re-check in slice 3 ("Build log: slice 3", commit 0040c56 on feat/active-clients). Evidence: local validation only; not pushed or deployed. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Bank first-user invitation (gate built in slice 2).** For an invitation whose `target_tenant_id` (3.5.1.I4 [[3.5.1.I4. Bank First User Contract Specification]]) names a bank, Verify Activation MFA reads the bank status with `TENANT_OPERATIONAL_STATUS_PORT.statusesOf([target_tenant_id])` inside the activation transaction before any write, so before activating the assignments (the invitee's assignment is still `PENDING`, so `EXTERNAL_TENANT_ACCESS_PORT.check` is not used). Bank not `ACTIVE` (also unknown): `400/1046`. Bank status cannot be read: `503/1053`, fail closed. No new Identity code is allocated. Resend Activation MFA is not gated.

- **Built in slice 3 (bank first-user slice).** Verify Activation MFA takes the bank's lifecycle lock (`TenantAccessGate.lockInvitationTarget`) first, before it writes the user row, replacing slice 2's unlocked check in this one step (the canonical order is invitee gate, bank lifecycle, Department catalogue, Authorization). It then passes the invitation's `targetTenantId` to the controlled option of `INVITATION_ASSIGNMENT_PORT` (3.5.2.17 section 13: `activate` with `targetTenantId`), which re-checks under its lock (re-entrant) that the tenant is `ACTIVE`. Invitations with no `target_tenant_id` skip the status call and are unaffected; the existing placement re-check is unchanged. The per-step table is on 3.5.1.I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]].

**Amendment 2026-11-01 (Gate built in Active Clients slice 2; controlled-port re-check and bank lock built in slice 3, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A15, A20, ADR-0065, ADR-0066); the gate is built in slice 2 ("Build log: slice 2" in the record, migration `20261101120000_external_tenant_gate` adds `user_invitations.target_tenant_id`) and the lock and re-check in slice 3 ("Build log: slice 3", commit 0040c56 on feat/active-clients). Evidence: local validation only; not pushed or deployed. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Bank first-user invitation (gate built in slice 2).** For an invitation whose `target_tenant_id` ([3.5.1.I4](/wiki/spaces/IB/pages/137560304/3.5.1.I4.+Bank+First+User+Contract+Specification)) names a bank, Verify Activation MFA reads the bank status with `TENANT_OPERATIONAL_STATUS_PORT.statusesOf([target_tenant_id])` inside the activation transaction before any write, so before activating the assignments (the invitee's assignment is still `PENDING`, so `EXTERNAL_TENANT_ACCESS_PORT.check` is not used). Bank not `ACTIVE` (also unknown): `400/1046`. Bank status cannot be read: `503/1053`, fail closed. No new Identity code is allocated. Resend Activation MFA is not gated.

- **Built in slice 3 (bank first-user slice).** Verify Activation MFA takes the bank's lifecycle lock (`TenantAccessGate.lockInvitationTarget`) first, before it writes the user row, replacing slice 2's unlocked check in this one step (the canonical order is invitee gate, bank lifecycle, Department catalogue, Authorization). It then passes the invitation's `targetTenantId` to the controlled option of `INVITATION_ASSIGNMENT_PORT` (3.5.2.17 section 13: `activate` with `targetTenantId`), which re-checks under its lock (re-entrant) that the tenant is `ACTIVE`. Invitations with no `target_tenant_id` skip the status call and are unaffected; the existing placement re-check is unchanged. The per-step table is on [3.5.1.I1](/wiki/spaces/IB/pages/105873428/3.5.1.I1.+Validate+Authenticated+Session+Contract+Specification).

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> Approved design contract. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. Required code and migration changes are implementation work.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface VerifyActivationMfaRequestDto {
  challengeId: string;
  otp: string;
}
```

### Request JSON

```json
{
  "challengeId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
  "otp": "012345"
}
```

### Response DTO

```typescript
interface VerifyActivationMfaResponseDto { activated: true; loginRequired: true; nextStep: 'LOGIN'; }

interface VerifyActivationMfaHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: VerifyActivationMfaResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Account activated successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "activated": true,
    "loginRequired": true,
    "nextStep": "LOGIN"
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

HTTP 403 / 0005

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "0005",
  "message": "Request rejected by CSRF policy",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 400 / 1046

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1046",
  "message": "Activation challenge is invalid or no longer usable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 400 / 1047

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1047",
  "message": "Activation code is incorrect",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 400 / 1048

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1048",
  "message": "Activation code has expired",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 403 / 1049

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1049",
  "message": "Activation verification attempts exhausted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1052

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1052",
  "message": "Activation MFA rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1053

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1053",
  "message": "Activation MFA temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Verify Activation MFA

# 2\. Purpose

Verify a purpose-bound activation OTP and atomically transition the eligible REGISTERED user to ACTIVE, recording email verification and activating eligible invitation-origin pending assignments through Authorization.

# 3\. Interface Type

HTTP API

# 4\. API Exposure

PUBLIC — exposed HTTP does not mean unauthenticated.

# 5\. Primary Consumer

React Web Application

# 6\. Transport

HTTP / REST externally

# 7\. HTTP Method

POST

# 8\. Endpoint

`POST /api/v1/identity/activation/mfa/verify`

# 9\. Authentication Requirement

@Public(): no normal access token; possession of the purpose-bound invitation/challenge is validated by this use case. Browser mutation requests require the approved trusted-origin CSRF policy.

# 10\. Authorization Requirement

None for invitation/challenge possession; activation assignment changes still use the Authorization port.

# 11\. Required Permission

None for pre-authentication workflow

# 12\. Applicable Scope

Server-resolved invitation/activation context

# 13\. Step-Up MFA Requirement

Not an additional authenticated step-up operation; this challenge has the declared activation purpose.

# 14\. Request Headers

Content-Type: application/json

x-correlation-id: optional UUID. Use server-observed IP and sanitized User-Agent. Mutation browser requests use an explicit trusted Origin, or trusted Referer fallback under the approved CSRF policy.

# 15\. Response Headers

x-correlation-id matches traceId; Cache-Control: no-store. Retry-After is included for cooldown/rate-limit rejection where a safe delay is known. No sensitive state in headers.

# 16\. Path and Query Parameters

| Field | Required | Validation |
| --- | --- | --- |
| challengeId | Yes | UUID; resolves server-owned ACTIVATION context |
| otp | Yes | String of exactly configured digits, including leading zeroes |

# 17\. Request DTO

```typescript
interface VerifyActivationMfaRequestDto {
  challengeId: string;
  otp: string;
}
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Activation context

Approved D3 requires context\_id, credential\_version and challenge\_group\_id, linking the challenge to an accepted invitation and password generation. Legacy unbound activation challenges are invalidated; recovery requires password verification through Login. Do not infer context from user-supplied email.

# 20\. Purpose isolation

Reject LOGIN, PASSWORD\_RESET and SENSITIVE\_OPERATION challenges as 1046 without consuming an OTP attempt. An ACTIVATION challenge never authorizes another purpose.

# 21\. Eligibility and time

Require REGISTERED, an established matching credential, the newest ACCEPTED invitation as context, a current PENDING reporting line and a PENDING usable challenge. Reject at now >= expires\_at. Suspension/lock/reset or generation change makes the context unusable. Already ACTIVE is not treated as a second successful activation.

# 22\. Wrong OTP accounting

Under the approved inherited family budget, increment attempt\_count atomically; preserve REGISTERED. Attempts 1–4 return 1047; the fifth commits FAILED and returns 1049. The error response is emitted after the transaction commits. Ordinary wrong attempts do not produce terminal MFA\_FAILED events.

# 23\. Expiry and exhaustion

Expiry returns 1048 and conditional EXPIRED state; exhaustion returns 1049. Resend may renew an expired latest challenge within its allowed recovery window, but never resets the inherited attempt budget.

# 24\. Successful transition

Set VERIFIED/verified\_at; conditionally REGISTERED→ACTIVE; set email\_verified\_at once, and activated\_at only when it is empty. Invalidate other outstanding ACTIVATION contexts for this user in the unit of work. Do not consume the invitation a second time.

# 25\. Authorization activation

Call Authorization with user and invitation IDs using trusted activation evidence. Re-evaluate assignment status, role availability, validity windows and scope/tenant eligibility there. Activate only eligible PENDING assignments from that source; never revive REVOKED/EXPIRED assignments. Return no role details publicly. Zero eligible assignments does not fabricate access.

# 26\. Cross-module transaction

Current modular-monolith SQL deployment must support a shared unit of work through the port. If it cannot, this specification is blocked until a separately reviewed durable activation workflow is defined; do not claim atomicity across independent commits.

# 27\. Session decision

Approved D2: activation issues no access token, refresh cookie or session; frontend starts a fresh Login + Login MFA. This explicitly amends the older MFA entity example that establishes a session during activation.

# 28\. Runtime dependency failure

A correct OTP followed by SQL/Authorization/durable-handoff failure rolls back VERIFIED and ACTIVE; the same still-valid OTP can be retried. Incorrect-OTP accounting must not be rolled back merely because its HTTP result is 400/403.

# 29\. Processing Flow

1. Validate DTO, browser origin and endpoint throttles.

2. Resolve ACTIVATION challenge and accepted invitation context.

3. Lock/revalidate challenge, REGISTERED user and matching credential generation.

4. For wrong OTP, commit failure accounting; return the mapped error after commit.

5. For a correct OTP, atomically consume challenge, verify email and activate user.

6. Ask Authorization to activate only eligible pending assignments linked to the accepted invitation, in the same SQL unit of work.

7. Persist activation/audit obligations and commit; return LOGIN next step.

# 30\. Rate Limiting

Apply the endpoint policy from approved decision D7. Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 31\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 32\. Transaction Boundary

One SQL transaction covers challenge consumption, user activation, eligible Authorization assignment transitions via the shared unit of work, and durable audit obligations. No provider HTTP calls or synchronous Cosmos dependency.

# 33\. Concurrency

Lock activation context/user/credential with a documented shared lock order. Concurrent correct verifications produce one 200 and generic 1046 afterward. Concurrent wrong verifications each spend an attempt; attempts cannot exceed the cap. Acceptance/reset/activation races revalidate current state.

# 34\. Idempotency and Retry

Single-use verification; retry after a lost success response does not issue another success. The client can navigate to Login; it cannot recover authority from stale challenge state.

# 35\. Success HTTP Status

200 OK. Durable delivery acceptance is represented explicitly as QUEUED; success does not assert provider delivery.

# 36\. Success Message

`Account activated successfully`

`@SuccessMessage('Account activated successfully')`

# 37\. Success Response DTO

```typescript
interface VerifyActivationMfaResponseDto { activated: true; loginRequired: true; nextStep: 'LOGIN'; }
```

# 38\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Account activated successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "activated": true,
    "loginRequired": true,
    "nextStep": "LOGIN"
  }
}
```

# 39\. Public Application Error Codes

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Structural validation | 400 | 0001 | Validation failed |
| Approved CSRF rejection | 403 | 0005 | Request rejected by CSRF policy |
| Invalid/ineligible activation context | 400 | 1046 | Activation challenge is invalid or no longer usable |
| Incorrect OTP | 400 | 1047 | Activation code is incorrect |
| Expired OTP | 400 | 1048 | Activation code has expired |
| Attempt limit reached | 403 | 1049 | Activation verification attempts exhausted |
| Rate limit | 429 | 1052 | Activation MFA rate limit exceeded |
| Dependency failure | 503 | 1053 | Activation MFA temporarily unavailable |
| Unexpected failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 40\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 41\. Failure Example

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1046",
  "message": "Activation challenge is invalid or no longer usable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

# 42\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 43\. Entities Used

mfa\_challenges: attempts and terminal transition; users: status, email\_verified\_at, activated\_at; user\_credentials: generation check; user\_invitations: accepted source context. Authorization owns its assignment changes through its port.

# 44\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 45\. Configuration Used

Shared IDENTITY\_MFA\_\* configuration; approved IDENTITY\_ACTIVATION\_VERIFY\_RATE\_LIMIT\_\*; durable handoff settings.

# 46\. Services and Utilities

MfaChallengeService, OtpVerifier, InvitationService, IdentityAuditPublisher; AuthorizationPort and AssignmentLifecycleService through the module boundary.

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 47\. Audit Events

Existing MFA\_VERIFIED on success and MFA\_FAILED only on terminal failure. Approved USER\_ACTIVATED records transition; Authorization publishes its own canonical assignment events. Individual invalid-code telemetry uses reason INVALID\_OTP without redefining terminal event semantics.

# 48\. Audit Context

Use trusted actor/target/resource IDs, UTC time, traceId/correlationId, safe normalized reason and actual transition outcome. Durable event IDs/idempotency keys prevent duplicate publication; no Cosmos calls occur while holding the SQL transaction. Verify events against the merged Audit validation contract.

# 49\. Notifications and Delivery

No new notification is required by this response. Existing domain obligations, if invoked, use registered templates and durable dispatch; no synchronous provider call may weaken the transaction guarantee.

# 50\. Cookie Behavior

No session or cookie is issued by this endpoint. Current-session/device revocation clears the configured refresh cookie only after commit; matching path/domain/name and approved Secure/HttpOnly/SameSite=Lax attributes are preserved. Browser refresh token never appears in JSON.

# 51\. Token Transport

No bearer/refresh token is returned by these remaining endpoints under approved D2. Future normal Login MFA/Refresh retain web access token in response and HttpOnly refresh cookie; this batch does not introduce mobile transport.

# 52\. Security Considerations

HTTPS; no-store; purpose isolation; UTC expiry; request-time lifecycle checks; single-use security artifacts; database-enforced concurrency. No raw secret/token/verifier in logs, traces, metrics, response or Audit. Redact token-bearing routes/activation URLs at proxy/APM and use Referrer-Policy: no-referrer.

# 53\. Browser CSRF and CORS

For browser mutation authentication/cookie flows enforce the approved policy: reject null/malformed/untrusted Origin; if absent require trusted parsed Referer; otherwise reject with 403/0005. Exact scheme/host/port allowlist includes Local http://localhost:5173. Fetch Metadata is additional evidence, not a substitute; do not blanket-deny a trusted cross-origin frontend. Bearer-only business APIs do not acquire an unconditional Origin requirement.

# 54\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 55\. Example Request

`POST /api/v1/identity/activation/mfa/verify`

```json
{
  "challengeId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
  "otp": "012345"
}
```

For protected routes supply Bearer authorization. Browser/curl mutation examples use `Origin: http://localhost:5173` under configured Local policy.

# 56\. Verification and Acceptance Criteria

- Wrong attempts commit while returning errors; simultaneous wrong attempts cannot bypass the cap.

- Exactly one simultaneous correct verification activates the user.

- Authorization dependency failure rolls back correct verification and permits retry.

- Only invitation-linked eligible assignments activate; revoked or unrelated assignments stay unchanged.

- ACTIVATION OTP cannot verify Login; expired/generation-mismatched contexts fail.

- Activation response creates no session or cookie; subsequent Login + MFA establishes access.

Also test malformed input, centralized errors, CSRF rejection before security mutation, secret exclusion and actual durable audit dispatch. Tests listed here are implementation requirements, not tests executed on a repository.

# 57\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 58\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 59\. API Summary

Verify Activation MFA: `POST /api/v1/identity/activation/mfa/verify`. Verify a purpose-bound activation OTP and atomically transition the eligible REGISTERED user to ACTIVE, recording email verification and activating eligible invitation-origin pending assignments through Authorization.

# 60\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.

## Activation reporting-placement failure contract

| Outcome | HTTP / appCode | Behavior |
| --- | --- | --- |
| Required User Management, Identity or Authorization validation temporarily unavailable | 503 / 1053 | Activation MFA temporarily unavailable. Roll back the complete unit of work; valid OTP remains retryable. |
| Source-bound reporting placement definitively invalid under current policy | 400 / 1046 | Activation challenge is invalid or no longer usable. Generic public response; no manager identity/status/hierarchy disclosure. No user/role/reporting activation and no success notification. |

A permanent placement refusal must not be relabelled 503 merely because the implementation lacks a dedicated code. Preserve REGISTERED state and pending history; an authorized correction/recovery flow is required. Do not automatically choose a different manager. Distinguish a terminally invalid context from an infrastructure retry in typed internal outcomes.

The placement checked is always the user's current PENDING reporting line, never the invitation row or the inviter.

### HTTP 400 / 1046

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1046",
  "message": "Activation challenge is invalid or no longer usable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## Frontend challenge-field compatibility

Login challenge contracts use destinationMasked / expiresAt; activation contracts use maskedDestination / expiresInSeconds. Retain each published DTO and map them in the frontend API adapter. No duplicate alias fields or undocumented renaming. Use server-derived remaining durations for activation countdowns.

## Department revalidation at onboarding

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Internal pending profile must have an eligible Department under current role/mapping policy. Check in the same UOW before activation of user, grants or reporting line. Required owning validation unavailable returns503/1053; definitive placement/context ineligibility follows 1046 without disclosing Department administration internals. Roll back user/grant/reporting/Audit/notification mutations atomically. An existing user is never silently moved to a new department default.

## First activation and platform joining projection

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

The same activation UOW which first transitions REGISTERED to ACTIVE stamps activated\_at once. Retry/reauthentication does not change it. User Management derives joinedAt/dateOfJoining from the committed Identity value. This adds no request field, response token or new error code.

## Activation timestamp persistence guard

Apply service rules and repository-level conditional write-once enforcement to activated\_at; reject clearing/overwriting the established timestamp, preserve on retry/concurrent activation, and test against real SQL. No trigger/new request field/error allocation. This batch does not change existing activation success semantics.

## Explicit deactivation reassignment provenance

**Release 1:** Deactivate User moves a pending invitee's PENDING line to the recipient found by its recipient search (3.5.3.19: the first ancestor of the deactivated manager that is an eligible manager and pairs with every report). The invitation and its token are unchanged. For a moved pending invitee, activation re-checks the current PENDING line: the manager on that line must still be an eligible manager for the invitee's position within the hierarchy. It must not reject an approved direct-to-Head/root placement solely because another intermediate manager exists. Never accept a client claim that an intermediate is unavailable.

Add nullable placement\_action\_id on user\_reporting\_lines,FK to user\_management\_actions.action\_id (NO ACTION). Ordinary rows defaultNULL. A newly transferred direct report keeps its existing invitation source binding when PENDING and records this trusted deactivation action ID. The old edge ends MANAGER\_DEACTIVATED; the new edge is ACTIVE/PENDING as appropriate. The owning policy verifies action\_type=DEACTIVATE\_USER,action.target\_user\_id=old manager,action.recipient\_user\_id=new parent and the actual transition; this reference does not grant permission or waive current recipient eligibility. Later explicit reparent replaces/clears this provenance. Insert the uncommitted action row before linked edges as needed,with all final effects validated before the single transaction commits; failure rolls everything back.

This changes only the pending placement proof supplied by User Management after an explicit approved deactivation transfer. Existing MFA/code,source invitation,current Identity/Authorization eligibility and error contracts remain. Another eligible intermediate does not invalidate this proven transferred placement; an untrusted/ended/replaced reference never authorizes it.
