---
pageId: "78544921"
title: "3.6.2.2. Permissions"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-11-01T12:31:02.152Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/78544921/3.6.2.2.+Permissions"
parentId: "78577665"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.2. RBAC & Authorization"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.2.2. Permissions

|  |
| --- |

# Entity: `permissions`

# 1\. Entity Name

`permissions`

* * *

# 2\. Purpose

The `permissions` entity defines the individual business capabilities understood by the platform.

A permission answers:

```text
WHAT operation may be performed?
```

Examples:

```
TENANT.CREATE

TENANT.READ

USER.READ

USER.INVITE

USER.UPDATE

USER.DELETE

REPORT.READ

REPORT.EXPORT

DASHBOARD.READ
```

Permissions are the fundamental authorization capabilities used by:

```
Backend API authorization

Frontend capability projection

Role configuration

Authorization audit

Administrative permission management
```

The relationship is:

```
Permission
    ↓
Assigned to Role
    ↓
Role assigned to User
    ↓
Scope applied to Role Assignment
    ↓
Effective Authorization
```

The `permissions` entity deliberately does **not** store:

```
Roles

Users

Tenant IDs

Region IDs

Branch IDs

Assignment scopes
```

Those relationships are maintained in dedicated Authorization entities.

* * *

# 3\. Important Design Principle

Permissions are **system-defined capabilities**.

Super Admin may:

```
Assign existing permissions to roles

Remove permissions from roles

Review available permissions
```

but Super Admin should not arbitrarily create new permission codes through the administrative UI.

Why?

Because a permission is useful only if application components understand it.

For example:

```
USER.INVITE
```

has meaning because:

```
Backend APIs check USER.INVITE

Frontend controls may check USER.INVITE

Authorization engine can evaluate USER.INVITE
```

But a newly invented permission such as:

```
MAGIC.DO.SOMETHING
```

has no effect unless application code has explicitly implemented that capability.

Therefore:

```
Permission Definitions
        ↓
Owned by Platform/Application Releases

Role-Permission Assignment
        ↓
Configurable by Authorized Administrators
```

* * *

# 4\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `permission_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable internal identifier for the permission |
| `permission_code` | `VARCHAR` | 150 | No | No | — | Yes | No | — | Stable machine-readable permission identifier such as `USER.INVITE` |
| `permission_name` | `NVARCHAR` | 150 | No | No | — | No | No | — | Human-readable permission name displayed in administrative interfaces |
| `description` | `NVARCHAR` | 500 | No | No | — | No | Yes | `NULL` | Business/technical explanation of the capability |
| `resource_code` | `VARCHAR` | 100 | No | No | — | No | No | — | Logical resource/domain to which the permission applies, such as `USER`, `TENANT`, `REPORT` |
| `action_code` | `VARCHAR` | 100 | No | No | — | No | No | — | Business action represented by the permission, such as `READ`, `CREATE`, `INVITE`, `EXPORT` |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `ACTIVE` | Current lifecycle status of the permission |
| `is_sensitive` | `BIT` | 1 | No | No | — | No | No | `0` | Indicates whether use/assignment of the permission requires enhanced security/audit consideration |
| `requires_step_up_mfa` | `BIT` | 1 | No | No | — | No | No | `0` | Indicates whether the permission requires fresh/recent MFA assurance before the protected operation may proceed |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when permission definition was created |
| `created_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User responsible for creation where applicable; normally NULL for application-seeded permissions |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when permission metadata was last modified |
| `updated_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who last modified allowed permission metadata |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency control |

* * *

# 5\. Example Records

