---
pageId: "104923137"
title: "3.5.1.9. Verify Password Reset API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-28T13:30:02.451Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/104923137/3.5.1.9.+Verify+Password+Reset+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.9. Verify Password Reset API Specification

note8b3d1bcea038panel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

Reset requests now carry a `purpose`: `FORGOT_PASSWORD` or `ACCOUNT_REACTIVATION` (the 24-hour link sent by Reactivate User, see 3.5.1.10 and 3.5.1.I3). This API verifies both purposes with the same rules. The expiry is the per-request `expires_at`. A retired credential does not make the account ineligible for recovery. The account must be `ACTIVE`. Tokens are never returned, logged or audited.

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

Reset requests now carry a `purpose`: `FORGOT_PASSWORD` or `ACCOUNT_REACTIVATION` (the 24-hour link sent by Reactivate User, see 3.5.1.10 and 3.5.1.I3). This API verifies both purposes with the same rules. The expiry is the per-request `expires_at`. A retired credential does not make the account ineligible for recovery. The account must be `ACTIVE`. Tokens are never returned, logged or audited.

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved error allocation

Invalid/unusable reset token: 400/1031. Verification rate limit: 429/1032. Verification dependency failure: 503/1033. Reset Password reuses 1031 for the identical invalid-token meaning. Token-verification errors remain enumeration-safe.

* * *

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
class VerifyPasswordResetRequestDto {
  token: string;
}
```

### Request JSON

```json
{
  "token": "<opaque-reset-token>"
}
```

### Response DTO

```typescript
interface VerifyPasswordResetResponseDto {
  verified: true;
}

interface VerifyPasswordResetHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: VerifyPasswordResetResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Password reset token verified",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "verified": true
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

HTTP 400 / 1031

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1031",
  "message": "Password reset token is invalid or no longer usable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1032

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1032",
  "message": "Password reset verification rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1033

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1033",
  "message": "Password reset verification temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Verify Password Reset

* * *

# 2\. Purpose

The Verify Password Reset API validates the password-reset credential issued through:

```text
POST /api/v1/identity/password/forgot
```

It determines whether the presented reset token currently authorizes the user to proceed to the password-reset form.

It is responsible for:

```text
Accepting the password-reset token

Validating request structure

Applying token-verification abuse protection

Hashing the supplied token using SHA-256

Resolving the matching password_reset_requests record

Validating request lifecycle status

Validating authoritative token expiry

Validating failed-attempt limits

Validating the associated user's recovery eligibility

Atomically recording a successful verification

Recording failed attempts where a reset request is identifiable

Publishing security/audit events

Returning a safe verification outcome
```

This API does **not**:

```text
Change the password

Accept the new password

Create an authenticated session

Issue access or refresh tokens

Mark the reset request COMPLETED

Revoke existing sessions

Automatically log in the user
```

The overall recovery flow is:

```text
Forgot Password
    ↓
Reset Link Issued
    ↓
Verify Password Reset
    ↓
Reset Request VERIFIED
    ↓
Reset Password
    ↓
Credential Updated
    ↓
Reset Request COMPLETED
    ↓
Sessions / Refresh Tokens Revoked
    ↓
Normal Login + MFA Required
```

* * *

# 3\. Interface Type

```text
HTTP API
```

* * *

# 4\. API Exposure

```text
PUBLIC
```

This is a pre-authentication endpoint.

* * *

# 5\. Primary Consumer

Initial:

```text
React Web Application
```

Future:

```text
iOS Application

Android Application
```

* * *

# 6\. Transport

```text
HTTP / REST
```

* * *

# 7\. HTTP Method

```text
POST
```

* * *

# 8\. Endpoint

```text
POST /api/v1/identity/password/reset/verify
```

* * *

# 9\. Authentication Requirement

```text
None
```

The caller uses the purpose-bound password-reset token, not an authenticated access token.

* * *

# 10\. Authorization Requirement

```text
None
```

The token grants only narrowly scoped password-recovery continuation; it does not grant Authorization permissions.

* * *

# 11\. Required Permission

```text
None
```

* * *

# 12\. Applicable Scope

```text
None
```

* * *

# 13\. Step-Up MFA Requirement

```text
Not Applicable
```

