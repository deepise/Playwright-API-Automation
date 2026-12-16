---
pageId: "117506092"
title: "3.6.3.5. User Directory and Team Read Model"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-29T05:56:34.833Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117506092/3.6.3.5.+User+Directory+and+Team+Read+Model"
parentId: "112295962"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.3. User Management"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.3.5. User Directory and Team Read Model

**Table of Contents**

> **Info**
>
> Approved design on 2026-10-17

## 1\. Read model name and purpose

User Management Directory and Team Read Model — logical application query model. No new user master, metrics-counter table, status table or persisted reporting closure is introduced. SQL sources are User Management-owned profiles/departments/reporting lines plus Identity's exported directory view; roles and metrics use their owners' ports.

## 2\. Projection schema

```typescript
interface UserDirectoryDto {
  userId:string; employeeCode:string|null; firstName:string; middleName:string|null;
  lastName:string; displayName:string; email:string;
  avatar:{url:string;updatedAt:string}|null; // null until self-profile photo workflow ships
  countryCode:string|null; mobileNumber:string|null;
  primaryPosition:{code:'PLATFORM_ADMIN'|'SALES_HEAD'|'SALES_MANAGER'|'SALES_EXECUTIVE';name:string};
  department:{departmentId:string;departmentCode:string;name:string;status:'ACTIVE'|'INACTIVE'}|null;
  reportingManager:{userId:string;displayName:string;employeeCode:string|null;positionCode:string}|null;
  joinedAt:string|null; dateOfJoining:string|null;
  status:'INVITED'|'REGISTERED'|'ACTIVE'|'INACTIVE'|'LOCKED'|'SUSPENDED'|'DEACTIVATED';
  directoryStatus:'PENDING'|'ACTIVE'|'INACTIVE';
  roles:Array<{roleId:string;roleCode:string;name:string}>; // owning display projection; not authority
}
interface UserTeamMemberDto extends UserDirectoryDto {
  isSelf:boolean;
  workload:{currentAssignedTenants:number;incompleteTargets:number;overdueTargets:number};
}
```

## 3\. Authorized populations

| Actor with current scoped permission | User Management Sales directory | My Team |
| --- | --- | --- |
| Super Admin | All Sales Head/Manager/Executive profiles; root excluded | Caller/root plus all Sales descendants |
| Sales Head | All Sales Heads/Managers/Executives, including peers and other Heads' branches | Caller plus own direct/indirect reports |
| Sales Manager | Own reporting descendants; caller excluded | Caller plus own direct/indirect reports |
| Sales Executive | No User Management directory or summary | Self only; no other team directory |
| Other role only | 403/2008 for this Sales directory without an independently eligible Sales/root actor context | No team authority inferred from USER.READ; future non-Sales use requires a separate policy |

Directory requires current effective PLATFORM USER.READ and eligible actor context. My Team requires current effective PLATFORM USER\_MANAGEMENT.TEAM.READ. Actor reporting profile and current assignments are resolved by owning policies, not token role flags. The broad Sales Head rule permits directory/contact reads only, never peer edits/invites, hierarchy changes or Sales workload outside the caller's own team. Tenant-scoped USER.READ cannot grant platform Sales visibility. Multiple actor roles use an independently eligible authority path; every resource restriction still applies. Unavailable owning validation returns503, never an allow/empty fallback.

- One member is one userId, counted once, independent of the number of access roles. The primary business position is the KPI classification; roles are not counted as people. Directory contains Sales positions only. My Team is UNION(caller, current reporting descendants), excluding bank users and unrelated support profiles. Only a Super Admin caller contributes PLATFORM\_ADMIN/root to that team's total; do not fabricate a root for a Sales user.

- Current ACTIVE and PENDING reporting edges participate in read-only discovery. PENDING means an outstanding placement intent, not effective permissions; expired invitation links do not silently remove that placement. Revoked/superseded ENDED pending placements do not participate.

- Retain inactive members in authorized reads. If no current edge exists, the latest effective historical edge ended specifically USER\_DEACTIVATED may serve as their read-only placement until an explicit newer placement supersedes it. Never resurrect an ended revoked invitation edge or an older branch after reassignment. This read rule grants no manager, invitation or mutation authority.

- Use bounded recursive traversal with cycle/depth integrity detection; repeated user IDs are deduplicated, and corrupt graphs return500/0000 with integrity telemetry. Do not silently truncate a subtree or change its manager.

