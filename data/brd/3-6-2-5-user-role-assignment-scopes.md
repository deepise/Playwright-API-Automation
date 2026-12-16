---
pageId: "78774291"
title: "3.6.2.5. User Role Assignment Scopes"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-09-20T01:16:13.741Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/78774291/3.6.2.5.+User+Role+Assignment+Scopes"
parentId: "78577665"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.2. RBAC & Authorization"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.2.5. User Role Assignment Scopes

|  |
| --- |

# Entity: `user_role_assignment_scopes`

# 1\. Entity Name

`user_role_assignment_scopes`

* * *

# 2\. Purpose

The `user_role_assignment_scopes` entity defines the organizational/resource boundary within which a specific user-role assignment is effective.

It answers:

```text
WHERE does this role assignment apply?
```

For example:

```
User U100
    ↓
BANK_HR_HEAD
    ↓
BANK_A
```

or:

```
User U200
    ↓
BANK_REGIONAL_MANAGER
    ↓
BANK_A / WEST
    ↓
BANK_A / NORTH
```

or:

```
User U300
    ↓
BANK_BRANCH_MANAGER
    ↓
BANK_A / MUMBAI_BRANCH
    ↓
BANK_A / PUNE_BRANCH
```

The entity supports:

- Platform-wide scope

- Tenant-specific scope

- Region-specific scope

- Branch-specific scope

- Self-only scope

- Multiple scopes per role assignment

- Roles spanning multiple tenants

- Roles spanning multiple regions

- Roles spanning multiple branches

- Temporary assignments using the parent assignment validity window

- Scope revocation

- Scope-specific authorization evaluation

- Future scope expansion

The relationship is:

```
user_role_assignments
        │
        │ 1
        ▼
user_role_assignment_scopes
        0..N
```

A role assignment may have one or more scopes depending on the role and business requirement.

* * *

# 3\. Important Design Principle

Authorization separates:

```
Permission
    → WHAT may the user do?
```

from:

```
Scope
    → WHERE may the user do it?
```

Example:

```
Role:
BANK_HR_HEAD

Permission:
USER.INVITE

Scope:
BANK_A
```

This means:

```
Invite user into BANK_A
    → potentially allowed

Invite user into BANK_B
    → denied by scope
```

The permission itself does not contain tenant, region, or branch information.

The scope is attached to the user's role assignment.

* * *

# 4\. Scope Model

The relationship is:

```
User
  ↓
User Role Assignment
  ↓
Role
  ↓
Permissions

+

User Role Assignment
  ↓
One or More Scopes
```

Example:

```
U100
    ↓
BANK_REGIONAL_MANAGER
    ├── BANK_A / WEST
    └── BANK_A / NORTH
```

There is:

```
One role assignment
```

and:

```
Two scope rows
```

This avoids duplicate role assignments merely because the role applies to more than one organizational area.

* * *

