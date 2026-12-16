---
pageId: "105676807"
title: "3.5.1.21. Revoke Session API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-16T02:23:37.548Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105676807/3.5.1.21.+Revoke+Session+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.21. Revoke Session API Specification

**Table of Contents**

> **Info**
>
> **Approved design contract — reconciled 2026-10-15 (Identity session/device reconciliation rev. 2: I-2, I-3, I-5, D5 and the terminal-target rule).** Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. This reconciliation supersedes conflicting wording below.
>
> -   **Admin mode (I-5).** HTTP is self-service only for this release; the cross-user administrative interface is deferred. Transaction-aware revocation primitives remain for trusted Identity workflows, with no unrestricted system bypass.
>
> -   **No Origin (I-2).** Bearer-only route: no unconditional Origin/Referer requirement and no 403/0005. Revoking the caller's own current session clears the refresh cookie after commit with the exact issued scope.
>
> -   **Audit (D5).** `SESSION_REVOKED` uses the new Identity audit resource type `USER_SESSION`.
>
> -   **Terminal targets.** An owned already-terminal target returns 200 after authentication and ownership checks, with history preserved and surviving active descendants repaired.
>
> -   **Retry caveat.** A retry after revoking one's own current session normally fails the guard with 401/1020.
>
>
> Required code changes remain implementation work.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface RevokeSessionParamsDto { sessionId: string; } // No JSON body for self-service HTTP
```

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface RevokeSessionResponseDto { sessionId: string; revoked: true; currentSessionRevoked: boolean; loginRequired: boolean; }

interface RevokeSessionHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: RevokeSessionResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Session revoked",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "revoked": true,
    "currentSessionRevoked": false,
    "loginRequired": false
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

HTTP 404 / 1064

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "1064",
  "message": "Session not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1065

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1065",
  "message": "Session revocation rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1066

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1066",
  "message": "Session revocation temporarily unavailable",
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

Revoke Session

# 2\. Purpose

Revoke a selected owned session and its refresh capabilities atomically. Trusted Identity workflows reuse the same transaction-aware revocation primitive in-process. A cross-user administrative interface is deferred (I-5).

# 3\. Interface Type

HTTP API (self-service). Trusted Identity workflows reuse the same transaction-aware primitive in-process.

# 4\. API Exposure

PUBLIC (authenticated) in this release. A cross-module administrative application port is deferred (I-5).

# 5\. Primary Consumer

React Web Application.

# 6\. Transport

HTTP / REST externally; in-process calls only inside Identity; no self-HTTP calls.

# 7\. HTTP Method

DELETE

# 8\. Endpoint

`DELETE /api/v1/identity/sessions/{sessionId}`

# 9\. Authentication Requirement

Global APP\_GUARD; signature, RS256, issuer, audience, expiry and required claims followed by authoritative user/session/device/credential validation. Invalid authentication returns 401 / 1020.

# 10\. Authorization Requirement

Self ownership only. The administrative mode (SESSION.REVOKE with resolved scope and step-up) is deferred (I-5).

# 11\. Required Permission

None for own Identity/security-resource operation; administrative permissions are separate.

# 12\. Applicable Scope

Only resources owned by principal.userId

# 13\. Step-Up MFA Requirement

No extra step-up for the self-service baseline.

# 14\. Request Headers

Authorization: Bearer <access-token>

x-correlation-id: optional UUID. Use server-observed IP and sanitized User-Agent. This is a bearer-only route. It has no unconditional Origin/Referer requirement and never returns 403/0005. The refresh cookie is never read or accepted as authentication.

# 15\. Response Headers

x-correlation-id matches traceId; Cache-Control: no-store. Retry-After is included for cooldown/rate-limit rejection where a safe delay is known. No sensitive state in headers.

# 16\. Path and Query Parameters

| Field | Required | Validation |
| --- | --- | --- |
| sessionId | Yes | UUID in path; owner derived from authenticated principal |

# 17\. Request DTO

```typescript
interface RevokeSessionParamsDto { sessionId: string; } // No JSON body for self-service HTTP
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Owner boundary

HTTP is own-session only and needs no SESSION.REVOKE permission. UUID knowledge is insufficient. No body flag, targetUserId or requested reason can switch to admin mode.

# 20\. Internal administrative mode

**Deferred (I-5).** No cross-user administrative interface ships in this release. When it is designed, it must require SESSION.REVOKE, resolved resource scope and step-up freshness through Authorization, with no arbitrary principal impersonation or unvalidated system bypass. Trusted Identity workflows (password change/reset, device revocation) keep using the transaction-aware revocation primitives in-process.

# 21\. Atomic security state

Inside one READ COMMITTED SQL transaction, enter the per-user security gate first. This is the only lock taken: session revocation does not reduce user eligibility, so it does not take `security:protected-administration`. Revoke every active refresh token associated with the session; never convert USED tokens back to ACTIVE or delete replay evidence.

