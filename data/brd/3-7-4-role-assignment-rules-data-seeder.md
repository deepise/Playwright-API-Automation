---
pageId: "98041857"
title: "3.7.4. Role Assignment Rules Data Seeder"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-17T17:40:54.962Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/98041857/3.7.4.+Role+Assignment+Rules+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.4. Role Assignment Rules Data Seeder

> **Info**
>
> Approved create-user amendment — 2026-10-17

|  |
| --- |

## Flexible reporting hierarchy: delegation amendment

> **Info**
>
> Current design decision: reporting levels may be skipped when no eligible intermediate manager exists in the authorized placement branch. Supersedes the earlier strict four-level-only implementation instruction. Design publication does not verify code, migrations or CI.

| Target primary position | Preferred parent | Allowed fallback |
| --- | --- | --- |
| SALES\_HEAD | PLATFORM\_ADMIN (actual eligible SUPER\_ADMIN user) | None; root required |
| SALES\_MANAGER | SALES\_HEAD | PLATFORM\_ADMIN if no eligible Head in placement branch |
| SALES\_EXECUTIVE | SALES\_MANAGER | SALES\_HEAD if no eligible Manager; PLATFORM\_ADMIN if neither eligible Manager nor Head |

- Availability is evaluated within the actor-authorized placement branch and chosen ancestor, not unrelated platform-wide existence. An inactive/ineligible intermediate does not force assignment to it.

- Nearest eligible parent is the default and fallback requires authoritative availability checks; a client cannot assert that no managers exist.

- No automatic reparenting when a new intermediate joins. Explicit authorized reporting-line change closes old history and opens new line.

- User can have multiple Authorization roles but one primary business Sales position. Reporting parent never supplies role grants.

- Authorization permission, delegation rule, scope witness and business placement policy all pass independently. Super Admin reporting root is an actual eligible user ID, not a role code or fabricated record.

- Internal invitation creates PENDING reporting intent in shared UOW; activation revalidates manager and fallback eligibility before ACTIVE. If a newly available intermediate changes eligibility, do not silently reparent; require explicit reviewed reassignment.

- Concurrent selection/create/activation/reparent serialize on stable organization/branch hierarchy coordination plus consistent affected-user lock order; version/fallback availability must be revalidated within commit.

- Tenant/prospect creation by authorized Super Admin/Head/Manager/Executive starts unassigned: created\_by is provenance, not owner/target. Later assignment does not change reporting lines.

Add exactly SALES\_HEAD→SALES\_EXECUTIVE / WITHIN\_ASSIGNED\_SCOPE / ACTIVE; seed catalogue becomes19 tuples from previous18. Existing Super Admin→Head/Manager/Executive entries already support skip-level appointment. No new Manager→Head, Executive→user, or Super Admin self-assignment rule.

The new Head→Executive delegation permits invitation/assignment only with current USER.INVITE or operation permission and authoritative placement policy. A Executive reports directly to Head only when no eligible Manager exists in that authorized branch. Scope rule alone cannot enforce this, so User Management validation is mandatory.

Seed missing tuple idempotently by natural assigner/target/scope-rule key. Do not reset operator-revoked lifecycle/overwrite runtime rules silently; use controlled reconciliation consistent with existing seeder policy.

Reporting relationship model [[3.6.3.2. User Reporting Lines]]

Position and fallback constants [[3.3.4. User Management Constants & Configuration]]

## 1\. Final Role Assignment Rule Seed Data

The `role_assignment_rules` seed defines the baseline delegation policy for built-in system roles.

It answers:

```text
WHICH actor role may assign WHICH target role,
and under WHAT scope relationship?
```

A matching rule does **not** by itself grant assignment authority.

The complete decision still requires:

```
Required Administrative Permission

+

Matching ACTIVE Role Assignment Rule

+

Valid Actor Role Assignment

+

Valid Actor Scope

+

Requested Scope Satisfies scope_rule

+

Target Role Is ACTIVE

+

Protected Role / Security Policy

+

Optional Step-Up MFA / Approval
```

If no matching ACTIVE rule exists:

```
DENY
```

This is the default-deny behavior defined by the Authorization model. 3.6.2.6. Role Assignment Rules …

### Final Seed Records

