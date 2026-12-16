---
pageId: "137756691"
title: "3.4.12.5. My Page Utilities and Adapters"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-06T04:54:19.774Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137756691/3.4.12.5.+My+Page+Utilities+and+Adapters"
parentId: "6815747"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.12. Sales / CRM Service"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.12.5. My Page Utilities and Adapters

**Approved design - 2026-10-31 (PO decisions in docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01); implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New error allocations require repository-wide collision checks before implementation. Module order: Tenant 4, Sales CRM 11, Approvals 12; preserve existing section numbering where offsets already exist.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D11, D13, D14).** The prospect stage SUBSCRIBED (between SUBSCRIPTION\_REQUESTED and LIVE) is set by Confirm Payment together with the COMPLETED target; LIVE follows the bank HR Admin's first sign-in. A stage update never moves a target into SUBSCRIBED, LIVE or NEW and never out of SUBSCRIBED, LIVE, LOST or REJECTED. The display status rules in section 4 are unchanged.

## 1\. Utilities

| Utility | Owner | Responsibility |
| --- | --- | --- |
| `sales-target-stages.ts` | Sales CRM domain | Stage transition rules: `decideTransition(from, to)` over `FORWARD_STAGES`, `NEGATIVE_STAGES` and `CLOSING_STAGES` (3.3.12.4 section 1.2; `AT_RISK_STAGES` removed 2026-11-02), plus `STAGE_REASON_MAX_LENGTH` (500). Forward moves may skip stages; Subscribed and Live are never stage-update targets (amended 2026-12-06, IB-51). Pure; tested exhaustively. |
| `sales-target-status.ts` | Sales CRM domain | `deriveDisplayStatus`, `isOnHold`, `isOverdue` and `isAtRisk` (section 4). The one place the display status rule is written in TypeScript; `infrastructure/target-status-sql.ts` holds the same rule in SQL (amended 2026-11-02). |
| `financial-year-periods.ts` | Sales CRM domain (existing) | Gains `financialYearOf` and the KPI window: targets whose period is in the current financial year (April to March) plus any older target still OPEN. |
| `sales-target-version.ts` | Sales CRM domain | Builds and recognises the row ETag token `tg1.` from `row_version` (`computeTargetVersion`, `isTargetVersionToken`; 3.6.11.6). |
| Account number masking | shared/security | There is no separate `mask-account-number.ts` file in the code: `accountNumber` joined the sensitive field names list in `src/shared/security/sensitive-field-names.ts`, so it is masked in logs and audit, and the audit event for an organisation-details change carries field names only (see the change note). |
| `TARGET_REASSIGNMENT_APPROVAL_PORT` and `TARGET_REASSIGNMENT_SUBJECT_PORT` | Approvals and Sales CRM (both declared in `src/shared/approvals/target-reassignment-port.ts`) | The approval port (Approvals-owned) opens and cancels a request; the subject port (Sales CRM-owned) applies an approved reassignment and reads subjects for the relay (section 2). |
| `SALES_TARGET_TRANSFER_PORT` | User Management (consumer), Sales CRM (adapter, `SalesTargetTransferService`) | Moves a deactivated user's prospects and open targets to the recipient (section 3). Declared in `src/shared/directory/sales-target-transfer.ts`. |
| Notifications external recipient resolution | Notifications | Resolves EXTERNAL\_EMAIL audiences (section 5). |

## 2\. Target reassignment ports

Approvals still has no generic creation API. Sales CRM opens a TARGET\_REASSIGNMENT request through the Approvals-owned `TARGET_REASSIGNMENT_APPROVAL_PORT`; the approved effect is applied by the Sales CRM-owned `TARGET_REASSIGNMENT_SUBJECT_PORT` inside the deciding transaction, so Sales CRM and Approvals never join each other's tables (ADR-0064). Both ports live in `src/shared/approvals/target-reassignment-port.ts`.

