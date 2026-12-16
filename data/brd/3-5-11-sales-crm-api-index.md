---
pageId: "118128706"
title: "3.5.11. Sales CRM API Index"
spaceKey: "MIDAS"
version: 21
lastModified: "2026-11-03T04:18:31.839Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118128706/3.5.11.+Sales+CRM+API+Index"
parentId: "5505026"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.5. API Specification"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11. Sales CRM API Index

**Approved design —** 2026-10-18

note123bec1f98a9panel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds the INTERNAL contract [3.5.11.I1. Sales User Obligations](/wiki/spaces/IB/pages/133365763/3.5.11.I1.+Sales+User+Obligations+Contract+Specification) (`SALES_USER_OBLIGATIONS_PORT`), BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

## 1\. Purpose and ownership

3.5.11. Sales CRM API Index is the authoritative index for this approved prospect-creation and review slice. SQL is the transactional store. Tenant owns bank identity/reference data; CRM owns commercial prospect/ownership/notes; Approvals owns request/decision/routing history. Identity and Authorization remain owners of accounts and permissions. Typed ports share one explicit SQL UOW; foreign repositories and cross-provider transaction claims are forbidden.

## 2\. Scope and release boundary

The five-stage wizard saves atomically at final submission. No server draft API, bank-user invite, operational tenant provisioning, pricing/subscription mutation, target creation or follow-up creation is included. Pending approvals are not ordinary backlog entries. Future territory ownership is not derived from state selection. The linked detailed pages added in this publication form the implementation contract.

