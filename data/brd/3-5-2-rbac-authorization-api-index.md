---
pageId: "82313218"
title: "3.5.2. RBAC & Authorization API Index"
spaceKey: "MIDAS"
version: 15
lastModified: "2026-12-05T03:50:12.214Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/82313218/3.5.2.+RBAC+Authorization+API+Index"
parentId: "5505026"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.5. API Specification"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2. RBAC & Authorization API Index

|  |
| --- |

> **Info**
>
> **Detailed Authorization specifications published for CTO review.** The 31 catalogued HTTP APIs (of the first 29, 28 are exposed over HTTP this release and 3.5.2.17 Activate Role Assignment is internal only with its HTTP route deferred; 3.5.2.30 is built, with local validation only (PO rulings of 2026-12-05); 3.5.2.31 is deferred by PO ruling E3 of 2026-12-01) and three internal contracts below are published designs. Approval status is given per row (3.5.2.0 §8 and §9; 3.5.2.I3 approved 15 October 2026). Implementation status is in 3.5.0. Read 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]] for source precedence, proposed API limits/error allocations, security policy recommendations and implementation prerequisites. Use the finalized seed permission codes AUTHORIZATION.ASSIGNMENT.CREATE / REVOKE; earlier ROLE.ASSIGN / REVOKE examples are superseded. Current scoped grants are evaluated from persisted state; permission changes do not force Identity logout.

note49d248afb4e8panel\_c1

