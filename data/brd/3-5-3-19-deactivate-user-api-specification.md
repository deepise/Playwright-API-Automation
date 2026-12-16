---
pageId: "117899282"
title: "3.5.3.19. Deactivate User API Specification"
spaceKey: "MIDAS"
version: 12
lastModified: "2026-10-31T20:59:02.929Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117899282/3.5.3.19.+Deactivate+User+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.19. Deactivate User API Specification

**Table of Contents**

> **Info**
>
> Release 1, PO-approved 2026-10-28

## 1\. API purpose and interface

| Property | Contract |
| --- | --- |
| API | 3.5.3.19 Deactivate User |
| Method / endpoint | POST /api/v1/users/{userId}/deactivate |
| Owner / consumer | User Management / authenticated frontend |
| Exposure / release | PUBLIC HTTP/REST; BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |

Deactivate a Sales user. The user's Sales work (every prospect they own and their open targets) is first transferred to a recipient (section 15A); deactivation is refused only when no recipient exists or the user is proposed as owner of a pending prospect submission. The user's direct reports move to the nearest eligible ancestor, and the user's own reporting line is kept as the retained placement. No preview is used in Release 1.

## 2\. Authentication and authorization

- Permission `USER.DEACTIVATE` at `PLATFORM`, fresh MFA, `If-Match` (`um2`) and `Idempotency-Key`.

- **Write downline.** Super Admin: every Sales member except itself. Sales Head or Manager: a target whose position the actor manages and who is below the actor, following `PENDING` and `ACTIVE` lines within `MAX_REPORTING_DEPTH` hops. A visible target outside the write downline is `403/2008`.

- Manageable positions: Super Admin manages `SALES_HEAD`, `SALES_MANAGER`, `SALES_EXECUTIVE`; Sales Head manages `SALES_MANAGER`, `SALES_EXECUTIVE`; Sales Manager manages `SALES_EXECUTIVE`; Sales Executive manages none.

- Never the actor itself or the root (`409/3026`). `PROTECTED_TARGET` is kept (`403/2008`).

- Read visibility (the flat directory) grants no action.

## 3\. Headers and data classification

Bearer-only current Identity guard; HTTPS; `Cache-Control: no-store`; `Vary: Authorization`; `x-correlation-id`. The response carries the caller-specific `um2` ETag. No credentials, tokens, OTP, counters or raw notes in responses or logs.

PATCH/POST body maximum32KiB. Required If-Match on writes; Deactivate also requires Idempotency-Key. Invalid current session401/1020,restricted403/1043,authentication dependency503/1073. Owning Authorization unavailable503/2020.

## 4\. Request DTO and validation

```typescript
interface DeactivateUserRequestDto {
 reasonCode:'LEFT_ORGANISATION'|'ROLE_NO_LONGER_REQUIRED'|'DUPLICATE_ACCOUNT'|'SECURITY_POLICY'|'OTHER';
 reasonNote?:string; // trimmed 1–500; required for OTHER
} // Required If-Match (um2) and Idempotency-Key. No preview fingerprint, recipient, count, status or client actor fields.
```

The route does not take a preview fingerprint (`previewVersion` is not accepted). Reason labels are published by 3.5.3.21 [[3.5.3.21. Get User Management Configuration API Specification]] (`lifecycleReasons.deactivation`); clients show the label and send the code. `reasonNote` is stored only on the `user_management_actions` row, never written to audit `metadata` or `changes`, and never logged.

Strict canonical UUIDs,exact enums,unknown/repeated scalar/body fields400/0001. Paged helpers:page1–10000,limit1–100/default20 using validated config; optional search1–100 where specified. Static /configuration registers before /:userId. Entry permission precedes target disclosure. Missing/foreign target share404/3001 after allowed entry.

## 5\. Request JSON and HTTP example

```http
POST /api/v1/users/7ed1b478-f3d8-466f-9216-3e10eaa31403/deactivate
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "um2.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
Content-Type: application/json
Idempotency-Key: deactivate-user-example-001
```

```json
{
  "reasonCode": "LEFT_ORGANISATION"
}
```

## 6\. Business rules and processing

### Refusals, in order

1. Request shape (`400/0001`), rate limit (`429/3028`), `Idempotency-Key` presence (`428/3017`); the target exists and is a Sales member (`404/3001`); current authorization: the permission at `PLATFORM`, the write downline, protected target (`403/2008`), and self or root (`409/3026`); fresh MFA (`403/2009`); `If-Match`: missing `428/3017`, weak, a list, `*` or malformed `400/0001`, otherwise compared under the operation’s locks with the `um2` the server computes for the same caller now, a difference being `412/3022`. A caller who has lost authority gets the authorization or MFA refusal, never `412`.

2. The target is already `DEACTIVATED`: `409/3030`.

3. Sales obligations open: 409/3029. After the Sales work transfer of section 15A, this remains only when the user is a PROPOSED\_PROSPECT\_OWNER (proposed\_owner\_user\_id = the user, admission\_state = PENDING\_REVIEW) or when Sales CRM has no recipient to hand the work to (a user with nobody above them who is not a Head); the whole transfer then rolls back.

4. Direct reports + 1 exceed `USER_MANAGEMENT_DEACTIVATION_MAX_TRANSFER_ITEMS` (default 1000): `409/3026` `PLAN_TOO_LARGE`. The plan is never split.

5. There are direct reports and no eligible recipient: `409/3024` ("No eligible recipient for the direct reports").

6. A dependency, lock, outbox or read is unavailable: `503/3027`, or `503/2020` for Authorization.

