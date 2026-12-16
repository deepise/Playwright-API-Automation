---
pageId: "132710440"
title: "3.5.1.I3. Account Lifecycle Contract Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-29T01:03:11.141Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/132710440/3.5.1.I3.+Account+Lifecycle+Contract+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.I3. Account Lifecycle Contract Specification

note5b5e696f-2d9b-3c68-b198-66da6ae99275panel\_c1

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed. See 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Release 1 amendment, PO-approved 2026-10-28** (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed. See [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

# 1\. Contract Name

Account Lifecycle (`IDENTITY_ACCOUNT_LIFECYCLE_PORT`)

# 2\. Purpose

Let User Management change an account's lifecycle status for Deactivate User (3.5.3.19) and Reactivate User (3.5.3.23), with every Identity-owned effect (sessions, invitations, credentials, reset requests, notifications, audit) applied in the caller's transaction.

**Why it is new.** No existing contract changes account status. The status writer is private to Identity, and `USER_CONTACT_PORT` covers contact fields only.

# 3\. Interface Type

In-process application contract (shared port).

# 4\. API Exposure

INTERNAL. No HTTP route.

# 5\. Primary Consumers

User Management: Deactivate User (3.5.3.19) and Reactivate User (3.5.3.23).

# 6\. Transport

In-process call through the port in `src/shared/identity/`. No self-HTTP calls.

# 7\. Port Rules

Every method:

- runs in the caller's unit of work;

- takes the user's security gate;

- changes status by compare-and-set.

# 8\. Methods

| Method | From | To | Returns |
| --- | --- | --- | --- |
| `deactivate({ userId, actorUserId, actionId }, uow)` | INVITED, REGISTERED, ACTIVE, INACTIVE, LOCKED, SUSPENDED | DEACTIVATED | `{ previousStatus, activatedAt, revokedSessionCount, invitationRevoked }` (effects in section 9) |
| `reactivate({ userId, actorUserId, actionId }, uow)` | DEACTIVATED, `activated_at` set | ACTIVE | `{ passwordResetRequestId, linkExpiresAt }`. Never the token. |
| `restartInvitation({ userId, actorUserId, actionId }, uow)` | DEACTIVATED, `activated_at` empty | INVITED | `{ invitationId, invitationExpiresAt }`. Never the token. |

## Implementation notes (2026-10-29)

- Each success outcome also returns `notificationId`, the queued email: `reactivate` returns `{ passwordResetRequestId, linkExpiresAt, notificationId }` and `restartInvitation` returns `{ invitationId, invitationExpiresAt, notificationId }`.

- The port has a fourth method, `dispatchQueuedEmail(notificationId)`. The caller invokes it after commit to wake delivery. It is best effort and never throws; the Notifications dispatch job delivers the email anyway.

- `restartInvitation` also writes `USER_REACTIVATED` with `reactivationMode: INVITATION_RESTART`, since Release 1 section 10.5 lists the event for both modes.

- `deactivate` takes the user's gate, then the hierarchy lock, then the protected-administration lock, before any Authorization lock.

# 9\. Effects by Method

## deactivate

| Previous status | Identity effect |
| --- | --- |
| ACTIVE, INACTIVE, LOCKED, SUSPENDED | Status → `DEACTIVATED`. Sessions and refresh tokens are revoked with `ACCOUNT_DEACTIVATED`. Open reset requests → `INVALIDATED`. Pending MFA challenges are invalidated. The credential and password history are untouched. |
| INVITED | Status → `DEACTIVATED`. The `PENDING`/`EXPIRED` invitation → `REVOKED` with `USER_DEACTIVATED`, and its email is withdrawn. |
| REGISTERED | Status → `DEACTIVATED`. The `ACCEPTED` invitation is kept as history. The pending `ACTIVATION` challenge is invalidated and its code withdrawn. The credential is kept, to be retired by Reactivate User. |

`activated_at`, password history and `employee_code` are never changed. Role assignments, reporting lines and the cancellation of invitation-sourced assignments belong to Authorization and User Management (see 3.5.3.19). No email is sent in Release 1.

## reactivate (ACTIVE\_RESTORE)

- Status `DEACTIVATED` → `ACTIVE`, with `activated_at` kept.

- The credential is retired (section 11).

- A password-reset request is issued with purpose `ACCOUNT_REACTIVATION` and a 24-hour expiry (section 12).

- The `USER_REACTIVATED` email is durably accepted into the notification outbox (section 14).

## restartInvitation (INVITATION\_RESTART)

- Status `DEACTIVATED` → `INVITED`, allowed only while `activated_at` is empty. This is the final, committed status.

- Any credential is retired, keeping its hash and history.

- A new invitation is created through supersede-and-create, with a new token, the normal expiry and `resend_count = 0`. Earlier invitation rows are kept as history.

- The `USER_INVITATION` email is durably accepted into the outbox.

- The user then accepts the invitation (3.5.1.13), which replaces the retired credential, becomes REGISTERED, and completes Verify Activation MFA (3.5.1.14). The user is never ACTIVE before activation MFA.

# 10\. Typed Refusals

| Refusal | Caller maps to |
| --- | --- |
| `STATUS_CHANGED` | `412/3022` |
| `MODE_MISMATCH` | `409/3030` |
| `OUTBOX_REFUSED`, `OUTBOX_UNAVAILABLE`, `UNAVAILABLE` | `503/3027` |

A refusal rolls back the caller's whole transaction.

# 11\. Credential Retirement

**On retirement:**

- `user_credentials.password_retired_at` is set and `credential_version` is incremented.

- The hash, algorithm, `password_changed_at` and every `user_password_history` row are kept.

**Signing in with a retired password** (3.5.1.1 Login):

- The answer is the generic invalid-credentials response (`401/1001`), identical to any wrong password.

- The existing failed-login accounting, throttling and lockout rules apply unchanged: `failed_login_count`, `locked_until` and the login rate limits.

- There is no bypass, no distinct error and no timing or message difference. Nothing reveals that the password was once valid.

- The audit records an ordinary failed login, not a retired-password event.

**A lockout does not block recovery:**

- Reset Password clears `locked_until` on completion (existing behaviour).

- Forgot Password stays available to an `ACTIVE` account.

**Reuse check unchanged.** The retired hash is still the current hash for the history check, so the old password is refused as reused.

**Replacement:**

- Reset Password (3.5.1.10) and Accept Invitation (3.5.1.13) replace a retired credential by compare-and-set.

- The retired hash is archived with `change_reason` `PASSWORD_RESET` or `INVITATION_RESTART`.

- `password_retired_at` is cleared.

# 12\. Reactivation Reset Token

| Property | Rule |
| --- | --- |
| Purpose | `password_reset_requests.purpose = 'ACCOUNT_REACTIVATION'`. Forgot Password uses `FORGOT_PASSWORD`. |
| Expiry | `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS`: default 24, integer 1–72, stored per request. |
| Token | Same generator and SHA-256-only storage as Forgot Password. Never returned, logged or audited. |
| Consumption | Through 3.5.1.10. Single use, `IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS`, the account must be `ACTIVE`. |
| Supersession | One open request per user. A later Forgot Password or reactivation supersedes it; a completed reset invalidates the others; a deactivation invalidates it. |
| After reset | Credential replaced, history archived, sessions revoked (`PASSWORD_RESET`), lockout cleared, `PASSWORD_CHANGED` alert. Response `{ passwordReset: true, loginRequired: true }`. |

# 13\. Audit

Success events are written to the audit outbox in the caller's transaction (ADR-0058). An outbox failure rolls the change back: `503/3027`. Refusal events for these operations are owned by User Management (`USER_LIFECYCLE_CHANGE_REFUSED`) and Authorization, not by this contract.

| Operation | Event type | Content |
| --- | --- | --- |
| Deactivate | `USER_DEACTIVATED`; `SESSION_REVOKED` per session; `USER_INVITATION_REVOKED` when invited (exist) | metadata `actionId`, `previousStatus`, `revokeReason`. |
| Reactivate | `USER_REACTIVATED` (exists) | metadata `actionId`, `reactivationMode`. |
| Reactivate, `ACTIVE_RESTORE` | `PASSWORD_RESET_REQUESTED` (exists), plus `..._SUPERSEDED` if one was open | metadata `purpose = ACCOUNT_REACTIVATION`, `expiresAt`. No token. |
| Reactivate, `INVITATION_RESTART` | `USER_INVITATION_SENT` (exists) | metadata `restart = true`, `actionId`. No token. |

All events are `SUCCESS` with actor = the calling user. Metadata never contains names, email, phone, free text, the reason note or tokens.

# 14\. Notifications

**Success means durable acceptance, not delivery.** Reactivation succeeds when the email (`USER_REACTIVATED` for `ACTIVE_RESTORE`, `USER_INVITATION` for `INVITATION_RESTART`) is durably accepted into the transactional notification outbox, in the lifecycle transaction. That outbox is the `NotificationClient.create(cmd, { uow })` row. Delivery is not required.

| Situation | Effect |
| --- | --- |
| Notifications disabled (`NOTIFICATION_ENABLED=false`, 6003), the enqueue refused (6004), or the outbox unavailable | The whole transaction rolls back. The answer is `503/3027`, with the refusal event `NOTIFICATION_UNAVAILABLE` (FAILED) published after rollback. |
| Enqueue accepted, transaction committed | Dispatch is woken after commit. A provider outage is handled by Notifications' documented delivery retry policy (retries, then dead letter). The reactivation stands. |
| Delivery ultimately fails | The user uses Forgot Password (`ACTIVE_RESTORE`), or the actor uses Resend Invitation (`INVITATION_RESTART`). |

**No external call in the transaction.** No email provider or other external system is called while the lifecycle transaction or its locks are held.

# 15\. Data Model

- `user_credentials`: ADD `password_retired_at DATETIME2(3) NULL`.

- `user_password_history`: the `change_reason` CHECK also allows `INVITATION_RESTART`.

- `password_reset_requests`: ADD `purpose VARCHAR(30) NOT NULL`, default `'FORGOT_PASSWORD'`, CHECK (`FORGOT_PASSWORD`, `ACCOUNT_REACTIVATION`).

- `user_invitations`: the revoke-reason CHECK also allows `USER_DEACTIVATED`.

# 16\. Security Considerations

Tokens and links never appear in a return value, response, log or audit record. Status changes are compare-and-set under the user's security gate, so a concurrent change surfaces as `STATUS_CHANGED` rather than a lost update.

# 17\. Contract Summary

Account Lifecycle (`IDENTITY_ACCOUNT_LIFECYCLE_PORT`, INTERNAL): `deactivate`, `reactivate` and `restartInvitation` change an account's lifecycle status and apply Identity's effects inside the caller's transaction. Status: BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed.
