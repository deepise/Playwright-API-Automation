---
pageId: "78839828"
title: "3.6.2.4. User Role Assignments"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-17T12:13:32.946Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/78839828/3.6.2.4.+User+Role+Assignments"
parentId: "78577665"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.2. RBAC & Authorization"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.2.4. User Role Assignments

|  |
| --- |

# Entity: `user_role_assignments`

# 1\. Entity Name

`user_role_assignments`

* * *

# 2\. Purpose

The `user_role_assignments` entity records which Authorization roles are assigned to a user.

It answers:

```text
WHO has WHICH role?
```

For example:

```
User U100
    ↓
BANK_HR_HEAD
```

or:

```
User U200
    ├── BANK_BOARD_DIRECTOR
    └── BANK_REGIONAL_MANAGER
```

The entity supports:

- Multiple roles per user

- The same role across different authorization scopes

- Pending assignments during invite/onboarding

- Active role assignments

- Temporary/time-bound role assignments

- Role revocation

- Assignment expiry

- System and custom roles

- Assignment provenance

- Authorization cache/version invalidation

- Auditable role administration

- Temporary acting-role assignments

- Temporary delegation during employee absence

- Time-bound branch / region responsibility

- Pending assignments awaiting future approval or other activation prerequisites

For example:

```
Bank Branch Manager goes on one-month leave
        ↓
Bank HR Head selects temporary replacement
        ↓
BANK_BRANCH_MANAGER assigned
        ↓
Scope = affected branch
        ↓
valid_from = leave start date
valid_until = leave end date
        ↓
Assignment becomes effective only during that period
```

The entity deliberately does **not** store:

```
Permissions

Tenant IDs

Region IDs

Branch IDs

Permission lists

Role definitions
```

Permissions are derived through:

```
user_role_assignments
        ↓
roles
        ↓
role_permissions
        ↓
permissions
```

Scope is represented separately through:

```
user_role_assignment_scopes
```

* * *

# 3\. Authorization Relationship

The core relationship is:

```
users
  │
  │ 1
  ▼
user_role_assignments
  │
  │ N
  ▼
roles
```

A user can have multiple role assignments.

A role can be assigned to multiple users.

Therefore:

```
users
  N
  ↕
  N
roles
```

through:

```
user_role_assignments
```

The broader model is:

```
User
  ↓
User Role Assignment
  ├── Role
  │     ↓
  │   Role Permissions
  │     ↓
  │   Permissions
  │
  └── User Role Assignment Scopes
        ↓
      Tenant / Region / Branch / Platform / Self
```

* * *

# 4\. Important Design Principle

A role assignment and its scope are separate concepts.

For example:

```
User U100
    ↓
BANK_REGIONAL_MANAGER
```

is the role assignment.

Where that assignment applies might be:

```
BANK_A / WEST
BANK_A / NORTH
```

Those scopes belong to:

```
user_role_assignment_scopes
```

not:

```
user_role_assignments
```

This separation is what allows one role assignment to apply to multiple scopes.

* * *

# 5\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `user_role_assignment_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the user-role assignment |
| `user_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No\* | No | — | User receiving the role |
| `role_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `roles.role_id` | No\* | No | — | Role assigned to the user |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `PENDING` | Current lifecycle status of the assignment |
| `valid_from` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | Optional UTC timestamp from which the assignment becomes eligible to take effect; supports scheduled and temporary/delegated assignments |
| `valid_until` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | Optional UTC timestamp after which the assignment is no longer effective; supports temporary assignments such as acting manager coverage |
| `assigned_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the assignment was created |
| `assigned_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who assigned the role; NULL for controlled system/bootstrap assignment |
| `activated_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the assignment became ACTIVE |
| `revoked_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the assignment was revoked |
| `revoked_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who revoked the assignment |
| `revoke_reason` | `VARCHAR` | 50 | No | No | — | No | Yes | `NULL` | Standardized reason explaining why the assignment was revoked |
| `source_type` | `VARCHAR` | 30 | No | No | — | No | No | — | Indicates the business process that originated the assignment, such as `INVITATION`, `ADMIN_ASSIGNMENT`, `TEMPORARY_DELEGATION` or `SYSTEM_BOOTSTRAP` |
| `source_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | — | No | Yes | `NULL` | Correlation identifier of the originating business process, where applicable |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC creation timestamp |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp of latest update |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency control |

`*` Uniqueness requires special consideration because a user may legitimately receive the same role in different scopes. Therefore, **do not create a simple unique constraint on** `(user_id, role_id)`.

Scope uniqueness is addressed together with `user_role_assignment_scopes`.

* * *

# 6\. Example Records

