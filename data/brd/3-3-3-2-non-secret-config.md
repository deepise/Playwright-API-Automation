---
pageId: "79953945"
title: "3.3.3.2. Non-Secret Config"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-26T10:02:51.661Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/79953945/3.3.3.2.+Non-Secret+Config"
parentId: "79724567"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.3. RBAC & Authorization"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.3.2. Non-Secret Config

|  |
| --- |

# Authorization Non-Secret Runtime Configuration

These values are configurable and may differ by environment, but disclosure does not itself compromise security.

## General / Authorization

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables Authorization enforcement across protected platform operations |
| `AUTHORIZATION_DEFAULT_DENY` | `true` | `true` | `true` | `true` | `true` | Denies protected operations when valid Authorization cannot be established |
| `AUTHORIZATION_MULTIPLE_ROLES_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables multiple simultaneous role assignments for the same user |
| `AUTHORIZATION_CUSTOM_ROLES_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables creation and use of custom roles |
| `AUTHORIZATION_SCOPE_ENFORCEMENT_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables scope validation for platform, tenant, region, branch, and self-scoped authorization |
| `AUTHORIZATION_ROLE_ASSIGNMENT_RULES_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables role-to-role assignment rule enforcement |
| `AUTHORIZATION_STEP_UP_MFA_ENFORCEMENT_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enforces step-up MFA when the required permission has `requires_step_up_mfa = true` |

* * *

## Authorization Cache

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_CACHE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables caching of effective Authorization data |
| `AUTHORIZATION_CACHE_TTL_SECONDS` | `300` | `300` | `300` | `900` | `900` | Maximum cache lifetime in seconds |
| `AUTHORIZATION_CACHE_FAIL_CLOSED` | `true` | `true` | `true` | `true` | `true` | Denies protected operations if Authorization state cannot be safely resolved |
| `AUTHORIZATION_CACHE_PERMISSION_VERSION_CHECK_ENABLED` | `true` | `true` | `true` | `true` | `true` | Uses `roles.permission_version` to detect stale role-permission cache state |
| `AUTHORIZATION_CACHE_USER_INVALIDATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Invalidates user-specific effective Authorization after assignment or scope changes |
| `AUTHORIZATION_CACHE_ROLE_INVALIDATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Invalidates role-related Authorization cache after permission changes |
| `AUTHORIZATION_CACHE_ASSIGNMENT_RULE_INVALIDATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Invalidates cached role-assignment policy after assignment-rule changes |

### Authorization Cache Behavior

The cache improves Authorization performance but must never become the authoritative source of security policy.

The authoritative data remains:

```text
roles
permissions
role_permissions
user_role_assignments
user_role_assignment_scopes
role_assignment_rules
```

The expected behavior is:

```
Authorization Data Changed
        ↓
Relevant version / state updated
        ↓
Affected cache invalidated
        ↓
Next Authorization evaluation
        ↓
Current SQL state loaded
```

The configured cache TTL is only a fallback safety boundary.

For example:

```
AUTHORIZATION_CACHE_TTL_SECONDS = 300
```

does **not** mean:

```
Permission change may take five minutes to apply
```

A permission change should normally take effect through:

```
roles.permission_version
+
cache invalidation
```

on the next Authorization evaluation.

* * *

## Permission Change Propagation

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_PERMISSION_VERSIONING_ENABLED` | — | — | — | — | — | **Retired, historical; do not provision** (3.5.2.0 §9 item 6, D13). Not read and not validated; permission versioning is always on. A leftover value is ignored. Startup logs one warning naming the key, never its value. The value cannot change behaviour, and a deployment does not fail only because the key is still provisioned. |
| `AUTHORIZATION_PERMISSION_CHANGE_INVALIDATE_CACHE` | `true` | `true` | `true` | `true` | `true` | Invalidates affected Authorization cache after permission grant/revoke changes |

Permission changes should follow:

```
role_permissions changes
        ↓
roles.permission_version++
        ↓
