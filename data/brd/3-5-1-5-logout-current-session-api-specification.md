---
pageId: "90013734"
title: "3.5.1.5. Logout Current Session API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-10T16:27:20.203Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/90013734/3.5.1.5.+Logout+Current+Session+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.5. Logout Current Session API Specification

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved guard and restricted-session contract

Global invalid authentication returns 401/1020 and authentication-validation outages return 503/1073. Logout Current Session is allowed for a valid mandatory-password-change restricted session. Preserve endpoint 1021/1022, the LOGGED\_OUT transition and post-commit cookie clearing. Own self-service logout does not grant administrative authority.

* * *

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

No request-body DTO. Use only the documented path/query selectors, Bearer header or refresh cookie as applicable.

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface LogoutCurrentSessionResponseDto {
  loggedOut: true;
}

interface LogoutCurrentSessionHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: LogoutCurrentSessionResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Logged out successfully",
  "traceId": "172de9c9-4ea6-4735-b997-cfe3cefe7ba9",
  "data": {
    "loggedOut": true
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

HTTP 429 / 1021

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1021",
  "message": "Logout request rate limit exceeded.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1022

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1022",
  "message": "Logout operation temporarily unavailable.",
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

Logout Current Session

* * *

# 2\. Purpose

The Logout Current Session API terminates the caller's currently authenticated session.

It is responsible for:

```text
Identifying the authenticated current session

Validating that the session belongs to the caller

Transitioning the current session to LOGGED_OUT

Setting logged_out_at

Revoking all active refresh tokens associated
with the current session / token family

Clearing the Web refresh-token cookie

Publishing logout/session security audit events
```

This API affects only:

```text
Current Session
```

It does not affect:

```text
Other Active Sessions

Other Recognized Devices
```

unless another security policy independently requires wider revocation.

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
Frontend
```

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
POST /api/v1/identity/logout
```

* * *

# 9\. Authentication Requirement

```text
Authenticated Access Token Required
```

The current authenticated session should be derived from the validated authenticated principal/session context.

The client must not submit:

```text
sessionId
```

to identify the session being logged out.

* * *

# 10\. Authorization Requirement

```text
None beyond authenticated self-service access
```

A user is always permitted to terminate:

```text
their own current authenticated session
```

No Authorization role/permission lookup is required.

* * *

# 11\. Required Permission

```text
None
```

* * *

# 12\. Applicable Scope

```text
Current Authenticated Session
```

* * *

# 13\. Step-Up MFA Requirement

```text
No
```

Logging out reduces access and does not require step-up MFA.

* * *

# 14\. Request Headers

Required:

```text
Authorization: Bearer <access-token>
```

Applicable standard headers:

```text
x-correlation-id
```

For Web, the browser may also send:

```text
ib_refresh
```

cookie depending on cookie scope.

However, logout must not depend solely on a refresh cookie to determine the current session.

* * *

# 15\. Request Body

Recommended:

```text
No Request Body
```

Example:

```json
{}
```

or no body according to controller implementation.

The current session must come from:

```text
AuthenticatedPrincipal
```

not client-provided session identifiers.

* * *

# 16\. Processing Flow

```text
Receive Logout Request
        ↓
Authenticate Access Token
        ↓
Build Authenticated Principal
        ↓
Resolve Current session_id
        ↓
Load Current Session
        ↓
Validate Session Ownership / Context
        ↓
Begin Identity Transaction
        ↓
Session ACTIVE?
    ├── Yes
    │      ↓
    │   Session → LOGGED_OUT
    │      ↓
    │   logged_out_at = current UTC
    │      ↓
    │   Revoke ACTIVE Refresh Tokens
    │      ↓
    │   revoke_reason = USER_LOGOUT
    │
    └── No
           ↓
       Apply Idempotent Logout Handling
        ↓
Commit
        ↓
Clear Refresh Cookie for Web
        ↓
Publish Logout Audit Event
        ↓
Return Success
```

* * *

# 17\. Session State Transition

Normal logout should transition:

```text
ACTIVE
    ↓
LOGGED_OUT
```

The session model explicitly distinguishes:

```text
LOGGED_OUT
```

from:

```text
REVOKED
```

because:

```text
LOGGED_OUT
```

means:

```text
the user explicitly terminated the session
```

whereas:

```text
REVOKED
```

means the session was forcibly terminated by a security/admin action. :chatgpt-content-reference{index="1"}

* * *

# 18\. `logged_out_at`

On successful logout:

```text
logged_out_at = current UTC
```

Do not use:

```text
revoked_at
```

for normal self-logout.

The distinction should remain explicit.

* * *

# 19\. Refresh Token Revocation

Normal logout must revoke the refresh-token family associated with the current session.

Conceptually:

```text
Logout Requested
        ↓
Session → LOGGED_OUT
        ↓
All ACTIVE Tokens
for Current Session / Family
        ↓
REVOKED
```

No further token refresh must be possible. :chatgpt-content-reference{index="2"}

* * *

# 20\. Refresh Revoke Reason

Use:

```text
IDENTITY_REFRESH_REVOKE_REASON.USER_LOGOUT
```

for refresh tokens terminated through this API.

The current constants explicitly define `USER_LOGOUT` for this purpose. :chatgpt-content-reference{index="3"}

* * *

# 21\. Access Token After Logout

Access tokens are:

```text
Short-lived JWTs

Not persisted individually
```

Therefore logout does not normally "delete" the JWT itself.

Instead:

```text
Access Token
    contains session_id

Session
    → LOGGED_OUT
```

and authenticated request validation must reject the token because the referenced session is no longer valid.

This is why session validation must occur for protected requests rather than trusting JWT signature/expiry alone.

* * *

# 22\. Current Device

Normal logout does not revoke or delete:

```text
user_devices
```

The device remains recognized.

Your session model explicitly states that the device record remains after logout so its historical/device context is preserved. :chatgpt-content-reference{index="4"}

* * *

# 23\. Other Sessions

The following remain unchanged:

```text
Other ACTIVE sessions

Other devices

Other refresh-token families
```

Example:

```text
Laptop Session A
    → logout current
    → LOGGED_OUT

iPad Session B
    → remains ACTIVE

Mobile Session C
    → remains ACTIVE
```

To terminate other sessions, use:

```text
POST /api/v1/identity/logout-others
```

or:

```text
POST /api/v1/identity/logout-all
```

* * *

# 24\. Transaction Boundary

Where session and refresh-token records share the Identity SQL database, logout should be transactional.

Recommended:

```text
Begin Transaction

Resolve / lock current session

Set session = LOGGED_OUT

Set logged_out_at

Revoke ACTIVE refresh tokens
for current session/family

Commit
```

This prevents:

```text
Session LOGGED_OUT
but refresh token still ACTIVE
```

or:

```text
Refresh tokens revoked
but session still ACTIVE
```

* * *

# 25\. Idempotency

Logout should be treated as:

```text
Idempotent in effect
```

Repeated logout requests should not recreate or change security state incorrectly.

Example:

```text
First Request:
ACTIVE → LOGGED_OUT
    → success

Second Request:
already LOGGED_OUT
    → success / no-op
```

This is useful because clients may retry logout after:

```text
Network failure

Response timeout

Page unload race
```

* * *

# 26\. Idempotent State Handling

If the current session is already:

```text
LOGGED_OUT
```

the endpoint should return:

```text
Success
```

without changing timestamps unnecessarily.

Do not:

```text
overwrite original logged_out_at
```

on every repeated request.

* * *

# 27\. Session Already Revoked / Expired

This requires careful handling.

If authentication middleware rejects the request before the controller because the session is:

```text
REVOKED

EXPIRED
```

then the logout endpoint may naturally receive:

```text
401
```

before reaching business logic.

That is acceptable.

For Web clients, the frontend should still clear local access-token state.

Where possible, the server should also clear the refresh cookie on an authentication failure associated with logout.

* * *

# 28\. Recommended Success HTTP Status

```text
200 OK
```

Recommended because your global success envelope expects:

```text
httpStatus

message

traceId

data
```

and returning a small success DTO keeps the response contract consistent.

* * *

# 29\. Success Message

Recommended:

```text
Logged out successfully
```

Decorator:

```typescript
@SuccessMessage('Logged out successfully')
```

* * *

# 30\. Success Response DTO

Recommended:

```typescript
class LogoutResponseDto {
  loggedOut: true;
}
```

Controller return:

```json
{
  "loggedOut": true
}
```

* * *

# 31\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Logged out successfully",
  "traceId": "172de9c9-4ea6-4735-b997-cfe3cefe7ba9",
  "data": {
    "loggedOut": true
  }
}
```

* * *

# 32\. Web Cookie Clearing

For Web clients, successful logout must clear:

```text
ib_refresh
```

using the same cookie attributes used when it was set.

Conceptually:

```text
Set-Cookie:
ib_refresh=;
HttpOnly;
Secure;
SameSite=Lax;
Path=<configured-refresh-cookie-path>;
Max-Age=0
```

The cookie path/domain must match the original cookie configuration or the browser may retain the old cookie.

* * *

# 33\. Mobile Token Cleanup

For mobile clients, the server revokes the session and refresh token state.

The mobile application should delete:

```text
Access Token

