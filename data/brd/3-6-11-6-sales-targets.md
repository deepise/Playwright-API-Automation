---
pageId: "137560072"
title: "3.6.11.6. Sales Targets"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-06T06:06:43.827Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137560072/3.6.11.6.+Sales+Targets"
parentId: "117866706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.11. Sales CRM Data Model"]
modules: ["sales-targets"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.11.6. Sales Targets

**Approved design — 2026-10-31 (PO decisions in docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01); implemented on local branch feat/my-page (2026-11-01, migration 20261031090000\_my\_page). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New error allocations require repository-wide collision checks before implementation. Module order: Tenant 4, Sales CRM 11, Approvals 12; preserve existing section numbering where offsets already exist.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D11, D13).** The prospect stage check now allows eleven stage codes: SUBSCRIBED is added between SUBSCRIPTION\_REQUESTED and LIVE (migration 20261206120000\_prospect\_stage\_subscribed, no data change). Confirm Payment sets the prospect stage SUBSCRIBED (not LIVE); the stage becomes LIVE when the bank's HR Admin first signs in, which appends a STAGE\_CHANGED event (SUBSCRIBED to LIVE, actor\_user\_id = the signing-in HR Admin) to the completed target. Sections 3.4 and 5 below are updated accordingly.

## 1\. Entity name, owner and purpose

`sales_targets` (changed), `sales_target_events` (new, append-only), `sales_target_reassignment_requests` (new) and the stage check of `sales_prospects` (changed) — 3.6.11.6. Sales Targets. Owner: Sales CRM. Storage: shared platform SQL schema, accessed only through the owning module's contracts. These changes ship in the append-only migration `20261031090000_my_page`; the baseline is untouched. Rules: PO decisions M1–M5, M8, M11, M12, M15, C1, C19 to C24 and ADR-0063. The organisation payment details are a separate entity: 3.6.11.7 Sales Organisation Details.

## 2\. Full schema

### 2.1 sales\_targets (existing columns, unchanged)

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| target\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Target aggregate |
| batch\_id | UNIQUEIDENTIFIER | NOT NULL | Assignment batch |
| prospect\_id | UNIQUEIDENTIFIER | NOT NULL FK sales\_prospects | The bank (prospect) being worked |
| name | NVARCHAR(150) | NOT NULL CHECK trimmed length > 0 | Target name |
| period\_type | VARCHAR(12) | NOT NULL CHECK MONTHLY/QUARTERLY/BI\_ANNUAL/ANNUAL | Period kind |
| period\_label | NVARCHAR(30) | NOT NULL | Display label |
| period\_start | DATE | NOT NULL | First day of the period |
| period\_end | DATE | NOT NULL CHECK period\_end >= period\_start | Last day; drives Overdue and At Risk |
| priority | VARCHAR(6) | NOT NULL CHECK HIGH/MEDIUM/LOW | Priority. Kept on reassignment unless the caller sends a different one; Reassign Target (3.5.11.21) may then change it in the same transaction (IB-42, D19). No other write changes it. |
| assignee\_user\_id | UNIQUEIDENTIFIER | NOT NULL FK users | Current assignee (changes on reassignment and transfer) |
| status | VARCHAR(10) | NOT NULL DEFAULT 'OPEN'; CHECK changed (see 2.2) | Stored target status |
| assigned\_by | UNIQUEIDENTIFIER | NOT NULL FK users | Who assigned the target |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Nullable Prisma declaration (provider limitation); server-generated | Row ETag `tg1.` input |

### 2.2 sales\_targets (changed and new columns)

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| status (changed check) | VARCHAR(10) | NOT NULL DEFAULT 'OPEN'; `CK_sales_targets_status` now OPEN \| CLOSED \| COMPLETED (was OPEN \| CLOSED) | OPEN, CLOSED (Lost or Rejected), COMPLETED (payment confirmed) |
| payment\_state | VARCHAR(10) | NOT NULL DEFAULT 'NOT\_SENT'; CHECK NOT\_SENT \| SENT \| CONFIRMED | Payment progress |
| payment\_sent\_at | DATETIME2(3) | NULL | First successful payment-details send (set once; resends do not move it) |
| payment\_confirmed\_at | DATETIME2(3) | NULL | When the Super Admin confirmed payment |
| payment\_confirmed\_by | UNIQUEIDENTIFIER | NULL; FK users NO ACTION (sales\_targets\_payment\_confirmed\_by\_fkey) | The confirming Super Admin |
| closed\_at | DATETIME2(3) | NULL | When the target closed (Lost or Rejected) |
| completed\_at | DATETIME2(3) | NULL | When the target completed (payment confirmed) |
| reassigned\_from\_user\_id | UNIQUEIDENTIFIER | NULL; FK users NO ACTION (sales\_targets\_reassigned\_from\_user\_id\_fkey) | Previous assignee after the latest reassignment |
| reassigned\_at | DATETIME2(3) | NULL | When the latest reassignment happened |