affected Authorization cache invalidated
        ↓
next request sees new permission state
```

This ensures permission changes take effect without requiring:

```
User logout
Session revocation
Access-token expiry
Refresh-token expiry
```

* * *

## Role Assignment

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_REQUIRE_SCOPE_FOR_SCOPED_ROLES` | `true` | `true` | `true` | `true` | `true` | Prevents activation of a role assignment that requires scope but has no eligible active scope |
| `AUTHORIZATION_PENDING_ASSIGNMENTS_ENABLED` | `true` | `true` | `true` | `true` | `true` | Allows role assignments to exist in `PENDING` state before activation |
| `AUTHORIZATION_TEMPORARY_ASSIGNMENTS_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables time-bound role assignments using `valid_from` and `valid_until` |
| `AUTHORIZATION_FUTURE_ASSIGNMENTS_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables assignments whose `valid_from` lies in the future |
| `AUTHORIZATION_ALLOW_MULTIPLE_SCOPES_PER_ASSIGNMENT` | `true` | `true` | `true` | `true` | `true` | Allows one role assignment to apply to multiple tenants, regions, or branches |
| `AUTHORIZATION_ASSIGNMENT_MAX_BATCH_SIZE` | 20 | 20 | 20 | 20 | 20 | Maximum assignments in one assignRoles call; larger batches are refused before any work. |

### Assignment Validity

Authorization must evaluate assignment validity synchronously.

For example:

```
status = ACTIVE

AND

valid_from IS NULL
OR valid_from <= current UTC

AND

valid_until IS NULL
OR current UTC < valid_until
```

A role assignment must stop contributing permissions immediately when:

```
valid_until
```

has been reached.

Security must not depend on a background job updating:

```
status = EXPIRED
```

first.

* * *

## Assignment Expiry Processing

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_ASSIGNMENT_EXPIRY_JOB_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables background normalization of elapsed temporary assignments to `EXPIRED` |
| `AUTHORIZATION_ASSIGNMENT_EXPIRY_JOB_INTERVAL_MINUTES` | `5` | `5` | `5` | `5` | `5` | Frequency at which elapsed temporary assignments are normalized |
| `AUTHORIZATION_ASSIGNMENT_EXPIRY_BATCH_SIZE` | `500` | `500` | `1000` | `1000` | `5000` | Maximum assignments processed in one expiry batch |

The expiry job is an operational maintenance mechanism.

It is **not** the security boundary.

Runtime Authorization must always evaluate:

```
valid_until
```

independently.

* * *

## Assignment Scope

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_PLATFORM_SCOPE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables explicit platform-wide assignment scope |
| `AUTHORIZATION_TENANT_SCOPE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables tenant-level scope |
| `AUTHORIZATION_REGION_SCOPE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables region-level scope |
| `AUTHORIZATION_BRANCH_SCOPE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables branch-level scope |
| `AUTHORIZATION_SELF_SCOPE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables self-only authorization scope |
| `AUTHORIZATION_SCOPE_HIERARCHY_VALIDATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Validates tenant → region → branch hierarchy before accepting scoped assignments |

### Scope Evaluation

Authorization should treat:

```
PLATFORM
TENANT
REGION
BRANCH
SELF
```

as explicit scope types.

Examples:

```
TENANT BANK_A
```

may contain:

```
BANK_A / WEST
BANK_A / WEST / MUMBAI
```

while:

```
REGION BANK_A / WEST
```

may contain:

```
BANK_A / WEST / MUMBAI
```

but not:

```
BANK_A / NORTH / DELHI
```

Scope hierarchy must be validated using authoritative Tenant Management data.

Authorization should not maintain an independent tenant/region/branch hierarchy.

* * *

## Role Assignment Rules

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_ROLE_ASSIGNMENT_DEFAULT_DENY` | `true` | `true` | `true` | `true` | `true` | Denies role assignment when no eligible active assignment rule exists |
| `AUTHORIZATION_ROLE_ASSIGNMENT_VALIDATE_ACTOR_SCOPE` | `true` | `true` | `true` | `true` | `true` | Requires requested target scope to satisfy actor-scope constraints |
| `AUTHORIZATION_ROLE_ASSIGNMENT_PROTECTED_ROLE_CHECK_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables additional safeguards for protected roles such as `SUPER_ADMIN` |

Role assignment must generally satisfy:

```
Administrative Permission
        +