- Search, role, reporting-manager and status filters intersect the authorized cohort before count/order/paging. reportingManagerUserId means direct parent equality, not subtree expansion. My Team establishes the full caller subtree first. A well-formed filter matching no authorized member returns an empty page; filters cannot broaden visibility.

- KPIs always use the unfiltered authorized cohort, including Pending/Active/Inactive accounts. Summary endpoints reject table search/filter/page parameters400/0001. List meta.total counts filtered rows. KPI cards remain unchanged when table filters change.

- Related summaries and list requests may observe different moments. Each response states evaluatedAt; never promise one snapshot across separate HTTP calls. Within a directory response counts and membership use one SQL statement over the same rowset, including an anchor total on empty pages.

## 4\. Fields and sources

| Field group | Owner / rule |
| --- | --- |
| Name/email/phone/status/first activation | Identity published view; no duplicate contact state |
| employeeCode / primaryPosition / department | User Management business profile/catalogue |
| reportingManager | Current or explicitly permitted inactive read-only placement; minimal manager identity |
| roles | Authorization display projection; grants confer no automatic directory row access |
| joinedAt / dateOfJoining | Derived from first activated\_at, UTC; not a profile column |
| avatar | NULL initially; future self-profile-owned projection |
| workload | Sales CRM batch/aggregate projection, never copied counters |

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

Profile photos are self-managed through a future profile workflow, not an Add User input. Initial release returns avatar:null and the frontend renders initials from displayName; no uploaded-photo support or storage entity is claimed. Contract shape is avatar:{url:string,updatedAt:string}|null for later owning-profile integration; do not accept arbitrary external URLs or return expired access links. Photo upload/security/Blob lifecycle needs its own future specification.

## 5\. Query and membership design

Resolve actor policy/position witnesses before disclosure. Build a parameterized authorized population using bounded recursive reporting traversal; directory Heads use all Sales positions, Managers use only descendants, team unions self. Resolve roleId to primary-position predicate through Authorization metadata first. Apply search/status/direct-parent predicates before total and page. LEFT JOIN the Identity published view and inspect missing matches across the authorized population before row filters; fail integrity gaps rather than hiding them. Return an anchor total for an empty page. Batch enrichment uses only the selected user IDs.

One SQL statement determines membership, authorized predicates, filtered total and page; a total anchor preserves correct counts on empty pages. Scope and query predicates must be pushed into the read contract BEFORE pagination; never fetch a page then remove unauthorized rows. This is statement consistency, not a transaction-wide frozen snapshot. Source-owned role display or workload projections read afterwards cannot change membership/total; detect missing Identity/profile rows as integrity failure500/0000. No NOLOCK/READ UNCOMMITTED. No new SNAPSHOT provisioning prerequisite is introduced for these routes. Separate requests and separate providers are not atomically consistent.

## 6\. Index and workload guidance

Reuse unique profile(user\_id), employee\_code and reporting(manager\_user\_id,status,user\_id) indexes. Evaluate a covering profile(department\_id,position\_code,user\_id) INCLUDE(employee\_code) index and Identity search indexes against the actual SQL plan; migrations add only measured necessary indexes. Prefix/contains literal name and email search must be benchmarked; do not claim every search is an index seek. No speculative write-heavy indexes or new storage system are required. Pagination and query timeout bounds are enforced.

## 7\. Metrics contract

- Each row shows personal current workload: currentAssignedTenants, incompleteTargets and overdueTargets. A Manager's row does not roll up Executive assignments. Zero is valid only after a successful authoritative lookup finds no matching records.

- Current assigned tenants counts distinct prospect/bank tenant IDs currently owned directly by the member, including an Active Client if ownership remains. Unassigned prospects and former-owner access do not count. Department/reporting membership never implies ownership.

- Incomplete targets are current acquisition assignments without the approved initial-payment completion. Overdue is a subset whose original end date has passed. Archived/Lost/On Hold prospects remain incomplete and can be overdue; transfers preserve original dates. At a date-only deadline, overdue begins at00:00 Asia/Kolkata on the next day; timestamp deadlines use expires/endAt<=evaluatedAt. The owning Sales CRM contract must record which representation is used; no runtime interpretation of an ambiguous date.

- Team overdue KPI counts distinct underlying target IDs over the unfiltered self-inclusive team, once each. One target is not counted at both Manager and Executive after distribution. Do not add overdue to incomplete. Team membership does not alter historical completion credit.

