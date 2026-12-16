---
pageId: "117964897"
title: "3.5.11.0. Prospect Pipeline Contract Decisions"
spaceKey: "MIDAS"
version: 20
lastModified: "2026-12-06T04:42:25.499Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117964897/3.5.11.0.+Prospect+Pipeline+Contract+Decisions"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.0. Prospect Pipeline Contract Decisions

**Amended 2026-10-30 (PO decisions of the Sales Pipeline phase 1, docs/decisions/2026-10-29-sales-pipeline-phase-1.md; implemented on local branch feat/sales-pipeline, merged as PR #144) and 2026-10-31/2026-11-01 (My Page release, docs/decisions/2026-10-31-my-page.md; implemented on local branch feat/my-page, local validation only, GitHub CI and deployment unverified).** Where D1-D5, D11 and T8 below differ from the section "Sales Pipeline phase 1 amendments", that section governs; where that section differs from "My Page amendments" at the end of this page, the My Page section governs.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-41, IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D1, D9-D16).** The stage vocabulary is now eleven codes: SUBSCRIBED returns between SUBSCRIPTION\_REQUESTED and LIVE. Confirm Payment sets the prospect to SUBSCRIBED (not LIVE), completes the target and makes the bank ACTIVE; LIVE follows the bank HR Admin's first successful sign-in. Update Stage cannot move into SUBSCRIBED, LIVE or NEW, nor out of SUBSCRIBED, LIVE, LOST or REJECTED (409/4114). A prospectStatus (PROSPECT, ACTIVE, ON\_HOLD, LOST, INACTIVE) is derived from the stage. The Executive-creator rule 409/4123 no longer applies to a Super Admin or a Sales Head; a Manager stays bound. Where the My Page and Active Clients sections below differ, this amendment governs.

**Approved design —** 2026-10-18

## 1\. Approved decisions

Approved by the product owner on 18 October 2026 (D4 amended and D16 approved on 26 October 2026). These shared decisions are identical across the three module decision pages; later changes must reconcile all consumers (the Tenant 3.5.4.0 and Approvals 3.5.12.0 decision pages carry the same amended D4 and D16 text, reconciled on 26 October 2026).

### D1. Permanent identity

One tenants row/UUID and immutable TEN-1001-style tenantCode from first prospect submission through later conversion. No provisioning or bank-user invitation at creation. Registration normalization is NFC+trim+uppercase and preserves punctuation/internal spaces. Superseded 2026-10-30 (addendum A5): the registration number is optional and unique only among non-archived prospects, not globally across all states.

### D2. Wizard and tier

Five steps save in one final UOW. Tier is derived on the server from the branch count using the active scheme; superseded 2026-10-29 (addendum A6): the seeded scheme is version 2 with six tiers (1-15 Tier 1, 16-50 Tier 2, 51-100 Tier 3, 101-250 Tier 4, 251-500 Tier 5, 501+ Tier 6). No client tier override. Immutable scheme/rule snapshot; admin rule changes do not retrospectively reprice or silently reclassify submissions.

### D3. Metadata

Superseded 2026-10-29 (see 3.7.11): bank types UCB, Credit Society, NBFC; eight CBS values (JJIT\_CBS, FINACLE, TRUST\_BANK, TCS\_BANCS, CUSTODIAN, E\_BANKER, SWIFTCORE, FINACUS); four lead sources Inbound, Team, Campaign, External. HOT/WARM/COLD are constants. States/UTs are reviewed official reference data, not arbitrary admin-maintained geography.

### D4. Create and assign

SA/Head use a current eligible actor path plus TENANT.CREATE and can create directly. Superseded 2026-10-30 (addendum A1): a Manager no longer creates directly; Manager and Executive submissions are PENDING\_REVIEW through a real approval request. An independently eligible senior path (Super Admin or Head) in a multi-role actor may create directly. Optional initial ownership requires SALES\_CRM.PROSPECT.ASSIGN plus permitted owner scope, as amended on 26 October 2026: an owner is a currently eligible Sales Head, Sales Manager or Sales Executive. Super Admin: any eligible Head, Manager or Executive. Sales Head: themself, or an eligible Manager or Executive in their own current downline (never another Head, never outside their downline). Manager and Executive (maker paths) may nominate only themselves, taking effect on approval (403/2008 otherwise); only Super Admin and Head can assign an owner at creation. Pending proposed ownership is not effective ownership. Every user must be currently ACTIVE/unrestricted with the appropriate effective PLATFORM role.

### D5. Visibility

The authenticated principal and current effective grants are resolved server-side. Superseded 2026-10-30 (addendum A2): every Sales path lists every active prospect; pending, rejected, withdrawn and archived visibility is by role and permission as listed there. Filters intersect the visible cohort before counting/paging. No tenant financial data, geographic authority or permission is inferred from a role label, stateId, createdBy or client selector.

### D6. Executive routing

Executive review routes to the nearest currently eligible Sales Head in the submitter's authoritative reporting ancestry, skipping ineligible Heads; if none, the actual eligible Super Admin root. No Manager/unrelated Head substitution. No reviewer equals submitter. No eligible reviewer refuses submission atomically. Store the resolved assignment and routing revision; before decision recompute current ancestry/eligibility. If routing changed, block with routing-changed conflict until an explicit audited reassignment. A Head may not approve a different branch merely because the pipeline is globally readable. Current grants and fresh MFA are mandatory at decision.

### D7. Review lifecycle

Review Pending/Approved/Rejected/Cancelled is independent of Archive and eventual sales/operational lifecycle. Approve/reject applies CRM state in the same UOW. Reject requires reason+note. Maker withdraws pending; resubmission reuses bank/code, increases revision and creates a new request. Pending subject details are frozen.

### D8. Pending owner

Executive proposes self server-side; no other owner selector. Pending owner remains NULL and no target exists. Approval revalidates creator/owner; ineligible proposed owner blocks rather than silently leaving unassigned. Senior optional owner assignment is immediate, no assignment approval in this release.

### D9. Read APIs

Separate list and KPI endpoints. Search literal bankName/tenantCode, case-insensitive/accent-sensitive per verified collation; allowlisted filters only. Total prospects/branches/hot are accepted non-archived cohort; pending count is currently actionable reviews. KPIs ignore table filters. Pending list retains stale routing rows visible to the authorized maker/current entitled reviewers, flags requiresReassignment; decision still fails closed.

### D10. Targets and future geography

No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR. State has no ownership/approval side effect; future region/zone/state/district effective-dated territory design is separate.

### D11. Permissions

Reuse TENANT.CREATE/READ and actual Super Admin+TENANT.UPDATE for catalogue admin. Add SALES\_CRM.PROSPECT.ASSIGN, APPROVAL.READ, APPROVAL.DECIDE with explicit scope/actor policies; no USER.INVITE, no Executive assignment/decision grant. New permission total 47, baseline role identities 11, delegation rules 19; expected role-permission rows 124 from the reported 115, verified by actual seeding.

### D12. Storage and module numbering

SQL owns transactional bank/prospect/approval records. Supersedes Cosmos as operational CRM/Tenant master. Audit stays Cosmos. Approvals module 12; SalesCRM 11. Preserve legacy section offsets: service 3.4.12 Sales, new 3.4.14 Approvals; config 3.3.12 Sales and 3.3.13 Approvals. No renumbering Notifications/Audit.

### D13. Preconditions and replay

Create/decide/withdraw/resubmit/archive/restore/catalogue-create/tier-publish use required Idempotency-Key (1–100 ASCII letters/digits/.\_:-), scoped by actor+operation+resource. Persist only successful response receipt in the existing shared SQL replay ledger for 24 hours (max 168). Recheck current actor authority/fresh MFA before replay; same digest returns original safe response without new code/action/events, different digest 409 replay-conflict. For a completed decision receipt, check before rejecting its already-consumed state/version. First executions reserve receipt and mutate under canonical gates; do not introduce an early ledger-lock inversion. Never store raw notes/contacts in logs or generic digest metadata. Strong quoted opaque versions: tp1. for core prospect aggregate, ap1. for approval request+subject/routing version, mc1. for catalogue entry, ts1. for active complete tier scheme. SHA-256 over canonical relevant IDs/versions, canonical unpadded base64url. Login-only users.row\_version is not an input; use Identity contact\_version and relevant current eligibility evidence. If-Match required for existing-record mutations; missing precondition, weak/wildcard/repeated/malformed or stale values fail with the owning documented error. A previously read ALLOW is advisory; current authorize() is authoritative.

### D14. PII and side effects

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON. Use existing APPROVAL\_\* notification types via Approvals outbox. No contact invitation/email. Approval notifications optional and never a permission grant.

### D15. Errors and tests

New 4010–4018, 4101–4110, 5010–5015 are approved documentation allocations pending repository collision verification. Historical 5001/5002/5003 meanings are retained. If occupied, stop and reconcile before implementing; do not silently renumber. Typed Authorization 503/2020 and Identity 503/1073 propagate. Unknown exceptions remain 500/0000.

### D16. Post-creation owner assignment — approved 26 October 2026

**Not part of the 18 October approval; approved by the product owner on 26 October 2026 together with the amendment of D4.** A senior path (Super Admin, Sales Head or Sales Manager) with TENANT.CREATE plus SALES\_CRM.PROSPECT.ASSIGN and fresh MFA may give an ACCEPTED, unarchived prospect in its D5 cohort a first owner, or transfer an owned one (3.5.11.10), to an owner within the D4 scope above. A Sales Head may give a first owner to an unassigned prospect created in another Head's downline, but only to an owner in their own downline. Transfer: Super Admin any; Head/Manager only when both the current and the new owner are in their current downline (themself included; keeps D5: no cross-Head transfer right); otherwise 422/4106. An Executive-only caller is refused 403/2008 before the body is validated, and the UI does not offer the action. Immediate, no approval request; one ownership-history row with reason MANUAL\_ASSIGNMENT and null approval\_request\_id; Audit PROSPECT\_OWNER\_ASSIGNED with IDs and reason only; naming the current owner is a no-op that writes and audits nothing, but only while that owner is still eligible (otherwise 422/4106); no notification. Uses tp1. If-Match and D13 replay; no new error codes. Implementation status is tracked in 3.5.0: reported BUILT and locally validated on feat/prospect-owner-assignment (PR #130 into feat/user-management, open); GitHub CI and deployment remain unverified.

## 2\. Transaction and concurrency protocol

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order (the 14-step canonical order of 3.3.1.3, src/shared/database/lock-order.ts): (1) identity:invitee:<sha256> (invitee email) → (2) sorted user gates → (3) tenants:lifecycle:<tenantId> (Exclusive) → (4) user-management:department-catalogue → (5) tenants:metadata-catalogue → (6) user-management:hierarchy → (7) security:protected-administration → (8) Authorization role/delegation gates → (9) Authorization assignment gates → (10) sales-crm:prospect:<id> → (11) tenants:registration:<sha256> → (12) sales-crm:owner:<id> → (13) approvals:request:<id> → (14) sales-crm:organisation-details. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

## 3\. Delivery ordering

Build real SQL metadata, bank/prospect/approval schemas and existing owning Identity/Authorization ports; add permission seeds and safe Audit registrations; implement create/list/detail/summary and approval together; verify real concurrency and replay; expose only complete contracts. No generic arbitrary Approval HTTP creation. Workload, payment and user-deactivation prerequisites remain.

## Implementation review rulings T1–T9 — 18 October 2026

### T1. Error namespaces

Delegate 4100–4199 to Sales CRM within the former Tenant-domain 4xxx allocation; Tenants use remaining 4xxx allocations and keep existing 4001/4002. Keep published 4010–4018, 4101–4110, 5010–5015. Repository review reports these codes unused; verify/register them in the central registry. No silent renumbering.

### T2. Catalogue assurance

Catalogue administration reads require actual eligible Super Admin plus TENANT.READ at PLATFORM. They are passive and do not require fresh MFA. Mutations require actual eligible Super Admin plus TENANT.UPDATE and fresh MFA. Do not call sensitive TENANT.UPDATE merely to gate these GETs, and do not bypass permission-level MFA inside authorize(). Mark existing TENANT.UPDATE requires\_step\_up\_mfa=true through the explicit reviewed security-metadata seed reconciliation. TENANT.CREATE/READ flags stay unchanged.

### T3. Creation assurance

Keep existing TENANT.CREATE fresh-MFA requirement for all Create paths, including Executive pending submissions, Withdraw and Resubmit. Eligible Owners also uses sensitive ASSIGN and fresh MFA. Passive metadata reads may use current TENANT.READ; no fresh-MFA waiver is introduced inside Authorization.

### T4. Geography dataset

The complete pinned 36-row dataset is on 3.7.11 with platform code,kind,sortOrder and literal UUID. Codes are stable InsightBox reference identifiers, not a claim of current ISO 3166 compliance. Do not adopt an unverified November 2023 external standard or silently rename IDs. Official geographic label/kind changes follow reviewed reference update preserving IDs.

### T5. Missing templates

Seed the now-published 3.7.7.6–.8 EMAIL/PUSH/IN\_APP en-IN templates for existing APPROVAL\_\* types before enabling relay dispatch. Missing/inactive template is a configuration fault, not Notifications disabled. Hold only for actual disabled feature; transient infrastructure retries; permanent configuration faults dead-letter/alert and controlled replay after repair. Approval commit is independent of optional delivery.

### T6. Routing versions

routing\_revision remains monotonic INT. Store a separate ancestry\_fingerprint BINARY(32), a canonical hash of ordered ancestry user IDs, edge IDs/versions and relevant eligibility/delegation witnesses. Resolve current eligibility/reviewer on every decision. 5012 means the currently eligible resolved reviewer differs from assigned reviewer, or no eligible reviewer is available. A changed ancestor edge with the same eligible reviewer does not alone force reassignment; refresh and revalidate the current witness under locks. Explicit reassignment alone increments routing\_revision; reads do not write.

### T7. Actual root

Fallback uses the actual PLATFORM\_ADMIN root at the top of this submitter's current reporting chain and its effective permanent PLATFORM SUPER\_ADMIN assignment, not an arbitrary/global Super Admin. Require ACTIVE, usable credential, no forced password change or administrative hold. Temporary credential failed-password lockout is not an administrative hold. Ineligible/missing own root yields no reviewer; fail submission atomically. Cycles/depth overflow are integrity failures, never global fallback.

### T8. Archive/Restore

Superseded 2026-10-29/30 (see addendum A4): Archive and Restore are exposed with their own permission codes SALES\_CRM.PROSPECT.ARCHIVE and SALES\_CRM.PROSPECT.RESTORE; TENANT.UPDATE is not used. Original ruling: deferred until separately approved applicable TENANT.UPDATE grants.

### T9. Mock retirement

Explicitly authorize removal of the unprotected Tenant/Approval mock routes and their mock-only event listeners in Audit/Notifications/Authorization. Trace every listener before deleting it; preserve real registered producer handlers and durably published events. No generic public POST/approvals replacement.

## Submitter deactivation and retained registration

If a submitter becomes ineligible, do not silently adopt their submission, free its registration or impersonate them for resubmission. Authorized review/rejection/routing may proceed only under their existing policies; approval cannot assign an ineligible proposed owner. Administrative adoption/correction of an orphaned rejected/withdrawn submission is a future explicitly designed workflow. Retain the identity/code/history; do not add an undocumented SQL workaround or generic admin bypass.

## Implementation reconciliation — 19 October 2026

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order (the 14-step canonical order of 3.3.1.3, src/shared/database/lock-order.ts): (1) identity:invitee:<sha256> (invitee email) → (2) sorted user gates → (3) tenants:lifecycle:<tenantId> (Exclusive) → (4) user-management:department-catalogue → (5) tenants:metadata-catalogue → (6) user-management:hierarchy → (7) security:protected-administration → (8) Authorization role/delegation gates → (9) Authorization assignment gates → (10) sales-crm:prospect:<id> → (11) tenants:registration:<sha256> → (12) sales-crm:owner:<id> → (13) approvals:request:<id> → (14) sales-crm:organisation-details. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

## Current Sales/root eligibility

An eligible Sales/root actor is an actual, currently effective PLATFORM SUPER\_ADMIN, or an actor with a Sales business profile whose position SALES\_HEAD, SALES\_MANAGER or SALES\_EXECUTIVE matches a currently effective PLATFORM role assignment. A current reporting edge is not an entry requirement. This does not widen directory, owner or reviewer scope. A missing eligible ancestor reviewer fails 409/4110; never select an unrelated Super Admin. Merely holding a role label, stale profile or tenant-only grant is insufficient.

## Published Tenant read contract

3.6.4.6 Tenant Bank Published Read View [[3.6.4.6. Tenant Bank Published Read View]]. Consumers use the explicit read contract and same SQL UOW where required. This does not authorize underlying Tenant-table writes or establish operational bank-tenancy eligibility. ADR-0006 repository reconciliation is owned by the implementation session.

## Reconciliation acceptance boundaries — 19 October 2026

The implementation report is accepted as local delivery evidence, not as independent code/CI/deployment verification. Preserve authority-before-preconditions on Approvals; a forged other-owner nomination is 403/2008 on Create and Resubmit; eligible-owner selection requires an eligible Sales Head, Manager or Executive within the actor's D4 scope (this sentence previously required SALES\_EXECUTIVE only; superseded by the 26 October 2026 amendment of D4 and D16). Obsolete notification notices use DEAD\_LETTER/SUPPRESSED\_OBSOLETE and are excluded from alerts/replay. The relay-specific enable switch is documented separately. The exact repository implementation notes and per-event Audit metadata key lists were not supplied and remain source-dependent reconciliation items. Archive and Restore are exposed from 2026-10-30 (addendum A4); user-deactivation and workload routes remain unexposed.

## Sales Pipeline phase 1 amendments (PO, 2026-10-29/30)

Amended 2026-10-30 (PO decisions of the Sales Pipeline phase 1, docs/decisions/2026-10-29-sales-pipeline-phase-1.md); implemented on local branch feat/sales-pipeline, local validation only. New specification pages: 3.5.11.11 Edit Prospect [[3.5.11.11. Edit Prospect API Specification]], 3.5.11.12 Get Target Periods [[3.5.11.12. Get Target Periods API Specification]], 3.5.11.13 Assign Target [[3.5.11.13. Assign Target API Specification]], 3.5.12.6 Bulk Approve Prospect Requests [[3.5.12.6. Bulk Approve Prospect Requests API Specification]].

### A1. Creation paths (amends D4)

Only a Super Admin or a Sales Head creates a prospect directly (ACCEPTED). A Manager, like an Executive, submits for review: PENDING\_REVIEW with an approval request routed to the Sales Head in the submitter's chain. A Manager or Executive may nominate only themselves as proposed owner (403/2008 for anyone else); the owner takes effect on approval. Assign Owner (3.5.11.10) keeps the senior set Super Admin, Head, Manager. A Manager maker may resubmit a rejected or withdrawn submission as themselves.

### A2. Visibility (amends D5)

Every Sales path (Super Admin, Head, Manager, Executive) lists and opens every active (accepted, not archived) prospect; the downline cohort no longer narrows reads. Pending submissions are listed to their maker and to a Super Admin or Head holding SALES\_CRM.PROSPECT.VIEW\_PENDING (all of them); a Head may open any pending submission. A maker sees their own rejected and withdrawn submissions (a Super Admin sees all; the assigned reviewer sees those routed to them). Archived prospects are listed only to a Super Admin or Head. KPIs still count accepted, non-archived prospects only.

### A3. Edit Prospect (3.5.11.11)

PATCH /sales/prospects/{id} with If-Match and Idempotency-Key, the same five sections as Create. Super Admin and Head (SALES\_CRM.PROSPECT.UPDATE, no step-up) edit an accepted, unarchived prospect in place with no approval. Manager and Executive (TENANT.CREATE plus ownership and pending state, fresh MFA) edit only their own pending submission: same prospect row, next submissionRevision, the earlier request cancelled with reason SUPERSEDED\_BY\_EDIT and a new routed request opened. A Super Admin or Head editing a pending submission is refused 409/4103 (they approve or reject it). Registration number and bank type are immutable on edit; an owner in the body is 400/0001. Audit event PROSPECT\_UPDATED (ids, code, revision, state only).

### A4. Archive and Restore exposed (supersedes ruling T8)

Archive (3.5.11.8) and Restore (3.5.11.9) are exposed. Drop is Archive and applies to accepted prospects only (a pending one is rejected instead). SALES\_CRM.PROSPECT.ARCHIVE (Super Admin or Sales Head, sensitive, step-up) requires a mandatory reason note, stored as archive\_reason. SALES\_CRM.PROSPECT.RESTORE (Super Admin only, sensitive, step-up); its reasonNote is optional, validated 1-500 when sent, and never stored or published. TENANT.UPDATE is not used. Archive is refused (409/4103) while a target is open.

### A5. Registration number

The registration number is optional (a blank value is 400/0001; send null or omit it). It is unique among non-archived prospects: a PENDING\_REVIEW, ACCEPTED or archived prospect and a live bank hold it; a REJECTED or WITHDRAWN prospect releases it. Enforced in the application under the registration lock (a filtered lookup index replaces the permanent unique constraint). Create and the maker's resubmission re-check under the lock and fail 409/4102 if another bank holds the number.

### A6. Stages, backlog and tiers

Prospect stages are NEW, CONTACTED, DEMO\_REQUESTED, PROPOSAL\_SENT, UNDER\_NEGOTIATION, SUBSCRIPTION\_REQUESTED, SUBSCRIBED, CLOSED\_LOST, ON\_HOLD, REJECTED and LIVE, replacing the stored BACKLOG value; an accepted prospect starts in NEW. Backlog is calculated, not stored: accepted, unarchived, no open target. Get Prospect Creation Metadata (3.5.4.1) gains prospectStages. Stages other than NEW are published vocabulary only; no stage-transition API is in phase 1. The bank tier scheme has six tiers: 1-15 Tier 1, 16-50 Tier 2, 51-100 Tier 3, 101-250 Tier 4, 251-500 Tier 5, 501 and above Tier 6. **Superseded 2026-10-31 (My Page M1, M2):** CLOSED\_LOST is renamed LOST, and the stage-update API exists (3.5.11.18). **Amended 2026-12-06 (IB-51, D9):** the vocabulary is eleven codes, SUBSCRIBED being stored again (the 2026-10-31 removal of SUBSCRIBED is reversed).

### A7. Approvals

The actual Super Admin may approve or reject any pending request (the routing recheck, frozen subject and maker-is-5003 rules still apply). Bulk Approve (3.5.12.6): POST /approvals/bulk-approve, 1-50 distinct {approvalRequestId, approvalVersion} items and one optional note; each item is decided on its own through the single Approve path and reported as approved or skipped with the code Approve would return (not all-or-nothing). A cancelled request carries SUBMITTER\_WITHDRAWAL (maker withdraws) or SUPERSEDED\_BY\_EDIT (maker edits a pending submission) in approval\_decisions.reason\_code.

### A8. Rejection notice

On rejection the maker receives the APPROVAL\_REJECTED notice by in-app and web push only, never by email. The relay still runs only while JOBS\_ENABLED and APPROVAL\_NOTIFICATION\_RELAY\_ENABLED are true (an App Service setting the PO applies per environment).

### A9. Targets (3.5.11.12, 3.5.11.13)

GET /sales/targets/periods?type= lists the open periods of the April-March financial year. POST /sales/targets assigns one all-or-nothing batch of 1-100 distinct prospects (name, period, priority, assignee) with SALES\_CRM.TARGET.ASSIGN (sensitive, step-up) for a Super Admin, Head or Manager. The assignee is an eligible Manager or Executive: a Super Admin may name any, a Head one in their downline, a Manager only an Executive in their own downline, never themself (422/4106). Each prospect must be accepted, unarchived and without an open target (4103, 4101, 4111). The assignee becomes the owner in the same transaction. **Amended 2026-10-31 and 2026-11-01 (My Page M7, C22):** a Super Admin may also name a Head, and a prospect created by a Sales Executive who still owns it can be given a target only to that Executive (409/4123). **Amended 2026-12-06 (IB-41):** that 4123 rule binds a Manager only; a Super Admin and a Sales Head are exempt.

### A10. Target locks

While a target is open the lead rating (HOT/WARM/COLD) cannot change (409/4112) and Archive is refused (409/4103). A target closes through Lost or Rejected (3.5.11.18) and completes through Confirm Payment (3.5.11.24), both added by the My Page release.

### A11. Error codes

New: 4111 (a prospect already has an open target) and 4112 (lead rating is locked by an open target). The My Page release adds 4113 to 4124 (see docs/blueprint/error-codes.md).

### A12. Permissions

New codes SALES\_CRM.PROSPECT.UPDATE, .ARCHIVE, .RESTORE, .VIEW\_PENDING and SALES\_CRM.TARGET.ASSIGN (total system permissions 52); see 3.7.12. Seed values: see 3.7.11.

# My Page amendments (2026-10-31, 2026-11-01)

**Implemented on local branch feat/my-page (2026-11-01); local validation only, GitHub CI and deployment unverified.** PO decisions of docs/decisions/2026-10-31-my-page.md (ADR-0063, ADR-0064) and the PO rulings of 2026-11-01; where they differ from decision 37, decision 41 or ruling 32 of 2026-10-29-sales-pipeline-phase-1.md, they govern.

- **M1 (supersedes ruling 32 and A6 stage list).** The stage vocabulary was ten codes: NEW, CONTACTED, DEMO\_REQUESTED, PROPOSAL\_SENT, UNDER\_NEGOTIATION, SUBSCRIPTION\_REQUESTED, LIVE, LOST, ON\_HOLD, REJECTED, with CLOSED\_LOST renamed LOST. **Amended 2026-12-06 (IB-51, D9):** it is now eleven codes, SUBSCRIBED being reinstated between SUBSCRIPTION\_REQUESTED and LIVE. Published by 3.5.4.1.

- **M2 (backlog and reset).** Forward moves go to any later stage up to Subscription Requested, never backwards; Subscribed only by Confirm Payment and Live only by the bank HR Admin's first sign-in (IB-51, D11, D13, D14: Update Stage cannot move into Subscribed, Live or New, nor out of Subscribed, Live, Lost or Rejected, 409/4114). From any stage before Subscribed a target may move to Lost, On Hold or Rejected with a reason. Lost and Rejected close the target and return the prospect to the backlog (accepted, unarchived, no open target; ruling 37's open point) keeping its stage; Assign Target on such a prospect resets its stage to NEW. On Hold keeps the target open.

