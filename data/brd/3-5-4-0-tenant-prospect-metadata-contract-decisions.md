---
pageId: "117997664"
title: "3.5.4.0. Tenant Prospect Metadata Contract Decisions"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-26T15:58:24.918Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117997664/3.5.4.0.+Tenant+Prospect+Metadata+Contract+Decisions"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.0. Tenant Prospect Metadata Contract Decisions

**Approved design —** 2026-10-18

## 1\. Approved decisions

Approved by the product owner on 18 October 2026 (D4 amended and D16 approved on 26 October 2026). These shared decisions are identical across the three module decision pages; later changes must reconcile all consumers.

### D1. Permanent identity

One tenants row/UUID and immutable TEN-1001-style tenantCode from first prospect submission through later conversion. No provisioning or bank-user invitation at creation. Registration normalization is NFC+trim+uppercase, preserves punctuation/internal spaces and is globally unique across all states/types/lifecycle outcomes.

### D2. Wizard and tier

Five steps save in one final UOW. Tier is derived on the server:1–7 Tier3,8–14 Tier2,15+ Tier1. No client tier override. Immutable scheme/rule snapshot; admin rule changes do not retrospectively reprice or silently reclassify submissions.

### D3. Metadata

UBC display Urban Co-Operative Banks (UBC); CBS JJIT, Finacle, TCS BaNCS; five source seeds Referral, Inbound Inquiry, Cold Call, Industry Event, Partner. HOT/WARM/COLD are constants. States/UTs are reviewed official reference data, not arbitrary admin-maintained geography.

### D4. Create and assign

SA/Head/Manager use a current eligible actor path plus TENANT.CREATE and can create directly. Executive-only creates PENDING\_REVIEW through a real approval request. An independently eligible senior path in a multi-role actor may create directly. Optional initial ownership requires SALES\_CRM.PROSPECT.ASSIGN plus permitted owner scope, as amended on 26 October 2026: an owner is a currently eligible Sales Head, Sales Manager or Sales Executive. Super Admin: any eligible Head, Manager or Executive. Sales Head: themself, or an eligible Manager or Executive in their own current downline (never another Head, never outside their downline). Sales Manager: themself, or an Executive in their own current downline. Executive-only cannot assign and cannot choose another owner; server proposes the submitter for approval (D8). Pending proposed ownership is not effective ownership. Every user must be currently ACTIVE/unrestricted with the appropriate effective PLATFORM role.

### D5. Visibility

The authenticated principal and current effective grants are resolved server-side. Super Admin/Head sees the full platform Sales prospect cohort; Manager sees current downline-owned prospects plus unassigned prospects created by that downline (including self); Executive sees own currently assigned prospects plus own unassigned submissions. A successful Head read/creation-time assignment does not grant unrelated cross-Head transfer rights. Filters intersect this cohort before counting/paging. No tenant financial data, geographic authority or permission is inferred from a role label, stateId, createdBy or client selector.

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

Reuse TENANT.CREATE/READ and actual Super Admin+TENANT.UPDATE for catalogue admin. Add SALES\_CRM.PROSPECT.ASSIGN, APPROVAL.READ, APPROVAL.DECIDE with explicit scope/actor policies; no USER.INVITE, no Executive assignment/decision grant. New permission total47, baseline role identities11, delegation rules19; expected role-permission rows124 from the reported115, verified by actual seeding.

### D12. Storage and module numbering

SQL owns transactional bank/prospect/approval records. Supersedes Cosmos as operational CRM/Tenant master. Audit stays Cosmos. Approvals module12; SalesCRM11. Preserve legacy section offsets: service3.4.12 Sales, new3.4.14 Approvals; config3.3.12 Sales and3.3.13 Approvals. No renumbering Notifications/Audit.

### D13. Preconditions and replay

