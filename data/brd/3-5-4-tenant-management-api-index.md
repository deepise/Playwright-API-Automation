---
pageId: "117866723"
title: "3.5.4. Tenant Management API Index"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-11-23T20:05:42.544Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117866723/3.5.4.+Tenant+Management+API+Index"
parentId: "5505026"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.5. API Specification"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4. Tenant Management API Index

**Approved design —** 2026-10-18

note4fd8616893d2panel\_c1

**Amendment 2026-11-01 (BUILT locally; not pushed, not deployed, GitHub CI not run).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md, ADR-0065): two INTERNAL contracts are added to this module, 3.5.4.I1 Tenant Lifecycle (`TENANT_LIFECYCLE_PORT`: lock, activate on Confirm Payment, deactivate, restore, reviseClient) and 3.5.4.I2 Tenant Operational Status (`TENANT_OPERATIONAL_STATUS_PORT`: read-only status, lockActive). Both are built on local branch feat/active-clients: slice 1 (commit a8a463b), with reviseClient and BANK\_UPDATED in slice 4 (commit 75d900b). `tenants.organisation_status` gains `ACTIVE` and `INACTIVE` beside `PROSPECT`. This amendment left the nine HTTP APIs of the module unchanged; the eleven bank administration APIs 3.5.4.10 to 3.5.4.20 added on 2026-11-23 bring the module to 20 HTTP APIs. See 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Amendment 2026-11-01 (BUILT locally; not pushed, not deployed, GitHub CI not run).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md, ADR-0065): two INTERNAL contracts are added to this module, 3.5.4.I1 Tenant Lifecycle (`TENANT_LIFECYCLE_PORT`: lock, activate on Confirm Payment, deactivate, restore, reviseClient) and 3.5.4.I2 Tenant Operational Status (`TENANT_OPERATIONAL_STATUS_PORT`: read-only status, lockActive). Both are built on local branch feat/active-clients: slice 1 (commit a8a463b), with reviseClient and BANK\_UPDATED in slice 4 (commit 75d900b). `tenants.organisation_status` gains `ACTIVE` and `INACTIVE` beside `PROSPECT`. This amendment left the nine HTTP APIs of the module unchanged; the eleven bank administration APIs 3.5.4.10 to 3.5.4.20 added on 2026-11-23 bring the module to 20 HTTP APIs. See [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

## 1\. Purpose and ownership

3.5.4. Tenant Management API Index is the authoritative index for this approved prospect-creation and review slice. SQL is the transactional store. Tenant owns bank identity/reference data; CRM owns commercial prospect/ownership/notes; Approvals owns request/decision/routing history. Identity and Authorization remain owners of accounts and permissions. Typed ports share one explicit SQL UOW; foreign repositories and cross-provider transaction claims are forbidden.

## 2\. Scope and release boundary

The five-stage wizard saves atomically at final submission. No server draft API, operational tenant provisioning, pricing/subscription mutation, target creation or follow-up creation is included in the prospect-creation slice. Pending approvals are not ordinary backlog entries. Future territory ownership is not derived from state selection. The linked detailed pages added in this publication form the implementation contract. Bank user invitation and access APIs are not owned by Tenant Management: they are Identity 3.5.1.32 to 3.5.1.34, User Management 3.5.3.24 to 3.5.3.27 and Authorization 3.5.2.30 to 3.5.2.31 (decisions 3.5.4.0.1, sections 1 and 5). Tenant Management itself now also owns Bank Information, Fact Sheet and Regions and Branches (3.5.4.10 to 3.5.4.20; approved design, not implemented).

## 3\. Published detailed specifications

| Page | Purpose/state |
| --- | --- |
| 3.5.4.0. Tenant Prospect Metadata Contract Decisions [[3.5.4.0. Tenant Prospect Metadata Contract Decisions]] | Approved design; implementation reported locally, see 3.5.0 |
| 3.5.4.0.1. Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] | Approved design (PO, 2026-11-23); not implemented. Governs 3.5.4.10 to 3.5.4.20, 3.5.1.32 to 3.5.1.34, 3.5.3.24 to 3.5.3.27 and 3.5.2.30 to 3.5.2.31 |
| 3.5.4.1. Get Prospect Creation Metadata API Specification [[3.5.4.1. Get Prospect Creation Metadata API Specification]] | GET /api/v1/tenants/prospect-metadata — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.4.2. List Metadata Catalogue Entries API Specification [[3.5.4.2. List Metadata Catalogue Entries API Specification]] | GET /api/v1/tenants/catalogues/{catalogue} — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.4.3. Get Metadata Catalogue Entry API Specification [[3.5.4.3. Get Metadata Catalogue Entry API Specification]] | GET /api/v1/tenants/catalogues/{catalogue}/{entryId} — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.4.4. Create Metadata Catalogue Entry API Specification [[3.5.4.4. Create Metadata Catalogue Entry API Specification]] | POST /api/v1/tenants/catalogues/{catalogue} — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.4.5. Update Metadata Catalogue Entry API Specification [[3.5.4.5. Update Metadata Catalogue Entry API Specification]] | PATCH /api/v1/tenants/catalogues/{catalogue}/{entryId} — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.4.6. Activate Metadata Catalogue Entry API Specification [[3.5.4.6. Activate Metadata Catalogue Entry API Specification]] | POST /api/v1/tenants/catalogues/{catalogue}/{entryId}/activate — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.4.7. Deactivate Metadata Catalogue Entry API Specification [[3.5.4.7. Deactivate Metadata Catalogue Entry API Specification]] | POST /api/v1/tenants/catalogues/{catalogue}/{entryId}/deactivate — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.4.8. Get Active Bank Tier Scheme API Specification [[3.5.4.8. Get Active Bank Tier Scheme API Specification]] | GET /api/v1/tenants/tier-scheme — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.4.9. Publish Bank Tier Scheme API Specification [[3.5.4.9. Publish Bank Tier Scheme API Specification]] | PUT /api/v1/tenants/tier-scheme — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.4.10. Get Bank Details API Specification [[3.5.4.10. Get Bank Details API Specification]] | GET /api/v1/tenants/{tenantId}/bank-details — Approved design, not implemented |
| 3.5.4.11. Update Bank Details API Specification [[3.5.4.11. Update Bank Details API Specification]] | PATCH /api/v1/tenants/{tenantId}/bank-details — Approved design, not implemented |
| 3.5.4.12. Get Fact Sheet API Specification [[3.5.4.12. Get Fact Sheet API Specification]] | GET /api/v1/tenants/{tenantId}/fact-sheet — Approved design, not implemented |
| 3.5.4.13. Update Fact Sheet API Specification [[3.5.4.13. Update Fact Sheet API Specification]] | PATCH /api/v1/tenants/{tenantId}/fact-sheet — Approved design, not implemented |
| 3.5.4.14. List Regions and Branches API Specification [[3.5.4.14. List Regions and Branches API Specification]] | GET /api/v1/tenants/{tenantId}/regions — Approved design, not implemented |
| 3.5.4.15. Create Region API Specification [[3.5.4.15. Create Region API Specification]] | POST /api/v1/tenants/{tenantId}/regions — Approved design, not implemented |
| 3.5.4.16. Update Region API Specification [[3.5.4.16. Update Region API Specification]] | PATCH /api/v1/tenants/{tenantId}/regions/{regionId} — Approved design, not implemented |
| 3.5.4.17. Create Branch API Specification [[3.5.4.17. Create Branch API Specification]] | POST /api/v1/tenants/{tenantId}/regions/{regionId}/branches — Approved design, not implemented |
| 3.5.4.18. Update Branch API Specification [[3.5.4.18. Update Branch API Specification]] | PATCH /api/v1/tenants/{tenantId}/branches/{branchId} — Approved design, not implemented |
| 3.5.4.19. Validate Regions and Branches Import API Specification [[3.5.4.19. Validate Regions and Branches Import API Specification]] | POST /api/v1/tenants/{tenantId}/regions-branches/import/validate — Approved design, not implemented |
| 3.5.4.20. Apply Regions and Branches Import API Specification [[3.5.4.20. Apply Regions and Branches Import API Specification]] | POST /api/v1/tenants/{tenantId}/regions-branches/import/apply — Approved design, not implemented |
| 3.5.4.I1. Tenant Lifecycle Contract Specification [[3.5.4.I1. Tenant Lifecycle Contract Specification]] | INTERNAL, `TENANT_LIFECYCLE_PORT` (lock, activate, deactivate, restore, reviseClient) — BUILT locally (slice 1, commit a8a463b; reviseClient slice 4, commit 75d900b); not pushed, not deployed, GitHub CI not run |
| 3.5.4.I2. Tenant Operational Status Contract Specification [[3.5.4.I2. Tenant Operational Status Contract Specification]] | INTERNAL, `TENANT_OPERATIONAL_STATUS_PORT` (statusesOf, lockActive) — BUILT locally (slice 1, commit a8a463b); not pushed, not deployed, GitHub CI not run |