Our current recovery baseline uses a reset link sent by email. Another email OTP is not an independent second factor. Normal login MFA remains mandatory after reset completion.

* * *

# 14\. Request Headers

```text
Content-Type: application/json

x-correlation-id: <optional UUID>
```

The platform accepts a valid UUID correlation identifier or generates one if missing/invalid. Server-observed IP and User-Agent are derived from trusted request infrastructure.

* * *

# 15\. Response Headers

```text
x-correlation-id
```

must match the response envelope's `traceId`. Apply platform-standard rate-limit headers where relevant. Do not return the reset token in headers.

* * *

# 16\. Request DTO

Recommended:

```typescript
class VerifyPasswordResetRequestDto {
  token: string;
}
```

Example:

```json
{
  "token": "<opaque-reset-token>"
}
```

No `userId`, email, password, or target account status is accepted.

* * *

# 17\. `token`

Purpose:

```text
Present the high-entropy, purpose-bound recovery
credential received in the password-reset link.
```

It is not:

```text
Access Token

Refresh Token

MFA OTP

Authenticated Session
```

* * *

# 18\. Token Field Validation

```text
Required

String

Non-empty

Supported opaque token encoding

Safe maximum input length
```

Reject malformed input through the global `ValidationPipe`, configured with:

```text
whitelist = true

forbidNonWhitelisted = true
```

Do not attempt to derive account identity from a malformed token.

* * *

# 19\. Field Validation Summary

| Field | Required | Validation |
| --- | --- | --- |
| `token` | Yes | Non-empty, supported opaque reset-token format and bounded length |
| `userId` | No | Not accepted |
| `identifier` | No | Not accepted |
| `password` | No | Not accepted |
| `clientDeviceId` | No | Not part of this baseline request DTO |

* * *

# 20\. Reset Token Generation and Storage Contract

The preceding Forgot Password API generates:

```text
32 cryptographically random bytes
    ↓
Opaque token encoding
    ↓
SHA-256
    ↓
password_reset_requests.token_hash
```

Only the hash is stored in Azure SQL. The verification API applies the identical encoding and hashing contract.

* * *

# 21\. Token Lookup

Conceptually:

```text
Receive Raw Token
    ↓
Validate Encoding
    ↓
SHA-256(raw token bytes)
    ↓
Find password_reset_requests
by token_hash
```

Never log the raw token or its hash. A token lookup must not return account-identifying information to the caller.

* * *

# 22\. Request Status Eligibility

| Current status | Verification outcome |
| --- | --- |
| `PENDING` | Eligible for first successful verification if all checks pass |
| `VERIFIED` | Already verified; may be acknowledged only while all security checks still pass |
| `COMPLETED` | Invalid; terminal |
| `EXPIRED` | Invalid; terminal |
| `INVALIDATED` | Invalid; terminal |
| `SUPERSEDED` | Invalid; terminal |
| `FAILED` | Invalid; terminal |

A `VERIFIED` request is not permission to skip expiry, account-state, or attempt-limit checks. Reset Password must validate these again.

* * *

# 23\. Token Expiry

Current configuration:

```text
IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES = 15
```

Authoritative condition:

```text
current_utc_time < expires_at
```

At or after `expires_at`, verification fails even if the stored status is `PENDING` or `VERIFIED`. The backend must not extend the original expiry during verification.

The 15-minute TTL applies to `FORGOT_PASSWORD` requests. `ACCOUNT_REACTIVATION` requests use `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS` (default 24). The stored `expires_at` is authoritative for both.

* * *

# 24\. Attempt Limits

Current configuration:

```text
IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS = 5
```

The request record carries:

```text
attempt_count

max_attempts
```

At:

```text
attempt_count >= max_attempts
```

the request must not be accepted. Identifiable failed validations should update attempt state atomically according to the existing entity lifecycle. Unknown random tokens have no identifiable request row and must be controlled through public rate limiting.

* * *

# 25\. Single Active Reset Request

Current policy:

```text
IDENTITY_PASSWORD_RESET_SINGLE_ACTIVE_REQUEST = true
```

When a newer request supersedes an earlier one:

```text
Old Request = SUPERSEDED

New Request = PENDING
```

The superseded token must fail verification even if its original expiry has not elapsed.

