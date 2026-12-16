---
pageId: "105840642"
title: "3.5.1.13. Accept Invitation / Set Password API Specification"
spaceKey: "MIDAS"
version: 15
lastModified: "2026-11-23T08:46:08.159Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105840642/3.5.1.13.+Accept+Invitation+Set+Password+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.13. Accept Invitation / Set Password API Specification

**Table of Contents**

note950a54e8b96bpanel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Retired credential.** The link resolves for an `INVITED` user with no credential, or with a credential retired by 3.5.1.I3 `restartInvitation` (Reactivate User, `INVITATION_RESTART`). A retired credential is replaced by compare-and-set and archived to `user_password_history` with `change_reason = INVITATION_RESTART`. Policy and reuse history apply.

- **Placement revalidation.** Accept requires a current `PENDING` reporting line for the user and refuses with `400/1040` (link unusable) when none exists. The manager is always taken from the current `PENDING` line, never from the invitation row or the inviter. Verify Activation MFA (3.5.1.14) keeps its own placement re-check.

- A pending invitee whose line was moved by Deactivate User keeps the same invitation and token, under the normal token rules.

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Retired credential.** The link resolves for an `INVITED` user with no credential, or with a credential retired by 3.5.1.I3 `restartInvitation` (Reactivate User, `INVITATION_RESTART`). A retired credential is replaced by compare-and-set and archived to `user_password_history` with `change_reason = INVITATION_RESTART`. Policy and reuse history apply.

- **Placement revalidation.** Accept requires a current `PENDING` reporting line for the user and refuses with `400/1040` (link unusable) when none exists. The manager is always taken from the current `PENDING` line, never from the invitation row or the inviter. Verify Activation MFA (3.5.1.14) keeps its own placement re-check.

- A pending invitee whose line was moved by Deactivate User keeps the same invitation and token, under the normal token rules.