| assignment\_id | user\_id | role | status | valid\_from | valid\_until | source\_type |
| --- | --- | --- | --- | --- | --- | --- |
| `URA001` | `U100` | `BANK_HR_HEAD` | `ACTIVE` | NULL | NULL | `INVITATION` |
| `URA002` | `U200` | `BANK_BOARD_DIRECTOR` | `ACTIVE` | NULL | NULL | `ADMIN_ASSIGNMENT` |
| `URA003` | `U200` | `BANK_REGIONAL_MANAGER` | `ACTIVE` | NULL | NULL | `ADMIN_ASSIGNMENT` |
| `URA004` | `U300` | `BANK_BRANCH_MANAGER` | `ACTIVE` | NULL | NULL | `ADMIN_ASSIGNMENT` |
| `URA005` | `U400` | `BANK_AUDITOR` | `ACTIVE` | `2026-09-01` | `2026-12-31` | `ADMIN_ASSIGNMENT` |
| `URA006` | `U500` | `BANK_TECH_ADMIN` | `PENDING` | NULL | NULL | `INVITATION` |
| `URA007` | `U600` | `SALES_MANAGER` | `REVOKED` | NULL | NULL | `ADMIN_ASSIGNMENT` |
| `URA008` | `U800` | `BANK_BRANCH_MANAGER` | `ACTIVE` | `2026-10-01` | `2026-10-31` | `TEMPORARY_DELEGATION` |

The corresponding scopes might be:

```
URA001
    → BANK_A

URA002
    → BANK_A

URA003
    → BANK_A / WEST
    → BANK_A / NORTH

URA004
    → BANK_A / BRANCH_101
    → BANK_A / BRANCH_205

URA005
    → BANK_A
```

This demonstrates that one assignment may have multiple applicable scopes.

The user may simultaneously keep their normal role.

```
URA008
    ↓
User U800
    ↓
BANK_BRANCH_MANAGER
    ↓
Branch = BANK_A / MUMBAI_01
    ↓
Effective:
01 Oct → 31 Oct
```

Example:

```
U800

Existing:
BANK_REGIONAL_MANAGER
    → WEST REGION

Temporary:
BANK_BRANCH_MANAGER
    → MUMBAI_01
    → 01 Oct through 31 Oct
```

Both assignments can coexist.

* * *

# 7\. Recommended Status Values

Initial statuses:

```
PENDING
ACTIVE
REVOKED
EXPIRED
```

* * *

## `PENDING`

The role assignment has been created but is not yet effective.

A pending assignment may be waiting for:

```text
User activation

Future approval

Future effective date

Required administrative validation

Completion of another business workflow
```

Examples:

```
Invitation-based assignment
        ↓
Waiting for user activation
```

or:

```
Temporary Branch Manager assignment requested
        ↓
Waiting for Bank Director approval
```

A `PENDING` assignment must never grant effective permissions.

Once all required conditions have been satisfied, the assignment may transition to:

```
ACTIVE
```

subject to its validity window.

* * *

## `ACTIVE`

The role assignment is currently eligible for Authorization evaluation.

For effective access, additional conditions must still hold:

```
User eligible
+
Assignment ACTIVE
+
Role ACTIVE
+
Scope applicable
+
Role Permission ACTIVE
+
Permission ACTIVE
+
Policy satisfied
```

* * *

## `REVOKED`

The assignment was explicitly removed before its natural expiry.

Example:

```
BANK_BRANCH_MANAGER
        ↓
Administrator removes role
        ↓
status = REVOKED
```

A revoked assignment must never grant access.

* * *

## `EXPIRED`

A temporary assignment reached:

```
valid_until
```

and is no longer effective.

Example:

```
BANK_AUDITOR

valid_until =
2026-12-31 23:59:59 UTC
```

After expiry:

```
status = EXPIRED
```

The assignment remains available for historical/reference purposes.

* * *

# 8\. Why We Need `PENDING`

`PENDING` is especially important because of our invite-only onboarding architecture.

Example:

```
Sales Executive
        ↓
Invites Bank HR Head
        ↓
Authorization validates:
USER.INVITE
+
Assignable Role Rule
+
Requested Scope
        ↓
Authorization creates:
BANK_HR_HEAD assignment = PENDING
        ↓
Identity creates invitation
```

At this point:

```
User status = INVITED
Role assignment = PENDING
```

The user has no effective Authorization.

Later:

```
Invitation accepted
        ↓
Password established
        ↓
User = REGISTERED
        ↓
Activation MFA
        ↓
User = ACTIVE
        ↓
Authorization activates eligible assignment
        ↓
Role assignment = ACTIVE
```

This keeps invitation lifecycle and Authorization lifecycle separate.

* * *

# 9\. Invitation Correlation

Identity `user_invitations` no longer stores:

```
role_id
tenant_id
```

Authorization owns the intended role and scope.

For an invitation-originated assignment:

```
source_type = INVITATION
source_id   = <invitation correlation/reference>
```

Conceptually:

```
Identity
user_invitations
      │
      │ business correlation
      ▼
Authorization
user_role_assignments
      │
      ▼
user_role_assignment_scopes
```