# 22\. Reason mapping

Self other-session revoke uses session reason USER\_LOGOUT\_OTHER\_DEVICE; refresh reason USER\_LOGOUT\_OTHER\_DEVICE. Self current-session explicit revoke uses session SECURITY\_POLICY and refresh SESSION\_REVOKED in this baseline; it is distinct from normal Logout’s LOGGED\_OUT transition. (The administrative ADMIN\_REVOKED mapping applies only once the deferred administrative mode is designed.)

# 23\. Terminal targets

**When 200 is returned.** An owned target already in REVOKED, LOGGED\_OUT or EXPIRED returns 200 with `revoked: true`, meaning no usable target remains. This happens only after normal authentication and the ownership check. A foreign or unknown id is always 404/1064.

**History.** The original status, `revoked_at`, `revoked_by`, `revoke_reason` and `logged_out_at` are preserved. LOGGED\_OUT is never relabelled REVOKED.

**Repair.** Within the same gate-protected transaction, any refresh token still ACTIVE under the terminal session is revoked. Only those actual repair transitions are audited; a no-op retry emits no event.

**Response flags.** For a terminal target, `currentSessionRevoked` and `loginRequired` are `false`, because a terminal session cannot be the authenticated caller.

# 24\. Current-session removal

The current session can be explicitly revoked.

- **Cookie.** After commit, clear the refresh cookie with the exact issued scope: name `IDENTITY_REFRESH_COOKIE_NAME`, `Path`, `SameSite`, `Secure` and `HttpOnly`. The current implementation sets no `Domain`.

- **Response.** Return `currentSessionRevoked: true` and `loginRequired: true`.

- **Access token.** It becomes unusable at the next guard check.

- **Lost response.** The browser may keep the cookie, but the server refuses it.

# 25\. Restricted user

Under the approved allowlist this route returns 403/1043 for must\_change\_password; restricted user uses Logout Current Session when available. Do not accidentally widen the restricted allowlist through generic self-service logic.

# 26\. Refresh race

Serialize refresh issuance with revocation through the same session/user credential gate and conditional checks. No new active refresh token may commit after the revocation wins.

# 27\. No device removal

Revoking a session leaves its recognized device ACTIVE and other sessions untouched. Device revocation is a separate capability.

# 28\. Processing Flow

1. The global guard authenticates (401/1020, 503/1073) and enforces the restriction (403/1043). Then the D7 per-IP and per-user limiter runs (429/1065 with Retry-After).

2. Validate `sessionId` as a UUID (400/0001). Resolve a session owned by the caller in any status; missing or foreign returns 404/1064.

3. Begin the transaction and enter the per-user security gate.

4. Branch on the target's status:

    - If ACTIVE, conditionally set REVOKED with `revoked_at`, `revoked_by` and the §22 reason, then revoke all of its ACTIVE refresh tokens.

    - If terminal, preserve it and repair any ACTIVE refresh tokens.

5. In the same transaction, accept a `SESSION_REVOKED` audit event for the actual transition (resource `USER_SESSION`), then commit. A lock timeout, deadlock or dependency failure returns 503/1066 and nothing changes.

6. If the target was the caller's session, clear the cookie and return `loginRequired: true`.

# 29\. Rate Limiting

D7 settings: `IDENTITY_SESSION_REVOKE_RATE_LIMIT_PER_IP` (30), `IDENTITY_SESSION_REVOKE_RATE_LIMIT_PER_USER` (10) and `IDENTITY_SESSION_REVOKE_RATE_LIMIT_WINDOW_SECONDS` (60). Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 30\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 31\. Transaction Boundary

Single SQL transaction for session and refresh-capability revocation plus durable audit. Cookie clearing happens only after commit.

# 32\. Concurrency

Use the same per-user security gate and lock order as token refresh/Login MFA/device/password workflows. Idempotent duplicate revocations produce no duplicate lifecycle events.

# 33\. Idempotency and Retry

A repeated request for an owned terminal target returns 200 only while the caller's own session is still valid. Do not promise unconditional 200 retries: if the caller revoked their own current session, a retry with that session normally fails the guard with 401/1020, as expected. A no-op emits no duplicate lifecycle event.

# 34\. Success HTTP Status

200 OK.

# 35\. Success Message

`Session revoked`

`@SuccessMessage('Session revoked')`

# 36\. Success Response DTO

```typescript
interface RevokeSessionResponseDto { sessionId: string; revoked: true; currentSessionRevoked: boolean; loginRequired: boolean; }
```

