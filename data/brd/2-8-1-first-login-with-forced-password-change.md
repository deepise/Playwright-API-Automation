---
pageId: "113279021"
title: "2.8.1. First Login with Forced Password Change"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:31:22.475Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113279021/2.8.1.+First+Login+with+Forced+Password+Change"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.1. First Login with Forced Password Change

> **Source.** Verified against the repository code on 2026-12-07 (branch `pre-dev`, commit `f42e3cd4`, also contained in `dev`).

## When this flow applies

This flow applies to an account that signs in with `mustChangePassword: true`. Today that is the **bootstrapped Super Admin**: on its first sign-in it must replace the initial password before it can use the platform.

- **Normal login.** A regular user who completed invitation activation has already set their own password (Accept Invitation, 2.8.9), so they follow **2.8.2** instead.

- **Second and later logins.** Once the password is changed, the Super Admin also uses **2.8.2**: login, then MFA only.

The order is: Login, then MFA, then Change Password. After the change, every session is revoked, so the user must **log in again** (Login, then MFA) before the post-login bootstrap.

## APIs used

| Step | API | Auth |
| --- | --- | --- |
| 1 | `POST /api/v1/identity/login` | Public, Origin header |
| 2 | `POST /api/v1/identity/mfa/verify` | Public, Origin header, `credentials: 'include'` |
| 3 (optional) | `GET /api/v1/identity/me` | Bearer |
| 4 | `GET /api/v1/identity/password-policy` | Public |
| 5 | `POST /api/v1/identity/password/change` | Bearer, `credentials: 'include'` |
| 6 | Log in again with 2.8.2, then 2.8.3 |  |

## Sequence

```mermaid
sequenceDiagram
  autonumber
  actor U as Super Admin
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Email + initial password
  FE->>API: POST /identity/login {identifier, password, clientDeviceId}
  API-->>FE: 200 {loginStatus, mfaRequired, challengeId, channel, destinationMasked, expiresAt, resendAvailableAt, nextStep: VERIFY_LOGIN_MFA}
  Note over U,API: 6-digit code is emailed
  U->>FE: Enter OTP
  FE->>API: POST /identity/mfa/verify {challengeId, otp, clientDeviceId}
  API-->>FE: 200 {accessToken, accessTokenExpiresAt, mustChangePassword: true, sessionId, ...} + Set-Cookie ib_refresh

  Note over FE: mustChangePassword = true means a restricted session.<br/>Route to the forced Change Password screen.
  opt Show the user's name on the screen
    FE->>API: GET /identity/me
    API-->>FE: 200 {email, displayName, mustChangePassword: true, session: null}
  end
  FE->>API: GET /identity/password-policy
  API-->>FE: 200 {policyVersion, minLength, maxLength, requireUppercase, requireLowercase, requireNumber, requireSpecial, disallowEmail, disallowName, ruleCodes, ...}

  U->>FE: Current password + new password + confirm
  FE->>API: POST /identity/password/change {currentPassword, newPassword, confirmPassword}
  alt Password changed
    API-->>FE: 200 {passwordChanged: true, loginRequired: true, sessionsRevoked: true} + cookie cleared
    FE->>FE: Discard the access token
    Note over FE: Go to Login (2.8.2) with the NEW password,<br/>then Post-Login Bootstrap (2.8.3)
  else 400 / 1037 current password wrong
    API-->>FE: error
    FE-->>U: "Current password is incorrect"
  else 400 / 1034 new password fails policy or history
    API-->>FE: error
    FE-->>U: Show the policy rules again
  else 400 / 0001 validation (e.g. confirm mismatch)
    API-->>FE: error with field messages
  end
```

## Restricted session rules

While `mustChangePassword` is `true`:

- **Allowed:** `GET /identity/me`, `POST /identity/password/change` and `POST /identity/logout`.

- **Refused:** every other protected API returns `403 / 1043`, including `/authorization/me/capabilities`, `PATCH /identity/me` (2.8.29), the step-up MFA routes (2.8.28), `logout-others`, `logout-all`, and the sessions and devices routes (2.8.16). Do **not** run the post-login bootstrap yet.

- **Refresh doesn't help:** a token refresh does **not** lift the restriction.

- **Public APIs** still work, for example `password-policy`.

## Response handling

| Step | Response | Frontend action |
| --- | --- | --- |
| Login | `401 / 1001` | Generic "Invalid email or password". See 2.8.2 for all login outcomes, including the locked account (`423 / 1113`). |
| Login | `423 / 1113` | Account temporarily locked after repeated wrong passwords. Show "locked" and `Retry-After`, and offer Forgot Password (2.8.6). See 2.8.2. |
| MFA verify | `mustChangePassword: true` | Go to the forced Change Password screen. Hide all navigation except Logout. |
| MFA verify | `mustChangePassword: false` | Normal session. Go to 2.8.3. |
| Any API | `403 / 1043` | Return to the Change Password screen. |
| password-policy | `429 / 1076`, `503 / 1075` | Retry later; keep the form usable with the last known rules. |
| Change password | `200`, `loginRequired: true` | Clear local session state and show Login with "Password changed. Please sign in again." |
| Change password | `400 / 1037` | Current password is wrong. Let the user retry. |
| Change password | `400 / 1034` | The new password fails the policy, or matches the current password or one of the previous 3. The message is always "Password does not meet policy or history requirements"; it never says which rule failed. |
| Change password | `401 / 1020` | The session ended while the request ran. Go to Login. |
| Change password | `429 / 1038` | Too many attempts. Wait and retry. |
| Change password | `503 / 1039` | Nothing changed. Retry. |

## Notes

- **Mirror the policy client-side.** Use `GET /identity/password-policy` to validate as the user types; `ruleCodes[]` lists the rules in force and `policyVersion` tells you when to re-fetch. The server still decides: the password-history rule can only be checked on the server.

- **All sessions end.** A password change revokes **all** sessions on all devices, including this one, and no new token is issued.
