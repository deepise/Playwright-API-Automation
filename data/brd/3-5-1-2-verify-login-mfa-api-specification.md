---
pageId: "90013721"
title: "3.5.1.2. Verify Login MFA API Specification"
spaceKey: "MIDAS"
version: 13
lastModified: "2026-11-01T08:41:09.498Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/90013721/3.5.1.2.+Verify+Login+MFA+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.2. Verify Login MFA API Specification

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

notebea8c3182cd4panel\_c1

**Amendment 2026-11-01 (Built in Active Clients slice 2, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, ADR-0065); built in slice 2 ("Build log: slice 2" in the record). Evidence: local validation only. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Thumb rule at login MFA.** Verify Login MFA evaluates the tenant access gate (`EXTERNAL_TENANT_ACCESS_PORT.check(userId)`, 3.5.2.I4 [[3.5.2.I4. External Tenant Access Contract Specification]]) inside `LoginFlowEligibility` before a session is created. When the bank is not `ACTIVE` (also unknown) the challenge is invalidated and the caller sees `401/1007` (challenge unusable, as every post-code refusal on this page); the internal failure reason is `TENANT_INACTIVE`, never counted toward lockout. Resend Login MFA is not gated.

- **Fail closed.** If the membership or status cannot be read the step answers `503/1010`; never an allow and never a misleading `1007`. Source: docs/decisions/2026-11-01-active-clients.md, "Tenant gate per step"; the full table is on 3.5.1.I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]]. No new Identity code is allocated.

- **One bank per user (PO ruling 2026-11-01, A29).** A user belongs to exactly one bank and no user mixes an internal role with a bank role: a user with no `ACTIVE` tenant-scoped `EXTERNAL` assignment is an internal user and is not gated; a user with one is gated by that tenant's status. Defensive default only, not a product feature: with assignments in several tenants (a data fault) the step is allowed only when every one of those tenants is `ACTIVE`, with one `warn` logged. No other behaviour on this page changes.

**Amendment 2026-11-01 (Built in Active Clients slice 2, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, ADR-0065); built in slice 2 ("Build log: slice 2" in the record). Evidence: local validation only. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Thumb rule at login MFA.** Verify Login MFA evaluates the tenant access gate (`EXTERNAL_TENANT_ACCESS_PORT.check(userId)`, [3.5.2.I4](/wiki/spaces/IB/pages/138477599/3.5.2.I4.+External+Tenant+Access+Contract+Specification)) inside `LoginFlowEligibility` before a session is created. When the bank is not `ACTIVE` (also unknown) the challenge is invalidated and the caller sees `401/1007` (challenge unusable, as every post-code refusal on this page); the internal failure reason is `TENANT_INACTIVE`, never counted toward lockout. Resend Login MFA is not gated.

- **Fail closed.** If the membership or status cannot be read the step answers `503/1010`; never an allow and never a misleading `1007`. Source: docs/decisions/2026-11-01-active-clients.md, "Tenant gate per step"; the full table is on [3.5.1.I1](/wiki/spaces/IB/pages/105873428/3.5.1.I1.+Validate+Authenticated+Session+Contract+Specification). No new Identity code is allocated.

- **One bank per user (PO ruling 2026-11-01, A29).** A user belongs to exactly one bank and no user mixes an internal role with a bank role: a user with no `ACTIVE` tenant-scoped `EXTERNAL` assignment is an internal user and is not gated; a user with one is gated by that tenant's status. Defensive default only, not a product feature: with assignments in several tenants (a data fault) the step is allowed only when every one of those tenants is `ACTIVE`, with one `warn` logged. No other behaviour on this page changes.

## Current browser and activation recovery contract

> **Info**
>
> Web authentication requires trusted Origin/Referer evidence; refusal403/0005. User credential/security coordination uses the shared database gate. ACTIVATION purpose is never accepted by normal Login MFA verify/resend. REGISTERED correct-password Login returns nextStep=VERIFY\_ACTIVATION\_MFA and terminal ACTIVATION\_REQUIRED without session; ACTIVE Login uses VERIFY\_LOGIN\_MFA. Full D3 activation implementation is a dependency, not a shipped claim.

For Verify Login MFA, current credential mustChangePassword is returned and centrally enforced; no role/permission grant in tokens/principal. Browser refresh token is HttpOnly cookie only; mobile transport examples below are future guidance.

# Approved Verify Login MFA implementation contract

Keep 1008 reserved and never returned. OTP/flow expiry returns 401/1005. Purpose mismatch, credential-generation change, inactive/locked account, revoked device or different installation returns 401/1007 without spending an OTP attempt for a mismatched context. Route limit is 429/1009; five incorrect attempts remain independently enforced.

Web only: access token in JSON, refresh token only in HttpOnly cookie; Secure in deployed environments, SameSite=Lax. Sign before SQL commit. Correct-OTP dependency failure returns 503/1010 and rolls back verification, session/token creation and durable obligations. Concurrent correct requests yield one success; parallel wrong attempts each commit accounting.

Return mustChangePassword in the successful response; centrally restrict current must\_change\_password state with 403/1043. Minimal /me, Change Password and Logout Current Session are the only allowed operations; no Super Admin bypass. Require signing/verification keys, issuer and audience at startup, including Local.

