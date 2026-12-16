---
pageId: "82411530"
title: "3.5.1.1. Login API Specification"
spaceKey: "MIDAS"
version: 16
lastModified: "2026-12-01T15:00:44.455Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/82411530/3.5.1.1.+Login+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.1. Login API Specification

> **Info**
>
> **Amendment 2026-12-01 (Jira IB-10), PO-approved 2026-12-01 (docs/decisions/2026-12-01-login-account-locked-response.md).** This amendment supersedes sections 32, 35, 55, 59, 76 and 94 below where they say a locked account is indistinguishable from any other failure.
>
> -   **Lock threshold.** `IDENTITY_LOGIN_MAX_FAILED_ATTEMPTS` is now 3 (was 5); a failure more than `IDENTITY_LOGIN_FAILURE_WINDOW_MINUTES` (15) after the previous one restarts the count at 1. The lock is a flat `IDENTITY_LOGIN_LOCKOUT_MINUTES` (30) from the locking attempt, lapses by itself, never escalates, and is not extended by attempts made while locked. A successful login, Reset Password or an administrator unlock clears the count and the lock.
>
> -   **New response: 423 / 1113** "Account temporarily locked due to too many failed login attempts." Returned only once the lock is active: for the failed attempt that reaches the threshold, and for every attempt made while `locked_until` is in the future, whether or not the password is right. It carries a `Retry-After` header (whole seconds, at least 1) and `data: [{ lockedUntil, retryAfterSeconds }]` (`lockedUntil` ISO-8601 UTC). Every other failure stays the generic `401 / 1001`; an unknown identifier can never reach 1113.
>
> -   **Disclosure trade-off (accepted).** 1113 confirms the account exists, and only after someone has deliberately failed the threshold number of times. Frontend: "Too many attempts, try again in N minutes, or use Forgot Password" (N from `retryAfterSeconds`); a lock does not block Forgot Password or Reset Password.
>
>
> Registered in docs/blueprint/error-codes.md (1113; codes 1093 to 1110 are reserved for bank administration). Implementation status: see 3.5.0 API Implementation Status Index (built locally on fix/ib-10-login-lockout-threshold; not pushed or deployed).

noted59d6b2acc3apanel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

### Retired credential

Reactivation and invitation restart retire a user's credential (3.5.1.I3 Account Lifecycle Contract). Login treats a retired credential exactly as a wrong password:

- The answer is the generic invalid-credentials response, `401/1001`, identical to any wrong password.

- The existing failed-login accounting, throttling and lockout rules apply unchanged: `failed_login_count`, `locked_until` and the login rate limits.

- There is no bypass and no distinct error. No message, code or timing reveals that the password was once valid.

- The audit records an ordinary failed login (`INVALID_CREDENTIALS`), not a retired-password event.

A lockout does not block recovery: Reset Password (3.5.1.10) clears `locked_until` on completion, and Forgot Password stays available to an `ACTIVE` account.

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

### Retired credential

Reactivation and invitation restart retire a user's credential (3.5.1.I3 Account Lifecycle Contract). Login treats a retired credential exactly as a wrong password:

- The answer is the generic invalid-credentials response, `401/1001`, identical to any wrong password.

- The existing failed-login accounting, throttling and lockout rules apply unchanged: `failed_login_count`, `locked_until` and the login rate limits.

- There is no bypass and no distinct error. No message, code or timing reveals that the password was once valid.

- The audit records an ordinary failed login (`INVALID_CREDENTIALS`), not a retired-password event.

A lockout does not block recovery: Reset Password (3.5.1.10) clears `locked_until` on completion, and Forgot Password stays available to an `ACTIVE` account.

> **Note**
>
> **Activation continuation retired, PO-approved 2026-11-23** (docs/decisions/2026-11-23-retire-activation-mfa.md; Jira IB-3). Accept Invitation (3.5.1.13) now activates the account itself, so no account is left `REGISTERED` and Login no longer starts activation. Where this page describes the REGISTERED activation path, treat it as retired: `nextStep` is always `VERIFY_LOGIN_MFA`; a `REGISTERED` account is refused like `INVITED` with the generic 401 / 1001 (attempt reason `ACCOUNT_INACTIVE`, after one dummy verification); the `ACTIVATION_REQUIRED` attempt result is no longer produced; and the tenant access gate no longer reads an invitation's bank for a `REGISTERED` user, because it only judges `ACTIVE` users through Authorization. The Login response DTO's `nextStep` is `'VERIFY_LOGIN_MFA'` only. Verify and Resend Activation MFA (3.5.1.14, 3.5.1.15) are retired.

notebc6199063663panel\_c1