# 5\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `assignment_scope_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the assignment scope |
| `user_role_assignment_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_role_assignments.user_role_assignment_id` | No\* | No | — | Role assignment to which this scope belongs |
| `scope_type` | `VARCHAR` | 30 | No | No | — | No\* | No | — | Type of authorization boundary such as `PLATFORM`, `TENANT`, `REGION`, `BRANCH`, or `SELF` |
| `tenant_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `tenants.tenant_id` | No\* | Yes | `NULL` | Tenant within which the assignment applies |
| `region_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `regions.region_id` | No\* | Yes | `NULL` | Region within which the assignment applies |
| `branch_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `branches.branch_id` | No\* | Yes | `NULL` | Branch within which the assignment applies |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `ACTIVE` | Current lifecycle state of this scope |
| `assigned_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when this scope was attached to the assignment |
| `assigned_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who assigned this scope; NULL for controlled system/bootstrap assignment |
| `revoked_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when this scope was revoked |
| `revoked_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who revoked this scope |
| `revoke_reason` | `VARCHAR` | 50 | No | No | — | No | Yes | `NULL` | Standardized reason why this scope was revoked |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the scope record was created |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp of latest update |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency control |

`*` Scope uniqueness depends on `scope_type` and applicable scope identifiers and is described later in this document.

* * *

# 6\. Example Records

| assignment\_scope\_id | assignment\_id | scope\_type | tenant\_id | region\_id | branch\_id | status |
| --- | --- | --- | --- | --- | --- | --- |
| `AS001` | `URA001` | `PLATFORM` | NULL | NULL | NULL | `ACTIVE` |
| `AS002` | `URA002` | `TENANT` | `BANK_A` | NULL | NULL | `ACTIVE` |
| `AS003` | `URA003` | `REGION` | `BANK_A` | `WEST` | NULL | `ACTIVE` |
| `AS004` | `URA003` | `REGION` | `BANK_A` | `NORTH` | NULL | `ACTIVE` |
| `AS005` | `URA004` | `BRANCH` | `BANK_A` | `WEST` | `MUMBAI_01` | `ACTIVE` |
| `AS006` | `URA004` | `BRANCH` | `BANK_A` | `WEST` | `PUNE_01` | `ACTIVE` |
| `AS007` | `URA005` | `TENANT` | `BANK_B` | NULL | NULL | `REVOKED` |
| `AS008` | `URA006` | `SELF` | NULL | NULL | NULL | `ACTIVE` |

* * *

# 7\. Recommended Scope Type Values

Initial values:

```
PLATFORM
TENANT
REGION
BRANCH
SELF
```

* * *

## `PLATFORM`

The assignment applies across the platform, subject to its permissions and other policy constraints.

Example:

```
SUPER_ADMIN
    → PLATFORM
```

Potential internal roles may also receive platform scope where explicitly intended.

For `PLATFORM`:

```
tenant_id = NULL
region_id = NULL
branch_id = NULL
```

* * *

## `TENANT`

The assignment applies to a specific tenant/bank.

Example:

```
BANK_HR_HEAD
    → BANK_A
```

or:

```
BANK_AUDITOR
    → BANK_A
```

For `TENANT`:

```
tenant_id != NULL
region_id = NULL
branch_id = NULL
```

* * *

## `REGION`

The assignment applies to a specific region inside a tenant.

Example:

```
BANK_REGIONAL_MANAGER
    → BANK_A / WEST
```

For `REGION`:

```
tenant_id != NULL
region_id != NULL
branch_id = NULL
```

* * *

## `BRANCH`

The assignment applies to a specific branch.

Example:

```
BANK_BRANCH_MANAGER
    → BANK_A / WEST / MUMBAI_01
```

For `BRANCH`:

```
tenant_id != NULL
region_id != NULL
branch_id != NULL
```

* * *

## `SELF`

The assignment applies only to resources representing the actor themselves.

Example future use:

```
User
    → PROFILE.UPDATE
    → SELF
```

For `SELF`:

```
tenant_id = NULL
region_id = NULL
branch_id = NULL
```

`SELF` must be evaluated against the authenticated principal's identity.

It must not be interpreted as platform-wide access.

* * *

# 8\. Why We Store Tenant Alongside Region / Branch

A region or branch is expected to belong to a tenant.

For example:

```
BANK_A
  ↓
WEST
  ↓
MUMBAI_BRANCH
```

A branch scope could theoretically be represented using only:

```
branch_id
```

if the branch entity can resolve its complete hierarchy.

However, storing the hierarchy explicitly gives us:

```
Clear scope semantics

Simpler authorization queries

Easier validation

Stronger tenant-boundary checks

Better operational diagnostics
```

Therefore:

```
BRANCH scope
    → tenant_id + region_id + branch_id
```

and:

```
REGION scope
    → tenant_id + region_id
```

are preferred.

The application must still validate that the hierarchy is internally consistent.

* * *

# 9\. Multiple Scopes Per Assignment

A single assignment can have multiple scope rows.

Example:

```
User U100
    ↓
SALES_MANAGER
```

One assignment:

```
URA100
```

Scopes:

```
BANK_A

BANK_B

BANK_C
```

Conceptually:

```
URA100
  ├── TENANT BANK_A
  ├── TENANT BANK_B
  └── TENANT BANK_C
