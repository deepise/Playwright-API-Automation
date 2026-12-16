---
pageId: "105676845"
title: "3.5.1.23. Revoke Device API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-16T15:53:49.643Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105676845/3.5.1.23.+Revoke+Device+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.23. Revoke Device API Specification

**Table of Contents**

> **Info**
>
> **Approved design contract — reconciled 2026-10-15 (Identity session/device reconciliation rev. 2: I-2, I-3, I-4, I-5, D1–D5 and the cascade/terminal-target rules).** Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. This reconciliation supersedes conflicting wording below.
>
> -   **Admin mode (I-5).** HTTP is self-service only for this release; the cross-user administrative interface is deferred.
>
> -   **No Origin (I-2).** Bearer-only route: no unconditional Origin/Referer requirement and no 403/0005. Current-device revocation clears the refresh cookie after commit with the exact issued scope.
>
> -   **Cascade.** The session cascade is unconditional, and `IDENTITY_DEVICE_REVOKE_SESSIONS_ON_REVOKE` is retired (D4). Device revocation invalidates bound pending LOGIN contexts but not unrelated activation challenges.
>
> -   **Audit (I-3, D5).** One `DEVICE_REVOKED` event with bounded counts, plus one `SESSION_REVOKED` per session that actually transitions, with resource `USER_SESSION`.
>
> -   Notification (I-4, D1–D3). The DEVICE\_REVOKED notification request (category SYSTEM, default and requested priority HIGH, max CRITICAL, mandatory EMAIL only) is accepted inside the revocation SQL transaction through the transaction-aware Notifications client. Provider delivery happens after commit, with retry.
>
>     The `DEVICE_REVOKED` type, its mandatory EMAIL mapping and the 3.7.7.14 template are reported seeded in PR #117 (15 types, 35 mappings), and this self-service API is reported exposed. Provider delivery and deployment remain separately verifiable; cross-user administrative use remains deferred (I-5).
>
> -   **Schema correction.** `user_devices.revoke_reason` exists.
>
>
> Required code, catalogue/template and migration changes remain implementation work.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
interface RevokeDeviceParamsDto { deviceId: string; } // No JSON body in self-service HTTP
```

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface RevokeDeviceResponseDto { deviceId: string; revoked: true; currentDeviceRevoked: boolean; loginRequired: boolean; }

interface RevokeDeviceHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: RevokeDeviceResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Device revoked",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "revoked": true,
    "currentDeviceRevoked": false,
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

HTTP 404 / 1069

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "1069",
  "message": "Device not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1070

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1070",
  "message": "Device revocation rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1071

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1071",
  "message": "Device revocation temporarily unavailable",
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

Revoke Device

# 2\. Purpose

Revoke an owned recognized installation and, atomically:

- all its active sessions and their refresh capabilities;

- pending LOGIN authentication contexts bound to it;

- its active push-delivery registrations;

- acceptance of a durable user notification request.

Unrelated activation challenges are not cancelled. Trusted Identity workflows may reuse the same transaction-aware primitive in-process; a cross-user administrative interface is deferred (I-5).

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

`DELETE /api/v1/identity/devices/{deviceId}`

# 9\. Authentication Requirement

Global APP\_GUARD; signature, RS256, issuer, audience, expiry and required claims followed by authoritative user/session/device/credential validation. Invalid authentication returns 401 / 1020.

# 10\. Authorization Requirement

Self ownership only. The administrative mode (DEVICE.REVOKE with resolved scope and step-up) is deferred (I-5).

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
| deviceId | Yes | UUID of server device record; ownership checked |

# 17\. Request DTO

```typescript
interface RevokeDeviceParamsDto { deviceId: string; } // No JSON body in self-service HTTP
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Self-service

HTTP only targets the principal’s device records. No DEVICE.REVOKE permission is needed for one’s own installation. Missing and foreign device IDs both return 404/1069.

# 20\. Administrative contract

**Deferred (I-5).** No cross-user administrative interface ships in this release. When it is designed, it requires DEVICE.REVOKE, resolved scope and step-up through Authorization. Any system security authority must be explicit and auditable, with no unrestricted system bypass.