### Moving direct reports

- **Direct reports** are the target’s `PENDING` and `ACTIVE` lines. Deactivation is never refused merely because reports exist.

- **Recipient search.** Walk upward from the target’s current manager. The recipient is the first ancestor that is an eligible manager (Identity status exactly `ACTIVE`; holds its position’s role, the root holding `SUPER_ADMIN`; placed under the root through `ACTIVE` lines within `MAX_REPORTING_DEPTH` with no cycle; not the user being placed or a descendant), pairs with **every** report in the placement matrix, and is not the target. The walk is bounded by `MAX_REPORTING_DEPTH` and ends at the root. If the root is not eligible, or the bound or a cycle is reached, nothing changes and the answer is `409/3024`. An INVITED or REGISTERED target has no reports, so there is nothing to search.

- **The move.** One timestamp `T` is used for the whole action. For each report, in ascending user id order: an `ACTIVE` line is ended with `MANAGER_DEACTIVATED` at `T` (compare-and-set on its manager and row version) and a new `ACTIVE` line is created under the recipient at `T`, with `source_type = ADMIN_CHANGE`, `source_id` = the action and `placement_action_id` = the action.

- **A** `PENDING` **line (a pending invitee)** is ended and replaced the same way, in the same transaction. The new line stays `PENDING`, keeps `source_type = INVITATION` and the same `source_id` (the invitation), and carries `placement_action_id` = the action. The invitation is not modified; its token stays valid only under the normal rules (unexpired, single use, superseded by a resend or a new invitation, revoked by a revoke). The invitation carries no manager authority: `invited_by_user_id` is history only. The invitee’s manager is taken only from the current `PENDING` line; Accept Invitation and Verify Activation MFA revalidate that line, and no stale manager is ever used. No email is sent about the move in R1.

- **Concurrency.** A compare-and-set that matches no row means the hierarchy changed; the whole action rolls back with `412/3022`.

- **Not moved back.** Reports are not moved back when the target is reactivated.

### Retained placement

- The target’s current line (`PENDING` or `ACTIVE`) is ended with `end_reason = USER_DEACTIVATED`, `ended_by` = the actor and `placement_action_id` = the `DEACTIVATE_USER` action. That ended line is the retained placement.

- The profile’s position, department, `employee_code` and `state_id` are unchanged.

- View User and List Users show a deactivated user’s retained manager with `reportingLineStatus: "ENDED"`. Reactivate User (3.5.3.23 [[3.5.3.23. Reactivate User API Specification]]) uses the retained placement for authority.

### Effect by status

Every deactivation, whatever the status, writes the `DEACTIVATE_USER` action, ends the target’s line as the retained placement, moves the reports, calls 3.5.1.I3 `deactivate` and composes the response.

| Target status | Effect |
| --- | --- |
| ACTIVE, INACTIVE, LOCKED, SUSPENDED | Status → `DEACTIVATED`. Sessions and refresh tokens are revoked with `ACCOUNT_DEACTIVATED`. Open reset requests → `INVALIDATED`. Pending MFA challenges are invalidated. The credential and password history are untouched. Role assignments are untouched; they are inert while the account is not `ACTIVE`. |
| INVITED | Status → `DEACTIVATED`. The `PENDING`/`EXPIRED` invitation → `REVOKED` with `USER_DEACTIVATED`, and its email is withdrawn. Invitation-sourced assignments are cancelled with `INVITATION_CANCELLED`. |
| REGISTERED | Status → `DEACTIVATED`. The `ACCEPTED` invitation is kept as history. The pending `ACTIVATION` challenge is invalidated and its code withdrawn. Invitation-sourced assignments are cancelled. The credential is kept, to be retired by Reactivate. |

In every case `employee_code`, `activated_at`, `state_id` and password history are never changed. No email is sent in R1.

Successful real PATCH/Deactivate writes an immutable User Management action row in the same SQL UOW. It stores trusted actor/target/recipient,reason code,optional bounded restricted note,impact counts,version fingerprints,correlation and action provenance. Do not copy credentials or full personal snapshots. Raw note is never placed in generic Audit metadata,logs or response; SQL access is restricted and retains existing platform database encryption controls. Existing shared replay-ledger cleanup does not delete action history.

### Idempotency

`Idempotency-Key` is required. A retry with the same key and body returns the stored response and ETag and causes no second write or email; the same key with a different body is `409/3021`. No partial success is ever possible.

## 7\. Concurrency and transactions

One SQL transaction, with locks in the order of `src/shared/database/lock-order.ts`:

1. **User security gates.** Take them (ascending user id) for the target, every direct report and every ancestor the search may visit. These users are first read without locks so the gates can be named.

2. **Hierarchy lock**, then re-read the same users. If a user to be touched is outside the locked set, roll back and retry once from step 1. If it happens again, answer `412/3022`.

3. **Protected-admin, Authorization role and assignment locks**, as each port requires.

4. **Sales CRM owner lock** for the target, through 3.5.11.I1, then the obligation count. While it is held, no prospect can be assigned to or proposed for the target. After commit the target is not `ACTIVE`, so owner eligibility refuses it.

Work is bounded by the transfer limit and by `MAX_REPORTING_DEPTH`.

**The response is composed inside the transaction.** The mutation reads everything the response needs, including `allowedActions` and `assignedBanks`, in the same transaction after its writes, computes the `um2` ETag from those reads and only then commits. If any of those reads fails, the whole mutation rolls back: `503/3027` (`503/2020` for Authorization). There is no post-commit fallback and no fabricated `allowedActions: []` or `assignedBanks: []`.

