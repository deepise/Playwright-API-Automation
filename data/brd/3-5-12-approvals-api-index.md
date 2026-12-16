---
pageId: "117899460"
title: "3.5.12. Approvals API Index"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-10-31T21:07:36.847Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117899460/3.5.12.+Approvals+API+Index"
parentId: "5505026"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.5. API Specification"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.12. Approvals API Index

**Approved design —** 2026-10-18

## 1\. Purpose and ownership

3.5.12. Approvals API Index is the authoritative index for this approved prospect-creation and review slice. SQL is the transactional store. Tenant owns bank identity/reference data; CRM owns commercial prospect/ownership/notes; Approvals owns request/decision/routing history. Identity and Authorization remain owners of accounts and permissions. Typed ports share one explicit SQL UOW; foreign repositories and cross-provider transaction claims are forbidden.

## 2\. Scope and release boundary

The five-stage wizard saves atomically at final submission. No server draft API, bank-user invite, operational tenant provisioning, pricing/subscription mutation, target creation or follow-up creation is included in the prospect slice. Pending approvals are not ordinary backlog entries. Future territory ownership is not derived from state selection. The linked detailed pages added in this publication form the implementation contract. Since My Page (2026-11-01) the module also reviews a second request type, TARGET\_REASSIGNMENT (section "Request types" below).

## 3\. Published detailed specifications

| Page | Purpose/state |
| --- | --- |
| 3.5.12.0. Approvals Contract Decisions [[3.5.12.0. Approvals Contract Decisions]] | Approved design; implementation reported locally, see 3.5.0 |
| 3.5.12.1. List Approval Requests API Specification [[3.5.12.1. List Approval Requests API Specification]] | GET /api/v1/approvals — reported BUILT locally; historical mocks retired; CI/deployment unverified (see 3.5.0) |
| 3.5.12.2. Get Approval Request API Specification [[3.5.12.2. Get Approval Request API Specification]] | GET /api/v1/approvals/{approvalRequestId} — reported BUILT locally; historical mocks retired; CI/deployment unverified (see 3.5.0) |
| 3.5.12.3. Approve Prospect Request API Specification [[3.5.12.3. Approve Prospect Request API Specification]] | POST /api/v1/approvals/{approvalRequestId}/approve — reported BUILT locally; historical mocks retired; CI/deployment unverified (see 3.5.0) |
| 3.5.12.4. Reject Prospect Request API Specification [[3.5.12.4. Reject Prospect Request API Specification]] | POST /api/v1/approvals/{approvalRequestId}/reject — reported BUILT locally; historical mocks retired; CI/deployment unverified (see 3.5.0) |
| 3.5.12.5. Reassign Pending Approval Reviewer API Specification [[3.5.12.5. Reassign Pending Approval Reviewer API Specification]] | POST /api/v1/approvals/{approvalRequestId}/reassign — reported BUILT locally; historical mocks retired; CI/deployment unverified (see 3.5.0) |
| 3.5.12.6. Bulk Approve Prospect Requests API Specification [[3.5.12.6. Bulk Approve Prospect Requests API Specification]] | POST /api/v1/approvals/bulk-approve — added 2026-10-30; BUILT locally on feat/sales-pipeline; CI/deployment unverified (see 3.5.0) |
| 3.5.12.7. Pending Review Summary API Specification [[3.5.12.7. Pending Review Summary API Specification]] | GET /api/v1/approvals/summary — added 2026-10-30; BUILT locally on feat/sales-pipeline; CI/deployment unverified (see 3.5.0) |

## 4\. Cross-module references and implementation order

Tenant metadata decisions [[3.5.4.0. Tenant Prospect Metadata Contract Decisions]] · Pipeline decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]] · Approval decisions [[3.5.12.0. Approvals Contract Decisions]] · Reference seed contract [[3.7.11. Tenant and Sales Reference Data Seeder]] · Permission seed extension [[3.7.12. Prospect and Approval Permission Seed Extension]]

Build Tenant SQL references and identity first, then CRM aggregate and Approvals schema/typed adapters, then create/list/detail/KPIs and review routes together. Archive/Restore may follow the initial slice under their explicit permission requirements. No arbitrary public POST /approvals. The implementation session reports the obsolete generic Tenant/Approvals mocks retired; no arbitrary POST /approvals surface is approved. No bank user invitations, tenant region/branch grants or operational activation is unblocked by a prospect record.