# 21\. Device transition

Set `status` REVOKED with `revoked_at`, `revoked_by` and `revoke_reason`.

**Correction.** `user_devices.revoke_reason` exists: `VARCHAR(50) NULL`, added by migration `20261002120000_identity_review_fixes` together with `CK_user_devices_revoke_reason`. The CHECK permits `USER_REMOVED`, `ADMIN_REVOKED`, `LOST_DEVICE`, `SUSPICIOUS_ACTIVITY` and `SECURITY_POLICY`.

Self-service revocation records `USER_REMOVED` on the row, and the same reason is carried in audit. Preserve `first_seen_at` and the original terminal fields on retries.

# 22\. Security cascade

**Sessions (unconditional).** Revoke every ACTIVE session bound to the device, and their ACTIVE refresh tokens, with `DEVICE_REVOKED` session and refresh reasons. `IDENTITY_DEVICE_REVOKE_SESSIONS_ON_REVOKE` is retired (D4); a leftover value is ignored and cannot disable the cascade.

**Pending LOGIN challenges.** Invalidate every PENDING **LOGIN**\-purpose MFA challenge bound to this device, matched either way:

- by `mfa_challenges.device_id`; or

- for the same user, through a `login_attempts` row with the device's `client_device_id` and `login_result` IN\_PROGRESS.

Mark the corresponding in-progress login contexts unusable.

**Not affected.** Do not invalidate ACTIVATION-purpose challenges. Keep replay and history evidence.

# 23\. Pre-session attempts

A login challenge may have no device\_id while login\_attempts holds client\_device\_id. Resolve through the owning user/device installation mapping under the transaction so a pending correct OTP cannot recreate a revoked device. Activation challenges issue no session under D2 and are not cancelled by a device revocation. Only LOGIN contexts bound to the revoked installation are invalidated. Independently, Login MFA completion refuses a revoked device (D4), so a pending correct OTP can never recreate or reactivate it.

# 24\. Push registrations

Conditionally set device\_push\_tokens.status=REVOKED and revoked\_at for ACTIVE registrations associated with the device; preserve already-terminal rows and encrypted token/history fields. Notifications excludes non-ACTIVE registrations at dispatch. Provider rejection does not change the committed revocation.

# 25\. Permanent recognition ban

A revoked (user\_id, client\_device\_id) record must never be silently reactivated or replaced by Login MFA. Recognition is not a hardware ban; a new browser installation identifier is a distinct installation, still subject to password/MFA and abuse policy.

# 26\. Current device

If the device id equals `principal.deviceId`, all its sessions end, including the caller's.

- **Cookie.** After commit, clear the refresh cookie with the exact issued name, `Path`, `SameSite`, `Secure` and `HttpOnly`. No `Domain` is set by the current implementation.

- **Response.** Return `currentDeviceRevoked: true` and `loginRequired: true`.

- **Other devices** are unaffected.

- **Lost response.** A lost response cannot retain server-side authentication.

# 27\. Terminal repair

**When 200 is returned.** An already REVOKED owned target returns 200 with `revoked: true`, but only after normal authentication and the ownership check. A foreign or unknown id is 404/1069.

**Repair.** Inside the gate-protected transaction, any surviving ACTIVE session, refresh token, push registration or bound pending LOGIN context is revoked or invalidated.

**History.** The original device history is kept: `revoked_at`, `revoked_by`, `revoke_reason`.

**Events and notifications.** No new `DEVICE_REVOKED` event and no new notification request are produced. Only the actual repaired descendant transitions are audited: one `SESSION_REVOKED` per repaired session. A pure no-op emits nothing.

# 28\. Alert dependency

**New Notifications type** `DEVICE_REVOKED` **(I-4, D1, D2):**

- category `SYSTEM` (not a new SECURITY category; OTP types stay TRANSACTIONAL);

- `defaultPriority` HIGH; Identity requests HIGH; `maxPriority` CRITICAL;