```typescript
interface TargetReassignmentApprovalPort {  // Approvals implements, Sales CRM calls
  openForTarget(input: OpenTargetReassignmentInput, uow: UnitOfWork): Promise<OpenTargetReassignmentOutcome>;
  cancelForTarget(input: { prospectId: string; actorUserId: string }, uow: UnitOfWork): Promise<number>;
}
// OPENED { approvalRequestId, reviewerUserId } | NO_ELIGIBLE_REVIEWER | ALREADY_PENDING | INTEGRITY_FAILURE | UNAVAILABLE

interface TargetReassignmentSubjectPort {  // Sales CRM implements, Approvals calls
  applyApproved(input: { approvalRequestId: string; deciderUserId: string; correlationId: string }, uow: UnitOfWork): Promise<ApplyTargetReassignmentOutcome>;
  readSubjects(approvalRequestIds: readonly string[], uow?: UnitOfWork): Promise<ReadonlyMap<string, TargetReassignmentSubjectView>>;
}
// APPLIED | TARGET_NOT_CHANGEABLE | ASSIGNEE_NOT_ELIGIBLE | UNAVAILABLE
// approve: apply the Reassign change (target assignee, prospect owner, MANUAL_ASSIGNMENT history, reassigned_from/at,
//          TARGET_REASSIGNED event) in the deciding transaction; dates and priority stay.
// reject: target unchanged; the requester is notified through the existing relay.
```

- Reviewer: the Executive's direct reporting manager (the Head when the Executive reports to a Head or the manager is ineligible); a Super Admin may also decide. A Manager's APPROVAL.DECIDE is limited to requests routed to them. Only one pending request per target (409/4116).

- The approved change revalidates, under the gates, that the target is still OPEN, the proposed assignee is still eligible (M7) and the Awaiting Payment rule: a target in Awaiting Payment may be reassigned only by a Super Admin, so a manager-routed approval of an Awaiting Payment target answers 409/4115 and a Super Admin deciding the same request is allowed. A no-longer-eligible assignee answers 422/4106. In both refusals the request stays PENDING so it can still be rejected.

- Approvals requests for a target moved by a deactivation transfer are cancelled (section 3).

## 3\. 3.5.11.I1 transferOpenTargets

Extends the deactivation obligations of 3.5.11.I1 Sales User Obligations [[3.5.11.I1. Sales User Obligations Contract Specification]]. Before this release any open obligation refused Deactivate User with 409/3029; Deactivate now transfers the deactivated user's prospects and open targets first (M15, widened by C23 on 2026-11-01). The method is `transferOpenTargets` on the separate `SALES_TARGET_TRANSFER_PORT` (not on `SALES_USER_OBLIGATIONS_PORT`), declared in `src/shared/directory/sales-target-transfer.ts` and implemented by `SalesTargetTransferService`.

```typescript
transferOpenTargets(
  input: { userId: string; recipientUserId: string; actorUserId: string; correlationId: string },
  uow: UnitOfWork,
): Promise<{ transferredTargets: number; cancelledRequests: number; transferredProspects: number }>
// Failure: SalesUserObligationsUnavailableError (store or lock outage). No HTTP envelope in-process.
```

### 3.1 Inputs

- `userId`: the user being deactivated (Executive, Manager or Sales Head).

- `recipientUserId`: chosen by User Management, never by Sales CRM: the deactivated Executive's or Manager's reporting manager (the Head for a Manager) and, for a Sales Head, the acting Super Admin who performs the deactivation.

- `actorUserId`: the deactivating admin, written as the event actor.

### 3.2 What moves

- Every OPEN target of the user, and its prospect: `assignee_user_id` and the prospect's `owner_user_id` become the recipient. Dates, priority, stage and payment state are kept; `reassigned_from_user_id` and `reassigned_at` record the move, as for Reassign. EVERY other ACCEPTED, unarchived prospect the user owns, at any stage (backlog with no target, On Hold, Lost, Rejected, Live, a completed or closed target), changes owner to the recipient too, through the same owner write and nothing on the target side (C23). A prospect the user owns whose open target is assigned to someone else changes owner only; that assignee keeps the target.

- Each transfer writes a `MANUAL_ASSIGNMENT` ownership-history row and a `TARGET_TRANSFERRED` event (audit event `TARGET_TRANSFERRED`, target event type TRANSFERRED).

- A pending reassignment request on a moved target is cancelled through `TargetReassignmentApprovalPort.cancelForTarget` (the Approvals request becomes CANCELLED), inside the same transaction.

- Never rewritten: COMPLETED and CLOSED targets and all history (target events, ownership history, audit, approvals); COMPLETED credit stays with the deactivated user.

### 3.3 Outputs and outcomes

| Outcome | Result |
| --- | --- |
| Open targets transferred | Counts returned (counts only are logged: `log` level transfer summary, never ids of banks or reason text) |
| No open targets | Zero counts; no events |
| Store unavailable | Typed UNAVAILABLE; the whole deactivation rolls back (503/3027 as in 3.5.11.I1); `warn` log |

