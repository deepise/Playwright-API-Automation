---
pageId: "116719679"
title: "3.4.4.2. User Management Module Utilities and Contracts"
spaceKey: "MIDAS"
version: 14
lastModified: "2026-12-01T15:19:15.227Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/116719679/3.4.4.2.+User+Management+Module+Utilities+and+Contracts"
parentId: "6684673"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.4. User Management Service"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.4.2. User Management Module Utilities and Contracts

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Owning capabilities

| Service / port | Contract and ownership |
| --- | --- |
| DepartmentCatalogueService | List/get/create/update/activate/deactivate; central metadata policy, ETags, lifecycle and Audit. |
| DepartmentRoleMappingService | Full replacement, active/default invariants, parent stamps and atomic audit. |
| DepartmentEligibilityResolver | Advisory selector + validateDepartmentSelection(uow, actor, rolePlan, departmentId); returns ELIGIBLE / INELIGIBLE / UNAVAILABLE; never grants authority. |
| UserBusinessProfileService | Create pending internal profile and store department FK in caller UOW; no Identity field duplication. |
| ReportingPlacementService | Existing preferred/fallback manager selection; pending activation/end/history and assessSalesRoleRemoval remain. |
| UserManagementAuditPublisher | Register new events/central mapping, accepted transactionally through the shared publisher. |
| Authorization-owned role metadata / authority ports | Current eligible role metadata, actor delegation and permission witnesses; never import Authorization repositories. |
| Identity-owned contact/assurance ports | Normalize/validate phone/name/email and trusted active-user/MFA facts; no direct credential-table access. |

## 2\. Public and internal boundary

HTTP wrappers use authenticated principal + strict DTOs. Internal orchestrators call owning ports in-process with an explicit UOW, not internal HTTP. Shared technical primitives stay shared; fixed Sales hierarchy, department selection and metadata lifecycle are User Management business policy. Typed internal outcomes map at each owning API: invitation dependency failure→1056, department administration failure→3019.

## 3\. Atomicity and lock order

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

## 4\. Department selection algorithm

- Ask Authorization for current eligible target-role plan. Exclude protected SUPER\_ADMIN and actor-ineligible targets before producing candidates.

- Resolve active departments and mappings; retain role witness associations. Sales role forces SALES. Otherwise union candidates across selected roles; deduplicate by department UUID.

- Return fixedDepartmentId/defaultDepartmentId only when eligible and unambiguous; user choices remain advisory.

- validateDepartmentSelection re-evaluates all policy in invitation/activation UOW under catalogue gate. No broad positive cache can authorize stale active mappings.

- Mapping and department events, idempotency receipt and parent stamps commit together. Provider calls are forbidden while SQL locks are held.

## 5\. Caching and release tests

Initial current-state SQL baseline. No positive eligibility cache until coherent catalogue-version invalidation is designed. UI can cache display metadata only and must refresh after 412/3016 or ineligible selection. Real SQL default/invite/activation races and shared hierarchy order are release gates.

## 6\. Transaction-aware Department selection interface

```typescript
interface DepartmentSelectionInput { actor:AuthenticatedPrincipal; targetRoleIds:string[]; departmentId:string; tenantContext?:ResolvedTenantContext; }
type DepartmentSelectionResult =
  | {kind:'ELIGIBLE';department:{departmentId:string;departmentCode:string};selectionMode:'FIXED'|'SELECTABLE'}
  | {kind:'INELIGIBLE';reason:'INACTIVE'|'UNMAPPED'|'FIXED_SALES_REQUIRED'}
  | {kind:'UNAVAILABLE'};
interface DepartmentEligibilityPort {
  acquireCatalogueGate(uow:SqlUnitOfWork):Promise<void>;
  validateSelection(uow:SqlUnitOfWork,input:DepartmentSelectionInput):Promise<DepartmentSelectionResult>;
}
// AuthenticatedPrincipal, SqlUnitOfWork and ResolvedTenantContext are existing owning/shared contracts.
// All ports join the supplied UOW. No new independent transaction or token-trusted role list.
// Gate acquisition follows global order and is idempotent for the same UOW.
// Advisory resolveOptions() uses the same eligibility policy without application locks, writes or renewal.
```

Controllers map typed outcomes through their owning public error surface. Actor permission and target-role delegation are checked authoritatively through Authorization before Department eligibility; a Department result never overrides that decision. INELIGIBLE during Send is422/3015; UNAVAILABLE is503/1056. Accept uses400/1040 for definitive Department ineligibility and503/1045 for dependency outage. Verify Activation MFA keeps its published placement refusal1053;1046 means invalid challenge.

