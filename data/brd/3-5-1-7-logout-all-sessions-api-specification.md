---
pageId: "89784404"
title: "3.5.1.7. Logout All Sessions API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-16T02:14:52.104Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/89784404/3.5.1.7.+Logout+All+Sessions+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.7. Logout All Sessions API Specification

> **Info**
>
> **Current approved contract — reconciled 2026-10-15 (Identity session/device reconciliation rev. 2: I-1, I-2, I-3, I-5, D7).** This reconciliation supersedes conflicting wording below and older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Publication defines the contract; it does not certify implementation, tests or deployment.
>
> **Approved guard error reuse.**
>
> -   Invalid authentication is returned by the global guard as 401/1020. 1026 retains its published historical meaning but is reserved and never returned.
>
> -   The global guard returns 503/1073 when authentication validation cannot complete.
>
> -   1027/1028 are this endpoint's throttling/unavailability codes.
>
> -   A current must\_change\_password restriction returns 403/1043; this route is not on the restricted allowlist.
>
>
> **2026-10-15 summary.**
>
> -   **Revoke reason (I-1).** The canonical reason for sessions and refresh tokens is `USER_LOGOUT_ALL_SESSIONS`. It requires new constants and a SQL CHECK-constraint migration. Historical `USER_LOGOUT_ALL_DEVICES` rows are preserved and not rewritten.
>
> -   **Devices.** Logout-all terminates sessions; it does not revoke recognized devices.
>
> -   **No Origin (I-2).** Bearer-only route: no unconditional Origin/Referer requirement and no 403/0005. After commit the refresh cookie is cleared using the exact issued cookie scope.
>
> -   **Rate limit (D7).** Dedicated distributed limits: 30 per IP and 10 per user per 60 s, returning 429/1027 with Retry-After.
>
> -   **Audit (I-3).** One bulk `LOGOUT_ALL_SESSIONS` event with counts.
>
> -   **Admin mode (I-5).** The administrative variant is deferred.

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

No request-body DTO and no body is read. Authentication is the Bearer header only; the refresh cookie is never read or accepted as authentication.

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface LogoutAllSessionsResponseDto {
  revokedSessionCount: number;
  reauthenticationRequired: true;
}