## 4\. Cross-module references and implementation order

Tenant metadata decisions [[3.5.4.0. Tenant Prospect Metadata Contract Decisions]] · Pipeline decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]] · Approval decisions [[3.5.12.0. Approvals Contract Decisions]] · Reference seed contract [[3.7.11. Tenant and Sales Reference Data Seeder]] · Permission seed extension [[3.7.12. Prospect and Approval Permission Seed Extension]]

Build Tenant SQL references and identity first, then CRM aggregate and Approvals schema/typed adapters, then create/list/detail/KPIs and review routes together. Archive/Restore may follow the initial slice under their explicit permission requirements. No arbitrary public POST /approvals. The implementation session reports the obsolete generic Tenant/Approvals mocks retired; no arbitrary POST /approvals surface is approved. No bank user invitations, tenant region/branch grants or operational activation is unblocked by a prospect record.

API catalogues: Tenant (20 HTTP) · Sales CRM (9 HTTP) [[3.5.11. Sales CRM API Index]] · Approvals (5 HTTP) [[3.5.12. Approvals API Index]]. Tenant count from the section 3 table: 24 rows = 2 decision pages (3.5.4.0, 3.5.4.0.1) + 20 HTTP API rows (3.5.4.1 to 3.5.4.9 = 9, 3.5.4.10 to 3.5.4.20 = 11) + 2 internal contracts (3.5.4.I1, 3.5.4.I2). No newly counted in-process API in this publication; utility ports are not extra HTTP routes.

## Delivery evidence — 19 October 2026 reconciliation

Reported implementation is local feat/tenant-prospect-approvals from feat/user-management at 6d9a59a. It is not pushed and has no PR in the supplied report. No GitHub Actions or deployment is verified. Archive/Restore remain NOT STARTED/unexposed. New wording and security-contract corrections require code alignment; the status index separates implementation existence from acceptance and release evidence.