**Implementation note (2026-10-29).** Identity's `deactivate` can take Authorization locks (cancelling an invitee's assignments), so the writes run before Sales CRM's owner gate, the last step of the lock order. Open obligations found after the writes roll everything back. The published refusal order is unchanged: obligations (409/3029) outrank the plan refusals (409/3026, 409/3024), which are decided first and thrown after the obligations check.

## 8\. Success DTO

```typescript
// data = the Get User Details representation (3.5.3.16) for the calling user:
//   status DEACTIVATED, reportingManager = the retained manager with reportingLineStatus "ENDED",
//   state, allowedActions, assignedBanks.
// Headers: ETag "um2.<43 base64url characters>", Cache-Control: no-store, Vary: Authorization.
// Full envelope:{httpStatus:200,message:string,traceId:string,data:<endpoint DTO>}.
```

## 9\. Success JSON

`200` with the Get User Details representation and the `um2` ETag, composed inside the transaction. An idempotent replay returns the stored response. The earlier transfer-count response is withdrawn for R1 (see "Planned for R5").

## 10\. Error contract

```typescript
interface ApiErrorResponseDto {httpStatus:number;httpError:string;appCode:string;message:string;traceId:string;data:string[];}
```

| HTTP | appCode | Message |
| --- | --- | --- |
| 500 | 0000 | Unexpected system failure |
| 400 | 0001 | Validation failed |
| 401 | 1020 | Authenticated session is invalid or expired |
| 403 | 1043 | Password change required |
| 503 | 1073 | Authentication validation temporarily unavailable |
| 403 | 2008 | Operation not permitted |
| 503 | 2020 | Authorization operation temporarily unavailable |
| 413 | 0003 | Request payload too large |
| 403 | 2009 | Recent MFA assurance required |
| 404 | 3001 | User not found |
| 428 | 3017 | Required User Management request precondition is missing |
| 409 | 3021 | Idempotency key reused for a different request |
| 412 | 3022 | User management state changed; fetch current representation and retry |
| 409 | 3023 | User update is not permitted in the current state |
| 409 | 3024 | No eligible recipient for the direct reports |
| 409 | 3025 | Deactivation preview is stale; review the current impact (allocated, not used in R1) |
| 409 | 3026 | User management action cannot be performed |
| 503 | 3027 | User management operation temporarily unavailable |
| 429 | 3028 | User management write rate limit exceeded |
| 409 | 3029 | User has open sales obligations and cannot be deactivated. |
| 409 | 3030 | User lifecycle state does not allow this action |

Release 1 error codes: 3029 `UserSalesObligationsOpenException` and 3030 `UserLifecycleTransitionNotAllowedException` (Deactivate on DEACTIVATED, Reactivate on not DEACTIVATED); 3031 `UserReactivationPlacementInvalidException` is used by Reactivate only. 3024 is redefined as "No eligible recipient for the direct reports"; the former "no ancestor fallback or override" rule is withdrawn. 3025 stays allocated and unused (no preview in R1). 3026 is unchanged: self or root target, and `PLAN_TOO_LARGE`. 3027 also covers "the notification outbox refused or was unavailable; nothing committed" and "a response read failed; nothing committed". 3002–3009 stay reserved. Preserve exact existing global/Identity/Authorization wording; do not silently renumber collisions.

## 11\. Error JSON examples and Swagger

### HTTP 500 / 0000

```json
{
  "httpStatus": 500,
  "httpError": "Internal Server Error",
  "appCode": "0000",
  "message": "Unexpected system failure",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 400 / 0001

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    "Request contains an invalid or unsupported field"
  ]
}
```

### HTTP 401 / 1020

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1020",
  "message": "Authenticated session is invalid or expired",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 1043

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1043",
  "message": "Password change required",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 1073

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1073",
  "message": "Authentication validation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 2008

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "2008",
  "message": "Operation not permitted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 2020

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "2020",
  "message": "Authorization operation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 413 / 0003