Publish canonical MFA\_FAILED only for terminal MFA failure; ordinary invalid-code attempts remain retryable and operationally tracked. Persist a durable new-device obligation in the login transaction and dispatch after commit using SECURITY\_ALERT with alertType=NEW\_DEVICE\_LOGIN, mandatory EMAIL and IN\_APP. Catalogue/template refusals remain actionable failures with retries/dead-letter reporting, never log-only success.

Global invalid authentication is 401/1020; authentication-validation dependency failure is 503/1073. CSRF refusal uses 403/0005; 0004 is historical/reserved. Use trusted Origin, trusted Referer fallback, otherwise reject protected web authentication requests; Fetch Metadata is supplementary. Explicit Local origin: http://localhost:5173.

* * *

|  |
| --- |

1

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
class VerifyLoginMfaRequestDto {
  challengeId: string;

  otp: string;

  clientDeviceId: string;
}
```

### Request JSON

```json
{
  "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
  "otp": "123456",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

### Response DTO

```typescript
interface VerifyLoginMfaResponseDto {
  authenticationStatus: 'SUCCESS';
  accessToken: string;
  tokenType: string;
  accessTokenExpiresAt: string;
  sessionId: string;
  sessionIdleExpiresAt: string | null;
  sessionAbsoluteExpiresAt: string;
  mustChangePassword: boolean;
}

interface VerifyLoginMfaHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: VerifyLoginMfaResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Authentication successful",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": {
    "authenticationStatus": "SUCCESS",
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "accessTokenExpiresAt": "2026-09-26T13:30:00.000Z",
    "sessionId": "77a018b5-769c-48b7-96e9-051e96f6cf40",
    "sessionIdleExpiresAt": "2026-09-26T13:50:00.000Z",
    "sessionAbsoluteExpiresAt": "2026-09-27T13:20:00.000Z",
    "mustChangePassword": false
  }
}
```

### Response JSON / mandatory password change

```json
{
  "httpStatus": 200,
  "message": "Authentication successful",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": {
    "authenticationStatus": "SUCCESS",
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "accessTokenExpiresAt": "2026-09-26T13:30:00.000Z",
    "sessionId": "77a018b5-769c-48b7-96e9-051e96f6cf40",
    "sessionIdleExpiresAt": "2026-09-26T13:50:00.000Z",
    "sessionAbsoluteExpiresAt": "2026-09-27T13:20:00.000Z",
    "mustChangePassword": true
  }
}
```

The current mustChangePassword flag restricts use of this session as documented. Refresh token is issued only through Set-Cookie and never appears in response JSON.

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

Historical codes 1008, 1023 and 1026 are never returned. Current MFA expiry uses 1005; current authentication failures use 1020. Older allocation examples below are historical where superseded.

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

HTTP 401 / 1004

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1004",
  "message": "MFA Verification code is invalid",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 401 / 1005

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1005",
  "message": "MFA challenge has expired.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 403 / 1006

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1006",
  "message": "Maximum MFA verification attempts exceeded.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 401 / 1007

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1007",
  "message": "MFA challenge is invalid or no longer usable.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1009

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1009",
  "message": "MFA verification rate limit exceeded.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1010

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1010",
  "message": "Authentication completion service temporarily unavailable.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Verify Login MFA

* * *

# 2\. Purpose

The Verify Login MFA API verifies the MFA challenge created by:

```text
POST /api/v1/identity/login
```

and, when verification succeeds, completes the authentication lifecycle.

It is responsible for:

```text
Validating the submitted MFA challenge

Validating challenge purpose = LOGIN

Validating challenge state

Validating challenge expiry

Validating attempt limits

Verifying the submitted OTP

Marking the MFA challenge as VERIFIED

Resolving / registering the authenticated device

Creating the authenticated user session

Creating the initial refresh-token family

Issuing the access token

Issuing the refresh token

Completing the login_attempt as SUCCESS

Resetting successful-login credential failure state

Publishing authentication/security audit events
```

Successful execution means:

```text
Password Verification
+
MFA Verification
=
Authentication Complete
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

The endpoint is called before a normal access token exists.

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
POST /api/v1/identity/mfa/verify
```

* * *

# 9\. Authentication Requirement

```text
No existing authenticated access token required
```

This is a pre-authentication continuation endpoint.

The authentication context is established through:

```text
challengeId
+
OTP
+
server-side challenge/session state
```

The submitted challenge itself does not represent a fully authenticated user.

* * *

# 10\. Authorization Requirement

```text
None
```

Authorization does not participate in Login MFA verification.

Roles, permissions, and scopes must not be used to decide whether the OTP itself is valid.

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

This is normal login MFA, not post-authentication step-up MFA.

* * *

# 14\. Request Headers

Relevant headers:

```text
Content-Type: application/json

x-correlation-id: <optional>
```

The server also derives:

```text
Server-observed IP

User-Agent

Request context
```

from trusted infrastructure.

* * *

# 15\. Response Headers

At minimum:

```text
x-correlation-id
```

must match:

```text
traceId
```

in the response.

For Web clients, successful verification also returns:

```text
Set-Cookie
```

for the refresh token using the approved secure cookie policy.

* * *

# 16\. Request DTO

Recommended:

```typescript
class VerifyLoginMfaRequestDto {
  challengeId: string;

  otp: string;

  clientDeviceId: string;
}
```

Example:

```json
{
  "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
  "otp": "123456",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

* * *

# 17\. `challengeId`

Purpose:

```text
Identifies the LOGIN MFA challenge
created during primary credential verification
```

Validation:

```text
Required

Valid identifier format

Non-empty
```

The caller must not be able to use:

```text
challengeId
```

alone to authenticate.

* * *

# 18\. `otp`

Purpose:

```text
User-supplied MFA verification code
```

Current rules:

```text
Required

Exactly 6 digits

String

Numeric characters only
```

OTP should remain a string so leading zeroes are preserved.

Example valid value:

```text
004821
```

Do not parse the OTP as an integer.

* * *

# 19\. `clientDeviceId`

The same installation identifier used during Login should be supplied.

Purpose:

```text
Maintain continuity between
Login
→ MFA Verification
→ Device
→ Session
```

The server must validate that the supplied device context is compatible with the authentication flow.

A client device identifier remains:

```text
Context

not

Authentication proof
```

* * *

# 20\. Field Validation Summary

| Field | Required | Validation |
| --- | --- | --- |
| `challengeId` | Yes | Valid non-empty challenge identifier |
| `otp` | Yes | Exactly 6 numeric characters |
| `clientDeviceId` | Yes | Valid non-empty opaque client installation identifier |

Unknown fields are rejected through the global ValidationPipe.

* * *

# 21\. Rate Limiting

The Verify MFA endpoint should use MFA-specific rate/attempt controls.

The primary security control is:

```text
mfa_challenges.attempt_count
```

with:

```text
IDENTITY_MFA_MAX_ATTEMPTS = 5
```

The global platform HTTP throttler also applies.

If additional endpoint-specific request throttling is later required, it should complement—not replace—the challenge attempt counter.

* * *

# 22\. MFA Challenge Preconditions

Before OTP comparison, the service must validate:

```text
Challenge Exists

Challenge Purpose = LOGIN

Challenge belongs to an active login flow

Challenge status permits verification

Challenge has not expired

Challenge has not been superseded

Challenge has not been invalidated

Attempt count has not reached maximum

Associated login_attempt is still IN_PROGRESS

Associated user/account remains eligible for authentication
```

* * *

# 23\. Challenge Purpose Validation

The endpoint must accept only:

```text
purpose = LOGIN
```

It must reject challenges created for:

```text
ACTIVATION

PASSWORD_RESET

SENSITIVE_OPERATION
```

A challenge created for another MFA purpose must never be usable to complete Login.

* * *

# 24\. Challenge Expiry

Current policy:

```text
IDENTITY_MFA_OTP_EXPIRY_SECONDS = 600
```

Therefore:

```text
10 minutes
```

from challenge/OTP issuance.

If:

```text
current UTC >= expires_at
```

verification fails.

* * *

# 25\. Maximum Attempts

Current policy:

```text
IDENTITY_MFA_MAX_ATTEMPTS = 5
```

Each invalid verification attempt increments:

```text
attempt_count
```

Concurrency must be safe.

Two parallel invalid OTP requests must not both observe the same old attempt count and lose an increment.

* * *

# 26\. OTP Verification

Use the approved MFA verification utility/service.

Conceptually:

```text
Submitted OTP
        ↓
Challenge ID + OTP
        ↓
HMAC / verifier generation
        ↓
Constant-time comparison
        ↓
Stored OTP verifier
```

Do not:

```text
Retrieve plaintext OTP

Log OTP

Store OTP in diagnostics

Use normal string equality where a timing-safe comparison is available
```

* * *

# 27\. Successful Verification Flow

```text
Receive Verify MFA Request
        ↓
Resolve Challenge
        ↓
Validate purpose = LOGIN
        ↓
Validate status
        ↓
Validate expiry
        ↓
Validate attempt limit
        ↓
Verify OTP
        ↓
OTP Valid
        ↓
Mark Challenge VERIFIED
        ↓
Set verified_at
        ↓
Resolve associated Login Attempt
        ↓
Revalidate Account / Security State
        ↓
Resolve or Register Device
        ↓
Create User Session
        ↓
Create Initial Refresh Token
        ↓
Issue Access Token
        ↓
Complete Login Attempt
        ↓
result = SUCCESS
        ↓
session_id = new session
        ↓
completed_at = current UTC
        ↓
Reset successful-login credential failure state
        ↓
Publish MFA_VERIFIED
        ↓
Publish DEVICE_REGISTERED if applicable
        ↓
Publish SESSION_CREATED
        ↓
Publish LOGIN_SUCCEEDED
        ↓
Return Tokens / Session Context
```

* * *

# 28\. Revalidate Security State Before Session Creation

Successful OTP verification is necessary but should not blindly create a session.

Before completing authentication, revalidate applicable current state such as:

```text
User still ACTIVE

Account not newly suspended/deactivated

Credential version still valid

Device not revoked/blocked

Security policy still allows authentication
```

This protects against state changes during the gap between:

```text
Login
```

and:

```text
MFA Verify
```

* * *

# 29\. Device Resolution / Registration

After full authentication succeeds:

```text
clientDeviceId
        ↓
Find user_devices by:
user_id + client_device_id
```

If found:

```text
Update approved current metadata / last_seen context
```

If not found:

```text
Create user_devices record
```

This is the point where the new installation can be formally associated with the authenticated user.

Your current device model intentionally treats this as a browser/application installation, not guaranteed physical hardware identity.

* * *

# 30\. New Device Handling

For a previously unseen installation:

```text
Create user_devices

Associate session

Publish DEVICE_REGISTERED

Optionally trigger security notification
```

Device recognition must never bypass:

```text
Password

MFA
```

* * *

# 31\. Session Creation

Create:

```text
user_sessions
```

only after successful MFA verification.

Current session configuration:

```text
Idle Timeout:
30 minutes

Absolute Timeout:
24 hours

Multiple Devices:
Allowed
```

Session state should initially be:

```text
ACTIVE
```

The session represents:

```text
Authenticated Identity State
```

and does not store authoritative dynamic:

```text
Roles

Permissions

Authorization Scopes
```

Those remain owned by Authorization.

* * *

# 32\. Session Context

The new session should retain relevant authenticated context such as:

```text
user_id

device_id

authentication method

MFA verification time

login IP/context

last activity

idle expiry

absolute expiry

credential version
```

according to the `user_sessions` model.

* * *

# 33\. Access Token Issuance

After session creation, issue a signed access token.

Current configuration:

```text
IDENTITY_ACCESS_TOKEN_TTL_MINUTES = 10

IDENTITY_ACCESS_TOKEN_SIGNING_ALGORITHM = RS256
```

Recommended claims include:

```text
sub = user_id

sid = session_id

jti = token_id

iat

exp

iss

aud
```

Do not make the JWT the authoritative source for dynamic Authorization roles/permissions. Your session design explicitly keeps those concerns separate.

* * *

# 34\. Refresh Token Issuance

After successful authentication:

```text
Create Session
        ↓
Generate Cryptographically Random Refresh Token
        ↓
Generate token_family_id
        ↓
Hash Refresh Token
        ↓
Store refresh_tokens row
        ↓
Return Raw Token Through Approved Client Transport
```

Raw refresh tokens must never be stored in SQL. Your refresh-token model requires only the cryptographic token hash to be persisted.

* * *

# 35\. Initial Refresh Token State

The initial refresh token should be:

```text
status = ACTIVE
```

associated with:

```text
session_id

token_family_id
```

Only one token in the family should normally be ACTIVE at a time.

Rotation occurs later through:

```text
POST /api/v1/identity/token/refresh
```

* * *

# 36\. Web Token Transport

For:

```text
WEB
```

successful verification returns:

```text
Access Token
    → Response Body
    → Frontend Application Memory

Refresh Token
    → Secure HttpOnly SameSite Cookie
```

The refresh token must not be included in the Web JSON response body.

* * *

# 37\. Future Mobile Token Transport

For registered native clients:

```text
IOS

ANDROID
```

transport is:

```text
Access Token
    → Response Body

Refresh Token
    → Response Body
    → OS-backed Secure Storage
```

Examples:

```text
iOS Keychain

Android Keystore / approved encrypted secure storage
```

Client transport must be derived from trusted registered-client/application context.

Do not trust an arbitrary request body field such as:

```text
clientType = MOBILE
```

to change secret transport behavior.

* * *

# 38\. Web Refresh Cookie

The refresh-token cookie must use the approved Web security policy, including:

```text
Secure

HttpOnly

SameSite

Appropriate Path

Appropriate Domain

Configured Lifetime

Applicable CSRF Protection
```

The exact cookie policy belongs to the Web security standard.

Do not make refresh-token value accessible to browser JavaScript.

* * *

# 39\. Successful Login Attempt Completion

On successful MFA:

```text
login_attempts.result = SUCCESS

login_attempts.session_id = <new session>

login_attempts.completed_at = current UTC

login_attempts.failure_reason = NULL
```

This creates the traceability:

```text
Login Attempt
        ↓
MFA Challenge
        ↓
Session
```

Your existing model explicitly requires successful login attempts to reference the resulting session.

* * *

# 40\. Reset Failed Login State

Complete successful authentication should reset applicable successful-login credential state such as:

```text
failed_login_count
```

Password verification alone must not reset it.

This keeps the security rule:

```text
Password Success
    ≠
Login Success
```

* * *

# 41\. Invalid OTP

If the OTP is incorrect:

```text
Increment MFA attempt count

Challenge remains usable
if attempts remain and it is not expired
```

Internal reason:

```text
INVALID_OTP
```

The overall login attempt may remain:

```text
IN_PROGRESS
```

while the challenge remains recoverable.

Do not mark the overall login attempt FAILED after every incorrect OTP.

* * *

# 42\. Maximum Attempts Reached

When the configured final attempt is consumed without successful verification:

```text
MFA challenge
    → terminal failed state

Login attempt
    → FAILED

failure_reason
    → MFA_MAX_ATTEMPTS_EXCEEDED
```

Further verification attempts must fail.

* * *

# 43\. Expired MFA

If the challenge/OTP is expired:

```text
MFA challenge
    → terminal expired/failed state according to model

Login attempt
    → FAILED

failure_reason
    → MFA_EXPIRED
```

The user must restart authentication unless the future flow explicitly provides another recovery mechanism.

* * *

# 44\. Superseded / Invalidated Challenge

If the challenge has been replaced or invalidated:

Internal MFA reasons may include:

```text
CHALLENGE_SUPERSEDED

CHALLENGE_INVALIDATED
```

It must not be accepted even if the submitted OTP would otherwise match.

* * *

# 45\. Authentication Timeout

*Superseded historical expiry examples: 1008 is reserved and never returned; OTP or authentication-flow expiry returns 401 / 1005.*

Where the broader login flow is no longer valid because its permitted authentication window has elapsed:

```text
login_attempt
    → FAILED

failure_reason
    → AUTHENTICATION_TIMEOUT
```

The caller must restart Login.

* * *

# 46\. Public Error Disclosure Principle

This endpoint is still:

```text
Pre-Authentication
```

so error disclosure must remain controlled.

However, unlike Login primary-credential failures, the frontend does need some distinction between:

```text
Wrong OTP

Expired challenge

Attempts exhausted

Invalid / unusable challenge
```

because those states require different user actions.

We should expose only the minimum distinctions necessary for UX/recovery.

Do not expose implementation details such as:

```text
Stored Challenge Status

Attempt Counter Internals

OTP Verifier State

Database Identity

Supersession Chain
```

* * *

# 47\. Recommended Public Application Error Codes

*Superseded historical expiry examples: 1008 is reserved and never returned; OTP or authentication-flow expiry returns 401 / 1005.*

I recommend reserving:

| App Code | HTTP | Public Meaning |
| --- | --- | --- |
| `1004` | `401` | MFA verification failed; challenge may still be retried |
| `1005` | `401` | MFA challenge expired; restart authentication |
| `1006` | `403` | MFA verification attempts exhausted; restart authentication |
| `1007` | `401` | MFA challenge is invalid or no longer usable |
| `1005` | `401` | Authentication flow expired; restart authentication |
| `1009` | `429` | MFA verification request rate limited |
| `1010` | `503` | Authentication completion temporarily unavailable |

This keeps frontend behavior clear without exposing unnecessary internal state.

* * *

# 48\. Internal vs Public MFA Failure Mapping

*Superseded historical expiry examples: 1008 is reserved and never returned; OTP or authentication-flow expiry returns 401 / 1005.*

| Scenario | Internal Reason | Public HTTP | Public `appCode` | Public Message |
| --- | --- | --- | --- | --- |
| Incorrect OTP, attempts remain | `INVALID_OTP` | `401` | `1004` | `MFA Verification code is invalid` |
| OTP/challenge expired | `OTP_EXPIRED` | `401` | `1005` | `MFA challenge has expired.` |
| Maximum attempts exceeded | `MAX_ATTEMPTS_EXCEEDED` | `403` | `1006` | `Maximum MFA verification attempts exceeded.` |
| Challenge superseded | `CHALLENGE_SUPERSEDED` | `401` | `1007` | `MFA challenge is invalid or no longer usable.` |
| Challenge invalidated | `CHALLENGE_INVALIDATED` | `401` | `1007` | `MFA challenge is invalid or no longer usable.` |
| Challenge not found / malformed logical reference | Internal challenge lookup result | `401` | `1007` | `MFA challenge is invalid or no longer usable.` |
| Overall authentication flow timed out | `AUTHENTICATION_TIMEOUT` | `401` | `1005` | `Authentication flow has expired.` |
| MFA endpoint throttled | Internal rate-limit reason | `429` | `1009` | `MFA verification rate limit exceeded.` |
| Session/token/device persistence temporarily unavailable after valid MFA | Internal operational reason | `503` | `1010` | `Authentication completion service temporarily unavailable.` |

* * *

# 49\. Why Invalid OTP Can Have a Distinct Public Code

Unlike:

```text
UNKNOWN_IDENTIFIER

vs

INVALID_PASSWORD
```

revealing:

```text
OTP was incorrect
```

does not disclose whether an unrelated account exists.

At this point the caller already possesses:

```text
a challenge reference
```

created from a successful primary authentication flow.

The frontend also needs to know whether the user may:

```text
Retry OTP
```

or must:

```text
Restart Login
```

Therefore distinct recoverability-oriented MFA codes are appropriate.

* * *

# 50\. Complete Frontend-Visible Error Contract

*Superseded historical expiry examples: 1008 is reserved and never returned; OTP or authentication-flow expiry returns 401 / 1005.*

| Scenario | HTTP | `appCode` | Public Message | `data` |
| --- | --- | --- | --- | --- |
| Invalid OTP, retry still allowed | `401` | `1004` | `MFA Verification code is invalid` | `[]` |
| Verification code/challenge expired | `401` | `1005` | `MFA challenge has expired.` | `[]` |
| Maximum attempts exceeded | `403` | `1006` | `Maximum MFA verification attempts exceeded.` | `[]` |
| Invalid/superseded/invalidated challenge | `401` | `1007` | `MFA challenge is invalid or no longer usable.` | `[]` |
| Overall authentication flow expired | `401` | `1005` | `Authentication flow has expired.` | `[]` |
| MFA verification rate limited | `429` | `1009` | `MFA verification rate limit exceeded.` | `[]` |
| Authentication completion temporarily unavailable | `503` | `1010` | `Authentication completion service temporarily unavailable.` | `[]` |
| DTO validation error | `400` | `0001` | `Validation failed` | Validation messages |
| Payload too large | `413` | `0003` | Platform-standard message | `[]` |
| Unexpected system failure | `500` | `0000` | Platform-standard generic message | `[]` |

* * *

# 51\. Invalid OTP Response

Example:

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1004",
  "message": "MFA Verification code is invalid",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": []
}
```

Do not return:

```text
Expected OTP

Remaining internal verifier information

OTP hash
```

* * *

# 52\. Should Remaining Attempts Be Returned?

Recommended baseline:

```text
No
```

Do not expose:

```text
attempt_count

max_attempts

remaining_attempts
```

unless product UX later has a concrete requirement.

The client only needs to know:

```text
Retry allowed
```

versus:

```text
Challenge terminated
```

The public appCode already communicates that distinction.

* * *

# 53\. Expired Challenge Response

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1005",
  "message": "MFA challenge has expired.",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": []
}
```

* * *

# 54\. Attempts Exhausted Response

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1006",
  "message": "Maximum MFA verification attempts exceeded.",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": []
}
```

