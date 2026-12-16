---
pageId: "117997629"
title: "3.6.4.1. Tenants and Bank Identity"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-11-23T19:58:50.023Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117997629/3.6.4.1.+Tenants+and+Bank+Identity"
parentId: "117833939"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.1. Tenants and Bank Identity

**Approved design —** 2026-10-18

## 1\. Entity name, owner and purpose

`tenants` — 3.6.4.1. Tenants and Bank Identity. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| tenant\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Permanent internal identity; preserve existing real tenant IDs |
| tenant\_code | VARCHAR(32) | NOT NULL UNIQUE | Immutable TEN- sequence code |
| bank\_name | NVARCHAR(200) | NOT NULL | Trimmed bank name; duplicates allowed by name |
| registration\_number | NVARCHAR(100) | NOT NULL | Original display registration |
| normalized\_registration\_number | NVARCHAR(100) | NOT NULL UNIQUE | Trim, Unicode NFC, uppercase; retain internal punctuation/spaces |
| bank\_type\_id | UNIQUEIDENTIFIER | NOT NULL FK tenant\_catalogue\_entries | Must be ACTIVE BANK\_TYPE on creation |
| head\_office\_location | NVARCHAR(200) | NOT NULL | User-entered location description, not ownership |
| website | NVARCHAR(2048) | NULL | Validated absolute http/https URL; no credentials; no server fetch |
| street\_address | NVARCHAR(500) | NULL | Address text; optional (PO ruling D9); tenant creation stores null |
| state\_id | UNIQUEIDENTIFIER | NOT NULL FK geographic\_subdivisions | Active Indian state/UT |
| city | NVARCHAR(100) | NOT NULL | User entered |
| district | NVARCHAR(100) | NULL | User entered; optional (PO ruling D9) |
| pin\_code | CHAR(6) | NULL | Optional (PO ruling D9); when present, six digits, first 1–9; syntax only, no inferred address |
| branch\_count | INT | NOT NULL CHECK 1..1000000 | Number of branches, drives commercial tier |
| employee\_count | INT | NULL CHECK 0..100000000 | Optional declared workforce |
| tier\_rule\_id | UNIQUEIDENTIFIER | NOT NULL FK bank\_tier\_rules | Classification rule frozen at submission |
| core\_banking\_solution\_id | UNIQUEIDENTIFIER | NULL FK tenant\_catalogue\_entries | Optional (PO ruling D9); when present, must be ACTIVE CBS |
| existing\_mis\_solution | NVARCHAR(500) | NULL | Optional free text |
| organisation\_status | VARCHAR(30) | NOT NULL DEFAULT PROSPECT | Values PROSPECT, ACTIVE, INACTIVE (CK\_tenants\_organisation\_status); built locally 2026-11-01 (slice 1, commit a8a463b; see the Tenant lifecycle section below). Not pushed, not deployed, GitHub CI not run. |
| created\_by | UNIQUEIDENTIFIER | NOT NULL FK users | Trusted creator |
| updated\_by | UNIQUEIDENTIFIER | NOT NULL FK users | Trusted actor |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Nullable declaration where required by the existing Prisma/SQL Server mapping; server-generated | Provider concurrency stamp |

## 3\. Constraints, indexes and lifecycle

All FKs use NO ACTION; no cascade delete. Global unique normalized registration, including pending/rejected/archived records; resubmission reuses the same bank/code. Existing mock slug is not an onboarding key or authorization scope; do not fabricate/duplicate an existing tenant while migrating.

SQL BIGINT SEQUENCE tenant\_code\_seq START WITH 1001 INCREMENT BY 1 NO CYCLE. Server formats TEN-<value>, never MAX/COUNT+1; gaps allowed and never reset/recycle. Catch unique registration collision as 409/4102 at the CRM boundary.

Lookup validates BANK\_TYPE/CBS discriminator in the owning catalogue port under catalogue coordination, in addition to FK existence. Store a frozen tier rule reference from the active complete scheme under lock. No branch-row creation from branch\_count.

Indexes: UX\_tenants\_code(tenant\_code); UX\_tenants\_registration(normalized\_registration\_number); IX\_tenants\_name(bank\_name,tenant\_id); IX\_tenants\_state\_type(state\_id,bank\_type\_id,tenant\_id) INCLUDE(branch\_count,tier\_rule\_id). Measure literal contains-search plans before exposure.

## 4\. Example record / safe projection

```json
{
  "tenantCode": "TEN-1001",
  "bankName": "Example Urban Bank",
  "registrationNumber": "REG-2001-MH",
  "branchCount": 7,
  "organisationStatus": "PROSPECT"
}
```

This illustrative projection omits generated IDs/stamps; actual persistence requires every NOT NULL field in the schema. Examples do not relax constraints.

## 5\. Ownership, privacy and transactions

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

## 6\. Migration and seeding

Coordinate the one explicitly open baseline owner. If that baseline has closed, use append-only migrations preserving existing IDs and operational states. Do not reset brownbox\_dev or shared environments. Add cross-module FKs after both tables exist and use NO ACTION. Use DATETIME2(3) UTC defaults; row\_version is server-maintained ROWVERSION, never user-supplied. Referenced rows are retained. No hard-delete API is introduced.

## 7\. Developer tests and release gates

Real SQL tests for required/CHECK/unique/FK constraints, concurrent duplicate registration, admission/decision/routing rollback, one successful replay, role revocation, reviewer/owner deactivation, metadata edits and historical snapshot stability. Parameterized queries, bounded counts and high-volume query plans. No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

## SQL Server rowversion compatibility

