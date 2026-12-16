---
pageId: "102793217"
title: "3.7.8. Super Admin Bootstrap Data Seeder"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-17T18:54:14.389Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/102793217/3.7.8.+Super+Admin+Bootstrap+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.8. Super Admin Bootstrap Data Seeder

|  |
| --- |

## User Management root-profile bootstrap extension

Bootstrap now additionally establishes one user\_business\_profiles record for the actual designated administrator: position\_code=PLATFORM\_ADMIN, department\_id=NULL and employee\_code=NULL; no independent profile joining-date column. Root has no reporting-line record. Extend the logical bootstrap to5 operational records through the User Management transaction-aware port; no foreign repository ownership shortcut.

- Run only after User Management schema migration and reference Authorization seeds.

- New bootstrap: Identity account/credential, permanent SUPER\_ADMIN assignment/PLATFORM scope and compatible root profile commit atomically.

- Existing designated bootstrap rerun: create missing compatible profile idempotently without resetting password, rereading absent bootstrap secret, creating session or changing managed hierarchy.

- Conflicting existing profile or missing trusted designated-admin evidence fails closed for manual reconciliation; never choose an arbitrary account.

- This is controlled bootstrap/backfill, not public permission to appoint additional Super Admins. Required initial password change and normal MFA remain unchanged.

Root business-profile schema [[3.6.3.1. User Business Profiles]]

## 1\. Purpose

The **Super Admin Bootstrap Data Seeder** establishes the first trusted administrative identity in InsightBox.

Unlike ordinary system seeders, which populate reference data such as roles and permissions, this bootstrap creates operational records across four Identity and Authorization entities.

The bootstrap must run only after the required Authorization system data has been seeded.

**Primary objective:** Ensure every InsightBox environment has exactly one designated initial Super Admin bootstrap identity, with valid credentials, an active `SUPER_ADMIN` role assignment, and `PLATFORM` scope.

This does not mean the platform can never have additional Super Admin users. Additional appointments require a separately designed privileged administrative process.

* * *

## 2\. Bootstrap Entities

| Sequence | Entity | Purpose | Bootstrap Record |
| --- | --- | --- | --- |
| 1 | `users` | Initial administrator identity | One user |
| 2 | `user_credentials` | Password-based authentication | One credential record |
| 3 | `user_role_assignments` | Super Admin authorization | One role assignment |
| 4 | `user_role_assignment_scopes` | Platform-wide authorization scope | One PLATFORM scope |

All four records belong to a **single logical bootstrap operation**.

No records should be seeded into:

- `user_sessions`

- `refresh_tokens`

- `mfa_challenges`

- `login_attempts`

Those records are created through normal authentication workflows.

* * *

## 3\. Bootstrap Prerequisites

Before executing this bootstrap, the following system seeders must have completed successfully.

| Dependency | Required State |
| --- | --- |
| Role Data Seeder | `SUPER_ADMIN` exists, `ACTIVE`, `is_protected = true` |
| Permission Data Seeder | Required permissions exist and are ACTIVE |
| Role Permission Data Seeder | Super Admin mappings established |
| Role Assignment Rule Data Seeder | Completed; no ordinary rule may assign protected roles |
| Identity password hashing | Available and configured |
| Secret provider | Available |
| Azure SQL | Available, migrations completed |

The bootstrap must **not** depend on a normal `role_assignment_rules` entry authorizing appointment of `SUPER_ADMIN`.

Bootstrap is a trusted system operation, not user-driven delegation.

* * *

## 4\. Bootstrap Configuration

Bootstrap credentials must be provided through secure environment-specific configuration.

| Variable | Classification | Local | Dev | QA | UAT | Prod |
| --- | --- | --- | --- | --- | --- | --- |
| `BOOTSTRAP_SUPER_ADMIN_EMAIL` | Non-secret | Required | Required | Required | Required | Required |
| `BOOTSTRAP_SUPER_ADMIN_FIRST_NAME` | Non-secret | Required | Required | Required | Required | Required |
| `BOOTSTRAP_SUPER_ADMIN_LAST_NAME` | Non-secret | Required | Required | Required | Required | Required |
| `BOOTSTRAP_SUPER_ADMIN_INITIAL_PASSWORD` | Secret | Local `.env` | Key Vault | Key Vault | Key Vault | Key Vault |

### Example Non-Production Configuration

```dotenv
BOOTSTRAP_SUPER_ADMIN_EMAIL=superadmin@insightbox.example
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME=Platform
BOOTSTRAP_SUPER_ADMIN_LAST_NAME=Administrator
```

