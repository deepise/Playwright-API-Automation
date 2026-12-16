---
pageId: "102858762"
title: "3.7.8.1. Super Admin Bootstrap – Implementation, Environment Configuration & Deployment Guide"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-08T05:20:17.281Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/102858762/3.7.8.1.+Super+Admin+Bootstrap+Implementation+Environment+Configuration+Deployment+Guide"
parentId: "102793217"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap","3.7.8. Super Admin Bootstrap Data Seeder"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.8.1. Super Admin Bootstrap – Implementation, Environment Configuration & Deployment Guide

|  |
| --- |

# 1\. Purpose

This document defines the recommended implementation and deployment approach for bootstrapping the initial Super Admin user in InsightBox.

It covers:

1. Recommended Super Admin bootstrap architecture.

2. NestJS CLI-based bootstrap implementation.

3. Configuration and secret management.

4. Environment-specific provisioning.

5. CI/CD integration.

6. Password and MFA security.

7. Idempotency and duplicate prevention.

8. Database reset and recovery procedures.

9. Audit and validation.

10. Step-by-step execution instructions for Local, Dev, QA, UAT, and Production.

This document complements:

**3.7.8. Super Admin Bootstrap Data Seeder**

The entity definitions, database constraints, and bootstrap data contracts remain governed by that document and the approved Identity and Authorization entity specifications.

* * *

# 2\. Recommended Bootstrap Architecture

## 2.1. Architecture Decision

InsightBox will use a dedicated, deployment-controlled NestJS CLI command to bootstrap the initial Super Admin.

The bootstrap will:

- Execute independently of the HTTP application.

- Use the existing Identity password validation and hashing implementation.

- Use the existing Identity and Authorization repositories.

- Create the initial administrative records within one Azure SQL transaction.

- Retrieve the initial password from an approved secret source.

- Create an active SUPER\_ADMIN assignment with PLATFORM scope.

- Generate an appropriate security audit event.

- Never reset existing credentials during ordinary deployment.

- Never reactivate suspended administrators automatically.

- Never restore revoked protected-role assignments automatically.

The bootstrap must not be exposed through an HTTP endpoint.

## 2.2. Bootstrap Entities

The bootstrap creates records in four entities.

| Sequence | Entity | Purpose |
| --- | --- | --- |
| 1 | `users` | Initial Super Admin identity |
| 2 | `user_credentials` | Password credential |
| 3 | `user_role_assignments` | SUPER\_ADMIN role assignment |
| 4 | `user_role_assignment_scopes` | PLATFORM scope |

The following entities must not be populated by the bootstrap:

- `user_sessions`

- `refresh_tokens`

- `mfa_challenges`

- `login_attempts`

These are populated by normal authentication workflows.

## 2.3. Execution Flow

```text
                 GitHub Actions / Local CLI
                           |
                           v
                Database Migrations
                           |
                           v
                System Reference Seeders
                           |
                           v
                Super Admin Bootstrap CLI
                           |
                           v
                 Validate Prerequisites
                           |
                           v
                 Resolve Existing State
                           |
                +----------+----------+
                |                     |
                v                     v
        Fresh Environment      Already Initialized
                |                     |
                v                     v
        Retrieve Password      Validate Existing State
                |                     |
                v                     v
        Validate Password      No Database Mutation
                |
                v
        Hash Using Argon2id
                |
                v
        Azure SQL Transaction
                |
                +-- users
                +-- user_credentials
                +-- user_role_assignments
                +-- user_role_assignment_scopes
                |
                v
        Commit and Verify
                |
                v
        Record Security Audit Event
                |
                v
        Bootstrap Completed
```

A failed prerequisite, validation, or database operation must not leave partially created administrative records.

Audit delivery must also have a defined failure-handling mechanism so that a successful database transaction does not silently lose its required audit event.

* * *

# 3\. Recommended Commands

## 3.1. CLI Commands

Use three separate operations.

| Command | Purpose | Execution Frequency |
| --- | --- | --- |
| `pnpm seed:system` | Seed system reference data | Every deployment, as applicable |
| `pnpm bootstrap:super-admin` | Create initial Super Admin | Initial provisioning only |
| `pnpm bootstrap:super-admin:validate` | Validate existing Super Admin | Every deployment |

The bootstrap command must not automatically run when the NestJS HTTP server starts.

## 3.2. Suggested package.json Scripts

The following scripts are illustrative and must be aligned with the repository's existing TypeScript execution and build conventions.

```json
{
  "scripts": {
    "seed:system": "tsx src/database/seeds/seed.runner.ts",
    "bootstrap:super-admin": "tsx src/cli/bootstrap-super-admin.ts",
    "bootstrap:super-admin:validate": "tsx src/cli/validate-super-admin.ts"
  }
}
```

For production deployments, execute the compiled CLI from the deployed build artifact rather than depending on `tsx` as a production runtime dependency.

For example:

```bash
node dist/cli/bootstrap-super-admin.js
node dist/cli/validate-super-admin.js
```

The actual compiled paths must be verified against the repository's NestJS/TypeScript build output.

* * *

# 4\. Recommended Repository Structure

