---
pageId: "105906177"
title: "3.5.1.18. Revoke User Invitation API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-28T13:32:49.835Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105906177/3.5.1.18.+Revoke+User+Invitation+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.18. Revoke User Invitation API Specification

**Table of Contents**

note98659298f4d6panel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Eligible targets.** Revoke applies to an `INVITED` user with no credential, or with a credential retired by 3.5.1.I3 (an invitation restarted by Reactivate User).

- **Revocation by Deactivate User.** Deactivating an `INVITED` user (3.5.3.19, through 3.5.1.I3 `deactivate`) revokes its `PENDING` or `EXPIRED` invitation with reason `USER_DEACTIVATED`, in the deactivation transaction. Its email is withdrawn and invitation-sourced assignments are cancelled with `INVITATION_CANCELLED`. The user becomes `DEACTIVATED`, not INVITED. `USER_DEACTIVATED` is system-set only and is not accepted in this API's request body.

- `user_invitations`' revoke-reason CHECK also allows `USER_DEACTIVATED`; `USER_INVITATION_REVOKED` is published with metadata `actionId`, `previousStatus` and `revokeReason`.

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Eligible targets.** Revoke applies to an `INVITED` user with no credential, or with a credential retired by 3.5.1.I3 (an invitation restarted by Reactivate User).

- **Revocation by Deactivate User.** Deactivating an `INVITED` user (3.5.3.19, through 3.5.1.I3 `deactivate`) revokes its `PENDING` or `EXPIRED` invitation with reason `USER_DEACTIVATED`, in the deactivation transaction. Its email is withdrawn and invitation-sourced assignments are cancelled with `INVITATION_CANCELLED`. The user becomes `DEACTIVATED`, not INVITED. `USER_DEACTIVATED` is system-set only and is not accepted in this API's request body.

- `user_invitations`' revoke-reason CHECK also allows `USER_DEACTIVATED`; `USER_INVITATION_REVOKED` is published with metadata `actionId`, `previousStatus` and `revokeReason`.

> **Info**
>
> Approved design contract. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. Required code and migration changes are implementation work.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface RevokeUserInvitationParamsDto { invitationId: string; }
interface RevokeUserInvitationRequestDto {
  reason: 'USER_CANCELLED' | 'WRONG_EMAIL' | 'ROLE_CHANGED' | 'TENANT_CHANGED' | 'SECURITY_POLICY';
}
```

### Request JSON

```json
{
  "reason": "USER_CANCELLED"
}
```

### Response DTO

```typescript
interface RevokeUserInvitationResponseDto { invitationId: string; revoked: true; }

interface RevokeUserInvitationHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: RevokeUserInvitationResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "User invitation revoked",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "invitationId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "revoked": true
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

HTTP 404 / 1057

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "1057",
  "message": "Invitation not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 409 / 1058

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "1058",
  "message": "Invitation cannot be changed in the current state",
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

Revoke User Invitation

# 2\. Purpose

Revoke an outstanding invitation and cancel its pending assignment intent through Authorization without modifying credentials or treating invitation cancellation as user deactivation.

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

`POST /api/v1/identity/invitations/{invitationId}/revoke`

# 9\. Authentication Requirement

Global APP\_GUARD; signature, RS256, issuer, audience, expiry and required claims followed by authoritative user/session/device/credential validation. Invalid authentication returns 401 / 1020.

# 10\. Authorization Requirement

Authorization decision on the trusted resource and requested assignment intent; default deny. Identity does not read Authorization persistence.

# 11\. Required Permission

USER.INVITE

# 12\. Applicable Scope

Trusted invitation and all associated pending assignment scopes through Authorization.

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
| invitationId | Yes | UUID in path |
| reason | Yes | User-selectable approved revocation reason; SUPERSEDED is reserved for replacement workflows and USER\_DEACTIVATED for Deactivate User (Release 1). Neither is accepted here. |

# 17\. Request DTO