```json
{
  "httpStatus": 413,
  "httpError": "Request Entity Too Large",
  "appCode": "0003",
  "message": "Request payload too large",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 2009

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "2009",
  "message": "Recent MFA assurance required",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 404 / 3001

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "3001",
  "message": "User not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 428 / 3017

```json
{
  "httpStatus": 428,
  "httpError": "Precondition Required",
  "appCode": "3017",
  "message": "Required User Management request precondition is missing",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 3021

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3021",
  "message": "Idempotency key reused for a different request",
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

### HTTP 409 / 3023

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3023",
  "message": "User update is not permitted in the current state",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 3024

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3024",
  "message": "No eligible recipient for the direct reports",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 3026

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3026",
  "message": "User management action cannot be performed",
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

### HTTP 429 / 3028

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "3028",
  "message": "User management write rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 3029

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3029",
  "message": "User has open sales obligations and cannot be deactivated.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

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

Swagger appCode enum per status and one example per code/status.429 includes Retry-After. Central registry wording wins if an existing historical message differs.

## 12\. Models and owning services

- **Identity:** 3.5.1.I3 Account Lifecycle (`IDENTITY_ACCOUNT_LIFECYCLE_PORT`, new, INTERNAL) `deactivate({ userId, actorUserId, actionId }, uow)`: INVITED, REGISTERED, ACTIVE, INACTIVE, LOCKED or SUSPENDED → DEACTIVATED; returns `{ previousStatus, activatedAt, revokedSessionCount, invitationRevoked }`. Typed refusals: `STATUS_CHANGED` → 412/3022; `MODE_MISMATCH` → 409/3030; `OUTBOX_REFUSED`, `OUTBOX_UNAVAILABLE`, `UNAVAILABLE` → 503/3027.

- **Sales CRM:** 3.5.11.I1 Sales User Obligations (`SALES_USER_OBLIGATIONS_PORT`, new, INTERNAL) `lockAndCount({ userId }, uow)` returns `{ ownedActiveProspects, proposedPendingProspects }` under the owner lock; `UNAVAILABLE` maps to 503/3027.

- **User Management:** `user_management_actions` row of type `DEACTIVATE_USER` (deactivation reason; replay key and digest not null; `preview_fingerprint` null; tenant and target counts 0; `reassigned_report_count >= 0`; `recipient_user_id` null when that count is 0, otherwise not null and different from the target); reporting lines with `placement_action_id`.

- **Authorization:** protected-admin, role and assignment locks; invitation-sourced assignment cancellation.

- Reuse shared UOW, locks, clock, replay ledger and durable Audit. No foreign repository writes or loopback HTTP.

## 13\. Audit, notifications and approvals

### Success events (SUCCESS, actor = the caller)

| Operation | Owner | Event type | Resource / content |
| --- | --- | --- | --- |
| Deactivate | User Management | `USER_DEACTIVATION_COMPLETED` (exists) | `USER_MANAGEMENT_ACTION`. changes: `status`, `reportingManagerUserId` before. metadata: `actionId`, `reasonCode`, `reportsMoved`, `recipientUserId`, `previousStatus`, `invitationRevoked`. |
| Deactivate | User Management | `USER_REPORTING_LINE_ENDED` (exists) | Target line, `endReason = USER_DEACTIVATED`, `actionId`. |
| Deactivate, per moved report | User Management | `USER_REPORTING_LINE_ENDED` + `USER_REPORTING_LINE_CREATED` (exist) | `affectedUserId` = the report. `MANAGER_DEACTIVATED`; manager before and after; line status; `actionId`; `deactivatedUserId`. |
| Deactivate | Identity | `USER_DEACTIVATED`; `SESSION_REVOKED` per session; `USER_INVITATION_REVOKED` when invited (exist) | metadata `actionId`, `previousStatus`, `revokeReason`. |

### Refusal and failure events

User Management, new type `USER_LIFECYCLE_CHANGE_REFUSED`, resource `USER`. Authorization owns `ACCESS_DENIED` and `STEP_UP_MFA_REQUIRED`; each refusal produces exactly one event, from the module that owns the refusing rule.

| `failureReasonCode` | `result` | HTTP |
| --- | --- | --- |
| `OUTSIDE_AUTHORITY` | DENIED | 403/2008 |
| `PROTECTED_TARGET` | DENIED | 403/2008 |
| `SELF_OR_ROOT` | DENIED | 409/3026 |
| `LIFECYCLE_STATE_CONFLICT` | DENIED | 409/3030 |
| `SALES_OBLIGATIONS_OPEN` | DENIED | 409/3029 |
| `PLAN_TOO_LARGE` | DENIED | 409/3026 |
| `NO_ELIGIBLE_RECIPIENT` | DENIED | 409/3024 |
| `DEPENDENCY_UNAVAILABLE` | FAILED | 503/3027 |

- Success events are written to the audit outbox in the change’s transaction; an outbox failure rolls the change back (`503/3027`). Refusal events are published after the rollback, without a unit of work, best effort; a publish failure is logged at `error` and never changes the HTTP answer.

- metadata carries `operation` and `reasonCode`, plus counts for obligations and plan size; never names, email, phone, free text or tokens. `reasonNote` never appears in audit.

- **Implementation note (2026-10-29).** `USER_LIFECYCLE_CHANGE_REFUSED` metadata is `operation`, the request's `reasonCode`, and `obligationCount` or `planSize` where they apply. The shared publication rule accepts `FAILED` only for `NOTIFICATION_UNAVAILABLE` and `DEPENDENCY_UNAVAILABLE`. Authorization's denials and step-ups on Deactivate are recorded through the same `recordReactivationRefusal` (both operations need `USER.DEACTIVATE`).

- Not audited (operator logs only): `400/0001`, `404/3001`, `412/3022`, `428/3017`, `409/3021`, `429/3028`, and idempotent replays.

- Log lines: `log` one summary per completed action (action id, operation, mode, counts); `warn` a lock-set retry; `error` a refusal-audit publish failure.

- No email is sent in R1 and no Approval workflow is introduced.

## 14\. Limits, configuration, secrets and jobs

Mutations use the validated `USER_MANAGEMENT_MUTATION_RATE_LIMIT_*` configuration (`429/3028`). `USER_MANAGEMENT_DEACTIVATION_MAX_TRANSFER_ITEMS` (existing; default 1000, range 1–10000) is now read by Deactivate: direct reports + 1 above it is `409/3026` `PLAN_TOO_LARGE`, never a partial commit. Shared SQL/UOW timeout applies; provider, lock or Audit unavailability is `503/3027`. No new secret, preview signing key, background transfer job or notification.

## 15\. Frontend behaviour

Show Deactivate only when allowedActions contains DEACTIVATE (advisory; the server re-authorizes). Load reason labels from 3.5.3.21 and send the code. There is no preview step. Warn the administrator that the user's prospects and open targets will move to the recipient (section 15A). On 409/3029 explain that the user is proposed as owner of a pending submission (or that no recipient exists); on 409/3024 explain that no eligible manager can take the direct reports; on 412 refresh the user. No optimistic success before commit.

## 15A. Sales work transfer (My Page release)

PO rulings M15, C21 and C23 of docs/decisions/2026-10-31-my-page.md (C23 of 2026-11-01 supersedes C21). Implemented locally on feat/my-page; local validation only, not deployed. Before the obligation check, inside the single deactivation transaction, Sales CRM transfers EVERY ACCEPTED, unarchived prospect the user owns, at any stage (backlog with no target, in the pipeline, On Hold, Lost, Rejected, Live, with a completed or closed target) through the sibling contract `SALES_TARGET_TRANSFER_PORT` (3.5.11.I1, section 10A). Live prospects are not exempt.

- **Recipient.** An Executive: the reporting manager. A Manager: the Head (the nearest eligible ancestor already chosen for the reports). A Sales Head: the Super Admin who performs the deactivation (a Head can be deactivated only by a Super Admin, so the actor is always one; a Head has no manager to receive the work).

- **Open targets** move together with their prospect (assignee = new owner) with the reassignment trail, a TRANSFERRED event and the audit event TARGET\_TRANSFERRED, and a pending reassignment request is cancelled. Every other prospect changes owner through a MANUAL\_ASSIGNMENT ownership-history row by the administrator and PROSPECT\_OWNER\_ASSIGNED. COMPLETED and CLOSED targets and every historical row (events, ownership history, audit, approvals) are not rewritten; completed credit stays with the deactivated user.

- **409/3029** applies only when there is no recipient or a pending submission proposes the user as owner; the whole transfer rolls back. A missing recipient cannot be produced through the placement rules and is proved by unit tests.

- **Audit.** USER\_DEACTIVATION\_COMPLETED metadata carries transferredTargetCount (open targets) and transferredProspectCount (every prospect whose owner changed, those of the moved targets included); counts only, no personal data. The persisted transferred\_target\_count column is unchanged.

- **After the transfer** the recipient sees the prospects in their pipeline and the open targets on My Page, can hand a prospect that has no open target to an eligible owner with Assign Prospect Owner (3.5.11.10, which refuses 409/4124 while an open target exists), and can move an open target together with its prospect with Reassign Target (3.5.11.21).

## 16\. Acceptance and release gates

The Release 1 scenarios on 3.5.3.QA. Release 1 User Management QA Scenarios [[3.5.3.QA. Release 1 User Management QA Scenarios]] apply, in particular 3–5 (allowed actions, evaluation order, caller-specific version), 7–17, 26 and 30–31. Real SQL lock-order tests are required before exposure. Local, GitHub CI, deployed and real-provider results are reported separately. Publication does not mark implementation built.

## Related lifecycle specifications and implementation boundaries

| Page | Purpose |
| --- | --- |
| 3.5.3.16. Get User Details API Specification [[3.5.3.16. Get User Details API Specification]] | GET /api/v1/users/{userId} |
| 3.5.3.17. Update User API Specification [[3.5.3.17. Update User API Specification]] | PATCH /api/v1/users/{userId} |
| 3.5.3.18. Preview User Deactivation API Specification [[3.5.3.18. Preview User Deactivation API Specification]] | GET /api/v1/users/{userId}/deactivation-preview |
| 3.5.3.19. Deactivate User API Specification | POST /api/v1/users/{userId}/deactivate |
| 3.5.3.20. List User Edit Options API Specification [[3.5.3.20. List User Edit Options API Specification]] | GET /api/v1/users/{userId}/edit-options |
| 3.5.3.21. Get User Management Configuration API Specification [[3.5.3.21. Get User Management Configuration API Specification]] | GET /api/v1/users/configuration |
| 3.5.3.22. List User Assigned Tenants API Specification [[3.5.3.22. List User Assigned Tenants API Specification]] | GET /api/v1/users/{userId}/assigned-tenants |
| 3.6.3.6. User Management Actions [[3.6.3.6. User Management Actions]] | New SQL action history |
| 3.6.3.7. User Management Version and Deactivation Impact Read Model [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] | Logical version/impact model |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] | Future CRM transfer adapter contract |
| 3.5.3.23. Reactivate User API Specification [[3.5.3.23. Reactivate User API Specification]] | POST /api/v1/users/{userId}/reactivate |
| 3.5.3.QA. Release 1 User Management QA Scenarios [[3.5.3.QA. Release 1 User Management QA Scenarios]] | Release 1 acceptance scenarios |