> **Note**
>
> **Activate-on-accept amendment, PO-approved 2026-11-23** (docs/decisions/2026-11-23-activate-on-accept.md; Jira IB-3). Where this panel conflicts with a section below, this panel governs. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].
>
> -   **Accept activates the account.** In the same SQL unit of work that consumes the invitation and creates the credential, the user moves `INVITED` to `ACTIVE` (`email_verified_at` and the first `activated_at` are stamped once, because the link that only the invitee's mailbox received is the proof of the email), User Management activates the invitation's pending reporting line and Authorization activates its eligible pending assignments (the rules of 3.5.1.14 sections 24 and 25), and `USER_INVITATION_ACCEPTED`, `USER_REGISTERED` and `USER_ACTIVATED` are audited.
>
> -   **No activation code.** Sections 23 (Activation challenge binding) and 24 (Activation delivery) no longer apply: Accept issues no ACTIVATION challenge and queues no `ACTIVATION_OTP` email, and the user is never left `REGISTERED`.
>
> -   **Success response** (replaces sections 36 and 37): `{ invitationAccepted: true, activated: true, loginRequired: true, nextStep: 'LOGIN' }`, 200, message "Invitation accepted". No session, token or cookie: the frontend sends the user to Login (email, password and Login MFA).
>
> -   **Checks before the first write**, after the user's security gate and in this order: the invitation's bank lifecycle lock (a bank that is not `ACTIVE`, or unknown, is 400 / 1040), the pending Department (D10: ineligible is 400 / 1040, unavailable 503 / 1045) and, for a Sales invitee, the current `PENDING` reporting line (missing is 400 / 1040, unreadable 503 / 1045).
>
> -   **Failures roll everything back** (user stays `INVITED`, invitation `PENDING`, no credential, assignments and line `PENDING`, nothing audited). A reporting manager who is no longer an eligible parent, or a lost race, is the generic 400 / 1040. User Management, Authorization, the Department catalogue or the bank's status being unavailable is 503 / 1045, and the same link may be retried.
>
> -   **3.5.1.14 and 3.5.1.15** remain, unchanged, as the recovery path for an account that is still `REGISTERED` (it accepted its invitation before this amendment). A new account never reaches that state.

note26d7c8e829dbpanel\_c1

**Amendment 2026-11-01 (Built in Active Clients slices 2 and 3, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A15, A20, ADR-0065, ADR-0066); the gate is built locally in slice 2 ("Build log: slice 2" in the record, migration `20261101120000_external_tenant_gate` adds `user_invitations.target_tenant_id`). The bank first-user invitation that writes `target_tenant_id` (3.5.1.I4, Sales CRM) is built locally in slice 3 ("Build log: slice 3"). Commits on feat/active-clients: slice 2 d54af62 and 84590bd, slice 3 0040c56; not pushed, not deployed, GitHub CI not run. Evidence: local validation only. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Bank first-user invitation.** An invitation created by Sales CRM through 3.5.1.I4 [[3.5.1.I4. Bank First User Contract Specification]] carries the new column `user_invitations.target_tenant_id`. When that bank is not `ACTIVE`, Accept Invitation answers the existing "invitation unavailable" outcome (`400/1040`, no new code) and the invitation stays `PENDING`.

- While the bank is `INACTIVE` the pending invitation is not revoked: it expires normally (48 hours) or becomes usable again after Restore Client.

- **Tenant gate at acceptance.** The bank status is read in `resolveInvitation`, before and again inside the acceptance transaction, with `TENANT_OPERATIONAL_STATUS_PORT.statusesOf([target_tenant_id])` (the invitee's assignment is still `PENDING`, so `EXTERNAL_TENANT_ACCESS_PORT.check` cannot be used). Bank not `ACTIVE` (also unknown): `400/1040` (audit reason `TENANT_NOT_ACTIVE`), the invitation stays `PENDING`. Bank status cannot be read: `503/1045`, fail closed. No new Identity code is allocated. The per-step table is on 3.5.1.I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]].

- Invitations with no `target_tenant_id` (every existing row and every other invitation) skip this call and are unaffected.

**Amendment 2026-11-01 (Built in Active Clients slices 2 and 3, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A15, A20, ADR-0065, ADR-0066); the gate is built locally in slice 2 ("Build log: slice 2" in the record, migration `20261101120000_external_tenant_gate` adds `user_invitations.target_tenant_id`). The bank first-user invitation that writes `target_tenant_id` (3.5.1.I4, Sales CRM) is built locally in slice 3 ("Build log: slice 3"). Commits on feat/active-clients: slice 2 d54af62 and 84590bd, slice 3 0040c56; not pushed, not deployed, GitHub CI not run. Evidence: local validation only. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Bank first-user invitation.** An invitation created by Sales CRM through [3.5.1.I4](/wiki/spaces/IB/pages/137560304/3.5.1.I4.+Bank+First+User+Contract+Specification) carries the new column `user_invitations.target_tenant_id`. When that bank is not `ACTIVE`, Accept Invitation answers the existing "invitation unavailable" outcome (`400/1040`, no new code) and the invitation stays `PENDING`.

- While the bank is `INACTIVE` the pending invitation is not revoked: it expires normally (48 hours) or becomes usable again after Restore Client.

- **Tenant gate at acceptance.** The bank status is read in `resolveInvitation`, before and again inside the acceptance transaction, with `TENANT_OPERATIONAL_STATUS_PORT.statusesOf([target_tenant_id])` (the invitee's assignment is still `PENDING`, so `EXTERNAL_TENANT_ACCESS_PORT.check` cannot be used). Bank not `ACTIVE` (also unknown): `400/1040` (audit reason `TENANT_NOT_ACTIVE`), the invitation stays `PENDING`. Bank status cannot be read: `503/1045`, fail closed. No new Identity code is allocated. The per-step table is on [3.5.1.I1](/wiki/spaces/IB/pages/105873428/3.5.1.I1.+Validate+Authenticated+Session+Contract+Specification).

- Invitations with no `target_tenant_id` (every existing row and every other invitation) skip this call and are unaffected.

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
interface AcceptInvitationRequestDto {
  token: string;
  newPassword: string;
  confirmPassword: string;
}
```

### Request JSON

```json
{
  "token": "<opaque-invitation-token>",
  "newPassword": "<policy-compliant-password>",
  "confirmPassword": "<same-password>"
}
```

### Response DTO

```typescript
interface AcceptInvitationResponseDto {
  invitationAccepted: true;
  nextStep: 'VERIFY_ACTIVATION_MFA';
  challengeId: string;
  channel: 'EMAIL';
  maskedDestination: string;
  expiresInSeconds: number;
  resendAvailableInSeconds: number;
}

interface AcceptInvitationSetPasswordHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: AcceptInvitationResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Invitation accepted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "invitationAccepted": true,
    "nextStep": "VERIFY_ACTIVATION_MFA",
    "challengeId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "channel": "EMAIL",
    "maskedDestination": "p***@samplebank.com",
    "expiresInSeconds": 600,
    "resendAvailableInSeconds": 30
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

HTTP 400 / 1034

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1034",
  "message": "Password does not meet policy or history requirements",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 400 / 1040

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1040",
  "message": "Invitation link is invalid or no longer usable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1044

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1044",
  "message": "Invitation acceptance rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1045

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1045",
  "message": "Invitation acceptance temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Accept Invitation / Set Password

# 2\. Purpose

Independently validate and consume a pending invitation, create the initial credential, transition INVITED to REGISTERED, and start email activation MFA. Acceptance neither activates the account nor grants access.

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

`POST /api/v1/identity/invitations/accept`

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
| token | Yes | 32-byte random token encoded as canonical base64url; maximum 128 characters |
| newPassword | Yes | Shared password policy and maximum input length; no trimming or normalization |
| confirmPassword | Yes | Exact match with newPassword |

# 17\. Request DTO

```typescript
interface AcceptInvitationRequestDto {
  token: string;
  newPassword: string;
  confirmPassword: string;
}
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Token compatibility

Approved reconciliation D1: new tokens use 32 CSPRNG bytes and SHA-256, following the cryptographic standard. Issuer and validator must switch together. Existing HMAC tokens require an explicit retained verifier or controlled supersession; never silently try arbitrary algorithms.

# 20\. Eligibility

Invitation must be PENDING and now < expires\_at; linked user must be INVITED with no credential, or with a retired credential (`password_retired_at` set by 3.5.1.I3). The user must have a current PENDING reporting line; the manager is always taken from that line, never from the invitation row or the inviter. Unknown, accepted, expired, revoked, superseded, REGISTERED and ACTIVE targets, an INVITED user with a credential that is not retired, and a user with no current PENDING reporting line return the same 400 / 1040. Evaluate link eligibility before disclosing password-policy detail.

**Implementation note (2026-10-29).** The pending-line check (Release 1 section 12.4) reads User Management through the read-only `REPORTING_PLACEMENT.describePendingLine`, which takes no lock and writes nothing. A user without a Sales position needs no line (`NOT_PLACED`). `MISSING` (a Sales position with no current PENDING line) returns 400 / 1040; `UNAVAILABLE` returns 503 / 1045.

# 21\. Initial credential

Use existing user\_credentials fields and Argon2id encoding. Initialize credential\_version to the model baseline, must\_change\_password=false, and password timestamps consistently. Do not create a temporary password, set ACTIVE, or increment a nonexistent credential generation.

**Retired credential (Release 1).** When the user has a retired credential, replace it by compare-and-set instead of inserting: archive the retired hash to user\_password\_history with `change_reason = INVITATION_RESTART`, write the new hash, increment credential\_version and clear `password_retired_at`. Policy and reuse history apply, so the retired password is refused as reused (400 / 1034).

# 22\. Invitation consumption

Set status=ACCEPTED and accepted\_at once, in the same transaction as password establishment. accepted\_at means password setup completed; it does not wait for activation MFA. A previously validated link provides no reservation.

# 23\. Activation challenge binding

Challenge purpose=ACTIVATION, user\_id=the invitation target, session\_id=NULL. Approved D3 adds context\_id=accepted invitation ID, credential\_version=current credential version and challenge\_group\_id=root challenge ID to mfa\_challenges; successors retain the group ID. OTP uses the shared HMAC verifier, never plain SHA-256. No device registration or session is needed yet.

# 24\. Activation delivery

Use approved ACTIVATION\_OTP, mandatory EMAIL only, with otpCode and expiresInSeconds. LOGIN\_OTP is not silently repurposed. Follow the existing protected OTP delivery contract; plaintext OTP may only reach the provider through its approved short-lived protected payload.

# 25\. Role assignments

Leave pending assignments unchanged. Identity must not read Authorization tables or activate roles during password setup.

# 26\. Network ambiguity

A repeat with the consumed token returns 1040. Do not accept a second password or reveal the original challenge. UI sends the user to Login to resume activation with their established password.

# 27\. Dependency outcome

Pre-commit SQL/audit/notification-handoff failures roll back everything. A provider failure after commit leaves REGISTERED and the accepted invitation intact; resend or password-authenticated recovery is the supported path.

# 28\. Processing Flow

1. Validate DTO, trusted browser origin and rate limits.

2. Compute the invitation verifier; resolve token and linked user.

3. Check password policy and compute Argon2id outside long-held SQL locks; never trust earlier invitation validation.

4. Inside one SQL transaction lock/revalidate invitation, user, credential (absent or retired) and the current PENDING reporting line.

5. Conditionally consume PENDING invitation, insert the credential (or replace a retired credential by compare-and-set) and transition user to REGISTERED.

6. Create a purpose-bound ACTIVATION challenge and persist durable audit/OTP obligations.

7. Commit; return challenge context. Delivery runs after commit.

# 29\. Rate Limiting

Apply the endpoint policy from approved decision D7. Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 30\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 31\. Transaction Boundary

One SQL transaction covers acceptance, credential insertion, user transition, activation challenge and durable obligations. Cross-module handoffs must enlist in that transaction through supported ports/outbox infrastructure; provider calls and Cosmos writes are excluded.

# 32\. Concurrency

Use a conditional PENDING→ACCEPTED transition, user row lock/version condition and unique user\_credentials.user\_id. Exactly one concurrent acceptance can establish a credential. Race with resend/revoke has one winner; losers re-read and return 1040.

# 33\. Idempotency and Retry

Not replayable success: invitation is single use. A duplicate request cannot overwrite the password, mint a second activation context or create duplicate obligations.

# 34\. Success HTTP Status

200 OK. Durable delivery acceptance is represented explicitly as QUEUED; success does not assert provider delivery.

# 35\. Success Message

`Invitation accepted`

`@SuccessMessage('Invitation accepted')`

# 36\. Success Response DTO

```typescript
interface AcceptInvitationResponseDto {
  invitationAccepted: true;
  nextStep: 'VERIFY_ACTIVATION_MFA';
  challengeId: string;
  channel: 'EMAIL';
  maskedDestination: string;
  expiresInSeconds: number;
  resendAvailableInSeconds: number;
}
```

# 37\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Invitation accepted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "invitationAccepted": true,
    "nextStep": "VERIFY_ACTIVATION_MFA",
    "challengeId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "channel": "EMAIL",
    "maskedDestination": "p***@samplebank.com",
    "expiresInSeconds": 600,
    "resendAvailableInSeconds": 30
  }
}
```

# 38\. Public Application Error Codes

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Structural validation | 400 | 0001 | Validation failed |
| Approved CSRF rejection | 403 | 0005 | Request rejected by CSRF policy |
| Invalid/unusable invitation | 400 | 1040 | Invitation link is invalid or no longer usable |
| Password policy failure | 400 | 1034 | Password does not meet policy or history requirements |
| Acceptance rate limit | 429 | 1044 | Invitation acceptance rate limit exceeded |
| Dependency failure | 503 | 1045 | Invitation acceptance temporarily unavailable — a dependency failed, including Notifications refusing the activation code email (notifications disabled, or the notification type inactive or invalid). The Notifications codes 6003 / 6004 are never returned by this API. |
| Unexpected failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 39\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 40\. Failure Example

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1040",
  "message": "Invitation link is invalid or no longer usable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

# 41\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 42\. Entities Used

user\_invitations: conditional consume; users: INVITED → REGISTERED; user\_credentials: initial insert, or compare-and-set replacement of a retired credential; user\_password\_history: one INVITATION\_RESTART row only when a retired credential is replaced (no row for an initial credential, because no previous password exists); mfa\_challenges: ACTIVATION insert; current PENDING reporting line read through the User Management port; durable audit and protected OTP notification handoff.

# 43\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 44\. Configuration Used

IDENTITY\_INVITATION\_TOKEN\_BYTES; IDENTITY\_MFA\_OTP\_LENGTH; IDENTITY\_MFA\_OTP\_EXPIRY\_SECONDS; IDENTITY\_MFA\_MAX\_ATTEMPTS; IDENTITY\_MFA\_MAX\_RESENDS; IDENTITY\_MFA\_RESEND\_COOLDOWN\_SECONDS; shared Argon2id/password-policy settings; approved IDENTITY\_INVITATION\_ACCEPT\_RATE\_LIMIT\_\*.

# 45\. Services and Utilities

InvitationService, InvitationTokenService, PasswordPolicyValidator, PasswordHasher, MfaChallengeService, OtpGenerator, OtpVerifier, IdentityAuditPublisher; Notifications port.

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 46\. Audit Events

Approved catalogue additions USER\_INVITATION\_ACCEPTED and USER\_REGISTERED, plus existing MFA\_CHALLENGE\_CREATED. Register before publication. Include user/invitation/challenge IDs and safe outcome context, never password/token/OTP/verifier.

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

For browser mutation authentication/cookie flows enforce the approved policy: reject null/malformed/untrusted Origin; if absent require trusted parsed Referer; otherwise reject with 403/0005. Exact scheme/host/port allowlist includes Local http://localhost:5173. Fetch Metadata is additional evidence, not a substitute; do not blanket-deny a trusted cross-origin frontend. Bearer-only business APIs do not acquire an unconditional Origin requirement.

# 53\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 54\. Example Request

`POST /api/v1/identity/invitations/accept`

```json
{
  "token": "<opaque-invitation-token>",
  "newPassword": "<policy-compliant-password>",
  "confirmPassword": "<same-password>"
}
```

For protected routes supply Bearer authorization. Browser/curl mutation examples use `Origin: http://localhost:5173` under configured Local policy.

# 55\. Verification and Acceptance Criteria

- Two concurrent valid accepts establish exactly one credential and one accepted invitation.

- Accept after validate loses to revoke/resend/expiry and returns 1040.

- Password, notification-handoff or audit-handoff failure leaves INVITED and invitation PENDING.

- Accepted token cannot change password; recovery through Login creates an activation challenge.

- Provider failure after commit does not undo registration.

Also test malformed input, centralized errors, CSRF rejection before security mutation, secret exclusion and actual durable audit dispatch. Tests listed here are implementation requirements, not tests executed on a repository.

# 56\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 57\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 58\. API Summary

Accept Invitation / Set Password: `POST /api/v1/identity/invitations/accept`. Independently validate and consume a pending invitation, create the initial credential, transition INVITED to REGISTERED, and start email activation MFA. Acceptance neither activates the account nor grants access.

# 59\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.

## Frontend challenge-field compatibility

Login challenge contracts use destinationMasked / expiresAt; activation contracts use maskedDestination / expiresInSeconds. Retain each published DTO and map them in the frontend API adapter. No duplicate alias fields or undocumented renaming. Use server-derived remaining durations for activation countdowns.

## Department revalidation at onboarding

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Internal pending profile must have an eligible Department under current role/mapping policy. Check in the same UOW before activation of user, grants or reporting line. Required owning validation unavailable returns503/1045; definitive placement/context ineligibility follows existing invitation business/context error without disclosing Department administration internals. Roll back user/grant/reporting/Audit/notification mutations atomically. An existing user is never silently moved to a new department default.

## Department eligibility and employee-code preservation

Under the existing catalogue gate, definitive Department ineligibility makes the invitation unusable:400/1040, message Invitation link is invalid or no longer usable. A resolver dependency outage is503/1045. Never expose Department administration codes from Accept. Both outcomes roll back credential, state, handoffs and placement writes. Existing employeeCode is preserved; Accept and activation never allocate or accept a replacement. INVITED→REGISTERED occurs at successful Accept; ACTIVE requires successful activation MFA.
