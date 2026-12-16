---
pageId: "105742375"
title: "3.5.1.20. List Active Sessions API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-16T02:23:30.062Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105742375/3.5.1.20.+List+Active+Sessions+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.20. List Active Sessions API Specification

**Table of Contents**

> **Info**
>
> **Approved design contract — reconciled 2026-10-15 (Identity session/device reconciliation rev. 2: I-2, I-5 and the passive-read rule).** Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. This reconciliation supersedes conflicting wording below.
>
> -   **No Origin.** Bearer-only self-service read: no Origin/Referer requirement and no 403/0005.
>
> -   **Passive read.** The route is `@PassiveSessionRead()` and never extends idle expiry.
>
> -   **Admin view (I-5).** HTTP is self-only; any cross-user administrative view is deferred.
>
> -   **Example fix.** The example `deviceId` is corrected.
>
>
> Required code changes remain implementation work.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface ListActiveSessionsQueryDto { page?: number; limit?: number; }
```

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface ActiveSessionDto {
  sessionId: string; deviceId: string; deviceName: string | null;
  startedAt: string; lastActivityAt: string;
  absoluteExpiresAt: string; idleExpiresAt: string | null; isCurrent: boolean;
}
// data: ActiveSessionDto[]; meta: { page: number; limit: number; total: number }

interface ListActiveSessionsHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: ActiveSessionDto[];
  meta: { page: number; limit: number; total: number };
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Active sessions retrieved",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "deviceId": "3c9b2f61-5a0e-4d7b-9f2a-8e6d1c4b7a20",
      "deviceName": "Office browser",
      "startedAt": "2026-10-10T06:55:00.000Z",
      "lastActivityAt": "2026-10-10T06:55:00.000Z",
      "absoluteExpiresAt": "2026-10-11T06:55:00.000Z",
      "idleExpiresAt": "2026-10-10T07:25:00.000Z",
      "isCurrent": true
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1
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

HTTP 429 / 1062

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1062",
  "message": "Session list rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1063

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1063",
  "message": "Session list temporarily unavailable",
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

List Active Sessions

# 2\. Purpose

List only the current user’s presently usable sessions with safe device context and current-session indication, without exposing refresh-token material or another user’s session history.

# 3\. Interface Type

HTTP API

# 4\. API Exposure

PUBLIC — exposed HTTP does not mean unauthenticated.

# 5\. Primary Consumer

React Web Application

# 6\. Transport

HTTP / REST externally

# 7\. HTTP Method

GET

# 8\. Endpoint

`GET /api/v1/identity/sessions`

# 9\. Authentication Requirement

Global APP\_GUARD; signature, RS256, issuer, audience, expiry and required claims followed by authoritative user/session/device/credential validation. Invalid authentication returns 401 / 1020.

# 10\. Authorization Requirement

Self ownership only. A cross-user administrative session view (SESSION.READ with resolved scope) is deferred and not part of this release (I-5).

# 11\. Required Permission

None for own Identity/security-resource operation; administrative permissions are separate.

# 12\. Applicable Scope

Only resources owned by principal.userId

# 13\. Step-Up MFA Requirement

No extra step-up for the self-service baseline.

# 14\. Request Headers

Authorization: Bearer <access-token>

x-correlation-id: optional UUID. Use server-observed IP and sanitized User-Agent. This is a bearer-only read. It has no Origin/Referer requirement and never returns 403/0005. Cookies are neither read nor accepted as authentication.

# 15\. Response Headers

x-correlation-id matches traceId; Cache-Control: no-store. Retry-After is included for cooldown/rate-limit rejection where a safe delay is known. No sensitive state in headers.

# 16\. Path and Query Parameters

| Field | Required | Validation |
| --- | --- | --- |
| page | No | Positive integer; default 1; approved maximum 10000 |
| limit | No | Integer 1–100; default 20 |

# 17\. Request DTO

```typescript
interface ListActiveSessionsQueryDto { page?: number; limit?: number; }
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Self-service authority

No SESSION.READ permission is required for viewing own sessions; that permission governs another user’s administrative view. Query userId, tenantId and arbitrary sort/filter expressions are not accepted.