```text
src/
|
+-- cli/
|   |
|   +-- bootstrap-super-admin.ts
|   +-- validate-super-admin.ts
|
+-- database/
|   |
|   +-- seeds/
|       |
|       +-- seed.runner.ts
|       |
|       +-- bootstrap/
|           |
|           +-- super-admin.bootstrap.ts
|           +-- super-admin.bootstrap.validator.ts
|
+-- modules/
|   |
|   +-- identity/
|   |   |
|   |   +-- application/
|   |   +-- infrastructure/
|   |
|   +-- authorization/
|       |
|       +-- application/
|       +-- infrastructure/
|
+-- shared/
    |
    +-- config/
    +-- database/
    +-- security/
```

The bootstrap runner should orchestrate the existing Identity and Authorization capabilities.

It must not duplicate:

- Password policy logic.

- Password hashing.

- User email normalization.

- Role lookup.

- Assignment validation.

- Database transaction management.

- Audit event contracts.

* * *

# 5\. Bootstrap Configuration Strategy

## 5.1. Configuration Categories

Configuration must follow the existing InsightBox configuration classification.

| Category | Examples | Storage |
| --- | --- | --- |
| Code constants | SUPER\_ADMIN, PLATFORM, SYSTEM\_BOOTSTRAP | Source code |
| Non-secret runtime configuration | Bootstrap email, first name, last name | Environment configuration |
| Secret configuration | Initial password | Local `.env` / Azure Key Vault |

## 5.2. Configuration Variables

| Variable | Classification | Required During |
| --- | --- | --- |
| `BOOTSTRAP_SUPER_ADMIN_EMAIL` | Non-secret | Bootstrap and validation |
| `BOOTSTRAP_SUPER_ADMIN_FIRST_NAME` | Non-secret | Initial bootstrap |
| `BOOTSTRAP_SUPER_ADMIN_LAST_NAME` | Non-secret | Initial bootstrap |
| `BOOTSTRAP_SUPER_ADMIN_INITIAL_PASSWORD` | Secret | Initial credential creation only |

Do not require the initial password during routine validation.

## 5.3. Environment Matrix

| Configuration | Local | Dev | QA | UAT | Prod |
| --- | --- | --- | --- | --- | --- |
| Bootstrap identity | Developer-specific | Dev-specific | QA-specific | UAT-specific | Prod-specific |
| Bootstrap email | Local config | Dev config | QA config | UAT config | Prod config |
| Initial password | Local `.env` | Azure Key Vault | Azure Key Vault | Azure Key Vault | Azure Key Vault |
| SQL database | Local database | Dev SQL | QA SQL | UAT SQL | Prod SQL |
| Bootstrap execution | Manual CLI | Controlled pipeline | Controlled pipeline | Controlled pipeline | Approved manual pipeline |
| Validation | Manual/deployment | Every deployment | Every deployment | Every deployment | Every deployment |
| Initial bootstrap approval | Developer | Environment owner | Environment owner | Release/environment owner | Security/operations approval |
| Secret isolation | Local machine | Dev vault | QA vault | UAT vault | Prod vault |

Each environment must have its own credentials and database records.

Never reuse the Production Super Admin password in a lower environment.

## 5.4. Example Non-Secret Configuration

Local:

```dotenv
BOOTSTRAP_SUPER_ADMIN_EMAIL=local-admin@example.com
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME=Local
BOOTSTRAP_SUPER_ADMIN_LAST_NAME=Administrator
```

Dev:

```dotenv
BOOTSTRAP_SUPER_ADMIN_EMAIL=dev-admin@example.com
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME=Platform
BOOTSTRAP_SUPER_ADMIN_LAST_NAME=Administrator
```

QA:

```dotenv
BOOTSTRAP_SUPER_ADMIN_EMAIL=qa-admin@example.com
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME=Platform
BOOTSTRAP_SUPER_ADMIN_LAST_NAME=Administrator
```

UAT:

```dotenv
BOOTSTRAP_SUPER_ADMIN_EMAIL=uat-admin@example.com
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME=Platform
BOOTSTRAP_SUPER_ADMIN_LAST_NAME=Administrator
```

Production:

```dotenv
BOOTSTRAP_SUPER_ADMIN_EMAIL=prod-admin@example.com
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME=Platform
BOOTSTRAP_SUPER_ADMIN_LAST_NAME=Administrator
```

These are illustrative email addresses only.

Use real, controlled, deliverable mailboxes for actual provisioning.

* * *

# 6\. Password and Secret Management

## 6.1. Initial Password Requirements

The initial password must:

- Be generated using a cryptographically secure random generator.

- Satisfy the Identity password policy.

- Be unique to its environment.

- Never be committed to Git.

- Never appear in CI/CD logs.

- Never be recorded in audit payloads.

- Never be stored in plaintext in SQL.

- Never be reused across environments.

The existing Identity Argon2id implementation must generate the stored password hash.

## 6.2. Local Secret Storage

For Local, use a gitignored `.env.local` or the repository's established local environment configuration file.

Example:

```dotenv
BOOTSTRAP_SUPER_ADMIN_INITIAL_PASSWORD=<generated-local-secret>
```

The placeholder must be replaced locally.

The file must be excluded from source control.

## 6.3. Cloud Secret Storage

For Dev, QA, UAT, and Production, use Azure Key Vault.

Recommended environment-specific vaults:

```text
InsightBox Dev
    |
    +-- Dev Key Vault
            |
            +-- Initial Super Admin Password

InsightBox QA
    |
    +-- QA Key Vault
            |
            +-- Initial Super Admin Password

InsightBox UAT
    |
    +-- UAT Key Vault
            |
            +-- Initial Super Admin Password

InsightBox Production
    |
    +-- Production Key Vault
            |
            +-- Initial Super Admin Password
```

These are logical examples, not prescribed Azure resource names.

Access must be restricted to the environment's authorized provisioning identity.

Prefer Azure managed identity or GitHub Actions OIDC federation over long-lived Azure client secrets.

## 6.4. Initial Password Handover

After successful bootstrap:

1. Verify that the Super Admin account exists.

2. Verify the password hash is stored.

3. Verify SUPER\_ADMIN assignment.

4. Verify PLATFORM scope.

5. Verify MFA is configured.

6. Transfer the initial credential to the designated administrator through an approved secure channel.

7. Require a password change on first use if supported by the Identity credential lifecycle.

8. Remove the temporary initial-password secret after successful handover and verification.

The initial password is only a provisioning credential.

It must not be treated as the permanent source of truth.

* * *

# 7\. Idempotency and Duplicate Prevention

## 7.1. Bootstrap Policy

The bootstrap follows:

**Insert once, validate on rerun.**

| Scenario | Expected Behavior |
| --- | --- |
| Fresh database | Create initial administrator |
| Existing valid bootstrap administrator | No changes |
| Existing account suspended | Fail validation |
| Existing credential changed | Preserve credential |
| Existing credential missing | Fail validation |
| Existing assignment revoked | Fail validation |
| Existing PLATFORM scope removed | Fail validation |
| Bootstrap email changed unexpectedly | Fail; do not create another administrator |
| Initial password changed in Key Vault | Do not update existing credential |
| Concurrent bootstrap execution | Prevent duplicate records |
| Required role missing | Fail |

## 7.2. Bootstrap Identity Tracking

Email alone should not be the permanent identifier of the initial Super Admin.

After initial provisioning, preserve the generated `user_id` in durable, environment-specific trusted bootstrap state.

The bootstrap should use that reference to identify the originally created administrator.

If the configured email differs from the stored bootstrap identity, the command must not silently create another Super Admin.

## 7.3. Transaction Management

Initial creation must execute in one Azure SQL transaction.

```text
BEGIN TRANSACTION

    INSERT users

    INSERT user_credentials

    INSERT user_role_assignments

    INSERT user_role_assignment_scopes

COMMIT TRANSACTION
```

If any insertion fails:

```text
ROLLBACK TRANSACTION
```

The database must not retain a partially initialized Super Admin.

The implementation must also enforce relevant uniqueness constraints and handle concurrent bootstrap attempts safely.

* * *

# 8\. Step-by-Step: Local Environment

## 8.1. Objective

Allow each developer to provision a Super Admin in their own local database without depending on cloud deployment pipelines.

Local bootstrap is intended for development and testing only.

## 8.2. Prerequisites

Ensure the following are available:

- Node.js version supported by the repository.

- pnpm installed.

- Local Azure SQL-compatible database connection.

- Database migrations.

- Identity and Authorization modules.

- Password hashing implementation.

- System reference-data seeders.

- Local email/MFA testing configuration.

## 8.3. Step 1 — Configure Local Environment

Create or update the repository's gitignored local environment file.

```dotenv
NODE_ENV=development

BOOTSTRAP_SUPER_ADMIN_EMAIL=local-admin@example.com
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME=Local
BOOTSTRAP_SUPER_ADMIN_LAST_NAME=Administrator
BOOTSTRAP_SUPER_ADMIN_INITIAL_PASSWORD=<generated-local-secret>
```

Use the repository's existing database and email configuration variables.

Do not introduce duplicate configuration keys for services that already have established settings.

If testing actual email MFA, use a controlled mailbox accessible to the developer.

## 8.4. Step 2 — Start Local Database

Start the local SQL database or connect to the developer's assigned development database.

Confirm connectivity before running migrations.

## 8.5. Step 3 — Apply Database Migrations

```bash
pnpm migration:run
```

This is an illustrative command. Use the actual migration script already defined in the Node repository.

## 8.6. Step 4 — Execute System Seeders

```bash
pnpm seed:system
```

This must seed or validate the required system data, including:

- Roles.

- Permissions.

- Role permissions.

- Role assignment rules.

Notification seeders may also run as part of the established system-seeding sequence.

The Super Admin bootstrap itself must not depend on Notification template completeness.

## 8.7. Step 5 — Execute Super Admin Bootstrap

```bash
pnpm bootstrap:super-admin
```

Expected behavior:

1. Validate configuration.

2. Validate SUPER\_ADMIN role.

3. Validate required permission baseline.

4. Detect whether bootstrap has already occurred.

5. Read initial password if creation is required.

6. Validate and hash password.

7. Create four records transactionally.

8. Verify resulting records.

9. Record audit event.

## 8.8. Step 6 — Validate Bootstrap

```bash
pnpm bootstrap:super-admin:validate
```

Expected result:

```text
[BOOTSTRAP] Existing bootstrap identity found
[BOOTSTRAP] Credential validated
[BOOTSTRAP] SUPER_ADMIN assignment validated
[BOOTSTRAP] PLATFORM scope validated
[BOOTSTRAP] Validation completed successfully
```

