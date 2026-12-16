---
pageId: "154501122"
title: "3.6.4.7.7. Tenant Idempotency Receipts"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-05T18:52:45.446Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154501122/3.6.4.7.7.+Tenant+Idempotency+Receipts"
parentId: "153550869"
rootPageId: "5079051"
depth: 4
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model","3.6.4.7. Tenant Schema Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.7.7. Tenant Idempotency Receipts

**Approved design — 2026-11-23 (PO). Table built; expiry job not yet built.** The per-tenant table is created by tenant migration 0001 (prisma/tenant-migrations) in each tn\_<n> schema (built in batch 1); the receipt expiry job is still to be built in batch 2. Publication is not code, migration, seed, CI or deployment evidence.

## 1\. Entity name, owner and purpose

`idempotency_receipts` — 3.6.4.7.7. Owner: Tenant Management. Storage: **every tenant schema** (so `[tn_1001].[idempotency_receipts]`). The replay ledger of tenant-schema commands that take an Idempotency-Key (for example Create Region, Create Branch, the CSV import apply). The receipt is written in the tenant schema in the same transaction as the data and its audit row, so a replay is answered from the same transaction's receipt (ADR-0070 item 8). Receipts expire on the same 24-hour rule as the shared ledger. Shape mirrors the shared `idempotency_records` (3.6.13) without a tenant column: the schema is the tenant. Shared-schema commands keep the shared replay ledger. Update Bank Details and Update Fact Sheet take no Idempotency-Key (If-Match only).

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| scope\_hash | CHAR(64) | PK NOT NULL | SHA-256 of (actor, operation, Idempotency-Key) |
| actor\_user\_id | UNIQUEIDENTIFIER | NOT NULL (no foreign key) | Trusted caller |
| operation | VARCHAR(100) | NOT NULL | Operation name |
| fingerprint | CHAR(64) | NOT NULL | SHA-256 of the canonical request intent; the same key with a different intent is refused |
| status | VARCHAR(20) | NOT NULL | IN\_PROGRESS inside the transaction, COMPLETED when committed; only COMPLETED rows are ever committed |
| response\_status | INT | NULL | HTTP status of the accepted response |
| response\_body | NVARCHAR(MAX) | NULL | Accepted response body replayed on a repeat |
| response\_headers | NVARCHAR(2000) | NULL | Replayable response headers (for example ETag) |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| completed\_at | DATETIME2(3) | NULL | UTC |
| expires\_at | DATETIME2(3) | NOT NULL | created\_at + 24 hours (UTC) |

## 3\. Constraints, indexes and lifecycle

PK on scope\_hash; IX\_idempotency\_receipts\_status\_expires(status, expires\_at). The receipt is reserved IN\_PROGRESS and completed with the accepted response before commit, in the same transaction as the data on the tenant client. Receipts expire after 24 hours; the retention job deletes rows past expires\_at in every READY schema.

## 4\. Example record

```json
{ "operation": "CreateRegion", "status": "COMPLETED", "responseStatus": 201, "expiresAt": "2026-12-02T09:00:00.000Z" }
```

## 5\. Ownership, privacy and transactions

Written only by Tenant Management inside the same READ COMMITTED tenant-schema unit of work as the data and its audit\_outbox row (3.6.4.7.6). Stored response bodies contain business data only and no PII; nothing here is read by another module.

## 6\. Migration and seeding

Created by a tenant migration (3.6.4.7.2) inside each schema. The table is created in tenant migration 0001 together with fact\_sheet, regions, branches, audit\_outbox and idempotency\_receipts. No seed rows.

## 7\. Developer tests and release gates

Real SQL tests: a replay with the same key and intent returns the stored response, the same key with a different intent is refused, a rollback leaves no receipt, expiry after 24 hours, and cross-tenant isolation (the same key in two schemas is independent).
