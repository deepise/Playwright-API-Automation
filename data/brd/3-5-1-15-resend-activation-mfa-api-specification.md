---
pageId: "105873409"
title: "3.5.1.15. Resend Activation MFA API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-11-23T11:17:29.485Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105873409/3.5.1.15.+Resend+Activation+MFA+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.15. Resend Activation MFA API Specification

**Table of Contents**

> **Info**
>
> Approved design contract. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. Required code and migration changes are implementation work.

> **Warning**
>
> **RETIRED 2026-11-23.** This API no longer exists: `POST /api/v1/identity/activation/mfa/resend` answers `404`. Accept Invitation (3.5.1.13) now activates the account itself and issues no activation challenge, and no account is left in the `REGISTERED` state, so there is no code to resend. Error codes 1046 to 1053 are retired and will not be reused. Decision record: docs/decisions/2026-11-23-retire-activation-mfa.md (Jira IB-3). The text below is kept as history only. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface ResendActivationMfaRequestDto { challengeId: string; }
```

### Request JSON

```json
{
  "challengeId": "7ed1b478-f3d8-466f-9216-3e10eaa31400"
}
```

### Response DTO

```typescript
interface ResendActivationMfaResponseDto { challengeId: string; channel: 'EMAIL'; maskedDestination: string; expiresInSeconds: number; resendAvailableInSeconds: number; }

interface ResendActivationMfaHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: ResendActivationMfaResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Activation code resent",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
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

HTTP 429 / 1050

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1050",
  "message": "Activation resend cooldown is active",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 403 / 1051

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1051",
  "message": "Activation resend limit exceeded",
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

Resend Activation MFA

# 2\. Purpose

Replace the latest eligible activation challenge with a new OTP while preserving the activation context and cumulative resend and failed-verification budgets.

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

`POST /api/v1/identity/activation/mfa/resend`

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
| challengeId | Yes | UUID of latest activation challenge; no email/destination accepted |

# 17\. Request DTO

