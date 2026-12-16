---
pageId: "165412865"
title: "2.8.28. Step-Up MFA: Confirm It Is You Before a Sensitive Action"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-12-07T16:30:44.813Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165412865/2.8.28.+Step-Up+MFA+Confirm+It+Is+You+Before+a+Sensitive+Action"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.28. Step-Up MFA: Confirm It Is You Before a Sensitive Action

> **Source.** Verified against the repository code on 2026-12-07 (branch `pre-dev`, commit `f42e3cd4`, also contained in `dev`) and the decision record `docs/decisions/2026-11-12-step-up-mfa.md`. Backend APIs 3.5.1.28 and 3.5.1.29. Not yet confirmed on a deployed environment, and real email delivery of the code has not been exercised.

## When this flow applies

Some actions (for example creating a role, assigning a role, changing a tenant) need the user to have proven themselves with MFA **in the last 15 minutes**. If the session's last MFA is older, the action is refused with **`403 / 2009`** ("recent MFA required") and nothing is changed.

The user does **not** have to log in again. They ask for a 6-digit code by email, type it, and the **same access token** works again. No new token or cookie is issued.

The 15 minutes count from the last successful login MFA or step-up verification. Activity does not extend them.

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `POST /api/v1/identity/step-up/mfa/challenge` (3.5.1.28) | Bearer. **No body** (any property is `400 / 0001`). No permission. No Origin check. | Emails a 6-digit code. Returns `{challengeId, channel: "EMAIL", destinationMasked, expiresAt, resendAvailableAt}`. Calling it again **replaces** the pending code (this is also the "resend" button). |
| `POST /api/v1/identity/step-up/mfa/verify` (3.5.1.29) | Bearer. No permission. No Origin check. | Body: `{challengeId, code}`; `code` is exactly 6 digits. Returns `{mfaVerifiedAt, validForSeconds}` (900 by default). |

Both need an unrestricted session: while a password change is pending they return `403 / 1043`. Neither route ever returns `403 / 2009` itself. Requesting a code while MFA is still fresh is allowed.

## Which actions need step-up

The need is a flag on the **permission** that a route checks, not on the URL. Do not hard-code a list of routes.

- `GET /authorization/me/capabilities` (2.8.3) returns `requiresStepUpMfa` on every grant. When it is `true`, an action that uses that permission may answer `403 / 2009`. Compare `session.mfaVerifiedAt` from `GET /identity/me` with the 15-minute window to warn the user before they start.

- Each route's Swagger error list shows `403 / 2009` where it can happen. Trust that and the capabilities flag, not this page, for a given route.

- In the default permission set, these permissions carry the flag: `TENANT.CREATE`, `TENANT.UPDATE`, `USER.UPDATE`, `USER.DEACTIVATE`, `AUTHORIZATION.ROLE.CREATE` / `.UPDATE` / `.DEACTIVATE`, `AUTHORIZATION.PERMISSION.GRANT` / `.REVOKE`, `AUTHORIZATION.ASSIGNMENT.CREATE` / `.REVOKE`, `AUTHORIZATION.SCOPE.UPDATE`, `AUTHORIZATION.RULE.UPDATE`, `NOTIFICATION.CONFIG.UPDATE`, `NOTIFICATION.TEMPLATE.UPDATE`, `AUDIT.EXPORT`, `AUDIT.CROSS_TENANT.READ`, `AUDIT.SENSITIVE_DATA.READ`, `AUDIT.ARCHIVE.RETRIEVE`, `REPORT.EXPORT`, `DATA_INGESTION.UPLOAD`, `USER_MANAGEMENT.DEPARTMENT.CREATE` / `.UPDATE`, `USER_MANAGEMENT.DEPARTMENT_MAPPING.UPDATE`, `SALES_CRM.PROSPECT.ASSIGN` / `.ARCHIVE` / `.RESTORE`, `SALES_CRM.TARGET.ASSIGN` / `.REASSIGN` / `.PAYMENT_CONFIRM`, `SALES_CRM.ORGANISATION_DETAILS.UPDATE`, `SALES_CRM.CLIENT.INVITE_HR_ADMIN` / `.UPDATE` / `.DEACTIVATE` / `.RESTORE`, `APPROVAL.DECIDE`. (`SESSION.REVOKE` and `DEVICE.REVOKE` also carry the flag, but the session and device revoke routes in 2.8.16 do not check them, so they do not return `2009`.)

- **No** step-up in the default set: `USER.INVITE` (sending, resending and revoking invitations), `USER.READ`, the other `*.READ` permissions, and Update My Profile (2.8.29).

- The list is the seeded default and can change with the permission data. It is not a promise that every listed permission is checked by a route today.