- mandatory, default EMAIL only, with no other channel mapping in this release;

- not schedulable and not broadcastable;

- required business placeholders `firstName`, `revokedAt`;

- requires an active seeded email template.

The `DEVICE_REVOKED` type, its mandatory EMAIL mapping and the 3.7.7.14 template are reported seeded in PR #117 (15 types, 35 mappings), and this self-service API is reported exposed. Provider delivery and deployment remain separately verifiable; cross-user administrative use remains deferred (I-5).

This replaces the provisional best-effort `SECURITY_ALERT` / `alertType` `IDENTITY_DEVICE_REVOKED` request.

**Acceptance and delivery (D3).**

- **Acceptance.** Identity calls the transaction-aware Notifications client, `NotificationClient.create(request, { uow })`, inside the revocation SQL unit of work. The durable notification request row is accepted, and commits or rolls back with the revocation. No Identity notification outbox is used for this flow.

- **Delivery.** Provider delivery happens after commit, with retry. Permanent and configuration failures stay actionable. A delivery failure never undoes the revocation.

- **Idempotency.** The key is bound to the committed device-revocation transition, so a no-op retry or repair creates no new request.

- **Wording.** Acceptance is never described as "sent".

**Content rules.**

- The recipient address comes from the trusted user record.

- The email contains no token, raw `clientDeviceId`, exact location, IP or sensitive device details, and no encryption badge or unexplained encryption claim.

- The API response never claims delivery.

**Template:**

- **Subject:** `A device was removed from your InsightBox account`

- **Body:** `A recognized device was removed from your InsightBox account on {{revokedAt}}. Sessions associated with that device have been ended. If you did not make this change, reset your password and contact support.`

**Placeholders.**

- `revokedAt` is a producer-supplied string formatted explicitly in UTC (for example `15 Oct 2026, 10:42 UTC`). It is the revocation event time, not the delivery time. The canonical UTC instant stays in the security records and Audit.

- Notifications fills the platform placeholders: `logoUrl`, `supportEmail`, `helpUrl`, `companyAddress`, `appUrl`, `appVersion`, `currentYear`.

- Notifications also fills the recipient placeholders: `recipientName`, `recipientEmail`, `fullName`.

Identity supplies `firstName` and `revokedAt`. The required template placeholder set is `firstName, revokedAt, recipientEmail, logoUrl, appUrl, supportEmail, appVersion, currentYear, companyAddress`; Notifications fills the recipient, branding and render-time values. The final template uses no help-centre link.

# 29\. Processing Flow

1. The global guard authenticates (401/1020, 503/1073) and enforces the restriction (403/1043). Then the D7 per-IP and per-user limiter runs (429/1070 with Retry-After).

2. Validate `deviceId` as a UUID (400/0001). Resolve a device owned by the caller in any status; missing or foreign returns 404/1069.

3. Begin a READ COMMITTED transaction and enter the per-user security gate first. It is the only lock: device revocation does not reduce user eligibility, so it does not take `security:protected-administration`.

4. Branch on the device's status:

    - If ACTIVE, conditionally mark the device REVOKED with `revoked_at`, `revoked_by` and `revoke_reason` USER\_REMOVED.

    - If already REVOKED, perform repair only (§27).

5. Revoke the device's ACTIVE sessions and their ACTIVE refresh tokens (`DEVICE_REVOKED`). Invalidate bound pending LOGIN challenges and contexts. Set ACTIVE push registrations to REVOKED with `revoked_at`.

6. Accept the audit events (§47). For an actual device transition only, also accept the `DEVICE_REVOKED` notification request (§28). Then commit. A lock timeout, deadlock or dependency failure returns 503/1071 and nothing changes.

7. If this was the current device, clear the cookie and return `loginRequired: true`.

# 30\. Rate Limiting

D7 settings: `IDENTITY_DEVICE_REVOKE_RATE_LIMIT_PER_IP` (30), `IDENTITY_DEVICE_REVOKE_RATE_LIMIT_PER_USER` (10) and `IDENTITY_DEVICE_REVOKE_RATE_LIMIT_WINDOW_SECONDS` (60). Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 31\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 32\. Transaction Boundary

