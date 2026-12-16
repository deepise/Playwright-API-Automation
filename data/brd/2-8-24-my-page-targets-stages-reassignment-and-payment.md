---
pageId: "138346544"
title: "2.8.24. My Page: Targets, Stages, Reassignment and Payment"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-07T16:36:38.313Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138346544/2.8.24.+My+Page+Targets+Stages+Reassignment+and+Payment"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["sales-targets"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.24. My Page: Targets, Stages, Reassignment and Payment

**Source:** verified against the repository code on 2026-12-07 (commit f42e3cd4, dev line).

**Approved design - 2026-10-31 (docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01); implemented on feat/my-page (2026-11-01) and merged into batch-1 (PR #146, commit a5f16c2); local validation only; GitHub CI not run on the PR; not deployed. Publication is not code, migration, seed, CI or deployment evidence.** The frontend has not been wired to these APIs yet (see 2.8.0).

> **Info**
>
> **Amendment** 2026-12-06

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-42), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D18, D19).** The Reassign Target dialog gains an optional Priority dropdown, shown between Assign To and Reason. Fill it from targetPriorities of Get Prospect Creation Metadata (GET /api/v1/tenants/prospect-metadata, 3.5.4.1; High, Medium, Low) and never hardcode it. Pre-select the target's current priority and send priority in the reassign body only when the user picks a different one. Reopen and Change Stage take no priority. Local validation only; the frontend is not wired to this change and nothing is deployed.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-45), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D20 to D23).** Reopen is no longer offered at Awaiting Payment. It applies only to an On Hold target (back to the stage it was held at) and to a Lost or Rejected target (Open again at New, same assignee, dates and priority, so a bank has one open target). Show Reopen only when the row's allowedActions contains REOPEN; the backend offers it only when the call would succeed. A Reopen that is no longer possible is 409 / 4114 (open target that is not On Hold) or 409 / 4115 (completed, or a closed target that is not the bank's latest, whose bank is archived or has a new owner). Local validation only; the frontend is not wired to this change and nothing is deployed.

> **Info**
>
> **Amendment 2026-12-07 (flow verification).** (1) A `403 / 2009` is recovered with the Step-Up MFA APIs (2.8.28), not by signing out. (2) Every target row carries `allowedNextStages` (IB-35): fill the Change Stage choices from it. (3) My Page reads closed targets with `includeClosed` (IB-40, PO-approved 2026-12-01): see step 1. (4) A sequence diagram is added below. The frontend is not wired to these changes.

## When this flow applies

The My Page screen of the Sales app: the caller's own acquisition targets with their KPI cards, and the actions on one target (move it through the sales stages, reopen it, hand it to someone else, send the bank its payment details, confirm the payment). A Sales Executive, Manager or Head sees and acts only on the targets assigned to themself; a Super Admin sees and acts on every target. The backend decides; the frontend never filters by role and shows a row action only when it is in the row's `allowedActions` (`UPDATE_STAGE`, `REOPEN`, `REASSIGN`, `REQUEST_REASSIGNMENT`, `SEND_PAYMENT_DETAILS`, `CONFIRM_PAYMENT`).

## APIs used

| API | Needs | Headers and body |
| --- | --- | --- |
| `GET /api/v1/sales/targets` (3.5.11.15) | SALES\_CRM.TARGET.READ | Filters `search`, `stage`, `status` (display status), `assigneeUserId`, `priority`, `includeClosed` (default true), `page`, `limit`. Sorted by due date, then priority, then bank name. Each row carries its `stage` and, since IB-51, `prospectStatus` (PROSPECT, ACTIVE, ON\_HOLD or LOST, derived from the stage; a deactivated client's completed target still reads ACTIVE here, its archive shows on Active Clients). |
| `GET /api/v1/sales/targets/summary` (3.5.11.16) | SALES\_CRM.TARGET.READ | Optional `assigneeUserId`. Returns total, onTrack, atRisk, overdue, awaitingPayment, onHold, completed and closed for the current financial year window plus any older open target. |
| `GET /api/v1/sales/targets/{targetId}` (3.5.11.17) | SALES\_CRM.TARGET.READ | The row, the bank's contacts, the event history (at most 100) and the caller's `allowedActions`. The `ETag` is the `tg1.` version. |
| `POST /api/v1/sales/targets/{targetId}/stage` (3.5.11.18) | SALES\_CRM.TARGET.UPDATE\_STAGE, no fresh MFA | `If-Match` (`tg1.`). Body `{ toStage, reason? }`; `reason` (1 to 500 characters) is required for ON\_HOLD, LOST and REJECTED and refused for other stages. |
| `POST /api/v1/sales/targets/{targetId}/reopen` (3.5.11.19) | SALES\_CRM.TARGET.UPDATE\_STAGE, no fresh MFA | `If-Match` (`tg1.`). Optional body `{ reason? }`. Only for an On Hold target (back to its held stage) or a reopenable Lost or Rejected target (Open at New, same assignee); never at Awaiting Payment (IB-45). |
| `GET /api/v1/sales/targets/{targetId}/eligible-reassignees` (3.5.11.20) | SALES\_CRM.TARGET.REASSIGN (SALES\_CRM.TARGET.REASSIGN\_REQUEST for an Executive), no fresh MFA | Optional `search`, paged. Never the caller and never the current assignee. |
| `POST /api/v1/sales/targets/{targetId}/reassign` (3.5.11.21) | SALES\_CRM.TARGET.REASSIGN, fresh MFA | `If-Match` (`tg1.`). Body `{ assigneeUserId, reason?, priority? }`; `priority` is HIGH, MEDIUM or LOW (IB-42), omitted or equal to the current one leaves it unchanged, any other value is 400 / 0001. Super Admin, Head and Manager only. |
| `POST /api/v1/sales/targets/{targetId}/reassignment-requests` (3.5.11.22) | SALES\_CRM.TARGET.REASSIGN\_REQUEST (Executive only), no MFA | No `If-Match`, no `Idempotency-Key`. Body `{ assigneeUserId, reason }` with `reason` 1 to 500 characters. Answers 201 with `{ approvalRequestId, status: PENDING, proposedAssignee }`. |
| `POST /api/v1/sales/targets/{targetId}/payment-details/send` (3.5.11.23) | SALES\_CRM.TARGET.PAYMENT\_SEND, no MFA | `Idempotency-Key` (the only call of this flow that takes one). Body `{ recipient: PRIMARY \| SECONDARY }`. Answers `{ targetId, recipient, paymentState, paymentSentAt, displayStatus, version }`. |
| `POST /api/v1/sales/targets/{targetId}/payment/confirm` (3.5.11.24) | SALES\_CRM.TARGET.PAYMENT\_CONFIRM, fresh MFA, Super Admin only | `If-Match` (`tg1.`). No body. |
| `GET /api/v1/sales/organisation-details` (3.5.11.25) | SALES\_CRM.ORGANISATION\_DETAILS.READ, no MFA | Legal, billing and bank details; the account number is shown in full. The `ETag` is the `od1.` version. 409/4120 until a Super Admin has saved them. |
| `PUT /api/v1/sales/organisation-details` (3.5.11.26) | SALES\_CRM.ORGANISATION\_DETAILS.UPDATE, fresh MFA, Super Admin only | `If-Match` (`od1.`), not sent on the very first save, required afterwards. Required: `legalName` and `bank` (`beneficiaryName`, `bankName`, `branch`, `accountNumber`, `ifsc`, `accountType`). Other fields are optional; a null or absent one is cleared. |

All routes need a signed-in user; responses are never cached. Rate limits are the Sales CRM budget (429 / 4108 with `Retry-After`).

## Steps

1. Open My Page: call the targets list and the summary together. A Head with nothing assigned and an empty downline sees an empty page; this is not an error. The list defaults to `includeClosed=true`, which adds Lost and Rejected targets of the current financial year; completed targets never appear. Send `includeClosed=false` by default and keep an "Include closed" option (IB-40), and label a closed row "Closed - Rejected" or "Closed - Lost" from its `targetStatus` and `stage`. A bank restarted after a Lost or Rejected target has a new target; the old one stays only as closed history.

2. Open a target: call Get Target Details and keep the `ETag` (the `tg1.` version). Read it just before a command, when the dialog opens, and send it back unchanged as `If-Match`; a dialog never resends on its own.

3. Move the stage: offer exactly the stages in the row's `allowedNextStages` (IB-35: forward stages in pipeline order up to Subscription Requested, then On Hold, Lost, Rejected; empty when the target is closed, completed or the caller lacks UPDATE\_STAGE). Lost, Rejected and On Hold need a reason. Resume from On Hold to the stage it was held at or a later one. Subscribed, Live and New are never sent: Subscribed is reached only through Confirm Payment, Live only when the bank's HR Admin first signs in, and a Lost or Rejected prospect restarts at New when it gets its next target (Assign Target by a Super Admin or Sales Head, see 2.8.23). A target cannot be moved out of Subscribed, Live, Lost or Rejected (`allowedNextStages` is empty from Subscribed). Lost and Rejected close the target. The list is advisory: the write still answers `409 / 4114` for a refused stage.

4. Reopen (IB-45): an On Hold target goes back to the stage it was held at; a Lost or Rejected target becomes Open again at New with the same assignee, dates and priority. It is not offered at Awaiting Payment (Subscription Requested with the payment details sent) or at any other open stage, and a confirmed payment is never reopened. Show the button only when `allowedActions` contains REOPEN.

5. Hand a target to someone else. Head, Manager and Super Admin: read Eligible Reassignees, then Reassign Target (fresh MFA); the dialog also offers a Priority dropdown filled from targetPriorities of Get Prospect Creation Metadata (3.5.4.1), and the chosen priority is sent only when it differs from the target's current one (IB-42). An Executive: read Eligible Reassignees (peer Executives under the same direct manager), then Request Target Reassignment (no priority); the reviewer decides in Approvals (2.8.23) and the Executive is notified of the decision. While a request is pending nobody can reassign that target directly.

6. Send payment details: only at Subscription Requested and only when the organisation details exist. Offer SECONDARY only when the bank has a secondary contact. Success means Notifications accepted the email, not that the bank received it. Resend with a new `Idempotency-Key` until the payment is confirmed; an exact replay of a key sends nothing again.

7. Super Admin only: Confirm Payment completes the target and makes the bank Subscribed (prospectStatus ACTIVE; the bank is Active and its subscription cycle starts here). The stage becomes Live later, when the bank's HR Admin first signs in successfully; until then a paid bank sits at Subscribed. It cannot be undone. The organisation details are kept from the Super Admin's profile: read them, edit them, and send the `od1.` ETag back on save.

8. After every command, read the target and the summary again; nothing is updated optimistically.

## Sequence: open My Page, change a stage, reassign, send and confirm payment

```mermaid
sequenceDiagram
  autonumber
  actor U as Sales user
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open My Page
  par KPI cards and rows
    FE->>API: GET /sales/targets/summary
    API-->>FE: 200 total, onTrack, atRisk, overdue, awaitingPayment, onHold, completed, closed
  and
    FE->>API: GET /sales/targets?includeClosed=false
    API-->>FE: 200 rows with stage, prospectStatus, displayStatus, allowedActions, allowedNextStages
  end
  U->>FE: Open a target
  FE->>API: GET /sales/targets/{targetId}
  API-->>FE: 200 row, contacts, events, ETag tg1.

  rect rgb(240,240,240)
  Note over U,API: Change stage or Reopen (no fresh MFA)
  U->>FE: Pick a stage from allowedNextStages (reason for On Hold, Lost, Rejected), or Reopen
  FE->>API: POST /sales/targets/{targetId}/stage or /reopen (If-Match)
  alt 200
    API-->>FE: updated row
  else 409 / 4114 or 409 / 4115 or 412 / 4121
    API-->>FE: Not allowed any more, or changed
    FE->>U: Reload the target
  end
  end

  rect rgb(240,240,240)
  Note over U,API: Reassign (Super Admin, Head, Manager; fresh MFA)
  FE->>API: GET /sales/targets/{targetId}/eligible-reassignees and GET /tenants/prospect-metadata
  API-->>FE: people, targetPriorities
  U->>FE: Pick person, optional priority and reason
  FE->>API: POST /sales/targets/{targetId}/reassign (If-Match)
  alt 200
    API-->>FE: updated row
  else 403 / 2009
    API-->>FE: Recent MFA required
    FE->>API: POST /identity/step-up/mfa/challenge, then /verify (2.8.28), then repeat
  else 422 / 4106 or 409 / 4116
    API-->>FE: Person not eligible, or a request is pending
  end
  end

  rect rgb(240,240,240)
  Note over U,API: Payment (Subscription Requested)
  FE->>API: POST /sales/targets/{targetId}/payment-details/send {recipient} (Idempotency-Key)
  API-->>FE: 200 paymentState SENT
  Note over U,API: Super Admin confirms (fresh MFA)
  FE->>API: POST /sales/targets/{targetId}/payment/confirm (If-Match)
  alt 200
    API-->>FE: target COMPLETED, bank Subscribed
  else 403 / 2009
    FE->>API: step-up challenge and verify (2.8.28), then repeat
  end
  end
  FE->>API: Read the target and the summary again after every command
```

## Handling responses

| Response | What to do |
| --- | --- |
| `400 / 0001` | A field, id or header is malformed or not accepted (for example a reason on a stage that takes none). Show the field messages. |
| `403 / 2008` | Not permitted for this caller, for example an Executive reassigning directly or anyone but a Super Admin confirming payment. Do not retry. |
| `403 / 2009` | Fresh MFA needed (Reassign, Confirm Payment, Update Organisation Details). Nothing was changed. Do not sign the user out: call `POST /api/v1/identity/step-up/mfa/challenge` (no body, emails a code), then `POST /api/v1/identity/step-up/mfa/verify` with `{ challengeId, code }`, and on `200` repeat the same action with the same body. The access token stays the same. See 2.8.28. Change Stage, Reopen, Request Target Reassignment and Send Payment Details need no fresh MFA. |
| `404 / 4113` | The target does not exist or is not the caller's own. The two cases are not told apart. Reload My Page. |
| `409 / 4114` | The stage change is not allowed from here (backwards, into Subscribed, Live or New, out of Subscribed, Live, Lost or Rejected, the same stage, or Reopen of an open target that is not On Hold). Reload the target. |
| `409 / 4115` | The target cannot be changed in its current state: completed, closed, or Awaiting Payment where the action is not allowed (an Executive request, or a Head or Manager reassign). Reopen of a completed target, or of a closed one that is not the bank's latest, whose bank is archived or has a new owner, also answers this. Reload. |
| `409 / 4116` | A reassignment request is already pending for this target. |
| `409 / 4117` | Payment details cannot be sent: the stage is not Subscription Requested, or the chosen contact has no address. |
| `409 / 4118`, `409 / 4119` | Confirm Payment before the details were sent, or when it is already confirmed. |
| `409 / 4120` | The organisation details are not configured; a Super Admin must save them first. Hide Send Payment Details until they exist, or show this message. |
| `409 / 4110` | Request Target Reassignment found nobody to review it. |
| `409 / 4109` | The `Idempotency-Key` of Send Payment Details was already used for a different request. Use a new key. |
| `412 / 4121`, `412 / 4122` | The target (`tg1.`) or the organisation details (`od1.`) changed after the dialog loaded them. Nothing happened. Show the refresh notice, reload and let the user decide again. |
| `422 / 4106` | The named assignee is not eligible now. Reload the eligible reassignees and pick another. |
| `428 / 4104` | The `If-Match` (or `Idempotency-Key`) was not sent. This is a frontend defect. |
| `429 / 4108` | Rate limit; respect `Retry-After`. |
| `503 / 4107` | Sales CRM or Notifications is unavailable; nothing was committed. Offer a retry. |

## Related

Pipeline and ownership: 2.8.23. Assign Target and the eligible assignees (3.5.11.13, 3.5.11.14) put a prospect on someone's My Page; Assign Prospect Owner refuses a prospect that has an open target (409 / 4124), and a Sales Manager's Assign Target refuses an Executive-created prospect given to anyone but that Executive (409 / 4123); a Sales Head or Super Admin may give it to any eligible assignee in their scope (IB-41, 2026-12-06). Restarting a Lost or Rejected prospect with Assign Target needs a Super Admin or Sales Head (a Sales Manager gets 403 / 4133, IB-40); the old closed target is never reopened by that, and Reopen on it works only while it is the bank's latest target. When a user is deactivated their prospects and open targets move to their reporting manager (2.8.13).

## Change note - 2026-11-01

New page, written from the built controllers and DTOs on local branch feat/my-page and the decision record. Local validation only; the frontend is not wired and nothing here is deployed.
