---
pageId: "89784428"
title: "3.5.1.8. Forgot Password API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-28T13:28:26.138Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/89784428/3.5.1.8.+Forgot+Password+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.8. Forgot Password API Specification

noteec5c1343e013panel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

### Reset request purpose

- Every reset request carries `password_reset_requests.purpose`. Requests created by Forgot Password have `FORGOT_PASSWORD`. Reactivate User creates `ACCOUNT_REACTIVATION` requests (24-hour default link, see 3.5.1.10 and 3.5.1.I3).

- One open request per user, whatever its purpose. A Forgot Password request supersedes an open `ACCOUNT_REACTIVATION` request, and a later reactivation supersedes an open Forgot Password request.

- Forgot Password stays available to an `ACTIVE` account, including one locked out after failed logins (for example with a retired credential). A completed reset clears the lockout.

- Tokens are never returned, logged or audited.

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

### Reset request purpose

- Every reset request carries `password_reset_requests.purpose`. Requests created by Forgot Password have `FORGOT_PASSWORD`. Reactivate User creates `ACCOUNT_REACTIVATION` requests (24-hour default link, see 3.5.1.10 and 3.5.1.I3).

- One open request per user, whatever its purpose. A Forgot Password request supersedes an open `ACCOUNT_REACTIVATION` request, and a later reactivation supersedes an open Forgot Password request.

- Forgot Password stays available to an `ACTIVE` account, including one locked out after failed logins (for example with a retired credential). A completed reset clears the lockout.

- Tokens are never returned, logged or audited.

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved browser recovery controls

Keep enumeration-safe 1029/1030 and the generic forgot-password success. Apply the approved trusted Origin/Referer CSRF control on the web recovery mutation flow, using 403/0005 refusal; no missing-header browser bypass. Secret-bearing recovery deliveries use protected durable payloads, not general plaintext outboxes.

* * *

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
class ForgotPasswordRequestDto {
  identifier: string;