## 8.9. Step 7 — Test Login

Start the Node application.

Log in using the configured Super Admin email and initial password.

Verify:

1. Credential validation succeeds.

2. LOGIN OTP is generated.

3. OTP reaches the configured mailbox or approved local test channel.

4. OTP verification succeeds.

5. User session is created.

6. Access and refresh tokens are issued.

7. SUPER\_ADMIN permissions resolve correctly.

8. PLATFORM scope is recognized.

Do not bypass MFA during bootstrap testing.

## 8.10. Step 8 — Test Idempotency

Execute the bootstrap again:

```bash
pnpm bootstrap:super-admin
```

Expected:

```text
[BOOTSTRAP] Existing bootstrap identity found
[BOOTSTRAP] No changes required
```

Confirm:

- No additional user.

- No additional credential.

- No additional role assignment.

- No additional PLATFORM scope.

- Password hash unchanged.

## 8.11. Local Database Reset

If the developer deliberately recreates the entire local database:

1. Recreate the database.

2. Apply migrations.

3. Run system seeders.

4. Run Super Admin bootstrap.

5. Validate.

6. Test login.

A deliberate full local database recreation constitutes a fresh bootstrap environment.

Do not use bootstrap to repair an existing suspended or revoked administrator.

* * *

# 9\. Step-by-Step: Dev, QA and UAT Environments

## 9.1. Why These Environments Are Grouped

Dev, QA, and UAT should use the same technical provisioning workflow.

All three environments use:

- GitHub Actions.

- Azure SQL.

- Azure Key Vault.

- Environment-specific configuration.

- Dedicated administrative credentials.

- The same NestJS CLI implementation.

- The same validation rules.

Their differences are primarily environment values, access permissions, and approval requirements.

UAT may require stricter release approval than Dev or QA.

## 9.2. Step 1 — Create Environment-Specific Azure Resources

Ensure each environment has:

| Resource | Dev | QA | UAT |
| --- | --- | --- | --- |
| Azure SQL database | Dev database | QA database | UAT database |
| Azure Key Vault | Dev vault | QA vault | UAT vault |
| Deployment identity | Dev identity | QA identity | UAT identity |
| GitHub Environment | dev | qa | uat |
| Super Admin mailbox | Dev mailbox | QA mailbox | UAT mailbox |

Do not reuse Production credentials or Key Vault access.

## 9.3. Step 2 — Configure GitHub Environments

In GitHub:

```text
Repository
    |
    +-- Settings
         |
         +-- Environments
              |
              +-- dev
              +-- qa
              +-- uat
```

For each environment, configure:

- Environment-specific variables.

- Azure identity federation settings.

- Deployment restrictions.

- Required reviewers where appropriate.

- Authorized branches/tags.

The GitHub environment should determine which Azure environment the pipeline can access.

Do not allow an untrusted pull request to execute privileged bootstrap operations.

## 9.4. Step 3 — Configure Non-Secret Variables

Example GitHub Environment variables:

```text
BOOTSTRAP_SUPER_ADMIN_EMAIL
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME
BOOTSTRAP_SUPER_ADMIN_LAST_NAME
```

Example values:

| Variable | Dev | QA | UAT |
| --- | --- | --- | --- |
| Email | [dev-admin@example.com](mailto:dev-admin@example.com) | [qa-admin@example.com](mailto:qa-admin@example.com) | [uat-admin@example.com](mailto:uat-admin@example.com) |
| First name | Platform | Platform | Platform |
| Last name | Administrator | Administrator | Administrator |

These are examples only.

## 9.5. Step 4 — Generate Environment-Specific Passwords

Generate a separate strong initial password for each environment.

Store the passwords in their respective Azure Key Vaults.

Example logical secret name:

```text
bootstrap-super-admin-initial-password
```

The same logical secret name may be used in separate vaults because the vault boundary provides environment isolation.

Do not put plaintext passwords in GitHub Environment variables.

Do not expose the passwords in workflow output.

## 9.6. Step 5 — Configure Azure Identity Access

The GitHub deployment identity must have only the permissions required for its environment.

For example:

```text
GitHub Environment: dev
        |
        v
Azure Dev Deployment Identity
        |
        +-- Dev Key Vault: Read bootstrap secret
        |
        +-- Dev Azure SQL: Execute approved bootstrap
```

Repeat the same pattern for QA and UAT.

Use GitHub Actions OIDC federation where supported.

Do not grant Dev deployment identities access to QA, UAT, or Production secrets.

## 9.7. Step 6 — Build the Node Application

The pipeline should:

1. Check out the approved source revision.

2. Install dependencies.

3. Run linting.

4. Run tests.

5. Build the NestJS application.

6. Produce the deployable artifact.

The bootstrap must execute from the approved build artifact.

## 9.8. Step 7 — Apply Database Migrations

Execute the environment's approved database migration command.

Example:

```bash
pnpm migration:run
```

Confirm successful completion before proceeding.

## 9.9. Step 8 — Execute System Seeders

```bash
pnpm seed:system
```

Confirm:

- SUPER\_ADMIN role exists.

- Role is ACTIVE.

- Role is protected.

- Permission catalogue is seeded.

- Required permission mappings are valid.

- Role assignment rules are seeded.

