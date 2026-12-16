---
pageId: "78741514"
title: "3.6.2.1. Roles"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-05T09:17:11.332Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/78741514/3.6.2.1.+Roles"
parentId: "78577665"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.2. RBAC & Authorization"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.2.1. Roles

|  |
| --- |

# Entity: `roles`

# 1\. Entity Name

`roles`

* * *

# 2\. Purpose

The `roles` entity defines the named Authorization roles available on the platform.

A role represents a logical grouping of permissions.

For example:

```text
BANK_HR_HEAD
        ↓
USER.READ
USER.INVITE
USER.UPDATE
```

The role itself does **not** directly authorize a user.

Authorization is established through:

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
  ↓
Assignment Scope
```

The platform currently supports two broad categories of roles:

```
INTERNAL
EXTERNAL
```

Internal roles are used by platform/Brownbox users.

External roles are used by tenant/bank users.

The `roles` entity supports:

- Seeded system roles

- Future custom roles

- Internal and external role classification

- Dynamic permission assignment

- Role activation/inactivation

- Protected platform roles

- Permission-version tracking

- Auditability

- Optimistic concurrency

- Future extensibility without changing Identity entities

The entity must **not** store:

```
User assignments
Permission lists
Tenant IDs
Region IDs
Branch IDs
Authorization scopes
```

Those relationships are stored in dedicated Authorization entities.

* * *

# 3\. Current Authorization Model

The high-level relationship is:

```
roles
                         │
                         │ 1
                         ▼
                 role_permissions
                         │
                         ▼
                    permissions

users
  │
  ▼
user_role_assignments
  │
  ├──────────────→ roles
  │
  ▼
user_role_assignment_scopes
```

`roles` answers:

```
What Authorization roles exist?
```

It does not answer:

```
Which users have this role?

Where does the role apply?

Which tenant does the user belong to?

Which branch does the user manage?
```

Those concerns belong to role assignments and assignment scopes.

* * *

# 4\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `role_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable internal identifier for the role |
| `role_code` | `VARCHAR` | 100 | No | No | — | Yes | No | — | Immutable machine-readable role code such as `BANK_HR_HEAD` |
| `role_name` | `NVARCHAR` | 150 | No | No | — | No | No | — | Human-readable role name displayed in administrative interfaces |
| `description` | `NVARCHAR` | 500 | No | No | — | No | Yes | `NULL` | Business description explaining the intended use of the role |
| `role_category` | `VARCHAR` | 20 | No | No | — | No | No | — | Indicates whether the role is `INTERNAL` or `EXTERNAL` |
| `role_origin` | `VARCHAR` | 20 | No | No | — | No | No | `SYSTEM` | Indicates whether the role is platform-defined (`SYSTEM`) or administrator-created (`CUSTOM`) |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `ACTIVE` | Current lifecycle state of the role |
| `is_protected` | `BIT` | 1 | No | No | — | No | No | `0` | Indicates that additional platform guardrails apply to modification/deactivation of the role |
| `permission_version` | `INT` | 4 bytes | No | No | — | No | No | `1` | Monotonically increasing effective-permission version. It increments atomically on an actual permission grant or revoke and on an effective lifecycle change (activate/deactivate). A no-op does not increment it. It is always on and not a concurrency token. |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the role was created |
| `created_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who created the role; NULL for bootstrap/system-seeded roles |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the role was last modified |
| `updated_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who last modified the role |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency token, exposed as the strong ETag and checked by If-Match. It advances on any change to the role row, including an actual permission grant or revoke on the role (the parent aggregate stamp). A no-op advances neither version. It is separate from permission\_version. |

* * *

# 5\. Example Records