- Sales CRM owns assignments/targets and their query implementation. User Management calls its batch and cohort aggregate ports, not foreign repositories. Team routes depend on a real provider-backed adapter; until it exists they are NOT STARTED/unavailable, not built with mock zeros. Any required metric failure returns503/3010; no partial success disguised as complete data.

- Membership/contact data and workload can be observed at different source times. Return workloadEvaluatedAt separately, document no cross-provider atomic snapshot, and revalidate the authorized team before serialization if a membership change is detected.

## 8\. Examples

```json
{
  "directoryHead": {
    "totalUsers": 8,
    "salesHeads": 1,
    "salesManagers": 2,
    "salesExecutives": 5
  },
  "headTeam": {
    "teamSize": 8,
    "salesHeads": 1,
    "salesManagers": 2,
    "salesExecutives": 5,
    "overdueTargets": 4
  },
  "managerDirectory": {
    "totalUsers": 5,
    "salesExecutives": 5
  },
  "managerTeam": {
    "teamSize": 6,
    "salesManagers": 1,
    "salesExecutives": 5
  },
  "executive": {
    "directory": "DENIED",
    "teamSize": 1
  }
}
```

## 9\. Acceptance and release

- Real SQL tests for Super Admin, two unrelated Heads, Manager downline, Executive directory denial/self-team, multi-role actors and tenant-scoped grants.

- Self included exactly once, Head+2Managers+5Executives gives8, pending placements, inactive members, revoked invite exclusion, explicit reassignment excludes the former branch.

- Literal name/email/code search, unknown IDs, repeated/unknown params, invalid sorts, null dates, stable ties, empty-page total anchor, unauthorized option/count leakage.

- Summary unchanged by table filters; each person counted by primary position once, sum of position buckets equals total, unavailable sources never become zeros.

- First activation sets joining date once; null pending dates; reactivation preserves; UTC midnight boundary; avatars null/initials and no upload claim.

- Batch workload/no N+1; direct ownership vs manager rollup; deduplicated targets, overdue boundary, archived/Lost/OnHold inclusion, transfer excludes previous owner.

- Real Audit adapter/guard errors and Swagger machine-readable contracts. Measure query plans on high-volume hierarchy, names/email/code search and counts before release. Local gates, GitHub CI, migrated environments and real-provider evidence reported separately.

Implement the published Identity view and ADR-0006 read-boundary addendum, approved permissions, migration updates and source-owned query adapters before exposure. Do not treat this logical model as a new table. Sales CRM adapter absence blocks team workload routes, not ordinary directory or filter metadata.

## Related published feature contracts

3.5.3.0 §12 approved decisions [[3.5.3.0. Create User and Department Contract Decisions]]; 3.5.3.1 List Users [[3.5.3.1. List Users API Specification]]; 3.6.1.14 Identity directory view [[3.6.1.14. User Directory Projection (Published Read View)]]; 3.6.3.5 Directory/Team read model; 3.4.12.1 Sales CRM workload port [[3.4.12.1. Sales Workload Query Contract for My Team]].

## Unplaced members and historical edges — 18 October 2026

Sales-directory entry requires both current PLATFORM USER.READ and an independently eligible Sales Head/Manager or actual Super Admin actor context. Executive-only and non-Sales-only actors, including Platform Support, receive403/2008 instead of empty200 or automatic broad directory access. Evaluate the complete current actor context: an additional Executive/non-Sales role must not cancel a legitimate Head/Manager/Super Admin authority path. This intentionally replaces the reported legacy catch-all USER.READ behaviour for the Sales directory; unrelated future support/bank use cases need their own policy. My Team uses TEAM.READ, never USER.READ, plus its own eligible actor/cohort policy.

The Super Admin/Head Sales directory contains otherwise valid Sales primary-position profiles even without a current reporting edge; return reportingManager=null. A revoked/expired invitation does not delete the identity/profile. Manager-downline and My Team descendants require the documented current or narrowly retained inactive read path; no path means no descendant membership. My Team still includes its caller. Absence of a reporting edge is not a missing Identity-row integrity error.

