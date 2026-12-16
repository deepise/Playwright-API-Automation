---
pageId: "78577665"
title: "3.6.2. RBAC & Authorization"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-17T12:13:23.818Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/78577665/3.6.2.+RBAC+Authorization"
parentId: "4816905"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.2. RBAC & Authorization

|  |
| --- |

## 1\. Purpose

This page is the central index for all database entities owned by the **Authorization module**.

The Authorization module is responsible for determining:

```text
What is an authenticated user allowed to do?

Where is the user allowed to perform that action?

Which role assignments apply to the user?

Which permissions are granted through those roles?

Which roles may an authorized user assign to another user?
```

Identity establishes who the user is and whether the user is authenticated.

Authorization determines what that authenticated user is permitted to do.

The Authorization data model supports:

- Multiple roles per user

- System-defined and future custom roles

- System-defined permissions

- Dynamic role-permission assignment

- Platform-wide authorization

- Tenant-specific authorization

- Region-specific authorization

- Branch-specific authorization

- Multiple scopes for the same role assignment

- Roles across multiple tenants

- Read-only roles

- Temporary role assignments

- Configurable role-assignment rules

- Default-deny authorization

- Dynamic permission changes without forcing user logout

- Frontend capability projection based on effective permissions

- Backend API authorization based on permission + scope + policy

This page should remain a lightweight navigation index.

Detailed schema design belongs on the individual entity pages.

* * *

## 2\. Authorization Entity Index

| # | Entity Name | Data Store | Purpose | Status | Documentation |
| --- | --- | --- | --- | --- | --- |
| 1 | `roles` | SQL | Defines system and custom Authorization roles | ✅ Documented | Roles [[3.6.2.1. Roles]] |
| 2 | `permissions` | SQL | Defines system-controlled business capabilities available for Authorization | ✅ Documented | Permissions [[3.6.2.2. Permissions]] |
| 3 | `role_permissions` | SQL | Maps permissions to roles and controls the capabilities granted by each role | ✅ Documented | Role Permissions [[3.6.2.3. Role Permissions]] |
| 4 | `user_role_assignments` | SQL | Assigns one or more roles to users and maintains assignment lifecycle | ✅ Documented | User Role Assignments [[3.6.2.4. User Role Assignments]] |
| 5 | `user_role_assignment_scopes` | SQL | Defines where a specific user-role assignment applies, such as platform, tenant, region, or branch | ✅ Documented | User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]] |
| 6 | `role_assignment_rules` | SQL | Defines which roles are allowed to assign which target roles and under which scope rules | ✅ Documented | Role Assignment Rules [[3.6.2.6. Role Assignment Rules]] |

* * *

## 3\. Entity Relationships

The high-level relationship is:

```
roles
                      │
                      │
            ┌─────────┴─────────┐
            │                   │
            ▼                   ▼
   role_permissions      role_assignment_rules
            │
            ▼
       permissions

users
  │
  │
  ▼
user_role_assignments
  │
  │ 1:N
  ▼
user_role_assignment_scopes
```

The `users` entity is owned by the Identity module.

Authorization references the user through:

```
user_id
```

but does not own the user's Identity lifecycle.

* * *

## 4\. Responsibility of Each Entity

### `roles`

Answers:

```
What Authorization roles exist?
```

Examples:

```
SUPER_ADMIN

SALES_HEAD

SALES_MANAGER

SALES_EXECUTIVE

PLATFORM_SUPPORT

BANK_HR_HEAD

BANK_TECH_ADMIN

BANK_BOARD_DIRECTOR

BANK_REGIONAL_MANAGER

BANK_BRANCH_MANAGER

BANK_AUDITOR
```

The entity must support:

```
System Roles
+
Future Custom Roles
```

System role codes used by application/platform policy should remain protected.

* * *

### `permissions`

Answers:

```
What business capabilities does the platform understand?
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

Permissions are **system-defined**.

Super Admin may assign or revoke available permissions from roles, but arbitrary permission codes should not be created unless the application understands them.

* * *

### `role_permissions`

Answers:

```
Which permissions are granted to this role?
```

Example:

```
BANK_HR_HEAD
    ↓
USER.READ
USER.INVITE
USER.UPDATE
```

but not:

```
USER.DELETE
```

Permission assignment changes should take effect dynamically through Authorization cache invalidation/version handling without requiring the user to log out.

* * *

### `user_role_assignments`

Answers:

```
Which roles has this user been assigned?
```

A user may have:

```
0..N roles
```

Example:

```
User U100

