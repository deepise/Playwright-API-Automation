---
pageId: "118063138"
title: "3.5.12.0. Approvals Contract Decisions"
spaceKey: "MIDAS"
version: 12
lastModified: "2026-11-02T03:31:13.403Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118063138/3.5.12.0.+Approvals+Contract+Decisions"
parentId: "117899460"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.12. Approvals API Index"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.12.0. Approvals Contract Decisions

> **Info**
>
> **Approved transport amendment —** 2026-10-20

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

The existing strong quoted opaque tp1., mc1., ts1. and um1. version contracts outside Approvals remain unchanged. Other operations retain their published required Idempotency-Key, scoped successful receipt, replay conflict, retention and fresh-authority rules. This amendment changes Approval transport only; existing transaction ownership, lock order and Audit/notification atomicity remain.

`ap1` is the approval application concurrency token, returned as `data.approvalVersion`. It is not an HTTP entity tag. Value: the literal prefix `ap1.` followed by 43 canonical unpadded base64url characters encoding a 32-byte SHA-256 digest, unquoted. A valid illustrative example is `ap1.HSQ-ccDpIk9ghwEsKMRWclu_FPKGQKkiK4Kbepr-MAs`; it is an example digest, not the computed version of an example database record. Validation must decode the suffix to exactly 32 bytes and re-encode identically; the pattern `^ap1\.[A-Za-z0-9_-]{43}$` alone is insufficient.

Inputs are unchanged: the request’s persisted state and row version, routing revision, reviewed subject revision and frozen subject digest, and the prospect’s persisted business-subject row version (including its proposed owner). Live reference/person display labels and the composite `tp1.` token are not inputs. Label-only edits never change ap1 or force re-review. Other modules’ tp1, mc1, ts1, um1 and ETag/If-Match contracts are unchanged.

Approve, Reject and Reassign require exactly one unquoted `X-Approval-Version` request header. Quoted, weak-prefixed, wildcard, list-valued, repeated, wrong-prefix and non-canonical values are malformed. If-Match is not read on these Approval routes: an If-Match-only request receives 428/5010, with no transition alias. Get returns the current token; Approve/Reject return the token of the state committed by that operation; Reassign returns the resulting token or the current token for an exact no-op. Exact replay retains the recorded token. Approval routes set no ETag response header; Cache-Control: no-store remains. List is unchanged and has no per-item version.

For mutations: route rate limit (429/5014) → entry authorization and required fresh MFA (403/2008, 403/2009; Authorization outage 503/2020) → required-header syntax (missing X-Approval-Version or Idempotency-Key: 428/5010; malformed supplied value: 400/0001) → successful idempotency receipt lookup → current state, version and routing checks under the canonical transaction gates. Unauthorized/stale-MFA actors retain 403/2008 or 403/2009. Shared authentication, malformed-JSON middleware and stateless parsing retain their established behaviour. Resource existence is not disclosed before entry authority.

The idempotency digest covers the canonical route/operation, approval request ID and request body; X-Approval-Version is not part of it. After current entry authorization/fresh MFA and required-header syntax validation, look up the matching successful receipt for the same actor, operation/resource and key BEFORE consumed-state, stale-version or routing refusal. The same digest returns the exact recorded response including its approvalVersion, even after a later decision/reassignment/change; no new mutation, event, notification or code results. A conflicting digest with the same key returns409/5015. Never attach today’s version to an older body. An operation-specific receipt incompatible with the documented response, including required approvalVersion, is never reshaped/reconstructed/returned: fail500/0000 with integrity telemetry naming only operation and approval request ID. A later Get returns the latest representation/token. Retain the existing successful-receipt ledger retention and lock-order rules.

#### CORS request-header guidance

Add `X-Approval-Version` to the shared Access-Control-Allow-Headers request-header allow-list and test browser preflight for all three mutations. No exposed-header change is required because approvalVersion is in the body; ETag remains exposed for other modules. Header names are case-insensitive; duplicate detection must not rely only on a framework’s already-combined value.

### D14. PII and side effects

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON. Use existing APPROVAL\_\* notification types via Approvals outbox. No contact invitation/email. Approval notifications optional and never a permission grant.

### D15. Errors and tests

New4010–4018,4101–4110,5010–5015 are approved documentation allocations pending repository collision verification. Historical5001/5002/5003 meanings are retained. If occupied, stop and reconcile before implementing; do not silently renumber. Typed Authorization503/2020 and Identity503/1073 propagate. Unknown exceptions remain500/0000.

### D16. Post-creation owner assignment — approved 26 October 2026

**Not part of the 18 October approval; approved by the product owner on 26 October 2026 together with the amendment of D4.** A senior path (Super Admin, Sales Head or Sales Manager) with TENANT.CREATE plus SALES\_CRM.PROSPECT.ASSIGN and fresh MFA may give an ACCEPTED, unarchived prospect in its D5 cohort a first owner, or transfer an owned one (3.5.11.10), to an owner within the D4 scope above. A Sales Head may give a first owner to an unassigned prospect created in another Head's downline, but only to an owner in their own downline. Transfer: Super Admin any; Head/Manager only when both the current and the new owner are in their current downline (themself included; keeps D5: no cross-Head transfer right); otherwise 422/4106. An Executive-only caller is refused 403/2008 before the body is validated, and the UI does not offer the action. Immediate, no approval request; one ownership-history row with reason MANUAL\_ASSIGNMENT and null approval\_request\_id; Audit PROSPECT\_OWNER\_ASSIGNED with IDs and reason only; naming the current owner is a no-op that writes and audits nothing, but only while that owner is still eligible (otherwise 422/4106); no notification. Uses tp1. If-Match and D13 replay; no new error codes. Implementation status is tracked in 3.5.0: reported BUILT and locally validated on feat/prospect-owner-assignment (PR #130 into feat/user-management, open); GitHub CI and deployment remain unverified.