## 3\. Constraints, indexes and lifecycle

### 3.1 Constraints

- `CK_sales_targets_status`: status IN ('OPEN','CLOSED','COMPLETED'). The migration drops and re-adds it.

- `CK_sales_targets_payment_state`: payment\_state IN ('NOT\_SENT','SENT','CONFIRMED').

- `CK_sales_targets_status_shape` (new): OPEN has no closed\_at and no completed\_at and payment\_state NOT\_SENT or SENT; CLOSED has closed\_at, no completed\_at and payment\_state NOT\_SENT or SENT; COMPLETED has completed\_at, no closed\_at and payment\_state CONFIRMED.

- `CK_sales_targets_payment_shape` (new): NOT\_SENT has no payment\_sent\_at, payment\_confirmed\_at or payment\_confirmed\_by; SENT has payment\_sent\_at and neither confirmation field; CONFIRMED has payment\_sent\_at, payment\_confirmed\_at and payment\_confirmed\_by (the payment confirmation fields are all set or all null with the state).

- `CK_sales_targets_reassigned_shape` (new): reassigned\_from\_user\_id and reassigned\_at are both set or both null.

- Foreign keys (NO ACTION): `sales_targets_payment_confirmed_by_fkey` and `sales_targets_reassigned_from_user_id_fkey` to users.

- Unchanged: `CK_sales_targets_period_type`, `CK_sales_targets_priority`, `CK_sales_targets_period_dates`, `CK_sales_targets_name`.

### 3.2 Indexes

- Unchanged: filtered unique `UX_sales_targets_open_prospect (prospect_id) WHERE status = 'OPEN'` (one OPEN target per prospect, M3); `IX_sales_targets_assignee (assignee_user_id, status, period_end)`; `IX_sales_targets_prospect (prospect_id, created_at)`.

- New: `IX_sales_targets_period_end (status, period_end)`, for the period and overdue reads of My Page (ADR-0063). The derived display status is computed per read.

### 3.3 Row ETag `tg1.`

The target's row ETag is the token `tg1.` followed by an encoding of `row_version` (same pattern as the prospect token `tp1.`), built in `sales-target-version.ts`. It is sent in the `ETag` header of the target detail and required in `If-Match` on stage change, reassign and confirm payment. A missing `row_version` is an integrity failure before ETag issuance, never a concurrency bypass. A stale token is 412 / 4121; a missing precondition is 428 / 4104.

### 3.4 Status and payment state machines

**Stored target status (M3).**