  clientDeviceId?: string;
}
```

### Request JSON

```json
{
  "identifier": "director@bank.com",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

### Response DTO

```typescript
interface ForgotPasswordResponseDto {
  requestAccepted: true;
}

interface ForgotPasswordHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: ForgotPasswordResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Password reset request accepted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "requestAccepted": true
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

HTTP 429 / 1029

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1029",
  "message": "Password reset request rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1030

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1030",
  "message": "Password reset service temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Forgot Password

* * *

# 2\. Purpose

The Forgot Password API starts the password-recovery lifecycle for a user who cannot authenticate using their existing password.

It is responsible for:

```text
Accepting the user's login identifier

Normalizing the identifier

Applying enumeration-safe password-reset rate limits

Resolving an eligible user where one exists

Applying internal per-user reset protection

Superseding any previous active reset request

Generating a cryptographically secure reset token

Hashing the reset token

Creating a password_reset_requests record

Durably submitting the password-reset notification

Publishing password-reset security/audit events

Returning a generic response regardless of
whether an eligible account exists
```

This API does **not**:

```text
Verify the reset token

Set a new password

Authenticate the user

Create a session

Issue an access token

Issue a refresh token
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
POST /api/v1/identity/password/forgot
```

* * *

# 9\. Authentication Requirement

```text
None
```

The user invokes this endpoint because normal authentication may not be available.

* * *

# 10\. Authorization Requirement

```text
None
```

Authorization is not involved in password-recovery initiation.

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

This endpoint starts a pre-authentication recovery flow.

Verification occurs later in the password-reset lifecycle.

* * *

# 14\. Request Headers

Relevant headers:

```text
Content-Type: application/json

x-correlation-id: <optional>
```

The server may additionally derive trusted request context such as:

```text
Server-observed IP

User-Agent

Recognized Device Context where available
```

The client must not provide an authoritative IP address.

* * *

# 15\. Response Headers

At minimum:

```text
x-correlation-id
```

must contain the same value represented by:

```text
traceId
```

in the HTTP response.

Applicable rate-limit headers should follow the platform HTTP standard.

* * *

# 16\. Request DTO

Recommended:

```typescript
class ForgotPasswordRequestDto {
  identifier: string;

  clientDeviceId?: string;
}
```

Example:

```json
{
  "identifier": "director@bank.com",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

`clientDeviceId` is optional.

* * *

# 17\. `identifier`

Purpose:

```text
Identify the account for which password
recovery is being requested
```

Initial supported identifier:

```text
Email Address
```

Retain the API property name:

```text
identifier
```

rather than:

```text
email
```

so the Identity recovery contract can support other approved identifiers in the future.

* * *

# 18\. Identifier Validation

Initial validation:

```text
Required

String

Non-empty

Valid email format

Maximum supported identifier/email length
```

Malformed input is rejected through the global ValidationPipe.

* * *

# 19\. `clientDeviceId`

Optional security context.

If supplied:

```text
Attempt to resolve an existing recognized device
where applicable
```

The endpoint must still work from:

```text
A new browser

A new device

Incognito/private browsing

A device not previously recognized
```

Device recognition must not be required for password recovery.

* * *

# 20\. Field Validation Summary

| Field | Required | Validation |
| --- | --- | --- |
| `identifier` | Yes | Non-empty valid supported identifier; initially email |
| `clientDeviceId` | No | Valid opaque client-installation identifier where supplied |

Unknown request fields are rejected because the global ValidationPipe uses:

```text
whitelist = true

forbidNonWhitelisted = true
```

* * *

# 21\. Account Enumeration Protection

Account enumeration protection is mandatory.

The API must not reveal whether:

```text
The account exists

The account is eligible for recovery

The account is active

The account is locked

The account is suspended

The account is deactivated

A reset request was created

A reset email was submitted
```

The password-reset model explicitly requires substantially equivalent observable behavior for existing and unknown accounts. :chatgpt-content-reference{index="0"}

* * *

# 22\. Generic Account Outcome

The following internal outcomes return the same public success contract:

```text
Eligible Account

Unknown Identifier

Known But Ineligible Account

Security Policy Blocks Recovery

Per-User Internal Reset Quota Exhausted
```

Recommended developer-facing response message:

```text
Password reset request accepted.
```

The response message deliberately does not state:

```text
Email sent

Account found

Reset request created
```

because that would expose internal account state.

* * *

# 23\. API Message vs Frontend Localized Message

The API:

```text
message
```

exists for:

```text
Developer Understanding

API Diagnostics

Swagger / Integration Testing
```

Frontend applications must not display it directly as product UI text.

Frontend behavior/localization is driven by:

```text
appCode
```

where an error appCode exists.

Example:

```text
appCode = 1029
```

may map to:

```text
en.json
1029 = "Too many password reset requests. Please try again later."

hi.json
1029 = "<localized Hindi equivalent>"
```

For successful Forgot Password acknowledgment, frontend may use its own localized success resource because the success envelope does not contain an `appCode`.

* * *

# 24\. Success HTTP Status

```text
200 OK
```

Return `200` for:

```text
Eligible Account

Unknown Identifier

Known Ineligible Account

Per-User Internal Reset Limit Reached
```

This is intentional.

* * *

# 25\. Success Message

Recommended:

```text
Password reset request accepted
```

Decorator:

```typescript
@SuccessMessage('Password reset request accepted')
```

The frontend should display its own localized generic message, for example conceptually:

```text
If an eligible account exists,
password reset instructions will be sent.
```

* * *

# 26\. Success Response DTO

Recommended:

```typescript
class ForgotPasswordResponseDto {
  requestAccepted: true;
}
```

Do not return:

```text
userId

passwordResetRequestId

email

maskedEmail

accountStatus

resetToken

expiresAt
```

Those fields could expose whether a real reset request exists.

* * *

# 27\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Password reset request accepted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "requestAccepted": true
  }
}
```

This response remains structurally identical for:

```text
Known eligible account

Unknown account

Known ineligible account

Internal per-user reset limit reached
```

* * *

# 28\. Processing Flow

```text
Receive Forgot Password Request
        ↓
Create Request Context
        ↓
Capture Server-Observed IP
        ↓
Normalize Identifier
        ↓
Build Protected Identifier Rate-Limit Key
        ↓
Check Per-IP Rate Limit
        ↓
Check Per-Identifier Rate Limit
        ↓
Resolve User
        ↓
