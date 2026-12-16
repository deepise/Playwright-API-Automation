---
pageId: "90112032"
title: "3.5.1.4. Refresh Access Token API Specification"
spaceKey: "MIDAS"
version: 11
lastModified: "2026-11-02T03:38:31.655Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/90112032/3.5.1.4.+Refresh+Access+Token+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.4. Refresh Access Token API Specification

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

note2b94d729efa4panel\_c1

**Amendment 2026-11-01 (Built in Active Clients slice 2, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, ADR-0065); built in slice 2 ("Build log: slice 2" in the record). Evidence: local validation only. Implemented in commit d54af62 (gate bank users on the tenant's operational status). Status: merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Thumb rule at refresh.** Refresh Access Token evaluates the tenant access gate (`EXTERNAL_TENANT_ACCESS_PORT.check(userId)`, 3.5.2.I4 [[3.5.2.I4. External Tenant Access Contract Specification]]) inside the rotation, after revalidation and before the token is used. When the user's bank is not `ACTIVE` (also unknown) the refresh is refused with `401/1017`, nothing is rotated and no new access token is issued; the refusal goes through the existing 1017 exception, so the controller also clears the refresh cookie in the browser, while the token itself stays `ACTIVE` in SQL.

- **Fail closed.** If the membership or status cannot be read the step answers `503/1019`; never a token and never a misleading `1017`. Source: docs/decisions/2026-11-01-active-clients.md, "Tenant gate per step"; the full table is on 3.5.1.I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]]. No new Identity code is allocated.

- After Restore Client the bank's existing unexpired sessions and refresh tokens work again (nothing is revoked or deleted). No other behaviour on this page changes.