**Amendment 2026-11-01 (Built in Active Clients slice 2, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, ADR-0065); built in slice 2 ("Build log: slice 2" in the record). Evidence: local validation only. Implemented in commit d54af62 (gate bank users on the tenant's operational status). Status: merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Thumb rule at login.** Any `EXTERNAL` role holder can log in only while its bank is `ACTIVE`. Login evaluates the tenant access gate (`EXTERNAL_TENANT_ACCESS_PORT`, 3.5.2.I4 [[3.5.2.I4. External Tenant Access Contract Specification]]) through Identity's `TenantAccessGate`, after the password is verified (a wrong password still counts as usual). For a user whose bank is not `ACTIVE` the caller sees the same `401/1001` as any ineligible account; the internal failure reason is the new `TENANT_INACTIVE` (added to the login failure vocabulary and the `login_attempts` CHECK, migration `20261101120000_external_tenant_gate`) and never counts toward lockout.

- **Fail closed.** If the membership or status read fails the gate answers `UNAVAILABLE` and login answers `503/1003` (its existing dependency-outage answer); never an allow and never a misleading `1001`.

- **One bank per user (PO ruling 2026-11-01, A29).** A user belongs to exactly one bank and no user mixes an internal role with a bank role: a user with no `ACTIVE` tenant-scoped `EXTERNAL` assignment is an internal user and is not gated; a user with one is gated by that tenant's status. Defensive default only, not a product feature: if a data fault leaves a user with assignments in several tenants, login is allowed only when every one of those tenants is `ACTIVE`, with one `warn` logged. Existing login-failure audit and `warn` logging apply. No other behaviour on this page changes.

**Amendment 2026-11-01 (Built in Active Clients slice 2, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, ADR-0065); built in slice 2 ("Build log: slice 2" in the record). Evidence: local validation only. Implemented in commit d54af62 (gate bank users on the tenant's operational status). Status: merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Thumb rule at login.** Any `EXTERNAL` role holder can log in only while its bank is `ACTIVE`. Login evaluates the tenant access gate (`EXTERNAL_TENANT_ACCESS_PORT`, [3.5.2.I4](/wiki/spaces/IB/pages/138477599/3.5.2.I4.+External+Tenant+Access+Contract+Specification)) through Identity's `TenantAccessGate`, after the password is verified (a wrong password still counts as usual). For a user whose bank is not `ACTIVE` the caller sees the same `401/1001` as any ineligible account; the internal failure reason is the new `TENANT_INACTIVE` (added to the login failure vocabulary and the `login_attempts` CHECK, migration `20261101120000_external_tenant_gate`) and never counts toward lockout.

- **Fail closed.** If the membership or status read fails the gate answers `UNAVAILABLE` and login answers `503/1003` (its existing dependency-outage answer); never an allow and never a misleading `1001`.

- **One bank per user (PO ruling 2026-11-01, A29).** A user belongs to exactly one bank and no user mixes an internal role with a bank role: a user with no `ACTIVE` tenant-scoped `EXTERNAL` assignment is an internal user and is not gated; a user with one is gated by that tenant's status. Defensive default only, not a product feature: if a data fault leaves a user with assignments in several tenants, login is allowed only when every one of those tenants is `ACTIVE`, with one `warn` logged. Existing login-failure audit and `warn` logging apply. No other behaviour on this page changes.

### Tenant gate at login (Built 2026-11-01, Active Clients slice 2)

| Login case | Call | Bank not ACTIVE (also unknown) | Status cannot be read |
| --- | --- | --- | --- |
| ACTIVE account | `EXTERNAL_TENANT_ACCESS_PORT.check(userId)` | `401/1001`; attempt failed with reason `TENANT_INACTIVE`; no lockout count | `503/1003` |
| REGISTERED account (activation path) | `TENANT_OPERATIONAL_STATUS_PORT.statusesOf([target_tenant_id of its accepted invitation])` | `401/1001`; same failure reason | `503/1003` |

A REGISTERED invitee has no session and only a PENDING assignment, so the access port (which sees only ACTIVE assignments) cannot be used; the invitation's own `target_tenant_id` is read instead. An invitation without a `target_tenant_id` (every existing invitation) skips this call. The same table for every step, and the guard step 3b (Logout exempt), is on 3.5.1.I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]]. Source: docs/decisions/2026-11-01-active-clients.md, "Tenant gate per step". No new Identity code is allocated.

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

## Current browser and activation recovery contract

> **Info**
>
> Web authentication requires trusted Origin/Referer evidence; refusal403/0005. User credential/security coordination uses the shared database gate. ACTIVATION purpose is never accepted by normal Login MFA verify/resend. REGISTERED correct-password Login returns nextStep=VERIFY\_ACTIVATION\_MFA and terminal ACTIVATION\_REQUIRED without session; ACTIVE Login uses VERIFY\_LOGIN\_MFA. Full D3 activation implementation is a dependency, not a shipped claim.

For Verify Login MFA, current credential mustChangePassword is returned and centrally enforced; no role/permission grant in tokens/principal. Browser refresh token is HttpOnly cookie only; mobile transport examples below are future guidance.

# Approved activation recovery contract

After correct password verification, eligible REGISTERED users receive purpose=ACTIVATION, nextStep=VERIFY\_ACTIVATION\_MFA and the activation challenge response; no LOGIN challenge or session/token is issued. ACTIVE-user Login uses nextStep=VERIFY\_LOGIN\_MFA and retains IN\_PROGRESS until Login MFA succeeds. Incorrect password remains enumeration-safe 401/1001.

Add terminal IDENTITY\_LOGIN\_RESULT.ACTIVATION\_REQUIRED for accepted recovery initiation: failure\_reason=NULL, session\_id=NULL; retain credential\_version and client\_device\_id. This is neither LOGIN\_SUCCEEDED nor LOGIN\_FAILED. Bind the activation challenge to accepted invitation context, current credential generation and a new challenge\_group\_id; invalidate older activation groups under the shared security gate. Activation later ends with ACTIVE and loginRequired=true; fresh Login + Login MFA records normal SUCCESS.

* * *

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
class LoginRequestDto {
  identifier: string;

  password: string;

  clientDeviceId: string;

  location?: {
    latitude: number;
    longitude: number;
    accuracyMeters?: number;
    source: 'BROWSER' | 'NATIVE_GPS';
  };
}
```

### Request JSON

```json
{
  "identifier": "director@bank.com",
  "password": "********",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903",
  "location": {
    "latitude": 18.5204,
    "longitude": 73.8567,
    "accuracyMeters": 50,
    "source": "BROWSER"
  }
}
```

### Response DTO

```typescript
interface LoginResponseDto {
  loginStatus: 'IN_PROGRESS';
  mfaRequired: true;
  challengeId: string;
  channel: 'EMAIL';
  destinationMasked: string;
  expiresAt: string;
  resendAvailableAt: string;
  nextStep: 'VERIFY_LOGIN_MFA' | 'VERIFY_ACTIVATION_MFA';
}

interface LoginHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: LoginResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "MFA verification required",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": {
    "loginStatus": "IN_PROGRESS",
    "mfaRequired": true,
    "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
    "channel": "EMAIL",
    "destinationMasked": "d***r@bank.com",
    "expiresAt": "2026-09-26T10:30:00.000Z",
    "resendAvailableAt": "2026-09-26T10:20:30.000Z",
    "nextStep": "VERIFY_LOGIN_MFA"
  }
}
```

### Response JSON / registered-user activation recovery

```json
{
  "httpStatus": 200,
  "message": "MFA verification required",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": {
    "loginStatus": "IN_PROGRESS",
    "mfaRequired": true,
    "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
    "channel": "EMAIL",
    "destinationMasked": "d***r@bank.com",
    "expiresAt": "2026-09-26T10:30:00.000Z",
    "resendAvailableAt": "2026-09-26T10:20:30.000Z",
    "nextStep": "VERIFY_ACTIVATION_MFA"
  }
}
```

The existing MFA response fields are retained; nextStep selects activation. The challenge purpose is ACTIVATION in trusted server state. ACTIVATION\_REQUIRED is the internal login-attempt result, not login success. Neither branch issues tokens or a session.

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

HTTP 401 / 1001

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1001",
  "message": "Authentication failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1002

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1002",
  "message": "Too many login attempts. Please try again later.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1003

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1003",
  "message": "Authentication is temporarily unavailable. Please try again.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Login

* * *

# 2\. Purpose

The Login API starts the Identity authentication flow.

It is responsible for:

```text
Accepting the user's login identifier and password

Applying login-specific rate limiting

Recording the authentication attempt

Resolving the user where one exists

Validating account/security state

Validating credential lockout state

Verifying the password

Creating a LOGIN MFA challenge

Generating the MFA OTP

Submitting the OTP for delivery

Returning the MFA challenge information required
for the next authentication step
```

This API does **not** complete authentication.

Successful password verification results in:

```text
IDENTITY_LOGIN_RESULT = IN_PROGRESS
```

because MFA verification is still required.

The complete authentication sequence is:

```text
Login
    ↓
Password Verified
    ↓
MFA Challenge Created
    ↓
OTP Delivery Initiated
    ↓
Login remains IN_PROGRESS
    ↓
Verify Login MFA
    ↓
MFA Verified
    ↓
Device Resolved / Registered
    ↓
Session Created
    ↓
Access Token Issued
    ↓
Refresh Token Issued
    ↓
Login SUCCESS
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

This API is exposed to:

```text
Web Frontend

Future Native Mobile Applications
```

It does not require an existing authenticated access token.

