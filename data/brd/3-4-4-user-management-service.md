---
pageId: "6684673"
title: "3.4.4. User Management Service"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-11-02T03:31:01.824Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/6684673/3.4.4.+User+Management+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.4. User Management Service

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Purpose and ownership

User Management owns internal business profiles, reporting relationships and Department metadata. Identity owns the authoritative account, names/email/phone, credentials, invitations and authenticated sessions. Authorization owns role grants/scopes. Tenant Management owns organization identity; tenant employment will be separately modeled. Core profile/reporting/metadata state is SQL, not a Cosmos identity store.

## 2\. Capabilities in this feature

- Open Add User only when current capabilities and business actor policy allow USER.INVITE. Sales Executives never see or execute Add User, including bank HR invitations.

- Load assignable roles through 3.5.2.28; exclude SUPER\_ADMIN for every actor. Super Admin sees eligible active remaining roles; Head sees Manager/Executive in their authorized branch; Manager sees Executive; Bank HR sees eligible tenant roles in their own bank.

- On role selection load 3.5.3.11 eligible departments. Fixed Sales is selected read-only. For applicable internal Sales roles, load 3.5.3.2 eligible reporting managers based on invitee target role, never a generic directory.

- Submit the existing POST /identity/invitations. First/last names and countryCode/mobileNumber are required; middleName optional. departmentId is required for ordinary invitations, including read-only SALES; reportingManagerUserId follows the existing flexible parent policy.

- The server checks all role/scope/department/hierarchy choices inside the shared SQL unit of work. Identity owns account/invitation; User Management owns business profile/reporting; Authorization owns pending grants; Notifications and Audit accept durable work in that same unit of work. Provider I/O is after commit.

- Accept/activation revalidate department and reporting placement; inactive metadata never grants stale access. Existing invitations missing new contact/department data require an explicit compatibility/backfill plan; no fabricated phone numbers or silently chosen departments.

- Departments are a shared metadata catalogue owned by User Management. A department never grants permissions, tenant access or reporting authority. An authoritative role-to-department mapping controls permitted new selections.

- SALES\_HEAD, SALES\_MANAGER and SALES\_EXECUTIVE have fixed SALES placement, automatically selected and read-only. Their mapping to active SALES is invariant and cannot be removed, moved, made inactive or made non-default by catalogue management.

- Other roles can have multiple eligible departments and at most one active default. A multi-role bank user chooses one primary department from the union of departments permitted by the selected roles. Conflicting distinct Sales-position roles in one invitation remain refused.

- Existing assignments are retained after department/mapping deactivation; they are not silently moved. New invitations and activation require current eligibility. No automatic reparenting or grant changes occur.

- Super Admin catalogue administration requires a current effective explicit PLATFORM SUPER\_ADMIN assignment and the documented PLATFORM permission, checked through Authorization-owned policy; no role flag in the token is authority. Writes also require fresh Identity MFA.

- Tenant-specific employment and department membership is a separate future model. Do not put bank departments in a global Sales profile or add department\_id to Identity users. Bank invitations requiring unavailable Tenant Management still fail closed.

## 3\. Services and transactions

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

3.4.4.2. User Management Module Utilities and Contracts [[3.4.4.2. User Management Module Utilities and Contracts]]; existing 3.4.4.1 onboarding flow [[3.4.4.1. User Onboarding & Invitation Flow]]; 3.4.4.3. User Management Background Jobs and Lifecycle Processing [[3.4.4.3. User Management Background Jobs and Lifecycle Processing]]. Same SQL unit of work across owning ports. Audit owns immutable Cosmos persistence; Notifications owns delivery after commit. No direct foreign repositories or independent side-effect listener substitutes.

## 4\. Out of scope

Full tenant membership,CSV onboarding,reactivation/self-profile photo/email-change and approval workflows remain outside this slice. View/Edit/Deactivate now have their own published lifecycle specifications below; they remain NOT STARTED and CRM-dependent operations are unexposed. Existing placeholders are not delivery evidence.

## Directory and My Team feature slice

| Actor with current scoped permission | User Management Sales directory | My Team |
| --- | --- | --- |
| Super Admin | All Sales Head/Manager/Executive profiles; root excluded | Caller/root plus all Sales descendants |
| Sales Head | All Sales Heads/Managers/Executives, including peers and other Heads' branches | Caller plus own direct/indirect reports |
| Sales Manager | Own reporting descendants; caller excluded | Caller plus own direct/indirect reports |
| Sales Executive | No User Management directory or summary | Self only; no other team directory |
| Other role only | 403/2008 for this Sales directory without an independently eligible Sales/root actor context | No team authority inferred from USER.READ; future non-Sales use requires a separate policy |

Directory requires current effective PLATFORM USER.READ and eligible actor context. My Team requires current effective PLATFORM USER\_MANAGEMENT.TEAM.READ. Actor reporting profile and current assignments are resolved by owning policies, not token role flags. The broad Sales Head rule permits directory/contact reads only, never peer edits/invites, hierarchy changes or Sales workload outside the caller's own team. Tenant-scoped USER.READ cannot grant platform Sales visibility. Multiple actor roles use an independently eligible authority path; every resource restriction still applies. Unavailable owning validation returns503, never an allow/empty fallback.

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

Profile photos are self-managed through a future profile workflow, not an Add User input. Initial release returns avatar:null and the frontend renders initials from displayName; no uploaded-photo support or storage entity is claimed. Contract shape is avatar:{url:string,updatedAt:string}|null for later owning-profile integration; do not accept arbitrary external URLs or return expired access links. Photo upload/security/Blob lifecycle needs its own future specification.

