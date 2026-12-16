---
pageId: "136118310"
title: "2.8.23. Sales Pipeline: Backlog, New Prospects and Approvals"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-07T16:35:33.899Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/136118310/2.8.23.+Sales+Pipeline+Backlog+New+Prospects+and+Approvals"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["sales-prospects","approvals"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.23. Sales Pipeline: Backlog, New Prospects and Approvals

**Source:** verified against the repository code on 2026-12-07 (commit f42e3cd4, dev line). Backend local validation only unless stated; nothing here is deployment evidence.

> **Info**
>
> **Amendment** 2026-12-06

> **Info**
>
> **Amendment 2026-12-07 (flow verification).** (1) A `403 / 2009` is now recovered with the Step-Up MFA APIs (2.8.28) without signing out. (2) Assign Target answers `403 / 4133` when a Sales Manager restarts a Lost or Rejected prospect (IB-40). (3) The metadata read also gives `targetPriorities` and `prospectStatuses` (IB-42, IB-51). (4) Get Prospect Details labels each ownership-history entry (IB-31). (5) Resubmit Prospect for Approval (3.5.11.7) and Reassign Pending Approval Reviewer (3.5.12.5) now have their own section below. The frontend is not wired to these changes.

## When this flow applies

The **Sales Pipeline** page (Sales menu, route `/sales/pipeline`). It has two tabs: **Backlog** (the default) lists the bank prospects the user may see, and **Pending Approval** lists the review requests the user has to decide, or, for a Sales Executive, the prospects they submitted. From the page a user can search and filter the backlog, open a prospect read-only, create a prospect (New Prospect, five steps), assign or change an owner, edit a prospect, archive (drop) and restore one, tick backlog rows and give them a target in one batch (Assign Target), and approve, bulk approve, reject or withdraw requests. The page layout and wording are in the Sales Pipeline page specification; this page covers only which APIs to call.

The pipeline is served by the real backend: Sales CRM (3.5.11), Approvals (3.5.12) and Tenant Management's prospect metadata (3.5.4.1). Backend status: BUILT on the backend `dev` line, with local validation only. The Sales Pipeline phase 1 routes used for targets, edit, archive and restore, bulk approve and the review summary (3.5.11.8, 3.5.11.9, 3.5.11.11 to 3.5.11.14, 3.5.12.6 and 3.5.12.7) are built on the backend `batch-1` line, and each specification states its own status. Frontend status: Assign Target, Edit, Archive and Restore, Bulk Approve, the Pending Review Summary and the new backlog filters are integrated on the frontend branch `feat-AssignTarget`, for merge into `batch-1`; they are not merged or deployed yet. Follow-ups, activities, reassign and payment are still not integrated; see Known gaps. The pending tab can be linked to: `/sales/pipeline?tab=pending&prospect=<prospectId>` (the link in the reviewer's email) opens that prospect for approval.

### Who sees what

| Caller | Backlog (3.5.11.2) | Pending Approval tab (3.5.12.1) |
| --- | --- | --- |
| Super Admin and Sales Head | Every accepted prospect on the platform | `context=REVIEW`: the requests routed to them that they may decide now |
| Sales Manager | Prospects owned by their downline, plus unassigned prospects they created | `context=REVIEW` |
| Sales Executive | Only the accepted prospects they currently own | `context=SUBMITTED`: their own submissions, with Withdraw |

The backend decides all of this; the frontend never filters by role. The frontend picks the context from the role name: Sales Executive gets `SUBMITTED`, everyone else `REVIEW`. The backlog shows only accepted prospects: a submission that is pending, rejected or withdrawn never appears in it. The `OVERSIGHT` context (Super Admin sees every request) is not used by the page yet.

The frontend shows the menu item and opens the route only when the user holds the privilege key `sales:pipeline:read`, and offers Assign owner only with `sales:prospects:assign` (which follows the backend permission `SALES_CRM.PROSPECT.ASSIGN`). Every other action is offered only with its own key, listed below. The keys are inferred from the user's role today (see Known gaps). The backend rechecks everything.

### Who can use the newer actions