| role\_id | role\_code | role\_name | role\_category | role\_origin | status | is\_protected | permission\_version |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `R100...0001` | `SUPER_ADMIN` | Super Admin | `INTERNAL` | `SYSTEM` | `ACTIVE` | 1 | 1 |
| `R100...0002` | `SALES_HEAD` | Sales Head | `INTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 3 |
| `R100...0003` | `SALES_MANAGER` | Sales Manager | `INTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 2 |
| `R100...0004` | `SALES_EXECUTIVE` | Sales Executive | `INTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 4 |
| `R100...0005` | `PLATFORM_SUPPORT` | Platform Support | `INTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 1 |
| `R200...0001` | `BANK_HR_HEAD` | HR Admin | `EXTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 5 |
| `R200...0002` | `BANK_TECH_ADMIN` | Tech Admin | `EXTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 2 |
| `R200...0003` | `BANK_BOARD_DIRECTOR` | Banking Leadership | `EXTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 2 |
| `R200...0004` | `BANK_REGIONAL_MANAGER` | Regional Manager | `EXTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 3 |
| `R200...0005` | `BANK_BRANCH_MANAGER` | Branch Manager | `EXTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 2 |
| `R200...0006` | `BANK_AUDITOR` | Audit Viewer | `EXTERNAL` | `SYSTEM` | `ACTIVE` | 0 | 1 |
| `R300...0001` | `BANK_FINANCE_REVIEWER` | Bank Finance Reviewer | `EXTERNAL` | `CUSTOM` | `ACTIVE` | 0 | 1 |

The custom role is illustrative and demonstrates the future custom-role capability.

* * *

# 6\. Initial System Roles

The following roles should initially be seeded by the platform.

## Internal Roles

```
SUPER_ADMIN

SALES_HEAD

SALES_MANAGER

SALES_EXECUTIVE

PLATFORM_SUPPORT
```

## External Roles

```
BANK_HR_HEAD

BANK_TECH_ADMIN

BANK_BOARD_DIRECTOR

BANK_REGIONAL_MANAGER

BANK_BRANCH_MANAGER

BANK_AUDITOR
```

These are system roles:

```
role_origin = SYSTEM
```

Custom roles created later should use:

```
role_origin = CUSTOM
```

* * *

# 7\. Recommended Role Category Values

```
INTERNAL
EXTERNAL
```

### `INTERNAL`

Role intended primarily for platform/internal users.

Examples:

```
SUPER_ADMIN
SALES_HEAD
SALES_MANAGER
SALES_EXECUTIVE
PLATFORM_SUPPORT
```

### `EXTERNAL`

Role intended for tenant/bank users.

Examples:

```
BANK_HR_HEAD
BANK_TECH_ADMIN
BANK_BOARD_DIRECTOR
BANK_REGIONAL_MANAGER
BANK_BRANCH_MANAGER
BANK_AUDITOR
```

Role category describes the intended role population.

It does **not** define authorization scope.

For example:

```
BANK_HR_HEAD
    → EXTERNAL
```

but the tenant in which a specific HR Head operates belongs to:

```
user_role_assignment_scopes
```

not to `roles`.

* * *

# 8\. Recommended Role Origin Values

```
SYSTEM
CUSTOM
```

### `SYSTEM`

Role defined and seeded by the platform.

Examples:

```
SUPER_ADMIN
BANK_HR_HEAD
BANK_AUDITOR
```

System role codes should be treated as stable platform identifiers.

### `CUSTOM`

Role created through the Authorization administration capability.

Example:

```
BANK_FINANCE_REVIEWER
```

Custom roles use exactly the same:

```
role_permissions
user_role_assignments
user_role_assignment_scopes
role_assignment_rules
```

as system roles.

No separate authorization engine should exist for custom roles.

* * *

# 9\. Recommended Role Status Values

Initial values:

```
ACTIVE
INACTIVE
```

### `ACTIVE`

The role is available for normal Authorization use.

An active role may:

```
Have permissions
Be assigned to users
Participate in role-assignment rules
Be evaluated by Authorization
```

### `INACTIVE`

The role remains historically available but should no longer be usable for new authorization decisions according to policy.

An inactive role should normally:

```
Not be assigned to new users

Not grant effective permissions

Not participate as an assignable target role
```

Existing role-assignment history should remain preserved.

The exact handling of existing assignments when a role becomes inactive must be performed through controlled Authorization logic.

* * *

# 10\. Why Role Codes Are Required

`role_code` is the stable machine-readable identifier.

Example:

```
role_code = BANK_HR_HEAD
role_name = Bank HR Head
```

Application code, configuration, migrations and seed scripts may refer to:

```
BANK_HR_HEAD
```

rather than a display label.

Display names can evolve:

```
Bank HR Head
    ↓
Bank HR Administrator
```

without changing the stable role identity.

Therefore:

```
role_code
```

should normally be immutable after creation.

* * *

# 11\. Role Code Naming Convention

Recommended format:

```
UPPER_SNAKE_CASE
```

Examples:

```
SUPER_ADMIN