The transfer runs first, so afterwards only a missing recipient (a user with nobody above them who is not a Head) and a pending submission that merely proposes the user as owner still refuse with 409/3029, which rolls the whole transfer back. Audit: one `TARGET_TRANSFERRED` per open target in the same transaction, `PROSPECT_OWNER_ASSIGNED` for each owner change, and `USER_DEACTIVATION_COMPLETED` carries the counts `transferredTargetCount` and `transferredProspectCount`; Deactivate User keeps its own refusal event.

### 3.4 Ordering inside the deactivation transaction

1. User security gates, hierarchy lock and re-read, protected-admin, Authorization role and assignment locks (unchanged, per 3.5.11.I1 section 6).

2. Sales CRM prospect gates (`sales-crm:prospect:<id>`, ascending id order) for everything the user owns or is assigned, then the Sales CRM owner locks for the deactivated user (`sales-crm:owner:<userId>`) and for the recipient (`sales-crm:owner:<recipientUserId>`) in ascending user-id order, because every writer that sets `owner_user_id` takes that user's owner lock (the prospect-before-owner canonical order).

3. Approvals request gates (`approvals:request:<id>`), taken last, for a pending reassignment request on a moved target, following the canonical order of 3.4.12.3.

4. `transferOpenTargets`: move every owned prospect and the open targets, and write history and events.

5. `lockAndCount` and the obligation check: refuses with 3029 only for what remains (a missing recipient or a pending submission that proposes the user as owner).

6. Deactivate, audit, commit. Notifications delivery follows commit.

The transfer is called inside the deactivation transaction before the obligation check (M15). No NOLOCK, dirty reads, provider or network I/O, or early lock release. If discovery changes the lock set, roll back and use the existing bounded restart policy.

## 4\. Status derivation

### 4.1 Algorithm (`deriveDisplayStatus`, `isOnHold`, `isOverdue`, `isAtRisk`)

Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4). Inputs: stored status, payment state, prospect stage, period\_start, period\_end, today (India date, Asia/Kolkata calendar day, no time component), `SALES_TARGET_AT_RISK_REMAINING_PERCENT` (default 25). First match wins:

1. status = COMPLETED: **COMPLETED**.

2. status = CLOSED: **CLOSED**.

3. status = OPEN and the prospect stage = ON\_HOLD (`isOnHold`): **ON\_HOLD**. Never overdue or at risk while held; the due date is unchanged on resume.

4. status = OPEN and today > period\_end (`isOverdue`): **OVERDUE** (any stage, Awaiting Payment included; an On Hold target is already ON\_HOLD by the previous rule).

5. status = OPEN, stage = SUBSCRIPTION\_REQUESTED and payment state = SENT: **AWAITING\_PAYMENT**.

6. `isAtRisk`: at any stage, remaining = period\_end minus today (days, not negative here) and length = period\_end minus period\_start plus 1 satisfy, in integers, remaining x 100 <= percent x length (C4; the threshold is not rounded): **AT\_RISK**.

7. Otherwise **ON\_TRACK**.

### 4.2 Worked example

Target period 2026-10-01 to 2026-10-31: length = 31 days; threshold = 25% x 31 = 7.75 days (integer form: remaining x 100 <= 775, so remaining <= 7).

| Today (India) | Stored status / stage / payment | Remaining | Display status and why |
| --- | --- | --- | --- |
| 2026-10-20 | OPEN / CONTACTED / NOT\_SENT | 11 | ON\_TRACK (11 > 7.75) |
| 2026-10-27 | OPEN / CONTACTED / NOT\_SENT | 4 | AT\_RISK (4 <= 7.75) |
| 2026-10-27 | OPEN / UNDER\_NEGOTIATION / NOT\_SENT | 4 | AT\_RISK (4 <= 7.75, any stage) |
| 2026-10-27 | OPEN / SUBSCRIPTION\_REQUESTED / SENT | 4 | AWAITING\_PAYMENT (rule 5 before rule 6) |
| 2026-10-31 | OPEN / PROPOSAL\_SENT / NOT\_SENT | 0 | AT\_RISK (period end day is not overdue) |
| 2026-11-01 | OPEN / SUBSCRIPTION\_REQUESTED / SENT | \-1 | OVERDUE (rule 4 before rule 5) |
| 2026-11-01 | OPEN / ON\_HOLD / NOT\_SENT | \-1 | ON\_HOLD (rule 3 before rule 4; a held target is never overdue) |
| 2026-11-01 | CLOSED / LOST / NOT\_SENT | \-1 | CLOSED (rule 2 first) |
| any | COMPLETED / SUBSCRIBED or LIVE / CONFIRMED | any | COMPLETED (rule 1 first) |