User Missing?
    ├── Yes
    │      ↓
    │   Record Security / Operational Context
    │      ↓
    │   Return Generic 200
    │
    └── No
           ↓
       Validate Recovery Eligibility
           ↓
       User Ineligible?
           ├── Yes
           │      ↓
           │   Record Internal Reason
           │      ↓
           │   Return Generic 200
           │
           └── No
                  ↓
              Check Internal Per-User Rate Limit
                  ↓
              User Limit Exceeded?
                  ├── Yes
                  │      ↓
                  │   No New Reset Request
                  │   No New Notification
                  │      ↓
                  │   Return Generic 200
                  │
                  └── No
                         ↓
                     Supersede Existing
                     Active Reset Request
                         ↓
                     Generate Secure Reset Token
                         ↓
                     SHA-256 Token
                         ↓
                     Create password_reset_requests
                         ↓
                     Durably Submit Reset Notification
                         ↓
                     Publish PASSWORD_RESET_REQUESTED
                         ↓
                     Return Same Generic 200
```

* * *

# 29\. User Eligibility

Internal eligibility may evaluate lifecycle/security state.

Examples of internal outcomes may include:

```text
Eligible User

USER_INELIGIBLE

SECURITY_POLICY_BLOCKED
```

The exact rule belongs to Identity security policy.

Whatever the result:

```text
Do Not Expose It Through The Public Response
```

* * *

# 30\. Password Reset Token

For an eligible request, generate:

```text
Cryptographically Secure High-Entropy Random Token
```

Current configured entropy:

```text
IDENTITY_PASSWORD_RESET_TOKEN_BYTES = 32
```

The current Non-Secret Config also defines a 15-minute lifetime, five maximum attempts, and single-active-request behavior. :chatgpt-content-reference{index="1"}

* * *

# 31\. Reset Token Storage

Conceptually:

```text
Random Reset Token
        ↓
SHA-256
        ↓
token_hash
        ↓
password_reset_requests
```

Only:

```text
token_hash
```

is stored.

The password-reset data model explicitly requires the database to store the hash rather than the raw recovery credential. :chatgpt-content-reference{index="2"}

Never persist:

```text
Raw Reset Token
```

in:

```text
SQL

Audit

Logs

Tracing

Application Insights

Exception Messages
```

* * *

# 32\. Why SHA-256 Is Appropriate

The reset token is:

```text
Machine-generated

High-entropy

Cryptographically random
```

and therefore differs from a human-created password.

Approved conceptual model:

```text
High-Entropy Token
        ↓
SHA-256
        ↓
Database Verifier
```

Passwords continue to use:

```text
Argon2id
```

* * *

# 33\. Reset Token Expiry

Current configuration:

```text
IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES = 15
```

Therefore:

```text
expires_at =
requested_at + 15 minutes
```

At or after:

```text
expires_at
```

the token becomes invalid.

This TTL applies to `FORGOT_PASSWORD` requests. `ACCOUNT_REACTIVATION` requests use `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS` (default 24). The expiry is stored per request.

The backend remains authoritative for expiry validation. :chatgpt-content-reference{index="3"}

* * *

# 34\. Single Active Reset Request

Current configuration:

```text
IDENTITY_PASSWORD_RESET_SINGLE_ACTIVE_REQUEST = true
```

Therefore:

```text
Request A
status = PENDING
        ↓
New Eligible Forgot Password Request
        ↓
Request A
status = SUPERSEDED
        ↓
Request B
status = PENDING
```

Only the latest valid reset request remains usable. :chatgpt-content-reference{index="4"}

Single-active mode covers both purposes: a new eligible Forgot Password request supersedes an open `ACCOUNT_REACTIVATION` request too.

* * *

# 35\. Why Supersession Matters

Example:

```text
10:00
Reset Link A Created

10:05
Reset Link B Created
```

Expected:

```text
Link A
    → no longer usable

Link B
    → current valid reset credential
```

This prevents multiple simultaneous password-reset credentials from remaining valid.

* * *

# 36\. Password Reset Request Status

A newly created request starts as:

```text
PENDING
```

Current lifecycle states include:

```text
PENDING

VERIFIED

COMPLETED

EXPIRED

INVALIDATED

SUPERSEDED

FAILED
```

:chatgpt-content-reference{index="5"}

* * *

# 37\. Maximum Reset Attempts

Current configuration:

```text
IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS = 5
```

This governs subsequent reset-token verification/completion attempts.

A newly created request starts with:

```text
attempt_count = 0

