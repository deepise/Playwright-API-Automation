---
pageId: "78807054"
title: "3.6.2.6. Role Assignment Rules"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-17T12:13:29.962Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/78807054/3.6.2.6.+Role+Assignment+Rules"
parentId: "78577665"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.2. RBAC & Authorization"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.2.6. Role Assignment Rules

|  |
| --- |

# Entity: `role_assignment_rules`

# 1\. Entity Name

`role_assignment_rules`

* * *

# 2\. Purpose

The `role_assignment_rules` entity defines which Authorization roles are allowed to assign which target roles.

It answers:

```text
WHO may assign WHICH role?
```

and, where applicable:

```
UNDER WHAT scope relationship?
```

For example:

```
BANK_HR_HEAD
    ↓
may assign
    ↓
BANK_BRANCH_MANAGER
```

subject to:

```
Actor has required permission

+

Requested scope is allowed

+

Target role is allowed by assignment rule
```

The entity supports:

- Role-to-role assignment rules

- System roles

- Custom roles

- Scope-aware assignment constraints

- Default-deny role delegation

- Dynamic Super Admin configuration

- Multiple actor roles

- Tenant / region / branch delegation boundaries

- Future approval integration

- Auditability

- Protected-role safeguards

This entity does not grant ordinary business permissions.

That responsibility belongs to:

```
role_permissions
```

Instead, `role_assignment_rules` controls whether an actor who already has the required administrative permission may assign a specific target role.

* * *

# 3\. Important Design Principle

Role assignment authorization requires multiple independent checks.

Example:

```
BANK_HR_HEAD
    ↓
wants to assign
BANK_BRANCH_MANAGER
```

Authorization must evaluate:

```
1. Does actor have required permission?
   e.g. USER.INVITE / ROLE.ASSIGN

2. Does a valid role-assignment rule exist?
   BANK_HR_HEAD → BANK_BRANCH_MANAGER

3. Is requested scope allowed by the rule?

4. Is requested target scope within actor's authority?

5. Are actor and target roles active?

6. Are additional security controls satisfied?
```

Therefore:

```
Permission
    ≠
Role Assignability
```

A user may have:

```
USER.INVITE
```

but still be unable to assign:

```
SUPER_ADMIN
```

if no corresponding assignment rule exists.

* * *

# 4\. High-Level Relationship

The relationship is self-referential through `roles`.

```
roles
  │
  │ assigner role
  ▼
role_assignment_rules
  │
  │ target role
  ▼
roles
```

Example:

```
BANK_HR_HEAD
        │
        ▼
role_assignment_rules
        │
        ▼
BANK_BRANCH_MANAGER
```

The same role can participate as:

```
assigner_role_id
```

in one rule and:

```
target_role_id
```

in another.

* * *

