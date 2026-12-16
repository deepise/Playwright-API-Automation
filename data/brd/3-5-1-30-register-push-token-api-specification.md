---
pageId: "150536193"
title: "3.5.1.30. Register Push Token API Specification"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-11-19T18:39:47.508Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/150536193/3.5.1.30.+Register+Push+Token+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.30. Register Push Token API Specification

**Current approved contract (approved 2026-11-19).** Implementation status: NOT STARTED. See the 3.5.0 API Implementation Status Index. Companion: 3.5.1.31 Unregister Push Token. Data model: 3.6.1.7 Device Push Tokens. Repository decision record: docs/decisions/2026-11-19-web-push-registration.md.

# 1\. API Name

Register Push Token

# 2\. Purpose

Lets the web frontend register the browser's Firebase Cloud Messaging (FCM) Web Push token for the caller's current recognized device, so the platform can send PUSH notifications to that browser. The call is idempotent and also serves as the token refresh: when FCM rotates the token, the frontend registers the new one and the previous one is superseded. The platform has no mobile apps, so only Web Push is in scope.

This API does not send notifications, does not change notification preferences and never returns the token.

# 3\. Interface Type, Exposure, Consumer, Transport

- Interface type: HTTP API. Exposure: `PUBLIC`. Primary consumer: Frontend (React web). Transport: HTTP/REST.

# 4\. HTTP Method and Endpoint

```
POST /api/v1/identity/devices/current/push-token
```

# 5\. Authentication, Authorization, Step-Up

- Authentication: a valid authenticated session (access token). Invalid or expired session: `401 / 1020` (global guard). A restricted session that must change its password: `403 / 1043`.

- Authorization: none. No permission and no scope; the caller can only register for the device of their own session.

- Step-up MFA: not required.

- Bearer-only: no unconditional Origin requirement, so it never returns `403 / 0005` (as 3.5.1.6 and 3.5.1.7).

- The route is not a passive read: a successful call renews session activity.

# 6\. Request

Headers: `Authorization: Bearer <access token>`, `Content-Type: application/json`, optional `x-correlation-id`.

Body:

```
{ "token": "<FCM web registration token>" }
```

- `token`: required string, 1 to 4096 characters, no whitespace. Any other field is rejected by the global ValidationPipe (`400 / 0001`).

- The device is never supplied by the client. It is the device of the caller's validated session. The provider is always `FCM` and is not a request field.

# 7\. Preconditions and Processing Flow

1. Validate the session and principal as every authenticated API does.

2. Rate-limit per IP and per user (section 11).

3. Load the session's device. It must exist and be `ACTIVE` (else `404 / 1069`) and its platform type must be `WEB` (else `403 / 1088`).

4. Hash the token (SHA-256) for lookup and encrypt it with the push-token encryption key, bound to the device id as associated data (3.4.2.0 sections 13 and 14). Push registration works whether or not `NOTIFICATION_PUSH_ENABLED` is on: that setting gates sending only.

5. In one SQL transaction, look the hash up and apply exactly one outcome:

    - **New token:** create a row for the device, status `ACTIVE`. Response `201`.

    - **Same device, status ACTIVE:** set `last_refreshed_at`, no other change. Response `200`.

    - **Same device, status INVALID, REVOKED or SUPERSEDED:** reactivate in place: status `ACTIVE`, clear `invalidated_at`, `revoked_at`, `failure_count`, `last_failure_at`, `last_failure_code`, set `last_refreshed_at`. Response `200`.

    - **The token belongs to another device (same user or another user, for example a shared browser or an account switch):** one row exists per token, so the row is re-bound in place: new `device_id`, ciphertext re-encrypted for the new device, status `ACTIVE`, failure fields cleared. Response `200`. The old device simply no longer owns the token.

6. Supersede every other `ACTIVE` token of the same device and provider (status `SUPERSEDED`), so a device has at most one active token.

7. Publish the audit events in the same transaction. Commit.

Logout, Logout All Other Sessions, Logout All Sessions, Revoke Session and session expiry do not touch push tokens. Only Revoke Device (3.5.1.23) revokes a device's active tokens. A token registered earlier therefore remains active after a normal logout; a frontend that wants the token gone at logout calls 3.5.1.31 first.

# 8\. Success Response

`201 Created` when a row was created, `200 OK` when an existing registration was refreshed, reactivated or re-bound. Message: `Push token registered` (`@SuccessMessage`).