* * *

# 5\. Primary Consumer

Initial consumer:

```text
React Web Application
```

Future consumers may include:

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
POST /api/v1/identity/login
```

* * *

# 9\. Authentication Requirement

```text
None
```

This is a pre-authentication endpoint.

The caller does not yet possess:

```text
Access Token

Authenticated Session
```

The endpoint is instead protected through:

```text
Request Validation

Credential Verification

Rate Limiting

Account Lockout

Security Policy

Audit

Security Telemetry
```

* * *

# 10\. Authorization Requirement

```text
None
```

Authorization is not evaluated before authentication is established.

The Login API must not query Authorization to determine:

```text
Roles

Permissions

Scopes
```

Authentication determines:

```text
Who are you?
```

Authorization later determines:

```text
What may you do?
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
Not Applicable
```

This endpoint initiates normal:

```text
PASSWORD_MFA
```

authentication.

Step-up MFA applies to an already authenticated user performing a protected operation.

* * *

# 14\. Request Headers

Relevant headers:

```text
Content-Type: application/json

x-correlation-id: <optional client-provided correlation id>
```

If:

```text
x-correlation-id
```

is absent, the platform generates one using the shared correlation infrastructure.

The server also derives contextual information from trusted request/infrastructure metadata such as:

```text
Client IP

User-Agent
```

The client must not submit an authoritative IP address.

* * *

# 15\. Response Headers

At minimum:

```text
x-correlation-id
```

must contain the same correlation identifier represented by:

```text
traceId
```

in the response envelope.

Applicable platform rate-limit headers should also be returned according to the global HTTP/rate-limiting standard.

* * *

# 16\. Request DTO

Recommended:

```typescript
class LoginRequestDto {
  identifier: string;

  password: string;

  clientDeviceId: string;

  location?: {
    latitude: number;
    longitude: number;
    accuracyMeters?: number;
    source: 'BROWSER' | 'NATIVE_GPS';
  };
}
```

Example:

```json
{
  "identifier": "director@bank.com",
  "password": "********",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903",
  "location": {
    "latitude": 18.5204,
    "longitude": 73.8567,
    "accuracyMeters": 50,
    "source": "BROWSER"
  }
}
```

`location` is optional.

* * *

# 17\. `identifier`

Purpose:

```text
User-supplied login identifier
```

Initial implementation:

```text
Email Address
```

The API property remains:

```text
identifier
```

rather than:

```text
email
```

so the authentication contract can support additional approved identifier types in the future.

The identifier is normalized before lookup and security processing.

* * *

# 18\. Identifier Validation

Initial validation:

```text
Required

String

Non-empty

Valid supported email format

Maximum supported email length
```

Malformed input is rejected by the global:

```text
ValidationPipe
```

before authentication processing.

* * *

# 19\. `password`

Purpose:

```text
Primary authentication credential
```

API-boundary validation should be limited to structural checks:

```text
Required

String

Non-empty

Maximum accepted input length
```

Do not apply password complexity rules during login.

Password complexity belongs to:

```text
Password Creation

Password Change

Password Reset
```

* * *

# 20\. `clientDeviceId`

Purpose:

```text
Identify the browser/application installation
participating in authentication
```

It should be:

```text
High-entropy

Opaque

Non-PII
```

It must not be derived from:

```text
Email

User ID

IP Address

MAC Address

Browser Name

Timestamp Alone
```

For Web applications, clearing browser storage may generate a new:

```text
clientDeviceId
```

which is acceptable.

Device recognition is contextual only:

```text
Known Device
    ≠
Authenticated User
```

* * *

# 21\. Optional Location

The client may provide location where:

```text
Permission was granted

The platform has a legitimate security purpose
```

Supported client-provided sources:

```text
BROWSER

NATIVE_GPS
```

Server-derived:

```text
IP_GEO
```

must not be submitted by the client as authoritative location.

Location is:

```text
Security / Risk Context
```

not authentication proof.

* * *

# 22\. Location Validation

If supplied:

```text
latitude:
-90 through 90

longitude:
-180 through 180

accuracyMeters:
>= 0

source:
BROWSER | NATIVE_GPS
```

Failure or refusal to provide location must not by itself prevent authentication.

* * *

# 23\. Server-Observed IP

The server determines client IP through:

```text
Trusted Azure proxy / load-balancer chain

Shared getClientIp()
```

Do not blindly trust arbitrary:

```text
X-Forwarded-For
```

values from untrusted sources.

* * *

# 24\. User-Agent

User-Agent may be normalized using:

```text
parseUserAgent()
```

for:

```text
Security Investigation

Device Recognition

Login Attempt Context

Audit
```

User-Agent is not authentication proof.

* * *

# 25\. Field Validation Summary

| Field | Required | Validation |
| --- | --- | --- |
| `identifier` | Yes | Non-empty supported identifier; initially valid email |
| `password` | Yes | Non-empty string; safe maximum input length |
| `clientDeviceId` | Yes | Non-empty high-entropy opaque identifier |
| `location` | No | Structured object |
| `location.latitude` | If location supplied | `-90` through `90` |
| `location.longitude` | If location supplied | `-180` through `180` |
| `location.accuracyMeters` | No | `>= 0` |
| `location.source` | If location supplied | `BROWSER` or `NATIVE_GPS` |

Unknown properties are rejected because the global ValidationPipe uses:

```text
whitelist = true

forbidNonWhitelisted = true
```

* * *

# 26\. Rate Limiting

Login uses Identity-specific security rate limiting in addition to the platform-wide HTTP throttler.

Relevant controls:

```text
IDENTITY_LOGIN_RATE_LIMIT_PER_IP

IDENTITY_LOGIN_RATE_LIMIT_PER_IDENTIFIER

IDENTITY_LOGIN_RATE_LIMIT_WINDOW_SECONDS
```

Current baseline:

```text
Per IP:
20 requests / 60 seconds

Per Identifier:
10 requests / 60 seconds
```

Rate limiting should occur before expensive work where practical, including:

```text
Argon2id Verification

MFA Challenge Generation

Notification Submission
```

while preserving account-enumeration resistance.

* * *

# 27\. Rate-Limit Keys

Use:

```text
IdentityRateLimitKeyBuilder
```

Conceptually:

```text
login:ip:<normalized-ip>

login:identifier:<identifier-hash>
```

Identifier-based rate limiting must use the protected:

```text
login_identifier_hash
```

rather than plaintext email.

Both global and Identity-specific throttling for this endpoint should expose the same frontend contract:

```text
429
+
1002
```

The frontend does not need to know which limiter rejected the request.

* * *

# 28\. Login Identifier Protection

Normalize the identifier and generate:

```text
login_identifier_hash
```

using:

```text
LoginIdentifierHasher
```

Conceptually:

```text
Normalize Identifier
        ↓
HMAC-SHA-256
        ↓
login_identifier_hash
```

The HMAC key must remain outside SQL through the approved secret-management mechanism.

Do not persist the submitted plaintext identifier in:

```text
login_attempts
```

* * *

# 29\. Processing Flow

```text
Receive Login Request
        ↓