SALES_MANAGER

BANK_BRANCH_MANAGER

BANK_FINANCE_REVIEWER
```

Avoid codes such as:

```
Role1

HR Head

bank-manager

1234
```

Role codes should be:

- Stable

- Machine readable

- Human understandable

- Globally unique

- Independent from database IDs

* * *

# 12\. Why `role_name` Is Separate From `role_code`

The role code is technical:

```
BANK_BOARD_DIRECTOR
```

The role name is presentation-oriented:

```
Bank Board of Director
```

This allows the UI to display friendly names without coupling application behavior to display text.

Never implement:

```
if (role.roleName === 'Bank HR Head') {
  ...
}
```

The display name must not be treated as a security identifier.

* * *

# 13\. Why Tenant Is Not Stored in `roles`

Do not add:

```
tenant_id
region_id
branch_id
```

to `roles`.

For example:

```
BANK_HR_HEAD
```

is a reusable role definition.

The same role may be assigned as:

```
User A
    → BANK_HR_HEAD
    → BANK_A

User B
    → BANK_HR_HEAD
    → BANK_B
```

The role definition remains the same.

Only the assignment scope differs.

Therefore:

```
roles
    → WHAT named role exists

user_role_assignments
    → WHO has the role

user_role_assignment_scopes
    → WHERE that role applies
```

This distinction is fundamental.

* * *

# 14\. Why Permissions Are Not Stored Directly in `roles`

Do not store:

```
permissions_json

permission_codes

permission_ids_csv
```

inside the `roles` table.

The relationship is:

```
roles
   │
   │ 1
   ▼
role_permissions
   │
   │ N
   ▼
permissions
```

This provides:

- Referential integrity

- Dynamic permission assignment

- Efficient permission queries

- Auditable permission changes

- Versioning

- Proper many-to-many relationships

* * *

# 15\. Why User IDs Are Not Stored in `roles`

A role can be assigned to many users.

A user can have multiple roles.

Therefore:

```
users
   N
   ↕
   N
roles
```

The many-to-many relationship belongs in:

```
user_role_assignments
```

Do not add:

```
user_id
```

to `roles`.

* * *

# 16\. System Roles vs Custom Roles

System roles are created through:

```
Platform Seed / Migration
```

Custom roles are created through:

```
Authorized Administration
```

For example:

```
SUPER_ADMIN
role_origin = SYSTEM
```

while:

```
BANK_FINANCE_REVIEWER
role_origin = CUSTOM
```

Both roles participate in the same Authorization model.

The difference is primarily lifecycle/governance.

System roles should receive stronger protection against destructive modification.

* * *

# 17\. Protected Roles

Certain roles require additional safeguards.

The initial obvious example is:

```
SUPER_ADMIN
```

which should have:

```
is_protected = 1
```

Protected-role rules may include:

```ruby
Cannot be deleted

Cannot have role_code changed

Cannot be arbitrarily deactivated

Critical permission changes require validation

Platform must retain at least one valid Super Admin path

Changes require enhanced audit
```

`is_protected` must not mean:

```
Automatically authorized for everything
```

Authorization should still use explicit permission/policy behavior according to the platform design.

Protection controls **role administration**, not ordinary business authorization.

* * *

# 18\. Read-Only Roles

Read-only behavior must not be represented using fields such as:

```
is_read_only
```

inside `roles`.

For example:

```
PLATFORM_SUPPORT
BANK_AUDITOR
```

are initially intended to be read-only-oriented roles.

That should be achieved through assigned permissions:

```
BANK_AUDITOR
    ↓
DASHBOARD.READ
REPORT.READ
AUDIT.READ
```

without:

```
USER.UPDATE
USER.DELETE
TENANT.UPDATE
```

Therefore:

```
Read-only
    =
Permission configuration
```

not a special role-table behavior.

* * *

# 19\. `permission_version`

`permission_version` is used to help make role-permission changes effective quickly.

Initial value:

```
1
```

Suppose:

```
BANK_HR_HEAD

permission_version = 5
```

and the role currently has:

```
USER.READ
USER.INVITE
USER.UPDATE
USER.DELETE
```

Super Admin removes:

```
USER.DELETE
```

The transaction should conceptually perform:

```
Delete role_permissions mapping
        ↓
