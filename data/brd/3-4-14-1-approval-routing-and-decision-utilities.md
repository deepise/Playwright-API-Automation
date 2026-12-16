---
pageId: "117899545"
title: "3.4.14.1. Approval Routing and Decision Utilities"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-02T03:32:34.992Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117899545/3.4.14.1.+Approval+Routing+and+Decision+Utilities"
parentId: "118095937"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.14. Approvals Service"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.14.1. Approval Routing and Decision Utilities

**Approved design —** 2026-10-18

## 1\. Trusted application contracts

```typescript
interface ApprovalPort {
 submitInTransaction(uow:SqlUnitOfWork,input:TrustedProspectSubmission):Promise<ApprovalReference>;
 decideInTransaction(uow:SqlUnitOfWork,input:AuthorizedDecision):Promise<DecisionResult>;
 cancelInTransaction(uow:SqlUnitOfWork,input:AuthorizedMakerWithdrawal):Promise<DecisionResult>;
}
// No generic POST /approvals with arbitrary action/payload.
// Future request types require registered typed owning adapters.
```

## 2\. Reviewer routing

Executive review routes to the nearest currently eligible Sales Head in the submitter's authoritative reporting ancestry, skipping ineligible Heads; if none, the actual eligible Super Admin root. No Manager/unrelated Head substitution. No reviewer equals submitter. No eligible reviewer refuses submission atomically. Store the resolved assignment and routing revision; before decision recompute current ancestry/eligibility. If routing changed, block with routing-changed conflict until an explicit audited reassignment. A Head may not approve a different branch merely because the pipeline is globally readable. Current grants and fresh MFA are mandatory at decision.

## 3\. Read disclosure

APPROVAL.READ plus maker ownership, currently entitled assigned-reviewer scope or actual Super Admin oversight. Pipeline-global visibility is not approval detail/decision authority. Unauthorized/missing request returns404/5001 after entry authority. Recheck subject owner adapter; no raw payload field. Archived/withdrawn snapshots remain history only to currently authorized readers.

## 4\. Single commit

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Create/decide/withdraw/resubmit/archive/restore/catalogue-create/tier-publish use required Idempotency-Key (1–100 ASCII letters/digits/.\_:-), scoped by actor+operation+resource. Persist only successful response receipt in the existing shared SQL replay ledger for 24 hours (max168). Recheck current actor authority/fresh MFA before replay; same digest returns original safe response without new code/action/events, different digest 409 replay-conflict. For a completed decision receipt, check before rejecting its already-consumed state/version. First executions reserve receipt and mutate under canonical gates; do not introduce an early ledger-lock inversion. Never store raw notes/contacts in logs or generic digest metadata.

## 5\. Notification outbox

Write effects in same UOW, dispatch after commit via module-bound Notifications client. Only requestId variable, permitted recipient and approved existing templates. Notification outage never decides a request or grants permission.

## Current User Management routing port

Add User Management-owned read contracts returning ordered ancestry edges with IDs/versions, root anchor and current eligibility witnesses, plus authorized Manager downline cohort. No foreign table access or universal revision-counter claim. Use these inside the shared UOW and canonical gates. routing\_revision is INT; ancestry\_fingerprint is the separate binary witness. Current same eligible reviewer can proceed after full revalidation even if intermediate edges changed. No eligible own root fails closed.

## Implementation reconciliation — 19 October 2026

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

## Published Tenant read contract

3.6.4.6 Tenant Bank Published Read View [[3.6.4.6. Tenant Bank Published Read View]]. Consumers use the explicit read contract and same SQL UOW where required. This does not authorize underlying Tenant-table writes or establish operational bank-tenancy eligibility. ADR-0006 repository reconciliation is owned by the implementation session.

## Decision authority and preconditions

Processing precedence: authenticate the unrestricted session; enforce entry permission and required fresh MFA; validate required precondition headers; perform scoped lookup; then compare authoritative versions/state under the canonical gates. Malformed JSON and stateless parsing retain shared middleware behaviour. Do not move resource-oriented precondition checks ahead of authority to conform to an implementation shortcut. Missing If-Match/Idempotency-Key uses 428/5010, malformed supplied headers use 400/0001; unauthorized/stale-MFA actors retain 403/2008 or 403/2009.

The reviewer must remain eligible under the central routing policy. Historical assignment to a final request does not provide perpetual read scope. A visible request does not entitle a nonassigned Super Admin to decide it.