- **M7 (amends decision 37 and 41 (h), A9).** A Head can hold targets; only a Super Admin assigns one to a Head. Super Admin: any Head, Manager or Executive; Head: downline Managers and Executives; Manager: downline Executives; never the caller. See 3.5.11.13 and 3.5.11.14.

- **M3.** Target status is OPEN, CLOSED or COMPLETED; the unique index keeps one OPEN target per prospect.

- **M4 to M6, C20 (my own view).** The display status (COMPLETED, CLOSED, OVERDUE, AWAITING\_PAYMENT, AT\_RISK, ON\_TRACK) is derived at read time. My Page is the caller's own view: a Head, a Manager and an Executive see and act only on targets assigned to them; a Super Admin sees every target. A target outside the caller's scope is 404/4113. Replaces the earlier downline view (3.5.11.15 to 3.5.11.24).

- **M8 to M12 (reassignment and payment).** Reassign (Super Admin, Head, Manager within M7, fresh MFA) moves the target and the prospect owner together; an Executive requests a reassignment to a peer Executive through Approvals (type TARGET\_REASSIGNMENT). Send Payment Details emails the primary or secondary contact the organisation's bank details; Confirm Payment (Super Admin, fresh MFA) completes the target and makes the prospect Subscribed (amended 2026-12-06, IB-51 D11: it was Live); the prospect becomes Live when the bank HR Admin first signs in successfully (D13). Reopen is possible only while Awaiting Payment.