## 9.10. Step 9 — Execute Initial Bootstrap

For a new environment, run the dedicated bootstrap command as an explicitly authorized provisioning action.

Example:

```bash
node dist/cli/bootstrap-super-admin.js
```

The command must:

1. Load environment configuration.

2. Resolve the environment's SQL connection.

3. Validate the system reference data.

4. Check existing bootstrap state.

5. Retrieve the initial password from the environment's Key Vault.

6. Hash the password.

7. Create the four bootstrap records.

8. Verify the result.

9. Record the audit event.

The command must not run automatically on every deployment.

## 9.11. Step 10 — Validate Bootstrap

```bash
node dist/cli/validate-super-admin.js
```

Validation must confirm the expected administrator exists and has the required credential, protected role assignment, and PLATFORM scope.

## 9.12. Step 11 — Secure Credential Handover

Transfer the initial password to the designated environment administrator using an approved secure channel.

Verify the recipient can access the corresponding MFA mailbox.

Remove the temporary bootstrap secret when the handover is complete and the secret is no longer required.

## 9.13. Step 12 — Perform Login Verification

Verify:

- Password authentication.

- Email OTP.

- Session creation.

- Access token issuance.

- Refresh token issuance.

- SUPER\_ADMIN permission resolution.

- PLATFORM scope resolution.

## 9.14. Step 13 — Configure Subsequent Deployments

For normal deployments, run:

```text
Database migrations
        |
        v
System reference-data seeders
        |
        v
Super Admin read-only validation
        |
        v
Application deployment / readiness checks
```

Do not run the create operation during normal deployments.

* * *

# 10\. Step-by-Step: Production Environment

## 10.1. Production Policy

Production bootstrap follows the same technical implementation as Dev, QA, and UAT.

However, Production must have stricter access controls, approval, credential handover, and audit requirements.

The initial Production Super Admin is a highly privileged platform identity.

Production bootstrap must never be triggered automatically by an ordinary application deployment.

## 10.2. Step 1 — Obtain Bootstrap Approval

Before Production bootstrap:

1. Identify the designated initial Super Admin.

2. Confirm ownership of the administrative email mailbox.

3. Confirm the authorized provisioning operator.

4. Obtain required security/operations approval.

5. Record the provisioning change or approval reference.

6. Confirm the Production environment is ready.

## 10.3. Step 2 — Verify Production Prerequisites

Confirm:

- Production Azure SQL database exists.

- Required migrations are applied.

- Required system seeders have completed.

- SUPER\_ADMIN role exists and is protected.

- Production Azure Key Vault is available.

- Production deployment identity is configured.

- Audit infrastructure is available or approved durable audit delivery is configured.

- Production MFA email delivery is operational.

## 10.4. Step 3 — Generate Initial Password

Generate a unique, cryptographically secure initial password.

Do not reuse credentials from Local, Dev, QA, or UAT.

Store the password temporarily in the Production Key Vault.

Restrict secret-read access to the authorized bootstrap execution identity.

## 10.5. Step 4 — Configure Production Bootstrap Identity

Set the Production-specific values:

```dotenv
BOOTSTRAP_SUPER_ADMIN_EMAIL=prod-admin@example.com
BOOTSTRAP_SUPER_ADMIN_FIRST_NAME=Platform
BOOTSTRAP_SUPER_ADMIN_LAST_NAME=Administrator
```

Replace the example email with the approved Production administrative mailbox.

## 10.6. Step 5 — Trigger Approved Bootstrap Workflow

Use a dedicated manually triggered GitHub Actions workflow.

Recommended trigger:

```yaml
on:
  workflow_dispatch:
```

Protect the workflow through:

- Production GitHub Environment.

- Required reviewers.

- Restricted workflow permissions.

- Azure OIDC federation.

- Restricted Production Key Vault access.

- Controlled deployment branches/tags.

The workflow should execute the approved compiled CLI.

```bash
node dist/cli/bootstrap-super-admin.js
```

Only an approved operator should be able to initiate the Production bootstrap.

## 10.7. Step 6 — Validate Production Bootstrap

Execute:

```bash
node dist/cli/validate-super-admin.js
```

Verify:

- Correct Production administrator.

- Credential exists.

- SUPER\_ADMIN role assignment is ACTIVE.

- PLATFORM scope exists.

- No duplicate bootstrap identity.

- No unexpected tenant/branch scope.

- Audit event recorded or durably queued.

## 10.8. Step 7 — Secure Credential Handover

Deliver the initial password through an approved secure channel.

Do not send the password through:

- Ordinary email.

- Slack messages.

- GitHub comments.

- CI/CD logs.

- Confluence pages.

Require a first-use password change if the existing Identity lifecycle supports that control.

After handover, remove the temporary provisioning secret when no longer required.

## 10.9. Step 8 — Verify Production Login

The designated administrator should verify:

1. Password authentication.

2. Email OTP delivery.

3. OTP verification.

4. Session creation.

5. SUPER\_ADMIN role resolution.

6. PLATFORM scope resolution.

Perform this verification through the normal authentication workflow.

Do not bypass MFA.

## 10.10. Step 9 — Enable Routine Validation

All subsequent Production deployments must execute the read-only validation command.

```bash
node dist/cli/validate-super-admin.js
```

Validation must not:

- Reset passwords.

