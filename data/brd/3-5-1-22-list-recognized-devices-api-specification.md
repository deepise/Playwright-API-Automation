---
pageId: "105676826"
title: "3.5.1.22. List Recognized Devices API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-16T02:23:46.014Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105676826/3.5.1.22.+List+Recognized+Devices+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.22. List Recognized Devices API Specification

**Table of Contents**

> **Info**
>
> **Approved design contract — reconciled 2026-10-15 (Identity session/device reconciliation rev. 2: I-2, I-5 and the passive-read rule).** Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. This reconciliation supersedes conflicting wording below.
>
> -   **No Origin.** Bearer-only self-service read: no Origin/Referer requirement and no 403/0005.
>
> -   **Passive read.** The route is `@PassiveSessionRead()`.
>
> -   **Admin view.** The cross-user administrative device view is deferred.
>
>
> Required code changes remain implementation work.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface ListRecognizedDevicesQueryDto { page?: number; limit?: number; }
```

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface RecognizedDeviceDto {
  deviceId: string; deviceName: string | null; deviceType: string; platformType: string;
  osName: string | null; browserName: string | null; isTrusted: boolean;
  firstSeenAt: string; lastSeenAt: string; isCurrent: boolean;
}
// data: RecognizedDeviceDto[]; meta: { page: number; limit: number; total: number }

interface ListRecognizedDevicesHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: RecognizedDeviceDto[];
  meta: { page: number; limit: number; total: number };
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Recognized devices retrieved",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "deviceName": "Office browser",
      "deviceType": "LAPTOP",
      "platformType": "WEB",
      "osName": "Windows",
      "browserName": "Edge",
      "isTrusted": false,
      "firstSeenAt": "2026-09-01T06:55:00.000Z",
      "lastSeenAt": "2026-10-10T06:55:00.000Z",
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

HTTP 429 / 1067

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1067",
  "message": "Device list rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1068

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1068",
  "message": "Device list temporarily unavailable",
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

List Recognized Devices

# 2\. Purpose

List the current user’s ACTIVE recognized client installations independently of whether they have an active session. Device recognition never bypasses Login MFA.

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

`GET /api/v1/identity/devices`

# 9\. Authentication Requirement

Global APP\_GUARD; signature, RS256, issuer, audience, expiry and required claims followed by authoritative user/session/device/credential validation. Invalid authentication returns 401 / 1020.

# 10\. Authorization Requirement

Self ownership only. A cross-user administrative device view (DEVICE.READ) is deferred (I-5).

# 11\. Required Permission

None for own Identity/security-resource operation; administrative permissions are separate.

# 12\. Applicable Scope

Only resources owned by principal.userId

# 13\. Step-Up MFA Requirement

No extra step-up for the self-service baseline.

# 14\. Request Headers

Authorization: Bearer <access-token>

x-correlation-id: optional UUID. Use server-observed IP and sanitized User-Agent. Bearer-only read. It has no Origin/Referer requirement and never returns 403/0005.

# 15\. Response Headers

x-correlation-id matches traceId; Cache-Control: no-store. Retry-After is included for cooldown/rate-limit rejection where a safe delay is known. No sensitive state in headers.

# 16\. Path and Query Parameters

| Field | Required | Validation |
| --- | --- | --- |
| page | No | Positive integer; default 1; approved maximum 10000 |
| limit | No | Integer 1–100; default 20 |

# 17\. Request DTO

```typescript
interface ListRecognizedDevicesQueryDto { page?: number; limit?: number; }
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Own recognition

Self-only route with no DEVICE.READ requirement. That permission is for another user’s administrative device view. No targetUserId, tenant or includeRevoked query is accepted.

# 20\. Recognition and sessions

Include owned ACTIVE recognized devices even with zero active sessions. Exclude REVOKED devices; do not hide a recognized device solely because its latest session expired.

# 21\. Installation identity

device\_id is server-owned, client\_device\_id identifies an installation and is not guaranteed hardware identity. Multiple browsers on one machine may be separate devices; never group by IP or infer physical device count.

# 22\. Current indicator

Compare device\_id to validated principal.deviceId. User-supplied clientDeviceId or cookie does not set isCurrent.

# 23\. Safe metadata

Return optional display/OS/browser names and timestamps. Exclude raw user-agent, fingerprint, client\_device\_id, push token, exact coordinates and IP in the first-release baseline. Treat names as untrusted text and escape at UI rendering.

# 24\. Trust semantics

Device trust is controlled by `IDENTITY_DEVICE_TRUST_ENABLED`, which defaults to `false`. While it is off, `isTrusted` is `false` for every device. true does not suppress mandatory email MFA or grant a permission.

# 25\. Pagination

Default page=1, limit=20; max limit=100; deterministic last\_seen\_at DESC/device\_id DESC. Empty list returns 200 with data=\[\] and meta.total=0.

