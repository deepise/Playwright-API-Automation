---
pageId: "97615881"
title: "3.7.3. Role Permission Data Seeder"
spaceKey: "MIDAS"
version: 15
lastModified: "2026-11-01T12:31:00.887Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/97615881/3.7.3.+Role+Permission+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.3. Role Permission Data Seeder

> **Info**
>
> **Release 1 amendment, PO-approved** 2026-10-28
>
> Approved create-user amendment — 2026-10-17

|  |
| --- |

## Sales Pipeline creation permission amendment

All four internal commercial/platform roles may create a tenant/prospect through the approved Pipeline operation. Existing SUPER\_ADMIN executable permission coverage and Head/Manager TENANT.CREATE mappings remain. Add SALES\_EXECUTIVE→TENANT.CREATE. No USER.INVITE or user-management privilege is added to Executives.

Tenant creation produces unassigned prospect; no bank ownership/target implicitly granted by created\_by. Scoped resource policy and existing TENANT.CREATE assurance requirements remain. Creation, prospect assignment, stage updates and payment confirmation are separate capabilities. Reporting fallback cannot grant missing role permissions.

User Management data model [[3.6.3. User Management]]

## 1\. Final Role Permission Seed Data

| `role_code` | `permission_code` | `status` |
| --- | --- | --- |
| `SUPER_ADMIN` | All active executable human-facing permissions | `ACTIVE` |
| `SALES_HEAD` | `TENANT.CREATE` | `ACTIVE` |
| `SALES_HEAD` | `TENANT.READ` | `ACTIVE` |
| `SALES_HEAD` | `USER.READ` | `ACTIVE` |
| `SALES_HEAD` | `USER.INVITE` | `ACTIVE` |
| `SALES_HEAD` | `DASHBOARD.READ` | `ACTIVE` |
| `SALES_HEAD` | `REPORT.READ` | `ACTIVE` |
| `SALES_HEAD` | `REPORT.EXPORT` | `ACTIVE` |
| `SALES_MANAGER` | `TENANT.CREATE` | `ACTIVE` |
| `SALES_MANAGER` | `TENANT.READ` | `ACTIVE` |
| `SALES_MANAGER` | `USER.READ` | `ACTIVE` |
| `SALES_MANAGER` | `USER.INVITE` | `ACTIVE` |
| `SALES_MANAGER` | `DASHBOARD.READ` | `ACTIVE` |
| `SALES_MANAGER` | `REPORT.READ` | `ACTIVE` |
| `SALES_EXECUTIVE` | `TENANT.READ` | `ACTIVE` |
| `SALES_EXECUTIVE` | `DASHBOARD.READ` | `ACTIVE` |
| `SALES_EXECUTIVE` | `REPORT.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `TENANT.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `USER.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `SESSION.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `DEVICE.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `AUTHORIZATION.ROLE.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `AUTHORIZATION.PERMISSION.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `AUTHORIZATION.ASSIGNMENT.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `AUTHORIZATION.SCOPE.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `AUTHORIZATION.RULE.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `NOTIFICATION.CONFIG.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `NOTIFICATION.TEMPLATE.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `AUDIT.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `DASHBOARD.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `REPORT.READ` | `ACTIVE` |
| `PLATFORM_SUPPORT` | `DATA_INGESTION.READ` | `ACTIVE` |
| `BANK_HR_HEAD` | `USER.READ` | `ACTIVE` |
| `BANK_HR_HEAD` | `USER.INVITE` | `ACTIVE` |
| `BANK_HR_HEAD` | `USER.UPDATE` | `ACTIVE` |
| `BANK_HR_HEAD` | `USER.DEACTIVATE` | `ACTIVE` |
| `BANK_HR_HEAD` | `SESSION.READ` | `ACTIVE` |
| `BANK_HR_HEAD` | `SESSION.REVOKE` | `ACTIVE` |
| `BANK_HR_HEAD` | `DEVICE.READ` | `ACTIVE` |
| `BANK_HR_HEAD` | `DEVICE.REVOKE` | `ACTIVE` |
| `BANK_HR_HEAD` | `AUTHORIZATION.ROLE.READ` | `ACTIVE` |
| `BANK_HR_HEAD` | `AUTHORIZATION.ASSIGNMENT.READ` | `ACTIVE` |
| `BANK_HR_HEAD` | `AUTHORIZATION.ASSIGNMENT.CREATE` | `ACTIVE` |
| `BANK_HR_HEAD` | `AUTHORIZATION.ASSIGNMENT.REVOKE` | `ACTIVE` |
| `BANK_HR_HEAD` | `AUTHORIZATION.SCOPE.READ` | `ACTIVE` |
| `BANK_HR_HEAD` | `AUTHORIZATION.SCOPE.UPDATE` | `ACTIVE` |
| `BANK_HR_HEAD` | `DASHBOARD.READ` | `ACTIVE` |
| `BANK_HR_HEAD` | `REPORT.READ` | `ACTIVE` |
| `BANK_TECH_ADMIN` | `DATA_INGESTION.READ` | `ACTIVE` |
| `BANK_TECH_ADMIN` | `DATA_INGESTION.UPLOAD` | `ACTIVE` |
| `BANK_BOARD_DIRECTOR` | `DASHBOARD.READ` | `ACTIVE` |
| `BANK_BOARD_DIRECTOR` | `REPORT.READ` | `ACTIVE` |
| `BANK_BOARD_DIRECTOR` | `REPORT.EXPORT` | `ACTIVE` |
| `BANK_BOARD_DIRECTOR` | `AUDIT.READ` | `ACTIVE` |
| `BANK_REGIONAL_MANAGER` | `USER.READ` | `ACTIVE` |
| `BANK_REGIONAL_MANAGER` | `DASHBOARD.READ` | `ACTIVE` |
| `BANK_REGIONAL_MANAGER` | `REPORT.READ` | `ACTIVE` |
| `BANK_REGIONAL_MANAGER` | `REPORT.EXPORT` | `ACTIVE` |
| `BANK_BRANCH_MANAGER` | `USER.READ` | `ACTIVE` |
| `BANK_BRANCH_MANAGER` | `DASHBOARD.READ` | `ACTIVE` |
| `BANK_BRANCH_MANAGER` | `REPORT.READ` | `ACTIVE` |
| `BANK_AUDITOR` | `DASHBOARD.READ` | `ACTIVE` |
| `BANK_AUDITOR` | `REPORT.READ` | `ACTIVE` |
| `BANK_AUDITOR` | `AUDIT.READ` | `ACTIVE` |
| SALES\_EXECUTIVE | TENANT.CREATE | ACTIVE |
| SALES\_HEAD | USER.UPDATE | ACTIVE |
| SALES\_HEAD | USER.DEACTIVATE | ACTIVE |
| SALES\_HEAD | USER\_MANAGEMENT.TEAM.READ | ACTIVE |
| SALES\_MANAGER | USER.UPDATE | ACTIVE |
| SALES\_MANAGER | USER.DEACTIVATE | ACTIVE |
| SALES\_MANAGER | USER\_MANAGEMENT.TEAM.READ | ACTIVE |
| SALES\_EXECUTIVE | TENANT.CREATE | ACTIVE |
| SALES\_EXECUTIVE | USER\_MANAGEMENT.TEAM.READ | ACTIVE |
| SALES\_HEAD | SALES\_CRM.PROSPECT.ASSIGN | ACTIVE |
| SALES\_HEAD | APPROVAL.READ | ACTIVE |
| SALES\_HEAD | APPROVAL.DECIDE | ACTIVE |
| SALES\_MANAGER | SALES\_CRM.PROSPECT.ASSIGN | ACTIVE |
| SALES\_MANAGER | APPROVAL.READ | ACTIVE |
| SALES\_EXECUTIVE | APPROVAL.READ | ACTIVE |

