---
pageId: "113344556"
title: "2.8.9. Accept Invitation and Activate Account"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-07T16:31:16.192Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113344556/2.8.9.+Accept+Invitation+and+Activate+Account"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.9. Accept Invitation and Activate Account

**Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, detached HEAD at the merge of PR #201). For exact fields use Swagger. If this page and the API disagree, the API is right.

> **Note**
>
> **Changed 2026-11-23 (Jira IB-3, PO-approved).** Setting the password activates the account: there is no activation code and no Verify or Resend step. The invitee goes straight to Login. Verify and Resend Activation MFA were retired the same day (`404`), and Login never answers `VERIFY_ACTIVATION_MFA`, so the frontend has no activation-code screen at all. Decision records: docs/decisions/2026-11-23-activate-on-accept.md and docs/decisions/2026-11-23-retire-activation-mfa.md.

## When this flow applies

The invitee clicks the link in the invitation email. The link opens `{APP_URL}/invitation/accept?token=<token>`, so the frontend needs an `/invitation/accept` route that reads the `token` query parameter. All the APIs on this page are **public**: the invitee has no session yet.

Order: Validate link, then Set password (Accept), then **Login** (2.8.2). Accept activates the account, so there is no activation code. Accept does **not** sign the user in.

The same three calls serve internal invitations (2.8.7) and bank invitations (2.8.35). Use `fetch` from the frontend origin: a wrong or missing `Origin` on Accept is `403 / 0005`. None of these calls takes a bearer token, `Idempotency-Key` or `If-Match`.

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `GET /api/v1/identity/invitations/{token}/validate` | Public | Read-only check of the link. Sent with `Referrer-Policy: no-referrer` because the token is in the path. |
| `GET /api/v1/identity/password-policy` | Public | Rules for the password form (`ruleCodes[]`, `policyVersion`) |
| `POST /api/v1/identity/invitations/accept` | Public, Origin header | Body: `{token, newPassword, confirmPassword}` |

## Sequence: happy path

```mermaid
sequenceDiagram
  autonumber
  actor I as Invitee
  participant FE as Frontend
  participant API as Backend API

  I->>FE: Open /invitation/accept?token=...
  par
    FE->>API: GET /identity/invitations/{token}/validate
    API-->>FE: 200 {valid: true, nextStep: SET_PASSWORD}
  and
    FE->>API: GET /identity/password-policy
    API-->>FE: 200 policy rules
  end
  FE-->>I: Set-password form

  I->>FE: New password + confirm
  FE->>API: POST /identity/invitations/accept {token, newPassword, confirmPassword}
  API-->>FE: 200 {invitationAccepted: true, activated: true, loginRequired: true, nextStep: LOGIN}
  FE-->>I: "Password set. Please sign in"
  Note over I,API: The account is already ACTIVE with its invited roles. No activation code is sent.<br/>Continue with Login with MFA (2.8.2).
```

## Sequence: failures

```mermaid
sequenceDiagram
  autonumber
  actor I as Invitee
  participant FE as Frontend
  participant API as Backend API

  FE->>API: GET /identity/invitations/{token}/validate
  alt 400 / 1040 or 400 / 0001
    API-->>FE: Link unusable (unknown, expired, revoked, superseded, already used, malformed)
    FE-->>I: One generic page: "This invitation link is invalid or has expired. Ask your administrator for a new invitation"
  end

  FE->>API: POST /identity/invitations/accept
  alt 400 / 1034
    API-->>FE: Password fails policy, link still usable, let them retry
  else 400 / 1040
    API-->>FE: Link no longer usable (double submit, another tab won, revoked or resent meanwhile, the bank is not active, or the invitee's department or reporting manager no longer qualifies)
    Note over FE: If this browser already succeeded, send the user to Login (2.8.2)
  else 503 / 1045
    API-->>FE: Nothing changed (a dependency was unavailable), safe to retry with the same link
  end
```

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| validate | `200` | Show the set-password form. |
| validate | `400 / 1040`, `400 / 0001` | Generic invalid-link page. The backend deliberately does not say whether the link is expired, revoked or used. |
| validate | `429 / 1041`, `503 / 1042` | Retry later. |
| password-policy | `429 / 1076`, `503 / 1075` | Retry later; keep the form usable with the last known rules. |
| accept | `200` | The account is active. No session or cookie is created: send the user to Login (2.8.2). |
| accept | `400 / 1034` | Show the policy again. The message is always "Password does not meet policy or history requirements"; the password must not contain the invitee's email or names. |
| accept | `400 / 0001` | For example confirm mismatch. |
| accept | `400 / 1040` | See the failures diagram. |
| accept | `429 / 1044` | Wait `Retry-After`. |
| accept | `503 / 1045` | Retry with the same link. Nothing was changed. |
| any POST | `403 / 0005` | Origin problem (configuration). |

## Notes

- **No activation code:** Accept activates the account itself. There is no activation OTP screen and no call to the activation Verify or Resend routes anywhere in the frontend; Login always continues with Login MFA.

- **Double submits:** only one of two parallel Accepts succeeds; the other is `400 / 1040`. Disable the button while a request is in flight.

- **A returning invitee** who already set a password just signs in (2.8.2); the old link answers `400 / 1040`. If they forgot the password, they use Forgot Password (2.8.6). If they never set one and the link expired, an admin resends the invitation (2.8.8). See 2.8.10.

- **Accept 400 / 0001** also covers a malformed token or a confirm password that does not match.
