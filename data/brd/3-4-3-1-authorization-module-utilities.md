---
pageId: "81494023"
title: "3.4.3.1. Authorization Module Utilities"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-11-02T03:31:15.371Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/81494023/3.4.3.1.+Authorization+Module+Utilities"
parentId: "5668899"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.3. RBAC & Authorization Service"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.3.1. Authorization Module Utilities

|  |
| --- |

# 1\. Purpose

This page defines Authorization-specific utilities, evaluators, services, and orchestration components.

These components encode Authorization domain behavior such as:

- Role evaluation

- Permission evaluation

- Role-assignment evaluation

- Scope evaluation

- Scope relationship validation

- Protected-role policy

- Permission-version handling

- Step-up MFA policy

- Authorization audit events

- Frontend capability projection

- Authorization reconciliation

Generic technical capabilities remain under:

```text
3.4.1. Global Utilities
```

Authorization consumes those shared capabilities but owns the Authorization-specific behavior defined below.

* * *

# 2\. Authorization Module Utilities / Services

| Utility / Service | Purpose |
| --- | --- |
| `AuthorizationService` | Main application-facing facade for Authorization decisions and validation |
| `AuthorizationDecisionEngine` | Coordinates permission, assignment, scope, policy, and assurance evaluation into a normalized decision |
| `EffectiveAuthorizationResolver` | Resolves applicable roles, permissions, assignments, and scopes for an authenticated user |
| `PermissionEvaluator` | Determines whether an eligible role assignment grants the required permission |
| `AssignmentEligibilityEvaluator` | Determines whether a user-role assignment is currently effective |
| `ScopeEvaluator` | Determines whether an assignment scope authorizes access to a requested target resource |
| `ScopeRelationshipEvaluator` | Evaluates assignment scope rules such as `ANY_SCOPE`, `WITHIN_ASSIGNED_SCOPE`, `SAME_TENANT`, `SAME_SCOPE`, and `CHILD_SCOPE` |
| `RoleAssignmentPolicyEvaluator` | Determines whether an actor may assign a requested target role |
| `RoleAssignmentValidator` | Validates requested role assignment, target role, actor authority, scope, and validity window |
| `ProtectedRolePolicyEvaluator` | Applies additional safeguards to roles marked as protected |
| `StepUpMfaPolicyEvaluator` | Determines whether a permission requires step-up MFA |
| `PermissionVersionService` | Manages `roles.permission_version` changes used for Authorization freshness/cache coordination |
| `RolePermissionService` | Coordinates permission grant, revoke, and reactivation for roles |
| `AssignmentLifecycleService` | Coordinates creation, activation, revocation, and expiry of user-role assignments |
| `AssignmentScopeService` | Coordinates addition, validation, and revocation of role-assignment scopes |
| `RoleAssignmentRuleService` | Coordinates creation, revocation, reactivation, and validation of role-assignment rules |
| `AuthorizationAuditPublisher` | Publishes Authorization-specific audit events through shared audit infrastructure |
| `AuthorizationContextBuilder` | Builds normalized Authorization evaluation input from authenticated principal and requested resource context |
| `AuthorizationDecisionFactory` | Produces normalized Authorization decision objects |
| `AuthorizationDenyReasonResolver` | Produces standardized internal Authorization deny reasons |
| `AuthorizationCapabilityProjectionService` | Produces effective capability/scope information for frontend UX controls |
| `AuthorizationReconciliationService` | Detects and handles inconsistent Authorization state for reconciliation/background processing |

* * *

# 3\. `AuthorizationService`

`AuthorizationService` should be the main application-facing facade exposed to other modules.

Conceptually:

```typescript
interface AuthorizationService {
  authorize(
    request: AuthorizationRequest
  ): Promise<AuthorizationDecision>;

  validateRoleAssignments(
    request: RoleAssignmentValidationRequest
  ): Promise<RoleAssignmentValidationResult>;

  getEffectiveAuthorization(
    principal: AuthenticatedPrincipal
  ): Promise<EffectiveAuthorization>;
}
```

Other modules should call this service rather than querying Authorization repositories directly.

Example:

```
Identity InvitationService
        ↓
AuthorizationService
        ↓
Validate permission
Validate target role
Validate requested scope
        ↓
ALLOW / DENY
```

* * *

# 4\. `AuthorizationDecisionEngine`

Purpose:

```
Coordinate the complete Authorization decision.
```

Conceptually:

```
Authenticated Principal
        ↓
Authorization Context
        ↓
Resolve effective assignments
        ↓
Validate assignment eligibility
        ↓
Resolve permission
        ↓
Required permission present?
        ↓
Validate scope
        ↓
Validate applicable policy
        ↓
Evaluate step-up MFA requirement
        ↓
ALLOW / DENY / STEP_UP_MFA_REQUIRED / PENDING_APPROVAL
```

The decision engine should orchestrate dedicated evaluators rather than directly contain all persistence and policy logic.

* * *

# 5\. `EffectiveAuthorizationResolver`

Purpose:

```
Resolve the effective Authorization state for a user.
```

Responsibilities:

```
Resolve active user-role assignments

Resolve applicable roles

Resolve active role-permission mappings

Resolve active permissions

Resolve applicable assignment scopes

Preserve assignment/scope provenance
```

Example:

```
User U100

BANK_HR_HEAD
    → BANK_A
    → USER.READ
    → USER.INVITE

BANK_AUDITOR
    → BANK_B
    → REPORT.READ
```

The resolver must not flatten permissions in a way that loses the scope from which each capability was derived.

Conceptually, effective grants may retain:

```
permissionCode
roleId
userRoleAssignmentId
assignmentScopeId
scopeType
tenantId
regionId
branchId
```

* * *

# 6\. `PermissionEvaluator`

Purpose:

```
Determine whether an eligible role assignment grants the required permission.
```

Evaluation includes:

```
Role is ACTIVE

Role-Permission mapping is ACTIVE

Permission is ACTIVE

Required permission matches
```

The evaluator answers:

```
WHAT may the actor do?
```

It must not evaluate:

```
WHERE may the actor do it?
```

Scope evaluation belongs to `ScopeEvaluator`.

* * *

# 7\. `AssignmentEligibilityEvaluator`

Purpose:

```
Determine whether a user-role assignment is currently effective.
```

Checks include:

```
status = ACTIVE

valid_from is NULL
OR valid_from <= current UTC

valid_until is NULL
OR current UTC < valid_until

role.status = ACTIVE
```

Possible internal outcomes include:

```
ELIGIBLE

PENDING

REVOKED

EXPIRED

NOT_YET_EFFECTIVE

ROLE_INACTIVE
```

Runtime eligibility must not depend on a background job having already normalized stale status values.

* * *

# 8\. `ScopeEvaluator`

Purpose:

```
Determine whether an assignment scope authorizes access to a requested resource.
```

Supported scope types include:

```
PLATFORM

TENANT

REGION

BRANCH

SELF
```

Example:

```
Assignment Scope:
TENANT = BANK_A

Requested Resource:
BANK_A / WEST / MUMBAI

Result:
MATCH
```

Example:

```
Assignment Scope:
TENANT = BANK_A

Requested Resource:
BANK_B / NORTH / DELHI

Result:
NO_MATCH
```

The evaluator answers:

```
WHERE may the actor perform the operation?
```

* * *

# 9\. `ScopeRelationshipEvaluator`

Purpose:

```
Evaluate the relationship between actor scope and requested target scope during role assignment/delegation.
```

Supported rules:

```
ANY_SCOPE

WITHIN_ASSIGNED_SCOPE

SAME_TENANT

SAME_SCOPE

CHILD_SCOPE
```

Example:

```
Actor:
BANK_REGIONAL_MANAGER

Scope:
BANK_A / WEST

Rule:
CHILD_SCOPE

Requested Target:
BANK_A / WEST / MUMBAI
```

Result:

```
MATCH
```

But:

```
BANK_A / NORTH / DELHI
```

returns:

```
NO_MATCH
```

Hierarchy information should come from the authoritative Tenant Management capability.

* * *

# 10\. `RoleAssignmentPolicyEvaluator`

Purpose:

```
Determine whether the actor may assign the requested target role.
```

Evaluation includes:

```
Actor has required administrative permission

Applicable actor role assignment exists

Matching ACTIVE role_assignment_rule exists

Requested target scope satisfies scope rule

Requested scope falls within actor authority

Target role is eligible

Protected-role policy passes
```

This prevents:

```
BANK_HR_HEAD
    → SUPER_ADMIN
```

even if the actor has a generic invitation or user-management permission.

* * *

# 11\. `RoleAssignmentValidator`

Purpose:

```
Validate a requested role assignment before it is created or activated.
```

Responsibilities:

```
Validate actor authority

Validate target role exists

Validate target role is ACTIVE

Validate role is assignable by actor

Validate requested scope

Validate scope hierarchy

Validate assignment-rule relationship

Validate valid_from / valid_until

Validate temporary assignment request

Validate duplicate/conflicting assignment state
```

Used by:

```
Invitation flow

Assign role to existing user

Temporary delegation

Role reassignment

Scope change workflows
```

* * *

# 12\. `ProtectedRolePolicyEvaluator`

Purpose:

```
Apply additional safeguards for roles marked is_protected = true.
```

Example protected role:

```
SUPER_ADMIN
```

Possible policy checks include:

```ruby
Can this role be assigned?

Can this role be deactivated?

Can this permission be removed?

Would the operation eliminate the last viable Super Admin administration path?

Does this action require step-up MFA?

Does future approval policy apply?
```

Protected-role behavior should be centralized rather than implemented through scattered:

```
if (roleCode === 'SUPER_ADMIN')
```

checks.

* * *

# 13\. `StepUpMfaPolicyEvaluator`

Purpose:

```
Determine whether an Authorization operation requires stronger/recent MFA assurance.
```

The evaluator reads:

```
permissions.requires_step_up_mfa
```

Authorization owns:

```ruby
Does this operation require step-up MFA?
```

Identity owns:

```
Is previous MFA fresh enough?

Create MFA challenge

Verify MFA
```

Possible Authorization result:

```
STEP_UP_MFA_REQUIRED
```

The evaluator must not generate or validate OTPs.

* * *

# 14\. `PermissionVersionService`

Purpose:

```
Manage Authorization permission-version state.
```

Responsibilities:

```
Read role permission_version

Increment permission_version

Coordinate version changes after role-permission mutation

Support stale Authorization-state detection
```

Example:

```
BANK_HR_HEAD

permission_version = 8

USER.DELETE revoked

        ↓

permission_version = 9
```

`permission_version` is Authorization-specific.

It is not the same as database optimistic-concurrency `row_version`.

* * *

# 15\. `RolePermissionService`

Responsibilities:

```
Grant permission to role

Revoke permission from role

Reactivate revoked role-permission mapping

Validate role status

Validate permission status

Validate protected-role policy

Increment roles.permission_version

Coordinate Authorization state invalidation

Publish audit events
```

Controllers should not directly manipulate:

```
role_permissions
```

* * *

# 16\. `AssignmentLifecycleService`

Responsibilities:

```
Create user-role assignment

Create PENDING assignment

Activate assignment

Revoke assignment

Expire assignment

Validate valid_from

Validate valid_until

Handle temporary assignment

Handle TEMPORARY_DELEGATION

Publish audit events

Coordinate Authorization-state invalidation
```

Background expiry processing should reuse this lifecycle logic rather than implement an independent transition model.

* * *

# 17\. `AssignmentScopeService`

Responsibilities:

```
Add assignment scope

Validate scope type

Validate tenant / region / branch hierarchy

Prevent duplicate equivalent scope

Revoke scope

Validate parent assignment

Publish audit events

Coordinate Authorization-state invalidation
```

Supported scope types include:

```
PLATFORM

TENANT

REGION

BRANCH

SELF
```

* * *

# 18\. `RoleAssignmentRuleService`

Responsibilities:

```
Create role-assignment rule

Revoke role-assignment rule

Reactivate rule

Validate duplicate rule

Validate assigner role

Validate target role

Validate scope rule

Publish audit events

Coordinate assignment-policy state invalidation
```

Actual rule evaluation should use:

```
RoleAssignmentPolicyEvaluator

+

ScopeRelationshipEvaluator
```

rather than mixing persistence and policy evaluation.

* * *

# 19\. `AuthorizationContextBuilder`

Purpose:

```
Build normalized input for Authorization evaluation.
```

Conceptually:

```typescript
interface AuthorizationRequest {
  actor: AuthenticatedPrincipal;

  requiredPermission: string;

  target?: {
    resourceType: string;
    resourceId?: string;
    tenantId?: string;
    regionId?: string;
    branchId?: string;
    targetUserId?: string;
  };
}
```

The builder may combine:

```
AuthenticatedPrincipal

RequestContext

Required permission

Requested target/resource context
```

Request context values such as active tenant/region/branch do not themselves prove authorization.

* * *

# 20\. `AuthorizationDecisionFactory`

Purpose:

```
Create normalized Authorization decision results.
```

Conceptually:

```typescript
interface AuthorizationDecision {
  decision:
    | 'ALLOW'
    | 'DENY'
    | 'STEP_UP_MFA_REQUIRED'
    | 'PENDING_APPROVAL';

  reason?: string;

  matchedRoleId?: string;
  matchedAssignmentId?: string;
  matchedScopeId?: string;
}
```

The exact DTO may evolve during API/application contract design.

The objective is to avoid ad hoc Authorization result structures across services.

* * *

# 21\. `AuthorizationDenyReasonResolver`

Purpose:

```
Produce standardized internal Authorization deny reasons.
```

Examples:

```
PERMISSION_MISSING

ROLE_INACTIVE

ASSIGNMENT_PENDING

ASSIGNMENT_REVOKED

ASSIGNMENT_EXPIRED

ASSIGNMENT_NOT_YET_EFFECTIVE

SCOPE_MISSING

SCOPE_MISMATCH

ROLE_ASSIGNMENT_RULE_MISSING

TARGET_ROLE_NOT_ASSIGNABLE

PERMISSION_INACTIVE

SECURITY_POLICY_BLOCKED
```

These reasons support:

```
Audit

Security telemetry

Operational diagnostics
```

They should not necessarily be exposed verbatim to clients.

* * *

# 22\. `AuthorizationAuditPublisher`

Authorization should have a module-specific wrapper:

```
AuthorizationAuditPublisher
```

It owns Authorization-specific event semantics such as:

```
ROLE_CREATED

ROLE_UPDATED

PERMISSION_GRANTED

PERMISSION_REVOKED

ROLE_ASSIGNED

ROLE_UNASSIGNED

ROLE_ASSIGNMENT_SCOPE_ADDED

ROLE_ASSIGNMENT_SCOPE_REVOKED

ROLE_ASSIGNMENT_RULE_CREATED

ACCESS_DENIED

STEP_UP_MFA_REQUIRED
```

Internally it delegates to:

```
Shared AuditPublisher
```

This provides:

```
Authorization semantics

+

Shared audit infrastructure
```

* * *

## Update User refusal recording versus Audit-volume switches —

**Approved clarification; implementation and T17/T18 validation pending.** No new environment variable, HTTP API, public appCode or count change. Defaults remain true. No deployed setting is changed or verified by publication.

`recordUpdateRefusal` is an explicitly non-pure, Authorization-owned recording operation, separate from I2/I3 validation. Update User invokes it outside the refused business transaction, after rollback if a transaction was started. For every genuine permission denial or step-up requirement it attempts `ACCESS_DENIED` or `STEP_UP_MFA_REQUIRED`, result DENIED, regardless of `AUTHORIZATION_AUDIT_ACCESS_DENIED_ENABLED` and `AUTHORIZATION_AUDIT_STEP_UP_MFA_REQUIRED_ENABLED`. User Management does not duplicate these events.

The exception bypasses only those two Authorization audit-volume switches. It does not bypass `AUDIT_MODULE_ENABLED`, shared publication validation, actor/resource rules, payload protection or durable-acceptance handling. With `AUDIT_MODULE_ENABLED=false`, the shared publisher accepts nothing and the recording call reports false. Audit being disabled or a publication failure preserves the original refusal, is logged with event type and safe reason only, and is never counted as an accepted Audit event. No fire-and-forget or reuse of a rolled-back business transaction.

All other Authorization decision-engine, administration publishDenied and administration mutation paths retain their existing switch policies. `AUTHORIZATION_AUDIT_ACCESS_ALLOWED_ENABLED` and `AUTHORIZATION_AUDIT_ADMIN_MUTATIONS_ENABLED` are unchanged. I2/I3/shared validators remain pure, and the Edit Options refusal-coverage exception is unchanged.

Implement this through a dedicated internal publisher entry constrained to the Update User refusal-recording path. Do not add a general bypass/force parameter to publish(), an HTTP flag or a client-selectable override. The recording entry remains subject to the shared Audit module switch and validation.

Canonical publisher behaviour: 3.4.3.1 §22 AuthorizationAuditPublisher. Configuration: 3.3.3.2 Authorization Non-Secret Config [[3.3.3.2. Non-Secret Config]]. T17/T18: 6.1.6.3.17 Update User Detailed Test Cases [[6.1.6.3.17. Update User Detailed Test Cases]].

# 23\. `AuthorizationCapabilityProjectionService`

Purpose:

```
Produce effective Authorization capabilities for frontend UX control.
```

May return information such as:

```
Effective permissions

Applicable scopes

Role/capability context
```