## EmployeeCodeAllocator and directory status projection

- Keep Identity user\_id and user\_business\_profile\_id as UUID primary keys. Replace the optional, unspecified employee\_id field with employee\_code in the fresh baseline; the public field is employeeCode. Do not retain two aliases for the same generated value.

- User Management allocates EMP-2001, EMP-2002, … from one database-wide BIGINT SQL sequence user\_management\_employee\_code\_seq, START WITH 2001, INCREMENT BY 1, NO CYCLE. Prefix EMP- and sequence start are schema/code policy, not runtime configuration. Gaps after rollback or allocation failure are expected; never promise contiguous numbering.

- Generate once when the first ordinary INTERNAL business profile is created, in the invitation SQL unit of work. Every non-bootstrap internal profile, including PLATFORM\_SUPPORT, requires a unique code. The designated PLATFORM\_ADMIN bootstrap root may have employee\_code=NULL. Bank employee identifiers belong to future tenant membership; do not allocate internal codes to bank invitees.

- Employee code is server-owned, immutable, never recycled after revocation/deactivation, and not a login identifier or permission grant. Clients must not submit employeeCode/employeeId in Send, Accept or resend requests. Normalized email remains the unique login identifier.

- Resend, activation, exact retry and authorized re-invitation of the same eligible INVITED identity reuse its profile and employeeCode. A failed Send rolls back the profile, account and durable handoffs; a sequence gap may remain. Never use COUNT+1, MAX+1, a process-local counter or a seeder sequence reset.

- Send success adds employeeCode:string for this release's supported internal invitees. List Users adds employeeCode:string|null and matches search against name, email or code within authorized visibility. Case-insensitive literal code search; no SQL wildcard interpretation. Return the persisted value, never derive it from page position.

- Employee code is business personal data: expose only in authorized user projections. Do not add it to access tokens, notification secrets or generic Audit metadata. No new secret or background job is needed.

Identity owns the persisted status and lifecycle; User Management exposes a derived directoryStatus. Do not create another user-status table, add PENDING to Identity's SQL CHECK, or persist a competing profile status.

| Canonical Identity status | directoryStatus / UI | Meaning |
| --- | --- | --- |
| INVITED | PENDING | Invitation-stage account; its invitation may separately be PENDING, EXPIRED, REVOKED or SUPERSEDED. |
| REGISTERED | PENDING | Password established; activation MFA incomplete. |
| ACTIVE | ACTIVE | Account activated; permissions and session validation still apply. |
| INACTIVE / LOCKED / SUSPENDED / DEACTIVATED | INACTIVE | Disabled or administratively held account; preserve the exact status for permitted UI explanation. |

- Use USER\_DIRECTORY\_STATUS={PENDING,ACTIVE,INACTIVE} as a code constant only. The existing status query continues to accept one canonical Identity status. Add directoryStatus=PENDING|ACTIVE|INACTIVE for the three UI filter options; supplying both filters returns400/0001. Omitted means all authorized lifecycle states, not all platform users.

- Send creates INVITED, Accept moves to REGISTERED, Verify Activation MFA moves to ACTIVE, atomically with each owning workflow. Resend/revoke/expiry do not fabricate a new account status. Revoking an invitation leaves the reusable identity INVITED under the existing contract.

- Temporary failed-password lockout is credential.lockedUntil and does not set users.status=LOCKED or directoryStatus=INACTIVE. LOCKED is an administrative/security hold. No arbitrary client status field is accepted by Invite/Accept.

- Return status and directoryStatus together. UI Pending means onboarding incomplete, not necessarily a currently usable invitation. Use invitationStatus and expiresAt from the invitation APIs for resend/revoke controls.

- Existing USER.READ/resource visibility, no-store, top-level pagination meta and dependency errors remain. The subsequent directory/team amendment approves Head peer-directory reads, self-inclusive My Team and separate KPIs. Joining date derives from first activation. Profile photo upload remains a separate future workflow.

EmployeeCodeAllocator.createInternalProfile(uow, input) returns the persisted profile/code and joins the caller's SQL UOW; upsert/replay never consumes a new code for an existing profile. UserDirectoryStatusProjector is a pure mapping of the owning Identity status, not a lifecycle writer. No independent transaction or provider I/O inside locks.

## Directory, summary and team query services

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

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

