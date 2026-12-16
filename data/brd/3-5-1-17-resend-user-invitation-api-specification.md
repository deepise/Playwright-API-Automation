---
pageId: "105611268"
title: "3.5.1.17. Resend User Invitation API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-31T21:38:38.157Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105611268/3.5.1.17.+Resend+User+Invitation+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.17. Resend User Invitation API Specification

**Table of Contents**

notea107bfd762d2panel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- Resend is allowed for an `INVITED` user with no credential, or with a credential retired by 3.5.1.I3 (an invitation restarted by Reactivate User). A REGISTERED user, or an INVITED user whose credential is not retired, still gets 409/1058.

- Resend is the recovery path when delivery of a restarted invitation ultimately fails.

- A pending invitee whose reporting line was moved by Deactivate User keeps the same invitation; Resend rotates its token under the normal rules. The invitation carries no manager authority.

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- Resend is allowed for an `INVITED` user with no credential, or with a credential retired by 3.5.1.I3 (an invitation restarted by Reactivate User). A REGISTERED user, or an INVITED user whose credential is not retired, still gets 409/1058.

- Resend is the recovery path when delivery of a restarted invitation ultimately fails.

- A pending invitee whose reporting line was moved by Deactivate User keeps the same invitation; Resend rotates its token under the normal rules. The invitation carries no manager authority.

noted83c72592a9dpanel\_c1

**Amendment 2026-11-01 (Designed, not built; NOT STARTED).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A16, A17, ADR-0066). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **This API is unchanged.** Bank roles stay refused with `503/1056` here. Resend of a bank first user's invitation (Resend HR Admin Invitation, 3.5.11.32) goes through `BANK_FIRST_USER_PORT.resend` (3.5.1.I4 [[3.5.1.I4. Bank First User Contract Specification]]), which reuses `InvitationTokenService.rotate` and its checks, so the limits of this page apply unchanged: at most `IDENTITY_INVITATION_MAX_RESENDS` (default 5) resends (`403/1060`) and at least `IDENTITY_INVITATION_RESEND_COOLDOWN_SECONDS` (default 30) between sends (`429/1059` with `Retry-After`). The rotated invitation keeps its `target_tenant_id`; the old token and queued email are withdrawn.

**Amendment 2026-11-01 (Designed, not built; NOT STARTED).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A16, A17, ADR-0066). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **This API is unchanged.** Bank roles stay refused with `503/1056` here. Resend of a bank first user's invitation (Resend HR Admin Invitation, 3.5.11.32) goes through `BANK_FIRST_USER_PORT.resend` ([3.5.1.I4](/wiki/spaces/IB/pages/137560304/3.5.1.I4.+Bank+First+User+Contract+Specification)), which reuses `InvitationTokenService.rotate` and its checks, so the limits of this page apply unchanged: at most `IDENTITY_INVITATION_MAX_RESENDS` (default 5) resends (`403/1060`) and at least `IDENTITY_INVITATION_RESEND_COOLDOWN_SECONDS` (default 30) between sends (`429/1059` with `Retry-After`). The rotated invitation keeps its `target_tenant_id`; the old token and queued email are withdrawn.

> **Info**
>
> Approved design contract. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. Required code and migration changes are implementation work.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface ResendUserInvitationParamsDto { invitationId: string; } // No JSON body
```

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface ResendUserInvitationResponseDto { invitationId: string; invitationStatus: 'PENDING'; deliveryStatus: 'QUEUED'; expiresAt: string; }

interface ResendUserInvitationHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: ResendUserInvitationResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "User invitation resent",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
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

HTTP 429 / 1059

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1059",
  "message": "Invitation resend cooldown is active",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 403 / 1060

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1060",
  "message": "Invitation resend limit exceeded",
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

Resend User Invitation

# 2\. Purpose

Rotate an outstanding invitation token, preserve invitation identity and assignment provenance, enforce cumulative resend limits and queue a replacement invitation email.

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

`POST /api/v1/identity/invitations/{invitationId}/resend`

# 9\. Authentication Requirement

Global APP\_GUARD; signature, RS256, issuer, audience, expiry and required claims followed by authoritative user/session/device/credential validation. Invalid authentication returns 401 / 1020.

# 10\. Authorization Requirement

Authorization decision on the trusted resource and requested assignment intent; default deny. Identity does not read Authorization persistence.

# 11\. Required Permission

USER.INVITE

# 12\. Applicable Scope

Trusted invitation target and all associated pending assignment scopes.

# 13\. Step-Up MFA Requirement

Apply permission metadata via Authorization; recent MFA does not itself grant authority.

# 14\. Request Headers

Authorization: Bearer <access-token>

`x-correlation-id`: optional UUID. Use server-observed IP and sanitized User-Agent. This route uses an explicit Bearer token; no unconditional Origin/Referer CSRF guard applies.

# 15\. Response Headers

x-correlation-id matches traceId; Cache-Control: no-store. Retry-After is included for cooldown/rate-limit rejection where a safe delay is known. No sensitive state in headers.

# 16\. Path and Query Parameters

| Field | Required | Validation |
| --- | --- | --- |
| invitationId | Yes | UUID in path; resolved resource scope is authoritative |

# 17\. Request DTO

```typescript
interface ResendUserInvitationParamsDto { invitationId: string; } // No JSON body
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Recovery eligibility