Example:

```json
{
  "permissions": [
    "USER.READ",
    "USER.INVITE",
    "REPORT.READ"
  ]
}
```

Frontend may use this for:

```
Navigation visibility

Page visibility

CTA visibility

Row actions
```

This is a UX capability only.

Backend Authorization remains authoritative for protected operations.

* * *

# 24\. `AuthorizationReconciliationService`

Purpose:

```
Detect inconsistent Authorization state and support background reconciliation.
```

Potential checks include:

```
ACTIVE assignment
+
INACTIVE role
```

```
ACTIVE role_permission
+
INACTIVE permission
```

```
ACTIVE scope
+
REVOKED / EXPIRED parent assignment
```

```
ACTIVE assignment
+
valid_until already elapsed
```

```
Scoped ACTIVE assignment
+
No eligible ACTIVE scope
```

```
BRANCH scope hierarchy no longer matches tenant/region hierarchy
```

Responsibilities:

```
Detect inconsistency

Classify issue

Perform deterministic repair where safe

Surface ambiguous cases for investigation

Publish operational/audit information where required
```

Background workers should call this service rather than duplicate Authorization reconciliation rules.

* * *

# 25\. Authorization and Identity Boundary

Authorization consumes:

```
AuthenticatedPrincipal
```

from the Shared/Identity authentication boundary.

Authorization owns:

```
Roles

Permissions

Role-Permission mappings

User-role assignments

Assignment scopes

Role-assignment rules

Authorization decisions
```

Identity must not own or calculate these Authorization concepts.

Likewise, Authorization must not own:

```
Password verification

MFA OTP generation

Session authentication

Refresh-token verification

Credential lifecycle
```

Those remain Identity responsibilities.

* * *

# 26\. Authorization and Tenant Management Boundary

Authorization owns:

```
Scope evaluation

Scope relationship policy

Role-assignment scope rules
```

Tenant Management owns:

```
Tenant hierarchy

Region hierarchy

Branch hierarchy

Organizational relationships
```

Authorization should consume authoritative hierarchy information rather than maintaining a duplicate organization tree.

* * *

# 27\. Authorization and Approval Boundary

Authorization determines:

```
May the actor request/perform this operation?
```

A future Approval module determines:

```
Does another authorized person need to approve it before execution?
```

Authorization may return:

```
PENDING_APPROVAL
```

but must not own:

```
Approval lifecycle

Approver workflow

Approval expiry

Approval escalation

Maker-checker history
```

* * *

# 28\. Recommended Authorization Structure

```
src/modules/authorization/
│
├── constants/
│
├── config/
│
├── entities/
│
├── repositories/
│
├── services/
│   ├── authorization.service.ts
│   ├── role-permission.service.ts
│   ├── assignment-lifecycle.service.ts
│   ├── assignment-scope.service.ts
│   ├── role-assignment-rule.service.ts
│   └── authorization-capability-projection.service.ts
│
├── policy/
│   ├── authorization-decision-engine.ts
│   ├── permission-evaluator.ts
│   ├── assignment-eligibility-evaluator.ts
│   ├── scope-evaluator.ts
│   ├── scope-relationship-evaluator.ts
│   ├── role-assignment-policy-evaluator.ts
│   ├── role-assignment-validator.ts
│   ├── protected-role-policy-evaluator.ts
│   └── step-up-mfa-policy-evaluator.ts
│
├── context/
│   └── authorization-context.builder.ts
│
├── decisions/
│   ├── authorization-decision.factory.ts
│   └── authorization-deny-reason.resolver.ts
│
├── versioning/
│   └── permission-version.service.ts
│
├── audit/
│   └── authorization-audit.publisher.ts
│
└── reconciliation/
    └── authorization-reconciliation.service.ts
```

Caching is intentionally not included here because it will be documented separately as platform infrastructure.

Authorization-specific cache behavior can be added later when the common caching architecture is designed.

* * *

# 29\. Authorization vs Shared Decision Rule

Use this rule whenever a new component is introduced:

```
Does this component know anything about:

roles

permissions

role_permissions

user-role assignments

assignment scopes

scope relationships

role-assignment rules

protected roles

permission versions

Authorization decisions

Authorization deny reasons

        YES
         ↓
Authorization Module
```

Otherwise ask:

```
Can Identity, Tenant Management,
Approval, Notification, Data Ingestion,
or another module reuse this capability
without knowing Authorization concepts?

        YES
         ↓
Global / Shared
```