### Developer Implementation Guidance

The table above defines the baseline authorization capabilities assigned to each built-in system role.

The mapping answers:

```text
WHAT may this role do?
```

It does not answer:

```
WHERE may a specific user do it?
```

Scope continues to come from:

```
user_role_assignment_scopes
```

Role delegation continues to come from:

```
role_assignment_rules
```

The effective authorization decision therefore remains conceptually:

```
Authenticated User
        ↓
Active Role Assignment
        ↓
Active Role
        ↓
Active role_permissions Mapping
        ↓
Active Permission
        ↓
Assignment Scope
        ↓
Authorization Policy
        ↓
Optional Step-Up MFA
        ↓
ALLOW / DENY
```

* * *

### `SUPER_ADMIN`

`SUPER_ADMIN` receives all active executable human-facing permissions.

The seeder should not rely on a hard-coded authorization shortcut such as:

```
if role == SUPER_ADMIN
    ALLOW
```

Instead, explicit `role_permissions` rows should exist for every active executable human-facing permission.

When new human-facing system permissions are introduced through a future release:

```
New Permission
        ↓
Permission Seeder
        ↓
SUPER_ADMIN Mapping
```

must be introduced as part of the controlled release.

Internal service capabilities and self-service pseudo-permissions are not part of this mapping.

* * *

### `SALES_HEAD`

Baseline permissions:

```
TENANT.CREATE
TENANT.READ

USER.READ
USER.INVITE

DASHBOARD.READ

REPORT.READ
REPORT.EXPORT
USER_MANAGEMENT.TEAM.READ
USER.UPDATE
USER.DEACTIVATE
SALES_CRM.PROSPECT.ASSIGN
APPROVAL.READ
APPROVAL.DECIDE
```

Developer interpretation:

```
Can create new tenant/bank records where sales workflow permits.

Can view tenant information within authorized sales scope.

Can view users relevant to authorized sales/onboarding workflows.

Can initiate user invitations subject to role-assignment policy.

Can view authorized dashboards.

Can view and export authorized reports.
```

The following capabilities are not granted by this Sales baseline; USER.UPDATE and USER.DEACTIVATE are explicitly granted under the approved downline/fresh-MFA policy:

```
TENANT.UPDATE

Authorization Administration
```

unless explicitly added through future policy.

* * *

### `SALES_MANAGER`

Baseline permissions:

```
TENANT.CREATE
TENANT.READ

USER.READ
USER.INVITE

DASHBOARD.READ

REPORT.READ
USER_MANAGEMENT.TEAM.READ
USER.UPDATE
USER.DEACTIVATE
SALES_CRM.PROSPECT.ASSIGN
APPROVAL.READ
```

Developer interpretation:

```
Can create tenant/bank records where authorized.

Can view tenant information within assigned sales scope.

Can view users relevant to authorized sales/onboarding activity.

Can initiate invitations subject to assignment rules.

Can view authorized dashboards and reports.
```

`REPORT.EXPORT` is not granted by default.

* * *

### `SALES_EXECUTIVE`

Baseline permissions:

```
TENANT.CREATE
TENANT.READ

DASHBOARD.READ

REPORT.READ
USER_MANAGEMENT.TEAM.READ
APPROVAL.READ
```

Developer interpretation:

```
Sales role with authorized unassigned prospect creation and scoped reads; no user invitations.

Can view tenant information within assigned scope.

Can view authorized sales dashboards.

Can view authorized reports.
```

TENANT.CREATE is granted for unassigned prospect creation, with current scope/fresh-MFA rules. No user-invitation or user-administration capability is granted.

* * *

### `PLATFORM_SUPPORT`

Baseline permissions:

```
TENANT.READ

USER.READ

SESSION.READ

DEVICE.READ

AUTHORIZATION.ROLE.READ
AUTHORIZATION.PERMISSION.READ
AUTHORIZATION.ASSIGNMENT.READ
AUTHORIZATION.SCOPE.READ
AUTHORIZATION.RULE.READ

NOTIFICATION.CONFIG.READ
NOTIFICATION.TEMPLATE.READ

AUDIT.READ

DASHBOARD.READ

REPORT.READ

DATA_INGESTION.READ
```

Developer interpretation:

```
Platform Support has ordinary READ access across platform features
for troubleshooting and operational support.
```

"All READ" does not automatically include specialized capabilities such as:

```
AUDIT.CROSS_TENANT.READ

AUDIT.SENSITIVE_DATA.READ
```

because those change either:

```
Data Visibility Boundary
```

or:

```
Sensitive Data Exposure
```

and are not equivalent to ordinary read access.

Platform Support also does not receive write/security mutation permissions such as:

```
SESSION.REVOKE

DEVICE.REVOKE

AUTHORIZATION.PERMISSION.GRANT

AUTHORIZATION.PERMISSION.REVOKE

NOTIFICATION.CONFIG.UPDATE

NOTIFICATION.TEMPLATE.UPDATE

DATA_INGESTION.UPLOAD
```

Its `AUDIT.READ` (PLATFORM scope, without `AUDIT.CROSS_TENANT.READ`) reads platform-level Audit events only.

by default.

* * *

### `BANK_HR_HEAD`

Baseline permissions:

```
USER.READ
USER.INVITE
USER.UPDATE
USER.DEACTIVATE

SESSION.READ
SESSION.REVOKE

DEVICE.READ
DEVICE.REVOKE

AUTHORIZATION.ROLE.READ

AUTHORIZATION.ASSIGNMENT.READ
AUTHORIZATION.ASSIGNMENT.CREATE
AUTHORIZATION.ASSIGNMENT.REVOKE

AUTHORIZATION.SCOPE.READ
AUTHORIZATION.SCOPE.UPDATE

DASHBOARD.READ

REPORT.READ
```

Developer interpretation:

```
Bank HR Head administers users belonging to their own tenant.

Can view tenant users.

Can invite tenant users.

Can update/deactivate tenant users.

Can inspect/revoke tenant-user sessions.

Can inspect/revoke tenant-user devices.

Can view available role definitions.

Can view and modify eligible role assignments.

Can modify eligible assignment scopes.
```

The role may change another user's role when required operationally, such as long leave or responsibility transfer.

This is achieved through:

```
AUTHORIZATION.ASSIGNMENT.CREATE

AUTHORIZATION.ASSIGNMENT.REVOKE

AUTHORIZATION.SCOPE.UPDATE
```

not through a separate `USER.CHANGE_ROLE` permission.

Permission possession alone is not sufficient.

The Authorization module must still evaluate:

```
Role Assignment Rules

Target Role

Actor Role

Actor Scope

Requested Scope

Protected Role Policy
```

For example, Bank HR Head must not be able to assign:

```
SUPER_ADMIN

SALES_HEAD

SALES_MANAGER

PLATFORM_SUPPORT
```

unless an explicit assignment rule permits it.

#### Dashboard / Report Visibility

`BANK_HR_HEAD` receives:

```
DASHBOARD.READ
REPORT.READ
```

but this does not mean access to every dashboard/report.

The effective dashboard rule is:

```
DASHBOARD.READ
+
Tenant Scope
+
Dashboard Audience / Category
```

HR should be able to access relevant dashboards such as:

```
User Management Dashboard

Tenant User Dashboard

HR / Workforce Dashboard

User Security / Device Dashboard
```

where implemented.

HR should not automatically receive:

```
Executive Performance Dashboard

Board-Level Dashboard

Regional/Branch Performance Dashboard
```

merely because `DASHBOARD.READ` is present.

The same principle applies to reports.

* * *

### `BANK_TECH_ADMIN`

Baseline permissions:

```
DATA_INGESTION.READ
DATA_INGESTION.UPLOAD
```

Developer interpretation:

```
Can upload approved bank data files.

Can view historical upload batches.

Can view uploaded-file metadata.

Can view processing status.

Can view safe validation/error summaries.
```

The role is intentionally narrow.

It does not receive:

```
USER.READ

SESSION.READ

DEVICE.READ

DASHBOARD.READ

REPORT.READ

TENANT.UPDATE
```

by default.

Its primary responsibility is:

```
Bank Data Upload
+
Upload History
```

* * *

### `BANK_BOARD_DIRECTOR`

Baseline permissions:

```
DASHBOARD.READ

REPORT.READ
REPORT.EXPORT

AUDIT.READ
```

Developer interpretation:

```
Executive/read-oriented role.

Can view executive dashboards available to the role.

Can view authorized reports.

Can export authorized reports.

Can view Audit information within assigned tenant scope.
```

The role does not receive operational user or authorization administration by default.

Tenant-scoped Audit reads return 503/2020 until the Tenant hierarchy is available.

* * *

### `BANK_REGIONAL_MANAGER`

Baseline permissions:

```
USER.READ

DASHBOARD.READ

REPORT.READ
REPORT.EXPORT
```

Developer interpretation:

```
Can view users within assigned regional scope.

Can view regional dashboards.

Can view regional reports.

Can export regional reports.
```

The actual regional restriction is provided by:

```
user_role_assignment_scopes
```

not by the permission mapping itself.

* * *

### `BANK_BRANCH_MANAGER`

Baseline permissions:

```
USER.READ

DASHBOARD.READ

REPORT.READ
```

Developer interpretation:

```
Can view users within assigned branch scope.

Can view branch dashboards.

Can view branch reports.
```

No report export permission is granted by default.

* * *

### `BANK_AUDITOR`

Baseline permissions:

```
DASHBOARD.READ

REPORT.READ

AUDIT.READ
```

Developer interpretation:

```
Read-oriented bank audit/compliance role.

Can view authorized dashboards.

Can view authorized reports.

Can search/view Audit events within assigned tenant scope.
```

Tenant-scoped Audit reads return 503/2020 until the Tenant hierarchy is available.

The role does not receive by default:

```
REPORT.EXPORT

AUDIT.EXPORT

AUDIT.CROSS_TENANT.READ

AUDIT.SENSITIVE_DATA.READ

Any write capability
```

Read-only behavior should come from permission mapping rather than a separate `is_read_only` role flag.

* * *

### Self-Service Permissions Intentionally Not Mapped

The following are not part of the permission catalogue and therefore must never appear in `role_permissions`:

```
USER.READ_SELF

SESSION.READ_OWN

SESSION.REVOKE_OWN

DEVICE.READ_OWN

DEVICE.REVOKE_OWN

NOTIFICATION.READ

NOTIFICATION.PREFERENCE.READ

NOTIFICATION.PREFERENCE.UPDATE
```

