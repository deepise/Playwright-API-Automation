---
pageId: "104562692"
title: "3.5.1.11. Change Password API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-17T07:24:02.369Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/104562692/3.5.1.11.+Change+Password+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.11. Change Password API Specification

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.
>
> **Amendment —** 2026-10-17

# Approved Change Password contract

Global guard uses 401/1020. Current password incorrect: 400/1037; policy/history rejection: 400/1034; rate limit: 429/1038; unavailable: 503/1039. Current password, newPassword and confirmPassword are required; enforce current plus previous three password history. No additional MFA or revokeOtherSessions option is introduced.

Allow this operation in a valid mandatory-password-change restricted session. One SQL transaction updates the credential/hash/version/history, clears must\_change\_password, invalidates outstanding password-reset and older activation contexts, revokes all sessions including the current session and all refresh capabilities, and persists durable audit/notification obligations. Clear the cookie after commit; issue no replacement tokens. Response data is {passwordChanged:true, loginRequired:true, sessionsRevoked:true}.

* * *

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface ChangePasswordRequestDto { currentPassword: string; newPassword: string; confirmPassword: string; }
```

### Request JSON

```json
{
  "currentPassword": "<current-password>",
  "newPassword": "<policy-compliant-password>",
  "confirmPassword": "<same-password>"
}
```

### Response DTO

```typescript
interface ChangePasswordResponseDto {
  passwordChanged: true;
  loginRequired: true;
  sessionsRevoked: true;
}

interface ChangePasswordHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: ChangePasswordResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Password changed successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "passwordChanged": true,
    "loginRequired": true,
    "sessionsRevoked": true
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

HTTP 400 / 1037

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1037",
  "message": "Current password is incorrect",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1038

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1038",
  "message": "Too many password change attempts",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1039

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1039",
  "message": "Password change temporarily unavailable",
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

Change Password

* * *

# 2\. Purpose

Allow an already authenticated, eligible user to replace their existing password after proving knowledge of the current password. Enforce the centralized password policy, current + previous three password-history restriction, credential-version security controls, and session/refresh-token revocation policy.

```text
Authenticated session + current password → Validate policy/history → Change password → Security-state update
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

Authenticated HTTP endpoint; no public signup or recovery-token authority.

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
POST /api/v1/identity/password/change
```

* * *

# 9\. Authentication Requirement

```text
Bearer access token (valid JWT)
Validated ACTIVE server-side user session
```

Validate session status, idle/absolute expiry, device state and credential version; JWT signature alone is insufficient.

* * *

# 10\. Authorization Requirement

```text
Authenticated user acting on their own credential
```

The user ID must come from the authenticated principal, never the request DTO. No role/permission check is required for self-service change.

* * *

# 11\. Required Permission

```text
None beyond authenticated self-service identity
```

* * *

# 12\. Applicable Scope

```text
Current authenticated user only
```

* * *

# 13\. Step-Up MFA Requirement

Baseline: current password reauthentication within a valid MFA-authenticated session. The existing index does not define a separate step-up MFA challenge for this API. If bank policy requires fresh MFA, enforce an approved step-up contract before changing the password; do not silently treat the original login MFA as a fresh step-up.

* * *

# 14\. Request Headers

```text
Authorization: Bearer <access-token>
Content-Type: application/json
x-correlation-id: <optional UUID>
```

Use server-observed IP and authenticated session context.

* * *

# 15\. Response Headers

```text
x-correlation-id
Cache-Control: no-store
```

Must match response traceId.

* * *

# 16\. Request DTO

*Superseded historical request shape: no revokeOtherSessions field is accepted; sending it returns 400 / 0001. Change Password always revokes every session and refresh capability, including the current session.*

```text
class ChangePasswordRequestDto {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

{
  "currentPassword": "<current-password>",
  "newPassword": "<new-password>",
  "confirmPassword": "<new-password>"
}
```

revokeOtherSessions is an explicit proposed API choice implementing the documented optional logout-other-devices behavior. It must be adopted consistently by frontend and backend; default true is recommended for banking security.

* * *

# 17\. currentPassword

Required plaintext secret supplied only in the request. Verify against user\_credentials.password\_hash using the approved Argon2id verifier. Never compare plaintext or log the value.

* * *

# 18\. newPassword

Required. Enforce the centralized Identity password policy; do not invent endpoint-specific complexity or length rules.

