---
pageId: "113344514"
title: "2.8.2. Login with MFA"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-07T16:31:44.203Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113344514/2.8.2.+Login+with+MFA"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.2. Login with MFA

> **Source.** Verified against the repository code on 2026-12-07 (branch `pre-dev`, commit `f42e3cd4`, also contained in `dev`) and the decision records `2026-12-01-login-account-locked-response` and `2026-11-23-retire-activation-mfa`.

## When this flow applies

This is the normal sign-in for every **active** user, including a new user who has just accepted an invitation (Accept Invitation already activates the account, 2.8.9) and the Super Admin after their first password change. MFA is always required: a token is issued only after the OTP is verified. Next steps after MFA succeeds:

- `mustChangePassword: false` (normal case): run the Post-Login Bootstrap (**2.8.3**).

- `mustChangePassword: true`: go to **2.8.1** step 3, the forced password change.

`nextStep` is always `VERIFY_LOGIN_MFA`. The old activation code step (`VERIFY_ACTIVATION_MFA`, and the `activation/mfa/verify` and `activation/mfa/resend` routes) no longer exists: both routes answer `404`, and a user who is not activated is refused with the generic `401 / 1001`. Remove any activation-code screen.

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `POST /api/v1/identity/login` | Public, Origin header | Body: `{identifier, password, clientDeviceId, location?}`. Returns a challenge, never a token. |
| `POST /api/v1/identity/mfa/verify` | Public, Origin header, `credentials: 'include'` | Body: `{challengeId, otp, clientDeviceId}`. Returns the access token and sets the `ib_refresh` cookie. |
| `POST /api/v1/identity/mfa/resend` | Public, Origin header | Body: `{challengeId, clientDeviceId}`. Returns a **new** `challengeId`. |

## Sequence: happy path

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Email + password
  FE->>API: POST /identity/login {identifier, password, clientDeviceId}
  API-->>FE: 200 {loginStatus, mfaRequired, challengeId, channel: EMAIL, destinationMasked, expiresAt, resendAvailableAt, nextStep: VERIFY_LOGIN_MFA}
  FE-->>U: OTP screen (code sent to destinationMasked, countdown to expiresAt)

  U->>FE: Enter 6-digit code
  FE->>API: POST /identity/mfa/verify {challengeId, otp, clientDeviceId}
  API-->>FE: 200 {authenticationStatus, accessToken, tokenType, accessTokenExpiresAt, sessionId, sessionIdleExpiresAt, sessionAbsoluteExpiresAt, mustChangePassword} + Set-Cookie ib_refresh
  FE->>FE: Keep accessToken in memory
  alt mustChangePassword = false
    Note over FE: Go to Post-Login Bootstrap (2.8.3)
  else mustChangePassword = true
    Note over FE: Go to forced Change Password (2.8.1)
  end