interface LogoutAllSessionsHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: LogoutAllSessionsResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "All sessions logged out successfully",
  "traceId": "36a26c72-f43e-458a-af83-169f5c0fdb11",
  "data": {
    "revokedSessionCount": 4,
    "reauthenticationRequired": true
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

HTTP 429 / 1027

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1027",
  "message": "Logout-all-sessions request rate limit exceeded.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1028

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1028",
  "message": "Logout-all-sessions operation temporarily unavailable.",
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

Logout All Sessions

* * *

# 2\. Purpose

The Logout All Sessions API terminates every active authenticated session belonging to the current user, including the session from which the request is made.

It is responsible for:

```text
Identifying the authenticated current user

Identifying all ACTIVE sessions belonging to that user

Revoking every ACTIVE session

Revoking all ACTIVE refresh-token families
associated with those sessions

Including the current session in revocation

Clearing the current Web refresh-token cookie

Publishing session-security audit events

Forcing full authentication before future access
```

Conceptually:

```text
Current User
    ↓
Session A — Current
Session B
Session C
Session D
    ↓
Revoke All
    ↓
A → REVOKED
B → REVOKED
C → REVOKED
D → REVOKED
```

After successful completion:

```text
No authenticated session belonging
to the user remains ACTIVE.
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
POST /api/v1/identity/logout-all
```

* * *

# 9\. Authentication Requirement

```text
Authenticated Access Token Required
```

The current authenticated identity must be established before the operation begins.

The backend derives:

```text
user_id

current session_id
```

from:

```text
AuthenticatedPrincipal
```

The client must not submit:

```text
userId

sessionId
```

to control the revocation scope.

* * *

# 10\. Authorization Requirement

```text
None beyond authenticated self-service access
```

A user may terminate:

```text
all of their own authenticated sessions
```

without an Authorization-module permission check.

The operation must never revoke another user's sessions.

* * *

# 11\. Required Permission

```text
None
```

* * *

# 12\. Applicable Scope

```text
All ACTIVE sessions
belonging to the current authenticated user
```

including:

```text
Current Session
```

* * *

# 13\. Step-Up MFA Requirement

Recommended baseline:

```text
No
```

The operation removes authenticated access rather than granting additional privilege.

After successful execution, the user must authenticate again anyway.

A future security policy may require fresh MFA before global session termination, but that is not required in the current baseline.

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

The refresh cookie is path-scoped to the refresh route (`IDENTITY_REFRESH_COOKIE_PATH`, default `/api/v1/identity/token/refresh`), so browsers normally do not send it to this route. It is never read here and never accepted as authentication. This is a bearer-only route: it has no unconditional Origin/Referer requirement and never returns 403/0005.

The server may derive:

```text
IP

User-Agent

Device Context
```

for security telemetry and audit.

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

or no body.

The backend determines the entire revocation scope from:

```text
AuthenticatedPrincipal.user_id
```

* * *

# 16\. Processing Flow

```text
Receive Request
        ↓
Global guard: authenticate, validate session (401/1020, 503/1073),
enforce must_change_password restriction (403/1043)
        ↓
Logout-all limiter: per IP and per user (429/1027 with Retry-After)
        ↓
Resolve user_id from AuthenticatedPrincipal
        ↓
Begin Identity SQL transaction (READ COMMITTED)
        ↓
Enter the per-user security gate (lock-order step 2; the only lock this route takes)
        ↓
Conditionally revoke every ACTIVE session of the user, including the current one
(REVOKED, revoked_at, revoked_by = user, revoke_reason USER_LOGOUT_ALL_SESSIONS)
        ↓
Revoke ACTIVE refresh tokens of exactly those sessions
(revoke_reason USER_LOGOUT_ALL_SESSIONS)
        ↓
Accept one LOGOUT_ALL_SESSIONS audit event in the same transaction
        ↓
Commit (lock timeout, deadlock or dependency failure → 503/1028; nothing changed; cookie kept)
        ↓
Clear the refresh cookie with the issued cookie scope
        ↓
Return revokedSessionCount + reauthenticationRequired = true
        ↓
Frontend clears local authentication state; user must sign in again
        ↓
Validate Current Session
        ↓
Find All ACTIVE Sessions
WHERE user_id = current user
        ↓
Begin Identity Transaction
        ↓
For Each ACTIVE Session
        ↓
Session → REVOKED
        ↓
revoked_at = current UTC
        ↓
revoke_reason =
USER_LOGOUT_ALL_SESSIONS
        ↓
Revoke ACTIVE Refresh Tokens
for Session / Token Family
        ↓
refresh revoke_reason =
USER_LOGOUT_ALL_SESSIONS
        ↓
Commit
        ↓
Clear Current Web Refresh Cookie
        ↓
Publish Audit Event
        ↓
Return Success
        ↓
Frontend Clears Local Authentication State
        ↓
User Must Sign In Again
```

* * *

# 17\. Difference From Logout Current Session

```text
POST /identity/logout
```

affects:

```text
Current Session Only
```

and uses:

```text
Session → LOGGED_OUT
```

Whereas:

```text
POST /identity/logout-all
```

affects:

```text
Every ACTIVE Session
```

and should use:

```text
Session → REVOKED
```

because sessions other than the current one are being forcibly invalidated as part of a broader security action.

For consistency, all sessions affected by this API—including the current session—should receive the same:

```text
REVOKED
+
USER_LOGOUT_ALL_SESSIONS
```

lifecycle classification.

* * *

# 18\. Difference From Logout All Other Sessions

```text
POST /identity/logout-others
```

preserves:

```text
Current Session
+
Current Refresh Token Family
```

Whereas:

```text
POST /identity/logout-all
```

preserves:

```text
No Active Session
```

After `logout-all`:

```text
Current Session → REVOKED

Other Sessions → REVOKED

All Refresh Families → REVOKED
```

* * *

# 19\. Session Selection

Conceptually:

```sql
SELECT *
FROM user_sessions
WHERE user_id = :currentUserId
  AND status = 'ACTIVE';
```

Unlike:

```text
logout-others
```

there is **no**:

```text
session_id <> current_session_id
```

condition.

The current session is intentionally included.

* * *

# 20\. Session State Transition

Every target session transitions:

```text
ACTIVE
    ↓
REVOKED
```

Do not use:

```text
LOGGED_OUT
```

for the overall global revocation operation.

The existing session model defines `REVOKED` for forced/security-driven termination and …distinguishes it from explicit single-session normal logout.

* * *

# 21\. New Session Revoke Reason Required

Add to:

```text
IDENTITY_SESSION_REVOKE_REASON
```

the value:

```text
USER_LOGOUT_ALL_SESSIONS
```

Recommended description:

```text
User explicitly terminated all active sessions,
including the current authenticated session.
```

This is semantically different from:

```text
USER_LOGOUT_ALL_OTHER_DEVICES
```

**Implementation (I-1).**

- Add `USER_LOGOUT_ALL_SESSIONS` to `IDENTITY_SESSION_REVOKE_REASON`.

- In a new forward-only migration, add it to `CK_user_sessions_revoke_reason`.

- `USER_LOGOUT_ALL_DEVICES` stays in the constant set and in the CHECK constraint as a historical value. Rows already recorded with it are preserved and never rewritten, and new logout-all writes never use it.

* * *

# 22\. New Refresh Revoke Reason Required

Add to:

```text
IDENTITY_REFRESH_REVOKE_REASON
```

the value:

```text
USER_LOGOUT_ALL_SESSIONS
```

Recommended description:

```text
Refresh token was revoked because the user
explicitly terminated all authenticated sessions,
including the current session.
```

The existing constants already distinguish current logout and logout-all-other-devices, …so this additional reason completes the set.

* * *

# 23\. Refresh Token Revocation

For every affected session:

```text
All ACTIVE refresh tokens
        ↓
REVOKED
```

including the token family associated with the current session.

After the transaction:

```text
No current-user refresh token family
associated with an ACTIVE session
may remain usable.
```

* * *

# 24\. Current Session Refresh Token

Unlike:

```text
logout-others
```

the current refresh-token family must also be revoked.

For Web:

```text
Current Refresh Cookie
    → cleared
```

For Mobile:

```text
Client deletes refresh token
from secure local storage
```

* * *

# 25\. Current Access Token

The access token itself remains a signed JWT until its:

```text
exp
```

but it is no longer usable because:

```text
sid
    ↓
user_sessions
    ↓
status = REVOKED
```

Protected requests must therefore reject it during normal session validation.

This relies on the existing Identity session-validation contract, …which validates session state beyond JWT signature alone (3.5.1.I1).

* * *

# 26\. Recognized Devices

This API does not revoke:

```text
user_devices
```

records.

The user is terminating:

```text
Sessions
```

not:

```text
Device Recognition
```

Therefore:

```text
Laptop device → remains recognized

iPad device → remains recognized

Mobile device → remains recognized
```

but all authenticated sessions on them are terminated.

Device revocation remains a separate API:

```text
DELETE /api/v1/identity/devices/{deviceId}
```

* * *

# 27\. Already-Terminal Sessions

Sessions already:

```text
LOGGED_OUT

REVOKED

EXPIRED
```

should not be modified.

Do not overwrite their existing:

```text
status

revoke_reason

revoked_at

logged_out_at
```

history.

The target set is:

```text
ACTIVE sessions only
```

* * *

# 28\. Transaction Boundary

Because:

```text
user_sessions

refresh_tokens
```

share the Identity persistence boundary, the global session termination should be transactional.

Recommended:

```text
Begin Transaction

"Enter the per-user security gate (first lock), then conditionally revoke all ACTIVE sessions for the current user". Append after the block: "Audit acceptance commits in the same transaction. This operation does not reduce user eligibility, so it does not take security:protected-administration ."

Mark all target sessions REVOKED

Set revoked_at

Set revoke_reason

Revoke all ACTIVE refresh-token families
for those sessions

Commit
```

* * *

# 29\. Why Session and Refresh State Must Be Atomic

Avoid:

```text
Sessions REVOKED
but some refresh tokens still ACTIVE
```

because a refresh race could potentially recreate authenticated access.

Also avoid:

```text
Refresh tokens REVOKED
but session records remain ACTIVE
```

because session-state reporting would become incorrect.

The security state should move together.

* * *

# 30\. Expected Transaction Size

For one user, the number of simultaneously active sessions is expected to be small.

Therefore a single Identity database transaction is appropriate.

There is no need to introduce:

```text
Asynchronous batch processing
```

for normal user logout-all behavior.

* * *

# 31\. Idempotency

The endpoint is:

```text
Idempotent in effect
```

However, there is an important nuance.

The first request authenticates using the current ACTIVE session and revokes it.

Therefore a repeated request using the same access token will normally fail authentication before reaching the endpoint because:

```text
Current Session = REVOKED
```

This is expected.

From a state perspective:

```text
All sessions are already revoked
```

so the desired outcome has already been achieved.

* * *

# 32\. Successful Client Behavior

After receiving:

```text
200 OK
```

the frontend should immediately:

```text
Clear Access Token

Clear Authenticated Application State

Clear Cached Identity / Authorization Context

Navigate to Login
```

For Web, the backend also clears the refresh cookie.

* * *

# 33\. Web Cookie Clearing

After commit only, clear the configured refresh cookie (`IDENTITY_REFRESH_COOKIE_NAME`, default `ib_refresh`) with the exact attributes it was issued with: `Path` (`IDENTITY_REFRESH_COOKIE_PATH`), `SameSite`, `Secure` and `HttpOnly`.

The current implementation issues the cookie host-only, with no `Domain` attribute, so clearing also sets no `Domain`. If a `Domain` attribute is ever introduced, issuing and clearing must change together.

Clearing the cookie does not make cookie-only authentication acceptable on this or any bearer route. On failure (no commit) the cookie is not cleared.

# 34\. Mobile Token Cleanup

For native mobile applications:

```text
Server
    → revokes all sessions / refresh tokens

Client
    → deletes access token
    → deletes refresh token from secure storage
```

The mobile client must not keep retrying token refresh after a successful logout-all.

* * *

# 35\. Concurrency With Refresh

Refresh rotation and logout-all serialize on the same per-user security gate, so only the two safe orderings above can occur.

Example:

```text
Request A:
logout-all

Request B:
refresh current session
```

Required outcome:

```text
After logout-all commits,
no refresh token created for that user/session
may remain valid.
```

Safe ordering:

```text
Refresh commits first
        ↓
logout-all includes newly active refresh token
and revokes it
```

or:

```text
logout-all commits first
        ↓
refresh sees session REVOKED
        ↓
refresh fails
```

* * *

# 36\. Concurrency With Other Session Refreshes

The same rule applies to:

```text
Laptop Refresh

iPad Refresh

Mobile Refresh
```

running concurrently.

After the logout-all transaction commits:

```text
No previously existing user session may regain
valid refresh capability.
```

* * *

# 37\. Concurrency With New Login

A new authentication flow may race with logout-all.

If another device completes a brand-new login **after** logout-all commits, that new session may exist.

This API revokes:

```text
All ACTIVE sessions at the operation boundary
```

It does not establish an account-level:

```text
block future login
```

flag.

If product/security later requires:

```text
Terminate all sessions
AND prevent new logins temporarily
```

that is a separate security-control feature.

* * *

# 38\. Success HTTP Status

```text
200 OK
```

* * *

# 39\. Success Message

Recommended:

```text
All sessions logged out successfully
```

Decorator:

```typescript
@SuccessMessage('All sessions logged out successfully')
```

* * *

# 40\. Success Response DTO

Recommended:

```typescript
class LogoutAllSessionsResponseDto {
  revokedSessionCount: number;

  reauthenticationRequired: true;
}
```

* * *

# 41\. Example Controller Return

```json
{
  "revokedSessionCount": 4,
  "reauthenticationRequired": true
}
```

* * *

# 42\. Example HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "All sessions logged out successfully",
  "traceId": "36a26c72-f43e-458a-af83-169f5c0fdb11",
  "data": {
    "revokedSessionCount": 4,
    "reauthenticationRequired": true
  }
}
```

* * *

# 43\. Why Return `reauthenticationRequired`

For this API:

```text
reauthenticationRequired
```

is always:

```text
true
```

because the current session is included in the revocation.

This makes the client contract explicit:

```text
Logout All Sessions
        ↓
