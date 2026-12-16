---
pageId: "97550339"
title: "3.7.1. Role Data Seeder"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-05T09:17:21.969Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/97550339/3.7.1.+Role+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.1. Role Data Seeder

> **Info**
>
> Approved create-user amendment — 2026-10-17

|  |
| --- |

## Business position compatibility

The role catalogue retains 11 roles. SALES\_EXECUTIVE is the canonical role and display name Sales Executive. Migrate the legacy role in place before seeding; routine runtime APIs still cannot change role\_code. PLATFORM\_ADMIN remains a User Management position, not a new role.

User Management constants [[3.3.4. User Management Constants & Configuration]]

## 1\. Final Role Seed Data

| `role_code` | `role_name` | `description` | `role_category` | `role_origin` | `status` | `is_protected` | `permission_version` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `SUPER_ADMIN` | Super Admin | Platform-level administrator with access governed through explicit Authorization permissions and platform scope. | `INTERNAL` | `SYSTEM` | `ACTIVE` | `1` | `1` |
| `SALES_HEAD` | Sales Head | Leads the platform sales organization and manages subordinate sales roles according to configured authorization policy. | `INTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |
| `SALES_MANAGER` | Sales Manager | Manages assigned sales teams and sales responsibilities within authorized scopes. | `INTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |
| `SALES_EXECUTIVE` | Sales Executive | Performs assigned sales activities within authorized tenant or business scopes. | `INTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |
| `PLATFORM_SUPPORT` | Platform Support | Provides operational and support access according to explicitly assigned read-oriented or support permissions. | `INTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |
| `BANK_HR_HEAD` | HR Admin | Bank-side HR administrator responsible for authorized user onboarding and personnel-related administration within the assigned tenant scope. | `EXTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |
| `BANK_TECH_ADMIN` | Tech Admin | Bank-side technical administrator responsible for authorized technical and platform-administration activities within the assigned tenant scope. | `EXTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |
| `BANK_BOARD_DIRECTOR` | Banking Leadership | Senior bank stakeholder with access to authorized executive, dashboard, reporting, and oversight capabilities. | `EXTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |
| `BANK_REGIONAL_MANAGER` | Regional Manager | Bank manager responsible for authorized activities across assigned regional scopes. | `EXTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |
| `BANK_BRANCH_MANAGER` | Branch Manager | Bank manager responsible for authorized activities within assigned branch scopes. | `EXTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |
| `BANK_AUDITOR` | Audit Viewer | Read-oriented bank role for authorized audit, compliance, reporting, and oversight activities. | `EXTERNAL` | `SYSTEM` | `ACTIVE` | `0` | `1` |

## 2\. Columns the Seeder Should Set

For system roles, explicitly set:

```
role_code
role_name
description
role_category
role_origin
status
is_protected
permission_version
```

Let the database generate/manage:

```
role_id
created_at
updated_at
row_version
```

For system-seeded roles:

```
created_by = NULL
updated_by = NULL
```

The table definition already permits `created_by` and `updated_by` to be null and identifies null `created_by` as appropriate for bootstrap/system-seeded roles.

## 3\. TypeScript Seed Definition

```
export const SYSTEM_ROLE_SEEDS = [
  {
    roleCode: 'SUPER_ADMIN',
    roleName: 'Super Admin',
    description:
      'Platform-level administrator with access governed through explicit Authorization permissions and platform scope.',
    roleCategory: 'INTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: true,
    permissionVersion: 1,
  },
  {
    roleCode: 'SALES_HEAD',
    roleName: 'Sales Head',
    description:
      'Leads the platform sales organization and manages subordinate sales roles according to configured authorization policy.',
    roleCategory: 'INTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
  {
    roleCode: 'SALES_MANAGER',
    roleName: 'Sales Manager',
    description:
      'Manages assigned sales teams and sales responsibilities within authorized scopes.',
    roleCategory: 'INTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
  {
    roleCode: 'SALES_EXECUTIVE',
    roleName: 'Sales Executive',
    description:
      'Performs assigned sales activities within authorized tenant or business scopes.',
    roleCategory: 'INTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
  {
    roleCode: 'PLATFORM_SUPPORT',
    roleName: 'Platform Support',
    description:
      'Provides operational and support access according to explicitly assigned read-oriented or support permissions.',
    roleCategory: 'INTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
  {
    roleCode: 'BANK_HR_HEAD',
    roleName: 'HR Admin',
    description:
      'Bank-side HR administrator responsible for authorized user onboarding and personnel-related administration within the assigned tenant scope.',
    roleCategory: 'EXTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
  {
    roleCode: 'BANK_TECH_ADMIN',
    roleName: 'Tech Admin',
    description:
      'Bank-side technical administrator responsible for authorized technical and platform-administration activities within the assigned tenant scope.',
    roleCategory: 'EXTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
  {
    roleCode: 'BANK_BOARD_DIRECTOR',
    roleName: 'Banking Leadership',
    description:
      'Senior bank stakeholder with access to authorized executive, dashboard, reporting, and oversight capabilities.',
    roleCategory: 'EXTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
  {
    roleCode: 'BANK_REGIONAL_MANAGER',
    roleName: 'Regional Manager',
    description:
      'Bank manager responsible for authorized activities across assigned regional scopes.',
    roleCategory: 'EXTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
  {
    roleCode: 'BANK_BRANCH_MANAGER',
    roleName: 'Branch Manager',
    description:
      'Bank manager responsible for authorized activities within assigned branch scopes.',
    roleCategory: 'EXTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
  {
    roleCode: 'BANK_AUDITOR',
    roleName: 'Audit Viewer',
    description:
      'Read-oriented bank role for authorized audit, compliance, reporting, and oversight activities.',
    roleCategory: 'EXTERNAL',
    roleOrigin: 'SYSTEM',
    status: 'ACTIVE',
    isProtected: false,
    permissionVersion: 1,
  },
] as const;
```

## 4\. Idempotency Key

The seeder should use:

```
role_code
```

as the stable lookup key.

That matches the data-model rule that `role_code` is the immutable machine-readable identifier intended for application code, migrations, configuration, and seed scripts.

Conceptually:

```
Find role by role_code
        ↓
Exists?
    ├── No
    │     → Insert
    │
    └── Yes
          → Validate platform-owned fields
          → Reconcile only fields allowed by seed policy
```

## 5\. What the Seeder Should Reconcile

For system roles, it is recommended that the seeder treats these as **platform-owned**:

```
role_name
description
role_category
role_origin
is_protected
```

But be careful with:

```
status
permission_version
```

We should **not blindly reset them** on every deployment.

Recommended behavior:

```
role_origin
    → enforce SYSTEM

role_category
    → enforce expected category

is_protected
    → enforce expected value

role_name / description
    → safe to update from seed definition

status
    → insert as ACTIVE
    → do not automatically reactivate if later intentionally INACTIVE

permission_version
    → insert as 1
    → never reset to 1 on subsequent seed runs
```

That is important because `permission_version` is supposed to monotonically increase when role permissions change.

So the seeder must never do:

```
existing.permissionVersion = 1;
```

on an existing role.

As built, "enforce" means verify: a stored role whose category or origin differs from the seed fails the run before anything is written, for a person to resolve. It is never silently converted (system-role-seeder.ts:220-222).

## 6\. Recommended Upsert Policy

| Field | On Insert | On Existing Record |
| --- | --- | --- |
| `role_code` | Set | Never modify |
| `role_name` | Set | Reconcile |
| `description` | Set | Reconcile |
| `role_category` | Set | Reconcile/enforce |
| `role_origin` | `SYSTEM` | Enforce `SYSTEM` |
| `status` | `ACTIVE` | Preserve current value (changes only through the approved lifecycle APIs) |
| `is_protected` | Seed value | Reconcile/enforce |
| `permission_version` | `1` | Preserve current value |
| `created_by` | `NULL` | Preserve |
| `updated_by` | `NULL` | Use system/null according to implementation |

## 7\. Example Seeder Logic

Conceptually:

```js
for (const seed of SYSTEM_ROLE_SEEDS) {
  const existing = await roleRepository.findByCode(seed.roleCode);

  if (!existing) {
    await roleRepository.create({
      ...seed,
      createdBy: null,
      updatedBy: null,
    });

    continue;
  }

  await roleRepository.updateSeedManagedFields(existing.roleId, {
    roleName: seed.roleName,
    description: seed.description,
    roleCategory: seed.roleCategory,
    roleOrigin: seed.roleOrigin,
    isProtected: seed.isProtected,

    // deliberately NOT:
    // status
    // permissionVersion
  });
}
```

The actual ORM implementation can vary, but that behavior is what I would lock.

## 8\. Seeder Validation After Execution

After roles are seeded, validate:

```
Expected System Roles = 11

SYSTEM roles present = 11
```

And specifically:

```
SUPER_ADMIN
    role_category = INTERNAL
    role_origin = SYSTEM
    is_protected = true
```

Also verify:

```
No duplicate role_code

No seeded CUSTOM roles

No BANK_FINANCE_REVIEWER seed

No permission_version reset
```

## 9\. Suggested Seeder Log Output

Useful startup/deployment logging:

```
[Seeder][Authorization][Roles] Starting

[Seeder][Authorization][Roles]
SUPER_ADMIN → EXISTS

[Seeder][Authorization][Roles]
SALES_HEAD → CREATED

...

[Seeder][Authorization][Roles]
Completed
Expected: 11
Created: 10
Updated: 0
Existing: 1
Failed: 0
```

Do not log database IDs unless useful for diagnostics.

* * *

**Final locked role seed set**

```
INTERNAL
├── SUPER_ADMIN
├── SALES_HEAD
├── SALES_MANAGER
├── SALES_EXECUTIVE
└── PLATFORM_SUPPORT

EXTERNAL
├── BANK_HR_HEAD
├── BANK_TECH_ADMIN
├── BANK_BOARD_DIRECTOR
├── BANK_REGIONAL_MANAGER
├── BANK_BRANCH_MANAGER
└── BANK_AUDITOR
```

All 11 are:

```
role_origin = SYSTEM
initial status = ACTIVE
initial permission_version = 1
```

Only:

```
SUPER_ADMIN
```

starts with:

```
is_protected = true
```

## Controlled role-code migration and safety

- Rename the existing system role in place: SALES\_REPRESENTATIVE → SALES\_EXECUTIVE and display name Sales Executive, preserving role\_id, assignments, scope references, mapping/rule IDs, lifecycle, provenance and permission\_version. Migrate User Management position values and SQL CHECK constraints in the same reviewed rollout.

- Preflight refuses duplicate legacy/new roles, ambiguous existing codes, unsupported profile departments or non-Sales records with no approved backfill. Do not insert a second role and move assignments or let seeders recreate the legacy role.

- Update source enums, validators, DTO/Swagger examples, seed catalogue references, tests, comments, repository Markdown, FE role-code references and current Confluence guidance. Historical immutable Audit documents and historical event snapshots retain event-time values.

- Create departments and mappings with stable UUIDs. Backfill internal Sales profiles to SALES.department\_id. Root PLATFORM\_ADMIN remains NULL. Existing unrelated optional employee fields remain unchanged. Unknown non-Sales employment requires explicit mapping, not a default guessed from roles.

- Add department\_id to user\_business\_profiles, validate FK/backfill and constraints, switch owning ports/queries, then retire department\_code. Identity users retain nullable phone storage for historical/bootstrap compatibility; required phone is a new invitation-workflow validation rule, not a blanket NOT NULL migration.

- Use a coordinated deployment/maintenance window or an explicitly tested expand/contract release: do not allow mixed legacy/new role writers. Invalidate affected role/metadata caches before serving the new contract. No normal user mutation API changes a system role code.

- Only after migrations and the role rename: seed permissions/roles, departments, role mappings, bootstrap. Ordinary seed reruns insert missing records but preserve operational statuses and administrator-managed department names/defaults/mappings. Fixed Sales relationships are verified; conflicts stop safely.