* * *

# 19\. confirmPassword

Required. Must match newPassword; never persist.

* * *

# 20\. revokeOtherSessions

*Superseded historical request shape: no revokeOtherSessions field is accepted; sending it returns 400 / 0001. Change Password always revokes every session and refresh capability, including the current session.*

Optional boolean. Recommended default true. true revokes every other session and associated refresh tokens. false requests preservation of other sessions, subject to centrally approved security policy. This flag cannot override mandatory revocation after a credential-version change.

* * *

# 21\. Field Validation Summary

*Superseded historical request shape: no revokeOtherSessions field is accepted; sending it returns 400 / 0001. Change Password always revokes every session and refresh capability, including the current session.*

| Field | Required | Validation |
| --- | --- | --- |
| currentPassword | Yes | Nonempty string |
| newPassword | Yes | Shared password policy |
| confirmPassword | Yes | Equals newPassword |
| revokeOtherSessions | No | Boolean; default true |
| userId / sessionId | No | Never accepted from client |

Use global ValidationPipe whitelist=true, forbidNonWhitelisted=true.

* * *

# 22\. Authenticated Principal

Resolve user\_id and session\_id from validated JWT/session principal. Reject missing, revoked, expired or stale-credential sessions.

* * *

# 23\. User Eligibility

User must be ACTIVE and permitted to authenticate. Enforce existing security restrictions, lockout and any mandatory password-change state according to shared policy.

* * *

# 24\. Current Password Verification

Use the Argon2id password verifier against the current credential. Failed checks must not mutate password history or reset security counters. Apply abuse throttling and approved failed-reauthentication policy.

* * *

# 25\. Password Policy

Use the shared policy from initial credential establishment, Reset Password, and other credential mutations.

* * *

# 26\. Password History Rule

```text
Candidate must differ from:
1. Current password
2. Previous password #1
3. Previous password #2
4. Previous password #3
```

Verify candidate against each salted Argon2id hash. Never compare password hashes for string equality.

* * *

# 27\. Credential Version and Session Consistency

*Historical conditional/session-preservation wording below is superseded for the first release: clear must\_change\_password and revoke all sessions and refresh capabilities, including the current session. No user-selectable preservation or session rebinding is supported; fresh Login + MFA is required.*

Every successful password change increments user\_credentials.credential\_version. Existing session validation must not continue accepting old-version sessions. This creates an important compatibility constraint: preserving the current session (or other sessions) requires an explicit, secure credential-version migration/rebinding design. Without such a design, revoke all sessions and require fresh Login + MFA. A boolean preference alone must never bypass version invalidation.

* * *

# 28\. Session Policy Decision

*Historical conditional/session-preservation wording below is superseded for the first release: clear must\_change\_password and revoke all sessions and refresh capabilities, including the current session. No user-selectable preservation or session rebinding is supported; fresh Login + MFA is required.*

| Mode | Condition | Outcome |
| --- | --- | --- |
| Secure baseline (recommended) | No implemented version-rebinding mechanism | Revoke ALL sessions and refresh tokens; require fresh Login + MFA |
| Optional keep-current-session | Only with approved atomic current-session rebind and token reissue | Current session may remain; other sessions revoked |
| Optional keep-other-sessions | Only with approved secure rebinding of every preserved session | Preservation is possible only if the platform explicitly supports it |

The entity document permits asking whether to log out other devices, but does not mandate that behavior. Treat optional preservation as a future policy decision, not an implicit guarantee.

* * *

# 29\. Request Flag Interpretation

*Superseded historical request shape: no revokeOtherSessions field is accepted; sending it returns 400 / 0001. Change Password always revokes every session and refresh capability, including the current session.*

Until the platform implements secure session rebinding, revokeOtherSessions is advisory only and MUST NOT imply preservation. Recommended implementation: omit this optional field from the first release and enforce all-session revocation, or explicitly reject false if it is accepted by DTO. Do not silently ignore false. This specification documents the proposed field and the safe first-release behavior.

* * *

# 30\. Processing Flow

Verify the current password with Argon2id and check policy plus current/previous-three password history before the transaction. The conditional update must prove that the verified credential generation is still current. Credential comparison does not replace account, session or device validation at the mutation boundary. Commit password history, credential changes, invalidations, all session/token revocations and durable obligations atomically.

