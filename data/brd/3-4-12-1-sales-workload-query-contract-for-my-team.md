---
pageId: "116719866"
title: "3.4.12.1. Sales Workload Query Contract for My Team"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-12-07T11:05:14.655Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/116719866/3.4.12.1.+Sales+Workload+Query+Contract+for+My+Team"
parentId: "6815747"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.12. Sales / CRM Service"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.12.1. Sales Workload Query Contract for My Team

**Table of Contents**

> **Info**
>
> Approved design on 2026-10-17

## 1\. Contract name and owner

SalesWorkloadQueryPort — Sales CRM-owned read-only in-process contract supporting User Management My Team. This utility specifies only workload semantics/ownership; it does not choose CRM storage, create a public CRM API or claim the target/assignment model is implemented.

## 2\. Authority and input boundaries

Accept only an in-process server-resolved AuthorizedSalesCohort from User Management plus current principal, not a frontend actor/root/tenant selector or a reusable HTTP authorization token. Sales CRM verifies the current TEAM.READ witness and asks the owning cohort policy to validate included users; it does not trust a caller-provided array as authority. A role or department alone grants no metrics visibility. Revalidate on detected scope changes; unavailable Authorization503/2020, missing permission403/2008, required provider outage503/3010 at the public boundary.

## 3\. Typed interface

```typescript
interface MemberWorkload {
 userId:string;currentAssignedTenants:number;incompleteTargets:number;overdueTargets:number;
}
interface SalesWorkloadQueryPort {
 getMembers(input:{
  principal:AuthenticatedPrincipal;cohort:AuthorizedSalesCohort;
  memberUserIds:readonly string[]; // unique subset of authorized page, max100
  evaluatedAt:string;
 }):Promise<{items:MemberWorkload[];workloadEvaluatedAt:string}>;
 summarize(input:{
  principal:AuthenticatedPrincipal;cohort:AuthorizedSalesCohort;evaluatedAt:string;
 }):Promise<{assignedTenants:number;overdueTargets:number;workloadEvaluatedAt:string}>;
}
// AuthenticatedPrincipal / AuthorizedSalesCohort are owning/shared in-process contracts.
// Each requested member has exactly one result, including an authoritative zero.
// Missing or duplicate results are an integrity error, never synthesized as zeros.
// summarize aggregates distinct tenant IDs (assignedTenants, D2 of 27 October 2026) and
// distinct target IDs within the complete cohort; no HTTP page-ID loop.
// No figure is returned as 0 unless an implemented authoritative query found none (D1).
```

## 4\. Canonical metric definitions

- Each row shows personal current workload: currentAssignedTenants, incompleteTargets and overdueTargets. A Manager's row does not roll up Executive assignments. Zero is valid only after a successful authoritative lookup finds no matching records.

- Current assigned tenants counts distinct prospect/bank tenant IDs currently owned directly by the member, including an Active Client if ownership remains. Unassigned prospects and former-owner access do not count. Department/reporting membership never implies ownership.