| `assigner_role_code` | `target_role_code` | `scope_rule` | `status` |
| --- | --- | --- | --- |
| `SUPER_ADMIN` | `SALES_HEAD` | `ANY_SCOPE` | `ACTIVE` |
| `SUPER_ADMIN` | `SALES_MANAGER` | `ANY_SCOPE` | `ACTIVE` |
| `SUPER_ADMIN` | `SALES_EXECUTIVE` | `ANY_SCOPE` | `ACTIVE` |
| `SUPER_ADMIN` | `PLATFORM_SUPPORT` | `ANY_SCOPE` | `ACTIVE` |
| `SUPER_ADMIN` | `BANK_HR_HEAD` | `ANY_SCOPE` | `ACTIVE` |
| `SUPER_ADMIN` | `BANK_TECH_ADMIN` | `ANY_SCOPE` | `ACTIVE` |
| `SUPER_ADMIN` | `BANK_BOARD_DIRECTOR` | `ANY_SCOPE` | `ACTIVE` |
| `SUPER_ADMIN` | `BANK_REGIONAL_MANAGER` | `ANY_SCOPE` | `ACTIVE` |
| `SUPER_ADMIN` | `BANK_BRANCH_MANAGER` | `ANY_SCOPE` | `ACTIVE` |
| `SUPER_ADMIN` | `BANK_AUDITOR` | `ANY_SCOPE` | `ACTIVE` |
| `SALES_HEAD` | `SALES_MANAGER` | `WITHIN_ASSIGNED_SCOPE` | `ACTIVE` |
| `SALES_MANAGER` | `SALES_EXECUTIVE` | `WITHIN_ASSIGNED_SCOPE` | `ACTIVE` |
| `BANK_HR_HEAD` | `BANK_HR_HEAD` | `SAME_TENANT` | `ACTIVE` |
| `BANK_HR_HEAD` | `BANK_TECH_ADMIN` | `SAME_TENANT` | `ACTIVE` |
| `BANK_HR_HEAD` | `BANK_BOARD_DIRECTOR` | `SAME_TENANT` | `ACTIVE` |
| `BANK_HR_HEAD` | `BANK_REGIONAL_MANAGER` | `CHILD_SCOPE` | `ACTIVE` |
| `BANK_HR_HEAD` | `BANK_BRANCH_MANAGER` | `CHILD_SCOPE` | `ACTIVE` |
| `BANK_HR_HEAD` | `BANK_AUDITOR` | `SAME_TENANT` | `ACTIVE` |
| SALES\_HEAD | SALES\_EXECUTIVE | WITHIN\_ASSIGNED\_SCOPE | ACTIVE |

Current revised rule count:

```
19
```

The original data-model examples already included the Sales hierarchy and most Bank HR Head rules; the final seed above adds the approved `SUPER_ADMIN` coverage, adds `BANK_HR_HEAD → BANK_HR_HEAD`, and removes the earlier illustrative `BANK_REGIONAL_MANAGER → BANK_BRANCH_MANAGER` rule. The source explicitly states that the original rules were illustrative and needed business-policy validation before becoming final seed data. 3.6.2.6. Role Assignment Rules …

### Developer Implementation Guidance

The rules above define **delegation eligibility**, not ordinary feature permissions.

The following distinction must remain explicit:

```
role_permissions
    → WHAT a role may do

role_assignment_rules
    → WHICH roles that role may assign

user_role_assignment_scopes
    → WHERE the actor's role applies
```

Do not infer assignability from:

```
Role Name

Role Category

Organizational Seniority

Permission Alone
```

A user may possess:

```
AUTHORIZATION.ASSIGNMENT.CREATE
```

or:

```
USER.INVITE
```

and still be denied if no matching ACTIVE assignment rule exists.

* * *

### `SUPER_ADMIN`

`SUPER_ADMIN` may assign every other built-in system role.

Seeded target roles:

```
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

All use:

```
scope_rule = ANY_SCOPE
```

Developer interpretation:

```
SUPER_ADMIN is not constrained by its own role-assignment scope
for these rules, subject to broader platform security policy.
```

`ANY_SCOPE` does **not** mean:

```
No Authorization Checks
```

The actor must still have:

```
Active SUPER_ADMIN Assignment

Required Administrative Permission

Target Role ACTIVE

Protected Role Policy

Step-Up MFA where required
```

The Authorization model explicitly defines `ANY_SCOPE` this way. 3.6.2.6. Role Assignment Rules …

#### Super Admin Self-Assignment

Do not seed:

```
SUPER_ADMIN
    → SUPER_ADMIN
