---
pageId: "97681433"
title: "3.7.2. Permission Data Seeder"
spaceKey: "MIDAS"
version: 15
lastModified: "2026-11-01T12:30:59.525Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/97681433/3.7.2.+Permission+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.2. Permission Data Seeder

> **Info**
>
> Approved create-user amendment — 2026-10-17

|  |
| --- |

## Tenant creation clarification for all Sales levels

TENANT.CREATE already exists; no new permission code is needed for hierarchy skipping. Its role mappings now include SALES\_EXECUTIVE as well as existing Head/Manager and Super Admin coverage. Preserve is\_sensitive/requires\_step\_up\_mfa policy; do not weaken assurance to make creation convenient. No reporting-parent pair is a permission grant.

## 1\. Final Permission Seed Data

| `permission_code` | `permission_name` | `description` | `resource_code` | `action_code` | `status` | `is_sensitive` | `requires_step_up_mfa` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `TENANT.CREATE` | Create Tenant | Allows creation of a new tenant/bank subject to platform authorization policy. | `TENANT` | `CREATE` | `ACTIVE` | `1` | `1` |
| `TENANT.READ` | Read Tenant | Allows viewing tenant/bank information within the actor's authorized scope. | `TENANT` | `READ` | `ACTIVE` | `0` | `0` |
| `TENANT.UPDATE` | Update Tenant | Allows modification of tenant/bank information within the actor's authorized scope. | `TENANT` | `UPDATE` | `ACTIVE` | `1` | 1 |
| `USER.READ` | Read User | Allows viewing another user's information within authorized scope. | `USER` | `READ` | `ACTIVE` | `0` | `0` |
| `USER.INVITE` | Invite User | Allows initiating user invitation/onboarding subject to role-assignment and scope policy. | `USER` | `INVITE` | `ACTIVE` | `1` | `0` |
| `USER.UPDATE` | Update User | Allows modifying another user's permitted information or lifecycle state. | `USER` | `UPDATE` | `ACTIVE` | `1` | `1` |
| `USER.DEACTIVATE` | Deactivate User | Allows deactivating another user subject to authorization and lifecycle policy. | `USER` | `DEACTIVATE` | `ACTIVE` | `1` | `1` |
| `SESSION.READ` | Read User Sessions | Allows viewing another user's active sessions within authorized scope. | `SESSION` | `READ` | `ACTIVE` | `1` | `0` |
| `SESSION.REVOKE` | Revoke User Session | Allows administratively revoking another user's active session. | `SESSION` | `REVOKE` | `ACTIVE` | `1` | `1` |
| `DEVICE.READ` | Read User Devices | Allows viewing another user's recognized devices within authorized scope. | `DEVICE` | `READ` | `ACTIVE` | `1` | `0` |
| `DEVICE.REVOKE` | Revoke User Device | Allows administratively revoking another user's recognized device. | `DEVICE` | `REVOKE` | `ACTIVE` | `1` | `1` |
| `AUTHORIZATION.ROLE.READ` | Read Roles | Allows viewing role definitions and associated authorization metadata. | `AUTHORIZATION_ROLE` | `READ` | `ACTIVE` | `0` | `0` |
| `AUTHORIZATION.ROLE.CREATE` | Create Role | Allows creation of eligible custom roles. | `AUTHORIZATION_ROLE` | `CREATE` | `ACTIVE` | `1` | `1` |
| `AUTHORIZATION.ROLE.UPDATE` | Update Role | Allows modification of eligible role metadata and configuration. | `AUTHORIZATION_ROLE` | `UPDATE` | `ACTIVE` | `1` | `1` |
| `AUTHORIZATION.ROLE.DEACTIVATE` | Deactivate Role | Allows deactivation of eligible roles subject to protected-role policy. | `AUTHORIZATION_ROLE` | `DEACTIVATE` | `ACTIVE` | `1` | `1` |
| `AUTHORIZATION.PERMISSION.READ` | Read Permissions | Allows viewing the system-defined permission catalogue. | `AUTHORIZATION_PERMISSION` | `READ` | `ACTIVE` | `0` | `0` |
| `AUTHORIZATION.PERMISSION.GRANT` | Grant Permission | Allows granting an existing system permission to an eligible role. | `AUTHORIZATION_PERMISSION` | `GRANT` | `ACTIVE` | `1` | `1` |
| `AUTHORIZATION.PERMISSION.REVOKE` | Revoke Permission | Allows revoking an existing permission from an eligible role. | `AUTHORIZATION_PERMISSION` | `REVOKE` | `ACTIVE` | `1` | `1` |
| `AUTHORIZATION.ASSIGNMENT.READ` | Read Role Assignments | Allows viewing user-role assignments within authorized scope. | `AUTHORIZATION_ASSIGNMENT` | `READ` | `ACTIVE` | `1` | `0` |
| `AUTHORIZATION.ASSIGNMENT.CREATE` | Create Role Assignment | Allows assigning an eligible role to a user subject to assignment rules and scope policy. | `AUTHORIZATION_ASSIGNMENT` | `CREATE` | `ACTIVE` | `1` | `1` |
| `AUTHORIZATION.ASSIGNMENT.REVOKE` | Revoke Role Assignment | Allows revoking an eligible role assignment from a user. | `AUTHORIZATION_ASSIGNMENT` | `REVOKE` | `ACTIVE` | `1` | `1` |
| `AUTHORIZATION.SCOPE.READ` | Read Assignment Scopes | Allows viewing scopes attached to user-role assignments. | `AUTHORIZATION_SCOPE` | `READ` | `ACTIVE` | `1` | `0` |
| `AUTHORIZATION.SCOPE.UPDATE` | Update Assignment Scopes | Allows adding, modifying, or revoking scopes attached to eligible role assignments. | `AUTHORIZATION_SCOPE` | `UPDATE` | `ACTIVE` | `1` | `1` |
| `AUTHORIZATION.RULE.READ` | Read Assignment Rules | Allows viewing role-assignment delegation rules. | `AUTHORIZATION_RULE` | `READ` | `ACTIVE` | `1` | `0` |
| `AUTHORIZATION.RULE.UPDATE` | Update Assignment Rules | Allows modifying role-assignment delegation rules. | `AUTHORIZATION_RULE` | `UPDATE` | `ACTIVE` | `1` | `1` |
| `NOTIFICATION.CONFIG.READ` | Read Notification Configuration | Allows viewing administratively managed Notification type/channel policy. | `NOTIFICATION_CONFIG` | `READ` | `ACTIVE` | `0` | `0` |
| `NOTIFICATION.CONFIG.UPDATE` | Update Notification Configuration | Allows modifying administratively managed Notification type/channel policy. | `NOTIFICATION_CONFIG` | `UPDATE` | `ACTIVE` | `1` | `1` |
| `NOTIFICATION.TEMPLATE.READ` | Read Notification Templates | Allows viewing Notification template definitions through administrative tooling. | `NOTIFICATION_TEMPLATE` | `READ` | `ACTIVE` | `0` | `0` |
| `NOTIFICATION.TEMPLATE.UPDATE` | Update Notification Templates | Allows creating, updating, activating, or deactivating eligible Notification templates. | `NOTIFICATION_TEMPLATE` | `UPDATE` | `ACTIVE` | `1` | `1` |
| `AUDIT.READ` | Read Audit Events | Allows searching and viewing Audit events within the actor's authorized scope. | `AUDIT` | `READ` | `ACTIVE` | `1` | `0` |
| `AUDIT.EXPORT` | Export Audit Events | Allows requesting or generating exports of authorized Audit data. | `AUDIT` | `EXPORT` | `ACTIVE` | `1` | `1` |
| `AUDIT.CROSS_TENANT.READ` | Read Cross-Tenant Audit Events | Allows searching and viewing Audit events across tenant boundaries. | `AUDIT_CROSS_TENANT` | `READ` | `ACTIVE` | `1` | `1` |
| `AUDIT.SENSITIVE_DATA.READ` | Read Sensitive Audit Data | Allows viewing decrypted or otherwise restricted Audit fields where policy permits. | `AUDIT_SENSITIVE_DATA` | `READ` | `ACTIVE` | `1` | `1` |
| `AUDIT.ARCHIVE.RETRIEVE` | Retrieve Archived Audit Data | Allows requesting retrieval of archived Audit data. | `AUDIT_ARCHIVE` | `RETRIEVE` | `ACTIVE` | `1` | `1` |
| `DASHBOARD.READ` | View Dashboard | Allows viewing dashboards and dashboard data within authorized scope. | `DASHBOARD` | `READ` | `ACTIVE` | `0` | `0` |
| `REPORT.READ` | View Report | Allows viewing reports within authorized scope. | `REPORT` | `READ` | `ACTIVE` | `0` | `0` |
| `REPORT.EXPORT` | Export Report | Allows exporting authorized report data. | `REPORT` | `EXPORT` | `ACTIVE` | `1` | `1` |
| `DATA_INGESTION.READ` | Read Data Upload History | Allows viewing bank-data upload history, processing status, file metadata, and safe validation results within authorized scope. | `DATA_INGESTION` | `READ` | `ACTIVE` | `1` | `0` |
| `DATA_INGESTION.UPLOAD` | Upload Bank Data | Allows submitting approved bank data files into the platform data-ingestion workflow within authorized tenant scope. | `DATA_INGESTION` | `UPLOAD` | `ACTIVE` | `1` | `1` |
| USER\_MANAGEMENT.DEPARTMENT.READ | Read Department | Super Admin-managed Department metadata; explicit PLATFORM policy. | DEPARTMENT | READ | ACTIVE | 0 | 0 |
| USER\_MANAGEMENT.DEPARTMENT.CREATE | Create Department | Super Admin-managed Department metadata; explicit PLATFORM policy. | DEPARTMENT | CREATE | ACTIVE | 1 | 1 |
| USER\_MANAGEMENT.DEPARTMENT.UPDATE | Update Department | Super Admin-managed Department metadata; explicit PLATFORM policy. | DEPARTMENT | UPDATE | ACTIVE | 1 | 1 |
| USER\_MANAGEMENT.DEPARTMENT\_MAPPING.UPDATE | Update Department Mappings | Super Admin-managed Department metadata; explicit PLATFORM policy. | DEPARTMENT\_MAPPING | UPDATE | ACTIVE | 1 | 1 |
| SALES\_CRM.PROSPECT.ASSIGN | Assign Prospect Owner | Allows assigning or transferring the owner of a prospect to an eligible Sales Head, Manager or Executive within the actor’s authorized sales scope. | SALES\_CRM\_PROSPECT | ASSIGN | ACTIVE | 1 | 1 |
| APPROVAL.READ | Read Approval Requests | Allows reading approval requests within the actor’s current maker, reviewer or platform oversight scope. | APPROVAL | READ | ACTIVE | 0 | 0 |
| APPROVAL.DECIDE | Decide Approval Requests | Allows eligible routed reviewers to approve or reject requests and eligible platform administrators to reassign pending reviewers under policy. | APPROVAL | DECIDE | ACTIVE | 1 | 1 |