- Team assigned tenants (assignedTenants, D2 of 2026-10-27

- Incomplete targets are the member's OPEN targets (not completed, not closed), On Hold ones included. Overdue is the subset that is Overdue by the global target status rule: open, not On Hold, and today (India time) is after the period end, whatever the stage. An On Hold target stops its clock and adds 0 to overdueTargets; closed (Lost, Rejected) and completed targets are neither incomplete nor overdue. Transfers preserve original dates. At a date-only deadline, overdue begins at 00:00 Asia/Kolkata on the next day; timestamp deadlines use expires/endAt<=evaluatedAt. The owning Sales CRM contract must record which representation is used; no runtime interpretation of an ambiguous date. (Amended 2026-11-02, PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T6.)

- Team overdue KPI counts distinct underlying target IDs that are Overdue by the global rule (open, not On Hold, due date before today in India time) over the unfiltered self-inclusive team, once each. One target is not counted at both Manager and Executive after distribution. Do not add overdue to incomplete. Team membership does not alter historical completion credit.

- Sales CRM owns assignments/targets and their query implementation. User Management calls its batch and cohort aggregate ports, not foreign repositories. Team routes depend on a real provider-backed adapter; until it exists they are NOT STARTED/unavailable, not built with mock zeros. Any required metric failure returns503/3010; no partial success disguised as complete data.

- Membership/contact data and workload can be observed at different source times. Return workloadEvaluatedAt separately, document no cross-provider atomic snapshot, and revalidate the authorized team before serialization if a membership change is detected.

## 5\. Time and consistency

Current ownership is evaluated by the authoritative provider. evaluatedAt is server time, never a client-supplied aging override. The initial bank-target date-only business timezone is Asia/Kolkata; store original target calendar dates and compare against the start of the following local day. Retain timestamp precision where the owning target model uses explicit instants. Return workloadEvaluatedAt as the actual observation time, not a falsely backdated snapshot. No cross-SQL/Cosmos atomic read claim. If sources cannot honor the required contract, fail unavailable rather than invent a cross-provider snapshot.

## 6\. Serialized internal example

```json
{
  "items": [
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
      "currentAssignedTenants": 3,
      "incompleteTargets": 2,
      "overdueTargets": 1
    }
  ],
  "workloadEvaluatedAt": "2026-10-17T18:00:00.000Z"
}
```

## 7\. Performance, failures and effects

One batch per returned page, one cohort aggregate per summary; no per-member HTTP/provider N+1. Read-only: no target reassignment, session renewal, metrics writeback or business notification/Audit event. Provider queries are parameterized, bounded by the parent10s deadline, cancellable where supported and validated for RU/query-plan cost on the chosen actual provider. Do not introduce account keys or copy secrets to User Management. Missing provider adapter is a release blocker for the two team routes, not a mock-success mode.

## 8\. Acceptance criteria

- Real SQL tests for Super Admin, two unrelated Heads, Manager downline, Executive directory denial/self-team, multi-role actors and tenant-scoped grants.

- Self included exactly once, Head+2Managers+5Executives gives8, pending placements, inactive members, revoked invite exclusion, explicit reassignment excludes the former branch.

- Literal name/email/code search, unknown IDs, repeated/unknown params, invalid sorts, null dates, stable ties, empty-page total anchor, unauthorized option/count leakage.

- Summary unchanged by table filters; each person counted by primary position once, sum of position buckets equals total, unavailable sources never become zeros.

- First activation sets joining date once; null pending dates; reactivation preserves; UTC midnight boundary; avatars null/initials and no upload claim.

- Batch workload/no N+1; direct ownership vs manager rollup; deduplicated targets, overdue boundary, On Hold included in incompleteTargets but never overdue, Lost/Rejected and completed excluded from both, transfer excludes previous owner.

- assignedTenants (D2): self inclusion; downline boundary; distinct counting across the cohort, including member lists beyond the SQL parameter ceiling; archived, pending, rejected, withdrawn and unassigned prospects excluded; a transfer counts for the current owner only; filter independence; a failed read is an error (503/3010 at the boundary), never 0.

- Real Audit adapter/guard errors and Swagger machine-readable contracts. Measure query plans on high-volume hierarchy, names/email/code search and counts before release. Local gates, GitHub CI, migrated environments and real-provider evidence reported separately.

## Related published feature contracts

3.5.3.0 §12 approved decisions [[3.5.3.0. Create User and Department Contract Decisions]]; 3.5.3.1 List Users [[3.5.3.1. List Users API Specification]]; 3.6.1.14 Identity directory view [[3.6.1.14. User Directory Projection (Published Read View)]]; 3.6.3.5 Directory/Team read model [[3.6.3.5. User Directory and Team Read Model]]; 3.4.12.1 Sales CRM workload port.

## 18 October 2026 — partial authoritative CRM foundation now published

Sales CRM physical prospect models [[3.6.11. Sales CRM Data Model]] and Approval models [[3.6.12. Approvals Data Model]] now define transactional SQL prospect creation/admission/initial ownership. This settles the earlier store ambiguity for these entities. It does not complete acquisition targets, date periods, payment/completion credit, comprehensive ownership-transfer item history or all affected-owner generation/fencing adapters.

Retain the current release gate: My Team workload routes and user Preview/Deactivate/Assigned Tenants remain unexposed until their complete contracts are implemented and verified. Do not replace the real adapter requirement with fake zeros, nullable workload or a dead route. Initial prospect ownership history is not proof of deactivation-transfer support.

## 27 October 2026 — D1 no target zeros; D2 assignedTenants; implementation status

**D1.** incompleteTargets and overdueTargets are never returned as 0 merely because Sales CRM has no acquisition-target model or implemented query; 0 is valid only when an implemented authoritative query succeeds and finds no matching targets. Until the target model and its query exist, no adapter is bound to SALES\_WORKLOAD\_QUERY, User Management's team reads answer 503/3010 internally, and 3.5.3.13 and 3.5.3.14 stay unregistered and NOT STARTED. An earlier exposure needs a separately approved staged-release amendment.

**D2.** summarize returns assignedTenants (definition in section 4) for 3.5.3.14.

**Implementation status (PR #135).** The ownership half is implemented and tested against SQL Server: Sales CRM's TenantOwnershipWorkloadService (re-verifies TEAM.READ; per-member currentAssignedTenants and the cohort's distinct assignedTenants) over SalesWorkloadPrismaRepository (sales\_prospects owner\_user\_id, ACCEPTED, archived\_at null; index IX\_sales\_prospects\_owner; no schema change). It is deliberately not bound to the port. The target half is NOT STARTED: it needs the acquisition-target model (targets, original end dates, initial-payment completion, transfer rules) and its query.

## Contract amendment — 29 October 2026 (supersedes D1 and the release-blocker wording in sections 3, 4 and 7)

PO decision of 2026-10-29. Sales CRM binds SalesWorkloadQueryService to SALES\_WORKLOAD\_QUERY; My Team (3.5.3.13, 3.5.3.14) ships now.

- **MemberWorkload gains assignedBanks**: readonly AssignedBank\[\] (prospectId, bankName, relation), the banks the member owns directly (PROSPECT\_OWNER only, never a proposed ownership), sorted by prospect id, empty when none. It comes from the Sales User Obligations port (3.5.11.I1). currentAssignedTenants and the summary assignedTenants stay real.

- **Target counts.** incompleteTargets, overdueTargets and the summary overdueTargets are real counts (the interim 0 held only until My Page shipped the target model). incompleteTargets counts OPEN targets, On Hold included; overdueTargets counts those Overdue by the global rule (open, not On Hold, due date before today in India time), so an On Hold target adds 0. Section 4 target rules apply. A failed ownership or bank lookup is still an error (503 / 3010 at the boundary). Release 5 adds target information to assignedBanks items without changing their shape.

- **Cohort rename.** ALL\_SALES\_POSITIONS in section 4 is now SALES\_ORGANIZATION (Release 1 rename).

- **Cohort for My Team** follows 3.5.3.13 / 3.5.3.14 (29 October 2026): self, downline and the person reported to for Heads and Managers; self, manager and peers for Executives; the whole Sales hierarchy for Super Admin.

Decision record: docs/decisions/2026-10-29-my-team-release.md.

## Contract amendment — 2 November 2026 (On Hold status rule)

Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T6/T7). One global derived target status rule applies. An On Hold target (open, prospect stage On Hold) stops its clock and is never Overdue or At Risk; it stays in assigned totals and counts as incomplete. incompleteTargets counts the member's OPEN targets, On Hold included; overdueTargets counts the targets that are Overdue by that rule (open, not On Hold, today after the period end in India time, whatever the stage), so an On Hold target adds 0; the summary counts the distinct such targets across the cohort. Closed and completed targets are neither. This supersedes the 29 October interim-zero note and the earlier "Archived/Lost/On Hold can be overdue" wording.

# Contract amendment - 7 December 2026 (the team cohort passed to this contract)

PO-approved 2026-12-07 (docs/decisions/2026-12-07-sales-team-head-organisation.md). This contract's inputs, outputs and metric definitions are unchanged. Only who the caller's team contains changes, and it is decided by User Management before this contract is called: for a Super Admin, themself and every Sales descendant; for a Sales Head, Manager or Executive, the whole organisation of their Sales Head (the Head and every Sales descendant, never the Super Admin or another Head's branch). The explicit member list passed to this contract is therefore the same for everyone under one Head. Wherever sections 2 to 4 describe a team that includes the person the caller reports to or the caller's peers, read it as this cohort. Built on feat/sales-team-head-organisation (PR into pre-dev). Local gate on a fresh database passed on 2026-12-07; GitHub CI and deployment unverified.
