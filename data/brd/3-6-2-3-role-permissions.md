---
pageId: "78610446"
title: "3.6.2.3. Role Permissions"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-01T12:31:03.660Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/78610446/3.6.2.3.+Role+Permissions"
parentId: "78577665"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.2. RBAC & Authorization"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.2.3. Role Permissions

|  |
| --- |

# Entity: `role_permissions`

# 1\. Entity Name

`role_permissions`

* * *

# 2\. Purpose

The `role_permissions` entity stores the many-to-many relationship between:

```text
roles
```

and:

```
permissions
```

It answers:

```
Which permissions are currently granted to this role?
```

For example:

```
BANK_HR_HEAD
    ↓
USER.READ
USER.INVITE
USER.UPDATE
```

or:

```
BANK_AUDITOR
    ↓
DASHBOARD.READ
REPORT.READ
AUDIT.READ
```

The entity allows the platform to dynamically configure the capabilities granted to both:

```
System Roles
+
Custom Roles
```

without changing application code.

The relationship is:

```
roles
   │
   │ 1
   ▼
role_permissions
   ▲
   │ N
permissions
```

More accurately, this creates a many-to-many relationship:

```
Role
    → Many Permissions

Permission
    → Many Roles
```

The entity must not contain:

```
User assignments

Tenant IDs

Region IDs

Branch IDs

Authorization scopes

MFA policy metadata
```

Those concerns belong to other Authorization entities.

* * *

# 3\. Important Design Principle

A permission definition and a permission grant are different concepts.

For example:

```
permissions
-----------
USER.INVITE
```

means:

```
The platform understands the USER.INVITE capability
```

while:

```
role_permissions
----------------
BANK_HR_HEAD → USER.INVITE
```

means:

```
BANK_HR_HEAD currently receives that capability
```

Therefore:

```
permissions
    → defines capability

role_permissions
    → grants capability to role
```

The `role_permissions` entity should not redefine permission metadata such as:

```
is_sensitive

requires_step_up_mfa

resource_code

action_code
```

Those belong to:

```
permissions
```

The mapping only states whether a role currently has the permission.

* * *

# 4\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `role_permission_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the role-permission mapping |
| `role_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `roles.role_id` | No\* | No | — | Role receiving the permission |
| `permission_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `permissions.permission_id` | No\* | No | — | Permission granted to the role |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `ACTIVE` | Current lifecycle state of the mapping |
| `granted_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the permission was granted |
| `granted_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who granted the permission; NULL for bootstrap/system seed |
| `revoked_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the permission mapping was revoked |
| `revoked_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who revoked the permission |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the mapping row was created |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp of the latest lifecycle update |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency control |

`*` The pair:

```
(role_id, permission_id)
```

must be unique.

* * *

# 5\. Example Records

| role\_permission\_id | role\_id | permission\_id | status | granted\_at | granted\_by | revoked\_at | revoked\_by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `RP100...0001` | `R200...0001` | `P200...0001` | `ACTIVE` | `2026-09-01 06:00:00.000` | `U100...0001` | NULL | NULL |
| `RP100...0002` | `R200...0001` | `P200...0002` | `ACTIVE` | `2026-09-01 06:00:00.000` | `U100...0001` | NULL | NULL |
| `RP100...0003` | `R200...0001` | `P200...0003` | `ACTIVE` | `2026-09-01 06:00:00.000` | `U100...0001` | NULL | NULL |
| `RP100...0004` | `R200...0001` | `P200...0004` | `REVOKED` | `2026-09-01 06:00:00.000` | `U100...0001` | `2026-09-19 08:30:00.000` | `U100...0001` |
| `RP200...0001` | `R200...0006` | `P300...0001` | `ACTIVE` | `2026-09-02 05:00:00.000` | `U100...0001` | NULL | NULL |
| `RP200...0002` | `R200...0006` | `P400...0001` | `ACTIVE` | `2026-09-02 05:00:00.000` | `U100...0001` | NULL | NULL |

Conceptually:

```
R200...0001
    = BANK_HR_HEAD

P200...0001
    = USER.READ

P200...0002
    = USER.INVITE

P200...0003
    = USER.UPDATE

P200...0004
    = USER.DELETE
```

The fourth row demonstrates a permission that previously existed on the role but was later revoked.

* * *

# 6\. Recommended Status Values

Initial values:

```
ACTIVE
REVOKED
```

### `ACTIVE`

The role currently receives the permission.

Authorization may consider this mapping when determining effective access.

### `REVOKED`

The permission was previously granted but is no longer effective for the role.

The row is retained for operational traceability.

A revoked mapping must not grant access.

* * *

# 7\. Why We Keep Revoked Mappings

Instead of physically deleting:

```
BANK_HR_HEAD → USER.DELETE
```

we keep the mapping and transition:

```
ACTIVE
    ↓
REVOKED
```

Why?

Because permission administration is security-sensitive.

Retaining the row gives us operational context such as:

```
When was it originally granted?

Who granted it?

When was it revoked?

Who revoked it?
```

The authoritative immutable event history still belongs in:

```
audit_events
```

but SQL preserves useful current/historical mapping state.

* * *

# 8\. Role-Permission Grant Flow

Conceptually:

```
Super Admin selects role
        ↓
Selects permission
        ↓
Backend authorizes actor
        ↓
Validate role status = ACTIVE
        ↓
Validate permission status = ACTIVE
        ↓
Check mapping does not already exist as ACTIVE
        ↓
Create / reactivate role_permissions
        ↓
status = ACTIVE
        ↓
Set granted_at
        ↓
Set granted_by
        ↓
Increment roles.permission_version
        ↓
Invalidate Authorization cache
        ↓
Write audit event
```

The permission should become effective without forcing affected users to log out.

* * *

# 9\. Role-Permission Revoke Flow

Conceptually:

```
Super Admin selects role permission
        ↓
Backend authorizes actor
        ↓
Validate mapping = ACTIVE
        ↓
Validate protected-role policy
        ↓
Set status = REVOKED
        ↓
Set revoked_at
        ↓
Set revoked_by
        ↓
Increment roles.permission_version
        ↓
Invalidate Authorization cache
        ↓
Write audit event
```

Users with that role may remain authenticated.

The revoked permission simply stops contributing to their effective Authorization.

* * *

# 10\. Reactivating a Revoked Mapping

Suppose:

```
BANK_HR_HEAD
    → USER.DELETE
    → REVOKED
```

and later Super Admin grants it again.

It is recommended to reuse existing unique mapping row rather than inserting a duplicate.

Conceptually:

```
Existing mapping found:
status = REVOKED
        ↓
Validate actor
        ↓
status = ACTIVE
        ↓
granted_at = current UTC
        ↓
granted_by = current actor
        ↓
revoked_at = NULL
        ↓
revoked_by = NULL
        ↓
Increment permission_version
        ↓
Invalidate cache
```

The complete historical grant/revoke sequence still exists in `audit_events`.

This keeps the operational SQL model simple:

```
One role
+
One permission
=
One mapping row
```

* * *

# 11\. Why `(role_id, permission_id)` Must Be Unique

Without uniqueness, this could happen:

```
BANK_HR_HEAD → USER.INVITE → ACTIVE

BANK_HR_HEAD → USER.INVITE → ACTIVE

BANK_HR_HEAD → USER.INVITE → ACTIVE
```

That provides no useful meaning and complicates evaluation.

We want:

```
One mapping row
per role + permission pair
```

Therefore:

```
UNIQUE(role_id, permission_id)
```

must be enforced.

* * *

# 12\. Permission Metadata Comes From `permissions`

Suppose:

```
USER.DELETE
```

has:

```
is_sensitive = 1
requires_step_up_mfa = 1
```

The role mapping should contain only:

```
BANK_HR_HEAD
    ↓
USER.DELETE
```

Do not duplicate:

```
is_sensitive
requires_step_up_mfa
```

into `role_permissions`.

At runtime:

```
role_permissions
        ↓
permissions
        ↓
Resolve permission metadata
```

This prevents conflicting copies of security policy.

* * *

# 13\. Step-Up MFA Integration

Suppose:

```
BANK_HR_HEAD
    → USER.DELETE
```

is ACTIVE.

And:

```
permissions.USER_DELETE.requires_step_up_mfa = true
```

Authorization flow becomes:

```
Resolve role assignment
        ↓
Resolve ACTIVE role_permissions
        ↓
USER.DELETE exists
        ↓
Validate assignment scope
        ↓
Read permission metadata
        ↓
requires_step_up_mfa = true
        ↓
Check Identity MFA assurance
        ↓
Fresh enough?
        │
        ├── Yes → continue
        └── No → step-up MFA required
```

The MFA rule is inherited from the permission definition.

No MFA field belongs on `role_permissions`.

* * *

# 14\. Permission Version Integration

Every effective change to `role_permissions` must update:

```
roles.permission_version
```

Example:

```
BANK_HR_HEAD

permission_version = 5
```

Grant:

```
REPORT.EXPORT
```

then:

```
permission_version = 6
```

Revoke:

```
USER.DELETE
```

then:

```
permission_version = 7
```

The value does not represent:

```
Role importance
Permission count
Security level
```

It exists only for versioning/cache invalidation.

* * *

# 15\. Transaction Requirement

Role-permission mutation and permission-version increment should be atomic.

For example:

```
BEGIN TRANSACTION

1. Load role
2. Validate role state
3. Validate permission
4. Create/update role_permissions
5. Increment roles.permission_version
6. Update role updated_at / updated_by

COMMIT
```

If any relational operation fails:

```
ROLLBACK
```

Cache invalidation and audit publication should then be coordinated reliably after successful persistence.

We must avoid:

```
Permission mapping changed
        ↓
permission_version not incremented
```

or:

```
permission_version incremented
        ↓
mapping change failed
```

because either can create stale/inconsistent Authorization behavior.

* * *

# 16\. Protected Role Safeguards

Some roles may be protected.

Example:

```
SUPER_ADMIN
```

Before changing permissions on a protected role, the Authorization service should validate additional policy.

Examples:

```ruby
Would this remove a mandatory platform capability?

Would this eliminate all valid Super Admin administration paths?

Is the actor permitted to modify this protected role?

Does the operation require step-up MFA?
```

Do not rely on the database mapping table alone to protect critical platform roles.

* * *

# 17\. No Role Hierarchy Implication

Granting a permission to:

```
SALES_MANAGER
```

does not automatically grant it to:

```
SALES_HEAD
```

and vice versa.

Our current design uses explicit mappings.

For example:

```
SALES_HEAD
    → TENANT.CREATE

SALES_MANAGER
    → TENANT.CREATE
```

requires two mapping rows.

We are not currently implementing implicit role inheritance.

This keeps permission grants explicit and auditable.

* * *

# 18\. Multiple Roles and Permission Union

A user may hold multiple roles.

Example:

```
User U100

Role A:
BANK_BOARD_DIRECTOR

Role B:
BANK_REGIONAL_MANAGER
```

Suppose mappings are:

```
BANK_BOARD_DIRECTOR
    → REPORT.READ
    → DASHBOARD.READ

BANK_REGIONAL_MANAGER
    → USER.READ
    → DASHBOARD.READ
```

The user may effectively receive:

```
REPORT.READ
DASHBOARD.READ
USER.READ
```

subject to the scope of the individual role assignment that supplied each permission.

Therefore permission union must preserve assignment provenance.

Do not flatten permissions without retaining enough information to evaluate scope correctly.

* * *

# 19\. Scope Is Not Stored Here

`role_permissions` answers:

```
What can this role do?
```

It does not answer:

```
Where may a specific user exercise this role?
```

For example:

```
BANK_REGIONAL_MANAGER
    → USER.READ
```

is a generic role capability.

Specific assignments may be:

```
User A
    → BANK_REGIONAL_MANAGER
    → WEST

User B
    → BANK_REGIONAL_MANAGER
    → NORTH
```

The scope belongs to:

```
user_role_assignment_scopes
```

not this table.

* * *

# 20\. Role Assignment Rules Are Separate

A role having:

```
USER.INVITE
```

does not automatically mean it may assign every role.

For example:

```
BANK_HR_HEAD
    → USER.INVITE
```

may still be restricted to assigning:

```
BANK_TECH_ADMIN
BANK_REGIONAL_MANAGER
BANK_BRANCH_MANAGER
BANK_AUDITOR
```

and not:

```
SUPER_ADMIN
```

That logic belongs to:

```
role_assignment_rules
```

Therefore:

```
Permission
    → may initiate invitation

Assignment Rule
    → which target role may be assigned

Scope
    → where assignment is allowed
```

These checks remain separate.

* * *

# 21\. Default-Deny Behavior

Authorization should only consider mappings where all relevant entities are eligible.

Conceptually:

```
Role Assignment ACTIVE?
        ↓
Role ACTIVE?
        ↓
Role Permission ACTIVE?
        ↓
Permission ACTIVE?
        ↓
Scope valid?
        ↓
Policy satisfied?
        ↓
ALLOW
```

If any required condition fails:

```
DENY
```

A revoked role-permission mapping must never contribute access.

* * *

# 22\. Permission Removal Must Take Effect Without Logout

Suppose:

```
User is currently logged in
        ↓
Has BANK_HR_HEAD
        ↓
BANK_HR_HEAD currently has USER.DELETE
```

Super Admin revokes:

```
USER.DELETE
```

Flow:

```
role_permissions.status = REVOKED
        ↓
roles.permission_version++
        ↓
Invalidate role/effective-authorization cache
        ↓
User remains logged in
        ↓
Next USER.DELETE authorization check
        ↓
Permission no longer present
        ↓
DENY
```

Do not wait for:

```
Access token expiry
Refresh token expiry
Session expiry
```

for the permission change to become effective.

* * *

# 23\. System Seed Permissions

Initial system role-permission mappings should be introduced through:

```
Migration
Seed
Controlled bootstrap
```

For example:

```
BANK_AUDITOR
    → DASHBOARD.READ
    → REPORT.READ
    → AUDIT.READ
```

Such seed logic should be idempotent.

Running a deployment migration multiple times must not create duplicate mappings.

The unique pair:

```
(role_id, permission_id)
```

helps enforce this.

* * *

# 24\. Custom Roles

Custom roles use this same table.

Example:

```
BANK_FINANCE_REVIEWER
```

created by Super Admin.

Then mappings may be:

```
BANK_FINANCE_REVIEWER
    → DASHBOARD.READ
    → REPORT.READ
    → FINANCIAL_KPI.READ
```

No separate custom-role permission table is required.

* * *

# 25\. Grant Authority

Not every user who can view roles should be allowed to change their permissions.

Permission-management APIs should themselves require appropriate Authorization permissions.

For example:

```
AUTHORIZATION.PERMISSION.GRANT

AUTHORIZATION.PERMISSION.REVOKE
```

The actor must be authorized before modifying `role_permissions`.

Do not equate:

```
AUTHORIZATION.ROLE.READ
```

with permission-management authority.

* * *

# 26\. Step-Up MFA for Permission Administration

If:

```
AUTHORIZATION.PERMISSION.GRANT
```

or:

```
AUTHORIZATION.PERMISSION.REVOKE
```

has:

```
requires_step_up_mfa = true
```

then changing this table should require fresh enough MFA assurance.

Conceptually:

```
Actor authorized to grant permission?
        ↓
Yes
        ↓
Step-up MFA required?
        ↓
Recent MFA valid?
        │
        ├── Yes
        │     ↓
        │   Perform mutation
        │
        └── No
              ↓
        Identity MFA challenge
        purpose = SENSITIVE_OPERATION
```

Successful MFA still does not itself grant administrative authority.

* * *

# 27\. Reactivation vs New Historical Row