# 5\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `role_assignment_rule_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the role-assignment rule |
| `assigner_role_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `roles.role_id` | No\* | No | — | Role that is allowed to assign the target role |
| `target_role_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `roles.role_id` | No\* | No | — | Role that may be assigned |
| `scope_rule` | `VARCHAR` | 30 | No | No | — | No\* | No | — | Defines how the requested target scope must relate to the actor's authorized scope |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `ACTIVE` | Current lifecycle state of the assignment rule |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the rule was created |
| `created_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who created the rule; NULL for system seed/bootstrap |
| `revoked_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the rule was revoked |
| `revoked_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User who revoked the rule |
| `revoke_reason` | `VARCHAR` | 50 | No | No | — | No | Yes | `NULL` | Standardized reason for rule revocation |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp of latest update |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency control |

`*` The logical unique key should be:

```
(assigner_role_id, target_role_id, scope_rule)
```

* * *

# 6\. Example Records

| rule\_id | assigner\_role | target\_role | scope\_rule | status |
| --- | --- | --- | --- | --- |
| `RAR001` | `SUPER_ADMIN` | `SALES_HEAD` | `ANY_SCOPE` | `ACTIVE` |
| `RAR002` | `SUPER_ADMIN` | `BANK_HR_HEAD` | `ANY_SCOPE` | `ACTIVE` |
| `RAR003` | `SALES_HEAD` | `SALES_MANAGER` | `WITHIN_ASSIGNED_SCOPE` | `ACTIVE` |
| `RAR004` | `SALES_MANAGER` | `SALES_EXECUTIVE` | `WITHIN_ASSIGNED_SCOPE` | `ACTIVE` |
| `RAR005` | `BANK_HR_HEAD` | `BANK_TECH_ADMIN` | `SAME_TENANT` | `ACTIVE` |
| `RAR006` | `BANK_HR_HEAD` | `BANK_BOARD_DIRECTOR` | `SAME_TENANT` | `ACTIVE` |
| `RAR007` | `BANK_HR_HEAD` | `BANK_REGIONAL_MANAGER` | `CHILD_SCOPE` | `ACTIVE` |
| `RAR008` | `BANK_HR_HEAD` | `BANK_BRANCH_MANAGER` | `CHILD_SCOPE` | `ACTIVE` |
| `RAR009` | `BANK_HR_HEAD` | `BANK_AUDITOR` | `SAME_TENANT` | `ACTIVE` |
| `RAR010` | `BANK_REGIONAL_MANAGER` | `BANK_BRANCH_MANAGER` | `CHILD_SCOPE` | `ACTIVE` |

These are illustrative initial rules.

The final seed set should be validated against the approved business policy.

* * *

# 7\. Recommended Status Values

Initial values:

```
ACTIVE
REVOKED
```

## `ACTIVE`

The rule may participate in assignment authorization.

## `REVOKED`

The rule previously existed but is no longer valid.

A revoked rule must not allow new assignments.

Historical assignments created while the rule was active remain independent and should not automatically be revoked unless policy explicitly requires it.

* * *

# 8\. Why Default Deny

The model should use:

```
No matching ACTIVE rule
    ↓
DENY
```

We do not need explicit:

```
ALLOW
DENY
```

rows initially.

Example:

```
BANK_HR_HEAD
    → SUPER_ADMIN
```

If no ACTIVE rule exists:

```
DENY
```

This keeps the model simpler and safer.

* * *

# 9\. Recommended Scope Rule Values

Initial values:

```
ANY_SCOPE

WITHIN_ASSIGNED_SCOPE

SAME_TENANT

SAME_SCOPE

CHILD_SCOPE
```

These values should eventually be defined as Authorization module constants.

* * *

# 10\. `ANY_SCOPE`

`ANY_SCOPE` means the assigner role is not limited by its own assignment scope for this rule, subject to broader platform policy.

Typical example:

```
SUPER_ADMIN
    → BANK_HR_HEAD
    → ANY_SCOPE
```

This should be used very carefully.

It does not mean:

```
No authorization checks
```

The actor must still have:

```
Required administrative permission
+
Active role assignment
+
Active role
```

and any additional protected-role/security policy.

* * *

# 11\. `WITHIN_ASSIGNED_SCOPE`

The requested assignment must fall within one of the actor's applicable scopes.

Example:

```
SALES_MANAGER
    → SALES_EXECUTIVE
```

If Sales Manager has:

```
BANK_A
BANK_B
```

then they may assign the target role only within:

```
BANK_A
or
BANK_B
```

not:

```
BANK_C
```

unless another valid rule/scope allows it.

* * *

# 12\. `SAME_TENANT`

The target assignment must belong to the same tenant as the actor's applicable authorization scope.

Example:

```
BANK_HR_HEAD
    → BANK_AUDITOR
    → SAME_TENANT