## 5\. Notifications external recipient handling (ADR-0064)

### 5.1 Schema changes

- `notification_types.allows_external_recipients BIT NOT NULL DEFAULT 0`.

- `notification_recipients.user_id` becomes nullable; new `external_email NVARCHAR(320) NULL`; a CHECK requires exactly one of `user_id` and `external_email`.

- The unique index `UX_notification_recipients_notification_user (notification_id, user_id)` is rebuilt as a filtered unique index (WHERE user\_id IS NOT NULL) under the same name, beside the new `UX_notification_recipients_notification_external_email (notification_id, external_email)` WHERE external\_email IS NOT NULL. The stored address is already trimmed and lower-cased, so the comparison collation does not matter. The CHECK is `CK_notification_recipients_one_target`. The index IX\_notification\_recipients\_user (user\_id, created\_at) continues to serve user recipients.

- New notification type `SALES_PAYMENT_DETAILS`: category TRANSACTIONAL, max priority NORMAL, EMAIL channel only, flagged, with a seeded template. Template content ships to a real recipient, so it carries no header comment (documentation rule); it is documented in the seeder's file header and the Notifications README. The email contains no secret.

- The changes ship in the append-only migrations `20261031090000_my_page` (targets, events, organisation details, stage vocabulary), `20261031100000_notifications_external_recipients` (this section), `20261031110000_approvals_target_reassignment`, `20261031120000_deactivation_target_transfer_count` and `20261031130000_prospect_secondary_contact`. The change is additive: existing types, audiences and callers behave as before.

### 5.2 Validation rules

- Audience type `EXTERNAL_EMAIL`: `audienceValue` is the email address, trimmed and lower-cased (the stored form), at most 320 characters and a valid address (C8).

- Accepted only for notification types with `allows_external_recipients = 1`; refused for every other type.

- Accepted only on the EMAIL channel; never with in-app delivery; user preferences do not apply.

- Idempotency key: `sales-payment:<targetId>:<recipient>:<sequence>` (recipient is PRIMARY or SECONDARY, never the address).

- Misuse (a type that does not allow external recipients, a non-EMAIL channel, or beside `explicitEmailAddress` / `audienceScope`) is `NOTIFICATION_EXTERNAL_RECIPIENT_NOT_ALLOWED`, HTTP-equivalent 422 / `6010`, an internal-contract code never returned by 3.5.9.1-3.5.9.8. A malformed address is `6004`.

### 5.3 Resolution

The resolver turns an EXTERNAL\_EMAIL audience into one recipient row with `user_id` NULL and `external_email` set, and one EMAIL delivery whose destination snapshot is that address, like any other destination. Locale and variables follow the existing recipient defaults (locale default en-IN). Sales CRM reads the bank's primary or secondary contact address itself and passes it as the audience value; Notifications does not read Sales CRM tables. Delivery runs through the existing outbox, retry and audit path after commit; the recipient and delivery rows keep the address.

### 5.4 Retention and masking

The address is personal data of a non-user and follows the retention of the delivery's destination snapshot (C8): masked in logs and audit; never written to the Sales target event (which stores only `recipient_kind` and `notification_id`).

## 6\. Audit and logging

Transfer: one `TARGET_TRANSFERRED` audit event per target (ids, stages and field names only) in the deactivation transaction; `log` level summary with counts only; `warn` on store or notification outage; never an address, account number or reason text. Email delivery is audited by Notifications.

## Change note - 2026-11-01

Reconciled with the code on local branch feat/my-page: the two reassignment ports, the separate `SALES_TARGET_TRANSFER_PORT` and its result shape, the widened deactivation transfer (C23), the five migrations and index names, and the settled notes (formerly to be confirmed). The record lists a `mask-account-number.ts` utility that the code does not have; masking rests on the sensitive field names list. Local validation only; GitHub CI and deployment unverified.

Change note - 2026-11-02: Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T5). One global display status rule: ON\_HOLD added, At Risk at any stage, default threshold 25, `isOnHold` and `isOverdue` helpers added, `AT_RISK_STAGES` removed.