One invitation may therefore result in:

```
One user
+
Multiple pending role assignments
+
Multiple scopes
```

without putting Authorization state back into Identity.

`source_id` is a correlation reference. It should not create tight cross-module persistence ownership.

* * *

# 10\. Source Type

Recommended initial source types:

```
INVITATION

ADMIN_ASSIGNMENT

TEMPORARY_DELEGATION

SYSTEM_BOOTSTRAP
```

### `INVITATION`

Assignment originated from invite/onboarding.

### `ADMIN_ASSIGNMENT`

An authorized administrator assigned the role to an existing user.

### `TEMPORARY_DELEGATION`

Assignment was created to provide temporary responsibility for another role/scope.

Examples:

```text
Acting Branch Manager during leave

Temporary Regional Manager coverage

Temporary support responsibility
```

The associated:

```
source_id
```

may later reference a delegation, leave, approval, or workflow record through a logical business correlation.

Authorization should not directly depend on the persistence model of those modules.

### `SYSTEM_BOOTSTRAP`

Controlled platform bootstrap created the assignment.

Example:

```
Seeded Super Admin
        ↓
SUPER_ADMIN assignment
        ↓
SYSTEM_BOOTSTRAP
```

Additional source types should be introduced only when a concrete workflow requires them.

* * *

# 11\. Multiple Roles Per User

This is explicitly supported.

Example:

```
User U100
 │
 ├── BANK_BOARD_DIRECTOR
 │
 └── BANK_REGIONAL_MANAGER
```

Rows:

```
URA100
user_id = U100
role = BANK_BOARD_DIRECTOR

URA101
user_id = U100
role = BANK_REGIONAL_MANAGER
```

The effective permissions are derived from all applicable active assignments.

* * *

# 12\. Same Role Across Multiple Scopes

A user may manage multiple branches.

For example:

```
User U200
        ↓
BANK_BRANCH_MANAGER
        ↓
BRANCH_101
BRANCH_205
BRANCH_310
```

We do **not** need three copies of the same role assignment merely because there are three branches.

Recommended model:

```
user_role_assignments

URA200
U200 → BANK_BRANCH_MANAGER
```

Then:

```
user_role_assignment_scopes

URA200 → BRANCH_101
URA200 → BRANCH_205
URA200 → BRANCH_310
```

This is one of the main reasons scope is a separate entity.

* * *

# 13\. Multiple Regions

The same model supports:

```
User U300
        ↓
BANK_REGIONAL_MANAGER
        ↓
WEST
NORTH
```

One role assignment:

```
U300 → BANK_REGIONAL_MANAGER
```

Multiple scope rows:

```
WEST

NORTH
```

No schema change is required.

* * *

# 14\. Roles Across Multiple Tenants

The design also supports a user holding roles across multiple tenants.

Example:

```
User U400
 │
 ├── BANK_BOARD_DIRECTOR
 │      └── BANK_A
 │
 └── BANK_AUDITOR
        └── BANK_B
```

Or even the same role:

```
User U400
    ↓
BANK_AUDITOR
    ↓
BANK_A
BANK_B
```

The applicable tenant context is represented by assignment scopes rather than by:

```
users.tenant_id
```

or:

```
roles.tenant_id
```

* * *

# 15\. Why Tenant Is Not Stored Here

Do not add:

```
tenant_id
region_id
branch_id
```

directly to `user_role_assignments`.

Doing so would make a single assignment represent only one structural scope.

For example, this requirement:

```
User U500
    → BANK_REGIONAL_MANAGER
    → WEST
    → NORTH
    → SOUTH
```

would require duplicate role assignments.

Instead:

```
One role assignment
        ↓
Many scope rows
```

is more flexible.

* * *

# 16\. `valid_from`

`valid_from` supports future-dated assignments.

Example:

```
BANK_AUDITOR

valid_from:
2026-10-01 00:00 UTC
```

Even if administrative setup occurs on:

```
2026-09-20
```

the assignment should not become effective before:

```
2026-10-01
```

Example:

```
Temporary Branch Manager coverage begins:
2026-10-01 00:00 UTC
```

Assignment may be created earlier, but it must not grant access before valid\_from.

Authorization must enforce the effective time synchronously.

A background job must not be the security boundary.

* * *

# 17\. `valid_until`

`valid_until` supports temporary assignments.

Example:

```
External auditor access

valid_from:
2026-10-01

valid_until:
2026-12-31
```

Authorization evaluation must check:

```
current UTC < valid_until
```

where applicable.

Example:

```
Temporary Branch Manager coverage ends:
2026-10-31 23:59 UTC
```

At or after the expiry boundary, the assignment must immediately stop granting access.

Once the time has passed:

```
Assignment is ineffective immediately
```

even if the database row has not yet been normalized to:

```
EXPIRED
```

A background job may later update the stored status.

* * *

# 18\. Permanent Assignments

For assignments without scheduled boundaries:

```
valid_from = NULL
valid_until = NULL
```

Example:

```
BANK_HR_HEAD
```

assigned as part of normal employment/onboarding.

The assignment remains effective until:

```
Revoked
Role deactivated
User becomes ineligible
Applicable scope becomes invalid
```

* * *

# 19\. Temporary / Acting Role Assignment

The platform supports temporary role assignments for business-continuity scenarios.

Example:

```text
Existing Branch Manager
        ↓
One-month leave
        ↓
Bank HR Head selects acting manager
        ↓
Temporary BANK_BRANCH_MANAGER assignment
        ↓
Scope = affected branch
        ↓
valid_from = leave start
valid_until = leave end
```

The temporary assignee may already have another role.

For example:

```
User U900

Existing Role:
BANK_REGIONAL_MANAGER
    → WEST

Temporary Role:
BANK_BRANCH_MANAGER
    → PUNE_BRANCH
    → 01 Oct - 31 Oct
```

The existing role must not be removed merely because the user receives a temporary additional responsibility.

Authorization evaluates all applicable active assignments independently.

When the temporary assignment reaches `valid_until`, it must immediately stop contributing permissions even if an asynchronous expiry job has not yet updated:

```
status = EXPIRED
```

The validity window is therefore part of runtime Authorization evaluation.

* * *

# 20\. Temporary Assignment vs Existing Assignment

Creating an acting-manager assignment does not automatically revoke or modify the original manager's role assignment.

For example:

```text
Original Branch Manager
    → BANK_BRANCH_MANAGER
    → Branch A

Temporary Acting Manager
    → BANK_BRANCH_MANAGER
    → Branch A
    → Valid for one month
```

Both assignments may technically exist at the same time.

Whether the original manager should remain operationally authorized during leave is a separate business policy.

Possible future policies include:

```
Original assignment remains ACTIVE

Original assignment temporarily suspended

Original assignment retained but excluded through leave/delegation policy
```

The Authorization schema should not assume one of these policies until the business requirement is finalized.

* * *

# 21\. Effective Assignment Evaluation

An assignment should be considered potentially effective only when:

```
status = ACTIVE
```

and:

```
valid_from IS NULL
OR
valid_from <= current UTC
```

and:

```
valid_until IS NULL
OR
current UTC < valid_until
```

Conceptually:

```
Assignment ACTIVE?
        ↓
Within validity window?
        ↓
Role ACTIVE?
        ↓
Applicable scope exists?
        ↓
Permission available?
        ↓
Additional policy satisfied?
        ↓
Potential ALLOW
```

* * *

# 22\. Assignment Activation Flow

For an administrative assignment to an already active user:

```
Authorized administrator
        ↓
Select user
        ↓
Select role
        ↓
Select requested scope(s)
        ↓
Authorization validates:
    actor permission
    assignable-role rule
    actor scope
    target role status
        ↓
Create assignment
        ↓
Create scope(s)
        ↓
Are activation prerequisites satisfied?
        │
        ├── No
        │     ↓
        │   status = PENDING
        │
        └── Yes
              ↓
          status = ACTIVE
        ↓
Invalidate affected authorization cache
        ↓
Audit
```

For invitation-based assignments, activation waits for the required Identity lifecycle event.

Possible prerequisites:

```
User activation

Required approval

valid_from reached

Required business validation
```

* * *

# 23\. Approval Workflow Integration

Some role assignments may eventually require approval before becoming effective.

Example:

```text
Bank HR Head
        ↓
Requests temporary BANK_BRANCH_MANAGER assignment
        ↓
Assignment created as PENDING
        ↓
Approval Module creates approval request
        ↓
Bank Director reviews
        │
        ├── Approved
        │      ↓
        │  Assignment may become ACTIVE
        │
        └── Rejected
               ↓
           Assignment remains non-effective
           and is closed/revoked according
           to the approved workflow
```

Authorization does not own the approval workflow.

The responsibilities are:

```
Authorization
    → owns requested role assignment
    → keeps assignment PENDING
    → activates only after required conditions are satisfied

Approval Module
    → owns approval request
    → approver eligibility
    → approval/rejection lifecycle
    → maker-checker rules
```

Therefore no approval-specific columns are required in `user_role_assignments` at this stage.

The existing:

```
source_type
source_id
status
```

provide sufficient integration points until the Approval module is designed.

* * *

# 24\. Assignment Revocation Flow

Conceptually:

```
Administrator requests role removal
        ↓
Authorize actor
        ↓
Validate assignment
        ↓
Validate revocation policy
        ↓
status = REVOKED
        ↓
revoked_at = current UTC
        ↓
revoked_by = actor
        ↓
revoke_reason = standardized reason
        ↓
Invalidate affected user's Authorization state/cache
        ↓
Write audit event
```