**Amendment 2026-11-01 (Built in Active Clients slice 2, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, ADR-0065); built in slice 2 ("Build log: slice 2" in the record). Evidence: local validation only. Implemented in commit d54af62 (gate bank users on the tenant's operational status). Status: merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Thumb rule at refresh.** Refresh Access Token evaluates the tenant access gate (`EXTERNAL_TENANT_ACCESS_PORT.check(userId)`, [3.5.2.I4](/wiki/spaces/IB/pages/138477599/3.5.2.I4.+External+Tenant+Access+Contract+Specification)) inside the rotation, after revalidation and before the token is used. When the user's bank is not `ACTIVE` (also unknown) the refresh is refused with `401/1017`, nothing is rotated and no new access token is issued; the refusal goes through the existing 1017 exception, so the controller also clears the refresh cookie in the browser, while the token itself stays `ACTIVE` in SQL.

- **Fail closed.** If the membership or status cannot be read the step answers `503/1019`; never a token and never a misleading `1017`. Source: docs/decisions/2026-11-01-active-clients.md, "Tenant gate per step"; the full table is on [3.5.1.I1](/wiki/spaces/IB/pages/105873428/3.5.1.I1.+Validate+Authenticated+Session+Contract+Specification). No new Identity code is allocated.

- After Restore Client the bank's existing unexpired sessions and refresh tokens work again (nothing is revoked or deleted). No other behaviour on this page changes.

## Current contract reconciliation and implementation evidence

> **Info**
>
> Behavior is reported implemented by Claude on feat/identity-public-apis at 439055b. This publication reconciles design; repository diff, migrations, local test logs and GitHub CI have not been independently verified here. Activation D3 generation/group binding remains a dependency.

Mobile examples in older sections are future transport guidance only. Route throttle returns 1018 with actual Retry-After; no new refresh-specific numeric quota is claimed.

# Approved refresh restriction and validation contract

Refresh remains a pre-access-token flow authenticated by its own refresh credential, not by an unexpired access token. Preserve 1017–1019 and rotation/reuse detection. Evaluate persisted user, device, session and credential generation through I1 inside the refresh transaction. Refresh may not revive idle/absolute-expired or revoked state, renew idle lifetime merely through passive polling, or remove a current must\_change\_password restriction.

Web refresh tokens remain HttpOnly cookie-only, SameSite=Lax and Secure in deployed environments. Apply explicit-origin credentialed CORS and the approved trusted Origin/Referer CSRF control. No mobile/body refresh-token transport is enabled in the current release.

* * *

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

No request-body DTO. Use only the documented path/query selectors, Bearer header or refresh cookie as applicable.

### Request JSON

Not applicable — send no JSON request body. Refresh uses the HttpOnly browser cookie; it does not accept a refreshToken property in JSON. Mobile transport remains future scope.

### Response DTO

```typescript
interface RefreshAccessTokenResponseDto {
  accessToken: string;
  tokenType: string;
  accessTokenExpiresAt: string;
  sessionId: string;
  sessionIdleExpiresAt: string | null;
  sessionAbsoluteExpiresAt: string;
}

interface RefreshAccessTokenHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: RefreshAccessTokenResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Access token refreshed successfully",
  "traceId": "117078c3-50d0-41ec-8a35-a1017dc66160",
  "data": {
    "accessToken": "<new-jwt>",
    "tokenType": "Bearer",
    "accessTokenExpiresAt": "2026-09-26T19:12:00.000Z",
    "sessionId": "77a018b5-769c-48b7-96e9-051e96f6cf40",
    "sessionIdleExpiresAt": "2026-09-26T19:32:00.000Z",
    "sessionAbsoluteExpiresAt": "2026-09-27T18:55:00.000Z"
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

HTTP 401 / 1017

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1017",
  "message": "Refresh token or authenticated session is no longer valid.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1018

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1018",
  "message": "Refresh request rate limit exceeded.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1019

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1019",
  "message": "Token refresh service temporarily unavailable.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Refresh Access Token

* * *

# 2\. Purpose

The Refresh Access Token API continues an already authenticated Identity session without requiring the user to repeat:

```text
Password Authentication
+
MFA
```

It is responsible for:

```text
Receiving the current refresh token

Hashing the refresh token

Resolving the stored refresh-token record

Validating refresh-token state

Validating refresh-token expiry

Validating associated session state

Validating session idle / absolute expiry

Validating current user/security state

Validating device/security state

Detecting refresh-token reuse

Rotating the refresh token atomically

Marking the old token USED

Creating a new ACTIVE refresh token

Issuing a new access token

Returning the new token state through
the approved client-specific transport
```

The endpoint does not:

```text
Authenticate a user from credentials

Perform MFA

Create a brand-new login session

Resolve business permissions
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

The endpoint is consumed by authenticated client applications when the short-lived access token requires renewal.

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
POST /api/v1/identity/token/refresh
```

* * *

# 9\. Authentication Requirement

This endpoint does not require a currently valid:

```text
Access Token
```

because its purpose is specifically to obtain a new one.

Authentication continuity is established through:

```text
Refresh Token
+
Server-Controlled Session State
```

The refresh token is accepted only by this dedicated endpoint.

It must never authorize normal business APIs.

* * *

# 10\. Authorization Requirement

```text
None
```

The endpoint determines whether an authenticated Identity session may continue.

It does not evaluate business:

```text
Roles

Permissions

Scopes
```

Authorization remains independently owned by the Authorization module.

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
Not normally required
```

Normal access-token refresh does not repeat MFA.

If a future security policy requires reauthentication or step-up MFA because of:

```text
Suspicious Activity

Sensitive Security Event

Session Risk Change
```

the refresh request should fail and require the appropriate reauthentication flow rather than silently performing MFA inside this endpoint.

* * *

# 14\. Token Source — Web

Web transport only: ib\_refresh HttpOnly cookie (or configured equivalent). Accept omitted body or empty {}; reject every body property, including refreshToken, with 400/0001. Do not permit body/native transport in this release.

# 15\. Token Source — Native Mobile

For a trusted registered native client:

```text
Refresh Token
    → Request Body
```

Example:

```json
{
  "refreshToken": "<opaque-refresh-token>"
}
```

The native application should retrieve it from approved OS-backed secure storage.

Examples:

```text
iOS Keychain

Android Keystore / approved encrypted secure storage
```

* * *

# 16\. Client Transport Selection

The backend determines token transport from:

```text
Trusted Registered Client / Application Context
```

not from an arbitrary request field such as:

```text
clientType = MOBILE
```

A Web caller must not be able to force:

```text
Refresh Token In JSON
```

merely by changing a request parameter.

* * *

# 17\. Request DTO

## Web

Recommended:

```typescript
class RefreshAccessTokenWebRequestDto {
  // No refresh-token field.
}
```

Refresh token source:

```text
HttpOnly Cookie
```

* * *

## Native Mobile

Recommended:

Future native-client transport is outside this release. There is no current mobile refresh request DTO; the current web route uses the HttpOnly cookie and has no JSON body.

The externally visible endpoint remains the same.

Client registration/context determines the allowed request contract.

* * *

# 18\. Refresh Token Characteristics

Current configuration:

```text
IDENTITY_REFRESH_TOKEN_TTL_DAYS = 30

IDENTITY_REFRESH_TOKEN_BYTES = 64

IDENTITY_REFRESH_TOKEN_ROTATION_ENABLED = true

IDENTITY_REFRESH_TOKEN_REUSE_DETECTION_ENABLED = true

IDENTITY_REFRESH_TOKEN_REVOKE_FAMILY_ON_REUSE = true

IDENTITY_REFRESH_TOKEN_HASH_ALGORITHM = SHA256
```

The raw refresh token is:

```text
High Entropy

Opaque

Single Use

Never Stored In SQL
```

Only:

```text
token_hash
```

is persisted.

* * *

# 19\. Processing Flow

- Read refresh credential only from the configured HttpOnly web cookie; strict CSRF/origin policy.

- Resolve trusted refresh evidence; under per-user security UOW revalidate current user/device/session/generation through I1.

- Conditionally consume ACTIVE token; create linked successor; sign new access JWT before commit.

- Commit before returning access token and rotated cookie; signing failure rolls back with 503/1019.

- No session activity update. USED replay triggers durable family/session revocation before 401/1017.

# 20\. Refresh Token Lookup

The raw token must first be hashed using:

```text
SHA-256
```

according to the configured refresh-token hashing policy.

Conceptually:

```text
Raw Refresh Token
        ↓
SHA-256
        ↓
token_hash
        ↓
refresh_tokens lookup
```

Because refresh tokens are high-entropy random values, a fast cryptographic hash is appropriate for lookup.

Do not use:

```text
Argon2id
```

for refresh-token lookup unless the architecture is deliberately changed.

* * *

# 21\. Raw Token Storage

Never persist:

```text
Raw Refresh Token
```

in:

```text
SQL

Logs

Audit

Tracing

Application Insights

Exception Messages
```

The raw value should exist only:

```text
In secure backend memory during processing

At the approved client storage location
```

* * *

# 22\. Token Status Validation

Allowed normal refresh state:

```text
ACTIVE
```

Defined token states include:

```text
ACTIVE

USED

REVOKED

EXPIRED

REUSED
```

A token in any state other than:

```text
ACTIVE
```

must not perform normal rotation.

* * *

# 23\. `ACTIVE`

```text
ACTIVE
```

means the token is currently eligible for refresh subject to all additional:

```text
Expiry

Session

User

Device

Credential

Security Policy
```

checks.

An ACTIVE token alone is not sufficient.

* * *

# 24\. `USED`

A token becomes:

```text
USED
```

after successful rotation.

It must never return to:

```text
ACTIVE
```

If a USED token is presented again:

```text
Possible Replay / Compromise
```

must be assumed.

* * *

# 25\. Refresh Token Reuse Detection

When a previously used token is presented:

```text
Token Status = USED
        ↓
Reuse Detected
        ↓
Token → REUSED
        ↓
Revoke All ACTIVE Tokens In Family
        ↓
Revoke Associated Session
        ↓
Require Full Authentication
```

Your refresh-token model explicitly requires family/session revocation for this case.

* * *

# 26\. Why Reuse Is Treated as Compromise

Legitimate client behavior is:

```text
Token A
    ↓ successful refresh
Token A → USED
Token B → ACTIVE
```

The legitimate client should now possess:

```text
Token B
```

If:

```text
Token A
```

appears again, possible explanations include:

```text
Token Copy

Replay

Stolen Token

Concurrent Unsafe Client Behavior
```

The safest baseline is therefore:

```text
Revoke Session
+
Require Login + MFA
```

* * *

# 27\. `REVOKED`

A revoked token cannot be used.

Possible causes include:

```text
Logout

Session Revocation

Device Revocation

Password Reset

Security Policy

Admin Security Action

Refresh Token Reuse
```

Return a controlled reauthentication-required response.

* * *

# 28\. `EXPIRED`

Refresh token expiry is:

```text
30 days
```

under the current configuration.

If:

```text
current UTC >= expires_at
```

the token is no longer valid.

The user must complete full authentication again.

* * *

# 29\. Session Validation

A valid refresh token alone is insufficient.

The associated:

```text
user_sessions
```

record must also satisfy:

```text
status = ACTIVE

current time < idle_expires_at

current time < absolute_expires_at
```

where applicable.

Your session model explicitly requires both idle and absolute expiry validation.

* * *

# 30\. Session Idle Timeout

Current:

```text
IDENTITY_SESSION_IDLE_TIMEOUT_MINUTES = 30
```

If the session is idle beyond policy:

```text
Session → EXPIRED

Refresh denied

Full authentication required
```

* * *

# 31\. Session Absolute Timeout

Current:

```text
IDENTITY_SESSION_ABSOLUTE_TIMEOUT_HOURS = 24
```

Even if the client remains active:

```text
Session cannot continue beyond
absolute_expires_at
```

A refresh token with a longer token expiry does not override the shorter absolute session lifetime.

Therefore:

```text
Refresh Token TTL = 30 Days
```

does **not** mean:

```text
One Login Session = 30 Days
```

under the current 24-hour absolute session policy.

* * *

# 32\. Important Lifetime Relationship

Current configuration means:

```text
Access Token
    = 10 minutes

Session Idle Timeout
    = 30 minutes

Session Absolute Timeout
    = 24 hours

Refresh Token TTL
    = 30 days
```

Actual continuation is bounded by the strictest applicable security condition.

Conceptually:

```text
Effective Refresh Eligibility
=
min(
    Refresh Token Expiry,
    Session Idle Expiry,
    Session Absolute Expiry,
    User / Device / Credential Security State
)
```

* * *

# 33\. User State Validation

Before rotation, validate that the user remains eligible for authenticated access.

Examples of disallowed current states:

```text
INACTIVE

LOCKED where policy requires session invalidation

SUSPENDED

DEACTIVATED
```

If user security state invalidates the session:

```text
Do not rotate token

Revoke / expire session as appropriate

Require full authentication or administrative resolution
```

* * *

# 34\. Device State Validation

Validate the associated device remains permitted.

Examples:

```text
Device revoked

Device blocked

Security policy disallows device
```

If the device is no longer permitted:

```text
Do not rotate

Revoke session/token family as appropriate
```

* * *

# 35\. Credential Security Validation

Refresh should also validate current credential/session security state.

Examples:

```text
Credential version changed

Password reset revoked all sessions

Security action revoked current session
```

A stale authenticated session must not be extended merely because its refresh token hash still exists.

* * *

# 36\. Authorization Changes

Normal changes such as:

```text
Role added

Role removed

Permission granted

Permission revoked

Scope changed
```

do not normally invalidate the authenticated session or refresh token.

Authorization remains dynamic.

Do not blindly copy stale roles/permissions from the previous access token into the new access token.

* * *

# 37\. New Access Token

After successful refresh, issue a new access token using:

```text
IDENTITY_ACCESS_TOKEN_TTL_MINUTES = 10
```

Current algorithm:

```text
RS256
```

Recommended claims include:

```text
sub

sid

jti

iat

exp

iss

aud
```

Your session model explicitly defines the access token as authenticated Identity/session context rather than the authoritative source of dynamic permissions.

* * *

# 38\. Refresh Rotation

Rotation is mandatory under the current configuration.

Successful flow:

```text
Token A
status = ACTIVE
        ↓
Refresh
        ↓
Token A
status = USED
        ↓
Token B
status = ACTIVE
```

The response must return/set:

```text
Token B
```

not continue using Token A.

* * *

# 39\. Token Family

The new token remains in the same:

```text
token_family_id
```

as the consumed token.

Example:

```text
Family F1

Token A → USED

Token B → ACTIVE
```

The family allows the platform to revoke the complete refresh chain after replay/compromise.

* * *

# 40\. Rotation Atomicity

Rotation must be atomic.

Two concurrent requests presenting the same ACTIVE token must not both succeed.

Incorrect:

```text
Token A ACTIVE

Request 1 → creates B

Request 2 → creates C

B ACTIVE
C ACTIVE
```

Correct:

```text
Token A ACTIVE

Request 1
    → consumes A
    → creates B

Request 2
    → observes A USED
    → reuse/security handling
```

* * *

# 41\. Concurrency Control

Use:

```text
Transactional Row Lock

Optimistic Concurrency

Conditional Update
```

or equivalent.

Conceptually:

```text
UPDATE refresh_tokens
SET status = USED
WHERE refresh_token_id = ?
AND status = ACTIVE
```

Only the request that successfully transitions:

```text
ACTIVE → USED
```

may create the replacement ACTIVE token.

* * *

# 42\. Session Activity Update

Refresh does not change last\_activity\_at, idle\_expires\_at or absolute\_expires\_at. Passive refresh never renews idle lifetime. Response reports the existing idle/absolute bounds; only meaningful authorized activity through the shared guarded capability can renew idle expiry.

# 43\. Web Refresh Token Transport

For Web:

```text
Current Refresh Token
    → HttpOnly Cookie

New Refresh Token
    → Replacement HttpOnly Cookie
```

The JSON response contains:

```text
Access Token
```

but not the raw refresh token.

* * *

# 44\. Mobile Refresh Token Transport

For a registered native client:

```text
Current Refresh Token
    → Request Body

New Refresh Token
    → Response Body
```

The application then replaces the previous secure-storage value atomically where practical.

* * *

# 45\. Web Cookie Configuration

Current config defines:

```text
IDENTITY_REFRESH_COOKIE_NAME = ib_refresh

IDENTITY_REFRESH_COOKIE_HTTP_ONLY = true

IDENTITY_REFRESH_COOKIE_SECURE = true
    except local without HTTPS

IDENTITY_REFRESH_COOKIE_SAME_SITE = Lax
```

The refresh cookie must use the approved cookie path/domain/lifetime and CSRF controls.

* * *

# 46\. CSRF Consideration

Because Web refresh authentication uses a cookie:

```text
CSRF protection must be considered
```

even though the cookie is:

```text
HttpOnly
```

`HttpOnly` prevents JavaScript access but does not itself prevent a browser from sending the cookie.

The selected:

```text
SameSite
+
Origin / Referer validation where applicable
+
CSRF policy
```

should follow the platform Web security baseline.

* * *

# 47\. Success HTTP Status

```text
200 OK
```

* * *

# 48\. Success Message

Recommended:

```text
Access token refreshed successfully
```

Decorator:

```typescript
@SuccessMessage('Access token refreshed successfully')
```

* * *

# 49\. Web Success Response DTO

```typescript
interface RefreshAccessTokenResponseDto { accessToken:string; tokenType:'Bearer'; accessTokenExpiresAt:string; sessionId:string; sessionIdleExpiresAt:string|null; sessionAbsoluteExpiresAt:string; }
// Refresh token is cookie-only; never JSON.
```

# 50\. Web Success Response

```json
{
  "httpStatus": 200,
  "message": "Access token refreshed successfully",
  "traceId": "117078c3-50d0-41ec-8a35-a1017dc66160",
  "data": {
    "accessToken": "<new-jwt>",
    "tokenType": "Bearer",
    "accessTokenExpiresAt": "2026-09-26T19:12:00.000Z",
    "sessionId": "77a018b5-769c-48b7-96e9-051e96f6cf40",
    "sessionIdleExpiresAt": "2026-09-26T19:32:00.000Z",
    "sessionAbsoluteExpiresAt": "2026-09-27T18:55:00.000Z"
  }
}
```

A replacement refresh-token cookie is also returned.

* * *

# 51\. Mobile Success DTO

For registered native clients:

```typescript
class RefreshAccessTokenMobileResponseDto
  extends RefreshAccessTokenResponseDto {
  refreshToken: string;

  refreshTokenExpiresAt: string;
}
```

* * *

# 52\. Public Error Disclosure Principle

Refresh errors should reveal only what the frontend needs to decide:

```text
Can I retry?

Must I sign in again?

Is the service temporarily unavailable?
```

The client does not need to know whether the internal reason was:

```text
Refresh token missing

Token unknown

Token revoked

Token expired

Token reused

Session revoked

Session expired

User suspended

Device revoked

Credential version changed
```

Where the required client action is identical:

```text
Full authentication required
```

these conditions should share one public error code.

* * *

# 53\. Recommended Public Application Error Codes

Continue the Identity range:

| App Code | HTTP | Public Meaning |
| --- | --- | --- |
| `1017` | `401` | Session cannot be refreshed; sign in again |
| `1018` | `429` | Refresh requests rate limited |
| `1019` | `503` | Token refresh temporarily unavailable |

* * *

# 54\. Internal vs Public Failure Mapping

| Scenario | Internal Condition | Public HTTP | `appCode` | Public Message |
| --- | --- | --- | --- | --- |
| Refresh token missing | No token supplied | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Unknown refresh token | Token hash not found | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Refresh token expired | `EXPIRED` / expiry elapsed | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Refresh token revoked | `REVOKED` | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Refresh token already used | `USED` / reuse detected | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Token family compromised | Reuse/security policy | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Session logged out | `LOGGED_OUT` | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Session revoked | `REVOKED` | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Session idle expired | `IDLE_TIMEOUT` | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Session absolute expired | `ABSOLUTE_TIMEOUT` | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| User no longer eligible | Account/security state | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Device no longer eligible | Device/security state | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Credential/session version invalid | Security state | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` |
| Refresh rate limited | Internal limiter | `429` | `1018` | `Refresh request rate limit exceeded.` |
| Temporary Identity/signing/storage failure | Operational failure | `503` | `1019` | `Token refresh service temporarily unavailable.` |

* * *

# 55\. Why Refresh Token Reuse Is Not Publicly Distinguished

Internally:

```text
USED token presented again
```

is a significant security event.

Externally, the required client action is simply:

```text
Stop refresh attempts

Clear local authentication state

Sign in again
```

Therefore do not expose:

```text
Refresh token reuse detected
```

to the caller.

That information belongs in:

```text
Audit

Security Telemetry

Operational Investigation
```

* * *

# 56\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | Public Message | `data` |
| --- | --- | --- | --- | --- |
| Refresh/session no longer usable | `401` | `1017` | `Refresh token or authenticated session is no longer valid.` | `[]` |
| Refresh rate limited | `429` | `1018` | `Refresh request rate limit exceeded.` | `[]` |
| Refresh temporarily unavailable | `503` | `1019` | `Token refresh service temporarily unavailable.` | `[]` |
| Mobile DTO validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Payload too large | `413` | `0003` | Platform-standard message | `[]` |
| Unexpected system failure | `500` | `0000` | Platform-standard generic message | `[]` |

* * *

# 57\. Reauthentication Response

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1017",
  "message": "Refresh token or authenticated session is no longer valid.",
  "traceId": "117078c3-50d0-41ec-8a35-a1017dc66160",
  "data": []
}
```

The frontend should:

```text
Clear Current Access Token

Clear Authenticated UI State

Navigate To Login
```

For Web, Identity should also clear the refresh cookie where appropriate.

* * *

# 58\. Rate Limit Response

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1018",
  "message": "Refresh request rate limit exceeded.",
  "traceId": "117078c3-50d0-41ec-8a35-a1017dc66160",
  "data": []
}
```

* * *

# 59\. Temporary Failure Response

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1019",
  "message": "Token refresh service temporarily unavailable.",
  "traceId": "117078c3-50d0-41ec-8a35-a1017dc66160",
  "data": []
}
```