Refresh Token
```

from its local/secure storage after logout succeeds.

Even if the response is ambiguous because of a network problem, the client may safely clear local credentials because logout is user-initiated.

* * *

# 34\. Error Disclosure Principle

Logout is an authenticated operation.

Unlike Login, there is no account-enumeration concern requiring broad collapsing of internal states.

However, the frontend still does not need detailed security internals.

The useful distinctions are primarily:

```text
Current authentication no longer valid

Request rate limited

Logout temporarily unavailable
```

* * *

# 35\. Recommended Public Application Error Codes

Continue the Identity range:

| App Code | HTTP | Meaning |
| --- | --- | --- |
| `1020` | `401` | Current authenticated session is no longer valid |
| `1021` | `429` | Logout requests rate limited |
| `1022` | `503` | Logout temporarily unavailable |

* * *

# 36\. Internal vs Public Failure Mapping

| Scenario | Internal Condition | Public HTTP | `appCode` | Public Message |
| --- | --- | --- | --- | --- |
| Access token missing | Authentication failure | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Access token invalid/expired | Authentication failure | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Session already revoked | Session invalid | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Session expired | Session invalid | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Session/user/device security state invalid | Authentication/session failure | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Logout throttled | Rate limiter | `429` | `1021` | `Logout request rate limit exceeded.` |
| Session/refresh-token persistence unavailable | Operational failure | `503` | `1022` | `Logout operation temporarily unavailable.` |

* * *

# 37\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | Public Message | `data` |
| --- | --- | --- | --- | --- |
| Authentication/session invalid | `401` | `1020` | `Authenticated session is invalid or expired.` | `[]` |
| Logout rate limited | `429` | `1021` | `Logout request rate limit exceeded.` | `[]` |
| Logout temporarily unavailable | `503` | `1022` | `Logout operation temporarily unavailable.` | `[]` |
| Payload too large | `413` | `0003` | Platform-standard message | `[]` |
| Unexpected system failure | `500` | `0000` | Platform-standard generic message | `[]` |

No DTO validation error is normally expected because the recommended API has:

```text
No Request Body
```

* * *

# 38\. Should Logout Succeed Without a Valid Session?

Recommended:

```text
No at the controller/security contract level
```

The endpoint is classified as an authenticated API in your Identity index. :chatgpt-content-reference{index="5"}

Therefore:

```text
No valid authenticated session
    → 401 / 1020