| Action | Who the backend allows | Privilege key (backend permission) | Where the page offers it |
| --- | --- | --- | --- |
| Assign owner | Super Admin, Sales Head, Sales Manager | `sales:prospects:assign` (`SALES_CRM.PROSPECT.ASSIGN`) | Row menu, Status Active only. |
| Edit | Super Admin or Sales Head edit an accepted prospect in place. A Manager or Executive edits only their own pending submission. | `sales:prospects:update` (`SALES_CRM.PROSPECT.UPDATE`) | Row menu, for a user holding the key. |
| Archive | Super Admin, Sales Head | `sales:prospects:archive` (`SALES_CRM.PROSPECT.ARCHIVE`) | Row menu. The backend refuses it while the prospect has an open target. |
| Restore | Super Admin | `sales:prospects:restore` (`SALES_CRM.PROSPECT.RESTORE`) | Row menu of an archived prospect. |
| Archived and All statuses | Whoever may archive or restore | `sales:prospects:archive` or `sales:prospects:restore` | Status filter. |
| Pending status, Pending Review Summary tiles | Super Admin, Sales Head (the summary) | `sales:prospects:view-pending` (`SALES_CRM.PROSPECT.VIEW_PENDING`) | Status filter, and the tiles on the Pending Approval tab. |
| Assign Target | Super Admin, Sales Head, Sales Manager (an Executive is `403 / 2008`) | `sales:targets:assign` (`SALES_CRM.TARGET.ASSIGN`) | Tick boxes on backlog rows and the selection bar. Not in the Archived status. |
| Bulk Approve | Reviewers who may decide | `sales:approvals:decide` (`APPROVAL.DECIDE`) | Pending Approval tab, `REVIEW` context only (never an Executive's own submissions). |

## APIs used

| Step | API | Headers | Notes |
| --- | --- | --- | --- |
| Load the filter choices | `GET /api/v1/tenants/prospect-metadata` (3.5.4.1) | none | One read, no paging. Gives `bankTypes`, `coreBankingSolutions`, `states`, `leadSources`, `leadRatings` (HOT, WARM, COLD) and `tierScheme.ranges`. It also gives `targetPriorities` (`[{ code, label }]`, highest first: HIGH, MEDIUM, LOW; fill the Assign Target priority dropdown from it, hardcode nothing), the eleven `prospectStages` (each with its `prospectStatus`) and `prospectStatuses`. The same read feeds the New Prospect form. |
| Load the KPI cards | `GET /api/v1/sales/prospects/summary` (3.5.11.3) | none | No query parameter at all. Ignores the table's filters. |
| Load the backlog | `GET /api/v1/sales/prospects` (3.5.11.2) | none | Every page, `limit` 100. Filters below. Read again whenever a filter changes. |
| Count the pending tab | `GET /api/v1/approvals?context=&status=PENDING` (3.5.12.1) | none | Every page, `limit` 100. Its row count is the number on the tab label. |
| View a prospect | `GET /api/v1/sales/prospects/{prospectId}` (3.5.11.4) | reads `ETag` | Five sections, notes and ownership history (at most 100 each). Each `ownershipHistory` entry carries `fromOwner` (null for the first assignment), `toOwner` and `actor` as people labels (`userId`, `displayName`, `employeeCode`, `positionCode`), so the dialog can show who moved the prospect from whom to whom. The `ETag` (`tp1.`) is the `If-Match` of Withdraw, Resubmit, Assign owner, Edit, Archive and Restore. |
| Owner choices | `GET /api/v1/sales/prospects/eligible-owners` (3.5.11.5) | none | Every page. Read only when the form or dialog that needs it is open and the user may assign owners. Value to send is `userId`. |
| Create a prospect | `POST /api/v1/sales/prospects` (3.5.11.1) | `Idempotency-Key` | Saves the five steps at the final step. See below. |
| Assign or change an owner | `POST /api/v1/sales/prospects/{prospectId}/assign-owner` (3.5.11.10) | `If-Match`, `Idempotency-Key` | Body `{ ownerUserId }`. |
| Withdraw a submission | `POST /api/v1/sales/prospects/{prospectId}/withdraw` (3.5.11.6) | `If-Match`, `Idempotency-Key` | Body `{}` or `{ reasonNote }`. The maker only. |
| Read a review request | `GET /api/v1/approvals/{approvalRequestId}` (3.5.12.2) | none | Gives `data.approvalVersion`, the token a decision must send. There is no `ETag` header here. |
| Approve | `POST /api/v1/approvals/{approvalRequestId}/approve` (3.5.12.3) | `X-Approval-Version`, `Idempotency-Key` | Body `{}` or `{ reviewNote }`. |
| Reject | `POST /api/v1/approvals/{approvalRequestId}/reject` (3.5.12.4) | `X-Approval-Version`, `Idempotency-Key` | Body `{ reasonCode, reviewNote }`. |

The page opens with four reads together: the metadata, the KPI cards, the backlog and the pending count. A new `Idempotency-Key` (for example `crypto.randomUUID()`) goes with every command. Approvals do **not** use `If-Match`: they use `X-Approval-Version`, which is the request's `approvalVersion`, sent as is. Sales CRM prospects use `If-Match` with the `ETag`. Bulk Approve uses neither header: each item carries its own `approvalVersion` in the body. Assign Target sends no `If-Match` either, because the batch changes no version the caller read. The dialogs make their own reads when they open (period and assignee choices, prospect details for Edit, Archive and Restore), and the Pending Approval tab reads its own summary; they are in the sequences below.

### APIs used: targets, edit, archive, bulk approve and the review summary

These calls were added by the Sales Pipeline phase 1 and My Page releases. The table above still applies to everything else.

| Step | API | Headers | Notes |
| --- | --- | --- | --- |
| Load the period choices | `GET /api/v1/sales/targets/periods?type=` (3.5.11.12) | none | `type` is `MONTHLY`, `QUARTERLY`, `BI_ANNUAL` or `ANNUAL`. Returns the periods of that type on the April to March financial year that have not ended (current and next year, earliest first) and `today` in India time. Read when the Assign Target dialog opens and again whenever the type changes. |
| Load the assignee choices | `GET /api/v1/sales/targets/eligible-assignees` (3.5.11.14) | none | Every page. Read when the Assign Target dialog opens. Value to send is `userId`, label is `displayName` with `employeeCode`. Sales Managers are listed first, then Sales Executives. The page does not send the optional `prospectIds` (see Known gaps). |
| Assign Target | `POST /api/v1/sales/targets` (3.5.11.13) | `Idempotency-Key` | Body `{ name, periodType, periodLabel, priority, assigneeUserId, prospectIds }`: name 1 to 150 characters, `priority` HIGH, MEDIUM or LOW (from `targetPriorities` of the metadata read), 1 to 100 distinct backlog prospects, all or nothing. A Lost or Rejected prospect in the batch can be given a new target only by a Super Admin or Sales Head (a Sales Manager gets `403 / 4133` for the whole batch); the new target restarts it at New. Answers `201` with `batchId`, `dueDate` and one `{ prospectId, targetId, tenantCode }` per prospect. No `If-Match`. |
| Edit a prospect | `PATCH /api/v1/sales/prospects/{prospectId}` (3.5.11.11) | `If-Match`, `Idempotency-Key` | The five sections of New Prospect, filled from `GET /sales/prospects/{prospectId}` (which also gives the `ETag`). The registration number and bank type are sent unchanged and the owner is not in the body. Answers `200` with `admissionState` `ACCEPTED` (saved in place) or `PENDING_REVIEW` (a pending submission, re-sent for review with a new `submissionRevision` and `approvalRequestId`). |
| Archive a prospect | `POST /api/v1/sales/prospects/{prospectId}/archive` (3.5.11.8) | `If-Match`, `Idempotency-Key` | Body `{ reasonNote }`, 1 to 500 characters. Answers `200` with `archiveStatus` `ARCHIVED`. |
| Restore a prospect | `POST /api/v1/sales/prospects/{prospectId}/restore` (3.5.11.9) | `If-Match`, `Idempotency-Key` | Body `{}` or `{ reasonNote }`. Answers `200` with `archiveStatus` `ACTIVE`. Super Admin only. |
| Bulk approve | `POST /api/v1/approvals/bulk-approve` (3.5.12.6) | `Idempotency-Key` | Body `{ items, reviewNote }`: 1 to 50 distinct requests, each as `{ approvalRequestId, approvalVersion }` with the version the list showed, and one optional note for all. No `X-Approval-Version`. Answers `200` with `approved` and `skipped` lists. |
| Load the review summary | `GET /api/v1/approvals/summary` (3.5.12.7) | none | No query parameter. Read only on the Pending Approval tab, and only for a user holding `sales:prospects:view-pending` (Super Admin, Sales Head); anyone else is refused `403`. Returns `waiting`, `fromManagers`, `fromExecutives`, `hotLeads` and `evaluatedAt`, counting every pending request in the organisation. |
| Resubmit a rejected or withdrawn submission | `POST /api/v1/sales/prospects/{prospectId}/resubmit` (3.5.11.7) | `If-Match`, `Idempotency-Key` | The maker only, still eligible (`409 / 4103` otherwise). Same body as Create, with the corrections; the registration number and bank type must be unchanged (`400 / 0001` otherwise); the owner may only be the maker. Answers `200` with `prospectId`, `tenantId`, `tenantCode`, `admissionState`, `approvalRequestId` and `submissionRevision`: always a new pending review. No screen yet. |
| Reassign a stuck review to its current reviewer | `POST /api/v1/approvals/{approvalRequestId}/reassign` (3.5.12.5) | `X-Approval-Version`, `Idempotency-Key` | Super Admin only (the actual platform Super Admin with `APPROVAL.DECIDE`). Body `{ reasonCode }`, `HIERARCHY_CHANGED` or `APPROVER_INELIGIBLE`; the client names no recipient, the backend picks the current reviewer. Answers `200` with `approvalRequestId`, `routingRevision`, `status`, `approver` and a new `approvalVersion`. The same reviewer as today is a no-op. No screen yet. |

### Backlog filters (query parameters of `GET /sales/prospects`)

| Control | Parameter | Rules |
| --- | --- | --- |
| Search box | `search` | Sent 300 ms after the last keystroke, trimmed, 1 to 100 characters. Literal, case-insensitive text within the bank name or the tenant code. Leave it out when empty. |
| State | `stateId` | UUID from `states`. Leave it out for All India. There is no `ALL` value. |
| Bank type | `bankTypeId` | UUID from `bankTypes`. Leave it out for all types. |
| Tier | `tierCode` | The `code` of a `tierScheme.ranges` entry (for example `TIER_3`). Leave it out for all tiers. |
| Lead rating | `leadRating` | `HOT`, `WARM` or `COLD`. Leave it out for all. |
| Branch band | `branchBand` | `UP_TO_10`, `FROM_11_TO_20` or `FROM_21`. Leave it out for all bands. |
| All / Backlog only | `backlog` | Send `backlog=true` for Backlog only: accepted, unarchived prospects with no open target. For All, leave it out; `backlog=false` is never sent. Query parameters are strings. |
| Status (Active, Pending, Archived, All) | `archiveStatus` | `ACTIVE` (default, always sent), `PENDING`, `ARCHIVED` or `ALL`. Pending is offered only to a user holding `sales:prospects:view-pending`; Archived and All only to a user holding `sales:prospects:archive` or `sales:prospects:restore`. Not an approval status. |
| (none) | `page`, `limit` | The frontend sends them itself: `limit` 100, `page` from 1 until it has the reported `meta.total` (at most 50 pages). |

Never send a blank value, an unknown parameter or a repeated one: that is `400 / 0001`. `sortBy` and `sortDirection` exist but are not sent; the default order is newest first (`createdAt` descending). An unknown `stateId` or `bankTypeId` returns an empty page, not an error. Changing any filter also clears the rows the user had ticked.

### Pending Approval tab filters (query parameters of `GET /approvals`)

| Control | Parameter | Rules |
| --- | --- | --- |
| (always) | `context`, `status` | `context` is `REVIEW` or `SUBMITTED` by role (see above), `status` is `PENDING`. |
| Search box | `search` | Sent 300 ms after the last keystroke, trimmed. Literal text within the bank name, city or state name. Leave it out when empty. |
| Lead rating | `leadRating` | `HOT`, `WARM` or `COLD`. Leave it out for all. |

A blank value is never sent. The Pending Review Summary tiles and the tab label count ignore these two filters.

### Response fields the page uses

| Where | Field | Shown as |
| --- | --- | --- |
| KPI "Total" | `totalProspects` | The backlog: accepted, unarchived prospects of banks that are still prospects and hold no open target, plus the prospects pending approval. Organisation-wide and the same for every role (PO ruling Q1, 2026-11-02; it is also the Dashboard's "In the backlog", 2.8.31). It is not the size of the caller's own list. |
| KPI "Total branches" | `totalBranches` | Sum of branches over the accepted prospects in the caller's own cohort (the prospects the caller can see). |
| KPI "Hot leads" | `hotLeads` | Count of HOT prospects within the same backlog (organisation-wide). Hot, warm and cold add up to the total. |
| KPI "Pending approval" | `pendingApproval` | The pending-review subset of the total, organisation-wide and the same for every role, a Sales Executive included. The card is highlighted when it is above 0. |
| Table row | `tenantCode`, `bankName`, `bankType.name`, `location`, `tier.name`, `branchCount`, `currentOwner.displayName`, `salesStage` | Bank/Tenant ID with the bank name, type, location, tier, branches, owner (or none), stage (for example `NEW`) and, since IB-51, `prospectStatus` (derived from the stage; show it in the status column instead of deriving it). |
| Pending row | the approvals list item, including `approver.displayName` | The bank, who submitted it, who must review it, and when. Rows carry no contact or note. |

The backlog row also carries `target`: `null` while the prospect has no open target, otherwise the open target's `name`, `periodType`, `periodLabel`, `dueDate`, `priority` and `assigneeUserId`. The row shows the period and whether it is overdue or outstanding. A prospect with an open target is not in the backlog proper (`backlog=true`). `nextFollowUpAt` is always `null` in this release. The cards do not follow the filters. The Pending approval card counts every pending request in the organisation, while the tab label counts the requests in the caller's own context (REVIEW or SUBMITTED), so the two can differ.

The Pending Approval tab also shows four Pending Review Summary tiles from `GET /approvals/summary`: `waiting`, `fromManagers`, `fromExecutives` and `hotLeads`. They count every pending request in the organisation, not only the viewer's, and are shown only to a user holding `sales:prospects:view-pending`; for anyone else the call is not made.

## Sequence: open the page, search and open a prospect

```mermaid
sequenceDiagram
  autonumber
  actor U as Sales user
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open Sales Pipeline
  par Metadata, KPI cards, backlog and pending count
    FE->>API: GET /tenants/prospect-metadata
    API-->>FE: 200 bank types, states, tiers, ratings ...
  and
    FE->>API: GET /sales/prospects/summary
    API-->>FE: 200 totalProspects, totalBranches, hotLeads, pendingApproval
  and
    loop every page (limit 100)
      FE->>API: GET /sales/prospects?archiveStatus=ACTIVE&page=n&limit=100
      API-->>FE: 200 prospects, meta.total
    end
  and
    FE->>API: GET /approvals?context=REVIEW or SUBMITTED&status=PENDING (all pages)
    API-->>FE: 200 requests
  end
  FE->>U: KPI cards, backlog and the pending count on the tab
  alt Metadata or summary fails
    API-->>FE: 403 / 2008, 429, 503 ...
    FE->>U: One error line in place of the page content
  end
  U->>FE: Type in search, or change State, Bank type, Tier, Rating, Branch band, Backlog only or Status
  FE->>FE: Wait 300 ms after the last keystroke (search only), clear any ticked rows
  loop every page (limit 100)
    FE->>API: GET /sales/prospects?search=&stateId=&bankTypeId=&tierCode=&leadRating=&branchBand=&backlog=&archiveStatus=&page=n&limit=100
    API-->>FE: 200 matching prospects
  end
  FE->>U: Rows replaced (old rows stay until the new ones arrive). KPI cards unchanged.
  U->>FE: View a row
  FE->>API: GET /sales/prospects/{prospectId}
  API-->>FE: 200 full prospect, ETag
  FE->>U: Read-only details
```

## Sequence: create a prospect

The New Prospect form has five steps (Basic Info, Address, Organisation, Primary Contact, Sales Info) and saves once, at the last step. Every choice comes from the metadata read. The bank tier is shown read-only, worked out on the page from `branchCount` and `tierScheme.ranges`; the backend derives and pins the real tier itself.

```mermaid
sequenceDiagram
  autonumber
  actor U as Sales user
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open New Prospect
  opt The user may name an owner (Super Admin, Head or Manager with the assign capability)
    FE->>API: GET /sales/prospects/eligible-owners (all pages)
    API-->>FE: 200 owner choices
  end
  U->>FE: Fill the five steps, then Save
  FE->>FE: Keep ONE Idempotency-Key for this submission
  FE->>API: POST /sales/prospects {bank, address, organisation, primaryContact, sales}
  alt 201, a senior creates
    API-->>FE: admissionState ACCEPTED, tenantCode, owner or none
    FE->>U: Prospect is in the backlog
  else 201, a Sales Executive submits
    API-->>FE: admissionState PENDING_REVIEW, approvalRequestId, owner none
    FE->>U: Submitted for review
  else 409 / 4102
    API-->>FE: Registration number already used by another bank
  else 409 / 4110
    API-->>FE: Nobody is eligible to review it. Nothing was kept.
  else 403 / 2009
    API-->>FE: Recent MFA required
    FE->>API: POST /identity/step-up/mfa/challenge, then POST /identity/step-up/mfa/verify (2.8.28)
    FE->>API: Repeat POST /sales/prospects with the same key and body
  end
  FE->>API: Refresh every Sales read (KPI cards, backlog, pending count)
```

Who creates decides the outcome, and the backend applies it: a Super Admin, Sales Head or Sales Manager creates the prospect directly (`ACCEPTED`, in the backlog at once) and may name an eligible owner or leave it unassigned; a Sales Executive's prospect is submitted for review (`PENDING_REVIEW`) with them as its proposed owner, and an approval request is opened in the same transaction. If the save fails, keep the same `Idempotency-Key` and resend the same body: the server returns the original result instead of creating a second bank. A changed body needs a new key. The form keeps one key per submission for this reason.

| Body section | Fields |
| --- | --- |
| `bank` | `name`, `bankTypeId`, `registrationNumber`, `headOfficeLocation`, `website` (optional) |
| `address` | `streetAddress`, `stateId`, `city`, `district`, `pinCode` |
| `organisation` | `branchCount`, `employeeCount` (optional), `coreBankingSolutionId`, `existingMisSolution` (optional) |
| `primaryContact` | `name`, `designation` (optional), `email`, `countryCode`, `mobileNumber` |
| `sales` | `leadSourceId`, `leadRating`, `notes` (optional), `proposedOwnerUserId` (optional; only a caller who may assign sends it) |

## Sequence: assign an owner, decide a request, withdraw a submission

```mermaid
sequenceDiagram
  autonumber
  actor U as Sales user
  participant FE as Frontend
  participant API as Backend API

  rect rgb(240,240,240)
  Note over U,API: Assign or change an owner (backlog row, ACTIVE view only)
  U->>FE: Choose Assign owner on a row
  FE->>API: GET /sales/prospects/{prospectId} and GET /sales/prospects/eligible-owners
  API-->>FE: prospect with ETag, owner choices
  U->>FE: Pick the Sales Executive, Save
  FE->>API: POST /sales/prospects/{prospectId}/assign-owner {ownerUserId} (If-Match, Idempotency-Key)
  alt 200
    API-->>FE: currentOwner, previousOwnerUserId
  else 412 / 4105 or 409 / 4103
    API-->>FE: The prospect changed or is no longer open to this
    FE->>U: Refresh and review notice, user decides again
  else 422 / 4106
    API-->>FE: That owner is not eligible now
  end
  end

  rect rgb(240,240,240)
  Note over U,API: Approve or reject (Pending Approval tab, REVIEW context)
  U->>FE: Choose Approve or Reject on a row
  FE->>API: GET /approvals/{approvalRequestId}
  API-->>FE: request in full, data.approvalVersion
  U->>FE: Confirm (Reject also needs a reason and a note)
  FE->>API: POST /approvals/{approvalRequestId}/approve or /reject (X-Approval-Version, Idempotency-Key)
  alt 200
    API-->>FE: APPROVED or REJECTED, new approvalVersion
  else 412 / 5011 or 409 / 5002 or 409 / 5012
    API-->>FE: Changed, already decided, or routing changed
    FE->>U: Refresh and review notice
  else 403 / 5003
    API-->>FE: A maker may not review their own request
  end
  end

  rect rgb(240,240,240)
  Note over U,API: Withdraw (Pending Approval tab, SUBMITTED context, the maker)
  U->>FE: Choose Withdraw on a row
  FE->>API: GET /sales/prospects/{prospectId}
  API-->>FE: prospect with ETag
  U->>FE: Confirm, with an optional note
  FE->>API: POST /sales/prospects/{prospectId}/withdraw (If-Match, Idempotency-Key)
  API-->>FE: admissionState WITHDRAWN
  end
  FE->>API: Refresh every Sales read after any of these succeed
```

The version is read just before the command, when the dialog opens, and sent back unchanged. A dialog never resends on its own. If a command is refused as changed (`412` or `409`), the dialog shows a refresh notice; the user reloads the latest version, looks at it, and decides again. The reject reason codes are `INVALID_DETAILS`, `DUPLICATE_BANK`, `OUTSIDE_BUSINESS_SCOPE` and `OTHER`; the review note is required, 1 to 500 characters after trimming, for every reason. On an approval, the proposed owner is activated in the same transaction (an owner who is no longer eligible is `422 / 4106` and nothing changes).

## Sequence: assign targets to backlog prospects

The user ticks backlog rows and opens the Assign Target dialog. One call gives every ticked prospect its own target for one assignee, all or nothing.

```mermaid
sequenceDiagram
  autonumber
  actor U as Sales user
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Tick backlog rows, choose Assign Target
  par Dialog choices
    FE->>API: GET /sales/targets/periods?type=QUARTERLY
    API-->>FE: 200 open periods, today
  and
    FE->>API: GET /sales/targets/eligible-assignees (all pages)
    API-->>FE: 200 Sales Managers and Executives
  end
  U->>FE: Fill name, assignee, period type, period and priority, then Confirm and Assign
  FE->>API: POST /sales/targets {name, periodType, periodLabel, priority, assigneeUserId, prospectIds} (Idempotency-Key)
  alt 201
    API-->>FE: batchId, dueDate, one target per prospect
    FE->>U: Confirmation, ticks cleared
    FE->>API: Refresh every Sales read
  else 403 / 4133, 404 / 4101, 409 / 4103, 409 / 4111, 409 / 4123 or 422 / 4106
    API-->>FE: Nothing assigned, the whole batch rolled back
    FE->>U: Server message in the dialog
  else 403 / 2009
    API-->>FE: Recent MFA required
    FE->>API: POST /identity/step-up/mfa/challenge, then POST /identity/step-up/mfa/verify (2.8.28)
    FE->>API: Repeat POST /sales/targets with the same key and body
  end
```

Only an accepted, unarchived prospect with no open target can be ticked, and only by a user holding `sales:targets:assign`. The tick boxes are hidden in the Archived status, and any filter change clears the ticks. The dialog opens with Quarterly and Medium selected. Changing the period type reads that type's periods again and keeps the chosen period only if it is still offered, otherwise it takes the earliest. When every ticked prospect has the same owner and that owner is among the choices, they are chosen as the assignee to start with. Confirm & Assign stays disabled while the assignee list is empty or still loading, and when more than 100 prospects are ticked.

## Sequence: edit, archive and restore a prospect

```mermaid
sequenceDiagram
  autonumber
  actor U as Sales user
  participant FE as Frontend
  participant API as Backend API

  rect rgb(240,240,240)
  Note over U,API: Edit (row menu)
  U->>FE: Choose Edit on a row
  FE->>API: GET /sales/prospects/{prospectId} and GET /tenants/prospect-metadata
  API-->>FE: prospect with ETag, catalogue choices
  U->>FE: Change the five sections, Save
  FE->>API: PATCH /sales/prospects/{prospectId} (If-Match, Idempotency-Key)
  alt 200 ACCEPTED
    API-->>FE: Saved in place
  else 200 PENDING_REVIEW
    API-->>FE: New revision, new review request
    FE->>U: Sent for review again
  else 412 / 4105
    API-->>FE: Changed by someone else
    FE->>U: Refresh notice, the dialog reloads the latest values
  else 409 / 4112
    API-->>FE: Rating is locked while a target is open
    FE->>U: Server message in the dialog
  end
  end

  rect rgb(240,240,240)
  Note over U,API: Archive or Restore (row menu)
  U->>FE: Choose Archive (reason needed) or Restore (note optional)
  FE->>API: GET /sales/prospects/{prospectId}
  API-->>FE: prospect with ETag
  U->>FE: Confirm
  FE->>API: POST /sales/prospects/{prospectId}/archive or /restore (If-Match, Idempotency-Key)
  alt 200
    API-->>FE: archiveStatus
  else 412 / 4105 or 409 / 4103
    API-->>FE: Changed, or not allowed in this state (for example an open target)
    FE->>U: Refresh notice or the server message
  end
  end
  FE->>API: Refresh every Sales read after any of these succeed
```

The version is the `ETag` of the prospect-details read made when the dialog opens, and it is sent back unchanged. A refused version (`412 / 4105`) shows the stale-version notice; Refresh reloads the dialog with the latest values and the dialog never resends on its own. Edit also reads the metadata for its choices. Archive needs a reason of 1 to 500 characters. Restore takes an optional note that the backend validates and does not store.

## Sequence: bulk approve pending requests

```mermaid
sequenceDiagram
  autonumber
  actor U as Reviewer
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Tick up to 50 rows on Pending Approval (REVIEW context), choose Bulk Approve
  U->>FE: Optional review note, Confirm
  FE->>API: POST /approvals/bulk-approve {items, reviewNote} (Idempotency-Key)
  API-->>FE: 200 {approved, skipped}
  alt Nothing skipped
    FE->>U: Confirmation, the dialog closes
  else Some skipped
    FE->>U: List each skipped request with its reason before closing
  end
  FE->>API: Refresh every Sales read
```

The page sends each request's `approvalVersion` from the list it already holds, so it reads nothing per request. The call is not all or nothing: each request is decided on its own and the answer is `200` whatever the outcomes.

## Response handling

| Response | Meaning and frontend action |
| --- | --- |
| `200` / `201` | Show a confirmation message, then refresh every Sales read so the cards, backlog and pending tab show what the server holds. |
| `400 / 0001` | Frontend bug or invalid field: a blank, unknown or repeated query parameter, a body that fails validation, or a query on the summary route. `data` lists the field messages. |
| `401 / 1020` | Refresh once and retry (2.8.4); handled for every call by the shared HTTP client. |
| `403 / 2008` | Not permitted. For example, an Executive trying to assign an owner, someone other than the maker withdrawing, or a non-reviewer deciding. Show the message; do not retry. |
| `403 / 2009` | Fresh MFA needed (step-up). Create, Resubmit, Edit by a Manager or Executive, Assign owner, Eligible owners, Withdraw, Archive, Restore, Assign Target, Approve, Reject, Bulk Approve and Reassign Reviewer all need a recent MFA (the same `2009` comes from these routes only; Edit by a Super Admin or Sales Head and every read need none). Nothing was changed. Do not sign the user out: call `POST /api/v1/identity/step-up/mfa/challenge` (no body, emails a code), then `POST /api/v1/identity/step-up/mfa/verify` with `{ challengeId, code }`, and on `200` repeat the action (same body, same `Idempotency-Key`). The access token stays the same. See 2.8.28. |
| `403 / 5003` | The deciding user is the request's own maker. |
| `404 / 4101` | The prospect does not exist or is outside the caller's authority (one fixed answer). The details dialog shows its load error. |
| `404 / 5001` | The request does not exist or is not the caller's to read. |
| `409 / 4102` | Create: the registration number is already used by another bank (unique across states). Ask for a different number. |
| `409 / 4103` | The prospect's state does not allow this (for example, it is archived or already decided). Refresh and review. |
| `409 / 4124` | Assign owner on a prospect that holds an open target: "This prospect has an open target; use Reassign Target". Nothing happened. Offer Reassign Target (3.5.11.21) instead, which moves the target and the owner together. |
| `409 / 4109`, `409 / 5015` | The same `Idempotency-Key` was used with a different body. Use a new key for a changed body. |
| `409 / 4110` | Create or resubmit by an Executive: nobody is eligible to review it. Nothing is kept. Ask a Super Admin to fix the reporting line. |
| `409 / 5002` | The request was already decided or cancelled. Refresh; the row is gone from the pending list. |
| `409 / 5012` | Routing changed; the request now belongs to someone else, until a Super Admin reassigns it. Refresh. |
| `412 / 4105`, `412 / 5011` | The prospect or request changed after the dialog loaded it. Nothing happened. Show the refresh notice, reload, and let the user decide again. |
| `422 / 4106` | The named owner is not eligible now (Create, Assign owner or Approve). Reload the owner choices and pick another. |
| `428 / 4104` | Frontend bug: a required `If-Match` or `Idempotency-Key` was not sent. |
| `429 / 4108`, `429 / 5014` | Rate limited. Wait `Retry-After` seconds, then try again. |
| `503 / 2020`, `503 / 4107`, `503 / 5013` | Authorization, Sales CRM or Approvals is temporarily unavailable. Retry with backoff; do not log the user out. The backend never answers a figure it could not read (never zeros). |

### Responses of the newer commands

| Response | Meaning and frontend action |
| --- | --- |
| `403 / 2009` (newer commands) | Assign Target, Archive, Restore and Bulk Approve need a recent MFA, and so does Edit by a Manager or Executive on their own submission (a Super Admin or Sales Head editing needs none). Recover with the Step-Up MFA APIs (2.8.28) as in the row above, then repeat the action. The period and assignee reads need none. |
| `400 / 0001` (Assign Target) | More than 100 or duplicate prospects, a period that is not offered or has ended, or a body that fails validation. The dialog caps the list at 100 and offers only listed periods, so this is a frontend bug, or a period that ended while the dialog was open: reload the periods. |
| `404 / 4101` (Assign Target, Edit, Archive, Restore) | A prospect does not exist or is outside the caller's reach. Nothing happened; the dialog shows the message. |
| `409 / 4103` (newer commands) | Assign Target: a prospect is not accepted, is archived, or is already a client. Edit: a Super Admin or Sales Head cannot edit a pending submission (approve or reject it) or an archived prospect (restore it first). Archive: the prospect is pending, already archived or holds an open target. Nothing happened; refresh and review. |
| `409 / 4110` (Edit) | A Manager or Executive edited their pending submission and nobody is eligible to review the new revision. Everything rolls back. |
| `409 / 4111` (Assign Target) | A prospect already has an open target. The whole batch is refused. Refresh the backlog and untick it. |
| `409 / 4112` (Edit) | The lead rating cannot change while the prospect has an open target. Nothing was saved; the dialog shows the message. |
| `409 / 4123` (Assign Target) | A Sales Manager gave a prospect created by a Sales Executive who still owns it to anyone but that Executive (a Sales Head or Super Admin is not bound by this rule, IB-41). Nothing is assigned. Choose that Executive, or untick the prospect. |
| `403 / 4133` (Assign Target) | A Sales Manager tried to restart a Lost or Rejected prospect: only a Super Admin or Sales Head may. The whole batch is refused and nothing changes. Show the message; hide or disable the tick for a Lost or Rejected prospect when the user is a Sales Manager, or ask a Sales Head or Super Admin. |
| `412 / 4105` (Edit, Archive, Restore) | The prospect changed after the dialog loaded it. Nothing happened. Show the stale-version notice; Refresh reloads the dialog. |
| `422 / 4106` (Assign Target) | The assignee is not eligible now. Reload the assignee choices and choose another. |
| `422 / 4012`, `503 / 4016` (Edit) | A catalogue choice is not eligible, or Tenant Management is temporarily unavailable. Show the message; retry later for `4016`. |
| `200` with skipped items (Bulk Approve) | Not an error. Each skipped item carries an `appCode` and message: `5001`, `5002`, `5003`, `5011`, `5012`, `5015`, `4106`, `2009` when the sign-in window ends mid-batch, and `5016` for a target-reassignment request, which is decided one at a time. The dialog lists them before closing. Refresh and review `5011` and `5012` items one by one. |
| `403 / 2008`, `428 / 5010`, `429 / 5014`, `503 / 5013` (Bulk Approve) | The whole call is refused: the caller may not decide, the `Idempotency-Key` was missing (frontend bug), rate limited (wait `Retry-After`), or Approvals is unavailable (retry with backoff). |

When the dialogs' own reads fail: a failed assignee read shows its error in the Assign Target dialog and leaves Confirm & Assign disabled, as an empty list does (the dialog then says no Sales Manager or Executive in the user's scope can take a target); a failed period read shows its error and leaves the period list empty.

What the page does today when a read fails: a failed **metadata** or **summary** read replaces the whole page content with one error line; a failed **backlog** read shows an error line in the table; a failed pending-count read leaves the tab label at 0. In every case the error does not say which code it was. A failed command shows the server's message in the dialog.

## Rules to know

- **The backlog is a cohort, not a team.** What a user sees in the list depends on who they are (table above). The cards ignore the filters: Total, Hot leads and Pending approval are organisation-wide for every role, while Total branches covers the caller's own accepted cohort. The list's own total (`meta.total`) is not the Total card.

- **One owner at a time.** A prospect has one current owner. Naming the current owner again is a no-op (`200`, nothing written). Moving an already-owned prospect is a transfer: a Super Admin may transfer any prospect; a Sales Head or Manager only between owners both in their current downline. A prospect that holds an open target cannot be moved this way, not even by naming the current owner: the call answers `409 / 4124` and Reassign Target (3.5.11.21, see 2.8.24) is the way to move the target and its owner together (PO ruling 2026-11-01; built, local validation only). A prospect with no open target (backlog, Live, Lost, Rejected, a closed or completed target) stays assignable as described here.

- **Submitting is not owning.** A Sales Executive's new prospect has no owner and is not in anyone's backlog until it is approved; on approval the proposed owner (the Executive) becomes the owner and the prospect joins the backlog as `BACKLOG`.

- **Rejected and withdrawn submissions are kept.** The bank, its tenant code and its registration number stay, so a maker can resubmit later with corrections (3.5.11.7; the page has no Resubmit button yet).

- **Every command is safe to retry.** A retried command with the same `Idempotency-Key` and the same body returns the original result. The consumed `If-Match` or `X-Approval-Version` is not checked again on an exact replay.

- **Everything refreshes after a command.** Create, Assign owner, Assign Target, Edit, Archive, Restore, Approve, Reject, Withdraw and Bulk Approve all invalidate every Sales query, so the cards, the backlog, the review summary and the pending count are read again.

- **No caching.** Every response is `Cache-Control: no-store`.

- **Assigning a target moves the owner.** The assignee becomes the owner of every prospect in the batch in the same transaction. The prospects leave the backlog proper because they now hold an open target, and one that came back from Lost or Rejected restarts at stage NEW. The due date is the end of the period and is never sent. While the target is open the prospect cannot be archived or have its lead rating changed, and Assign owner is refused with `409 / 4124` (use Reassign Target).

- **Assign Target is all or nothing.** One refused prospect (already targeted, archived, not accepted, or bound to its Executive creator) rolls the whole batch back and the dialog shows the server's message. The dialog takes 1 to 100 prospects; more is an error before anything is sent.

- **Edit works against the version the dialog showed.** The whole five-section form is sent with the `ETag`. The registration number and bank type are shown read-only because they cannot change, and the owner is not editable here (use Assign owner). A Super Admin or Sales Head edits an accepted prospect in place. A Manager or Executive editing their own pending submission replaces the earlier request and opens a new review request at the next revision, and the page reports that it was sent for review again.

- **Archive keeps the prospect.** It needs a reason of 1 to 500 characters, leaves the owner, target dates and registration number as they are, and moves the prospect to the Archived status. Restore (Super Admin only) takes an optional note that is checked and never stored.

- **Bulk Approve is not all or nothing.** Each request is decided on its own, the call answers `200` whatever the outcome, and the dialog lists the skipped requests with their reason before it closes. Only prospect-creation requests are approved in bulk; a target-reassignment request is skipped with `5016`. Up to 50 ticked requests, with one optional note (up to 500 characters) for all.

## Sequence: resubmit a rejected or withdrawn submission, and reassign a stuck review (no screen yet)

Both APIs are built and tested on the backend, but the page has no button for them. A maker's rejected or withdrawn submission stays in the system (the bank, its tenant code and its registration number are kept). The maker and the Super Admin see it in the backlog read (`GET /sales/prospects`) with `admissionState` `REJECTED` or `WITHDRAWN`; other users do not. The prospect read gives the `ETag` that Resubmit needs. The matching approval request is in `GET /approvals?context=SUBMITTED` with `status=REJECTED` or `status=CANCELLED` (withdrawn).

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  rect rgb(240,240,240)
  Note over U,API: Resubmit (the maker, a Sales Executive)
  U->>FE: Choose Resubmit on a rejected or withdrawn submission
  FE->>API: GET /sales/prospects/{prospectId}
  API-->>FE: prospect with ETag
  U->>FE: Correct the five sections (registration number and bank type stay as they are), Save
  FE->>API: POST /sales/prospects/{prospectId}/resubmit {five sections} (If-Match, Idempotency-Key)
  alt 200
    API-->>FE: PENDING_REVIEW, approvalRequestId, submissionRevision
    FE->>U: Sent for review again
  else 403 / 2009
    FE->>API: step-up challenge and verify (2.8.28), then repeat
  else 409 / 4110
    API-->>FE: Nobody is eligible to review it. Nothing was kept.
  else 409 / 4103 or 412 / 4105
    API-->>FE: Not rejected or withdrawn any more, or changed since it was read
    FE->>U: Refresh and review notice
  end
  end

  rect rgb(240,240,240)
  Note over U,API: Reassign a stuck review (Super Admin)
  U->>FE: Choose Reassign reviewer on a pending request
  FE->>API: GET /approvals/{approvalRequestId}
  API-->>FE: request in full, data.approvalVersion
  U->>FE: Pick the reason, Confirm
  FE->>API: POST /approvals/{approvalRequestId}/reassign {reasonCode} (X-Approval-Version, Idempotency-Key)
  alt 200
    API-->>FE: approver, routingRevision, new approvalVersion
    FE->>U: Request now belongs to the current reviewer
  else 403 / 2009
    FE->>API: step-up challenge and verify (2.8.28), then repeat
  else 409 / 4110
    API-->>FE: No eligible reviewer exists
  else 412 / 5011 or 409 / 5002
    API-->>FE: Changed, or already decided or cancelled
    FE->>U: Refresh and review notice
  end
  end
```

Resubmit always opens a new pending review, even if the maker has since become more senior, and the maker may propose only themselves as owner (`403 / 2008` otherwise). Reassign Reviewer is for the actual platform Super Admin only (`403 / 2008` for anyone else); it sends no recipient, because the backend picks the reviewer from the submitter's current reporting line. Other answers use the table above: `404 / 4101`, `404 / 5001`, `428 / 4104` or `428 / 5010` (a header was not sent), `429 / 4108` or `429 / 5014`, `503 / 4107` or `503 / 5013`.

## Known gaps

- **Not integrated yet: follow-ups, activities, reassign and payment.** Targets (Assign Target), Edit, Archive and Restore, Bulk Approve, the Pending Review Summary and the new backlog filters are integrated on the frontend branch `feat-AssignTarget` (not merged or deployed). The Next follow-up column still has no data (the API answers `nextFollowUpAt` as `null`); the target period and status come from the row's `target` summary. The Archived view shows data only once the backend exposes Archive and Restore on the line the frontend runs against.

- **Mock-only actions.** A row's follow-up, activity, reassign and payment actions exist only while the mock API is switched on (`VITE_ENABLE_MOCK_API`), where the page also reads a mock Tenant and Target model behind each row. Against the real backend a row offers View, plus Assign owner, Edit, Archive and Restore when the user holds the matching key and the prospect's state allows it. Do not integrate the mock-only actions until the backend routes exist. The mock API also serves Assign Target, Edit, Archive, Restore, Bulk Approve and the review summary with the same shapes and rules as the backend.

- **Resubmit and Reassign Reviewer have no screen.** Both are built on the backend (see the section above the gaps) but not used by the page, so a rejected or withdrawn submission cannot be corrected from the UI, and a request that is stuck on `409 / 5012` cannot be reassigned from it. The Super Admin's `OVERSIGHT` list is not shown either.

- **The access checks are inferred.** The backend decides by permission (`TENANT.READ`, `TENANT.CREATE`, `SALES_CRM.PROSPECT.ASSIGN`, `APPROVAL.READ`, `APPROVAL.DECIDE`); the page gates the route and the menu with privilege keys that `GET /authorization/me/capabilities` (2.8.3) maps by inferring the role from the permission codes held. The Executive-or-not choice of the pending tab uses the role name. A custom role is not recognised. The backend answer (`403 / 2008`) is the real check.

- **Generic errors.** The page shows the server's message for any failure and does not tell a refusal, a rate limit and an outage apart; there is no retry button on the table. Handling `429` (wait, then retry) and `503` (retry with backoff) as in the table above is the behaviour to build.

- **Every page is read.** The frontend loads the whole backlog and the whole pending list (100 at a time, at most 50 pages) and filters on the server, so a large backlog costs several requests per filter change. Server-side paging in the table is not built.

- **The assignee list ignores the selected prospects.** The page reads the eligible assignees without `prospectIds`, although the endpoint accepts them (3.5.11.14). For a Sales Manager, a prospect created by a Sales Executive who still owns it can only be given to that Executive, so a batch holding one and another assignee is refused at Confirm with `409 / 4123` and nothing is assigned; a Sales Head or Super Admin is not bound by this rule (IB-41). Sending the ticked ids would narrow a Manager's list up front.

- **A Sales Head cannot be chosen as the assignee.** A Super Admin may name a Sales Head (3.5.11.13), but the dialog lists only Sales Managers and Sales Executives.

- **Assign Target and Bulk Approve use a new Idempotency-Key on every click.** If the answer is lost and the user clicks again, the call is not replayed: Assign Target is refused with `409 / 4111` for the prospects that already got a target, and Bulk Approve skips the already approved requests (`5002`). The specifications (section 14 of 3.5.11.13 and 3.5.12.6) ask for one key per submission, as New Prospect does.