Clear Local State
        ↓
Go To Login
```

It may be omitted if your frontend already treats successful `logout-all` deterministically, but keeping it makes the response intention clear.

* * *

# 44\. Public Error Disclosure Principle

This is an authenticated self-service security operation.

Frontend needs to distinguish primarily:

```text
Current authentication invalid

Operation rate limited

Operation temporarily unavailable
```

Detailed internal session/token revocation failures remain server-side.

* * *

# 45\. Recommended Public Application Error Codes

| App Code | HTTP | Public Meaning |
| --- | --- | --- |
| `1020` | `401` | Current authenticated session is no longer valid |
| `1043` | `403` | Password change required (restricted session) |
| `1027` | `429` | Logout-all requests rate limited (Retry-After) |
| `1028` | `503` | Logout-all operation temporarily unavailable |
| `1073` | `503` | Authentication validation temporarily unavailable (global guard) |

# 46\. Internal vs Public Failure Mapping

| Scenario | Internal Condition | HTTP | `appCode` | Public Message |
| --- | --- | --- | --- | --- |
| Access token missing | Authentication failure | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Access token invalid/expired | Authentication failure | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Current session revoked | Session invalid | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Current session expired | Session invalid | `401` | `1020` | `Authenticated session is invalid or expired.` |
| User/device/session security state invalid | Session validation failure | `401` | `1020` | `Authenticated session is invalid or expired.` |
| Logout-all throttled | Rate limiter | `429` | `1027` | `Logout-all-sessions request rate limit exceeded.` |
| SQL/session/token persistence unavailable, lock timeout or deadlock victim | Operational failure | `503` | `1028` | `Logout-all-sessions operation temporarily unavailable.` |
| Current session restricted (must\_change\_password) | Restricted session | 403 | 1043 | Password change required |
| Authentication validation dependency unavailable | Guard dependency failure | 503 | 1073 | Authentication validation temporarily unavailable |

* * *

# 47\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | Public Message | `data` |
| --- | --- | --- | --- | --- |
| Current authentication invalid | `401` | `1020` | `Authenticated session is invalid or expired` | `[]` |
| Password change required | `403` | `1043` | `Password change required` | `[]` |
| Logout-all rate limited (Retry-After header) | `429` | `1027` | `Logout-all-sessions request rate limit exceeded.` | `[]` |
| Logout-all temporarily unavailable | `503` | `1028` | `Logout-all-sessions operation temporarily unavailable.` | `[]` |
| Authentication validation unavailable | `503` | `1073` | `Authentication validation temporarily unavailable` | `[]` |
| Payload too large | `413` | `0003` | `Request payload too large` | `[]` |
| Unexpected system failure | `500` | `0000` | `Unexpected system failure` | `[]` |

# 48\. Partial Success

Recommended:

```text
Do not expose partial success.
```

Example undesirable outcome:

```text
Session A revoked