* * *

# 30\. Developer Guidelines

## Keep Authorization business logic inside Authorization

Authorization-specific lifecycle and policy must not be pushed into Shared merely for code reuse.

* * *

## Do Not Query Authorization Tables From Other Modules

Other modules should consume Authorization through:

```
AuthorizationService

or

module-level Authorization port/interface
```

They should not directly query:

```
roles

permissions

role_permissions

user_role_assignments

user_role_assignment_scopes

role_assignment_rules
```

* * *

## Avoid Generic `utils.ts`

Do not create:

```
authorization-utils.ts

helpers.ts

common.ts
```

containing unrelated Authorization behavior.

Prefer focused components.

* * *

## Keep Permission and Scope Separate

Always preserve:

```
Permission
    → WHAT

Scope
    → WHERE
```

Do not combine them into permission codes.

* * *

## Preserve Assignment Provenance

When a user has multiple roles/scopes, do not flatten effective permissions in a way that loses which assignment and scope granted access.

* * *

## Default Deny

If Authorization cannot establish all required conditions:

```
Required permission

Eligible assignment

Valid scope

Applicable policy
```

the result must be:

```
DENY
```

* * *

## Do Not Rely on Background Jobs for Security

Runtime evaluation must enforce:

```
status

valid_from

valid_until

role status

permission status

scope status

assignment-rule status
```

synchronously.

* * *

## Step-Up MFA Does Not Grant Authorization

Correct flow:

```
Authorization succeeds
        ↓
Step-up MFA required?
        ↓
Identity assurance
        ↓
Operation continues
```

MFA success alone must never create permission.

* * *

## Role-Assignment Rules Do Not Replace Permission Checks

Role delegation requires:

```
Administrative permission

+

Role assignment rule

+

Scope validation
```

* * *

## Audit Security-Sensitive Mutations

Changes to:

```
Roles

Permissions

Role-Permission mappings

Role assignments

Assignment scopes

Role-assignment rules
```

must be auditable.

* * *

## Utilities / Services Should Be Testable in Isolation

Focus tests on:

```
Success

Denial

Missing permission

Inactive role

Pending/revoked/expired assignment

Future assignment

Scope mismatch

Child-scope validation

Protected role behavior

Step-up MFA requirement

Multiple roles

Multiple scopes
```

* * *

# 31\. Summary

```
Authorization Module
--------------------

Authorization facade

Authorization decision engine

Effective Authorization resolution

Permission evaluation

Assignment eligibility

Scope evaluation

Scope relationship evaluation

Role-assignment policy

Role-assignment validation

Protected-role policy

Step-up MFA policy

Permission-version handling

Role-permission lifecycle

User-role assignment lifecycle

Assignment-scope lifecycle

Role-assignment-rule lifecycle

Authorization context

Authorization decisions

Authorization deny reasons

Authorization audit events

Frontend capability projection

Authorization reconciliation
```

The governing principle is:

> **Authorization owns roles, permissions, assignments, scopes, delegation rules, and access decisions. Generic technical capabilities remain Shared; authentication remains Identity-owned; organizational hierarchy remains owned by Tenant Management.**

## Create-user and Department amendment — 17 October 2026

3.5.3.0. Create User and Department Contract Decisions [[3.5.3.0. Create User and Department Contract Decisions]] governs the new design: canonical SALES\_EXECUTIVE, required invitation phone and Department, protected Super Admin excluded from ordinary invitations, Executive no invitation capability, and managed Department metadata. New error3015 is a documented Send Invitation business response; dependency errors preserve owning API meanings.

Extend the existing canonical mutation order by inserting the Department catalogue gate after Identity per-user security gate(s) and before user-management:hierarchy. Complete order: invitee-email → user security gates (sorted userId) → `user-management:department-catalogue` → hierarchy → protected-administration → Authorization protectedRole/delegation (sorted roleId) → assignment gates. Take only the needed subset. Department management and invitation/activation department validation acquire the catalogue gate transaction-owned through the shared lock service, before authoritative re-read and write. Mutation retries/impact discovery preserve the existing bounded-restart protocol. Never acquire catalogue after Authorization/hierarchy locks. Plain dropdown reads take no application locks; they are advisory and revalidated by mutations.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

New Department permissions/events are in 3.3.4.1. User Management Code Constants [[3.3.4.1. User Management Code Constants]]. The existing 14-permission anti-lockout set is unchanged; Department metadata does not become part of that security survivor set.
