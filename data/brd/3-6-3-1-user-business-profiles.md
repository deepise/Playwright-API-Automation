---
pageId: "112754689"
title: "3.6.3.1. User Business Profiles"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-10-28T13:36:43.422Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112754689/3.6.3.1.+User+Business+Profiles"
parentId: "112295962"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.3. User Management"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.3.1. User Business Profiles

**Table of Contents**

> **Info**
>
> Approved create-user amendment — 2026-10-17

note42bac25ae36epanel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds `state_id` (descriptive State or Union Territory, no foreign key) and `IX_user_business_profiles_state`, in one append-only migration `<timestamp>_r1_user_lifecycle`. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

> **Info**
>
> Design-first SQL contract for the current invitation slice; implementation/migrations/CI remain pending.

## 1\. Entity Name

```text
user_business_profiles
```

## 2\. Purpose

User Management internal business profile with optional primary Sales/root position and a Department FK. Identity owns names/email/phone/lifecycle; Authorization owns grants. Bank employment/department context is not represented by this global internal profile.

## 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| user\_business\_profile\_id | UNIQUEIDENTIFIER | 16 bytes | Yes | No | — | Yes | No | NEWSEQUENTIALID() | Immutable profile ID |
| user\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users.user\_id | Yes | No | — | One profile per global identity; intentional same-SQL FK/reference |
| department\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | departments.department\_id | No | Yes | NULL | Current primary Department; required for Sales/Support creation, NULL root; bank membership not stored here |
| position\_code | VARCHAR(30) | 30 | No | No | — | No | Yes | — | PLATFORM\_ADMIN / SALES\_HEAD / SALES\_MANAGER / SALES\_EXECUTIVE; NULL for non-Sales internal profiles |
| employee\_code | VARCHAR | 32 | No | No | — | Yes (filtered non-NULL index) | Yes; bootstrap root only | — | Server-generated EMP-<sequence>; required for ordinary internal profiles, immutable and globally unique |
| state\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | None (no cross-module FK); references Tenants geographic\_subdivisions.state UUID by value | No | Yes | NULL | Release 1: descriptive State or Union Territory; NULL means All India. Writes accept only an ACTIVE catalogue state (else 400/0001), read through the Tenants in-process port (3.5.4.1). Grants no authority, visibility or default filter. Unchanged by deactivation and reactivation. |
| created\_at | DATETIME2(3) | — | No | No | — | No | No | SYSUTCDATETIME() | UTC creation |
| created\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users actor reference | No | Yes | NULL | Trusted actor; NULL controlled bootstrap only |
| updated\_at | DATETIME2(3) | — | No | No | — | No | No | SYSUTCDATETIME() | Latest UTC update |
| updated\_by | UNIQUEIDENTIFIER | 16 bytes | No | No | Identity.users actor reference | No | Yes | NULL | Trusted change actor |
| row\_version | ROWVERSION | 8 bytes | No | No | — | No | No | Database-generated | Optimistic concurrency |

## 4\. Example Records

| User | position\_code | Department | employee\_code |
| --- | --- | --- | --- |
| Bootstrap root | PLATFORM\_ADMIN | NULL | NULL |
| Sales Head | SALES\_HEAD | SALES | EMP-2001 |
| Sales Executive | SALES\_EXECUTIVE | SALES | EMP-2002 |
| Support user | NULL | PLATFORM\_SUPPORT | EMP-2003 |

Joining date is a derived Identity first-activation projection, not a column in these profile records.

## 5\. Position and Department Rules

Primary position is server-resolved from accepted business placement and compatible Authorization role assignment. Multiple non-position roles do not create extra business positions. Conflicting distinct Sales-position roles in one invite are refused for this slice. A position label grants no permission.

User Management Code Constants [[3.3.4.1. User Management Code Constants]]

## 6\. Constraints and Indexes

```sql
UNIQUE(user_id)
FOREIGN KEY (department_id) REFERENCES departments(department_id) ON DELETE NO ACTION
CHECK(position_code IS NULL OR position_code IN ('PLATFORM_ADMIN','SALES_HEAD','SALES_MANAGER','SALES_EXECUTIVE'))
-- Enforce required fixed SALES for Sales positions through the transaction-aware owning policy.
-- A cross-table department-code comparison cannot be an ordinary SQL CHECK.
-- PLATFORM_ADMIN bootstrap retains department_id=NULL. Non-Sales internal profiles may have position_code=NULL.
-- Release 1 (2026-10-28), migration <timestamp>_r1_user_lifecycle:
ALTER TABLE user_business_profiles ADD state_id UNIQUEIDENTIFIER NULL; -- no foreign key
CREATE INDEX IX_user_business_profiles_state ON user_business_profiles(state_id, user_id);
```