```

However, the frontend should still locally clear authentication state on this response.

* * *

# 39\. Why Not Accept Refresh Token Alone?

The logout endpoint is:

```text
Current Session Logout
```

and the current authenticated session is already available through:

```text
Access Token
+
Session validation
```

Using only a refresh token would create another session-resolution path and complicate the contract.

The dedicated refresh token remains relevant because it must be revoked, but it is not the primary authentication mechanism for this endpoint.

* * *

# 40\. Session Validation

Before performing logout, the normal authenticated request pipeline should validate:

```text
JWT Signature

JWT Expiry

session_id

Session Status

Idle Timeout

Absolute Timeout

Credential Version

Device / Security State
```

The Identity index already defines `SessionPolicyEvaluator` as the internal mechanism for validating authenticated session state. :chatgpt-content-reference{index="6"}

* * *

# 41\. Race With Token Refresh

A potential concurrency case:

```text
Request A:
Logout

Request B:
Refresh Token
```

arrive at nearly the same time.

Security requirement:

```text
Once Logout commits,
no new valid refresh token should survive
for the logged-out session.
```

The implementation must coordinate refresh-family revocation and refresh-token rotation safely.

* * *

# 42\. Recommended Concurrency Behavior

Use database transaction/locking/conditional updates so that either:

```text
Refresh completes first
    ↓