```text
Validate authenticated access token and session
→ Validate DTO and rate limit
→ Resolve ACTIVE user and current credential
→ Verify currentPassword with Argon2id
→ Check new password policy + current/previous 3 history
→ Generate new Argon2id hash
→ BEGIN SQL TRANSACTION
→ Revalidate current account, session and device eligibility under the shared security concurrency policy
→ Conditionally update credential using the credential_version verified before the transaction (stale generation: 401/1020)
→ Insert old current hash into password history
→ Update current hash/password_changed_at/credential_version
→ Invalidate outstanding password-reset requests
→ Revoke sessions + refresh tokens under approved policy
→ Persist durable audit + notification outbox obligation
→ COMMIT
→ Return success; require fresh Login + MFA (baseline)
```

* * *

# 31\. Password Hashing

```text
Argon2id; approved shared parameters
New unique random salt on every new hash
Never SHA-256 human passwords
```

* * *

# 32\. Password History Persistence

Insert the old current password hash into user\_password\_history with the old credential\_version, password\_set\_at, superseded\_at and approved change\_reason (USER\_CHANGE). Preserve the existing history retention and ordering model.

* * *

# 33\. Credential Update

*Historical conditional/session-preservation wording below is superseded for the first release: clear must\_change\_password and revoke all sessions and refresh capabilities, including the current session. No user-selectable preservation or session rebinding is supported; fresh Login + MFA is required.*

```text
user_credentials.password_hash = new Argon2id hash
user_credentials.hash_algorithm = ARGON2ID
user_credentials.password_changed_at = UTC now
user_credentials.credential_version += 1
user_credentials.must_change_password = false (only if approved policy conditions met)
user_credentials.updated_at = UTC now
```

Do not reset unrelated security counters without a documented policy.

* * *

# 34\. Password Reset Request Invalidation

Invalidate outstanding PENDING/VERIFIED password\_reset\_requests for this user when their credential changes; leave terminal requests unchanged.

* * *

# 35\. Current Session Handling

*Historical conditional/session-preservation wording below is superseded for the first release: clear must\_change\_password and revoke all sessions and refresh capabilities, including the current session. No user-selectable preservation or session rebinding is supported; fresh Login + MFA is required.*

First-release secure baseline: revoke the current session along with all other sessions and associated refresh tokens. The response must not promise the existing access token remains valid.

* * *

# 36\. Other Session Handling

*Historical conditional/session-preservation wording below is superseded for the first release: clear must\_change\_password and revoke all sessions and refresh capabilities, including the current session. No user-selectable preservation or session rebinding is supported; fresh Login + MFA is required.*

First-release secure baseline: revoke all other sessions and refresh tokens. Optional user-selectable preservation can be introduced only with an explicit session-rebinding and credential-version policy.

* * *

# 37\. Refresh Token Revocation

Revoke all outstanding refresh-token families for revoked sessions using approved Identity reason constants. A pre-change refresh token must not mint a new access token.

* * *

# 38\. Access Token Invalidation

Access tokens are stateless but session/credential-version validation must reject them after the change. Do not rely solely on short access-token expiry.

* * *

# 39\. SQL Transaction Boundary

Verify the current password with Argon2id and check policy plus current/previous-three password history before the transaction. The conditional update must prove that the verified credential generation is still current. Credential comparison does not replace account, session or device validation at the mutation boundary. Commit password history, credential changes, invalidations, all session/token revocations and durable obligations atomically.

```text
BEGIN TRANSACTION
  Revalidate current account, session and device eligibility under the shared security concurrency policy
  Conditionally update credential using the credential_version verified before the transaction (stale generation: 401/1020)
  Archive prior password hash
  Update Argon2id hash and credential version
  Invalidate outstanding reset requests
  Revoke sessions and refresh tokens
  Write durable audit/outbox records
COMMIT
```

Do not call Cosmos DB, Notifications or Azure ACS inside the SQL transaction.

* * *

# 40\. Concurrency Protection

Use row\_version, conditional updates and/or locks to prevent stale overwrites, concurrent password changes, and refresh-token races. Exactly one mutation of a given credential version may succeed.

* * *

# 41\. Failed Current Password

Return a generic incorrect-current-password error for an authenticated caller; do not reveal password hashes or account lockout internals. Apply throttling and approved reauthentication failure tracking.

* * *