```

This allows internal users to manage multiple tenants without creating duplicate role assignments.

* * *

# 10\. Multiple Regions

Example:

```
User U200
    ↓
BANK_REGIONAL_MANAGER
```

One assignment:

```
URA200
```

Scopes:

```
BANK_A / WEST

BANK_A / NORTH
```

The user can therefore operate as Regional Manager in two explicitly authorized regions.

No additional role definition is required.

* * *

# 11\. Multiple Branches

Example:

```
User U300
    ↓
BANK_BRANCH_MANAGER
```

Scopes:

```
BANK_A / WEST / MUMBAI_01

BANK_A / WEST / PUNE_01
```

This supports a manager responsible for more than one branch.

It also supports acting-manager scenarios.

Example:

```
Existing Role:
BANK_REGIONAL_MANAGER
    → WEST

Temporary Role:
BANK_BRANCH_MANAGER
    → MUMBAI_01
```

The temporary role validity remains on `user_role_assignments`.

The branch scope remains in this entity.

* * *

# 12\. Roles Across Multiple Tenants

A user may hold roles across multiple tenants.

Example:

```
User U400

Assignment A:
BANK_AUDITOR
    → BANK_A

Assignment B:
BANK_BOARD_DIRECTOR
    → BANK_B
```

or:

```
One BANK_AUDITOR assignment
    ├── BANK_A
    ├── BANK_B
    └── BANK_C
```

where business policy permits.

The same Authorization model supports both.

* * *

# 13\. Scope Status Values

Initial values:

```
ACTIVE
REVOKED
```

* * *

## `ACTIVE`

The scope is currently eligible to contribute to Authorization.

The parent role assignment must still be effective.

An active scope alone does not grant access.

* * *

## `REVOKED`

The scope was previously attached to the role assignment but no longer applies.

Example:

```
Regional Manager
    → WEST
    → NORTH
```

Later:

```
NORTH responsibility removed
```

Result:

```
WEST → ACTIVE

NORTH → REVOKED
```

The role assignment itself may remain:

```
ACTIVE
```

because the user still has an applicable scope.

* * *

# 14\. Why Scope Revocation Is Separate From Role Revocation

Suppose:

```
User U100
    ↓
SALES_MANAGER
    ├── BANK_A
    ├── BANK_B
    └── BANK_C
```

If the user stops managing:

```
BANK_B
```

we should not revoke the entire:

```
SALES_MANAGER
```

assignment.

Instead:

```
BANK_A → ACTIVE
BANK_B → REVOKED
BANK_C → ACTIVE
```

This allows partial reduction of authority.

The role assignment remains active.

* * *

# 15\. Scope Addition Flow

Conceptually:

```
Authorized administrator
        ↓
Select user-role assignment
        ↓
Select additional scope
        ↓
Validate actor permission
        ↓
Validate assignment-rule policy
        ↓
Validate actor may grant requested scope
        ↓
Validate scope hierarchy
        ↓
Create scope row
        ↓
status = ACTIVE
        ↓
Invalidate affected user's Authorization cache
        ↓
Write audit event
```

The role assignment itself does not need to be recreated.

* * *

# 16\. Scope Revocation Flow

Conceptually:

```
Administrator removes scope
        ↓
Authorize actor
        ↓
Resolve assignment scope
        ↓
Validate scope removal
        ↓
status = REVOKED
        ↓
revoked_at = current UTC
        ↓
revoked_by = actor
        ↓
revoke_reason = standardized reason
        ↓
Invalidate user's Authorization cache
        ↓
Audit
```

The effect should be immediate.

Do not wait for:

```
Session expiry

Access token expiry

Refresh token expiry
```

* * *

# 17\. Last Active Scope Consideration

Suppose an assignment has:

```
WEST → ACTIVE
NORTH → ACTIVE
```

Then:

```
WEST → REVOKED
```

The role assignment remains useful because:

```
NORTH → ACTIVE
```

But if the last required scope is revoked:

```
NORTH → REVOKED
```

then the parent assignment may no longer be effective.

The Authorization service should evaluate whether:

```
No remaining active scope
```

requires:

```
Parent assignment revocation

Parent assignment deactivation