Create / Resolve Request Context
        ↓
Capture Server IP
        ↓
Parse User-Agent
        ↓
Normalize Identifier
        ↓
Generate login_identifier_hash
        ↓
Evaluate IP + Identifier Rate Limits
        ↓
Create Login Attempt
        ↓
result = IN_PROGRESS
        ↓
Publish LOGIN_ATTEMPTED
        ↓
Resolve User
        ↓
No User?
    ├── Yes
    │      ↓
    │   Internal:
    │   UNKNOWN_IDENTIFIER
    │      ↓
    │   Mark Attempt FAILED
    │      ↓
    │   Publish LOGIN_FAILED
    │      ↓
    │   Return Generic Authentication Failure
    │
    └── No
           ↓
       Validate Account State
           ↓
       Validate Credential Lockout
           ↓
       Evaluate Device / Security Policy
           ↓
       Verify Password
           ↓
       Password Invalid?
           ├── Yes
           │      ↓
           │   Internal:
           │   INVALID_CREDENTIALS
           │      ↓
           │   Increment Failed Credential Count
           │      ↓
           │   Evaluate Account Lockout
           │      ↓
           │   Mark Attempt FAILED
           │      ↓
           │   Publish LOGIN_FAILED
           │      ↓
           │   Return Generic Authentication Failure
           │
           └── No
                  ↓
              Create LOGIN MFA Challenge
                  ↓
              Generate Secure OTP
                  ↓
              Store OTP HMAC / Verifier
                  ↓
              Associate Challenge With Login Attempt
                  ↓
              Durably Submit OTP Notification
                  ↓
              Publish MFA_CHALLENGE_CREATED
                  ↓
              Keep Login Attempt IN_PROGRESS
                  ↓
              Return MFA Challenge Response
```

* * *

# 30\. User Resolution

Identity resolves the normalized identifier against the user account.

If no user exists:

```text
user_id = NULL

failure_reason = UNKNOWN_IDENTIFIER
```

inside:

```text
login_attempts
```

The client must never receive:

```text
User does not exist
```

or an equivalent distinction.

* * *

# 31\. Account-State Validation

Potential internal failures include:

```text
ACCOUNT_INACTIVE

ACCOUNT_LOCKED

ACCOUNT_SUSPENDED

ACCOUNT_DEACTIVATED
```

These states remain available internally for:

```text
Security Decisions

Troubleshooting

Login Attempt History

Audit
```

They are not returned directly by the Login API.

* * *

# 32\. Lockout Validation

Use:

```text
AccountLockoutService
```

to evaluate:

```text
failed_login_count

locked_until

maximum failures

lockout duration
```

Current baseline:

```text
IDENTITY_LOGIN_MAX_FAILED_ATTEMPTS = 3

IDENTITY_LOGIN_LOCKOUT_MINUTES = 30
```

Concurrent failed logins must not result in lost counter updates.

* * *

# 33\. Password Verification

Use:

```text
PasswordHasher
```

to verify the supplied password against the current credential hash.

Approved mechanism:

```text
Argon2id
```

The controller must not:

```text
Read password hashes directly

Implement Argon2id logic

Perform raw hash comparison
```

* * *

# 34\. Invalid Password

If verification fails:

```text
login_attempt.result = FAILED

login_attempt.failure_reason = INVALID_CREDENTIALS
```

The failure counter is updated through:

```text
AccountLockoutService
```

The client receives only the generic authentication-failure contract.

A retired credential (Release 1, see the amendment at the top of this page) is handled exactly as an invalid password: the same `INVALID_CREDENTIALS` reason, the same counter update and lockout, and the same generic response.

* * *

# 35\. Account Lockout Triggered by Current Request

Example:

```text
failed_login_count = 4
```

The current incorrect password causes:

```text
failed_login_count = 5
```

and the account becomes locked according to policy.

Internally:

```text
failure_reason = INVALID_CREDENTIALS

Account lockout applied
```

Externally the response remains:

```text
401
1001
Authentication failed
```

Do not change the response to:

```text
Your account has been locked
```

because that would disclose account existence/state.

**Amended 2026-12-01 (IB-10):** the attempt that reaches the threshold, and every attempt while the account is locked, now answers 423 / 1113 with Retry-After and data\[0\].lockedUntil / retryAfterSeconds (see the amendment at the top of this page). The generic 401 / 1001 remains for every other failure.

* * *

# 36\. Password Success Is Not Login Success

Successful password verification means:

```text
Primary Authentication Successful
```

but:

```text
Overall Authentication Incomplete
```

Therefore:

```text
Login remains IN_PROGRESS
```

Do not yet:

```text
Create final authenticated session

Issue access token

Issue refresh token

Publish LOGIN_SUCCEEDED
```

* * *

# 37\. MFA Challenge Creation

After successful password verification:

```text
MfaChallengeService
```

creates:

```text
purpose = LOGIN

channel = EMAIL

status = PENDING
```

Current policy:

```text
OTP Length:
6 digits

OTP Validity:
10 minutes

Resend Cooldown:
30 seconds

Maximum Attempts:
5

Maximum Resends:
5

Single Use:
Yes
```

* * *

# 38\. OTP Security

OTP generation must use:

```text
OtpGenerator
```

with a cryptographically secure random source.

Never persist:

```text
Plaintext OTP
```

Persist only the approved keyed verifier/HMAC.

Conceptually:

```text
HMAC(
    server_secret,
    challenge_id + OTP
)
```

The HMAC secret remains outside SQL.

* * *

# 39\. MFA Destination

The actual destination may be used internally for delivery.

The API returns only:

```text
destinationMasked
```

Example:

```text
d***r@bank.com
```

Do not expose the full email merely to show where the OTP was sent.

* * *

# 40\. OTP Notification

Identity requests delivery through:

```text
NotificationService
```

rather than directly calling the email provider.

Identity owns:

```text
MFA Purpose

OTP Generation

Challenge Lifecycle

OTP Verification
```

Notifications owns:

```text
Template

Delivery Processing

Provider Interaction
```

* * *

# 41\. OTP Delivery Semantics

Login initiation succeeds when:

```text
MFA challenge is durably created

AND

OTP notification is durably accepted for processing
```

The Login API does not need to wait for:

```text
Final Azure ACS delivery confirmation
```

because notification delivery is asynchronous.

If the platform cannot durably initiate required OTP delivery, authentication initiation fails safely.

* * *

# 42\. Entities Used

Primary entities:

```text
users

user_credentials

login_attempts

mfa_challenges
```

Contextual:

```text
user_devices
```

where an existing device installation can be resolved.

Not created by this API:

```text
user_sessions

refresh_tokens
```

* * *

# 43\. Entity Responsibilities

```text
users
    → Account identity and lifecycle state

user_credentials
    → Password and lockout state

login_attempts
    → Overall authentication attempt

mfa_challenges
    → OTP / MFA lifecycle

user_devices
    → Existing recognized installation context
```

* * *

# 44\. Configuration Used

Relevant configuration includes:

```text
IDENTITY_MFA_ENABLED

IDENTITY_MFA_DEFAULT_CHANNEL