Create/decide/withdraw/resubmit/archive/restore/catalogue-create/tier-publish use required Idempotency-Key (1–100 ASCII letters/digits/.\_:-), scoped by actor+operation+resource. Persist only successful response receipt in the existing shared SQL replay ledger for 24 hours (max168). Recheck current actor authority/fresh MFA before replay; same digest returns original safe response without new code/action/events, different digest 409 replay-conflict. For a completed decision receipt, check before rejecting its already-consumed state/version. First executions reserve receipt and mutate under canonical gates; do not introduce an early ledger-lock inversion. Never store raw notes/contacts in logs or generic digest metadata. Strong quoted opaque versions: tp1. for core prospect aggregate, ap1. for approval request+subject/routing version, mc1. for catalogue entry, ts1. for active complete tier scheme. SHA-256 over canonical relevant IDs/versions, canonical unpadded base64url. Login-only users.row\_version is not an input; use Identity contact\_version and relevant current eligibility evidence. If-Match required for existing-record mutations; missing precondition, weak/wildcard/repeated/malformed or stale values fail with the owning documented error. A previously read ALLOW is advisory; current authorize() is authoritative.

### D14. PII and side effects

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON. Use existing APPROVAL\_\* notification types via Approvals outbox. No contact invitation/email. Approval notifications optional and never a permission grant.

### D15. Errors and tests

New4010–4018,4101–4110,5010–5015 are approved documentation allocations pending repository collision verification. Historical5001/5002/5003 meanings are retained. If occupied, stop and reconcile before implementing; do not silently renumber. Typed Authorization503/2020 and Identity503/1073 propagate. Unknown exceptions remain500/0000.

### D16. Post-creation owner assignment — approved 26 October 2026

**Not part of the 18 October approval; approved by the product owner on 26 October 2026 together with the amendment of D4.** A senior path (Super Admin, Sales Head or Sales Manager) with TENANT.CREATE plus SALES\_CRM.PROSPECT.ASSIGN and fresh MFA may give an ACCEPTED, unarchived prospect in its D5 cohort a first owner, or transfer an owned one (3.5.11.10), to an owner within the D4 scope above. A Sales Head may give a first owner to an unassigned prospect created in another Head's downline, but only to an owner in their own downline. Transfer: Super Admin any; Head/Manager only when both the current and the new owner are in their current downline (themself included; keeps D5: no cross-Head transfer right); otherwise 422/4106. An Executive-only caller is refused 403/2008 before the body is validated, and the UI does not offer the action. Immediate, no approval request; one ownership-history row with reason MANUAL\_ASSIGNMENT and null approval\_request\_id; Audit PROSPECT\_OWNER\_ASSIGNED with IDs and reason only; naming the current owner is a no-op that writes and audits nothing, but only while that owner is still eligible (otherwise 422/4106); no notification. Uses tp1. If-Match and D13 replay; no new error codes. Implementation status is tracked in 3.5.0: reported BUILT and locally validated on feat/prospect-owner-assignment (PR #130 into feat/user-management, open); GitHub CI and deployment remain unverified.

## 2\. Transaction and concurrency protocol

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

## 3\. Delivery ordering

Build real SQL metadata, bank/prospect/approval schemas and existing owning Identity/Authorization ports; add permission seeds and safe Audit registrations; implement create/list/detail/summary and approval together; verify real concurrency and replay; expose only complete contracts. No generic arbitrary Approval HTTP creation. Workload, payment and user-deactivation prerequisites remain.

## Implementation review rulings T1–T9 — 18 October 2026

### T1. Error namespaces

Delegate4100–4199 to Sales CRM within the former Tenant-domain4xxx allocation; Tenants use remaining4xxx allocations and keep existing4001/4002. Keep published4010–4018,4101–4110,5010–5015. Repository review reports these codes unused; verify/register them in the central registry. No silent renumbering.

### T2. Catalogue assurance

Catalogue administration reads require actual eligible Super Admin plus TENANT.READ at PLATFORM. They are passive and do not require fresh MFA. Mutations require actual eligible Super Admin plus TENANT.UPDATE and fresh MFA. Do not call sensitive TENANT.UPDATE merely to gate these GETs, and do not bypass permission-level MFA inside authorize(). Mark existing TENANT.UPDATE requires\_step\_up\_mfa=true through the explicit reviewed security-metadata seed reconciliation. TENANT.CREATE/READ flags stay unchanged.

### T3. Creation assurance