Or simply zero effective authorization
```

For v1, it is recommended:

> A scoped role assignment with no eligible ACTIVE scope grants no authorization.

Whether the parent row is automatically transitioned to `REVOKED` should remain an application-policy decision.

* * *

# 18\. Platform Scope

Platform scope should be used deliberately.

Example:

```
SUPER_ADMIN
    → PLATFORM
```

means the role assignment may operate platform-wide subject to its permissions.

Do not represent platform-wide scope by:

```
tenant_id = NULL
```

alone.

Always require:

```
scope_type = PLATFORM
```

This avoids ambiguity between:

```
Missing scope
```

and:

```
Intentional platform scope
```

* * *

# 19\. Self Scope

`SELF` represents actor-specific authorization.

Example:

```
PROFILE.READ
PROFILE.UPDATE
```

with:

```
scope_type = SELF
```

may mean:

```
Actor may read/update their own profile
```

but not another user's profile.

Authorization must explicitly validate:

```
target_user_id == authenticated_principal.user_id
```

Do not use NULL scope IDs to infer SELF behavior.

* * *

# 20\. Scope Containment

Authorization often needs to determine whether an assignment scope contains a target resource.

Example:

```
Assignment Scope:
TENANT = BANK_A

Target:
BANK_A / WEST / MUMBAI_BRANCH
```

Tenant scope contains:

```
all eligible resources under BANK_A
```

subject to permission/policy.

Similarly:

```
REGION = BANK_A / WEST
```

may contain:

```
MUMBAI_BRANCH
PUNE_BRANCH
```

if those branches belong to WEST.

But:

```
DELHI_BRANCH
```

under NORTH would not match.

Scope containment must be evaluated from authoritative Tenant Management hierarchy data.

* * *

# 21\. Tenant Scope Example

Assignment:

```
User:
U100

Role:
BANK_HR_HEAD

Scope:
TENANT = BANK_A
```

Permission:

```
USER.READ
```

Target:

```
User belongs to BANK_A
```

Result:

```
Scope Match
```

Target:

```
User belongs to BANK_B
```

Result:

```
Scope Mismatch
    ↓
DENY
```

* * *

# 22\. Region Scope Example

Assignment:

```
User:
U200

Role:
BANK_REGIONAL_MANAGER

Scope:
BANK_A / WEST
```

Target branch:

```
MUMBAI_BRANCH
    → WEST
```

Result:

```
Scope Match
```

Target:

```
DELHI_BRANCH
    → NORTH
```

Result:

```
DENY
```

* * *

# 23\. Branch Scope Example

Assignment:

```
User:
U300

Role:
BANK_BRANCH_MANAGER

Scope:
BANK_A / WEST / MUMBAI_BRANCH
```

Authorization should permit appropriately granted branch-level operations for:

```
MUMBAI_BRANCH
```

but not:

```
PUNE_BRANCH
```

unless another active scope row exists.

* * *

# 24\. Temporary Acting Manager Example

Suppose:

```
Original Branch Manager
    → leave for one month
```

Bank HR Head assigns:

```
User U500
    ↓
BANK_BRANCH_MANAGER
```

Parent assignment:

```
valid_from  = 2026-10-01
valid_until = 2026-10-31
```

Scope:

```
scope_type = BRANCH

tenant_id = BANK_A

region_id = WEST

branch_id = MUMBAI_BRANCH
```

The assignment is only effective:

```
During the parent validity window
+
Within MUMBAI_BRANCH
```

The scope entity does not need its own validity dates.

* * *

# 25\. Why Scope Validity Dates Are Not Stored Here Initially

The parent assignment already contains:

```
valid_from
valid_until
```

Those dates control the lifetime of all scopes attached to that assignment.

Example:

```
Temporary BANK_BRANCH_MANAGER
    → Branch A
    → Branch B
    → 01 Oct - 31 Oct
```

All scopes share the same assignment validity.

Therefore we do not initially need:

```
scope_valid_from
scope_valid_until
```

on every scope row.

If a future requirement introduces different validity periods per scope under one assignment, we can revisit this design.

For now:

```
Assignment
    → WHEN

Scope
    → WHERE