The example email is illustrative and must be replaced with a controlled, deliverable administrative mailbox before actual use.

The initial password must never be included in:

- Source code

- Seed files

- Logs

- CI/CD output

- Confluence documentation

### Secret Handling

The initial password should be supplied only when initial credential creation is necessary.

Do not require or reread the bootstrap password during ordinary reruns after the credential exists.

* * *

## 5\. Final Bootstrap Seed Data

### 5.1. `users`

| Property | Bootstrap Value | Notes |
| --- | --- | --- |
| `user_id` | Database-generated UUID | Never hard-code |
| Email | `BOOTSTRAP_SUPER_ADMIN_EMAIL` | Normalized and uniquely resolved |
| First name | `BOOTSTRAP_SUPER_ADMIN_FIRST_NAME` | Configuration-derived |
| Last name | `BOOTSTRAP_SUPER_ADMIN_LAST_NAME` | Configuration-derived |
| Status | `ACTIVE` | Bootstrap-only trusted activation |
| MFA enabled | `true` | MFA still required at login |
| Created at | Database UTC timestamp | Database-managed |
| Created by | `NULL` / SYSTEM | No initiating human |
| Updated at | Database UTC timestamp | Database-managed |

Use the exact column names and additional mandatory fields from the finalized `users` entity schema.

Bootstrap must not assign tenant, region, branch, or role information directly to the `users` record.

### 5.2. `user_credentials`

| Property | Bootstrap Value | Notes |
| --- | --- | --- |
| Credential ID | Database-generated UUID |  |
| User ID | Newly created or resolved Super Admin user | FK |
| Password hash | Argon2id encoded hash | Generated using Identity's password hasher |
| Password state | Valid initial credential | According to Identity schema |
| Credential version | Initial version | According to Identity schema |
| Created at | Database UTC timestamp |  |
| Updated at | Database UTC timestamp |  |

The initial password must satisfy our normal password policy.

No plaintext password or separately stored salt is required when using an encoded Argon2id hash that already contains the salt and parameters.

The bootstrap should not pre-populate `user_password_history` with arbitrary historical passwords.

### 5.3. `user_role_assignments`

| Property | Bootstrap Value | Notes |
| --- | --- | --- |
| Assignment ID | Database-generated UUID |  |
| User ID | Bootstrap Super Admin user ID | FK |
| Role ID | Resolve `SUPER_ADMIN` from `roles` | Never hard-code UUID |
| Status | `ACTIVE` |  |
| Assignment source | `SYSTEM_BOOTSTRAP` | Must be supported by the assignment-source contract |
| Valid from | Bootstrap UTC timestamp |  |
| Valid until | `NULL` | Permanent assignment |
| Assigned by | `NULL` / SYSTEM | Trusted bootstrap |
| Created at | Database UTC timestamp |  |

The initial assignment is not created through the normal `AUTHORIZATION.ASSIGNMENT.CREATE` user permission flow.

It must, however, remain subject to subsequent protected-role and anti-lockout controls.

### 5.4. `user_role_assignment_scopes`

| Property | Bootstrap Value | Notes |
| --- | --- | --- |
| Assignment scope ID | Database-generated UUID |  |
| Role assignment ID | Bootstrap Super Admin assignment | FK |
| Scope type | `PLATFORM` |  |
| Scope reference | `NULL` | No tenant/region/branch identifier |
| Created at | Database UTC timestamp |  |

### Bootstrap Authorization Structure

```text
Bootstrap Super Admin User
          |
          v
user_role_assignments
          |
          |-- Role: SUPER_ADMIN
          |-- Status: ACTIVE
          |-- Source: SYSTEM_BOOTSTRAP
          |
          v
user_role_assignment_scopes
          |
          |-- Scope Type: PLATFORM
          |-- Scope Reference: NULL
```

* * *

## 6\. TypeScript Seed Definition

The bootstrap should use environment configuration and stable business identifiers, rather than embedding operational user data in a static seed array.

```typescript
export interface SuperAdminBootstrapConfig {
  email: string;
  firstName: string;
  lastName: string;
}

export const SUPER_ADMIN_BOOTSTRAP_DEFINITION = {
  roleCode: 'SUPER_ADMIN',
  roleAssignmentStatus: 'ACTIVE',
  assignmentSource: 'SYSTEM_BOOTSTRAP',
  scopeType: 'PLATFORM',
  userStatus: 'ACTIVE',
  mfaEnabled: true,
} as const;
```

Configuration is read from the validated shared configuration service.

The initial password is retrieved separately through the secret provider, only when required.

The bootstrap must reuse Identity's existing password validation and hashing services.

* * *