Increment roles.permission_version
        ↓
5 → 6
        ↓
Invalidate affected Authorization cache
```

The next Authorization evaluation should therefore use the updated permission set.

This allows permission changes to take effect without requiring:

```
User logout
Session recreation
Refresh-token revocation
```

Authentication and Authorization remain independent.

* * *

# 20\. Permission Version Is Not a Business Permission

`permission_version` must never be interpreted as:

```
Role seniority

Role hierarchy

Security clearance

Permission count
```

It exists only for:

```
Authorization cache/version coordination
```

For example:

```
permission_version = 12
```

does not mean the role is more privileged than:

```
permission_version = 4
```

It only means its permission configuration has changed more times.

* * *

# 21\. Permission Change Flow

Conceptually:

```
Super Admin opens Authorization management
        ↓
Select BANK_HR_HEAD
        ↓
Current permissions loaded
        ↓
Remove USER.DELETE
        ↓
Authorization validates protected-policy constraints
        ↓
Update role_permissions
        ↓
Increment permission_version
        ↓
Invalidate Authorization cache
        ↓
Write audit event
        ↓
Future checks no longer grant USER.DELETE
```

The role itself remains:

```
ACTIVE
```

and assigned users remain authenticated.

* * *

# 22\. Custom Role Creation Flow

Future custom-role creation may follow:

```
Super Admin
    ↓
Create Role
    ↓
role_code = BANK_FINANCE_REVIEWER
role_name = Bank Finance Reviewer
role_category = EXTERNAL
role_origin = CUSTOM
status = ACTIVE
permission_version = 1
    ↓
Assign system-defined permissions
    ↓
Configure role-assignment rules
    ↓
Role becomes available for assignment
```

Permission definitions remain system-controlled.

Custom-role creation does **not** mean custom permission creation.

* * *

# 23\. Permission Definitions Remain System-Controlled

The Authorization model distinguishes:

```
Role
```

from:

```
Permission Definition
```

Super Admin may:

```
Create custom roles
Assign available permissions
Remove available permissions
```

but should not create arbitrary permission codes that application code does not understand.

For example:

```
USER.INVITE
```

is meaningful because backend and frontend components understand the capability.

An arbitrary permission such as:

```
MAGIC.DO.SOMETHING
```

has no value unless the application explicitly implements it.

Therefore:

```
Permissions
    → system-defined

Roles
    → system-defined + custom

Role-Permission Assignment
    → administratively configurable
```

* * *

# 24\. Multiple Roles Per User

The platform explicitly supports multiple roles per user.

Example:

```
User U100
 │
 ├── BANK_BOARD_DIRECTOR
 │
 └── BANK_REGIONAL_MANAGER
```

These roles are not stored in the `users` or `roles` row itself.

They are represented through:

```
user_role_assignments
```

Each assignment may then have its own scopes.

Example:

```
U100
 │
 ├── BANK_BOARD_DIRECTOR
 │       └── BANK_A
 │
 └── BANK_REGIONAL_MANAGER
         ├── BANK_A / WEST
         └── BANK_A / NORTH
```

* * *

# 25\. Role Hierarchy

Organizational seniority should not automatically imply permission inheritance.

For example, do not assume:

```
SUPER_ADMIN
    ↓ inherits
SALES_HEAD
    ↓ inherits
SALES_MANAGER
    ↓ inherits
SALES_EXECUTIVE
```

unless an explicit future requirement introduces role inheritance.

Our current design uses:

```
Role
    ↓
Explicit Role-Permission Mappings
```

This keeps authorization behavior predictable and auditable.

No `parent_role_id` is therefore required in the current `roles` table.

* * *

# 26\. Default-Deny Model

Authorization follows a default-deny model.

A role does not automatically grant access simply because it exists.

Access requires:

```
Active Role Assignment
        +
Active Role
        +
Required Permission
        +
Valid Assignment Scope
        +
Applicable Policy / Rule
```

If the required authorization cannot be established:

```
DENY
```

No explicit deny permission records are required in the initial design.

* * *

# 27\. Role Deactivation

A role should normally not be physically deleted merely because it is no longer used.

Preferred lifecycle:

```
ACTIVE
    ↓
INACTIVE
```

A role becoming `INACTIVE` should trigger controlled Authorization processing such as:

```
Stop new assignments

