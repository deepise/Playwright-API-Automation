---
pageId: "90210306"
title: "3.5.1.6. Logout All Other Sessions API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-16T02:14:46.018Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/90210306/3.5.1.6.+Logout+All+Other+Sessions+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.6. Logout All Other Sessions API Specification

> **Info**
>
> **Current approved contract — reconciled 2026-10-15 (Identity session/device reconciliation rev. 2: I-2, I-3, I-5, D6, D7).** This reconciliation supersedes conflicting wording below and older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Publication defines the contract; it does not certify implementation, tests or deployment.
>
> **Approved guard error reuse.**
>
> -   Invalid authentication is returned by the global guard as 401/1020. 1023 retains its published historical meaning but is reserved and never returned.
>
> -   The global guard returns 503/1073 when authentication validation cannot complete.
>
> -   1024/1025 are this endpoint's throttling/unavailability codes.
>
> -   A current must\_change\_password restriction returns 403/1043; this route is not on the restricted allowlist.
>
>
> **2026-10-15 summary.**
>
> -   **No Origin, no body.** This is a bearer-only self-service route: no unconditional Origin/Referer requirement and no 403/0005. No request body is read, so 400/0001 is not reachable.
>
> -   **Rate limit (D7).** Dedicated distributed limits: 30 per IP and 10 per user per 60 s, returning 429/1024 with Retry-After.
>
> -   **Audit (I-3).** One bulk `LOGOUT_ALL_OTHER_DEVICES` event with counts, accepted in the revocation SQL transaction. No event when nothing transitioned.
>
> -   **Session renewal (D6).** After commit, the surviving current session may have its idle window renewed. This is a conditional update that never resurrects a terminal session.
>
> -   **Admin mode (I-5).** The cross-user administrative variant is deferred.
>
> -   **Security gate.** All revocations run inside the per-user SQL security gate.

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

No request-body DTO and no body is read. Authentication is the Bearer header only; the refresh cookie is never read or accepted on this route.

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface LogoutAllOtherSessionsResponseDto {
  revokedSessionCount: number;
}

interface LogoutAllOtherSessionsHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: LogoutAllOtherSessionsResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Other sessions logged out successfully",
  "traceId": "04793dfa-e95f-4ace-a5d5-9d5b7214c739",
  "data": {
    "revokedSessionCount": 3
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

Historical codes 1008, 1023 and 1026 are never returned. Authentication failures use 401/1020; authentication-validation dependency failure uses 503/1073. No request body is read, so 400/0001 is not returned by this route.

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

HTTP 429 / 1024

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1024",
  "message": "Logout-other-sessions request rate limit exceeded.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1025

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1025",
  "message": "Logout-other-sessions operation temporarily unavailable.",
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

Logout All Other Sessions

* * *

# 2\. Purpose

The Logout All Other Sessions API terminates every other active authenticated session belonging to the current user while preserving the session from which the request is made.

It is responsible for:

```text
Identifying the authenticated current user

Identifying the authenticated current session

Finding all other ACTIVE sessions for the same user

Revoking those other sessions

Revoking all active refresh-token families
associated with those sessions

Preserving the current session

Preserving the current refresh-token family

Preserving recognized devices

Publishing security/audit events
```

The endpoint supports the common user action:

```text
Log me out everywhere else
```

while keeping:

```text
This device / current session
```

authenticated.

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
POST /api/v1/identity/logout-others
```

* * *

# 9\. Authentication Requirement

```text
Authenticated Access Token Required
```

The authenticated principal must provide:

```text
Current user_id

Current session_id
```

The client must not submit either value as the authoritative identity/session context.

* * *

# 10\. Authorization Requirement

```text
None beyond authenticated self-service access
```

A user may terminate:

```text
their own other sessions
```

without an Authorization-module permission lookup.

The operation must never affect sessions belonging to another user.

* * *

# 11\. Required Permission

```text
None
```

* * *

# 12\. Applicable Scope

```text
Current User

excluding

Current Authenticated Session
```

* * *

# 13\. Step-Up MFA Requirement

Recommended baseline:

```text
No
```

The operation removes authenticated access rather than granting additional access.

If future security policy classifies mass session revocation as requiring fresh MFA, that can be added later through the standard step-up mechanism.

* * *

# 14\. Request Headers

Required:

```text
Authorization: Bearer <access-token>
```

Standard:

```text
x-correlation-id
```

This is a bearer-only self-service route. It has no unconditional Origin/Referer requirement and never returns 403/0005. The refresh cookie is not read and is never accepted as authentication. The server records the server-observed IP and sanitized User-Agent for audit/security telemetry.

```text
IP

User-Agent

Current Device Context
```

for audit/security telemetry.

* * *

# 15\. Request Body

Recommended:

```text
No Request Body
```

The target set must be derived entirely from:

```text
Authenticated user_id
+
Authenticated current session_id
```

Example:

```json
{}
```

or no body.

* * *

# 16\. Processing Flow

```text
Receive Request
        ↓
Global guard: authenticate access token, validate session (401/1020, 503/1073),
enforce must_change_password restriction (403/1043)
        ↓
Logout-others limiter: per IP and per user (429/1024 with Retry-After)
        ↓
Resolve user_id and current session_id from AuthenticatedPrincipal
        ↓
Begin Identity SQL transaction (READ COMMITTED)
        ↓
Enter the per-user security gate (lock-order step 2; the only lock this route takes)
        ↓
Conditionally revoke every ACTIVE session WHERE user_id = current user
AND session_id <> current session
(status REVOKED, revoked_at, revoked_by = user, revoke_reason USER_LOGOUT_ALL_OTHER_DEVICES)
        ↓
Revoke ACTIVE refresh tokens of exactly those sessions
(revoke_reason USER_LOGOUT_ALL_OTHER_DEVICES)
        ↓
If at least one session transitioned: accept one LOGOUT_ALL_OTHER_DEVICES
audit event in the same transaction
        ↓
Commit (lock timeout, deadlock or dependency failure → 503/1025; nothing changed)
        ↓
After commit: conditionally renew the surviving current session (§31A)
        ↓
Return revokedSessionCount
        ↓
Resolve:
user_id
current session_id
        ↓
Validate Current Session ACTIVE
        ↓
Find:
All ACTIVE sessions
WHERE user_id = current user
AND session_id <> current session
        ↓
Begin Identity Transaction
        ↓
For Each Target Session
        ↓
Session → REVOKED
        ↓
revoke_reason =
USER_LOGOUT_ALL_OTHER_DEVICES
        ↓
revoked_at = current UTC
        ↓
Revoke ACTIVE Refresh Tokens
for Target Session / Family
        ↓
Refresh revoke_reason =
USER_LOGOUT_ALL_OTHER_DEVICES
        ↓
Commit
        ↓
Publish Audit Event
        ↓
Return Count of Revoked Sessions
```

* * *

# 17\. Current Session Preservation

The current session must remain:

```text
ACTIVE
```

Example:

```text
Current:
S1

Other Active Sessions:
S2
S3
S4
```

Result:

```text
S1 → ACTIVE

S2 → REVOKED

S3 → REVOKED

S4 → REVOKED
```

This behavior is already defined in the current session model.

* * *

# 18\. Current Refresh Token Family

The refresh-token family associated with:

```text
Current Session
```

must remain:

```text
ACTIVE
```

The user must be able to continue using the current device normally.

Do not accidentally revoke all refresh tokens for the user.

Target revocation must be:

```text
All other sessions only
```

* * *

# 19\. Target Session Query

Conceptually:

```sql
SELECT *
FROM user_sessions
WHERE user_id = :currentUserId
  AND session_id <> :currentSessionId
  AND status = 'ACTIVE';
```

The exact repository implementation may differ.

The important security rule is:

```text
Current user ownership
+
Explicit current-session exclusion
```

* * *

# 20\. Session State Transition

Other active sessions transition:

```text
ACTIVE
    ↓
REVOKED
```

Do not use:

```text
LOGGED_OUT
```

for those sessions.

Reason:

```text
The user is initiating the operation,
but each target session is being remotely/forcibly terminated.
```

The session model distinguishes `REVOKED` from `LOGGED_OUT`.

* * *

# 21\. Session Revoke Reason

Use:

```text
IDENTITY_SESSION_REVOKE_REASON.USER_LOGOUT_ALL_OTHER_DEVICES
```

The constant exists and is permitted by the `user_sessions` revoke-reason CHECK constraint.

* * *

# 22\. Refresh Token Revocation

For each revoked target session:

```text
All ACTIVE refresh tokens / family
        ↓
REVOKED
```

Use:

```text
IDENTITY_REFRESH_REVOKE_REASON.USER_LOGOUT_ALL_OTHER_DEVICES
```

The constant exists and is permitted by the `refresh_tokens` revoke-reason CHECK constraint.

* * *

# 23\. Recognized Devices

This operation does not:

```text
Revoke Device

Delete Device

Forget Device
```

The corresponding:

```text
user_devices
```

records remain.

The user is terminating sessions, not revoking device recognition.

If the user wants to distrust/remove a device itself, use:

```text
DELETE /api/v1/identity/devices/{deviceId}
```

* * *

# 24\. Already-Inactive Sessions

Sessions already in:

```text
LOGGED_OUT

REVOKED

EXPIRED
```

should not be modified.

The operation targets:

```text
ACTIVE
```

sessions only.

Do not overwrite historical:

```text
revoke_reason

revoked_at

logged_out_at
```

values on already-terminal sessions.

* * *

# 25\. No Other Sessions Exist

If the user has no other active sessions:

```text
Target Count = 0
```

The endpoint should still return:

```text
200 OK
```

with:

```text
revokedSessionCount = 0
```

This makes the operation idempotent in effect and simplifies frontend behavior.

* * *

# 26\. Transaction Boundary

Recommended transaction:

```text
Begin Transaction

Begin Transaction (READ COMMITTED)

Enter the per-user security gate first

Conditionally revoke the other ACTIVE sessions

Revoke the ACTIVE refresh tokens of the revoked sessions

Accept the audit event (only when at least one session transitioned)

Commit

Revoke target sessions

Revoke target refresh-token families

Commit
```

The operation should avoid partial state such as:

```text
Session S2 → REVOKED
but its refresh token remains ACTIVE
```

or:

```text
Refresh token revoked
but session S3 remains ACTIVE
```

* * *

# 27\. Multi-Session Atomicity

There are two possible implementation approaches:

```text
A. One transaction for all target sessions

B. Controlled batch transactions with
   deterministic reconciliation
```

For the expected platform scale, I recommend:

```text
Single transaction
```

for one user's active sessions because the number of simultaneous sessions per user should be small.

That gives the strongest consistency with minimal complexity.

* * *

# 28\. Idempotency

This endpoint is:

```text
Idempotent in effect
```

Example:

```text
First Call:
S2, S3 revoked
count = 2

Second Call:
No other ACTIVE sessions
count = 0
```

Both are successful outcomes.

Repeated requests must not change the current session.

* * *

# 29\. Concurrency With New Login

Example:

```text
Request A:
Logout All Other Sessions

Request B:
Same user completes login on another device
```

The exact ordering determines whether the newly created session is affected.

The API should operate on sessions that are:

```text
ACTIVE at the transaction/query boundary
```

A session created after the operation commits may remain active.

This is acceptable.

If the product later requires:

```text
prevent any concurrent/new sessions during this operation
```

that would need a broader account-level security barrier, which is not part of the current design.

* * *

# 30\. Concurrency With Refresh

Refresh rotation and this operation serialize on the same per-user security gate, so the two safe orderings above are the only possible outcomes.

Required outcome:

```text
Once revocation commits,
no refresh token for a target session
may remain usable.
```

Possible safe orderings:

```text
Refresh commits first
    ↓
Logout-Others revokes the new ACTIVE token

or

Logout-Others commits first
    ↓
Refresh sees session != ACTIVE
    ↓
Refresh fails
```

The implementation must not permit a surviving refresh token after target-session revocation.

* * *

# 31\. Concurrency With Current Session Refresh

The current session is explicitly excluded.

**31A. Current-session activity renewal (D6).** A successful, explicitly requested logout-others may renew the surviving current session's idle window, but only after the revocation transaction commits. The renewal re-checks that the session is still ACTIVE, unexpired and bound as validated. It caps the idle expiry at the absolute expiry, and it never resurrects or extends a session that ended in the meantime. A failed or skipped renewal does not fail the request. The route is therefore not marked `@PassiveSessionRead()`.

* * *

# 32\. Success HTTP Status

```text
200 OK
```

* * *

# 33\. Success Message

Recommended:

```text
Other sessions logged out successfully
```

Decorator:

```typescript
@SuccessMessage('Other sessions logged out successfully')
```

* * *

# 34\. Success Response DTO

Recommended:

```typescript
class LogoutAllOtherSessionsResponseDto {
  revokedSessionCount: number;
}
```

* * *

# 35\. Example Controller Return

```json
{
  "revokedSessionCount": 3
}
```

* * *

# 36\. Example HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Other sessions logged out successfully",
  "traceId": "04793dfa-e95f-4ace-a5d5-9d5b7214c739",
  "data": {
    "revokedSessionCount": 3
  }
}
```

* * *

# 37\. Success When Nothing Needed Revocation

```json
{
  "httpStatus": 200,
  "message": "Other sessions logged out successfully",
  "traceId": "04793dfa-e95f-4ace-a5d5-9d5b7214c739",
  "data": {
    "revokedSessionCount": 0
  }
}
```

* * *

# 38\. Current Session Cookie / Token Behavior

The current session remains valid.

Therefore:

```text
Do Not Clear Current Web Refresh Cookie

Do Not Revoke Current Refresh Token Family

Do Not Clear Current Access Token

Do Not Redirect User To Login
```

The user continues using the application.

* * *

# 39\. Public Error Disclosure Principle

This is an authenticated self-service security API.

Frontend needs only to distinguish:

```text
Current session invalid

Operation rate limited

Operation temporarily unavailable
```

It does not need internal details of individual target-session failures.

* * *

# 40\. Recommended Public Application Error Codes

| App Code | HTTP | Meaning |
| --- | --- | --- |
| `1020` | `401` | Current authenticated session is no longer valid |
| `1043` | `403` | Password change required (restricted session) |
| `1024` | `429` | Logout-other-sessions requests rate limited (Retry-After) |
| `1025` | `503` | Logout-other-sessions operation temporarily unavailable |
| `1073` | `503` | Authentication validation temporarily unavailable (global guard) |

# 41\. Internal vs Public Failure Mapping

| Scenario | Internal Condition | HTTP | `appCode` | Public Message |
| --- | --- | --- | --- | --- |
| Access token missing | Authentication failure | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Access token invalid/expired | Authentication failure | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Current session revoked | Session invalid | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Current session expired | Session invalid | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Current user/device/security state invalid | Session validation failure | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Operation throttled | Rate limiter | `429` | `1024` | `Logout-other-sessions request rate limit exceeded.` |
| SQL/session/token persistence unavailable, lock timeout or deadlock victim | Operational failure | `503` | `1025` | `Logout-other-sessions operation temporarily unavailable.` |
| Current session restricted (must\_change\_password) | Restricted session | 403 | 1043 | Password change required |
| Authentication validation dependency unavailable | Guard dependency failure | 503 | 1073 | Authentication validation temporarily unavailable |

* * *

# 42\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | Public Message | `data` |
| --- | --- | --- | --- | --- |
| Current authentication invalid | `401` | `1020` | `Authenticated session is invalid or expired` | `[]` |
| Password change required | `403` | `1043` | `Password change required` | `[]` |
| Rate limited (Retry-After header) | `429` | `1024` | `Logout-other-sessions request rate limit exceeded.` | `[]` |
| Temporarily unavailable | `503` | `1025` | `Logout-other-sessions operation temporarily unavailable.` | `[]` |
| Authentication validation unavailable | `503` | `1073` | `Authentication validation temporarily unavailable` | `[]` |
| Payload too large | `413` | `0003` | `Request payload too large` | `[]` |
| Unexpected system failure | `500` | `0000` | `Unexpected system failure` | `[]` |

# 43\. Should Partial Success Be Exposed?

Recommended:

```text
No
```

Do not return:

```text
2 sessions revoked
1 failed
```

under normal implementation.

Because sessions and refresh tokens live in the same Identity persistence boundary, the operation should be transactionally consistent.

If the transaction fails:

```text
Return failure
```

rather than:

```text
Partial success response
```

* * *

# 44\. Audit Event

`LOGOUT_ALL_OTHER_DEVICES` is registered in `IDENTITY_AUDIT_EVENT_TYPE`. Emit exactly one event per request in which at least one session transitioned. A request that revokes nothing (count 0, including a retry) emits no transition event.

# 45\. Session-Level Audit

One bulk-action event, not one event per session (I-3). Do not additionally emit `SESSION_REVOKED` per session for this operation.

Metadata carries bounded counts and the revoke reason `USER_LOGOUT_ALL_OTHER_DEVICES`:

- `revokedSessionCount`;

- `revokedRefreshTokenCount`.

Do not put an unbounded list of session identifiers in metadata. Each affected session row keeps its own `revoke_reason`, `revoked_at` and `revoked_by`. Audit acceptance commits atomically with the revocation; verify it through the real Audit validator and the stored records.

# 46\. Audit Context

May include:

```text
actor_user_id

current_session_id

current_device_id

revoked_session_count

reason =
USER_LOGOUT_ALL_OTHER_DEVICES

IP / device context

correlation_id

result
```

Never include:

```text
Access Tokens

Refresh Tokens

Refresh Token Hashes
```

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

No modifications to:

```text
user_devices
```

are required.

* * *

# 48\. Constants Used

```text
IDENTITY_SESSION_STATUS.ACTIVE

IDENTITY_SESSION_STATUS.REVOKED

IDENTITY_REFRESH_TOKEN_STATUS.REVOKED

IDENTITY_SESSION_REVOKE_REASON.USER_LOGOUT_ALL_OTHER_DEVICES

IDENTITY_REFRESH_REVOKE_REASON.USER_LOGOUT_ALL_OTHER_DEVICES
```

* * *

# 49\. Configuration Used

New configuration (D7), environment-configurable and validated (positive integers):

- `IDENTITY_LOGOUT_OTHERS_RATE_LIMIT_PER_IP` (default 30);

- `IDENTITY_LOGOUT_OTHERS_RATE_LIMIT_PER_USER` (default 10);

- `IDENTITY_LOGOUT_OTHERS_RATE_LIMIT_WINDOW_SECONDS` (default 60).

Existing access-token, session and security configuration continues to apply.

The authenticated request pipeline continues to use existing:

```text
Access Token

Session

Security

Global Rate Limiting
```

configuration.

* * *

# 50\. Utilities / Services Used

```text
SessionService.logoutAllOtherDevices (session lifecycle; enters the security gate)
IdentitySecurityGate
RefreshTokenRepository.revokeBySessions (via SessionService)
IdentityAuditPublisher
Logout-others rate limiter (new; same pattern as IdentityContextRateLimiter)
AccessTokenGuard / SessionValidationService / AuthenticatedPrincipalBuilder (global guard)
SessionActivityInterceptor (post-commit renewal, §31A)
getUtcNow()
getCorrelationId()
```

# 51\. Security Considerations

The endpoint must:

```text
Derive current user from authenticated principal

Derive current session from authenticated principal

Never accept target user_id from client

Never accept current session_id from client

Exclude current session explicitly

Revoke refresh capability for every target session

Preserve current refresh capability

Preserve recognized devices

Perform operation transactionally

Audit the security action
```

* * *

# 52\. Logging Requirements

Operational logs may include:

```text
actor_user_id

current_session_id

revoked_session_count

traceId

operation result
```

Avoid logging full target-session lists unless operationally necessary.

Never log:

```text
Access Tokens

Refresh Tokens
```

* * *

# 53\. Rate Limiting

**Dedicated, distributed per-route limits (D7).** 30 requests per IP and 10 per user per 60 seconds (`IDENTITY_LOGOUT_OTHERS_RATE_LIMIT_*`).

- Exceeding either limit returns 429/1024 with a `Retry-After` header: whole seconds, rounded up, minimum 1.

- Keys are the server-observed IP and the validated user id, never a token or client-chosen header.

- Counters live in the shared throttler storage, which is distributed when that storage is.

- The route opts out of the platform default per-route throttle in favour of these limits.

# 54\. Swagger / OpenAPI

Document:

```text
200 Other Sessions Logged Out

200 Other Sessions Logged Out 401 1020 403 1043 413 0003 where globally reachable 429 1024 (Retry-After) 500 0000 503 1025 / 1073

413 Payload Too Large where globally reachable

429 Rate Limited

500 Generic System Error

503 Operation Temporarily Unavailable
```

No request body schema is required.

Swagger must document the actual success envelope.

* * *

# 55\. Example Request

```http
POST /api/v1/identity/logout-others
Authorization: Bearer <access-token>
x-correlation-id: 04793dfa-e95f-4ace-a5d5-9d5b7214c739
```

No body required.

* * *

# 56\. Developer Guidelines

## Exclude Current Session

Every target query must include:

```text
session_id != current_session_id
```

* * *

## Use REVOKED for Other Sessions

Do not use:

```text
LOGGED_OUT
```

for remotely terminated target sessions.

Use:

```text
REVOKED
```

with:

```text
USER_LOGOUT_ALL_OTHER_DEVICES
```

* * *

## Preserve Current Authentication

Do not:

```text
Clear Current Cookie

Revoke Current Refresh Token

Change Current Session Status
```

* * *

## Revoke Session + Refresh State Together

A target session must not remain refreshable after revocation.

* * *

## Do Not Revoke Devices

Session termination is not device revocation.

* * *

## Return Count, Not Session Details

The response needs only:

```text
revokedSessionCount
```

Detailed session state belongs to:

```text
GET /api/v1/identity/sessions
```

* * *

# 57\. API Summary

```text
API:
Logout All Other Sessions

HTTP:
POST /api/v1/identity/logout-others

Exposure:
PUBLIC

Authentication:
Required

Authorization:
None beyond self-service

Request Body:
None

Current Session:
Remains ACTIVE

Current Refresh Token:
Remains ACTIVE

Other ACTIVE Sessions:
REVOKED

Session Revoke Reason:
USER_LOGOUT_ALL_OTHER_DEVICES

Other Refresh Token Families:
REVOKED

Refresh Revoke Reason:
USER_LOGOUT_ALL_OTHER_DEVICES

Recognized Devices:
Preserved

Success:
200

Success Message:
Other sessions logged out successfully

Response:
revokedSessionCount

Invalid Current Session:
401 / 1020

Rate Limited:
429 / 1024 (30/IP, 10/user per 60 s; Retry-After)". Also add the line "Restricted session:
403 / 1043

Temporary Failure:
503 / 1025

Unexpected Failure:
500 / 0000

Audit:
LOGOUT_ALL_OTHER_DEVICES
```

* * *

# 58\. Final Principle

The endpoint must perform:

```text
Current User
        ↓
Find All Other ACTIVE Sessions
        ↓
REVOKE Them
        ↓
REVOKE Their Refresh Families
```

while explicitly preserving:

```text
Current Session

Current Refresh Token Family

Current Device

Other Recognized Device Records
```

The governing rule is:

```text
Log out everywhere else
        ≠
Log out current session
        ≠
Revoke devices
        ≠
Logout all sessions
```