Approved extension (2026-10-26

## 3\. Published detailed specifications

| Page | Purpose/state |
| --- | --- |
| 3.5.11.0. Prospect Pipeline Contract Decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]] | Approved design; implementation reported locally, see 3.5.0. D4 amended and D16 approved 26 October 2026; My Page amendments of 2026-10-31 and 2026-11-01 (C19 secondary contact, C22 error 4123, C24 error 4124) added on local branch feat/my-page |
| 3.5.11.1. Create Prospect API Specification [[3.5.11.1. Create Prospect API Specification]] | POST /api/v1/sales/prospects — reported BUILT locally; optional secondaryContact added on local branch feat/my-page (2026-11-01); CI/deployment unverified (see 3.5.0) |
| 3.5.11.2. List Sales Pipeline Prospects API Specification [[3.5.11.2. List Sales Pipeline Prospects API Specification]] | GET /api/v1/sales/prospects — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.11.3. Get Sales Pipeline Summary API Specification [[3.5.11.3. Get Sales Pipeline Summary API Specification]] | GET /api/v1/sales/prospects/summary — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.11.4. Get Prospect Details API Specification [[3.5.11.4. Get Prospect Details API Specification]] | GET /api/v1/sales/prospects/{prospectId} — reported BUILT locally; secondaryContact (null when none) added on local branch feat/my-page (2026-11-01); CI/deployment unverified (see 3.5.0) |
| 3.5.11.5. List Eligible Prospect Owners API Specification [[3.5.11.5. List Eligible Prospect Owners API Specification]] | GET /api/v1/sales/prospects/eligible-owners — reported BUILT locally; D4 as amended / D16: Super Admin all eligible Heads, Managers and Executives; Head themself or a Manager or Executive in their own downline; Manager themself or an Executive in their own downline; Executive-only 403/2008. CI/deployment unverified (see 3.5.0) |
| 3.5.11.6. Withdraw Prospect Submission API Specification [[3.5.11.6. Withdraw Prospect Submission API Specification]] | POST /api/v1/sales/prospects/{prospectId}/withdraw — reported BUILT locally; CI/deployment unverified (see 3.5.0) |
| 3.5.11.7. Resubmit Prospect for Approval API Specification [[3.5.11.7. Resubmit Prospect for Approval API Specification]] | POST /api/v1/sales/prospects/{prospectId}/resubmit — reported BUILT locally; optional secondaryContact added on local branch feat/my-page (2026-11-01); CI/deployment unverified (see 3.5.0) |
| 3.5.11.8. Archive Prospect API Specification [[3.5.11.8. Archive Prospect API Specification]] | POST /api/v1/sales/prospects/{prospectId}/archive — BUILT locally on feat/sales-pipeline (exposed 2026-10-30 with SALES\_CRM.PROSPECT.ARCHIVE; Super Admin or Sales Head); CI/deployment unverified (see 3.5.0) |
| 3.5.11.9. Restore Archived Prospect API Specification [[3.5.11.9. Restore Archived Prospect API Specification]] | POST /api/v1/sales/prospects/{prospectId}/restore — BUILT locally on feat/sales-pipeline (exposed 2026-10-30 with SALES\_CRM.PROSPECT.RESTORE; Super Admin only); CI/deployment unverified (see 3.5.0) |
| 3.5.11.10. Assign Prospect Owner API Specification [[3.5.11.10. Assign Prospect Owner API Specification]] | POST /api/v1/sales/prospects/{prospectId}/assign-owner — reported BUILT locally (PR #130, open); design and D16 approved 26 October 2026; refuses a prospect with an open target (409/4124, C24) on local branch feat/my-page (2026-11-01); CI/deployment unverified (see 3.5.0) |
| 3.5.11.14. List Eligible Target Assignees API Specification [[3.5.11.14. List Eligible Target Assignees API Specification]] | GET /api/v1/sales/targets/eligible-assignees — added 2026-10-30; BUILT locally on feat/sales-pipeline; amended on local branch feat/my-page (2026-11-01): a Super Admin may also assign a Head (M7), optional prospectIds narrows the options (C22); CI/deployment unverified (see 3.5.0) |
| 3.5.11.13. Assign Target API Specification [[3.5.11.13. Assign Target API Specification]] | POST /api/v1/sales/targets — added 2026-10-30; BUILT locally on feat/sales-pipeline; amended on local branch feat/my-page (2026-11-01): Head as assignee (M7), forward stage skips, Lost or Rejected prospects restart at NEW, a prospect created by an Executive who still owns it goes only to that Executive (409/4123, C22); CI/deployment unverified (see 3.5.0) |
| 3.5.11.12. Get Target Periods API Specification [[3.5.11.12. Get Target Periods API Specification]] | GET /api/v1/sales/targets/periods — added 2026-10-30; BUILT locally on feat/sales-pipeline; CI/deployment unverified (see 3.5.0) |
| 3.5.11.11. Edit Prospect API Specification [[3.5.11.11. Edit Prospect API Specification]] | PATCH /api/v1/sales/prospects/{prospectId} — added 2026-10-30; BUILT locally on feat/sales-pipeline; optional secondaryContact (absent unchanged, object adds or replaces, null removes) added on local branch feat/my-page (2026-11-01); CI/deployment unverified (see 3.5.0) |
| 3.5.11.15. List My Page Targets API Specification [[3.5.11.15. List My Page Targets API Specification]] | GET /api/v1/sales/targets — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.16. Get My Page Summary API Specification [[3.5.11.16. Get My Page Summary API Specification]] | GET /api/v1/sales/targets/summary — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.17. Get Target Details API Specification [[3.5.11.17. Get Target Details API Specification]] | GET /api/v1/sales/targets/{targetId} — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.18. Update Target Stage API Specification [[3.5.11.18. Update Target Stage API Specification]] | POST /api/v1/sales/targets/{targetId}/stage — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.19. Reopen Target API Specification [[3.5.11.19. Reopen Target API Specification]] | POST /api/v1/sales/targets/{targetId}/reopen — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.20. List Eligible Target Reassignees API Specification [[3.5.11.20. List Eligible Target Reassignees API Specification]] | GET /api/v1/sales/targets/{targetId}/eligible-reassignees — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.21. Reassign Target API Specification [[3.5.11.21. Reassign Target API Specification]] | POST /api/v1/sales/targets/{targetId}/reassign — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.22. Request Target Reassignment API Specification [[3.5.11.22. Request Target Reassignment API Specification]] | POST /api/v1/sales/targets/{targetId}/reassignment-requests — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.23. Send Payment Details API Specification [[3.5.11.23. Send Payment Details API Specification]] | POST /api/v1/sales/targets/{targetId}/payment-details/send — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.24. Confirm Payment API Specification [[3.5.11.24. Confirm Payment API Specification]] | POST /api/v1/sales/targets/{targetId}/payment/confirm — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.25. Get Organisation Details API Specification [[3.5.11.25. Get Organisation Details API Specification]] | GET /api/v1/sales/organisation-details — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.26. Update Organisation Details API Specification [[3.5.11.26. Update Organisation Details API Specification]] | PUT /api/v1/sales/organisation-details — My Page; implemented on local branch feat/my-page (2026-11-01); local validation only; CI/deployment unverified (see 3.5.0) |
| 3.5.11.27. List Active Clients API Specification [[3.5.11.27. List Active Clients API Specification]] | GET /api/v1/sales/clients — Active Clients; BUILT (slice 4, commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed (see 3.5.0) |
| 3.5.11.28. Get Active Clients Summary API Specification [[3.5.11.28. Get Active Clients Summary API Specification]] | GET /api/v1/sales/clients/summary — Active Clients; BUILT (slice 4, commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed (see 3.5.0) |
| 3.5.11.29. List Active Client Filter Options API Specification [[3.5.11.29. List Active Client Filter Options API Specification]] | GET /api/v1/sales/clients/filter-options — Active Clients; BUILT (slice 4, commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed (see 3.5.0) |
| 3.5.11.30. Get Client Details API Specification [[3.5.11.30. Get Client Details API Specification]] | GET /api/v1/sales/clients/{tenantId} — Active Clients; BUILT (slice 4, commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed (see 3.5.0) |
| 3.5.11.31. Invite HR Admin API Specification [[3.5.11.31. Invite HR Admin API Specification]] | POST /api/v1/sales/clients/{tenantId}/hr-admin-invitation — Active Clients; BUILT (slice 4, commit 75d900b; bank first user contract slice 3, commit 0040c56); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed (see 3.5.0) |
| 3.5.11.32. Resend HR Admin Invitation API Specification [[3.5.11.32. Resend HR Admin Invitation API Specification]] | POST /api/v1/sales/clients/{tenantId}/hr-admin-invitation/resend — Active Clients; BUILT (slice 4, commit 75d900b; slice 3, commit 0040c56); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed (see 3.5.0) |
| 3.5.11.33. Edit Client Details API Specification [[3.5.11.33. Edit Client Details API Specification]] | PATCH /api/v1/sales/clients/{tenantId} — Active Clients; BUILT (slice 4, commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed (see 3.5.0); registration number and bank type editable by Super Admin, tier derived from the branch count |
| 3.5.11.34. Deactivate Client API Specification [[3.5.11.34. Deactivate Client API Specification]] | POST /api/v1/sales/clients/{tenantId}/deactivate — Active Clients; BUILT (slice 4, commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed (see 3.5.0) |
| 3.5.11.35. Restore Client API Specification [[3.5.11.35. Restore Client API Specification]] | POST /api/v1/sales/clients/{tenantId}/restore — Active Clients; BUILT (slice 4, commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed (see 3.5.0) |
| 3.5.11.I1. Sales User Obligations Contract Specification [[3.5.11.I1. Sales User Obligations Contract Specification]] | INTERNAL in-process contract `SALES_USER_OBLIGATIONS_PORT` (lockAndCount, listAssignedBanks) for User Management deactivation obligations and assignedBanks — BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed; Release 1 amendment approved 28 October 2026. The deactivation transfer `transferOpenTargets` (My Page M15, C23) is implemented on local branch feat/my-page (2026-11-01) on the separate port `SALES_TARGET_TRANSFER_PORT`; local validation only |

## 4\. Cross-module references and implementation order

Tenant metadata decisions [[3.5.4.0. Tenant Prospect Metadata Contract Decisions]] · Pipeline decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]] · Approval decisions [[3.5.12.0. Approvals Contract Decisions]] · Reference seed contract [[3.7.11. Tenant and Sales Reference Data Seeder]] · Permission seed extension [[3.7.12. Prospect and Approval Permission Seed Extension]]

Build Tenant SQL references and identity first, then CRM aggregate and Approvals schema/typed adapters, then create/list/detail/KPIs and review routes together. Archive/Restore may follow the initial slice under their explicit permission requirements. No arbitrary public POST /approvals. The implementation session reports the obsolete generic Tenant/Approvals mocks retired; no arbitrary POST /approvals surface is approved. No bank user invitations, tenant region/branch grants or operational activation is unblocked by a prospect record.

API catalogues: Tenant (9 HTTP) [[3.5.4. Tenant Management API Index]] · Sales CRM (26 HTTP + 1 INTERNAL) · Approvals (7 HTTP) [[3.5.12. Approvals API Index]]. The original publication added no counted in-process API; Release 1 (28 October 2026) adds one counted INTERNAL contract, 3.5.11.I1 Sales User Obligations; the Sales Pipeline phase 1 (30 October 2026) adds four HTTP pages here (3.5.11.11-3.5.11.14) and two in Approvals (3.5.12.6, 3.5.12.7); the My Page release (3.5.11.15-3.5.11.26) adds twelve HTTP pages here. The same releases amend List Sales Pipeline Prospects 3.5.11.2 (createdBy/archivedBy/archiveReason, branchBand, wider search, archiveStatus ACTIVE/PENDING/ARCHIVED/ALL), Get Sales Pipeline Summary 3.5.11.3 (pendingApproval is the organisation-wide pending count) and Get Prospect Details 3.5.11.4 (createdBy/archivedBy/archiveReason, secondaryContact). Other utility ports are not extra HTTP routes or counted APIs. The Approvals count is owned by the Approvals catalogue; the counts above are those of this index.

### My Page amendments (2026-10-31, 2026-11-01)

**Implemented on local branch feat/my-page (2026-11-01); local validation only, GitHub CI and deployment unverified.** docs/decisions/2026-10-31-my-page.md (ADR-0063, ADR-0064) with the PO rulings of 2026-10-31 and 2026-11-01. Adds twelve HTTP pages 3.5.11.15 to 3.5.11.26 (My Page targets, stage workflow, reassignment, payment details, organisation details), so this catalogue is Sales CRM (26 HTTP + 1 INTERNAL). My Page is the caller's own view: a Head, a Manager and an Executive see and act only on targets assigned to them, a Super Admin sees all (C20). Also: an optional second prospect contact (3.5.11.1, .4, .7, .11; C19), a prospect created by an Executive who still owns it can be given a target only to that Executive (409/4123, 3.5.11.13 and .14; C22), Assign Prospect Owner refuses a prospect with an open target (409/4124, 3.5.11.10; C24), and deactivation moves every owned prospect to the recipient (C23). Extends the INTERNAL contract 3.5.11.I1 with transferOpenTargets, on the port SALES\_TARGET\_TRANSFER\_PORT. Amends 3.5.4.1 (ten stages, M1), 3.5.11.0, 3.5.11.13 and 3.5.11.14 (a Super Admin may assign a Head, M7), 3.5.9.9 (EXTERNAL\_EMAIL audience) and Approvals 3.5.12 (request type TARGET\_REASSIGNMENT).

## Delivery evidence

3.5.11.1–.7: implemented on feat/tenant-prospect-approvals and merged into feat/user-management through PR #128 (37b5558). 3.5.11.10: implemented on feat/prospect-owner-assignment, PR #130 into feat/user-management, open and under review. 3.5.11.8, .9 and .11–.14: implemented on feat/sales-pipeline (2026-10-30; decisions in docs/decisions/2026-10-29-sales-pipeline-phase-1.md; merged as PR #144). 3.5.11.15–.26 and the My Page amendments (secondary contact, 4123, 4124, deactivation transfer): implemented on local branch feat/my-page (2026-11-01; decisions in docs/decisions/2026-10-31-my-page.md), local validation only, not pushed, not deployed. No GitHub Actions run or deployment is verified for any of these. The status index separates implementation existence from acceptance and release evidence.

### Active Clients (built, slices 1 to 4)

**Built on branch feat/active-clients (slices 1 to 4; slice 4 is commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed.** PO-approved design in docs/decisions/2026-11-01-active-clients.md (ADR-0065, ADR-0066). The nine HTTP pages 3.5.11.27 to 3.5.11.35 (List Active Clients, Get Active Clients Summary, List Active Client Filter Options, Get Client Details, Invite HR Admin, Resend HR Admin Invitation, Edit Client Details, Deactivate Client, Restore Client) are built (slice 4). Counting them, and not the Sales Performance pages that live on a separate branch, this catalogue is Sales CRM (35 HTTP + 1 INTERNAL) on feat/active-clients; the 26 HTTP + 1 INTERNAL figure above is the count before Active Clients. Slice 1 (commit a8a463b) built the tenant lifecycle and the activation of the bank by Confirm Payment (3.5.11.24) in the same transaction, so the pipeline list and summary (3.5.11.2, 3.5.11.3) no longer include an activated bank; slice 2 (commits d54af62 and 84590bd) built the tenant access gate; slice 3 (commit 0040c56) built the bank first user contract. The error codes 4125 to 4129 are built. Decisions: see the page Active Clients, tenant lifecycle and bank first user, under 3.5.11.0.

### Sales Performance (designed 2026-11-01, not built)

**Designed 2026-11-01, not built (NOT STARTED).** PO-approved design in docs/decisions/2026-11-01-sales-performance.md (ADR-0067); implementation planned on branch feat/sales-performance. Adds four HTTP pages under /api/v1/sales/performance. The 26 HTTP + 1 INTERNAL count above is unchanged until the routes are built; once built, and with Active Clients, this catalogue is Sales CRM (39 HTTP + 1 INTERNAL).

| Page | Purpose / state |
| --- | --- |
| 3.5.11.36. Get Sales Performance Summary API Specification [[3.5.11.36. Get Sales Performance Summary API Specification]] | GET /api/v1/sales/performance/summary - KPIs, monthly series, team comparison, filter options; Designed 2026-11-01, not built (NOT STARTED) |
| 3.5.11.37. List Sales Performance Ranking API Specification [[3.5.11.37. List Sales Performance Ranking API Specification]] | GET /api/v1/sales/performance/ranking - individual ranking, capped at 10; Designed 2026-11-01, not built (NOT STARTED) |
| 3.5.11.38. List Sales Performance Pending Targets API Specification [[3.5.11.38. List Sales Performance Pending Targets API Specification]] | GET /api/v1/sales/performance/pending - open targets, capped at 10; Designed 2026-11-01, not built (NOT STARTED) |
| 3.5.11.39. Export Sales Performance API Specification [[3.5.11.39. Export Sales Performance API Specification]] | POST /api/v1/sales/performance/export - Super Admin only, one CSV with two sections, audited; Designed 2026-11-01, not built (NOT STARTED) |
| 3.5.11.40. Get Sales Dashboard API Specification [[3.5.11.40. Get Sales Dashboard API Specification]] | GET /api/v1/sales/dashboard - the landing page in one read-only call (Active Clients, Backlog, Achievement, Needs Attention, My Page, Sales Team and User Management cards); implemented locally on feat/sales-dashboard (2026-11-03); local fresh-database gate run (e2e timeouts passed on rerun); CI/deployment unverified (see 3.5.0) |

Supporting pages: 3.5.3.I1 Sales Performance Roster Contract [[3.5.3.I1. Sales Performance Roster Contract Specification]] (new INTERNAL contract, provided by User Management), 3.3.12.8 constants, 3.3.12.9 configuration, 3.4.12.7 utilities and adapters; error codes 4130 to 4132; the Sales Performance page (12419105) carries the PO rulings.

**Sales Performance update (2026-11-01):** the four pages 3.5.11.36 to 3.5.11.39 and the roster contract 3.5.3.I1 are now **BUILT locally on branch feat/sales-performance** (not pushed or deployed; local validation only; see 3.5.0). This supersedes the "Designed, not built" wording of the Sales Performance section above. Counts once merged with Active Clients: Sales CRM 39 HTTP + 1 INTERNAL.

**Sales Dashboard update (2026-11-03):** 3.5.11.40 Get Sales Dashboard (GET /api/v1/sales/dashboard) is implemented locally on branch feat/sales-dashboard (PO rulings of 2026-11-02, docs/decisions/2026-11-02-sales-dashboard.md); this slice is not committed, pushed or deployed; see 3.5.0. It also changes Get Sales Pipeline Summary 3.5.11.3: totalProspects, hotLeads and pendingApproval now follow the organisation-wide backlog rule. Counts once merged with Active Clients and Sales Performance: Sales CRM 40 HTTP + 1 INTERNAL.