# 20\. Active means usable

Require status=ACTIVE, now < absolute\_expires\_at, idle expiry absent or now < idle\_expires\_at, ACTIVE device, current credential generation and eligible user. The predicate mirrors the session-validation contract (3.5.1.I1): the session's device is ACTIVE, the session's `credential_version` equals the user's current credential version, and the user is eligible as I1 defines.

# 21\. Pagination

Default page=1/limit=20; max limit=100. Order started\_at DESC, session\_id DESC. COUNT and page use the same owner/eligibility predicate and UTC snapshot; empty pages return data=\[\] and the true total.

# 22\. Current indicator

isCurrent compares server session ID to the validated principal, never a client parameter. Multiple sessions on the same device remain distinct rows.

# 23\. Safe output

Return only identifiers needed for revocation, nullable device name, UTC activity/expiry and current indication. No refresh hashes, family IDs, credential generation, raw headers, IP or exact location in this baseline.

# 24\. Read side effects

The route is marked `@PassiveSessionRead()`. Neither the caller's session nor any listed session has its activity timestamp or idle expiry changed. The list performs no lazy expiry writes: stale rows are filtered out, and expiry is recorded by the existing expiry paths. The list never reactivates a terminal session.

# 25\. Administrative separation

A cross-user administrative listing (SESSION.READ, resolved resource scope, step-up metadata) is deferred (I-5). This HTTP endpoint remains self-only, and no unrestricted system bypass is introduced. This HTTP endpoint remains self-only.

# 26\. Racing revocation

A returned session may be revoked immediately afterward; list success is not proof it will still be usable. Subsequent protected requests always validate persisted state.

# 27\. Processing Flow

1. 1.  The global guard authenticates (401/1020, 503/1073) and rejects the mandatory-password-change restriction (403/1043). The route is passive and uses the D7 per-IP and per-user limiter (429/1062 with Retry-After) instead of the platform default throttle.

2. Build mandatory owner predicate from validated user ID.

3. Filter usable ACTIVE sessions by user/device/security generation and authoritative expiry.

4. Apply deterministic order and pagination; compute total with the identical predicate.

5. Return safe session DTOs and metadata.

# 28\. Rate Limiting

D7 settings: `IDENTITY_SESSION_LIST_RATE_LIMIT_PER_IP` (120), `IDENTITY_SESSION_LIST_RATE_LIMIT_PER_USER` (60) and `IDENTITY_SESSION_LIST_RATE_LIMIT_WINDOW_SECONDS` (60). They are environment-configurable and validated. Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 29\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 30\. Transaction Boundary

Page and count are read in one READ COMMITTED transaction under the same predicate and one request-time UTC instant. No session creation or revocation is part of the list endpoint. no session creation or revocation is part of the list endpoint.

# 31\. Concurrency

Read predicates include request-time expiry and current generation. Data/count use one snapshot or equivalent documented consistency; revocation after snapshot is enforced on future requests.

# 32\. Idempotency and Retry

Safe repeated read; no session lifetime renewal from periodic list polling.

# 33\. Success HTTP Status

200 OK.

# 34\. Success Message

`Active sessions retrieved`

`@SuccessMessage('Active sessions retrieved')`

# 35\. Success Response DTO

```typescript
interface ActiveSessionDto {
  sessionId: string; deviceId: string; deviceName: string | null;
  startedAt: string; lastActivityAt: string;
  absoluteExpiresAt: string; idleExpiresAt: string | null; isCurrent: boolean;
}
// data: ActiveSessionDto[]; meta: { page: number; limit: number; total: number }
```