```typescript
interface ResendActivationMfaRequestDto { challengeId: string; }
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Latest-only policy

Accept only the latest PENDING or EXPIRED challenge in the accepted invitation context, within the approved 30-minute recovery window. A historical SUPERSEDED/VERIFIED/INVALIDATED/FAILED challenge cannot locate and resend its successor.

# 20\. Expired challenge recovery

OTP expiry blocks verification; it need not strand a user. Permit replacement of the latest expired challenge within the recovery window. Preserve EXPIRED as its historical state rather than overwrite it. Recovery after the window requires Login + password.

# 21\. Replacement

Create a new challenge ID and HMAC-bound OTP. A predecessor that remains PENDING becomes SUPERSEDED with invalidated\_at. Provider retries of one accepted resend reuse the same challenge and delivery idempotency key.

# 22\. Budget inheritance

Successor carries failed-attempt count, max\_attempts, context\_id, credential\_version, original family start, and resend\_count+1. Use the root challenge created\_at via the approved challenge\_group\_id for the window; do not invent a persisted family-start timestamp. Serialize all challenge creation for the user/context. Password-authenticated fresh recovery starts a new bounded family and still uses user/IP rate limits.

# 23\. Cooldown and limits

At now < resend\_available\_at return 429/1050 with Retry-After. At cumulative resend\_count >= max\_resends return 403/1051. Five resends means initial send plus at most five replacements; failed-attempt exhaustion returns 1049.

# 24\. Destination

Resolve destination from current trusted user email; client cannot choose an address, channel, user, purpose or invitation. Return only maskedDestination.

# 25\. Security revalidation

Require REGISTERED with unchanged credential generation and accepted context. ACTIVE or suspended users cannot reopen activation through resend.

# 26\. Lost response

A retry with a superseded challenge returns 1046. Frontend falls back to password-authenticated Login recovery; it never resets budgets on page reload.

# 27\. Protected notification dependency

ACTIVATION\_OTP must be registered with an active EMAIL template. Durable handoff failure rolls back supersession; delivery failure after commit is retryable operationally and does not resurrect the old OTP.

# 28\. Processing Flow

1. Validate browser origin, DTO and endpoint throttles.

2. Lock user/context/latest challenge and revalidate credential generation.

3. Check recovery window, cumulative verification budget, resend limit and cooldown.

4. Generate a new challenge ID and OTP; supersede the old pending challenge.

5. Copy context and credential generation; carry attempt\_count and increment resend\_count.

6. Persist successor and protected delivery/audit handoffs in the SQL transaction.

7. Commit and return the new challenge ID; frontend replaces its stored challenge context.

# 29\. Rate Limiting

Apply the endpoint policy from approved decision D7. Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 30\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 31\. Transaction Boundary

Serialize and atomically replace the challenge, carry counters and persist durable OTP/audit handoffs. Failed provider delivery after commit cannot undo the successor.

# 32\. Concurrency

Resend vs verify uses the same context/user lock order. One replacement wins; previous OTP cannot verify after that commit. Multiple concurrent resends cannot each reset or double-spend the resend budget.

# 33\. Idempotency and Retry

Not a request replay success API. Background delivery is idempotent per accepted resend. Duplicate requests cannot create a second successor from the same predecessor.

# 34\. Success HTTP Status

200 OK. Durable delivery acceptance is represented explicitly as QUEUED; success does not assert provider delivery.

# 35\. Success Message

`Activation code resent`

`@SuccessMessage('Activation code resent')`

# 36\. Success Response DTO

```typescript
interface ResendActivationMfaResponseDto { challengeId: string; channel: 'EMAIL'; maskedDestination: string; expiresInSeconds: number; resendAvailableInSeconds: number; }
```

# 37\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Activation code resent",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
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
| Invalid context | 400 | 1046 | Activation challenge is invalid or no longer usable |
| Attempt exhaustion | 403 | 1049 | Activation verification attempts exhausted |
| Cooldown | 429 | 1050 | Activation resend cooldown is active |
| Resend limit | 403 | 1051 | Activation resend limit exceeded |
| Rate limit | 429 | 1052 | Activation MFA rate limit exceeded |
| Dependency failure | 503 | 1053 | Activation MFA temporarily unavailable |
| Unexpected failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 39\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 40\. Failure Example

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

# 41\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 42\. Entities Used

mfa\_challenges: predecessor supersession and successor insert; users/user\_credentials/user\_invitations: authoritative recovery eligibility reads; durable protected OTP handoff and audit.

# 43\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 44\. Configuration Used

IDENTITY\_MFA\_RESEND\_COOLDOWN\_SECONDS=30; IDENTITY\_MFA\_MAX\_RESENDS=5; IDENTITY\_MFA\_OTP\_EXPIRY\_SECONDS approved 600; IDENTITY\_MFA\_MAX\_ATTEMPTS=5; approved IDENTITY\_ACTIVATION\_RESEND\_RATE\_LIMIT\_\* and ACTIVATION\_RECOVERY\_WINDOW\_MINUTES=30.

# 45\. Services and Utilities

MfaChallengeService, OtpGenerator, OtpVerifier, IdentityRateLimitKeyBuilder, IdentityAuditPublisher; Notifications port.

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 46\. Audit Events

MFA\_CHALLENGE\_CREATED for successor; approved MFA\_CHALLENGE\_RESENT for resend provenance. Terminal resend exhaustion uses approved reason MAX\_RESENDS\_EXCEEDED without mislabeling ordinary cooldown as a failed authentication.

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

`POST /api/v1/identity/activation/mfa/resend`

```json
{
  "challengeId": "7ed1b478-f3d8-466f-9216-3e10eaa31400"
}
```

For protected routes supply Bearer authorization. Browser/curl mutation examples use `Origin: http://localhost:5173` under configured Local policy.

# 55\. Verification and Acceptance Criteria

- Cooldown boundary and five-resend boundary are enforced atomically.

- Replacement preserves failed-attempt count and invalidates old OTP.

- Expired latest challenge can renew within window; older superseded one cannot.

- Verify/resend race cannot both consume the old OTP.

- Handoff failure retains old eligible challenge; post-commit delivery retry does not generate another OTP.

Also test malformed input, centralized errors, CSRF rejection before security mutation, secret exclusion and actual durable audit dispatch. Tests listed here are implementation requirements, not tests executed on a repository.

# 56\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 57\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 58\. API Summary

Resend Activation MFA: `POST /api/v1/identity/activation/mfa/resend`. Replace the latest eligible activation challenge with a new OTP while preserving the activation context and cumulative resend and failed-verification budgets.

# 59\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.