Session B revoked

Session C failed

Session D revoked
```

Instead, use the Identity transaction so session/token state remains consistent.

If the transaction fails:

```text
Return failure

Do not claim logout-all succeeded
```

* * *

# 49\. Audit Event

`LOGOUT_ALL_SESSIONS` is registered in `IDENTITY_AUDIT_EVENT_TYPE`.

to:

The current audit-event constant catalogue includes:

A dedicated event is useful because:

means:

whereas:

is a broader security action.

* * *

# 50\. Recommended Audit Constant Description

```text
LOGOUT_ALL_SESSIONS
```

Description:

```text
Records that the authenticated user explicitly
terminated all active sessions, including the
current session, requiring full reauthentication.
```

* * *

# 51\. Audit Granularity

Recommended baseline:

```text
1 LOGOUT_ALL_SESSIONS
```

user-action event containing:

```text
actor_user_id

current_session_id

revoked_session_count

reason

correlation_id

timestamp

result
```

Exactly one `LOGOUT_ALL_SESSIONS` event per request that transitions at least one session (I-3). Do not also emit per-session `SESSION_REVOKED` events.

Metadata carries the reason `USER_LOGOUT_ALL_SESSIONS` and bounded counts, with no unbounded session-id list:

- `revokedSessionCount`;

- `revokedRefreshTokenCount`.

Audit acceptance commits with the revocation transaction.

```text
SESSION_REVOKED
```

per session if detailed lifecycle-level audit is required.

That should be an explicit Audit-volume decision rather than automatic duplication.

* * *

# 52\. Audit Context

Audit may contain:

```text
actor_user_id