```

The current design recommends preventing:

```
ROLE_A → ROLE_A
```

unless there is a concrete future delegation requirement. 3.6.2.6. Role Assignment Rules …

Therefore another Super Admin cannot be created merely through this baseline role-assignment-rule set.

If the platform later needs controlled Super Admin appointment, that must be designed explicitly due to its security significance.

* * *

### `SALES_HEAD → SALES_MANAGER`

Rule:

```
SALES_HEAD
    → SALES_MANAGER
    → WITHIN_ASSIGNED_SCOPE

SALES_HEAD
    → SALES_EXECUTIVE
    → WITHIN_ASSIGNED_SCOPE
```

Developer interpretation:

A Sales Head may assign the Sales Manager role only within one of the Sales Head's own authorized scopes.

Example:

```
Sales Head Scope:
TENANT_A
TENANT_B
```

Allowed:

```
Assign SALES_MANAGER
Scope = TENANT_A
```

Allowed:

```
Assign SALES_MANAGER
Scope = TENANT_B
```

Denied:

```
Assign SALES_MANAGER
Scope = TENANT_C
```

unless the actor has another applicable assignment/scope that authorizes Tenant C.

The Authorization model defines `WITHIN_ASSIGNED_SCOPE` as requiring the requested assignment to fall within one of the actor's applicable scopes. 3.6.2.6. Role Assignment Rules …

* * *

### `SALES_MANAGER → SALES_EXECUTIVE`

Rule:

```
SALES_MANAGER
    → SALES_EXECUTIVE
    → WITHIN_ASSIGNED_SCOPE
```

Developer interpretation:

A Sales Manager may assign Sales Executives only within the manager's authorized business scope.

Example:

```
Sales Manager:
TENANT_A
```

Allowed:

```
SALES_EXECUTIVE
TENANT_A
```

Denied:

```
SALES_EXECUTIVE
TENANT_B
```

unless another valid scope exists.

This rule does not allow the Sales Manager to assign:

```
SALES_HEAD

SALES_MANAGER

PLATFORM_SUPPORT

Any Bank Role
```

because no corresponding ACTIVE rule exists.

* * *

### `BANK_HR_HEAD → BANK_HR_HEAD`

Rule:

```
BANK_HR_HEAD
    → BANK_HR_HEAD
    → SAME_TENANT
```

This is a deliberate business-policy exception to the general recommendation against same-role assignment.

The rule allows an existing Bank HR Head to appoint another Bank HR Head within the same tenant.

Example:

```
Current HR Head:
User A
Role = BANK_HR_HEAD
Tenant = BANK_A
```

Assignment:

```
User B
Role = BANK_HR_HEAD
Tenant = BANK_A
```

Result:

```
Potentially Allowed
```

subject to the required permission and other Authorization checks.

#### Existing HR Head Remains Unchanged

Creating another HR Head assignment must **not**:

```
Revoke the existing HR Head

Transfer the existing HR Head's role

Replace the existing HR Head

Move the existing HR Head's scope
```

After assignment:

```
User A
    → BANK_HR_HEAD
    → BANK_A
    → ACTIVE

User B
    → BANK_HR_HEAD
    → BANK_A
    → ACTIVE
```

Both assignments coexist.

If the existing HR Head later needs to be removed, that requires a separate explicit:

```
Role Assignment Revocation
```

The Assignment Rule does not modify existing assignments automatically. The Authorization model explicitly keeps existing assignments independent from later rule changes. 3.6.2.6. Role Assignment Rules …

#### Cross-Tenant HR Assignment

Actor:

```
BANK_HR_HEAD
Tenant = BANK_A
```

Request:

```
BANK_HR_HEAD
Tenant = BANK_B
```

Result:

```
DENY
```

because:

```
scope_rule = SAME_TENANT
```

* * *

### `BANK_HR_HEAD → BANK_TECH_ADMIN`

Rule:

```
BANK_HR_HEAD
    → BANK_TECH_ADMIN
    → SAME_TENANT
```

The HR Head may appoint a Bank Tech Admin only within the same bank/tenant.

Example:

```
HR Head:
BANK_A