* * *

# 60\. Missing Web Cookie

A missing:

```text
ib_refresh
```

cookie is not a DTO validation failure.

It represents:

```text
No usable authentication continuation credential
```

and should map to:

```text
401 / 1017
```

not:

```text
400 / 0001
```

* * *

# 61\. Invalid Mobile Refresh Token Input

For a trusted mobile request, structurally malformed input such as:

```text
refreshToken = empty string
```

may fail DTO validation:

```text
400 / 0001
```

Once a structurally valid token is supplied but cannot be resolved/validated:

```text
401 / 1017
```

* * *

# 62\. Refresh Reuse Security Handling

When reuse is detected:

```text
Mark presented USED token → REUSED

Revoke all ACTIVE tokens
in same family

Revoke associated session

Set appropriate revocation reason

Publish:
REFRESH_TOKEN_REUSE_DETECTED

Publish:
SESSION_REVOKED
```

The operation should be durable before returning the public reauthentication response.

* * *

# 63\. Audit Events

Routine successful rotation is operational telemetry only; no routine immutable rotation audit. Canonical REFRESH\_TOKEN\_REUSE\_DETECTED and resulting session/token revocations remain durable security events under registered catalogue. No raw token/hash/key in telemetry.

# 64\. Refresh Audit Context

For a reuse/security event, Audit may include:

```text
user_id

session_id

device_id

token_family reference where permitted

IP/context

correlation_id

security result

revocation reason
```

Never include:

```text
Raw Refresh Token

Refresh Token Hash unless explicitly approved

Access Token

Signing Key
```

* * *

# 65\. Transaction Boundary

Per-user security gate held through commit. I1 revalidates current state inside this UOW; old token USED, successor ACTIVE and family linkage are atomic. Access JWT signs before commit. No activity update. Signing/rotation failure rolls back; never return a new cookie for an uncommitted successor.

# 66\. Access Token Generation Timing

- Begin transaction and acquire shared user gate before row locks.

- Revalidate trusted refresh evidence/session through Identity I1.

- Consume old token and create successor in UOW.

- Sign access token using current revalidated generation/device and restriction.

- Commit, then return JWT and replace cookie.

- Signing failure: rollback and 503/1019; old refresh credential remains usable if no separate concurrent mutation invalidated it. No post-commit signing compensation.

# 67\. Ambiguous Network Failure

Example:

```text
Token A consumed

Token B created

Response lost
```

The client may still possess:

```text
Token A
```

and retry.

The server will see:

```text
Token A = USED
```

which resembles replay.

This is a known security tradeoff of strict rotating refresh tokens.

Client and server implementation should minimize concurrent/automatic duplicate refresh calls.