* * *

# 26\. User Eligibility

After resolving a reset request, Identity must verify that the linked user remains eligible for password recovery.

Examples of disqualifying security changes include:

```text
Account deactivated

Account suspended where recovery is prohibited

Administrative security invalidation

Credential/security state that invalidates recovery
```

Exact eligibility must reuse the Identity recovery policy established for Forgot Password. Do not silently assume every non-ACTIVE status is eligible.

A credential retired by 3.5.1.I3 (`password_retired_at` set) is not a disqualifying credential state: recovery is how the user replaces it.

* * *

# 27\. Account Enumeration and Token Disclosure

This endpoint must not reveal:

```text
User ID

Email

Account status

Whether a user exists independently of the token

Why an otherwise plausible token failed

Whether the request was superseded or invalidated
```

A valid bearer recovery token necessarily allows the holder to learn that the recovery step is permitted; it must not expose unrelated account information.

* * *

# 28\. Processing Flow

```text
Receive Verify Password Reset
        ↓
Validate Request DTO
        ↓
Resolve Request Context / Server IP
        ↓
Apply Public Abuse Rate Limiting
        ↓
Decode and SHA-256 Hash Token
        ↓
Lookup password_reset_requests
        ↓
Request Not Found?
    ├── Yes → Generic Invalid Reset Credential
    └── No
           ↓
       Lock / Conditionally Read Request
           ↓
       Validate Status
           ↓
       Validate expires_at
           ↓
       Validate attempt_count < max_attempts
           ↓
       Resolve Linked User
           ↓
       Validate Recovery Eligibility
           ↓
       Any Check Fails?
           ├── Yes
           │      ↓
           │   Record Appropriate Internal Outcome
           │      ↓
           │   Update Request State / Attempts
           │   where required and valid
           │      ↓
           │   Publish Failure Audit / Telemetry
           │      ↓
           │   Generic Invalid Reset Credential
           │
           └── No
                  ↓
              If PENDING:
                  Set VERIFIED
                  Set verified_at
              If VERIFIED:
                  Preserve Original verified_at
                  ↓
              Commit
                  ↓
              Publish PASSWORD_RESET_TOKEN_VALIDATED
                  ↓
              Return Verification Success
```

* * *

# 29\. Successful Verification State

First successful verification:

```text
status:
PENDING → VERIFIED

verified_at:
NULL → current UTC timestamp
```

No password changes occur. The request remains usable only for the narrowly scoped Reset Password operation until expiry or other invalidation.

* * *

# 30\. Repeated Successful Verification

If the same valid token is submitted again before reset completion, a repeated verification may return the same success outcome without:

```text
Creating another request

Extending expiry

Resetting attempt_count

Rewriting verified_at

Issuing a session
```

This is safe only while the request remains `VERIFIED` and otherwise eligible. It does not make password-reset completion repeatable.

* * *

# 31\. Invalid Token

When the hash does not match a stored request:

```text
No request row can be updated

No user can be identified authoritatively

No account status is disclosed
```

Record safe telemetry and apply IP-based abuse protection. Do not fabricate a `password_reset_request_id` or `user_id`.

* * *

# 32\. Expired Token

If:

```text
current_utc_time >= expires_at
```

reject the token.

Where the request remains in an eligible nonterminal state, mark `EXPIRED` using a safe conditional update. Do not extend the token lifetime.

* * *

# 33\. Superseded, Invalidated and Completed Tokens

All of these are rejected:

```text
SUPERSEDED

INVALIDATED

COMPLETED
```

Do not resurrect terminal states. Do not create a replacement token from this API; the user must initiate recovery again through Forgot Password.

* * *

# 34\. Maximum Attempts Exceeded

If the request's maximum failed attempts have been reached:

```text
status = FAILED
```

according to the entity lifecycle. Do not reset the counter on successful verification or by repeatedly opening the link.

* * *

# 35\. Rate Limiting

Apply abuse protection to this public endpoint independently of the token's validity.

Recommended dimensions:

```text
Server-observed IP

Applicable global HTTP throttler

Request-associated security limits
where a request is identifiable
```

The current source documents establish the need for validation-endpoint rate limiting but do not define a dedicated numeric threshold or application code for this endpoint. Reuse approved Identity rate-limiter configuration and reserve any new code through the central error catalogue before implementation.