```
{
  "httpStatus": 201,
  "message": "Push token registered",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": {
    "pushTokenId": "3f6c9b52-7c4e-4a54-9a43-0d7f2f0c9e11",
    "status": "ACTIVE",
    "registeredAt": "2026-11-19T09:15:00.000Z",
    "lastRefreshedAt": "2026-11-19T09:15:00.000Z"
  }
}
```

The token, its ciphertext and its hash are never returned. Responses carry `Cache-Control: no-store`.

# 9\. Error Responses

| Scenario | HTTP | appCode | Message |
| --- | --- | --- | --- |
| The session's device is not a web device | 403 | 1088 | Push registration is not supported for this device. |
| Current device not found or not active | 404 | 1069 | Device not found |
| Request rate limited | 429 | 1089 | Push token registration rate limit exceeded. |
| Persistence or rate limiter unavailable, or a concurrent request moved the same token to another device first (nothing changed; the call can be retried) | 503 | 1090 | Push token registration temporarily unavailable. |
| Session invalid or expired | 401 | 1020 | Global guard |
| Password change required (restricted session) | 403 | 1043 | Global guard |
| Validation failure (missing, empty, over-long or whitespace token, unknown field) | 400 | 0001 | Validation failed |
| Unexpected failure | 500 | 0000 | Unexpected system failure |

The `429` carries `Retry-After` in whole seconds, minimum 1. Error bodies never carry the token or internal reasons.

# 10\. Transaction, Concurrency, Idempotency

- Transaction: one SQL unit of work for the row change, the supersede step and the audit obligations.

- Concurrency: `token_hash` is unique (`UX_device_push_tokens_token_hash`). Two simultaneous registrations of the same token resolve through that constraint: the loser re-reads the row and applies the matching outcome above. Status changes are conditional updates (`WHERE status = expected`).

- Idempotency: idempotent. Repeating the call with the same token and device leaves one ACTIVE row and only moves `last_refreshed_at`.

# 11\. Entities and Configuration

- Entities: `device_push_tokens` (existing columns only), `user_devices` (read), `user_sessions` (read). No new table, column or migration.

- Configuration (new, non-secret): `IDENTITY_PUSH_TOKEN_REGISTER_RATE_LIMIT_PER_IP` (default 60), `IDENTITY_PUSH_TOKEN_REGISTER_RATE_LIMIT_PER_USER` (default 20), `IDENTITY_PUSH_TOKEN_REGISTER_RATE_LIMIT_WINDOW_SECONDS` (default 60). See 3.3.2.2.

- Configuration (existing): `IDENTITY_PUSH_TOKEN_ENCRYPTION_ENABLED` (must stay true), `IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY_VERSION`, `IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY_RETAINED_VERSIONS`. Secret (existing): `IDENTITY_PUSH_TOKEN_ENCRYPTION_KEY` and its per-version keys. Firebase sender settings are unchanged (3.3.10.2, 3.3.10.3).

# 12\. Audit Events

Written to the audit outbox in the same transaction. Context: user, device, session, push token id, provider, result, correlation id. Never the token, the ciphertext or the hash.

- `PUSH_TOKEN_REGISTERED`: a row was created, or a REVOKED, INVALID or SUPERSEDED token was reactivated.

- `PUSH_TOKEN_REFRESHED`: an ACTIVE token of the same device was re-confirmed (`last_refreshed_at` moved).

- `PUSH_TOKEN_REASSIGNED`: the token was re-bound from another device. Metadata carries the previous device id.

- `PUSH_TOKEN_SUPERSEDED`: one per token replaced in step 7.

A refused request (`1088`, `1069`) is audited as a failed registration attempt only if the platform's protected-operation rule requires it; it is logged at `warn` without the token.

# 13\. Security Considerations

- Never accept a client-supplied device id: the token binds to the session's device only (3.6.1.7 sections 23 and 29.8).

- Never log, return, audit or store the token in plaintext. Do not log request bodies for this route.

- A token seen on another device is re-bound rather than duplicated or refused, and the re-bind is audited (3.6.1.7 section 24).

- A push token is not an authentication factor (3.6.1.7 section 29.14).

# 14\. Client Flow

1. After login, with the session established, the user grants notification permission (from an explicit prompt, not on page load).

2. The frontend registers its service worker and obtains the FCM token with the environment's Firebase web configuration and VAPID public key.

3. `POST /identity/devices/current/push-token` with the token.

4. On every app start and on every token-refresh event, compare the token with the last one registered; call again when it changed.

# 15\. Example Request

```
POST /api/v1/identity/devices/current/push-token
Authorization: Bearer <access token>
Content-Type: application/json
x-correlation-id: 99b18f57-53d0-40a4-b088-154454134a71

{ "token": "<FCM web registration token>" }
```