Requested Tech Admin:
BANK_A
```

Potentially allowed.

Requested:

```
BANK_B
```

Denied.

The role-assignment rule does not grant Tech Admin permissions itself.

Those come from:

```
role_permissions
```

where Bank Tech Admin currently receives:

```
DATA_INGESTION.READ
DATA_INGESTION.UPLOAD
```

* * *

### `BANK_HR_HEAD → BANK_BOARD_DIRECTOR`

Rule:

```
BANK_HR_HEAD
    → BANK_BOARD_DIRECTOR
    → SAME_TENANT
```

The Bank HR Head may assign the Board Director role only within the HR Head's own tenant.

The role does not become assignable across tenants merely because the actor possesses:

```
AUTHORIZATION.ASSIGNMENT.CREATE
```

Both the permission and assignment rule must pass.

* * *

### `BANK_HR_HEAD → BANK_REGIONAL_MANAGER`

Rule:

```
BANK_HR_HEAD
    → BANK_REGIONAL_MANAGER
    → CHILD_SCOPE
```

Developer interpretation:

The HR Head operates at tenant level and may assign a Regional Manager to a region underneath that tenant.

Example:

```
Actor:
BANK_HR_HEAD
Tenant = BANK_A
```

Allowed:

```
BANK_REGIONAL_MANAGER
Region = BANK_A / WEST
```

Denied:

```
BANK_REGIONAL_MANAGER
Region = BANK_B / SOUTH
```

because the requested region is not a child of the actor's tenant scope.

The model explicitly defines `CHILD_SCOPE` as allowing assignment to a lower scope in the same organizational hierarchy. 3.6.2.6. Role Assignment Rules …

* * *

### `BANK_HR_HEAD → BANK_BRANCH_MANAGER`

Rule:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

Developer interpretation:

The HR Head may assign a Branch Manager to a branch belonging to their tenant.

Example:

```
Actor:
BANK_HR_HEAD
Tenant = BANK_A
```

Allowed:

```
BANK_BRANCH_MANAGER
Branch = BANK_A / WEST / MUMBAI
```

Denied:

```
BANK_BRANCH_MANAGER
Branch = BANK_B / SOUTH / BANGALORE
```

The original Authorization model uses this exact pattern as an example of child-scope assignment. 3.6.2.6. Role Assignment Rules …

* * *

### `BANK_HR_HEAD → BANK_AUDITOR`

Rule:

```
BANK_HR_HEAD
    → BANK_AUDITOR
    → SAME_TENANT
```

The HR Head may appoint Bank Auditors only for the same tenant.

Example:

```
BANK_HR_HEAD
Tenant = BANK_A

BANK_AUDITOR
Tenant = BANK_A
```

Potentially allowed.

Cross-tenant assignment remains denied.

* * *

### Bank Roles That Cannot Assign Roles

The following roles must have **no assignment rules as assigner**:

```
BANK_TECH_ADMIN

BANK_BOARD_DIRECTOR

BANK_REGIONAL_MANAGER

BANK_BRANCH_MANAGER

BANK_AUDITOR
```

This is intentional.

Even if one of these roles later receives an administrative permission accidentally or through future configuration, absence of an ACTIVE role-assignment rule still means:

```
DENY
```

Specifically:

```
BANK_REGIONAL_MANAGER
    → BANK_BRANCH_MANAGER
```

must **not** be seeded.

Branch Manager appointment must go through:

```
BANK_HR_HEAD
```

The same principle applies to:

```
Board Director

Auditor

Tech Admin

Regional Manager

Branch Manager
```

They must direct role-assignment requests through Bank HR.

* * *

### Role Assignment Is Not Role Transfer

When a role is assigned to another user:

```
Existing holder's role remains unchanged.
```

Example:

```
HR Head A
    → BANK_HR_HEAD
    → ACTIVE

HR Head A assigns HR Head B

Result:

HR Head A
    → BANK_HR_HEAD
    → ACTIVE

HR Head B
    → BANK_HR_HEAD
    → ACTIVE
```

Role transfer, replacement, or revocation is a separate workflow.

* * *

### Multiple Actor Roles

A user may hold multiple roles.

For example:

```
User U100