### Developer Implementation Guidance

The descriptions above explain the business capability at a high level. The following rules clarify the exact authorization boundary developers should enforce.

#### `TENANT.CREATE`

Allows creation of a new bank/tenant.

Implementation must still enforce:

```text
Permission:
TENANT.CREATE

+

Applicable Platform Scope

+

Business Validation

+

Step-Up MFA
```

This permission does not imply unrestricted modification of an existing tenant.

* * *

#### `TENANT.READ`

Allows viewing tenant information that falls within the actor's authorized scope.

It does not mean:

```
Read every tenant in the platform
```

unless the actor's scope separately permits platform-wide access.

* * *

#### `TENANT.UPDATE`

Allows modification of an existing tenant within authorized scope.

Sensitive fields may have additional business restrictions.

This capability does not automatically grant:

```
Tenant Creation

Tenant Deactivation

User Administration
```

* * *

#### `USER.READ`

Allows reading **another user's** information within authorized scope.

It is not required for:

```
Get Current User Identity Context
```

because self-read uses:

```
Authentication
+
Ownership
```

rather than RBAC.

* * *

#### `USER.INVITE`

Allows initiation of a user invitation.

It does not independently authorize:

```
Any Role

Any Tenant

Any Region

Any Branch
```

The Authorization module must still evaluate:

```
Role Assignment Rules

Target Role

Requested Scope

Actor's Existing Scope
```

* * *

#### `USER.UPDATE`

Allows modification of another user's permitted mutable attributes/state.

It does not mean every field on the Identity/User record is editable.

Protected fields and lifecycle operations must continue to use their corresponding business rules.

Step-up MFA is required.

* * *

#### `USER.DEACTIVATE`

Allows logical deactivation of another user.

It does not mean:

```
DELETE FROM users
```

The permission deliberately uses:

```
DEACTIVATE
```

instead of:

```
DELETE
```

because user history must remain preserved.

Step-up MFA is required.

* * *

#### `SESSION.READ`

Allows administrative/security viewing of another user's sessions.

It is not required for:

```
List My Active Sessions
```

Self-session visibility is ownership-based.

Because session information is security-sensitive:

```
is_sensitive = true
```

even though fresh MFA is not required merely to read it.

* * *

#### `SESSION.REVOKE`

Allows administrative revocation of another user's session.

It is not required when the authenticated user revokes their own session.

Step-up MFA is required because the operation changes another user's security state.

* * *

#### `DEVICE.READ`

Allows administrative/security viewing of another user's recognized devices.

It is not required for:

```
List My Recognized Devices
```

Device metadata remains subject to data-masking/privacy rules where applicable.

* * *

#### `DEVICE.REVOKE`

Allows administrative revocation of another user's recognized device.

This may result in related security consequences defined by Identity, such as:

```
Session Revocation

Refresh Token Revocation

Device Re-Verification
```

The permission authorizes the operation but Identity owns the resulting lifecycle.

Step-up MFA is required.

* * *

#### `AUTHORIZATION.ROLE.READ`

Allows viewing role definitions.

This may include:

```
Role Code

Role Name

Category

Origin

Status

Protected Flag

Permission Version
```

It does not grant permission to modify a role.

* * *

#### `AUTHORIZATION.ROLE.CREATE`

Allows creating eligible custom roles.

It does not permit:

```
Creating SYSTEM roles

Creating another SUPER_ADMIN role definition

Bypassing protected-role policy
```

Step-up MFA is required.

* * *

#### `AUTHORIZATION.ROLE.UPDATE`

Allows updating eligible role configuration.

Protected system roles remain subject to additional restrictions.

For example:

```
SUPER_ADMIN.is_protected = true
```

must still be honored even if the actor holds this permission.

Step-up MFA is required.

* * *

#### `AUTHORIZATION.ROLE.DEACTIVATE`

Allows deactivation of eligible roles.

It does not mean:

```
Hard Delete Role
```

and it must not bypass:

```
Protected Role Policy

Active Assignment Constraints

System Role Restrictions
```

Step-up MFA is required.

* * *

#### `AUTHORIZATION.PERMISSION.READ`

Allows viewing the system permission catalogue.

It does not allow creation of arbitrary permission definitions.

Permission definitions remain application/platform owned.

* * *

#### `AUTHORIZATION.PERMISSION.GRANT`

Allows an existing system permission to be added to an eligible role.

It does not allow:

```
Creating a new permission code

Granting permissions to protected roles when policy forbids it

Bypassing scope or role-governance rules
```

Step-up MFA is required.

* * *

#### `AUTHORIZATION.PERMISSION.REVOKE`

Allows removing an existing permission from an eligible role.

The operation must update:

```
role_permissions
```

and increment the affected role's:

```
permission_version
```

according to the Authorization design.

Step-up MFA is required.

* * *

#### `AUTHORIZATION.ASSIGNMENT.READ`

Allows viewing role assignments belonging to other users within authorized scope.

It is distinct from simply reading role definitions.

Example:

```
Role Definition
    → BANK_HR_HEAD

Role Assignment
    → User U100 has BANK_HR_HEAD in Tenant T100
```

* * *

#### `AUTHORIZATION.ASSIGNMENT.CREATE`

Allows creation of a role assignment.

Permission alone is not sufficient.

The system must still evaluate:

```
Role Assignment Rule

Actor Role

Target Role

Requested Scope

Actor Scope

Target User Eligibility
```

Step-up MFA is required.

* * *

#### `AUTHORIZATION.ASSIGNMENT.REVOKE`

Allows revocation of an existing role assignment.

It should revoke the assignment according to its lifecycle model rather than physically deleting historical authorization state where retention is required.

Step-up MFA is required.

* * *

#### `AUTHORIZATION.SCOPE.READ`

Allows viewing scopes attached to role assignments.

Examples:

```
PLATFORM

TENANT

REGION

BRANCH
```

It does not permit changing them.

* * *

#### `AUTHORIZATION.SCOPE.UPDATE`

Allows modification of scopes attached to an eligible role assignment.

This may cover:

```
Add Scope

Change Scope

Revoke Scope
```

depending on the Authorization API design.

The actor must not be able to assign a broader scope than Authorization policy permits.

Step-up MFA is required.

* * *

#### `AUTHORIZATION.RULE.READ`

Allows viewing role-assignment delegation policy.

For example:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

It does not permit modifying that policy.

* * *

#### `AUTHORIZATION.RULE.UPDATE`

Allows modifying role-assignment delegation rules.

This is a highly sensitive capability because changing these rules changes:

```
Who may assign whom
+
At what scope
```

Step-up MFA is required.

* * *

#### `NOTIFICATION.CONFIG.READ`

Allows viewing administrative Notification configuration such as:

```
Notification Types

Enabled Channels

Default Channels

Mandatory Channels
```

It is not required for ordinary users to read their own notifications or preferences.

* * *

#### `NOTIFICATION.CONFIG.UPDATE`

Allows modification of administratively exposed Notification configuration.

It must not allow bypassing system invariants such as:

```
Mandatory Security Channel Requirements

Unsupported Channels

Protected Notification Types
```

Step-up MFA is required.

* * *

#### `NOTIFICATION.TEMPLATE.READ`

Allows viewing Notification template definitions.

This is administrative template access and is distinct from a user simply receiving/rendering a notification.

* * *

#### `NOTIFICATION.TEMPLATE.UPDATE`

Allows permitted template lifecycle operations such as:

```
Create New Template Version

Update Template

Activate Template

Deactivate Template
```

where supported by the administrative API.

Template placeholder validation remains mandatory.

Step-up MFA is required.

* * *

#### `AUDIT.READ`

Allows searching and viewing Audit events within the actor's already-authorized scope.

Examples:

```text
Bank Auditor
    → own tenant only
    → 503/2020 until the Tenant hierarchy is available

Platform Support
    → PLATFORM-scoped AUDIT.READ without AUDIT.CROSS_TENANT.READ
    → platform-level events only
```

This permission alone does not grant:

```
Cross-Tenant Access

Decrypted Sensitive Fields

Archive Retrieval

Export
```

Those are deliberately separate capabilities.

* * *

#### `AUDIT.EXPORT`

Allows generation/request of Audit exports for data already visible to the actor.

It does not enlarge the actor's visibility scope.

Conceptually:

```
AUDIT.READ determines what may be viewed.

AUDIT.EXPORT determines whether it may be exported.
```

Step-up MFA is required.

* * *

#### `AUDIT.CROSS_TENANT.READ`

Allows Audit searches spanning tenant boundaries.

This capability is intended for eligible platform-level actors such as:

```
Super Admin

Authorized Compliance/Security roles
```

It must not be inferred purely from tenant absence or query parameters.