Release 1 shared definitions are on the 3.5.3 User Management API Index [[3.5.3. User Management API Index]]. Preview User Deactivation (3.5.3.18 [[3.5.3.18. Preview User Deactivation API Specification]]) is not in Release 1 and its route is not exposed.

3.5.3.0 §14 approved lifecycle decisions [[3.5.3.0. Create User and Department Contract Decisions]]; constants/errors/Audit [[3.3.4.1. User Management Code Constants]]; non-secret limits [[3.3.4.2. User Management Non-Secret Configuration]]; owning utilities and exact replay order [[3.4.4.2. User Management Module Utilities and Contracts]]; AuthorizationI2 USER_UPDATE extension [[3.5.2.I2. Validate Role Assignment Contract Specification]]. Implementation status per route: see the 3.5.0 API Implementation Status Index; Deactivate User is BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed.

Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.

## Explicit deactivation reassignment provenance

In Release 1 the recipient of the direct reports is the nearest eligible ancestor (section 6, "Moving direct reports"). The `placement_action_id` provenance below still applies.

Add nullable placement\_action\_id on user\_reporting\_lines,FK to user\_management\_actions.action\_id (NO ACTION). Ordinary rows defaultNULL. A newly transferred direct report keeps its existing invitation source binding when PENDING and records this trusted deactivation action ID. The old edge ends MANAGER\_DEACTIVATED; the new edge is ACTIVE/PENDING as appropriate. The owning policy verifies action\_type=DEACTIVATE\_USER,action.target\_user\_id=old manager,action.recipient\_user\_id=new parent and the actual transition; this reference does not grant permission or waive current recipient eligibility. Later explicit reparent replaces/clears this provenance. Insert the uncommitted action row before linked edges as needed,with all final effects validated before the single transaction commits; failure rolls everything back.