* * *

# 55\. Invalid Challenge Response

Use the same public response for:

```text
Unknown Challenge

Superseded Challenge

Invalidated Challenge

Already-consumed Challenge
```

where the client should simply restart authentication.

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1007",
  "message": "MFA challenge is invalid or no longer usable.",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": []
}
```

This avoids leaking challenge lifecycle internals.

* * *

# 56\. Authentication Flow Timeout Response

*Superseded historical expiry examples: 1008 is reserved and never returned; OTP or authentication-flow expiry returns 401 / 1005.*

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1005",
  "message": "MFA challenge has expired.",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": []
}
```

* * *

# 57\. Rate-Limit Response

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1009",
  "message": "MFA verification rate limit exceeded.",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": []
}
```

The frontend must not be told whether throttling was:

```text
IP-based

Challenge-based

Global
```

* * *

# 58\. Temporary Authentication Completion Failure

A valid MFA verification may still fail to complete authentication if a required dependency fails during:

```text
Device Persistence

Session Creation

Refresh Token Persistence

Token Signing
```

Expected temporary dependency failure:

```text
503 / 1010
```

Example:

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1010",
  "message": "Authentication completion service temporarily unavailable.",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": []
}
```

* * *

# 59\. Critical Transaction Boundary

Successful MFA verification and authentication completion involve multiple security-state changes.