Stop effective permission grants

Invalidate relevant Authorization cache

Preserve historical assignments

Write audit event
```

The exact handling must be performed through Authorization application logic.

Do not perform:

```sql
UPDATE roles
SET status = 'INACTIVE'
```

manually in production without running the required authorization workflow.

Deactivation increments permission\_version and advances row\_version in the same transaction. The protected SUPER\_ADMIN definition cannot be deactivated, and an Activate request on a protected role is refused (409/2019; 3.5.2.0 §9 item 12, B10). Non-protected SYSTEM roles may be deactivated through 3.5.2.6 after a Sales impact assessment where applicable (3.5.2.0 §9 items 18–19).

* * *

# 28\. Physical Deletion

System roles must not be physically deleted during normal operation.

Custom roles should also normally be retained and deactivated rather than physically deleted if:

```
Historical assignments exist
Audit references exist
Authorization history depends on the role
```

For example, avoid:

```sql
DELETE FROM roles
WHERE role_id = @RoleId;
```

Prefer:

```
status = INACTIVE
```

Historical audit data must remain understandable.

* * *

# 29\. Recommended Constraints

## Unique Role Code

```
CREATE UNIQUE INDEX UX_roles_role_code
ON roles(role_code);
```

Role codes must be globally unique.

* * *

## Permission Version

```
CHECK (permission_version >= 1)
```

* * *

## Role Category

Conceptually:

```
CHECK (
    role_category IN (
        'INTERNAL',
        'EXTERNAL'
    )
);
```

* * *

## Role Origin

Conceptually:

```
CHECK (
    role_origin IN (
        'SYSTEM',
        'CUSTOM'
    )
);
```

* * *

## Status

Conceptually:

```
CHECK (
    status IN (
        'ACTIVE',
        'INACTIVE'
    )
);
```

Where constants are enforced primarily through application code, equivalent validation must still be maintained consistently.

* * *

# 30\. Recommended Indexes

## Role Code Lookup

```
CREATE UNIQUE INDEX UX_roles_role_code
ON roles(role_code);
```

This supports fast machine-code resolution.

* * *

## Active Role Listing

```
CREATE INDEX IX_roles_status
ON roles(status);
```

Useful for:

```
List assignable/active roles
```

* * *

## Category and Status

```
CREATE INDEX IX_roles_category_status
ON roles(
    role_category,
    status
);
```

Useful for administrative queries such as:

```
Show active external roles
```

* * *

## Origin and Status

Potentially:

```
CREATE INDEX IX_roles_origin_status
ON roles(
    role_origin,
    status
);
```

if system/custom role filtering is frequent.

Final indexes should be validated against actual production query patterns.

* * *

# 31\. Role Lookup Examples

Backend code should normally resolve by:

```
role_id
```

for relational operations.

Stable bootstrap/system-policy logic may resolve through:

```
role_code
```

Example:

```
BANK_HR_HEAD
    ↓
roles.role_code
    ↓
role_id
```

Do not use:

```
role_name
```

as the authorization key.

* * *

# 32\. Audit Requirements

All significant role lifecycle/configuration changes should produce Authorization audit events in the platform audit store.

Recommended events include:

```
AUTHORIZATION.ROLE_CREATED

AUTHORIZATION.ROLE_UPDATED

AUTHORIZATION.ROLE_ACTIVATED

AUTHORIZATION.ROLE_DEACTIVATED

AUTHORIZATION.ROLE_PERMISSION_CHANGED

AUTHORIZATION.ROLE_PROTECTED_CHANGE_ATTEMPTED
```

More specific permission events may be emitted from `role_permissions`, such as:

```
AUTHORIZATION.PERMISSION_GRANTED

AUTHORIZATION.PERMISSION_REVOKED
```

Audit context should include where applicable:

```
role_id

role_code

role_origin

role_category

actor_user_id

session_id

device_id

old values

new values

permission_version

timestamp

IP address

correlation_id

result