## Planned for R5 (not in force)

> **Note**
>
> **Not in force.** The text below is the earlier 2026-10-18 transfer and preview design (bank and target transfer, the `dp1.` preview fingerprint and `409/3025`, "actual manager; no ancestor fallback or override", and the dependency on 3.5.3.18). It is kept for R5 planning only and is superseded for Release 1 by sections 1–16 above. Where it says `409/3024` means the actual manager is ineligible, that meaning is withdrawn: 3024 now means "No eligible recipient for the direct reports".

### Earlier status note (2026-10-18)

> **Info**
>
> Approved user-lifecycle design on 2026-10-18

### Earlier purpose and authorization

Atomically transfer current ownership/work and direct reports, then end account access.

USER.DEACTIVATE+target policy+fresh MFA+recipient/survivor invariants.

| Actor with current scoped permission | View | Edit / Deactivate |
| --- | --- | --- |
| Super Admin | All Sales users; self/root profile by separate self/team read policy | Other Sales users across the organisation; root/self-deactivation not permitted |
| Sales Head | All Sales users, including peers | Managers/Executives in own downline only |
| Sales Manager | Own downline; self through TEAM.READ self ownership | Own reporting Executives only |
| Sales Executive | Own user through TEAM.READ+ownership; no generic directory | No administrative edits or deactivation |
| Other/non-Sales-only | No new Sales visibility | No new administrative authority |

Current grants and business scope both apply; role names/profile labels alone are not authority. Multi-role actors may use an independently eligible current path, but peer directory visibility never grants edit/transfer rights. Generic directory authority is USER.READ; own/team profile reads may instead use TEAM.READ with the same self/subtree policy. Unauthorized/absent target details use404/3001 after entry authority, without existence disclosure. Missing operation authority403/2008.

Bearer-only current Identity guard; HTTPS,no-store,x-correlation-id. No unconditional Origin check/cookie mutation. Disable automatic weak ETags. Only core GET/PATCH emits strong user management ETag. No credentials,tokens,OTP,counters or raw notes in responses/logs. Reads do not renew session idle time. Preview/edit-options deliberately require fresh assurance for their sensitive management permission; ordinary directory/static reads remain unchanged.

### Earlier request DTO and example

```typescript
interface DeactivateUserRequestDto {
 previewVersion:string;
 reasonCode:'LEFT_ORGANISATION'|'ROLE_NO_LONGER_REQUIRED'|'DUPLICATE_ACCOUNT'|'SECURITY_POLICY'|'OTHER';
 reasonNote?:string; // trimmed1–500; required for OTHER
} // Required If-Match and Idempotency-Key; no recipient/count/status/client actor fields.
```

```http
POST /api/v1/users/7ed1b478-f3d8-466f-9216-3e10eaa31403/deactivate
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "um1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
Content-Type: application/json
Idempotency-Key: deactivate-user-example-001
```

```json
{
  "previewVersion": "dp1.BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBA",
  "reasonCode": "LEFT_ORGANISATION"
}
```

### Earlier business rules

- Only ACTIVE Sales users are eligible in this slice. INVITED/REGISTERED accounts use invitation management; already DEACTIVATED is successful only on an authorized exact durable replay, otherwise409/3023. No hard deletion or reactivation workflow is added.

- Recipient is the target's actual current reporting manager, resolved server-side and revalidated for current ACTIVE/unrestricted Identity, compatible effective Sales/root position/grant and capacity. No request recipient override, self-recipient, inactive manager or automatic ancestor fallback. Refuse409/3024 until an explicit valid reporting relationship exists.

- Transfer ALL personally owned current bank/prospect ownership, including paid Active Clients if still owned, and all incomplete acquisition targets, including overdue/archived/Lost/OnHold. Preserve original dates and historical completed credit. Transfer only target-owned resources; descendants' own portfolios stay with them.

- Reassign every current direct ACTIVE/PENDING report to that same recipient. Deeper descendants keep their immediate parents. Validate resulting hierarchy/pending invitation plan; update source-bound pending placement through the owning workflow so later activation follows the explicit approved reassignment. No expired/revoked historical edge resurrection.

- Set Identity status DEACTIVATED and invalidate sessions/refresh tokens using existing ACCOUNT\_DEACTIVATED reason. Invalidate pending challenges/recovery contexts/invitations and disable active push endpoints through Identity's owning contract. Preserve device/credential/history records; no DEVICE\_REVOKED email or unrelated reason reuse. Retained role records supply no authority while account is ineligible; no automatic restoration is designed.

- Reject self-deactivation and direct root deactivation409/3026. Every eligibility-reducing writer uses the shared protected-administration protocol and current survivor check, even if the target's Sales role is non-protected. No approval bypass, feature flag or HTTP override.