Profile photos are self-managed through a future profile workflow, not an Add User input. Initial release returns avatar:null and the frontend renders initials from displayName; no uploaded-photo support or storage entity is claimed. Contract shape is avatar:{url:string,updatedAt:string}|null for later owning-profile integration; do not accept arbitrary external URLs or return expired access links. Photo upload/security/Blob lifecycle needs its own future specification.

UserDirectoryQueryService/ListUsersSummaryService use DIRECTORY cohort; MyTeamQueryService/MyTeamSummaryService use MY\_TEAM. UserFilterOptionsService derives scoped primary-position and parent options. All use a shared UserDirectoryScopeResolver, literal predicate builder, status projector and Identity published view. SQL read-boundary exception and view lifecycle must be documented in ADR-0006. Never page first then enrich/filter away unauthorized rows.

Use SalesWorkloadQueryPort [[3.4.12.1. Sales Workload Query Contract for My Team]] for one batch per selected page and one distinct-target cohort aggregate per summary. No loopback HTTP, foreign repository or synthesized-zero fallback.

One SQL statement determines membership, authorized predicates, filtered total and page; a total anchor preserves correct counts on empty pages. Scope and query predicates must be pushed into the read contract BEFORE pagination; never fetch a page then remove unauthorized rows. This is statement consistency, not a transaction-wide frozen snapshot. Source-owned role display or workload projections read afterwards cannot change membership/total; detect missing Identity/profile rows as integrity failure500/0000. No NOLOCK/READ UNCOMMITTED. No new SNAPSHOT provisioning prerequisite is introduced for these routes. Separate requests and separate providers are not atomically consistent.

## Implementation sequencing and query defaults — 18 October 2026

Release sequencing: design the authoritative Sales CRM prospect/target/deadline/ownership/transfer model first; no stop-gap persistence. Directory, Users Summary, context-aware filter options and shared team-membership/query infrastructure may proceed after the prerequisite invitation/Department batch integrates. List My Team and My Team Summary remain unexposed and NOT STARTED until a real workload adapter satisfies the complete contract. Do not add nullable-workload success responses, fake zeros or intentionally dead exposed503 routes. Frontend-only development fixtures may match the published DTO but are not backend implementation.

Sales-directory entry requires both current PLATFORM USER.READ and an independently eligible Sales Head/Manager or actual Super Admin actor context. Executive-only and non-Sales-only actors, including Platform Support, receive403/2008 instead of empty200 or automatic broad directory access. Evaluate the complete current actor context: an additional Executive/non-Sales role must not cancel a legitimate Head/Manager/Super Admin authority path. This intentionally replaces the reported legacy catch-all USER.READ behaviour for the Sales directory; unrelated future support/bank use cases need their own policy. My Team uses TEAM.READ, never USER.READ, plus its own eligible actor/cohort policy.

The Super Admin/Head Sales directory contains otherwise valid Sales primary-position profiles even without a current reporting edge; return reportingManager=null. A revoked/expired invitation does not delete the identity/profile. Manager-downline and My Team descendants require the documented current or narrowly retained inactive read path; no path means no descendant membership. My Team still includes its caller. Absence of a reporting edge is not a missing Identity-row integrity error.

Current child edges always win. Retaining an inactive Manager's own last USER\_DEACTIVATED placement is read-only and never resurrects their former children. If the owning deactivation workflow reparents Executives to a Head, traverse those new Head edges and ignore ended Manager edges. No reparent/target-transfer workflow is introduced by this read batch. Business profile membership/display is independent from secondary access roles; a member does not silently disappear when their access role ends, while callers still need current authority.

Default sort is displayName ASC, then userId as deterministic tie-breaker. Employee-code numeric suffixes sort numerically. NULL employeeCode and joining dates sort last in both directions. Search is case-insensitive and accent-sensitive literal matching; verify/document a supported actual column collation rather than assuming the database default. No blanket CI\_AI conversion or change to normalized-email uniqueness. Benchmark any necessary collation/index adjustment. Unknown/hidden valid role IDs yield empty pages; malformed UUID400/0001. roleId matches primary business position, never secondary grants; SUPER\_ADMIN/PLATFORM\_SUPPORT filters cannot introduce non-Sales directory members.

Migration ownership: one designated owner edits the explicitly open consolidated fresh baseline for the role rename, employee code, profile date retirement and Identity view. Prerequisite invitation/Department changes integrate first; no competing baseline edits. A frozen/applied baseline for retained data requires forward migration; no unapproved reset. Identity activated\_at is write-once: the owning repository rejects clearing/replacing a non-null value and atomically sets the first value alongside the permitted activation transition. Service checks and real-SQL retry/concurrency tests also apply; no DB trigger is required. Preserve the genuine bootstrap first-activation instant; never invent legacy provenance.