It is required together with PLATFORM-scoped `AUDIT.READ`; PLATFORM scope alone never grants tenant events.

Step-up MFA is required.

* * *

#### `AUDIT.SENSITIVE_DATA.READ`

Allows the Audit projection layer to return restricted/decrypted fields where Audit policy permits.

Example:

```
Stored:
email_encrypted
email_masked

Without permission:
h*****@example.com

With AUDIT.SENSITIVE_DATA.READ:
hardik@example.com
```

The permission does not override unrelated privacy controls such as:

```
IP retention-stage policy

Legal restrictions

Field-specific masking rules
```

When a detail view is projected, it is evaluated without auditing through 3.5.2.I3 Evaluate Authorization. Lacking it, or lacking fresh MFA, yields the masked view, not an error and not a step-up event.

Step-up MFA is required.

* * *

#### `AUDIT.ARCHIVE.RETRIEVE`

Allows request-based retrieval of archived Audit data stored outside the hot Cosmos store.

This does not make archive data directly searchable through the normal hot Audit query API.

The capability applies when Phase 2 archive retrieval is implemented.

Step-up MFA is required.

* * *

#### `DASHBOARD.READ`

Allows viewing dashboards and their authorized KPI/data projections.

The permission does not itself define:

```
Which tenant

Which region

Which branch

Which dashboard category
```

Those boundaries come from Authorization scope and Dashboard-level audience/configuration.

For example, a `BANK_HR_HEAD` may have `DASHBOARD.READ` but should only receive HR/User/Tenant-management dashboards made available to that role/context, not executive dashboards.

* * *

#### `REPORT.READ`

Allows viewing reports within authorized scope.

It does not permit export.

Report availability may additionally depend on report type/audience configuration.

* * *

#### `REPORT.EXPORT`

Allows exporting report data the actor is otherwise authorized to view.

It does not expand the actor's data visibility.

Step-up MFA is required due to the higher data-exfiltration risk.

* * *

#### `DATA_INGESTION.READ`

Allows viewing historical bank-data upload information within authorized tenant scope.

This may include:

```
Upload Batch History

Uploaded File Metadata

Upload Timestamp

Processing Status

Processing Completion Status

Safe Validation Summary

Safe Processing Error Summary
```

It does not automatically allow:

```
Uploading New Data

Downloading Raw Source Files

Viewing Another Tenant's Uploads

Changing Historical Upload Records
```

The permission is marked sensitive because upload metadata and processing information relate directly to bank data operations.

Fresh MFA is not required merely to view the history.

* * *

#### `DATA_INGESTION.UPLOAD`

Allows submitting approved bank data files into the platform's ingestion workflow.

Implementation must still enforce:

```
Permission:
DATA_INGESTION.UPLOAD

+

Authorized Tenant Scope

+

Supported File Type / Schema

+

Configured File Size Limits

+

Data Validation

+

Step-Up MFA
```

This permission does not authorize:

```
Uploading Data for Another Tenant

Bypassing Validation

Direct Database Modification

Modifying Historical Upload Records
```

Step-up MFA is required because a successful upload can materially affect downstream bank dashboards, reports, analytics, and historical data.

* * *

### Self-Service Permissions Intentionally Not Defined

The following should not be seeded:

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

Self-service APIs use:

```
Authenticated Principal
+
Ownership Enforcement
+
Optional Step-Up MFA
```

rather than role permissions.

### Internal Service Permissions Intentionally Not Defined

The following should also not be seeded:

```
AUDIT.CREATE
AUDIT.PUBLISH
AUDIT.INGEST

NOTIFICATION.CREATE
NOTIFICATION.SEND
NOTIFICATION.PROCESS
NOTIFICATION.RETRY
```

These represent trusted system/module operations, not human-facing RBAC capabilities.

* * *

## 2\. Columns the Seeder Should Set

For system permissions, explicitly set:

```
permission_code
permission_name
description
resource_code
action_code
status
is_sensitive
requires_step_up_mfa
```

Let the database generate/manage:

```
permission_id
created_at
updated_at
row_version
```

For system-seeded permissions:

```
created_by = NULL
updated_by = NULL
```

Permission definitions are platform-owned seed data.

* * *

## 3\. TypeScript Seed Definition