- Create additional administrators.

- Reactivate suspended accounts.

- Restore revoked assignments.

- Add missing scopes automatically.

Any integrity failure requires investigation or an approved recovery procedure.

* * *

# 11\. GitHub Actions Implementation Strategy

## 11.1. Recommended Workflow Separation

Use separate workflows for initial bootstrap and routine validation.

```text
.github/
|
+-- workflows/
    |
    +-- deploy.yml
    |
    +-- bootstrap-super-admin.yml
```

### deploy.yml

Responsible for:

- Application build.

- Tests and quality gates.

- Database migrations.

- System seeders.

- Super Admin validation.

- Application deployment.

### bootstrap-super-admin.yml

Responsible for:

- Explicit manual invocation.

- Environment selection.

- Environment approval.

- Azure authentication.

- Secure initial password retrieval.

- One-time bootstrap execution.

- Bootstrap validation.

- Audit and execution outcome.

## 11.2. Example Bootstrap Workflow

The following is a reference workflow. Azure authentication, runner connectivity, environment names, artifact handling, and executable paths must be adapted to the actual repository and infrastructure.

```yaml
name: Bootstrap Super Admin

on:
  workflow_dispatch:
    inputs:
      environment:
        description: "Target environment"
        required: true
        type: choice
        options:
          - dev
          - qa
          - uat
          - prod

permissions:
  contents: read
  id-token: write

jobs:
  bootstrap:
    name: Bootstrap Super Admin
    runs-on: ubuntu-latest

    environment: ${{ inputs.environment }}

    concurrency:
      group: super-admin-bootstrap-${{ inputs.environment }}
      cancel-in-progress: false

    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4
        with:
          run_install: false

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "24"
          cache: "pnpm"

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Build application
        run: pnpm build

      - name: Azure Login
        uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}

      - name: Execute Bootstrap
        env:
          BOOTSTRAP_SUPER_ADMIN_EMAIL: ${{ vars.BOOTSTRAP_SUPER_ADMIN_EMAIL }}
          BOOTSTRAP_SUPER_ADMIN_FIRST_NAME: ${{ vars.BOOTSTRAP_SUPER_ADMIN_FIRST_NAME }}
          BOOTSTRAP_SUPER_ADMIN_LAST_NAME: ${{ vars.BOOTSTRAP_SUPER_ADMIN_LAST_NAME }}
          BOOTSTRAP_KEY_VAULT_NAME: ${{ vars.BOOTSTRAP_KEY_VAULT_NAME }}
        run: node dist/cli/bootstrap-super-admin.js

      - name: Validate Bootstrap
        env:
          BOOTSTRAP_SUPER_ADMIN_EMAIL: ${{ vars.BOOTSTRAP_SUPER_ADMIN_EMAIL }}
          BOOTSTRAP_KEY_VAULT_NAME: ${{ vars.BOOTSTRAP_KEY_VAULT_NAME }}
        run: node dist/cli/validate-super-admin.js
```

### Important Implementation Notes

1. This is a workflow template, not a production-ready drop-in configuration.

2. Required SQL connection configuration must also be injected using the existing application configuration mechanism.

3. The bootstrap CLI must retrieve the initial password through the approved Azure Key Vault integration.

4. The GitHub runner must have network connectivity to the target Azure SQL database and Key Vault.

5. Production approval must be configured in GitHub Environment protection rules.

6. Environment-specific OIDC identities must not have cross-environment access.

7. The workflow must use approved, pinned action versions in accordance with repository security standards.

8. The CLI must refuse to overwrite existing bootstrap credentials or protected-role assignments.

9. The workflow must not automatically run from push or pull-request events.

10. Migrations and system seeders must already have completed successfully before this workflow executes.

11. The bootstrap command must be protected against concurrent execution and duplicate creation.

12. In Production, execute a reviewed, immutable build artifact from an approved revision rather than building arbitrary operator-selected code with privileged access.

* * *

# 12\. Routine Deployment Workflow

## 12.1. Deployment Sequence

For Dev, QA, UAT, and Production:

```text
Approved Application Artifact
            |
            v
Database Migrations
            |
            v
System Reference-Data Seeders
            |
            v
Super Admin Read-Only Validation
            |
            v
Application Deployment
            |
            v
Health and Readiness Verification
```

If Super Admin validation fails, the deployment pipeline must report the failure and follow the established deployment failure policy.

It must not automatically repair protected administrative access.

## 12.2. Routine Validation Command

```bash
node dist/cli/validate-super-admin.js
```

The command must verify:

- Bootstrap identity is known.

- Expected user exists.

- Credential exists.

- SUPER\_ADMIN role exists and is protected.

- Role assignment is valid.

- PLATFORM scope exists.

- No conflicting bootstrap identity exists.

No write operation should occur.

* * *

# 13\. Environment Reset and Recovery

## 13.1. Environment Reset Matrix

| Scenario | Recommended Action |
| --- | --- |
| Local database recreated | Developer reruns bootstrap |
| Dev database recreated | Authorized operator reprovisions |
| QA database recreated | Authorized operator reprovisions |
| UAT database recreated | Approval and controlled reprovisioning |
| Production database restored | Validate restored state; follow DR procedure |
| Production administrator suspended | Investigate; do not reactivate through bootstrap |
| Production password forgotten | Use approved Identity reset/recovery workflow |
| Production assignment revoked | Use approved privileged recovery process |
| Production bootstrap identity mismatch | Stop and investigate |