At minimum, consistency is required across:

```text
mfa_challenge VERIFIED state

user_device create/update

user_session creation

refresh_token creation

login_attempt SUCCESS

failed-login counter reset
```

The exact transaction design depends on repository boundaries, but the implementation must avoid states such as:

```text
MFA marked VERIFIED
but no usable session exists

or

Session created
but login_attempt still IN_PROGRESS

or

Session active
but refresh-token creation failed permanently
```

* * *

# 60\. Recommended Atomicity Strategy

*Superseded historical transaction/signing description: sign the access token before SQL commit. A signing failure rolls back the transaction and returns 503 / 1010; no compensating revoke after commit.*

Where all Identity relational records share the same SQL database, prefer one database transaction for:

```text
Mark challenge VERIFIED

Resolve/create device

Create session

Create hashed initial refresh-token record

Complete login_attempt

Reset failed-login counter
```

Access-token JWT generation can occur after the durable transaction because the token itself is not persisted.

However, the service must handle token-signing failure safely.

* * *

# 61\. Token Signing Failure After SQL Commit

*Superseded historical transaction/signing description: sign the access token before SQL commit. A signing failure rolls back the transaction and returns 503 / 1010; no compensating revoke after commit.*

If SQL authentication state is successfully committed but JWT signing unexpectedly fails:

```text
Do not silently return success.
```

The implementation should revoke/neutralize the newly created session/token state through a controlled compensating security path if necessary.

This scenario should be rare because the signing key should be resolved/validated before committing final authentication where practical.

* * *

# 62\. OTP Consumption Concurrency

Two simultaneous requests using the same correct OTP must not both complete authentication independently.

Required behavior:

```text
Exactly one request
    → marks challenge VERIFIED
    → creates authenticated session

Concurrent duplicate
    → sees terminal/consumed challenge
    → fails safely
```

Use:

```text
Row locking

Optimistic concurrency

Conditional state transition
```

or the equivalent repository strategy.

* * *

# 63\. Single-Use Requirement

A successful MFA challenge is:

```text
Single Use
```

Once:

```text
VERIFIED
```

the same challenge/OTP must never create another session.

* * *

# 64\. Access Token Response DTO

For Web:

```typescript
class VerifyLoginMfaResponseDto {
  authenticationStatus: 'SUCCESS';

  accessToken: string;

  tokenType: 'Bearer';

  accessTokenExpiresAt: string;

  sessionId: string;

  sessionIdleExpiresAt: string;

  sessionAbsoluteExpiresAt: string;
}
```

The refresh token is omitted from the Web JSON DTO because it is transported via HttpOnly cookie.

