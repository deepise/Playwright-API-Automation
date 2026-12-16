---
pageId: "6815747"
title: "3.4.12. Sales / CRM Service"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-11-01T18:31:33.915Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/6815747/3.4.12.+Sales+CRM+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.12. Sales / CRM Service

**Summary:** Tracks the commercial side of the business — sales pipeline and the process of bringing a new bank or client onto the platform.

### Purpose & Responsibilities

The one service that isn't about the product's end-users at all — it's about the platform owner's own sales operations.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Sales Tracking | Pipeline and opportunity tracking for prospective clients |
| Bank Onboarding Pipeline | The specific workflow for moving a bank from prospect to live tenant |

### Dependencies

Feeds **Tenant Management Service** once a deal closes and a new tenant needs provisioning.

### Azure Services Used

- Azure SQL — transactional prospect, contact, note, ownership and approval integration records.

### Data Owned

Sales pipeline records, onboarding pipeline status.

### Notes

Worth deciding whether this stays in the platform long-term or is better served by an existing CRM (HubSpot, Salesforce) integrated via API — internal CRM builds often reinvent what off-the-shelf tools already do well.

## My Team workload boundary

The current feature needs a source-owned workload projection, not a new target-management mutation workflow. 3.4.12.1 Sales Workload Query Contract [[3.4.12.1. Sales Workload Query Contract for My Team]] defines personal current ownership, incomplete/overdue targets and distinct team aggregates. Its storage/provider implementation remains a dependency; the older provider summary is not proof of a built target repository or supported atomic cross-provider snapshot.

- Each row shows personal current workload: currentAssignedTenants, incompleteTargets and overdueTargets. A Manager's row does not roll up Executive assignments. Zero is valid only after a successful authoritative lookup finds no matching records.

- Current assigned tenants counts distinct prospect/bank tenant IDs currently owned directly by the member, including an Active Client if ownership remains. Unassigned prospects and former-owner access do not count. Department/reporting membership never implies ownership.

- Incomplete targets are current acquisition assignments without the approved initial-payment completion. Overdue is a subset whose original end date has passed. Archived/Lost/On Hold prospects remain incomplete and can be overdue; transfers preserve original dates. At a date-only deadline, overdue begins at00:00 Asia/Kolkata on the next day; timestamp deadlines use expires/endAt<=evaluatedAt. The owning Sales CRM contract must record which representation is used; no runtime interpretation of an ambiguous date.

- Team overdue KPI counts distinct underlying target IDs over the unfiltered self-inclusive team, once each. One target is not counted at both Manager and Executive after distribution. Do not add overdue to incomplete. Team membership does not alter historical completion credit.

- Sales CRM owns assignments/targets and their query implementation. User Management calls its batch and cohort aggregate ports, not foreign repositories. Team routes depend on a real provider-backed adapter; until it exists they are NOT STARTED/unavailable, not built with mock zeros. Any required metric failure returns503/3010; no partial success disguised as complete data.

- Membership/contact data and workload can be observed at different source times. Return workloadEvaluatedAt separately, document no cross-provider atomic snapshot, and revalidate the authorized team before serialization if a membership change is detected.

## Administrative user deactivation transfer contract

3.4.12.2 [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] specifies owner-generation fencing,atomic transfer/read ports and item-history obligations. This does not create a stop-gap prospect/target model. Until authoritative models support the same SQL UOW or a separately approved orchestration alternative,assigned-tenants/preview/deactivation remain unexposed. Existing workload contract3.4.12.1 remains separate.

## 18 October 2026 — approved SQL prospect and approval slice

The earlier Cosmos pipeline-storage suggestion is superseded. SQL owns the transactional bank/prospect/approval path; Cosmos continues to own Audit history. The new prospect/ownership model is authoritative for this slice, not a stop-gap. Targets, deadline/payment completion, full transfer items and owner-generation adapters remain incomplete and still gate My Team and user deactivation.

3.5.4 Tenant APIs [[3.5.4. Tenant Management API Index]] · 3.5.11 Sales CRM APIs [[3.5.11. Sales CRM API Index]] · 3.5.12 Approvals APIs [[3.5.12. Approvals API Index]] · 3.6.4 Tenant models [[3.6.4. Tenant Management Data Model]] · 3.6.11 CRM models [[3.6.11. Sales CRM Data Model]] · 3.6.12 Approvals models [[3.6.12. Approvals Data Model]] · approved decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]].

3.4.12.3 Pipeline owning utilities [[3.4.12.3. Prospect Pipeline Utilities and Approval Adapter]] and 3.4.12.4 jobs [[3.4.12.4. Sales CRM Prospect Background Jobs]] specify transactions, counts and absence semantics. No callbacks performing provider I/O are allowed under SQL locks.

# Active Clients utilities - built locally, not pushed, not deployed

Built locally on feat/active-clients (slices 1 to 4, slice 4 commit 75d900b); not pushed, not deployed, GitHub CI not run. 3.4.12.6. Active Clients Utilities and Adapters [[3.4.12.6. Active Clients Utilities and Adapters]]: owner-based contact disclosure helper (maskEmail and maskPhone), the allowed-actions derivation, the HR Admin state derivation (in Identity) and the KPI summary, and the shared port files.
