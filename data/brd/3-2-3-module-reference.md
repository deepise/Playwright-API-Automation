---
pageId: "130908161"
title: "3.2.3. Module Reference"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-27T10:27:11.753Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/130908161/3.2.3.+Module+Reference"
parentId: "5701670"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.2. Application Structure"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.2.3. Module Reference

Audience: new developers. Everything below was checked against `src/modules/*`, `prisma/schema.prisma`, `docs/blueprint/error-codes.md`, `docs/api-implementation-status.md` (snapshot dated 2026-10-26), the module READMEs and the ADRs on branch `chore/merge-dev-and-safe-deps`. Where a README and the code disagree, the code is quoted and the disagreement is flagged in "Known documentation drift" at the end (section 6). ADR files are in `docs/adr/`.

## 1\. How the codebase is organised

The application is a NestJS modular monolith (ADR-0006). `src/app.module.ts` composes eight business modules: `identity`, `authorization`, `users`, `tenants`, `sales-crm`, `approvals`, `notifications`, `audit`. Cross-cutting code lives in `src/shared/` (ports, crypto, audit publisher, jobs, rate-limit, idempotency, seeding, request-context...), `src/config/` and `src/infrastructure/` (filters, guards, health, CORS, Swagger). See page 3.2.2.

### 1.1 Layout of one module

```
src/modules/<name>/
  README.md                 module contract: structure, public interface, events, allowed dependencies
  <name>.module.ts          Nest composition root: binds repository tokens, providers, exports
  api/                      controllers, DTOs (api/dto), guards, route-error docs, response mappers
  application/              services / use cases, rate limiters, audit publishers, seeders, jobs
  domain/                   entities, repository PORTS (interfaces + injection tokens), constants, exceptions
  infrastructure/           Prisma/Cosmos repositories, mappers, providers (implements domain ports)
  public-api/index.ts       the ONLY thing other modules may import from this module (if present)
```

Rules enforced by `eslint.config.mjs` (`eslint-plugin-boundaries`, ADR-0021, ADR-0024):

- `domain` imports no other layer and no generated Prisma client (ADR-0039).