Our current recommendation is:

```
One current operational mapping row
per role + permission
```

Therefore when a revoked mapping is granted again, reactivate the same row.

Example lifecycle:

```
01 Jan
ACTIVE

15 Mar
REVOKED

01 Jun
ACTIVE again
```

The SQL row reflects current operational state.

The immutable historical sequence belongs in:

```
audit_events
```

This is consistent with the broader platform pattern of keeping SQL focused on operational state while audit preserves event history.

* * *

# 28\. Recommended Constraints

## Unique Role-Permission Pair

```
CREATE UNIQUE INDEX UX_role_permissions_role_permission
ON role_permissions(
    role_id,
    permission_id
);
```

* * *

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

## Revoked State Consistency

Conceptually:

```
CHECK (
    (status = 'ACTIVE'
        AND revoked_at IS NULL
        AND revoked_by IS NULL)
    OR
    (status = 'REVOKED'
        AND revoked_at IS NOT NULL)
);
```

`revoked_by` may remain NULL for automated/system-controlled revocation if the platform supports system actors.

* * *

## Timestamp Consistency

Conceptually:

```
CHECK (
    revoked_at IS NULL
    OR revoked_at >= granted_at
);
```

* * *

# 29\. Recommended Indexes

## Unique Mapping Lookup

```
CREATE UNIQUE INDEX UX_role_permissions_role_permission
ON role_permissions(
    role_id,
    permission_id
);
```

* * *

## Effective Permissions for Role

```
CREATE INDEX IX_role_permissions_role_status
ON role_permissions(
    role_id,
    status
);
```

This supports:

```
Get all ACTIVE permissions for role
```

which is a core Authorization query.

* * *

## Roles Containing Permission

```
CREATE INDEX IX_role_permissions_permission_status
ON role_permissions(
    permission_id,
    status
);
```

Useful for:

```
Which roles currently grant USER.DELETE?
```

and for determining affected roles/users when a permission is deactivated.

* * *

## Grant / Revocation Administration

Potentially:

```
CREATE INDEX IX_role_permissions_granted_by
ON role_permissions(granted_by);
```

only if administrative-history queries justify it.

Final indexes should be validated against actual runtime and administration query patterns.

* * *

# 30\. Audit Requirements

Every effective grant/revocation must create an Authorization audit event.

Recommended events:

```
AUTHORIZATION.PERMISSION_GRANTED

AUTHORIZATION.PERMISSION_REVOKED

AUTHORIZATION.PERMISSION_REACTIVATED

AUTHORIZATION.PERMISSION_GRANT_FAILED

AUTHORIZATION.PERMISSION_REVOKE_FAILED
```

Audit context should include where applicable:

```
role_permission_id

role_id

role_code

permission_id

permission_code

actor_user_id

session_id

device_id

previous_status

new_status

permission_version_before

permission_version_after

timestamp

IP address

correlation_id

result

failure reason
```

For sensitive permissions, the audit context may also include:

```
step_up_mfa_required

step_up_mfa_satisfied
```

without storing OTPs or other MFA secrets.

* * *

# 31\. Security Classification

| Property | Classification |
| --- | --- |
| `role_permission_id` | Internal |
| `role_id` | Internal / Authorization |
| `permission_id` | Internal / Authorization |
| `status` | Confidential / Authorization |
| `granted_at` | Internal / Audit |
| `granted_by` | Internal / Audit |
| `revoked_at` | Internal / Audit |
| `revoked_by` | Internal / Audit |
| `created_at` | Internal / Audit |
| `updated_at` | Internal / Audit |
| `row_version` | Internal |

This table contains no credential secrets.

However, modification of its data directly changes effective platform privileges.

Database write access should therefore be highly restricted.

* * *

# 32\. Developer Guidelines

### 32.1 Never physically delete a mapping during normal permission revocation

Avoid:

```sql
DELETE FROM role_permissions
WHERE role_id = @RoleId
AND permission_id = @PermissionId;
```

Prefer:

```
status = REVOKED
```