* * *

# 36\. Rate-Limit Keys

Do not use plaintext reset tokens in rate-limit keys.

Conceptually:

```text
identity:password-reset-verify:ip:<normalized-ip>
```

Any token-derived key must use an approved protected, nonreversible representation, not the raw token or its persisted verifier.

* * *

# 37\. Transaction Boundary

A successful state transition should be atomic:

```text
BEGIN TRANSACTION

Find matching reset request

Lock / conditionally validate row

Re-check status, expiry, attempts, user eligibility

If PENDING:
    Set status = VERIFIED
    Set verified_at = current UTC time

COMMIT
```

Use `row_version` or appropriate SQL locking/conditional updates to prevent stale state from being accepted.

* * *

# 38\. Failed-Verification Transaction

For an identifiable request where policy requires recording a failed verification:

```text
BEGIN TRANSACTION

Re-check current request state

Increment attempt_count where appropriate

If maximum reached:
    Set status = FAILED

Persist internal failure outcome

COMMIT
```

Do not increment a request counter for an entirely unknown token. Do not change a terminal request into another state solely because an attacker submits it.

* * *

# 39\. Concurrency

Two simultaneous valid verification requests must not:

```text
Extend token expiry

Reset counters

Create duplicate reset requests

Overwrite terminal status

Undo a concurrent supersession or completion
```

The final state must reflect a serializable or equivalently protected lifecycle decision.

* * *

# 40\. Idempotency

Successful verification is effectively repeatable while the same request remains valid and `VERIFIED`.

However:

```text
Verify Password Reset
    ≠
Consume Reset Token
```

The token is consumed only by successful Reset Password completion, which must be strictly single-use.

* * *

# 41\. Success HTTP Status

```text
200 OK
```

This confirms the reset credential is presently eligible for password-reset continuation.

* * *

# 42\. Success Message

Recommended:

```text
Password reset token verified
```

Decorator:

```typescript
@SuccessMessage('Password reset token verified')
```

* * *

# 43\. Success Response DTO

Recommended:

```typescript
class VerifyPasswordResetResponseDto {
  verified: true;
}
```

Do not return:

```text
userId

email

tokenHash

passwordResetRequestId

accountStatus

sessionId

accessToken

refreshToken
```

* * *

# 44\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Password reset token verified",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "verified": true
  }
}
```

The global `SuccessResponseInterceptor` owns the envelope.

* * *

# 45\. Invalid Reset Credential Response

The prior API documents do not reserve a specific public `appCode` for invalid/expired/superseded reset tokens. This API therefore requires a dedicated code to be allocated in the central error catalogue before implementation.

Recommended developer-facing message:

```text
Password reset token is invalid or no longer usable
```

All token-specific failures should map to the same externally safe response. Do not invent an unapproved numeric code in the specification.

* * *

# 46\. Public Application Error Codes

> **Info**
>
> **Developer Note — Identity appCode Allocation**
>
> For public error scenarios marked `To be allocated`, implementation must assign the next available incremental Identity-specific `appCode` from the existing centralized error-code catalogue in source code. Register each unique, stable code in the implementation and `error-codes.md`. Do not reuse an existing code for a different public meaning, and never renumber already published codes. The numerical values are implementation-assigned; the externally observable HTTP status, error meaning, and enumeration-safe mapping documented here remain mandatory.

| Scenario | HTTP | appCode | Developer Message |
| --- | --- | --- | --- |
| Malformed request DTO | `400` | `0001` | Validation failed |
| Invalid, expired, superseded, completed or unusable token | `400` | **1031** | Password reset token is invalid or no longer usable |
| Public abuse rate limit | `429` | **1032** | Password reset verification rate limit exceeded |
| Payload too large | `413` | `0003` | Platform-standard payload-too-large message |
| Unexpected failure | `500` | `0000` | Platform-standard generic system message |
| Recovery verification infrastructure unavailable | `503` | **1033** | Password reset verification temporarily unavailable |

The earlier Forgot Password codes `1029` and `1030` are reserved for Forgot Password initiation; do not silently reuse them for this endpoint.

* * *

# 47\. Internal vs Public Outcome Mapping

| Internal Outcome | Public Outcome |
| --- | --- |
| Token hash not found | Generic invalid reset credential |
| Request expired | Generic invalid reset credential |
| Request superseded | Generic invalid reset credential |
| Request invalidated | Generic invalid reset credential |
| Request completed | Generic invalid reset credential |
| Maximum attempts exceeded | Generic invalid reset credential |
| Associated user ineligible | Generic invalid reset credential |
| Request valid and verified | 200 verification success |

* * *

# 48\. Validation Error

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    "token should not be empty"
  ]
}
```