current_session_id

current_device_id

revoked_session_count

reason =
USER_LOGOUT_ALL_SESSIONS

IP context

device context

correlation_id

result
```

Never include:

```text
Access Token

Refresh Token

Refresh Token Hash

Credentials
```

* * *

# 53\. Entities Used

```text
user_sessions

refresh_tokens
```

Contextually:

```text
users

user_devices
```

No device rows should be modified.

* * *

# 54\. Constants Used

After the recommended additions:

```text
IDENTITY_SESSION_STATUS.ACTIVE

IDENTITY_SESSION_STATUS.REVOKED

IDENTITY_REFRESH_TOKEN_STATUS.REVOKED

IDENTITY_SESSION_REVOKE_REASON.USER_LOGOUT_ALL_SESSIONS

IDENTITY_REFRESH_REVOKE_REASON.USER_LOGOUT_ALL_SESSIONS

IDENTITY_AUDIT_EVENT_TYPE.LOGOUT_ALL_SESSIONS
```

* * *

# 55\. Configuration Used

New configuration (D7), validated positive integers:

- `IDENTITY_LOGOUT_ALL_RATE_LIMIT_PER_IP` (default 30);

- `IDENTITY_LOGOUT_ALL_RATE_LIMIT_PER_USER` (default 10);

- `IDENTITY_LOGOUT_ALL_RATE_LIMIT_WINDOW_SECONDS` (default 60).

Existing access-token, session, refresh-cookie (`IDENTITY_REFRESH_COOKIE_*`) and audit configuration continues to apply.

The API relies on existing:

```text
Access Token Validation