IDENTITY_MFA_OTP_LENGTH

IDENTITY_MFA_OTP_EXPIRY_SECONDS

IDENTITY_MFA_RESEND_COOLDOWN_SECONDS

IDENTITY_MFA_MAX_ATTEMPTS

IDENTITY_MFA_MAX_RESENDS

IDENTITY_MFA_INVALIDATE_PREVIOUS_ON_RESEND

IDENTITY_LOGIN_MAX_FAILED_ATTEMPTS

IDENTITY_LOGIN_LOCKOUT_MINUTES

IDENTITY_LOGIN_FAILURE_WINDOW_MINUTES

IDENTITY_LOGIN_RATE_LIMIT_PER_IP

IDENTITY_LOGIN_RATE_LIMIT_PER_IDENTIFIER

IDENTITY_LOGIN_RATE_LIMIT_WINDOW_SECONDS

IDENTITY_LOGIN_IDENTIFIER_HMAC_ALGORITHM

IDENTITY_LOGIN_IDENTIFIER_HMAC_KEY_VERSION
```

* * *

# 45\. Utilities / Services Used

```text
AuthenticationService

PasswordHasher

MfaChallengeService

OtpGenerator

LoginAttemptTracker

AccountLockoutService

LoginIdentifierHasher

IdentityRateLimitKeyBuilder

AuthenticationContextBuilder

IdentityAuditPublisher

NotificationService

DeviceResolver

normalizeEmail()

hmacSha256()

getClientIp()

parseUserAgent()

getUtcNow()

getRequestCorrelationId()
```

* * *

# 46\. Transaction Boundary

Identity SQL should preserve consistency between:

```text
login_attempt

mfa_challenge

login_attempt.mfa_challenge_id
```

Conceptually:

```text
Begin Identity Transaction

Create / Update login_attempt

Create mfa_challenge

Associate challenge with login attempt

Commit Identity Transaction
```

External provider/network delivery must not participate in the SQL transaction.

Notification submission should be:

```text
Durable
```

according to the Notification architecture.

* * *

# 47\. Failed-Credential Transaction

For invalid credentials:

```text
login_attempt FAILED

+

failure_reason

+

failed_login_count increment

+

lockout state where threshold reached
```

must be persisted consistently.

Concurrent failures must not cause:

```text
Lost failed_login_count increments
```

* * *

# 48\. Success HTTP Status

```text
200 OK
```

The endpoint has successfully completed its responsibility:

```text
Primary credential accepted

MFA continuation established
```

It is not:

```text
202 Accepted
```

because the Login request itself has completed successfully.

* * *

# 49\. Success Message

```text
MFA verification required
```

Recommended:

```typescript
@SuccessMessage('MFA verification required')
```

Do not return:

```text
Login successful
```

because authentication is incomplete.

* * *

# 50\. Success Response DTO

Recommended:

```typescript
class LoginResponseDto {
  loginStatus: 'IN_PROGRESS';

  mfaRequired: true;

  challengeId: string;

  channel: 'EMAIL';

  destinationMasked: string;

  expiresAt: string;

  resendAvailableAt: string;
}
```

* * *

# 51\. Controller Return Value

The controller/application service returns:

```json
{
  "loginStatus": "IN_PROGRESS",
  "mfaRequired": true,
  "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
  "channel": "EMAIL",
  "destinationMasked": "d***r@bank.com",
  "expiresAt": "2026-09-26T10:30:00.000Z",
  "resendAvailableAt": "2026-09-26T10:20:30.000Z"
}
```

* * *

# 52\. HTTP Success Response

The global:

```text
SuccessResponseInterceptor
```

produces:

```json
{
  "httpStatus": 200,
  "message": "MFA verification required",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": {
    "loginStatus": "IN_PROGRESS",
    "mfaRequired": true,
    "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
    "channel": "EMAIL",
    "destinationMasked": "d***r@bank.com",
    "expiresAt": "2026-09-26T10:30:00.000Z",
    "resendAvailableAt": "2026-09-26T10:20:30.000Z"
  }
}
```

* * *

# 53\. Token / Cookie Behavior

This endpoint creates:

```text
No Access Token

No Refresh Token

No Authenticated Session

No Refresh-Token Cookie
```

Tokens are issued only after successful Login MFA verification.

The already-approved transport policy applies when token issuance occurs:

```text
WEB

Access Token
    → Response Body
    → Application Memory

Refresh Token
    → Secure HttpOnly SameSite Cookie
```

Future native mobile clients:

```text
Access Token
    → Response Body

Refresh Token
    → Response Body
    → OS-backed Secure Storage
```

Token transport is determined by trusted registered-client/application context, not an arbitrary caller-provided client-type flag.

* * *

# 54\. Public Error Disclosure Principle

The Login API must not expose detailed internal authentication failure reasons.

Internally the platform may distinguish:

```text
UNKNOWN_IDENTIFIER

INVALID_CREDENTIALS

ACCOUNT_INACTIVE

ACCOUNT_LOCKED

ACCOUNT_SUSPENDED

ACCOUNT_DEACTIVATED

DEVICE_BLOCKED

SECURITY_POLICY_BLOCKED
```

Externally these conditions intentionally collapse into:

```text
HTTP 401

appCode = 1001

message = Authentication failed
```

This prevents disclosure of:

```text
Whether an account exists

Whether the password was correct

Whether the account is locked

Whether the account is inactive

Whether the account is suspended

Whether the account is deactivated

Whether a security/device policy rejected the attempt
```

* * *

# 55\. Public vs Internal Authentication Failure Mapping

The Login API intentionally separates:

```text
Internal Authentication Failure Reason
```

from:

```text
Public API Error Contract
```

Multiple internal authentication failures map to the same public:

```text
HTTP Status
+
appCode
+
message
```

| Scenario | Internal Failure Reason | Public HTTP Status | Public `appCode` | Public Message |
| --- | --- | --- | --- | --- |
| Unknown identifier | `UNKNOWN_IDENTIFIER` | `401` | `1001` | `Authentication failed` |
| Incorrect password | `INVALID_CREDENTIALS` | `401` | `1001` | `Authentication failed` |
| Account inactive | `ACCOUNT_INACTIVE` | `401` | `1001` | `Authentication failed` |
| Account locked | `ACCOUNT_LOCKED` | `401` | `1001` | `Authentication failed` |
| Account suspended | `ACCOUNT_SUSPENDED` | `401` | `1001` | `Authentication failed` |
| Account deactivated | `ACCOUNT_DEACTIVATED` | `401` | `1001` | `Authentication failed` |
| Device blocked | `DEVICE_BLOCKED` | `401` | `1001` | `Authentication failed` |
| Security policy blocked | `SECURITY_POLICY_BLOCKED` | `401` | `1001` | `Authentication failed` |
| Login rate limit exceeded | `RATE_LIMITED` | `429` | `1002` | `Too many login attempts. Please try again later.` |
| Authentication/MFA initiation temporarily unavailable | Internal operational reason | `503` | `1003` | `Authentication is temporarily unavailable. Please try again.` |

Detailed internal reasons may be retained in:

```text
login_attempts.failure_reason