- Fresh MFA,USER.DEACTIVATE,scope,recipient,If-Match and full preview fingerprint are rechecked inside commit locks. Authority is revalidated for the current recipient and every affected cohort. Preview never grants authority.

- Return success only when Identity/User Management/Authorization/CRM action records and durable Audit handoff commit atomically in one supported SQL unit of work. Provider I/O is after commit. No partial deactivation followed by asynchronous best-effort transfers.

- CRM ownership/targets have no approved persistence model yet. Preview, assigned-tenants listing and Deactivate remain unexposed until authoritative adapters/transfer model exist. No mock zeros, stop-gap tables, null workload success or intentionally dead exposed routes.

Idempotency-Key:one header,1–100 characters\[A-Za-z0-9.\_:-\], scoped actor+action+target+key. Missing428/3017; malformed400/0001; body mismatch409/3021. Shared receipt/action/business mutations/Audit handoff commit together; successful receipts24h default,max168h. Recheck current actor authority and fresh MFA before exact successful replay; return original safe success without rerunning transfers or requiring consumed preview/old If-Match to remain current. New executions require all current preconditions. Failures are not durable cached responses.

### Earlier version and preview fingerprint rules

- GET core user detail returns one strong quoted ETag over the complete core management representation and relevant owning versions (Identity contact/lifecycle, business profile, current reporting/parent display, Department and primary/role display). It is an opaque um1.<base64urlSHA256> state validator, not a body-hash/weak tag, authentication token or client rowVersion.

- PATCH and Deactivate require If-Match: missing428/3017; malformed/weak/repeated400/0001; stale412/3022. Compare against authoritative re-read after entry authorization and locks. Stale retries fail before no-op recognition.

- Deactivation preview is a passive GET, with no receipt write/session renewal. Return the target managementVersion,recipient,full counts,blockers and dp1.<base64urlSHA256> previewVersion.

- Hash a canonical versioned impact snapshot:actorId,targetId,target management state,recipient identity/eligibility versions,all direct-report IDs/versions/pending-plan versions,all personally owned bank/target IDs and versions or a provider's proven equivalent owner-generation stamp. Counts alone are insufficient. Never return raw fingerprint inputs/large ID arrays.

- Preview fingerprint is unsigned and stateless; no new signing secret/table/expiry claim. It proves neither issuance nor permission. A client-supplied hash cannot bypass current authorization or exact server recomputation. Any material change requires a new preview409/3025 even when counts remain equal.

- Every CRM assignment/transfer/reporting writer must participate in the same affected-owner/hierarchy lock/fencing protocol. Acquire user gates in sorted order,Department catalogue if needed,hierarchy,protected-administration,Authorization gates,then CRM owner/record gates in stable order. If discovered impact changes the lock set, rollback and bounded restart under the existing protocol.

- Keep the entire action in one SQL UOW; adapters using incompatible stores cannot claim distributed atomicity. Such a provider choice needs a separately approved durable orchestration design before exposure. No app mutex held across remote provider I/O.

- GET core user detail returns one strong quoted ETag over the complete core management representation and relevant owning versions (Identity contact/lifecycle, business profile, current reporting/parent display, Department and primary/role display). It is an opaque um1.<base64urlSHA256> state validator, not a body-hash/weak tag, authentication token or client rowVersion.

- PATCH and Deactivate require If-Match: missing428/3017; malformed/weak/repeated400/0001; stale412/3022. Compare against authoritative re-read after entry authorization and locks. Stale retries fail before no-op recognition.

- Deactivation preview is a passive GET, with no receipt write/session renewal. Return the target managementVersion,recipient,full counts,blockers and dp1.<base64urlSHA256> previewVersion.

- Hash a canonical versioned impact snapshot:actorId,targetId,target management state,recipient identity/eligibility versions,all direct-report IDs/versions/pending-plan versions,all personally owned bank/target IDs and versions or a provider's proven equivalent owner-generation stamp. Counts alone are insufficient. Never return raw fingerprint inputs/large ID arrays.

- Preview fingerprint is unsigned and stateless; no new signing secret/table/expiry claim. It proves neither issuance nor permission. A client-supplied hash cannot bypass current authorization or exact server recomputation. Any material change requires a new preview409/3025 even when counts remain equal.

- Every CRM assignment/transfer/reporting writer must participate in the same affected-owner/hierarchy lock/fencing protocol. Acquire user gates in sorted order,Department catalogue if needed,hierarchy,protected-administration,Authorization gates,then CRM owner/record gates in stable order. If discovered impact changes the lock set, rollback and bounded restart under the existing protocol.

- Keep the entire action in one SQL UOW; adapters using incompatible stores cannot claim distributed atomicity. Such a provider choice needs a separately approved durable orchestration design before exposure. No app mutex held across remote provider I/O.

### Earlier success DTO and JSON

```typescript
interface DeactivateUserResponseDto {
 actionId:string;userId:string;status:'DEACTIVATED';directoryStatus:'INACTIVE';recipientUserId:string;
 transferred:{currentAssignedTenants:number;incompleteTargets:number;directReports:number};deactivatedAt:string;
}
// Full envelope:{httpStatus:200,message:string,traceId:string,data:<endpoint DTO>}.
```

```json
{
  "httpStatus": 200,
  "message": "Deactivate User completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "actionId": "7ed1b478-f3d8-466f-9216-3e10eaa31901",
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
    "status": "DEACTIVATED",
    "directoryStatus": "INACTIVE",
    "recipientUserId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
    "transferred": {
      "currentAssignedTenants": 4,
      "incompleteTargets": 2,
      "directReports": 0
    },
    "deactivatedAt": "2026-10-18T05:31:00.000Z"
  }
}
```

