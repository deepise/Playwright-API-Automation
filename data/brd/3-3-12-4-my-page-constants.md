---
pageId: "137756674"
title: "3.3.12.4. My Page Constants"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-06T04:53:39.595Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137756674/3.3.12.4.+My+Page+Constants"
parentId: "118095920"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.12. Sales CRM Constants and Configuration"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.12.4. My Page Constants

**Approved design — 2026-10-31 (PO decisions in docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01); implemented on local branch feat/my-page. Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New error allocations require repository-wide collision checks before implementation. Module order: Tenant 4, Sales CRM 11, Approvals 12; preserve existing section numbering where offsets already exist.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51, IB-41), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D10, D11, D13, D14, D3).** There are now eleven prospect stages: SUBSCRIBED sits between SUBSCRIPTION\_REQUESTED and LIVE. Confirm Payment sets SUBSCRIBED (not LIVE); LIVE follows the bank HR Admin's first successful sign-in (TENANT\_FIRST\_SIGN\_IN\_PORT, audit event CLIENT\_WENT\_LIVE, resource SALES\_CLIENT). A prospect status (PROSPECT, ACTIVE, INACTIVE, ON\_HOLD, LOST) is derived from the stage, never stored: PROSPECT for the first six stages, ACTIVE for Subscribed and Live, ON\_HOLD, LOST for Lost and Rejected; INACTIVE is an archived bank. Update Target Stage cannot move into SUBSCRIBED, LIVE or NEW, nor out of SUBSCRIBED, LIVE, LOST or REJECTED (409 / 4114); a stage reason is mandatory only for LOST, ON\_HOLD and REJECTED. Rule 4123 binds a Sales Manager only; a Sales Head or Super Admin is exempt.

## 1\. Closed vocabulary

### 1.1 Prospect stages (M1)

Shared constant `SALES_PROSPECT_STAGE` in `src/shared/constants/sales-prospect-stages.ts`; eleven codes, stable wire values. `CLOSED_LOST` is renamed `LOST`; an accepted prospect starts in `NEW` (formerly BACKLOG). `SUBSCRIBED` (dropped on 2026-10-31) was reinstated on 2026-12-06 (IB-51) between `SUBSCRIPTION_REQUESTED` and `LIVE`. The same file holds the prospect statuses and the stage-to-status mapping (`prospectStatusOf`): PROSPECT (New to Subscription Requested), ACTIVE (Subscribed, Live), ON\_HOLD (On Hold), LOST (Lost, Rejected); INACTIVE is an archived bank.

| Code | Label | Kind |
| --- | --- | --- |
| NEW | New | Forward stage 1 |
| CONTACTED | Contacted | Forward stage 2 |
| DEMO\_REQUESTED | Demo Requested | Forward stage 3 |
| PROPOSAL\_SENT | Proposal Sent | Forward stage 4 |
| UNDER\_NEGOTIATION | Under Negotiation | Forward stage 5 |
| SUBSCRIPTION\_REQUESTED | Subscription Requested | Forward stage 6 (last stage a stage update can reach) |
| SUBSCRIBED | Subscribed | Reached only by Confirm Payment (status ACTIVE) |
| LIVE | Live | Reached only by the bank HR Admin's first successful sign-in (status ACTIVE) |
| LOST | Lost | Negative, closes the target |
| ON\_HOLD | On Hold | Negative, target stays open |
| REJECTED | Rejected | Negative, closes the target |

### 1.2 Stage transitions (M2)