```

* * *

# 26\. Role Assignment Rules Integration

Before a scope is created, Authorization must validate whether the actor is allowed to assign the target role within the requested scope.

Example:

```
BANK_HR_HEAD
    ↓
assigns
BANK_BRANCH_MANAGER
    ↓
Branch belongs to own tenant
```

Evaluation:

```
Actor permission valid?
        ↓
Role assignment rule valid?
        ↓
Requested branch within actor's allowed tenant?
        ↓
Create assignment/scope
```

This prevents:

```
BANK_HR_HEAD of BANK_A
```

from creating:

```
BANK_BRANCH_MANAGER scope in BANK_B
```

unless explicitly allowed.

* * *

# 27\. Scope Hierarchy Validation

When inserting:

```
scope_type = BRANCH
tenant_id = BANK_A
region_id = WEST
branch_id = MUMBAI_BRANCH
```

the application must validate:

```
Does MUMBAI_BRANCH belong to WEST?

Does WEST belong to BANK_A?
```

Do not trust submitted identifiers independently.

An invalid combination such as:

```
tenant_id = BANK_A
region_id = SOUTH_OF_BANK_B
branch_id = MUMBAI_BRANCH
```

must be rejected.

* * *

# 28\. Cross-Module Relationship

Tenant, region, and branch entities are expected to be owned by Tenant Management.

Authorization references their identifiers to enforce scope.

Conceptually:

```
Authorization
    → references scope IDs

Tenant Management
    → owns tenant/region/branch lifecycle
```

Authorization should not directly modify tenant hierarchy entities.

Changes in Tenant Management may require Authorization cache invalidation where they affect scope containment.

* * *

# 29\. Scope and Permissions Remain Independent

Do not create values such as:

```
BANK_A_USER_READ

WEST_REPORT_EXPORT

MUMBAI_BRANCH_USER_UPDATE
```

as permissions.

That would combine:

```
WHAT
+
WHERE
```

into one permission code.

Correct model:

```
USER.READ
    +
TENANT BANK_A
```

or:

```
REPORT.EXPORT
    +
REGION WEST
```

This keeps permissions reusable and the scope model scalable.

* * *

# 30\. No Scope Snapshot in Access Token

Dynamic scope state should not be treated as authoritative long-lived JWT state.

For example:

```
User currently has:

BANK_A
BANK_B
```

Then Super Admin revokes:

```
BANK_B
```

The next authorization evaluation should use the updated Authorization state.

Do not wait for a stale JWT claim such as:

```
scopes = [BANK_A, BANK_B]
```

to expire.

Identity sessions remain separate from Authorization scope state.

* * *

# 31\. Authorization Cache Impact

Any effective scope mutation must invalidate the affected user's Authorization cache/state.

Examples:

```
Scope added

Scope revoked

Scope hierarchy changed

Parent role assignment revoked

Parent role assignment expired
```

Scope changes are user-specific.

Therefore they do not require:

```
roles.permission_version++
```

unless role permissions themselves changed.

Conceptually:

```
Role permission change
    → role-wide version/cache impact

Scope change
    → affected-user cache impact
```

* * *

# 32\. Scope Reassignment

Suppose:

```
U100
    → BANK_REGIONAL_MANAGER
    → WEST
```

later changes to:

```
NORTH
```

Recommended flow:

```
WEST scope
    → REVOKED

NORTH scope
    → new ACTIVE row
```

Do not overwrite:

```
WEST → NORTH
```

on the same row.

Keeping separate rows preserves operational history and makes audit correlation clearer.

* * *

# 33\. Why Scope Rows Are Retained

Avoid:

```sql
DELETE FROM user_role_assignment_scopes
WHERE assignment_scope_id = @ScopeId;
```

for normal business revocation.

Prefer:

```
status = REVOKED
```

This preserves:

```
Which scope existed?

Who assigned it?

When?

Who removed it?

When?

Why?
```

The immutable event history still belongs to the Audit capability.

* * *

# 34\. Scope Revocation Reasons

Potential values include:

```
ADMIN_REMOVED

USER_TRANSFERRED

ROLE_CHANGED