* * *

# 49\. Infrastructure Failure

An actual dependency failure may return:

```text
503 Service Unavailable
```

using a centrally approved verification-specific application code.

Examples:

```text
Azure SQL unavailable

Required cryptographic capability unavailable

Critical recovery security dependency unavailable
```

Never reveal the internal dependency in the public response.

* * *

# 50\. Frontend Localization Contract

Frontend clients branch on:

```text
httpStatus + appCode
```

not the human-readable API `message`.

The frontend may display its own localized equivalent of:

```text
This password reset link is invalid or has expired.
Please request a new link.
```

Do not expose the actual internal reason.

* * *

# 51\. Entities Used

Primary:

```text
password_reset_requests

users
```

Not modified:

```text
user_credentials

user_password_history

user_sessions

refresh_tokens
```

These are modified by Reset Password, not Verify Password Reset.

* * *

# 52\. Entity Responsibilities

```text
password_reset_requests
    → Token verifier, lifecycle status,
      expiry, attempt_count, verified_at

users
    → Current account recovery eligibility
```

The request entity's `row_version` supports optimistic concurrency.

* * *

# 53\. Configuration Used

Existing broader recovery configuration:

```text
IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES

IDENTITY_PASSWORD_RESET_TOKEN_BYTES

IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS

IDENTITY_PASSWORD_RESET_SINGLE_ACTIVE_REQUEST
```

The verification endpoint also requires approved public rate-limiting settings; the exact setting names and values must be reconciled with the current Identity configuration catalogue.

The following are not executed here:

```text
IDENTITY_PASSWORD_RESET_REVOKE_SESSIONS

IDENTITY_PASSWORD_RESET_AUTO_LOGIN
```

* * *

# 54\. Utilities / Services Used

Conceptually:

```text
PasswordResetService

PasswordResetTokenHasher

IdentityRateLimitKeyBuilder

IdentityAuditPublisher

getClientIp()

parseUserAgent()

getUtcNow()

getRequestCorrelationId()
```

Use existing shared implementations. Do not introduce endpoint-local cryptographic primitives.

* * *

# 55\. Audit Events

The password-reset entity design recommends:

```text
PASSWORD_RESET_TOKEN_VALIDATED

PASSWORD_RESET_TOKEN_VALIDATION_FAILED

PASSWORD_RESET_MAX_ATTEMPTS_EXCEEDED

PASSWORD_RESET_REQUEST_EXPIRED
```

Emit events through the shared durable Audit infrastructure, using the exact registered event catalogue and avoiding any raw reset secret.

* * *

# 56\. Audit Context

Permitted security context may include:

```text
password_reset_request_id where known

user_id where known

correlation_id

server-observed IP according to policy

timestamp

outcome

approved internal failure reason
```

Never include:

```text
Raw token

token_hash

New password

Old password

Credential hash

Full reset URL
```

* * *

# 57\. Security Considerations

```text
HTTPS only

Never log or return the raw token

Never log token_hash

Do not place raw tokens in tracing attributes

Apply abuse rate limiting before expensive work

Validate expiry against server UTC

Reject all terminal request states

Preserve single-active-request supersession

Never authenticate the user from token verification alone

Never issue access or refresh tokens

Do not disclose account identity or status

Protect state transitions against concurrency

Keep reset token purpose-bound and short-lived
```

* * *

# 58\. Reset Token in Browser URL

Reset links may initially arrive as:

```text
https://<frontend>/reset-password?token=<RAW_TOKEN>
```

The frontend should avoid:

```text
Analytics collection of the full URL

Third-party resources that leak the token

Logging query strings

Unsafe referrer propagation
```

