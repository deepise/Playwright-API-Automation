---
pageId: "117833939"
title: "3.6.4. Tenant Management Data Model"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-19T11:22:03.995Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117833939/3.6.4.+Tenant+Management+Data+Model"
parentId: "4816905"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.4. Tenant Management Data Model

**Approved design —** 2026-10-18

## 1\. Purpose and ownership

3.6.4. Tenant Management Data Model is the authoritative index for this approved prospect-creation and review slice. SQL is the transactional store. Tenant owns bank identity/reference data; CRM owns commercial prospect/ownership/notes; Approvals owns request/decision/routing history. Identity and Authorization remain owners of accounts and permissions. Typed ports share one explicit SQL UOW; foreign repositories and cross-provider transaction claims are forbidden.

## 2\. Scope and release boundary

The five-stage wizard saves atomically at final submission. No server draft API, bank-user invite, operational tenant provisioning, pricing/subscription mutation, target creation or follow-up creation is included. Pending approvals are not ordinary backlog entries. Future territory ownership is not derived from state selection. The linked detailed pages added in this publication form the implementation contract.

## 3\. Published detailed specifications

| Page | Purpose/state |
| --- | --- |
| 3.6.4.1. Tenants and Bank Identity [[3.6.4.1. Tenants and Bank Identity]] | Approved design; implementation reported locally, see 3.5.0 |
| 3.6.4.2. Bank Type and Core Banking Solution Catalogues [[3.6.4.2. Bank Type and Core Banking Solution Catalogues]] | Approved design; implementation reported locally, see 3.5.0 |
| 3.6.4.3. Indian States and Union Territories [[3.6.4.3. Indian States and Union Territories]] | Approved design; implementation reported locally, see 3.5.0 |
| 3.6.4.4. Bank Tier Schemes [[3.6.4.4. Bank Tier Schemes]] | Approved design; implementation reported locally, see 3.5.0 |
| 3.6.4.5. Bank Tier Rules [[3.6.4.5. Bank Tier Rules]] | Approved design; implementation reported locally, see 3.5.0 |

Physical entity count in this slice: 5. Child indexes/logical utilities do not add physical tables. All source fields, defaults, constraints and indexes are specified in entity pages.

## Published read view

3.6.4.6 Tenant Bank Published Read View [[3.6.4.6. Tenant Bank Published Read View]] defines tenant\_bank\_projection for Sales CRM and Approvals. It is a shared-database read-contract exception under ADR-0006, not a sixth physical table or another API. Tenant owns its DDL and writes; the repository addendum requires implementation-owner reconciliation.

## 4\. Cross-module references and implementation order

Tenant metadata decisions [[3.5.4.0. Tenant Prospect Metadata Contract Decisions]] · Pipeline decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]] · Approval decisions [[3.5.12.0. Approvals Contract Decisions]] · Reference seed contract [[3.7.11. Tenant and Sales Reference Data Seeder]] · Permission seed extension [[3.7.12. Prospect and Approval Permission Seed Extension]]

Build Tenant SQL references and identity first, then CRM aggregate and Approvals schema/typed adapters, then create/list/detail/KPIs and review routes together. Archive/Restore may follow the initial slice under their explicit permission requirements. No arbitrary public POST /approvals. The historical generic mock is deprecated and hidden; remove its obsolete public surface in the implementation change. No bank user invitations, tenant region/branch grants or operational activation is unblocked by a prospect record.

API catalogues: Tenant (9 HTTP) [[3.5.4. Tenant Management API Index]] · Sales CRM (9 HTTP) [[3.5.11. Sales CRM API Index]] · Approvals (5 HTTP) [[3.5.12. Approvals API Index]]. No newly counted in-process API in this publication; utility ports are not extra HTTP routes.