Use validated USER\_MANAGEMENT\_API\_PAGE\_DEFAULT/MAX (20/100 defaults, hard maximum100), reusing prerequisite configuration work. Reuse USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_\* settings but use distinct SQL counter keys per route. Filter-option per-user keys also separate DIRECTORY/MY\_TEAM contexts; per-IP route quota stays shared. Detected cycle or configured depth overflow500/0000 with integrity telemetry; query/provider timeout503/3010. No new configuration switch can widen authority.

## User lifecycle query and transaction contracts

| Actor with current scoped permission | View | Edit / Deactivate |
| --- | --- | --- |
| Super Admin | All Sales users; self/root profile by separate self/team read policy | Other Sales users across the organisation; root/self-deactivation not permitted |
| Sales Head | All Sales users, including peers | Managers/Executives in own downline only |
| Sales Manager | Own downline; self through TEAM.READ self ownership | Own reporting Executives only |
| Sales Executive | Own user through TEAM.READ+ownership; no generic directory | No administrative edits or deactivation |
| Other/non-Sales-only | No new Sales visibility | No new administrative authority |

Current grants and business scope both apply; role names/profile labels alone are not authority. Multi-role actors may use an independently eligible current path, but peer directory visibility never grants edit/transfer rights. Generic directory authority is USER.READ; own/team profile reads may instead use TEAM.READ with the same self/subtree policy. Unauthorized/absent target details use404/3001 after entry authority, without existence disclosure. Missing operation authority403/2008.

Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.

- Editable contact fields: firstName,lastName (trimmed1–100),middleName(optional≤100;null explicitly clears),countryCode/mobileNumber as a pair with existing possible-number normalization. At least one field; unknown/read-only fields rejected400/0001.

- Employee code, email, joinedAt/dateOfJoining, departmentId, status,directoryStatus, arbitrary roles/scopes and avatar are not PATCH inputs. SALES remains fixed/read-only. Photo and self-profile changes are separate future scope.

- Contact-only edits support INVITED/REGISTERED/ACTIVE targets. Role/reporting-manager changes require ACTIVE. Other lifecycle states return409/3023 for this slice; pending invitation placement changes use existing revoke/re-invite workflows rather than rewriting accepted provenance.

- primaryRoleId changes the one primary Sales business position. Preserve all unrelated secondary assignments/scopes. Authorization resolves exactly one old primary Sales assignment using current position, explicit PLATFORM scope and source provenance; ambiguity returns409/3023 for explicit reconciliation. Never revoke every assignment or infer a new primary role arbitrarily.

- Authorization validates a trusted USER\_UPDATE operation purpose mapped only to USER.UPDATE, targetUserId required, one new Sales-role plan with PLATFORM scope, existing delegation and protected rules. It atomically replaces only the old primary assignment through its owning mutation port; no broad ASSIGNMENT.CREATE/REVOKE grant is added to Sales roles. Public Authorization APIs cannot accept the internal purpose.

- reportingManagerUserId never clears the required parent. Role/manager changes validate the simulated post-change hierarchy including existing direct reports, exclude self/descendants as candidate parents, and preserve actor scope. Reject incompatible children with409/3023; no implicit report reassignment during Edit.

- Existing personally owned banks/targets and historical credit stay with the person on role/manager change. Reporting visibility reflects the new committed hierarchy. Reparent closes old edge and opens the new edge at one UTC boundary; position/assignment/profile changes commit together.

- Immutable email/employee code/first activated\_at and credentials remain unchanged. New phone is canonical contact data, not a verified OTP/login identifier. Actual no-op with current If-Match changes no versions, action record or business event.

- Only ACTIVE Sales users are eligible in this slice. INVITED/REGISTERED accounts use invitation management; already DEACTIVATED is successful only on an authorized exact durable replay, otherwise409/3023. No hard deletion or reactivation workflow is added.

- Recipient is the target's actual current reporting manager, resolved server-side and revalidated for current ACTIVE/unrestricted Identity, compatible effective Sales/root position/grant and capacity. No request recipient override, self-recipient, inactive manager or automatic ancestor fallback. Refuse409/3024 until an explicit valid reporting relationship exists.