| permission\_id | permission\_code | permission\_name | resource\_code | action\_code | status | is\_sensitive | requires\_step\_up\_mfa |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `P100...0001` | `TENANT.CREATE` | Create Tenant | `TENANT` | `CREATE` | `ACTIVE` | 1 | 1 |
| `P100...0002` | `TENANT.READ` | Read Tenant | `TENANT` | `READ` | `ACTIVE` | 0 | 0 |
| `P100...0003` | `TENANT.UPDATE` | Update Tenant | `TENANT` | `UPDATE` | `ACTIVE` | 1 | 0 |
| `P200...0001` | `USER.READ` | Read User | `USER` | `READ` | `ACTIVE` | 0 | 0 |
| `P200...0002` | `USER.INVITE` | Invite User | `USER` | `INVITE` | `ACTIVE` | 1 | 0 |
| `P200...0003` | `USER.UPDATE` | Update User | `USER` | `UPDATE` | `ACTIVE` | 1 | 1 |
| `P200...0004` | `USER.DELETE` | Delete / Deactivate User | `USER` | `DELETE` | `ACTIVE` | 1 | 0 |
| `P300...0001` | `DASHBOARD.READ` | View Dashboard | `DASHBOARD` | `READ` | `ACTIVE` | 0 | 0 |
| `P400...0001` | `REPORT.READ` | View Report | `REPORT` | `READ` | `ACTIVE` | 0 | 0 |
| `P400...0002` | `REPORT.EXPORT` | Export Report | `REPORT` | `EXPORT` | `ACTIVE` | 1 | 1 |
| `P500...0001` | `AUTHORIZATION.ROLE.READ` | Read Roles | `AUTHORIZATION_ROLE` | `READ` | `ACTIVE` | 0 | 0 |
| `P500...0002` | `AUTHORIZATION.ROLE.UPDATE` | Update Role | `AUTHORIZATION_ROLE` | `UPDATE` | `ACTIVE` | 1 | 1 |
| `P500...0003` | `AUTHORIZATION.PERMISSION.GRANT` | Grant Permission | `AUTHORIZATION_PERMISSION` | `GRANT` | `ACTIVE` | 1 | 1 |
| `P500...0004` | `AUTHORIZATION.PERMISSION.REVOKE` | Revoke Permission | `AUTHORIZATION_PERMISSION` | `REVOKE` | `ACTIVE` | 1 | 1 |

The exact permission catalogue will expand as additional platform modules are designed.

* * *

# 6\. Permission Code Naming Convention

Recommended format:

```
<RESOURCE>.<ACTION>
```

Examples:

```
TENANT.CREATE

TENANT.READ

USER.INVITE

REPORT.EXPORT
```

For Authorization administrative capabilities, an additional namespace level may be useful:

```
AUTHORIZATION.ROLE.READ

AUTHORIZATION.ROLE.UPDATE

AUTHORIZATION.PERMISSION.GRANT

AUTHORIZATION.PERMISSION.REVOKE
```

The goal is consistency and clarity.

Permission codes should be:

```
Stable

Globally unique

Machine-readable

Human-understandable

Independent of API routes

Independent of frontend labels
```

* * *

# 7\. Resource Code

`resource_code` identifies the logical business/resource area.

Examples:

```
TENANT

USER

DASHBOARD

REPORT

AUTHORIZATION_ROLE

AUTHORIZATION_PERMISSION
```

This field allows permissions to be grouped in administration screens.

For example:

```
User Management

USER.READ
USER.INVITE
USER.UPDATE
USER.DELETE
```

or:

```
Reporting

REPORT.READ
REPORT.EXPORT
```

`resource_code` is descriptive/grouping metadata.

The authoritative permission identifier remains:

```
permission_code
```

* * *

# 8\. Action Code

`action_code` represents the operation performed against the resource.

Common actions may include:

```
CREATE

READ

UPDATE

DELETE
```

But Authorization should not force every business capability into CRUD.

Business-specific verbs are valid and encouraged where clearer.

Examples:

```
INVITE

EXPORT

ACTIVATE

SUSPEND

REVOKE

GRANT
```

Therefore:

```
USER.INVITE
```

is preferable to forcing invitation into:

```
USER.CREATE
```

if those operations represent different business capabilities.

* * *

# 9\. Permission Code vs API Route

Permissions must not be defined using HTTP routes as their primary identity.

Avoid:

```
POST_/api/v1/users/invitations
```

or:

```
DELETE_/api/v1/users/{id}
```

Instead:

```
USER.INVITE

USER.DELETE
```

The API may map to the permission:

```
POST /identity/invitations
        ↓
USER.INVITE
```

If the route later changes:

```
POST /user-management/users/invite
```

the business permission remains:

```
USER.INVITE
```

This keeps Authorization independent from transport/API structure.

* * *

# 10\. Permission vs HTTP Method

HTTP methods may help determine the required permission, but they are not the permission themselves.

Example:

| API | HTTP Method | Permission |
| --- | --- | --- |
| `/tenants` | `POST` | `TENANT.CREATE` |
| `/tenants/{id}` | `GET` | `TENANT.READ` |
| `/users` | `GET` | `USER.READ` |
| `/identity/invitations` | `POST` | `USER.INVITE` |
| `/users/{id}` | `PATCH` | `USER.UPDATE` |
| `/users/{id}` | `DELETE` | `USER.DELETE` |

Backend controllers/guards should express:

```
Required Permission
```

rather than infer authorization only from URL + method.

* * *

# 11\. Permission Definitions Are System-Owned

Permissions should normally be introduced through:

```
Application Release

Database Migration

Seed Script
```

For example, when the Reporting module introduces export functionality:

```
REPORT.EXPORT
```

may be added as a seeded permission definition.

Super Admin then decides which roles receive it.

This separation is:

```
Engineering
    → defines capability

Super Admin
    → configures which roles receive capability
```

* * *

# 12\. Why Custom Permissions Are Not Supported Initially

The platform supports:

```
Custom Roles
```

but does not initially support:

```
Arbitrary Custom Permissions
```

Why?

Suppose Super Admin creates:

```
REPORT.PRINT_CONFIDENTIAL
```

but no backend or frontend feature checks this permission.

Then the permission has no operational effect.

Therefore custom permissions require application implementation and should be introduced through the software-delivery lifecycle.

* * *

# 13\. Permission Lifecycle

Recommended values:

```
ACTIVE

INACTIVE
```

### `ACTIVE`

The permission may:

```
Be assigned to roles

Participate in Authorization evaluation

Appear in administrative capability lists
```

### `INACTIVE`

The permission definition remains historically available but should not be used for new role configuration.

An inactive permission should normally:

```
Not grant effective access

Not be assignable to new roles
```

Existing mappings should be handled through controlled Authorization migration/deactivation logic.

* * *

# 14\. Permission Deactivation

Permission definitions should not normally be physically deleted once used.

Preferred lifecycle:

```
ACTIVE
    ↓
INACTIVE
```

Example:

```
LEGACY_REPORT.EXPORT
```

may become obsolete after a feature replacement.

Instead of deleting the permission:

```
status = INACTIVE
```

This preserves:

```
Historical role mappings

Audit references

Migration traceability
```

* * *

# 15\. Why Permission Definitions Should Not Store Role IDs

A permission may belong to many roles.

Example:

```
USER.READ
```

may belong to:

```
SUPER_ADMIN

SALES_HEAD

SALES_MANAGER

BANK_HR_HEAD

BANK_AUDITOR
```

Therefore:

```
permissions
    N
    ↕
    N
roles
```

The mapping belongs in:

```
role_permissions
```

Do not add:

```
role_id
```

to `permissions`.

* * *

# 16\. Why Permission Definitions Should Not Store User IDs

Users receive permissions indirectly through roles.

The model is:

```
User
    ↓
Role Assignment
    ↓
Role
    ↓
Role Permission
    ↓
Permission
```

Therefore users should not normally receive direct permission records in the current design.

Do not add:

```
user_id
```

to `permissions`.

* * *

# 17\. No Direct User Permissions in Current Design

Our current Authorization model intentionally uses:

```
User
    ↓
Role(s)
    ↓
Permission(s)
```

rather than:

```
User
    ↓
Direct Permission
```

This keeps authorization administration predictable.

For example:

```
U100
    → BANK_HR_HEAD
    → USER.INVITE
```

rather than:

```
U100
    → USER.INVITE directly
```

If a unique permission combination is required in the future, a custom role should normally be created.

Example:

```
BANK_FINANCE_REVIEWER
```

with the required permission set.

* * *

# 18\. Permission and Scope Are Separate

A permission answers:

```
WHAT?
```

Scope answers:

```
WHERE?
```

Example:

```
Permission:
USER.READ

Scope:
BANK_A
```

means:

```
Read eligible users in BANK_A
```

It does not imply:

```
Read users in every tenant
```

Therefore permissions must not contain:

```
tenant_id

region_id

branch_id

scope_type
```

Scope belongs to:

```
user_role_assignment_scopes
```

* * *

# 19\. Example: Same Permission, Different Scope

Consider two users:

```
User U100
Role = BANK_HR_HEAD
Scope = BANK_A

User U200
Role = BANK_HR_HEAD
Scope = BANK_B
```

Both receive:

```
USER.READ
```