Use an appropriate `Referrer-Policy` and remove the token from the visible URL as soon as safely possible while retaining it securely in short-lived page memory for reset completion.

* * *

# 59\. Swagger / OpenAPI

Document:

```text
200 Valid Reset Credential

400 Request Validation Error

400 Invalid or Unusable Reset Credential

413 Payload Too Large

429 Public Verification Rate Limit

500 Generic System Failure

503 Verification Infrastructure Unavailable
```

Do not document distinct external outcomes for:

```text
User Not Found

Account Suspended

Token Superseded

Token Already Completed

Maximum Attempts Exceeded
```

* * *

# 60\. Example Request

```http
POST /api/v1/identity/password/reset/verify
Content-Type: application/json
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

```json
{
  "token": "<opaque-reset-token>"
}
```

* * *

# 61\. Example Valid Token Response

```json
{
  "httpStatus": 200,
  "message": "Password reset token verified",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "verified": true
  }
}
```

* * *

# 62\. Example Invalid Token Outcome

```text
HTTP 400

Generic invalid-reset-credential response

No user/account metadata

No token status detail

Approved application code required
```

* * *

# 63\. Developer Guidelines

## Preserve the Three-API Recovery Boundary

```text
Forgot Password
    → Create and deliver recovery credential

Verify Password Reset
    → Validate recovery credential

Reset Password
    → Update credential and consume request
```

* * *

## Never Treat Verification as Login

No authenticated session, access token or refresh token may be issued.

* * *

## Always Revalidate During Reset Password

A prior `verified: true` response is not sufficient authority to update a password. The Reset Password API must independently validate the token, request status, expiry, attempts and user eligibility.

* * *

## Do Not Extend Expiry

Verification does not create a new token or extend `expires_at`.

* * *

## Preserve Terminal States

Never reactivate `COMPLETED`, `EXPIRED`, `INVALIDATED`, `SUPERSEDED` or `FAILED`.

* * *

## Do Not Reveal Account Status

Use one generic public invalid-token outcome for all unusable credentials.

* * *

## Protect Concurrency

Use transactional state checks and `row_version` or appropriate SQL locking.

* * *

## Keep Secrets Out of Telemetry

Raw reset tokens, their hashes and complete reset URLs must not enter logs, traces, audit events or exception messages.

* * *

## Use Shared Identity Utilities

Reuse approved hashing, rate limiting, request context and audit components.

* * *

## Preserve Frontend Localization

The frontend uses approved `appCode` values, not API `message`, for error handling and localized UI.

* * *

## Require Normal Login After Reset Completion

This endpoint never establishes authentication. After successful Reset Password, the user returns to Login + MFA.

* * *

# 64\. API Summary

```text
API:
Verify Password Reset

HTTP:
POST /api/v1/identity/password/reset/verify

Exposure:
PUBLIC

Authentication:
None

Authorization:
None

Purpose:
Validate an existing password-reset credential

Request:
token

Token Lookup:
SHA-256 hash against password_reset_requests.token_hash

Eligible Status:
PENDING or still-valid VERIFIED

First Successful Verification:
PENDING → VERIFIED

Verified Timestamp:
verified_at

Token TTL:
15 minutes; not extended by verification

Maximum Failed Attempts:
5

Single Active Request:
Yes

Terminal States:
COMPLETED
EXPIRED
INVALIDATED
SUPERSEDED
FAILED

Success:
200

Success Message:
Password reset token verified

Success Data:
verified = true

Invalid Token:
Generic public failure

New Public Error Codes:
Require central catalogue allocation

Validation:
400 / 0001

Payload Too Large:
413 / 0003

Unexpected Failure:
500 / 0000

Password Changed:
No

Sessions Revoked:
No

Access / Refresh Tokens Issued:
No

Audit:
PASSWORD_RESET_TOKEN_VALIDATED
PASSWORD_RESET_TOKEN_VALIDATION_FAILED

Frontend Localization:
appCode-driven
```

* * *

# 65\. Final Principle

Verify Password Reset establishes only:

```text
A presently valid, purpose-bound authorization
to proceed with password replacement.
```

It does not establish:

```text
Authenticated Identity Session

Authorization Permissions

Permanent Account Access
```

The Reset Password API must revalidate and atomically consume the same recovery credential before changing the password.