The user's Identity session normally remains active.

* * *

# 25\. Recommended Revoke Reasons

Potential reasons include:

```
ADMIN_REMOVED

ROLE_CHANGED

SCOPE_CHANGED

USER_TRANSFERRED

EMPLOYMENT_CHANGED

SECURITY_POLICY

SUPERSEDED
```

These should eventually be defined under Authorization module constants.

Do not hard-code free-text values across services.

We can finalize the exact list when we create the Authorization constants documentation.

* * *

# 26\. Why Revoked Assignments Are Retained

Do not normally:

```sql
DELETE FROM user_role_assignments
WHERE user_role_assignment_id = @AssignmentId;
```

Instead:

```
ACTIVE
    ↓
REVOKED
```

This preserves operational traceability:

```
Who had the role?

Which role?

When was it assigned?

Who assigned it?

When was it revoked?

Who revoked it?

Why was it revoked?
```

The immutable security history remains in Cosmos audit.

* * *

# 27\. Reassignment After Revocation

Unlike `role_permissions`, we should **not blindly assume** `(user_id, role_id)` **represents one permanent reusable row**.

Why?

Because a user's role assignment is a business/security event that may occur repeatedly with different:

```
Scopes
Validity periods
Assignment reasons
Sources
Inviters/administrators
```

Example:

```
2026
U100 → BANK_AUDITOR → BANK_A

revoked

2027
U100 → BANK_AUDITOR → BANK_B
```

These are meaningfully different assignments.

Therefore a new assignment row may be appropriate after a prior assignment has been revoked or expired.

This also means:

> Do not add `UNIQUE(user_id, role_id)`.

Active-duplicate prevention should be handled using the complete assignment/scope model and application validation.

* * *

# 28\. Assignment Scope Must Exist

For scoped roles, an ACTIVE assignment should have at least one valid scope.

For example:

```
BANK_BRANCH_MANAGER
```

without any branch/tenant context would be ambiguous.

Therefore activation should validate:

```
Does this assignment have the required scope?
```

before becoming effective.

The exact scope rules will be defined in:

```
user_role_assignment_scopes
```

* * *

# 29\. Platform-Level Assignment

Not every assignment requires tenant/region/branch ownership.

Example:

```
SUPER_ADMIN
```

may receive:

```
PLATFORM
```

scope.

Similarly, an internal role may eventually receive:

```
ASSIGNED_TENANTS
```

or another restricted scope.

Therefore the assignment entity itself remains scope-agnostic.

* * *

# 30\. Custom Roles

Custom roles work exactly like system roles.

Example:

```
BANK_FINANCE_REVIEWER
```

can be assigned:

```
User U700
        ↓
BANK_FINANCE_REVIEWER
```

and scoped:

```
BANK_A
```

No separate custom-role assignment entity is required.

* * *

# 31\. Role Assignment Rules

Having permission to assign users is not sufficient to assign every role.

For example:

```
BANK_HR_HEAD
    ↓
USER.INVITE
```

does not imply:

```
BANK_HR_HEAD
    ↓
Can assign SUPER_ADMIN
```

Before creating `user_role_assignments`, Authorization must validate:

```
Actor has required permission?
        ↓
Actor may assign target role?
        ↓
Requested scope is within actor's authority?
        ↓
ALLOW / DENY
```

The second rule is handled by:

```
role_assignment_rules
```

* * *

# 32\. No Permission Snapshot

Do not store:

```
permissions_json
effective_permissions
permission_ids
```

in `user_role_assignments`.

Permissions remain dynamically resolved through:

```
assignment
    ↓
role
    ↓
role_permissions
    ↓
permissions
```

This is critical because when Super Admin changes a role's permissions, the change must apply to existing assignments immediately.

* * *

# 33\. Immediate Permission Changes

Suppose:

```
User U100
    ↓
BANK_HR_HEAD
```

and:

```
BANK_HR_HEAD
    → USER.DELETE
```

Super Admin revokes `USER.DELETE`.

We do **not** modify:

```
user_role_assignments
```

Instead:

```
role_permissions
    → USER.DELETE REVOKED

roles.permission_version++
        ↓
Authorization cache invalidated
        ↓
U100 loses USER.DELETE
```

This is why permissions must not be copied into assignments.

* * *

# 34\. Authorization Cache / Version Impact

A role assignment change affects the effective Authorization of a user.

Therefore:

```
Assignment created
Assignment activated
Assignment revoked
Assignment expired
Assignment scope changed
```

must cause the affected user's effective Authorization cache/state to be invalidated or versioned according to the Authorization caching strategy.

This is separate from:

```
roles.permission_version
```

which handles permission-set changes affecting everyone assigned that role.

The exact user-level Authorization version mechanism belongs to the Authorization version/cache design we already locked and will document separately.

* * *