BANK_BOARD_DIRECTOR
+
BANK_HR_HEAD
```

Authorization may evaluate assignment rules from the actor's eligible active role assignments.

However, scope provenance must remain intact.

Do not calculate:

```
Union of role names
```

and then forget which scope belongs to which role assignment.

The Authorization model explicitly requires evaluating applicable rules from the actor's eligible active roles while preserving assignment scope. 3.6.2.6. Role Assignment Rules …

* * *

## 2\. Columns the Seeder Should Set

For system role-assignment rules, explicitly resolve/set:

```
assigner_role_id
target_role_id
scope_rule
status
created_by
```

For fresh seeded rules:

```
status = ACTIVE
created_by = NULL
```

Initial active rules must have:

```
revoked_at = NULL
revoked_by = NULL
revoke_reason = NULL
```

Let the database generate/manage:

```
role_assignment_rule_id
created_at
updated_at
row_version
```

The table model explicitly defines these fields and allows `created_by = NULL` for system seed/bootstrap. 3.6.2.6. Role Assignment Rules …

Do not seed:

```
user_id
tenant_id
region_id
branch_id
permission_id
```

because this entity is role-to-role policy only.

Actual scope IDs are evaluated at runtime from:

```
user_role_assignment_scopes
```

* * *

## 3\. TypeScript Seed Definition

```
export const SYSTEM_ROLE_ASSIGNMENT_RULE_SEEDS = [
  // Super Admin
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'SALES_HEAD',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'SALES_MANAGER',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'SALES_EXECUTIVE',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'PLATFORM_SUPPORT',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'BANK_HR_HEAD',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'BANK_TECH_ADMIN',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'BANK_BOARD_DIRECTOR',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'BANK_REGIONAL_MANAGER',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'BANK_BRANCH_MANAGER',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SUPER_ADMIN',
    targetRoleCode: 'BANK_AUDITOR',
    scopeRule: 'ANY_SCOPE',
    status: 'ACTIVE',
  },

  // Sales hierarchy
  {
    assignerRoleCode: 'SALES_HEAD',
    targetRoleCode: 'SALES_MANAGER',
    scopeRule: 'WITHIN_ASSIGNED_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'SALES_MANAGER',
    targetRoleCode: 'SALES_EXECUTIVE',
    scopeRule: 'WITHIN_ASSIGNED_SCOPE',
    status: 'ACTIVE',
  },

  // Bank hierarchy - Bank HR Head is the only bank-side assigning role
  {
    assignerRoleCode: 'BANK_HR_HEAD',
    targetRoleCode: 'BANK_HR_HEAD',
    scopeRule: 'SAME_TENANT',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'BANK_HR_HEAD',
    targetRoleCode: 'BANK_TECH_ADMIN',
    scopeRule: 'SAME_TENANT',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'BANK_HR_HEAD',
    targetRoleCode: 'BANK_BOARD_DIRECTOR',
    scopeRule: 'SAME_TENANT',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'BANK_HR_HEAD',
    targetRoleCode: 'BANK_REGIONAL_MANAGER',
    scopeRule: 'CHILD_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'BANK_HR_HEAD',
    targetRoleCode: 'BANK_BRANCH_MANAGER',
    scopeRule: 'CHILD_SCOPE',
    status: 'ACTIVE',
  },
  {
    assignerRoleCode: 'BANK_HR_HEAD',
    targetRoleCode: 'BANK_AUDITOR',
    scopeRule: 'SAME_TENANT',
    status: 'ACTIVE',
  },
  { assignerRoleCode: 'SALES_HEAD', targetRoleCode: 'SALES_EXECUTIVE', scopeRule: 'WITHIN_ASSIGNED_SCOPE', status: 'ACTIVE' },
] as const;
```

The seed source should use role codes rather than generated role UUIDs.

The seeder resolves:

```
assignerRoleCode
    → assigner_role_id

targetRoleCode
    → target_role_id
```

before creating the database record.

* * *

## 4\. Idempotency Key

The seeder should use:

```
assigner_role_code
+
target_role_code
+
scope_rule
```

as the stable source-level key.

After resolving role IDs, the persisted logical key becomes:

```
assigner_role_id
+
target_role_id
+
scope_rule
```

The data model explicitly recommends this uniqueness rule. 3.6.2.6. Role Assignment Rules …

Conceptually:

```
Resolve assigner role
        ↓
Resolve target role
        ↓
Find rule by:
assigner_role_id
+
target_role_id
+
scope_rule
        ↓
Exists?
    ├── No
    │     → Insert ACTIVE rule
    │
    └── Yes
          → Preserve/reconcile according to seed policy