## 7\. Idempotency Keys

| Entity | Logical Bootstrap Identity |
| --- | --- |
| `users` | Normalized bootstrap email |
| `user_credentials` | Bootstrap user ID |
| `user_role_assignments` | Bootstrap user ID + `SUPER_ADMIN` role + bootstrap source |
| `user_role_assignment_scopes` | Assignment ID + `PLATFORM` scope |

These are bootstrap lookup identities, not a proposal to replace the finalized entity uniqueness constraints.

The bootstrap must never generate a new Super Admin account merely because an existing account has changed status.

* * *

## 8\. What the Bootstrap Should Reconcile

| Property | First Run | Subsequent Runs |
| --- | --- | --- |
| Super Admin user missing | Create | Create only when no conflicting prior bootstrap identity exists |
| Existing matching user | Validate identity | Preserve |
| User status | Set ACTIVE on creation | Do not silently reactivate |
| Name | Set from config | Preserve existing profile |
| Email | Set from config | Do not silently rename |
| Credential missing | Create securely | Treat unexpected absence on an existing bootstrap user as an integrity failure |
| Password hash | Generate | Never overwrite |
| Super Admin assignment missing | Create during initial bootstrap | Fail if previously revoked or unexpectedly missing |
| Assignment status | ACTIVE | Preserve; fail if invalid |
| PLATFORM scope missing | Create during initial bootstrap | Fail if unexpectedly removed |
| Role permissions | Managed by Role Permission Seeder | Do not reconcile here |

**Important:** An ordinary deployment rerun must not undo deliberate security changes to an existing account.

For example, if the bootstrap Super Admin was suspended, a new deployment must not silently change that account back to `ACTIVE`.

Similarly, if its protected assignment was unexpectedly revoked or removed, that should be treated as a security incident requiring investigation or a controlled recovery process.

* * *

## 9\. Recommended Bootstrap Policy

The bootstrap should follow an **insert-once, validate-on-rerun** policy.

| Scenario | Behavior |
| --- | --- |
| Clean database, no bootstrap user | Create all four records |
| All four records already valid | No changes |
| Bootstrap email belongs to unrelated user | Fail |
| Existing bootstrap account is inactive or locked | Fail with safe diagnostic |
| Existing credential missing unexpectedly | Fail |
| Existing role assignment revoked | Fail |
| Existing PLATFORM scope missing | Fail |
| Required `SUPER_ADMIN` role missing | Fail |
| Required protected role metadata incorrect | Fail |
| Password secret unavailable during first bootstrap | Fail |
| Password secret unavailable after successful bootstrap | Continue without credential mutation |

For stronger long-term identification, a dedicated, immutable bootstrap identity reference can be recorded in trusted deployment state.

This avoids relying solely on a mutable email address for identifying the originally bootstrapped account.

* * *

## 10\. Example Bootstrap Logic

The following is architectural pseudocode.

Repository method names and transaction handling must be adapted to the finalized Identity and Authorization entities.

```typescript
async function bootstrapSuperAdmin(): Promise<void> {
  const config = loadSuperAdminBootstrapConfig();

  const role = await roleRepository.findByCode('SUPER_ADMIN');

  if (
    !role ||
    role.status !== 'ACTIVE' ||
    !role.isProtected
  ) {
    throw new Error('SUPER_ADMIN role prerequisite failed');
  }

  await validateSuperAdminPermissionBaseline(role.roleId);

  const existingUser = await userRepository.findByEmail(
    normalizeEmail(config.email),
  );

  if (existingUser) {
    await validateExistingBootstrapIdentity(existingUser, role);
    return;
  }

  const initialPassword = await secretProvider.getRequired(
    'BOOTSTRAP_SUPER_ADMIN_INITIAL_PASSWORD',
  );

  await passwordPolicy.validate(initialPassword);

  const passwordHash = await passwordHasher.hash(initialPassword);

  await database.transaction(async (tx) => {
    const user = await tx.users.create({
      email: normalizeEmail(config.email),
      firstName: config.firstName,
      lastName: config.lastName,
      status: 'ACTIVE',
      mfaEnabled: true,
    });

    await tx.userCredentials.create({
      userId: user.userId,
      passwordHash,
    });

    const assignment = await tx.userRoleAssignments.create({
      userId: user.userId,
      roleId: role.roleId,
      status: 'ACTIVE',
      assignmentSource: 'SYSTEM_BOOTSTRAP',
      validFrom: new Date(),
      validUntil: null,
    });

    await tx.userRoleAssignmentScopes.create({
      assignmentId: assignment.assignmentId,
      scopeType: 'PLATFORM',
      scopeId: null,
    });
  });
}
```

