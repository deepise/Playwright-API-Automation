---
pageId: "117899511"
title: "3.6.12.3. Approval Routing History"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-19T11:22:28.800Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117899511/3.6.12.3.+Approval+Routing+History"
parentId: "117997611"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.12. Approvals Data Model"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.12.3. Approval Routing History

**Approved design —** 2026-10-18

## 1\. Entity name, owner and purpose

`approval_routing_history` — 3.6.12.3. Approval Routing History. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| routing\_history\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Immutable assignment record |
| approval\_request\_id | UNIQUEIDENTIFIER | NOT NULL FK approval\_requests | Request |
| routing\_revision | INT | NOT NULL CHECK >0 | Unique request revision |
| from\_approver\_user\_id | UNIQUEIDENTIFIER | NULL FK users | NULL initial routing |
| to\_approver\_user\_id | UNIQUEIDENTIFIER | NOT NULL FK users | Server resolved candidate |
| changed\_by | UNIQUEIDENTIFIER | NOT NULL FK users | Trusted creator for initial routing; admin thereafter |
| reason | VARCHAR(40) | NOT NULL CHECK INITIAL\_ROUTING/HIERARCHY\_CHANGED/APPROVER\_INELIGIBLE | Closed routing reason |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| ancestry\_fingerprint | BINARY(32) | NOT NULL | Canonical submitter ancestry/eligibility witness snapshot; not routing\_revision and not authority |

## 3\. Constraints, indexes and lifecycle

UNIQUE(approval\_request\_id,routing\_revision). Initial routing may be recorded by maker but never to self. Explicit reassignment is actual Super Admin + APPROVAL.DECIDE/fresh MFA, resolves server-side from current ancestry and returns conflict when no candidate exists.

Former reviewer loses decision/detail authority immediately when current routing or hierarchy no longer authorizes them. No automatic job silently picks a new reviewer. Pending-list UI surfaces requiresReassignment and privileged routing endpoint; no head returns empty-success approval.

## 4\. Example record / safe projection

```json
{
  "routingRevision": 1,
  "reason": "INITIAL_ROUTING"
}
```

This illustrative projection omits generated IDs/stamps; actual persistence requires every NOT NULL field in the schema. Examples do not relax constraints.

## 5\. Ownership, privacy and transactions

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

## 6\. Migration and seeding

Coordinate the one explicitly open baseline owner. If that baseline has closed, use append-only migrations preserving existing IDs and operational states. Do not reset brownbox\_dev or shared environments. Add cross-module FKs after both tables exist and use NO ACTION. Use DATETIME2(3) UTC defaults; row\_version is server-maintained ROWVERSION, never user-supplied. Referenced rows are retained. No hard-delete API is introduced.

## 7\. Developer tests and release gates

Real SQL tests for required/CHECK/unique/FK constraints, concurrent duplicate registration, admission/decision/routing rollback, one successful replay, role revocation, reviewer/owner deactivation, metadata edits and historical snapshot stability. Parameterized queries, bounded counts and high-volume query plans. No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

## Routing revision and ancestry witness

routing\_revision is a monotonic INT. ancestry\_fingerprint is a separate BINARY(32) canonical ordered hash of ancestry user IDs, reporting-edge IDs/versions and relevant current eligibility/assignment evidence. Save on initial routing and explicit reassignment/history. Never accept this hash from HTTP. Recompute current reviewer under canonical hierarchy/user gates at decision; a changed ancestry with the same eligible reviewer does not itself require reassignment. A different/unavailable reviewer yields5012 for decision and requires explicit resolution. Read endpoints do not update either field.