```

Actor:

```
BANK_HR_HEAD
Tenant = BANK_A
```

Requested:

```
BANK_AUDITOR
Tenant = BANK_A
```

Result:

```
Scope condition satisfied
```

Requested:

```
BANK_AUDITOR
Tenant = BANK_B
```

Result:

```
DENY
```

* * *

# 13\. `SAME_SCOPE`

The requested assignment must use the same effective scope as the actor.

Example:

```
Actor:
BANK_BRANCH_MANAGER
Branch = MUMBAI_01

Target assignment:
Some delegated branch role
Branch = MUMBAI_01
```

Potentially allowed.

But:

```
Branch = PUNE_01
```

would fail the same-scope rule.

This rule may be useful for narrowly delegated responsibilities.

* * *

# 14\. `CHILD_SCOPE`

The actor may assign the target role to a scope below their own authorized scope in the organizational hierarchy.

Example:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

Actor scope:

```
TENANT = BANK_A
```

Target:

```
BRANCH = BANK_A / WEST / MUMBAI
```

Because branch is a child of BANK\_A:

```
Potentially allowed
```

Target:

```
BANK_B / SOUTH / BANGALORE
```

Result:

```
DENY
```

Another example:

```
BANK_REGIONAL_MANAGER
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

Actor:

```
BANK_A / WEST
```

Target:

```
BANK_A / WEST / MUMBAI
```

Potentially allowed.

Target:

```
BANK_A / NORTH / DELHI
```

Denied.

* * *

# 15\. Scope Rule Is Not a Generic Policy Language

For v1, `scope_rule` should remain a controlled code.

Do not store expressions such as:

```
actor.tenant_id == target.tenant_id
AND actor.level > target.level
AND ...
```

or executable scripts in the database.

That would effectively create a policy language/engine.

Our initial model deliberately stays simpler:

```
Known Scope Rule Code
        ↓
Central Authorization evaluator
        ↓
Deterministic validation
```

If the platform later needs a richer policy engine, that should be designed separately.

* * *

# 16\. Permission Check Is Still Required

A role assignment rule alone does not grant assignment authority.

Example:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

exists.

But the actor does not have:

```
USER.INVITE
```

or the relevant assignment-management permission.

Result:

```
DENY
```

The full model remains:

```
Administrative Permission
        +
Role Assignment Rule
        +
Scope Validation
        =
Assignment potentially allowed
```

* * *

# 17\. Multiple Roles on the Actor

A user may have multiple active roles.

Example:

```
User U100

Role A:
BANK_BOARD_DIRECTOR

Role B:
BANK_HR_HEAD
```

Authorization may evaluate applicable assignment rules from all eligible active actor-role assignments.

Conceptually:

```
Actor Role A rules
        +
Actor Role B rules
        ↓
Applicable rule found?
```

The effective result may be the union of allowed assignment capabilities, subject to each actor-role assignment's scope.

Do not simply union role names without preserving scope provenance.

* * *

# 18\. Example — Bank HR Head Assigns Branch Manager

Actor:

```
User U100
Role = BANK_HR_HEAD
Scope = BANK_A
```

Request:

```
Assign:
BANK_BRANCH_MANAGER

Scope:
BANK_A / WEST / MUMBAI
```

Checks:

```
Actor has USER.INVITE / role-assignment permission?
    → YES

Rule exists?
BANK_HR_HEAD → BANK_BRANCH_MANAGER
    → YES

scope_rule = CHILD_SCOPE
    → YES

MUMBAI branch belongs to BANK_A?
    → YES
```

Result:

```
ALLOW
```

subject to any additional policy such as step-up MFA or approval.

* * *

# 19\. Example — Cross-Tenant Attempt

Actor:

```
BANK_HR_HEAD
Scope = BANK_A
```

Request:

```
Assign BANK_BRANCH_MANAGER
Scope = BANK_B / SOUTH / BANGALORE
```

Rule exists:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

But:

```
BANK_B
```

is not inside actor's BANK\_A scope.

Result:

```
DENY
```

* * *

# 20\. Example — Unauthorized Target Role

Actor:

```
BANK_HR_HEAD
```

Request:

```
Assign SUPER_ADMIN
```