* * *

# 65\. Should User Profile / Roles Be Returned Here?

Recommended:

```text
No large user/authorization payload
```

The MFA endpoint should remain authentication-focused.

The client can subsequently call:

```text
GET /api/v1/identity/me
```

and Authorization-related APIs/contracts as needed.

Do not duplicate large:

```text
User Profile

Roles

Permissions

Scopes

Dashboard Entitlements
```

inside MFA verification.

* * *

# 66\. Success HTTP Status

```text
200 OK
```

* * *

# 67\. Success Message

Recommended:

```text
Authentication successful
```

Decorator:

```typescript
@SuccessMessage('Authentication successful')
```

* * *

# 68\. Successful Web HTTP Response

```json
{
  "httpStatus": 200,
  "message": "Authentication successful",
  "traceId": "9aa43628-4c86-489f-8ad8-9f969eaa5d5b",
  "data": {
    "authenticationStatus": "SUCCESS",
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "accessTokenExpiresAt": "2026-09-26T13:30:00.000Z",
    "sessionId": "77a018b5-769c-48b7-96e9-051e96f6cf40",
    "sessionIdleExpiresAt": "2026-09-26T13:50:00.000Z",
    "sessionAbsoluteExpiresAt": "2026-09-27T13:20:00.000Z"
  }
}
```

