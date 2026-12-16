---
pageId: "113410049"
title: "2.8.4. Session: Token Refresh, Timeouts, Step-up and Logout"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-07T16:32:23.104Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113410049/2.8.4.+Session+Token+Refresh+Timeouts+Step-up+and+Logout"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.4. Session: Token Refresh, Timeouts, Step-up and Logout

> **Source.** Verified against the repository code on 2026-12-07 (branch `pre-dev`, commit `f42e3cd4`, also contained in `dev`).

## When this flow applies

This page covers what happens during an authenticated session:

- the access token expires;

- the session times out;

- a sensitive action needs fresh MFA (step-up, see 2.8.28);

- the user logs out of this device, of every other device, or of every device.

To list and revoke individual sessions and devices, see 2.8.16.

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `POST /api/v1/identity/token/refresh` | Public. The `ib_refresh` cookie is the credential. Needs the Origin header and `credentials: 'include'`. **No body.** | Returns a new access token and rotates the cookie. |
| `POST /api/v1/identity/step-up/mfa/challenge` and `.../verify` | Bearer. | Confirm the user with an emailed code after `403 / 2009`, without a new login. See 2.8.28. |
| `POST /api/v1/identity/logout` | Bearer, `credentials: 'include'`. No body. | Ends **this** session only and clears the cookie. |
| `POST /api/v1/identity/logout-others` | Bearer. No body. No Origin check. | Ends every **other** active session. This session and its cookie survive. |
| `POST /api/v1/identity/logout-all` | Bearer, `credentials: 'include'`. No body. No Origin check. | Ends **every** session, including this one, and clears the cookie. |

None of the logout routes needs a permission or step-up. While a password change is pending (`403 / 1043`), only `logout` works; `logout-others` and `logout-all` are refused.

## Sequence: expired access token, refresh and retry

```mermaid
sequenceDiagram
  autonumber
  participant FE as Frontend
  participant API as Backend API

  FE->>API: GET /any/protected (Bearer old token)
  API-->>FE: 401 / 1020
  Note over FE: Single-flight: only ONE refresh at a time,<br/>across all tabs (shared promise + Web Locks / BroadcastChannel)
  FE->>API: POST /identity/token/refresh (cookie, no body)
  alt 200
    API-->>FE: {accessToken, tokenType, accessTokenExpiresAt, sessionId, sessionIdleExpiresAt, sessionAbsoluteExpiresAt} + rotated Set-Cookie
    FE->>API: Retry GET /any/protected (Bearer new token)
    alt 2xx
      API-->>FE: OK
    else 401 / 1020 again
      API-->>FE: Session itself is gone, go to Login
    end
  else 401 / 1017
    API-->>FE: Refresh credential unusable (expired, replayed, session ended), cookie cleared
    Note over FE: Clear local state and go to Login
  else 503 / 1019
    API-->>FE: Nothing rotated, cookie kept
    Note over FE: Retry the refresh later
  end
```

To avoid the extra round trip, the frontend may also refresh shortly **before** `accessTokenExpiresAt`.

## Sequence: step-up for a sensitive action

A refresh does not renew MFA. When the session's last MFA is older than 15 minutes, a flagged action answers `403 / 2009`. The user confirms with a code sent by email; the session and the access token stay the same. The full flow, with every failure branch, is in **2.8.28**.

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Sensitive action (e.g. Create Role, Assign Role)
  FE->>API: POST /sensitive/action
  API-->>FE: 403 / 2009 Recent MFA required
  FE-->>U: "Please confirm it is you" and keep the form data
  FE->>API: POST /identity/step-up/mfa/challenge (Bearer, no body)
  API-->>FE: 200 {challengeId, destinationMasked, expiresAt, resendAvailableAt}
  U->>FE: Enters the 6-digit code from the email
  FE->>API: POST /identity/step-up/mfa/verify {challengeId, code}
  API-->>FE: 200 {mfaVerifiedAt, validForSeconds}
  FE->>API: Repeat POST /sensitive/action (same Idempotency-Key if the route uses one)
  API-->>FE: 2xx
```

## Sequence: logout (this device)

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Logout
  opt Access token already expired
    FE->>API: POST /identity/token/refresh
    API-->>FE: 200 new access token
  end
  FE->>API: POST /identity/logout (Bearer, credentials: include)
  alt 200
    API-->>FE: {loggedOut: true} + cookie cleared
  else 401 / 1020
    API-->>FE: Already invalid
  else 429 / 1021
    API-->>FE: Wait Retry-After, then retry
  else 503 / 1022
    API-->>FE: Nothing changed, cookie kept. Retry
  end
  FE->>FE: Clear in-memory token and app state, show Login
```