failure reason
```

Protected-role changes should receive particularly strong audit coverage.

* * *

# 33\. Security Classification

| Property | Classification |
| --- | --- |
| `role_id` | Internal |
| `role_code` | Internal / Authorization |
| `role_name` | Internal |
| `description` | Internal |
| `role_category` | Internal / Authorization |
| `role_origin` | Internal / Authorization |
| `status` | Confidential / Authorization |
| `is_protected` | Confidential / Security |
| `permission_version` | Confidential / Authorization |
| `created_at` | Internal / Audit |
| `created_by` | Internal / Audit |
| `updated_at` | Internal / Audit |
| `updated_by` | Internal / Audit |
| `row_version` | Internal |

The table does not contain authentication secrets, but unauthorized modifications can materially affect platform access.

Write access must therefore be tightly controlled.

* * *

# 34\. Developer Guidelines

### 34.1 Never authorize directly from role name

Avoid:

```
if (user.roleName === 'Super Admin') {
  allow();
}
```

Authorization must use the centralized Authorization capability.

* * *

### 34.2 Avoid hard-coded role-based business rules

Do not implement:

```
if (
  role === 'SUPER_ADMIN' ||
  role === 'SALES_HEAD' ||
  role === 'SALES_MANAGER'
) {
  createTenant();
}
```

Instead:

```
Required Permission:
TENANT.CREATE
```

Authorization evaluates the actor's effective permissions and scope.

* * *

### 34.3 Role codes are immutable identifiers

Once created:

```
BANK_HR_HEAD
```

should not casually become:

```
BANK_HR_ADMIN
```

because role codes may be referenced by:

```
Seed scripts
Migrations
Policy rules
Tests
Audit history
Role assignment rules
Operational tooling
```

Changing a system role code should be treated as a controlled migration.

* * *

### 34.4 Display names may change

Changing:

```
Bank HR Head
```

to another approved display name is different from changing:

```
BANK_HR_HEAD
```

Do not couple authorization logic to `role_name`.

* * *

### 34.5 Do not put permissions directly in this table

Use:

```
role_permissions
```

for the many-to-many relationship.

* * *

### 34.6 Do not put user assignments in this table

Use:

```
user_role_assignments
```

* * *

### 34.7 Do not put tenant/region/branch scope in this table

Use:

```
user_role_assignment_scopes
```

Roles are reusable definitions.

Scopes belong to individual assignments.

* * *

### 34.8 Do not infer scope from role category

This is incorrect:

```
EXTERNAL role
    = one tenant
```

A user may hold external roles across multiple tenants.

Always evaluate actual assignment scopes.

* * *

### 34.9 Do not create an `is_read_only` role flag

Read-only behavior must result from:

```
Permissions
```

not a special role flag.

* * *

### 34.10 Increment `permission_version` atomically

Whenever the effective `role_permissions` mapping changes:

```
Update role_permissions
        +
Increment roles.permission_version
```

should occur through a controlled transactional/application workflow.

Do not change permissions without updating the version/cache state.

* * *

### 34.11 Invalidate Authorization cache after permission changes

Updating SQL alone is insufficient if effective permissions are cached.

The workflow must ensure:

```
Database change
    ↓
Version change
    ↓
Cache invalidation
    ↓
Next Authorization check uses current state
```

* * *

### 34.12 Do not revoke Identity sessions just because role permissions changed

Normally:

```
Permission changed
        ↓
Authorization state changes
```

not:

```
Permission changed
        ↓
Identity session revoked
```

Authentication and Authorization are separate concerns.

* * *

### 34.13 Protect system roles

System roles must not be physically deleted through normal administrative APIs.

Protected roles require additional safeguards.

* * *

### 34.14 Custom roles must use system-defined permissions

Creating:

```
BANK_FINANCE_REVIEWER
```

is valid.

Creating arbitrary unsupported permissions from the custom-role UI is not.

* * *

### 34.15 Use optimistic concurrency

Administrative role editing should respect:

```
row_version
```

to prevent one Super Admin from silently overwriting another administrator's changes.

* * *

### 34.16 Store timestamps in UTC

Use:

```
SYSUTCDATETIME()
```

for database-generated timestamps.

* * *

### 34.17 Audit all administrative mutations

Role configuration changes are security-sensitive and must be auditable.

* * *

### 34.18 Do not physically delete roles with historical references

Prefer:

```
status = INACTIVE
```

over deletion.

* * *

# 35\. Entity Relationships

```
roles
                             │
              ┌──────────────┼────────────────┐
              │              │                │
              ▼              ▼                ▼
      role_permissions  user_role_assignments  role_assignment_rules
              │              │
              ▼              ▼
         permissions   user_role_assignment_scopes
