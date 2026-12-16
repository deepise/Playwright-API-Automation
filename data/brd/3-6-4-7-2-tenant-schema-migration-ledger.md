---
pageId: "153812994"
title: "3.6.4.7.2. Tenant Schema Migration Ledger"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-24T09:28:31.188Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153812994/3.6.4.7.2.+Tenant+Schema+Migration+Ledger"
parentId: "153550869"
rootPageId: "5079051"
depth: 4
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model","3.6.4.7. Tenant Schema Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.7.2. Tenant Schema Migration Ledger

**Approved design — 2026-11-23 (PO). Implemented in batch 1 (local gate only; not deployed).** Publication is not code, migration, seed, CI or deployment evidence.

## 1\. Entity name, owner and purpose

`tenant_schema_migrations` — 3.6.4.7.2. Owner: Tenant Management. Storage: **every tenant schema** (so `[tn_1001].[tenant_schema_migrations]`). The ledger of tenant migrations applied to that schema, so the runner applies each migration exactly once and detects tampering.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| version | INT | PK NOT NULL | Ordinal of the migration file (0001, 0002, ...) |
| name | VARCHAR(100) | NOT NULL | File name without extension |
| checksum | CHAR(64) | NOT NULL | SHA-256 of the migration SQL with the placeholder unreplaced, computed over the LF-normalised file with any BOM stripped |
| applied\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |

## 3\. Constraints and lifecycle

Append-only: rows are inserted by the runner and never updated or deleted. The migration SQL files (`prisma/tenant-migrations/NNNN_name.sql`, `{{schema}}` placeholder) are append-only in the repository exactly like the shared migrations. The runner applies pending versions in order inside one transaction per migration, inserts the ledger row in the same transaction, then updates tenant\_schemas.schema\_version (3.6.4.7.1). A stored checksum that differs from the repository file stops the runner for that schema and marks the registry row FAILED with a safe code; it never re-applies or edits history.

## 4\. Example record

```json
{ "version": 1, "name": "0001_fact_sheet_regions_branches", "checksum": "9f2c...", "appliedAt": "2026-12-01T09:00:00.000Z" }
```

## 5\. Ownership, privacy and transactions

Written only by the migration runner under the tenants:lifecycle:<tenantId> Exclusive lock; no module reads it except Tenant Management's runner and readiness checks. The application lock tenants:schema-migration:<schema> serialises runners for one schema. No PII.

## 6\. Migration and seeding

Created by the migration adapter before migration 0001 runs, in every schema (a bootstrap in the adapter, not inside 0001, guarded by IF OBJECT\_ID). No seed rows beyond the applied versions.

## 7\. Developer tests and release gates

Real SQL tests: ordered application, idempotent re-run, rollback of a failing migration leaving no ledger row, checksum mismatch stopping that schema without touching the others, and two schemas at different versions migrating independently.