# 35\. Identity Session Independence

Role assignment changes normally should not revoke:

```
Identity session

Access token

Refresh token
```

Example:

```
BANK_HR_HEAD role revoked
        ↓
Authorization state invalidated
        ↓
User remains authenticated
        ↓
Next protected request
        ↓
Role no longer contributes permissions
```

Authentication and Authorization remain separate.

Explicit security policy may still request Identity session revocation for exceptional cases.

* * *

# 36\. User Status Interaction

An active role assignment does not override Identity user eligibility.

For example:

```
user.status = SUSPENDED

role assignment = ACTIVE
```

must not result in usable access.

Identity determines whether the authenticated user/session is valid.

Authorization then determines what the authenticated principal may do.

An Authorization assignment must never reactivate an Identity user.

* * *

# 37\. Role Status Interaction

Similarly:

```
assignment = ACTIVE
role = INACTIVE
```

must not grant permissions.

Effective Authorization requires an eligible role.

This allows a role to be centrally disabled without modifying every assignment individually.

* * *

# 38\. Assignment Source vs Audit

Fields such as:

```
source_type
source_id
assigned_by
assigned_at
```

provide useful operational provenance.

They do not replace immutable audit events.

For example:

```
source_type = INVITATION
```

tells us how the assignment originated.

Audit tells us the full event sequence surrounding:

```
request
validation
creation
activation
scope changes
revocation
failures
```

* * *

# 39\. Recommended Constraints

## Status

Conceptually:

```
CHECK (
    status IN (
        'PENDING',
        'ACTIVE',
        'REVOKED',
        'EXPIRED'
    )
);
```

* * *

## Validity Window

```
CHECK (
    valid_until IS NULL
    OR valid_from IS NULL
    OR valid_until > valid_from
);
```

* * *

## Revocation Consistency

Conceptually:

```
CHECK (
    status <> 'REVOKED'
    OR revoked_at IS NOT NULL
);
```

* * *

## Expired Assignment

Application logic should ensure that:

```
status = EXPIRED
```

is consistent with the validity period.

However, runtime Authorization must never depend exclusively on a background job having changed the stored status.

* * *

# 40\. Recommended Indexes

## User Assignment Lookup

```
CREATE INDEX IX_user_role_assignments_user_status
ON user_role_assignments(
    user_id,
    status
);
```

This is a core runtime Authorization query.

* * *

## Role Assignment Lookup

```
CREATE INDEX IX_user_role_assignments_role_status
ON user_role_assignments(
    role_id,
    status
);
```

Useful for:

```
Which active users have BANK_HR_HEAD?
```

and role-impact analysis.

* * *

## Expiry Processing

```
CREATE INDEX IX_user_role_assignments_status_valid_until
ON user_role_assignments(
    status,
    valid_until
)
WHERE valid_until IS NOT NULL;
```

Useful for expiry normalization jobs.

* * *

## Source Correlation

Potentially:

```
CREATE INDEX IX_user_role_assignments_source
ON user_role_assignments(
    source_type,
    source_id
)
WHERE source_id IS NOT NULL;
```

Useful for:

```
Find all pending assignments created for an invitation/workflow
```

* * *

# 41\. Audit Requirements

Recommended Authorization audit events include:

```
AUTHORIZATION.ROLE_ASSIGNED

AUTHORIZATION.ROLE_ASSIGNMENT_ACTIVATED

AUTHORIZATION.ROLE_UNASSIGNED

AUTHORIZATION.ROLE_ASSIGNMENT_EXPIRED

AUTHORIZATION.ROLE_ASSIGNMENT_FAILED

AUTHORIZATION.ROLE_ASSIGNMENT_SCOPE_CHANGED
```

Audit context should include where applicable:

```
user_role_assignment_id

target_user_id

role_id

role_code

assignment_status

scope information

valid_from

valid_until

source_type

source_id

actor_user_id

session_id

device_id

previous state

new state

revoke_reason

timestamp

IP address

correlation_id

result

failure reason
```

Never rely only on the mutable SQL row for compliance history.

* * *

# 42\. Security Classification

| Property | Classification |
| --- | --- |
| `user_role_assignment_id` | Internal / Authorization |
| `user_id` | Confidential / Authorization |
| `role_id` | Confidential / Authorization |
| `status` | Confidential / Authorization |
| `valid_from` | Internal / Authorization |
| `valid_until` | Internal / Authorization |
| `assigned_at` | Internal / Audit |
| `assigned_by` | Internal / Audit |
| `activated_at` | Internal / Audit |
| `revoked_at` | Internal / Audit |
| `revoked_by` | Internal / Audit |
| `revoke_reason` | Confidential / Security |
| `source_type` | Internal / Authorization |
| `source_id` | Internal / Correlation |
| `created_at` | Internal / Audit |
| `updated_at` | Internal / Audit |
| `row_version` | Internal |