- Transfer ALL personally owned current bank/prospect ownership, including paid Active Clients if still owned, and all incomplete acquisition targets, including overdue/archived/Lost/OnHold. Preserve original dates and historical completed credit. Transfer only target-owned resources; descendants' own portfolios stay with them.

- Reassign every current direct ACTIVE/PENDING report to that same recipient. Deeper descendants keep their immediate parents. Validate resulting hierarchy/pending invitation plan; update source-bound pending placement through the owning workflow so later activation follows the explicit approved reassignment. No expired/revoked historical edge resurrection.

- Set Identity status DEACTIVATED and invalidate sessions/refresh tokens using existing ACCOUNT\_DEACTIVATED reason. Invalidate pending challenges/recovery contexts/invitations and disable active push endpoints through Identity's owning contract. Preserve device/credential/history records; no DEVICE\_REVOKED email or unrelated reason reuse. Retained role records supply no authority while account is ineligible; no automatic restoration is designed.

- Reject self-deactivation and direct root deactivation409/3026. Every eligibility-reducing writer uses the shared protected-administration protocol and current survivor check, even if the target's Sales role is non-protected. No approval bypass, feature flag or HTTP override.

- Fresh MFA,USER.DEACTIVATE,scope,recipient,If-Match and full preview fingerprint are rechecked inside commit locks. Authority is revalidated for the current recipient and every affected cohort. Preview never grants authority.

- Return success only when Identity/User Management/Authorization/CRM action records and durable Audit handoff commit atomically in one supported SQL unit of work. Provider I/O is after commit. No partial deactivation followed by asynchronous best-effort transfers.

- CRM ownership/targets have no approved persistence model yet. Preview, assigned-tenants listing and Deactivate remain unexposed until authoritative adapters/transfer model exist. No mock zeros, stop-gap tables, null workload success or intentionally dead exposed routes.

- GET core user detail returns one strong quoted ETag over the complete core management representation and relevant owning versions (Identity contact/lifecycle, business profile, current reporting/parent display, Department and primary/role display). It is an opaque um1.<base64urlSHA256> state validator, not a body-hash/weak tag, authentication token or client rowVersion.

- PATCH and Deactivate require If-Match: missing428/3017; malformed/weak/repeated400/0001; stale412/3022. Compare against authoritative re-read after entry authorization and locks. Stale retries fail before no-op recognition.

- Deactivation preview is a passive GET, with no receipt write/session renewal. Return the target managementVersion,recipient,full counts,blockers and dp1.<base64urlSHA256> previewVersion.

- Hash a canonical versioned impact snapshot:actorId,targetId,target management state,recipient identity/eligibility versions,all direct-report IDs/versions/pending-plan versions,all personally owned bank/target IDs and versions or a provider's proven equivalent owner-generation stamp. Counts alone are insufficient. Never return raw fingerprint inputs/large ID arrays.

- Preview fingerprint is unsigned and stateless; no new signing secret/table/expiry claim. It proves neither issuance nor permission. A client-supplied hash cannot bypass current authorization or exact server recomputation. Any material change requires a new preview409/3025 even when counts remain equal.

- Every CRM assignment/transfer/reporting writer must participate in the same affected-owner/hierarchy lock/fencing protocol. Acquire user gates in sorted order,Department catalogue if needed,hierarchy,protected-administration,Authorization gates,then CRM owner/record gates in stable order. If discovered impact changes the lock set, rollback and bounded restart under the existing protocol.

- Keep the entire action in one SQL UOW; adapters using incompatible stores cannot claim distributed atomicity. Such a provider choice needs a separately approved durable orchestration design before exposure. No app mutex held across remote provider I/O.

A primary Sales-role edit uses a new trusted internal operationPurpose USER\_UPDATE, fixed to USER.UPDATE, with targetUserId required and one supported Sales-role/PLATFORM plan. It reuses current delegation/protected policy,simulates final hierarchy and revalidates in the caller SQL UOW. Authorization replaces only the unambiguous old primary assignment; preserves unrelated grants and old validity-window bounds; never converts a temporary grant to permanent. USER\_UPDATE is not an assignment source type: use existing ADMIN\_ASSIGNMENT provenance with the owning approved action reference. No free permission string,public purpose override or broad ASSIGNMENT.CREATE/REVOKE grants are added to Sales roles.

