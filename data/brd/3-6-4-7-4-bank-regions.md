---
pageId: "153747467"
title: "3.6.4.7.4. Bank Regions"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-11-24T09:28:35.079Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153747467/3.6.4.7.4.+Bank+Regions"
parentId: "153550869"
rootPageId: "5079051"
depth: 4
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model","3.6.4.7. Tenant Schema Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.7.4. Bank Regions

**Approved design — 2026-11-23 (PO). Implemented in batch 1 (local gate only; not deployed) (tables and constraints only; APIs not started).** Publication is not code, migration, seed, CI or deployment evidence.

## 1\. Entity name, owner and purpose

`regions` — 3.6.4.7.4. Owner: Tenant Management. Storage: **every tenant schema**. The bank's own regions, maintained by its HR Admin, one by one or by CSV import. A Regional Manager is assigned to regions, and every branch belongs to exactly one region (3.6.4.7.5).

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| region\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Permanent internal id; the value shared scope rows (REGION) point at |
| region\_code | NVARCHAR(30) | NOT NULL UNIQUE, CHECK non-empty and only uppercase letters A-Z, digits, hyphen and underscore | User-entered code such as REG-01; trimmed, uppercased, 1-30 of letters, digits, hyphen and underscore. The CSV import key; immutable after creation |
| region\_name | NVARCHAR(150) | NOT NULL UNIQUE | Display name, trimmed; unique per bank (case-insensitive under the database collation) |
| status | VARCHAR(10) | NOT NULL DEFAULT ACTIVE, CK IN ('ACTIVE','INACTIVE') | Lifecycle; rows are never hard-deleted |
| created\_by | UNIQUEIDENTIFIER | NOT NULL (no foreign key) | Trusted creator |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| updated\_by | UNIQUEIDENTIFIER | NOT NULL (no foreign key) | Trusted last actor |
| updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Server-generated | Concurrency stamp; the basis of the strong ETag |

## 3\. Constraints, indexes and lifecycle

UX\_regions\_code(region\_code); UX\_regions\_name(region\_name); IX\_regions\_status(status, region\_id). A region may be renamed but its code never changes (the CSV import and users' CSV files reference the code). Deactivation (ACTIVE to INACTIVE) is refused while any user holds an active role assignment scoped to the region or to a branch of it (the tenant hierarchy port counts the shared scope rows under the lock tenants:org-structure:<tenantId>); the refusal is error 4208 and lists the affected users as display name and role only (at most 50, no user ids, plus a total count and a truncated flag). An INACTIVE region cannot receive new branches or new assignments; reactivation is allowed. Deactivating a region that still has ACTIVE branches is refused with error 4214 (HTTP 409, Region still has active branches): its branches must be made INACTIVE or moved first; it never silently cascades.

## 4\. Example record

```json
{ "regionCode": "REG-01", "regionName": "Pune Region", "status": "ACTIVE" }
```

## 5\. Ownership, privacy and transactions

Written only by Tenant Management for the bank's HR Admin or a Super Admin (single create, update, and CSV apply). Region names are business data, not PII. One explicit READ COMMITTED tenant-schema unit of work under the Exclusive lock tenants:org-structure:<tenantId> (position in the lock order assigned on 3.3.1.3), which writes the region row, its audit row in the tenant-schema audit\_outbox (3.6.4.7.6) and, for commands that take an Idempotency-Key, the tenant idempotency\_receipts row (3.6.4.7.7) in the same transaction. Audit events REGION\_CREATED, REGION\_UPDATED, REGION\_DEACTIVATED and REGION\_REACTIVATED carry ids, code and version only and reach the shared audit pipeline through the batched tenant drainer. The assigned-user check reads the shared schema in a separate unit of work under the same application lock; there is no cross-schema transaction (3.6.4.7 section 5).

## 6\. Migration and seeding

Created by tenant migration 0001 (3.6.4.7.2). No seed rows: the bank creates its regions. Not a data migration of anything existing: the prototype's sample regions are illustration only.

## 7\. Developer tests and release gates

Real SQL tests for unique code and name, immutable code, status CHECK, deactivation refused with assigned users (listing them) and allowed without, reactivation, concurrent create of the same code, stale version, and cross-tenant isolation (two schemas may both hold REG-01).