```

## Sequence: failures and resend

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  FE->>API: POST /identity/login
  alt 401 / 1001
    API-->>FE: Authentication failed
    FE-->>U: "Invalid email or password" (same for unknown email, wrong password before the lock, inactive or blocked account)
  else 423 / 1113
    API-->>FE: Account locked. data[0] = {lockedUntil, retryAfterSeconds} and a Retry-After header
    FE-->>U: "Account temporarily locked" with the time it ends. Offer Forgot Password (2.8.6).
  else 429 / 1002
    API-->>FE: Too many login attempts
    FE-->>U: "Too many attempts. Try again later"
  end

  Note over U,API: OTP screen
  opt Resend code (enabled once now >= resendAvailableAt)
    FE->>API: POST /identity/mfa/resend {challengeId, clientDeviceId}
    alt 200
      API-->>FE: {challengeId (NEW), destinationMasked, expiresAt, resendAvailableAt}
      FE->>FE: Replace challengeId and reset both timers
    else 429 / 1011 cooldown
      API-->>FE: wait until resendAvailableAt
    else 403 / 1012 resend limit (5)
      API-->>FE: back to Login
    else 401 / 1013 or 1014
      API-->>FE: challenge unusable or expired, back to Login
    else 429 / 1015
      API-->>FE: Route budget used, wait Retry-After
    end
  end

  FE->>API: POST /identity/mfa/verify {challengeId, otp, clientDeviceId}
  alt 401 / 1004 wrong code
    API-->>FE: Clear the field, retry on the same challengeId
  else 403 / 1006 attempts exhausted (5, counted across resends)
    API-->>FE: back to Login
  else 401 / 1005 expired
    API-->>FE: back to Login
  else 401 / 1007 invalid (superseded, other device, password changed)
    API-->>FE: back to Login
  else 429 / 1009
    API-->>FE: Route budget used, wait Retry-After
  else 503 / 1010
    API-->>FE: Nothing consumed, retry the same code
  end
```

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| login | `200`, `nextStep: VERIFY_LOGIN_MFA` | Show the OTP screen. Store `challengeId`, `expiresAt` and `resendAvailableAt`. |
| login | `401 / 1001` | One generic message. The backend deliberately does not say whether the email exists, the password was wrong or the account is inactive. Do not infer a lock from `1001`. |
| login | `423 / 1113` | The account is locked: the failed attempt that reached the limit, or any attempt while the lock lasts, **even with the right password**. Show "temporarily locked" and when it ends from `data[0].lockedUntil` (or `retryAfterSeconds` / the `Retry-After` header). Do not show a number of attempts left; none is ever returned. Offer Forgot Password (2.8.6), which lifts the lock. |
| login | `429 / 1002` | Back off. |
| login | `503 / 1003` | Retry the login. |
| mfa/verify | `200` | Session started. Branch on `mustChangePassword`. |
| mfa/verify | `401 / 1004` | Wrong code. Let the user retry. |
| mfa/verify | `403 / 1006` | Attempts exhausted. Restart from login. |
| mfa/verify | `401 / 1005` | Code expired. Restart from login. |
| mfa/verify | `401 / 1007` | Challenge invalid. Restart from login. |
| mfa/verify | `429 / 1009` | Route budget used. Wait `Retry-After`; the challenge is untouched. |
| mfa/verify | `503 / 1010` | Retry with the same code. |
| mfa/resend | `200` | Use the new `challengeId`. The old one is dead. |
| mfa/resend | `429 / 1011` | Cooldown. Wait until `resendAvailableAt`. |
| mfa/resend | `403 / 1012` | Resend limit reached. Restart from login. |
| mfa/resend | `401 / 1013` or `401 / 1014` | Challenge unusable or expired. Restart from login. |
| mfa/resend | `429 / 1015` | Route budget used. Wait `Retry-After`. |
| mfa/resend | `503 / 1016` | The current code still works. |
| all three | `400 / 0001` | Field messages, including a body that isn't valid JSON. |
| all three | `403 / 0005` | Origin problem (configuration). |
| all three | `413 / 0003` | Request body too large. This is a frontend bug. |

## Notes

- **Lockout (defaults):** 3 wrong passwords within 15 minutes lock the account for 30 minutes. The lock is a flat period: attempts while locked do not extend it, and when it ends the count starts again from 1. It also ends when the user resets their password (2.8.6) or an administrator unlocks the account. Only login answers `423 / 1113`; MFA verify, resend and refresh keep their generic answers.

- **Wrong OTP codes** count across resends, 5 in total per login.

- **A new login replaces the previous challenge.** Only the latest `challengeId` works.

- **Device id:** send the same `clientDeviceId` (16 to 128 characters) to login, verify and resend. A different value returns `1007`/`1013` and uses no attempt.

- **Bank users and a bank that is not active.** Before sign-in the bank's state is not revealed: a bank (EXTERNAL) user whose bank is not `ACTIVE` gets the same generic answers as any other failure (`1001` at login, `1007` at mfa/verify, `1017` at token refresh). Once signed in, every protected call except logout answers `403 / 4002` while the bank is not active; see Global response handling in 2.8.

- **2.8.10 is retired.** "Resume an Abandoned Activation" described the activation code step, which no longer exists.