Permission:

```
USER.INVITE
```

may exist.

But no rule:

```
BANK_HR_HEAD → SUPER_ADMIN
```

exists.

Result:

```
DENY
```

This is the key reason `USER.INVITE` alone is insufficient.

* * *

# 21\. Custom Roles

Custom roles should participate in this same model.

Example:

```
Custom Role:
BANK_FINANCE_REVIEWER
```

Super Admin may configure:

```
BANK_HR_HEAD
    → BANK_FINANCE_REVIEWER
    → SAME_TENANT
```

Then HR Head can assign the custom role according to the same Authorization engine.

No separate custom-role assignment-rule model is required.

* * *

# 22\. System vs Custom Rules

Initial rules may be seeded through:

```
Migration
Seed
Bootstrap
```

Later, authorized Super Admin functionality may:

```
Create rule

Revoke rule

Reactivate rule

Change scope rule
```

subject to protected-role policy.

System-seeded assignment rules should still be data-driven rather than hard-coded into application code where practical.

* * *

# 23\. Protected Target Roles

Some roles should receive additional protection.

Example:

```
SUPER_ADMIN
```

Even if someone accidentally creates:

```
BANK_HR_HEAD → SUPER_ADMIN
```

the Authorization service should still apply protected-role policy.

For example:

```
Target role is protected?
        ↓
Apply additional platform constraints
```

Possible constraints include:

```
Only existing Super Admin may assign

Step-up MFA required

Approval required in future

Cannot assign outside platform policy

Cannot remove last viable Super Admin path
```

`role_assignment_rules` is one layer of control, not the only safeguard.

* * *

# 24\. Temporary Role Assignment Integration

The rule applies equally to permanent and temporary assignments.

Example:

```
Bank HR Head
    ↓
Assigns temporary BANK_BRANCH_MANAGER
```

Authorization evaluates:

```
Permission
+
Role assignment rule
+
Scope
```

Then `user_role_assignments` carries:

```
valid_from
valid_until
source_type = TEMPORARY_DELEGATION
```

The assignment rule does not need separate temporary-role logic.

* * *

# 25\. Approval Workflow Integration

In the future, an otherwise valid role assignment may require approval.

Example:

```
BANK_HR_HEAD
    ↓
requests temporary BANK_BRANCH_MANAGER
```

Checks:

```
Permission valid
+
Assignment rule valid
+
Scope valid
```

Then:

```
Approval required?
        ↓
Create assignment as PENDING
        ↓
Approval Module handles review
```

The rule determines:

```
May this actor request this role assignment?
```

The Approval module determines:

```
Must another actor approve it before activation?
```

These are separate concepts.

* * *

# 26\. Step-Up MFA Integration

Role assignment administration may itself be protected by a sensitive permission.

For example:

```
AUTHORIZATION.ROLE.ASSIGN
```

may have:

```
requires_step_up_mfa = true
```

Flow:

```
Permission check
        ↓
Rule check
        ↓
Scope check
        ↓
Step-up MFA required?
        ↓
Identity MFA assurance
        ↓
Perform assignment
```

Successful MFA does not replace the assignment-rule check.

* * *

# 27\. Rule Revocation

Revoking a role-assignment rule prevents future assignments governed by that rule.

Example:

```
BANK_HR_HEAD
    → BANK_BOARD_DIRECTOR
    → SAME_TENANT
```

becomes:

```
REVOKED
```

This means:

```
Future assignment requests
    → DENY
```

It should not automatically revoke existing `BANK_BOARD_DIRECTOR` assignments previously created under that rule.

Existing assignments have their own lifecycle.

If existing assignments must also be revoked, that should be a separate explicit administrative/security action.

* * *

# 28\. Rule Reactivation

A revoked rule may later be re-enabled.

It is recommended reusing the same logical row where the combination is identical:

```
assigner_role_id
target_role_id
scope_rule
```

Flow:

```
REVOKED
    ↓
ACTIVE
```

Update:

```
created_at remains historical creation time

revoked_at = NULL

revoked_by = NULL

updated_at = current UTC
```

The complete grant/revoke/reactivation sequence remains in `audit_events`.

* * *

# 29\. Changing Scope Rule

Suppose:

```
BANK_HR_HEAD
    → BANK_REGIONAL_MANAGER
    → CHILD_SCOPE
```

changes to:

```
SAME_TENANT
```

This is a meaningful policy change.

It is recommended:

```
Revoke old rule
+
Create new rule
```

rather than overwriting the security semantics silently.

That preserves operational clarity.

Example:

```
Old:
BANK_HR_HEAD → BANK_REGIONAL_MANAGER → CHILD_SCOPE → REVOKED

New:
BANK_HR_HEAD → BANK_REGIONAL_MANAGER → SAME_TENANT → ACTIVE
```

The immutable audit trail also records the policy change.

* * *

# 30\. Default-Deny Evaluation

Conceptually:

```
Assignment requested
        ↓
Actor has required permission?
        │
        └── No → DENY
        ↓ Yes
Active matching role-assignment rule?
        │
        └── No → DENY
        ↓ Yes
Requested scope satisfies scope_rule?
        │
        └── No → DENY
        ↓ Yes
Target scope within actor authority?
        │
        └── No → DENY
        ↓ Yes
Additional security/policy satisfied?
        │
        └── No → DENY / PENDING
        ↓
ALLOW / CREATE PENDING ASSIGNMENT
```

No matching rule means no delegation authority.

* * *

# 31\. No User IDs in This Entity

Do not add:

```
user_id
```

to `role_assignment_rules`.

Rules apply to roles, not individual users.

Example:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
```

applies to any eligible actor currently holding the relevant `BANK_HR_HEAD` assignment.

User-specific authority is derived at runtime through:

```
user_role_assignments
+
user_role_assignment_scopes
```

* * *

# 32\. No Tenant IDs in This Entity

Do not add:

```
tenant_id
region_id
branch_id
```

to the rule.

The rule defines the relationship generically:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

Runtime actor and requested scopes determine the actual tenant/region/branch.

This keeps the rule reusable across all tenants.

* * *

# 33\. No Permissions Stored Here

Do not add:

```
required_permission_id
```

initially unless we later identify role-specific permission differences.

The operation/API should define the administrative permission required.

Example:

```
Invite new user:
USER.INVITE

Assign role to existing user:
AUTHORIZATION.ROLE.ASSIGN
```

Then `role_assignment_rules` answers only the target-role delegation question.

This keeps:

```
Capability
```

and:

```
Delegation Policy
```

separate.

* * *

# 34\. Scope Rule Validation

The Authorization evaluator should implement all scope-rule semantics centrally.

Avoid duplicated logic such as:

```typescript
InvitationService implements CHILD_SCOPE one way

UserManagementService implements CHILD_SCOPE another way
```

Use a centralized component conceptually such as:

```
RoleAssignmentPolicyEvaluator
```

or:

```
ScopeRelationshipEvaluator
```

to ensure consistent behavior.

* * *

# 35\. Organization Hierarchy Dependency

Rules such as:

```
CHILD_SCOPE
```

depend on authoritative organization hierarchy.

Example:

```
Tenant
    ↓
Region
    ↓
Branch
```

Authorization should resolve/validate hierarchy through the Tenant Management contract.

Authorization should not independently maintain a competing organization tree.

* * *

# 36\. Authorization Cache Impact

Changes to role-assignment rules affect assignment administration behavior.

Examples:

```
Rule created

Rule revoked

Scope rule changed
```

should invalidate:

```
Role assignment policy cache
```

where such caching exists.

They do not necessarily require invalidating every user's effective business-permission cache because existing role assignments are unchanged.

The impact is primarily on:

```
Future assignment decisions
```

* * *

# 37\. Existing Assignments Are Independent

This distinction is important.

Suppose:

```
BANK_HR_HEAD → BANK_BRANCH_MANAGER
```

rule existed yesterday.

HR Head assigned:

```
User U500
    → BANK_BRANCH_MANAGER
    → MUMBAI_BRANCH