max_attempts = configured value
```

The Forgot Password API itself does not increment reset-token verification attempts.

* * *

# 38\. Request Context Stored

The password-reset model supports:

```text
requested_ip_address

requested_device_id

correlation_id
```

The IP must be determined server-side.

The reset entity explicitly includes server-observed request IP and optional recognized-device context. :chatgpt-content-reference{index="6"}

* * *

# 39\. Device Context

Where:

```text
clientDeviceId
```

maps to a recognized device belonging to the resolved user:

```text
requested_device_id
```

may be stored.

For unknown users:

```text
Do Not Create Device Records
```

and do not fabricate account/device relationships.

* * *

# 40\. Reset Link

The raw reset token is delivered only through the approved recovery channel.

Conceptually:

```text
https://<frontend>/reset-password?token=<RAW_TOKEN>
```

Identity owns the token.

Notifications owns delivery/template processing.

The reset token is a:

```text
Sensitive, Purpose-Bound Recovery Credential
```

not a general authentication credential.

* * *

# 41\. Notification Ownership

Identity owns:

```text
User Eligibility

Token Generation

Token Hashing

Reset Request Lifecycle

Expiry

Supersession

Verification

Password Update
```

Notifications owns:

```text
Password Reset Email Template

Rendering

Queue / Delivery Processing

Azure ACS Integration
```

Identity must not call Azure ACS directly.

* * *

# 42\. Notification Delivery Semantics

For an eligible account, Identity should:

```text
Create durable reset state
        ↓
Durably submit notification work
```

The Forgot Password HTTP request does not need to wait for:

```text
Final email-provider delivery confirmation
```

* * *

# 43\. Notification Failure and Enumeration Protection

Notification/provider behavior must not reveal account existence.

For example, avoid:

```text
Known account + provider failure
    → 503

Unknown account
    → 200
```

where the difference occurs only because a real account existed.

Provider delivery errors should preferentially be handled through:

```text
Durable notification processing

Retry

Operational monitoring

Alerts
```

while preserving the generic external account outcome.

* * *

# 44\. Rate Limiting

Forgot Password uses layered abuse protection.

Configured controls:

```text
IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_IP

IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_IDENTIFIER

IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_USER

IDENTITY_PASSWORD_RESET_RATE_WINDOW_MINUTES
```

The original configuration already defined the per-user limit and rate window; the additional IP and protected-identifier controls strengthen enumeration resistance. :chatgpt-content-reference{index="7"}

Each layer has a different responsibility:

```text
Per IP
    → Broad automated abuse / enumeration protection

Per Identifier
    → Protect one target identifier before
      determining whether a user exists

Per User
    → Internal protection against repeated
      token generation/email delivery for
      a confirmed account
```

* * *

# 45\. Enumeration-Safe Rate-Limit Order

Rate limiting must occur in this order:

```text
Receive Request
        ↓
Normalize Identifier
        ↓
Build Protected Identifier Key
        ↓
Resolve Server-Observed IP
        ↓
Check Per-IP Limit
        ↓
Check Per-Identifier Limit
        ↓
Resolve User
        ↓
If Eligible User Exists
        ↓
Check Per-User Limit
```

Do not rely solely on:

```text
Resolve User
        ↓
Per-User Limit
```

because that can create externally observable differences between:

```text
Existing Identifier

Unknown Identifier
```

* * *

# 46\. Password Reset Rate-Limit Keys

Use the Identity rate-limit key builder.

Conceptually:

```text
identity:password-reset:ip:<normalized-ip>
```

and:

```text
identity:password-reset:identifier:<protected-identifier>
```

The identifier must not appear in plaintext in the key.

Conceptually:

```text
Normalized Identifier
        ↓
HMAC-SHA-256
        ↓
Protected Identifier
```

Reuse the approved Identity HMAC/key-building capability.

Do not create endpoint-specific cryptography.

* * *

# 47\. Per-User Rate-Limit Behavior

The per-user limiter is:

```text
Internal Account Protection
```

If:

```text
IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_USER
```

has been exceeded:

```text
Do Not Create Another Reset Request

Do Not Generate Another Reset Token

