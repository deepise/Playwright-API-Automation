---
pageId: "153714690"
title: "3.6.4.7.3. Bank Fact Sheet"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-26T15:03:06.389Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153714690/3.6.4.7.3.+Bank+Fact+Sheet"
parentId: "153550869"
rootPageId: "5079051"
depth: 4
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model","3.6.4.7. Tenant Schema Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.7.3. Bank Fact Sheet

**Approved design — 2026-11-23 (PO). Table built; API and tenant audit drainer not yet built.** The per-tenant table is created by tenant migration 0001 (prisma/tenant-migrations) in each tn\_<n> schema (built in batch 1); the batched audit drainer is still to be built in batch 2. Publication is not code, migration, seed, CI or deployment evidence.

## 1\. Entity name, owner and purpose

`fact_sheet` — 3.6.4.7.3. Owner: Tenant Management. Storage: **every tenant schema**. The facts about a bank that are not available from its core banking system and are entered by its HR Admin, so financial data and dashboards can be interpreted correctly once CBS data arrives. Exactly one row per bank. Head office and CBS platform are not stored here: they remain in Bank Information (tenants, 3.6.4.1) to avoid two sources of truth (PO ruling 2026-11-23).

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| fact\_sheet\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Row identity; a CHECK/unique guard (UX\_fact\_sheet\_single on a constant computed column) keeps one row |
| regulatory\_licence\_number | NVARCHAR(100) | NULL | RBI licence / registration number, trimmed free text |
| registered\_under | NVARCHAR(200) | NULL | Act the bank is registered under |
| regulatory\_tier | VARCHAR(20) | NULL, CK IN ('TIER\_1','TIER\_2','TIER\_3','TIER\_4') | RBI regulatory tier of an urban co-operative bank. Distinct from the commercial Bank Tier, which is derived from branch count |
| scheduled\_status | VARCHAR(20) | NULL, CK IN ('SCHEDULED','NON\_SCHEDULED') | Scheduled status |
| area\_of\_operation | NVARCHAR(200) | NULL | Area of operation, for example a state |
| year\_of\_establishment | SMALLINT | NULL, CK BETWEEN 1800 AND 2100 (the API also refuses a future year) | Year established |
| chairman | NVARCHAR(150) | NULL | Chairman's name |
| ceo\_managing\_director | NVARCHAR(150) | NULL | CEO / Managing Director's name |
| statutory\_auditor | NVARCHAR(200) | NULL | Audit firm name |
| audit\_classification | CHAR(1) | NULL, CK IN ('A','B','C','D') | Audit classification |
| supervisory\_action | VARCHAR(10) | NULL, CK IN ('NONE','PCA','SAF','AID') | Supervisory action framework status |
| fswm | BIT | NULL | Financially Sound and Well Managed; NULL means not yet answered, not false |
| updated\_by | UNIQUEIDENTIFIER | NULL (no foreign key) | Trusted last editor; NULL for the empty initial row |
| updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Server-generated | Concurrency stamp; the basis of the strong ETag |

## 3\. Constraints, indexes and lifecycle

All value columns are nullable because the HR Admin completes the sheet gradually; an empty sheet is valid. The single row is created empty by the provisioning migration, so a read never needs to distinguish no row from no data. No hard delete and no status column. An update is a partial update: an omitted field is unchanged, an explicit null clears a field. An exact no-op update leaves updated\_at and the version unchanged. Enumerations are closed sets held in the module constants page; a new value needs a migration and a constants change.

## 4\. Example record

```json
{
  "regulatoryTier": "TIER_2",
  "scheduledStatus": "SCHEDULED",
  "registeredUnder": "Multi-State Co-operative Societies Act, 2002",
  "areaOfOperation": "Maharashtra",
  "yearOfEstablishment": 1998,
  "auditClassification": "A",
  "supervisoryAction": "NONE",
  "fswm": true,
  "regulatoryLicenceNumber": null
}
```

## 5\. Ownership, privacy and transactions

Written only by Tenant Management on behalf of the bank's HR Admin (or a Super Admin) through the Update Fact Sheet API. Names of the chairman, CEO and auditor are business contact data: confidential, never written to logs or generic Audit metadata; Audit records the event, the changed field names and the new version only. One explicit READ COMMITTED tenant-schema unit of work; optimistic concurrency on row\_version (If-Match only: Update Fact Sheet takes no Idempotency-Key, so no idempotency receipt is written). The audit row is written to the tenant-schema audit\_outbox (3.6.4.7.6) in the same transaction and reaches the shared audit pipeline through the batched tenant drainer. No shared-schema write in the same transaction (3.6.4.7 section 5).

## 6\. Migration and seeding

Created by tenant migration 0001 (3.6.4.7.2) inside each schema, with one empty row. No data migration: banks enter the values.

## 7\. Developer tests and release gates

Real SQL tests for each CHECK, the single-row guard, partial update and explicit-null clearing, no-op update, stale version, and a cross-tenant isolation test (a caller of tenant A cannot read or update tenant B's sheet).