# 36\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Active sessions retrieved",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "deviceId": "3c9b2f61-5a0e-4d7b-9f2a-8e6d1c4b7a20",
      "deviceName": "Office browser",
      "startedAt": "2026-10-10T06:55:00.000Z",
      "lastActivityAt": "2026-10-10T06:55:00.000Z",
      "absoluteExpiresAt": "2026-10-11T06:55:00.000Z",
      "idleExpiresAt": "2026-10-10T07:25:00.000Z",
      "isCurrent": true
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1
  }
}
```

# 37\. Public Application Error Codes

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Structural validation | 400 | 0001 | Validation failed |
| Invalid/expired authentication | 401 | 1020 | Authenticated session is invalid or expired |
| Authentication dependency failure | 503 | 1073 | Authentication validation temporarily unavailable |
| Mandatory password-change restriction | 403 | 1043 | Password change required |
| List throttle | 429 | 1062 | Session list rate limit exceeded |
| Dependency failure | 503 | 1063 | Session list temporarily unavailable |
| Unexpected system failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 38\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 39\. Failure Example

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1062",
  "message": "Session list rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

# 40\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 41\. Entities Used

user\_sessions joined to current users, user\_credentials and user\_devices for eligibility; no refresh-token or MFA-verifier projection.

# 42\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 43\. Configuration Used

`IDENTITY_SESSION_IDLE_TIMEOUT_MINUTES` and absolute-session policy; `IDENTITY_SESSION_LIST_RATE_LIMIT_PER_IP`, `_PER_USER` and `_WINDOW_SECONDS`; pagination bounds page 1–10000 and limit 1–100 (default 20).

# 44\. Services and Utilities

- SessionService plus a new paginated, eligibility-filtered UserSessionRepository query. It is joined to `user_devices` for `deviceName` and device status, and to the user's current credential version.

- `buildPageMeta`/`Pagination` (`src/shared/utils/pagination.ts`).

- The D7 per-IP/per-user limiter.

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 45\. Audit Events

Operational list telemetry only for ordinary self reads; administrative viewing, where implemented separately, follows the Audit policy.

# 46\. Audit Context

Use trusted actor/target/resource IDs, UTC time, traceId/correlationId, safe normalized reason and actual transition outcome. Durable event IDs/idempotency keys prevent duplicate publication; no Cosmos calls occur while holding the SQL transaction. Verify events against the merged Audit validation contract.

# 47\. Notifications and Delivery

No new notification is required by this response. Existing domain obligations, if invoked, use registered templates and durable dispatch; no synchronous provider call may weaken the transaction guarantee.

# 48\. Cookie Behavior

No cookie is read, issued or cleared by this endpoint. The browser refresh token never appears in JSON.

# 49\. Token Transport

No bearer/refresh token is returned by these remaining endpoints under approved D2. Future normal Login MFA/Refresh retain web access token in response and HttpOnly refresh cookie; this batch does not introduce mobile transport.

# 50\. Security Considerations

HTTPS; no-store; purpose isolation; UTC expiry; request-time lifecycle checks; single-use security artifacts; database-enforced concurrency. No raw secret/token/verifier in logs, traces, metrics, response or Audit. Redact token-bearing routes/activation URLs at proxy/APM and use Referrer-Policy: no-referrer.

# 51\. Browser CSRF and CORS

Not applicable. This bearer-only GET has no Origin/Referer requirement and never returns 403/0005. Platform CORS configuration still governs browser access.

# 52\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 53\. Example Request

`GET /api/v1/identity/sessions?page=1&limit=20` with `Authorization: Bearer <access-token>`. No JSON body and no Origin header.

# 54\. Verification and Acceptance Criteria

- Own sessions only, including multiple sessions per device.

- Exclude ACTIVE rows with expired timestamps, revoked devices or obsolete generation.

- Deterministic ordering and correct total on empty pages.

- Polling cannot extend idle expiry.

- No sensitive session/token fields appear.

Also test:

- malformed and unknown query input (400/0001);

- the restricted session (403/1043);

- D7 throttling with Retry-After (429/1062);

- dependency failure (503/1063);

- secret exclusion;

- a list request leaves the caller's `idle_expires_at` and `last_activity_at` unchanged.

Tests listed here are implementation requirements, not tests executed on a repository.

Tests listed here are implementation requirements, not tests executed on a repository.

# 55\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 56\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 57\. API Summary

List Active Sessions: `GET /api/v1/identity/sessions`. List only the current user’s presently usable sessions with safe device context and current-session indication, without exposing refresh-token material or another user’s session history.

# 58\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.