```js
export const SYSTEM_PERMISSION_SEEDS = [
  {
    permissionCode: 'TENANT.CREATE',
    permissionName: 'Create Tenant',
    description:
      'Allows creation of a new tenant/bank subject to platform authorization policy.',
    resourceCode: 'TENANT',
    actionCode: 'CREATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'TENANT.READ',
    permissionName: 'Read Tenant',
    description:
      "Allows viewing tenant/bank information within the actor's authorized scope.",
    resourceCode: 'TENANT',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: false,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'TENANT.UPDATE',
    permissionName: 'Update Tenant',
    description:
      "Allows modification of tenant/bank information within the actor's authorized scope.",
    resourceCode: 'TENANT',
    actionCode: 'UPDATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'USER.READ',
    permissionName: 'Read User',
    description:
      "Allows viewing another user's information within authorized scope.",
    resourceCode: 'USER',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: false,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'USER.INVITE',
    permissionName: 'Invite User',
    description:
      'Allows initiating user invitation/onboarding subject to role-assignment and scope policy.',
    resourceCode: 'USER',
    actionCode: 'INVITE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'USER.UPDATE',
    permissionName: 'Update User',
    description:
      "Allows modifying another user's permitted information or lifecycle state.",
    resourceCode: 'USER',
    actionCode: 'UPDATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'USER.DEACTIVATE',
    permissionName: 'Deactivate User',
    description:
      'Allows deactivating another user subject to authorization and lifecycle policy.',
    resourceCode: 'USER',
    actionCode: 'DEACTIVATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'SESSION.READ',
    permissionName: 'Read User Sessions',
    description:
      "Allows viewing another user's active sessions within authorized scope.",
    resourceCode: 'SESSION',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'SESSION.REVOKE',
    permissionName: 'Revoke User Session',
    description:
      "Allows administratively revoking another user's active session.",
    resourceCode: 'SESSION',
    actionCode: 'REVOKE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'DEVICE.READ',
    permissionName: 'Read User Devices',
    description:
      "Allows viewing another user's recognized devices within authorized scope.",
    resourceCode: 'DEVICE',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'DEVICE.REVOKE',
    permissionName: 'Revoke User Device',
    description:
      "Allows administratively revoking another user's recognized device.",
    resourceCode: 'DEVICE',
    actionCode: 'REVOKE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'AUTHORIZATION.ROLE.READ',
    permissionName: 'Read Roles',
    description:
      'Allows viewing role definitions and associated authorization metadata.',
    resourceCode: 'AUTHORIZATION_ROLE',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: false,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'AUTHORIZATION.ROLE.CREATE',
    permissionName: 'Create Role',
    description:
      'Allows creation of eligible custom roles.',
    resourceCode: 'AUTHORIZATION_ROLE',
    actionCode: 'CREATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'AUTHORIZATION.ROLE.UPDATE',
    permissionName: 'Update Role',
    description:
      'Allows modification of eligible role metadata and configuration.',
    resourceCode: 'AUTHORIZATION_ROLE',
    actionCode: 'UPDATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'AUTHORIZATION.ROLE.DEACTIVATE',
    permissionName: 'Deactivate Role',
    description:
      'Allows deactivation of eligible roles subject to protected-role policy.',
    resourceCode: 'AUTHORIZATION_ROLE',
    actionCode: 'DEACTIVATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'AUTHORIZATION.PERMISSION.READ',
    permissionName: 'Read Permissions',
    description:
      'Allows viewing the system-defined permission catalogue.',
    resourceCode: 'AUTHORIZATION_PERMISSION',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: false,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'AUTHORIZATION.PERMISSION.GRANT',
    permissionName: 'Grant Permission',
    description:
      'Allows granting an existing system permission to an eligible role.',
    resourceCode: 'AUTHORIZATION_PERMISSION',
    actionCode: 'GRANT',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'AUTHORIZATION.PERMISSION.REVOKE',
    permissionName: 'Revoke Permission',
    description:
      'Allows revoking an existing permission from an eligible role.',
    resourceCode: 'AUTHORIZATION_PERMISSION',
    actionCode: 'REVOKE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'AUTHORIZATION.ASSIGNMENT.READ',
    permissionName: 'Read Role Assignments',
    description:
      'Allows viewing user-role assignments within authorized scope.',
    resourceCode: 'AUTHORIZATION_ASSIGNMENT',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'AUTHORIZATION.ASSIGNMENT.CREATE',
    permissionName: 'Create Role Assignment',
    description:
      'Allows assigning an eligible role to a user subject to assignment rules and scope policy.',
    resourceCode: 'AUTHORIZATION_ASSIGNMENT',
    actionCode: 'CREATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'AUTHORIZATION.ASSIGNMENT.REVOKE',
    permissionName: 'Revoke Role Assignment',
    description:
      'Allows revoking an eligible role assignment from a user.',
    resourceCode: 'AUTHORIZATION_ASSIGNMENT',
    actionCode: 'REVOKE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'AUTHORIZATION.SCOPE.READ',
    permissionName: 'Read Assignment Scopes',
    description:
      'Allows viewing scopes attached to user-role assignments.',
    resourceCode: 'AUTHORIZATION_SCOPE',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'AUTHORIZATION.SCOPE.UPDATE',
    permissionName: 'Update Assignment Scopes',
    description:
      'Allows adding, modifying, or revoking scopes attached to eligible role assignments.',
    resourceCode: 'AUTHORIZATION_SCOPE',
    actionCode: 'UPDATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'AUTHORIZATION.RULE.READ',
    permissionName: 'Read Assignment Rules',
    description:
      'Allows viewing role-assignment delegation rules.',
    resourceCode: 'AUTHORIZATION_RULE',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'AUTHORIZATION.RULE.UPDATE',
    permissionName: 'Update Assignment Rules',
    description:
      'Allows modifying role-assignment delegation rules.',
    resourceCode: 'AUTHORIZATION_RULE',
    actionCode: 'UPDATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'NOTIFICATION.CONFIG.READ',
    permissionName: 'Read Notification Configuration',
    description:
      'Allows viewing administratively managed Notification type/channel policy.',
    resourceCode: 'NOTIFICATION_CONFIG',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: false,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'NOTIFICATION.CONFIG.UPDATE',
    permissionName: 'Update Notification Configuration',
    description:
      'Allows modifying administratively managed Notification type/channel policy.',
    resourceCode: 'NOTIFICATION_CONFIG',
    actionCode: 'UPDATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'NOTIFICATION.TEMPLATE.READ',
    permissionName: 'Read Notification Templates',
    description:
      'Allows viewing Notification template definitions through administrative tooling.',
    resourceCode: 'NOTIFICATION_TEMPLATE',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: false,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'NOTIFICATION.TEMPLATE.UPDATE',
    permissionName: 'Update Notification Templates',
    description:
      'Allows creating, updating, activating, or deactivating eligible Notification templates.',
    resourceCode: 'NOTIFICATION_TEMPLATE',
    actionCode: 'UPDATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'AUDIT.READ',
    permissionName: 'Read Audit Events',
    description:
      "Allows searching and viewing Audit events within the actor's authorized scope.",
    resourceCode: 'AUDIT',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'AUDIT.EXPORT',
    permissionName: 'Export Audit Events',
    description:
      'Allows requesting or generating exports of authorized Audit data.',
    resourceCode: 'AUDIT',
    actionCode: 'EXPORT',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'AUDIT.CROSS_TENANT.READ',
    permissionName: 'Read Cross-Tenant Audit Events',
    description:
      'Allows searching and viewing Audit events across tenant boundaries.',
    resourceCode: 'AUDIT_CROSS_TENANT',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'AUDIT.SENSITIVE_DATA.READ',
    permissionName: 'Read Sensitive Audit Data',
    description:
      'Allows viewing decrypted or otherwise restricted Audit fields where policy permits.',
    resourceCode: 'AUDIT_SENSITIVE_DATA',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'AUDIT.ARCHIVE.RETRIEVE',
    permissionName: 'Retrieve Archived Audit Data',
    description:
      'Allows requesting retrieval of archived Audit data.',
    resourceCode: 'AUDIT_ARCHIVE',
    actionCode: 'RETRIEVE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'DASHBOARD.READ',
    permissionName: 'View Dashboard',
    description:
      'Allows viewing dashboards and dashboard data within authorized scope.',
    resourceCode: 'DASHBOARD',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: false,
    requiresStepUpMfa: false,
  },

  {
    permissionCode: 'REPORT.READ',
    permissionName: 'View Report',
    description:
      'Allows viewing reports within authorized scope.',
    resourceCode: 'REPORT',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: false,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'REPORT.EXPORT',
    permissionName: 'Export Report',
    description:
      'Allows exporting authorized report data.',
    resourceCode: 'REPORT',
    actionCode: 'EXPORT',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },

  {
    permissionCode: 'DATA_INGESTION.READ',
    permissionName: 'Read Data Upload History',
    description:
      'Allows viewing bank-data upload history, processing status, file metadata, and safe validation results within authorized scope.',
    resourceCode: 'DATA_INGESTION',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'DATA_INGESTION.UPLOAD',
    permissionName: 'Upload Bank Data',
    description:
      'Allows submitting approved bank data files into the platform data-ingestion workflow within authorized tenant scope.',
    resourceCode: 'DATA_INGESTION',
    actionCode: 'UPLOAD',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'USER_MANAGEMENT.DEPARTMENT.READ',
    permissionName: 'Read Department',
    description: 'Super Admin-managed Department metadata; explicit PLATFORM policy.',
    resourceCode: 'DEPARTMENT',
    actionCode: 'READ',
    status: 'ACTIVE',
    isSensitive: false,
    requiresStepUpMfa: false,
  },
  {
    permissionCode: 'USER_MANAGEMENT.DEPARTMENT.CREATE',
    permissionName: 'Create Department',
    description: 'Super Admin-managed Department metadata; explicit PLATFORM policy.',
    resourceCode: 'DEPARTMENT',
    actionCode: 'CREATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'USER_MANAGEMENT.DEPARTMENT.UPDATE',
    permissionName: 'Update Department',
    description: 'Super Admin-managed Department metadata; explicit PLATFORM policy.',
    resourceCode: 'DEPARTMENT',
    actionCode: 'UPDATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
    permissionCode: 'USER_MANAGEMENT.DEPARTMENT_MAPPING.UPDATE',
    permissionName: 'Update Department Mappings',
    description: 'Super Admin-managed Department metadata; explicit PLATFORM policy.',
    resourceCode: 'DEPARTMENT_MAPPING',
    actionCode: 'UPDATE',
    status: 'ACTIVE',
    isSensitive: true,
    requiresStepUpMfa: true,
  },
  {
  "permissionCode": "SALES_CRM.PROSPECT.ASSIGN",
  "permissionName": "Assign Prospect Owner",
  "description": "Allows assigning or transferring the owner of a prospect to an eligible Sales Head, Manager or Executive within the actor’s authorized sales scope.",
  "resourceCode": "SALES_CRM_PROSPECT",
  "actionCode": "ASSIGN",
  "status": "ACTIVE",
  "isSensitive": true,
  "requiresStepUpMfa": true
},
  {
  "permissionCode": "APPROVAL.READ",
  "permissionName": "Read Approval Requests",
  "description": "Allows reading approval requests within the actor’s current maker, reviewer or platform oversight scope.",
  "resourceCode": "APPROVAL",
  "actionCode": "READ",
  "status": "ACTIVE",
  "isSensitive": false,
  "requiresStepUpMfa": false
},
  {
  "permissionCode": "APPROVAL.DECIDE",
  "permissionName": "Decide Approval Requests",
  "description": "Allows eligible routed reviewers to approve or reject requests and eligible platform administrators to reassign pending reviewers under policy.",
  "resourceCode": "APPROVAL",
  "actionCode": "DECIDE",
  "status": "ACTIVE",
  "isSensitive": true,
  "requiresStepUpMfa": true
},
  {
  "permissionCode": "USER_MANAGEMENT.TEAM.READ",
  "permissionName": "Read My Team",
  "description": "Allows reading the actor’s authorized Sales team cohort; hierarchy and workload policy remain mandatory.",
  "resourceCode": "USER_MANAGEMENT",
  "actionCode": "TEAM.READ",
  "status": "ACTIVE",
  "isSensitive": false,
  "requiresStepUpMfa": false
},
] as const;
```