Current child edges always win. Retaining an inactive Manager's own last USER\_DEACTIVATED placement is read-only and never resurrects their former children. If the owning deactivation workflow reparents Executives to a Head, traverse those new Head edges and ignore ended Manager edges. No reparent/target-transfer workflow is introduced by this read batch. Business profile membership/display is independent from secondary access roles; a member does not silently disappear when their access role ends, while callers still need current authority.

Default sort is displayName ASC, then userId as deterministic tie-breaker. Employee-code numeric suffixes sort numerically. NULL employeeCode and joining dates sort last in both directions. Search is case-insensitive and accent-sensitive literal matching; verify/document a supported actual column collation rather than assuming the database default. No blanket CI\_AI conversion or change to normalized-email uniqueness. Benchmark any necessary collation/index adjustment. Unknown/hidden valid role IDs yield empty pages; malformed UUID400/0001. roleId matches primary business position, never secondary grants; SUPER\_ADMIN/PLATFORM\_SUPPORT filters cannot introduce non-Sales directory members.

Migration ownership: one designated owner edits the explicitly open consolidated fresh baseline for the role rename, employee code, profile date retirement and Identity view. Prerequisite invitation/Department changes integrate first; no competing baseline edits. A frozen/applied baseline for retained data requires forward migration; no unapproved reset. Identity activated\_at is write-once: the owning repository rejects clearing/replacing a non-null value and atomically sets the first value alongside the permitted activation transition. Service checks and real-SQL retry/concurrency tests also apply; no DB trigger is required. Preserve the genuine bootstrap first-activation instant; never invent legacy provenance.

Release sequencing: design the authoritative Sales CRM prospect/target/deadline/ownership/transfer model first; no stop-gap persistence. Directory, Users Summary, context-aware filter options and shared team-membership/query infrastructure may proceed after the prerequisite invitation/Department batch integrates. List My Team and My Team Summary remain unexposed and NOT STARTED until a real workload adapter satisfies the complete contract. Do not add nullable-workload success responses, fake zeros or intentionally dead exposed503 routes. Frontend-only development fixtures may match the published DTO but are not backend implementation.

## User detail and mutable-state boundaries

Core detail [[3.5.3.16. Get User Details API Specification]] shares the directory identity/profile projection but uses current safe owning versioned projections for ETag generation. 3.6.3.7 [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] defines management and impact fingerprints. 3.6.3.6 [[3.6.3.6. User Management Actions]] stores successful mutation provenance/private reason notes. Read models never assign roles,reparent or transfer ownership.

## My Team workload sources — 27 October 2026 (D1, D2)

Get My Team Summary adds assignedTenants (3.5.3.14 D2): distinct tenants owned by any member of the unfiltered MY\_TEAM cohort. Sales CRM computes it through the 3.4.12.1 team aggregate from sales\_prospects (owner\_user\_id, admission\_state ACCEPTED, archived\_at null; index IX\_sales\_prospects\_owner), each tenant once; this read model never joins Sales CRM tables. currentAssignedTenants uses the same ownership rule per member. No schema change.

Release (D1): incompleteTargets and overdueTargets have no model or query yet and are never substituted by zeros, so no workload adapter is bound and List My Team and Get My Team Summary remain unregistered and NOT STARTED. The ownership half is implemented internally (PR #135, TenantOwnershipWorkloadService).

## My Team release — 29 October 2026 (supersedes the D1 release note above and conflicting sections 2, 3, 7 and 9)

- **Populations (section 3 My Team column).** Super Admin: self plus all Sales descendants. Sales Head and Sales Manager: self, all direct and indirect reports and the person they report to. Sales Executive: self, their reporting manager and their same-position peers.

- **UserTeamMemberDto** omits allowedActions and pendingInvitationId and adds state, assignedBanks: {prospectId, bankName, relation}\[\] (owned banks only, sourced from the Sales User Obligations port 3.5.11.I1) and directReports: {userId, displayName}\[\] (direct reports who are also in the caller's team). Phone and email are not masked within the Sales organization.

- **Metrics (section 7).** currentAssignedTenants and assignedBanks are real. Until Release 5, incompleteTargets and overdueTargets are an interim 0 (PO decision 2026-10-29); the team routes are registered and no longer blocked by the missing target adapter. A failed ownership or bank lookup remains 503/3010.

- **Cohort name.** The flat directory cohort is SALES\_ORGANIZATION (Release 1 rename of ALL\_SALES\_POSITIONS); My Team uses explicit user-id cohorts.

Decision record: docs/decisions/2026-10-29-my-team-release.md.