```typescript
interface RevokeUserInvitationParamsDto { invitationId: string; }
interface RevokeUserInvitationRequestDto {
  reason: 'USER_CANCELLED' | 'WRONG_EMAIL' | 'ROLE_CHANGED' | 'TENANT_CHANGED' | 'SECURITY_POLICY';
}
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Permission baseline

Approved D5: USER.INVITE governs send/resend/revoke of outstanding invitations; use its existing step-up metadata. Do not introduce USER.UPDATE as an implicit alternative or allow the original inviter automatically.

# 20\. Eligible states

Allow PENDING or EXPIRED while target is still INVITED with no credential, or with a retired credential (Release 1, 3.5.1.I3). Already REVOKED returns 200 after authorization. ACCEPTED and SUPERSEDED return 409/1058; accepted registration must be handled by account lifecycle policy, not by cancellation of its spent invitation.

# 21\. Pending intent

Authorization cancels only source-linked PENDING assignments. Never revoke unrelated ACTIVE assignments or delete assignment history. An accepted or ACTIVE target cannot be demoted via this endpoint.

# 22\. User retention

Keep user INVITED and its immutable ID/history. No new CANCELLED user status is invented; no physical deletion or credential creation. Exception (Release 1): a revocation made by Deactivate User with reason USER\_DEACTIVATED leaves the user DEACTIVATED, because the status change belongs to the deactivation, not to this API.

# 23\. Reason persistence

The invitation model includes `revoke_reason`, `revoked_by` and `updated_at`. Persist the normalized reason, trusted revoking user ID and UTC modification time atomically with REVOKED/revoked\_at, source-plan cancellation and durable Audit. On an already-REVOKED retry preserve the first revocation actor/reason/time and do not emit a second transition event. Claude reports the migration implemented; deployment verification remains required.

# 24\. Queued email safety

Invalidate queued invitation obligations or require worker lifecycle checks before delivery. Do not rely on email cancellation to enforce revocation; validation/acceptance always reject REVOKED.

# 25\. Non-disclosure

Unknown IDs and targets outside actor scopes both return 404/1057. Never return role/tenant detail to help a denied requester distinguish them.

# 26\. Internal workflow

Internal cancellation uses the same actor-context and unit-of-work contract. Trusted system security actions require explicit registered workload authority and audited reason, not a boolean bypass.

**Release 1:** Deactivate User revokes an INVITED target's PENDING/EXPIRED invitation through 3.5.1.I3 `deactivate` in the caller's unit of work, with reason `USER_DEACTIVATED`, actor = the deactivating user and the `DEACTIVATE_USER` action ID in audit metadata.

# 27\. Processing Flow

1. Authenticate, resolve resource and authorize USER.INVITE against pending intent.

2. Lock invitation and target; revalidate lifecycle.

3. For an authorized already-REVOKED row return idempotent success.

4. For eligible PENDING/EXPIRED row conditionally set REVOKED and revoked\_at.

5. Through Authorization revoke only PENDING assignments with this invitation source.

6. Persist audit and invalidate pending token-bearing deliveries; commit.

# 28\. Rate Limiting

Apply the endpoint policy from approved decision D7. Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 29\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 30\. Transaction Boundary

Shared SQL unit of work atomically revokes invitation, source-linked pending assignments through Authorization, queued delivery eligibility and durable audit. Provider cancellation is best-effort after commit.

# 31\. Concurrency

Revoke vs accept/rotate locks the same invitation/user context. A winning acceptance prevents revoke from undoing registration; a winning revoke prevents acceptance. Authorization state is checked under its supported version/lock controls.

# 32\. Idempotency and Retry

An already-REVOKED owned/authorized invitation returns revoked=true without changing original revoked\_at or emitting another lifecycle event. Reauthorization still occurs on retry.

# 33\. Success HTTP Status

200 OK. Durable delivery acceptance is represented explicitly as QUEUED; success does not assert provider delivery.

# 34\. Success Message

`User invitation revoked`

`@SuccessMessage('User invitation revoked')`

# 35\. Success Response DTO

```typescript
interface RevokeUserInvitationResponseDto { invitationId: string; revoked: true; }
```

# 36\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "User invitation revoked",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "invitationId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "revoked": true
  }
}
```