```typescript
interface UserLifecycleService {
 getUser(actor:AuthenticatedPrincipal,targetUserId:string):Promise<{user:UserDetailDto;managementVersion:string}>;
 updateUser(uow:SqlUnitOfWork,input:TrustedUpdateUserCommand):Promise<{user:UserDetailDto;actionId:string|null}>;
 previewDeactivation(actor:AuthenticatedPrincipal,targetUserId:string):Promise<DeactivationPreviewDto>;
 deactivateUser(uow:SqlUnitOfWork,input:TrustedDeactivateUserCommand):Promise<DeactivateUserResponseDto>;
}
// HTTP adapter supplies validated principal/headers; commands cannot trust submitted actor/recipient/count/status.
// Services enlist Identity contact/security,Authorization primary-role policy,reporting and CRM transfer ports.
// No foreign repositories or provider I/O inside SQL locks.
```

Core version query uses owning versioned Identity/Authorization/Department ports; the public minimal directory SQL view need not expose security/version internals. Record successful action and Audit handoff in caller UOW. Exact no-op/replay has no duplicate action. See 3.4.12.2 CRM transfer contract [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] and 3.6.3.7 impact schema [[3.6.3.7. User Management Version and Deactivation Impact Read Model]].

## Deactivation command replay order

Validate principal,header/body syntax and current actor permission/scope/fresh MFA; then check the actor/operation/target-scoped existing receipt. An exact completed receipt returns its original safe result without comparing consumed preview/old If-Match against current state. For a new execution acquire owning gates,recheck receipt atomically/reserve through the shared ledger,revalidate authority,state,If-Match and complete impact,then write all owners/action/Audit in one UOW. Do not hold an early replay-reservation database lock while discovering an inverted ownership lock set; reuse the shared ledger protocol under canonical owning gates. Different-key new attempts against a deactivated target are state conflicts.

## Explicit deactivation reassignment provenance

Deactivation reassignment is an explicit approved transition to the deactivated person's actual parent, not an invitation picker fallback. Another eligible sibling Manager does not redirect these reports elsewhere. Existing allowed role ancestry,scope,cycle,recipient and protected policies still apply. For a transferred pending invitee, activation validates the current recipient and the trusted deactivation placement provenance; it must not reject the approved direct-to-Head/root placement solely because another intermediate manager exists. Never accept a client claim that an intermediate is unavailable.

Add nullable placement\_action\_id on user\_reporting\_lines,FK to user\_management\_actions.action\_id (NO ACTION). Ordinary rows defaultNULL. A newly transferred direct report keeps its existing invitation source binding when PENDING and records this trusted deactivation action ID. The old edge ends MANAGER\_DEACTIVATED; the new edge is ACTIVE/PENDING as appropriate. The owning policy verifies action\_type=DEACTIVATE\_USER,action.target\_user\_id=old manager,action.recipient\_user\_id=new parent and the actual transition; this reference does not grant permission or waive current recipient eligibility. Later explicit reparent replaces/clears this provenance. Insert the uncommitted action row before linked edges as needed,with all final effects validated before the single transaction commits; failure rolls everything back.

## 18 October 2026 — Identity contact version and management ETag clarification

users.contact\_version is INT NOT NULL DEFAULT 0 with CHECK (contact\_version >= 0). Identity owns this concurrency value. Every actual change to managed first/middle/last names or canonical phone increments it in the same SQL statement as the contact write; case-only changes count. Compare normalized values with case-sensitive/binary semantics rather than relying on the database's case-insensitive equality. Exact normalized no-op changes nothing.

Login, session activity, status-only, email-only and MFA-only changes do not increment contact\_version. It is not an editable field, public DTO property or access-token claim and is not exported in the published Identity read views. Preserve the value on seed reruns; do not reset it to zero. Exhaustion must fail safely without wrapping.

The quoted strong um1. validator uses deterministic canonical JSON, SHA-256 and canonical base64url. Inputs include contact\_version, current status, activatedAt, email, profile and Department versions, primary-role display/version where rendered, primary assignment ID/version or explicit NONE/AMBIGUOUS/NOT\_APPLICABLE marker, current PENDING/ACTIVE reporting-line ID/version and manager ID or absent marker, and the manager contact/profile versions needed by the representation. Include all remaining source values/versions that affect the core representation. Do not hash users.row\_version: login must not invalidate an Edit.

Re-read and compare inside the published transaction/gates. A contact change followed by restoration still invalidates the old validator. Status and other relevant current state remain inputs even though they do not increment contact\_version. This is a current-state precondition, not a security token; authorization and hierarchy eligibility are always revalidated.

## 18 October 2026 — protected-continuity relevance and retained placement

