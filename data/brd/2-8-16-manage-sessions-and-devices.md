---
pageId: "116719628"
title: "2.8.16. Manage Sessions and Devices"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:31:59.476Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/116719628/2.8.16.+Manage+Sessions+and+Devices"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.16. Manage Sessions and Devices

> **Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, detached HEAD at the merge of PR #201). For exact fields use Swagger. If this page and the API disagree, the API is right.

## When this flow applies

A signed-in user opens "Your devices" or "Active sessions", reviews where they are signed in, and removes a session or a whole device. These are self-service routes: they act only on the caller's own sessions and devices.

For "log out other devices" and "log out everywhere" as single actions, use `logout-others` and `logout-all` (2.8.4).

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `GET /api/v1/identity/sessions` | Bearer | Paged list of the user's active sessions, newest first. Passive: does not extend the idle timeout. |
| `DELETE /api/v1/identity/sessions/{sessionId}` | Bearer, `credentials: 'include'` | Ends one session and its refresh tokens. The device stays registered. |
| `GET /api/v1/identity/devices` | Bearer | Paged list of the user's registered devices, most recently seen first. Passive. |
| `DELETE /api/v1/identity/devices/{deviceId}` | Bearer, `credentials: 'include'` | Removes the device: all of its sessions, refresh tokens, push registrations and pending login challenges. Sends a `DEVICE_REVOKED` email. |

No route needs a permission, step-up, `Idempotency-Key`, `If-Match` or the `Origin` header. All are refused with `403 / 1043` while a password change is pending. Both lists take `page` (1-10000, default 1) and `limit` (1-100, default 20); unknown parameters return `400 / 0001`.

Use `credentials: 'include'` on the two DELETE routes: when the user revokes their **own** current session or device, the response clears the refresh cookie.

## Response fields

| List | Item fields |
| --- | --- |
| sessions | `sessionId`, `deviceId`, `deviceName` (may be null), `startedAt`, `lastActivityAt`, `absoluteExpiresAt`, `idleExpiresAt` (may be null), `isCurrent` |
| devices | `deviceId`, `deviceName` (may be null), `deviceType`, `platformType`, `osName` (may be null), `browserName` (may be null), `isTrusted`, `firstSeenAt`, `lastSeenAt`, `isCurrent` |

`isCurrent` marks the session or device making the call. `isTrusted` is always `false` today: device trust is switched off. The lists never expose IP addresses, user agents or push tokens.

## Sequence: review and revoke

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open "Your devices"
  par
    FE->>API: GET /identity/sessions?page=1&limit=20
    API-->>FE: 200 [{sessionId, deviceId, deviceName, startedAt, lastActivityAt, isCurrent, ...}] + meta
  and
    FE->>API: GET /identity/devices?page=1&limit=20
    API-->>FE: 200 [{deviceId, deviceName, deviceType, platformType, osName, browserName, lastSeenAt, isCurrent, ...}] + meta
  end

  U->>FE: "Sign out" on one session
  FE->>API: DELETE /identity/sessions/{sessionId} (credentials: include)
  alt 200
    API-->>FE: {sessionId, revoked: true, currentSessionRevoked, loginRequired}
    alt loginRequired is true (it was this session)
      FE->>FE: Cookie already cleared; drop the token and show Login
    else
      FE->>FE: Remove the row
    end
  else 404 / 1064
    API-->>FE: Unknown, or not this user's session
  else 429 / 1065
    API-->>FE: Wait Retry-After
  else 503 / 1066
    API-->>FE: Nothing revoked. Retry
  end

  U->>FE: "Remove" on one device, then confirm
  FE->>API: DELETE /identity/devices/{deviceId} (credentials: include)
  alt 200
    API-->>FE: {deviceId, revoked: true, currentDeviceRevoked, loginRequired}
    Note over API: Its sessions, refresh tokens and push registrations are gone.<br/>A DEVICE_REVOKED email is queued.
    alt loginRequired is true (it was this device)
      FE->>FE: Cookie already cleared; drop the token and show Login
    else
      FE->>FE: Remove the device and its sessions from both lists
    end
  else 404 / 1069
    API-->>FE: Unknown, or not this user's device
  else 429 / 1070
    API-->>FE: Wait Retry-After
  else 503 / 1071
    API-->>FE: Nothing revoked. Retry
  end
```

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| sessions list | `200` | Render. Mark the `isCurrent` row "this device". |
| sessions list | `429 / 1062` / `503 / 1063` | Wait `Retry-After` / retry. |
| revoke session | `200` | If `loginRequired` is true, the user signed out of this session: clear state and go to login. Otherwise remove the row. A repeat on an already-ended session also returns `200`. |
| revoke session | `400 / 0001` | `sessionId` is not a UUID. |
| revoke session | `404 / 1064` | The session is unknown or belongs to someone else. Refresh the list. |
| revoke session | `429 / 1065` / `503 / 1066` | Wait `Retry-After` / retry. Nothing was revoked on `503`. |
| devices list | `200` | Render. Mark the `isCurrent` row "this device". |
| devices list | `429 / 1067` / `503 / 1068` | Wait `Retry-After` / retry. |
| revoke device | `200` | If `loginRequired` is true, the user removed this device: clear state and go to login. Otherwise remove the device and its sessions from both lists. A repeat on a removed device also returns `200`. |
| revoke device | `400 / 0001` | `deviceId` is not a UUID. |
| revoke device | `404 / 1069` | The device is unknown or belongs to someone else. Refresh the list. |
| revoke device | `429 / 1070` / `503 / 1071` | Wait `Retry-After` / retry. On `503` nothing was revoked; this includes a Notifications outage, since the email is queued in the same transaction. |
| any | `401 / 1020` | Single-flight refresh, then retry once (2.8.4). |
| any | `403 / 1043` | Password change pending. Finish 2.8.1 first. |

Rate limits per minute: lists 120 per IP and 60 per user; revokes 30 per IP and 10 per user.

## Rules to know

- **Revoking your own current session or device is allowed.** The response says so (`currentSessionRevoked` / `currentDeviceRevoked`, and `loginRequired: true`) and the refresh cookie is cleared. Ask the user to confirm before removing the device marked `isCurrent`.

- **A session revoke keeps the device.** It reappears with a new session at the next login from that browser. To stop a browser or phone completely, remove the device.

- **A device revoke is a security action.** Everything on that device ends at once and the user gets a `DEVICE_REVOKED` email. A `200` means the revoke committed, not that the email was delivered.

- **Unknown and foreign ids look the same** (`404`). The API never reveals whether another user's session or device exists.

- **The lists are passive.** Polling them does not keep the session alive; the idle timeout still applies (2.8.4).

- **Devices stay listed after `logout` or `logout-others`.** Only a device revoke removes a device; `logout-all` removes sessions but keeps devices.

## Push notifications on this device

Revoking a device also revokes that device's active push tokens, in the same transaction, so the browser stops receiving pushes. Revoking a session, logging out, and session expiry do not touch push tokens, because the device stays recognised. To stop or start pushes on the current browser without removing the device, use Register and Unregister Push Token, described on **2.8.27**.