Audit Events

Security Telemetry

Operational Logs
```

but must not be returned through:

```text
appCode

message

data

response headers
```

for sensitive authentication failures.

The:

```text
traceId
```

provides the correlation mechanism between frontend-visible errors and internal diagnostics.

Example:

```text
Frontend
--------
HTTP 401
appCode = 1001
traceId = abc-123

        ↓

Internal Investigation
----------------------
traceId = abc-123
failure_reason = UNKNOWN_IDENTIFIER
```

* * *

# 56\. Why HTTP Status Is Also Generic

Returning:

```text
401 for invalid password
```

but:

```text
403 for account locked
```

would still expose account state even if both returned:

```text
Authentication failed
```

Therefore this pre-authentication endpoint intentionally collapses sensitive account/security-state failures into:

```text
401 / 1001
```

The normal:

```text
401 vs 403
```

semantic distinction continues to apply once an authenticated identity has been established.

* * *

# 57\. Public Application Error Codes

Login-specific frontend codes:

| App Code | HTTP | Meaning |
| --- | --- | --- |
| `1001` | `401` | Authentication could not be established |
| `1002` | `429` | Login request was rate limited |
| `1003` | `503` | Authentication/MFA initiation is temporarily unavailable |
| `1113` | `423` | Account temporarily locked: returned only once the lock is active, with Retry-After and data\[0\].lockedUntil / retryAfterSeconds (IB-10, 2026-12-01) |

These should be registered in:

```text
docs/blueprint/error-codes.md
```

when implemented.

* * *

# 58\. Complete Frontend-Visible Error Contract

The following table defines the negative/error responses that may be exposed by:

```text
POST /api/v1/identity/login
```

| Scenario | HTTP Status | `appCode` | Public Message | `data` |
| --- | --- | --- | --- | --- |
| Authentication failed | `401` | `1001` | `Authentication failed` | `[]` |
| Login rate limit exceeded | `429` | `1002` | `Too many login attempts. Please try again later.` | `[]` |
| Authentication/MFA initiation temporarily unavailable | `503` | `1003` | `Authentication is temporarily unavailable. Please try again.` | `[]` |
| DTO/request validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Request payload too large | `413` | `0003` | Platform-standard payload-too-large message | `[]` |
| Unexpected/unclassified system failure | `500` | `0000` | Platform-standard generic error message | `[]` |

Sensitive authentication conditions must not introduce additional frontend-visible application codes.

They all map to:

```text
401
+
1001
+
Authentication failed
```

The frontend must treat:

```text
1001
```

as:

```text
Authentication could not be established
```

and must not attempt to infer the underlying reason.

* * *

# 59\. `1001` — Authentication Failed

Response:

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1001",
  "message": "Authentication failed",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": []
}
```

Potential internal reasons:

```text
UNKNOWN_IDENTIFIER

INVALID_CREDENTIALS

ACCOUNT_INACTIVE

ACCOUNT_LOCKED

ACCOUNT_SUSPENDED

ACCOUNT_DEACTIVATED

DEVICE_BLOCKED

SECURITY_POLICY_BLOCKED
```

None of those internal reasons may appear in the response.

* * *

# 60\. `1002` — Login Rate Limited

Response:

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1002",
  "message": "Too many login attempts. Please try again later.",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": []
}
```

Internal:

```text
RATE_LIMITED
```

The response must not disclose whether limiting occurred because of:

```text
IP

Identifier

Device

Global HTTP Throttler

Identity Login Throttler
```

* * *

# 61\. `1003` — Authentication Temporarily Unavailable

Use when an expected temporary dependency failure prevents safe MFA initiation.

Examples:

```text
MFA challenge cannot be persisted

Required OTP cryptographic secret is temporarily unavailable

Notification cannot be durably submitted

Required Identity persistence dependency is unavailable
```

Response:

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1003",
  "message": "Authentication is temporarily unavailable. Please try again.",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": []
}
```

Do not expose:

```text
Azure ACS Error

Service Bus Error

SQL Error

Key Vault Error

Notification Database Error
```

* * *

# 62\. Validation Error

Validation failures use the global:

```text
appCode = 0001
```

Example:

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": [
    "identifier must be an email",
    "password must not be empty",
    "clientDeviceId must not be empty"
  ]
}
```

Examples include:

```text
Missing Identifier

Malformed Identifier

Missing Password

Empty Password

Password Input Too Large

Missing Client Device ID

Invalid Location Coordinates

Unsupported Location Source

Unknown Request Property
```

* * *

# 63\. Request Payload Too Large

Use the platform-standard:

```text
HTTP 413

appCode = 0003
```

The Login module does not define another Identity-specific code for this condition.

* * *

# 64\. Malformed JSON

Malformed JSON is a:

```text
Platform HTTP / Parsing Failure
```

rather than an Identity business error.

Example:

```json
{
  "identifier": "user@bank.com",
  "password":
}
```

It must be normalized by the global exception/error infrastructure.

Do not create an Identity-specific `1xxx` application code for malformed JSON.

* * *

# 65\. Unsupported Content Type

Requests using an unsupported content type are handled through the platform-wide HTTP contract.

Example:

```text
Content-Type: text/plain
```

instead of:

```text
application/json
```

Where the baseline returns:

```text
415 Unsupported Media Type
```

that response should use the corresponding global/system application code.

Do not introduce an Identity-specific code.

* * *

# 66\. Unexpected System Error

Unexpected/unclassified failures use the platform-standard generic system error:

```text
HTTP 500

appCode = 0000
```

The response must never expose:

```text
Stack Trace

Database Details

Credential State

Password Hash

Encryption/HMAC Key Details

Provider Error

Internal Failure Reason
```

* * *

# 67\. Failure Reasons Not Owned by Login

The following failure reasons normally belong to:

```text
POST /api/v1/identity/mfa/verify
```

rather than Login:

```text
MFA_FAILED

MFA_EXPIRED

MFA_MAX_ATTEMPTS_EXCEEDED

AUTHENTICATION_TIMEOUT
```

Do not document unreachable MFA-verification failures against Login merely because those constants exist in Identity.

* * *

# 68\. Internal Failure Reason Storage

Detailed internal reasons remain available through:

```text
login_attempts.failure_reason

Audit Context

Security Telemetry

Operational Logs
```

They exist for:

```text
Security Analysis

Brute-Force Detection

Troubleshooting

Compliance

Lockout Policy
```

They are not frontend localization keys.

* * *

# 69\. Frontend Localization Rule

Frontend behavior/localization should use:

```text
appCode
```

rather than parsing:

```text
message
```

Conceptually:

```text
1001
    → AUTHENTICATION_FAILED

1002
    → LOGIN_RATE_LIMITED

1003
    → AUTHENTICATION_TEMPORARILY_UNAVAILABLE
```

The server message remains:

```text
Human-readable fallback
```

* * *

# 70\. Do Not Create Public Error Codes for Internal Login Reasons

Do not create separate public application codes such as:

```text
UNKNOWN_USER

INVALID_PASSWORD

ACCOUNT_LOCKED