Apply the central protected-administration relevance rule to each complete mutation. A change proven unable to reduce any eligible administrator path need not run the survivor check. A pure Sales-role change with none of the central 14 anti-lockout permissions is irrelevant only when no other part of the mutation affects protected eligibility or an administrator path.

Do not use a role-name-only exemption. Account eligibility changes, relevant permission mappings/assignments, and non-protected roles carrying anti-lockout permissions remain relevant. If irrelevance cannot be proven, take security:protected-administration and perform the survivor check before writing. Protected-target caller provenance and ordinary permission/fresh-MFA checks still apply even when a survivor check is irrelevant.

Role-only user updates strictly revalidate the retained manager against the proposed position and hierarchy policy; no implicit exemption or silent report movement.

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

### A. Refusal ownership and endpoint policy

A1. The module that EVALUATES a rule is not necessarily the module that OWNS its refusal event. Ownership follows the typed internal outcome, never the public appCode. Public responses are unchanged; no new public appCode.

A2. Authorization owns Update User's genuine permission denials and step-up requirements: ACCESS\_DENIED or STEP\_UP\_MFA\_REQUIRED, DENIED, recorded durably outside the rolled-back business transaction through an explicit Authorization-owned refusal-recording step that Update User calls after rollback. User Management never duplicates them.

A3. User Management owns OUTSIDE\_AUTHORITY, MANAGER\_OUTSIDE\_AUTHORITY, PROTECTED\_TARGET and ROLE\_UNAVAILABLE (including a non-Sales position), even when Authorization supplies the typed decision, plus MANAGER\_NOT\_ELIGIBLE. Authorization records no ACCESS\_DENIED for them.

A4. One refusal produces exactly one owning event. Never both an Authorization event and a User Management event, and never both STEP\_UP\_MFA\_REQUIRED and ROLE\_ASSIGNED/DENIED for one refusal.

A5. Update User NOT\_PERMITTED -> Authorization ACCESS\_DENIED failure.reasonCode:

\- the actual safe Authorization deny reason when the typed outcome carries it;

\- PERMISSION\_MISSING only where that is established;

\- the internal Audit reason NOT\_PERMITTED only where the existing outcome has genuinely lost that detail (the collapsed Update User outcome). Public 403/2008 unchanged. NOT\_PERMITTED is registered in the Authorization-owned Audit reason catalogue and allowed for authorization:ACCESS\_DENIED only. It is an internal Audit reason, not a public appCode.

A6. Purity: the I2/I3 contracts and the shared validator publish nothing (separate rule from endpoint audit policy).

A7. Edit Options (GET): explicit endpoint-specific coverage exception. No refusal Audit events from Edit Options in this slice. This is an endpoint decision, not a consequence of GET semantics or of I2/I3 purity (read endpoints can have Audit side effects).

### B. USER\_REPORTING\_LINE\_CHANGE\_REFUSED

| Field | Required value |
| --- | --- |
| sourceModule / category / result | `users / USER_MANAGEMENT / DENIED` |
| resource | `USER`; resourceId equals affectedUserId, both the real target user ID |
| actor | Explicit caller through userAuditActor |
| metadata | Optional proposedManagerUserId, UUID\_ID; no primaryRoleChangeRequested or other keys |
| failure.reasonCode | Exactly one of the seven closed USER\_REPORTING\_LINE\_REFUSAL\_REASON values below |

| Typed outcome | Internal reason / unchanged public response |
| --- | --- |
| Target outside caller downline | `OUTSIDE_AUTHORITY`; 403/2008 or undisclosing 404/3001 |
| Simulation: manager outside authority | `MANAGER_OUTSIDE_AUTHORITY`; 403/2008 |
| Protected target, including primary-role port | `PROTECTED_TARGET`; 403/2008 |
| Unassignable role or non-Sales position | `ROLE_UNAVAILABLE`; 403/2008 |
| Simulation manager ineligible / invitation NOT\_ELIGIBLE | `MANAGER_NOT_ELIGIBLE`; existing 403/3012, subject to durable target identity condition |
| Direct reports cannot follow the new role | `REPORTS_INCOMPATIBLE`; 409/3032 |
| No eligible reporting manager for the new role | `NO_ELIGIBLE_MANAGER`; 409/3033 |