BANK_BOARD_DIRECTOR

+

BANK_REGIONAL_MANAGER
```

The assignment should support lifecycle information such as:

```
status

assigned_by

assigned_at

valid_from

valid_until
```

where applicable.

This enables future temporary or delegated role assignments.

* * *

### `user_role_assignment_scopes`

Answers:

```
Where does this particular role assignment apply?
```

Examples:

```
SUPER_ADMIN
    → PLATFORM

BANK_HR_HEAD
    → BANK_A

BANK_AUDITOR
    → BANK_A

BANK_REGIONAL_MANAGER
    → BANK_A / WEST

BANK_BRANCH_MANAGER
    → BANK_A / WEST / MUMBAI

SALES_MANAGER
    → BANK_A
    → BANK_B
    → BANK_C
```

One role assignment may therefore have multiple scope rows.

The current planned scope types are:

```
PLATFORM
TENANT
REGION
BRANCH
```

Additional scope types may be introduced later if required by the business model.

* * *

### `role_assignment_rules`

Answers:

```
Which role is allowed to assign which target role?
```

Example:

```
BANK_HR_HEAD
    ↓
may assign
    ↓
BANK_BRANCH_MANAGER
```

subject to:

```
USER.INVITE / appropriate permission

+

Role assignment rule

+

Scope validation
```

The rule may also describe how the target scope must relate to the actor's scope.

Example:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

Role-assignment rules are data-driven so custom roles can participate in the same Authorization model.

No matching rule means:

```
DENY
```

* * *

## 5\. Current System Roles

### Internal Roles

```
SUPER_ADMIN

SALES_HEAD

SALES_MANAGER

SALES_EXECUTIVE

PLATFORM_SUPPORT
```

### External / Bank Roles

```
BANK_HR_HEAD

BANK_TECH_ADMIN

BANK_BOARD_DIRECTOR

BANK_REGIONAL_MANAGER

BANK_BRANCH_MANAGER

BANK_AUDITOR
```

These are the initial seeded system roles.

The Authorization model must also support future custom roles.

* * *

## 6\. Current Authorization Rules Already Agreed

### Tenant Onboarding

The following roles may currently be granted the capability to onboard tenants:

```
SUPER_ADMIN

SALES_HEAD

SALES_MANAGER

SALES_EXECUTIVE
```

This should ultimately be represented through a permission such as:

```
TENANT.CREATE
```

rather than hard-coded role checks in application code.

* * *

### User Invitation

The following roles may currently be granted the capability to invite users:

```
SUPER_ADMIN

SALES_HEAD

SALES_MANAGER

SALES_EXECUTIVE

BANK_HR_HEAD
```

This should be represented through:

```
USER.INVITE
```

The permission alone is not sufficient.

Authorization must also validate:

```
Can the actor assign the requested role?

+

Can the actor assign that role within the requested scope?
```

* * *

## 7\. Authorization Evaluation Model

A protected business request should conceptually be evaluated as:

```
AuthenticatedPrincipal
        ↓
Resolve active role assignments
        ↓
Resolve role permissions
        ↓
Check required permission
        ↓
Resolve assignment scopes
        ↓
Validate target/resource scope
        ↓
Evaluate applicable policy/rule
        ↓
ALLOW / DENY
```

The default posture is:

```
No valid permission/scope
        ↓
DENY
```

* * *

## 8\. Permission and Scope Are Separate Concepts

Authorization should preserve the distinction between:

```
Permission
    → WHAT may the user do?
```

and:

```
Scope
    → WHERE may the user do it?
```

For example:

```
BANK_HR_HEAD

Permission:
USER.INVITE

Scope:
BANK_A
```

means:

```
Invite user into BANK_A
    → potentially allowed

Invite user into BANK_B
    → denied by scope
```

This separation is fundamental to the Authorization design.

* * *

## 9\. Multiple Roles and Multiple Scopes

The model supports:

```
One User
    ↓
Many Role Assignments
```

and:

```
One Role Assignment
    ↓
Many Scopes
```

Example:

```
User U100
 │
 ├── BANK_BOARD_DIRECTOR
 │       └── BANK_A
 │
 └── BANK_REGIONAL_MANAGER
         ├── BANK_A / WEST
         └── BANK_A / NORTH
```

Another example:

```
User U200
    ↓
SALES_MANAGER
    ├── BANK_A
    ├── BANK_B
    └── BANK_C