Unauthorized modification of this table can directly change user privileges.

Database write access must therefore be highly restricted.

* * *

# 43\. Developer Guidelines

### 43.1 Never store role IDs in `users`

Use:

```
user_role_assignments
```

A user may have multiple roles.

* * *

### 43.2 Never assume one role per user

This is invalid:

```
user.roleId
```

Authorization must support:

```
0..N role assignments
```

* * *

### 43.3 Never add tenant/region/branch columns here

Use:

```
user_role_assignment_scopes
```

* * *

### 43.4 Do not add `UNIQUE(user_id, role_id)`

A user may legitimately receive the same role through different assignment lifecycles and scopes.

Duplicate-active-assignment prevention requires application validation against the complete assignment/scope model.

* * *

### 43.5 Pending assignments grant nothing

Never include:

```
PENDING
```

assignments in effective Authorization.

* * *

### 43.6 Revoked assignments grant nothing

`REVOKED` assignments must be excluded immediately.

* * *

### 43.7 Expired assignments grant nothing

Authorization must evaluate `valid_until` synchronously.

Do not wait for the expiry job.

* * *

### 43.8 Future assignments grant nothing before `valid_from`

Authorization must evaluate the validity window on every relevant cache resolution/evaluation.

* * *

### 43.9 Validate target role before assignment

The role must be eligible for assignment according to Authorization policy.

* * *

### 43.10 Validate assignable-role policy

Do not allow:

```
USER.INVITE
```

or another generic administration permission to imply the ability to assign arbitrary roles.

* * *

### 43.11 Validate requested scope

The requested scope must fall within the actor's allowed authority.

* * *

### 43.12 Never snapshot permissions into the assignment

Always resolve through the current role-permission configuration.

* * *

### 43.13 Invalidate Authorization state after effective changes

Assignment creation, activation, revocation, expiry and scope changes must affect cached Authorization deterministically.

* * *

### 43.14 Do not automatically revoke Identity sessions

Role changes normally affect Authorization only.

* * *

### 43.15 Use optimistic concurrency

Mutation operations should respect:

```
row_version
```

* * *

### 43.16 Store timestamps in UTC

Use:

```
SYSUTCDATETIME()
```

for database-generated timestamps.

* * *

### 43.17 Retain revoked/expired assignments

Do not physically delete normal historical assignments.

* * *

### 43.18 Audit all assignment mutations

Role assignment is security-sensitive and must be auditable.

* * *

### 43.19 Do not directly query Identity internals

Authorization may reference the global user identifier required by its contract, but it must not reach into Identity repositories to derive authentication state.

Module interaction should occur through explicit contracts/ports.

* * *

### 43.20 Do not create a special role for every temporary assignment

Avoid:

```text
TEMP_BRANCH_MANAGER_OCTOBER_2026
```

or:

```
ACTING_PUNE_BRANCH_MANAGER
```

Use the existing:

```
BANK_BRANCH_MANAGER
```

role with:

```
user_role_assignment
+
scope
+
valid_from
+
valid_until
```

Temporary responsibility is assignment state, not a new role definition.

* * *

### 43.21 Do not use \`INVITED\` for approval-pending assignments

`INVITED` belongs to the Identity user lifecycle.

Authorization should use:

```text
PENDING
```

for a role assignment that has been created but is not yet effective.

For example:

```
Identity user = ACTIVE

Temporary role request = PENDING

Approval granted

Role assignment = ACTIVE
```

The user does not become `INVITED` merely because a new role requires approval.

* * *

# 44\. Entity Relationships

```
users
  │
  │ 1
  ▼
user_role_assignments
  │
  ├───────────────→ roles
  │                    │
  │                    ▼
  │              role_permissions
  │                    │
  │                    ▼
  │                permissions
  │
  ▼
user_role_assignment_scopes
```

The responsibilities remain:

```
user_role_assignments
    → WHO has WHICH role?

user_role_assignment_scopes
    → WHERE does that assignment apply?
```

* * *

# 45\. Example — Multiple Roles

```
User:
U100

Assignments:

URA100
    → BANK_BOARD_DIRECTOR
    → ACTIVE

URA101
    → BANK_REGIONAL_MANAGER
    → ACTIVE
```

Scopes:

```
URA100
    → BANK_A

URA101
    → BANK_A / WEST
    → BANK_A / NORTH
```

This supports one user having different responsibilities at different organizational levels.

* * *

# 46\. Example — Multiple Branches

```
User:
U200

Assignment:
BANK_BRANCH_MANAGER
```

One assignment:

```
URA200
```

Scopes:

```
URA200 → BANK_A / BRANCH_101

URA200 → BANK_A / BRANCH_205

URA200 → BANK_A / BRANCH_310
```

The user can therefore manage multiple branches without duplicating the role definition.

* * *

# 47\. Example — Multiple Tenants