| New document | Reference |
| --- | --- |
| 3.5.3.12 Get Users Summary | API specification [[3.5.3.12. Get Users Summary API Specification]] |
| 3.5.3.13 List My Team | API specification [[3.5.3.13. List My Team API Specification]] |
| 3.5.3.14 Get My Team Summary | API specification [[3.5.3.14. Get My Team Summary API Specification]] |
| 3.5.3.15 List User Filter Options | API specification [[3.5.3.15. List User Filter Options API Specification]] |
| 3.6.1.14 Identity Directory Projection | Published read view [[3.6.1.14. User Directory Projection (Published Read View)]] |
| 3.6.3.5 Directory/Team Read Model | Logical read model [[3.6.3.5. User Directory and Team Read Model]] |
| 3.4.12.1 Sales Workload Query Contract | Owning Sales CRM port [[3.4.12.1. Sales Workload Query Contract for My Team]] |

## Release dependency clarification

Release sequencing: design the authoritative Sales CRM prospect/target/deadline/ownership/transfer model first; no stop-gap persistence. Directory, Users Summary, context-aware filter options and shared team-membership/query infrastructure may proceed after the prerequisite invitation/Department batch integrates. List My Team and My Team Summary remain unexposed and NOT STARTED until a real workload adapter satisfies the complete contract. Do not add nullable-workload success responses, fake zeros or intentionally dead exposed503 routes. Frontend-only development fixtures may match the published DTO but are not backend implementation.

Sales-directory entry requires both current PLATFORM USER.READ and an independently eligible Sales Head/Manager or actual Super Admin actor context. Executive-only and non-Sales-only actors, including Platform Support, receive403/2008 instead of empty200 or automatic broad directory access. Evaluate the complete current actor context: an additional Executive/non-Sales role must not cancel a legitimate Head/Manager/Super Admin authority path. This intentionally replaces the reported legacy catch-all USER.READ behaviour for the Sales directory; unrelated future support/bank use cases need their own policy. My Team uses TEAM.READ, never USER.READ, plus its own eligible actor/cohort policy.

## View, Edit and Deactivate User

| Decision | Approved rule |
| --- | --- |
| 1 | Super Admin manages other Sales users across organisation; Head own Managers/Executives; Manager own Executives; Executive no administrative writes. View scope is broader and independent. |
| 2 | Edit first/middle/last name,phone,primary Sales role and reporting manager; code/email/first joining date immutable; SALES read-only. |
| 3 | Owning role/delegation/hierarchy validation; preserve personal portfolios; reject incompatible child hierarchy; no silent reparent in Edit. |
| 4 | Deactivation transfers all target-owned current banks/prospects/Active Clients and incomplete targets to actual parent; direct reports move there; deeper links and historical credit/dates preserved. |
| 5 | Unavailable/ineligible actual reporting manager blocks deactivation; no silent ancestor or client recipient override. |
| 6 | Canonical DEACTIVATED/display INACTIVE; end account access and security contexts; no self/root action or protected-continuity bypass; fresh MFA. |
| 7 | Immediate authorized execution without Approvals; required closed reason,optional restricted note (OTHER requires note). |
| 8 | Preview exact recipient/counts; authoritative complete impact/version recomputation at confirmation; stale review required even if aggregate counts are unchanged. |

| Actor with current scoped permission | View | Edit / Deactivate |
| --- | --- | --- |
| Super Admin | All Sales users; self/root profile by separate self/team read policy | Other Sales users across the organisation; root/self-deactivation not permitted |
| Sales Head | All Sales users, including peers | Managers/Executives in own downline only |
| Sales Manager | Own downline; self through TEAM.READ self ownership | Own reporting Executives only |
| Sales Executive | Own user through TEAM.READ+ownership; no generic directory | No administrative edits or deactivation |
| Other/non-Sales-only | No new Sales visibility | No new administrative authority |

Current grants and business scope both apply; role names/profile labels alone are not authority. Multi-role actors may use an independently eligible current path, but peer directory visibility never grants edit/transfer rights. Generic directory authority is USER.READ; own/team profile reads may instead use TEAM.READ with the same self/subtree policy. Unauthorized/absent target details use404/3001 after entry authority, without existence disclosure. Missing operation authority403/2008.

Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.

Reuse existing Identity and reporting ownership; new successful action record stores provenance and restricted reason note. Core profile and assigned-bank sections load separately under separate authority. New seven HTTP contracts and models remain NOT STARTED.

| Page | Purpose |
| --- | --- |
| 3.5.3.16. Get User Details API Specification [[3.5.3.16. Get User Details API Specification]] | GET /api/v1/users/{userId} |
| 3.5.3.17. Update User API Specification [[3.5.3.17. Update User API Specification]] | PATCH /api/v1/users/{userId} |
| 3.5.3.18. Preview User Deactivation API Specification [[3.5.3.18. Preview User Deactivation API Specification]] | GET /api/v1/users/{userId}/deactivation-preview |
| 3.5.3.19. Deactivate User API Specification [[3.5.3.19. Deactivate User API Specification]] | POST /api/v1/users/{userId}/deactivate |
| 3.5.3.20. List User Edit Options API Specification [[3.5.3.20. List User Edit Options API Specification]] | GET /api/v1/users/{userId}/edit-options |
| 3.5.3.21. Get User Management Configuration API Specification [[3.5.3.21. Get User Management Configuration API Specification]] | GET /api/v1/users/configuration |
| 3.5.3.22. List User Assigned Tenants API Specification [[3.5.3.22. List User Assigned Tenants API Specification]] | GET /api/v1/users/{userId}/assigned-tenants |
| 3.6.3.6. User Management Actions [[3.6.3.6. User Management Actions]] | New SQL action history |
| 3.6.3.7. User Management Version and Deactivation Impact Read Model [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] | Logical version/impact model |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] | Future CRM transfer adapter contract |
