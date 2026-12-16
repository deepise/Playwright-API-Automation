---
pageId: "112164865"
title: "3.5.3. User Management API Index"
spaceKey: "MIDAS"
version: 17
lastModified: "2026-12-05T09:16:05.392Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112164865/3.5.3.+User+Management+API+Index"
parentId: "5505026"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.5. API Specification"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3. User Management API Index

**Table of Contents**

> **Info**
>
> Release 1, PO-approved 2026-10-28

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> Published development design. User Management model and authoritative hierarchy/membership ports remain dependencies; this catalogue does not claim implementation or CI completion.

## Current model dependencies and flexible reporting

> **Info**
>
> Current design decision (PO-approved 2026-10-28, ruling 8): when adding or editing a user, every selectable reporting level is offered at once within the caller's reach; see "Release 1 shared definitions" R1.1 (Choosable managers). The earlier skip-level / nearest-eligible fallback rule is superseded. Design publication does not verify code, migrations or CI.

| Caller | Adding a Head | Adding a Manager | Adding an Executive |
| --- | --- | --- | --- |
| Super Admin | the Super Admin | every Sales Head | every Sales Head and Manager |
| Sales Head | n/a | herself | herself and her Managers |
| Sales Manager | n/a | n/a | herself |

- Reach: a Sales Head or Sales Manager chooses only within her own branch (herself and the placed users below her); the Super Admin chooses in every reporting tree.

- Every selectable level is offered at once; there is no nearest-eligible default or availability-based fallback. The Super Admin is never offered for a Manager or an Executive.

- No automatic reparenting when a new intermediate joins. Explicit authorized reporting-line change closes old history and opens new line.

- User can have multiple Authorization roles but one primary business Sales position. Reporting parent never supplies role grants.

- Authorization permission, delegation rule, scope witness and business placement policy all pass independently. Super Admin reporting root is an actual eligible user ID, not a role code or fabricated record.

- Internal invitation creates PENDING reporting intent in shared UOW; activation (3.5.1.14) revalidates the pending line against the wider placement matrix (SALES\_POSITION\_PARENTS, isAcceptableManager), not the choosable list, before ACTIVE. If a newly available intermediate appears, do not silently reparent; require explicit reviewed reassignment.

- Concurrent selection/create/activation/reparent serialize on stable organization/branch hierarchy coordination plus consistent affected-user lock order; manager eligibility must be revalidated within commit.

- Tenant/prospect creation by authorized Super Admin/Head/Manager/Executive starts unassigned: created\_by is provenance, not owner/target. Later assignment does not change reporting lines.

User Management data model [[3.6.3. User Management]]

Constants [[3.3.4. User Management Constants & Configuration]]

Directory and manager selector consume owning transaction-aware ports. Employee codes follow3.5.3.0; joining date derives from first activation and is null before activation. No completed implementation claim.

## 1\. Purpose and Ownership

User Management owns business/employee profiles, reporting relationships and administrative user workflows. Identity retains the global user record, invitations, credential and account-security lifecycle. Authorization owns role assignments, scopes and delegation. Tenant Management owns banks, regions and branches.

## 2\. API Catalogue