RESPONSIBILITY_CHANGED

ORGANIZATION_CHANGED

TEMPORARY_COVERAGE_ENDED

SECURITY_POLICY

SUPERSEDED
```

These should eventually be finalized as Authorization module constants.

Do not scatter free-text reason codes throughout application code.

* * *

# 35\. Assignment Status Interaction

A scope is only effective if its parent assignment is effective.

For example:

```
Scope = ACTIVE

Parent Assignment = REVOKED
```

Result:

```
Scope grants nothing
```

Similarly:

```
Scope = ACTIVE

Parent Assignment = EXPIRED
```

Result:

```
No access
```

Authorization must evaluate both levels.

* * *

# 36\. Role Status Interaction

Even if:

```
Assignment = ACTIVE
Scope = ACTIVE
```

if:

```
Role = INACTIVE
```

then the scope contributes no effective authorization.

The full chain must remain valid.

* * *

# 37\. Permission Status Interaction

Likewise:

```
Assignment ACTIVE
Scope ACTIVE
Role ACTIVE
Role Permission ACTIVE
Permission INACTIVE
```

must result in:

```
DENY
```

Effective Authorization is the intersection of all active/eligible elements.

* * *

# 38\. Recommended Constraints

## Status

Conceptually:

```
CHECK (
    status IN (
        'ACTIVE',
        'REVOKED'
    )
);
```

* * *

## Scope Shape

Conceptually:

### PLATFORM

```
scope_type = 'PLATFORM'
AND tenant_id IS NULL
AND region_id IS NULL
AND branch_id IS NULL
```

### SELF

```
scope_type = 'SELF'
AND tenant_id IS NULL
AND region_id IS NULL
AND branch_id IS NULL
```

### TENANT

```
scope_type = 'TENANT'
AND tenant_id IS NOT NULL
AND region_id IS NULL
AND branch_id IS NULL
```

### REGION

```
scope_type = 'REGION'
AND tenant_id IS NOT NULL
AND region_id IS NOT NULL
AND branch_id IS NULL
```

### BRANCH

```
scope_type = 'BRANCH'
AND tenant_id IS NOT NULL
AND region_id IS NOT NULL
AND branch_id IS NOT NULL
```

The exact SQL check constraint can combine these cases.

* * *

# 39\. Recommended Uniqueness

We should prevent duplicate active/logical scopes for the same assignment.

Conceptually, these should not both exist as separate effective rows:

```
URA100 → TENANT BANK_A
URA100 → TENANT BANK_A
```

Likewise:

```
URA200 → REGION BANK_A/WEST
URA200 → REGION BANK_A/WEST
```

Because nullable columns complicate conventional unique constraints, the final SQL implementation may use:

```
Filtered indexes

Computed canonical scope key

Or controlled application validation
```

depending on SQL Server implementation preference.

The logical invariant is:

> One equivalent scope per role assignment.

* * *

# 40\. Recommended Indexes

## Assignment Scope Lookup

```
CREATE INDEX IX_user_role_assignment_scopes_assignment_status
ON user_role_assignment_scopes(
    user_role_assignment_id,
    status
);
```

This is a core Authorization query.

* * *

## Tenant Scope Lookup

```
CREATE INDEX IX_user_role_assignment_scopes_tenant_status
ON user_role_assignment_scopes(
    tenant_id,
    status
)
WHERE tenant_id IS NOT NULL;
```

Useful for impact analysis and administrative queries.

* * *

## Region Scope Lookup

```
CREATE INDEX IX_user_role_assignment_scopes_region_status
ON user_role_assignment_scopes(
    region_id,
    status
)
WHERE region_id IS NOT NULL;
```

* * *

## Branch Scope Lookup

```
CREATE INDEX IX_user_role_assignment_scopes_branch_status
ON user_role_assignment_scopes(
    branch_id,
    status
)
WHERE branch_id IS NOT NULL;
```

Final indexes should be validated against actual runtime Authorization query patterns.

* * *

# 41\. Audit Requirements

Recommended Authorization audit events include:

```
AUTHORIZATION.ROLE_ASSIGNMENT_SCOPE_ADDED

