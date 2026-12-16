---
pageId: "118030379"
title: "3.6.12.2. Approval Decision History"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-19T11:23:24.709Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118030379/3.6.12.2.+Approval+Decision+History"
parentId: "117997611"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.12. Approvals Data Model"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.12.2. Approval Decision History

**Approved design —** 2026-10-18

## 1\. Entity name, owner and purpose

`approval_decisions` — 3.6.12.2. Approval Decision History. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| approval\_decision\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Immutable terminal record |
| approval\_request\_id | UNIQUEIDENTIFIER | NOT NULL UNIQUE FK approval\_requests | At most one terminal decision |
| decision | VARCHAR(12) | NOT NULL CHECK APPROVED/REJECTED/CANCELLED | Outcome |
| actor\_user\_id | UNIQUEIDENTIFIER | NOT NULL FK users | Trusted reviewer or withdrawing maker |
| reason\_code | VARCHAR(40) | NULL | Required fixed rejection reason, optional cancel code |
| review\_note | NVARCHAR(500) | NULL | Required for rejection OTHER; restricted personal/business text |
| subject\_revision | INT | NOT NULL CHECK >0 | Exact revision reviewed |
| routing\_revision | INT | NOT NULL CHECK >0 | Exact assignment reviewed |
| correlation\_id | UNIQUEIDENTIFIER | NOT NULL | Trace |
| decided\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |

## 3\. Constraints, indexes and lifecycle

Reject reasons INVALID\_DETAILS, DUPLICATE\_BANK, OUTSIDE\_BUSINESS\_SCOPE, OTHER. Reject always requires a nonblank reviewNote 1–500 characters; OTHER is not a way to omit details. Approve optional reviewNote. Cancel via withdrawal records SUBMITTER\_WITHDRAWAL.

Unique request decision resolves concurrent approve/reject/withdraw with one winner. Exact receipt replay creates no second record; non-replay terminal mutation returns 409/5002. Decision notes never enter generic Audit metadata.

## 4\. Example record / safe projection

```json
{
  "decision": "REJECTED",
  "reasonCode": "INVALID_DETAILS",
  "reviewNote": "Please correct the registration details."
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

## Rejection notes

Every REJECTED decision requires a nonblank trimmed reviewNote within the published length bound, for every rejection reason, including OTHER. Other decision kinds retain their documented nullable note rules.