```

Database uniqueness should enforce:

```
UNIQUE (
  assigner_role_id,
  target_role_id,
  scope_rule
)
```

Do not use:

```
role_assignment_rule_id
```

as the seed identity.

* * *

## 5\. What the Seeder Should Reconcile

`role_assignment_rules` represents operational authorization policy.

The system seed defines the:

```
Initial Baseline Delegation Policy
```

for a fresh environment.

It must not blindly overwrite later authorized runtime changes.

Recommended behavior:

```
Fresh Environment
    → Create all baseline rules as ACTIVE

Existing ACTIVE Rule
    → Preserve

Existing REVOKED Rule
    → Preserve

Runtime-Added Rule
    → Preserve

Runtime-Revoked Baseline Rule
    → Preserve
```

### Example

Baseline:

```
BANK_HR_HEAD
    → BANK_AUDITOR
    → SAME_TENANT
    → ACTIVE
```

Later an authorized policy change revokes the rule:

```
status = REVOKED
```

A routine deployment must not automatically restore:

```
ACTIVE
```

simply because the baseline seed still contains it.

If a release intentionally changes assignment policy, use:

```
Explicit Versioned Seed / Migration
```

### Rule Revocation

Revoking an assignment rule affects:

```
Future Role Assignment Decisions
```

It does not automatically revoke assignments previously created while the rule was ACTIVE.

The data model explicitly states that existing assignments remain independent after a rule is revoked. 3.6.2.6. Role Assignment Rules …

### Scope Rule Changes

Do not silently mutate:

```
SAME_TENANT
```

to:

```
CHILD_SCOPE
```

through ordinary seed reconciliation.

A change to `scope_rule` changes authorization semantics and should be handled as an explicit policy migration.

Because the unique key includes `scope_rule`, changing it conceptually means:

```
Revoke Old Rule
+
Create New Rule
```

rather than overwriting history.

* * *

## 6\. Recommended Upsert Policy

| Condition / Field | On Fresh Bootstrap | On Existing Environment |
| --- | --- | --- |
| `assigner_role_code` | Resolve role | Resolve role |
| `target_role_code` | Resolve role | Resolve role |
| `scope_rule` | Set | Never silently mutate |
| Rule missing | Create `ACTIVE` | Preserve unless explicit release policy requires addition |
| Rule exists `ACTIVE` | Keep | Keep |
| Rule exists `REVOKED` | Unexpected on fresh bootstrap | Preserve |
| Runtime-added rule | N/A | Preserve |
| Baseline rule runtime-revoked | N/A | Preserve |
| Release intentionally adds rule | Create | Controlled versioned migration |
| Release intentionally removes rule | N/A | Revoke through controlled migration |
| Release changes scope rule | N/A | Revoke old + create new |
| `status` on initial insert | `ACTIVE` | Preserve |
| `created_by` on system seed | `NULL` | Preserve |
| `revoked_at` | `NULL` | Preserve |
| `revoked_by` | `NULL` | Preserve |
| `revoke_reason` | `NULL` | Preserve |

Do not interpret absence from the seed as an instruction to delete runtime policy.

The seed represents:

```
Initial Baseline
```

not:

```
Absolute Desired State on Every Deployment
```

* * *

## 7\. Example Seeder Logic

Conceptually:

```js
for (const seed of SYSTEM_ROLE_ASSIGNMENT_RULE_SEEDS) {
  const assignerRole =
    await roleRepository.findByCode(
      seed.assignerRoleCode,
    );

  if (!assignerRole) {
    throw new Error(
      `Required assigner role not found: ${seed.assignerRoleCode}`,
    );
  }

  const targetRole =
    await roleRepository.findByCode(
      seed.targetRoleCode,
    );

  if (!targetRole) {
    throw new Error(
      `Required target role not found: ${seed.targetRoleCode}`,
    );
  }

  const existing =
    await roleAssignmentRuleRepository.findByLogicalKey({
      assignerRoleId: assignerRole.roleId,
      targetRoleId: targetRole.roleId,
      scopeRule: seed.scopeRule,
    });

  if (!existing) {
    await roleAssignmentRuleRepository.create({
      assignerRoleId: assignerRole.roleId,
      targetRoleId: targetRole.roleId,
      scopeRule: seed.scopeRule,
      status: 'ACTIVE',
      createdBy: null,
      revokedAt: null,
      revokedBy: null,
      revokeReason: null,
    });

    continue;
  }

  // Existing ACTIVE:
  //     preserve.
  //
  // Existing REVOKED:
  //     preserve.
  //
  // Do not automatically reactivate a rule
  // that was intentionally revoked.
}
```

The actual ORM implementation may vary, but this behavior should remain locked.

Do not use:

```
DELETE ALL role_assignment_rules
+
REINSERT BASELINE
```

during deployment.

That could overwrite legitimate Authorization policy changes.

* * *

## 8\. Seeder Validation After Execution

For a fresh environment, validate:

```
Expected Role Assignment Rules = 19
```

### Super Admin

Verify:

```
SUPER_ADMIN → SALES_HEAD → ANY_SCOPE
SUPER_ADMIN → SALES_MANAGER → ANY_SCOPE
SUPER_ADMIN → SALES_EXECUTIVE → ANY_SCOPE
SUPER_ADMIN → PLATFORM_SUPPORT → ANY_SCOPE