## 13.2. Fresh Database Versus Existing Database

A genuinely new environment can execute initial bootstrap.

An existing environment with an inconsistent administrative state must not be treated as a fresh environment.

Do not infer that bootstrap is safe merely because the configured email is absent.

Use durable bootstrap identity tracking and existing database state to distinguish these situations.

## 13.3. Disaster Recovery

Production database recovery must not automatically create a new Super Admin.

After restore:

1. Verify the restored bootstrap identity.

2. Validate existing credentials.

3. Validate SUPER\_ADMIN assignment.

4. Validate PLATFORM scope.

5. Verify protected-role invariants.

6. Confirm audit continuity.

7. Resume normal deployment only after required validation.

Any missing or invalid protected administrative access requires a separately approved recovery procedure.

* * *

# 14\. Audit Requirements

## 14.1. Bootstrap Audit Event

Recommended event:

`SUPER_ADMIN_BOOTSTRAPPED`

| Attribute | Value |
| --- | --- |
| Actor | SYSTEM |
| Target | Bootstrap Super Admin user |
| Action | SUPER\_ADMIN\_BOOTSTRAPPED |
| Role | SUPER\_ADMIN |
| Scope | PLATFORM |
| Environment | Local / Dev / QA / UAT / Prod |
| Result | SUCCESS / FAILURE |
| Timestamp | UTC |
| Correlation ID | Bootstrap execution correlation |

The event should follow the existing Audit module contract.

The authoritative audit store is Cosmos DB.

## 14.2. Sensitive Data Exclusions

Audit events must never contain:

- Initial password.

- Password hash.

- Key Vault secret value.

- OTP.

- Access token.

- Refresh token.

- SQL connection password.

## 14.3. Audit Failure Handling

Because Azure SQL and Cosmos DB do not participate in the same ordinary SQL transaction, audit delivery requires an explicit reliability design.

Recommended approach:

- Commit the four SQL bootstrap records atomically.

- Persist an audit delivery obligation through a durable mechanism, preferably a transactional outbox if supported by the existing architecture.

- Deliver the audit event to Cosmos DB.

- Retry transient failures safely.

- Prevent duplicate logical audit events through a stable event identifier.

- Surface permanent delivery failures to operations.

Do not claim that the SQL transaction also atomically commits a Cosmos DB audit event.

* * *

# 15\. Security Requirements

The bootstrap must enforce the following controls.

| Control | Requirement |
| --- | --- |
| Default password | Prohibited |
| Hard-coded credentials | Prohibited |
| Password hashing | Existing Identity Argon2id service |
| MFA bypass | Prohibited |
| Bootstrap HTTP endpoint | Prohibited |
| Automatic account reactivation | Prohibited |
| Automatic password reset | Prohibited |
| Automatic protected-role restoration | Prohibited |
| Secret logging | Prohibited |
| Environment credential sharing | Prohibited |
| Production bootstrap approval | Required |
| Initial bootstrap audit | Required |
| Read-only validation | Required on routine deployments |
| Database transaction | Required for initial creation |
| Duplicate prevention | Required |
| Bootstrap identity tracking | Required |

The Super Admin must authenticate through the normal Identity workflow.

```text
Email + Password
        |
        v
Credential Validation
        |
        v
LOGIN MFA Challenge
        |
        v
OTP Verification
        |
        v
User Session Creation
        |
        v
Access + Refresh Tokens
        |
        v
SUPER_ADMIN Authorization
        |
        v
PLATFORM Scope
```

* * *

# 16\. Testing Strategy

## 16.1. Unit Tests

Validate:

1. Configuration validation.

2. Role prerequisite validation.

3. Existing bootstrap identity detection.

4. Password policy integration.

5. Credential hashing integration.

6. Assignment creation logic.

7. Scope creation logic.

8. Existing-account preservation.

9. Integrity failure handling.

10. Audit event construction.

## 16.2. Integration Tests

Validate:

1. Four records created successfully.

2. Transaction rollback on failure.

3. Duplicate-key handling.

4. Concurrent bootstrap protection.

5. Existing password hash remains unchanged.

6. Existing suspended account remains suspended.

7. Revoked assignment is not restored.

8. Missing PLATFORM scope is not silently recreated.

9. Bootstrap validation is read-only.

10. Secret is not required for ordinary validation.

## 16.3. Environment Acceptance Tests

| Test | Local | Dev | QA | UAT | Prod |
| --- | --- | --- | --- | --- | --- |
| Initial bootstrap | Yes | Yes | Yes | Yes | Yes |
| Validation | Yes | Yes | Yes | Yes | Yes |
| Idempotency | Yes | Yes | Yes | Yes | Yes |
| Password authentication | Yes | Yes | Yes | Yes | Yes |
| MFA verification | Yes | Yes | Yes | Yes | Yes |
| Role resolution | Yes | Yes | Yes | Yes | Yes |
| PLATFORM scope | Yes | Yes | Yes | Yes | Yes |
| Audit verification | Yes | Yes | Yes | Yes | Yes |
| Destructive recovery tests | Local only | Controlled test | Controlled test | Restricted | Not against live production |

* * *