# 42\. Password Policy / History Rejection

Return a safe password-policy failure without identifying which previous password matched. Do not log candidate passwords.

* * *

# 43\. Rate Limiting

Use the approved authenticated credential-change throttling policy keyed to trusted user/session/IP context. Do not invent numerical limits or use raw passwords in rate-limit keys.

* * *

# 44\. Idempotency

Not idempotent. After successful change the current session is revoked in the secure baseline, so retries must authenticate again. Concurrent duplicate requests cannot both change the credential.

* * *

# 45\. Success HTTP Status

```text
200 OK
```

* * *

# 46\. Success Message

```text
Password changed successfully
@SuccessMessage('Password changed successfully')
```

* * *

# 47\. Success Response DTO

```text
class ChangePasswordResponseDto {
  passwordChanged: true;
  loginRequired: true;
  sessionsRevoked: true;
}
```

These values describe the first-release all-session-revocation baseline. Do not return passwords, hashes, or replacement tokens.

* * *

# 48\. HTTP Success Response

```text
{
  "httpStatus": 200,
  "message": "Password changed successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "passwordChanged": true,
    "loginRequired": true,
    "sessionsRevoked": true
  }
}
```

* * *

# 49\. Authentication Failure

Missing/invalid access token or invalidated session follows the platform standard 401 authentication error contract; do not allocate a new Identity appCode when the same public meaning already has one.

* * *

# 50\. Public Application Error Codes

**Developer Note — Identity appCode Allocation**

For public errors marked To be allocated, implementation must assign the next available incremental Identity-specific appCode from the existing centralized error-code catalogue in source code and register it in error-codes.md. Reuse a code only when its public meaning is identical. Never reuse for different meanings or renumber published codes. Preserve the HTTP status and safe public mappings documented here.

| Scenario | HTTP | appCode | Public meaning |
| --- | --- | --- | --- |
| DTO validation | 400 | 0001 | Validation failed |
| Unauthenticated/invalid session | 401 | Existing authentication code | Authentication required |
| Incorrect current password | 400 | 1037 | Current password is incorrect |
| New password policy/history rejection | 400 | 1034 | Password does not meet policy or history requirements |
| Credential change rate limited | 429 | 1038 | Too many password change attempts |
| Request payload too large | 413 | 0003 | Platform standard |
| Security-state persistence unavailable | 503 | 1039 | Password change temporarily unavailable |
| Unexpected failure | 500 | 0000 | Platform standard |

* * *

# 51\. Internal vs Public Failure Mapping

| Internal reason | Public outcome |
| --- | --- |
| CURRENT\_PASSWORD\_MISMATCH | Generic current-password error |
| PASSWORD\_REUSE / PASSWORD\_POLICY\_FAILURE | Generic password-policy error |
| SESSION\_REVOKED / CREDENTIAL\_VERSION\_STALE | Existing unauthenticated error |
| SQL\_UNAVAILABLE | Generic 503 |
| PASSWORD\_CHANGED | 200 success |

* * *

# 52\. Validation Error Example

```text
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": ["confirmPassword must match newPassword"]
}
```

Do not echo submitted password values.

* * *

# 53\. Frontend Localization Contract

Frontend uses httpStatus + appCode, not developer-facing message. On success, clear in-memory access token and redirect to Login because the current session is revoked in the baseline.

* * *

# 54\. Entities Used

| Entity | Operation |
| --- | --- |
| users | Account eligibility |
| user\_credentials | Current Argon2id hash and credential version |
| user\_password\_history | History verifier + old hash archive |
| user\_sessions | Revoke authenticated sessions |
| refresh\_tokens | Revoke refresh token families |
| password\_reset\_requests | Invalidate pending recovery tokens |
| audit\_events (Cosmos) | Security audit via durable outbox |

* * *

# 55\. Configuration Used

Reuse approved Identity password policy, Argon2id settings, password-history depth (current + previous three), rate limits, session and refresh-token revocation constants. Do not invent new configuration names without updating the configuration catalogue.

* * *

# 56\. Services / Utilities

```text
ChangePasswordService
PasswordHasher (Argon2id)
PasswordPolicyValidator
PasswordHistoryValidator
IdentitySessionRevocationService
IdentityAuditPublisher
NotificationService
getClientIp()
getRequestCorrelationId()
getUtcNow()
```

* * *