```

Today the rule is revoked.

The existing assignment does not automatically disappear.

We now have:

```
Rule:
REVOKED

Existing User Assignment:
ACTIVE
```

If business policy wants the assignment removed, an explicit assignment revocation is required.

* * *

# 38\. Recommended Constraints

## Different Roles

Normally:

```
CHECK (
    assigner_role_id <> target_role_id
);
```

should be considered.

However, self-assignment of the same role may become meaningful in a rare future delegation model.

For our current design, it is recommended preventing:

```
ROLE_A → ROLE_A
```

unless we later identify a concrete use case.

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

## Scope Rule

Conceptually:

```
CHECK (
    scope_rule IN (
        'ANY_SCOPE',
        'WITHIN_ASSIGNED_SCOPE',
        'SAME_TENANT',
        'SAME_SCOPE',
        'CHILD_SCOPE'
    )
);
```

These values should ultimately be controlled through Authorization constants.

* * *

# 39\. Recommended Uniqueness

Logical uniqueness:

```
assigner_role_id
+
target_role_id
+
scope_rule
```

Recommended:

```
CREATE UNIQUE INDEX UX_role_assignment_rules_roles_scope
ON role_assignment_rules(
    assigner_role_id,
    target_role_id,
    scope_rule
);
```

This prevents duplicate rules such as:

```
BANK_HR_HEAD
→ BANK_BRANCH_MANAGER
→ CHILD_SCOPE
```

being stored repeatedly.

* * *

# 40\. Recommended Indexes

## Assigner Role Lookup

```
CREATE INDEX IX_role_assignment_rules_assigner_status
ON role_assignment_rules(
    assigner_role_id,
    status
);
```

Core query:

```
What roles may this actor role assign?
```

* * *

## Target Role Lookup

```
CREATE INDEX IX_role_assignment_rules_target_status
ON role_assignment_rules(
    target_role_id,
    status
);
```

Useful for:

```
Which actor roles may assign BANK_BRANCH_MANAGER?
```

* * *

## Exact Rule Lookup

The unique index:

```
CREATE UNIQUE INDEX UX_role_assignment_rules_roles_scope
ON role_assignment_rules(
    assigner_role_id,
    target_role_id,
    scope_rule
);
```

supports precise rule resolution.

Final indexes should be validated against actual production query patterns.

* * *

# 41\. Audit Requirements

Recommended Authorization audit events:

```
AUTHORIZATION.ROLE_ASSIGNMENT_RULE_CREATED

AUTHORIZATION.ROLE_ASSIGNMENT_RULE_REVOKED

AUTHORIZATION.ROLE_ASSIGNMENT_RULE_REACTIVATED

AUTHORIZATION.ROLE_ASSIGNMENT_RULE_CHANGED

AUTHORIZATION.ROLE_ASSIGNMENT_RULE_FAILED
```

Audit context should include:

```
role_assignment_rule_id

assigner_role_id

assigner_role_code

target_role_id

target_role_code

scope_rule

previous_status

new_status

actor_user_id

session_id

device_id

revoke_reason

timestamp

IP address

correlation_id

result

failure reason
```

Protected-role-related changes should receive enhanced security audit coverage.

* * *

# 42\. Security Classification

| Property | Classification |
| --- | --- |
| `role_assignment_rule_id` | Internal / Authorization |
| `assigner_role_id` | Confidential / Authorization |
| `target_role_id` | Confidential / Authorization |
| `scope_rule` | Confidential / Authorization |
| `status` | Confidential / Authorization |
| `created_at` | Internal / Audit |
| `created_by` | Internal / Audit |
| `revoked_at` | Internal / Audit |
| `revoked_by` | Internal / Audit |
| `revoke_reason` | Confidential / Security |
| `updated_at` | Internal / Audit |
| `row_version` | Internal |

This table contains no credential secrets, but unauthorized modification can materially expand delegation authority.

Database write access must therefore be highly restricted.

* * *

# 43\. Developer Guidelines

### 43.1 Never infer role assignability from role hierarchy

Do not assume:

```
Higher role
    → may assign all lower roles