### Implementation Safeguards

The example assumes all four entities are in a transactionally accessible Azure SQL database.

If they are stored across schemas, the bootstrap runner must use a transaction that spans those schemas.

A concurrent bootstrap must not create duplicate accounts or assignments.

Database uniqueness constraints must enforce the relevant invariants, and the runner must handle duplicate-key races by reloading and validating the committed state.

The bootstrap should also use a controlled deployment execution path, rather than being invoked concurrently by every application instance at startup.

* * *

## 11\. Password and MFA Security

The initial Super Admin account must use the same authentication controls as other users.

- No hard-coded default password.

- No plaintext credential persistence.

- No MFA bypass.

- No pre-generated MFA challenge.

- No pre-created session or refresh token.

- No authentication token issued during bootstrap.

- No automatic password reset on deployment.

Although the bootstrap user is created with `ACTIVE` status, their first login must still follow:

```text
Email + Password
       |
       v
Identity credential validation
       |
       v
LOGIN MFA challenge
       |
       v
Email OTP verification
       |
       v
Session creation
       |
       v
Access + Refresh tokens
       |
       v
Authorization resolves SUPER_ADMIN
       |
       v
PLATFORM-scoped access
```

Because this is a highly privileged account, we also recommend requiring a controlled initial password change at first login if the existing Identity credential model supports that policy.

We should not invent an unsupported database flag solely for this seeder.

* * *

## 12\. Audit Requirements

The bootstrap is a privileged administrative operation and must produce a security audit event.

### Recommended Audit Event

`SUPER_ADMIN_BOOTSTRAPPED`

| Audit Field | Value |
| --- | --- |
| Event category | AUTHORIZATION |
| Event type | `SUPER_ADMIN_BOOTSTRAPPED` |
| Actor | SYSTEM |
| Target user ID | Bootstrap Super Admin ID |
| Role | `SUPER_ADMIN` |
| Scope | `PLATFORM` |
| Result | SUCCESS / FAILURE |
| Environment | Local / Dev / QA / UAT / Prod |
| Correlation ID | Bootstrap execution correlation |
| Timestamp | UTC |

Audit records belong to the shared Audit module's Cosmos-based audit store, not to the Identity SQL entities.

Do not record:

- Initial password

- Password hash

- Secret values

- OTP

- Access tokens

- Refresh tokens

A no-op rerun may be recorded as an operational seed result rather than generating another `SUPER_ADMIN_BOOTSTRAPPED` event.

If the Audit module is temporarily unavailable during initial provisioning, the bootstrap must have a defined, secure way to preserve the audit obligation.

It should not silently discard the event.

* * *

## 13\. Seeder Validation After Execution

| Validation | Expected Result |
| --- | --- |
| Bootstrap user exists | Exactly one matching initial bootstrap identity |
| User status | ACTIVE on initial creation |
| Credential exists | Exactly one current credential |
| Password hash | Valid encoded hash |
| Plaintext password stored | No |
| Role exists | `SUPER_ADMIN` |
| Role protected | Yes |
| Assignment exists | ACTIVE |
| Assignment source | `SYSTEM_BOOTSTRAP` |
| Assignment validity | Currently valid, no expiration |
| Scope exists | PLATFORM |
| Tenant/region/branch scope | Not required |
| MFA enabled | Yes |
| MFA challenges seeded | Zero |
| Sessions seeded | Zero |
| Refresh tokens seeded | Zero |
| Bootstrap rerun | No duplicate records |
| Bootstrap rerun | Existing password hash unchanged |

The runner must verify the completed state after transaction commit.

* * *

## 14\. Suggested Seeder Log Output

### Successful Initial Bootstrap

```text
[BOOTSTRAP] Super Admin bootstrap started
[BOOTSTRAP] SUPER_ADMIN role validated
[BOOTSTRAP] Permission baseline validated
[BOOTSTRAP] Initial administrator created
[BOOTSTRAP] Credential initialized securely
[BOOTSTRAP] SUPER_ADMIN assignment created
[BOOTSTRAP] PLATFORM scope created
[BOOTSTRAP] Super Admin bootstrap completed
```

### Idempotent Rerun

```text
[BOOTSTRAP] Super Admin bootstrap started
[BOOTSTRAP] Existing bootstrap identity found
[BOOTSTRAP] Credential validated
[BOOTSTRAP] Role assignment validated
[BOOTSTRAP] PLATFORM scope validated
[BOOTSTRAP] No changes required
```

### Security / Integrity Failure