Self-service authorization uses:

```
Authenticated Principal
+
Ownership
+
Business/Security Policy
+
Optional Step-Up MFA
```

rather than role permissions.

### Internal Service Permissions Intentionally Not Mapped

The following are also not human permissions:

```
AUDIT.CREATE
AUDIT.PUBLISH
AUDIT.INGEST

NOTIFICATION.CREATE
NOTIFICATION.SEND
NOTIFICATION.PROCESS
NOTIFICATION.RETRY
```

These belong to trusted internal service/application boundaries.

* * *

## 2\. Columns the Seeder Should Set

For system role-permission mappings, explicitly set:

```
role_id
permission_id
status
granted_at
granted_by
```

For initial system-seeded mappings:

```
status = ACTIVE
granted_at = current UTC
granted_by = NULL
```

Initial active mappings should have:

```
revoked_at = NULL
revoked_by = NULL
```

Let the database generate/manage:

```
role_permission_id
created_at
updated_at
row_version
```

The seed definition should use:

```
role_code
permission_code
```

for lookup only.

Do not hard-code generated:

```
role_id
permission_id
role_permission_id
```

values.

Do not place scope information in this entity.

Scope belongs to:

```
user_role_assignment_scopes
```

* * *

## 3\. TypeScript Seed Definition

```
export const SYSTEM_ROLE_PERMISSION_SEEDS = {
  SUPER_ADMIN: {
    allActiveHumanPermissions: true,
  },

  SALES_HEAD: [
    'TENANT.CREATE',
    'TENANT.READ',

    'USER.READ',
    'USER.INVITE',

    'DASHBOARD.READ',

    'REPORT.READ',
    'REPORT.EXPORT',
    'USER_MANAGEMENT.TEAM.READ',
  'USER.UPDATE',
  'USER.DEACTIVATE',
    'SALES_CRM.PROSPECT.ASSIGN',
    'APPROVAL.READ',
    'APPROVAL.DECIDE',
],

  SALES_MANAGER: [
    'TENANT.CREATE',
    'TENANT.READ',

    'USER.READ',
    'USER.INVITE',

    'DASHBOARD.READ',

    'REPORT.READ',
    'USER_MANAGEMENT.TEAM.READ',
  'USER.UPDATE',
  'USER.DEACTIVATE',
    'SALES_CRM.PROSPECT.ASSIGN',
    'APPROVAL.READ',
],

  SALES_EXECUTIVE: [
    'TENANT.CREATE',
    'TENANT.READ',

    'USER.READ', // Release 1, 2026-10-28

    'DASHBOARD.READ',

    'REPORT.READ',
    'USER_MANAGEMENT.TEAM.READ',
    'APPROVAL.READ',
],

  PLATFORM_SUPPORT: [
    'TENANT.READ',

    'USER.READ',

    'SESSION.READ',

    'DEVICE.READ',

    'AUTHORIZATION.ROLE.READ',
    'AUTHORIZATION.PERMISSION.READ',
    'AUTHORIZATION.ASSIGNMENT.READ',
    'AUTHORIZATION.SCOPE.READ',
    'AUTHORIZATION.RULE.READ',

    'NOTIFICATION.CONFIG.READ',
    'NOTIFICATION.TEMPLATE.READ',

    'AUDIT.READ',

    'DASHBOARD.READ',

    'REPORT.READ',

    'DATA_INGESTION.READ',
  ],

  BANK_HR_HEAD: [
    'USER.READ',
    'USER.INVITE',
    'USER.UPDATE',
    'USER.DEACTIVATE',

    'SESSION.READ',
    'SESSION.REVOKE',

    'DEVICE.READ',
    'DEVICE.REVOKE',

    'AUTHORIZATION.ROLE.READ',

    'AUTHORIZATION.ASSIGNMENT.READ',
    'AUTHORIZATION.ASSIGNMENT.CREATE',
    'AUTHORIZATION.ASSIGNMENT.REVOKE',

    'AUTHORIZATION.SCOPE.READ',
    'AUTHORIZATION.SCOPE.UPDATE',

    'DASHBOARD.READ',

    'REPORT.READ',
  ],

  BANK_TECH_ADMIN: [
    'DATA_INGESTION.READ',
    'DATA_INGESTION.UPLOAD',
  ],

  BANK_BOARD_DIRECTOR: [
    'DASHBOARD.READ',

    'REPORT.READ',
    'REPORT.EXPORT',

    'AUDIT.READ',
  ],

  BANK_REGIONAL_MANAGER: [
    'USER.READ',

    'DASHBOARD.READ',

    'REPORT.READ',
    'REPORT.EXPORT',
  ],

  BANK_BRANCH_MANAGER: [
    'USER.READ',

    'DASHBOARD.READ',

    'REPORT.READ',
  ],

  BANK_AUDITOR: [
    'DASHBOARD.READ',

    'REPORT.READ',

    'AUDIT.READ',
  ],
} as const;
```

For `SUPER_ADMIN`:

```
allActiveHumanPermissions = true
```

means the seeder resolves every currently executable:

```
ACTIVE
+
Human-Facing
+
System-Defined
```

permission and creates an explicit `role_permissions` row.

This is a seeding convenience only.

It must not become:

```
Runtime Super Admin Bypass
```

inside the Authorization engine.

* * *

## 4\. Idempotency Key

The seeder should use:

```
role_code
+
permission_code
```

as the stable source-level lookup key.

After resolving the role and permission records, the persisted logical key becomes:

```
role_id
+
permission_id
```

Conceptually:

```
Resolve role by role_code
        ↓
Resolve permission by permission_code
        ↓
Find role_permissions row
by role_id + permission_id
        ↓
Exists?
    ├── No
    │     → Insert ACTIVE mapping
    │
    └── Yes
          → Preserve/reconcile according to seed policy
```

Database uniqueness should enforce:

```
UNIQUE(role_id, permission_id)
```

Generated mapping IDs should not be hard-coded into seed definitions.

* * *

## 5\. What the Seeder Should Reconcile

`role_permissions` represents active operational authorization state.

It therefore requires a different reconciliation policy from static reference entities such as:

```
roles
permissions
```