Do Not Send Another Reset Notification

Return The Same Generic 200 Response
```

Do not return:

```text
429
```

solely because a resolved:

```text
user_id
```

has exceeded an internal quota.

Otherwise:

```text
Existing Account
    → 429

Unknown Account
    → 200
```

would reveal account existence.

* * *

# 48\. Public Rate-Limit Behavior

Public:

```text
429 / 1029
```

may be returned when an enumeration-safe limiter is exceeded:

```text
Per-IP Limit

Per-Protected-Identifier Limit

Applicable Global HTTP Throttler
```

These controls operate independently of whether the account exists.

The response must not disclose which limiter triggered.

* * *

# 49\. Rate-Limit Response

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1029",
  "message": "Password reset request rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

The `message` is developer-facing.

Frontend localization should map:

```text
1029
```

to the appropriate user-facing language.

Do not return internal detail such as:

```text
IP limit exceeded

Identifier limit exceeded

User quota exceeded
```

* * *

# 50\. Public Application Error Codes

Forgot Password reserves:

| App Code | HTTP | Developer Meaning |
| --- | --- | --- |
| `1029` | `429` | Enumeration-safe password-reset request rate limit exceeded |
| `1030` | `503` | Password-reset initiation infrastructure temporarily unavailable |

There is intentionally no public application code for:

```text
USER_NOT_FOUND

USER_INELIGIBLE

ACCOUNT_SUSPENDED

ACCOUNT_DEACTIVATED

SECURITY_POLICY_BLOCKED

PER_USER_LIMIT_EXCEEDED
```

because exposing those distinctions would disclose account state.

* * *

# 51\. Internal vs Public Outcome Mapping

| Scenario | Internal Outcome | Public HTTP | Public `appCode` | API `message` |
| --- | --- | --- | --- | --- |
| Eligible account, reset created | Request `PENDING` | `200` | — | `Password reset request accepted` |
| Unknown identifier | No user found | `200` | — | `Password reset request accepted` |
| User ineligible | `USER_INELIGIBLE` | `200` | — | `Password reset request accepted` |
| Security policy blocks recovery | `SECURITY_POLICY_BLOCKED` | `200` | — | `Password reset request accepted` |
| Internal per-user quota exceeded | Internal rate-limit condition | `200` | — | `Password reset request accepted` |
| Per-IP limit exceeded | Abuse limiter | `429` | `1029` | `Password reset request rate limit exceeded` |
| Per-identifier limit exceeded | Abuse limiter | `429` | `1029` | `Password reset request rate limit exceeded` |
| Applicable global throttler exceeded | HTTP throttler | `429` | `1029` | `Password reset request rate limit exceeded` |
| Recovery infrastructure globally unavailable | Operational failure | `503` | `1030` | `Password reset service temporarily unavailable` |

* * *

# 52\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | API `message` | `data` |
| --- | --- | --- | --- | --- |
| Enumeration-safe request rate limit exceeded | `429` | `1029` | `Password reset request rate limit exceeded` | `[]` |
| Password-reset service temporarily unavailable | `503` | `1030` | `Password reset service temporarily unavailable` | `[]` |
| Request validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Request payload too large | `413` | `0003` | Platform-standard payload-too-large message | `[]` |
| Unexpected/unclassified system failure | `500` | `0000` | Platform-standard generic system message | `[]` |

Account-existence and eligibility outcomes intentionally do not appear in this table as errors because they return the generic:

```text
200 OK
```

acknowledgment.

* * *

# 53\. Validation Error

Request-shape validation is safe to expose because it says nothing about account existence.

Example:

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    "identifier must be an email"
  ]
}
```

Frontend should map:

```text
0001
```

through its localization/error-handling model while using `data[]` for field-level validation where appropriate.

* * *

# 54\. Temporary Infrastructure Failure

Use:

```text
503 / 1030
```

only for a condition that is safely observable independently of account existence.

Example:

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1030",
  "message": "Password reset service temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Potential internal causes may include:

```text
Identity persistence unavailable

Required cryptographic/randomness dependency unavailable

Required durable recovery infrastructure unavailable
```

Do not expose infrastructure details through:

```text
message

data

headers
```

* * *

# 55\. Infrastructure Failure Enumeration Rule