One READ COMMITTED SQL transaction, entered through the per-user security gate, covers the device, sessions, refresh tokens, bound pending LOGIN challenges and contexts, push registrations, audit acceptance and acceptance of the Notifications request. Provider delivery runs after commit and never rolls the revocation back.

# 33\. Concurrency

Coordinate Login MFA registration, refresh, session/device revocation and password changes through the same per-user credential/security gate and consistent lock order. No session may commit after the device is revoked; no revoked installation may be re-registered.

# 34\. Idempotency and Retry

Owned already-revoked device returns success with no duplicate device lifecycle event; cascade repair may produce new events only for actual inconsistent descendant transitions. Do not promise unconditional 200 retries: after revoking one's own current device, a retry with that session normally fails the guard with 401/1020. A no-op retry produces no new device event and no new notification request.

# 35\. Success HTTP Status

200 OK. Success means the revocation and the notification-request acceptance committed. It does not assert delivery, and the response carries no delivery status.

# 36\. Success Message

`Device revoked`

`@SuccessMessage('Device revoked')`

# 37\. Success Response DTO

```typescript
interface RevokeDeviceResponseDto { deviceId: string; revoked: true; currentDeviceRevoked: boolean; loginRequired: boolean; }
```

# 38\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Device revoked",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "revoked": true,
    "currentDeviceRevoked": false,
    "loginRequired": false
  }
}
```

# 39\. Public Application Error Codes

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Structural validation | 400 | 0001 | Validation failed |
| Invalid/expired authentication | 401 | 1020 | Authenticated session is invalid or expired |
| Authentication dependency failure | 503 | 1073 | Authentication validation temporarily unavailable |
| Mandatory password-change restriction | 403 | 1043 | Password change required |
| Missing/not owned | 404 | 1069 | Device not found |
| Throttle | 429 | 1070 | Device revocation rate limit exceeded |
| Dependency failure | 503 | 1071 | Device revocation temporarily unavailable |
| Unexpected system failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 40\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 41\. Failure Example

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "1069",
  "message": "Device not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

# 42\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 43\. Entities Used

`user_devices`: ACTIVE→REVOKED; `user_sessions`: device-bound revocation; `refresh_tokens`: descendant active capability revocation; `mfa_challenges`: invalidation of PENDING LOGIN-purpose challenges bound to the device (never ACTIVATION); `notifications`: the durable request row accepted in the same unit of work (owned by Notifications, written through its client); `device_push_tokens`: ACTIVE→REVOKED/revoked\_at; `login_attempts`: pending device-bound context invalidation where resolvable.

# 44\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 45\. Configuration Used

- Configuration: `IDENTITY_REFRESH_COOKIE_*`; `IDENTITY_DEVICE_REVOKE_RATE_LIMIT_PER_IP` (30), `IDENTITY_DEVICE_REVOKE_RATE_LIMIT_PER_USER` (10), `IDENTITY_DEVICE_REVOKE_RATE_LIMIT_WINDOW_SECONDS` (60).

- **Constants:** `IDENTITY_DEVICE_REVOKE_REASON` and the session/refresh revoke reasons.

- Retired (D4): `IDENTITY_DEVICE_REVOKE_SESSIONS_ON_REVOKE` is removed from configuration schema, validation and `.env.example`. A leftover passes only as an unknown key, is ignored with one startup warning naming the key (never its value), and cannot disable the session cascade.

# 46\. Services and Utilities

- DeviceSecurityService (cascade coordinator; security gate).

- The UserSession, RefreshToken, DevicePushToken, MfaChallenge and LoginAttempt repositories.

- IdentityAuditPublisher.

- `NotificationClient.create(…, { uow })`, called through SecurityNotificationService.

- RefreshCookie.

AuthorizationPort is not used until the administrative mode is designed (deferred).

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 47\. Audit Events

- `DEVICE_REVOKED`**.** Exactly one, for the actual device transition. The resource is the device (`USER_DEVICE`).

    - Metadata carries the normalized device reason and bounded counts: sessionsRevoked, refreshTokensRevokedCount, pushRegistrationsRevoked and pendingAuthContextsInvalidated.

- SESSION\_REVOKED. One existing event per session that actually transitions. Its resource is that session (USER\_SESSION, D5), with the device carried in the protected first-class `clientDeviceId` field (never a `deviceId` metadata key, which the Audit personal-data policy rejects), and the reason is DEVICE\_REVOKED.

- **Linking.** Events are linked by the trusted correlation id and the device-resource context.

- **Not allowed.** No bulk event named `SESSION_REVOKED`, and no unbounded id lists in metadata.

- **Affected records.** They keep the `DEVICE_REVOKED` reason and their timestamps.

- **Retries.** No duplicate events on no-op retries. A repair audits only actual new descendant transitions.

- **Atomicity.** Audit acceptance is atomic with the revocation transaction. Verify through the real Audit validator and the stored records.

- **Exclusions.** No push tokens or refresh verifiers in audit.

# 48\. Audit Context

Use trusted actor/target/resource IDs, UTC time, traceId/correlationId, safe normalized reason and actual transition outcome. Durable event IDs/idempotency keys prevent duplicate publication; no Cosmos calls occur while holding the SQL transaction. Verify events against the merged Audit validation contract.

# 49\. Notifications and Delivery

See §28. The `DEVICE_REVOKED` request is accepted inside the revocation unit of work through the transaction-aware Notifications client and keyed to the committed transition. It is delivered by Notifications after commit with retries, and permanent or configuration failures stay actionable.

It carries no OTP, token, signing key, password, raw `clientDeviceId`, IP or location. Acceptance is distinct from delivery and is never reported as sent.

# 50\. Cookie Behavior

No cookie is issued. Only when the caller's current device is revoked, the refresh cookie is cleared after commit using the exact issued name, `Path`, `SameSite`, `Secure` and `HttpOnly` (no `Domain` is set by the current implementation). The refresh token never appears in JSON.

# 51\. Token Transport

No bearer/refresh token is returned by these remaining endpoints under approved D2. Future normal Login MFA/Refresh retain web access token in response and HttpOnly refresh cookie; this batch does not introduce mobile transport.

# 52\. Security Considerations

HTTPS; no-store; purpose isolation; UTC expiry; request-time lifecycle checks; single-use security artifacts; database-enforced concurrency. No raw secret/token/verifier in logs, traces, metrics, response or Audit. Redact token-bearing routes/activation URLs at proxy/APM and use Referrer-Policy: no-referrer.

# 53\. Browser CSRF and CORS

Bearer-only self-service route. It has no unconditional Origin/Referer requirement and never returns 403/0005 (I-2). Clearing the cookie does not make cookie-only authentication acceptable.

# 54\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 55\. Example Request

`DELETE /api/v1/identity/devices/{deviceId}` with `Authorization: Bearer <access-token>`. No JSON body and no Origin header.

# 56\. Verification and Acceptance Criteria

- Revoke cascades across all sessions and active refresh capabilities for one device only.

- Pending Login MFA cannot re-register the revoked installation.

- Current-device removal clears cookie and invalidates caller token.

- Foreign and unknown ids give the same 404/1069. (The admin path is deferred and has no test in this release.)

- Duplicate request preserves timestamps and repairs only inconsistent active descendants.

- Disabled push registrations cannot receive delivery; provider failure does not undo revocation.

Also test malformed input, centralized errors, no Origin requirement (no 403/0005), secret exclusion and actual durable audit dispatch. Tests listed here are implementation requirements, not tests executed on a repository.

# 57\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 58\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 59\. API Summary

Revoke Device: `DELETE /api/v1/identity/devices/{deviceId}`. Revoke an owned recognized installation and, atomically, its sessions, refresh capabilities, bound pending LOGIN contexts and push registrations. A durable user-notification request is accepted in the same transaction. Cross-user administrative use is deferred (I-5).

# 60\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.