Session Validation

Refresh Token Lifecycle

Global Rate Limiting

Audit
```

configuration.

* * *

# 56\. Utilities / Services Used

```text
SessionService.logoutAll (enters the security gate)
IdentitySecurityGate
IdentityAuditPublisher
Logout-all rate limiter (new; same pattern as IdentityContextRateLimiter)
RefreshCookie.clear (after commit)
AccessTokenGuard / SessionValidationService / AuthenticatedPrincipalBuilder
getUtcNow()
getCorrelationId()
```

# 57\. Security Considerations

The endpoint must:

```text
Derive user from authenticated principal

Never accept target user_id

Include current session

Revoke all other ACTIVE sessions

Revoke every associated refresh-token family

Clear current Web refresh cookie

Preserve recognized device records

Prevent refresh races from restoring access

Perform operation transactionally

Audit the global logout action

Require full authentication afterward
```

* * *

# 58\. Logging Requirements

Operational logs may include:

```text
user_id

current_session_id

revoked_session_count

traceId

operation result
```

Never log:

```text
Access Token

Refresh Token

Refresh Token Hash
```

* * *

# 59\. Rate Limiting

**Dedicated, distributed per-route limits (D7).** 30 requests per IP and 10 per user per 60 seconds (`IDENTITY_LOGOUT_ALL_RATE_LIMIT_*`).

- Exceeding either limit returns 429/1027 with a `Retry-After` header (whole seconds, minimum 1).

- Keys are the server-observed IP and the validated user id.

- The route opts out of the platform default per-route throttle.

# 60\. Swagger / OpenAPI

Document:

```text
200 (Set-Cookie clears the refresh cookie) 401 1020 403 1043 413 0003 where globally reachable 429 1027 (Retry-After) 500 0000 503 1028 / 1073

