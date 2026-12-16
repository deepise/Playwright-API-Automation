---
pageId: "113442838"
title: "2.8.10. Resume an Abandoned Activation"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-07T16:31:34.117Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113442838/2.8.10.+Resume+an+Abandoned+Activation"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.10. Resume an Abandoned Activation

**Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, detached HEAD at the merge of PR #201). For exact fields use Swagger. If this page and the API disagree, the API is right.

> **Warning**
>
> **RETIRED 2026-11-23 (Jira IB-3). This flow no longer exists. It is replaced by 2.8.9 (Accept Invitation and Activate Account).** Accept Invitation activates the account the moment the invitee sets a password, so nobody is left half-activated and no account is in the `REGISTERED` state. `POST /identity/activation/mfa/verify` and `POST /identity/activation/mfa/resend` were removed and answer `404`. Login never answers `VERIFY_ACTIVATION_MFA`: `nextStep` is always `VERIFY_LOGIN_MFA`. Do not build an activation-code screen. Decision records: docs/decisions/2026-11-23-activate-on-accept.md and docs/decisions/2026-11-23-retire-activation-mfa.md.

## What happens when an invitee comes back

Use this table to decide what to show. The activation Verify and Resend calls from the old version of this page must not be used.

| Invitee situation | What the backend does | What the frontend does |
| --- | --- | --- |
| Link not used yet and still valid (48 h) | Validate answers `200`. | Show the set-password form (2.8.9). |
| Link not used and expired, revoked or replaced by a newer one | Validate and Accept answer `400 / 1040` (the reason is never revealed). | Show the generic "invalid or expired" page. Ask the administrator to Resend (2.8.8) or invite again (2.8.7). |
| Password already set (link used) | The account is `ACTIVE`. The old link answers `400 / 1040`. | Send the user to Login (2.8.2). Do not offer to set the password again. |
| Password forgotten after setting it | The account is `ACTIVE`, so Forgot Password works. | Use Forgot and Reset Password (2.8.6). |
| Tries to sign in before ever setting a password | Login answers the generic `401 / 1001`. | Show the normal wrong-credentials message. The invitee needs the invitation link (or a Resend from the administrator). |
| Wrong password three times at Login | `423 / 1113` with `data: [{lockedUntil, retryAfterSeconds}]` and a `Retry-After` header. The lock is 30 minutes. | Show that the account is temporarily locked and until when, and point to Forgot Password (2.8.6). See 2.8.2. |

## APIs used

None of its own. Use the calls on 2.8.9 (validate, password-policy, accept), 2.8.2 (login, mfa/verify), 2.8.6 (forgot and reset password) and 2.8.8 (resend, revoke).

## Notes

- An administrator can still Resend or Revoke only while the invitation is `PENDING` or `EXPIRED`. Once the invitee has set a password the invitation is accepted and both answer `409 / 1058`.

- Error codes 1046 to 1053 (the old activation codes) are retired and are never returned.