# 37\. Public Application Error Codes

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Structural validation | 400 | 0001 | Validation failed |
| Invalid/expired authentication | 401 | 1020 | Authenticated session is invalid or expired |
| Authentication dependency failure | 503 | 1073 | Authentication validation temporarily unavailable |
| Mandatory password-change restriction | 403 | 1043 | Password change required |
| Missing or inaccessible | 404 | 1057 | Invitation not found |
| Invalid lifecycle | 409 | 1058 | Invitation cannot be changed in the current state |
| Throttle | 429 | 1055 | Invitation management rate limit exceeded |
| Dependency failure | 503 | 1056 | Invitation management temporarily unavailable — a dependency failed, including Notifications refusing the invitation email (notifications disabled, or the notification type inactive or invalid). The Notifications codes 6003 / 6004 are never returned by this API. |
| Unexpected failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 38\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 39\. Failure Example

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "1057",
  "message": "Invitation not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

# 40\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 41\. Entities Used

user\_invitations: conditional REVOKED/revoked\_at; users: eligibility read; Authorization owns revocation of source-linked PENDING assignments; pending delivery obligations are invalidated or dispatch-gated.

# 42\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 43\. Configuration Used

IDENTITY\_INVITATION\_REVOKE\_REASON constants; invitation-management throttle; permission-driven step-up freshness.

# 44\. Services and Utilities

InvitationService, AuthorizationPort, AssignmentLifecycleService via port, IdentityAuditPublisher; durable dispatch cancellation contract.

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 45\. Audit Events

Approved USER\_INVITATION\_REVOKED with actor, target, source ID and approved reason. Authorization emits its own assignment-revocation events; correlation does not mean duplicate Identity events.

# 46\. Audit Context

Use trusted actor/target/resource IDs, UTC time, traceId/correlationId, safe normalized reason and actual transition outcome. Durable event IDs/idempotency keys prevent duplicate publication; no Cosmos calls occur while holding the SQL transaction. Verify events against the merged Audit validation contract.

# 47\. Notifications and Delivery

No new notification is required by this response. Existing domain obligations, if invoked, use registered templates and durable dispatch; no synchronous provider call may weaken the transaction guarantee.

# 48\. Cookie Behavior

No session or cookie is issued by this endpoint. Current-session/device revocation clears the configured refresh cookie only after commit; matching path/domain/name and approved Secure/HttpOnly/SameSite=Lax attributes are preserved. Browser refresh token never appears in JSON.

# 49\. Token Transport

No bearer/refresh token is returned by these remaining endpoints under approved D2. Future normal Login MFA/Refresh retain web access token in response and HttpOnly refresh cookie; this batch does not introduce mobile transport.

# 50\. Security Considerations

HTTPS; no-store; purpose isolation; UTC expiry; request-time lifecycle checks; single-use security artifacts; database-enforced concurrency. No raw secret/token/verifier in logs, traces, metrics, response or Audit. Redact token-bearing routes/activation URLs at proxy/APM and use Referrer-Policy: no-referrer.

# 51\. Browser CSRF and CORS

This bearer-only invitation-management route issues and clears no authentication cookie. It does not require an Origin or Referer header and does not return 403/0005 for its absence. Retain configured CORS, trusted-proxy processing and current authentication/authorization. Public browser authentication, password setup and activation routes keep their separately documented CSRF policy.

# 52\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 53\. Example Request

`POST /api/v1/identity/invitations/{invitationId}/revoke`

```json
{
  "reason": "USER_CANCELLED"
}
```

Supply `Authorization: Bearer <access-token>`. Origin is optional for this bearer-only route; browser requests remain subject to configured CORS.

# 54\. Verification and Acceptance Criteria

- First revoke cancels only source-linked pending assignments.

- Retry preserves revoked\_at and emits no duplicate transition event.

- Accepted invitation cannot be revoked to undo a password.

- Cross-scope and unknown IDs have indistinguishable 404 responses.

- Accept/revoke race leaves no active user with partially cancelled intent.

Also test malformed input, centralized errors, CSRF rejection before security mutation, secret exclusion and actual durable audit dispatch. Tests listed here are implementation requirements, not tests executed on a repository.

# 55\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 56\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 57\. API Summary

Revoke User Invitation: `POST /api/v1/identity/invitations/{invitationId}/revoke`. Revoke an outstanding invitation and cancel its pending assignment intent through Authorization without modifying credentials or treating invitation cancellation as user deactivation.

# 58\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.
