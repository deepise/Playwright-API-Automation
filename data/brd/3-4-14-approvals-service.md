---
pageId: "118095937"
title: "3.4.14. Approvals Service"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-18T13:00:18.019Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118095937/3.4.14.+Approvals+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.14. Approvals Service

**Approved design —** 2026-10-18

## 1\. Purpose and ownership

3.4.14. Approvals Service is the authoritative index for this approved prospect-creation and review slice. SQL is the transactional store. Tenant owns bank identity/reference data; CRM owns commercial prospect/ownership/notes; Approvals owns request/decision/routing history. Identity and Authorization remain owners of accounts and permissions. Typed ports share one explicit SQL UOW; foreign repositories and cross-provider transaction claims are forbidden.

## 2\. Scope and release boundary

The five-stage wizard saves atomically at final submission. No server draft API, bank-user invite, operational tenant provisioning, pricing/subscription mutation, target creation or follow-up creation is included. Pending approvals are not ordinary backlog entries. Future territory ownership is not derived from state selection. The linked detailed pages added in this publication form the implementation contract.

## 3\. Published detailed specifications

| Page | Purpose/state |
| --- | --- |
| 3.4.14.1. Approval Routing and Decision Utilities [[3.4.14.1. Approval Routing and Decision Utilities]] | Approved design; implementation NOT STARTED |
| 3.4.14.2. Approvals Background Jobs [[3.4.14.2. Approvals Background Jobs]] | Approved design; implementation NOT STARTED |

## 4\. Cross-module references and implementation order

Tenant metadata decisions [[3.5.4.0. Tenant Prospect Metadata Contract Decisions]] · Pipeline decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]] · Approval decisions [[3.5.12.0. Approvals Contract Decisions]] · Reference seed contract [[3.7.11. Tenant and Sales Reference Data Seeder]] · Permission seed extension [[3.7.12. Prospect and Approval Permission Seed Extension]]

Build Tenant SQL references and identity first, then CRM aggregate and Approvals schema/typed adapters, then create/list/detail/KPIs and review routes together. Archive/Restore may follow the initial slice under their explicit permission requirements. No arbitrary public POST /approvals. The historical generic mock is deprecated and hidden; remove its obsolete public surface in the implementation change. No bank user invitations, tenant region/branch grants or operational activation is unblocked by a prospect record.

API catalogues: Tenant (9 HTTP) [[3.5.4. Tenant Management API Index]] · Sales CRM (9 HTTP) [[3.5.11. Sales CRM API Index]] · Approvals (5 HTTP) [[3.5.12. Approvals API Index]]. No newly counted in-process API in this publication; utility ports are not extra HTTP routes.
