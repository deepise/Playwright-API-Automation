---
pageId: "105119746"
title: "3.5.1.10. Reset Password API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-28T13:27:46.403Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105119746/3.5.1.10.+Reset+Password+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.10. Reset Password API Specification

note805788eec145panel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

### Reset request purpose and the reactivation link

- **Purpose.** Every request carries `password_reset_requests.purpose`: `FORGOT_PASSWORD` (3.5.1.8 Forgot Password) or `ACCOUNT_REACTIVATION` (issued by Reactivate User through 3.5.1.I3 `reactivate`). Both are consumed through this API.

- **Expiry.** `ACCOUNT_REACTIVATION` requests expire after `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS` (default 24, integer 1–72). The expiry is stored per request.

- **Token.** Same generator and SHA-256-only storage for both purposes. The token is never returned, logged or audited.

- **Consumption.** Single use, `IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS`, and the account must be `ACTIVE`.

- **Supersession.** One open request per user. A later Forgot Password or reactivation supersedes it; a completed reset invalidates the others; a deactivation invalidates it.

- **Retired credential.** A credential retired by reactivation (3.5.1.I3) is replaced by compare-and-set. The retired hash is archived to `user_password_history` with `change_reason = PASSWORD_RESET`, and `password_retired_at` is cleared. Policy and reuse history apply, so the retired password is refused as reused.

- **After reset.** Credential replaced, history archived, sessions revoked (`PASSWORD_RESET`), login lockout cleared (`locked_until`, existing behaviour, now stated), `PASSWORD_CHANGED` alert. Response `{ passwordReset: true, loginRequired: true }`.

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

### Reset request purpose and the reactivation link

- **Purpose.** Every request carries `password_reset_requests.purpose`: `FORGOT_PASSWORD` (3.5.1.8 Forgot Password) or `ACCOUNT_REACTIVATION` (issued by Reactivate User through 3.5.1.I3 `reactivate`). Both are consumed through this API.

- **Expiry.** `ACCOUNT_REACTIVATION` requests expire after `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS` (default 24, integer 1–72). The expiry is stored per request.

- **Token.** Same generator and SHA-256-only storage for both purposes. The token is never returned, logged or audited.

- **Consumption.** Single use, `IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS`, and the account must be `ACTIVE`.

- **Supersession.** One open request per user. A later Forgot Password or reactivation supersedes it; a completed reset invalidates the others; a deactivation invalidates it.

- **Retired credential.** A credential retired by reactivation (3.5.1.I3) is replaced by compare-and-set. The retired hash is archived to `user_password_history` with `change_reason = PASSWORD_RESET`, and `password_retired_at` is cleared. Policy and reuse history apply, so the retired password is refused as reused.

- **After reset.** Credential replaced, history archived, sessions revoked (`PASSWORD_RESET`), login lockout cleared (`locked_until`, existing behaviour, now stated), `PASSWORD_CHANGED` alert. Response `{ passwordReset: true, loginRequired: true }`.

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved error allocation and credential boundary

Invalid/unusable reset token: 400/1031; password policy/history: 400/1034; Reset Password rate limit: 429/1035; Reset Password unavailable: 503/1036. Password recovery invalidates older credential-bound ACTIVATION groups as well as sessions/refresh capabilities. A reset never fabricates account activation or Authorization access.

* * *

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface ResetPasswordRequestDto { token: string; newPassword: string; confirmPassword: string; }
```

### Request JSON

```json
{
  "token": "<opaque-reset-token>",
  "newPassword": "<policy-compliant-password>",
  "confirmPassword": "<same-password>"
}
```

### Response DTO

```typescript
interface ResetPasswordResponseDto {
  passwordReset: true;
  loginRequired: true;
}

interface ResetPasswordHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: ResetPasswordResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Password reset successfully completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "passwordReset": true,
    "loginRequired": true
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

HTTP 429 / 1035

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1035",
  "message": "Password reset rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1036

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1036",
  "message": "Password reset temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Reset Password

* * *

# 2\. Purpose

Complete password recovery by validating the reset credential, enforcing password policy/history, atomically changing the password, consuming the reset request and revoking all existing authentication state.

```text
Forgot Password → Verify Password Reset → Reset Password → Login + MFA
```

This API does not issue a session, access token, or refresh token.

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

* * *

# 5\. Primary Consumer

```text
React Web Application
Future: iOS / Android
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
POST /api/v1/identity/password/reset
```

