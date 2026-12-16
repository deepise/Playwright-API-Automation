---
pageId: "154861569"
title: "3.6.4.7.6. Tenant Audit Outbox"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-05T18:52:42.390Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154861569/3.6.4.7.6.+Tenant+Audit+Outbox"
parentId: "153550869"
rootPageId: "5079051"
depth: 4
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model","3.6.4.7. Tenant Schema Data Model"]
modules: ["audit","tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.7.6. Tenant Audit Outbox

**Approved design — 2026-11-23 (PO). Table built; drainer not yet built.** The per-tenant table is created by tenant migration 0001 (prisma/tenant-migrations) in each tn\_<n> schema (built in batch 1); the batched drainer is still to be built in batch 2. Publication is not code, migration, seed, CI or deployment evidence.

## 1\. Entity name, owner and purpose

`audit_outbox` — 3.6.4.7.6. Owner: Tenant Management. Storage: **every tenant schema** (so `[tn_1001].[audit_outbox]`). Audit events of tenant-schema commands (Fact Sheet, Regions, Branches), written in the tenant schema **in the same transaction as the data** on the tenant client, so a committed change can never lack its audit record. A batched drainer (one polling loop over all READY schemas, not one timer per tenant) forwards the rows to the shared audit pipeline and deletes them after a successful send, keeping dead-lettered rows (ADR-0070 item 8). Shape mirrors the shared `audit_outbox` (3.6.13) without a tenant column: the schema is the tenant. Shared-schema commands (Bank Information update, invitations, role changes) keep using the shared outbox unchanged.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| outbox\_event\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Row identity |
| event\_id | VARCHAR(255) | NOT NULL UNIQUE | Audit event id; makes the forward to the shared pipeline idempotent |
| source\_module | VARCHAR(100) | NOT NULL | Producing module (Tenant Management) |
| event\_type | VARCHAR(100) | NOT NULL | For example REGION\_CREATED, BRANCH\_UPDATED |
| payload | NVARCHAR(MAX) | NOT NULL | Serialised audit event: ids, codes, changed field names and version only; no PII, no business contact names |
| status | VARCHAR(20) | NOT NULL DEFAULT PENDING | PENDING or DEAD\_LETTER (there is no SENT status: a row that was sent is deleted) |
| attempt\_count | INT | NOT NULL DEFAULT 0 | Forward attempts so far |
| next\_attempt\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | Earliest next forward attempt (UTC) |
| last\_error | NVARCHAR(1000) | NULL | Safe error text of the last failed attempt |
| dead\_lettered\_at | DATETIME2(3) | NULL | When the row was dead-lettered |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| updated\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Server-generated | Concurrency stamp for the drainer |

## 3\. Constraints, indexes and lifecycle

UX\_audit\_outbox\_event\_id(event\_id); IX\_audit\_outbox\_status\_next\_attempt(status, next\_attempt\_at); IX\_audit\_outbox\_status\_dead\_lettered(status, dead\_lettered\_at). A row is inserted by the tenant command in its own transaction and is never edited by any module except the drainer. The batched drainer reads PENDING rows whose next\_attempt\_at has passed across all READY schemas and forwards them to the shared audit pipeline. A stored event, or an idempotent replay, is deleted from the tenant outbox (delivery is at least once and the shared ingestion stores it exactly once); there is no SENT status. A transient failure increments attempt\_count with a back-off, and a refused or conflicting event, an unreadable row or one out of retries becomes DEAD\_LETTER and is kept. Retention (the shared outbox rule): a purge job deletes dead letters older than AUDIT\_OUTBOX\_DEAD\_LETTER\_RETENTION\_DAYS (30), checked every AUDIT\_OUTBOX\_PURGE\_INTERVAL\_MINUTES (60). A schema that is not READY is not drained.

## 4\. Example record

```json
{ "eventId": "evt-7c1f...", "sourceModule": "tenant-management", "eventType": "REGION_CREATED", "status": "PENDING", "attemptCount": 0 }
```

## 5\. Ownership, privacy and transactions

Written only by Tenant Management inside the same READ COMMITTED tenant-schema unit of work as the data change (3.6.4.7 section 5); read and updated by the drainer. Payloads carry ids, codes, field names and versions only: never chairman, CEO or auditor names, and no PII.

## 6\. Migration and seeding

Created by a tenant migration (3.6.4.7.2) inside each schema. The table is created in tenant migration 0001 together with fact\_sheet, regions, branches, audit\_outbox and idempotency\_receipts. No seed rows.

## 7\. Developer tests and release gates

Real SQL tests: the audit row commits and rolls back with the data (a failed command leaves no row), duplicate event\_id refused, the drainer forwards rows from two READY schemas in one pass, deletes each row after a successful send and skips a schema that is not READY, retry with back-off, dead-lettering (the row is kept) and the dead-letter purge after the retention period, and cross-tenant isolation (a drain of tenant A never touches tenant B's rows).