AUTHORIZATION.ROLE_ASSIGNMENT_SCOPE_REVOKED

AUTHORIZATION.ROLE_ASSIGNMENT_SCOPE_CHANGED

AUTHORIZATION.ROLE_ASSIGNMENT_SCOPE_FAILED
```

Audit context should include where applicable:

```
assignment_scope_id

user_role_assignment_id

target_user_id

role_id

role_code

scope_type

tenant_id

region_id

branch_id

actor_user_id

session_id

device_id

previous_status

new_status

revoke_reason

timestamp

IP address

correlation_id

result

failure reason
```

Scope hierarchy details may also be included where useful for investigation.

* * *

# 42\. Security Classification

| Property | Classification |
| --- | --- |
| `assignment_scope_id` | Internal / Authorization |
| `user_role_assignment_id` | Confidential / Authorization |
| `scope_type` | Confidential / Authorization |
| `tenant_id` | Confidential / Authorization |
| `region_id` | Confidential / Authorization |
| `branch_id` | Confidential / Authorization |
| `status` | Confidential / Authorization |
| `assigned_at` | Internal / Audit |
| `assigned_by` | Internal / Audit |
| `revoked_at` | Internal / Audit |
| `revoked_by` | Internal / Audit |
| `revoke_reason` | Confidential / Security |
| `created_at` | Internal / Audit |
| `updated_at` | Internal / Audit |
| `row_version` | Internal |

Unauthorized modification of this table can expand or reduce a user's organizational access.

Database write access must therefore be highly restricted.

* * *

# 43\. Developer Guidelines

### 43.1 Always separate permission from scope

Think:

```
Permission
    → WHAT?

Scope
    → WHERE?
```

Do not combine both into permission codes.

* * *

### 43.2 Never store scope directly on roles

Roles are reusable definitions.

* * *

### 43.3 Never store scope directly on users

A user may have multiple roles with different scopes.

* * *

### 43.4 Never assume one scope per assignment

A role assignment may apply to:

```
Multiple tenants

Multiple regions

Multiple branches
```

* * *

### 43.5 Validate hierarchy before inserting a scope

Do not trust submitted:

```
tenant_id
region_id
branch_id
```

without validating their relationship.

* * *

### 43.6 Platform scope must be explicit

Use:

```
scope_type = PLATFORM
```

Never infer platform access from NULL values.

* * *

### 43.7 Self scope must be explicit

Use:

```
scope_type = SELF
```

and validate the target identity.

* * *

### 43.8 Never physically delete scope rows during normal revocation

Use:

```
status = REVOKED
```

* * *

### 43.9 Do not overwrite one scope with another

If responsibility changes:

```
WEST → NORTH
```

revoke WEST and create NORTH.

* * *

### 43.10 Scope changes require Authorization cache invalidation

Effective access should change immediately.

* * *

### 43.11 Scope changes normally do not revoke Identity sessions

Authentication remains independent.

* * *

### 43.12 Parent assignment validity always applies

Do not grant access from a scope if the assignment is:

```
PENDING
REVOKED
EXPIRED
outside valid_from / valid_until
```

* * *

### 43.13 Parent role must be active

An inactive role grants nothing.

* * *

### 43.14 Permission must still be granted

Scope alone never grants business capability.

* * *

### 43.15 Do not duplicate scope validity dates initially

Use the parent assignment validity window.

* * *

### 43.16 Use optimistic concurrency

Mutations should respect:

```
row_version
```

* * *

### 43.17 Store timestamps in UTC

Use:

```
SYSUTCDATETIME()
```

* * *

### 43.18 Audit all scope changes

Scope administration is security-sensitive.

* * *

# 44\. Entity Relationships

```
users
  │
  ▼
user_role_assignments
  │
  ├──────────────→ roles
  │
  ▼
user_role_assignment_scopes
        │
        ├── PLATFORM
        ├── SELF
        ├── TENANT
        ├── REGION
        └── BRANCH
```

Broader relationship:

```
User
  ↓
Assignment
  ↓
Role
  ↓
Role Permissions
  ↓
Permissions

Assignment
  ↓