Role Assignment Rule
        +
Scope Relationship
        +
Target Role Eligibility
```

before proceeding.

* * *

## Custom Roles

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_CUSTOM_ROLE_CREATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables creation of custom roles |
| `AUTHORIZATION_CUSTOM_ROLE_PERMISSION_ASSIGNMENT_ENABLED` | `true` | `true` | `true` | `true` | `true` | Allows system-defined permissions to be attached to custom roles |
| `AUTHORIZATION_CUSTOM_PERMISSION_CREATION_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents administrators from creating arbitrary permission definitions |

AUTHORIZATION\_CUSTOM\_ROLE\_CREATION\_ENABLED=false refuses only new custom-role creation (409/2022). AUTHORIZATION\_CUSTOM\_ROLES\_ENABLED=false switches off creation and use: no new activation, assignment or permission grant for a custom role (409/2022), and existing custom-role assignments grant nothing at evaluation (fail-closed). Reads, safe metadata maintenance, deactivation, permission revocation and assignment/scope revocation stay available. Configuration metadata omits the CUSTOM origin while use is off (3.5.2.0 §9 item 5).

The intended model is:

```
Permissions
    → system-defined

System Roles
    → system-defined

Custom Roles
    → administrator-created

Role-Permission Mapping
    → administratively configurable
```

* * *

## Step-Up MFA Integration

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_STEP_UP_MFA_ENFORCEMENT_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enforces permission-level `requires_step_up_mfa` policy |

Authorization owns the decision:

```ruby
Does this permission require stronger authentication assurance?
```

Identity owns the execution:

```
Is existing MFA fresh enough?

If not:
create MFA challenge
verify MFA
```

The MFA freshness window already belongs to Identity:

```
IDENTITY_STEP_UP_MFA_MAX_AGE_MINUTES
```

and should **not** be duplicated in Authorization configuration.

### Step-Up MFA Evaluation Order

The recommended order is:

```
Protected operation requested
        ↓
Authentication valid?
        ↓
Required permission present?
        ↓
Scope valid?
        ↓
Other Authorization policy valid?
        ↓
requires_step_up_mfa?
        │
        ├── No
        │     ↓
        │   ALLOW
        │
        └── Yes
              ↓
        Recent acceptable MFA proof?
              │
              ├── Yes → ALLOW
              └── No  → STEP_UP_MFA_REQUIRED
```

Do not trigger step-up MFA for a user who is not otherwise authorized to perform the operation.

* * *

## Authorization Decision Behavior

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_RETURN_INTERNAL_DENY_REASON_TO_CLIENT` | `false` | `false` | `false` | `false` | `false` | Prevents internal Authorization reason codes from being exposed directly to clients |

Internal reason:

```
SCOPE_MISMATCH
```

may result externally in:

```
403 Forbidden
```

without revealing internal scope configuration.

Detailed denial reason remains available for:

```
Audit
Security logs
Diagnostics
```

* * *

## Audit

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_AUDIT_ADMIN_MUTATIONS_ENABLED` | `true` | `true` | `true` | `true` | `true` | Audits administrative changes to roles, permissions, mappings, assignments, scopes, and assignment rules |
| `AUTHORIZATION_AUDIT_ACCESS_DENIED_ENABLED` | `true` | `true` | `true` | `true` | `true` | Audits security-relevant denied Authorization decisions<br>Audit-volume switch for Authorization decision-engine and administration paths. It does not suppress the explicit Update User refusal record (3.5.3.17 / 3.4.3.1 §22), which always attempts publication. The global AUDIT\_MODULE\_ENABLED boundary still applies. Default unchanged: true. |
| `AUTHORIZATION_AUDIT_ACCESS_ALLOWED_ENABLED` | `false` | `false` | `false` | `false` | `false` | Controls auditing of every successful Authorization decision |
| `AUTHORIZATION_AUDIT_STEP_UP_MFA_REQUIRED_ENABLED` | `true` | `true` | `true` | `true` | `true` | Audits Authorization decisions that require step-up MFA<br>Audit-volume switch for Authorization decision-engine and administration paths. It does not suppress the explicit Update User refusal record (3.5.3.17 / 3.4.3.1 §22), which always attempts publication. The global AUDIT\_MODULE\_ENABLED boundary still applies. Default unchanged: true. |