```text
[BOOTSTRAP] Super Admin bootstrap started
[BOOTSTRAP] Existing bootstrap identity failed validation
[BOOTSTRAP] Bootstrap aborted
```

Logs must not contain the initial password, password hash, or secret-provider response.

* * *

## 15\. Developer Guidelines

1. Run migrations and system reference-data seeders before Super Admin bootstrap.

2. Bootstrap is a deployment operation, not an HTTP API.

3. Never create an endpoint such as `/bootstrap-super-admin`.

4. Never rely on ordinary role delegation rules to create the initial Super Admin.

5. Use the existing Identity password hashing and policy implementation.

6. Keep all bootstrap credentials outside source control.

7. Resolve the `SUPER_ADMIN` role by its stable code.

8. Use `PLATFORM` scope; do not fabricate tenant scope.

9. Make initial creation transactional and concurrency-safe.

10. Preserve existing credentials, status, and security state on rerun.

11. Do not create login sessions, MFA challenges, or refresh tokens during seeding.

12. Fail deployment on an inconsistent or partially corrupted bootstrap state.

13. Require a separate, audited recovery process for bootstrap credential or authorization failures.

14. Do not automatically grant ordinary users the protected `SUPER_ADMIN` role.

* * *

## 16\. Entity Summary

| Attribute | Decision |
| --- | --- |
| Seeder name | Super Admin Bootstrap Data Seeder |
| Documentation page | `3.7.8` |
| Seeder category | Bootstrap Data |
| Owning modules | Identity + Authorization |
| Orchestration | Central bootstrap runner |
| Entities affected | 4 |
| Initial bootstrap users | 1 per environment |
| Role | `SUPER_ADMIN` |
| Scope | `PLATFORM` |
| Password storage | Argon2id encoded hash |
| MFA | Required at normal login |
| Idempotency | Insert once, validate on rerun |
| Existing password reconciliation | Never |
| Existing account reactivation | Never automatic |
| Audit | Mandatory |
| Environment applicability | Local, Dev, QA, UAT, Prod |
| Execution order | After Authorization system seeders |
| HTTP exposure | None |

* * *

## 17\. Implementation Decisions to Verify

Before implementing this seeder, verify the following against our finalized SQL entity definitions.

### 17.1. Assignment Source

Confirm whether:

`SYSTEM_BOOTSTRAP`

is already an allowed value for the assignment-source field in `user_role_assignments`.

If not, update the corresponding code constant and SQL constraint through an approved migration.

### 17.2. PLATFORM Scope Representation

Confirm how `PLATFORM` scope is represented in `user_role_assignment_scopes`.

The expected logical representation is:

```text
scope_type = PLATFORM
scope_reference = NULL
```

The implementation must follow the actual schema and its constraints.

### 17.3. Credential Initialization

Confirm whether the current `user_credentials` entity includes any mandatory credential lifecycle fields that must be initialized during bootstrap.

Do not introduce additional fields without updating the approved entity documentation and SQL migration.

### 17.4. Bootstrap Identity Tracking

Confirm how the deployment identifies the originally bootstrapped Super Admin across reruns.

The implementation must avoid creating a second bootstrap administrator merely because the configured email address changes.

* * *

## 18\. Final Recommendation

Implement `3.7.8. Super Admin Bootstrap Data Seeder` as one coordinated, transactional, idempotent bootstrap workflow.

The workflow creates:

1. Initial Super Admin user

2. Initial credential

3. SUPER\_ADMIN role assignment

4. PLATFORM assignment scope

The initial execution creates the trusted administrative identity.

Subsequent executions validate the existing state without resetting passwords, reactivating suspended accounts, or restoring revoked assignments.

## Department bootstrap compatibility

The existing actual administrator root profile remains position\_code=PLATFORM\_ADMIN, department\_id=NULL, no parent reporting line. Bootstrap does not generate a phone number or require the invitation-only phone inputs. New department seeds precede bootstrap validation. Never reset credentials, lifecycle or user-managed profile fields during reruns.

## Employee-code sequence and bootstrap exemption

Approved 2026-10-17

See 3.6.3.1 User Business Profiles [[3.6.3.1. User Business Profiles]] and 3.5.3.0 approved decisions [[3.5.3.0. Create User and Department Contract Decisions]]. Documentation publication does not verify migration or seed execution.

## Platform joining timestamp

A genuinely new successful bootstrap sets Identity activated\_at once to its first activation instant; that is the root's joinedAt source. Preserve it on reruns. Unknown retained legacy provenance stays null, not a fabricated now value. No User Management joining-date field is seeded. The owning repository prevents clearing/overwriting a non-null activated\_at and all owning service paths use it.