- **C19 (secondary contact).** A prospect may carry one optional secondary contact besides its mandatory primary contact (3.5.11.1, .4, .7, .11; 3.6.11.2). Its email must differ from the primary email (400/0001).

- **C22 (2026-11-01).** A prospect created by a Sales Executive who still owns it can be given a target only to that Executive: 409/4123. **Amended 2026-12-06 (IB-41, D1-D3):** a Super Admin and a Sales Head are exempt from this rule; a Manager stays bound. Eligible Target Assignees accepts prospectIds to narrow the options.

- **C23 (2026-11-01).** Deactivating a user moves EVERY prospect the user owns to the recipient, at any stage (Live and completed or closed targets included); open targets move with their prospect and completed credit stays with the deactivated user. 409/3029 remains only for a missing recipient and a pending submission that proposes the user as owner (3.5.11.I1).

- **C24 (2026-11-01).** Assign Prospect Owner refuses a prospect that holds an open target: 409/4124, "This prospect has an open target; use Reassign Target" (3.5.11.10).

## Change note 2026-11-01

The My Page amendments of 2026-10-31 were updated from design to implemented on local branch feat/my-page and extended with the PO rulings of 2026-11-01 (C19 to C24); A6, A9, A10 and A11 above carry a one-line pointer to them. Local validation only; GitHub CI and deployment unverified.