SUPER_ADMIN → BANK_HR_HEAD → ANY_SCOPE
SUPER_ADMIN → BANK_TECH_ADMIN → ANY_SCOPE
SUPER_ADMIN → BANK_BOARD_DIRECTOR → ANY_SCOPE
SUPER_ADMIN → BANK_REGIONAL_MANAGER → ANY_SCOPE
SUPER_ADMIN → BANK_BRANCH_MANAGER → ANY_SCOPE
SUPER_ADMIN → BANK_AUDITOR → ANY_SCOPE
```

Verify there is no:

```
SUPER_ADMIN → SUPER_ADMIN
```

baseline rule.

* * *

### Sales Hierarchy

Verify:

```
SALES_HEAD
    → SALES_MANAGER
    → WITHIN_ASSIGNED_SCOPE

SALES_HEAD
    → SALES_EXECUTIVE
    → WITHIN_ASSIGNED_SCOPE

SALES_MANAGER
    → SALES_EXECUTIVE
    → WITHIN_ASSIGNED_SCOPE
```

Verify no unintended rule such as:

```
SALES_MANAGER
    → SALES_HEAD
```

exists.

* * *

### Bank HR Head

Verify:

```
BANK_HR_HEAD
    → BANK_HR_HEAD
    → SAME_TENANT

BANK_HR_HEAD
    → BANK_TECH_ADMIN
    → SAME_TENANT

BANK_HR_HEAD
    → BANK_BOARD_DIRECTOR
    → SAME_TENANT

BANK_HR_HEAD
    → BANK_REGIONAL_MANAGER
    → CHILD_SCOPE

BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE

BANK_HR_HEAD
    → BANK_AUDITOR
    → SAME_TENANT
```

### Bank Roles That Must Not Assign Roles

Verify there are no active rules with these assigner roles:

```
BANK_TECH_ADMIN

BANK_BOARD_DIRECTOR

BANK_REGIONAL_MANAGER

BANK_BRANCH_MANAGER

BANK_AUDITOR
```

Specifically verify this old illustrative candidate is absent:

```
BANK_REGIONAL_MANAGER
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

Role assignment must go through:

```
BANK_HR_HEAD
```

for bank-side operational roles.

* * *

### HR Head Coexistence Validation

Verify the policy supports:

```
HR Head A
    → BANK_HR_HEAD
    → BANK_A

HR Head B
    → BANK_HR_HEAD
    → BANK_A
```

simultaneously.

Creating HR Head B must not revoke or change HR Head A's role assignment.

* * *

### Global Validation

Verify:

```
No duplicate assigner_role_id + target_role_id + scope_rule

Every assigner role exists

Every target role exists

Every scope_rule is one of the approved constants

Every fresh seeded rule is ACTIVE

No tenant IDs are stored in the rule

No region IDs are stored in the rule

No branch IDs are stored in the rule

No user IDs are stored as assignment-policy subjects

No permission IDs are stored in the rule
```

Approved scope-rule values remain:

```
ANY_SCOPE
WITHIN_ASSIGNED_SCOPE
SAME_TENANT
SAME_SCOPE
CHILD_SCOPE
```

as defined by the Authorization model. 3.6.2.6. Role Assignment Rules …

Also verify:

```
No matching ACTIVE rule
    → DENY
```

remains the evaluator's default behavior.

* * *

## 9\. Suggested Seeder Log Output

Useful startup/deployment logging:

```
[Seeder][Authorization][RoleAssignmentRules] Starting

[Seeder][Authorization][RoleAssignmentRules]
SUPER_ADMIN → SALES_HEAD → ANY_SCOPE → EXISTS

[Seeder][Authorization][RoleAssignmentRules]
SUPER_ADMIN → BANK_BRANCH_MANAGER → ANY_SCOPE → CREATED

[Seeder][Authorization][RoleAssignmentRules]
SALES_HEAD → SALES_MANAGER → WITHIN_ASSIGNED_SCOPE → EXISTS

[Seeder][Authorization][RoleAssignmentRules]
BANK_HR_HEAD → BANK_HR_HEAD → SAME_TENANT → CREATED

[Seeder][Authorization][RoleAssignmentRules]
BANK_HR_HEAD → BANK_REGIONAL_MANAGER → CHILD_SCOPE → EXISTS

[Seeder][Authorization][RoleAssignmentRules]
BANK_HR_HEAD → BANK_AUDITOR → SAME_TENANT → EXISTS

...

[Seeder][Authorization][RoleAssignmentRules]
Completed
Expected: 19
Created: 10
Existing Active: 9
Existing Revoked Preserved: 0
Failed: 0
```

If a baseline rule exists in revoked state:

```
[Seeder][Authorization][RoleAssignmentRules]
BANK_HR_HEAD → BANK_AUDITOR → SAME_TENANT

Current Status:
REVOKED

Seeder Action:
PRESERVED

Reason:
Runtime authorization-policy state must not be
silently overwritten by ordinary seed execution.
```

Do not log:

```
User PII

Session IDs

Device Data

Credentials

Secrets
```

Role codes and scope-rule codes are appropriate for seed diagnostics.

* * *

**Final locked role assignment rule seed set**

```
SUPER_ADMIN
├── SALES_HEAD
│   └── ANY_SCOPE
├── SALES_MANAGER
│   └── ANY_SCOPE
├── SALES_EXECUTIVE
│   └── ANY_SCOPE
├── PLATFORM_SUPPORT
│   └── ANY_SCOPE
├── BANK_HR_HEAD
│   └── ANY_SCOPE
├── BANK_TECH_ADMIN
│   └── ANY_SCOPE
├── BANK_BOARD_DIRECTOR
│   └── ANY_SCOPE
├── BANK_REGIONAL_MANAGER
│   └── ANY_SCOPE
├── BANK_BRANCH_MANAGER
│   └── ANY_SCOPE
└── BANK_AUDITOR
    └── ANY_SCOPE

SALES_HEAD
├── SALES_MANAGER
│   └── WITHIN_ASSIGNED_SCOPE
└── SALES_EXECUTIVE
    └── WITHIN_ASSIGNED_SCOPE

SALES_MANAGER
└── SALES_EXECUTIVE
    └── WITHIN_ASSIGNED_SCOPE

BANK_HR_HEAD
├── BANK_HR_HEAD
│   └── SAME_TENANT
├── BANK_TECH_ADMIN
│   └── SAME_TENANT
├── BANK_BOARD_DIRECTOR
│   └── SAME_TENANT
├── BANK_REGIONAL_MANAGER
│   └── CHILD_SCOPE
├── BANK_BRANCH_MANAGER
│   └── CHILD_SCOPE
└── BANK_AUDITOR
    └── SAME_TENANT
```

The following bank-side roles intentionally have no assignable-role rules:

```
BANK_TECH_ADMIN

BANK_BOARD_DIRECTOR

BANK_REGIONAL_MANAGER

BANK_BRANCH_MANAGER

BANK_AUDITOR
```

Therefore:

```
No ACTIVE Rule
    ↓
DENY
```

for any role-assignment attempt made solely through those roles.

The central rule remains:

```
Administrative Permission
        +
Matching ACTIVE Role Assignment Rule
        +
Valid Actor Scope
        +
Target Role Eligibility
        +
Security Policy
        =
ALLOW / PENDING

Otherwise:
DENY
```

## Create-user candidate restrictions

Keep 19 seed tuples with the same existing tuple identities. SUPER\_ADMIN may invite active eligible non-protected roles; SALES\_HEAD→SALES\_MANAGER/SALES\_EXECUTIVE; SALES\_MANAGER→SALES\_EXECUTIVE; BANK\_HR\_HEAD retains eligible own-tenant targets. Department-role mappings are not delegation rules. Never seed SALES\_EXECUTIVE as an assigner or SUPER\_ADMIN as a normal invitation target.