Approved D4 permits PENDING (including request-time expiry) or EXPIRED invitations for users still INVITED with no credential, or with a retired credential (Release 1, 3.5.1.I3). ACCEPTED, REVOKED and SUPERSEDED stay terminal. Reusing an EXPIRED row for explicitly authorized resend is an approved recovery exception, not automatic job reactivation.

# 20\. Stable invitation ID

Approved same-row rotation uses the entity’s allowed create/update resend model. Preserve invitation\_id, created\_at, sent\_at and assignment source\_id; change token\_hash, expires\_at, last\_sent\_at, resend\_count and updated\_at. Old verifier is no longer accepted. Do not mark this same row SUPERSEDED then immediately resurrect it.

# 21\. Lifetime budget

Increment resend\_count across all sends of this invitation; never reset it on expiry or resend. First send is zero; maximum five resends. Invitation’s audit history retains each rotation’s safe generation/count and timestamps without old verifiers.

# 22\. Expiry renewal

New expires\_at = now + configured 48 hours under D1; cooldown is now >= last\_sent\_at + 30 seconds. Return Retry-After for authorized cooldown only. Persisted expiry continues to govern validation and acceptance.

# 23\. Scope and assignability

Authorization evaluates USER.INVITE and target scopes from pending assignments; inviter identity alone is insufficient. Revalidate pending intent rather than insert another assignment. No Identity reads of Authorization tables.

# 24\. No credential mutation

A REGISTERED user cannot use invitation resend to establish another password. Guide them to Login in the authenticated frontend; API returns 1058 without role/state details.

# 25\. Revocation race

Accept/revoke and resend share a lock/conditional lifecycle check. Old link loses validity at rotation commit. Expiry cleanup uses predicates so it cannot overwrite a newly renewed expiry.

# 26\. Notification supersession

Older queued token-bearing email obligations must be marked stale or skipped at dispatch using the persisted send generation/verifier binding, without exposing the verifier. An email already delivered may contain an invalid old link; only the latest link can work.

# 27\. Ambiguous retry

A second authorized request immediately after rotation is subject to cooldown; do not pretend it is the original send. Durable worker retries reuse the committed send obligation and stable idempotency key.

# 28\. Processing Flow

1. Authenticate and authorize against the resolved target without exposing inaccessible resources.

2. Lock invitation/user and revalidate INVITED plus no established credential (absent or retired).

3. Check current assignment eligibility, resend cap and cooldown.

4. Generate replacement token; replace token\_hash on the same invitation record; increment count.

5. Set expiry from current time and keep/create PENDING according to approved recovery rule.

6. Persist protected delivery/audit obligations and commit; return QUEUED.

# 29\. Rate Limiting

Apply the endpoint policy from approved decision D7. Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 30\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 31\. Transaction Boundary

Atomically rotate verifier, carry count, update expiry and persist protected delivery/audit obligations. Check Authorization resource eligibility in the shared unit of work; provider calls run after commit.

# 32\. Concurrency

Only one of simultaneous resend/accept/revoke succeeds against the checked state. Locking and unique token\_hash protect rotation; no duplicate pending assignments are created.

# 33\. Idempotency and Retry

Provider dispatch is idempotent per send obligation. HTTP retry is a new resend request and obeys cooldown/cap; it cannot reset either.

# 34\. Success HTTP Status

200 OK. Durable delivery acceptance is represented explicitly as QUEUED; success does not assert provider delivery.

# 35\. Success Message

`User invitation resent`

`@SuccessMessage('User invitation resent')`

# 36\. Success Response DTO

```typescript
interface ResendUserInvitationResponseDto { invitationId: string; invitationStatus: 'PENDING'; deliveryStatus: 'QUEUED'; expiresAt: string; }
```