A future design may add carefully designed replay-grace handling if required, but that must not weaken theft detection casually.

The current baseline remains:

```text
Single Use

Strict Reuse Detection
```

* * *

# 68\. Frontend Refresh Coordination

Web frontend should avoid multiple simultaneous refresh calls.

Recommended client behavior:

```text
One Refresh In Flight

Other API Calls Await Same Refresh Promise
```

rather than:

```text
Five APIs receive 401
        ↓
Five independent refresh calls
```

which could trigger reuse detection.

This is client implementation guidance, not a relaxation of backend atomicity.

* * *

# 69\. Cookie Rotation

For Web, after successful refresh:

```text
Old Cookie Value
    → replaced

New Refresh Token
    → new ib_refresh cookie
```

The browser should receive the new cookie in the same successful response.

* * *

# 70\. Cookie Clearing on Invalid Session

When:

```text
401 / 1017
```

is returned for an unusable Web refresh token, the server should preferably issue an expired/cleared refresh cookie so the browser does not repeatedly submit an unusable token.

* * *

# 71\. Cookie Path Requirement

The refresh cookie path must include:

```text
POST /api/v1/identity/token/refresh
```

Otherwise the browser will not send the cookie to this endpoint.

This must be consistent between:

```text
API Route

Cookie Configuration
```