Auditing every successful Authorization evaluation is disabled by default because it may generate extremely high audit volume.

Administrative mutations should always be audited.

### Why `AUTHORIZATION_AUDIT_ACCESS_ALLOWED_ENABLED` Defaults to `false`

Authorization may run on nearly every protected backend request.

For example:

```
Dashboard load
        ↓
Multiple API calls
        ↓
Multiple Authorization checks
```

If every successful check produces an immutable Cosmos audit event, the platform may generate a very large volume of low-value audit data.

Therefore the default is:

```
ACCESS_ALLOWED auditing = false
```

while:

```
Administrative Authorization mutation
        → audit

Access denied
        → audit where security-relevant

Sensitive action
        → audit
```

remain enabled.

* * *

## Frontend Capability Projection

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_FRONTEND_CAPABILITY_PROJECTION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Allows backend to expose effective Authorization capabilities for frontend UX control |
| `AUTHORIZATION_FRONTEND_INCLUDE_PERMISSIONS` | `true` | `true` | `true` | `true` | `true` | Includes effective permission identifiers in frontend capability response |
| `AUTHORIZATION_FRONTEND_INCLUDE_SCOPES` | `true` | `true` | `true` | `true` | `true` | Includes relevant effective scope information where required by frontend UX |

Frontend capability projection may control:

```
Navigation
Views
Buttons
CTAs
Row actions
```

but frontend checks are never authoritative.

Backend Authorization must independently enforce every protected operation.

### Example Frontend Capability Response

Conceptually:

```json
{
  "permissions": [
    "USER.READ",
    "USER.INVITE",
    "DASHBOARD.READ",
    "REPORT.READ"
  ],
  "scopes": [
    {
      "type": "TENANT",
      "tenantId": "..."
    }
  ]
}
```

The exact API contract will be defined during Authorization API specification.

Do not use frontend-provided capability state as proof of backend authorization.

* * *

## Protected Roles

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_PROTECTED_ROLE_POLICY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables additional safeguards for roles marked `is_protected = true` |

Examples of additional safeguards may include:

```
Cannot physically delete protected role

Cannot casually change role_code

Cannot deactivate critical role without policy validation

Cannot remove mandatory critical permissions

Enhanced audit

Step-up MFA
```

The actual protected-role rules should remain application policy rather than environmental configuration where they are security invariants.

* * *

## Default-Deny Principle

The following values should remain enabled in all environments:

```
AUTHORIZATION_DEFAULT_DENY = true

AUTHORIZATION_ROLE_ASSIGNMENT_DEFAULT_DENY = true

AUTHORIZATION_CACHE_FAIL_CLOSED = true
```

These are intentionally configurable runtime values for deployment validation and operational flexibility, but normal platform deployments should not disable them.

Production must always use:

```
Default deny
Fail closed
```

for protected operations.

## Capability projection disabled behavior

If AUTHORIZATION\_FRONTEND\_CAPABILITY\_PROJECTION\_ENABLED, AUTHORIZATION\_FRONTEND\_INCLUDE\_PERMISSIONS or AUTHORIZATION\_FRONTEND\_INCLUDE\_SCOPES is false, Get My Effective Capabilities returns 409/2022, Requested Authorization feature is disabled. Do not return successful empty grants for a disabled feature; that is reserved for a fully enabled projection with no effective grants. These switches never disable backend enforcement.