**Amendment 2026-11-01 (BUILT locally on feat/active-clients; not pushed, not deployed, GitHub CI not run).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md, ADR-0065, ADR-0066). One INTERNAL contract is added, 3.5.2.I4 External Tenant Access (`EXTERNAL_TENANT_ACCESS_PORT`, the tenant access gate), consumed by Identity's guard and login flows; built in slice 2 (commits d54af62 and 84590bd). With it this catalogue is 29 HTTP APIs and 4 internal contracts on that branch; the counts below predate it and the status index (3.5.0) holds the recounted totals. 3.5.2.15 and 3.5.2.17 (section 13) are amended and built (slice 3, commit 0040c56): the invitation port gains a narrow `controlled` option for the bank first user (`BANK_HR_HEAD` at a tenant scope on an `ACTIVE` bank); the tenant hierarchy adapter stays unavailable. See 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Amendment 2026-11-01 (BUILT locally on feat/active-clients; not pushed, not deployed, GitHub CI not run).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md, ADR-0065, ADR-0066). One INTERNAL contract is added, 3.5.2.I4 External Tenant Access (`EXTERNAL_TENANT_ACCESS_PORT`, the tenant access gate), consumed by Identity's guard and login flows; built in slice 2 (commits d54af62 and 84590bd). With it this catalogue is 29 HTTP APIs and 4 internal contracts on that branch; the counts below predate it and the status index (3.5.0) holds the recounted totals. 3.5.2.15 and 3.5.2.17 (section 13) are amended and built (slice 3, commit 0040c56): the invitation port gains a narrow `controlled` option for the bank first user (`BANK_HR_HEAD` at a tenant scope on an `ACTIVE` bank); the tenant hierarchy adapter stays unavailable. See [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

# 1\. Purpose

This page provides the master index of HTTP APIs and internal application contracts owned by the **RBAC & Authorization** module.

The Authorization module is responsible for:

```text
Roles

System and Custom Roles

Permissions

Role-Permission mappings

User-Role assignments

Assignment scopes

Role-assignment rules

Authorization decisions

Frontend capability projection

Authorization configuration metadata
```

The design supports:

```
Multiple roles per user

System-defined permissions

Custom roles

Dynamic role-permission configuration

Tenant / region / branch scopes

Multiple scopes per assignment

Temporary role assignments

Pending role assignments

Role delegation rules

Protected roles

Step-up MFA policy integration

Immediate permission changes

Super Admin Authorization configuration
```

* * *

# 2\. Base Route

All externally exposed Authorization HTTP APIs use:

```
/api/v1/authorization
```

Internal Authorization capabilities should normally be invoked in-process through `AuthorizationService` or a module-level Authorization port.

* * *

# 3\. API Exposure Classification

| API Exposure | Meaning |
| --- | --- |
| `PUBLIC` | Exposed through HTTP for frontend/client consumption |
| `INTERNAL` | Used only by backend modules through an in-process application contract |
| `BOTH` | Available through HTTP for UI/admin use and through an internal application/service contract |

Important:

```
INTERNAL
```

in the current modular monolith means:

```
In-Process
```

not:

```
Internal REST
```

* * *

# 4\. Authorization API & Contract Catalogue

| # | API / Contract | Interface Type | Method | Endpoint / Contract | API Exposure | Primary Consumer | Transport | Purpose |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | List Roles [[3.5.2.1. List Roles API Specification]] | HTTP API | `GET` | `/api/v1/authorization/roles` | `PUBLIC` | Super Admin / Administration UI | HTTP/REST | List system and custom roles |
| 2 | Get Role [[3.5.2.2. Get Role API Specification]] | HTTP API | `GET` | `/api/v1/authorization/roles/{roleId}` | `PUBLIC` | Super Admin / Administration UI | HTTP/REST | Get role details |
| 3 | Create Custom Role [[3.5.2.3. Create Custom Role API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/roles` | `BOTH` | Super Admin / Backend Administration Workflows | HTTP/REST externally; In-Process internally | Create a custom role |
| 4 | Update Role [[3.5.2.4. Update Role API Specification]] | HTTP API + Application Service | `PATCH` | `/api/v1/authorization/roles/{roleId}` | `BOTH` | Super Admin / Backend Administration Workflows | HTTP/REST externally; In-Process internally | Update allowed role metadata |
| 5 | Activate Role [[3.5.2.5. Activate Role API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/roles/{roleId}/activate` | `BOTH` | Super Admin / Backend Administration Workflows | HTTP/REST externally; In-Process internally | Activate an inactive role |
| 6 | Deactivate Role [[3.5.2.6. Deactivate Role API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/roles/{roleId}/deactivate` | `BOTH` | Super Admin / Backend Administration Workflows | HTTP/REST externally; In-Process internally | Deactivate a role |
| 7 | List Permissions [[3.5.2.7. List Permissions API Specification]] | HTTP API | `GET` | `/api/v1/authorization/permissions` | `PUBLIC` | Super Admin / Role Configuration UI | HTTP/REST | List available system-defined permissions |
| 8 | Get Permission [[3.5.2.8. Get Permission API Specification]] | HTTP API | `GET` | `/api/v1/authorization/permissions/{permissionId}` | `PUBLIC` | Super Admin / Role Configuration UI | HTTP/REST | Get permission details |
| 9 | List Role Permissions [[3.5.2.9. List Role Permissions API Specification]] | HTTP API + Application Service | `GET` | `/api/v1/authorization/roles/{roleId}/permissions` | `BOTH` | Super Admin / Backend Modules | HTTP/REST externally; In-Process internally | List permissions currently associated with a role |
| 10 | Grant Permission to Role [[3.5.2.10. Grant Permission to Role API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/roles/{roleId}/permissions` | `BOTH` | Super Admin / Backend Administration Workflows | HTTP/REST externally; In-Process internally | Grant a permission to a role |
| 11 | Revoke Permission from Role [[3.5.2.11. Revoke Permission from Role API Specification]] | HTTP API + Application Service | `DELETE` | `/api/v1/authorization/roles/{roleId}/permissions/{permissionId}` | `BOTH` | Super Admin / Backend Administration Workflows | HTTP/REST externally; In-Process internally | Revoke a permission from a role |
| 12 | Get Role Configuration Summary [[3.5.2.12. Get Role Configuration Summary API Specification]] | HTTP API | `GET` | `/api/v1/authorization/roles/{roleId}/configuration` | `PUBLIC` | Super Admin Portal | HTTP/REST | Return consolidated role configuration |
| 13 | List Users Assigned to Role [[3.5.2.13. List Users Assigned to Role API Specification]] | HTTP API | `GET` | `/api/v1/authorization/roles/{roleId}/users` | `PUBLIC` | Super Admin / Administration UI | HTTP/REST | Return users currently assigned to a role |
| 14 | List User Role Assignments [[3.5.2.14. List User Role Assignments API Specification]] | HTTP API + Application Service | `GET` | `/api/v1/authorization/users/{userId}/role-assignments` | `BOTH` | Administration UI / Backend Modules | HTTP/REST externally; In-Process internally | List roles assigned to a user |
| 15 | Assign Role to User [[3.5.2.15. Assign Role to User API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/users/{userId}/role-assignments` | `BOTH` | Admin UI / Identity / User Management | HTTP/REST externally; In-Process internally | Create permanent, temporary, or pending role assignment |
| 16 | Get Role Assignment [[3.5.2.16. Get Role Assignment API Specification]] | HTTP API + Application Service | `GET` | `/api/v1/authorization/role-assignments/{assignmentId}` | `BOTH` | Administration UI / Backend Modules | HTTP/REST externally; In-Process internally | Get assignment details |
| 17 | Activate Role Assignment [[3.5.2.17. Activate Role Assignment API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/role-assignments/{assignmentId}/activate` | `INTERNAL ONLY THIS RELEASE` | Authorized Workflow / Administrator | HTTP/REST externally; In-Process internally | HTTP deferred this release; trusted Identity activation port only |
| 18 | Revoke Role Assignment [[3.5.2.18. Revoke Role Assignment API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/role-assignments/{assignmentId}/revoke` | `BOTH` | Admin UI / Backend Modules | HTTP/REST externally; In-Process internally | Revoke a role assignment |
| 19 | List Assignment Scopes [[3.5.2.19. List Assignment Scopes API Specification]] | HTTP API + Application Service | `GET` | `/api/v1/authorization/role-assignments/{assignmentId}/scopes` | `BOTH` | Administration UI / Backend Modules | HTTP/REST externally; In-Process internally | List scopes attached to an assignment |
| 20 | Add Assignment Scope [[3.5.2.20. Add Assignment Scope API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/role-assignments/{assignmentId}/scopes` | `BOTH` | Admin UI / Identity / Backend Modules | HTTP/REST externally; In-Process internally | Add platform/tenant/region/branch/self scope |
| 21 | Revoke Assignment Scope [[3.5.2.21. Revoke Assignment Scope API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke` | `BOTH` | Admin UI / Backend Modules | HTTP/REST externally; In-Process internally | Revoke a specific assignment scope |
| 22 | List Role Assignment Rules [[3.5.2.22. List Role Assignment Rules API Specification]] | HTTP API + Application Service | `GET` | `/api/v1/authorization/role-assignment-rules` | `BOTH` | Super Admin / Authorization Module | HTTP/REST externally; In-Process internally | List role-delegation rules |
| 23 | Get Role Assignment Rule [[3.5.2.23. Get Role Assignment Rule API Specification]] | HTTP API + Application Service | `GET` | `/api/v1/authorization/role-assignment-rules/{ruleId}` | `BOTH` | Super Admin / Authorization Module | HTTP/REST externally; In-Process internally | Get one delegation rule |
| 24 | Create Role Assignment Rule [[3.5.2.24. Create Role Assignment Rule API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/role-assignment-rules` | `BOTH` | Super Admin / Backend Administration Workflows | HTTP/REST externally; In-Process internally | Create actor-role → target-role delegation rule |
| 25 | Revoke Role Assignment Rule [[3.5.2.25. Revoke Role Assignment Rule API Specification]] | HTTP API + Application Service | `POST` | `/api/v1/authorization/role-assignment-rules/{ruleId}/revoke` | `BOTH` | Super Admin / Backend Administration Workflows | HTTP/REST externally; In-Process internally | Revoke a delegation rule |
| 26 | Get Authorization Configuration Metadata [[3.5.2.26. Get Authorization Configuration Metadata API Specification]] | HTTP API | `GET` | `/api/v1/authorization/configuration` | `PUBLIC` | Super Admin / Frontend | HTTP/REST | Return controlled Authorization metadata for UI configuration |
| 27 | Get My Effective Capabilities [[3.5.2.27. Get My Effective Capabilities API Specification]] | HTTP API + Application Service | `GET` | `/api/v1/authorization/me/capabilities` | `BOTH` | Frontend / Backend Modules | HTTP/REST externally; In-Process internally | Return effective permissions/scopes for current user |
| 28 | List My Assignable Roles [[3.5.2.28. List My Assignable Roles API Specification]] | HTTP API | `GET` | `/api/v1/authorization/me/assignable-roles` | `PUBLIC` | Frontend (invitation role selector) | HTTP/REST | List the roles the current user may assign for invitation, without general role-catalogue read access |
| 29 | Update Role Permissions [[3.5.2.29. Update Role Permissions API Specification]] | HTTP API | `PATCH` | `/api/v1/authorization/role-permissions` | `PUBLIC` | Super Admin / Capabilities page | HTTP/REST | Grant and revoke several permissions on several roles in one all-or-nothing request (bulk form of 3.5.2.10 and 3.5.2.11) |
| 30 | Update Bank User Access [[3.5.2.30. Update Bank User Access API Specification]] | HTTP API | `PUT` | `/api/v1/tenants/{tenantId}/users/{userId}/access` | `PUBLIC` | Bank HR Admin web application (Edit Access) | HTTP/REST | Replace the complete bank role and scope plan of one bank user in one transaction. Approved design, not implemented (PO, 2026-11-23) |
| 31 | Change Roles for Many Bank Users [[3.5.2.31. Change Roles for Many Bank Users API Specification]] | HTTP API | `POST` | `/api/v1/tenants/{tenantId}/users/role-changes` | `PUBLIC` | Bank HR Admin web application (bulk Add role / Remove role) | HTTP/REST | Add or remove tenant-wide bank roles for up to 100 users in one all-or-nothing call. Approved design, not implemented (PO, 2026-11-23) |
| 32 | Authorize Operation [[3.5.2.I1. Authorize Operation Contract Specification]] | Application Contract | — | `AuthorizationService.authorize()` | `INTERNAL` | Backend Modules | In-Process | Evaluate runtime permission/scope/policy decision |
| 33 | Validate Role Assignment [[3.5.2.I2. Validate Role Assignment Contract Specification]] | Application Contract | — | `AuthorizationService.validateRoleAssignments()` | `INTERNAL` | Identity / User Management / Backend Modules | In-Process | Validate requested role assignment and scope |
| 34 | Evaluate Authorization [[3.5.2.I3. Evaluate Authorization Contract Specification]] | Application Contract | — | `AuthorizationService.evaluate()` | INTERNAL | Audit / Backend Modules | In-Process | Same decision as authorize() without publication, writes or session renewal; advisory response shaping; execution calls authorize(). |

* * *

# 5\. Roles APIs

```
GET   /api/v1/authorization/roles

GET   /api/v1/authorization/roles/{roleId}

POST  /api/v1/authorization/roles

PATCH /api/v1/authorization/roles/{roleId}

POST  /api/v1/authorization/roles/{roleId}/activate

POST  /api/v1/authorization/roles/{roleId}/deactivate
```

These support:

```
System-role visibility

Custom-role creation

Role metadata management

Protected-role visibility

Role lifecycle management
```

* * *

# 6\. Permission APIs

```
GET /api/v1/authorization/permissions

GET /api/v1/authorization/permissions/{permissionId}
```

Permissions are system-defined.

Super Admin may:

```
View permissions

Assign permissions to roles

Revoke permissions from roles
```

but does not create arbitrary new permission definitions through the normal portal.

Therefore the initial design intentionally excludes:

```
POST /authorization/permissions

DELETE /authorization/permissions/{permissionId}
```

* * *

# 7\. Role-Permission Configuration APIs

```
GET /api/v1/authorization/roles/{roleId}/permissions

POST /api/v1/authorization/roles/{roleId}/permissions

DELETE /api/v1/authorization/roles/{roleId}/permissions/{permissionId}

PATCH /api/v1/authorization/role-permissions
```

These are core Super Admin configuration capabilities.

Example:

```
BANK_HR_HEAD

Current:
USER.READ
USER.INVITE

Super Admin adds:
REPORT.READ
```

Flow:

```
Grant permission
        ↓
role_permissions updated
        ↓
roles.permission_version++
        ↓
Authorization state/cache invalidated
        ↓
Change takes effect without logout
```

* * *

# 8\. Role Configuration Summary

```
GET /api/v1/authorization/roles/{roleId}/configuration
```

Purpose:

```
Provide one consolidated read model for the Super Admin role-configuration screen.
```

It may include:

```
Role metadata

Role category

Role origin

Role status

Protected flag

Assigned permissions

Permission security metadata

Assignable target roles

Role-assignment rules

Current assignment/user counts
```

This is a read model.

Underlying writes continue through resource-specific application services/APIs.

* * *

# 9\. Users Assigned to Role

```
GET /api/v1/authorization/roles/{roleId}/users
```

Useful for:

```
Role impact analysis

Role deactivation preparation

Permission-change impact analysis
```

The result should preserve relevant assignment and scope context.

* * *

# 10\. User Role Assignment APIs

```
GET  /api/v1/authorization/users/{userId}/role-assignments

POST /api/v1/authorization/users/{userId}/role-assignments

GET  /api/v1/authorization/role-assignments/{assignmentId}

POST /api/v1/authorization/role-assignments/{assignmentId}/activate

POST /api/v1/authorization/role-assignments/{assignmentId}/revoke
```

These support:

```
Multiple roles per user

Permanent assignments

Temporary assignments

Future valid_from

valid_until

PENDING assignments

Custom roles

Invitation-originated assignments

Administrative assignments

Temporary delegation
```

* * *

# 11\. Assignment Scope APIs

```
GET /api/v1/authorization/role-assignments/{assignmentId}/scopes

POST /api/v1/authorization/role-assignments/{assignmentId}/scopes

POST /api/v1/authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke
```

Supported scope types:

```
PLATFORM

TENANT

REGION

BRANCH

SELF
```

* * *

# 12\. Role Assignment Rule APIs

```
GET /api/v1/authorization/role-assignment-rules

GET /api/v1/authorization/role-assignment-rules/{ruleId}

POST /api/v1/authorization/role-assignment-rules

POST /api/v1/authorization/role-assignment-rules/{ruleId}/revoke
```

These configure:

```
Which actor role may assign which target role

+

Under what scope relationship
```

A security-semantic change should normally be modeled as:

```
Revoke old rule

+

Create replacement rule
```

rather than silently mutating the existing rule.

* * *

# 13\. Authorization Configuration Metadata

```
GET /api/v1/authorization/configuration
```

Purpose:

```
Expose controlled Authorization metadata required by administration/frontend screens.
```

Potential response areas:

```
Role categories

Role origins

Role statuses

Scope types

Scope rules

Assignment statuses

Assignment source types
```

The API should expose a deliberate frontend contract, not arbitrary backend constant reflection.

* * *

# 14\. Get My Effective Capabilities

```
GET /api/v1/authorization/me/capabilities
```

Purpose:

```
Provide current user's effective Authorization capabilities for frontend UX.
```

Possible response content:

```
Permissions

Applicable scopes

Relevant capability metadata
```

Frontend uses this for:

```
Navigation

Views

Buttons

CTAs

Row actions
```

Backend Authorization remains authoritative.

* * *

# 14A. List My Assignable Roles

```
GET /api/v1/authorization/me/assignable-roles?purpose=INVITATION
```

Purpose:

```
Populate invitation-role selection from current delegation authority without granting general role-catalogue read access.
```

Requires USER.INVITE for purpose=INVITATION; AUTHORIZATION.ROLE.READ is not required. Send User Invitation revalidates every selected role and scope. See

3.5.2.28 List My Assignable Roles [[3.5.2.28. List My Assignable Roles API Specification]]

3.5.2.29 Update Role Permissions [[3.5.2.29. Update Role Permissions API Specification]]

# 15\. Internal Authorization Contract — `authorize()`

Conceptually:

```
authorize(
  request: AuthorizationRequest
): Promise<AuthorizationDecision>
```

API Exposure:

```
INTERNAL
```

Primary consumers:

```
Identity

Tenant Management

User Management

Data APIs

Other protected backend modules
```

Transport:

```
In-Process
```

Purpose:

```
Determine whether the authenticated actor may perform the requested operation against the requested resource.
```

Evaluation may include:

```
Required permission

Active role assignments

Role status

Role-permission mappings

Permission status

Applicable scope

Requested resource scope

Protected-role/security policy

Step-up MFA requirement
```

Possible results:

```
ALLOW

DENY

STEP_UP_MFA_REQUIRED

PENDING_APPROVAL
```

* * *

# 16\. Internal Authorization Contract — `validateRoleAssignments()`

Conceptually:

```
validateRoleAssignments(
  request: RoleAssignmentValidationRequest
): Promise<RoleAssignmentValidationResult>
```

API Exposure:

```
INTERNAL
```

Primary consumers:

```
Identity InvitationService

User Management

Authorization administration workflows
```

Transport:

```
In-Process
```

Purpose:

```
Validate requested role assignment before creation.
```

Checks include:

```
Actor permission

Target role

Role-assignment rule

Requested scope

Actor scope

Target-role status

Protected-role policy
```

* * *

# 16A. Internal Authorization Contract — `evaluate()`

```typescript
evaluate(request: AuthorizationRequest): Promise<AuthorizationDecision>
```

INTERNAL; in-process; consumed by Audit and backend modules. Returns the same decision as Authorize Operation without publication, writes or session renewal.

`evaluate()` is advisory. `authorize()` is authoritative for executing the protected operation: before executing it, the caller calls `authorize()` and acts only on that result. An earlier evaluation cannot override a later DENY, STEP\_UP\_MFA\_REQUIRED or PENDING\_APPROVAL decision, or a dependency failure (AuthorizationUnavailableError, 503/2020).

See 3.5.2.I3 Evaluate Authorization [[3.5.2.I3. Evaluate Authorization Contract Specification]].

# 17\. Internal vs Public Invocation Rule

For APIs marked:

```
BOTH
```

the external path is:

```
Frontend
    ↓ HTTP/REST
Controller
    ↓
Authorization Application Service
```

while internal modules use:

```
Backend Module
    ↓
Port / Application Service
    ↓
Authorization Module
```

Backend modules should not call the application's own Authorization HTTP endpoints.

Example:

```
Identity
    ↓
AuthorizationPort
    ↓
AuthorizationService.validateRoleAssignments()
```

not:

```
Identity
    ↓ HTTP
POST /authorization/role-assignments/validate
```

* * *

# 18\. Future Microservice Evolution

Current:

```
Identity
    ↓ In-Process
AuthorizationPort
    ↓
AuthorizationService
```

Future:

```
Identity Service
    ↓
Internal Service API / RPC
    ↓
Authorization Service
```

The business contract should remain stable.

Only the transport changes.

This is why `Interface Type`, `API Exposure`, and `Transport` are documented separately.

* * *

# 19\. Super Admin Portal Coverage

The HTTP API catalogue supports future Super Admin customization/configuration.

## Role Customization

```
List roles

View role

Create custom role

Update role

Activate/deactivate role
```

## Permission Configuration

```
View available permissions

View role permissions

Grant permission

Revoke permission
```

## Delegation Configuration

```
View role-assignment rules

Create assignment rule

Revoke assignment rule
```

## Impact / Administration

```
View role configuration summary

View users assigned to role

View user assignments

View assignment scopes
```

## User Authorization Administration

```
Assign role

Activate role assignment

Revoke role assignment

Add scope

Revoke scope
```

* * *

# 20\. Runtime-Critical Authorization Capabilities

The following are the minimum capabilities required for initial application Authorization:

```
INTERNAL

AuthorizationService.authorize()

AuthorizationService.validateRoleAssignments()
```

and:

```
PUBLIC / BOTH

GET /authorization/me/capabilities

POST /authorization/users/{userId}/role-assignments

POST /authorization/role-assignments/{assignmentId}/revoke

POST /authorization/role-assignments/{assignmentId}/scopes

POST /authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke
```

The initial:

```
roles

permissions

role_permissions

role_assignment_rules
```

may be seeded through controlled migrations before the Super Admin customization APIs are implemented.

* * *

# 21\. Permission-Based API Protection

Authorization APIs themselves should be permission-protected.

Examples:

```
Create Custom Role
    → AUTHORIZATION.ROLE.CREATE

Update Role
    → AUTHORIZATION.ROLE.UPDATE

Grant Permission
    → AUTHORIZATION.PERMISSION.GRANT

Revoke Permission
    → AUTHORIZATION.PERMISSION.REVOKE

Assign Role
    → AUTHORIZATION.ASSIGNMENT.CREATE

Revoke Role Assignment
    → AUTHORIZATION.ASSIGNMENT.REVOKE
```

The exact permission catalogue should be finalized while detailed API specifications are written.

Normal application code should not rely on:

```
if role == SUPER_ADMIN
```

except where protected-role policy explicitly requires special handling.

* * *

# 22\. Step-Up MFA

If an administrative permission has:

```
requires_step_up_mfa = true
```

the flow becomes:

```
Authenticate
        ↓
Authorize permission
        ↓
Validate scope / rule / policy
        ↓
Step-up MFA required?
        │
        ├── No → execute
        │
        └── Yes
              ↓
        Identity MFA assurance
              ↓
        execute
```

MFA success does not replace Authorization.

* * *

# 23\. Detailed API / Contract Specification Template

Each Authorization specification should contain:

```
API / Contract Name

Purpose

Interface Type

API Exposure

Primary Consumer

Transport

HTTP Method
    → where applicable

Endpoint
    → where applicable

Application Contract / Method
    → where applicable

Authentication Requirement

Authorization Requirement

Required Permission

Applicable Scope

Role Assignment Rule Requirement

Protected-Role Consideration

Step-Up MFA Requirement

Request Headers
    → HTTP only

Path Parameters
    → where applicable

Query Parameters
    → where applicable

Request Body / Input Contract

Field Validation

Business Validation

Authorization Flow

Processing Flow

Entities Used

Configuration Used

Utilities / Services Used

Transaction Boundary

Success Response / Return Contract

Error Responses / Failure Contract

Audit Events

Permission-Version Impact

Authorization-State / Cache Impact

Idempotency

Concurrency Considerations

Security Considerations

Developer Guidelines

Example Request / Invocation

Example Response / Result
```

* * *

# 24\. Final Authorization Index

```
3.5.2.1  List Roles

3.5.2.2  Get Role

3.5.2.3  Create Custom Role

3.5.2.4  Update Role

3.5.2.5  Activate Role

3.5.2.6  Deactivate Role

3.5.2.7  List Permissions

3.5.2.8  Get Permission

3.5.2.9  List Role Permissions

3.5.2.10 Grant Permission to Role

3.5.2.11 Revoke Permission from Role

3.5.2.12 Get Role Configuration Summary

3.5.2.13 List Users Assigned to Role

3.5.2.14 List User Role Assignments

3.5.2.15 Assign Role to User

3.5.2.16 Get Role Assignment

3.5.2.17 Activate Role Assignment

3.5.2.18 Revoke Role Assignment

3.5.2.19 List Assignment Scopes

3.5.2.20 Add Assignment Scope

3.5.2.21 Revoke Assignment Scope

3.5.2.22 List Role Assignment Rules

3.5.2.23 Get Role Assignment Rule

3.5.2.24 Create Role Assignment Rule

3.5.2.25 Revoke Role Assignment Rule

3.5.2.26 Get Authorization Configuration Metadata

3.5.2.27 Get My Effective Capabilities

3.5.2.28 List My Assignable Roles

3.5.2.29 Update Role Permissions

3.5.2.30 Update Bank User Access

3.5.2.31 Change Roles for Many Bank Users

Internal Application Contracts

3.5.2.I1 Authorize Operation

3.5.2.I2 Validate Role Assignment
3.5.2.I3 Evaluate Authorization
```

* * *

# 25\. Summary

```
Authorization HTTP APIs:
31

Internal Authorization Contracts:
3

Base Route:
/api/v1/authorization

Public Frontend/Admin APIs:
Yes

Internal Module Contracts:
Yes

Mixed Capability:
Supported through BOTH classification

Internal Transport in Modular Monolith:
In-Process

Future Microservice Transport:
Internal Service API / RPC

Super Admin Customization:
Supported

Runtime Authorization:
Supported

Frontend Capability Projection:
Supported
```

31 catalogued HTTP APIs (29 existing plus the approved-design bank APIs 3.5.2.30 and 3.5.2.31, the latter deferred by PO ruling E3 of 2026-12-01); of the first 29, 28 are exposed over HTTP this release (Activate Role Assignment, 3.5.2.17, is deferred); three internal contracts I1, I2 and I3.

# Published detailed specifications

All pages include a native table of contents and endpoint-specific validation, permissions, scope, lifecycle, transaction, concurrency, audit, examples and acceptance criteria. Internal I1/I2/I3 use in-process contracts; no new public authorize/validate/evaluate endpoint is added. The existing deprecated POST /authorization/check remains until its agreed removal (decision 9, 14 October 2026).

| Number | Specification | Status |
| --- | --- | --- |
| 3.5.2.0 | 3.5.2.0. Authorization API Contract Decisions and Review Findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]] | Mixed — §8 and §9 approved 15 October 2026; other proposals keep review status |
| 3.5.2.1 | 3.5.2.1. List Roles API Specification [[3.5.2.1. List Roles API Specification]] | Published draft — awaiting CTO review |
| 3.5.2.2 | 3.5.2.2. Get Role API Specification [[3.5.2.2. Get Role API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.3 | 3.5.2.3. Create Custom Role API Specification [[3.5.2.3. Create Custom Role API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.4 | 3.5.2.4. Update Role API Specification [[3.5.2.4. Update Role API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.5 | 3.5.2.5. Activate Role API Specification [[3.5.2.5. Activate Role API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.6 | 3.5.2.6. Deactivate Role API Specification [[3.5.2.6. Deactivate Role API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.7 | 3.5.2.7. List Permissions API Specification [[3.5.2.7. List Permissions API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.8 | 3.5.2.8. Get Permission API Specification [[3.5.2.8. Get Permission API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.9 | 3.5.2.9. List Role Permissions API Specification [[3.5.2.9. List Role Permissions API Specification]] | Published draft — awaiting CTO review |
| 3.5.2.10 | 3.5.2.10. Grant Permission to Role API Specification [[3.5.2.10. Grant Permission to Role API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.11 | 3.5.2.11. Revoke Permission from Role API Specification [[3.5.2.11. Revoke Permission from Role API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.12 | 3.5.2.12. Get Role Configuration Summary API Specification [[3.5.2.12. Get Role Configuration Summary API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.13 | 3.5.2.13. List Users Assigned to Role API Specification [[3.5.2.13. List Users Assigned to Role API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.14 | 3.5.2.14. List User Role Assignments API Specification [[3.5.2.14. List User Role Assignments API Specification]] | Approved with corrections — 3.5.2.0 §8 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.15 | 3.5.2.15. Assign Role to User API Specification [[3.5.2.15. Assign Role to User API Specification]] | Approved with corrections — 3.5.2.0 §8 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.16 | 3.5.2.16. Get Role Assignment API Specification [[3.5.2.16. Get Role Assignment API Specification]] | Approved with corrections — 3.5.2.0 §8 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.17 | 3.5.2.17. Activate Role Assignment API Specification [[3.5.2.17. Activate Role Assignment API Specification]] | HTTP deferred this release; internal activation remains required |
| 3.5.2.18 | 3.5.2.18. Revoke Role Assignment API Specification [[3.5.2.18. Revoke Role Assignment API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.19 | 3.5.2.19. List Assignment Scopes API Specification [[3.5.2.19. List Assignment Scopes API Specification]] | Approved with corrections — 3.5.2.0 §8 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.20 | 3.5.2.20. Add Assignment Scope API Specification [[3.5.2.20. Add Assignment Scope API Specification]] | Approved with corrections — 3.5.2.0 §8 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.21 | 3.5.2.21. Revoke Assignment Scope API Specification [[3.5.2.21. Revoke Assignment Scope API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.22 | 3.5.2.22. List Role Assignment Rules API Specification [[3.5.2.22. List Role Assignment Rules API Specification]] | Approved with corrections — 3.5.2.0 §8 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.23 | 3.5.2.23. Get Role Assignment Rule API Specification [[3.5.2.23. Get Role Assignment Rule API Specification]] | Approved with corrections — 3.5.2.0 §8 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.24 | 3.5.2.24. Create Role Assignment Rule API Specification [[3.5.2.24. Create Role Assignment Rule API Specification]] | Approved with corrections — 3.5.2.0 §8 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.25 | 3.5.2.25. Revoke Role Assignment Rule API Specification [[3.5.2.25. Revoke Role Assignment Rule API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.26 | 3.5.2.26. Get Authorization Configuration Metadata API Specification [[3.5.2.26. Get Authorization Configuration Metadata API Specification]] | Approved with corrections — 3.5.2.0 §9 (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.27 | 3.5.2.27. Get My Effective Capabilities API Specification [[3.5.2.27. Get My Effective Capabilities API Specification]] | Published draft — awaiting CTO review |
| 3.5.2.28 | 3.5.2.28. List My Assignable Roles API Specification [[3.5.2.28. List My Assignable Roles API Specification]] | Published development specification; implementation tracked in 3.5.0 |
| 3.5.2.29 | 3.5.2.29. Update Role Permissions API Specification [[3.5.2.29. Update Role Permissions API Specification]] | Published development specification; implementation tracked in 3.5.0 |
| 3.5.2.30 | 3.5.2.30. Update Bank User Access API Specification [[3.5.2.30. Update Bank User Access API Specification]] | PUT /api/v1/tenants/{tenantId}/users/{userId}/access — PUBLIC; Built (PO rulings 2026-12-05, decision record docs/decisions/2026-12-05-bank-user-access-and-profile.md); local validation only; status in 3.5.0 |
| 3.5.2.31 | 3.5.2.31. Change Roles for Many Bank Users API Specification [[3.5.2.31. Change Roles for Many Bank Users API Specification]] | POST /api/v1/tenants/{tenantId}/users/role-changes — PUBLIC; DEFERRED (PO ruling E3, 2026-12-01): not built in this release; the approved design is kept, decisions 3.5.4.0.1 |
| 3.5.2.I1 | 3.5.2.I1. Authorize Operation Contract Specification [[3.5.2.I1. Authorize Operation Contract Specification]] | Published draft — awaiting CTO review |
| 3.5.2.I2 | 3.5.2.I2. Validate Role Assignment Contract Specification [[3.5.2.I2. Validate Role Assignment Contract Specification]] | Published draft — awaiting CTO review |
| 3.5.2.I3 | 3.5.2.I3. Evaluate Authorization Contract Specification [[3.5.2.I3. Evaluate Authorization Contract Specification]] | Approved contract (15 October 2026); implementation tracked in 3.5.0 |
| 3.5.2.I4 | 3.5.2.I4. External Tenant Access Contract Specification [[3.5.2.I4. External Tenant Access Contract Specification]] | BUILT locally (slice 2, commits d54af62 and 84590bd); not pushed, not deployed, GitHub CI not run; INTERNAL, `EXTERNAL_TENANT_ACCESS_PORT` |
