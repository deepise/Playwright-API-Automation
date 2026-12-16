---
pageId: "118161441"
title: "3.6.4.4. Bank Tier Schemes"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-19T11:24:23.251Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118161441/3.6.4.4.+Bank+Tier+Schemes"
parentId: "117833939"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.4. Bank Tier Schemes

**Approved design —** 2026-10-18

## 1\. Entity name, owner and purpose

`bank_tier_schemes` — 3.6.4.4. Bank Tier Schemes. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| scheme\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Version identity |
| version\_number | INT | NOT NULL UNIQUE CHECK >0 | Serialized monotonic commercial-policy version |
| status | VARCHAR(10) | NOT NULL CHECK ACTIVE/RETIRED | One active complete scheme |
| published\_by | UNIQUEIDENTIFIER | NULL FK users | NULL seed |
| published\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Nullable declaration where required by the existing Prisma/SQL Server mapping; server-generated | ts1 input |

## 3\. Constraints, indexes and lifecycle

Filtered UNIQUE(status) WHERE status='ACTIVE'. Publish locks one shared tier-catalogue gate, checks previous ts1 If-Match and inserts new scheme/rules while retiring old in one UOW. Never edit old rule rows.

Version identity is not a price/subscription contract. Existing tenant tier\_rule\_id stays pinned. New schemes affect subsequent submissions only; pending resubmission chooses the then-current scheme and creates a new review revision. Approval does not silently recalculate a reviewed tier.

Index(published\_at DESC,scheme\_id). No future-effective scheduler is introduced. First seed is complete version1; ordinary seed reruns never reactivate version1 or overwrite admin schemes.

## 4\. Example record / safe projection

```json
{
  "versionNumber": 1,
  "status": "ACTIVE"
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

## SQL Server rowversion compatibility

Retain the integrated repository's nullable Prisma/SQL Server rowversion declaration where required by provider limitations. The value remains server-generated and logically required for a persisted entity's version contract: no client writes, synthetic zero or null-as-valid-version. Verify actual SQL metadata/generated values in fresh-database tests. Missing stamp is an integrity/availability failure before ETag issuance/comparison, never a concurrency bypass. Do not change unrelated tables merely to normalize declarations.