The initial seed defines:

```
Baseline Role Permission Configuration
```

for a freshly provisioned environment.

For a fresh environment:

```
Expected baseline mapping missing
    → Create ACTIVE mapping
```

For an existing environment:

```
Existing ACTIVE mapping
    → Preserve

Existing REVOKED mapping
    → Preserve

Runtime-added mapping
    → Preserve

Runtime-revoked baseline mapping
    → Preserve
```

The seeder must not blindly restore baseline permissions during every deployment.

### Example

Initial seed:

```
BANK_HR_HEAD
    → DEVICE.REVOKE
    → ACTIVE
```

Later an authorized administrator/security process changes it to:

```
BANK_HR_HEAD
    → DEVICE.REVOKE
    → REVOKED
```

A normal deployment must not automatically change it back to:

```
ACTIVE
```

simply because the original baseline seed contains it.

Changes that must alter an existing environment's authorization configuration should be handled through:

```
Explicit Versioned Seed / Migration
```

### Grant / Revoke Lifecycle

The same role-permission relationship should follow:

```
ACTIVE
    ↓
REVOKED
    ↓
ACTIVE
```

where regranting is supported.

Do not physically delete the mapping merely to revoke the permission.

### Role Permission Version

Initial role records begin with:

```
permission_version = 1
```

The initial baseline permission mappings collectively represent:

```
Permission Configuration Version 1
```

Therefore the initial seed must not increment `permission_version` once for every mapping inserted.

After bootstrap, every effective runtime:

```
Grant

Revoke

Regrant
```

must increment:

```
roles.permission_version
```

according to the Authorization design.

* * *

## 6\. Recommended Upsert Policy

| Condition | On Fresh Bootstrap | On Existing Environment |
| --- | --- | --- |
| Role missing | Fail | Fail |
| Permission missing | Fail | Fail for required executable mapping |
| Mapping missing | Create `ACTIVE` | Preserve unless explicit release migration requires addition |
| Mapping `ACTIVE` | Keep | Keep |
| Mapping `REVOKED` | Unexpected on fresh bootstrap | Preserve |
| Runtime-added mapping | N/A | Preserve |
| Baseline mapping runtime-revoked | N/A | Preserve |
| Release intentionally adds mapping | Create | Controlled versioned migration |
| Release intentionally removes mapping | N/A | Controlled revoke migration |
| Release intentionally restores mapping | N/A | Controlled regrant migration |
| `granted_at` | Current UTC | Preserve |
| `granted_by` | `NULL` | Preserve |
| `revoked_at` | `NULL` | Preserve |
| `revoked_by` | `NULL` | Preserve |

Do not interpret absence from the baseline seed as an instruction to delete or revoke an existing runtime mapping.

The seed defines:

```
Initial Baseline
```

not:

```
Absolute Runtime State on Every Deployment
```

* * *

## 7\. Example Seeder Logic

Conceptually:

```js
for (const [roleCode, rolePermissionSeed] of Object.entries(
  SYSTEM_ROLE_PERMISSION_SEEDS,
)) {
  const role =
    await roleRepository.findByCode(roleCode);

  if (!role) {
    throw new Error(
      `Required system role not found: ${roleCode}`,
    );
  }

  const permissionCodes =
    'allActiveHumanPermissions' in rolePermissionSeed &&
    rolePermissionSeed.allActiveHumanPermissions
      ? await permissionSeedRegistry.getAllActiveHumanPermissionCodes()
      : rolePermissionSeed;

  for (const permissionCode of permissionCodes) {
    const permission =
      await permissionRepository.findByCode(
        permissionCode,
      );

    if (!permission) {
      throw new Error(
        `Required system permission not found: ${permissionCode}`,
      );
    }

    const existing =
      await rolePermissionRepository.findByRoleAndPermission(
        role.roleId,
        permission.permissionId,
      );

    if (!existing) {
      await rolePermissionRepository.create({
        roleId: role.roleId,
        permissionId: permission.permissionId,
        status: 'ACTIVE',
        grantedAt: utcNow(),
        grantedBy: null,
        revokedAt: null,
        revokedBy: null,
      });

      continue;
    }

    // Existing ACTIVE mapping:
    // preserve.

    // Existing REVOKED mapping:
    // preserve.

    // Do not automatically regrant a permission
    // that was intentionally revoked at runtime.
  }
}
```

The actual ORM implementation can vary, but that behavior is what should be locked.

Do not use:

```
DELETE ALL ROLE PERMISSIONS
+
REINSERT BASELINE
```

during deployment.

That could overwrite legitimate runtime authorization decisions.

* * *

## 8\. Seeder Validation After Execution

For a fresh environment, verify:

```
All expected system roles exist.

All referenced permissions exist.

All expected baseline mappings exist.

All baseline mappings are ACTIVE.

No duplicate role_id + permission_id exists.
```

### `SUPER_ADMIN`

Verify:

```
SUPER_ADMIN
    → every ACTIVE executable human-facing permission
```

No permission should depend on a hard-coded Super Admin authorization bypass.

### `SALES_HEAD`

Verify:

```
TENANT.CREATE
TENANT.READ
USER.READ
USER.INVITE
DASHBOARD.READ
REPORT.READ
REPORT.EXPORT
USER_MANAGEMENT.TEAM.READ
USER.UPDATE
USER.DEACTIVATE
SALES_CRM.PROSPECT.ASSIGN
APPROVAL.READ
APPROVAL.DECIDE
```

### `SALES_MANAGER`

Verify:

```
TENANT.CREATE
TENANT.READ
USER.READ
USER.INVITE
DASHBOARD.READ
REPORT.READ
USER_MANAGEMENT.TEAM.READ
USER.UPDATE
USER.DEACTIVATE
SALES_CRM.PROSPECT.ASSIGN
APPROVAL.READ
```

### `SALES_EXECUTIVE`

Verify:

```
TENANT.CREATE
TENANT.READ
DASHBOARD.READ
REPORT.READ
USER_MANAGEMENT.TEAM.READ
APPROVAL.READ
```

### `PLATFORM_SUPPORT`

Verify ordinary READ permissions:

```
TENANT.READ
USER.READ
SESSION.READ
DEVICE.READ
AUTHORIZATION.ROLE.READ
AUTHORIZATION.PERMISSION.READ
AUTHORIZATION.ASSIGNMENT.READ
AUTHORIZATION.SCOPE.READ
AUTHORIZATION.RULE.READ
NOTIFICATION.CONFIG.READ
NOTIFICATION.TEMPLATE.READ
AUDIT.READ
DASHBOARD.READ
REPORT.READ
DATA_INGESTION.READ
```

Verify the following are not granted by default:

```
SESSION.REVOKE
DEVICE.REVOKE

AUTHORIZATION.PERMISSION.GRANT
AUTHORIZATION.PERMISSION.REVOKE

AUTHORIZATION.RULE.UPDATE

NOTIFICATION.CONFIG.UPDATE
NOTIFICATION.TEMPLATE.UPDATE

AUDIT.CROSS_TENANT.READ
AUDIT.SENSITIVE_DATA.READ

DATA_INGESTION.UPLOAD
```

### `BANK_HR_HEAD`

Verify:

```
USER.READ
USER.INVITE
USER.UPDATE
USER.DEACTIVATE

SESSION.READ
SESSION.REVOKE

DEVICE.READ
DEVICE.REVOKE

AUTHORIZATION.ROLE.READ

AUTHORIZATION.ASSIGNMENT.READ
AUTHORIZATION.ASSIGNMENT.CREATE
AUTHORIZATION.ASSIGNMENT.REVOKE

AUTHORIZATION.SCOPE.READ
AUTHORIZATION.SCOPE.UPDATE

DASHBOARD.READ
REPORT.READ
```

Verify it does not automatically receive:

```
TENANT.CREATE

TENANT.UPDATE

AUTHORIZATION.PERMISSION.GRANT

AUTHORIZATION.PERMISSION.REVOKE

AUTHORIZATION.RULE.UPDATE

AUDIT.CROSS_TENANT.READ

AUDIT.SENSITIVE_DATA.READ

DATA_INGESTION.UPLOAD
```

### `BANK_TECH_ADMIN`

Verify:

```
DATA_INGESTION.READ
DATA_INGESTION.UPLOAD
```

and no unrelated default permission.

### `BANK_BOARD_DIRECTOR`

Verify:

```
DASHBOARD.READ
REPORT.READ
REPORT.EXPORT
AUDIT.READ
```

### `BANK_REGIONAL_MANAGER`

Verify:

```
USER.READ
DASHBOARD.READ
REPORT.READ
REPORT.EXPORT
```

### `BANK_BRANCH_MANAGER`

Verify:

```
USER.READ
DASHBOARD.READ
REPORT.READ
```

### `BANK_AUDITOR`

Verify:

```
DASHBOARD.READ
REPORT.READ
AUDIT.READ
```

and no write permissions.

### Global Validation

Also verify:

```
No duplicate role_id + permission_id mapping.

No mapping references missing role.

No mapping references missing permission.

No self-service pseudo-permission mapping exists.

No internal service pseudo-permission mapping exists.

No scope information is stored in role_permissions.

No user_id is stored in role_permissions.

No is_sensitive value is duplicated into role_permissions.

No requires_step_up_mfa value is duplicated into role_permissions.
```

For the fresh system bootstrap:

```
roles.permission_version = 1
```

must remain the initial baseline after inserting all role-permission rows.

* * *

## 9\. Suggested Seeder Log Output

Useful startup/deployment logging:

```
[Seeder][Authorization][RolePermissions] Starting

[Seeder][Authorization][RolePermissions]
SUPER_ADMIN → TENANT.CREATE → EXISTS

[Seeder][Authorization][RolePermissions]
SUPER_ADMIN → DATA_INGESTION.UPLOAD → CREATED

[Seeder][Authorization][RolePermissions]
SALES_HEAD → TENANT.CREATE → CREATED

[Seeder][Authorization][RolePermissions]
SALES_MANAGER → TENANT.CREATE → CREATED

[Seeder][Authorization][RolePermissions]
PLATFORM_SUPPORT → DATA_INGESTION.READ → CREATED

[Seeder][Authorization][RolePermissions]
BANK_HR_HEAD → DEVICE.REVOKE → EXISTS

[Seeder][Authorization][RolePermissions]
BANK_TECH_ADMIN → DATA_INGESTION.UPLOAD → CREATED

[Seeder][Authorization][RolePermissions]
BANK_AUDITOR → AUDIT.READ → EXISTS

...

[Seeder][Authorization][RolePermissions]
Completed
Created: 18
Existing: 44
Revoked Preserved: 2
Failed: 0
```

If an expected baseline mapping already exists in revoked state:

```
[Seeder][Authorization][RolePermissions]
BANK_HR_HEAD → DEVICE.REVOKE

Status:
REVOKED

Action:
PRESERVED
```

Do not log:

```
User PII

Session IDs

Device Push Tokens

MFA Values

Credentials

Secrets
```

Role codes and permission codes are safe and useful for seed diagnostics.

* * *

**Final locked role permission seed set**