ACCOUNT_SUSPENDED

ACCOUNT_DEACTIVATED
```

for this endpoint.

If additional diagnostic granularity is required, extend:

```text
IDENTITY_LOGIN_FAILURE_REASON
```

or the appropriate internal telemetry.

Use:

```text
traceId
+
login_attempts.failure_reason
+
Audit / Telemetry
```

for investigation.

Do not increase public authentication disclosure merely to simplify debugging.

* * *

# 71\. Login Attempt Tracking

Every substantive processed login attempt should be represented in:

```text
login_attempts
```

including:

```text
Eventually Successful Authentication

Failed Authentication

Unknown-Identifier Attempts

Known-User Invalid-Password Attempts
```

Login initially creates:

```text
result = IN_PROGRESS
```

and either:

```text
FAILED
```

within this API

or remains:

```text
IN_PROGRESS
```

for MFA continuation.

* * *

# 72\. Failed Login Attempt

Terminal failure within this endpoint:

```text
result = FAILED

failure_reason = <internal reason>

completed_at = current UTC
```

* * *

# 73\. Successful Login Initiation

After primary authentication succeeds:

```text
result = IN_PROGRESS

failure_reason = NULL

mfa_challenge_id = <challenge>

session_id = NULL

completed_at = NULL
```

The attempt remains open for:

```text
Verify Login MFA
```

* * *

# 74\. Failed Login Counter

Invalid credential attempts increment:

```text
user_credentials.failed_login_count
```

through:

```text
AccountLockoutService
```

Do not reset the counter after password verification alone.

Reset it only after:

```text
Password
+
MFA
```

authentication succeeds completely.

* * *

# 75\. Unknown-Identifier Handling

Unknown identifier:

```text
user_id = NULL

login_identifier_hash = <HMAC>

result = FAILED

failure_reason = UNKNOWN_IDENTIFIER
```

Do not:

```text
Create Fake User

Return User Not Found

Store Submitted Password

Store Raw Identifier in login_attempts
```

* * *

# 76\. Account Enumeration Protection

The client must not reliably distinguish:

```text
Unknown Account

Wrong Password

Inactive Account

Locked Account

Suspended Account

Deactivated Account

Blocked Device

Security Policy Rejection
```

through differences in:

```text
HTTP Status

appCode

message

response data

response headers
```

* * *

# 77\. Timing Hardening

Unknown-user and known-user invalid-credential paths should avoid materially distinguishable response timing where practical.

A dummy password-verification path may be used for unknown identifiers so an attacker cannot easily distinguish:

```text
No User
```

from:

```text
Argon2id Password Verification
```

through timing.

Use an approved static/dummy credential hash.

Do not generate a new dummy Argon2 hash for every request.

* * *

# 78\. Audit Events

Login may emit:

```text
LOGIN_ATTEMPTED

LOGIN_FAILED

MFA_CHALLENGE_CREATED
```

from:

```text
IDENTITY_AUDIT_EVENT_TYPE
```

Do not emit:

```text
LOGIN_SUCCEEDED

SESSION_CREATED
```

from this endpoint.

Those occur only after successful Login MFA verification.

* * *

# 79\. `LOGIN_ATTEMPTED`

Audit context may include:

```text
login_attempt_id

user_id where known

identifier correlation hash where permitted

device context

IP/network context

location context

correlation_id

timestamp
```

Never include:

```text
Password

Password Hash
```

* * *

# 80\. `LOGIN_FAILED`

Publish when Login reaches a terminal authentication failure.

Audit may retain detailed internal reasons such as:

```text
UNKNOWN_IDENTIFIER

INVALID_CREDENTIALS

ACCOUNT_LOCKED
```

because Audit is protected internal security history.

The external response remains generic.

A login with a retired credential is recorded as `INVALID_CREDENTIALS`. There is no retired-password event or reason.

* * *

# 81\. `MFA_CHALLENGE_CREATED`

Publish after the LOGIN MFA challenge has been successfully established.

Context may include:

```text
user_id

login_attempt_id

mfa_challenge_id

channel = EMAIL

purpose = LOGIN

correlation_id

expires_at
```

Never include:

```text
OTP

OTP HMAC

Authentication Secret
```

* * *

# 82\. Security Considerations

The Login API must:

```text
Never log password

Never return password

Never persist plaintext password

Never expose password hash

Never expose OTP

Never expose OTP verifier

Never expose sensitive internal failure reasons

Never expose raw provider errors

Never trust frontend IP

Never treat device ID as authentication

Never treat location as authentication

Rate-limit before expensive operations

Use generic public authentication failures

Record security-relevant failures internally

Use keyed HMAC for identifier correlation

Use approved password verification

Require MFA before session creation
```

* * *

# 83\. Logging Requirements

Request logging must redact:

```text
password
```

from:

```text
Structured Logs

Application Insights

OpenTelemetry

Exception Context

HTTP Request Logs
```

Prefer not to log:

```text
identifier
```

in plaintext.

Use:

```text
login_identifier_hash

user_id where known

traceId / correlation_id
```

for operational correlation.

* * *

# 84\. Idempotency

The Login endpoint is:

```text
Not Idempotent
```

Repeated Login requests may represent distinct authentication attempts.

Each attempt may receive a new:

```text
login_attempt_id
```

and potentially a new MFA challenge according to MFA challenge policy.

Clients should not blindly retry Login after ambiguous network failures.

* * *

# 85\. Duplicate / Concurrent Login Initiation

Identity must prevent uncontrolled concurrent LOGIN MFA challenges for the same relevant authentication context.

```text
MfaChallengeService
```

determines whether an existing pending challenge is:

```text
Reused

Invalidated

Superseded
```

according to the approved MFA policy.

The controller must not implement this policy itself.

* * *

# 86\. Concurrency — Failed Login Counter

Parallel password failures must not result in:

```text
Lost failed_login_count increments
```

Example:

```text
Current Count = 4

Failure A
+
Failure B
```

must not incorrectly finish at:

```text
5
```

because one update overwrote the other.

Concurrency-safe persistence is required.

* * *

# 87\. Concurrency — Account Lockout

When the configured threshold is reached:

```text
AccountLockoutService
```

applies lockout deterministically.

Subsequent concurrent attempts must observe the appropriate security state.

* * *

# 88\. Device Handling

`clientDeviceId` may be used to resolve existing device/security context.

A new device record should normally be formally associated with the user only after complete successful authentication.

This prevents unauthenticated callers from freely creating:

```text
user_devices
```

records.

* * *

# 89\. Notification Failure Handling

OTP delivery is asynchronous.

Distinguish:

```text
Notification Durably Accepted
```

from:

```text
Provider Delivery Confirmed
```

Only durable acceptance is required before returning successful MFA initiation.

If durable notification submission fails:

```text
503 / 1003
```

is returned.

Provider-specific details must remain internal.

* * *

# 90\. Swagger / OpenAPI

Recommended documentation:

```text
@ApiTags('Identity')

@ApiOperation(...)

@ApiBody({
  type: LoginRequestDto
})

@ApiSuccessResponse(...)
```

Swagger must document the actual HTTP success envelope:

```text
httpStatus