* * *

# 72\. Idempotency

The endpoint is:

```text
Not Idempotent
```

because each successful call consumes one refresh token and creates another.

Repeated use of the same token is intentionally security-significant.

* * *

# 73\. Entities Used

```text
refresh_tokens

user_sessions

users

user_devices

user_credentials
```

No Login MFA entities are required during ordinary refresh.

* * *

# 74\. Configuration Used

```text
IDENTITY_ACCESS_TOKEN_TTL_MINUTES

IDENTITY_ACCESS_TOKEN_ISSUER

IDENTITY_ACCESS_TOKEN_AUDIENCE

IDENTITY_ACCESS_TOKEN_SIGNING_ALGORITHM

IDENTITY_ACCESS_TOKEN_SIGNING_KEY_ID

IDENTITY_REFRESH_TOKEN_TTL_DAYS

IDENTITY_REFRESH_TOKEN_BYTES

IDENTITY_REFRESH_TOKEN_ROTATION_ENABLED

IDENTITY_REFRESH_TOKEN_REUSE_DETECTION_ENABLED

IDENTITY_REFRESH_TOKEN_REVOKE_FAMILY_ON_REUSE

IDENTITY_REFRESH_TOKEN_HASH_ALGORITHM

IDENTITY_REFRESH_COOKIE_NAME

IDENTITY_REFRESH_COOKIE_HTTP_ONLY

IDENTITY_REFRESH_COOKIE_SECURE

IDENTITY_REFRESH_COOKIE_SAME_SITE

IDENTITY_REFRESH_COOKIE_PATH

IDENTITY_SESSION_IDLE_TIMEOUT_MINUTES

IDENTITY_SESSION_ABSOLUTE_TIMEOUT_HOURS

IDENTITY_SESSION_ACTIVITY_UPDATE_INTERVAL_SECONDS
```