```

* * *

## 10\. Custom Roles

The schema must support future custom roles.

Example:

```
BANK_FINANCE_REVIEWER
```

with permissions such as:

```
DASHBOARD.READ

REPORT.READ

FINANCIAL_KPI.READ
```

Custom roles use the same:

```
role_permissions

user_role_assignments

user_role_assignment_scopes

role_assignment_rules
```

as system roles.

No separate Authorization model should be required for custom roles.

* * *

## 11\. Read-Only Roles

Initial read-only-oriented roles include:

```
PLATFORM_SUPPORT
```

and:

```
BANK_AUDITOR
```

Read-only behavior should be achieved through permission assignment.

For example:

```
BANK_AUDITOR

DASHBOARD.READ
REPORT.READ
AUDIT.READ
```

without write capabilities such as:

```
USER.UPDATE
USER.DELETE
TENANT.UPDATE
```

Read-only behavior should therefore not require a separate authorization mechanism.

* * *

## 12\. Dynamic Permission Changes

Permission changes should not require users to log out.

Example:

```
BANK_HR_HEAD currently has:

USER.READ
USER.INVITE
USER.UPDATE
USER.DELETE
```

Super Admin removes:

```
USER.DELETE
```

The Authorization model should make the change effective immediately or on the next Authorization evaluation through controlled cache invalidation/version handling.

The user may remain authenticated.

Therefore:

```
Authentication State
        ≠
Authorization State
```

The current design does **not** require a separate `authorization_versions` entity.

Instead:

```
roles.permission_version

+

Authorization cache invalidation
```

may be used to keep effective permissions current.

* * *

## 13\. Frontend Capability Projection

The frontend may consume effective Authorization capabilities to dynamically control:

```
Navigation

Pages

Buttons

CTAs

Row Actions
```

For example:

```
USER.READ
    → show User Management

USER.INVITE
    → show Invite User

USER.DELETE
    → show Delete action
```

Frontend capability checks are for UX only.

The backend remains the authoritative enforcement point.

* * *

## 14\. Module Boundary

Identity owns:

```
Authentication
Credentials
MFA
Sessions
Refresh Tokens
Devices
Identity lifecycle
```

Authorization owns:

```
Roles
Permissions
Role-permission mappings
User-role assignments
Assignment scopes
Role-assignment rules
Access decisions
```

Conceptually:

```
Identity
    ↓
AuthenticatedPrincipal
    ↓
Authorization
    ↓
ALLOW / DENY
```

Authorization should reference Identity users through `user_id` but should not directly modify Identity authentication data.

* * *

## 15\. Authorization Entity Summary

```
Authorization
│
├── roles
│
├── permissions
│
├── role_permissions
│
├── user_role_assignments
│
├── user_role_assignment_scopes
│
└── role_assignment_rules
```

Total Core Authorization Entities:

```
6
```

No separate entity is currently required for:

```
authorization_versions
```

Permission-versioning and cache invalidation are implementation concerns handled through existing Authorization entities and infrastructure.

* * *

## 16\. Documentation Status

| Entity | Status |
| --- | --- |
| `roles` | ✅ Documented |
| `permissions` | ✅ Documented |
| `role_permissions` | ✅ Documented |
| `user_role_assignments` | ✅ Documented |
| `user_role_assignment_scopes` | ✅ Documented |
| `role_assignment_rules` | ✅ Documented |

Update each entry to:

```
✅ Documented
```

once the corresponding detailed entity page has been completed.

* * *

## 17\. Detailed Entity Page Standard

Each Authorization entity should have its own detailed Confluence page covering:

```
1. Entity Name

2. Purpose

3. Table Definition

4. Example Records

5. Allowed Status / Type Values
   where applicable

6. Constraints

7. Recommended Indexes

8. Relationships

9. Audit Requirements

10. Security / Data Classification

11. Developer Guidelines

12. Entity Summary
```

Use the standard SQL property table:

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

* * *

## 18\. Final Principle

Authorization should be modeled around:

```
WHO
    ↓
Authenticated User

WHAT
    ↓
Permission

THROUGH WHAT AUTHORITY
    ↓
Role Assignment

WHERE
    ↓
Assignment Scope

WHO MAY DELEGATE IT
    ↓
Role Assignment Rule
```

The resulting model should remain:

```
Generic
Configurable
Multi-role
Multi-tenant
Scope-aware
Custom-role capable
Default-deny
Auditable
Backend-enforced
Frontend-consumable
```

without coupling Authorization decisions to Identity session or token persistence.