| From | Allowed to | Reason |
| --- | --- | --- |
| NEW, CONTACTED, DEMO\_REQUESTED, PROPOSAL\_SENT, UNDER\_NEGOTIATION | Any later forward stage up to SUBSCRIPTION\_REQUESTED (skipping allowed; never backwards) | none |
| SUBSCRIPTION\_REQUESTED | none forward (SUBSCRIBED only through Confirm Payment, LIVE only through the HR Admin's first sign-in) | — |
| Any stage before SUBSCRIBED | LOST, ON\_HOLD, REJECTED | required, 1–500 characters |
| ON\_HOLD | Resume to the stage it was held at or any later forward stage (up to SUBSCRIPTION\_REQUESTED) | none |
| SUBSCRIPTION\_REQUESTED while Awaiting Payment (payment state SENT) | UNDER\_NEGOTIATION by Reopen (3.5.11.19); clears the payment-details-sent state | none |
| SUBSCRIBED, LIVE | none (Lost, On Hold and Rejected are impossible once Subscribed or Live) | — |
| LOST, REJECTED | none for that target (final); the prospect returns to the backlog and Assign Target resets its stage to NEW | — |

Constants in `sales-target-stages.ts`: `FORWARD_STAGES`, `NEGATIVE_STAGES` (LOST, ON\_HOLD, REJECTED) and `CLOSING_STAGES` (LOST, REJECTED); the rule helper is `decideTransition`. Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4): `AT_RISK_STAGES` is removed, so At Risk applies at any stage; an On Hold target is never overdue or at risk.

### 1.3 Sales CRM vocabularies