Logout subsequently revokes
the newly ACTIVE refresh token/family
```

or:

```text
Logout completes first
    ↓
Refresh sees session != ACTIVE
    ↓
Refresh fails
```

Do not allow:

```text
Logout succeeds
but concurrent refresh creates
a surviving ACTIVE token afterward
```

* * *

# 43\. Race With Protected API Requests

An already-running API request may have passed session validation just before logout.

The system cannot necessarily cancel:

```text
an in-flight request already executing
```

But all subsequent authenticated requests must fail once the session becomes:

```text
LOGGED_OUT
```

This is normal distributed/request concurrency behavior.

* * *

# 44\. Audit Events

Normal logout should generate:

```text
LOGOUT
```

from the Identity Audit event catalogue.

Your session model also recommends:

```text
SESSION_LOGGED_OUT
```

as a session-lifecycle event. :chatgpt-content-reference{index="7"}

To avoid duplicate semantic events, I recommend using the existing canonical Identity event:

```text
LOGOUT
```

for the user action, and only add:

```text
SESSION_LOGGED_OUT
```

to `IDENTITY_AUDIT_EVENT_TYPE` if you deliberately want a separate lifecycle event.

Do not emit undocumented event strings.

* * *

# 45\. Logout Audit Context

May include:

```text
user_id

session_id

device_id

authentication_method

IP/context

correlation_id

logged_out_at

actor = current user

result = SUCCESS
```

Never include:

```text
Access Token

Refresh Token

Refresh Token Hash

Credentials
```

* * *

# 46\. Audit on Failed Logout

Security-relevant failed logout attempts may be captured through:

```text
Authentication/security telemetry
```

A separate immutable Audit event for every missing/expired access token is not necessarily required.

Audit significant security outcomes according to the global Audit policy.

* * *

# 47\. Entities Used

```text
user_sessions

refresh_tokens
```

Contextually:

```text
users

user_devices
```

No modifications should be made to:

```text
user_devices
```

for normal logout.

* * *

# 48\. Configuration Used

Relevant configuration:

```text
IDENTITY_REFRESH_COOKIE_NAME

IDENTITY_REFRESH_COOKIE_HTTP_ONLY

IDENTITY_REFRESH_COOKIE_SECURE

IDENTITY_REFRESH_COOKIE_SAME_SITE

IDENTITY_REFRESH_COOKIE_PATH
```

plus normal:

```text
Access Token

Session

Authentication
```

configuration used by the authenticated request pipeline.

* * *

# 49\. Constants Used

```text
IDENTITY_SESSION_STATUS.LOGGED_OUT

IDENTITY_REFRESH_TOKEN_STATUS.REVOKED

IDENTITY_REFRESH_REVOKE_REASON.USER_LOGOUT

IDENTITY_AUDIT_EVENT_TYPE.LOGOUT
```

* * *

# 50\. Utilities / Services Used

```text
SessionService

SessionPolicyEvaluator

RefreshTokenService

AuthenticatedPrincipalBuilder

IdentityAuditPublisher

getUtcNow()

getRequestCorrelationId()
```

Potential supporting component:

```text
SessionRevocationService
```

if your implementation centralizes session/token-family termination behavior there.

* * *

# 51\. Security Considerations

The endpoint must:

```text
Use the authenticated current session

Never trust client-supplied session_id

Revoke refresh capability

Clear browser refresh cookie

Preserve recognized device

Not affect unrelated sessions

Reject future requests from the logged-out session

Audit the logout

Coordinate safely with concurrent refresh
```

* * *

# 52\. Logging Requirements

Logs may include:

```text
user_id

session_id

device_id

traceId

