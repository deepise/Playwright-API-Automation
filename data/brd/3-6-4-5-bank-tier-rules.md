---
pageId: "118030362"
title: "3.6.4.5. Bank Tier Rules"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-19T11:23:22.785Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118030362/3.6.4.5.+Bank+Tier+Rules"
parentId: "117833939"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.5. Bank Tier Rules

**Approved design —** 2026-10-18

## 1\. Entity name, owner and purpose

`bank_tier_rules` — 3.6.4.5. Bank Tier Rules. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| tier\_rule\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Immutable rule identity |
| scheme\_id | UNIQUEIDENTIFIER | NOT NULL FK bank\_tier\_schemes | Owning version |
| tier\_code | VARCHAR(30) | NOT NULL | Stable within scheme |
| name | NVARCHAR(100) | NOT NULL | Commercial tier display name |
| min\_branches | INT | NOT NULL CHECK >=1 | Inclusive lower bound |
| max\_branches | INT | NULL CHECK >=min\_branches | Inclusive upper bound; NULL means unbounded |
| sort\_order | INT | NOT NULL CHECK >=0 | Display order |

## 3\. Constraints, indexes and lifecycle

UNIQUE(scheme\_id,tier\_code), UNIQUE(scheme\_id,min\_branches). Whole-scheme validation under the catalogue gate requires first min1, strictly contiguous inclusive ranges, no overlaps and exactly one unbounded final range. SQL CHECKs cover local bounds; service+real concurrency tests enforce cross-row coverage.

Seed Tier3 \[1,7\], Tier2 \[8,14\], Tier1 \[15,NULL\]. These are InsightBox commercial tiers, not a statement of regulatory bank classification. Allow future admin-defined tier codes/labels through full scheme publication, maximum20 ranges.

Physical rule rows are append-only and historical tenant references remain valid. No automatic repricing, retrospective target reclassification or mutable per-bank override.

## 4\. Example record / safe projection

```json
{
  "tierCode": "TIER_3",
  "name": "Tier 3",
  "minBranches": 1,
  "maxBranches": 7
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