```
SUPER_ADMIN
└── ALL ACTIVE EXECUTABLE HUMAN-FACING PERMISSIONS

SALES_HEAD
├── USER_MANAGEMENT.TEAM.READ
├── USER.UPDATE
├── USER.DEACTIVATE
├── TENANT.CREATE
├── TENANT.READ
├── USER.READ
├── USER.INVITE
├── DASHBOARD.READ
├── REPORT.READ
└── REPORT.EXPORT

SALES_MANAGER
├── USER_MANAGEMENT.TEAM.READ
├── USER.UPDATE
├── USER.DEACTIVATE
├── TENANT.CREATE
├── TENANT.READ
├── USER.READ
├── USER.INVITE
├── DASHBOARD.READ
└── REPORT.READ

SALES_EXECUTIVE
├── USER_MANAGEMENT.TEAM.READ
├── TENANT.CREATE
├── TENANT.READ
├── USER.READ (Release 1, 2026-10-28)
├── DASHBOARD.READ
└── REPORT.READ

PLATFORM_SUPPORT
├── TENANT.READ
├── USER.READ
├── SESSION.READ
├── DEVICE.READ
├── AUTHORIZATION.ROLE.READ
├── AUTHORIZATION.PERMISSION.READ
├── AUTHORIZATION.ASSIGNMENT.READ
├── AUTHORIZATION.SCOPE.READ
├── AUTHORIZATION.RULE.READ
├── NOTIFICATION.CONFIG.READ
├── NOTIFICATION.TEMPLATE.READ
├── AUDIT.READ
├── DASHBOARD.READ
├── REPORT.READ
└── DATA_INGESTION.READ

BANK_HR_HEAD
├── USER.READ
├── USER.INVITE
├── USER.UPDATE
├── USER.DEACTIVATE
├── SESSION.READ
├── SESSION.REVOKE
├── DEVICE.READ
├── DEVICE.REVOKE
├── AUTHORIZATION.ROLE.READ
├── AUTHORIZATION.ASSIGNMENT.READ
├── AUTHORIZATION.ASSIGNMENT.CREATE
├── AUTHORIZATION.ASSIGNMENT.REVOKE
├── AUTHORIZATION.SCOPE.READ
├── AUTHORIZATION.SCOPE.UPDATE
├── DASHBOARD.READ
└── REPORT.READ

BANK_TECH_ADMIN
├── DATA_INGESTION.READ
└── DATA_INGESTION.UPLOAD

BANK_BOARD_DIRECTOR
├── DASHBOARD.READ
├── REPORT.READ
├── REPORT.EXPORT
└── AUDIT.READ

BANK_REGIONAL_MANAGER
├── USER.READ
├── DASHBOARD.READ
├── REPORT.READ
└── REPORT.EXPORT

BANK_BRANCH_MANAGER
├── USER.READ
├── DASHBOARD.READ
└── REPORT.READ

BANK_AUDITOR
├── DASHBOARD.READ
├── REPORT.READ
└── AUDIT.READ
```

The baseline follows:

```
Permission
    → WHAT the role can do

Role Assignment Scope
    → WHERE a particular user can do it

Role Assignment Rules
    → WHICH roles the actor may assign
      and under which scope relationship

Dashboard / Report Configuration
    → WHICH dashboards and reports are applicable
      within the actor's authorized scope
```

Initial seed:

```
permission_version = 1
```

Subsequent effective role-permission changes:

```
Grant
Revoke
Regrant
    ↓
permission_version++
    ↓
Authorization Cache Invalidation
    ↓
Audit Event
```

## Department permissions and invitation restrictions

Seed all four permissions from 3.3.4.1. User Management Code Constants [[3.3.4.1. User Management Code Constants]] to SUPER\_ADMIN using the existing all-active-human permission policy; no other default role receives them. Existing Head/Manager USER.INVITE remains. SALES\_EXECUTIVE has no USER.INVITE and no invitation delegation to any role, including BANK\_HR\_HEAD. It retains the previously approved TENANT.CREATE commercial capability; department creation grants no tenant access. Inspect current role mappings during migration rather than blindly revoking unrelated custom grants; report any explicit conflicting Executive invitation grant for reviewed removal before exposure.

## Executive capability distinction — final D11

SALES\_EXECUTIVE retains TENANT.CREATE with the same sensitive/fresh-MFA rules. It creates an unassigned prospect, not tenant ownership or a target. No USER.INVITE and no invitation delegation to any role. This supersedes any older read-only/no-tenant-create guidance.

## Self-inclusive My Team read grants

| Role | New permission | Scope / policy |
| --- | --- | --- |
| SUPER\_ADMIN | USER\_MANAGEMENT.TEAM.READ | PLATFORM; self+Sales descendants |
| SALES\_HEAD | USER\_MANAGEMENT.TEAM.READ | PLATFORM; self+own descendants |
| SALES\_MANAGER | USER\_MANAGEMENT.TEAM.READ | PLATFORM; self+own descendants |
| SALES\_EXECUTIVE | USER\_MANAGEMENT.TEAM.READ | PLATFORM; self only |

No USER.INVITE grant is added to Executives. Existing Head/Manager USER.READ remains. Release 1 (2026-10-28) supersedes the earlier "no USER.READ for Executives" rule and the Head/Manager read distinction: Executives hold USER.READ at PLATFORM, and every Sales caller sees the whole Sales organization (flat directory). Permission catalogue becomes44. SYSTEM role counts/UUIDs, delegation rules and operational status preservation remain unchanged. These additions are pending implementation, not evidence they are seeded.

## Combined seed verification

After prerequisite Department/Executive changes integrate, verify44 permission definitions,11 role identities and19 delegation tuples, plus actual role-permission grant tuples. Keep TEAM.READ separate from USER.READ/USER.INVITE. Do not rely solely on role grant-count summaries or reset operator revocations.

## Sales user management grants and boundaries

| Role | Existing permission now granted | Required scope/business policy |
| --- | --- | --- |
| SALES\_HEAD | USER.UPDATE | PLATFORM; own Managers/Executives only;fresh MFA |
| SALES\_HEAD | USER.DEACTIVATE | PLATFORM; own Managers/Executives only;fresh MFA |
| SALES\_MANAGER | USER.UPDATE | PLATFORM; own reporting Executives only;fresh MFA |
| SALES\_MANAGER | USER.DEACTIVATE | PLATFORM; own reporting Executives only;fresh MFA |

SUPER\_ADMIN retains executable permission coverage; no new write grant to SALES\_EXECUTIVE or PLATFORM\_SUPPORT (Release 1 adds only the read grant USER.READ to SALES\_EXECUTIVE). Existing Bank HR tenant grants are unchanged and never authorize this Sales workflow. Add no ASSIGNMENT.CREATE/REVOKE grant merely to support Edit. Membership/management target policy is mandatory despite PLATFORM. Permission total44,role identities11,delegation19 unchanged. Preserve operational revocations on reruns and register tests/Swagger policy together.

## 18 October 2026 — consolidated seed baseline and reported implementation

Fresh baseline expected totals: 44 permission definitions, 11 role identities, 115 role-permission rows and 19 delegation rules, as reported by the feat/user-lifecycle implementation session. The earlier directory slice reported 111 mappings; these four Head/Manager grants bring the total to 115. Verify the full actual catalogue in the fresh-database gate; this publication is not an independent code execution.

