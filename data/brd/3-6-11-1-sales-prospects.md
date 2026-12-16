---
pageId: "118095954"
title: "3.6.11.1. Sales Prospects"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-06T04:29:07.893Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118095954/3.6.11.1.+Sales+Prospects"
parentId: "117866706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.11. Sales CRM Data Model"]
modules: ["sales-prospects"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.11.1. Sales Prospects

**Approved design —** 2026-10-18

notee0714b721a3dpanel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds index `IX_sales_prospects_proposed_owner` and the owner versus proposed-owner obligation rules read by [3.5.11.I1 Sales User Obligations](/wiki/spaces/IB/pages/133365763/3.5.11.I1.+Sales+User+Obligations+Contract+Specification). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

> **Info**
>
> **Amendment** 2026-12-06

## 1\. Entity name, owner and purpose

`sales_prospects` — 3.6.11.1. Sales Prospects. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| prospect\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | CRM aggregate |
| tenant\_id | UNIQUEIDENTIFIER | NOT NULL UNIQUE FK tenants | One prospect for permanent bank identity |
| lead\_source\_id | UNIQUEIDENTIFIER | NOT NULL FK sales\_lead\_sources | Selected active source |
| lead\_rating | VARCHAR(10) | NOT NULL CHECK HOT/WARM/COLD | Fixed code |
| admission\_state | VARCHAR(20) | NOT NULL CHECK PENDING\_REVIEW/ACCEPTED/REJECTED/WITHDRAWN | Separate review dimension |
| sales\_stage | VARCHAR(30) | NULL | NULL before approval; once ACCEPTED, one of the eleven stages: NEW (initial), CONTACTED, DEMO\_REQUESTED, PROPOSAL\_SENT, UNDER\_NEGOTIATION, SUBSCRIPTION\_REQUESTED, SUBSCRIBED, LIVE, LOST, ON\_HOLD, REJECTED (CK\_sales\_prospects\_admission\_shape). SUBSCRIBED is set by Confirm Payment, LIVE by the bank HR Admin's first successful sign-in. Prospect status (PROSPECT, ACTIVE, INACTIVE, ON\_HOLD, LOST) is derived from this column and never stored. |
| owner\_user\_id | UNIQUEIDENTIFIER | NULL FK users | Current effective personal owner |
| proposed\_owner\_user\_id | UNIQUEIDENTIFIER | NULL FK users | Pending Executive proposal, not a grant |
| submission\_revision | INT | NOT NULL DEFAULT 1 CHECK >0 | Increment on resubmission |
| current\_approval\_request\_id | UNIQUEIDENTIFIER | NULL FK approval\_requests | Latest review attempt; FK added after both tables |
| archived\_at | DATETIME2(3) | NULL | Independent archive dimension |
| archived\_by | UNIQUEIDENTIFIER | NULL FK users | Trusted actor |
| archive\_reason | NVARCHAR(500) | NULL | Restricted note |
| created\_by | UNIQUEIDENTIFIER | NOT NULL FK users | Immutable provenance |
| updated\_by | UNIQUEIDENTIFIER | NOT NULL FK users | Trusted actor |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Nullable declaration where required by the existing Prisma/SQL Server mapping; server-generated | tp1 and owner-generation input |

## 3\. Constraints, indexes and lifecycle

CHECK pending/rejected/withdrawn implies owner NULL and stage NULL; ACCEPTED implies sales\_stage is one of the eleven stages above (IB-51: SUBSCRIBED added; originally BACKLOG only). Pending requires a current request and proposed owner=creator through owning policy. Archive fields all NULL or all non-NULL; only ACCEPTED can archive.

Creation/resubmission, admission, ownership and any future owner-affecting changes update the CRM version under user/hierarchy/record gates. No fake target FK, follow-up timestamp or zero workload column is introduced. Existing targets would require real adapter before deployment.

Indexes(admission\_state,archived\_at,created\_at DESC,prospect\_id) INCLUDE(tenant\_id,owner\_user\_id,lead\_rating,lead\_source\_id,created\_by); (owner\_user\_id,admission\_state,prospect\_id); (created\_by,admission\_state,prospect\_id); Release 1 (2026-10-28): IX\_sales\_prospects\_proposed\_owner (proposed\_owner\_user\_id,admission\_state). Combined list joins filter within authorized cohort before count/page.

Current owner NULL is Unassigned, not created\_by or proposed owner. No previous-owner access extension is implemented by this slice; later transfer history contract must explicitly add its scoped policy.

## 4\. Example record / safe projection

```json
{
  "admissionState": "PENDING_REVIEW",
  "ownerUserId": null,
  "proposedOwnerUserId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
  "submissionRevision": 1,
  "salesStage": null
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

## Pending-approval relationship enforcement

PENDING\_REVIEW requires a linked current approval request and a proposed owner at successful unit-of-work completion. This is a service/UOW invariant verified before commit and by tests, not a row-local SQL CHECK across the cyclic creation sequence. Foreign keys, state enums and applicable row-local checks still apply.

## Release 1 amendment: owner and proposed-owner obligations —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. Not built.

- **New index** `IX_sales_prospects_proposed_owner (proposed_owner_user_id, admission_state)`, in the single append-only migration `<timestamp>_r1_user_lifecycle`. No column changes.

- `PROSPECT_OWNER` (current effective ownership): `owner_user_id` = the user, `admission_state = ACCEPTED`, `archived_at IS NULL`.

- `PROPOSED_PROSPECT_OWNER` (a pending proposal): `proposed_owner_user_id` = the user, `admission_state = PENDING_REVIEW`. This is not ownership and is never labelled or counted as ownership.

- Both relations are obligations that refuse Deactivate User (409/3029). They are read only through 3.5.11.I1 (`lockAndCount`, `listAssignedBanks`); User Management never reads this table.

- Every writer that sets `owner_user_id` or `proposed_owner_user_id` for a user takes the Sales CRM owner lock `sales-crm:owner:<userId>` for that user, so assignment or proposal and deactivation are serialized.

- My Team's `assignedTenants` KPI is unchanged: accepted, non-archived prospects with effective ownership only.