## Sequence: from 2009 to the retried action

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Sensitive action (for example Assign Role)
  FE->>API: POST /sensitive/action (Idempotency-Key K, If-Match if the route needs it)
  API-->>FE: 403 / 2009 Recent MFA required
  FE-->>U: "Confirm it is you" dialog. Keep the form data and the key K.

  FE->>API: POST /identity/step-up/mfa/challenge (Bearer, no body)
  alt 200
    API-->>FE: {challengeId, channel: EMAIL, destinationMasked, expiresAt, resendAvailableAt}
    Note over U,API: 6-digit code is emailed
    FE-->>U: Code field, destinationMasked, countdown to expiresAt, Resend enabled at resendAvailableAt
  else failure
    API-->>FE: error, see Response handling
  end

  U->>FE: Types the 6-digit code
  FE->>API: POST /identity/step-up/mfa/verify {challengeId, code}
  alt 200
    API-->>FE: {mfaVerifiedAt, validForSeconds}
    FE->>API: Repeat POST /sensitive/action (same key K, same body)
    API-->>FE: 2xx
  else 401 / 1082 wrong code
    API-->>FE: error
    FE-->>U: "Incorrect code", clear the field, retry with the same challengeId
  end
```

## Sequence: failures and resend

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  Note over FE,API: Request a code (also the Resend button)
  FE->>API: POST /identity/step-up/mfa/challenge
  alt 200
    API-->>FE: NEW challengeId. The previous code stops working.
    FE->>FE: Replace challengeId and reset both timers
  else 429 / 1078 cooldown
    API-->>FE: Retry-After header
    FE-->>U: Disable Resend until resendAvailableAt or Retry-After
  else 403 / 1079 resend limit reached
    API-->>FE: error
    FE-->>U: Stop offering Resend. Tell the user to try later.
  else 429 / 1080
    API-->>FE: Wait Retry-After
  else 503 / 1081
    API-->>FE: No code was issued. Retry later.
  end

  Note over FE,API: Verify the code
  FE->>API: POST /identity/step-up/mfa/verify {challengeId, code}
  alt 401 / 1083 expired
    API-->>FE: error
    FE->>API: POST /identity/step-up/mfa/challenge (new code)
  else 403 / 1084 attempts used up
    API-->>FE: error
    FE->>API: POST /identity/step-up/mfa/challenge after the cooldown (new code)
  else 401 / 1085 challenge unusable
    API-->>FE: error (replaced, already used, or issued to another session)
    FE->>API: POST /identity/step-up/mfa/challenge (new code)
  else 429 / 1086
    API-->>FE: Wait Retry-After. The code is untouched.
  else 503 / 1087
    API-->>FE: Nothing consumed. Resubmit the same code.
  end
```

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| any sensitive action | `403 / 2009` | Open the step-up dialog and keep the form data. After a successful verify, repeat the action once, with the same `Idempotency-Key` where the route uses one. |
| challenge | `200` | Show the code field. Store `challengeId`, `expiresAt` (10 minutes by default), `resendAvailableAt` (30 seconds by default). Show `destinationMasked` only, never a full email. |
| challenge | `429 / 1078` | Resend cooldown. Wait for `Retry-After`. |
| challenge | `403 / 1079` | Resend limit of this attempt reached (5 by default). Stop; try again later. |
| challenge | `429 / 1080` | Route rate limit. Wait `Retry-After`. |
| challenge | `503 / 1081` | No code was issued. Retry later. |
| challenge, verify | `403 / 1043` | Password change pending. Go to 2.8.1. |
| challenge, verify | `401 / 1020` | Access token rejected. Refresh and retry (2.8.4). If the session is gone, go to Login. |
| challenge | `400 / 0001` | Frontend bug: this route takes no body. |
| verify | `200` | Close the dialog and repeat the action. The window is `validForSeconds` (900 by default) from `mfaVerifiedAt`. Refetching `GET /identity/me` shows the new `session.mfaVerifiedAt`. |
| verify | `401 / 1082` | Wrong code. Let the user retry on the same `challengeId` (5 attempts by default). |
| verify | `401 / 1083` | Code expired. Request a new one. |
| verify | `403 / 1084` | Attempts used up. Only this challenge is dead: request a new code after the cooldown. No lock, no logout. |
| verify | `401 / 1085` | Challenge unknown, replaced by a newer one, already used, or from another session. Request a new code. No attempt is used. |
| verify | `429 / 1086` | Wait `Retry-After`. |
| verify | `503 / 1087` | Nothing consumed. Resubmit the same code. |
| verify | `400 / 0001` | `challengeId` is not a UUID or `code` is not exactly 6 digits. Validate on the client first. |

## Rules to know

- **Same session only.** A code works only for the session that requested it. Other tabs share the session (and the memory-only token), so one step-up serves them all until the window ends.

- **A newer code wins.** Only the latest `challengeId` can be verified. A repeat request replaces the older code, so always use the last response.

- **Resend count is per attempt.** It restarts after a successful verify, or after a challenge expires or its attempts are used up.

- **No permission needed.** Any signed-in user can step up. MFA proves who is acting; it grants no authority.

- **Login MFA is separate.** Login MFA (2.8.2) is unchanged. A user who logs in again also gets a fresh MFA time, but step-up avoids the extra login.

- **No Origin or cookie needs.** Both routes are bearer-only: `Authorization: Bearer <token>`. `credentials: 'include'` is not required.

- **After the window.** When `validForSeconds` have passed, the next flagged action returns `2009` again and the flow repeats.