Retain the integrated repository's nullable Prisma/SQL Server rowversion declaration where required by provider limitations. The value remains server-generated and logically required for a persisted entity's version contract: no client writes, synthetic zero or null-as-valid-version. Verify actual SQL metadata/generated values in fresh-database tests. Missing stamp is an integrity/availability failure before ETag issuance/comparison, never a concurrency bypass. Do not change unrelated tables merely to normalize declarations.

## Published Tenant read contract

3.6.4.6 Tenant Bank Published Read View [[3.6.4.6. Tenant Bank Published Read View]]. Consumers use the explicit read contract and same SQL UOW where required. This does not authorize underlying Tenant-table writes or establish operational bank-tenancy eligibility. ADR-0006 repository reconciliation is owned by the implementation session.

## Tenant lifecycle (Active Clients) - built locally, not pushed, not deployed

**Built locally on feat/active-clients (slice 1, commit a8a463b; Edit Client's revision slice 4, commit 75d900b); not pushed, not deployed, GitHub CI not run.** Source: docs/decisions/2026-11-01-active-clients.md (A2, A3, A5; PO-approved 2026-11-01), ADR-0065. Validated locally on disposable databases only. This section governs over the current-state text above (the organisation\_status row there no longer says only PROSPECT is written).

Migration as built: 20261101110000\_tenant\_lifecycle (append-only, after 20261101100000\_notification\_audience\_external\_email; the design named 20261101090000, a slot before an already committed migration; run on a disposable database only).

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| organisation\_status | VARCHAR(30) | NOT NULL DEFAULT PROSPECT (existing column) | Gains exactly two values: ACTIVE and INACTIVE; PROSPECT stays. Gets CK\_tenants\_organisation\_status (it had no CHECK). |
| activated\_at | DATETIME2(3) | NULL (new) | Set once on first activation, immutable afterwards. NULL while PROSPECT. |
| inactivated\_at | DATETIME2(3) | NULL (new) | Set on deactivation, cleared on restore. |

### Status values and transitions

| From | To | Caused by | Where |
| --- | --- | --- | --- |
| PROSPECT | ACTIVE | Confirm Payment | In the Confirm Payment transaction, TENANT\_LIFECYCLE\_PORT.activate |
| PROSPECT | ACTIVE | One-time backfill | Migration data step |
| ACTIVE | INACTIVE | Deactivate Client, Super Admin | TENANT\_LIFECYCLE\_PORT.deactivate |
| INACTIVE | ACTIVE | Restore Client, Super Admin | TENANT\_LIFECYCLE\_PORT.restore |

There is no way back to PROSPECT, no PROSPECT to INACTIVE, and no other writer (Tenant Management owns every transition). Each transition is a conditional UPDATE ... WHERE organisation\_status = <from>; a lost race is a typed refusal, never a double write. ARCHIVED is UI wording and an input alias only; it is never stored or returned.

### Constraints and indexes (designed)

- CK\_tenants\_organisation\_status: organisation\_status IN ('PROSPECT','ACTIVE','INACTIVE') (built).

- CK\_tenants\_lifecycle\_shape: PROSPECT has both activated\_at and inactivated\_at NULL; ACTIVE has activated\_at and no inactivated\_at; INACTIVE has both (built).

- IX\_tenants\_organisation\_status (organisation\_status, tenant\_id) INCLUDE (activated\_at) (built).

- No new column on sales\_prospects, no new table, no view change: tenant\_bank\_projection already exposes organisation\_status, so the ADR-0006 published-view contract test is untouched.

### Backfill (one time, append-only)

Banks already LIVE when this ships become ACTIVE, otherwise they vanish from both the pipeline and Active Clients. The migration runs the data step before it adds the CHECK constraints:

```sql
UPDATE t SET organisation_status = 'ACTIVE', activated_at = COALESCE(c.completed_at, SYSUTCDATETIME())
FROM tenants t
JOIN sales_prospects p ON p.tenant_id = t.tenant_id AND p.sales_stage = 'LIVE'
CROSS APPLY (SELECT MAX(completed_at) AS completed_at FROM sales_targets g
             WHERE g.prospect_id = p.prospect_id AND g.status = 'COMPLETED' AND g.payment_state = 'CONFIRMED') c
WHERE t.organisation_status = 'PROSPECT' AND c.completed_at IS NOT NULL;
```

Idempotent (a second run matches nothing); sets no updated\_by (the confirming Super Admin is already in sales\_targets.payment\_confirmed\_by); writes no audit event (the history is the original TARGET\_PAYMENT\_CONFIRMED). A LIVE prospect without a confirmed completed target is left PROSPECT and reported by the preflight query shipped with the migration, which also reports how many rows will change. PO answer 2026-11-01 (A26): no LIVE bank exists in dev, QA or UAT, so the backfill is a no-op there; the preflight count stays in the release runbook and must report zero before the migration runs on any environment.

### Related indexes owned by Sales CRM (same migration)

Both are provisional: confirm with the execution plan on the gate database and drop any the plan does not use. Defined on 3.6.11.8 Active Clients Read Indexes: IX\_sales\_targets\_completed and IX\_sales\_prospects\_live.

### Audit and lock

Tenant Management audit events BANK\_ACTIVATED, BANK\_DEACTIVATED, BANK\_RESTORED (slice 1) and BANK\_UPDATED (slice 4) (resource type TENANT). Lock tenants:lifecycle:<tenantId> (lower-cased id, Exclusive): built as item 3 of the canonical lock order (design label 2a), between the user security gates and user-management:department-catalogue; the later steps are renumbered 4 to 14 (see 3.3.1.3).