# 17\. Operational Checklist

## 17.1. Before Initial Bootstrap

- \[ \] Target environment confirmed.

- \[ \] Database migrations completed.

- \[ \] System seeders completed.

- \[ \] SUPER\_ADMIN role exists and is protected.

- \[ \] Permission baseline validated.

- \[ \] Correct administrator mailbox confirmed.

- \[ \] Environment-specific initial password generated.

- \[ \] Secret stored securely.

- \[ \] Deployment identity authorized.

- \[ \] Bootstrap identity conflict check completed.

- \[ \] Audit delivery mechanism available.

- \[ \] Required environment approval obtained.

## 17.2. After Initial Bootstrap

- \[ \] User created.

- \[ \] Credential created.

- \[ \] Password hash verified.

- \[ \] SUPER\_ADMIN assignment created.

- \[ \] PLATFORM scope created.

- \[ \] Transaction committed.

- \[ \] Audit event recorded or durably queued.

- \[ \] Bootstrap validation passed.

- \[ \] No duplicate records.

- \[ \] Initial password securely handed over.

- \[ \] MFA login verified.

- \[ \] Temporary secret retired when appropriate.

## 17.3. During Routine Deployments

- \[ \] Migrations completed.

- \[ \] System seeders completed.

- \[ \] Read-only Super Admin validation passed.

- \[ \] No credential mutation.

- \[ \] No account reactivation.

- \[ \] No protected-role restoration.

- \[ \] No duplicate bootstrap user.

- \[ \] Deployment health checks passed.

* * *

# 18\. Implementation Decisions to Verify Against Existing Schemas

Before development, verify the following against the finalized Identity and Authorization SQL definitions.

## 18.1. Assignment Source

Confirm that `SYSTEM_BOOTSTRAP` is a supported assignment-source value.

If not, determine whether an approved code constant and database migration are required.

## 18.2. PLATFORM Scope

Confirm how the finalized `user_role_assignment_scopes` entity represents platform-wide scope.

The intended logical meaning is:

```text
scope_type = PLATFORM
scope_reference = NULL
```

Do not assume these are the actual SQL column names.

## 18.3. Credential Lifecycle

Confirm required credential lifecycle fields and whether the existing Identity implementation supports mandatory password change on first login.

Do not add unsupported flags solely for the bootstrap.

## 18.4. Bootstrap Identity Persistence

Confirm where the immutable bootstrap user reference will be retained.

It must survive normal deployments and prevent accidental creation of another initial administrator.

## 18.5. Audit Reliability

Confirm whether the existing Audit module supports durable outbox delivery or another approved reliable event-publishing mechanism.

Do not silently discard bootstrap audit events.

## 18.6. Build and Runtime Commands

Confirm the repository's actual:

- Migration command.

- Seed runner command.

- NestJS build output structure.

- Compiled CLI entrypoint.

- Azure Key Vault integration.

- GitHub Actions deployment identity configuration.

Adapt the illustrative commands in this document accordingly.

* * *

# 19\. Final Environment Execution Summary

| Step | Local | Dev / QA / UAT | Production |
| --- | --- | --- | --- |
| 1 | Configure local `.env` | Configure GitHub Environment | Obtain approval |
| 2 | Generate local password | Configure Azure identity | Verify Production prerequisites |
| 3 | Start/connect database | Configure Azure SQL and Key Vault | Configure Production Key Vault |
| 4 | Run migrations | Build approved artifact | Use approved immutable artifact |
| 5 | Run system seeders | Run migrations and seeders | Verify migrations and seeders |
| 6 | Run bootstrap CLI | Run controlled bootstrap workflow | Trigger approved manual workflow |
| 7 | Run validation | Run validation | Run validation |
| 8 | Test MFA login | Secure credential handover and test login | Secure credential handover and test login |
| 9 | Test idempotency | Configure routine validation | Configure routine validation |
| 10 | Continue development | Continue environment deployments | Record completion and audit evidence |

* * *

# 20\. Final Architecture Decision

InsightBox will implement the initial Super Admin bootstrap using:

**One common NestJS bootstrap implementation across Local, Dev, QA, UAT, and Production.**

The environment-specific differences will be managed through configuration, secrets, deployment identity, approvals, and execution controls.

The following decisions are adopted:

1. Initial Super Admin creation is a controlled bootstrap operation.

2. Bootstrap creates four Identity and Authorization records transactionally.

3. Bootstrap uses the existing Identity password policy and Argon2id hashing.

4. Local credentials are stored in gitignored local configuration.

5. Cloud initial credentials are stored in environment-specific Azure Key Vaults.

6. Dev, QA, and UAT share a common provisioning procedure.

7. Production requires additional approval and restricted execution.

8. Bootstrap never runs automatically at application startup.

9. Routine deployments run read-only Super Admin validation.

10. Existing credentials and protected administrative state are never silently repaired.

11. Initial bootstrap identity is tracked durably.

12. Bootstrap is audited using the existing Audit module.

13. The initial password is securely handed over and retired from provisioning storage when no longer needed.

14. Additional Super Admin appointments require a separate privileged workflow.

**Document Status:** Recommended implementation baseline, subject to verification against finalized SQL schemas, repository conventions, and deployment infrastructure.

**Related Document:** 3.7.8. Super Admin Bootstrap Data Seeder