logout result
```

Never log:

```text
Access Token

Refresh Token

Refresh Token Hash
```

* * *

# 53\. Rate Limiting

Logout is not a high-risk abuse endpoint like Login/MFA, but the global platform HTTP throttler still applies.

No Identity-specific logout rate-limit configuration is currently required by the provided configuration.

Therefore:

```text
Use Global Rate Limit
```

unless operational evidence later justifies a dedicated Identity logout limiter.

* * *

# 54\. Swagger / OpenAPI

Document:

```text
200 Logged Out

401 Session Invalid

413 Payload Too Large where globally reachable

429 Rate Limited

500 Generic System Error

503 Logout Temporarily Unavailable
```

No request DTO documentation is required if the endpoint has no body.

Swagger must document the actual wrapped success envelope.

* * *

# 55\. Example Request

```http
POST /api/v1/identity/logout
Authorization: Bearer <access-token>
x-correlation-id: 172de9c9-4ea6-4735-b997-cfe3cefe7ba9
```

No request body required.

* * *

# 56\. Example Success Response

```json
{
  "httpStatus": 200,
  "message": "Logged out successfully",
  "traceId": "172de9c9-4ea6-4735-b997-cfe3cefe7ba9",
  "data": {
    "loggedOut": true
  }
}
```

For Web, the same response clears:

```text
ib_refresh
```

through `Set-Cookie`.

* * *

# 57\. Example Invalid Session Response

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1020",
  "message": "Authenticated session is invalid or expired.",
  "traceId": "172de9c9-4ea6-4735-b997-cfe3cefe7ba9",
  "data": []
}
```

* * *

# 58\. Example Temporary Failure

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1022",
  "message": "Logout operation temporarily unavailable.",
  "traceId": "172de9c9-4ea6-4735-b997-cfe3cefe7ba9",
  "data": []
}
```

* * *

# 59\. Developer Guidelines

## Derive Session From Authenticated Principal

Do not accept:

```text
sessionId
```

from the body for current logout.

* * *

## Use `LOGGED_OUT`, Not `REVOKED`

Normal self-logout is:

```text
LOGGED_OUT
```

Security/admin forced termination is:

```text
REVOKED
```

Preserve the distinction.

* * *

## Revoke Refresh Tokens Transactionally

Never leave refresh capability active after the session has been logged out.

* * *

## Preserve Device

Logout does not mean:

```text
Forget Device
```

or:

```text
Revoke Device
```

* * *

## Make Repeated Logout Safe

If business logic receives an already-logged-out session through an allowed retry/recovery path:

```text
Treat as no-op success
```

and do not alter the original logout timestamp.

* * *

## Clear Client Credentials

Server:

```text
Invalidate session
Revoke refresh tokens
Clear Web refresh cookie
```

Client:

```text
Clear in-memory access token
Clear authenticated UI state
```

* * *

# 60\. API Summary

```text
API:
Logout Current Session

HTTP:
POST /api/v1/identity/logout

Exposure:
PUBLIC

Authentication:
Required

Authorization:
None beyond self-service authentication

Request Body:
None

Target Session:
Current authenticated session

Session Transition:
ACTIVE → LOGGED_OUT

logged_out_at:
Set

Refresh Token Family:
Revoked

Refresh Revoke Reason:
USER_LOGOUT

Recognized Device:
Preserved

Other Sessions:
Unaffected

Access Token:
Becomes unusable because session is no longer valid

Web Refresh Cookie:
Cleared

Success:
200

Success Message:
Logged out successfully

Invalid Session:
401 / 1020

Rate Limited:
429 / 1021

Temporary Failure:
503 / 1022

Unexpected Failure:
500 / 0000

Audit:
LOGOUT
```

* * *

# 61\. Final Principle

Current-session logout must produce:

```text
Current Authenticated Session
        ↓
LOGGED_OUT
        ↓
Refresh Capability Revoked
        ↓
Web Refresh Cookie Cleared
        ↓
Future Authenticated Requests Rejected
```

while preserving:

```text
Recognized Device

Other Active Sessions

Historical Session Record
```

Normal logout is therefore:

```text
Session Termination
```

not:

```text
Device Revocation

Account Revocation

Global Logout
```