* * *

# 9\. Authentication Requirement

```text
None; purpose-bound reset token required
```

* * *

# 10\. Authorization Requirement

```text
None
```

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
Not applicable to recovery
Normal login MFA remains mandatory after reset
```

* * *

# 14\. Request Headers

```text
Content-Type: application/json
x-correlation-id: <optional UUID>
```

Accept valid UUID or generate one; derive IP from trusted infrastructure.

* * *

# 15\. Response Headers

```text
x-correlation-id
```

Same as traceId; never return secrets.

* * *

# 16\. Request DTO

```text
class ResetPasswordRequestDto {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

{
  "token": "<opaque-reset-token>",
  "newPassword": "<new-password>",
  "confirmPassword": "<new-password>"
}
```

* * *

# 17\. token

Original 32-byte cryptographically random token from Forgot Password. Hash its decoded bytes with SHA-256 to find password\_reset\_requests.token\_hash. Do not accept a user identifier.

* * *

# 18\. newPassword

Required replacement password; validate with the existing centralized Identity password policy. Hash with Argon2id.

* * *

# 19\. confirmPassword

Required; must match newPassword. Never persist or log either password.

* * *

# 20\. Field Validation Summary

| Field | Required | Validation |
| --- | --- | --- |
| token | Yes | Approved opaque format; bounded length |
| newPassword | Yes | Shared password policy |
| confirmPassword | Yes | Matches newPassword |
| userId/email | No | Rejected |
| clientDeviceId | No | Not in baseline DTO |

Global ValidationPipe: whitelist=true, forbidNonWhitelisted=true.

* * *

# 21\. Password Policy

Use the same centrally approved rules as Change Password and initial credential establishment; do not introduce conflicting local rules.

* * *

# 22\. Password History Rule

Reject the current password and previous three passwords. Verify the candidate against each Argon2id verifier; never compare salted hashes directly.

* * *

# 23\. Reset Request Lookup

```text
raw token → decode → SHA-256 → password_reset_requests.token_hash → user_id
```

* * *

# 24\. Eligible Reset Request Status

| Status | Outcome |
| --- | --- |
| PENDING | Eligible after full revalidation |
| VERIFIED | Eligible after full revalidation |
| COMPLETED | Reject: consumed |
| EXPIRED | Reject |
| INVALIDATED | Reject |
| SUPERSEDED | Reject |
| FAILED | Reject |

* * *

# 25\. Token Expiry

```text
IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES = 15
current_utc_time < expires_at
```

The 15-minute TTL applies to `FORGOT_PASSWORD` requests. `ACCOUNT_REACTIVATION` requests use `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS` (default 24, integer 1–72). The expiry is stored per request in `expires_at` and the check is `current_utc_time < expires_at` for both purposes. Never extend expiry.

* * *

# 26\. Attempt Limits

```text
IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS = 5
attempt_count < max_attempts
```

Use stored max\_attempts and atomic state changes; unknown tokens have no request row.

* * *

# 27\. Single Active Reset Request

```text
IDENTITY_PASSWORD_RESET_SINGLE_ACTIVE_REQUEST = true
```

One open request per user, whatever its purpose. A later Forgot Password or reactivation supersedes it; a completed reset invalidates the others; a deactivation invalidates it. Superseded tokens are invalid even before expiry.

* * *

# 28\. User Eligibility

Reuse recovery eligibility rules from 3.5.1.8 and 3.5.1.9. The account must be `ACTIVE` for both purposes. Never bypass administrative suspension/deactivation restrictions.

* * *

# 29\. Credential Eligibility

Resolve the existing user\_credentials record and revalidate its security state within the transaction. A retired credential (`password_retired_at` set by 3.5.1.I3) is eligible and is replaced by compare-and-set.

* * *

# 30\. Processing Flow

```text
Validate DTO → rate limit → hash token → lookup request
→ validate status, expiry, attempts, user eligibility
→ validate password policy and history
→ BEGIN SQL TRANSACTION
→ lock/recheck reset request and credential
→ archive old current hash to password history
→ replace Argon2id hash; increment credential_version
→ mark reset request COMPLETED; invalidate other active requests
→ revoke all sessions and refresh tokens
→ persist durable audit obligation → COMMIT
→ submit PASSWORD_CHANGED notification
→ return success; require Login + MFA
```

* * *

# 31\. Password Hashing

```text
Password: Argon2id
Random reset token verifier: SHA-256
```

Use shared password hasher; never SHA-256 a password.

* * *

# 32\. Credential Version

```text
credential_version = credential_version + 1
```

Existing sessions must fail credential-version validation.

* * *

# 33\. Password History Persistence

Insert the old current password hash into user\_password\_history in the same SQL transaction, using the existing ordering/retention schema, with `change_reason = PASSWORD_RESET`. This includes a retired hash; `password_retired_at` is then cleared.

* * *

# 34\. Reset Request Completion

```text
PENDING or VERIFIED → COMPLETED
completed_at = current UTC
```

Store server-observed completion context only where supported by entity schema.

A completed reset clears the login lockout (`locked_until`), so a lockout never blocks recovery.

* * *

# 35\. Other Outstanding Reset Requests

Invalidate other still-active recovery requests for the user without rewriting terminal rows.

* * *

# 36\. Session Revocation

Revoke every active user\_sessions row for the user, across all devices. No session exemption.

* * *

# 37\. Refresh Token Revocation

Revoke all refresh tokens/families using approved Identity revoke-reason constants; old refresh tokens must not mint access tokens.

* * *

# 38\. Revocation Atomicity

Commit credential, request, session and refresh-token SQL changes atomically where stored together. Fail closed via credential-version validation; persist durable obligations for any nontransactional downstream effects.

* * *

# 39\. SQL Transaction Boundary

```text
BEGIN TRANSACTION
  Lock request + credential; recheck expiry/status/attempts
  Check current and previous 3 passwords
  Insert password history
  Update Argon2id hash and credential_version
  Complete reset request; invalidate other active requests
  Revoke sessions and refresh tokens
  Persist audit/outbox obligation
COMMIT
```

No Azure ACS or Cosmos network calls inside the transaction.

* * *

# 40\. Concurrency Protection

Use row\_version/conditional updates and appropriate SQL locks. Concurrent requests cannot both consume the same token or overwrite a newer password.

* * *

# 41\. Single-Use Enforcement

COMPLETED is terminal. A replay must fail with generic invalid-token response.

* * *

# 42\. Idempotency

Reset completion is deliberately single-use; no replayable success cache.

* * *

# 43\. Failed Attempt Accounting

Increment identifiable request attempts only for failures covered by the reset-attempt policy; set FAILED on exhaustion. Unknown tokens and terminal replays must not increment unrelated user counters.

* * *

# 44\. Public Rate Limiting

Apply existing global and Identity public abuse controls, including trusted IP. Never use raw token/password in rate-limit keys; no invented numerical threshold.

* * *

# 45\. Account Enumeration Protection

Unknown, expired, completed, superseded, invalidated, failed and user-ineligible tokens share the same public invalid-reset-credential response.

* * *

# 46\. Success HTTP Status

```text
200 OK
```

* * *

# 47\. Success Message

```text
Password reset successfully completed
@SuccessMessage('Password reset successfully completed')
```

* * *

# 48\. Success Response DTO

```text
class ResetPasswordResponseDto {
  passwordReset: true;
  loginRequired: true;
}
```

* * *

# 49\. HTTP Success Response

```text
{
  "httpStatus": 200,
  "message": "Password reset successfully completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {"passwordReset": true, "loginRequired": true}
}
```

* * *

# 50\. Invalid Reset Credential

Use the same public invalid/unusable reset-token error contract as 3.5.1.9. Do not disclose internal failure reason.

* * *

# 51\. Password Policy Failure

For a valid token, return a generic approved password-policy/history failure. Never reveal which historical hash matched.

* * *

# 52\. Public Application Error Codes

**Developer Note — Identity appCode Allocation**

For public errors marked To be allocated, implementation must assign the next available incremental Identity-specific appCode from the centralized source-code catalogue and register it in error-codes.md. Reuse an existing code only for the identical public meaning, including the shared invalid-reset-credential outcome from 3.5.1.9. Never repurpose or renumber published codes.

| Scenario | HTTP | appCode |
| --- | --- | --- |
| DTO validation | 400 | 0001 |
| Invalid / unusable reset token | 400 | Shared 3.5.1.9 code (allocate if absent) |
| Password policy/history failure | 400 | 1034 |
| Rate limit | 429 | 1035 |
| Payload too large | 413 | 0003 |
| Infrastructure unavailable | 503 | 1036 |
| Unexpected failure | 500 | 0000 |

* * *

# 53\. Internal vs Public Outcome Mapping

| Internal | Public |
| --- | --- |
| Token missing/expired/superseded/completed/failed | Generic invalid reset credential |
| User ineligible | Generic invalid reset credential |
| Password policy/history violation | Generic password policy error after valid token |
| Successful reset | 200 |

* * *

# 54\. Validation Error Example

```text
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["confirmPassword must match newPassword"]}
```

* * *

# 55\. Frontend Localization Contract

Frontend branches on httpStatus + appCode, not message. Clear token from memory and redirect to Login on success.

* * *

# 56\. Entities Used

| Entity | Responsibility |
| --- | --- |
| password\_reset\_requests | Token lifecycle and completion |
| users | Eligibility |
| user\_credentials | Current hash and credential version |
| user\_password\_history | Previous password verifiers |
| user\_sessions | Revoke sessions |
| refresh\_tokens | Revoke refresh tokens |
| audit\_events (Cosmos) | Durable audit pipeline |

* * *

# 57\. Configuration Used

```text
IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES = 15
IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS = 5
IDENTITY_PASSWORD_RESET_SINGLE_ACTIVE_REQUEST = true
```

Reuse existing centralized password policy, Argon2id and rate-limit configuration.

* * *

# 58\. Services / Utilities

```text
PasswordResetService
PasswordResetTokenHasher
PasswordHasher (Argon2id)
PasswordHistoryValidator
IdentitySessionRevocationService
IdentityAuditPublisher
NotificationService
```

* * *

# 59\. Audit Events

```text
PASSWORD_RESET_COMPLETED
PASSWORD_RESET_TOKEN_VALIDATION_FAILED
PASSWORD_RESET_MAX_ATTEMPTS_EXCEEDED
```

Use approved event catalogue and durable SQL audit outbox; do not silently invent new event types.

* * *

# 60\. Audit Context

Include internal user\_id, reset\_request\_id, correlation\_id, UTC time, outcome, credential version and revocation result where approved. Never include token, hash, old/new password or full reset URL.

* * *

# 61\. Notifications

After commit, durably submit PASSWORD\_CHANGED via Notifications. Do not call Azure ACS directly or include provider delivery in SQL transaction.

* * *

# 62\. Security Considerations

```text
HTTPS; no secret logging; single-use token; UTC expiry
Argon2id password and history checks
Credential-version increment; all sessions/tokens revoked
No automatic login; fresh Login + MFA required
```

* * *

# 63\. Reset Token Browser Handling

Remove token from browser URL promptly; avoid analytics/referrer leaks and clear short-lived page memory on completion.

* * *

# 64\. Swagger / OpenAPI

```text
200 Success
400 Validation / invalid reset credential / password policy
413 Payload too large
429 Rate limit
500 Unexpected
503 Infrastructure unavailable
```

* * *

# 65\. Example Request

```text
POST /api/v1/identity/password/reset
Content-Type: application/json