* * *

# 75\. Utilities / Services Used

```text
RefreshTokenService

SessionService

TokenService

DeviceResolver / DeviceSecurityService

Credential Security Service

IdentityAuditPublisher

SessionRevocationService

TokenHasher

TokenGenerator

getClientIp()

parseUserAgent()

getUtcNow()

getRequestCorrelationId()
```

* * *

# 76\. Security Considerations

The endpoint must:

```text
Never log raw refresh token

Never store raw refresh token

Never accept refresh token on normal APIs

Rotate every successful refresh

Detect token replay

Revoke family on reuse

Validate server-side session

Validate user/device/security state

Use atomic token consumption

Keep dynamic Authorization out of refresh-token state

Protect Web cookie from JavaScript

Apply CSRF controls to cookie-authenticated refresh
```

* * *

# 77\. Logging Requirements

Operational logs may contain:

```text
user_id

session_id

refresh_token_id

token_family_id where approved

token status transition

traceId

security result
```

They must not contain:

```text
Raw Refresh Token

Access Token

Private Signing Key
```

* * *

# 78\. Swagger / OpenAPI

Document:

```text
200 Refresh Successful

400 Mobile Request Validation Error

401 Reauthentication Required

413 Payload Too Large

429 Refresh Rate Limited

500 Generic System Error

503 Refresh Temporarily Unavailable
```