## 7\. Lifecycle

Invitation creates profile intent for INVITED identity. Active manager eligibility requires current ACTIVE/unrestricted Identity state and compatible effective Authorization/position state; a stored profile alone is never active authority. Role/position changes are explicit protected workflows; no seeder guessing among multiple roles.

## 8\. Relationships and Module Ownership

User Management owns writes. Identity owns core user, Authorization owns roles/scopes, reporting lines separately reference profile.user\_id. Same-database integrity FK does not authorize cross-module repository access. Bank membership model remains out of this slice.

## 9\. Transactions and Concurrency

Creation/update enlists in invite/admin SQL UOW with unique guards, hierarchy coordination and consistent user lock ordering. ROWVERSION prevents lost updates. Bootstrap creates one compatible root profile atomically with its owning bootstrap operation; conflicting existing profile is refused.

## 10\. Audit

Business profile/position changes use registered durable Audit vocabulary and structured before/after changes; no ad hoc event name. Preserve actor/time/source references. Do not duplicate invitation emails or Audit listeners.

## 11\. Security and Retention

Employee identifiers and joining dates are personal/business data. Scoped directory projection only; no raw values in generic metadata. Preserve historical references; no normal physical deletion. Future retention follows approved policy rather than unlimited collection.

## 12\. Bootstrap and Backfill

Extend Super Admin bootstrap with PLATFORM\_ADMIN profile, root has no reporting parent. For existing designated bootstrap identity, idempotently create missing compatible profile without resetting credentials or reading password secret. Other-user backfill requires explicit migration mapping; never infer a manager from created\_by.

## 13\. Developer Guidelines and Tests

- Unique concurrent user profile creation.

- No duplicate Identity fields or authority from position.

- Employee code is generated by the owning service; joining date is projected from Identity's first activated\_at.

- Seed rerun never overwrites operator-managed hierarchy/employee fields.

- Pending invitation user never eligible manager.

- Role/position incompatibility is explicit fail-closed conflict.

## Date-of-joining serialization

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

## Owned Audit transition mapping

Use the explicit USER\_MANAGEMENT\_AUDIT\_EVENT\_TYPE catalogue in 3.3.4. Profile creation/update and reporting-line creation/activation/end are separate transitions, accepted durably with the business write. No immutable event per directory read or no-op retry. The shared Audit adapter must validate the exact producer name and category mapping before merge.

## Department migration and role-code rename

Fresh-baseline rollout approved for the user's explicitly reset, disposable pre-production databases. Consolidate schema changes before production only after confirming each target is disposable/reset and no retained data depends on old Prisma history. A new baseline creates SALES\_EXECUTIVE directly with the same canonical seeded role UUID, department FK, sequence and current constraints; no rename/backfill DML is needed on an empty database. Update all source/test/comments/DTOs/docs and seed references. Never rewrite migration history on an environment that must retain its data; such an environment requires a forward migration or an explicitly authorized reset. No database was reset or migration applied by this documentation update.

Create only SALES\_EXECUTIVE using the canonical existing role UUID. Update all role/position enums, CHECK constraints, validators, DTOs, Swagger, seed catalogue, tests, comments, repository Markdown and FE references. Do not create a duplicate role. Seed departments/mappings then bootstrap, preserving operator lifecycle on reruns.

## Employee code allocation, constraints and lifecycle

- Keep Identity user\_id and user\_business\_profile\_id as UUID primary keys. Replace the optional, unspecified employee\_id field with employee\_code in the fresh baseline; the public field is employeeCode. Do not retain two aliases for the same generated value.

- User Management allocates EMP-2001, EMP-2002, … from one database-wide BIGINT SQL sequence user\_management\_employee\_code\_seq, START WITH 2001, INCREMENT BY 1, NO CYCLE. Prefix EMP- and sequence start are schema/code policy, not runtime configuration. Gaps after rollback or allocation failure are expected; never promise contiguous numbering.

- Generate once when the first ordinary INTERNAL business profile is created, in the invitation SQL unit of work. Every non-bootstrap internal profile, including PLATFORM\_SUPPORT, requires a unique code. The designated PLATFORM\_ADMIN bootstrap root may have employee\_code=NULL. Bank employee identifiers belong to future tenant membership; do not allocate internal codes to bank invitees.

- Employee code is server-owned, immutable, never recycled after revocation/deactivation, and not a login identifier or permission grant. Clients must not submit employeeCode/employeeId in Send, Accept or resend requests. Normalized email remains the unique login identifier.

