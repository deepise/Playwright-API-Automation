---
pageId: "117833973"
title: "3.4.12.3. Prospect Pipeline Utilities and Approval Adapter"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-02T03:32:25.171Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117833973/3.4.12.3.+Prospect+Pipeline+Utilities+and+Approval+Adapter"
parentId: "6815747"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.12. Sales / CRM Service"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.12.3. Prospect Pipeline Utilities and Approval Adapter

**Approved design —** 2026-10-18

## 1\. Cohort and creation

The authenticated principal and current effective grants are resolved server-side. Super Admin/Head sees the full platform Sales prospect cohort; Manager sees current downline-owned prospects plus unassigned prospects created by that downline (including self); Executive sees own currently assigned prospects plus own unassigned submissions. A successful Head read/creation-time assignment does not grant unrelated cross-Head transfer rights. Filters intersect this cohort before counting/paging. No tenant financial data, geographic authority or permission is inferred from a role label, stateId, createdBy or client selector.

SA/Head/Manager use a current eligible actor path plus TENANT.CREATE and can create directly. Executive-only creates PENDING\_REVIEW through a real approval request. An independently eligible senior path in a multi-role actor may create directly. Optional initial Executive ownership requires SALES\_CRM.PROSPECT.ASSIGN plus permitted owner scope: SA/Head all eligible Executives, Manager own downline. Executive-only cannot choose another owner; server proposes the submitter for approval. Pending proposed ownership is not effective ownership. Every user must be currently ACTIVE/unrestricted with the appropriate effective PLATFORM role.

## 2\. Registered approval adapter

```typescript
interface ProspectApprovalAdapter {
 subjectInTransaction(uow:SqlUnitOfWork,request:TrustedApprovalReference):Promise<VersionedSubject>;
 applyDecisionInTransaction(uow:SqlUnitOfWork,input:AuthorizedApprovalDecision):Promise<ProspectResult>;
}
// Only PROSPECT_CREATE is registered. Same UOW, no arbitrary action/payload.
// approve: revalidate frozen revision and eligible owner; admission+owner/history+audit atomic.
// reject/cancel: leave owner null, close attempt, retain registration/code.
```

## 3\. Current assurance and races

Executive review routes to the nearest currently eligible Sales Head in the submitter's authoritative reporting ancestry, skipping ineligible Heads; if none, the actual eligible Super Admin root. No Manager/unrelated Head substitution. No reviewer equals submitter. No eligible reviewer refuses submission atomically. Store the resolved assignment and routing revision; before decision recompute current ancestry/eligibility. If routing changed, block with routing-changed conflict until an explicit audited reassignment. A Head may not approve a different branch merely because the pipeline is globally readable. Current grants and fresh MFA are mandatory at decision.

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Create/decide/withdraw/resubmit/archive/restore/catalogue-create/tier-publish use required Idempotency-Key (1–100 ASCII letters/digits/.\_:-), scoped by actor+operation+resource. Persist only successful response receipt in the existing shared SQL replay ledger for 24 hours (max168). Recheck current actor authority/fresh MFA before replay; same digest returns original safe response without new code/action/events, different digest 409 replay-conflict. For a completed decision receipt, check before rejecting its already-consumed state/version. First executions reserve receipt and mutate under canonical gates; do not introduce an early ledger-lock inversion. Never store raw notes/contacts in logs or generic digest metadata.

## 4\. List and KPI consistency

List items and total derive from one authorized SQL rowset; preserve total on empty pages with an anchor. Pipeline totals, branches and hot-lead counts use the authorized, unfiltered prospect cohort. The actionable pending-approval count additionally rechecks current reviewer routing for each distinct submitter through a bounded batched User Management contract; count the complete eligible population before any paging. Do not claim one SQL aggregate/snapshot for the whole response or perform one remote/provider lookup per request. Apply one total query deadline and return all four genuine counts or 503/4107; typed Authorization unavailability remains 503/2020. evaluatedAt is the evaluation start time, not proof of a single database snapshot across the multi-step read. Approval execution repeats current routing/authority checks under the mutation gates. No cross-request identical-time promise. Search CI\_AS only after verifying deployed collation; escape LIKE metacharacters and parameterize. Revalidate detected hierarchy changes.

## 5\. Workload dependency

No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

## Current User Management routing port

Add User Management-owned read contracts returning ordered ancestry edges with IDs/versions, root anchor and current eligibility witnesses, plus authorized Manager downline cohort. No foreign table access or universal revision-counter claim. Use these inside the shared UOW and canonical gates. routing\_revision is INT; ancestry\_fingerprint is the separate binary witness. Current same eligible reviewer can proceed after full revalidation even if intermediate edges changed. No eligible own root fails closed.

## Implementation reconciliation — 19 October 2026

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

## Actionable-count routing contract

Pipeline totals, branches and hot-lead counts use the authorized, unfiltered prospect cohort. The actionable pending-approval count additionally rechecks current reviewer routing for each distinct submitter through a bounded batched User Management contract; count the complete eligible population before any paging. Do not claim one SQL aggregate/snapshot for the whole response or perform one remote/provider lookup per request. Apply one total query deadline and return all four genuine counts or 503/4107; typed Authorization unavailability remains 503/2020. evaluatedAt is the evaluation start time, not proof of a single database snapshot across the multi-step read. Approval execution repeats current routing/authority checks under the mutation gates.

## Published Tenant read contract

3.6.4.6 Tenant Bank Published Read View [[3.6.4.6. Tenant Bank Published Read View]]. Consumers use the explicit read contract and same SQL UOW where required. This does not authorize underlying Tenant-table writes or establish operational bank-tenancy eligibility. ADR-0006 repository reconciliation is owned by the implementation session.