```

More explicitly:

```
roles
  │
  │ 1
  ▼
role_permissions
  │
  │ N
  ▼
permissions
```

and:

```
roles
  │
  │ 1
  ▼
user_role_assignments
  │
  │ 1
  ▼
user_role_assignment_scopes
```

and role delegation:

```
roles (assigner role)
      │
      ▼
role_assignment_rules
      │
      ▼
roles (target role)
```

The exact relationships of each child entity are documented on their respective pages.

* * *

# 36\. Example: Bank HR Head

Role definition:

```
role_code:
BANK_HR_HEAD

role_category:
EXTERNAL

role_origin:
SYSTEM

status:
ACTIVE
```

Role permissions may include:

```
USER.READ
USER.INVITE
USER.UPDATE
```

A specific user's assignment might be:

```
User U100
    ↓
BANK_HR_HEAD
    ↓
Tenant BANK_A
```

Another user may have:

```
User U200
    ↓
BANK_HR_HEAD
    ↓
Tenant BANK_B
```

The role definition is shared.

The scope is assignment-specific.

* * *

# 37\. Example: Platform Support

```
role_code:
PLATFORM_SUPPORT

role_category:
INTERNAL

role_origin:
SYSTEM
```

Initial permission configuration may be read-oriented:

```
TENANT.READ
USER.READ
DASHBOARD.READ
```

The role does not need:

```
is_read_only = true
```

Its effective behavior follows from its permission mappings.

* * *

# 38\. Example: Bank Auditor

```
role_code:
BANK_AUDITOR

role_category:
EXTERNAL

role_origin:
SYSTEM
```

Possible permissions:

```
DASHBOARD.READ
REPORT.READ
AUDIT.READ
```

Assignment:

```
User U300
    ↓
BANK_AUDITOR
    ↓
BANK_A
```

Result:

```
Read permitted resources in BANK_A
        ↓
Potentially ALLOW

Access BANK_B
        ↓
DENY by scope

Write operation
        ↓
DENY because required permission absent
```

This demonstrates:

```
Permission = WHAT

Scope = WHERE
```

* * *

# 39\. Example: Custom Role

Super Admin creates:

```
BANK_FINANCE_REVIEWER
```

The resulting row:

```
role_code = BANK_FINANCE_REVIEWER
role_name = Bank Finance Reviewer
role_category = EXTERNAL
role_origin = CUSTOM
status = ACTIVE
permission_version = 1
```

Super Admin then assigns available system permissions such as:

```
DASHBOARD.READ
REPORT.READ
FINANCIAL_KPI.READ
```

The custom role can subsequently participate in:

```
role_permissions

user_role_assignments

user_role_assignment_scopes

role_assignment_rules
```

exactly like a system role.

* * *

# 40\. Entity Summary

```
Entity:
roles

Module:
Authorization

Data Store:
SQL

Purpose:
Defines system and custom Authorization roles available across the platform

Primary Key:
role_id

Machine Identifier:
role_code

Supports System Roles:
Yes

Supports Custom Roles:
Yes

Supports Internal Roles:
Yes

Supports External Roles:
Yes

Stores Users:
No

Stores Permissions Directly:
No

Stores Tenant Scope:
No

Stores Region Scope:
No

Stores Branch Scope:
No

Supports Dynamic Permission Assignment:
Yes — through role_permissions

Supports Immediate Permission Change Propagation:
Yes — through permission_version + Authorization cache invalidation

Supports Read-Only Roles:
Yes — through permission configuration

Supports Multiple Users per Role:
Yes — through user_role_assignments

Supports Multiple Roles per User:
Yes — through user_role_assignments

Physical Delete:
Normally No

Audit Required:
Yes

Optimistic Concurrency:
Yes

Authorization Cache Integration:
Yes
```

* * *

# 41\. Final Principle

The `roles` entity should represent:

```
A named Authorization capability bundle
```

and nothing more.

The responsibility boundaries are:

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
    → WHO may assign the role?
```

Keeping these concepts separate allows the Authorization module to remain:

```
Generic
Configurable
Multi-role
Multi-tenant
Scope-aware
Custom-role capable
Default-deny
Auditable
Dynamically updateable
```

without coupling role definitions to users, tenants, Identity sessions, or frontend behavior.
