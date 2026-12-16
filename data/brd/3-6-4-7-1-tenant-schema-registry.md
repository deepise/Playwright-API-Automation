---
pageId: "152535067"
title: "3.6.4.7.1. Tenant Schema Registry"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-24T09:28:22.710Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/152535067/3.6.4.7.1.+Tenant+Schema+Registry"
parentId: "153550869"
rootPageId: "5079051"
depth: 4
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model","3.6.4.7. Tenant Schema Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.7.1. Tenant Schema Registry

**Approved design — 2026-11-23 (PO). Implemented in batch 1 (local gate only; not deployed).** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation.

## 1\. Entity name, owner and purpose

`tenant_schemas` — 3.6.4.7.1. Owner: Tenant Management. Storage: **shared platform schema** (it must exist before any tenant schema does). One row per bank records which SQL schema holds that bank's operational data and whether it is ready. Every tenant-owned API resolves its schema only through this table (3.6.4.7).

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| tenant\_id | UNIQUEIDENTIFIER | PK NOT NULL, FK tenants (NO ACTION) | The bank; one row per tenant |
| schema\_name | VARCHAR(30) | NOT NULL UNIQUE, CHECK LIKE 'tn\_\[0-9\]%' and no non-digit after the prefix; the check is case-sensitive (Latin1\_General\_100\_BIN2 collation), pattern tn\_ followed by digits only | tn\_<n> from the immutable TEN-<n> code; set once, never changed; the derivation refuses more than 27 digits so the name fits VARCHAR(30) |
| status | VARCHAR(20) | NOT NULL DEFAULT PROVISIONING, CHECK IN ('PROVISIONING','READY','FAILED') | Provisioning state |
| schema\_version | INT | NOT NULL DEFAULT 0, CHECK schema\_version >= 0 | Number of the latest tenant migration applied to the schema |
| last\_error\_code | VARCHAR(50) | NULL | Safe failure code of the last provisioning or migration attempt; never a message or stack |
| provisioned\_at | DATETIME2(3) | NULL | Set when status first becomes READY |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Server-generated | Concurrency stamp |

## 3\. Constraints, indexes and lifecycle

FK to tenants uses NO ACTION; no cascade, no hard delete. CK on status as above; CK that READY requires provisioned\_at NOT NULL (a database CHECK cannot say NULL until READY; the application keeps provisioned\_at NULL before READY); CK schema\_version >= 0. Index UX\_tenant\_schemas\_name(schema\_name) (the unique constraint); IX\_tenant\_schemas\_status(status, tenant\_id) for the reconciler. Transitions: (no row) to PROVISIONING when the tenant becomes ACTIVE; PROVISIONING to READY; PROVISIONING or READY to FAILED (a migration failed); FAILED to PROVISIONING (reconciler retry); READY stays READY across later migrations (schema\_version moves). Each transition is a conditional UPDATE ... WHERE status = <from>, so two workers cannot both provision a tenant; a lost race is a no-op.

## 4\. Example record

```json
{
  "tenantCode": "TEN-1001",
  "schemaName": "tn_1001",
  "status": "READY",
  "schemaVersion": 3
}
```

Illustrative projection; actual persistence requires every NOT NULL column.

## 5\. Ownership, privacy and transactions

Only Tenant Management's provisioner, reconciler and migration runner write this table; every other module reads it only through the Tenant Management port. It holds no bank data and no PII. The provisioner takes the Exclusive lock tenants:lifecycle:<tenantId> (lower-cased id) while it changes status, using one explicit READ COMMITTED unit of work and the canonical lock order in 3.3.1.3; schema DDL runs outside that transaction and is idempotent (CREATE SCHEMA and each migration are guarded by the per-schema tenant\_schema\_migrations). Only one audit event is defined: TENANT\_SCHEMA\_PROVISIONING\_FAILED (resource type TENANT), through the durable Audit handoff with ids, status and schema\_version only. It is emitted when the lifecycle hook that calls the provisioner is built (not in batch 1). Successful provisioning is observable through logs and the tenants.schema.provisioning OpenTelemetry counter only, with no business audit event (PO ruling 2026-11-24).

## 6\. Migration and seeding

Append-only shared migration after the current head, on a disposable database first. One-time backfill: insert a PROVISIONING row for every tenant whose organisation\_status is ACTIVE or INACTIVE, so the reconciler provisions them; idempotent. A bank still PROSPECT gets no row. Do not reset brownbox\_dev or any shared environment.

## 7\. Developer tests and release gates

Real SQL tests for the CHECK and unique constraints, the status transitions and the lost-race no-op, backfill idempotency, concurrent provisioners on one tenant, and that a PROSPECT bank has no registry row. A bank whose status is not READY must yield 503 from a tenant-owned route.