Be careful with failures occurring only after a user is found.

For example:

```text
Known User
        ↓
Notification Submission Fails
        ↓
503

Unknown User
        ↓
200
```

could reveal that the identifier exists.

Therefore account-dependent downstream failures should preferentially be:

```text
Captured internally

Retried asynchronously

Alerted operationally
```

without changing the externally observable generic account outcome.

A `503 / 1030` is appropriate when the recovery capability itself is unavailable in a way that affects the endpoint generically.

* * *

# 56\. Supersession Transaction

For an eligible user within the internal quota:

```text
Begin Transaction

Find Current Active Reset Request

If Exists:
    Mark SUPERSEDED
    Set superseded_at

Create New PENDING Reset Request

Commit
```

The raw notification should be initiated only after durable Identity recovery state exists.

* * *

# 57\. Concurrent Forgot Password Requests

Two concurrent eligible requests for the same account must not leave:

```text
Two simultaneously valid reset credentials
```

Final state must satisfy:

```text
At Most One Current PENDING Request
```

Use appropriate:

```text
Transaction

Locking

Conditional Update

Database Constraint
```

according to implementation.

* * *

# 58\. Idempotency

The endpoint is:

```text
Not Idempotent
```

because a successful eligible invocation may create a new recovery token.

Example:

```text
Request A
    → Token A

Response Lost

Request B
    → Token B
    → Token A SUPERSEDED
```

This remains secure because only the newest reset credential remains usable.

* * *

# 59\. Should `passwordResetRequestId` Be Returned?

```text
No
```

Doing so would reveal that an actual account/reset request exists.

* * *

# 60\. Should `expiresAt` Be Returned?

```text
No
```

For the same account-enumeration reason.

* * *

# 61\. Should Masked Email Be Returned?

```text
No
```

Even:

```text
d***r@bank.com
```

confirms that the platform found a corresponding account.

The Forgot Password acknowledgment must remain account-neutral.

* * *

# 62\. Audit Event

Use:

```text
PASSWORD_RESET_REQUESTED
```

for a real eligible password-reset request.

Password recovery is explicitly treated as a high-value security workflow in the data model and includes a broad recommended Audit event set. :chatgpt-content-reference{index="8"}

* * *

# 63\. Eligible-Account Audit Context

Audit may contain:

```text
user_id

password_reset_request_id

requested_device_id

server-observed request IP

correlation_id

timestamp

result
```

Never include:

```text
Raw Reset Token

token_hash

Password

Password Hash
```

The reset data model explicitly prohibits including reset secrets in Audit. :chatgpt-content-reference{index="9"}

* * *

# 64\. Unknown-Identifier Attempts

Unknown-identifier recovery requests may be relevant for:

```text
Enumeration Detection

Security Monitoring

Abuse Analysis
```

They may be recorded through:

```text
Security Telemetry

Operational Logging

Audit where policy requires
```

without exposing the outcome externally.

Do not fabricate:

```text
user_id
```

for an unknown identifier.

* * *

# 65\. Entities Used

Primary:

```text
users

password_reset_requests
```

Contextual:

```text
user_devices
```

This endpoint does not modify:

```text
user_credentials

user_password_history

user_sessions

refresh_tokens
```

Session/refresh revocation occurs after successful password-reset completion, not when recovery is merely requested. The current config explicitly has post-reset session revocation enabled and automatic login disabled. :chatgpt-content-reference{index="10"}

* * *

# 66\. Configuration Used

```text
IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES

IDENTITY_PASSWORD_RESET_TOKEN_BYTES

IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS

IDENTITY_PASSWORD_RESET_SINGLE_ACTIVE_REQUEST

IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_IP

IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_IDENTIFIER

IDENTITY_PASSWORD_RESET_RATE_LIMIT_PER_USER

IDENTITY_PASSWORD_RESET_RATE_WINDOW_MINUTES
```

The following are part of the broader reset lifecycle but do not take effect during Forgot Password initiation:

```text
IDENTITY_PASSWORD_RESET_REVOKE_SESSIONS

IDENTITY_PASSWORD_RESET_AUTO_LOGIN
```

* * *

# 67\. Utilities / Services Used

Conceptually:

```text
PasswordResetService

PasswordResetTokenGenerator

PasswordResetTokenHasher

IdentityRateLimitKeyBuilder

NotificationService

IdentityAuditPublisher

DeviceResolver

normalizeEmail()

hmacSha256()

getClientIp()

parseUserAgent()

getUtcNow()

getRequestCorrelationId()
```

Existing approved shared/Identity utilities should be reused rather than implementing endpoint-local cryptographic logic.

* * *

# 68\. Rate-Limit Utility Behavior

`IdentityRateLimitKeyBuilder` should support keys conceptually equivalent to:

```text
identity:password-reset:ip:<normalized-ip>

identity:password-reset:identifier:<identifier-hmac>

identity:password-reset:user:<user-id>
```

The first two operate before account resolution.

The per-user key is used only after a real eligible user has been resolved.

* * *

# 69\. Security Considerations

The endpoint must:

```text
Never reveal whether an account exists

Never reveal account eligibility/state

Never return reset token

Never log reset token

Never store raw reset token

Never return account-specific reset metadata

Use enumeration-safe pre-resolution throttling

Keep internal per-user rate limiting invisible externally

Supersede previous active reset requests

Use cryptographically secure random token generation

Use server-observed IP

Keep notification/provider failures from becoming
account-enumeration channels

Audit / monitor recovery abuse
```

* * *

# 70\. Timing Hardening

Known-account and unknown-account execution paths should avoid materially obvious response-timing differences where practical.

Risky:

```text
Unknown User
    → Immediate response

Known User
    → Multiple synchronous writes/provider calls
    → Much slower response
```

Durable asynchronous notification handling helps reduce observable timing differences.

Do not introduce brittle artificial timing delays as the primary security mechanism.

* * *

# 71\. Logging Requirements

Never log:

```text
Raw Reset Token

Password

Credential Hash
```

Prefer not to log the plaintext identifier for routine correlation.

Where needed, use:

```text
Protected Identifier HMAC

user_id where known

Server-observed IP according to privacy policy

traceId / correlation_id
```

* * *

# 72\. Swagger / OpenAPI

Document only externally reachable API outcomes:

```text
200 Generic Request Accepted

400 Validation Error

413 Payload Too Large

429 Enumeration-Safe Rate Limit

500 Generic System Error

503 Password Reset Service Temporarily Unavailable
```

Do not document:

```text
404 User Not Found

403 User Suspended

403 User Ineligible

409 Reset Already Exists

429 Per-User Reset Limit
```

because those outcomes must not be externally distinguishable.

* * *

# 73\. Swagger Success Description

Swagger should make clear that:

```text
200
```

does not guarantee:

```text
Account Exists

Reset Request Was Created

Email Was Sent
```

It means only:

```text
The Forgot Password request was safely accepted
and processed according to recovery policy.
```

* * *

# 74\. Example Request