* * *

### 32.2 Always enforce unique role-permission pairing

There should only be one operational row for:

```
role + permission
```

* * *

### 32.3 Never duplicate permission metadata here

Do not add:

```
permission_code
is_sensitive
requires_step_up_mfa
resource_code
action_code
```

as authoritative duplicated fields.

Resolve them from `permissions`.

* * *

### 32.4 Never store scope here

Do not add:

```
tenant_id
region_id
branch_id
scope_type
```

Scope belongs to role assignments.

* * *

### 32.5 Never store users receiving the permission here

Permissions flow to users through:

```
user_role_assignments
```

* * *

### 32.6 Do not authorize by querying this table alone

Effective authorization requires more than:

```
role_permissions
```

It also requires:

```
Active user role assignment
Active role
Active permission
Applicable scope
Applicable policy
Step-up MFA where required
```

* * *

### 32.7 Increment `roles.permission_version` atomically

Every effective grant or revocation must update the role version.

* * *

### 32.8 Invalidate Authorization cache after successful mutation

Do not rely only on database state if effective authorization is cached.

* * *

### 32.9 Do not revoke Identity sessions because a permission changed

Authorization state should update independently from authentication state.

* * *

### 32.10 Protect privileged roles

Before changing permissions on protected roles, apply additional Authorization policy.

* * *

### 32.11 Do not infer role hierarchy

Each role-permission relationship must be explicit.

* * *

### 32.12 Check actor authorization before mutation

The caller must possess the required Authorization administration capability.

* * *

### 32.13 Apply step-up MFA where the administration permission requires it

MFA is an additional assurance check, not a replacement for Authorization.

* * *

### 32.14 Use optimistic concurrency

Mutation operations should respect:

```
row_version
```

and the corresponding `roles.row_version` where required.

* * *

### 32.15 Store timestamps in UTC

Use:

```
SYSUTCDATETIME()
```

for database-generated timestamps.

* * *

### 32.16 Always audit permission grants and revocations

These are security-sensitive administrative operations.

* * *

# 33\. Entity Relationships

Core relationship:

```
roles
  │
  │ 1
  ▼
role_permissions
  ▲
  │ 1
permissions
```

Conceptually many-to-many:

```
roles
  N
  ↕
  N
permissions
```

through:

```
role_permissions
```

Broader Authorization relationship:

```
users
  │
  ▼
user_role_assignments
  │
  ▼
roles
  │
  ▼
role_permissions
  │
  ▼
permissions
```

Scope remains:

```
user_role_assignments
        ↓
user_role_assignment_scopes
```

* * *

# 34\. Example: Bank HR Head

Role:

```
BANK_HR_HEAD
```

Mappings:

```
USER.READ
    → ACTIVE

USER.INVITE
    → ACTIVE

USER.UPDATE
    → ACTIVE

USER.DELETE
    → REVOKED
```

Effective result:

```
Read users
    → allowed subject to scope

Invite users
    → allowed subject to assignment rules + scope

Update users
    → allowed subject to scope

Delete users
    → denied
```

* * *

# 35\. Example: Bank Auditor

Role:

```
BANK_AUDITOR
```

Mappings:

```
DASHBOARD.READ
REPORT.READ
AUDIT.READ
```

No write permissions are assigned.

The role is therefore read-only through permission configuration.

No special:

```
is_read_only
```

flag is required.

* * *

# 36\. Example: Immediate Permission Revocation

Initial state:

```
BANK_HR_HEAD
    → USER.DELETE
    → ACTIVE

roles.permission_version = 9
```

Super Admin revokes the permission:

```
role_permissions.status = REVOKED

revoked_at = current UTC

revoked_by = Super Admin

roles.permission_version = 10
```

Then:

```
Authorization cache invalidated
        ↓
Next DELETE user request
        ↓
USER.DELETE not effective
        ↓
403 Forbidden
```

The user's Identity session remains active.

* * *

# 37\. Example: Regrant Permission

Later:

```
Super Admin grants USER.DELETE again
```