```

unless an explicit rule exists.

* * *

### 43.2 Never treat USER.INVITE as permission to assign every role

Permission and assignability are separate checks.

* * *

### 43.3 Default deny

No ACTIVE matching rule means:

```
DENY
```

* * *

### 43.4 Do not store explicit DENY rows initially

Absence of an ALLOW rule is sufficient.

* * *

### 43.5 Do not store user IDs here

Rules are role-based.

* * *

### 43.6 Do not store tenant/region/branch IDs here

Use generic `scope_rule` semantics and runtime assignment scopes.

* * *

### 43.7 Do not implement a policy expression language in `scope_rule`

Use controlled constants.

* * *

### 43.8 Validate actor scope independently

A matching rule alone is insufficient.

* * *

### 43.9 Validate target scope hierarchy

Use authoritative Tenant Management data.

* * *

### 43.10 Preserve scope provenance for multi-role actors

If a user has multiple roles, evaluate each applicable actor-role assignment with its own scopes.

* * *

### 43.11 Rule revocation does not automatically revoke existing role assignments

Treat these as separate actions.

* * *

### 43.12 Changing scope semantics should normally create a new rule

Revoke old rule and create the replacement.

* * *

### 43.13 Protect critical roles

Target roles such as `SUPER_ADMIN` require additional policy beyond ordinary rule matching.

* * *

### 43.14 Apply step-up MFA where administrative permissions require it

MFA does not replace rule validation.

* * *

### 43.15 Approval is a separate future workflow

Rule validity answers whether assignment may be requested.

Approval determines whether another actor must approve activation.

* * *

### 43.16 Invalidate assignment-policy cache after rule changes

Do not leave stale delegation policy cached.

* * *

### 43.17 Use optimistic concurrency

Mutations must respect:

```
row_version
```

* * *

### 43.18 Store timestamps in UTC

Use:

```
SYSUTCDATETIME()
```

* * *

### 43.19 Audit all rule mutations

Role delegation policy is security-sensitive.

* * *

# 44\. Entity Relationships

```
roles
                           │
                           │ assigner_role_id
                           ▼
                role_assignment_rules
                           │
                           │ target_role_id
                           ▼
                         roles
```

During runtime:

```
Authenticated User
        ↓
user_role_assignments
        ↓
Actor Role(s)
        ↓
role_assignment_rules
        ↓
Target Role
        ↓
Requested Scope
        ↓
Scope Relationship Evaluation
```

* * *

# 45\. Example — Bank HR Head

Actor role:

```
BANK_HR_HEAD
```

Rules:

```
BANK_TECH_ADMIN
    → SAME_TENANT

BANK_BOARD_DIRECTOR
    → SAME_TENANT

BANK_REGIONAL_MANAGER
    → CHILD_SCOPE

BANK_BRANCH_MANAGER
    → CHILD_SCOPE

BANK_AUDITOR
    → SAME_TENANT
```

No rule:

```
BANK_HR_HEAD
    → SUPER_ADMIN
```

Therefore Super Admin assignment is denied.

* * *

# 46\. Example — Regional Manager

Potential rule:

```
BANK_REGIONAL_MANAGER
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

Actor:

```
BANK_A / WEST
```

Allowed target:

```
BANK_A / WEST / MUMBAI
```

Denied target:

```
BANK_A / NORTH / DELHI
```

because NORTH is outside the actor's region.

* * *

# 47\. Example — Multiple Actor Roles

User:

```
U100
```

has:

```
BANK_HR_HEAD
    → BANK_A

BANK_REGIONAL_MANAGER
    → BANK_A / WEST
```

Request:

```
Assign BANK_BRANCH_MANAGER
to MUMBAI branch
```

Authorization may find:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE

and/or

BANK_REGIONAL_MANAGER
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

Either applicable actor assignment may establish assignability, provided its own scope contains the target.

* * *

# 48\. Example — Temporary Acting Branch Manager

Bank HR Head requests:

```
Target Role:
BANK_BRANCH_MANAGER

Target Scope:
BANK_A / WEST / MUMBAI

Validity:
01 Oct - 31 Oct
```

Role-assignment-rule evaluation:

```
BANK_HR_HEAD
    → BANK_BRANCH_MANAGER
    → CHILD_SCOPE
```

passes.

Then Authorization creates:

```
user_role_assignments
    → TEMPORARY_DELEGATION

user_role_assignment_scopes
    → MUMBAI
```

If approval is required:

```
Assignment = PENDING
```

until Approval completes.

The rule itself remains unchanged.

* * *

# 49\. Example — Custom Role

Custom role:

```
BANK_FINANCE_REVIEWER
```

Super Admin creates rule:

```
BANK_HR_HEAD
    → BANK_FINANCE_REVIEWER
    → SAME_TENANT
```

This custom role can now participate in the same delegation model as system roles.

* * *

# 50\. Entity Summary

```
Entity:
role_assignment_rules

Module:
Authorization

Data Store:
SQL

Purpose:
Defines which actor roles may assign which target roles and under what scope relationship

Primary Key:
role_assignment_rule_id

Assigner Role FK:
assigner_role_id

Target Role FK:
target_role_id

Supports System Roles:
Yes

Supports Custom Roles:
Yes

Supports Scope-Aware Delegation:
Yes

Supports Tenant Boundary:
Yes

Supports Region / Branch Hierarchy:
Yes

Supports Default Deny:
Yes

Explicit DENY Rows:
No

Supports Temporary Assignments:
Indirectly — rule applies to the assignment request

Supports Approval:
Integration-ready, but approval owned separately

Supports Step-Up MFA:
Through administrative permission policy

Existing Assignments Automatically Revoked When Rule Revoked:
No

Stores User IDs:
No

Stores Tenant IDs:
No

Stores Permissions:
No

Current Statuses:
ACTIVE, REVOKED

Physical Delete:
Normally No

Authorization Policy Cache Impact:
Yes

Identity Session Impact:
None

Audit Required:
Yes

Optimistic Concurrency:
Yes
```

* * *

# 51\. Final Principle

The `role_assignment_rules` entity should answer exactly:

```
WHICH actor role may assign WHICH target role,
and under WHAT scope relationship?
```

The complete Authorization model is:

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
    → WHICH roles may the actor assign and WHERE?
```

A role-assignment decision therefore becomes:

```
Actor is authenticated
        +
Actor has required permission
        +
Matching ACTIVE assignment rule
        +
Actor scope contains requested scope
        +
Target role is eligible
        +
Security/approval policy satisfied
        =
ALLOW / PENDING
```

Otherwise:

```
DENY
```

This keeps role delegation:

```
Generic
Data-driven
Custom-role capable
Scope-aware
Default-deny
Auditable
Independent of Identity
```

without hard-coding organizational hierarchy or assignable-role lists into business services.

## Reviewed rule revocation vocabulary

Use `AUTHORIZATION_ROLE_ASSIGNMENT_RULE_REVOKE_REASON`: `ADMIN_REMOVED`, `SECURITY_POLICY`, `SUPERSEDED`. Reject other client-supplied reason values with 400/0001 on the HTTP revoke route. Preserve revoked rows and audit history. See Authorization constants [[3.3.3.1. Code Constants]] and release decisions [[3.5.2.0. Authorization API Contract Decisions and Review Findings]], approved on 2026-10-15
