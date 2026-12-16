---
pageId: "113442817"
title: "2.8.6. Forgot and Reset Password"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:32:50.372Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113442817/2.8.6.+Forgot+and+Reset+Password"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.6. Forgot and Reset Password

> **Source.** Verified against the repository code on 2026-12-07 (branch `pre-dev`, commit `f42e3cd4`, also contained in `dev`).

## When this flow applies

Use this flow when a user cannot sign in because they forgot their password, or their account is locked after too many wrong passwords (Login answered `423 / 1113`, see 2.8.2). A successful reset also lifts the lockout and any pending forced password change.

The same `/reset-password` page and the same two APIs (`reset/verify`, `reset`) are used by the "set a new password" link in the email sent when an administrator reactivates a user. That link lives 24 hours by default instead of the forgot-password lifetime.

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `POST /api/v1/identity/password/forgot` | Public, Origin header | Body: `{identifier, clientDeviceId?}`. Always answers `200`. |
| `POST /api/v1/identity/password/reset/verify` | Public, Origin header | Body: `{token}`. Checks the link before the form is shown. |
| `GET /api/v1/identity/password-policy` | Public | Rules for the form |
| `POST /api/v1/identity/password/reset` | Public, Origin header, `credentials: 'include'` | Body: `{token, newPassword, confirmPassword}` |

The email link opens `{APP_URL}/reset-password?token=<token>`, so the frontend needs a `/reset-password` route that reads the `token` query parameter.

## Sequence

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API
  participant M as Email

  U->>FE: "Forgot password?" and enter email
  FE->>API: POST /identity/password/forgot {identifier}
  API-->>FE: 200 {requestAccepted: true} (same answer whether or not the account exists)
  FE-->>U: "If an account exists, we have emailed a reset link"
  API-)M: Reset link (single use, 30 min by default) only for an eligible account

  U->>FE: Open /reset-password?token=...
  FE->>API: POST /identity/password/reset/verify {token}
  alt 200 {verified: true}
    FE->>API: GET /identity/password-policy
    API-->>FE: policy rules
    FE-->>U: Show the new-password form
  else 400 / 1031
    API-->>FE: Link invalid, expired, used or superseded
    FE-->>U: "This link is no longer valid. Request a new one"
  else 429 / 1032 or 503 / 1033
    API-->>FE: Wait Retry-After / retry later; the link is still valid
  end

  U->>FE: New password + confirm
  FE->>API: POST /identity/password/reset {token, newPassword, confirmPassword}
  alt 200
    API-->>FE: {passwordReset: true, loginRequired: true} + cookie cleared
    FE-->>U: "Password reset. Please sign in" and go to Login (2.8.2)
  else 400 / 1034 policy or history
    API-->>FE: Show the policy and let the user retry (5 failures void the link)
  else 400 / 1031
    API-->>FE: Link no longer usable, request a new one
  end
```

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| forgot | `200` | Always show the neutral "if an account exists…" message. Responses take at least ~750 ms by design. |
| forgot | `429 / 1029` | Too many requests (3 per email, 20 per IP within 15 min). Back off. |
| forgot | `503 / 1030` | Retry later. |
| reset/verify | `200` | Show the form. Repeating the call is harmless. |
| reset/verify | `400 / 1031` | One generic "link invalid or expired" page with a "request new link" action. |
| reset/verify | `429 / 1032`, `503 / 1033` | Wait `Retry-After` / retry later. The link stays valid. |
| password-policy | `429 / 1076`, `503 / 1075` | Retry later; keep the form usable with the last known rules. |
| reset | `200` | Go to login. |
| reset | `400 / 1034` | Show the policy. The message is always "Password does not meet policy or history requirements". Each failure counts, and the 5th voids the link (then `1031`). |
| reset | `400 / 0001` | For example confirm mismatch. This does not count as an attempt. |
| reset | `400 / 1031` | Request a new link. |
| reset | `429 / 1035`, `503 / 1036` | Retry later. |
| any | `403 / 0005` | Origin problem (configuration). |

## What a reset does

- **Sessions.** Every session on every device is signed out. Existing access tokens get `1020` and refresh gets `1017`.

- **Lockout and forced change.** The failed-login lockout is cleared, and so is any pending forced password change.

- **Pending codes.** Any pending login MFA codes stop working.

- **No auto-login.** The user must sign in again with Login + MFA.

- **Newer links win.** A newer forgot-password request replaces the older link.

## Notes

- **Link lifetime** is 30 minutes by default for forgot-password (configurable by the backend team), so show "the link expires soon" rather than a fixed number unless you confirm the environment.

- **Locked users.** A locked account can still request a link. The reset is the way out of the lock before it ends by itself (30 minutes by default).