The 404/3001 OUTSIDE\_AUTHORITY outcome is audited with the same reason and the public response stays undisclosing. Genuine unknown-user outcomes are not audited as OUTSIDE\_AUTHORITY. Only approved identifiers are recorded; no foreign profile/contact data is loaded to enrich the event. Not audited by this event: MANAGER\_REQUIRED, POSITION\_CONFLICT, 3022, 3023, 3026 (deferred to a general user-management refusal contract), TARGET\_NOT\_FOUND, outages. For these new User Management refusals, do not publish existing successful-transition event types with FAILED. Existing registered Authorization FAILED producers keep their documented contracts. primaryRoleChangeRequested is not a metadata key. Publication: from UserUpdateService.update's catch block after rollback, via the existing durable refusal-publication policy (no refused business unit of work is passed; an awaited independent durable-acceptance attempt, best-effort as to outcome; a publish failure is logged with event type and reason only and never masks the refusal). Invitations: published only when the target identity existed durably before the refused transaction (for example a reused invited identity). A user ID allocated inside the rolled-back transaction does not qualify; no ID is invented and no email replaces it. New-invitee placement refusals are EXCLUDED from this event in this slice. Identity may invoke the User Management refusal publisher after rollback; the event stays sourceModule users / USER\_MANAGEMENT; ownership does not move to Identity. Successful reporting-line events keep resourceType USER\_REPORTING\_LINE and the real line ID.

USER\_REPORTING\_LINE\_REFUSAL\_REASON contains exactly the seven symbolic values in the table. Added 2026-12-01 (Jira IB-29), PO-approved: REPORTS\_INCOMPATIBLE and NO\_ELIGIBLE\_MANAGER. The publisher may use its own independent persistence boundary for the Audit outbox; “no unit of work” never means that the failed business transaction is reused or durable acceptance is skipped. No fire-and-forget publication. A logged publication failure is an Audit gap, not an accepted event; it preserves the original refusal.

### C. DEPARTMENT\_CHANGE\_REFUSED

| Field | Required value |
| --- | --- |
| sourceModule / category / result | `users / USER_MANAGEMENT / DENIED` |
| resource | `DEPARTMENT`; resourceId is the real parent Department ID |
| actor / affected user | Explicit caller; no affectedUserId |
| metadata | No metadata keys |
| failure.reasonCode | Closed reasons: `SALES_DEPARTMENT_PROTECTED`, `FIXED_SALES_ROLE_MAPPING_PROTECTED` |

Deactivate Sales Department -> SALES\_DEPARTMENT\_PROTECTED fixed Sales role mapped outside Sales / as non-default -> FIXED\_SALES\_ROLE\_MAPPING\_PROTECTED active fixed Sales role omitted from Sales' mappings -> FIXED\_SALES\_ROLE\_MAPPING\_PROTECTED Operational diagnostics only (structured, redacted; no raw payloads, request bodies or Idempotency-Key values): 3014, 3016, 3013, 3021, DEFAULT\_ON\_INACTIVE\_DEPARTMENT (routine state validation), routine 0001 such as an inactive role. A 0001 refusal because the actor lacks delegation/assignment authority is a policy denial and follows section A. 3018 is never classified by its code alone.

Apply this event only to the three typed protected-rule conditions above, with the actual parent Department ID. Ordinary catalogue validation on other routes does not become an auditable refusal merely because it shares appCode 3018. New events follow the approved independent refusal-publication boundary and failure-preserves-refusal policy.

### E. Role-replacement atomicity — correctness gate

Code reading (not yet test-proved): UserUpdateRoleAssignmentService.replace revokes the old assignment and creates the new one in the same unit of work (user-update-role-assignment.service.ts:325-361); a REFUSED creation returns an outcome, User Management throws (user-update.service.ts:559-572), and the transaction callback rejects, so the revocation should roll back (user-update.service.ts:223-240). This is to be PROVED by test T13 before any audit follow-up is deferred. If the old assignment can remain durably revoked after a failed replacement, that is a correctness defect, to be fixed as a defect and not deferred as an Audit follow-up.

T13 is NOT RUN by publication. Do not mark atomicity proved, defer a correctness defect, or close the audit follow-up based on code reading alone. Before wiring A5, inspect which precise safe reason survives the actual Update User typed outcome; preserve it where available. Use NOT\_PERMITTED only where that detail is truly lost. If an available safe reason is missing from the closed registration, reconcile it explicitly rather than replacing it with a false PERMISSION\_MISSING or NOT\_PERMITTED.

The Edit Options exception excludes refusal Audit events from that endpoint; it does not suppress independent Identity session-network observations or other already-approved infrastructure events. Pure I2/I3/validator calls publish no events themselves. Count refusal ownership using matching event types and correlation, not by assuming an HTTP request produces no Audit activity.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].