Scopes
```

Authorization combines both sides:

```
WHAT
+
WHERE
```

to determine effective access.

* * *

# 45\. Example — Super Admin

Assignment:

```
U100
    → SUPER_ADMIN
```

Scope:

```
PLATFORM
```

The actual business operations remain controlled through the role's permissions.

Platform scope alone does not imply unlimited access.

* * *

# 46\. Example — Bank HR Head

Assignment:

```
U200
    → BANK_HR_HEAD
```

Scope:

```
TENANT
    → BANK_A
```

Permission:

```
USER.INVITE
```

Effect:

```
Invite user into BANK_A
    → potentially allowed

Invite user into BANK_B
    → denied by scope
```

* * *

# 47\. Example — Regional Manager

Assignment:

```
U300
    → BANK_REGIONAL_MANAGER
```

Scopes:

```
BANK_A / WEST

BANK_A / NORTH
```

The user may therefore operate within both authorized regions, subject to their granted permissions.

* * *

# 48\. Example — Multi-Branch Manager

Assignment:

```
U400
    → BANK_BRANCH_MANAGER
```

Scopes:

```
BANK_A / WEST / MUMBAI

BANK_A / WEST / PUNE
```

This supports one manager handling multiple branches through one role assignment.

* * *

# 49\. Example — Temporary Acting Manager

Parent assignment:

```
User:
U500

Role:
BANK_BRANCH_MANAGER

status:
ACTIVE

valid_from:
2026-10-01

valid_until:
2026-10-31

source_type:
TEMPORARY_DELEGATION
```

Scope:

```
BANK_A / WEST / MUMBAI
```

Authorization is effective only:

```
within MUMBAI branch
+
within the assignment's validity window
```

No special temporary scope type is required.

* * *

# 50\. Example — Partial Scope Revocation

Current:

```
SALES_MANAGER

BANK_A → ACTIVE
BANK_B → ACTIVE
BANK_C → ACTIVE
```

Super Admin removes BANK\_B responsibility.

Result:

```
BANK_A → ACTIVE

BANK_B → REVOKED

BANK_C → ACTIVE
```

The role assignment remains:

```
ACTIVE
```

because applicable scopes still exist.

* * *

# 51\. Entity Summary

```
Entity:
user_role_assignment_scopes

Module:
Authorization

Data Store:
SQL

Purpose:
Defines WHERE a specific user-role assignment applies

Primary Key:
assignment_scope_id

Parent:
user_role_assignments

Supports Platform Scope:
Yes

Supports Tenant Scope:
Yes

Supports Region Scope:
Yes

Supports Branch Scope:
Yes

Supports Self Scope:
Yes

Supports Multiple Scopes per Assignment:
Yes

Supports Multiple Tenants:
Yes

Supports Multiple Regions:
Yes

Supports Multiple Branches:
Yes

Supports Acting / Temporary Roles:
Yes — through parent assignment validity

Scope Validity Stored Here:
No — inherited from parent assignment

Supports Scope Revocation:
Yes

Current Statuses:
ACTIVE, REVOKED

Stores Permissions:
No

Stores Role:
Indirectly through parent assignment

Identity Session Impact:
Normally None

Authorization Cache Impact:
Yes

Physical Delete:
Normally No

Audit Required:
Yes

Optimistic Concurrency:
Yes
```

* * *

# 52\. Final Principle

The `user_role_assignment_scopes` entity should answer exactly:

```
WHERE does this particular role assignment apply?
```

The complete Authorization separation is:

```
roles
    → WHAT role exists?

permissions
    → WHAT capability exists?

role_permissions
    → WHAT can the role do?

user_role_assignments
    → WHO has the role?

user_role_assignment_scopes
    → WHERE does the role apply?

role_assignment_rules
    → WHO may assign which role and under what scope relationship?
```

This allows the platform to support:

```
Multiple roles per user

Multiple branches per manager

Multiple regions per manager

Multiple tenants per user

Temporary acting responsibilities

Tenant isolation

Region isolation

Branch isolation

Platform-wide administration

Dynamic scope changes

Immediate access reduction
```

without duplicating roles or embedding organizational scope into Identity.