Keep existing TENANT.CREATE fresh-MFA requirement for all Create paths, including Executive pending submissions, Withdraw and Resubmit. Eligible Owners also uses sensitive ASSIGN and fresh MFA. Passive metadata reads may use current TENANT.READ; no fresh-MFA waiver is introduced inside Authorization.

### T4. Geography dataset

The complete pinned36-row dataset is on3.7.11 with platform code,kind,sortOrder and literal UUID. Codes are stable InsightBox reference identifiers, not a claim of current ISO3166 compliance. Do not adopt an unverified November2023 external standard or silently rename IDs. Official geographic label/kind changes follow reviewed reference update preserving IDs.

### T5. Missing templates

Seed the now-published3.7.7.6–.8 EMAIL/PUSH/IN\_APP en-IN templates for existing APPROVAL\_\* types before enabling relay dispatch. Missing/inactive template is a configuration fault, not Notifications disabled. Hold only for actual disabled feature; transient infrastructure retries; permanent configuration faults dead-letter/alert and controlled replay after repair. Approval commit is independent of optional delivery.

### T6. Routing versions

routing\_revision remains monotonic INT. Store a separate ancestry\_fingerprint BINARY(32), a canonical hash of ordered ancestry user IDs, edge IDs/versions and relevant eligibility/delegation witnesses. Resolve current eligibility/reviewer on every decision.5012 means the currently eligible resolved reviewer differs from assigned reviewer, or no eligible reviewer is available. A changed ancestor edge with the same eligible reviewer does not alone force reassignment; refresh and revalidate the current witness under locks. Explicit reassignment alone increments routing\_revision; reads do not write.

### T7. Actual root

Fallback uses the actual PLATFORM\_ADMIN root at the top of this submitter's current reporting chain and its effective permanent PLATFORM SUPER\_ADMIN assignment, not an arbitrary/global Super Admin. Require ACTIVE, usable credential, no forced password change or administrative hold. Temporary credential failed-password lockout is not an administrative hold. Ineligible/missing own root yields no reviewer; fail submission atomically. Cycles/depth overflow are integrity failures, never global fallback.

### T8. Archive/Restore

Deferred until separately approved applicable TENANT.UPDATE grants. Keep specifications, no routes/grants silently added and no role-name bypass.

### T9. Mock retirement

Explicitly authorize removal of the unprotected Tenant/Approval mock routes and their mock-only event listeners in Audit/Notifications/Authorization. Trace every listener before deleting it; preserve real registered producer handlers and durably published events. No generic public POST/approvals replacement.

## Implementation reconciliation — 19 October 2026

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

## Current Sales/root eligibility

An eligible Sales/root actor is an actual, currently effective PLATFORM SUPER\_ADMIN, or an actor with a Sales business profile whose position SALES\_HEAD, SALES\_MANAGER or SALES\_EXECUTIVE matches a currently effective PLATFORM role assignment. A current reporting edge is not an entry requirement. This does not widen directory, owner or reviewer scope. A missing eligible ancestor reviewer fails 409/4110; never select an unrelated Super Admin. Merely holding a role label, stale profile or tenant-only grant is insufficient.

## Published Tenant read contract

3.6.4.6 Tenant Bank Published Read View [[3.6.4.6. Tenant Bank Published Read View]]. Consumers use the explicit read contract and same SQL UOW where required. This does not authorize underlying Tenant-table writes or establish operational bank-tenancy eligibility. ADR-0006 repository reconciliation is owned by the implementation session.

## Reconciliation acceptance boundaries — 19 October 2026

The implementation report is accepted as local delivery evidence, not as independent code/CI/deployment verification. Preserve authority-before-preconditions on Approvals; a forged other-owner nomination is403/2008 on Create and Resubmit; eligible-owner selection follows D4 as amended and D16: currently eligible Sales Heads, Managers or Executives within the caller’s permitted owner scope. Obsolete notification notices use DEAD\_LETTER/SUPPRESSED\_OBSOLETE and are excluded from alerts/replay. The relay-specific enable switch is documented separately. The exact repository implementation notes and per-event Audit metadata key lists were not supplied and remain source-dependent reconciliation items. Do not expose Archive/Restore, user-deactivation or My Team workload routes merely because this prospect slice exists.