# 26\. Activity

The route is marked `@PassiveSessionRead()`. Security state changes must not depend on list requests.

# 27\. Processing Flow

1. 1.  The global guard authenticates (401/1020, 503/1073) and enforces the restriction (403/1043). Then the D7 per-IP and per-user limiter runs (429/1067 with Retry-After). The route is passive.

2. Query user\_devices with mandatory principal.userId and status=ACTIVE.

3. Order last\_seen\_at DESC, device\_id DESC; paginate and count with same predicate.

4. Project safe fields and isCurrent from validated principal.deviceId.

# 28\. Rate Limiting

D7 settings: `IDENTITY_DEVICE_LIST_RATE_LIMIT_PER_IP` (120), `IDENTITY_DEVICE_LIST_RATE_LIMIT_PER_USER` (60) and `IDENTITY_DEVICE_LIST_RATE_LIMIT_WINDOW_SECONDS` (60). Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 29\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 30\. Transaction Boundary

Read-only projection. Page and count are read in one READ COMMITTED transaction under the same predicate. No device registration or status mutation. No device registration or status mutation.

# 31\. Concurrency

Device revocation after snapshot is possible; future guard checks enforce it. Avoid presenting stale cache entries as authoritative recognition.

# 32\. Idempotency and Retry

Repeated safe reads create no device/session and do not alter trust or activity.

# 33\. Success HTTP Status

200 OK.

# 34\. Success Message

`Recognized devices retrieved`

`@SuccessMessage('Recognized devices retrieved')`

# 35\. Success Response DTO

```typescript
interface RecognizedDeviceDto {
  deviceId: string; deviceName: string | null; deviceType: string; platformType: string;
  osName: string | null; browserName: string | null; isTrusted: boolean;
  firstSeenAt: string; lastSeenAt: string; isCurrent: boolean;
}
// data: RecognizedDeviceDto[]; meta: { page: number; limit: number; total: number }
```

# 36\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Recognized devices retrieved",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "deviceName": "Office browser",
      "deviceType": "LAPTOP",
      "platformType": "WEB",
      "osName": "Windows",
      "browserName": "Edge",
      "isTrusted": false,
      "firstSeenAt": "2026-09-01T06:55:00.000Z",
      "lastSeenAt": "2026-10-10T06:55:00.000Z",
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
| Read throttle | 429 | 1067 | Device list rate limit exceeded |
| Dependency failure | 503 | 1068 | Device list temporarily unavailable |
| Unexpected system failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 38\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 39\. Failure Example

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1067",
  "message": "Device list rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

# 40\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 41\. Entities Used

user\_devices: ACTIVE owned-device projection; user\_sessions only for current principal device identity. No push-token values are read for output.

# 42\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 43\. Configuration Used

- **Constants:** `IDENTITY_DEVICE_STATUS`, device type and platform type.

- **Configuration:** `IDENTITY_DEVICE_LIST_RATE_LIMIT_PER_IP`, `_PER_USER` and `_WINDOW_SECONDS`; `IDENTITY_DEVICE_TRUST_ENABLED`.

- **Pagination bounds:** page 1–10000, limit 1–100 (default 20).

# 44\. Services and Utilities

- A new paginated UserDeviceRepository read: owner, ACTIVE, ordered `last_seen_at DESC, device_id DESC`, with a count under the same predicate.

- `buildPageMeta`/`Pagination` and the D7 limiter.

`DeviceResolver` and `DeviceSecurityService` are write-path services and are not used.

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 45\. Audit Events

Operational telemetry for normal own-device reads; administrative access is a separate permission-protected workflow.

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

Not applicable. This bearer-only GET has no Origin/Referer requirement and never returns 403/0005.

# 52\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 53\. Example Request

`GET /api/v1/identity/devices?page=1&limit=20` with `Authorization: Bearer <access-token>`. No JSON body.

# 54\. Verification and Acceptance Criteria

- ACTIVE owned devices without sessions are included; REVOKED and foreign devices excluded.

- Current marker is derived from principal, not query input.

- No raw push tokens, client IDs, IP or precise geolocation returned.

- Pagination/count are deterministic and bounded.

- Trusted devices still require MFA; polling does not renew idle state.

Also test:

- malformed and unknown query input (400/0001);

- the restricted session (403/1043);

- throttling (429/1067 with Retry-After);

- dependency failure (503/1068);

- secret exclusion;

- a list request leaves `idle_expires_at` and device `last_seen_at` unchanged.

Tests listed here are implementation requirements, not tests executed on a repository.

Tests listed here are implementation requirements, not tests executed on a repository.

# 55\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 56\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 57\. API Summary

List Recognized Devices: `GET /api/v1/identity/devices`. List the current user’s ACTIVE recognized client installations independently of whether they have an active session. Device recognition never bypasses Login MFA.

# 58\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.
