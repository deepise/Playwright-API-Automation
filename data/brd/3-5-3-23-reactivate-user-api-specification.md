---
pageId: "133562371"
title: "3.5.3.23. Reactivate User API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-29T01:06:48.997Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/133562371/3.5.3.23.+Reactivate+User+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.23. Reactivate User API Specification

**Table of Contents**

> **Info**
>
> Release 1, PO-approved October 28, 2026 (docs/decisions/2026-10-28-r1-user-management.md). Implementation status: BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed. See 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]]. This is a new specification. Shared definitions (positions, retained placement, allowed actions, um2, reason codes, error codes) are in "Release 1 shared definitions" on the 3.5.3 User Management API Index. The reporting manager chosen for reactivation follows PO ruling 8 (2026-10-28): every selectable level offered at once within the actor's reach (see "Eligible manager").

## 1\. API purpose and interface

| Property | Contract |
| --- | --- |
| API | 3.5.3.23 Reactivate User |
| Method / endpoint | POST /api/v1/users/{userId}/reactivate |
| Owner / consumer | User Management / authenticated frontend |
| Exposure / release | PUBLIC HTTP/REST; Release 1; BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |

Bring a `DEACTIVATED` Sales user back. A previously activated user is restored to `ACTIVE` and receives a 24-hour set-new-password link (`ACTIVE_RESTORE`). A user who never activated restarts the invitation and must complete activation MFA (`INVITATION_RESTART`).

## 2\. Authentication and authorization

- Permission `USER.DEACTIVATE` at `PLATFORM`, fresh MFA, `If-Match` (`um2`) and `Idempotency-Key`.

- The target must be in the actor's write downline through the retained placement: the retained manager is the actor, or is in the actor's write downline. If the retained manager is itself `DEACTIVATED`, its own retained placement is followed upward, within `MAX_REPORTING_DEPTH` hops in total. If no path is found within that bound, only the Super Admin may reactivate.

- The retained manager is the `manager_user_id` of the target's line ended with `end_reason = USER_DEACTIVATED`, found through the target's newest `DEACTIVATE_USER` action.

- Never the actor itself or the root (`409/3026`). `PROTECTED_TARGET` is kept (`403/2008`).

- Manageable positions: Super Admin manages `SALES_HEAD`, `SALES_MANAGER`, `SALES_EXECUTIVE`; Sales Head manages `SALES_MANAGER`, `SALES_EXECUTIVE`; Sales Manager manages `SALES_EXECUTIVE`; Sales Executive manages none.

## 3\. Headers and data classification

Bearer-only current Identity guard; HTTPS; `Cache-Control: no-store`; `Vary: Authorization`; `x-correlation-id`. Required `If-Match` carrying the caller-specific `um2` ETag from Get User Details, and `Idempotency-Key`. Tokens and links never appear in a response, log or audit record. `reasonNote` is never logged or audited.

## 4\. Request DTO and validation

```typescript
interface ReactivateUserRequestDto {
  roleId: string;                  // Authorization role UUID (roles.role_id); Sales role required
  reportingManagerUserId: string;  // UUID of the chosen manager
  reasonCode: 'RETURNED_TO_ORGANISATION' | 'DEACTIVATED_IN_ERROR' | 'OTHER';
  reasonNote?: string;             // trimmed 1–500; required for OTHER
} // Required If-Match and Idempotency-Key.
```

- `roleId` and `reportingManagerUserId` are required. The dialog prefills them from Get User Details.

- A `roleId` that is not `SALES_HEAD`, `SALES_MANAGER` or `SALES_EXECUTIVE` is `403/2008`.

- Unknown or repeated fields, malformed UUIDs, an unknown reason code or `OTHER` without a note: `400/0001`.

## 5\. Request JSON and HTTP example

```http
POST /api/v1/users/7ed1b478-f3d8-466f-9216-3e10eaa31403/reactivate
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "um2.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
Content-Type: application/json
Idempotency-Key: reactivate-user-example-001
```