Existing mapping:

```
status = REVOKED
```

becomes:

```
status = ACTIVE

granted_at = current UTC

granted_by = Super Admin

revoked_at = NULL

revoked_by = NULL
```

and:

```
roles.permission_version++
```

Audit records preserve both the earlier revocation and the new grant.

* * *

# 38\. Entity Summary

```
Entity:
role_permissions

Module:
Authorization

Data Store:
SQL

Purpose:
Maps system-defined permissions to system/custom roles

Primary Key:
role_permission_id

Role Foreign Key:
role_id

Permission Foreign Key:
permission_id

Unique Pair:
role_id + permission_id

Supports System Roles:
Yes

Supports Custom Roles:
Yes

Supports Permission Grant:
Yes

Supports Permission Revoke:
Yes

Supports Regrant:
Yes

Physical Delete:
Normally No

Current Statuses:
ACTIVE, REVOKED

Stores Scope:
No

Stores Users:
No

Stores MFA Policy:
No

Triggers Permission Version Update:
Yes

Triggers Authorization Cache Invalidation:
Yes

Requires Audit:
Yes

Optimistic Concurrency:
Yes
```

* * *

# 39\. Final Principle

The `role_permissions` entity should answer exactly:

```
Which permission is currently granted to which role?
```

The separation remains:

```
roles
    → WHAT role exists?

permissions
    → WHAT capability exists?

role_permissions
    → WHICH capabilities does the role have?

user_role_assignments
    → WHO has the role?

user_role_assignment_scopes
    → WHERE does the role apply?

role_assignment_rules
    → WHICH roles may the actor assign?
```

A role-permission change must be:

```
Authorized
Transactional
Versioned
Cache-aware
Audited
Immediately effective
```

without requiring Identity-session or refresh-token changes.

## Active Clients role grants, 2026-11-01 (Built, slice 3)

note2f2d05eac7bapanel\_c1

**Built 2026-11-01 (Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Source: docs/decisions/2026-11-01-active-clients.md ("Permissions and role grants", "Constants", "Build log: slice 3"). The five permissions are defined on 3.6.2.2. The grants below are mappings in `system-role-permission-catalogue.ts` (and its drift spec). Totals on feat/active-clients after slice 3: 65 permissions and 170 role-permission baseline rows (159 to 170). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Built 2026-11-01 (Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Source: docs/decisions/2026-11-01-active-clients.md ("Permissions and role grants", "Constants", "Build log: slice 3"). The five permissions are defined on 3.6.2.2. The grants below are mappings in `system-role-permission-catalogue.ts` (and its drift spec). Totals on feat/active-clients after slice 3: 65 permissions and 170 role-permission baseline rows (159 to 170). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

| Permission | Step-up MFA | Super Admin | Sales Head | Sales Manager | Sales Executive |
| --- | --- | --- | --- | --- | --- |
| `SALES_CRM.CLIENT.READ` | no | yes | yes | yes | yes |
| `SALES_CRM.CLIENT.INVITE_HR_ADMIN` | yes | yes (any client) | yes (own clients only) | yes (own only) | yes (own only) |
| `SALES_CRM.CLIENT.UPDATE` | yes | yes | no | no | no |
| `SALES_CRM.CLIENT.DEACTIVATE` | yes | yes | no | no | no |
| `SALES_CRM.CLIENT.RESTORE` | yes | yes | no | no | no |

Sales Head, Sales Manager and Sales Executive each gain two mapping rows (`READ` and `INVITE_HR_ADMIN`); explicit mappings, no inheritance. Super Admin gets all five through `ALL_ACTIVE_CATALOGUE_PERMISSIONS`. The "own clients only" rule for `INVITE_HR_ADMIN` (the prospect's `owner_user_id` equals the caller, exact, not a Head's or Manager's downline) is enforced by Sales CRM, not by Authorization. Super Admin-only operations also confirm the actual Super Admin inside the transaction (`PLATFORM_SUPER_ADMIN_AUTHORITY`), so a grant to another role would not widen them.