For Web, Swagger documentation should explain that:

```text
ib_refresh
```

is supplied through an HttpOnly cookie.

Success documentation should represent the actual response envelope.

* * *

# 79\. Web Example Request

```http
POST /api/v1/identity/token/refresh
Cookie: ib_refresh=<opaque-secret>
Origin: <trusted configured frontend origin>
// Omitted body or {}; no refreshToken property.
```

# 80\. Native Mobile Example Request

```http
POST /api/v1/identity/token/refresh
Content-Type: application/json
```

```json
{
  "refreshToken": "<opaque-refresh-token>"
}
```

* * *

# 81\. Developer Guidelines

## Rotate Every Successful Refresh

Do not repeatedly accept the same ACTIVE refresh token.

* * *

## Treat USED Token Replay Seriously

Do not simply return:

```text
Invalid token
```

without performing the configured family/session revocation.

* * *

## Validate Session, Not Just Token

A valid token hash does not override:

```text
Session Expiry

User Suspension

Device Revocation

Credential Security Change
```

* * *

## Keep Rotation Atomic

Never allow:

```text
Two replacement ACTIVE tokens
```

from one consumed token.

* * *

## Keep Web Refresh Token Out of JSON

Web:

```text
HttpOnly Cookie
```

only.

* * *

## Do Not Copy Authorization Claims Blindly

Issue the new access token from current authenticated Identity/session state.

Authorization remains authoritative for current permissions.

* * *

## Clear Invalid Web Cookie

Prevent endless client refresh loops with an unusable cookie.

* * *

# 82\. API Summary

```text
API:
Refresh Access Token

HTTP:
POST /api/v1/identity/token/refresh

Exposure:
PUBLIC

Valid Access Token Required:
No

Refresh Token Required:
Yes

Web Token Source:
HttpOnly Cookie

Mobile Token Source:
Request Body

Refresh Token TTL:
30 Days

Rotation:
Required

Reuse Detection:
Enabled

Reuse Response:
Revoke Family + Session

Session Idle Timeout:
30 Minutes

Session Absolute Timeout:
24 Hours

Access Token TTL:
10 Minutes

Access Token Algorithm:
RS256

Success:
200

Success Message:
Access token refreshed successfully

Reauthentication Required:
401 / 1017

Rate Limited:
429 / 1018

Temporary Failure:
503 / 1019

Validation:
400 / 0001 where applicable

Unexpected Failure:
500 / 0000

Normal Successful Refresh Audit:
Operational telemetry primarily

Reuse Audit:
REFRESH_TOKEN_REUSE_DETECTED
+
SESSION_REVOKED
```

* * *

# 83\. Final Principle

Refresh is allowed only when:

```text
Refresh Token
    ACTIVE
    Unexpired

AND

Session
    ACTIVE
    Idle-valid
    Absolute-valid

AND

User
    Security-eligible

AND

Device
    Security-eligible

AND

Credential / Session Context
    Still valid
```

Successful refresh performs:

```text
Old Refresh Token
        ↓
USED

New Refresh Token
        ↓
ACTIVE

New Access Token
        ↓
Issued
```

Any detected reuse performs:

```text
Possible Compromise
        ↓
Revoke Refresh Family
        ↓
Revoke Session
        ↓
Require Full Login + MFA
```