through the same role.

Authorization result:

```
U100 → BANK_A user
ALLOW

U100 → BANK_B user
DENY
```

The permission definition itself never changes.

* * *

# 20\. Sensitive Permissions

Some permissions are higher risk than others.

Examples:

```text
TENANT.CREATE

USER.DELETE

REPORT.EXPORT

AUTHORIZATION.ROLE.UPDATE

AUTHORIZATION.PERMISSION.GRANT

AUTHORIZATION.PERMISSION.REVOKE
```

These may use:

```
is_sensitive = 1
```

This flag is classification/governance metadata and may support:

```
Administrative warnings

Enhanced audit

Security monitoring

Additional policy review
```

`is_sensitive` does **not** itself require MFA.

Step-up MFA is controlled separately through:

```
requires_step_up_mfa
```

This distinction is intentional because:

```
Sensitive Operation
    ≠
Always Requires Step-Up MFA
```

Some sensitive capabilities may require enhanced monitoring without requiring a new MFA challenge every time.

* * *

# 21\. Step-Up MFA for Sensitive Permissions

A permission may explicitly require stronger/recent authentication assurance through:

```text
requires_step_up_mfa = 1
```

Example:

```
permission_code:
AUTHORIZATION.PERMISSION.GRANT

is_sensitive:
1

requires_step_up_mfa:
1
```

Authorization first determines whether the actor is entitled to perform the operation.

Conceptually:

```
Authenticated Principal
        ↓
Permission Check
        ↓
Scope / Policy Check
        ↓
requires_step_up_mfa?
        │
        ├── No
        │     ↓
        │   Continue
        │
        └── Yes
              ↓
        Recent acceptable MFA proof exists?
              │
              ├── Yes → Continue
              │
              └── No
                    ↓
              Trigger MFA Challenge
                    ↓
              purpose = SENSITIVE_OPERATION
                    ↓
              MFA Verified
                    ↓
              Continue protected operation
```

Step-up MFA must occur only after basic authorization has succeeded.

For example, a user who does not have:

```
AUTHORIZATION.PERMISSION.GRANT
```

must receive:

```
403 Forbidden
```

rather than being prompted for MFA for an operation they are not authorized to perform.

The MFA challenge therefore strengthens authentication assurance but does not grant authorization.

* * *

# 22\. `requires_step_up_mfa`

`requires_step_up_mfa` explicitly identifies permissions that require fresh/recent MFA assurance before execution.

This is different from normal login MFA.

A user may already have authenticated using:

```text
PASSWORD + MFA
```

when the session was created.

However, a high-risk action may require the platform to confirm that MFA was completed recently enough.

Conceptually:

```
Login MFA completed
        ↓
User remains authenticated
        ↓
Several hours later
        ↓
User attempts high-risk operation
        ↓
Permission requires step-up MFA
        ↓
Previous MFA too old
        ↓
New MFA challenge required
```

The step-up MFA challenge should use the existing Identity MFA capability:

```
mfa_challenges.purpose = SENSITIVE_OPERATION
```

Authorization owns the policy decision:

```
This permission requires step-up MFA
```

Identity owns:

```
Create challenge
Deliver OTP
Validate OTP
Record successful MFA proof
```

This preserves the module boundary:

```
Authorization
    → decides whether stronger assurance is required

Identity
    → performs MFA
```

* * *

# 23\. Frontend Capability Projection

Permissions should also serve as stable capability identifiers for the frontend.

Example effective permission response:

```json
{
  "permissions": [
    "USER.READ",
    "USER.INVITE",
    "USER.UPDATE",
    "DASHBOARD.READ"
  ]
}
```

The frontend may use these to determine:

```
Navigation visibility

Page access

CTA visibility

Row actions
```

Example:

```
USER.READ
    → Show User Management

USER.INVITE
    → Show Invite User

USER.DELETE
    → Show Delete Action
```

However:

> Frontend permission checks are UX controls only.

Backend Authorization remains authoritative.

* * *

# 24\. Backend Authorization Example

Protected endpoint:

```
POST /identity/invitations
```

Requires:

```
USER.INVITE
```

Authorization flow:

```
AuthenticatedPrincipal
        ↓
Resolve effective authorization
        ↓
Required permission present?
        ↓
Scope / policy valid?
        ↓
requires_step_up_mfa?
        │
        ├── No → ALLOW
        │
        └── Yes
              ↓
        Recent MFA proof valid?
              │
              ├── Yes → ALLOW
              └── No  → STEP_UP_MFA_REQUIRED
```

The controller should not directly inspect role names.

* * *

# 25\. Default-Deny Behavior

Permission evaluation follows:

```
Permission explicitly granted through valid active role
        ↓
Potential ALLOW
```

If not:

```
Required Permission Missing
        ↓
DENY
```

We do not need an explicit:

```
DENY
```

permission record in the current design.

* * *

# 26\. Permission Union Across Multiple Roles

A user may have multiple roles.

Example:

```
User U100

Role 1:
BANK_BOARD_DIRECTOR

Role 2:
BANK_REGIONAL_MANAGER
```

Effective permissions are generally derived from the union of permissions granted by applicable active role assignments, subject to scope.

Example:

```
BANK_BOARD_DIRECTOR:
DASHBOARD.READ
REPORT.READ

BANK_REGIONAL_MANAGER:
USER.READ
DASHBOARD.READ
```

Potential combined effective capabilities:

```
DASHBOARD.READ
REPORT.READ
USER.READ
```

But each permission must still be evaluated against the applicable assignment scope.

* * *

# 27\. Permission Changes and `roles.permission_version`

Permission changes occur through:

```
role_permissions
```

When a permission is added or removed:

```
Update role_permissions
        ↓
Increment roles.permission_version
        ↓
Invalidate affected Authorization cache
```

Example:

```
BANK_HR_HEAD
permission_version = 5
```

Remove:

```
USER.DELETE
```

then:

```
permission_version = 6
```

Already authenticated users do not need to log out.

Their effective Authorization should reflect the new permission set on the next applicable authorization evaluation/cache refresh.

* * *

# 28\. Permission Definition Changes vs Assignment Changes

These are different operations.

### Permission Definition Change

Example:

```
REPORT.EXPORT

Description changed
```

This affects permission metadata.

### Role-Permission Assignment Change

Example:

```
BANK_AUDITOR

REPORT.EXPORT added
```

This changes effective Authorization and therefore must:

```
Update role_permissions

Increment role.permission_version

Invalidate cache

Audit permission grant
```

The distinction should remain explicit.

* * *

# 29\. Permission Code Immutability

`permission_code` should normally be immutable after release.

For example:

```
USER.INVITE
```

should not casually become:

```
USER.SEND_INVITATION
```

because the code may be referenced in:

```
Backend guards

Frontend capability mappings

Tests

Seed scripts

Documentation

Audit records

Monitoring rules
```

Changing a permission code should be treated as a controlled migration.

* * *

# 30\. Human-Readable Permission Name

The display name may evolve.

Example:

```
permission_code:
USER.INVITE

permission_name:
Invite User
```

could later display as:

```
Send User Invitation
```

without changing:

```
USER.INVITE
```

Application security must not depend on `permission_name`.

* * *

# 31\. Recommended Initial Permission Areas

The exact catalogue will evolve module-by-module.

Initial logical areas may include:

```
TENANT

USER

DASHBOARD

REPORT

AUTHORIZATION_ROLE

AUTHORIZATION_PERMISSION

SESSION

DEVICE
```

Potential examples:

```
TENANT.CREATE
TENANT.READ
TENANT.UPDATE

USER.READ
USER.INVITE
USER.UPDATE
USER.DELETE

DASHBOARD.READ

REPORT.READ
REPORT.EXPORT

AUTHORIZATION.ROLE.READ
AUTHORIZATION.ROLE.CREATE
AUTHORIZATION.ROLE.UPDATE

AUTHORIZATION.PERMISSION.READ
AUTHORIZATION.PERMISSION.GRANT
AUTHORIZATION.PERMISSION.REVOKE

SESSION.READ
SESSION.REVOKE

DEVICE.READ
DEVICE.REVOKE
```

The catalogue should be extended only when the corresponding business capability is actually implemented.

## Active Clients permissions, 2026-11-01 (Built, slice 3)

note687e3d7e184apanel\_c1