401 Current Session Invalid

413 Payload Too Large where globally reachable

429 Rate Limited

500 Generic System Error

503 Operation Temporarily Unavailable
```

No request-body schema is required.

The success schema must represent the final HTTP envelope.

* * *

# 61\. Example Request

```http
POST /api/v1/identity/logout-all
Authorization: Bearer <access-token>
x-correlation-id: 36a26c72-f43e-458a-af83-169f5c0fdb11
```

No request body.

* * *

# 62\. Example Success Response

```json
{
  "httpStatus": 200,
  "message": "All sessions logged out successfully",
  "traceId": "36a26c72-f43e-458a-af83-169f5c0fdb11",
  "data": {
    "revokedSessionCount": 4,
    "reauthenticationRequired": true
  }
}
```

* * *

# 63\. Example Invalid Session Response

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1020",
  "message": "Authenticated session is invalid or expired.",
  "traceId": "36a26c72-f43e-458a-af83-169f5c0fdb11",
  "data": []
}
```

* * *

# 64\. Example Temporary Failure

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1028",
  "message": "Logout-all-sessions operation temporarily unavailable.",
  "traceId": "36a26c72-f43e-458a-af83-169f5c0fdb11",
  "data": []
}
```

* * *

# 65\. Developer Guidelines

## Include Current Session

Unlike:

```text
logout-others
```

this endpoint must not exclude:

```text
current_session_id
```

* * *

## Use REVOKED for Global Session Termination

Use:

```text
REVOKED
+
USER_LOGOUT_ALL_SESSIONS
```

for every active session affected by this action.

* * *

## Revoke Refresh Tokens Together

No revoked session should retain refresh capability.

* * *

## Clear Current Refresh Cookie

Because the current session is terminated, the Web cookie must be cleared.

* * *

## Preserve Devices

Do not interpret:

```text
Logout All Sessions
```

as:

```text
Revoke All Devices
```

* * *

## Force Reauthentication

After success:

```text
No current access/refresh state
should permit continued authentication.
```

* * *

## Protect Against Refresh Races

A concurrent refresh must not recreate usable authentication after logout-all commits.

* * *

# 66\. API Summary

```text
API:
Logout All Sessions

HTTP:
POST /api/v1/identity/logout-all

Exposure:
PUBLIC

Authentication:
Required

Authorization:
None beyond self-service

Request Body:
None

Current Session:
REVOKED

Other ACTIVE Sessions:
REVOKED

Session Revoke Reason:
USER_LOGOUT_ALL_SESSIONS

All Refresh Families:
REVOKED

Refresh Revoke Reason:
USER_LOGOUT_ALL_SESSIONS

Current Access Token:
No longer usable through session validation

Web Refresh Cookie:
Cleared

Recognized Devices:
Preserved

Full Reauthentication:
Required

Success:
200

Success Message:
All sessions logged out successfully

Response:
revokedSessionCount
reauthenticationRequired = true

Invalid Current Session:
401 / 1020

Rate Limited:
429 / 1027 (30/IP, 10/user per 60 s; Retry-After)". Add "Restricted session:
403 / 1043

Temporary Failure:
503 / 1028

Unexpected Failure:
500 / 0000

Audit:
LOGOUT_ALL_SESSIONS
```

* * *

# 67\. Final Principle

Logout All Sessions performs:

```text
Current User
        ↓
Find All ACTIVE Sessions
        ↓
REVOKE Every Session
        ↓
REVOKE Every Associated Refresh Family
        ↓
Clear Current Refresh Cookie
        ↓
Reject Current Access Token Through Session Validation
        ↓
Require Full Login + MFA
```

while preserving:

```text
User Account

Recognized Devices

Historical Session Records

Historical Refresh-Token Records
```

The governing distinction is:

```text
Logout Current
    → current session only

Logout All Other Sessions
    → everything except current

Logout All Sessions
    → everything including current
```
