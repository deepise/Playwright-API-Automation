---
pageId: "153550869"
title: "3.6.4.7. Tenant Schema Data Model"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-05T18:52:52.765Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153550869/3.6.4.7.+Tenant+Schema+Data+Model"
parentId: "117833939"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.4. Tenant Management Data Model"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4.7. Tenant Schema Data Model

**Approved design — 2026-11-23 (PO). Implemented in batch 1 (local gate only; not deployed).** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation. Source: docs/decisions/2026-11-23-bank-hr-admin-module.md and ADR-0070 (docs/adr/0070-schema-per-tenant-for-bank-owned-data.md), which partly supersedes ADR-0042.

## 1\. Purpose, owner and scope

This page is the index and rulebook for data that lives in a **SQL schema per tenant (bank)**. Owner: Tenant Management (3.5.4). Platform data (identity, authorization, tenants and bank identity, Sales CRM, approvals, audit, notifications, user management) stays in the shared platform schema exactly as in 3.6.1 to 3.6.13. Only bank-owned operational data lives in a tenant schema. The first such data is the Fact Sheet and the Regions and Branches of the bank HR Admin module; the bank's financial and CBS data will follow on the same rules.

## 2\. Entity index

| Page | Entity | Storage |
| --- | --- | --- |
| 3.6.4.7.1 | tenant\_schemas | Shared platform schema |
| 3.6.4.7.2 | tenant\_schema\_migrations | Every tenant schema |
| 3.6.4.7.3 | fact\_sheet | Every tenant schema |
| 3.6.4.7.4 | regions | Every tenant schema |
| 3.6.4.7.5 | branches | Every tenant schema |
| 3.6.4.7.6 | audit\_outbox | Every tenant schema |
| 3.6.4.7.7 | idempotency\_receipts | Every tenant schema |

## 3\. Schema naming and resolution

- Schema name: `tn_<n>`, where `<n>` is the numeric part of the tenant's immutable `TEN-<n>` code. TEN-1001 gives `tn_1001`; TEN-1002 gives `tn_1002`. The bank name is never part of the schema name (names change and collide).

- The name is derived on the server from the tenants row, validated against `^tn_[0-9]+$` and always bracket-quoted in SQL. A client never supplies a schema name. The tenant a request acts on is the caller's own bank (from the authenticated principal's membership); a Super Admin names the bank in the route and is authorised for it first.

- Tenant-owned APIs resolve the schema only through `tenant_schemas` (3.6.4.7.1). While the registry status is not READY they answer 503 with the owning Tenant Management temporary-unavailability error.

## 4\. Provisioning and migrations

- A schema is provisioned after the tenant becomes ACTIVE, by an idempotent provisioner that creates the schema and applies every tenant migration, then marks the registry READY. It never runs inside Confirm Payment's transaction (a DDL failure must not fail a payment confirmation). A scheduled reconciler retries PROVISIONING and FAILED rows. Banks already ACTIVE when this ships are provisioned by a one-time backfill. INACTIVE keeps its schema and data; nothing is dropped automatically.

- Tenant migrations are append-only SQL files with a `{{schema}}` placeholder, applied by the repository's own runner to every READY schema in the deploy job (after the shared migrations) and recorded per schema in `tenant_schema_migrations`. A failing schema fails the deploy.

- Prisma: a second Prisma schema file describes the tenant tables and generates a separate client; a bounded cache of one client per schema is built with the MSSQL adapter's schema option.

## 5\. Cross-boundary rules

- No SQL foreign key crosses the shared/tenant boundary in either direction. Shared `user_role_assignment_scopes` holds REGION and BRANCH scopes as ids pointing at `regions.region_id` and `branches.branch_id`; tenant tables hold user ids only as audit values.

- Integrity is enforced by the application: the tenant hierarchy port validates a region or branch in the tenant schema on write and on read; a deactivation that would leave an assigned user without a scope is refused.

- A unit of work is either shared-schema or tenant-schema; there is no distributed transaction. Flows that need both validate and write under the application lock `tenants:org-structure:<tenantId>` (lower-cased id, Exclusive), which region and branch changes and role-assignment scope writes both take. Its position in the canonical lock order (3.3.1.3) is rank 4 of 15, immediately after `tenants:lifecycle:<tenantId>` (rank 3).

    **Audit and idempotency for tenant-schema writes (PO, 2026-11-23).** Each tenant schema holds its own `audit_outbox` (3.6.4.7.6) and `idempotency_receipts` (3.6.4.7.7). A tenant-schema command writes its data, its audit row and its idempotency receipt in one transaction on the tenant client, so a committed change can never lack its audit record and a replay is answered from the same transaction's receipt. A batched drainer (one polling loop over all READY schemas, not one timer per tenant) forwards tenant audit\_outbox rows to the shared audit pipeline and deletes them after a successful send, keeping dead-lettered rows (statuses PENDING and DEAD\_LETTER only; dead letters follow the shared outbox retention rule). Receipts expire after 24 hours, the same rule as the shared ledger. Shared-schema commands (Bank Information update, invitations, role changes) keep the shared audit outbox and shared replay ledger unchanged.

- Tables inside a tenant schema carry no `tenant_id` column; the schema is the tenant. The ADR-0042 tenantId-column convention remains for shared tables.

## 6\. Common column conventions

Ids are UNIQUEIDENTIFIER DEFAULT NEWSEQUENTIALID(). Timestamps are DATETIME2(3) DEFAULT SYSUTCDATETIME() in UTC. `row_version` is ROWVERSION, server-generated, never client-supplied. Actor columns (`created_by`, `updated_by`) hold the trusted user id with no foreign key. Rows are never hard-deleted; lifecycle is ACTIVE or INACTIVE.

## 7\. Developer tests and release gates

Real SQL Server tests with at least two tenant schemas in the same database. Every tenant-owned API needs a cross-tenant isolation test (tenant A's caller can read or change nothing of tenant B). Provisioner idempotency, concurrent provisioning, a half-applied migration, reconciler retry, READY gating (503 until ready) and the migration runner's checksum check are required. CI runs the fresh-database gate with two tenant schemas and drift-checks the generated tenant SQL on a throwaway schema. Local validation, GitHub CI and deployed evidence are distinct; no shared or deployed database is reset.

## 8\. Open items

The 503 appCode and the permission and audit-event names are allocated in the 3.5.4 contract decisions page before implementation.