# 37\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Session revoked",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "revoked": true,
    "currentSessionRevoked": false,
    "loginRequired": false
  }
}
```

# 38\. Public Application Error Codes

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Structural validation | 400 | 0001 | Validation failed |
| Invalid/expired authentication | 401 | 1020 | Authenticated session is invalid or expired |
| Authentication dependency failure | 503 | 1073 | Authentication validation temporarily unavailable |
| Mandatory password-change restriction | 403 | 1043 | Password change required |
| Missing/not owned | 404 | 1064 | Session not found |
| Throttle | 429 | 1065 | Session revocation rate limit exceeded |
| Dependency failure | 503 | 1066 | Session revocation temporarily unavailable |
| Unexpected system failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 39\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 40\. Failure Example

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "1064",
  "message": "Session not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

# 41\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 42\. Entities Used

user\_sessions: conditional REVOKED; refresh\_tokens: revoke active family capabilities for target session; user\_credentials/user\_devices: concurrency and current eligibility reads; durable audit.

# 43\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 44\. Configuration Used

- **Constants (not configuration):** `IDENTITY_SESSION_REVOKE_REASON` and `IDENTITY_REFRESH_REVOKE_REASON`.

- **Configuration, cookie:** `IDENTITY_REFRESH_COOKIE_NAME`, `_PATH`, `_SAME_SITE`, `_SECURE` and `_HTTP_ONLY` (no Domain setting exists).

- **Configuration, rate limit:** `IDENTITY_SESSION_REVOKE_RATE_LIMIT_PER_IP`, `_PER_USER` and `_WINDOW_SECONDS`.

# 45\. Services and Utilities

SessionService (revocation primitive, security gate), RefreshTokenRepository.revokeBySessions, IdentityAuditPublisher and RefreshCookie. AuthorizationPort is not used until the administrative mode is designed (deferred).

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 46\. Audit Events

The event's resource is the revoked session: `resourceType` `USER_SESSION` and `resourceId` = session id (D5). No shared or Identity resource-type equivalent exists today; see "Verified existing behaviour". The device is carried as context, not as the resource. Audit acceptance commits with the revocation. Register and test the exact Audit mapping. Terminal repair uses approved audit context; do not include refresh-token identifiers/verifiers unnecessarily.

# 47\. Audit Context

Use trusted actor/target/resource IDs, UTC time, traceId/correlationId, safe normalized reason and actual transition outcome. Durable event IDs/idempotency keys prevent duplicate publication; no Cosmos calls occur while holding the SQL transaction. Verify events against the merged Audit validation contract.

# 48\. Notifications and Delivery

No new notification is required by this response. Existing domain obligations, if invoked, use registered templates and durable dispatch; no synchronous provider call may weaken the transaction guarantee.

# 49\. Cookie Behavior

No cookie is issued. Only when the caller's own session is revoked, the refresh cookie is cleared after commit using the exact issued name, `Path`, `SameSite`, `Secure` and `HttpOnly` (no `Domain` is set by the current implementation). The refresh token never appears in JSON.

# 50\. Token Transport

No bearer/refresh token is returned by these remaining endpoints under approved D2. Future normal Login MFA/Refresh retain web access token in response and HttpOnly refresh cookie; this batch does not introduce mobile transport.

# 51\. Security Considerations

HTTPS; no-store; purpose isolation; UTC expiry; request-time lifecycle checks; single-use security artifacts; database-enforced concurrency. No raw secret/token/verifier in logs, traces, metrics, response or Audit. Redact token-bearing routes/activation URLs at proxy/APM and use Referrer-Policy: no-referrer.

# 52\. Browser CSRF and CORS

Bearer-only self-service route. It has no unconditional Origin/Referer requirement and never returns 403/0005 (I-2). Clearing the cookie does not make cookie-only authentication acceptable.

# 53\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 54\. Example Request

`DELETE /api/v1/identity/sessions/{sessionId}` with `Authorization: Bearer <access-token>`. No JSON body and no Origin header.

# 55\. Verification and Acceptance Criteria

- Cross-user session ID is indistinguishable from missing.

- All active refresh capabilities are revoked atomically.

- Refresh/revoke race cannot leave a new active token.

- Current-session removal clears matching cookie and makes token fail guard.

- Other sessions/device remain recognized; duplicate transition emits one audit event.

Also test:

- a malformed UUID (400/0001);

- the restricted session (403/1043);

- throttling (429/1065 with Retry-After);

- dependency failure or lock timeout (503/1066, nothing changed);

- an owned terminal target returns 200 with preserved history, repairs ACTIVE refresh tokens, and emits no event on a no-op retry;

- a retry after revoking one's own current session gets 401/1020;

- a refresh/revoke race on real SQL;

- the stored `SESSION_REVOKED` record (resource `USER_SESSION`) passes the real Audit validator.

Tests listed here are implementation requirements, not tests executed on a repository.

Tests listed here are implementation requirements, not tests executed on a repository.

# 56\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 57\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 58\. API Summary

Revoke Session: `DELETE /api/v1/identity/sessions/{sessionId}`. Revoke a selected owned session and its refresh capabilities atomically. Cross-user administrative use is deferred (I-5).

# 59\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.