## 2\. Transaction and concurrency protocol

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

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

## Submitter deactivation and retained registration

If a submitter becomes ineligible, do not silently adopt their submission, free its registration or impersonate them for resubmission. Authorized review/rejection/routing may proceed only under their existing policies; approval cannot assign an ineligible proposed owner. Administrative adoption/correction of an orphaned rejected/withdrawn submission is a future explicitly designed workflow. Retain the identity/code/history; do not add an undocumented SQL workaround or generic admin bypass.

## Implementation reconciliation — 19 October 2026

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

## Super Admin reviewer boundary

An actual Super Admin who can see a request but is not its assigned decision reviewer receives 403/2008 when attempting to decide; oversight is not a decision bypass. A request outside read scope or absent remains 404/5001 under the scoped lookup rules. Root fallback requires an effective PLATFORM SUPER\_ADMIN assignment whose role currently holds APPROVAL.DECIDE, with fresh MFA for execution.

## Published Tenant read contract

3.6.4.6 Tenant Bank Published Read View [[3.6.4.6. Tenant Bank Published Read View]]. Consumers use the explicit read contract and same SQL UOW where required. This does not authorize underlying Tenant-table writes or establish operational bank-tenancy eligibility. ADR-0006 repository reconciliation is owned by the implementation session.

## Reconciliation acceptance boundaries — 19 October 2026

The implementation report is accepted as local delivery evidence, not as independent code/CI/deployment verification. Preserve authority-before-preconditions on Approvals; a forged other-owner nomination is403/2008 on Create and Resubmit; eligible-owner selection follows D4 as amended and D16: currently eligible Sales Heads, Managers or Executives within the caller’s permitted owner scope. Obsolete notification notices use DEAD\_LETTER/SUPPRESSED\_OBSOLETE and are excluded from alerts/replay. The relay-specific enable switch is documented separately. The exact repository implementation notes and per-event Audit metadata key lists were not supplied and remain source-dependent reconciliation items. Do not expose Archive/Restore, user-deactivation or My Team workload routes merely because this prospect slice exists.

## Local alignment evidence —

The implementation session reports commit 1937ee3 implements the published transport, response-token, canonical-header, exact-replay, receipt-validation, authority and CORS requirements. Main local gate on freshly migrated/seeded brownbox\_tp\_gate6: 4,851 unit tests with coverage met;243 integration passes plus6 Audit Cosmos tests skipped in that invocation;342/342 e2e across48 suites on the full rerun. Separate REQUIRE\_COSMOS=true emulator run:7/7. Real Azure verification, GitHub CI and deployment remain pending. The status index retains the first-attempt test failures and their unresolved cause.

## D17. TARGET\_REASSIGNMENT request type — My Page, approved 2026-10-31 and 2026-11-01

PO rulings M9, C1, C14 and C18 of docs/decisions/2026-10-31-my-page.md and ADR-0064. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified. (1) Approvals reviews a second request type, TARGET\_REASSIGNMENT: an Executive's request to hand their own open target to a peer Executive under the same direct manager, opened through the Approvals-owned submission port by Sales CRM (3.5.11.22); there is still no generic creation API. (2) The subject is the target's prospect id; subject\_revision is the next sequence for the type and subject; subject\_digest is the SHA-256 of (target id, current assignee, proposed assignee); one pending request per prospect follows from the existing unique index (C1). (3) The reviewer is the requester's direct reporting manager when an eligible Sales Manager, else the nearest eligible Head, then the chain root; a Super Admin may also decide; a Manager's APPROVAL.DECIDE is limited to requests routed to them. (4) Approval applies the reassignment through Sales CRM's TARGET\_REASSIGNMENT port in the deciding transaction (409/4115 or 422/4106 leaves the request PENDING for rejection); rejection leaves the target unchanged; bulk approval refuses the type (5016); the request is cancelled with TARGET\_CHANGED when its target closes, completes, reopens, moves or is reassigned. (5) The reviewer is notified by the new type TARGET\_REASSIGNMENT\_REQUESTED (3.7.7.16); the requester is notified of the outcome by the existing APPROVAL\_APPROVED and APPROVAL\_REJECTED types. See 3.5.12 and 3.6.12.1.

## Change note (2026-11-01, My Page C27)

Amends the relay rule for a TARGET\_REASSIGNMENT request. The relay sends its REQUESTED effect as TARGET\_REASSIGNMENT\_REQUESTED (as before) and now also its APPROVED effect as TARGET\_REASSIGNMENT\_APPROVED and its REJECTED effect as TARGET\_REASSIGNMENT\_REJECTED (3.7.7.17, 3.7.7.18), instead of the shared APPROVAL\_APPROVED and APPROVAL\_REJECTED, which keep serving every other request type. Variables for an outcome are built from Sales CRM facts: bankName, proposedName and requestReference (the decision note is read in the app, never copied into the email). Idempotency keys (approvals:outbox:<outboxId>), the per-type template readiness check once per run, the TARGET\_FACTS\_MISSING dead letter and the retry behaviour are unchanged; a rejection is still requested on IN\_APP and PUSH only. Implemented on local branch feat/my-page; local validation only.
