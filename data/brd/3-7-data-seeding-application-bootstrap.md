---
pageId: "97583105"
title: "3.7. Data Seeding & Application Bootstrap"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-17T12:12:28.446Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/97583105/3.7.+Data+Seeding+Application+Bootstrap"
parentId: "5079051"
rootPageId: "5079051"
depth: 1
ancestors: ["3. Backend Platform"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7. Data Seeding & Application Bootstrap

|  |
| --- |

## Flexible hierarchy implementation seed matrix

| Seeder | Required change |
| --- | --- |
| 3.7.1 Role | No new role; clarify primary-position separation |
| 3.7.2 Permission | No new code; TENANT.CREATE existing semantics/assurance retained |
| 3.7.3 Role Permission | Add Executive→TENANT.CREATE; no Executive USER.INVITE |
| 3.7.4 Delegation | Add Head→Executive WITHIN\_ASSIGNED\_SCOPE;19 tuples; business fallback gate required |
| 3.7.8 Bootstrap | Add root PLATFORM\_ADMIN business profile; logical operation5 records |
| User Management constants | Code-owned enums/policy; no table/reference seeder |
| Runtime profiles/lines | Created by invite/admin workflows, not blanket seed of users or guessed managers |
| Tenant/sample data | No real tenant or reporting-line fixtures in production seed. Pipeline/API work separate |

Migrations create tables/constraints before operational bootstrap. Seed idempotently and preserve history. Development fixtures should cover full and skipped hierarchy separately from production reference seeding.

User Management model [[3.6.3. User Management]]

Constants [[3.3.4. User Management Constants & Configuration]]

# 1\. Purpose

The platform requires a controlled mechanism for creating **system-owned reference data** and the minimum **bootstrap data** required for a newly deployed environment to become operational.

The Data Seeder is responsible for initializing data that:

- Is required for the application to operate.

- Is owned and controlled by the platform.

- Must exist consistently across environments.

- Cannot reasonably be created through normal application workflows before the platform becomes usable.

- Must be introduced in a deterministic and idempotent manner.

Examples include:

```
System Roles
System Permissions
Role-Permission Mappings
Role Assignment Rules
Notification Types
Notification Channel Configuration
Notification Templates
Initial Super Admin
```

The Data Seeder must **not** be used to populate normal transactional, security-lifecycle, audit, or user-generated data.

* * *

# 2\. Seeder Principles

The following principles apply to all application seeders.

| Principle | Requirement |
| --- | --- |
| Idempotent | Running a seeder multiple times must not create duplicate records |
| Deterministic | The same seed definition must produce the same logical system data |
| Environment-aware | Environment-specific bootstrap data must be explicitly separated |
| Secure | Secrets must never be committed inside seed files |
| Module-owned | Each module owns its own system seed definitions |
| Dependency-aware | Seeders must execute in a defined dependency order |
| Fail-safe | Seeder failures must fail deployment/bootstrap rather than silently continuing where required data is missing |
| Auditable | Bootstrap activity should be observable through deployment logs and appropriate audit events where Audit is available |
| Repeatable | A new environment must be reproducibly bootstrapped from source-controlled seed definitions plus environment configuration |
| Production-safe | Development/demo data must never accidentally execute in QA/UAT/Production |

* * *

# 3\. Seed Data Classification

Seed data is divided into three categories.

## 3.1 System Seed Data

System Seed Data represents platform-defined reference data required by application behavior.

Examples:

```
Roles
Permissions
Role-Permission Mappings
Role Assignment Rules
Notification Types
Notification Type Channels
Notification Templates
```

System seed data should normally execute in:

```
LOCAL
DEV
QA
UAT
PROD
```

unless a particular record is explicitly environment-specific.

System roles are already defined as platform-seeded records with `role_origin = SYSTEM`. 3.6.2.1. Roles Data Model(1)

* * *

## 3.2 Bootstrap Data

Bootstrap Data establishes the initial trusted administrative path into a new platform environment.

For the current platform this means:

```
Initial Super Admin User
        ↓
Super Admin Credential
        ↓
SUPER_ADMIN Role Assignment
        ↓
PLATFORM Scope Assignment
```

The Identity model explicitly allows controlled bootstrap creation of the initial Super Admin without a normal inviter. 3.6.1.1. Users Data Model

The initial Super Admin is the exception to the normal invite-only onboarding model. All subsequent users should follow the standard invitation and activation lifecycle. 3.6.1.2. User Invitations Data …

* * *

## 3.3 Development/Test Data

Development/Test Data represents optional data used to simplify development and testing.

Examples may eventually include:

```
Sample users
Sample banks
Sample regions
Sample branches
Sample dashboards
Sample notification records
```

Development/Test Data is **not System Seed Data**.

It must be isolated from production bootstrap logic.

Recommended environment policy:

| Environment | Development/Test Data |
| --- | --- |
| LOCAL | Allowed |
| DEV | Allowed when explicitly enabled |
| QA | Prefer test-fixture/test-automation ownership |
| UAT | No by default |
| PROD | Never |

* * *

# 4\. Module Seed Matrix

## 4.1 Identity

| Entity | Seed Required | Classification | Reason |
| --- | --- | --- | --- |
| `users` | Conditional | Bootstrap | Initial Super Admin only |
| `user_invitations` | No | Runtime | Created through invitation workflow |
| `user_credentials` | Conditional | Bootstrap | Initial Super Admin credential |
| `user_password_history` | No | Runtime | Created through password lifecycle |
| `mfa_challenges` | No | Runtime | Generated during MFA workflows |
| `user_devices` | No | Runtime | Created through device recognition |
| `device_push_tokens` | No | Runtime | Created through push registration |
| `user_sessions` | No | Runtime | Created after successful authentication |
| `refresh_tokens` | No | Runtime | Issued during authentication/session lifecycle |
| `login_attempts` | No | Runtime | Generated by authentication attempts |
| `password_reset_requests` | No | Runtime | Generated through forgot/reset password |

Identity therefore does **not** have general reference-data seeding.

Its only seeding responsibility is the controlled initial Super Admin bootstrap.

Passwords must never be stored in plaintext or as recoverable values. 3.6.1.1. Users Data Model

* * *

# 5\. Authorization

Authorization is the primary owner of platform System Seed Data.

| Entity | Seed Required | Classification | Reason |
| --- | --- | --- | --- |
| `roles` | **Yes** | System | Built-in platform roles |
| `permissions` | **Yes** | System | Application-defined capabilities |
| `role_permissions` | **Yes** | System | Baseline role capability mappings |
| `user_role_assignments` | Conditional | Bootstrap | Initial Super Admin assignment only |
| `user_role_assignment_scopes` | Conditional | Bootstrap | Initial Super Admin PLATFORM scope only |
| `role_assignment_rules` | **Yes** | System | Built-in role assignment policy |

* * *

# 6\. System Role Seed Data

The following roles are initially system-defined and must be seeded.

## Internal Roles

```
SUPER_ADMIN
SALES_HEAD
SALES_MANAGER
SALES_EXECUTIVE
PLATFORM_SUPPORT
```

## External / Bank Roles

```
BANK_HR_HEAD
BANK_TECH_ADMIN
BANK_BOARD_DIRECTOR
BANK_REGIONAL_MANAGER
BANK_BRANCH_MANAGER
BANK_AUDITOR
```

These roles use:

```
role_origin = SYSTEM
status      = ACTIVE
```

The established Authorization model explicitly identifies these as initial seeded system roles. 3.6.2.1. Roles Data Model(1)

Custom roles must **not** be included in the platform seed.

For example:

```
BANK_FINANCE_REVIEWER
```

is illustrative of future custom-role functionality and is not an initial system role. 3.6.2.1. Roles Data Model(1)

* * *

# 7\. Protected Super Admin Role

`SUPER_ADMIN` must be seeded as a protected system role.

Conceptually:

```
role_code     = SUPER_ADMIN
role_name     = Super Admin
role_category = INTERNAL
role_origin   = SYSTEM
status        = ACTIVE
is_protected  = true
```

The existing role model explicitly identifies `SUPER_ADMIN` as the initial protected-role case. 3.6.2.1. Roles Data Model(1)

`is_protected = true` does **not** mean:

```
Automatically authorized for every operation
```

Authorization must still be resolved through permissions and role-permission mappings.

* * *

# 8\. Permission Seed Data

Permissions represent stable application capabilities and must be introduced as System Seed Data.

Conceptually:

```
USER.READ
USER.INVITE
USER.UPDATE

TENANT.CREATE
TENANT.READ
TENANT.UPDATE

AUTHORIZATION.ROLE.READ
AUTHORIZATION.ROLE.CREATE
AUTHORIZATION.ROLE.UPDATE

AUTHORIZATION.PERMISSION.READ
AUTHORIZATION.PERMISSION.GRANT
AUTHORIZATION.PERMISSION.REVOKE

DASHBOARD.READ

REPORT.READ
REPORT.EXPORT

AUDIT.READ
```

The exact permission catalogue must evolve together with implemented platform capabilities.

A permission should not be seeded merely because it might be useful in the future.

Recommended rule:

```
Implemented capability
        ↓
Permission contract approved
        ↓
Permission added to system seed
        ↓
Appropriate role mappings added
```

* * *

# 9\. Role-Permission Seed Data

Built-in system roles require baseline permission mappings.

These mappings belong in:

```
role_permissions
```

The existing model explicitly requires initial system role-permission mappings to be introduced through migration, seed, or controlled bootstrap and requires the process to be idempotent. 3.6.2.3. Role Permissions Data …

Example:

```
BANK_AUDITOR
    → DASHBOARD.READ
    → REPORT.READ
    → AUDIT.READ
```

For `SUPER_ADMIN`, all approved system permissions may be explicitly mapped through `role_permissions`.

Do not implement:

```
if (role === 'SUPER_ADMIN') {
  return true;
}
```

The Authorization engine must continue using the normal role-permission model.

* * *

# 10\. Role Assignment Rule Seed Data

Initial role-assignment policy must be represented through:

```
role_assignment_rules
```

Current designed examples include:

| Assigner Role | Target Role | Scope Rule |
| --- | --- | --- |
| `SUPER_ADMIN` | `SALES_HEAD` | `ANY_SCOPE` |
| `SUPER_ADMIN` | `BANK_HR_HEAD` | `ANY_SCOPE` |
| `SALES_HEAD` | `SALES_MANAGER` | `WITHIN_ASSIGNED_SCOPE` |
| `SALES_MANAGER` | `SALES_EXECUTIVE` | `WITHIN_ASSIGNED_SCOPE` |
| `BANK_HR_HEAD` | `BANK_TECH_ADMIN` | `SAME_TENANT` |
| `BANK_HR_HEAD` | `BANK_BOARD_DIRECTOR` | `SAME_TENANT` |
| `BANK_HR_HEAD` | `BANK_REGIONAL_MANAGER` | `CHILD_SCOPE` |
| `BANK_HR_HEAD` | `BANK_BRANCH_MANAGER` | `CHILD_SCOPE` |
| `BANK_HR_HEAD` | `BANK_AUDITOR` | `SAME_TENANT` |
| `BANK_REGIONAL_MANAGER` | `BANK_BRANCH_MANAGER` | `CHILD_SCOPE` |

These records are currently illustrative and the final seed set must be validated against approved business policy. 3.6.2.6. Role Assignment Rules …

No matching active rule continues to mean:

```
DENY
```

* * *

# 11\. Notification

Notification contains three entities requiring System Seed Data.

| Entity | Seed Required | Classification | Reason |
| --- | --- | --- | --- |
| `notification_types` | **Yes** | System | Defines platform-supported notification events |
| `notification_type_channels` | **Yes** | System | Defines channel policy per notification type |
| `notification_templates` | **Yes** | System | Provides initial platform-owned templates |
| `notifications` | No | Runtime | Generated notification instance |
| `notification_audiences` | No | Runtime | Generated audience definition |
| `notification_recipients` | No | Runtime | Resolved recipient |
| `notification_deliveries` | No | Runtime | Delivery lifecycle |
| `notification_delivery_attempts` | No | Runtime | Provider attempt history |
| `user_notification_preferences` | No | Runtime | Explicit user preferences |
| `notification_attachments` | No | Runtime | Notification attachment metadata |

* * *

# 12\. Notification Types

Only notification types supported by the deployed application should be seeded.

Examples from the current design include types such as:

```
USER_INVITATION
USER_WELCOME
LOGIN_OTP
PASSWORD_RESET
PASSWORD_CHANGED
SECURITY_ALERT
REPORT_READY
SYSTEM_MAINTENANCE
...
```

The seed catalogue should grow as the corresponding platform capability is implemented.

Do not seed future notification types merely as placeholders.

* * *

# 13\. Notification Type Channels

For each notification type, the platform must seed its supported channel policy.

Example:

```
LOGIN_OTP
    → EMAIL

PASSWORD_RESET
    → EMAIL

SECURITY_ALERT
    → EMAIL
    → PUSH
    → IN_APP
```

The records may additionally determine whether a channel is:

```
Enabled
Default
Mandatory
```

according to the finalized Notification data model.

* * *

# 14\. Notification Templates

Initial system-owned templates must be seeded into:

```
notification_templates
```

The current localization baseline is:

```
en-IN
```

Therefore, an enabled type/channel combination that requires template rendering must have an appropriate active `en-IN` template available.

Conceptually:

```
Notification Type
        +
Channel
        +
Locale
        ↓
Notification Template
```

Additional locales may subsequently be introduced through controlled template administration or future seed revisions.

* * *

# 15\. User Notification Preferences

Do **not** pre-populate:

```
user_notification_preferences
```

for every user.

The platform should store explicit user overrides rather than generating a complete:

```
User × Notification Type × Channel
```

matrix.

System defaults remain governed by Notification policy.

* * *

# 16\. Audit

No Audit business data should be seeded.

```
audit_events
    → NO SEED DATA
```

A newly provisioned environment should begin with an empty Audit event store.

Do not generate fake events such as:

```
LOGIN_SUCCEEDED
USER_CREATED
ROLE_ASSIGNED
PERMISSION_GRANTED
```

simply to populate the Audit container.

Audit events must represent actual actions that occurred.

Infrastructure provisioning for:

```
Cosmos Database
Cosmos Container
Partition Key
Indexing Policy
Blob Archive Container
```

is deployment/infrastructure provisioning and must not be confused with application data seeding.

* * *

# 17\. Code Constants Are Not Seed Data

Application constants must remain application constants.

Examples:

```
IDENTITY_USER_STATUS
IDENTITY_MFA_PURPOSE

AUTHORIZATION_SCOPE_TYPE
AUTHORIZATION_ROLE_STATUS

NOTIFICATION_CHANNEL

AUDIT_EVENT_CATEGORY
AUDIT_EVENT_RESULT
AUDIT_ACTOR_TYPE
```

Values such as:

```
ACTIVE
INACTIVE
EMAIL
PUSH
PLATFORM
TENANT
SUCCESS
FAILED
```

must not receive database tables solely so that they can be seeded.

* * *

# 18\. Initial Super Admin Bootstrap

A newly deployed platform requires one trusted administrative account.

The bootstrap crosses Identity and Authorization boundaries.

```
Identity
────────────────────────────

users
  │
  ▼
Initial Super Admin

user_credentials
  │
  ▼
Secure password credential

Authorization
────────────────────────────

user_role_assignments
  │
  ▼
SUPER_ADMIN

user_role_assignment_scopes
  │
  ▼
PLATFORM
```

The user record itself must not contain role or authorization information. Identity explicitly remains independent of roles, permissions and authorization scopes. 3.6.1.1. Users Data Model

* * *

# 19\. Super Admin Bootstrap Record

Conceptually:

```
User
─────────────────────
email          = environment configured
status         = ACTIVE
mfa_enabled    = true
created_by     = NULL

Role Assignment
─────────────────────
role           = SUPER_ADMIN
status         = ACTIVE
source_type    = SYSTEM_BOOTSTRAP

Assignment Scope
─────────────────────
scope_type     = PLATFORM
```

The bootstrap account bypasses the normal invitation/activation lifecycle because no authorized user yet exists to invite the first administrator.

This exception applies only to the controlled initial bootstrap.

Subsequent administrators must follow normal platform workflows.

* * *

# 20\. Bootstrap Credentials

The initial Super Admin password is a secret.

It must never be stored inside:

```
Git repository

Seeder source code

SQL migration

Docker image

Configuration file committed to source control

Application logs
```

Recommended source by environment:

| Environment | Bootstrap Password Source |
| --- | --- |
| LOCAL | Developer `.env` / local secret |
| DEV | Azure Key Vault / deployment secret |
| QA | Azure Key Vault / deployment secret |
| UAT | Azure Key Vault / deployment secret |
| PROD | Azure Key Vault / controlled bootstrap secret |

The plaintext value must exist only long enough for Identity's approved password-hashing implementation to generate the stored credential.

Only the resulting approved password hash is persisted.

* * *

# 21\. Bootstrap MFA

The bootstrap process must not seed:

```
mfa_challenges
```

The initial Super Admin may be created with:

```
mfa_enabled = true
```

Actual MFA challenges must still be generated through the normal Identity authentication workflow.

Therefore:

```
Bootstrap account exists
        ↓
Super Admin logs in
        ↓
Password verified
        ↓
LOGIN MFA challenge generated normally
        ↓
OTP verified
        ↓
Session created
```

Bootstrap does not mean bypassing MFA during subsequent authentication.

* * *

# 22\. Environment Policy

Recommended baseline:

| Data Category | LOCAL | DEV | QA | UAT | PROD |
| --- | --- | --- | --- | --- | --- |
| System Roles | Yes | Yes | Yes | Yes | Yes |
| System Permissions | Yes | Yes | Yes | Yes | Yes |
| Role Permissions | Yes | Yes | Yes | Yes | Yes |
| Role Assignment Rules | Yes | Yes | Yes | Yes | Yes |
| Notification Types | Yes | Yes | Yes | Yes | Yes |
| Notification Type Channels | Yes | Yes | Yes | Yes | Yes |
| Notification Templates | Yes | Yes | Yes | Yes | Yes |
| Initial Super Admin | Yes | Yes | Yes | Yes | Yes |
| Development/Test Data | Optional | Optional | No\* | No | **Never** |

`*` QA test data should preferably be controlled by test automation/fixtures rather than the platform's production-grade system seeder.

* * *

# 23\. Seed Execution Order

Seed execution must respect entity dependencies.

Recommended sequence:

```
01. Authorization Roles
        ↓
02. Authorization Permissions
        ↓
03. Authorization Role-Permission Mappings
        ↓
04. Authorization Role Assignment Rules
        ↓
05. Notification Types
        ↓
06. Notification Type Channels
        ↓
07. Notification Templates
        ↓
08. Bootstrap Super Admin User
        ↓
09. Bootstrap Super Admin Credential
        ↓
10. Bootstrap SUPER_ADMIN Role Assignment
        ↓
11. Bootstrap PLATFORM Scope
```

This ensures the complete system security model exists before the initial administrator becomes usable.

* * *

# 24\. Idempotency

Every system/bootstrap seeder must be idempotent.

Running:

```
pnpm seed
```

multiple times must not create duplicates.

For example:

```
First execution
    → SUPER_ADMIN created

Second execution
    → SUPER_ADMIN already exists
    → validate/reconcile according to seed policy
    → do not create duplicate

Third execution
    → same result
```

The existing Authorization model already requires system role-permission seed logic to be idempotent. 3.6.2.3. Role Permissions Data …

* * *

# 25\. Logical Keys

Seed records should be located using stable logical identifiers rather than generated database IDs.

Examples:

| Entity | Recommended Seed Key |
| --- | --- |
| `roles` | `role_code` |
| `permissions` | `permission_code` |
| `role_permissions` | `role_id + permission_id` |
| `role_assignment_rules` | `assigner_role_id + target_role_id + scope_rule` |
| `notification_types` | Notification type code |
| `notification_type_channels` | `notification_type_id + channel` |
| `notification_templates` | Appropriate type/channel/locale/version logical identity |
| Bootstrap `users` | `normalized_email` |
| `user_role_assignments` | Bootstrap user + `SUPER_ADMIN` according to assignment uniqueness |
| `user_role_assignment_scopes` | Bootstrap assignment + `PLATFORM` scope |

Generated UUID values must not be treated as the only mechanism for detecting existing seeded records.

* * *

# 26\. Seeder Update Behavior

Idempotency does **not** mean blindly overwriting existing database records.

Seed records should be classified according to ownership.

```
Platform-owned immutable identity
    → ensure it exists

Platform-owned configuration
    → controlled reconciliation may update approved fields

Runtime/admin-managed data
    → seeder must not overwrite

Historical/security data
    → seeder must never modify
```

For example, a deployment may safely introduce:

```
New permission
New system role
New notification type
New template version
```

but must not automatically reactivate something that an authorized administrative/security workflow intentionally revoked unless that behavior has explicitly been defined as platform-controlled.

This distinction prevents deployments from unexpectedly undoing legitimate operational decisions.

* * *

# 27\. Transaction Boundaries

Each logically related seed operation should execute transactionally where supported.

Example:

```
Create SUPER_ADMIN assignment
        +
Create PLATFORM scope
```

should not leave the environment in a partially bootstrapped state.

Likewise:

```
Role
+
Required role mappings
```

should fail visibly if required dependencies cannot be established.

Cross-module/database operations that cannot share a physical transaction must use controlled restartable/idempotent bootstrap steps.

* * *

# 28\. Failure Handling

Required System Seed Data is deployment-critical.

If mandatory seed execution fails:

```
Log failure
        ↓
Preserve correlation/context
        ↓
Rollback current transaction where applicable
        ↓
Return non-zero process exit code
        ↓
Deployment/bootstrap fails
```

Do not:

```
catch error
log warning
continue application startup
```

when required security/reference data is missing.

A partially seeded Authorization model could otherwise create unpredictable or unsafe authorization behavior.

* * *

# 29\. Concurrency

The seeder must remain safe if deployment infrastructure accidentally starts multiple instances concurrently.

Database uniqueness constraints remain the final protection against duplicate records.

Application logic should:

```
Lookup by stable logical key
        ↓
Create/update according to seed policy
        ↓
Handle unique-key race safely
```

Do not rely exclusively on:

```
SELECT
↓
not found
↓
INSERT
```

without database uniqueness protection.

* * *

# 30\. Recommended Source Structure

For our modular monolith, seed ownership should remain with the relevant module while orchestration remains centralized.

Recommended conceptual structure:

```
src/
├── database/
│   └── seeds/
│       ├── seed.runner.ts
│       ├── seed.registry.ts
│       │
│       ├── system/
│       │   ├── authorization.seed.ts
│       │   └── notification.seed.ts
│       │
│       ├── bootstrap/
│       │   └── super-admin.seed.ts
│       │
│       └── development/
│           └── development.seed.ts
```

Alternatively, actual seed definitions may live within each module:

```
modules/
├── authorization/
│   └── seeds/
│
├── notification/
│   └── seeds/
│
└── identity/
    └── bootstrap/
```

with:

```
database/seeds/seed.runner.ts
```

acting only as the orchestrator.

For our modular-monolith direction, **module-owned seed definitions + centralized orchestration** is the cleaner long-term model.

* * *

# 31\. Seeder vs Database Migration

Database migration and Data Seeder have different responsibilities.

```
Migration
    → database structure

Seeder
    → required application data
```

Migration examples:

```sql
CREATE TABLE roles
CREATE INDEX ...
ADD CONSTRAINT ...
ALTER TABLE ...
```

Seeder examples:

```
Create SUPER_ADMIN role

Create USER.INVITE permission

Map SUPER_ADMIN → USER.INVITE

Create LOGIN_OTP notification type

Create LOGIN_OTP email template
```

Schema migration should execute before application data seeding.

Recommended deployment sequence:

```
Application Build
        ↓
Database Migration
        ↓
System Data Seeder
        ↓
Environment Bootstrap
        ↓
Application Startup / Deployment Validation
```

* * *

# 32\. Seeder vs Runtime Application Logic

The Seeder must not become an alternative business API.

For example, after initial bootstrap:

```
Create user
    → User Management / Identity workflow

Assign role
    → Authorization workflow

Create notification
    → Notification workflow

Generate audit event
    → Audit pipeline
```

Do not use the Seeder to bypass application authorization or lifecycle rules for normal operations.

* * *

# 33\. Audit Requirements

Seeder execution itself should be operationally observable through:

```
Deployment logs
Structured application logs
Metrics where appropriate
Correlation/run identifier
```

Once the Audit capability is available, significant bootstrap/security actions may generate controlled Audit events, for example:

```
SYSTEM_BOOTSTRAP_STARTED

SUPER_ADMIN_BOOTSTRAPPED

SYSTEM_ROLE_SEED_COMPLETED

SYSTEM_PERMISSION_SEED_COMPLETED

SYSTEM_BOOTSTRAP_COMPLETED

SYSTEM_BOOTSTRAP_FAILED
```

These event names are conceptual only and must not be added to `AUDIT_EVENT_TYPE` until explicitly approved.

The Seeder must **never manufacture historical business Audit events**.

* * *

# 34\. Security Requirements

The Data Seeder must never log or persist plaintext:

```
Passwords
OTP values
Access tokens
Refresh tokens
Invitation tokens
Password-reset tokens
Signing keys
Encryption keys
HMAC keys
Provider credentials
```

Bootstrap secrets must come from approved secret-management mechanisms.

Production bootstrap execution should be tightly controlled through deployment identity/CI-CD authorization rather than exposed through a public application API.

There should be **no endpoint such as**:

```
POST /api/v1/seed

POST /api/v1/bootstrap-super-admin
```

available as a normal runtime administrative API.

* * *

# 35\. Final Seed Responsibility Matrix

| Module | System Seed | Bootstrap Seed | Runtime Only |
| --- | --- | --- | --- |
| **Identity** | None | `users`, `user_credentials` for initial Super Admin | Remaining Identity entities |
| **Authorization** | `roles`, `permissions`, `role_permissions`, `role_assignment_rules` | `user_role_assignments`, `user_role_assignment_scopes` for initial Super Admin | Normal user assignments/scopes |
| **Notification** | `notification_types`, `notification_type_channels`, `notification_templates` | None | Remaining Notification entities |
| **Audit** | None | None | `audit_events` |

* * *

# 36\. Recommended Implementation Rule

The platform should adopt the following rule:

> **Seed only platform-owned data required to establish or operate the application. Generate business, security-lifecycle, historical and user-owned data exclusively through their normal application workflows.**

## Department seeds and role-code migration

New seeders 3.7.9. Department Data Seeder [[3.7.9. Department Data Seeder]] and 3.7.10. Department Role Mapping Data Seeder [[3.7.10. Department Role Mapping Data Seeder]]. Run the reviewed in-place role/schema migration before rerunning the role seeder; then roles/permissions → Departments → mappings → compatible bootstrap. Initial counts: 11 system roles, 7 Departments, 10 Department-role mappings and unchanged 19 delegation tuples. Existing security/notification seeders remain owned by their modules.

- Rename the existing system role in place: SALES\_REPRESENTATIVE → SALES\_EXECUTIVE and display name Sales Executive, preserving role\_id, assignments, scope references, mapping/rule IDs, lifecycle, provenance and permission\_version. Migrate User Management position values and SQL CHECK constraints in the same reviewed rollout.

- Preflight refuses duplicate legacy/new roles, ambiguous existing codes, unsupported profile departments or non-Sales records with no approved backfill. Do not insert a second role and move assignments or let seeders recreate the legacy role.

- Update source enums, validators, DTO/Swagger examples, seed catalogue references, tests, comments, repository Markdown, FE role-code references and current Confluence guidance. Historical immutable Audit documents and historical event snapshots retain event-time values.

- Create departments and mappings with stable UUIDs. Backfill internal Sales profiles to SALES.department\_id. Root PLATFORM\_ADMIN remains NULL. Existing unrelated optional employee fields remain unchanged. Unknown non-Sales employment requires explicit mapping, not a default guessed from roles.

- Add department\_id to user\_business\_profiles, validate FK/backfill and constraints, switch owning ports/queries, then retire department\_code. Identity users retain nullable phone storage for historical/bootstrap compatibility; required phone is a new invitation-workflow validation rule, not a blanket NOT NULL migration.

- Use a coordinated deployment/maintenance window or an explicitly tested expand/contract release: do not allow mixed legacy/new role writers. Invalidate affected role/metadata caches before serving the new contract. No normal user mutation API changes a system role code.

- Only after migrations and the role rename: seed permissions/roles, departments, role mappings, bootstrap. Ordinary seed reruns insert missing records but preserve operational statuses and administrator-managed department names/defaults/mappings. Fixed Sales relationships are verified; conflicts stop safely.
