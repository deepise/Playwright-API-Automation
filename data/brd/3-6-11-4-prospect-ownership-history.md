---
pageId: "118161458"
title: "3.6.11.4. Prospect Ownership History"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-26T15:58:37.412Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118161458/3.6.11.4.+Prospect+Ownership+History"
parentId: "117866706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.11. Sales CRM Data Model"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.11.4. Prospect Ownership History

**Approved design —** 2026-10-18

**Approved amendment —** 2026-10-26

## 1\. Entity name, owner and purpose

`sales_prospect_ownership_history` — 3.6.11.4. Prospect Ownership History. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| ownership\_history\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Immutable transition |
| prospect\_id | UNIQUEIDENTIFIER | NOT NULL FK sales\_prospects | Owning bank prospect |
| from\_owner\_user\_id | UNIQUEIDENTIFIER | NULL FK users | NULL for first assignment |
| to\_owner\_user\_id | UNIQUEIDENTIFIER | NOT NULL FK users | Eligible actual owner |
| reason | VARCHAR(30) | NOT NULL CHECK INITIAL\_ASSIGNMENT/APPROVAL\_ASSIGNMENT/MANUAL\_ASSIGNMENT | INITIAL\_ASSIGNMENT at create (3.5.11.1), APPROVAL\_ASSIGNMENT at approval activation, MANUAL\_ASSIGNMENT for post-creation assignment or transfer (3.5.11.10) |
| approval\_request\_id | UNIQUEIDENTIFIER | NULL FK approval\_requests | Required for APPROVAL\_ASSIGNMENT; NULL for INITIAL\_ASSIGNMENT and MANUAL\_ASSIGNMENT |
| actor\_user\_id | UNIQUEIDENTIFIER | NOT NULL FK users | Trusted deciding/creating/assigning actor |
| correlation\_id | UNIQUEIDENTIFIER | NOT NULL | Trace |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |

## 3\. Constraints, indexes and lifecycle

CHECK from\_owner\_user\_id IS NULL OR from\_owner\_user\_id<>to\_owner\_user\_id; approval provenance shape matches reason (CK\_sales\_prospect\_ownership\_history\_provenance: APPROVAL\_ASSIGNMENT requires approval\_request\_id; INITIAL\_ASSIGNMENT and MANUAL\_ASSIGNMENT require it NULL). One transition per actual assignment, same UOW as owner mutation, no row for unassigned/pending/replay or for a no-op manual assignment to the current owner.

Index(prospect\_id,created\_at,ownership\_history\_id), index(to\_owner\_user\_id,created\_at). This initial history is not the complete deactivation transfer/target model. Future transfer reasons and item history require that design; do not claim user deactivation is unblocked. MANUAL\_ASSIGNMENT is a single-prospect, user-initiated change and is not a deactivation hand-over.

## 4\. Example record / safe projection

```json
{
  "reason": "APPROVAL_ASSIGNMENT",
  "fromOwnerUserId": null
}
```

This illustrative projection omits generated IDs/stamps; actual persistence requires every NOT NULL field in the schema. Examples do not relax constraints.

## 5\. Ownership, privacy and transactions

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

## 6\. Migration and seeding

Coordinate the one explicitly open baseline owner. If that baseline has closed, use append-only migrations preserving existing IDs and operational states. Do not reset brownbox\_dev or shared environments. Add cross-module FKs after both tables exist and use NO ACTION. Use DATETIME2(3) UTC defaults; row\_version is server-maintained ROWVERSION, never user-supplied. Referenced rows are retained. No hard-delete API is introduced. The reason and provenance CHECK constraints accept MANUAL\_ASSIGNMENT in the open baseline migration 20261017120000\_baseline; no separate migration exists. The baseline needs DBA review before deployment.

## 7\. Developer tests and release gates

Real SQL tests for required/CHECK/unique/FK constraints, concurrent duplicate registration, admission/decision/routing rollback, one successful replay, role revocation, reviewer/owner deactivation, metadata edits and historical snapshot stability. Parameterized queries, bounded counts and high-volume query plans. No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.