- Resend, activation, exact retry and authorized re-invitation of the same eligible INVITED identity reuse its profile and employeeCode. A failed Send rolls back the profile, account and durable handoffs; a sequence gap may remain. Never use COUNT+1, MAX+1, a process-local counter or a seeder sequence reset.

- Send success adds employeeCode:string for this release's supported internal invitees. List Users adds employeeCode:string|null and matches search against name, email or code within authorized visibility. Case-insensitive literal code search; no SQL wildcard interpretation. Return the persisted value, never derive it from page position.

- Employee code is business personal data: expose only in authorized user projections. Do not add it to access tokens, notification secrets or generic Audit metadata. No new secret or background job is needed.

```sql
CREATE SEQUENCE user_management_employee_code_seq AS BIGINT
  START WITH 2001 INCREMENT BY 1 NO CYCLE;
CREATE UNIQUE INDEX UX_user_business_profiles_employee_code
  ON user_business_profiles(employee_code) WHERE employee_code IS NOT NULL;
ALTER TABLE user_business_profiles ADD CONSTRAINT CK_profile_employee_code_required
  CHECK (employee_code IS NOT NULL OR
    (position_code IS NOT NULL AND position_code = 'PLATFORM_ADMIN'));
-- Validate exact EMP-<positive decimal> form, length <=32, no leading zero.
-- The owning service allocates NEXT VALUE FOR only on new ordinary internal profile creation.
-- No default allocation for the optional bootstrap root; no bank profile in this slice.
```

Fresh-baseline rollout approved for the user's explicitly reset, disposable pre-production databases. Consolidate schema changes before production only after confirming each target is disposable/reset and no retained data depends on old Prisma history. A new baseline creates SALES\_EXECUTIVE directly with the same canonical seeded role UUID, department FK, sequence and current constraints; no rename/backfill DML is needed on an empty database. Update all source/test/comments/DTOs/docs and seed references. Never rewrite migration history on an environment that must retain its data; such an environment requires a forward migration or an explicitly authorized reset. No database was reset or migration applied by this documentation update.

## Directory status projection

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

## Employee-code integrity and acceptance tests

Enforce the required-code CHECK, filtered global uniqueness, exact uppercase EMP- prefix and decimal sequence suffix. Concurrent invitation creation must return distinct codes; an authorized same-user re-invitation must retain its code; failed handoff leaves no profile but may consume a sequence value. Root bootstrap reruns neither allocate nor reset the sequence. Reject client-supplied code and status. Verify prefix/length/uniqueness with SQL-backed tests and inspect sequence state after rerun.

## Platform joining date and directory read model

dateOfJoining means platform joining date, not employment date. Source of truth is Identity.users.activated\_at at the FIRST successful activation. Set it once and preserve it through subsequent login, reactivation, role changes, reinvitation and profile edits. Return joinedAt as ISO-8601 UTC timestamp and dateOfJoining as its UTC calendar YYYY-MM-DD; pending/unactivated users return null. Do not use invite-created time or request a joining date in Add User. Retire the former independent user\_business\_profiles.date\_of\_joining from the reset baseline; retained databases need a reviewed forward migration. Root bootstrap supplies its genuine activation instant; if legacy provenance is unknown, leave null rather than invent a date.

Profile photos are self-managed through a future profile workflow, not an Add User input. Initial release returns avatar:null and the frontend renders initials from displayName; no uploaded-photo support or storage entity is claimed. Contract shape is avatar:{url:string,updatedAt:string}|null for later owning-profile integration; do not accept arbitrary external URLs or return expired access links. Photo upload/security/Blob lifecycle needs its own future specification.

Remove the earlier user\_business\_profiles.date\_of\_joining column from the disposable fresh baseline. joinedAt/dateOfJoining are response projections, not new duplicate storage fields. 3.6.3.5 [[3.6.3.5. User Directory and Team Read Model]] documents the complete read schema and indexes; 3.6.1.14 [[3.6.1.14. User Directory Projection (Published Read View)]] publishes the owning activation/contact source.

## Repository and migration coordination

Migration ownership: one designated owner edits the explicitly open consolidated fresh baseline for the role rename, employee code, profile date retirement and Identity view. Prerequisite invitation/Department changes integrate first; no competing baseline edits. A frozen/applied baseline for retained data requires forward migration; no unapproved reset. Identity activated\_at is write-once: the owning repository rejects clearing/replacing a non-null value and atomically sets the first value alongside the permitted activation transition. Service checks and real-SQL retry/concurrency tests also apply; no DB trigger is required. Preserve the genuine bootstrap first-activation instant; never invent legacy provenance.