# Active Clients amendments (built, slices 1 to 4)

**Built on branch feat/active-clients, slices 1 to 4 (slice 1 a8a463b tenant lifecycle and Confirm Payment activation; slice 2 d54af62 and 84590bd tenant access gate; slice 3 0040c56 bank first user contract; slice 4 75d900b the nine client routes 3.5.11.27 to 3.5.11.35). Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed.** PO-approved design in docs/decisions/2026-11-01-active-clients.md (ADR-0065, ADR-0066). Summary of decisions A1 to A32 and defaults D1 to D33 (no question is open): Active Clients, tenant lifecycle and bank first user [[Active Clients, tenant lifecycle and bank first user]]. The ruling range runs to A32: A29 and D33 (one bank per user) and the final rulings A30 to A32 (the 4002 message, Edit Client's sales section, the office phone) are settled. API pages 3.5.11.27 to 3.5.11.35 are listed in 3.5.11 Sales CRM API Index. Effects on this page's decisions as built: Confirm Payment also makes the bank ACTIVE (A4); a bank that is no longer PROSPECT leaves the pipeline list, summary and backlog and is refused by Assign Target, Edit Prospect, Archive Prospect and Restore Archived Prospect with 409/4103 (A6); an ACTIVE or INACTIVE bank keeps holding its registration number (D1 and addendum A5 are unchanged for prospects); editing a live client's bank details, including registration number and bank type, is Edit Client (3.5.11.33). Sales CRM error codes 4125 to 4129 are built. Lock order: sections 2 and the 19 October reconciliation above were renumbered to the 14-step canonical order (3.3.1.3, src/shared/database/lock-order.ts); as built, tenants:lifecycle:<tenantId> (Exclusive) is step 3, taken after the sorted user gates (step 2) and before user-management:department-catalogue (step 4). Invite and Resend HR Admin take Identity's locks and the lifecycle lock before the prospect gate; Edit Client takes the caller's gate, the lifecycle lock, the metadata catalogue (Shared), the prospect gate and the registration reservation; Deactivate and Restore take the caller's gate, the lifecycle lock and the prospect gate.

**Amended 2026-12-06 (IB-51, D11, D13, D15):** in the paragraph above, Confirm Payment makes the bank ACTIVE and the prospect SUBSCRIBED (not Live); the prospect becomes LIVE on the bank HR Admin's first successful sign-in (Identity calls TENANT\_FIRST\_SIGN\_IN\_PORT inside the login transaction; audit CLIENT\_WENT\_LIVE). The Active Clients list, summary and ids include banks at SUBSCRIBED or LIVE, and a target counts as achieved while the prospect is at Subscription Requested, Subscribed or Live.

## Change note 2026-11-01 (Active Clients)

PO rulings A30 to A32 recorded: A30, the 4002 message is "Access to this organisation is currently disabled."; A31, Edit Client's sales section is optional but needs leadSourceId and leadRating when sent; A32, the office phone is a calling code plus a national number. A29 and D33 (one bank per user) are settled. Slice 1 is built on feat/active-clients (merged into batch-1, PR #147, commit 41fdd5e); see 3.5.0.

Change note 2026-11-01 (slice 4): the Active Clients amendments were updated from design to built (slices 1 to 4, slice 4 commit 75d900b). Merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed; see 3.5.0.