```http
POST /api/v1/identity/password/forgot
Content-Type: application/json
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

```json
{
  "identifier": "director@bank.com",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

* * *

# 75\. Example Eligible-Account Response

```json
{
  "httpStatus": 200,
  "message": "Password reset request accepted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "requestAccepted": true
  }
}
```

* * *

# 76\. Example Unknown-Account Response

Exactly the same structure and message:

```json
{
  "httpStatus": 200,
  "message": "Password reset request accepted",
  "traceId": "fb754605-2a5c-4fa7-8207-a721273ceea8",
  "data": {
    "requestAccepted": true
  }
}
```

* * *

# 77\. Example Ineligible-Account Response

Again, externally identical:

```json
{
  "httpStatus": 200,
  "message": "Password reset request accepted",
  "traceId": "9a29ab84-e6f4-4073-ac0b-b7ea734ba038",
  "data": {
    "requestAccepted": true
  }
}
```

* * *

# 78\. Example Internal Per-User Limit Outcome

Externally identical:

```json
{
  "httpStatus": 200,
  "message": "Password reset request accepted",
  "traceId": "925ed03e-240a-4ea5-909e-dc39fb26930e",
  "data": {
    "requestAccepted": true
  }
}
```

Internally:

```text
No Reset Request Created

No Reset Token Generated

No Email Submitted

Per-User Limit Recorded
```

* * *

# 79\. Example Public Rate-Limit Failure

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1029",
  "message": "Password reset request rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

The frontend translates `1029`; it does not display the API `message` directly.

* * *

# 80\. Example Temporary Service Failure

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1030",
  "message": "Password reset service temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

* * *

# 81\. Developer Guidelines

## Treat `appCode` as the Client Contract

Frontend localization and programmatic handling use:

```text
appCode
```

not:

```text
message
```

The API message is for developer/integration understanding.

* * *

## Do Not Over-Sanitize Useful Developer Messages

For non-sensitive errors, `message` may clearly describe what happened.

Example:

```text
Password reset request rate limit exceeded
```

is appropriate.

However, messages must never reveal security-sensitive information simply because they are developer-facing.

The HTTP response is still visible to the caller.

* * *

## Always Preserve Enumeration Protection

Do not return:

```text
User does not exist

Account suspended

Account inactive

Reset email sent

Reset not allowed
```

* * *

## Use Pre-Resolution Rate Limits

Apply:

```text
Per IP

Per Protected Identifier
```

before user lookup.

* * *

## Keep Per-User Limit Internal

If the confirmed user's quota is exhausted:

```text
No New Reset

No Email

Generic 200
```

* * *

## Do Not Return Account-Specific Fields

Do not return:

```text
userId

maskedEmail

accountStatus

passwordResetRequestId

expiresAt
```

* * *

## Supersede Previous Requests

A new eligible request must make the previous usable request:

```text
SUPERSEDED
```

when single-active-request mode is enabled.

* * *

## Never Store Raw Reset Token

Only:

```text
SHA-256(token)
```

is persisted.

* * *

## Keep Provider Delivery Asynchronous

Identity owns recovery state.

Notifications owns delivery.

* * *

## Do Not Auto-Authenticate After Reset

The broader configuration currently specifies:

```text
IDENTITY_PASSWORD_RESET_AUTO_LOGIN = false
```

After password-reset completion, the user performs normal:

```text
Login
+
MFA
```

again. :chatgpt-content-reference{index="11"}

* * *

# 82\. API Summary

```text
API:
Forgot Password

HTTP:
POST /api/v1/identity/password/forgot

Exposure:
PUBLIC

Authentication:
None

Authorization:
None

Purpose:
Start password-reset lifecycle

Identifier:
Email initially

Account Enumeration Protection:
Mandatory

Known Eligible Account:
200 Generic Acknowledgment

Unknown Identifier:
Same 200 Generic Acknowledgment

Ineligible Account:
Same 200 Generic Acknowledgment

Per-User Internal Limit Reached:
Same 200 Generic Acknowledgment

Reset Token:
Cryptographically secure random value

Reset Token Size:
32 bytes

Stored Token:
SHA-256 hash only

Token TTL:
15 minutes

Single Active Request:
Yes

Previous Active Request:
SUPERSEDED

Verification Max Attempts:
5

Rate Limiting:
Per IP
Per Protected Identifier
Per User
Global Platform Throttler

Per-IP / Per-Identifier Limit Exceeded:
429 / 1029

Per-User Limit Exceeded:
Generic 200

Temporary Global Recovery Failure:
503 / 1030

Validation:
400 / 0001

Payload Too Large:
413 / 0003

Unexpected Failure:
500 / 0000

Session Revocation:
Not during Forgot Password initiation

Automatic Login:
No

Audit:
PASSWORD_RESET_REQUESTED

Frontend Localization:
appCode-driven

API message:
Developer-facing
```

* * *

# 83\. Final Principle

Forgot Password separates:

```text
Internal Recovery Decision
```

from:

```text
Externally Observable API Behavior
```

The processing model is:

```text
Identifier
        ↓
Normalize
        ↓
Enumeration-Safe Rate Limits
        ↓
Resolve User Internally
        ↓
Apply Recovery Eligibility
        ↓
Apply Internal Per-User Protection
        ↓
If Eligible:
    Supersede Previous Request
    Generate Secure Token
    Store Token Hash
    Submit Recovery Notification
        ↓
Return Generic Acknowledgment
```

At the API boundary:

```text
appCode
    → stable frontend machine/localization contract

message
    → developer-readable execution description

Frontend localized message
    → owned entirely by frontend resource files
```

while neither:

```text
appCode

message

httpStatus

data
```

may reveal sensitive account-existence or account-state distinctions.