The response also includes a secure refresh-token:

```text
Set-Cookie
```

header for a Web client.

* * *

# 69\. Web Refresh Cookie Example — Conceptual

Conceptually:

```text
Set-Cookie:
refresh_token=<opaque-token>;
HttpOnly;
Secure;
SameSite=<approved-policy>;
Path=<approved-refresh-path>;
Max-Age=<configured-lifetime>
```

The exact cookie name/domain/path/SameSite value must follow the platform Web security standard.

* * *

# 70\. Mobile Success Response

For a registered native mobile client, the DTO may additionally contain:

```text
refreshToken
```

Example conceptually:

```json
{
  "authenticationStatus": "SUCCESS",
  "accessToken": "<jwt>",
  "refreshToken": "<opaque-refresh-token>",
  "tokenType": "Bearer",
  "accessTokenExpiresAt": "...",
  "refreshTokenExpiresAt": "...",
  "sessionId": "..."
}
```

This alternate transport must be selected using trusted client registration/context.

* * *

# 71\. Entities Used

```text
mfa_challenges

login_attempts

users

user_credentials

user_devices

user_sessions

refresh_tokens
```

* * *

# 72\. Configuration Used

```text
IDENTITY_MFA_ENABLED

IDENTITY_MFA_OTP_LENGTH

IDENTITY_MFA_OTP_EXPIRY_SECONDS

IDENTITY_MFA_MAX_ATTEMPTS

IDENTITY_SESSION_IDLE_TIMEOUT_MINUTES

IDENTITY_SESSION_ABSOLUTE_TIMEOUT_HOURS

IDENTITY_SESSION_ALLOW_MULTIPLE_DEVICES

IDENTITY_ACCESS_TOKEN_TTL_MINUTES

IDENTITY_ACCESS_TOKEN_ISSUER

IDENTITY_ACCESS_TOKEN_AUDIENCE

IDENTITY_ACCESS_TOKEN_SIGNING_ALGORITHM

IDENTITY_ACCESS_TOKEN_SIGNING_KEY_ID

Refresh-token lifetime / rotation configuration
```

* * *

# 73\. Utilities / Services Used

```text
MfaChallengeService

OtpVerifier

AuthenticationService

DeviceResolver

SessionService

RefreshTokenService

TokenService

Password / Credential Security Service

LoginAttemptTracker

AuthenticationContextBuilder

IdentityAuditPublisher

SecurityNotificationService

getClientIp()

parseUserAgent()

getUtcNow()

constantTimeEquals()
```

* * *

# 74\. Audit Events

When the final permitted incorrect code exhausts the challenge:

```text
MFA_FAILED
```

Published once, with failureReason MAX\_ATTEMPTS\_EXCEEDED, as defined in the approved contract at the top of this page. A retryable incorrect code publishes no audit event; it is tracked by the challenge's attempt count.

On successful MFA:

```text
MFA_VERIFIED
```

When a new device is registered:

```text
DEVICE_REGISTERED
```

When a session is created:

```text
SESSION_CREATED
```

When the initial refresh token is created:

```text
REFRESH_TOKEN_ISSUED
```

When overall Login completes:

```text
LOGIN_SUCCEEDED
```

These events should share the authentication correlation context where applicable.

* * *

# 75\. Audit Context

Audit may contain the following approved context. LOGIN\_SUCCEEDED carries no device id in metadata. Associate the server-owned device through the approved SESSION\_CREATED mapping and shared session/correlation context. Use the exact resource type and resource id defined by the merged Identity-to-Audit mapper; client device identifiers use Audit's protected client-context fields.

```text
user_id

login_attempt_id

mfa_challenge_id

device_id

session_id

authentication method

IP / device context

correlation_id

result

internal failure reason where applicable
```

Never include:

```text
OTP

OTP verifier

Access token

Refresh token

Refresh-token hash

Signing key
```

* * *

# 76\. Security Notifications

Successful login may trigger security notifications where policy requires, particularly for:

```text
New Device Login

Suspicious Login

Security-sensitive Context Change
```

This is separate from OTP delivery.

Identity determines:

```text
Security event
```

Notifications handles:

```text
Delivery
```

* * *

# 77\. Idempotency

The endpoint is:

```text
Not generally idempotent
```

because successful processing creates:

```text
Device / Session / Refresh Token / Token State
```

However:

```text
MFA challenge consumption must be atomic and single-use
```

so replay of the same successful verification cannot create duplicate authenticated sessions.

* * *

# 78\. Concurrency Requirements

The implementation must protect:

```text
MFA attempt_count

Challenge terminal state transition

OTP single-use consumption

Device uniqueness

Session creation

Initial refresh-token family creation

Login attempt completion
```

Particularly:

```text
same correct OTP submitted concurrently
```

must result in:

```text
one successful authentication
```

only.

* * *

# 79\. Device Uniqueness

The device model uses the uniqueness relationship:

```text
user_id
+
client_device_id
```

Therefore concurrent successful operations must not create duplicate device rows.

Use:

```text
Database unique constraint
+
safe create-or-resolve handling
```

rather than application-only checking.

* * *

# 80\. Validation Error

Malformed input uses:

```text
400 / 0001
```

Example:

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "...",
  "data": [
    "challengeId must not be empty",
    "otp must be exactly 6 digits",
    "clientDeviceId must not be empty"
  ]
}
```

* * *

# 81\. Unexpected System Failure

Unexpected failures use:

```text
500 / 0000
```

and the platform generic message.

Never expose:

```text
SQL error

JWT signing stack trace

Key Vault detail

OTP verifier state

Refresh token value

Internal challenge data
```

* * *

# 82\. Swagger / OpenAPI

Document:

```text
200 Authentication Successful

400 Validation Error

401 Invalid OTP / Expired / Invalid Challenge / Flow Timeout

403 Attempts Exhausted

413 Payload Too Large

429 MFA Verification Rate Limited

500 Generic System Error

503 Authentication Temporarily Unavailable
```

Use:

```text
@ApiValidationErrorResponse()
```

for DTO validation.

Success schema must describe the actual wrapped envelope, not only the controller DTO.

* * *

# 83\. Example Request

```http
POST /api/v1/identity/mfa/verify
Content-Type: application/json
x-correlation-id: 9aa43628-4c86-489f-8ad8-9f969eaa5d5b
```

```json
{
  "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
  "otp": "123456",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

* * *

# 84\. Developer Guidelines

## Verify Purpose

Never accept:

```text
ACTIVATION

PASSWORD_RESET

SENSITIVE_OPERATION
```

challenges at the Login MFA endpoint.

* * *

## Do Not Issue Session Before OTP Success

Correct:

```text
OTP Verified
    ↓
Session Created
```

* * *

## Do Not Return Refresh Token to Browser JavaScript

For Web:

```text
Refresh Token
    → HttpOnly Cookie
```

not JSON.

* * *

## Do Not Store Access Tokens

JWT access tokens do not need SQL persistence.

* * *

## Store Only Refresh Token Hash

Never persist raw refresh tokens.

* * *

## Revalidate Account State

A correct OTP must not create a session if the account/security state became invalid after Login began.

* * *

## Keep Authorization Dynamic

Do not embed full dynamic roles/permissions into the token as the authoritative entitlement source.

* * *

## Keep OTP Attempts in MFA

Individual OTP failures belong primarily in:

```text
mfa_challenges.attempt_count
```

The overall:

```text
login_attempt
```

moves to FAILED only when authentication reaches a terminal unsuccessful state.

* * *

## Consume Challenge Exactly Once

A verified challenge cannot be reused to create another session.

* * *

## Correlate the Entire Authentication Flow

Preserve correlation across:

```text
Login

MFA Challenge

MFA Verification

Device

Session

Refresh Token

Audit

Security Notifications
```

* * *

# 85\. API Summary

*Superseded historical expiry examples: 1008 is reserved and never returned; OTP or authentication-flow expiry returns 401 / 1005.*

```text
API:
Verify Login MFA

HTTP:
POST /api/v1/identity/mfa/verify

Exposure:
PUBLIC

Existing Access Token:
Not Required

Authorization:
None

Challenge Purpose:
LOGIN

OTP Length:
6 Digits

OTP Validity:
10 Minutes

Max Attempts:
5

On Success:
MFA VERIFIED
Device Resolved / Registered
Session ACTIVE
Refresh Token ACTIVE
Access Token Issued
Login Attempt SUCCESS

Web Access Token:
Response Body

Web Refresh Token:
Secure HttpOnly SameSite Cookie

Mobile Refresh Token:
Response Body to Registered Native Client

Access Token TTL:
10 Minutes

Session Idle Timeout:
30 Minutes

Session Absolute Timeout:
24 Hours

Invalid OTP:
401 / 1004

Expired Challenge:
401 / 1005

Attempts Exhausted:
403 / 1006

Invalid Challenge:
401 / 1007

Authentication Flow Expired:
401 / 1005

Verification Rate Limit:
429 / 1009

Temporary Completion Failure:
503 / 1010

Validation:
400 / 0001

Unexpected Failure:
500 / 0000

Audit:
MFA_VERIFIED
MFA_FAILED (terminal failure only)
DEVICE_REGISTERED where applicable
SESSION_CREATED

REFRESH_TOKEN_ISSUED
LOGIN_SUCCEEDED
```

* * *

# 86\. Final Principle

Verify Login MFA is the security boundary where:

```text
Primary Credential Verified
        +
MFA Verified
        ↓
Authenticated Identity Established
```

Only after this point may Identity create:

```text
Recognized Device Association

Authenticated Session

Refresh-Token Family

Access Token
```

The challenge remains:

```text
Purpose-bound

Time-bound

Attempt-limited

Single-use

Server-validated
```

and successful consumption must be atomic so one challenge can establish at most one authenticated login completion.