SUPER\_ADMIN's all-executable-human-permissions expansion includes TEAM.READ. Sales Head and Manager each receive USER\_MANAGEMENT.TEAM.READ, USER.UPDATE and USER.DEACTIVATE alongside their earlier grants; Executive receives TEAM.READ and TENANT.CREATE but no USER.INVITE, USER.UPDATE or USER.DEACTIVATE. Fresh MFA and the target/subtree/protected-role policies remain required for administrative writes.

Existing operator-revoked mappings remain revoked on ordinary seed reruns. Deactivation capability seeding does not expose its CRM-dependent HTTP route. No broad Authorization assignment-management grant is added to Sales roles.

## Prospect creation and approval grants — 18 October 2026

3.7.12 canonical mapping extension [[3.7.12. Prospect and Approval Permission Seed Extension]]: Super Admin gains all3 new definitions through ordinary executable-permission expansion; Head all3, Manager READ+ASSIGN, Executive READ only. Nine new tuples bring reported115 to expected124 on a fresh database; actual integration seed counts must verify this. Existing operator-revoked mappings remain revoked. No broad TENANT.UPDATE grant is added to Sales roles by this slice; Archive/Restore remain documented follow-ups gated on explicit grants.

The older unconditional 'creation starts unassigned' sentence is superseded: seniors can optionally nominate an eligible owner (Sales Head, Manager or Executive within the D4 owner scope as amended 26 October 2026) during creation under the new assignment permission; Executive-only submission proposes self but remains unowned until approval. Creator identity alone grants no ownership. No Executive user-invitation capability is added.

## Prospect and Approval baseline grants — 19 October 2026

| Role | Permission | Initial status |
| --- | --- | --- |
| SUPER\_ADMIN | SALES\_CRM.PROSPECT.ASSIGN | ACTIVE |
| SUPER\_ADMIN | APPROVAL.READ | ACTIVE |
| SUPER\_ADMIN | APPROVAL.DECIDE | ACTIVE |
| SALES\_HEAD | SALES\_CRM.PROSPECT.ASSIGN | ACTIVE |
| SALES\_HEAD | APPROVAL.READ | ACTIVE |
| SALES\_HEAD | APPROVAL.DECIDE | ACTIVE |
| SALES\_MANAGER | SALES\_CRM.PROSPECT.ASSIGN | ACTIVE |
| SALES\_MANAGER | APPROVAL.READ | ACTIVE |
| SALES\_EXECUTIVE | APPROVAL.READ | ACTIVE |

Nine new mappings bring the fresh baseline from 115 to 124; 47 permission definitions, 11 roles and 19 delegation rules. Super Admin receives its three mappings through allActiveHumanPermissions, not duplicate special-case insertions. Existing runtime revocations remain revoked. Heads gain three, Managers two and Executives one; Executives gain neither ASSIGN nor DECIDE. This does not grant Archive/Restore.

## Release 1 grant: SALES\_EXECUTIVE USER.READ —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index.

| Role | Permission | Scope | Initial status |
| --- | --- | --- | --- |
| SALES\_EXECUTIVE | USER.READ | PLATFORM | ACTIVE |

- This is the explicit grant for the flat Sales directory (P1): Executives read List Users, Get Users Summary, List User Filter Options and Get User Details. It grants no action.

- It is in `system-role-permission-catalogue.ts` on `feat/r1-user-management`; the seeder is additive. One new tuple: the documented fresh baseline of 124 role-permission rows is expected to become 125. Actual seed counts must verify this in the fresh-database gate. Existing operator-revoked mappings remain revoked.

- **Unchanged:** Heads and Managers hold USER.READ, USER.INVITE, USER.UPDATE, USER.DEACTIVATE and USER\_MANAGEMENT.TEAM.READ. Executives hold no write permission (no USER.INVITE, USER.UPDATE or USER.DEACTIVATE).

## Active Clients role-permission grants, 2026-11-01 (Built, slice 3)

noteea45df9dcc89panel\_c1

**Built 2026-11-01 (Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Source: docs/decisions/2026-11-01-active-clients.md ("Constants", "Permissions and role grants", "Build log: slice 3"). The five permissions are defined on 3.6.2.2 and 3.7.2. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Built 2026-11-01 (Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Source: docs/decisions/2026-11-01-active-clients.md ("Constants", "Permissions and role grants", "Build log: slice 3"). The five permissions are defined on 3.6.2.2 and 3.7.2. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

| Role | Permission | Initial status |
| --- | --- | --- |
| SALES\_HEAD | SALES\_CRM.CLIENT.READ | ACTIVE |
| SALES\_HEAD | SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN | ACTIVE |
| SALES\_MANAGER | SALES\_CRM.CLIENT.READ | ACTIVE |
| SALES\_MANAGER | SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN | ACTIVE |
| SALES\_EXECUTIVE | SALES\_CRM.CLIENT.READ | ACTIVE |
| SALES\_EXECUTIVE | SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN | ACTIVE |

- Six new mapping rows in `system-role-permission-catalogue.ts`: Sales Head, Sales Manager and Sales Executive each gain `READ` and `INVITE_HR_ADMIN`. Explicit mappings, no inheritance. The assignment scope of each new grant is not stated by the design record; follow the existing Sales grant policy and confirm at implementation.

- Super Admin receives all five (`READ`, `INVITE_HR_ADMIN`, `UPDATE`, `DEACTIVATE`, `RESTORE`) through `ALL_ACTIVE_CATALOGUE_PERMISSIONS`; no explicit rows. `UPDATE`, `DEACTIVATE` and `RESTORE` are granted to no other role.

- `INVITE_HR_ADMIN` for Sales roles is limited to clients the caller owns (a Sales CRM rule, not an Authorization rule); Super Admin may invite for any client.

- **Totals on feat/active-clients after slice 3: 65 permissions and 170 role-permission baseline rows (159 to 170: six Sales rows and five Super Admin rows), counted from the catalogue.** Existing operator-revoked mappings remain revoked; the seeder is additive.