| From | To | Trigger | Fields set |
| --- | --- | --- | --- |
| (new) | OPEN | Assign Target | — |
| OPEN | CLOSED | Stage update to LOST or REJECTED (reason required) | closed\_at; final for the target |
| OPEN | COMPLETED | Confirm Payment (Super Admin, payment state SENT) | completed\_at, payment\_state CONFIRMED, payment\_confirmed\_at/by; prospect stage SUBSCRIBED in the same transaction (LIVE follows the HR Admin's first sign-in, which appends a STAGE\_CHANGED event SUBSCRIBED to LIVE to this completed target without changing its status); irreversible |

CLOSED and COMPLETED are terminal. A closed prospect returns to the backlog (accepted, unarchived, no open target) keeping its Lost or Rejected stage; Assign Target on it resets the stage to NEW.

**Payment state.**

| From | To | Trigger |
| --- | --- | --- |
| NOT\_SENT | SENT | First successful Send Payment Details (OPEN target, stage SUBSCRIPTION\_REQUESTED, organisation details configured); sets payment\_sent\_at |
| SENT | SENT | Resend (allowed until payment is confirmed); each send is audited and written as a PAYMENT\_SENT event |
| SENT | NOT\_SENT | Reopen (only while Awaiting Payment; target returns to UNDER\_NEGOTIATION and payment\_sent\_at is cleared) |
| SENT | CONFIRMED | Confirm Payment; never reopened |

**Display status** (derived at read time, never stored; first match wins): COMPLETED; CLOSED; ON\_HOLD; OVERDUE; AWAITING\_PAYMENT; AT\_RISK; ON\_TRACK. The algorithm and a worked example are in 3.4.12.5 My Page Utilities and Adapters; the constants are in 3.3.12.4.

## 4\. sales\_target\_events (new, append-only)

One row per change to a target's workflow. Rows are never updated or deleted. Written in the same transaction as the change (stage change, close, reopen, reassignment, transfer, payment send, payment confirmation).

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| event\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Event identity |
| target\_id | UNIQUEIDENTIFIER | NOT NULL FK sales\_targets | The target |
| event\_type | VARCHAR(20) | NOT NULL CHECK STAGE\_CHANGED \| CLOSED \| REOPENED \| REASSIGNED \| TRANSFERRED \| PAYMENT\_SENT \| PAYMENT\_CONFIRMED | Kind of change |
| from\_stage | VARCHAR(30) | NULL | Prospect stage before |
| to\_stage | VARCHAR(30) | NULL | Prospect stage after |
| from\_user\_id | UNIQUEIDENTIFIER | NULL (FK users) | Previous assignee (reassignment, transfer) |
| to\_user\_id | UNIQUEIDENTIFIER | NULL (FK users) | New assignee |
| actor\_user\_id | UNIQUEIDENTIFIER | NOT NULL (FK users) | Who did it (the deactivating admin on a transfer) |
| reason | NVARCHAR(500) | NULL | Restricted note (1–500 characters when required); never logged or audited |
| recipient\_kind | VARCHAR(10) | NULL (CHECK PRIMARY \| SECONDARY when set) | Payment-details recipient kind; never the address |
| notification\_id | UNIQUEIDENTIFIER | NULL (deliberately no FK across modules) | Notifications id of the payment email |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |

Index: `IX_sales_target_events_target (target_id, created_at, event_id)`. Checks: `CK_sales_target_events_type` (the seven event types above) and `CK_sales_target_events_recipient_kind` (NULL, PRIMARY or SECONDARY). Foreign keys (NO ACTION): target\_id to sales\_targets; from\_user\_id, to\_user\_id and actor\_user\_id to users. Event type to audit event: STAGE\_CHANGED to TARGET\_STAGE\_CHANGED, CLOSED to TARGET\_CLOSED, REOPENED to TARGET\_REOPENED, REASSIGNED to TARGET\_REASSIGNED, TRANSFERRED to TARGET\_TRANSFERRED, PAYMENT\_SENT to TARGET\_PAYMENT\_DETAILS\_SENT, PAYMENT\_CONFIRMED to TARGET\_PAYMENT\_CONFIRMED (TARGET\_REASSIGNMENT\_REQUESTED has no event row).

### 4.1 sales\_target\_reassignment\_requests (new)

The Sales CRM-owned detail of an Approvals request of type TARGET\_REASSIGNMENT (C1). Approvals joins it only through the typed port, never by table. The approval request's subject is the target's prospect id; the proposed assignee and the reason live here.

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| approval\_request\_id | UNIQUEIDENTIFIER | PK NOT NULL; FK approval\_requests (NO ACTION) | The Approvals request |
| target\_id | UNIQUEIDENTIFIER | NOT NULL; FK sales\_targets (NO ACTION) | The target to be reassigned |
| proposed\_assignee\_user\_id | UNIQUEIDENTIFIER | NOT NULL; FK users (NO ACTION) | The proposed new assignee |
| reason | NVARCHAR(500) | NOT NULL | The requester's reason (1-500); never logged or audited |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |

Index: `IX_sales_target_reassignment_requests_target (target_id)`. One pending request per target is enforced through the Approvals unique index on a pending request per subject (UX\_approval\_requests\_one\_pending\_per\_subject). The same migration widens `CK_approval_requests_request_type` to PROSPECT\_CREATE and TARGET\_REASSIGNMENT; migration 20261031110000\_approvals\_target\_reassignment then lets a CANCELLED TARGET\_REASSIGNMENT request be decided by whoever changed the target, and accepts the cancel reason TARGET\_CHANGED.

## 5\. sales\_prospects (changed): stage check

`CK_sales_prospects_admission_shape` is replaced so that the ACCEPTED branch allows exactly the eleven stage codes: NEW, CONTACTED, DEMO\_REQUESTED, PROPOSAL\_SENT, UNDER\_NEGOTIATION, SUBSCRIPTION\_REQUESTED, SUBSCRIBED, LIVE, LOST, ON\_HOLD, REJECTED. The PENDING\_REVIEW / REJECTED / WITHDRAWN branch (owner NULL and stage NULL) is unchanged. In migration 20261031090000\_my\_page SUBSCRIBED was dropped (rewritten to SUBSCRIPTION\_REQUESTED) and `CLOSED_LOST` was renamed `LOST`; the check was recreated, with SUBSCRIBED back as a new stage between SUBSCRIPTION\_REQUESTED and LIVE, by the append-only migration `20261206120000_prospect_stage_subscribed` (IB-51), which also recreates the filtered index IX\_sales\_prospects\_live over the stages SUBSCRIBED and LIVE. There is no data migration: a prospect already LIVE stays LIVE. The sales\_stage column itself (VARCHAR(30) NULL) is unchanged. A target has no stage of its own: the prospect's sales\_stage is the single stored stage. The prospect status (PROSPECT, ACTIVE, ON\_HOLD, LOST) is derived from the stage and never stored; INACTIVE belongs to an archived bank, not to a stage. Get Prospect Creation Metadata (3.5.4.1) publishes the stage list and each stage's status.

## 6\. Ownership, privacy and transactions

Each write below runs in one explicit SQL unit of work using the canonical lock order of 3.4.12.3 (prospect lock, then owner locks, then approvals request lock). Reassign and transfer additionally write a `MANUAL_ASSIGNMENT` row in the prospect ownership history. `reason` text, the recipient address and the account number are never written to logs or to Audit metadata; audit carries ids, stages and field names only.

## 7\. Migration and seeding

Append-only migration `20261031090000_my_page`; the baseline is untouched; never reset `brownbox_dev` or a shared database. The migration: (1) rewrites prospect stages (SUBSCRIBED to SUBSCRIPTION\_REQUESTED, CLOSED\_LOST to LOST) and replaces `CK_sales_prospects_admission_shape`; (2) alters `sales_targets` (status check, new columns, status-shape, payment-shape and reassigned-shape checks, two foreign keys, the period-end index) and back-fills `closed_at` from `created_at` for existing CLOSED rows; (3) creates `sales_target_events` and its index; (4) creates `sales_organisation_details` (3.6.11.7); (5) creates `sales_target_reassignment_requests` and widens the Approvals request-type check. Related migrations: 20261031100000\_notifications\_external\_recipients (3.4.12.5), 20261031110000\_approvals\_target\_reassignment and 20261031120000\_deactivation\_target\_transfer\_count (the transferred\_target\_count column of a deactivation now carries the number of targets moved). Existing OPEN and CLOSED targets remain valid (payment\_state NOT\_SENT). Use DATETIME2(3) UTC defaults. No hard-delete API.

## 8\. Developer tests and release gates

Real SQL tests (fresh migrated database) for: the status-shape and payment checks; the new stage check and the row rewrite; one OPEN target per prospect; event append-only behaviour; tg1 precondition and stale-token refusal; Confirm Payment atomicity (target, payment and prospect stage together); concurrent confirm and reassign. Local validation, GitHub CI, deployed migrations and provider evidence are distinct.

## Change note 2026-11-01

The open points of the 2026-10-31 draft (foreign keys, event\_type length, check names, closed\_at back-fill, On Hold resume, decision defaults) were settled by the PO and the built migration and are folded into the sections above; On Hold resumes to the from\_stage of the latest STAGE\_CHANGED event that moved the target into On Hold (C2); forward moves may skip stages, Reopen goes to Under Negotiation, and Lost or Rejected prospects restart at NEW on the next target. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.