Return joinedAt plus UTC dateOfJoining only on List Users/My Team as specified. Send Invitation keeps its existing success contract including employeeCode; do not add null joining fields. UTC joining-date projection and Asia/Kolkata date-only Sales deadlines intentionally express different concepts. Avatar remains{url,updatedAt}|null and always null in this release; phone is returned only to fully authorized business-contact readers with no-store and PII-safe telemetry.

## Administrative user-edit invariants

- Editable contact fields: firstName,lastName (trimmed1–100),middleName(optional≤100;null explicitly clears),countryCode/mobileNumber as a pair with existing possible-number normalization. At least one field; unknown/read-only fields rejected400/0001.

- Employee code, email, joinedAt/dateOfJoining, departmentId, status,directoryStatus, arbitrary roles/scopes and avatar are not PATCH inputs. SALES remains fixed/read-only. Photo and self-profile changes are separate future scope.

- Contact-only edits support INVITED/REGISTERED/ACTIVE targets. Role/reporting-manager changes require ACTIVE. Other lifecycle states return409/3023 for this slice; pending invitation placement changes use existing revoke/re-invite workflows rather than rewriting accepted provenance.

- primaryRoleId changes the one primary Sales business position. Preserve all unrelated secondary assignments/scopes. Authorization resolves exactly one old primary Sales assignment using current position, explicit PLATFORM scope and source provenance; ambiguity returns409/3023 for explicit reconciliation. Never revoke every assignment or infer a new primary role arbitrarily.

- Authorization validates a trusted USER\_UPDATE operation purpose mapped only to USER.UPDATE, targetUserId required, one new Sales-role plan with PLATFORM scope, existing delegation and protected rules. It atomically replaces only the old primary assignment through its owning mutation port; no broad ASSIGNMENT.CREATE/REVOKE grant is added to Sales roles. Public Authorization APIs cannot accept the internal purpose.

- reportingManagerUserId never clears the required parent. Role/manager changes validate the simulated post-change hierarchy including existing direct reports, exclude self/descendants as candidate parents, and preserve actor scope. Reject incompatible children with409/3023; no implicit report reassignment during Edit.

- Existing personally owned banks/targets and historical credit stay with the person on role/manager change. Reporting visibility reflects the new committed hierarchy. Reparent closes old edge and opens the new edge at one UTC boundary; position/assignment/profile changes commit together.

- Immutable email/employee code/first activated\_at and credentials remain unchanged. New phone is canonical contact data, not a verified OTP/login identifier. Actual no-op with current If-Match changes no versions, action record or business event.

A primary Sales-role edit uses a new trusted internal operationPurpose USER\_UPDATE, fixed to USER.UPDATE, with targetUserId required and one supported Sales-role/PLATFORM plan. It reuses current delegation/protected policy,simulates final hierarchy and revalidates in the caller SQL UOW. Authorization replaces only the unambiguous old primary assignment; preserves unrelated grants and old validity-window bounds; never converts a temporary grant to permanent. USER\_UPDATE is not an assignment source type: use existing ADMIN\_ASSIGNMENT provenance with the owning approved action reference. No free permission string,public purpose override or broad ASSIGNMENT.CREATE/REVOKE grants are added to Sales roles.

No new contact/email/phone/status/joining-date column is added here. Identity keeps those source values; profile position and Department FK remain owning business data. No primary assignment is guessed when multiple rows match. Successful edits reference 3.6.3.6 User Management Actions [[3.6.3.6. User Management Actions]]; employeeCode remains immutable.

## Release 1 amendment: state —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. Not built.

- **Column.** `state_id UNIQUEIDENTIFIER NULL`, with no foreign key. It holds the UUID of one row of the Tenants State and Union Territory catalogue (`geographic_subdivisions`, 36 rows, codes `IN-XX`). `NULL` means All India.

- **Index.** `IX_user_business_profiles_state (state_id, user_id)`, for the List Users `stateId` filter.

- **ALL\_INDIA** is a synthetic selector, not a catalogue row and never stored; it maps to `state_id IS NULL`. Write bodies use `stateId: null`.

- **Writes** accept only an `ACTIVE` catalogue state. A stored state that later becomes `INACTIVE` is still shown with its `status`.

- **No authority.** State grants no authority, no visibility and no default filter.

- **Lifecycle.** Deactivation and reactivation never change `employee_code`, `state_id`, department or (unless the role changes on reactivation) `position_code`.

- All Release 1 schema changes ship in one append-only migration `<timestamp>_r1_user_lifecycle`; the baseline `20261017120000_baseline` is closed.