API catalogues: Tenant (9 HTTP) [[3.5.4. Tenant Management API Index]] · Sales CRM (14 HTTP + 1 INTERNAL) [[3.5.11. Sales CRM API Index]] · Approvals (7 HTTP). The Sales Pipeline phase 1 (30 October 2026) adds 3.5.12.6 Bulk Approve and 3.5.12.7 Pending Review Summary, and amends List Approval Requests 3.5.12.1 (row fields city, state, stateId, branchCount, leadRating, submitterPositionCode, approvalVersion; filters submitterUserId, leadRating, search; sortDirection; oldest first by default) and Get Approval Request 3.5.12.2 (same fields). No newly counted in-process API; utility ports are not extra HTTP routes.

## Delivery evidence — 19 October 2026 reconciliation

Reported implementation is local feat/tenant-prospect-approvals from feat/user-management at 6d9a59a. It is not pushed and has no PR in the supplied report. No GitHub Actions or deployment is verified. Archive/Restore remain NOT STARTED/unexposed. New wording and security-contract corrections require code alignment; the status index separates implementation existence from acceptance and release evidence.

## Request types: PROSPECT\_CREATE and TARGET\_REASSIGNMENT (My Page)

**Implemented on local branch feat/my-page (2026-11-01); local validation only, GitHub CI and deployment unverified.** docs/decisions/2026-10-31-my-page.md (M9, C1, C14, C18) and ADR-0064.

- **Request type** `TARGET_REASSIGNMENT` (`APPROVAL_REQUEST_TYPE.TARGET_REASSIGNMENT`). It is opened by Request Target Reassignment (3.5.11.22) through the Approvals-owned submission port, by an Executive on their own target, naming a proposed assignee and a reason. The approval subject is the target's prospect id (C1): `subject_id` keeps its foreign key to the prospect, `subject_revision` is the next sequence for that type and subject and `subject_digest` is the SHA-256 of (target id, current assignee, proposed assignee). The only schema change in Approvals is the request-type check (and, for cancellation, the decision-shape and cancel-reason checks). The proposed assignee and reason are kept in the Sales CRM-owned table `sales_target_reassignment_requests`, read only through the typed port. No new HTTP route is added to this module.

- **Reviewer routing.** The reviewer is the requester's direct reporting manager when that manager is an eligible Sales Manager; when the Executive reports to a Head, or the manager is not eligible, the nearest eligible Head, then the chain root; never the requester. A Super Admin may also decide. A Manager's `APPROVAL.DECIDE` is limited to requests routed to them (anyone else is 5001).

- **One pending request per target.** The unique pending-per-subject rule gives it (a prospect with an open target cannot also be a pending PROSPECT\_CREATE); a second request is refused by Sales CRM (4116).

- **Decision.** Approval applies the reassignment (assignee, prospect owner, `MANUAL_ASSIGNMENT` ownership-history row, target event) in the deciding transaction through the Sales CRM-owned `TARGET_REASSIGNMENT_PORT` (apply and subject read); a target that can no longer change is 409/4115 and an ineligible assignee 422/4106, each leaving the request PENDING. Rejection leaves the target unchanged. It is never decided in bulk (5016). A pending request is cancelled (reason TARGET\_CHANGED) when its target closes, completes, reopens, moves or is reassigned, including by a deactivation transfer (3.5.11.I1 transferOpenTargets).

- **Notifications.** The reviewer is told through the new notification type TARGET\_REASSIGNMENT\_REQUESTED (EMAIL and IN\_APP; see 3.7.7.16) in place of APPROVAL\_REQUESTED; the requester is told of the outcome through the existing APPROVAL\_APPROVED and APPROVAL\_REJECTED types with the generic "request" wording (3.7.7.7, 3.7.7.8).

## Change note (2026-11-01, My Page)

The TARGET\_REASSIGNMENT request type is implemented on local branch feat/my-page (docs/decisions/2026-10-31-my-page.md M9, C1, C14, C18; ADR-0064); local validation only, GitHub CI and deployment unverified. The earlier "design approved, not built" amendment is folded into the section above. The seven HTTP routes are unchanged; List, Get, Approve, Reject, Bulk Approve and Reassign Reviewer now also handle the new type (see 3.5.12.1, 3.5.12.2, 3.5.12.3, 3.5.12.6).