## Sequence: log out other devices, or all devices

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: "Log out other devices"
  FE->>API: POST /identity/logout-others (Bearer, no body)
  alt 200
    API-->>FE: {revokedSessionCount}
    Note over FE: This session continues. 0 on a repeat is normal.
  else 429 / 1024
    API-->>FE: Wait Retry-After
  else 503 / 1025
    API-->>FE: Nothing revoked. Retry
  end

  U->>FE: "Log out everywhere"
  FE->>API: POST /identity/logout-all (Bearer, credentials: include, no body)
  alt 200
    API-->>FE: {revokedSessionCount, reauthenticationRequired: true} + cookie cleared
    FE->>FE: Drop the access token, stop refresh timers, show Login
  else 429 / 1027
    API-->>FE: Wait Retry-After
  else 503 / 1028
    API-->>FE: Nothing revoked, cookie kept. Retry
  end
```

## Timeout rules

| Rule | Value | What extends it |
| --- | --- | --- |
| Access token | 10 min | Refresh issues a new one |
| Idle timeout | 30 min | Successful **non-passive** protected calls only. `GET /identity/me`, the sessions and devices lists, logout, refresh and public routes do **not** extend it. |
| Absolute timeout | 24 h | Nothing. After it, refresh returns `1017` and the user must log in again. |
| Step-up freshness | 15 min since the last login MFA or step-up verification | Only a new Login + MFA, or a successful step-up verify (2.8.28). Refresh and normal activity do not extend it. |

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| any protected | `401 / 1020` | Single-flight refresh, then retry once. |
| refresh | `200` | Replace the access token. |
| refresh | `401 / 1017` | Go to login. The cookie is already cleared. |
| refresh | `403 / 0005` | Origin problem (configuration). |
| refresh | `429 / 1018` | Back off. |
| refresh | `503 / 1019` | Retry later. The session is kept. |
| any sensitive | `403 / 2009` | Run the step-up flow (2.8.28), then repeat the action. No re-login is needed. |
| logout | `200` | Clear state and go to login. |
| logout | `401 / 1020` | Clear state anyway. |
| logout | `429 / 1021` | Wait `Retry-After`, then retry. |
| logout | `503 / 1022` | Retry. |
| logout-others | `200` | Show "Signed out of N other devices". Stay signed in here. |
| logout-others | `429 / 1024` / `503 / 1025` | Wait `Retry-After` / retry. Nothing was revoked on `503`. |
| logout-all | `200` | Clear state and go to login. The cookie is already cleared. |
| logout-all | `429 / 1027` / `503 / 1028` | Wait `Retry-After` / retry. Nothing was revoked and the cookie is kept on `503`. |
| logout-others, logout-all | `403 / 1043` | Password change pending. Only `logout` is available. |

Rate limits for the logout routes: 30 per IP and 10 per user per minute each.

## Must-do rules

1. **Never run two refreshes at once.** Each refresh cookie works once. If two tabs or two parallel calls send the same cookie, the backend treats it as token theft: it **revokes the session** and logs the user out everywhere on that session.

2. **Keep the access token in memory only.** JavaScript cannot read or clear the HttpOnly refresh cookie. The backend clears it on `logout`, `logout-all`, `password/change`, `password/reset`, and when the user revokes their **own** current session or device (2.8.16).

3. **Refresh does not lift restrictions.** A session waiting for a password change (`403 / 1043`) stays restricted after a refresh.

4. `logout` **and** `logout-others` **are complementary.** `logout` ends only this device's session; `logout-others` ends every session except this one; `logout-all` ends all of them. Devices stay registered in every case; see 2.8.16 to remove a device.

5. **Treat** `reauthenticationRequired: true` **or** `loginRequired: true` **as a hard sign-out.** The access token is dead immediately: the next protected call returns `401 / 1020`.

## Push notifications and logout (2026-11-19)

Logout this device, logout others and logout all do not revoke the browser's push token, and neither does a session timeout. Only Revoke Device (2.8.16) does. If a user should stop receiving pushes on this browser when signing out, call `DELETE /api/v1/identity/devices/current/push-token` (3.5.1.31) *before* `POST /api/v1/identity/logout`: after logout the access token is invalid and the call would return 401. See 2.8.27.