| Number | Method | Endpoint | Purpose |
| --- | --- | --- | --- |
| 3.5.3.1 | GET | /api/v1/users | Scoped administrative directory |
| 3.5.3.2 | GET | /api/v1/users/eligible-reporting-managers | Minimal eligible reporting-manager selector for invitation |
| 3.5.3.3 | GET | `/api/v1/users/departments` | List Departments [[3.5.3.3. List Departments API Specification]] — reported BUILT PR#125; local validation only |
| 3.5.3.4 | GET | `/api/v1/users/departments/{departmentId}` | Get Department [[3.5.3.4. Get Department API Specification]] — reported BUILT PR#125; local validation only |
| 3.5.3.5 | POST | `/api/v1/users/departments` | Create Department [[3.5.3.5. Create Department API Specification]] — reported BUILT PR#125; local validation only |
| 3.5.3.6 | PATCH | `/api/v1/users/departments/{departmentId}` | Update Department [[3.5.3.6. Update Department API Specification]] — reported BUILT PR#125; local validation only |
| 3.5.3.7 | POST | `/api/v1/users/departments/{departmentId}/activate` | Activate Department [[3.5.3.7. Activate Department API Specification]] — reported BUILT PR#125; local validation only |
| 3.5.3.8 | POST | `/api/v1/users/departments/{departmentId}/deactivate` | Deactivate Department [[3.5.3.8. Deactivate Department API Specification]] — reported BUILT PR#125; local validation only |
| 3.5.3.9 | GET | `/api/v1/users/departments/{departmentId}/role-mappings` | List Department Role Mappings [[3.5.3.9. List Department Role Mappings API Specification]] — reported BUILT PR#125; local validation only |
| 3.5.3.10 | PUT | `/api/v1/users/departments/{departmentId}/role-mappings` | Replace Department Role Mappings [[3.5.3.10. Replace Department Role Mappings API Specification]] — reported BUILT PR#125; local validation only |
| 3.5.3.11 | GET | `/api/v1/users/eligible-departments` | List Eligible Departments [[3.5.3.11. List Eligible Departments API Specification]] — reported BUILT PR#125; local validation only |
| 3.5.3.12 [[3.5.3.12. Get Users Summary API Specification]] | GET | /api/v1/users/summary | Get Users Summary — BUILT (existing API); Release 1 statusCounts implemented on feat/r1-user-management (PR #140 into dev; local unit tests only per the 3.5.0 index); not yet deployed |
| 3.5.3.13 [[3.5.3.13. List My Team API Specification]] | GET | /api/v1/users/me/team | List My Team — approved design; NOT STARTED |
| 3.5.3.14 [[3.5.3.14. Get My Team Summary API Specification]] | GET | /api/v1/users/me/team/summary | Get My Team Summary — approved design; NOT STARTED |
| 3.5.3.15 [[3.5.3.15. List User Filter Options API Specification]] | GET | /api/v1/users/filter-options | List User Filter Options — BUILT (existing API); Release 1 amendment partly implemented on feat/r1-user-management (PR #140 into dev; local unit tests only per the 3.5.0 index); not yet deployed |
| 3.5.3.16 [[3.5.3.16. Get User Details API Specification]] | GET | /api/v1/users/{userId} | Get User Details API Specification — BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |
| 3.5.3.17 [[3.5.3.17. Update User API Specification]] | PATCH | /api/v1/users/{userId} | Update User API Specification — BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |
| 3.5.3.18 [[3.5.3.18. Preview User Deactivation API Specification]] | GET | /api/v1/users/{userId}/deactivation-preview | Preview User Deactivation API Specification — Not in Release 1; route not exposed; NOT STARTED (returns with the R5 transfer) |
| 3.5.3.19 [[3.5.3.19. Deactivate User API Specification]] | POST | /api/v1/users/{userId}/deactivate | Deactivate User API Specification — Release 1 contract published 2026-10-28 (obligations 409/3029; reports to the nearest eligible ancestor or 409/3024; retained placement; no preview); BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |
| 3.5.3.20 [[3.5.3.20. List User Edit Options API Specification]] | GET | /api/v1/users/{userId}/edit-options | List User Edit Options API Specification — BUILT; Release 1 ruling 8 change on feat/r1-user-management (PR #140 into dev), unit tests only per the 3.5.0 index; not yet deployed |
| 3.5.3.21 [[3.5.3.21. Get User Management Configuration API Specification]] | GET | /api/v1/users/configuration | Get User Management Configuration API Specification — BUILT, including the R1 amendment published 2026-10-28 (lifecycleReasons), on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |
| 3.5.3.22 [[3.5.3.22. List User Assigned Tenants API Specification]] | GET | /api/v1/users/{userId}/assigned-tenants | List User Assigned Tenants API Specification — approved design; NOT STARTED |
| 3.5.3.23 [[3.5.3.23. Reactivate User API Specification]] | POST | /api/v1/users/{userId}/reactivate | Reactivate User API Specification — PUBLIC; Release 1, published 2026-10-28; BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |
| 3.5.3.QA [[3.5.3.QA. Release 1 User Management QA Scenarios]] | — | — | Release 1 User Management QA Scenarios (acceptance scenarios; not an API) |

## 3\. Integration with Send User Invitation

The invitation form selects a candidate role through Authorization and an eligible reportingManagerUserId through User Management. Identity consumes trusted validation results and coordinates persistence through explicit transaction-aware ports. The frontend cannot establish authority by submitting those IDs. Bank HR invitations use tenant-bearing Authorization scopes; they do not acquire a Sales reporting relationship by default.

## 4\. Implementation Status and Open Dependencies

3.5.0 is the implementation evidence source. Department routes3.5.3.3–.11 are reported BUILT on feat/departments-create-user/PR#125 into feat/user-management,local validation only; CI/deployment pending. Existing directory/manager routes retain their previous baseline with later amendments pending. Four directory/team routes3.5.3.12–.15 and seven lifecycle/helper routes3.5.3.16–.22 are NOT STARTED. Published data/port changes do not prove migrations or provider readiness.

## 5\. Related Catalogues

Identity API index [[3.5.1. Identity & Authentication API Index]]

Authorization API index [[3.5.2. RBAC & Authorization API Index]]

## 6\. Canonical decisions and new supporting pages

3.5.3.0. Create User and Department Contract Decisions [[3.5.3.0. Create User and Department Contract Decisions]], 3.3.4.1. User Management Code Constants [[3.3.4.1. User Management Code Constants]], 3.3.4.2. User Management Non-Secret Configuration [[3.3.4.2. User Management Non-Secret Configuration]], 3.3.4.3. User Management Secret Configuration [[3.3.4.3. User Management Secret Configuration]], 3.4.4.2. User Management Module Utilities and Contracts [[3.4.4.2. User Management Module Utilities and Contracts]], 3.4.4.3. User Management Background Jobs and Lifecycle Processing [[3.4.4.3. User Management Background Jobs and Lifecycle Processing]].

- Open Add User only when current capabilities and business actor policy allow USER.INVITE. Sales Executives never see or execute Add User, including bank HR invitations.

- Load assignable roles through 3.5.2.28; exclude SUPER\_ADMIN for every actor. Super Admin sees eligible active remaining roles; Head sees Manager/Executive in their authorized branch; Manager sees Executive; Bank HR sees eligible tenant roles in their own bank.

- On role selection load 3.5.3.11 eligible departments. Fixed Sales is selected read-only. For applicable internal Sales roles, load 3.5.3.2 eligible reporting managers based on invitee target role, never a generic directory.

- Submit the existing POST /identity/invitations. First/last names and countryCode/mobileNumber are required; middleName optional. departmentId is required for ordinary invitations, including read-only SALES; reportingManagerUserId follows the existing flexible parent policy.

- The server checks all role/scope/department/hierarchy choices inside the shared SQL unit of work. Identity owns account/invitation; User Management owns business profile/reporting; Authorization owns pending grants; Notifications and Audit accept durable work in that same unit of work. Provider I/O is after commit.

- Accept/activation revalidate department and reporting placement; inactive metadata never grants stale access. Existing invitations missing new contact/department data require an explicit compatibility/backfill plan; no fabricated phone numbers or silently chosen departments.

## 7\. Sales directory, My Team and KPI contracts

| Actor with current scoped permission | User Management Sales directory | My Team |
| --- | --- | --- |
| Super Admin | All Sales Head/Manager/Executive profiles; root excluded | Caller/root plus all Sales descendants |
| Sales Head | All Sales Heads/Managers/Executives, including peers and other Heads' branches | Caller plus own direct/indirect reports |
| Sales Manager | Own reporting descendants; caller excluded | Caller plus own direct/indirect reports |
| Sales Executive | No User Management directory or summary | Self only; no other team directory |
| Other role only | No new Sales visibility granted by this slice | No new visibility granted; unrelated pre-existing contracts remain separate |

Directory requires current effective PLATFORM USER.READ and eligible actor context. My Team requires current effective PLATFORM USER\_MANAGEMENT.TEAM.READ. Actor reporting profile and current assignments are resolved by owning policies, not token role flags. The broad Sales Head rule permits directory/contact reads only, never peer edits/invites, hierarchy changes or Sales workload outside the caller's own team. Tenant-scoped USER.READ cannot grant platform Sales visibility. Multiple actor roles use an independently eligible authority path; every resource restriction still applies. Unavailable owning validation returns503, never an allow/empty fallback.

List Users3.5.3.1 is amended; four new read APIs3.5.3.12–.15 are NOT STARTED. KPI cards use unfiltered cohorts; table filters change only rows/meta.total. My Team includes self. Profile photos are future self-profile scope; joining date is first activation. See read model [[3.6.3.5. User Directory and Team Read Model]], Identity view [[3.6.1.14. User Directory Projection (Published Read View)]] and Sales CRM workload contract [[3.4.12.1. Sales Workload Query Contract for My Team]].

## 8\. Implementation-ready slice and CRM-deferred routes

Release sequencing: design the authoritative Sales CRM prospect/target/deadline/ownership/transfer model first; no stop-gap persistence. Directory, Users Summary, context-aware filter options and shared team-membership/query infrastructure may proceed after the prerequisite invitation/Department batch integrates. List My Team and My Team Summary remain unexposed and NOT STARTED until a real workload adapter satisfies the complete contract. Do not add nullable-workload success responses, fake zeros or intentionally dead exposed503 routes. Frontend-only development fixtures may match the published DTO but are not backend implementation.

List User Filter Options context=MY\_TEAM may ship before the two team workload routes. Role rename, Department/employee-code migrations and configuration integrate first. No implementation status is promoted by this clarification.

## 9\. View/Edit/Deactivate and frontend helper contracts

| Page | Purpose |  |  |
| --- | --- | --- | --- |
| 3.5.3.16. Get User Details API Specification [[3.5.3.16. Get User Details API Specification]] | GET /api/v1/users/{userId} |  |  |
| 3.5.3.17. Update User API Specification [[3.5.3.17. Update User API Specification]] | PATCH /api/v1/users/{userId} |  |  |
| 3.5.3.18. Preview User Deactivation API Specification [[3.5.3.18. Preview User Deactivation API Specification]] | GET /api/v1/users/{userId}/deactivation-preview — not in Release 1; not exposed |  |  |
| 3.5.3.19. Deactivate User API Specification [[3.5.3.19. Deactivate User API Specification]] | POST /api/v1/users/{userId}/deactivate |  |  |
| 3.5.3.20. List User Edit Options API Specification [[3.5.3.20. List User Edit Options API Specification]] | GET /api/v1/users/{userId}/edit-options |  |  |
| 3.5.3.21. Get User Management Configuration API Specification [[3.5.3.21. Get User Management Configuration API Specification]] | GET /api/v1/users/configuration |  |  |
| 3.5.3.22. List User Assigned Tenants API Specification [[3.5.3.22. List User Assigned Tenants API Specification]] | GET /api/v1/users/{userId}/assigned-tenants |  |  |
| 3.5.3.23. Reactivate User API Specification [[3.5.3.23. Reactivate User API Specification]] | POST /api/v1/users/{userId}/reactivate |  |  |
| 3.5.3.24 [[3.5.3.24. List Bank Users API Specification]] | GET | /api/v1/tenants/{tenantId}/users | List Bank Users API Specification — PUBLIC; Built and validated locally 2026-12-05 (not pushed, not deployed); Tenant Management route over the Identity, Authorization and Notifications read ports; permission BANK\_USER.READ; decisions 3.5.4.0.1 |
| 3.5.3.25 [[3.5.3.25. Get Bank Users Summary API Specification]] | GET | /api/v1/tenants/{tenantId}/users/summary | Get Bank Users Summary API Specification — PUBLIC; Built and validated locally 2026-12-05 (not pushed, not deployed); Tenant Management route; permission BANK\_USER.READ; decisions 3.5.4.0.1 |
| 3.5.3.26 [[3.5.3.26. Get Bank Users Filter Options API Specification]] | GET | /api/v1/tenants/{tenantId}/users/filter-options | Get Bank Users Filter Options API Specification — PUBLIC; Built and validated locally 2026-12-05 (not pushed, not deployed); Tenant Management route; permission BANK\_USER.READ; decisions 3.5.4.0.1 |
| 3.5.3.27 [[3.5.3.27. Get Bank User API Specification]] | GET | /api/v1/tenants/{tenantId}/users/{userId} | Get Bank User API Specification — PUBLIC; Built and validated locally 2026-12-05 (not pushed, not deployed); Tenant Management route; permission BANK\_USER.READ; decisions 3.5.4.0.1. The Sales View User (3.5.3.16) is unchanged |
| 3.5.3.30 [[3.5.3.30. Restore Bank User API Specification]] | POST | /api/v1/tenants/{tenantId}/users/{userId}/reactivate | Restore Bank User API Specification - PUBLIC; Built and validated locally 2026-12-05 (not pushed, not deployed); Tenant Management route; permission USER.DEACTIVATE at the bank TENANT scope; fresh MFA; ba1. If-Match; Identity reactivate (3.5.1.I3); PO decision record 2026-12-05. The Sales Reactivate User (3.5.3.23) is unchanged |
| 3.5.3.29 [[3.5.3.29. Delete Bank User API Specification]] | POST | /api/v1/tenants/{tenantId}/users/{userId}/deactivate | Delete Bank User API Specification - PUBLIC; Built and validated locally 2026-12-05 (not pushed, not deployed); Tenant Management route; permission USER.DEACTIVATE at the bank TENANT scope; fresh MFA; ba1. If-Match; Identity deactivate (3.5.1.I3); last active HR Admin protected; PO decision record 2026-12-05. The Sales Deactivate User (3.5.3.19) is unchanged |
| 3.5.3.28 [[3.5.3.28. Update Bank User API Specification]] | PATCH | /api/v1/tenants/{tenantId}/users/{userId} | Update Bank User API Specification - PUBLIC; Built and validated locally 2026-12-05 (not pushed, not deployed); Tenant Management route; permission USER.UPDATE at the bank TENANT scope; ba1. If-Match; first name, last name and phone only; decisions 3.5.4.0.1 and the PO record of 2026-12-05. The Sales Update User (3.5.3.17) is unchanged |
| 3.5.3.QA. Release 1 User Management QA Scenarios [[3.5.3.QA. Release 1 User Management QA Scenarios]] | Release 1 acceptance scenarios |  |  |
| 3.6.3.6. User Management Actions [[3.6.3.6. User Management Actions]] | New SQL action history |  |  |
| 3.6.3.7. User Management Version and Deactivation Impact Read Model [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] | Logical version/impact model |  |  |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] | Future CRM transfer adapter contract |  |  |

Seven new public APIs3.5.3.16–.22 are NOT STARTED. Core details and assigned banks are separate. Existing3.5.2.I2 gains a trusted USER\_UPDATE extension,not a new public route. Preview/deactivate/assigned-tenants require the future real CRM transfer/query model; no fake zeros or partial deactivation. Definition count remains44; role/delegation counts unchanged.

## 18 October 2026 — reported core lifecycle implementation

3.5.3.16, .17, .20 and .21 are reported implemented locally on feat/user-lifecycle from 2b16942. 3.5.3.18, .19 and .22 remain unexposed/NOT STARTED pending the real Sales CRM model/adapters. See 3.5.0 for the 17/22 User Management implementation roll-up and evidence qualifications. New error wording and composition-error corrections require code alignment before final acceptance.

## Release 1 shared definitions

> **Info**
>
> Release 1, PO-approved 2026-10-28

### R1.1 Positions, roles and authority

**Role identifiers** are Authorization role UUIDs (`roles.role_id`). A UUID that is not `SALES_HEAD`, `SALES_MANAGER` or `SALES_EXECUTIVE` is `403/2008`.

**Manageable positions:**

| Actor | May manage |
| --- | --- |
| Super Admin | `SALES_HEAD`, `SALES_MANAGER`, `SALES_EXECUTIVE` |
| Sales Head | `SALES_MANAGER`, `SALES_EXECUTIVE` |
| Sales Manager | `SALES_EXECUTIVE` |
| Sales Executive | none |

Placement matrix (SALES\_POSITION\_PARENTS, the wider validity check):

| Position | Allowed parent positions |
| --- | --- |
| `SALES_HEAD` | `PLATFORM_ADMIN` |
| `SALES_MANAGER` | `SALES_HEAD`, `PLATFORM_ADMIN` |
| `SALES_EXECUTIVE` | `SALES_MANAGER`, `SALES_HEAD`, `PLATFORM_ADMIN` |

**Eligible manager** (existing rule). All of these must hold:

1. The Identity status is exactly `ACTIVE`.

2. The user has a position and currently holds its role. The root must hold `SUPER_ADMIN`.

3. The user is placed. The root is placed by definition. Anyone else must be connected to the root through `ACTIVE` lines that each satisfy the matrix, within `MAX_REPORTING_DEPTH` (3) hops, with no cycle.

4. The pair (manager position, report position) is in the matrix.

5. The manager is neither the user being placed nor one of that user's descendants.

**Choosable managers (PO ruling 8, 2026-10-28).** When adding or editing a user (3.5.1.16, 3.5.3.2, 3.5.3.17, 3.5.3.20) and when reactivating (3.5.3.23), the reporting manager must be an eligible manager whose position is in SELECTABLE\_MANAGER\_POSITIONS for the user's position (SALES\_HEAD → \[PLATFORM\_ADMIN\]; SALES\_MANAGER → \[SALES\_HEAD\]; SALES\_EXECUTIVE → \[SALES\_MANAGER, SALES\_HEAD\]), within the caller's reach (a Sales Head or Manager only within her own branch; the Super Admin every tree). Every level is offered at once; this replaces the "nearest eligible ancestor / a level is skipped only when no nearer-level user exists" choice rule:

| Caller | Adding a Head | Adding a Manager | Adding an Executive |
| --- | --- | --- | --- |
| Super Admin | the Super Admin | every Sales Head | every Sales Head and Manager |
| Sales Head | n/a | herself | herself and her Managers |
| Sales Manager | n/a | n/a | herself |

The Super Admin is never offered for a Manager or an Executive. The placement matrix above still accepts that pair, because Deactivate User moves a deactivated Head's reports to the Super Admin, and Verify Activation MFA (3.5.1.14) revalidates a pending line against the matrix (isAcceptableManager), not against the choosable list. Implemented locally (unit tests only), not deployed; see 3.5.0.

**Write downline:**

- **Super Admin:** every Sales member except itself.

- **Sales Head or Manager:** a target whose position the actor manages and who is below the actor. "Below" follows `PENDING` and `ACTIVE` lines, within `MAX_REPORTING_DEPTH` hops. For a `DEACTIVATED` target, the retained placement (R1.3) stands in for the current line.

- **Never** the actor itself or the root (`409/3026`). `PROTECTED_TARGET` is kept.

**Read visibility** (flat directory: the Super Admin, Sales Heads, Managers and Executives all see every Sales member) grants no action.

### R1.2 State

- **Stored value.** `stateId` is a UUID referencing one row of Tenants' State and Union Territory catalogue (`geographic_subdivisions`, 36 rows, codes `IN-XX`). `null` means All India.

- `ALL_INDIA` **is a synthetic selector,** not a catalogue row. It is accepted only where a selector is accepted (filters, filter options) and maps to `stateId IS NULL`. Write bodies use `stateId: null`.

- **Writes** accept only an `ACTIVE` catalogue state; anything else is `400/0001`. A stored state that later becomes `INACTIVE` is still shown, with its `status`.

- **No authority.** State grants no authority, no visibility and no default filter.

- **Representation:** `state: { stateId, code, name, kind, status } | null`.

### R1.3 Retained placement and provenance

**On deactivation:**

- The target's current line (`PENDING` or `ACTIVE`) is ended with `end_reason = USER_DEACTIVATED`; `ended_by` = the actor; `placement_action_id` = the `DEACTIVATE_USER` action.

- That ended line is the **retained placement**.

- The profile's position, department, `employee_code` and `state_id` are unchanged.

**Retained manager.** The retained manager is the `manager_user_id` of that line, found through the target's newest `DEACTIVATE_USER` action.

**Reactivation authority.** The retained placement stands in for a current line:

- The target is in the actor's write downline when the retained manager is the actor, or is in the actor's write downline.

- If the retained manager is itself `DEACTIVATED`, its own retained placement is followed upward. The whole walk stays within `MAX_REPORTING_DEPTH` hops.

- If no path is found within that bound, only the Super Admin may reactivate.

**Display.** View User and List Users show a deactivated user's retained manager with `reportingLineStatus: "ENDED"`.

### R1.4 Allowed actions (advisory, permission-aware)

**Shape.** `allowedActions: ("EDIT" | "DEACTIVATE" | "REACTIVATE" | "RESEND_INVITATION")[]`, sorted in that order. It is returned on List Users items, Get User Details, and the Update, Deactivate and Reactivate responses.

**pendingInvitationId (PO ruling 9, 2026-10-28).** List Users items, Get User Details and the Update User response also return pendingInvitationId: string (uuid) | null — the newest PENDING or EXPIRED invitation of the user, set only while allowedActions includes RESEND\_INVITATION, so the screen calls POST /identity/invitations/{invitationId}/resend directly; null otherwise. Identity serves it through a new read on its existing USER\_CONTACT\_PORT (findOpenInvitations), an extension of an existing internal contract, not a new API. Implemented locally (unit tests only), not deployed; see 3.5.0.

**When an action is listed.** All three conditions must hold:

1. **Permission.** The caller holds the action's permission at `PLATFORM`.

2. **Authority.** The target is in the caller's write downline (R1.1, using R1.3 for a deactivated target).

3. **Status**, as below.

| Action | Permission | Allowed for target status |
| --- | --- | --- |
| `EDIT` | `USER.UPDATE` | INVITED, REGISTERED, ACTIVE |
| `DEACTIVATE` | `USER.DEACTIVATE` | any status except DEACTIVATED |
| `REACTIVATE` | `USER.DEACTIVATE` | DEACTIVATED |
| `RESEND_INVITATION` | `USER.INVITE` | INVITED, with a PENDING or EXPIRED invitation (an invitee with no open invitation is not offered a resend) |

**What it ignores.** MFA freshness, Sales obligations and recipient availability. **Advisory only.** Every mutation re-authorizes under its own locks. **Page level.** Page-level actions (Add User) stay on `GET /authorization/me/capabilities`.

### R1.5 Representation version (um2) and mutation responses

This replaces all earlier ETag text.

**The ETag is caller-specific.** On Get User Details and on the Update, Deactivate and Reactivate responses, the `ETag` is a strong validator of the whole body for the calling user: `"um2.<43 base64url characters>"`. It is the SHA-256 of the canonical JSON of:

- `schema: 2` and the caller's user id;

- every field `um1` covered;

- the reporting line shown: the current line, or the retained line for a `DEACTIVATED` user, including `status` and `endReason`;

- `stateId` and the state's `status`;

- `assignedBanks` exactly as returned;

- `allowedActions` exactly as returned.

**Implementation note (2026-10-29): um2 composition.** The digest hashes the caller's id, the core digest (every um1 source plus the shown line's `status` and `endReason`) and the caller-dependent parts: `stateId` with its catalogue status, `assignedBanks`, `allowedActions` and `pendingInvitationId`. The action history keeps storing the 32-byte core digest.

Responses carry `Cache-Control: no-store` and `Vary: Authorization`.

**Evaluation order on Update, Deactivate and Reactivate:**

1. Request shape (`400/0001`), rate limit (`429/3028`), `Idempotency-Key` presence where required (`428/3017`).

2. The target exists and is a Sales member (`404/3001`).

3. **Current authorization:** the permission at `PLATFORM`, the write downline, protected target (`403/2008`), and self or root (`409/3026`).

4. **Fresh MFA** (`403/2009`).

5. `If-Match`: missing `428/3017`; weak, a list, `*` or malformed `400/0001`; otherwise compared, under the operation's locks, with the `um2` the server computes for the same caller now. A difference is `412/3022`.

6. Business rules of the operation.

Consequences: a caller who has lost authority receives the authorization refusal from step 3 or 4, never `412`. An authorized caller presenting a stale version receives `412`, including when only their own allowed actions changed.

**The response is composed inside the transaction.** The mutation reads everything the response needs, including `allowedActions` and `assignedBanks`, in the same transaction after its writes. It computes the `um2` ETag from those reads and only then commits. If any of those reads fails, the whole mutation rolls back: `503/3027` (`503/2020` for Authorization). Nothing is committed and no partial body is returned. There is **no post-commit fallback**; the API never returns a fabricated `allowedActions: []` or `assignedBanks: []`.

**Safe retry:**

- **Deactivate and Reactivate** require `Idempotency-Key`. A retry with the same key and body returns the stored response and ETag, and causes no second write or email.

- **Update User** has no idempotency key. If a retried PATCH reaches the server after the first attempt committed, its `If-Match` no longer matches and the answer is `412/3022`. The client then reads the user again.

- No partial success is ever possible.

**Get User Details** fails closed if any covered field cannot be read: `503/3010`, or `503/2020` for Authorization. It returns no ETag in that case.

**Old versions.** `um1` values are not accepted after this change (`412/3022`).

### R1.6 Lifecycle reason codes

Stable codes with separate display labels. The labels are published by Get User Management Configuration (3.5.3.21 [[3.5.3.21. Get User Management Configuration API Specification]], `lifecycleReasons`). Clients show the label and send the code.

| Operation | Code | Label |
| --- | --- | --- |
| Deactivate | `LEFT_ORGANISATION` | Left the organisation |
| Deactivate | `ROLE_NO_LONGER_REQUIRED` | Role no longer required |
| Deactivate | `DUPLICATE_ACCOUNT` | Duplicate account |
| Deactivate | `SECURITY_POLICY` | Security policy |
| Deactivate | `OTHER` | Other |
| Reactivate | `RETURNED_TO_ORGANISATION` | Returned to the organisation |
| Reactivate | `DEACTIVATED_IN_ERROR` | Deactivated in error |
| Reactivate | `OTHER` | Other |

**Reason note.** `reasonNote` is 1–500 characters after trimming and is required when the code is `OTHER` (existing `CK_user_management_action_other_note`). It is stored only on the `user_management_actions` row. It is never written to audit `metadata` or `changes`, and never logged.

### R1.7 Error codes for this release

Checked against `docs/blueprint/error-codes.md` and `src`: `3029`–`3031` are unused; `3001` and `3010`–`3028` are allocated; `3002`–`3009` stay reserved.

| Code | HTTP | Exception | Meaning |
| --- | --- | --- | --- |
| 3029 | 409 | `UserSalesObligationsOpenException` | "User has open sales obligations and cannot be deactivated." |
| 3030 | 409 | `UserLifecycleTransitionNotAllowedException` | "User lifecycle state does not allow this action" (Deactivate on DEACTIVATED, Reactivate on not DEACTIVATED). |
| 3031 | 409 | `UserReactivationPlacementInvalidException` | "Reactivation role or reporting manager is not valid." |

Changed meanings:

| Code | Change |
| --- | --- |
| 3024 | **Redefined** as "No eligible recipient for the direct reports". The former "no ancestor fallback or override" rule is withdrawn. Every place that states it is updated: the error catalogue row, pages 3.5.3.18 and 3.5.3.19, the central error page, the `DeactivationRecipientIneligibleException` message and its unit test, and any Swagger example. |
| 3025 | Stays allocated and unused (no preview in R1). |
| 3026 | Unchanged: self or root target, and `PLAN_TOO_LARGE`. |
| 3027 | Also covers "the notification outbox refused or was unavailable; nothing committed" and "a response read failed; nothing committed". |
