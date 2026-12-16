---
pageId: "150568961"
title: "3.5.1.31. Unregister Push Token API Specification"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-11-19T06:38:16.274Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/150568961/3.5.1.31.+Unregister+Push+Token+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.31. Unregister Push Token API Specification

**Current approved contract (approved 2026-11-19).** Implementation status: NOT STARTED. See the 3.5.0 API Implementation Status Index. Companion: 3.5.1.30 Register Push Token. Data model: 3.6.1.7 Device Push Tokens. Repository decision record: docs/decisions/2026-11-19-web-push-registration.md.

# 1\. API Name

Unregister Push Token

# 2\. Purpose

Lets the web frontend stop push notifications for the caller's current recognized device, for example when the user turns push off in settings or before an explicit logout. It revokes every active push token of the session's device. The device itself, its sessions and its refresh tokens are not changed (that is Revoke Device, 3.5.1.23).

# 3\. Interface Type, Exposure, Consumer, Transport

- Interface type: HTTP API. Exposure: `PUBLIC`. Primary consumer: Frontend (React web). Transport: HTTP/REST.

# 4\. HTTP Method and Endpoint

```
DELETE /api/v1/identity/devices/current/push-token
```

# 5\. Authentication, Authorization, Step-Up

- Authentication: a valid authenticated session (access token). Invalid or expired session: `401 / 1020`. Restricted session that must change its password: `403 / 1043`.

- Authorization: none (own device only). Step-up MFA: not required. Bearer-only, never returns `403 / 0005`.

- The route is not a passive read: a successful call renews session activity.

# 6\. Request

Headers: `Authorization: Bearer <access token>`, optional `x-correlation-id`. No body, no path or query parameter. The token is not needed and is not accepted, so the call works when the browser has already lost its token. Any submitted body field is rejected (`400 / 0001`).

# 7\. Preconditions and Processing Flow

1. Validate the session and principal.

2. Rate-limit per IP and per user.

3. Load the session's device. It must exist (else `404 / 1069`). A web-platform check is not needed: a device with no token simply has nothing to revoke.

4. In one SQL transaction, set every `ACTIVE` push token of the device to `REVOKED` with `revoked_at` (conditional update on status), and publish one `PUSH_TOKEN_REVOKED` audit event per token revoked. Commit.

5. Return the count.

The call is idempotent. When the device has no active token the response is still success with `revokedCount: 0`, and nothing is audited (a no-op is not audited). INVALID and SUPERSEDED tokens are left as they are.

Logout and Revoke Session do not call this internally. Only Revoke Device revokes tokens as part of its own cascade (3.5.1.23).

# 8\. Success Response

`200 OK`. Message: `Push token removed` (`@SuccessMessage`).

```
{
  "httpStatus": 200,
  "message": "Push token removed",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": {
    "revoked": true,
    "revokedCount": 1
  }
}
```

Responses carry `Cache-Control: no-store`.

# 9\. Error Responses

| Scenario | HTTP | appCode | Message |
| --- | --- | --- | --- |
| Current device not found | 404 | 1069 | Device not found |
| Request rate limited | 429 | 1091 | Push token removal rate limit exceeded. |
| Persistence or rate limiter unavailable (nothing changed) | 503 | 1092 | Push token removal temporarily unavailable. |
| Session invalid or expired | 401 | 1020 | Global guard |
| Password change required (restricted session) | 403 | 1043 | Global guard |
| Validation failure (unexpected body field) | 400 | 0001 | Validation failed |
| Unexpected failure | 500 | 0000 | Unexpected system failure |

The `429` carries `Retry-After` in whole seconds, minimum 1.

# 10\. Transaction, Concurrency, Idempotency

- Transaction: one SQL unit of work covering the status updates and the audit obligations.

- Concurrency: a conditional `UPDATE ... WHERE device_id = ? AND status = 'ACTIVE'`; a concurrent register and unregister serialize on the row, and the last committed state wins. A register committed after the unregister creates or reactivates an ACTIVE token again, as intended.

- Idempotency: idempotent, as above.

# 11\. Entities and Configuration

- Entities: `device_push_tokens` (existing columns only), `user_devices` (read), `user_sessions` (read). No schema change.

- Configuration (new, non-secret): `IDENTITY_PUSH_TOKEN_REMOVE_RATE_LIMIT_PER_IP` (default 30), `IDENTITY_PUSH_TOKEN_REMOVE_RATE_LIMIT_PER_USER` (default 10), `IDENTITY_PUSH_TOKEN_REMOVE_RATE_LIMIT_WINDOW_SECONDS` (default 60). See 3.3.2.2.

# 12\. Audit Events

`PUSH_TOKEN_REVOKED`, one per token revoked. Context: user, device, session, push token id, provider, reason `USER_REQUEST`, correlation id. Never the token, ciphertext or hash. Revoke Device continues to report its own push-registration count and does not publish this event per token.

# 13\. Security Considerations

- Only the caller's own device is reachable: the device comes from the validated session, never from the client.

- The response never reveals token values or other devices' state.

- Under the approved policy (2026-11-19), normal logout does not revoke the token; a frontend that wants the browser to stop receiving pushes at logout must call this API before Logout Current Session, because the access token is invalid afterwards. Browsers signed out by Logout All, Logout All Other Sessions, Revoke Session or session expiry keep their active token until the user signs in there and removes it, or the device is revoked.

# 14\. Client Flow

1. The user turns push off in Settings, or signs out explicitly and wants pushes to stop on this browser.

2. `DELETE /identity/devices/current/push-token`.

3. Then, for logout, call Logout Current Session (3.5.1.5).

4. Optionally delete the browser's own FCM token (`deleteToken()`) so a later registration obtains a fresh one.

# 15\. Example Request

```
DELETE /api/v1/identity/devices/current/push-token
Authorization: Bearer <access token>
x-correlation-id: 99b18f57-53d0-40a4-b088-154454134a71
```