* * *

## 4\. Idempotency Key

The seeder should use:

```
permission_code
```

as the stable lookup key.

`permission_code` is the immutable machine-readable identifier intended for:

```
Application Code
Authorization Guards
Configuration
Seed Scripts
Tests
Documentation
Audit Context
```

Conceptually:

```
Find permission by permission_code
        ↓
Exists?
    ├── No
    │     → Insert
    │
    └── Yes
          → Validate platform-owned fields
          → Reconcile only fields allowed by seed policy
```

Permission IDs should not be hard-coded into the seed.

* * *

## 5\. What the Seeder Should Reconcile

For system permissions, it is recommended that the seeder treats these as **platform-owned**:

```
permission_name
description
resource_code
action_code
is_sensitive
requires_step_up_mfa
```

Be careful with:

```
status
```

We should not blindly reset it on every deployment.

Recommended behavior:

```
permission_code
    → immutable stable key
    → never modify automatically

permission_name / description
    → safe to update from seed definition

resource_code
    → enforce expected value

action_code
    → enforce expected value

is_sensitive
    → enforce expected security classification

requires_step_up_mfa
    → enforce expected security policy

status
    → insert as ACTIVE
    → do not automatically reactivate if later intentionally INACTIVE
```

The seeder must never use a source-controlled `ACTIVE` value to unintentionally undo a deliberate lifecycle decision.

### Security Metadata

Unlike `status`, these fields should be treated as authoritative application security policy:

```
is_sensitive
requires_step_up_mfa
```

If a deployment expects:

```
AUTHORIZATION.PERMISSION.GRANT

requires_step_up_mfa = true
```

but an environment contains:

```
requires_step_up_mfa = false
```

the seeder should reconcile the value.

### `is_sensitive` Does Not Imply Step-Up MFA

These are independent controls.

For example:

```
TENANT.UPDATE

is_sensitive = true
requires_step_up_mfa = true
```

is valid.

Conceptually:

```
is_sensitive
    → enhanced security/audit classification

requires_step_up_mfa
    → fresh MFA required before operation
```

* * *

## 6\. Recommended Upsert Policy

| Field | On Insert | On Existing Record |
| --- | --- | --- |
| `permission_code` | Set | Never modify |
| `permission_name` | Set | Reconcile |
| `description` | Set | Reconcile |
| `resource_code` | Set | Reconcile/enforce |
| `action_code` | Set | Reconcile/enforce |
| `status` | `ACTIVE` | Preserve current value |
| `is_sensitive` | Seed value | Reconcile/enforce |
| `requires_step_up_mfa` | Seed value | Reconcile/enforce |
| `created_by` | `NULL` | Preserve |
| `updated_by` | `NULL` | Use system/null according to implementation |

Permission codes should be treated as effectively immutable after release.

If a permission needs to be retired:

```
ACTIVE
    ↓
INACTIVE
```

should normally be preferred over physical deletion.

A permission rename should be handled as a controlled migration rather than ordinary seed reconciliation.

* * *

## 7\. Example Seeder Logic

Conceptually:

```js
for (const seed of SYSTEM_PERMISSION_SEEDS) {
  const existing =
    await permissionRepository.findByCode(
      seed.permissionCode,
    );

  if (!existing) {
    await permissionRepository.create({
      ...seed,
      createdBy: null,
      updatedBy: null,
    });

    continue;
  }

  await permissionRepository.updateSeedManagedFields(
    existing.permissionId,
    {
      permissionName: seed.permissionName,
      description: seed.description,
      resourceCode: seed.resourceCode,
      actionCode: seed.actionCode,
      isSensitive: seed.isSensitive,
      requiresStepUpMfa: seed.requiresStepUpMfa,

      // deliberately NOT:
      // status
    },
  );
}
```

The actual ORM implementation can vary, but that behavior is what should be locked.

Do not use a simple:

```
DELETE ALL
+
INSERT ALL
```

strategy for permission seed data.

Permissions may already be referenced by:

```
role_permissions
Audit History
Application Security Policy
```

and should preserve stable identity.

* * *

## 8\. Seeder Validation After Execution

After permissions are seeded, validate:

```
Expected Permission Catalogue = 43
```

And verify:

```
No duplicate permission_code

Every resource_code is populated

Every action_code is populated

Every newly created permission has status = ACTIVE

All is_sensitive values match seed definition

All requires_step_up_mfa values match seed definition
```

Specifically verify that self-service-only permissions are **not** present:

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

Also verify that internal service capabilities are **not** represented as human RBAC permissions:

```
AUDIT.CREATE

AUDIT.PUBLISH

AUDIT.INGEST

NOTIFICATION.CREATE

NOTIFICATION.SEND

NOTIFICATION.PROCESS

NOTIFICATION.RETRY
```

Verify user lifecycle naming:

```
USER.DEACTIVATE
    → EXISTS

USER.DELETE
    → DOES NOT EXIST
      in a fresh deployment
```

Verify Data Ingestion capabilities:

```
DATA_INGESTION.READ
    → EXISTS
    → is_sensitive = true
    → requires_step_up_mfa = false

DATA_INGESTION.UPLOAD
    → EXISTS
    → is_sensitive = true
    → requires_step_up_mfa = true
```

Also verify sensitive capabilities such as:

```
AUTHORIZATION.PERMISSION.GRANT
AUTHORIZATION.PERMISSION.REVOKE
AUTHORIZATION.ASSIGNMENT.CREATE
AUTHORIZATION.ASSIGNMENT.REVOKE
AUTHORIZATION.RULE.UPDATE
AUDIT.EXPORT
AUDIT.CROSS_TENANT.READ
AUDIT.SENSITIVE_DATA.READ
REPORT.EXPORT
DATA_INGESTION.UPLOAD
```

have the expected security classification and step-up MFA configuration.

* * *

## 9\. Suggested Seeder Log Output

Useful startup/deployment logging:

```
[Seeder][Authorization][Permissions] Starting

[Seeder][Authorization][Permissions]
TENANT.CREATE → EXISTS

[Seeder][Authorization][Permissions]
USER.DEACTIVATE → CREATED

[Seeder][Authorization][Permissions]
AUTHORIZATION.PERMISSION.GRANT → UPDATED

[Seeder][Authorization][Permissions]
AUDIT.READ → EXISTS

[Seeder][Authorization][Permissions]
DATA_INGESTION.READ → CREATED

[Seeder][Authorization][Permissions]
DATA_INGESTION.UPLOAD → CREATED

...

[Seeder][Authorization][Permissions]
Completed
Expected: 43
Created: 14
Updated: 3
Existing: 26
Failed: 0
```

If a permission exists but has a security-policy mismatch:

```
[Seeder][Authorization][Permissions]
AUTHORIZATION.PERMISSION.GRANT
requires_step_up_mfa:
false → true
UPDATED
```

Do not log:

```
Database implementation details unnecessarily

Sensitive user information

Secrets
```

Permission definitions themselves contain no secrets.

* * *

**Final locked permission seed set**

```
TENANT
├── TENANT.CREATE
├── TENANT.READ
└── TENANT.UPDATE

USER
├── USER.READ
├── USER.INVITE
├── USER.UPDATE
└── USER.DEACTIVATE

SESSION
├── SESSION.READ
└── SESSION.REVOKE

DEVICE
├── DEVICE.READ
└── DEVICE.REVOKE

AUTHORIZATION_ROLE
├── AUTHORIZATION.ROLE.READ
├── AUTHORIZATION.ROLE.CREATE
├── AUTHORIZATION.ROLE.UPDATE
└── AUTHORIZATION.ROLE.DEACTIVATE

AUTHORIZATION_PERMISSION
├── AUTHORIZATION.PERMISSION.READ
├── AUTHORIZATION.PERMISSION.GRANT
└── AUTHORIZATION.PERMISSION.REVOKE

AUTHORIZATION_ASSIGNMENT
├── AUTHORIZATION.ASSIGNMENT.READ
├── AUTHORIZATION.ASSIGNMENT.CREATE
└── AUTHORIZATION.ASSIGNMENT.REVOKE

AUTHORIZATION_SCOPE
├── AUTHORIZATION.SCOPE.READ
└── AUTHORIZATION.SCOPE.UPDATE

AUTHORIZATION_RULE
├── AUTHORIZATION.RULE.READ
└── AUTHORIZATION.RULE.UPDATE

NOTIFICATION_CONFIG
├── NOTIFICATION.CONFIG.READ
└── NOTIFICATION.CONFIG.UPDATE

NOTIFICATION_TEMPLATE
├── NOTIFICATION.TEMPLATE.READ
└── NOTIFICATION.TEMPLATE.UPDATE

AUDIT
├── AUDIT.READ
├── AUDIT.EXPORT
├── AUDIT.CROSS_TENANT.READ
├── AUDIT.SENSITIVE_DATA.READ
└── AUDIT.ARCHIVE.RETRIEVE

DASHBOARD
└── DASHBOARD.READ

REPORT
├── REPORT.READ
└── REPORT.EXPORT

DATA_INGESTION
├── DATA_INGESTION.READ
└── DATA_INGESTION.UPLOAD
```

All permissions are:

```
Platform/Application Owned

Stable Machine Identifiers

Initial status = ACTIVE

Human-Facing RBAC Capabilities
```

Self-service operations are governed by:

```
Authentication
+
Ownership
+
Business/Security Policy
+
Optional Step-Up MFA
```

and are therefore not duplicated as RBAC permissions.

Internal system operations are governed through:

```
Trusted Internal Application / Service Boundaries
```

and are therefore not represented as human permissions such as:

```
AUDIT.CREATE
NOTIFICATION.CREATE
```

The current locked permission catalogue contains:

```
44 permissions
```

## Department administration permission seed extension