**Built 2026-11-01 (Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Source: docs/decisions/2026-11-01-active-clients.md ("Constants", "Permissions and role grants", A13, A14, "Build log: slice 3"). Authorization gains five system permissions with resource code `SALES_CRM_CLIENT`, in `system-permission-code.ts` and `system-permission-catalogue.ts` (and the drift specs), seeded with no migration. `READ` is passive; the other four are sensitive with step-up MFA. Fresh baseline on feat/active-clients: 65 permissions (60 to 65). Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Built 2026-11-01 (Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Source: docs/decisions/2026-11-01-active-clients.md ("Constants", "Permissions and role grants", A13, A14, "Build log: slice 3"). Authorization gains five system permissions with resource code `SALES_CRM_CLIENT`, in `system-permission-code.ts` and `system-permission-catalogue.ts` (and the drift specs), seeded with no migration. `READ` is passive; the other four are sensitive with step-up MFA. Fresh baseline on feat/active-clients: 65 permissions (60 to 65). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

| permission\_code | resource\_code | action\_code | requires\_step\_up\_mfa | Used by |
| --- | --- | --- | --- | --- |
| `SALES_CRM.CLIENT.READ` | `SALES_CRM_CLIENT` | `READ` | 0 (passive read) | 3.5.11.27 to 3.5.11.30 (list, summary, filter options, details) |
| `SALES_CRM.CLIENT.INVITE_HR_ADMIN` | `SALES_CRM_CLIENT` | `INVITE_HR_ADMIN` | 1 | 3.5.11.31 Invite HR Admin and 3.5.11.32 Resend HR Admin Invitation |
| `SALES_CRM.CLIENT.UPDATE` | `SALES_CRM_CLIENT` | `UPDATE` | 1 | 3.5.11.33 Edit Client Details (Super Admin only) |
| `SALES_CRM.CLIENT.DEACTIVATE` | `SALES_CRM_CLIENT` | `DEACTIVATE` | 1 | 3.5.11.34 Deactivate Client (Super Admin only) |
| `SALES_CRM.CLIENT.RESTORE` | `SALES_CRM_CLIENT` | `RESTORE` | 1 | 3.5.11.35 Restore Client (Super Admin only) |

The design record does not state permission display names or the `is_sensitive` flag for these five permissions; both are to be decided at implementation. Super Admin-only operations also confirm the actual Super Admin inside the transaction (`PLATFORM_SUPER_ADMIN_AUTHORITY`), so a grant to another role would not widen them. The ownership rule for HR Admin invitation is Sales CRM's, not Authorization's. Role grants are on 3.6.2.3.

* * *

# 32\. Permission Catalogue Governance

Every new permission should answer:

```ruby
Which business capability does this represent?

Which backend operation checks it?

Which frontend capability may depend on it?

Which module owns the feature?

Does it require scope validation?

Is it security-sensitive?

What audit events apply?
```

Do not introduce permissions merely because:

```
There is an API endpoint
```

The permission should represent a meaningful authorization capability.

* * *

# 33\. Recommended Constraints

## Unique Permission Code

```
CREATE UNIQUE INDEX UX_permissions_permission_code
ON permissions(permission_code);
```

* * *

## Status Constraint

Conceptually:

```
CHECK (
    status IN (
        'ACTIVE',
        'INACTIVE'
    )
);
```

* * *

## Non-Empty Resource / Action

Application/database validation should ensure:

```
resource_code is not blank

action_code is not blank
```

* * *

# 34\. Recommended Indexes

## Permission Code Lookup

```
CREATE UNIQUE INDEX UX_permissions_permission_code
ON permissions(permission_code);
```

* * *

## Resource Listing

```
CREATE INDEX IX_permissions_resource_status
ON permissions(
    resource_code,
    status
);
```

Useful for:

```
Show active permissions under User Management
```

* * *

## Resource / Action Lookup

Potentially:

```
CREATE INDEX IX_permissions_resource_action
ON permissions(
    resource_code,
    action_code
);
```

This may assist administrative grouping/querying.

* * *

## Sensitive Permission Lookup

Potentially:

```
CREATE INDEX IX_permissions_sensitive_status
ON permissions(
    is_sensitive,
    status
);
```

only if security-administration queries justify it.

Final indexes should be validated against actual production query patterns.

* * *

# 35\. Audit Requirements

Significant permission-definition lifecycle changes should produce Authorization audit events.

Recommended events:

```
AUTHORIZATION.PERMISSION_CREATED

AUTHORIZATION.PERMISSION_UPDATED

AUTHORIZATION.PERMISSION_ACTIVATED

AUTHORIZATION.PERMISSION_DEACTIVATED
```

Role mapping changes should be audited separately through:

```
AUTHORIZATION.PERMISSION_GRANTED

AUTHORIZATION.PERMISSION_REVOKED
```

Audit context may include:

```
permission_id

permission_code

resource_code

action_code

is_sensitive

actor_user_id

session_id

device_id

old values

new values

timestamp

IP address

correlation_id

result

failure reason
```

Normal authorization evaluations should not necessarily create an audit event for every successful permission lookup unless required by audit policy.

Denied/high-risk operations may warrant dedicated Authorization audit events.

* * *

# 36\. Security Classification

| Property | Classification |
| --- | --- |
| `permission_id` | Internal |
| `permission_code` | Internal / Authorization |
| `permission_name` | Internal |
| `description` | Internal |
| `resource_code` | Internal / Authorization |
| `action_code` | Internal / Authorization |
| `status` | Confidential / Authorization |
| `is_sensitive` | Confidential / Security |
| `requires_step_up_mfa` | Confidential / Security / Authorization |
| `created_at` | Internal / Audit |
| `created_by` | Internal / Audit |
| `updated_at` | Internal / Audit |
| `updated_by` | Internal / Audit |
| `row_version` | Internal |

Permissions are not credential secrets.

However, unauthorized modification of the permission catalogue can materially affect application security.

Write access must therefore be tightly restricted.

* * *

# 37\. Developer Guidelines

### 37.1 Never use API routes as permission identifiers

Avoid:

```
POST_/users
```

Use:

```
USER.CREATE
```

or the appropriate business capability.

* * *

### 37.2 Never authorize by HTTP method alone

This is insufficient:

```
POST = allowed
```

Authorization must evaluate the required business permission.

* * *

### 37.3 Permission codes must be stable

Do not rename deployed permission codes casually.

Treat renaming as a migration.

* * *

### 37.4 Permission names are not security identifiers

Do not compare:

```
permission_name
```

in authorization code.

Use:

```
permission_code
```

* * *

### 37.5 Do not allow arbitrary permission creation from admin UI

Permission definitions are application/system-controlled.

Custom roles are configurable.

Custom permissions are not part of the initial model.

* * *

### 37.6 Do not store role relationships here

Use:

```
role_permissions
```

* * *

### 37.7 Do not store user relationships here

Use:

```
user_role_assignments
```

* * *

### 37.8 Do not store scope here

Do not add:

```
tenant_id
region_id
branch_id
scope_type
```

to permissions.

* * *

### 37.9 Keep permission and scope evaluation separate

Always think:

```
Permission
    → WHAT?

Scope
    → WHERE?
```

Both may be required for ALLOW.

* * *

### 37.10 Use business verbs where CRUD is insufficient

Prefer:

```
USER.INVITE
REPORT.EXPORT
SESSION.REVOKE
```

over forcing them into unrelated CRUD semantics.

* * *

### 37.11 Do not create direct user permissions initially

Use roles.

If a user needs a unique combination, create an appropriate custom role where justified.

* * *

### 37.12 Deactivate rather than physically delete

Historical authorization and audit references should remain understandable.

* * *

### 37.13 Treat sensitive permissions carefully

`is_sensitive = 1` may trigger additional audit/security policy but does not independently grant or deny access.

* * *

### 37.14 Backend remains authoritative

Frontend capability checks must never replace server-side Authorization.

* * *

### 37.15 Use optimistic concurrency

Administrative permission-definition updates should respect:

```
row_version
```

* * *

### 37.16 Store timestamps in UTC

Use:

```
SYSUTCDATETIME()
```

for database-generated timestamps.

* * *

### 37.17 Audit permission administration

Creation, modification, activation and deactivation of permission definitions should be auditable.

* * *

### 37.18 Do not infer step-up MFA from \`is\_sensitive\`

Avoid:

```typescript
if (permission.isSensitive) {
  requireMfa();
}
```

Use:

```
requires_step_up_mfa
```

as the explicit enforcement flag.

`is_sensitive` is classification metadata.

* * *

### 37.19 Step-up MFA must not bypass Authorization

MFA success does not grant the underlying permission.

The correct order is:

```
Permission / scope validation
        ↓
Step-up MFA requirement
        ↓
MFA verification
        ↓
Protected operation
```

Not:

```
MFA verified
        ↓
Operation automatically allowed
```

* * *

# 38\. Entity Relationships

```
permissions
                         ▲
                         │
                         │ N
                         │
                  role_permissions
                         │
                         │ N
                         ▼
                       roles
```

The relationship between roles and permissions is many-to-many:

```
Role
    ↓
Many Permissions

Permission
    ↓
Many Roles
```

For example:

```
USER.READ
```

may be assigned to:

```
SUPER_ADMIN

SALES_HEAD

BANK_HR_HEAD

BANK_AUDITOR
```

while:

```
BANK_HR_HEAD
```

may have:

```
USER.READ

USER.INVITE

USER.UPDATE
```

The relationship is stored in:

```
role_permissions
```

* * *

# 39\. Example: User Invitation Permission

Permission:

```
permission_code:
USER.INVITE

resource_code:
USER

action_code:
INVITE
```

Role mappings may include:

```
SUPER_ADMIN
        → USER.INVITE

SALES_HEAD
        → USER.INVITE

SALES_MANAGER
        → USER.INVITE

BANK_HR_HEAD
        → USER.INVITE
```

However, having the permission does not automatically mean the actor may assign every role.

The complete evaluation also requires:

```
role_assignment_rules

+

scope validation
```

* * *

# 40\. Example: Tenant Creation Permission

Permission:

```
TENANT.CREATE
```

May initially be assigned to:

```
SUPER_ADMIN

SALES_HEAD

SALES_MANAGER

SALES_EXECUTIVE
```

Bank roles would not receive it unless Authorization configuration changes in the future.

No application code should hard-code those four role names.

The system should check:

```
TENANT.CREATE
```

instead.

* * *

# 41\. Example: Bank Auditor

Role:

```
BANK_AUDITOR
```

Potential permission mappings:

```
DASHBOARD.READ

REPORT.READ

AUDIT.READ
```

No:

```
USER.UPDATE

USER.DELETE

TENANT.UPDATE
```

This creates read-only behavior through normal permission configuration rather than a special role type.

* * *

# 42\. Example: Permission Change

Current configuration:

```
BANK_HR_HEAD

USER.READ
USER.INVITE
USER.UPDATE
USER.DELETE
```

Super Admin removes:

```
USER.DELETE
```

Flow:

```
Delete role_permissions mapping
        ↓
Increment BANK_HR_HEAD.permission_version
        ↓
Invalidate Authorization cache
        ↓
Already logged-in HR Head makes next request
        ↓
USER.DELETE absent
        ↓
DENY
```

No Identity session needs to be recreated.

* * *

# 43\. Entity Summary

```
Entity:
permissions

Module:
Authorization

Data Store:
SQL

Purpose:
Defines individual system-controlled business capabilities used by Authorization

Primary Key:
permission_id

Machine Identifier:
permission_code

Definitions Created By:
Application / Platform Release

Configurable By Super Admin:
Assignments to roles, not arbitrary permission creation

Supports CRUD Actions:
Yes

Supports Business-Specific Actions:
Yes

Supports Step-Up MFA:
Yes

Step-Up MFA Controlled By:
requires_step_up_mfa

MFA Execution Owned By:
Identity module

Sensitive Classification:
is_sensitive

Stores Roles:
No

Stores Users:
No

Stores Scope:
No

Supports Sensitive Permission Classification:
Yes

Physical Delete:
Normally No

Audit Required:
Yes

Optimistic Concurrency:
Yes

Used by Frontend:
Yes — capability projection

Used by Backend:
Yes — authoritative authorization checks
```

* * *

# 44\. Final Principle

The `permissions` entity should represent:

```
A stable business capability understood by the platform
```

The separation is:

```
permissions
    → WHAT capability exists?

roles
    → WHAT named role exists?

role_permissions
    → WHICH capabilities does the role have?

user_role_assignments
    → WHO has the role?

user_role_assignment_scopes
    → WHERE does that role apply?

role_assignment_rules
    → WHICH roles may the actor assign?
```

Permissions should remain:

```
System-defined
Stable
Business-oriented
Transport-independent
Role-independent
User-independent
Scope-independent
Auditable
```

This gives the platform a generic Authorization vocabulary that can be used consistently by backend APIs, frontend capability controls, administrative configuration, and security audit.