## Authorization API limits

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `AUTHORIZATION_API_PAGE_DEFAULT` | `20` | `20` | `20` | `20` | `20` | Administrative page default |
| `AUTHORIZATION_API_PAGE_MAX` | `100` | `100` | `100` | `100` | `100` | Maximum administrative and capability page size |
| `AUTHORIZATION_API_SCOPES_PER_ASSIGNMENT_MAX` | `20` | `20` | `20` | `20` | `20` | The single authoritative maximum of scopes per requested assignment (not cumulative). Used by configuration metadata, invitation validation and assignment validation. |
| `AUTHORIZATION_API_READ_RATE_IP_PER_MINUTE` | `120` | `120` | `120` | `120` | `120` | Read-route quota per server-observed IP |
| `AUTHORIZATION_API_READ_RATE_USER_PER_MINUTE` | `60` | `60` | `60` | `60` | `60` | Read-route quota per validated actor and route |
| `AUTHORIZATION_API_WRITE_RATE_IP_PER_MINUTE` | `60` | `60` | `60` | `60` | `60` | Mutation-route quota per IP |
| `AUTHORIZATION_API_WRITE_RATE_USER_PER_MINUTE` | `20` | `20` | `20` | `20` | `20` | Mutation-route quota per validated actor and route |
| `AUTHORIZATION_API_IDEMPOTENCY_TTL_HOURS` | `24` | `24` | `24` | `24` | `24` | Retention of completed replay receipts; in-flight records never expire |

The assignment batch limit uses AUTHORIZATION\_ASSIGNMENT\_MAX\_BATCH\_SIZE (default 20 in every environment; validated range 1–20). Larger batches are refused before any work. No second batch-limit configuration key is introduced.

## Update User refusal recording versus Audit-volume switches —

**Approved clarification; implementation and T17/T18 validation pending.** No new environment variable, HTTP API, public appCode or count change. Defaults remain true. No deployed setting is changed or verified by publication.

`recordUpdateRefusal` is an explicitly non-pure, Authorization-owned recording operation, separate from I2/I3 validation. Update User invokes it outside the refused business transaction, after rollback if a transaction was started. For every genuine permission denial or step-up requirement it attempts `ACCESS_DENIED` or `STEP_UP_MFA_REQUIRED`, result DENIED, regardless of `AUTHORIZATION_AUDIT_ACCESS_DENIED_ENABLED` and `AUTHORIZATION_AUDIT_STEP_UP_MFA_REQUIRED_ENABLED`. User Management does not duplicate these events.

The exception bypasses only those two Authorization audit-volume switches. It does not bypass `AUDIT_MODULE_ENABLED`, shared publication validation, actor/resource rules, payload protection or durable-acceptance handling. With `AUDIT_MODULE_ENABLED=false`, the shared publisher accepts nothing and the recording call reports false. Audit being disabled or a publication failure preserves the original refusal, is logged with event type and safe reason only, and is never counted as an accepted Audit event. No fire-and-forget or reuse of a rolled-back business transaction.

All other Authorization decision-engine, administration publishDenied and administration mutation paths retain their existing switch policies. `AUTHORIZATION_AUDIT_ACCESS_ALLOWED_ENABLED` and `AUTHORIZATION_AUDIT_ADMIN_MUTATIONS_ENABLED` are unchanged. I2/I3/shared validators remain pure, and the Edit Options refusal-coverage exception is unchanged.

Canonical publisher behaviour: 3.4.3.1 §22 AuthorizationAuditPublisher [[3.4.3.1. Authorization Module Utilities]]. Configuration: 3.3.3.2 Authorization Non-Secret Config. T17/T18: 6.1.6.3.17 Update User Detailed Test Cases [[6.1.6.3.17. Update User Detailed Test Cases]].