| Constant | Meaning/values |
| --- | --- |
| SALES\_TARGET\_STATUS (stored) | OPEN, CLOSED (Lost or Rejected), COMPLETED (payment confirmed) |
| SALES\_TARGET\_DISPLAY\_STATUS (derived, never stored; first match wins) | COMPLETED, CLOSED, ON\_HOLD, OVERDUE, AWAITING\_PAYMENT, AT\_RISK, ON\_TRACK (ON\_HOLD added 2026-11-02, T4) |
| SALES\_PAYMENT\_STATE | NOT\_SENT, SENT, CONFIRMED |
| SALES\_TARGET\_EVENT\_TYPE | STAGE\_CHANGED, CLOSED, REOPENED, REASSIGNED, TRANSFERRED, PAYMENT\_SENT, PAYMENT\_CONFIRMED |
| PAYMENT\_RECIPIENT | PRIMARY, SECONDARY (the bank's primary or secondary contact) |
| Organisation account type | CURRENT, SAVINGS |
| CONTACT\_KIND (sales\_prospect\_contacts.contact\_kind, C19) | PRIMARY (mandatory, default), SECONDARY (optional, one per prospect; its email must differ from the primary email) |
| OWNERSHIP\_REASON (existing) | MANUAL\_ASSIGNMENT is reused for reassignment and transfer ownership-history rows |

### 1.4 Display status rules (M4)

| Display status | Condition (evaluated in this order) |
| --- | --- |
| COMPLETED | stored status COMPLETED |
| CLOSED | stored status CLOSED |
| ON\_HOLD | OPEN and the prospect's stage is ON\_HOLD; never overdue or at risk while held; the due date (period\_end) is unchanged on resume (amended 2026-11-02, T1, T2) |
| OVERDUE | OPEN and India today is after period\_end, whatever the stage (Awaiting Payment included); an On Hold target is ON\_HOLD, never OVERDUE |
| AWAITING\_PAYMENT | OPEN, stage SUBSCRIPTION\_REQUESTED, payment state SENT |
| AT\_RISK | OPEN, not overdue, and remaining days (period\_end minus today) at most SALES\_TARGET\_AT\_RISK\_REMAINING\_PERCENT (default 25) of the period length (period\_end minus period\_start plus 1), at any stage; whole-number arithmetic: remaining x 100 <= percent x length (amended 2026-11-02, T1, T3) |
| ON\_TRACK | every other OPEN target |

Summary figures (M5): total, onTrack, atRisk, overdue, awaitingPayment, onHold, completed, closed (onHold added 2026-11-02, T4; the seven status counts add up to total). KPI window: targets whose period is in the current financial year (April to March) plus any older target still OPEN.

## 2\. Permission codes and grants

| Permission code | Super Admin | Head | Manager | Executive |
| --- | --- | --- | --- | --- |
| SALES\_CRM.TARGET.READ | yes | yes | yes | yes |
| SALES\_CRM.TARGET.UPDATE\_STAGE | yes | yes | yes | yes |
| SALES\_CRM.TARGET.REASSIGN | yes | yes | yes | no |
| SALES\_CRM.TARGET.REASSIGN\_REQUEST | yes | no | no | yes |
| SALES\_CRM.TARGET.PAYMENT\_SEND | yes | yes | yes | yes |
| SALES\_CRM.TARGET.PAYMENT\_CONFIRM | yes | no | no | no |
| SALES\_CRM.ORGANISATION\_DETAILS.READ | yes | yes | yes | yes |
| SALES\_CRM.ORGANISATION\_DETAILS.UPDATE | yes | no | no | no |
| APPROVAL.DECIDE (existing; Head and Manager grant per M9) | yes | yes | yes | no |

Super Admin holds every My Page code, REASSIGN\_REQUEST included; the API itself is Executive only (M9, C5). The Executive column of REASSIGN\_REQUEST is the only reassignment-request grant in practice. A Manager's `APPROVAL.DECIDE` is limited to requests routed to them. READ is held by everyone who holds PAYMENT\_SEND. Visibility (C20): TARGET.READ shows a Head, Manager or Executive only the targets assigned to themself; Super Admin sees every target. MFA (fresh, error 2009): Reassign, Confirm Payment, Update Organisation Details and the existing assign operations; not for stage updates, Reopen, reassignment requests or Send Payment Details (M10). Permission refusals reuse 2008; an ineligible assignee reuses 4106.

## 3\. Operations and audit events

Operations: `sales-crm.targets.*` (one operation name per API under this prefix). Audit source `sales-crm`, category SALES\_CRM, resource type SALES\_PROSPECT (target events) or SALES\_ORGANISATION\_DETAILS (organisation details).

| Audit event | Emitted by |
| --- | --- |
| TARGET\_STAGE\_CHANGED | 3.5.11.18 stage update (forward move, On Hold, resume) |
| TARGET\_CLOSED | 3.5.11.18 move to LOST or REJECTED |
| TARGET\_REOPENED | 3.5.11.19 Reopen |
| TARGET\_REASSIGNED | 3.5.11.21 Reassign and the approved Executive request |
| TARGET\_REASSIGNMENT\_REQUESTED | 3.5.11.22 Executive request |
| TARGET\_PAYMENT\_DETAILS\_SENT | 3.5.11.23 Send Payment Details (each send) |
| TARGET\_PAYMENT\_CONFIRMED | 3.5.11.24 Confirm Payment |
| TARGET\_TRANSFERRED | 3.5.11.I1 transferOpenTargets (each transfer) |
| ORGANISATION\_DETAILS\_UPDATED | 3.5.11.26 Update Organisation Details (changed field names only) |

Metadata: ids, stages and field names only; never reason text, an email address or an account number. Every write publishes its event in the same SQL transaction; refusals on protected writes publish DENIED or FAILED as the module's existing pattern does. Email delivery is audited by Notifications.

## 4\. Error registry (Sales CRM 4100–4199)

Allocations 4113-4124 extend the published 4101-4110 (collision-checked in docs/blueprint/error-codes.md); 6010 (Notifications, internal) and 5016 (Approvals) are listed below.

| appCode | HTTP | Message | When |
| --- | --- | --- | --- |
| 4113 | 404 | Target not found | The target does not exist or is outside the caller's visibility |
| 4114 | 409 | Stage change is not allowed | The requested stage is not reachable from the current one (backwards, the same stage, to NEW, SUBSCRIBED or LIVE, or from SUBSCRIBED, LIVE, LOST or REJECTED), or Reopen on a target that is not Awaiting Payment |
| 4115 | 409 | This target cannot be changed in its current state | A write on a COMPLETED or CLOSED target, a Head or Manager reassigning (or asking for the reassignees of) an Awaiting Payment target, an Executive requesting a reassignment of one, and Send Payment Details after confirmation |
| 4116 | 409 | A reassignment request is already pending for this target | A second reassignment request for a target that has one pending (also blocks a direct reassignment, M8) |
| 4117 | 409 | Payment details cannot be sent for this target | The stage is not SUBSCRIPTION\_REQUESTED, or the chosen contact has no address (SECONDARY when the prospect has no secondary contact) |
| 4118 | 409 | Payment details have not been sent for this target | Confirm Payment while payment state is not SENT |
| 4119 | 409 | Payment is already confirmed for this target | Confirm Payment on an already confirmed target |
| 4120 | 409 | Organisation details are not configured | Get Organisation Details or Send Payment Details before the organisation details exist |
| 4121 | 412 | Target state changed; refresh and retry | A stale `If-Match` (tg1.) token |
| 4122 | 412 | Organisation details changed; refresh and retry | A stale `If-Match` (od1.) token on Update Organisation Details |
| 4123 | 409 | A prospect created by a Sales Executive who still owns it can only be assigned to that Executive | Assign Target (C22), a Sales Manager only (amended 2026-12-06, IB-41: a Sales Head or Super Admin is exempt): a prospect of the batch is bound to a creator other than the chosen assignee; the whole batch is refused |
| 4124 | 409 | This prospect has an open target; use Reassign Target | Assign Prospect Owner (C24) on a prospect that holds an OPEN target |

Reused: 2008 (permission), 2009 (recent MFA), 4104 (missing precondition, 428), 4106 (ineligible assignee, 422), 4107, 4108, 4109 (Idempotency-Key conflict), 4110 (no eligible reviewer for a reassignment request). Confirm Payment on a COMPLETED target is 4119 (C6). 6010 (Notifications, internal only): an external recipient for a type that does not allow it, or on a channel other than EMAIL. 5016 (Approvals): Bulk Approve names a TARGET\_REASSIGNMENT request, which is approved one at a time.

## 5\. Approvals constants

| Constant | Meaning/values |
| --- | --- |
| APPROVAL\_REQUEST\_TYPE.TARGET\_REASSIGNMENT | New request type beside PROSPECT\_CREATE; the subject is the target's prospect id (C1); the proposed assignee and the reason are kept in the Sales CRM-owned table sales\_target\_reassignment\_requests. One pending request per target. Reviewer: the Executive's direct reporting manager (the Head when the Executive reports to a Head or the manager is ineligible); a Super Admin may also decide. Approval applies the Reassign change in the deciding transaction through TARGET\_REASSIGNMENT\_PORT; rejection leaves the target unchanged; both notify the requester. Not bulk-approvable (5016). Cancelled when the target closes, completes, reopens or is transferred. |

## 6\. Notifications constants

| Constant | Meaning/values |
| --- | --- |
| NOTIFICATION\_AUDIENCE\_TYPE.EXTERNAL\_EMAIL | New audience; `audienceValue` is the email address; only for types flagged `allows_external_recipients`, only on EMAIL |
| Notification type SALES\_PAYMENT\_DETAILS | Category TRANSACTIONAL, max priority NORMAL, EMAIL only, flagged `allows_external_recipients`, seeded template (template body carries no header comment) |
| Notification type TARGET\_REASSIGNMENT\_REQUESTED | Category OPERATIONAL, default priority NORMAL, maximum HIGH, not mandatory, EMAIL and IN\_APP optional defaults, no external recipients, requested by APPROVALS; seeded EMAIL (subject "Approval needed: reassignment of {{bankName}}") and IN\_APP templates. The Approvals relay sends it instead of APPROVAL\_REQUESTED for the REQUESTED effect of a TARGET\_REASSIGNMENT request; APPROVED and REJECTED keep their types (C18) |
| Notification types APPROVAL\_REQUESTED, APPROVAL\_APPROVED, APPROVAL\_REJECTED | Copy is generic ("request"): titles "Approval requested", "Request approved", "Request rejected" (C18) |
| Idempotency key pattern | `sales-payment:<targetId>:<recipient>:<sequence>` |

## 7\. Validation and limits

Stage reason 1–500 characters (required for LOST, ON\_HOLD, REJECTED). Payment recipient PRIMARY or SECONDARY. Unknown or repeated query and body fields rejected 400/0001. UUID path selectors. Request-size and rate limits follow the Sales CRM budget (4108). Labels and mappings are metadata, not environment variables.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view) is folded into section 2; the PO-confirmation notes are removed; the error registry carries the published messages and adds 4122 to 4124; the notification types of C18 and the contact kind of C19 are added. Implemented locally on feat/my-page; local validation only.

2026-11-02: Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4). One global derived target display status: ON\_HOLD added to SALES\_TARGET\_DISPLAY\_STATUS, AT\_RISK\_STAGES removed, At Risk threshold default 25 and At Risk at any stage.