# 57\. Audit Events

```text
PASSWORD_CHANGED: changes [{field: 'credential_version', before, after}]; metadata {sessionsRevoked}
PASSWORD_CHANGE_FAILED: incorrect current password (CURRENT_PASSWORD_MISMATCH) or password-policy failure (PASSWORD_POLICY_FAILURE); nothing changed
PASSWORD_REUSE_REJECTED: matches the current or one of the previous three passwords (PASSWORD_REUSE); nothing changed
```

SESSIONS\_REVOKED\_AFTER\_PASSWORD\_CHANGE is not published; revocation is recorded in PASSWORD\_CHANGED metadata (sessionsRevoked).

Use the approved event catalogue and durable audit outbox. Do not introduce an unregistered audit event name without catalogue approval.

* * *

# 58\. Audit Context

Include internal user\_id, session\_id, correlation\_id, UTC time, outcome, credential version before/after (as a changes\[\] entry on credential\_version, never as metadata keys) and session revocation summary (metadata sessionsRevoked). Never log current/new/confirmed passwords, Argon2id hashes or salts.

* * *

# 59\. Security Notification

Durably queue the approved password-changed security notification after successful mutation, with asynchronous delivery. Provider delivery failure does not undo the credential change.

* * *

# 60\. Security Considerations

```text
HTTPS only
Authenticated, ACTIVE session required
Verify current password with Argon2id
Check current + previous 3 passwords
Use secure hash and random salt
Increment credential version
Invalidate pending reset tokens
Revoke all sessions/tokens unless secure rebind is approved
No secret logging or token issuance
Durable audit and notification obligations
```

* * *

# 61\. Swagger / OpenAPI

```text
200 Password Changed
400 DTO Validation
400 Incorrect Current Password
400 Password Policy/History Rejection
401 Authentication Required/Invalid Session
413 Payload Too Large
429 Rate Limit
500 Generic Failure
503 Password Change Temporarily Unavailable
```

* * *

# 62\. Example Request

*Superseded historical request shape: no revokeOtherSessions field is accepted; sending it returns 400 / 0001. Change Password always revokes every session and refresh capability, including the current session.*

```text
POST /api/v1/identity/password/change
Authorization: Bearer <access-token>
Content-Type: application/json

{
  "currentPassword": "<current-password>",
  "newPassword": "<new-password>",
  "confirmPassword": "<new-password>"
}
```

* * *

# 63\. Example Success Response

*Historical conditional/session-preservation wording below is superseded for the first release: clear must\_change\_password and revoke all sessions and refresh capabilities, including the current session. No user-selectable preservation or session rebinding is supported; fresh Login + MFA is required.*

```text
{
  "httpStatus": 200,
  "message": "Password changed successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {"passwordChanged": true, "loginRequired": true, "sessionsRevoked": true}
}
```

* * *

# 64\. Developer Guidelines

Derive user/session only from validated principal. Never accept userId. Verify current password before changing. Enforce centralized policy and previous-three history. Increment credential\_version and make all existing authentication state invalid in the first-release baseline. Use SQL transaction, concurrency protection, durable audit and notification. Do not return replacement tokens. Allocate incremental Identity appCodes from centralized catalogue. Keep authorization roles/scopes out of credential mutation.

* * *

# 65\. API Summary

```text
API: Change Password
HTTP: POST /api/v1/identity/password/change
Exposure: PUBLIC, authenticated
Auth: Bearer JWT + ACTIVE session
Current Password: Required
Password Hashing: Argon2id
Password History: Current + previous 3
Credential Version: Incremented
Pending Reset Requests: Invalidated
Sessions/Refresh Tokens: All revoked (secure first-release baseline)
Automatic Reauthentication: No
Success: 200; passwordChanged=true, loginRequired=true, sessionsRevoked=true
appCodes: centralized incremental Identity catalogue
Audit: durable
Security notification: queued
```

* * *

# 66\. Final Principle

*Historical conditional/session-preservation wording below is superseded for the first release: clear must\_change\_password and revoke all sessions and refresh capabilities, including the current session. No user-selectable preservation or session rebinding is supported; fresh Login + MFA is required.*

Authenticated password change must verify the existing secret, enforce the full password policy, and invalidate any authentication state made stale by credential-version change. Session preservation is permitted only with an explicitly approved secure rebind design; it must never happen accidentally.