- `application` may import its own module's `domain`, `shared`, `config`, and any other module's `public-api` only (never another module's `application`, `infrastructure`, `api`, or `module`).

- `infrastructure` may import only its own module's `domain` plus `shared`/`config`.

- Result: another module is reached through (a) its `public-api/index.ts`, or (b) a shared port in `src/shared/**` that a module provides under an injection token (a `Symbol`), usually from a `@Global()` module. Several modules (`sales-crm`, `approvals`) have no `public-api/` folder at all and are reached only through shared ports.

- Modules do not emit or listen to in-process domain events today. A search of `src/modules` finds no `@OnEvent` handler or `*Listener` class. Cross-module effects go through ports (synchronous, usually inside the caller's SQL transaction), the shared audit outbox, or module-bound notification clients. See ADR-0028, ADR-0031.

### 1.2 Cross-cutting conventions that appear in every module

- **Audit**: modules publish audit events with the shared `AuditPublisher` (`src/shared/audit/audit-publisher.ts`), which writes to the SQL table `audit_outbox` in the business transaction. The `audit` module relays them to Cosmos. See `.claude/rules/logging-and-audit.md` and ADR-0058.

- **Error codes**: one 4-digit `appCode` band per module (ADR-0035, catalog in `docs/blueprint/error-codes.md`). Bands: 0000-0999 system, 1000 identity, 2000 authorization, 3000 users, 4000 tenants (4100-4199 delegated to sales-crm), 5000 approvals, 6000 notifications, 7000 audit.

- **Seeders**: module-owned, run by `scripts/seed.ts` (`pnpm seed`) through `src/shared/seeding/seed-runner.ts` (ADR-0059).

- **Scheduled jobs**: use the shared job runner and the `scheduled_job_leases` table; they run only when `JOBS_ENABLED` and the job's own flag are on.

- **Status index**: whenever a route or port changes, update `docs/api-implementation-status.md` and Confluence page 3.5.0 (`.claude/rules/api-status-index.md`).

- **Tests**: unit specs `*.spec.ts` are co-located with source (`pnpm test`); SQL-backed `*.integration-spec.ts` live in modules and in `test/` (`pnpm test:integration`); HTTP `*.e2e-spec.ts` live in `test/` (`pnpm test:e2e`); security tests under `test/security` (`pnpm test:security`). Shared test helpers: `test/builders`, `test/support`, `test/fixtures`, `test/contracts`. Several modules also carry a `*-vocabulary-drift.spec.ts` that guards audit/permission vocabularies against drift.

## 2\. Quick comparison

| Module | Store | Public HTTP prefix(es) | public-api folder | Provides shared ports | Error band | Seeders | Scheduled jobs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| identity | SQL, 13 tables | `/identity/...` | yes (many services, types) | `USER_DIRECTORY`, `USER_CONTACT_PORT`; global `AccessTokenGuard` | 1000-1077 | none | outbox relay + monitor, reset-attempt retention |
| authorization | SQL, 6 tables | `/authorization/...` | yes (`AuthorizationService` etc.) | 7 ports + `ROLE_DIRECTORY` | 2000-2026 | 4 (role, permission, role-permission, assignment-rule) | none found |
| users | SQL, 5 tables | `/users/...` | tiny (`UserNotFoundException`) | 8 directory ports | 3000-3028 | 2 (department, department-role-mapping) | none |
| tenants | SQL, 5 tables + sequence | `/tenants/...` | yes | `TENANT_PROSPECT_PORT` | 4000-4018 | 1 (reference data) | none |
| sales-crm | SQL, 5 tables | `/sales/prospects/...` | no | `LEAD_SOURCE_CATALOGUE`, `PROSPECT_ADMISSION_PORT`, `PROSPECT_REVIEW_SUBJECT_READER` | 4100-4110 | 1 (lead sources) | none |
| approvals | SQL, 4 tables | `/approvals/...` | no | `APPROVAL_SUBMISSION_PORT` | 5000-5015 | none | notification relay |
| notifications | SQL, 10 tables | `/notifications/...` | yes (`NotificationClient`) | `NotificationClient` via `forModule()` | 6000-6009 | 3 (type, type-channel, template) | 6 jobs |
| audit | Cosmos DB (`audit_events`) + SQL `audit_outbox` (shared) | `/audit/events/...` | empty (`export {}`) | `AUDIT_IP_PROTECTION` | 7000-7009 | none | outbox relay, dead-letter monitor, geoip refresh |

## 3\. Dependency map

Arrows read "A -> B": A calls B. `[port]` = a `src/shared/**` injection token; `(pub)` = B's `public-api/index.ts`. Derived from module imports, `provide:` bindings in each `*.module.ts` and `@Inject(TOKEN)` usage.

```
                        +-------------------------------------------+
                        |  shared: AuditPublisher -> audit_outbox   |  <- every module publishes audit events
                        +---------------------+---------------------+
                                              | relayed by job
                                              v
                                        [ audit ] ---(pub)---> authorization (read scope / authorize)

 identity -----(NotificationClient.forModule(IDENTITY))-----> notifications
 approvals ----(NotificationClient.forModule(APPROVALS))----> notifications
 notifications --[USER_DIRECTORY]--> identity (provided globally by IdentityModule)
 notifications --(AuthorizationModule import, ROLE_DIRECTORY)--> authorization

 authorization --(identity pub: IdentityService, SessionValidation, eligibility, directory...)--> identity
 authorization --[REPORTING_PLACEMENT, SALES_ROLE_REMOVAL_ASSESSOR]--> users
 authorization --[TENANT_HIERARCHY_PORT: UnavailableTenantHierarchyAdapter (stub)]--> tenants (not wired)

 identity --[INVITATION_ASSIGNMENT_PORT, INVITATION_ASSIGNMENT_READER, OPERATION_PERMISSION_GATE]--> authorization
 identity --[REPORTING_PLACEMENT, DEPARTMENT_ELIGIBILITY]--> users

 users --(identity pub)--> identity
 users --[OPERATION_PERMISSION_GATE, PLATFORM_SUPER_ADMIN_AUTHORITY, INVITATION_ASSIGNMENT_PORT,
          USER_UPDATE_ROLE_PORT, ROLE_DIRECTORY]--> authorization
 users --[USER_DIRECTORY, USER_CONTACT_PORT]--> identity

 tenants --[OPERATION_PERMISSION_GATE, PLATFORM_SUPER_ADMIN_AUTHORITY]--> authorization
 tenants --[SALES_ACTOR_PATH]--> users
 tenants --[LEAD_SOURCE_CATALOGUE]--> sales-crm

 sales-crm --(tenants pub)--> tenants   and   [TENANT_PROSPECT_PORT]--> tenants
 sales-crm --[APPROVAL_SUBMISSION_PORT]--> approvals

 approvals --[TENANT_PROSPECT_PORT]--> tenants
 approvals --[PROSPECT_ADMISSION_PORT, PROSPECT_REVIEW_SUBJECT_READER]--> sales-crm
 approvals --[APPROVAL_REVIEWER_ELIGIBILITY, OPERATION_PERMISSION_GATE, PLATFORM_SUPER_ADMIN_AUTHORITY]--> authorization
 approvals --[REPORTING_ANCESTRY, USER_BUSINESS_PROFILE_READER, REPORTING_PLACEMENT]--> users
 approvals --[USER_DIRECTORY, USER_CONTACT_PORT]--> identity
```

Layering from foundation up (a rough guide, not an enforced order): `identity`/`authorization` <-> `users` (they call each other through ports, which is why ports exist) -> `tenants` -> `sales-crm` <-> `approvals` (also mutual, through ports). `notifications` and `audit` are service modules that most others feed.

## 4\. Module by module

Template per module: Purpose, Owns, HTTP, Key files, Ports and exposure, Consumes, Not responsible for, Seeders, Jobs, Errors, ADRs, Spec pages, Tests, Start here.

### 4.1 identity

**Purpose.** Authentication: password login with an emailed OTP, sessions with signed access tokens, refresh/rotation, password recovery, invitations and activation, devices, and the global access-token guard that protects every other route. Source: `src/modules/identity/README.md`.

**Owns (SQL,** `prisma/schema.prisma` **"Identity module" section).** `User` -> `users`, `UserCredential` -> `user_credentials`, `UserPasswordHistory` -> `user_password_history`, `UserInvitation` -> `user_invitations`, `MfaChallenge` -> `mfa_challenges`, `UserDevice` -> `user_devices`, `DevicePushToken` -> `device_push_tokens`, `UserSession` -> `user_sessions`, `RefreshToken` -> `refresh_tokens`, `LoginAttempt` -> `login_attempts`, `IdentityNotificationOutboxEntry` -> `identity_notification_outbox`, `PasswordResetRequest` -> `password_reset_requests`, `PasswordResetAttempt` -> `password_reset_attempts`. Identity owns the account (name, email, status, credentials); roles live in authorization, business profile in users.

**HTTP (controllers in** `src/modules/identity/api/`**, all under** `/api/v1`**).**

- `identity.controller.ts` (`identity`): login, MFA verify, change password, `me`.

- `login-session.controller.ts`: MFA resend, token refresh, logout.

- `session-termination.controller.ts`: logout-others, logout-all.

- `password-recovery.controller.ts`: forgot / verify / reset.

- `activation.controller.ts` (`identity/activation`): activation MFA verify/resend.

- `user-invitations.controller.ts` (`identity/invitations`): send, resend, revoke, list, get, validate, accept.

- `sessions.controller.ts` (`identity/sessions`), `devices.controller.ts` (`identity/devices`).

- `identity-discovery.controller.ts` (`identity`): `password-policy`, `configuration`.

- Exact method/path/exposure per API are in `docs/api-implementation-status.md` section 3.5.1 (3.5.1.1-3.5.1.27 all BUILT; 3.5.1.I1, I2 internal contracts). Exposure is PUBLIC for most; BOTH (public and internal) for send/resend/revoke invitation, revoke session, revoke device.

- Global providers: `AccessTokenGuard` (APP\_GUARD), `DiscoveryIpBudgetGuard` (APP\_GUARD), `SessionActivityInterceptor` (APP\_INTERCEPTOR) in `identity.module.ts`.

**Key files by layer.**

- api: `access-token.guard.ts`, `refresh-cookie.ts`, `request-session.ts`, `observed-request.ts`.

- application: `authentication.service.ts`, `login-mfa-verification.service.ts`, `login-mfa-resend.service.ts`, `refresh-access-token.service.ts`, `logout-current-session.service.ts`, `session-termination.service.ts`, `forgot-password.service.ts`, `verify-password-reset.service.ts`, `reset-password.service.ts`, `change-password.service.ts`, `invitation-management.service.ts`, `invitation-acceptance.service.ts`, `invitation-directory.service.ts`, `session-validation.service.ts`, `authenticated-principal-builder.ts`, `identity-security-gate.ts` (per-user security gate, D8), `account-lockout.service.ts`, `password-hasher.ts` (argon2), `identity-audit-publisher.ts`, `identity-notification-outbox-relay.service.ts`, `super-admin-account-provisioner.ts`.

- domain: entities, repository ports, constants, exceptions (`activation-*`, `mfa-*`, ...), `identity-published-views.ts`.

- infrastructure: Prisma repositories for every port, `IdentityKeyRing` (key handling, ADR-0055).

**Ports and exposure.**

- `public-api/index.ts` exports: `IdentityService`, `SessionValidationService`, `AuthenticatedPrincipalBuilder`, `IdentityAssuranceService`, `IdentityDirectoryProjectionService`, `IdentitySecurityEligibilityService`, `IdentityTargetUserService`, `SuperAdminAccountProvisioner` (+ `SuperAdminPasswordRejectedError`), types (`CurrentUserIdentityContext`, `SessionValidationResult`...), `IDENTITY_USER_STATUS`, and the published view names `IDENTITY_USER_ACCOUNT_ELIGIBILITY_VIEW`, `IDENTITY_USER_DIRECTORY_PROJECTION_VIEW`. Consumers: `authorization` (21 files) and `users` (4 files).

- Shared ports provided (global module): `USER_DIRECTORY` -> `IdentityUserDirectory`, `USER_CONTACT_PORT` -> `IdentityUserContactService`, `SESSION_IP_PROTECTION` bound to `AUDIT_IP_PROTECTION`. Consumers of `USER_DIRECTORY`: approvals, notifications, users; of `USER_CONTACT_PORT`: approvals, users.

- Published SQL view read by `users`: `identity_user_directory_projection`.

**Consumes.** Notifications (`NotificationClientModule.forModule(IDENTITY)`, 16 imports of `notifications/public-api`), `JobsModule`, `RateLimitModule`; shared ports `INVITATION_ASSIGNMENT_PORT`, `INVITATION_ASSIGNMENT_READER`, `OPERATION_PERMISSION_GATE` (authorization), `REPORTING_PLACEMENT`, `DEPARTMENT_ELIGIBILITY` (users), `AUDIT_IP_PROTECTION` (audit).

**Not responsible for.** Roles, permissions, scopes (authorization); business profile, position, department, reporting lines (users); delivering emails/push (notifications); OIDC/OAuth2 federation (future, ADR-0011).

**Seeders.** None in this module (the Super Admin account is created by `scripts/bootstrap-super-admin.ts` through `SuperAdminAccountProvisioner`; inferred from the script and class names).

**Scheduled jobs.** `identity.notification-outbox` and `identity.notification-outbox-monitor` (`IDENTITY_NOTIFICATION_OUTBOX_JOB`, relays security notifications to Notifications after commit); `identity.password-reset-attempt-retention` (`PASSWORD_RESET_ATTEMPT_JOB`).

**Errors.** 1000-1077 (`docs/blueprint/error-codes.md`, "Identity codes"); 1008, 1023, 1026 are historical and never returned.

**ADRs.** 0054 data model, 0055 utilities and keys, 0011, 0058; PO rulings `docs/decisions/2026-10-14-identity-public-apis.md`, `...-invitations-batch.md`, `...-identity-authorization-internal-contracts.md`.

**Spec pages.** 3.5.1 index (page 81920002); 3.5.1.1-3.5.1.27, 3.5.1.I1, 3.5.1.I2; data model 3.6.1 (from schema header).

**Tests.** Unit specs next to source; `src/modules/identity/*.integration-spec.ts` (`identity-security-gate`, `identity-concurrency`, `identity-audit-outbox`, `session-activity`, `session-ip-observation`, `users-contact-version`), `identity-vocabulary-drift.spec.ts`, `identity-eligibility-writers.spec.ts`; e2e `test/identity-*.e2e-spec.ts` (mfa, refresh, sessions, devices, invitations, activation, password recovery, discovery).

**Start here if you are...**

- fixing login/MFA: `application/authentication.service.ts`, `login-mfa-verification.service.ts`, `api/identity.controller.ts`.

- fixing token/session validation: `application/session-validation.service.ts`, `access-token.service.ts`, `api/access-token.guard.ts`.

- fixing invitations: `application/invitation-management.service.ts`, `invitation-acceptance.service.ts`, `api/user-invitations.controller.ts`.

- adding an Identity route: follow the `api-endpoint` skill, add DTOs in `api/dto/`, register in `identity.module.ts`, add an e2e spec in `test/`.

- changing a user's security state: always go through `identity-security-gate.ts`.

### 4.2 authorization

**Purpose.** RBAC and the decision engine: roles, permissions, role-permission grants, user role assignments, assignment scopes, delegation (assignment) rules, and `AuthorizationService.authorize()/evaluate()`. Source: `src/modules/authorization/README.md`, ADR-0056.

**Owns (SQL).** `Role` -> `roles`, `Permission` -> `permissions`, `RolePermission` -> `role_permissions`, `UserRoleAssignment` -> `user_role_assignments`, `UserRoleAssignmentScope` -> `user_role_assignment_scopes`, `RoleAssignmentRule` -> `role_assignment_rules`.

**HTTP (**`src/modules/authorization/api/`**).**

- `roles.controller.ts` (`authorization/roles`), `role-permissions.controller.ts`, `role-configuration.controller.ts`, `role-users.controller.ts` (all under `authorization/roles`).

- `permissions.controller.ts` (`authorization/permissions`).

- `role-assignments.controller.ts` (`authorization`: `users/{userId}/role-assignments`, `role-assignments/{id}`, scopes), `role-assignment-revocations.controller.ts` (`authorization/role-assignments`).

- `role-assignment-rules.controller.ts` (`authorization/role-assignment-rules`).

- `authorization.controller.ts` (`authorization`: `configuration`, `me/capabilities`, `me/assignable-roles`, and the deprecated `POST /authorization/check`, which has no spec page).

- All 3.5.2.1-3.5.2.28 are BUILT except that 3.5.2.17 (Activate Role Assignment) is an in-process contract only (HTTP deferred). Paths and exposures: `docs/api-implementation-status.md` section 3.5.2.

**Key files.**

- application: `authorization.service.ts` (facade), `authorization-decision-engine.ts`, `permission-evaluator.ts`, `scope-evaluator.ts`, `authorization-administration.service.ts` (the one path for user-initiated changes), `role-assignment-command.service.ts`, `role-lifecycle-command.service.ts`, `role-permission-command.service.ts`, `assignment-revocation-command.service.ts`, `scope-revocation-command.service.ts`, `rule-revocation-command.service.ts`, `invitation-assignment.service.ts`, `authorization-operation-gate.ts`, `protected-continuity.service.ts` (protected role continuity), `super-admin-bootstrap.service.ts`, `authorization-audit-publisher.ts`, `authorization-reconciliation.service.ts`.

- domain: six entities and ports, `authorization-decision.ts` (`AUTHORIZATION_DECISION`, `AUTHORIZATION_DENY_REASON`), constants.

- infrastructure: Prisma repositories and mappers for the six tables, transaction-lock repository.

- Config: `src/config/authorization.config.ts`.

**Ports and exposure.**

- `public-api/index.ts`: `AuthorizationService` (+ request/decision types), `AuthorizationAdministrationService` (+ `AssignmentBatchRefusedError`), `AUTHORIZATION_DECISION`, `AUTHORIZATION_DENY_REASON`, `AuthorizationUnavailableError`, role-assignment validation types and limits. Used by: `audit` (read scope), and others via `AuthorizationModule` import.

- `AuthorizationPortsModule` (`authorization-ports.module.ts`, `@Global()`) provides: `INVITATION_ASSIGNMENT_PORT` (consumed by identity, users), `OPERATION_PERMISSION_GATE` (identity, users, tenants, approvals), `INVITATION_ASSIGNMENT_READER` (identity), `PLATFORM_SUPER_ADMIN_AUTHORITY` (users, tenants, approvals), `USER_UPDATE_ROLE_PORT` (users), `APPROVAL_REVIEWER_ELIGIBILITY` (approvals), `SALES_OWNER_ELIGIBILITY` (bound; consumed inside authorization and the shared contract). `AuthorizationModule` itself provides `ROLE_DIRECTORY` (consumed by users; notifications binds `AUTHORIZATION_DIRECTORY_PORT` to it).

- Internal contracts 3.5.2.I1 `authorize()`, I2 `validateRoleAssignments()`, I3 `evaluate()`.

**Consumes.** Identity `public-api` (21 files: sessions, eligibility, directory projection, target user); shared ports `REPORTING_PLACEMENT` and `SALES_ROLE_REMOVAL_ASSESSOR` (users); `TENANT_HIERARCHY_PORT` is bound to `UnavailableTenantHierarchyAdapter` in `authorization.module.ts` (a stub, so tenant-hierarchy scope checks are not live).

**Not responsible for.** Authentication/sessions (identity), business profiles and hierarchy (users), what a Department means (users). A role by itself grants nothing until seeded permissions and rules exist.

**Seeders** (`application/`): `SystemRoleSeeder`, `SystemPermissionSeeder`, `SystemRolePermissionSeeder`, `SystemRoleAssignmentRuleSeeder`. Order is set in `scripts/seed.ts`.

**Jobs.** None found in this module (no `registerJob` usage under `src/modules/authorization`; the whole module was not read for scheduler registration).

**Errors.** 2000-2026; `docs/blueprint/error-codes.md` "Authorization codes". `2008` operation not permitted, `2009` fresh MFA required, `2020` authorization unavailable are reused across modules (2008/2009/2020 appear in approvals, sales-crm, tenants READMEs).

**ADRs.** 0056, 0057, 0011, 0043; rulings `docs/decisions/2026-10-14-authorization-assignments-scopes-rules.md`, `2026-10-16-authorization-identity-batch-2.md`.

**Spec pages.** 3.5.2 index (page 82313218); 3.5.2.1-3.5.2.28, 3.5.2.I1-I3; 3.6.2 data model; 3.3.3 constants; 3.4.3.1 utilities.

**Tests.** Unit specs beside source; `authorization-concurrency.integration-spec.ts`, `system-*-seeder.integration-spec.ts`, `authorization-public-api-consumers.spec.ts` (fails on any non-public-api import), `authorization-vocabulary-drift.spec.ts`; e2e `test/authorization-*.e2e-spec.ts` (roles, role-permissions, assignments, revocations, lock-order, protected-continuity, evaluate, invitation-port).

**Start here if you are...**

- fixing a permit/deny decision: `application/authorization-decision-engine.ts`, `permission-evaluator.ts`, `scope-evaluator.ts`, `authorization-deny-reason-resolver.ts`.

- fixing assignment/revoke rules: `role-assignment-command.service.ts`, `assignment-revocation-command.service.ts`, `role-assignment-policy-evaluator.ts`, `protected-role-policy-evaluator.ts`.

- adding a permission or system role: the `system-*-seeder.ts` files and the `db-migration` skill; check `authorization-vocabulary-drift.spec.ts`.

- a new module needs an authorization check: inject `OPERATION_PERMISSION_GATE` (`src/shared/authorization/operation-permission-gate.ts`) or use `AuthorizationService.authorize()`.

### 4.3 users (User Management)

**Purpose.** Each internal user's business profile (position, department, employee code), the Sales reporting hierarchy, the Department catalogue with role mappings, the user directory read APIs and the user view/edit lifecycle. A position or reporting line grants nothing by itself. Source: `src/modules/users/README.md`, ADR-0060.

**Owns (SQL).** `UserBusinessProfile` -> `user_business_profiles`, `UserReportingLine` -> `user_reporting_lines`, `UserManagementAction` -> `user_management_actions`, `Department` -> `departments`, `DepartmentRoleMapping` -> `department_role_mappings`; the SQL sequence `user_management_employee_code_seq` (README). It reads Identity's published view `identity_user_directory_projection` (not an owned table).

**HTTP (**`src/modules/users/api/`**).**

- `users.controller.ts` (`users`): `GET /users`, `/users/summary`, `/users/filter-options`, `/users/eligible-reporting-managers`, `/users/eligible-departments`.

- `departments.controller.ts` (`users/departments`): list/get/create/update/activate/deactivate.

- `department-role-mappings.controller.ts` (`users/departments/:departmentId/role-mappings`): `GET`, `PUT`.

- `user-lifecycle.controller.ts` (`users`): `GET /users/configuration`, `GET /users/:userId`, `PATCH /users/:userId`, `GET /users/:userId/edit-options`.

- Status (`docs/api-implementation-status.md` 3.5.3): 17 of 22 BUILT. NOT STARTED: List My Team (3.5.3.13), My Team Summary (3.5.3.14), Preview User Deactivation (3.5.3.18), Deactivate User (3.5.3.19), List User Assigned Tenants (3.5.3.22). `my-team-query.service.ts` and DTOs exist but the My Team routes are not registered.

**Key files.**

- application: `user-directory-query.service.ts`, `users-summary.service.ts`, `user-filter-options.service.ts`, `sales-cohort-resolver.service.ts`, `reporting-placement.service.ts` + `reporting-placement-policy.ts` (placement matrix), `reporting-hierarchy-reader.ts`, `reporting-ancestry.service.ts`, `sales-actor-path.service.ts`, `sales-role-removal.service.ts`, `department-command.service.ts`, `department-role-mapping-command.service.ts`, `department-eligibility.service.ts`, `employee-code-allocator.service.ts`, `user-details-query.service.ts`, `user-update.service.ts`, `user-reporting-edit.service.ts`, `user-edit-options.service.ts`, `user-management-audit-publisher.ts`.

- domain: constants, entities, ports, seed catalogues, `ReportingHierarchyUnavailableError`.

- infrastructure: `user-business-profiles.repository.ts`, `user-reporting-lines.repository.ts`, `departments.repository.ts`, `department-role-mappings.repository.ts`, `user-management-actions.repository.ts`, `user-directory-read.repository.ts`.

**Ports and exposure.** `public-api/index.ts` exports only `UserNotFoundException`; a search of `src` and `test` finds no importer of `@modules/users/public-api`. The real surface is shared ports provided globally by `users.module.ts`: `REPORTING_PLACEMENT` (consumed by authorization, identity, approvals), `REPORTING_ANCESTRY` (approvals), `USER_BUSINESS_PROFILE_READER` (approvals), `SALES_ACTOR_PATH` (tenants; also sales-crm per README), `SALES_ROLE_REMOVAL_ASSESSOR` (authorization), `DEPARTMENT_ELIGIBILITY` (identity), `EMPLOYEE_CODE_ALLOCATOR` (internal), plus `SALES_WORKLOAD_QUERY` (injected inside users).

**Consumes.** Identity `public-api` (4 files) and `USER_DIRECTORY`, `USER_CONTACT_PORT`; authorization via `OPERATION_PERMISSION_GATE`, `PLATFORM_SUPER_ADMIN_AUTHORITY`, `INVITATION_ASSIGNMENT_PORT`, `USER_UPDATE_ROLE_PORT`, `ROLE_DIRECTORY`; imports `AuthorizationModule`.

**Not responsible for.** Accounts, credentials, invitations (identity); roles/scopes (authorization); customer/prospect data (sales-crm/tenants). Archive/deactivate and assigned-tenants flows are not built.

**Seeders.** `DepartmentSeeder` (7 departments), `DepartmentRoleMappingSeeder` (10 mappings), both in `application/`. Counts are from the module README; the seeders were not run to confirm.

**Jobs.** None.

**Errors.** 3000-3028 (`docs/blueprint/error-codes.md`, "Other assigned codes").

**ADRs.** 0060, 0006 (addendum 2026-10-18: published views), 0058; rulings `docs/decisions/2026-10-14-sales-reporting-hierarchy.md`, `2026-10-17-departments-create-user.md`, `2026-10-18-users-directory.md`, `2026-10-18-user-lifecycle.md`.

**Spec pages.** 3.5.3.1-3.5.3.22 (no hyperlinked index page row in the status summary, listed as "3.5.3 User Management"); 3.6.3 data model.

**Tests.** Unit specs beside source (e.g. `user-business-profiles.repository.spec.ts`), `infrastructure/user-management-actions.integration-spec.ts`, `users-vocabulary-drift.spec.ts`; e2e `test/user-directory.e2e-spec.ts` and others in `test/` (helpers `test/support/user-management-test-data.ts`, `user-lifecycle-org.ts`, `department-admin.ts`).

**Start here if you are...**

- fixing who a Sales user reports to: `application/reporting-placement-policy.ts`, `reporting-placement.service.ts`.

- fixing List Users or filters: `user-directory-query.service.ts`, `infrastructure/user-directory-read.repository.ts`.

- fixing Department APIs: `departments.controller.ts`, `department-command.service.ts`.

- editing a user: `user-update.service.ts`, `user-edit-authority.service.ts`, `user-update-refusal.ts`.

- building My Team or Deactivate: `my-team-query.service.ts` and the DTOs already exist; follow the `api-endpoint` skill and update the status index.

### 4.4 tenants (Tenant Management)

**Purpose.** The permanent bank identity record (`TEN-<n>` code, unique normalized registration number) and its reference data: bank types, core banking solutions, states/UTs, tier schemes. A row created by this slice is a PROSPECT, not an operational tenant (ADR-0042 addendum). Source: `src/modules/tenants/README.md`, ADR-0061.

**Owns (SQL).** `Tenant` -> `tenants`, `TenantCatalogueEntry` -> `tenant_catalogue_entries`, `GeographicSubdivision` -> `geographic_subdivisions`, `BankTierScheme` -> `bank_tier_schemes`, `BankTierRule` -> `bank_tier_rules`, and the sequence `tenant_code_seq` (BIGINT from 1001). Also publishes the SQL view named by `TENANT_BANK_PROJECTION_VIEW` (`tenant_bank_projection`, read by Sales CRM).

**HTTP.** `tenant-metadata.controller.ts` (`tenants`): `GET /tenants/prospect-metadata`, `GET`/`PUT /tenants/tier-scheme`. `tenant-catalogues.controller.ts` (`tenants/catalogues`): list/get/create/update/activate/deactivate for `bank-types`, `core-banking-solutions`, `lead-sources`. 3.5.4.1-3.5.4.9, all BUILT, PUBLIC. There is no dynamic `/tenants/:id` route.

**Key files.** application: `tenant-prospect.service.ts` (the `TENANT_PROSPECT_PORT` implementation; named in README, bound in `tenants.module.ts`), `tenant-metadata-query.service.ts`, `tenant-metadata-authority.service.ts`, `tenant-catalogue-command.service.ts`, `tier-scheme-publication.service.ts`, `tenant-management-rate-limiter.ts`, `tenant-management-audit-publisher.ts`. infrastructure: `tenants.repository.ts`, `tenant-references.repository.ts`, `tenant-reference-data-seeder.ts`. Shared port definition: `src/shared/tenancy/tenant-prospect-port.ts`.

**Ports and exposure.**

- `TENANT_PROSPECT_PORT` (shared, global): `resolveSubmissionMetadataInTransaction`, `createInTransaction`, `reviseInTransaction`, `readBanks`, `resolveStateFilter`. Consumers: sales-crm, approvals.

- `public-api/index.ts`: `Tenant` type, `ReferenceDataNotEligibleException` (4012), `TenantManagementUnavailableException`, `TENANT_BANK_PROJECTION_VIEW`. Consumed by sales-crm (4 imports).

- Exports `TenantMetadataQueryService` from `TenantsModule`.

**Consumes.** `OPERATION_PERMISSION_GATE`, `PLATFORM_SUPER_ADMIN_AUTHORITY` (authorization), `SALES_ACTOR_PATH` (users), `LEAD_SOURCE_CATALOGUE` (sales-crm; lead sources are read/written only through that port), `AuthorizationModule`.

**Not responsible for.** Prospect/pipeline state (sales-crm), approvals, operational tenant provisioning (not built; the old mock `tenant.created` event and `/tenants` mock were retired 2026-10-18).

**Seeders.** `TenantReferenceDataSeeder` (bank types, CBS, tiers, 36 states/UTs; `infrastructure/tenant-reference-data-seeder.ts`).

**Jobs.** None.

**Errors.** 4000-4018 except 4100-4199 (README: `4001`/`4002` and `4010`\-`4018`).

**ADRs.** 0061, 0042, 0030 (future tenant data staging); ruling `docs/decisions/2026-10-18-tenant-prospect-approvals.md`.

**Spec pages.** 3.5.4 index (page 117866723); 3.5.4.1-3.5.4.9; 3.6.4.1 data model; 3.4.5.1 rules.

**Tests.** Unit specs beside source; e2e `test/tenant-metadata.e2e-spec.ts`; integration `test/tenant-bank-identity.integration-spec.ts`, `test/tenant-reference-data-seeder.integration-spec.ts`.

**Start here if you are...** fixing bank identity creation: `application/tenant-prospect.service.ts` + `infrastructure/tenants.repository.ts`; a catalogue admin API: `api/tenant-catalogues.controller.ts`, `application/tenant-catalogue-command.service.ts`; tier scheme: `application/tier-scheme-publication.service.ts`; reference data: `domain/` seed catalogues and the seeder.

### 4.5 sales-crm

**Purpose.** The commercial prospect aggregate over a Tenant bank identity: admission state, ownership, primary contact (contact data only, never an Identity user), immutable notes, ownership history, and the lead-source catalogue. Source: `src/modules/sales-crm/README.md`, ADR-0061.

**Owns (SQL).** `SalesProspect` -> `sales_prospects`, `SalesProspectContact` -> `sales_prospect_contacts`, `SalesProspectNote` -> `sales_prospect_notes`, `SalesProspectOwnershipHistory` -> `sales_prospect_ownership_history`, `SalesLeadSource` -> `sales_lead_sources`.

**HTTP.** `api/sales-prospects.controller.ts` under `/api/v1/sales/prospects`: `POST /` (Create), `GET /` (List), `GET /summary`, `GET /eligible-owners`, `GET /:prospectId`, withdraw, resubmit, assign-owner. 3.5.11.1-.7 and .10 BUILT; Archive (3.5.11.8) and Restore (3.5.11.9) are NOT STARTED and not registered (PO ruling T8). Guard: `api/prospect-maker-entry.guard.ts` (admits Create/Withdraw/Resubmit/Assign Owner before the body is read).

**Key files.** application: `prospect-create.service.ts`, `prospect-submission-lifecycle.service.ts`, `prospect-owner-assignment.service.ts`, `prospect-owner-policy.service.ts`, `prospect-actor-resolver.service.ts`, `prospect-query.service.ts`, `eligible-owner-query.service.ts`, `prospect-admission.service.ts`, `prospect-review-subject-reader.service.ts`, `lead-source-catalogue.service.ts`, `sales-crm-rate-limiter.ts`, `sales-crm-audit-publisher.ts`. domain: `prospect-pipeline-constants.ts`, `prospect-subject-digest.ts`, `sales-crm-locks.ts`, `prospect-version.ts` (the `tp1.` ETag), exceptions 4101-4110. infrastructure: `sales-prospects.repository.ts`, `prospect-submissions.repository.ts`, `prospect-pipeline-read.repository.ts`, `prospect-review-subjects.repository.ts`, `lead-sources.repository.ts`, `lead-source-seeder.ts`.

**Ports and exposure (no** `public-api/` **folder).** `@Global()` `SalesCrmModule` provides and exports: `LEAD_SOURCE_CATALOGUE` (consumed by tenants), `PROSPECT_ADMISSION_PORT` (approvals; admits or rejects a prospect inside the decision's transaction), `PROSPECT_REVIEW_SUBJECT_READER` (approvals).

**Consumes.** Tenants `public-api` and `TENANT_PROSPECT_PORT`; `APPROVAL_SUBMISSION_PORT` (approvals; opens the request for Executive submissions and counts pending approvals for the Summary KPI); `SALES_ACTOR_PATH`, ancestry/eligibility ports as described in its README; `AuthorizationModule`.

**Not responsible for.** The bank identity record and tier derivation (tenants), approval routing and reviewer decisions (approvals), user hierarchy (users). Archive/Restore are not built.

**Seeders.** `LeadSourceSeeder` (five sources: REFERRAL, INBOUND\_INQUIRY, COLD\_CALL, INDUSTRY\_EVENT, PARTNER; never reactivates a deactivated source).

**Jobs.** None.

**Errors.** 4100-4110 (sub-range 4100-4199 delegated from tenants, PO ruling T1).

**ADRs.** 0061; rulings `docs/decisions/2026-10-18-tenant-prospect-approvals.md`, `docs/decisions/2026-10-26-prospect-owner-assignment.md` (D16, cited by the module README; not read in full).

**Spec pages.** 3.5.11 index (page 118128706); 3.5.11.1-3.5.11.10 (3.5.11.10 is a proposed page pending PO approval per the status index); 3.6.11 / 3.7.11 data and seed pages.

**Tests.** Unit specs beside source (many, e.g. `prospect-create.service.spec.ts`); `infrastructure/prospect-pipeline-read.integration-spec.ts`; `test/sales-prospects.e2e-spec.ts`, `test/sales-prospect-owner-assignment.integration-spec.ts`.

**Start here if you are...** fixing who may be assigned as owner: `application/prospect-owner-policy.service.ts`, `prospect-owner-assignment.service.ts`; fixing Create/Resubmit: `prospect-create.service.ts`, `prospect-submission-lifecycle.service.ts`; fixing list/summary: `prospect-query.service.ts`, `infrastructure/prospect-pipeline-read.repository.ts`; fixing what happens on approval: `prospect-admission.service.ts`.

### 4.6 approvals

**Purpose.** Typed maker-checker for Executive prospect submissions (`PROSPECT_CREATE`): resolves the reviewer by reporting ancestry, records decisions, applies the Sales CRM state in the same SQL unit of work. There is no generic approval-request API. Source: `src/modules/approvals/README.md`, ADR-0027 (and its addendum), ADR-0061.

**Owns (SQL).** `ApprovalRequest` -> `approval_requests`, `ApprovalDecision` -> `approval_decisions`, `ApprovalRoutingHistory` -> `approval_routing_history`, `ApprovalNotificationOutboxEntry` -> `approval_notification_outbox`.

**HTTP.** `api/approvals.controller.ts` (`approvals`): `GET /approvals`, `GET /approvals/:approvalRequestId`, `POST .../approve`, `.../reject`, `.../reassign`. 3.5.12.1-3.5.12.5, all BUILT, PUBLIC. Guard `api/approval-decide.guard.ts`; version header helper `api/approval-version-header.ts` (`X-Approval-Version` and `Idempotency-Key` on decisions).

**Key files.** application: `approval-routing-resolver.service.ts`, `approval-submission.service.ts` (the shared submission port), `approval-decision.service.ts`, `approval-reassignment.service.ts`, `approval-command-support.service.ts`, `approval-query.service.ts`, `approval-view-composer.service.ts`, `approval-rate-limiter.ts`, `approval-audit-publisher.ts`, `approval-notification-relay.service.ts`. infrastructure: `approval-requests.repository.ts`, `approval-request-queries.repository.ts`, `approval-notification-outbox-entries.repository.ts` (names per README).

**Ports and exposure (no** `public-api/` **folder).** `@Global()` `ApprovalsModule` exports `APPROVAL_SUBMISSION_PORT` (`src/shared/approvals/approval-submission-port.ts`; consumed by sales-crm) and `ApprovalRoutingResolver`.

**Consumes.** `TENANT_PROSPECT_PORT` (tenants), `PROSPECT_ADMISSION_PORT`, `PROSPECT_REVIEW_SUBJECT_READER` (sales-crm), `APPROVAL_REVIEWER_ELIGIBILITY`, `OPERATION_PERMISSION_GATE`, `PLATFORM_SUPER_ADMIN_AUTHORITY` (authorization), `REPORTING_ANCESTRY`, `USER_BUSINESS_PROFILE_READER`, `REPORTING_PLACEMENT` (users), `USER_DIRECTORY`, `USER_CONTACT_PORT` (identity), and `NotificationClientModule.forModule(APPROVALS)` (notifications).

**Not responsible for.** The prospect data itself (sales-crm); a generic approval engine; the in-memory mock (`GET/POST /approvals`, `ApprovalGrantedEvent`) was retired 2026-10-18.

**Seeders.** None.

**Jobs.** `approvals.notification-relay` (`APPROVAL_NOTIFICATION_RELAY_JOB`): runs only when `JOBS_ENABLED` and `APPROVAL_NOTIFICATION_RELAY_ENABLED` (default `false`) are true; business transactions keep queueing effects in the outbox meanwhile.

**Errors.** 5000-5015 (README: `5001`\-`5003`, `5010`\-`5015`).

**ADRs.** 0027, 0061, 0038, 0031; ruling `docs/decisions/2026-10-18-tenant-prospect-approvals.md`.

**Spec pages.** 3.5.12 index (page 117899460); 3.5.12.1-3.5.12.5; routing 3.4.14.1; relay 3.4.14.2 / 3.3.13.2 (README).

**Tests.** Unit specs beside source; `test/approvals.e2e-spec.ts`, `test/approval-decisions.integration-spec.ts`, `test/approval-notification-relay.integration-spec.ts`, `test/approval-routing-ports.integration-spec.ts`.

**Start here if you are...** fixing who reviews a request: `application/approval-routing-resolver.service.ts`; approve/reject behaviour: `approval-decision.service.ts` and `approval-command-support.service.ts`; reassign: `approval-reassignment.service.ts`; notification delivery: `approval-notification-relay.service.ts`.

### 4.7 notifications

**Purpose.** Platform notifications over EMAIL (Azure Communication Services), PUSH (Firebase Cloud Messaging) and IN\_APP (the backend inbox): types, channel policy, DB-driven templates, audiences resolved at send time, per-recipient and per-channel deliveries with attempts, user preferences, attachments. Source: `src/modules/notifications/README.md`, ADR-0029.

**Owns (SQL).** `NotificationType` -> `notification_types`, `NotificationTypeChannel` -> `notification_type_channels`, `NotificationTemplate` -> `notification_templates`, `Notification` -> `notifications`, `NotificationAudience` -> `notification_audiences`, `NotificationRecipient` -> `notification_recipients`, `NotificationDelivery` -> `notification_deliveries`, `NotificationDeliveryAttempt` -> `notification_delivery_attempts`, `UserNotificationPreference` -> `user_notification_preferences`, `NotificationAttachment` -> `notification_attachments`.

**HTTP.** `api/notifications.controller.ts` (`notifications`): `GET /notifications`, `GET /notifications/unread-count`, `GET /notifications/:notificationDeliveryId`, `POST .../read`, `.../archive`, `.../dismiss`. `api/notification-preferences.controller.ts` (`notifications/preferences`): `GET`, `PUT`. 3.5.9.1-3.5.9.8, BUILT, PUBLIC (own in-app inbox only).

**Key files.** application: `notification-client.ts`, `notification.service.ts` (internal request facade, not exported), `notification-schedule.service.ts`, `notification-withdrawal.service.ts`, `notification-dispatch.service.ts`, `notification-delivery.service.ts`, `notification-audience-resolver.ts`, `notification-template-renderer.ts`, `notification-template-readiness.service.ts`, `in-app-notification.service.ts`, `notification-preference.service.ts`, `notification-jobs.service.ts`, `notification-reconciliation.service.ts`, `notification-retention.service.ts`, `notification-audit-publisher.ts`. infrastructure: repositories and mappers for all tables, `acs-email-provider.ts`, `fcm-push-provider.ts`, `identity-directory-adapter.ts`, `organization-directory-adapter.ts`, `notification-key-ring.ts`, and the three seeders. Templates live in `seed/templates/` (do not put file-header comments in them: `.claude/rules/documentation.md`).

**Ports and exposure.**

- `public-api/index.ts`: `NotificationClient` (`create`, `schedule`, `cancel`, `withdraw`, `dispatch`, `describeTemplateReadiness`), command/result types, vocabularies (`NOTIFICATION_CHANNEL`, `NOTIFICATION_TYPE_CODE`, `NOTIFICATION_SOURCE_MODULE`...), and the exceptions (`6001`\-`6005` family).

- A module gets a client by importing `NotificationClientModule.forModule(NOTIFICATION_SOURCE_MODULE.<CODE>)` in its own `*.module.ts` (`notification-client.module.ts`); `notification-client-binding.spec.ts` enforces this. Current binders: identity, approvals.

- Internal contracts 3.5.9.9 Request (`NotificationRequestService`), 3.5.9.10 Schedule, 3.5.9.11 Cancel BUILT; 3.5.9.12 Resolve Delivery Context (`NotificationProcessingService`) is PARTIAL per the status index.

**Consumes.** `USER_DIRECTORY` via `IdentityDirectoryAdapter` (identity), `ROLE_DIRECTORY` via `AUTHORIZATION_DIRECTORY_PORT` (authorization), `OrganizationDirectoryAdapter` (placeholder for tenant/region/branch audiences, per README "placeholder directory adapters"); imports `AuthorizationModule`, `JobsModule`, `RateLimitModule`.

**Not responsible for.** Deciding business content or who should be notified (callers pass type, audiences, variables); authentication; sending SMS/WhatsApp (schema allows adding later).

**Seeders.** `NotificationTypeSeeder`, `NotificationTypeChannelSeeder`, `NotificationTemplateSeeder` (`infrastructure/`; templates from `seed/templates`).

**Jobs** (`NOTIFICATION_JOB` in `application/notification-jobs.service.ts`): `notification.dispatch`, `notification.retries`, `notification.expiry`, `notification.reconciliation`, `notification.attempt-retention`, `notification.secret-purge`; gated by `NOTIFICATION_ENABLED` plus per-job flags (see the file header table).

**Errors.** 6000-6009.

**ADRs.** 0029 and addenda, 0031, 0045; rulings `docs/decisions/2026-10-10-notifications-internal-contracts.md`, `2026-10-15-notifications-audit-read-apis.md`.

**Spec pages.** 3.5.9 index (page 90832897); 3.5.9.1-3.5.9.12; 3.6.9 data model; 3.7.7.x template readiness (README).

**Tests.** Unit specs beside source; `notification-template-seeder.integration-spec.ts`, `notification-client-binding.spec.ts`, `notifications-vocabulary-drift.spec.ts`; e2e `test/notifications-inbox.e2e-spec.ts`, `test/notifications-preferences.e2e-spec.ts`, `test/notification-jobs.e2e-spec.ts`, `test/notification-transaction.e2e-spec.ts`.

**Start here if you are...** sending a notification from another module: `public-api/index.ts`, `notification-client.module.ts`, README "Public interface"; fixing the inbox: `application/in-app-notification.service.ts`; fixing delivery or retry: `notification-delivery.service.ts`, `notification-retry-policy-evaluator.ts`; adding a notification type or template: the seeders and `seed/templates/`, then `notification-placeholder-validator.ts` rules.

### 4.8 audit

**Purpose.** Platform-wide audit log: records every action by a user or the system so banks can request reports for a period. Real store is a common (not tenant-isolated) Cosmos DB database, container `audit_events`. Source: `src/modules/audit/README.md`, ADR-0030, ADR-0058.

**Owns.** The Cosmos container `audit_events` (document shape in `infrastructure/audit-event-container.config.ts`, repository `infrastructure/audit-events.repository.ts`). The SQL table `audit_outbox` (`AuditOutboxEvent`) is shared: written by every module through `AuditPublisher` (`src/shared/audit/audit-outbox.repository.ts`), drained by this module's relay.

**HTTP.** `api/audit.controller.ts` (`audit`): `GET /api/v1/audit/events` (Search) and `GET /api/v1/audit/events/:auditEventId` (Get). 3.5.10.1/.2 BUILT. 3.5.10.4/.5 (export APIs) are DEFERRED and have no spec pages. Search/detail answer `503 / 7008` until the Cosmos indexes are verified (`pnpm audit:index-policy`).

**Key files.** application: `audit-event-ingestion.service.ts` (validate, sanitize, PII/IP protect, build document, idempotency), `audit-outbox-relay.service.ts`, `audit-dead-letter-monitor.ts`, `audit-dead-letter-replay.service.ts` (`scripts/audit-replay-dead-letters.ts`), `audit.service.ts`, `audit-query.service.ts`, `audit-read-scope-resolver.ts` (uses authorization public-api), `audit-active-retention-policy.ts`, `audit-api-rate-limiter.ts`, `audit-ip-protection.service.ts`, `geoip/` (DB-IP City Lite enrichment). Shared producer-side rules: `src/shared/audit/audit-content-policy.ts`, `audit-event-validator.ts`, `audit-producer-catalogue.ts`.

**Ports and exposure.** `public-api/index.ts` is intentionally empty (`export {}`); other modules publish through the shared `AuditPublisher`/`AuditEventContract`. `AuditModule.register({imports})` is dynamic and global (composition root passes `AuthorizationModule`). Exports `AUDIT_IP_PROTECTION` (shared token, consumed by identity for session IP protection).

**Consumes.** Authorization `public-api` (`authorize()`, `evaluate()`, `getEffectiveAuthorization()`; a contract test blocks any other import); `JobsModule`, `RateLimitModule`; Cosmos via `src/shared/cosmos`.

**Not responsible for.** Deciding what to audit (producers do, per `.claude/rules/logging-and-audit.md`); application logs (shared logging); audit export (deferred).

**Seeders.** None.

**Jobs.** `audit.outbox-relay` (`AUDIT_OUTBOX_JOB.RELAY`), `audit.dead-letter-monitor` (`AUDIT_DEAD_LETTER_MONITOR_JOB`), `audit.geoip-refresh` (`AUDIT_GEOIP_JOB.REFRESH`; GeoIP lookup is off by default, `AUDIT_GEOIP_ENABLED`, ADR-0062).

**Errors.** 7000-7009 (e.g. `7005` range invalid, `7007` archive required, `7008` index not ready).

**ADRs.** 0030, 0031, 0058, 0062, 0044, 0045; rulings `docs/decisions/2026-10-15-notifications-audit-read-apis.md`, `2026-10-19-request-context-ip-geoip.md`.

**Spec pages.** 3.5.10 index (page 90308696); 3.5.10.1-3.5.10.3 (3.5.10.3 Publish Audit Event = `AuditPublisher.publish()`, BUILT, INTERNAL); 3.5.10.4/.5 no spec yet.

**Tests.** Unit specs beside source; `audit-vocabulary-drift.spec.ts`; `test/audit-read.e2e-spec.ts`, `test/audit-dead-letter-replay.integration-spec.ts`; Cosmos target helper `test/support/audit-cosmos-test-target.ts`.

**Start here if you are...** fixing an event not appearing: `src/shared/audit/audit-publisher.ts` then `application/audit-outbox-relay.service.ts` then `audit-event-ingestion.service.ts`; fixing search/detail: `audit-query.service.ts`, `audit-read-scope-resolver.ts`, `audit-event-public-mapper.ts`; adding a new audit event type: `src/shared/audit/audit-producer-catalogue.ts` and the producing module's audit publisher.

## 5\. Adding or changing something: which module and which doc

| If you are adding... | Put it in | Then also update |
| --- | --- | --- |
| A route for an existing spec page | that module's `api/` + `application/` | `docs/api-implementation-status.md` and Confluence 3.5.0; e2e spec in `test/` |
| A call from module A to module B | B's `public-api/index.ts` or a shared port in `src/shared/**` | B's README "Public interface"; boundary lint must pass; ADR-0024 |
| A table | `prisma/schema.prisma` + a new append-only migration (`db-migration` skill) | module README "Tables"; `docs/blueprint/module-ownership.md` if ownership changes |
| An error code | module's `domain/` exception in its band | `docs/blueprint/error-codes.md` |
| Reference data | a module-owned seeder registered in `scripts/seed.ts` | `docs/blueprint/` seeding notes / ADR-0059 |
| A scheduled job | module `application/` using the shared job runner | the README; `JOBS_ENABLED` and per-job flag |

## 6\. Known documentation drift (verify before relying on it)

- The status index total (121 APIs, 113 built) is a dated snapshot (2026-10-26); regenerate counts from the module tables, not from memory.

- The earlier drift notes on `docs/blueprint/module-ownership.md` and the Identity, Authorization, Notifications and Audit READMEs were refreshed on branch `docs/license-dependabot-stale-docs` (PR into `feat/user-management`); they apply once that PR is merged.

## 7\. Not verified

Per-module error ranges come from the min/max in `docs/blueprint/error-codes.md` plus module READMEs, not from every exception file. Port consumers come from searching `@Inject(TOKEN)` and `provide:` bindings. `SALES_ACTOR_PATH` use by sales-crm and `SALES_WORKLOAD_QUERY` come from the README and module wiring only. Some infrastructure file names for approvals and tenants (and `TenantProspectService`) come from READMEs, not directory listings. Three PO decision files (`2026-10-14-authorization-assignments-scopes-rules.md`, `2026-10-16-authorization-identity-batch-2.md`, `2026-10-26-prospect-owner-assignment.md`) were cited from file listings and the sales-crm README but not read in full. Confluence index page IDs are copied from the status index and were not checked against Confluence.