### HTTP 409 / 3025

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3025",
  "message": "Deactivation preview is stale; review the current impact",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### Earlier models, audit, limits, frontend and gates

3022–3028 are approved DESIGN allocations; verify against the current repo registry before exposure. Existing3001 not-found,3017 precondition,3021 replay meanings stay central. Preserve exact existing global/Identity/Authorization wording; do not silently renumber collisions.

Identity:users/contact/status/security; User Management:profiles/reporting/Department/user\_management\_actions; Authorization:primary assignment/delegation/survivor; CRM:ownership/target/history through owning ports. Reuse shared UOW,locks,clock,replay ledger and durable Audit. No foreign repository writes/loopback HTTP. See3.6.3.6,3.6.3.7,3.4.12.2.

Register exact owning events before implementation:USER\_UPDATED for Identity contact transitions,existing USER\_BUSINESS\_PROFILE\_UPDATED/reporting events for User Management,Authorization's true assignment events,USER\_DEACTIVATED and USER\_DEACTIVATION\_COMPLETED for the actual deactivation and action summary. Source modules retain registered casing. Only safe field-name indicators,reason code,counts and actionId in generic Audit payloads; never raw names/phone/reasonNote. Typed actor/affected-user/resource/correlation fields and durable SQL outbox acceptance are mandatory. No duplicate event on no-op/replay. Reads have no business events; existing security-denial/step-up audit remains. No new email/template or Approval workflow is introduced.

Reads reuse directory quotas120/IP60/user/window60 per route. Mutations use60/IP20/user/window60 per route from validated USER\_MANAGEMENT\_MUTATION\_RATE\_LIMIT\_\* config. Preview/options use read quotas despite fresh MFA. Deactivation counts owned bank rows+incomplete target rows+direct-report rewrites:default1000/hard10000 synchronous items. Above capacity409/3026 requires a separately reviewed controlled process, not partial commits. Shared SQL/UOW timeout applies; provider/lock/Audit unavailability503/3027. Receipt TTL24h/default,max168h. No new secret,preview signing key,background transfer job or notification.

Email/code/joining date disabled; Sales Department read-only. Retain first/middle/last names. Use configuration for reasons and target edit-options for roles/managers. Fetch assigned-tenants independently with section-level permission/loading/errors. Deactivation confirmation displays exact recipient/counts and reason;3025 requires a new preview,412 requires refreshed user state. No optimistic success before commit. No reactivation,self-profile photo,email change or generic status endpoint is added.

- Real permission/actor matrix including Head peer-view but no peer edit,Manager own Executive,Executive self-view,non-Sales denial,multi-role authority and safe target disclosure.

- Immutable/unknown inputs,pair phone normalization,name bounds,target lifecycle,current no-op versus stale If-Match,ambiguous primary assignment and preservation of secondary roles.

- Role/parent simulation,preferred/fallback manager rules,existing-report incompatibility,pending source-plan migration,cycle prevention and no portfolio movement on Edit.

- Preview/commit races:same counts with changed IDs,manager/account deactivation,new assignments,report changes,rule revocation; one compatible winner and complete rollback.

- Session/refresh/challenge invalidation,login blocked after deactivation,protected administrator survivor races,dates/completion credit preserved.

- Concurrent exact replay/body conflict,failed Audit/CRM rollback,one action row/event set per real success. Real SQL lock-order and actual CRM atomicity/provider tests before exposure.

- Swagger DTO/error appCode enums and one JSON per code/status; measure queries and transaction volume. Local validation,CI,migrations and providers are separate gates.

Core view/contact edit/configuration may proceed after prior foundations. Role/reporting edits require the published USER\_UPDATE Authorization adapter and hierarchy simulation. Assigned-tenants,preview andDeactivate remain unexposed until actual CRM ownership/target/transfer persistence and atomic adapters exist. No stop-gap model or fake zero/null workload. One migration owner; retained environments need forward migrations. Publication does not mark implementation built.

### Earlier replay order, wire syntax and reassignment provenance

Replay order:validate principal/header/body syntax and current actor permission/scope/fresh MFA; check completed receipt before comparing current execution state/consumed preview. Exact authorized replay returns original safe result. New execution acquires owning gates,rechecks/reserves the shared receipt,revalidates all versions/impact and commits atomically. Never rerun transfers for a completed key.

Management-version wire syntax is exactly a quoted um1. plus canonical base64url encoding of32 SHA256 bytes (43 unpadded characters). Preview body is dp1. plus the same canonical length. Reject wildcard,weak,multiple tags and noncanonical encodings. A no-op still requires a current tag. Middle-name empty/whitespace input normalizes to null; first/last names cannot be empty.

Deactivation reassignment is an explicit approved transition to the deactivated person's actual parent, not an invitation picker fallback. Another eligible sibling Manager does not redirect these reports elsewhere. Existing allowed role ancestry,scope,cycle,recipient and protected policies still apply. For a transferred pending invitee, activation validates the current recipient and the trusted deactivation placement provenance; it must not reject the approved direct-to-Head/root placement solely because another intermediate manager exists. Never accept a client claim that an intermediate is unavailable.

- an Executive: the reporting manager (the Manager);

- a Manager: the Head (the nearest eligible ancestor already chosen for the reports);

- a Sales Head: the Super Admin who performs the deactivation. A Head can be deactivated only by a Super Admin, so the acting user is always one; a Head has no manager to receive the work.