```json
{
  "roleId": "2f1c0d0e-6a7b-4c2d-9e10-3b4a5c6d7e8f",
  "reportingManagerUserId": "8d2e4f60-1a2b-4c3d-8e9f-0a1b2c3d4e5f",
  "reasonCode": "RETURNED_TO_ORGANISATION"
}
```

## 6\. Business rules and processing

### Evaluation order

1. Request shape (`400/0001`), rate limit (`429/3028`), `Idempotency-Key` presence (`428/3017`).

2. The target exists and is a Sales member (`404/3001`).

3. Current authorization: the permission at `PLATFORM`, the write downline through the retained placement, protected target (`403/2008`), and self or root (`409/3026`). A `roleId` that is not a Sales role is `403/2008` here.

4. Fresh MFA (`403/2009`).

5. `If-Match`: missing `428/3017`; weak, a list, `*` or malformed `400/0001`; otherwise compared, under the operation's locks, with the `um2` the server computes for the same caller now. A difference is `412/3022`.

6. Business rules, in order:

    1. The target is not `DEACTIVATED`: `409/3030`.

    2. The role is not manageable by the actor, or the manager is not one the actor may choose for the role (the choosable list within the actor's reach, see "Eligible manager"): 409/3031.

    3. The department is no longer eligible: `422/3015`.

    4. The outbox refused or is unavailable, a lock, port or read is unavailable, or the audit handoff failed: `503/3027`, or `503/2020` for Authorization. Nothing is committed.

A caller who has lost authority receives the refusal from step 3 or 4, never `412`. An authorized caller presenting a stale version receives `412`, including when only their own allowed actions changed.

**Implementation note (2026-10-29).** Department eligibility (`422/3015`) always holds in Release 1: the Sales Department is fixed and protected from deactivation, so no check is made yet.

### Eligible manager

All of these must hold: the Identity status is exactly `ACTIVE`; the user has a position and currently holds its role (the root must hold `SUPER_ADMIN`); the user is placed (the root by definition; anyone else connected to the root through `ACTIVE` lines that each satisfy the placement matrix, within `MAX_REPORTING_DEPTH` (3) hops, with no cycle); the pair (manager position, report position) is in the matrix; and the manager is neither the user being placed nor one of that user's descendants.

| Position | Allowed parent positions (validity matrix, SALES\_POSITION\_PARENTS) |
| --- | --- |
| `SALES_HEAD` | `PLATFORM_ADMIN` |
| `SALES_MANAGER` | `SALES_HEAD`, `PLATFORM_ADMIN` |
| `SALES_EXECUTIVE` | `SALES_MANAGER`, `SALES_HEAD`, `PLATFORM_ADMIN` |

**Choosable manager for reactivation (PO ruling 2026-10-28).** The matrix above is the wider validity check; a pair under PLATFORM\_ADMIN for a Manager or Executive exists only because Deactivate User moves a deactivated Head's reports to the Super Admin. The manager chosen for reactivation must also be in the choosable list for the role (SELECTABLE\_MANAGER\_POSITIONS: SALES\_HEAD → \[PLATFORM\_ADMIN\]; SALES\_MANAGER → \[SALES\_HEAD\]; SALES\_EXECUTIVE → \[SALES\_MANAGER, SALES\_HEAD\]), every level offered at once, within the actor's reach (a Sales Head or Manager only within her own branch; the Super Admin every tree):

| Actor | Reactivating as Head | Reactivating as Manager | Reactivating as Executive |
| --- | --- | --- | --- |
| Super Admin | the Super Admin | every Sales Head | every Sales Head and Manager |
| Sales Head | n/a | herself | herself and her Managers |
| Sales Manager | n/a | n/a | herself |

The Super Admin is never offered for a Manager or an Executive. A retained manager prefilled from Get User Details that is not in this list must be changed before submitting (409/3031). In INVITATION\_RESTART, Verify Activation MFA (3.5.1.14) later revalidates the pending line against the wider matrix (isAcceptableManager), not against the choosable list.

### Mode

The mode is decided by Identity's write-once `users.activated_at`.

| `activated_at` | Mode |
| --- | --- |
| set | `ACTIVE_RESTORE` |
| empty | `INVITATION_RESTART` |

### ACTIVE\_RESTORE

One transaction, with locks as in Deactivate User (the target and the chosen manager).

1. **Role.** 3.5.2.I2 with operation purpose `REACTIVATION`, while the target is still `DEACTIVATED`. The same role keeps its assignment. A different role revokes the old assignment with `ROLE_CHANGED` and creates an `ACTIVE` `ADMIN_ASSIGNMENT` whose source is the action.

2. **Position and line.** If the role changed, the position changes. A new `ACTIVE` line is created under the chosen manager (`ADMIN_CHANGE`, source and `placement_action_id` = the action). The retained line stays `ENDED`.

3. **Identity 3.5.1.I3** `reactivate`**:** status `DEACTIVATED` → `ACTIVE`, with `activated_at` kept; the credential is retired; a password-reset request is issued with purpose `ACCOUNT_REACTIVATION` and a 24-hour expiry; the `USER_REACTIVATED` email is durably accepted into the notification outbox.

4. **The response** is composed and the transaction commits.

5. **After commit,** delivery runs under Notifications' retry policy. The user opens the link and sets a password through 3.5.1.10; policy and reuse history apply. The user then signs in. If the link expires, Forgot password works; a new request supersedes the link.

6. **Reports** that were moved away at deactivation stay where they are.

### INVITATION\_RESTART

One transaction.

1. **Identity 3.5.1.I3** `restartInvitation`**:** status `DEACTIVATED` → `INVITED`, allowed only while `activated_at` is empty (this is the final, committed status); any credential is retired, keeping its hash and history; a new invitation is created through supersede-and-create, with a new token, the normal expiry and `resend_count = 0`; earlier invitation rows are kept as history; the `USER_INVITATION` email is durably accepted into the outbox.

2. **Authorization:** `INVITATION_ASSIGNMENT_PORT.plan` with the new invitation and `roleId` creates the `PENDING` assignments. The port's existing `INVITED`/`REGISTERED` rule is satisfied by the committed status and is not relaxed.

3. **User Management:** a new `PENDING` line under the chosen manager (`INVITATION`, source = the new invitation, `placement_action_id` = the action); the position changes if the role changed.

4. The user then accepts the invitation (3.5.1.13), which replaces the retired credential; becomes REGISTERED; signs in, which starts activation MFA; and completes Verify Activation MFA (3.5.1.14). They become ACTIVE, activated\_at is written for the first time, the line and assignments are activated, and the manager is revalidated against the wider placement matrix (SALES\_POSITION\_PARENTS), not the choosable list.

5. **No shortcut.** The user is never `ACTIVE` before activation MFA. A `REGISTERED` user never bypasses activation MFA.

### Retired credential

Signing in with a retired password returns the generic invalid-credentials response (`401/1001`), identical to any wrong password. The existing failed-login accounting, throttling and lockout rules apply unchanged; nothing reveals that the password was once valid. The old password is refused as reused when setting a new one. A completed reset clears a lockout.

### Reason codes

| Code | Label |
| --- | --- |
| `RETURNED_TO_ORGANISATION` | Returned to the organisation |
| `DEACTIVATED_IN_ERROR` | Deactivated in error |
| `OTHER` | Other |

Labels are published by Get User Management Configuration (3.5.3.21 [[3.5.3.21. Get User Management Configuration API Specification]], `lifecycleReasons.reactivation`). Clients show the label and send the code. `reasonNote` is 1–500 characters after trimming and is required for `OTHER`. It is stored only on the `user_management_actions` row, never written to audit `metadata` or `changes`, and never logged.

### Idempotency

A retry with the same key and body returns the stored response and ETag and enqueues nothing: no second write or email. The same key with a different body is `409/3021`. No partial success is ever possible.

## 7\. Concurrency and transactions

- One SQL transaction per mode, with locks in the order of `src/shared/database/lock-order.ts`: user security gates (ascending user id) for the target and the chosen manager, then the hierarchy lock, then protected-admin, Authorization role and assignment locks as each port requires.

- **The response is composed inside the transaction.** The mutation reads everything the response needs, including `allowedActions` and `assignedBanks`, in the same transaction after its writes, computes the `um2` ETag from those reads and only then commits. If any of those reads fails, the whole mutation rolls back: `503/3027` (`503/2020` for Authorization). There is no post-commit fallback and no fabricated `allowedActions: []` or `assignedBanks: []`.

- **No external call in the transaction.** No email provider or other external system is called while the transaction or its locks are held.

- A status compare-and-set that matches no row (`STATUS_CHANGED`) is `412/3022`; a mode mismatch (`MODE_MISMATCH`) is `409/3030`.

## 8\. Success DTO

```typescript
// data = the Get User Details representation (3.5.3.16), status ACTIVE or INVITED, plus:
interface ReactivateUserResponseExtras {
  reactivationMode: 'ACTIVE_RESTORE' | 'INVITATION_RESTART';
  deliveryStatus: 'QUEUED';   // durably accepted into the outbox, not delivered
}
// Headers: ETag "um2.<43 base64url characters>", Cache-Control: no-store, Vary: Authorization.
// Full envelope:{httpStatus:200,message:string,traceId:string,data:<endpoint DTO>}.
```

## 9\. Success JSON

`200` with the Get User Details representation for the calling user, plus `reactivationMode` and `deliveryStatus: "QUEUED"`, and the `um2` ETag. `QUEUED` means durably accepted into the outbox, not delivered. No token or link is ever included. An idempotent replay returns the stored response.

```json
{
  "httpStatus": 200,
  "message": "Reactivate User completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
    "status": "ACTIVE",
    "reactivationMode": "ACTIVE_RESTORE",
    "deliveryStatus": "QUEUED"
  }
}
// Abbreviated: the remaining Get User Details fields are omitted from this example.
```

## 10\. Error contract

```typescript
interface ApiErrorResponseDto {httpStatus:number;httpError:string;appCode:string;message:string;traceId:string;data:string[];}
```

| HTTP | appCode | Message / when |
| --- | --- | --- |
| 500 | 0000 | Unexpected system failure |
| 400 | 0001 | Validation failed |
| 401 | 1020 | Authenticated session is invalid or expired |
| 403 | 1043 | Password change required |
| 503 | 1073 | Authentication validation temporarily unavailable |
| 403 | 2008 | Operation not permitted (outside authority, protected target, non-Sales roleId) |
| 403 | 2009 | Recent MFA assurance required |
| 503 | 2020 | Authorization operation temporarily unavailable |
| 404 | 3001 | User not found |
| 422 | 3015 | Department no longer eligible (central catalogue wording) |
| 428 | 3017 | Required User Management request precondition is missing |
| 409 | 3021 | Idempotency key reused for a different request |
| 412 | 3022 | User management state changed; fetch current representation and retry |
| 409 | 3026 | User management action cannot be performed (self or root) |
| 503 | 3027 | User management operation temporarily unavailable (also: the notification outbox refused or was unavailable, or a response read failed; nothing committed) |
| 429 | 3028 | User management write rate limit exceeded |
| 409 | 3030 | User lifecycle state does not allow this action |
| 409 | 3031 | Reactivation role or reporting manager is not valid. |

New codes for Release 1: 3029 `UserSalesObligationsOpenException`, 3030 `UserLifecycleTransitionNotAllowedException`, 3031 `UserReactivationPlacementInvalidException`. 3024 is redefined as "No eligible recipient for the direct reports" (Deactivate only). 3025 stays allocated and unused (no preview in R1). 3002–3009 stay reserved.

## 11\. Error JSON examples and Swagger

### HTTP 409 / 3030

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3030",
  "message": "User lifecycle state does not allow this action",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 3031

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3031",
  "message": "Reactivation role or reporting manager is not valid.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 412 / 3022

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "3022",
  "message": "User management state changed; fetch current representation and retry",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 3027

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "3027",
  "message": "User management operation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Swagger: appCode enum per status and one example per code/status, using the same shape as Deactivate User (3.5.3.19 [[3.5.3.19. Deactivate User API Specification]]). 429 includes Retry-After. Central registry wording wins if an existing historical message differs.

## 12\. Models and owning services

- **Identity:** 3.5.1.I3 Account Lifecycle (`IDENTITY_ACCOUNT_LIFECYCLE_PORT`, new, INTERNAL): `reactivate` (DEACTIVATED with `activated_at` set → ACTIVE, returns `{ passwordResetRequestId, linkExpiresAt }`) and `restartInvitation` (DEACTIVATED with `activated_at` empty → INVITED, returns `{ invitationId, invitationExpiresAt }`). Never the token. Typed refusals: `STATUS_CHANGED` → 412/3022; `MODE_MISMATCH` → 409/3030; `OUTBOX_REFUSED`, `OUTBOX_UNAVAILABLE`, `UNAVAILABLE` → 503/3027.

- **Authorization:** 3.5.2.I2 extended with operation purpose `REACTIVATION` (`restorePrimaryRoleForReactivation`); refusals `ACCESS_DENIED` 403/2008, `STEP_UP_MFA_REQUIRED` 403/2009, `TARGET_NOT_DEACTIVATED` 409/3030, `ROLE_NOT_DELEGABLE` 409/3031, `AMBIGUOUS_PRIMARY` 409/3023, `ASSIGNMENT_CHANGED` 412/3022, `UNAVAILABLE` 503/2020. `INVITATION_ASSIGNMENT_PORT.plan` for `INVITATION_RESTART`.

- **User Management:** `user_management_actions` row of type `REACTIVATE_USER` (reactivation reason; replay key and digest not null; recipient, preview and counts null); reporting lines; business profile.

- **Notifications:** `NotificationClient.create(cmd, { uow })`.

## 13\. Audit, notifications and approvals

### Success events (SUCCESS, actor = the caller)

| Operation | Owner | Event type | Resource / content |
| --- | --- | --- | --- |
| Reactivate | User Management | `USER_REACTIVATION_COMPLETED` (new) | `USER_MANAGEMENT_ACTION`. changes: `status`, `primaryRoleId`, `positionCode`, `reportingManagerUserId` before and after. metadata: `actionId`, `reasonCode`, `reactivationMode`. |
| Reactivate | User Management | `USER_REPORTING_LINE_CREATED` (exists) | New line, `actionId`. |
| Reactivate | Identity | `USER_REACTIVATED` (exists) | metadata `actionId`, `reactivationMode`. |
| Reactivate, `ACTIVE_RESTORE` | Identity | `PASSWORD_RESET_REQUESTED` (exists), plus `..._SUPERSEDED` if one was open | metadata `purpose = ACCOUNT_REACTIVATION`, `expiresAt`. No token. |
| Reactivate, `INVITATION_RESTART` | Identity | `USER_INVITATION_SENT` (exists) | metadata `restart = true`, `actionId`. No token. |
| Reactivate | Authorization | Existing assignment events | `ROLE_CHANGED` revoke, `ADMIN_ASSIGNMENT` or `PENDING` invitation assignments. |

### Refusal and failure events

User Management, new type `USER_LIFECYCLE_CHANGE_REFUSED`, resource `USER`. Authorization owns `ACCESS_DENIED` and `STEP_UP_MFA_REQUIRED` (published by `recordReactivationRefusal` after rollback); each refusal produces exactly one event.

| `failureReasonCode` | `result` | HTTP |
| --- | --- | --- |
| `OUTSIDE_AUTHORITY` | DENIED | 403/2008 |
| `PROTECTED_TARGET` | DENIED | 403/2008 |
| `SELF_OR_ROOT` | DENIED | 409/3026 |
| `LIFECYCLE_STATE_CONFLICT` | DENIED | 409/3030 |
| `ROLE_NOT_MANAGEABLE` | DENIED | 409/3031 |
| `MANAGER_NOT_ELIGIBLE` | DENIED | 409/3031 |
| `DEPARTMENT_NOT_ELIGIBLE` | DENIED | 422/3015 |
| `NOTIFICATION_UNAVAILABLE` | FAILED | 503/3027 |
| `DEPENDENCY_UNAVAILABLE` | FAILED | 503/3027 |

- Success events are written to the audit outbox in the change's transaction; an outbox failure rolls the change back (`503/3027`). Refusal events are published after the rollback, without a unit of work, best effort; a publish failure is logged at `error` and never changes the HTTP answer.

- metadata carries `operation` and `reasonCode`; never names, email, phone, free text or tokens. `reasonNote` never appears in audit.

- **Implementation note (2026-10-29).** `USER_LIFECYCLE_CHANGE_REFUSED` metadata is `operation`, the request's `reasonCode`, and `obligationCount` or `planSize` where they apply. The shared publication rule accepts `FAILED` only for `NOTIFICATION_UNAVAILABLE` and `DEPENDENCY_UNAVAILABLE`. Authorization's denials and step-ups are recorded through `recordReactivationRefusal`, which Deactivate User also uses (both operations need `USER.DEACTIVATE`).

- Not audited (operator logs only): `400/0001`, `404/3001`, `412/3022`, `428/3017`, `409/3021`, `429/3028`, and idempotent replays.

- Log lines: `log` one summary per completed action (action id, operation, mode, counts); `warn` a lock-set retry; `error` a refusal-audit publish failure.

### Notifications

- New type `USER_REACTIVATED`: `EMAIL`, `CRITICAL`, mandatory. Template `USER_REACTIVATED` `en-IN`. Variables `recipientFirstName` and `linkExpiryHours`; secret variable `resetUrl`, built as `APP_URL` + `/reset-password`. Idempotency key `USER_REACTIVATION:<passwordResetRequestId>`. `INVITATION_RESTART` uses the existing `USER_INVITATION` email.

- **Success means durable acceptance, not delivery.** Reactivation succeeds when the email is durably accepted into the transactional notification outbox in the lifecycle transaction. Delivery is not required.

| Situation | Effect |
| --- | --- |
| Notifications disabled (`NOTIFICATION_ENABLED=false`, 6003), the enqueue refused (6004), or the outbox unavailable | The whole transaction rolls back. The answer is `503/3027`, with the refusal event `NOTIFICATION_UNAVAILABLE` (FAILED) published after rollback. |
| Enqueue accepted, transaction committed | Dispatch is woken after commit. A provider outage is handled by Notifications' documented delivery retry policy (retries, then dead letter). The reactivation stands. |
| Delivery ultimately fails | The user uses Forgot password (`ACTIVE_RESTORE`), or the actor uses Resend Invitation (`INVITATION_RESTART`). |

No Approval workflow is introduced.

## 14\. Limits, configuration, secrets and jobs

- `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS`: default 24, integer 1–72, stored per request (new; `identity.reactivation.passwordLinkTtlHours`).

- Mutation rate limits as for the other User Management writes (`429/3028`). Reactivation reset token: same generator and SHA-256-only storage as Forgot password; single use; one open request per user.

- No new secret or background job.

## 15\. Frontend behaviour

Show Reactivate only when `allowedActions` contains `REACTIVATE` (advisory; the server re-authorizes). Prefill role and manager from Get User Details; load reason labels from 3.5.3.21. On `412` refresh the user; on `409/3031` ask for another role or manager. Show that an email was queued (`deliveryStatus: QUEUED`), not that it was delivered. No optimistic success before commit.

## 16\. Acceptance and release gates

The Release 1 QA scenarios on the child page "3.5.3.QA. Release 1 User Management QA Scenarios" apply, in particular 3–5 (allowed actions, evaluation order, caller-specific version), 18–27 and 30–31. Local, GitHub CI, deployed and real-provider results are reported separately. Publication does not mark implementation built.

## Related lifecycle specifications

| Page | Purpose |
| --- | --- |
| 3.5.3. User Management API Index [[3.5.3. User Management API Index]] | Release 1 shared definitions |
| 3.5.3.16. Get User Details API Specification [[3.5.3.16. Get User Details API Specification]] | GET /api/v1/users/{userId} |
| 3.5.3.19. Deactivate User API Specification [[3.5.3.19. Deactivate User API Specification]] | POST /api/v1/users/{userId}/deactivate |
| 3.5.3.21. Get User Management Configuration API Specification [[3.5.3.21. Get User Management Configuration API Specification]] | GET /api/v1/users/configuration (`lifecycleReasons`) |
