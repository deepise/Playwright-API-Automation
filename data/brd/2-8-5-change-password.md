---
pageId: "113213472"
title: "2.8.5. Change Password"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:32:35.776Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113213472/2.8.5.+Change+Password"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.5. Change Password

> **Source.** Verified against the repository code on 2026-12-07 (branch `pre-dev`, commit `f42e3cd4`, also contained in `dev`).

## When this flow applies

A signed-in user chooses to change their own password, for example from their profile. The forced change on first login uses the same API: see **2.8.1**. The route also works while a password change is pending (`403 / 1043` does not apply to it). It needs no permission and no step-up MFA.

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `GET /api/v1/identity/password-policy` | Public | Rules for client-side validation |
| `POST /api/v1/identity/password/change` | Bearer, `credentials: 'include'` | Body: `{currentPassword, newPassword, confirmPassword}` |

## Sequence

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open "Change password"
  FE->>API: GET /identity/password-policy
  API-->>FE: 200 {policyVersion, minLength, maxLength, require*, disallowEmail, disallowName, previousPasswordsChecked, ruleCodes}
  U->>FE: Current + new + confirm
  FE->>FE: Validate against the policy (length, character classes, no email or name)
  FE->>API: POST /identity/password/change {currentPassword, newPassword, confirmPassword}
  alt 200
    API-->>FE: {passwordChanged: true, loginRequired: true, sessionsRevoked: true} + cookie cleared
    FE->>FE: Discard token and app state
    FE-->>U: "Password changed. Sign in again" and go to Login (2.8.2)
  else 400 / 1037
    API-->>FE: Current password incorrect
  else 400 / 1034
    API-->>FE: New password fails policy or matches the current or one of the previous 3
    FE->>API: GET /identity/password-policy (refresh rules if policyVersion changed)
  else 400 / 0001
    API-->>FE: Validation (e.g. confirmPassword mismatch)
  else 401 / 1020
    API-->>FE: Session ended while the request ran
    FE-->>U: Go to Login
  else 429 / 1038 or 503 / 1039
    API-->>FE: Nothing changed. Retry later
  end
```

## Response handling

| Response | Frontend action |
| --- | --- |
| `200` | All sessions on **all devices** end, this one included. Clear state and send the user to Login. |
| `400 / 1037` | "Current password is incorrect." |
| `400 / 1034` | The new password fails the policy, or matches the current password or one of the previous 3. The message is always "Password does not meet policy or history requirements"; it never says which rule, and the history rule can only be checked by the server. |
| `400 / 0001` | Show the field messages. |
| `401 / 1020` | Refresh and retry once (2.8.4). If that fails, or the session or credentials changed while the request ran, go to Login. |
| `429 / 1038` | Back off. |
| `503 / 1039` | Nothing changed. Retry. |
| password-policy `429 / 1076`, `503 / 1075` | Retry later; keep the form usable with the last known rules. |

## Policy rules for client-side validation

- **Length:** at least `minLength` (12) and at most `maxLength` (128), counted in Unicode characters.

- **Character classes:** an uppercase letter, a lowercase letter, a digit and a special character. Special means any character that is not a letter, digit or whitespace.

- `disallowEmail`**:** the password must not contain the email address, or its local part if that is 3 characters or longer.

- `disallowName`**:** the password must not contain the first, middle or last name if it is 3 characters or longer.

- `previousPasswordsChecked` (3): the new password must also differ from the current password and from this many earlier passwords. Only the server can check this.

- `ruleCodes[]` lists the rules in force, so the UI can show the checklist the server will apply.

- **Re-fetch on change:** if `policyVersion` changes, re-fetch the policy and rebuild the validators.