| permission\_code | resource\_code | action\_code | status | sensitive | step-up |
| --- | --- | --- | --- | --- | --- |
| USER\_MANAGEMENT.DEPARTMENT.READ | DEPARTMENT | READ | ACTIVE | false | false |
| USER\_MANAGEMENT.DEPARTMENT.CREATE | DEPARTMENT | CREATE | ACTIVE | true | true |
| USER\_MANAGEMENT.DEPARTMENT.UPDATE | DEPARTMENT | UPDATE | ACTIVE | true | true |
| USER\_MANAGEMENT.DEPARTMENT\_MAPPING.UPDATE | DEPARTMENT\_MAPPING | UPDATE | ACTIVE | true | true |

These are system-defined human-facing permissions. Add them to the actual seed catalogue, registry, tests and Swagger security requirements. SUPER\_ADMIN executable-permission seeding covers them; no grant to Sales Executive, Sales Head, Sales Manager, Platform Support or bank roles. Eligible Department discovery uses USER.INVITE, not these administration permissions. Existing permission IDs/status are preserved.

## Team-read permission extension

| permission\_code | resource\_code | action\_code | status | is\_sensitive | requires\_step\_up\_mfa |
| --- | --- | --- | --- | --- | --- |
| USER\_MANAGEMENT.TEAM.READ | USER\_MANAGEMENT | TEAM.READ | ACTIVE | false | false |

Approved for the directory/team slice: one additional system-defined executable read permission; catalogue total44 (43+1), with11 roles and19 delegation rules unchanged. Team cohort policy remains mandatory. This is not USER.READ, USER.INVITE or a protected-administrator continuity permission. Registry, bootstrap coverage and tests update together; seed reruns preserve operational revocations.

## Directory read assurance clarification

USER.READ remains is\_sensitive=false and requires\_step\_up\_mfa=false. TEAM.READ is also non-sensitive/no-step-up. This says nothing about bypassing assurance for other permissions. Final combined baseline count44; prerequisite Department extension43, then TEAM.READ+1.

## User lifecycle permission reuse

No new permission definitions. USER.UPDATE and USER.DEACTIVATE stay ACTIVE,sensitive=true,requires\_step\_up\_mfa=true. Combined baseline remains44 permission definitions,11 roles,19 delegation tuples. Add no broad Authorization assignment permissions to Sales actors; trusted USER\_UPDATE is fixed to USER.UPDATE.

## Prospect and Approvals permission extension — 18 October 2026

3.7.12 [[3.7.12. Prospect and Approval Permission Seed Extension]] adds exactly SALES\_CRM.PROSPECT.ASSIGN (sensitive/fresh MFA), APPROVAL.READ (non-sensitive/no step-up), APPROVAL.DECIDE (sensitive/fresh MFA). New resource/action registrations follow the existing seed registry. Earlier44-definition totals are superseded for this future slice by47, with11roles/19rules unchanged. Ordinary seed reruns preserve operator revocations and central permission-version semantics. This publication does not seed or grant anything.

## Reviewed TENANT.UPDATE assurance amendment

Set requires\_step\_up\_mfa=true for TENANT.UPDATE through the approved system security-metadata reconciliation and central permission-version/cache invalidation protocol. is\_sensitive remains true. TENANT.CREATE remains fresh-MFA=true; TENANT.READ remains false. Actual Super Admin catalogue GETs use TENANT.READ, not a special bypass of a sensitive UPDATE check. No permission or mapping counts change.

## Executable seed descriptors — 19 October 2026

| permission\_code | permission\_name | description | resource\_code | action\_code | is\_sensitive | requires\_step\_up\_mfa |
| --- | --- | --- | --- | --- | --- | --- |
| SALES\_CRM.PROSPECT.ASSIGN | Assign Prospect Owner | Allows assigning or transferring the owner of a prospect to an eligible Sales Head, Manager or Executive within the actor’s authorized sales scope. | SALES\_CRM\_PROSPECT | ASSIGN | true | true |
| APPROVAL.READ | Read Approval Requests | Allows reading approval requests within the actor’s current maker, reviewer or platform oversight scope. | APPROVAL | READ | false | false |
| APPROVAL.DECIDE | Decide Approval Requests | Allows eligible routed reviewers to approve or reject requests and eligible platform administrators to reassign pending reviewers under policy. | APPROVAL | DECIDE | true | true |

Status ACTIVE on first creation. Use existing stable permission IDs and seeder reconciliation policy. Resource and action are separate dot-free identifiers; the public permission\_code retains dots. These definitions bring the fresh baseline to 47; ordinary reruns preserve operational revocations.

The full seed example now includes the already-approved TEAM.READ definition that was previously shown only in the extension table. Its existing published resource/action tuple is retained here; this reconciliation does not allocate another permission or change its stable identity.

## Active Clients permission seed extension, 2026-11-01 (Built, slice 3)

note58e98fcbbceepanel\_c1

**Built 2026-11-01 (Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Source: docs/decisions/2026-11-01-active-clients.md ("Constants", "Permissions and role grants", "Build log: slice 3"). The five permissions are seeded by the module-owned permission seeder with no migration. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Built 2026-11-01 (Active Clients slice 3; local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed).** Source: docs/decisions/2026-11-01-active-clients.md ("Constants", "Permissions and role grants", "Build log: slice 3"). The five permissions are seeded by the module-owned permission seeder with no migration. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

| permission\_code | resource\_code | action\_code | requires\_step\_up\_mfa |
| --- | --- | --- | --- |
| SALES\_CRM.CLIENT.READ | SALES\_CRM\_CLIENT | READ | false (passive) |
| SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN | SALES\_CRM\_CLIENT | INVITE\_HR\_ADMIN | true |
| SALES\_CRM.CLIENT.UPDATE | SALES\_CRM\_CLIENT | UPDATE | true |
| SALES\_CRM.CLIENT.DEACTIVATE | SALES\_CRM\_CLIENT | DEACTIVATE | true |
| SALES\_CRM.CLIENT.RESTORE | SALES\_CRM\_CLIENT | RESTORE | true |

Five new definitions in `system-permission-code.ts` and `system-permission-catalogue.ts`, status ACTIVE on first creation, resource `SALES_CRM_CLIENT`, resource and action separate dot-free identifiers, the public permission\_code retains dots. `SALES_CRM.CLIENT.READ` is passive; `.INVITE_HR_ADMIN`, `.UPDATE`, `.DEACTIVATE` and `.RESTORE` are sensitive and require step-up MFA. **The fresh baseline on feat/active-clients is now 65 permissions (60 to 65), counted from the catalogue.** The 47 shown elsewhere on this page is the earlier baseline. Ordinary seed reruns preserve operator revocations and central permission-version semantics.