```
User:
U300

Role:
BANK_AUDITOR
```

Assignment:

```
URA300
```

Scopes:

```
BANK_A

BANK_B

BANK_C
```

The same user can therefore operate under the same role across multiple tenants if explicitly authorized.

* * *

# 48\. Example — Invitation-Based Assignment

```
Bank HR Head invitation initiated
        ↓
Authorization validates actor
        ↓
Create assignment:

user_id = U500
role = BANK_HR_HEAD
status = PENDING
source_type = INVITATION
        ↓
Create requested tenant scope
        ↓
Identity invitation lifecycle
        ↓
Password established
        ↓
Activation MFA successful
        ↓
Identity user ACTIVE
        ↓
Authorization activates assignment
        ↓
status = ACTIVE
```

Until activation:

```
PENDING assignment
    → grants no permissions
```

* * *

# 49\. Example — Temporary Assignment

**Temporary Auditor**

```
User:
U600

Role:
BANK_AUDITOR

Scope:
BANK_A

valid_from:
2026-10-01 00:00 UTC

valid_until:
2026-12-31 23:59 UTC
```

Before `valid_from`:

```
DENY
```

During the valid period:

```
Permission + scope evaluation applies
```

After `valid_until`:

```
DENY immediately
```

even if an expiry normalization job has not yet changed the stored status to `EXPIRED`.

**Temporary Acting Branch Manager**

```
User:
U800

Existing Role:
BANK_REGIONAL_MANAGER

Temporary Assignment:
BANK_BRANCH_MANAGER

Scope:
BANK_A / MUMBAI_BRANCH

valid_from:
2026-10-01

valid_until:
2026-10-31
```

This makes it obvious that temporary assignment works for any role.

* * *

# 50\. Example — Role Revocation

Current:

```
U700
    → BANK_BRANCH_MANAGER
    → ACTIVE
```

Administrator removes the assignment:

```
status = REVOKED

revoked_at = current UTC

revoked_by = administrator

revoke_reason = USER_TRANSFERRED
```

Then:

```
Invalidate U700 Authorization state
        ↓
User remains authenticated
        ↓
Next protected request
        ↓
BANK_BRANCH_MANAGER no longer contributes permissions
```

* * *

# 51\. Entity Summary

```
Entity:
user_role_assignments

Module:
Authorization

Data Store:
SQL

Purpose:
Assigns Authorization roles to users

Primary Key:
user_role_assignment_id

User Foreign Key:
user_id

Role Foreign Key:
role_id

Supports Multiple Roles per User:
Yes

Supports Multiple Users per Role:
Yes

Supports Same Role Across Multiple Scopes:
Yes

Supports Multiple Tenants:
Yes

Supports Multiple Regions:
Yes

Supports Multiple Branches:
Yes

Supports Pending Invitation Assignments:
Yes

Supports Temporary Assignments:
Yes

Supports Future-Dated Assignments:
Yes

Supports Revocation:
Yes

Supports Expiry:
Yes

Supports System Roles:
Yes

Supports Custom Roles:
Yes

Supports Acting / Delegated Roles:
Yes

Supports Temporary Branch Manager:
Yes

Supports Temporary Regional Responsibility:
Yes

Supports Existing User Receiving Temporary Additional Role:
Yes

Supports Approval-Pending Assignment:
Yes — through PENDING lifecycle

Approval Workflow Owned Here:
No

Temporary Assignment Identification:
Through validity window + source_type

Requires Separate Temporary Role:
No

Stores Permissions:
No

Stores Scope:
No — scopes stored separately

Stores Tenant ID:
No

Stores Region ID:
No

Stores Branch ID:
No

Current Statuses:
PENDING, ACTIVE, REVOKED, EXPIRED

Physical Delete:
Normally No

Authorization Cache Impact:
Yes

Identity Session Revocation:
Normally No

Audit Required:
Yes

Optimistic Concurrency:
Yes
```

* * *

# 52\. Final Principle

The `user_role_assignments` entity should answer exactly:

```
WHO has WHICH role?
```

It should not answer:

```
WHAT can that role do?
```

That belongs to:

```
role_permissions
```

It should not answer:

```
WHERE can that user exercise the role?
```

That belongs to:

```
user_role_assignment_scopes
```

The complete model becomes:

```
User
  ↓
User Role Assignment
  ↓
Role
  ↓
Role Permissions
  ↓
Permissions

+

User Role Assignment
  ↓
Assignment Scopes
```

This separation allows our Authorization design to support:

```
Multiple roles per user

Multiple branches per role

Multiple regions per role

Roles across multiple tenants

System roles

Custom roles

Pending invitation assignments

Temporary assignments

Immediate role revocation

Immediate permission changes

Scope-aware authorization
```

without putting Authorization state into the Identity `users` entity.

## Invitation cancellation reconciliation

Approved on 2026-10-15
