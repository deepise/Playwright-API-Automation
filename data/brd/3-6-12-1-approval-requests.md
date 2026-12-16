---
pageId: "117964880"
title: "3.6.12.1. Approval Requests"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-31T21:12:49.341Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117964880/3.6.12.1.+Approval+Requests"
parentId: "117997611"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.12. Approvals Data Model"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.12.1. Approval Requests

**Approved design —** 2026-10-18

## 1\. Entity name, owner and purpose

`approval_requests` — 3.6.12.1. Approval Requests. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| approval\_request\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Review identity |
| request\_type | VARCHAR(50) | NOT NULL CHECK PROSPECT\_CREATE / TARGET\_REASSIGNMENT | Registered adapter; no arbitrary action string (CK\_approval\_requests\_request\_type) |
| subject\_id | UNIQUEIDENTIFIER | NOT NULL FK sales\_prospects | Prospect subject; for TARGET\_REASSIGNMENT the prospect id of the target's prospect (a prospect has at most one OPEN target), so the foreign key is kept (My Page C1) |
| subject\_revision | INT | NOT NULL CHECK >0 | Reviewed submission revision; for TARGET\_REASSIGNMENT the next sequence number for that request type and subject, starting at 1 |
| subject\_digest | BINARY(32) | NOT NULL | Canonical submitted business facts/reference rule snapshot; no raw JSON. For TARGET\_REASSIGNMENT the SHA-256 of (target id, current assignee, proposed assignee) |
| requested\_by | UNIQUEIDENTIFIER | NOT NULL FK users | Maker |
| assigned\_approver\_user\_id | UNIQUEIDENTIFIER | NOT NULL FK users | Resolved reviewer |
| status | VARCHAR(12) | NOT NULL DEFAULT PENDING CHECK PENDING/APPROVED/REJECTED/CANCELLED | Decision state |
| routing\_revision | INT | NOT NULL DEFAULT 1 CHECK >0 | Increment on explicit reassignment |
| submitted\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| decided\_at | DATETIME2(3) | NULL | Terminal instant |
| decided\_by | UNIQUEIDENTIFIER | NULL FK users | Decision actor; cancel by maker, except that a CANCELLED TARGET\_REASSIGNMENT request is recorded against whoever changed the target (reason TARGET\_CHANGED) |
| row\_version | ROWVERSION | Nullable declaration where required by the existing Prisma/SQL Server mapping; server-generated | ap1 input |
| ancestry\_fingerprint | BINARY(32) | NOT NULL | Canonical submitter ancestry/eligibility witness snapshot; not routing\_revision and not authority |

## 3\. Constraints, indexes and lifecycle

CHECK assigned\_approver\_user\_id<>requested\_by; decision state/timestamp/actor shape; UNIQUE(request\_type,subject\_id,subject\_revision). Filtered UNIQUE(subject\_id) WHERE status='PENDING'. All FKs NO ACTION; create cyclic prospect/request links through nullable CRM current request, then attach before commit.

Index(assigned\_approver\_user\_id,status,submitted\_at DESC,approval\_request\_id), index(requested\_by,status,submitted\_at DESC,approval\_request\_id). No raw client payload, assignee policy or authority JSON. subject\_digest canonical facts use frozen tier-rule identity; mutable metadata labels do not silently replace reviewed facts.

**TARGET\_REASSIGNMENT (My Page).** No Approvals table other than the checks changes. CK\_approval\_requests\_request\_type allows PROSPECT\_CREATE and TARGET\_REASSIGNMENT (migration 20261031090000\_my\_page). CK\_approval\_requests\_decision\_shape lets a CANCELLED TARGET\_REASSIGNMENT request be decided by anyone (a prospect request is still cancelled only by its maker), and CK\_approval\_decisions\_reason\_shape accepts the cancel reason TARGET\_CHANGED (migration 20261031110000\_approvals\_target\_reassignment). The filtered UNIQUE(subject\_id) WHERE status='PENDING' gives one pending request per prospect, hence per target (a prospect with an open target cannot also be a pending PROSPECT\_CREATE). The proposed assignee and the reason are not stored here: they live in the Sales CRM-owned table sales\_target\_reassignment\_requests, read only through the typed port.

Approval is executed atomically with the CRM admitted state and owner history. There is no APPROVED-but-unapplied eventual business transition in this SQL slice. An explicit future external-module adapter needs its own durable orchestration design before registration.

## 4\. Example record / safe projection

```json
{
  "requestType": "PROSPECT_CREATE",
  "subjectRevision": 1,
  "status": "PENDING",
  "routingRevision": 1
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

## SQL Server rowversion compatibility

Retain the integrated repository's nullable Prisma/SQL Server rowversion declaration where required by provider limitations. The value remains server-generated and logically required for a persisted entity's version contract: no client writes, synthetic zero or null-as-valid-version. Verify actual SQL metadata/generated values in fresh-database tests. Missing stamp is an integrity/availability failure before ETag issuance/comparison, never a concurrency bypass. Do not change unrelated tables merely to normalize declarations.

## Change note (2026-11-01, My Page)

Added the request type TARGET\_REASSIGNMENT with its subject mapping (docs/decisions/2026-10-31-my-page.md M9, C1 and C14; ADR-0064) and the cancellation checks. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.