{"token":"<opaque-reset-token>","newPassword":"<new-password>","confirmPassword":"<new-password>"}
```

* * *

# 66\. Example Success Response

```text
{"httpStatus":200,"message":"Password reset successfully completed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":{"passwordReset":true,"loginRequired":true}}
```

* * *

# 67\. Developer Guidelines

Always revalidate token in this API, even after 3.5.1.9. Compare current + previous three password hashes with Argon2id verifier. Commit credential update, reset consumption and revocations atomically. Preserve terminal states, reject replay, redact secrets, and require new Login + MFA. Allocate public appCodes from the centralized catalogue.

* * *

# 68\. API Summary

```text
API: Reset Password
HTTP: POST /api/v1/identity/password/reset
Exposure: PUBLIC
Auth: None; recovery token required
Token hash: SHA-256
Password hash: Argon2id
History: current + previous 3
Token expiry: 15 minutes
Max attempts: 5
Completion: COMPLETED; single-use
Sessions and refresh tokens: all revoked
Credential version: incremented
Success: 200; passwordReset=true, loginRequired=true
Public appCodes: existing/incremental Identity catalogue
Audit: durable; notification: PASSWORD_CHANGED
```

* * *

# 69\. Final Principle

A reset token is a single-use authority to replace a forgotten credential, not a login credential. A successful reset consumes that authority, invalidates prior authentication state and requires fresh Login + MFA.