# 37\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "User invitation resent",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "invitationId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "invitationStatus": "PENDING",
    "deliveryStatus": "QUEUED",
    "expiresAt": "2026-10-12T06:55:00.000Z"
  }
}
```

# 38\. Public Application Error Codes

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Structural validation | 400 | 0001 | Validation failed |
| Invalid/expired authentication | 401 | 1020 | Authenticated session is invalid or expired |
| Authentication dependency failure | 503 | 1073 | Authentication validation temporarily unavailable |
| Mandatory password-change restriction | 403 | 1043 | Password change required |
| Missing or inaccessible invitation | 404 | 1057 | Invitation not found |
| Unusable lifecycle | 409 | 1058 | Invitation cannot be changed in the current state |
| Cooldown | 429 | 1059 | Invitation resend cooldown is active |
| Limit exhausted | 403 | 1060 | Invitation resend limit exceeded |
| Throttle | 429 | 1055 | Invitation management rate limit exceeded |
| Dependency failure | 503 | 1056 | Invitation management temporarily unavailable — a dependency failed, including Notifications refusing the invitation email (notifications disabled, or the notification type inactive or invalid). The Notifications codes 6003 / 6004 are never returned by this API. |
| Unexpected failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 39\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 40\. Failure Example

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

# 41\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 42\. Entities Used

user\_invitations: verifier rotation, expiry/status, resend\_count, last\_sent\_at, updated\_at; users: target eligibility; Authorization pending-intent validation through port; durable invitation delivery/audit obligations.

# 43\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 44\. Configuration Used

IDENTITY\_INVITATION\_EXPIRY\_HOURS=48 approved; RESEND\_COOLDOWN\_SECONDS=30; MAX\_RESENDS=5; TOKEN\_BYTES=32; SINGLE\_ACTIVE\_TOKEN=true; approved IDENTITY\_INVITATION\_MANAGEMENT\_RATE\_LIMIT\_\*.

# 45\. Services and Utilities

InvitationService, InvitationTokenService, AuthorizationPort, IdentityAuditPublisher; protected USER\_INVITATION delivery port.

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 46\. Audit Events

Approved USER\_INVITATION\_RESENT with actor, target, invitation ID and resend generation; no token/hash/URL. Keep immutable history of explicit expired-invitation recovery.

# 47\. Audit Context

Use trusted actor/target/resource IDs, UTC time, traceId/correlationId, safe normalized reason and actual transition outcome. Durable event IDs/idempotency keys prevent duplicate publication; no Cosmos calls occur while holding the SQL transaction. Verify events against the merged Audit validation contract.

# 48\. Notifications and Delivery

Use the endpoint-specific durable obligation described above. Do not put raw OTP/token/signing key/password in ordinary audit/outbox payloads. Secret-bearing invitation/OTP delivery requires the established protected pipeline and an active type/channel/template. Durable QUEUED is distinct from delivered; permanent/configuration failures remain actionable.

# 49\. Cookie Behavior

No session or cookie is issued by this endpoint. Current-session/device revocation clears the configured refresh cookie only after commit; matching path/domain/name and approved Secure/HttpOnly/SameSite=Lax attributes are preserved. Browser refresh token never appears in JSON.

# 50\. Token Transport

No bearer/refresh token is returned by these remaining endpoints under approved D2. Future normal Login MFA/Refresh retain web access token in response and HttpOnly refresh cookie; this batch does not introduce mobile transport.

# 51\. Security Considerations

HTTPS; no-store; purpose isolation; UTC expiry; request-time lifecycle checks; single-use security artifacts; database-enforced concurrency. No raw secret/token/verifier in logs, traces, metrics, response or Audit. Redact token-bearing routes/activation URLs at proxy/APM and use Referrer-Policy: no-referrer.

# 52\. Browser CSRF and CORS

This bearer-only invitation-management route issues and clears no authentication cookie. It does not require an Origin or Referer header and does not return 403/0005 for its absence. Retain configured CORS, trusted-proxy processing and current authentication/authorization. Public browser authentication, password setup and activation routes keep their separately documented CSRF policy.

# 53\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 54\. Example Request

`POST /api/v1/identity/invitations/{invitationId}/resend`

No JSON body. List examples use `?page=1&limit=20`.

Supply `Authorization: Bearer <access-token>`. Origin is optional for this bearer-only route; browser requests remain subject to configured CORS.

# 55\. Verification and Acceptance Criteria

- Old link fails immediately after rotation; invitation/assignment source IDs remain stable.

- Expired INVITED invitation can renew; ACCEPTED/REVOKED cannot.

- Two resends cannot both bypass cooldown or cap.

- Resend racing acceptance/revocation has one consistent outcome.

- Stale queued send is skipped; committed latest delivery retries retain one logical obligation.

Also test malformed input, centralized errors, CSRF rejection before security mutation, secret exclusion and actual durable audit dispatch. Tests listed here are implementation requirements, not tests executed on a repository.

# 56\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 57\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 58\. API Summary

Resend User Invitation: `POST /api/v1/identity/invitations/{invitationId}/resend`. Rotate an outstanding invitation token, preserve invitation identity and assignment provenance, enforce cumulative resend limits and queue a replacement invitation email.

# 59\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.