message

traceId

data: LoginResponseDto
```

not only:

```text
LoginResponseDto
```

because:

```text
SuccessResponseInterceptor
```

wraps the controller return value.

* * *

# 91\. Swagger Failure Documentation

Document reachable failures:

```text
400 Validation Error

401 Authentication Failed

413 Payload Too Large

429 Login Rate Limited

500 Generic System Failure

503 Authentication Temporarily Unavailable
```

Where supported globally:

```text
415 Unsupported Media Type
```

should also be documented through the platform HTTP contract.

Do not document:

```text
Invalid OTP

Expired OTP

Maximum OTP Attempts

Authentication Timeout
```

against Login.

Those belong to MFA verification.

* * *

# 92\. Example Request

```http
POST /api/v1/identity/login
Content-Type: application/json
x-correlation-id: c8d7a75d-6dc9-41ae-b639-f94fa401640a
```

```json
{
  "identifier": "director@bank.com",
  "password": "********",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

* * *

# 93\. Example Successful Response

```json
{
  "httpStatus": 200,
  "message": "MFA verification required",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": {
    "loginStatus": "IN_PROGRESS",
    "mfaRequired": true,
    "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
    "channel": "EMAIL",
    "destinationMasked": "d***r@bank.com",
    "expiresAt": "2026-09-26T10:30:00.000Z",
    "resendAvailableAt": "2026-09-26T10:20:30.000Z"
  }
}
```

* * *

# 94\. Example Authentication Failure

The same response is used for all sensitive authentication failures mapped to `1001`.

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1001",
  "message": "Authentication failed",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": []
}
```

* * *

# 95\. Example Rate-Limit Failure

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1002",
  "message": "Too many login attempts. Please try again later.",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": []
}
```

* * *

# 96\. Example Authentication-Service Failure

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1003",
  "message": "Authentication is temporarily unavailable. Please try again.",
  "traceId": "c8d7a75d-6dc9-41ae-b639-f94fa401640a",
  "data": []
}
```

* * *

# 97\. Developer Guidelines

## Keep Controller Thin

The controller should:

```text
Accept LoginRequestDto

Invoke AuthenticationService

Return LoginResponseDto
```

It must not:

```text
Verify Password Directly

Update Failed Login Counter Directly

Generate OTP Directly

Create MFA Rows Directly

Call Email Provider Directly

Write Cosmos Audit Events Directly
```

* * *

## Preserve Generic Public Authentication Failure

Never return:

```text
User does not exist

Incorrect password

Account locked

Account suspended

Account inactive

Account deactivated

Device blocked
```

from this endpoint.

Externally:

```text
401
1001
Authentication failed
```

* * *

## Preserve Detailed Internal Diagnostics

Generic external errors do not mean losing diagnostic information.

Internally retain:

```text
UNKNOWN_IDENTIFIER

INVALID_CREDENTIALS

ACCOUNT_LOCKED

ACCOUNT_SUSPENDED

ACCOUNT_DEACTIVATED

etc.
```

Use:

```text
traceId
```

to correlate the public failure with internal diagnostics.

* * *

## Do Not Create Public Codes for Internal Login Reasons

Do not introduce separate frontend codes merely for easier debugging.

Use:

```text
traceId

login_attempts.failure_reason

Audit

Security Telemetry
```

instead.

* * *

## Do Not Create Session Before MFA

Correct:

```text
Password
    ↓
MFA
    ↓
Session
```

Incorrect:

```text
Password
    ↓
Session
    ↓
MFA
```

* * *

## Do Not Issue Tokens From Login

The Login endpoint must not return:

```text
accessToken

refreshToken
```

under the normal:

```text
PASSWORD_MFA
```

flow.

* * *

## Do Not Reset Failed Login Counter Yet

Password verification alone does not reset:

```text
failed_login_count
```

Reset it only after complete:

```text
Password + MFA
```

authentication succeeds.

* * *

## Preserve Correlation

Maintain correlation across:

```text
Login Attempt

MFA Challenge

Notification

MFA Verification

Session Creation

Token Issuance

Audit Events
```

where the authentication flow continues.

* * *

# 98\. API Summary

```text
API:
Login

HTTP:
POST /api/v1/identity/login

Exposure:
PUBLIC

Authentication:
None

Authorization:
None

Purpose:
Validate primary credential and initiate Login MFA

Success:
200 OK

Success Message:
MFA verification required

Authentication Complete:
No

Session Created:
No

Access Token Issued:
No

Refresh Token Issued:
No

MFA Challenge Created:
Yes

Login Attempt:
IN_PROGRESS after successful primary authentication

Primary Public Failure:
401 / 1001 / Authentication failed

Rate Limit:
429 / 1002

Temporary Authentication Availability Failure:
503 / 1003

Validation:
400 / 0001

Payload Too Large:
413 / 0003

Unexpected System Failure:
500 / 0000

Account Enumeration Protection:
Required

Detailed Internal Failure Reasons Exposed:
Never

Password Logged:
Never

Plain Login Identifier Stored In login_attempts:
No

Identifier Correlation:
HMAC

Audit Events:
LOGIN_ATTEMPTED
LOGIN_FAILED
MFA_CHALLENGE_CREATED
```

* * *

# 99\. Final Principle

The Login API follows:

```text
Receive Authentication Attempt
        ↓
Protect Identifier
        ↓
Rate Limit
        ↓
Validate Account Security
        ↓
Verify Password
        ↓
Create MFA Challenge
        ↓
Durably Initiate OTP Delivery
        ↓
Return MFA Continuation
```

The API must preserve two separate views of authentication failure:

```text
External View
-------------
Safe
Generic
Actionable
Non-enumerating

            vs

Internal View
-------------
Detailed
Security-oriented
Auditable
Traceable
```

Therefore:

```text
UNKNOWN_IDENTIFIER
INVALID_CREDENTIALS
ACCOUNT_LOCKED
ACCOUNT_SUSPENDED
ACCOUNT_DEACTIVATED
...
```

may remain distinct internally while intentionally mapping to:

```text
401
+
1001
+
Authentication failed
```

externally.

Detailed debugging is performed through:

```text
traceId
+
login_attempts.failure_reason
+
Audit
+
Security Telemetry
```

rather than by exposing sensitive authentication state to an unauthenticated caller.

## REGISTERED recovery source eligibility

After valid credential verification, a REGISTERED user may start activation recovery only when the owning Identity workflow resolves an accepted invitation and usable source-bound activation context. Missing, inconsistent or ineligible accepted-invitation provenance returns generic 401/1001, Authentication failed; do not reveal onboarding status or create a login session. Infrastructure failure remains a typed temporary Login dependency error, not 1001. Eligible recovery returns nextStep=VERIFY\_ACTIVATION\_MFA and preserves approved activation-family bounds.

## Frontend challenge-field compatibility

Login challenge contracts use destinationMasked / expiresAt; activation contracts use maskedDestination / expiresInSeconds. Retain each published DTO and map them in the frontend API adapter. No duplicate alias fields or undocumented renaming. Use server-derived remaining durations for activation countdowns.
