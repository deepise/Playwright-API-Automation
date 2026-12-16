---
pageId: "153911297"
title: "3.6.4.7.5. Bank Branches"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-11-24T09:28:36.584Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153911297/3.6.4.7.5.+Bank+Branches"
parentId: "153550869"
rootPageId: "5079051"
depth: 4
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model","3.6.4.7. Tenant Schema Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.7.5. Bank Branches

**Approved design — 2026-11-23 (PO). Implemented in batch 1 (local gate only; not deployed) (tables and constraints only; APIs not started).** Publication is not code, migration, seed, CI or deployment evidence.

## 1\. Entity name, owner and purpose

`branches` — 3.6.4.7.5. Owner: Tenant Management. Storage: **every tenant schema**. The bank's branches, each belonging to exactly one region (3.6.4.7.4). A Branch Manager is assigned to one or more branches; a Regional Manager reaches every branch of the assigned regions.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| branch\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Permanent internal id; the value shared scope rows (BRANCH) point at |
| region\_id | UNIQUEIDENTIFIER | NOT NULL, FK regions (NO ACTION, same schema) | The owning region |
| branch\_code | NVARCHAR(30) | NOT NULL UNIQUE, CHECK non-empty and only uppercase letters A-Z, digits, hyphen and underscore | User-entered code such as BR-001; same format rules as region\_code; immutable; CSV import key |
| branch\_name | NVARCHAR(150) | NOT NULL UNIQUE | Display name, unique across the whole bank so a name in a CSV resolves to one branch |
| address | NVARCHAR(500) | NOT NULL | Street address text |
| city | NVARCHAR(100) | NOT NULL | City |
| pincode | CHAR(6) | NOT NULL, CK six digits, first digit 1-9 | Syntax only; no inferred address |
| status | VARCHAR(10) | NOT NULL DEFAULT ACTIVE, CK IN ('ACTIVE','INACTIVE') | Lifecycle; never hard-deleted |
| created\_by, updated\_by | UNIQUEIDENTIFIER | NOT NULL (no foreign key) | Trusted actors |
| created\_at, updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Server-generated | Concurrency stamp; the basis of the strong ETag |

## 3\. Constraints, indexes and lifecycle

UX\_branches\_code(branch\_code); UX\_branches\_name(branch\_name); IX\_branches\_region(region\_id, status, branch\_id). A branch can move to another ACTIVE region by update; a move does not change users' BRANCH scopes (they point at branch\_id) but changes which Regional Managers reach it, and the API reports that effect. Deactivation is refused with error 4208 while a user holds an active BRANCH-scoped assignment to it (the affected users are listed as display name and role only, at most 50, no user ids, plus a total count and a truncated flag), checked under the lock tenants:org-structure:<tenantId>. An INACTIVE branch receives no new assignments; reactivation is allowed only into an ACTIVE region. The CSV import upserts by branch\_code, inactivates branches missing from the file, never deletes, and is rejected as a whole when any inactivation would leave a user without a scope.

## 4\. Example record

```json
{
  "branchCode": "BR-001",
  "regionCode": "REG-01",
  "branchName": "Shivajinagar",
  "address": "402, Shivajinagar Main Road",
  "city": "Pune",
  "pincode": "411005",
  "status": "ACTIVE"
}
```

## 5\. Ownership, privacy and transactions

Written only by Tenant Management (single create, update, CSV apply). Branch addresses are business data, not PII. One explicit READ COMMITTED tenant-schema unit of work under the Exclusive lock tenants:org-structure:<tenantId>, which writes the branch rows, their audit row in the tenant-schema audit\_outbox (3.6.4.7.6) and, for commands that take an Idempotency-Key, the tenant idempotency\_receipts row (3.6.4.7.7) in the same transaction. Audit events BRANCH\_CREATED, BRANCH\_UPDATED, BRANCH\_DEACTIVATED, BRANCH\_REACTIVATED and REGIONS\_BRANCHES\_IMPORTED (counts of created, updated and inactivated rows only) carry ids, codes and version and reach the shared audit pipeline through the batched tenant drainer. The count of ACTIVE branches is what the declared No. of Branches (tenants.branch\_count) is compared against; they are never synchronised automatically (PO ruling R2).

## 6\. Migration and seeding

Created by tenant migration 0001 (3.6.4.7.2). No seed rows.

## 7\. Developer tests and release gates

Real SQL tests for the FK to regions, unique code and name, pincode CHECK, move between regions, deactivation refused with assigned users, reactivation into an inactive region refused, CSV upsert (create, update, inactivate, whole-file rejection with the user list), concurrent imports, and cross-tenant isolation (two schemas may both hold BR-001).
