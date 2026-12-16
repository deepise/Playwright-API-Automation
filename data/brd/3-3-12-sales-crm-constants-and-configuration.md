---
pageId: "118095920"
title: "3.3.12. Sales CRM Constants and Configuration"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-11-01T18:31:11.681Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118095920/3.3.12.+Sales+CRM+Constants+and+Configuration"
parentId: "68845569"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.3. Configuration"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.12. Sales CRM Constants and Configuration

**Approved design —** 2026-10-18

## 1\. Purpose and ownership

3.3.12. Sales CRM Constants and Configuration is the authoritative index for this approved prospect-creation and review slice. SQL is the transactional store. Tenant owns bank identity/reference data; CRM owns commercial prospect/ownership/notes; Approvals owns request/decision/routing history. Identity and Authorization remain owners of accounts and permissions. Typed ports share one explicit SQL UOW; foreign repositories and cross-provider transaction claims are forbidden.

## 2\. Scope and release boundary

The five-stage wizard saves atomically at final submission. No server draft API, bank-user invite, operational tenant provisioning, pricing/subscription mutation, target creation or follow-up creation is included. Pending approvals are not ordinary backlog entries. Future territory ownership is not derived from state selection. The linked detailed pages added in this publication form the implementation contract.

## 3\. Published detailed specifications

| Page | Purpose/state |
| --- | --- |
| 3.3.12.1. Sales CRM Code Constants [[3.3.12.1. Sales CRM Code Constants]] | Approved design; initial slice reported implemented through PR #128; D4/D16 alignment reported on PR #130 (open), local validation only |
| 3.3.12.2. Sales CRM Non-Secret Configuration [[3.3.12.2. Sales CRM Non-Secret Configuration]] | Approved design; initial slice reported implemented through PR #128; D4/D16 alignment reported on PR #130 (open), local validation only |
| 3.3.12.3. Sales CRM Secret Configuration [[3.3.12.3. Sales CRM Secret Configuration]] | Approved design; initial slice reported implemented through PR #128; D4/D16 alignment reported on PR #130 (open), local validation only |

## 4\. Cross-module references and implementation order

Tenant metadata decisions [[3.5.4.0. Tenant Prospect Metadata Contract Decisions]] · Pipeline decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]] · Approval decisions [[3.5.12.0. Approvals Contract Decisions]] · Reference seed contract [[3.7.11. Tenant and Sales Reference Data Seeder]] · Permission seed extension [[3.7.12. Prospect and Approval Permission Seed Extension]]

Build Tenant SQL references and identity first, then CRM aggregate and Approvals schema/typed adapters, then create/list/detail/KPIs and review routes together. Archive/Restore may follow the initial slice under their explicit permission requirements. No arbitrary public POST /approvals. The historical generic mock is deprecated and hidden; remove its obsolete public surface in the implementation change. No bank user invitations, tenant region/branch grants or operational activation is unblocked by a prospect record.

API catalogues: Tenant (9 HTTP) [[3.5.4. Tenant Management API Index]] · Sales CRM (10 HTTP) [[3.5.11. Sales CRM API Index]] · Approvals (5 HTTP) [[3.5.12. Approvals API Index]]. No newly counted in-process API in this publication; utility ports are not extra HTTP routes.

## 5\. Active Clients pages - built locally, not pushed, not deployed

| Page | Purpose/state |
| --- | --- |
| 3.3.12.6. Active Clients Constants [[3.3.12.6. Active Clients Constants]] | Built locally (slices 1 to 4, commit 75d900b), not pushed, not deployed, GitHub CI not run: client status, HR Admin state, allowed actions, sort fields, SALES\_CRM.CLIENT.\* permissions, operations, audit events, errors 4125 to 4129 |
| 3.3.12.7. Active Clients Configuration [[3.3.12.7. Active Clients Configuration]] | Built locally (slice 4, commit 75d900b), not pushed, not deployed, GitHub CI not run: SALES\_CRM\_CLIENTS\_PAGE\_DEFAULT\_LIMIT (default 25); no secret |
