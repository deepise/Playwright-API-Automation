---
pageId: "5505026"
title: "3.5. API Specification"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-10-18T13:02:40.001Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/5505026/3.5.+API+Specification"
parentId: "5079051"
rootPageId: "5079051"
depth: 1
ancestors: ["3. Backend Platform"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5. API Specification

## 18 October 2026 — authoritative Tenant, Sales CRM and Approvals contracts

The detailed indexes below supersede conflicting historical examples on this page: no two-digit tenant-code exhaustion, arbitrary public POST /approvals payload, role-from-token approval authority, or asynchronous APPROVED-but-not-applied CRM change. The old module examples are historical only. Prospect creation uses the Sales route, creates one immutable TEN- bank code and does not provision a live tenant.

3.5.4 Tenant APIs [[3.5.4. Tenant Management API Index]] · 3.5.11 Sales CRM APIs [[3.5.11. Sales CRM API Index]] · 3.5.12 Approvals APIs [[3.5.12. Approvals API Index]] · 3.6.4 Tenant models [[3.6.4. Tenant Management Data Model]] · 3.6.11 CRM models [[3.6.11. Sales CRM Data Model]] · 3.6.12 Approvals models [[3.6.12. Approvals Data Model]] · approved decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]].

> **Info**
>
> **Historical implementation snapshot (**2026-09-04

# Historical contract notice

The older Identity code allocations and 11xx–13xx ranges on this implementation snapshot are historical where they conflict with the current numbered 3.5.1.x specifications and linked shared error catalogue. Preserve historical allocations; do not implement them as the current contract or infer that newer specifications are implemented. The same applies to Identity and Health behavior below. Current configured defaults are 10-minute access tokens and 30-day refresh tokens, rather than 8 hours and 7 days; refresh tokens remain subject to session validity and revocation. Only /health/live and /health/ready are public; /health requires authentication. GET /api/v1/identity/me follows 3.5.1.19 and carries no role or privilege data. Change Password revokes every session, including the current one. The current Identity surface is the 3.5.1 Identity API index [[3.5.1. Identity & Authentication API Index]].

* * *

- API standards

- Authentication mechanisms

- Error codes

- Versioning strategy

    Brownbox / InsightBox — REST API Specification

> Generated from the code (controllers + DTOs) on 2026-09-04. This documents the API surface as
> actually implemented. Snapshot of the `feat/identity-authentication` branch.

## Contents

1. Conventions — base URL, auth, RBAC, errors, paging, validation

2. API inventory — what's done, by module

3. Identity · Users · Authorization ·
    Organizations · Tenants · Approvals ·
    Audit · Notifications · Health

4. Workflows & flowcharts

* * *

## Conventions

### Base URL & versioning

- All module routes are under `/api/v1` (`setGlobalPrefix('api')` + URI versioning, default version `1`).

- **Health** routes are the exception: version-neutral and outside the prefix — `/health…`, no `/api/v1`.

### Authentication

- Auth is a **Bearer JWT**: `Authorization: Bearer <accessToken>`.

- A token is obtained via the two-step login (`POST /identity/login` → `POST /identity/verify-otp`);
    see the Login workflow. The access token lasts 8h, the refresh token 7 days.

- A global `JwtAuthGuard` (registered as `APP_GUARD`) protects **every** route by default. A route is
    open only if it carries `@Public()`. The guard verifies the token signature/expiry **and** that the
    backing session row is still live and inside its idle window — so logout, revocation, tenant
    suspension and role changes take effect on an already-issued token.

### Authorization (RBAC)

- Protected routes declare `@RequirePrivileges('scope:action')`. The guard checks the privileges
    embedded in the caller's JWT via `PrivilegeResolverService.satisfies`; a mismatch is **HTTP 403,**
    **appCode 2001** (`InsufficientPrivilegeException`).

- **Downline data-scoping (users module):** having the privilege lets you into a `/users` endpoint,
    but you only see and act on users within your **reporting downline**. **Super Admin is the sole**
    **bypass**; every other role (including Bank Tech Admin) is downline-scoped. An out-of-downline
    target is reported as **404 (not found)** so the boundary leaks no ids.

### Error contract

Every error response has this exact shape (ADR-0035):

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "3001",
  "message": "No user exists with id \"…\".",
  "traceId": "a1b2c3d4-…",
  "data": []
}
```

- `appCode` — stable 4-digit application code (branch on this, not on `message`). `data` carries
    per-field validation messages for `0001`, and is otherwise empty (a few business codes put extra
    context here, e.g. how many users still hold a role).

- `traceId` is echoed on the `x-correlation-id` response header.

**System codes:** `0000` uncategorized · `0001` validation failed (400) · `0002` route not found (404) ·
`0003` payload too large (413).

**Module ranges:** `1xxx` identity · `2xxx` authorization · `3xxx` users · `4xxx` tenants ·
`5xxx` approvals · `6xxx` notifications · `7xxx` audit · `8xxx` organizations. The full catalog is in
[docs/blueprint/error-codes.md](blueprint/error-codes.md); the codes each endpoint can raise are listed
per-endpoint below.

### Paged responses

List endpoints return an envelope, not a bare array (unless noted):

```json
{ "items": [ … ], "total": 123, "limit": 50, "offset": 0 }
```

The notifications inbox adds `unreadCount`. Bare-array responses (no envelope): `GET /authorization/roles`,
`GET /authorization/privileges`, `GET /organizations`, `GET /tenants`, `GET /identity/sessions`.

### Request validation

A global `ValidationPipe` runs with `whitelist + forbidNonWhitelisted` (an unknown body/query field →
**400**) and `transform: true` (query/param values coerced to the DTO's declared types). Field-level
rules below come from `class-validator` decorators.

### Rate limiting

A global throttler applies. The public identity endpoints carry tighter per-route limits (noted where
relevant). Health is exempt.

* * *

## API inventory

**48 endpoints across 9 modules — all implemented.**

| Module | Base path | Endpoints | Auth |
| --- | --- | --- | --- |
| Identity | `/api/v1/identity` | 17 (login, 2FA, sessions, password, invitation, login-audit) | mostly public (pre-login) + a few authenticated |
| Users | `/api/v1/users` | 9 (directory, invite, lifecycle, role assignment) | authenticated + privileges + downline scope |
| Authorization | `/api/v1/authorization` | 6 (role CRUD, privileges, access check) | authenticated + privileges |
| Organizations | `/api/v1/organizations` | 5 (org-tree masters CRUD) | authenticated + `masters:*` |
| Tenants | `/api/v1/tenants` | 3 (platform tenant registry) | authenticated + `tenants:*` (platform only) |
| Approvals | `/api/v1/approvals` | 5 (maker-checker) | authenticated + `approvals:*` |
| Audit | `/api/v1/audit-logs` | 2 (read trail) | authenticated + `audit:view` |
| Notifications | `/api/v1/notifications` | 5 (send + inbox) | authenticated (+ `masters:edit` to send) |
| Health | `/health` | 3 (live, ready, overview) | public |

* * *

## Module: Identity

`@Controller('identity')` → `/api/v1/identity`. Handles login, two-factor (email OTP), sessions,
password lifecycle, invitation acceptance, and the login-audit trail. Responses are plain DTOs.

### Authentication & 2FA

#### `POST /identity/login` — begin login *(public, 200)*

Verifies email + password and opens a 2FA challenge. **Never returns tokens.** Rate limit 10/60s.

Request `LoginDto`:

| field | type | required | rules |
| --- | --- | --- | --- |
| `email` | string | ✅ | `@IsEmail`, ≤256 |
| `password` | string | ✅ | non-empty, ≤128 |
| `rememberMe` | boolean | optional | defaults false |

Response `OtpChallengeResponseDto`: `challengeToken: string`, `challengeExpiresInSeconds: number`,
`otpResendAvailableInSeconds: number`, `maskedEmail: string`.

Errors: `1001` invalid credentials (401) · `1002` disabled (403) · `1003` locked (423) · `1004` inactive
(403) · `1005` no role (403) · `0001` validation.

#### `POST /identity/verify-otp` — complete 2FA, issue session *(public, 200)*

Verifies the emailed code and issues the authenticated session. **The only place the plaintext refresh**
**token is shown.** Rate limit 20/60s.

Request `VerifyOtpDto`: `challengeToken: string` (non-empty, ≤256), `code: string` (`@Matches /^\\d{4,10}$/`).

Response `SessionResponseDto`: `accessToken: string`, `refreshToken: string`, `tokenType: 'Bearer'`,
`expiresInSeconds: number`, `mustChangePassword: boolean`, `activeRoleKey: string`, `activeRoleName: string`,
`privileges: string[]`.

Errors: `1101` challenge invalid (401) · `1102` OTP expired (410) · `1103` OTP wrong — carries attempts
remaining (401) · `1104` attempts exhausted (401) · `0001`.

#### `POST /identity/resend-otp` — new code *(public, 200)*

Issues a fresh code for an open challenge, invalidating the previous one (available 30s after the last
send). Rate limit 10/60s.

Request `ResendOtpDto`: `challengeToken: string`. Response `OtpChallengeResponseDto` (as login).
Errors: `1101` · `1105` resend too soon / allowance exhausted (429) · `0001`.

#### `POST /identity/refresh` — rotate session *(public, 200)*

Exchanges a refresh token for a new session, rotating **both** tokens. Re-presenting the old refresh
token is treated as theft and revokes the whole rotation chain. Rate limit 30/60s.

Request `RefreshSessionDto`: `refreshToken: string`. Response `SessionResponseDto` (as verify-otp).
Errors: `1202` session revoked/rotated (401) · `0001`.

### Session self-management *(all authenticated, no special privilege)*

#### `GET /identity/me` *(200)*

Returns the caller and the privileges their token carries. Response `PrincipalResponseDto`:
`subjectId`, `tenantId`, `sessionId`, `activeRoleKey`, `activeRoleLevel: number`, `privileges: string[]`.

#### `POST /identity/logout` *(204)*

Revokes only the current session (other devices stay signed in). No body.

#### `POST /identity/logout-all` *(200)*

Revokes every live session the caller holds. Response `LogoutAllResponseDto`: `revokedCount: number`.

#### `GET /identity/sessions` *(200)*

Lists the caller's live sessions, flagging the current one. Response `SessionSummaryResponseDto[]` (bare
array): `sessionId`, `ipAddress|null`, `browser|null`, `device|null`, `os|null`, `issuedAt: Date`,
`lastActiveAt: Date`, `isCurrent: boolean`.

#### `DELETE /identity/sessions/:sessionId` *(204)*

Revokes one of the caller's own sessions. A session owned by anyone else reports **not found** (no
existence disclosure).

#### `POST /identity/change-password` *(204)*

Changes the signed-in user's own password; requires the current password. Signs out all **other**
devices, keeps this one. Rate limit 10/60s.
Request `ChangePasswordDto`: `currentPassword: string`, `newPassword: string` (each non-empty, ≤128;
complexity enforced server-side). Errors: `1305` current password wrong (401) · `1301` policy (422) ·
`1302` reused (422) · `0001`.

### Password reset *(public)*

#### `GET /identity/password-policy` *(public, 200)*

Reports password complexity rules for client display. Response `PasswordPolicyResponseDto`: `minLength`,
`maxLength`, `requireUppercase`, `requireLowercase`, `requireDigit`, `requireSpecial`, `historyDepth`,
`blockFirstName` (all typed), `rules: string[]`.

#### `POST /identity/forgot-password` *(public, 200)*

Emails a one-time reset link. **Always** reports success regardless of whether the address exists (no
account enumeration). Rate limit 5/60s.
Request `ForgotPasswordDto`: `email` (`@IsEmail`, ≤256). Response `ForgotPasswordResponseDto`:
`message: string`, `expiresInSeconds: number`.

#### `POST /identity/reset-password/validate` *(public, 200)*

Checks a reset link is usable **without consuming it**. Rate limit 20/60s.
Request `ValidateResetTokenDto`: `resetToken: string` (≤512). Response `ResetTokenValidationResponseDto`:
`valid: true`, `maskedEmail: string`, `expiresInSeconds: number`. Errors: `1303` invalid (401) · `1304`
expired (410).

#### `POST /identity/reset-password` *(public, 204)*

Consumes the link, sets the new password, and revokes every session. Rate limit 10/60s.
Request `ResetPasswordDto`: `resetToken: string` (≤512), `newPassword: string` (≤128). Errors: `1303` ·
`1304` · `1301` · `1302` · `0001`.

### Invitation acceptance *(public)*

#### `POST /identity/accept-invitation/validate` *(public, 200)*

Checks an invitation link is usable, without consuming it. Rate limit 20/60s.
Request `ValidateInvitationDto`: `invitationToken: string` (≤512). Response
`InvitationValidationResponseDto`: `valid: true`, `maskedEmail: string`, `expiresInSeconds: number`.

#### `POST /identity/accept-invitation` *(public, 204)*

Sets an invited user's **first** password and activates the account in one write. Rate limit 10/60s.
Request `AcceptInvitationDto`: `invitationToken: string` (≤512), `newPassword: string` (≤128).
Errors: `1306` already set up (409) · `1301` · `1302` · `0001`.

### Audit

#### `GET /identity/login-audit` — *(auth,* `audit:view`, 200)

One page of the caller's tenant's authentication trail, newest first (scoped to own tenant).
Query `LoginAuditQueryDto` (all optional): `userId` (UUID), `eventType` (one of `login_success`,
`login_failure`, `otp_sent`, `otp_verified`, `otp_failed`, `account_locked`, `logout`,
`token_refreshed`, `session_expired`, `session_revoked`, `password_reset_requested`,
`password_reset_completed`, `password_changed`), `outcome` (`success|failure`), `email`, `from` (Date,
inclusive), `until` (Date, exclusive), `limit` (1–200, default 50), `offset` (≥0, default 0).
Response `LoginAuditPageResponseDto` (envelope) of `LoginAuditEntryResponseDto`: `id`, `eventType`,
`outcome`, `failureReason|null`, `userId|null`, `emailAttempted|null`, `sessionId|null`,
`roleKeyAtLogin|null`, `otpStatus|null`, `actorUserId|null`, `ipAddress|null`, `userAgent|null`,
`requestTraceId|null`, `createdAt: Date`.

* * *

## Module: Users

`@Controller('users')` → `/api/v1/users`. All authenticated; all `/users` reads and actions are
**downline-scoped** (Super Admin bypasses).

#### `GET /users` — list directory *(*`users:view`, 200)

One page of the caller's tenant directory, restricted to their reporting downline.
Query `ListUsersQueryDto` (optional): `status` (`invited|active|inactive|disabled`), `organizationId`
(UUID), `search` (≤100; matches name/email/employee code), `limit` (1–200, default 50), `offset` (≥0,
default 0). Response `UserPageResponseDto` (envelope of `UserResponseDto`).

#### `GET /users/:id` — get one user *(*`users:view`, 200)

`id` must be a UUID. Response `UserResponseDto`. Errors: `3001` not found (404) — **also** returned when
the target is outside the caller's downline.

#### `POST /users` — invite a user *(*`users:create`, 201)

Creates the account `invited` with no password, grants `roleId` in the same transaction, and triggers
the identity module to issue the first-password link. A downline-scoped caller must name a
`reportingManagerId` that is themselves or within their downline.

Request `InviteUserDto`:

| field | type | required | rules |
| --- | --- | --- | --- |
| `employeeCode` | string | ✅ | non-empty, ≤50 |
| `firstName` | string | ✅ | non-empty, ≤100 |
| `lastName` | string | optional | ≤100 |
| `email` | string | ✅ | `@IsEmail`, ≤256 |
| `mobileNumber` | string | ✅ | `@Matches /^[0-9+\\-\\s()]{7,20}$/`, ≤20 |
| `organizationId` | string | ✅ | UUID |
| `roleId` | string | ✅ | UUID (granted on creation) |
| `reportingManagerId` | string | optional | UUID |

Response `UserResponseDto`. Errors: `3002` email taken (409) · `3005` invalid org/role/manager or
manager outside downline (422) · `0001`.

#### `POST /users/:id/disable` *(*`users:activate`, 200)

Sets status `disabled` and immediately revokes all sessions. Body `AccountActionDto` (`reason?` ≤500).
Errors: `3001` (404) · `3004` cannot target self (409) · `3003` already disabled (409).

#### `POST /users/:id/enable` *(*`users:activate`, 200)

Restores a `disabled`/`inactive` account to `active`. Body `AccountActionDto`. Errors: `3001` (404) ·
`3003` when already active or still invited (409).

#### `POST /users/:id/unlock` *(*`users:edit`, 200)

Clears a time-boxed lockout + failure counter; leaves status and sessions untouched. No body. Errors:
`3001` (404).

#### `POST /users/:id/force-logout` *(*`sessions:delete`, 200)

Ends every session the user holds, account unchanged. Response `ForceLogoutResponseDto`:
`revokedCount: number`. Errors: `3001` (404) · `3004` cannot target self (409).

#### `POST /users/:id/roles` — grant a role *(*`roles:approve`, 204)

Grants a role and signs the user out (new privileges take effect on next login). Re-granting a
previously held role reactivates it.
Body `AssignRoleDto`: `roleId` (UUID, must be caller's tenant), `isPrimary?` (boolean, default false).
Errors: 404 unknown user/role (a role in another tenant reports identically) · `2008` role not
assignable (409) · `0001`.

#### `DELETE /users/:id/roles/:roleId` — revoke a role *(*`roles:approve`, 204)

Soft-revokes the grant and signs the user out. Both ids UUID. Errors: 404 unknown user/role. A user left
with no active role can no longer sign in (intended).

### Shared shape — `UserResponseDto`

`id`, `employeeCode`, `firstName`, `lastName|null`, `fullName`, `email`, `mobileNumber`,
`organizationId`, `reportingManagerId|null`, `status` (`invited|active|inactive|disabled`),
`statusReason|null`, `mustChangePassword: boolean`, `lockedUntil: Date|null`, `lastLoginAt: Date|null`,
`roles: UserRoleResponseDto[]`, `createdAt: Date`, `updatedAt: Date`. (`tenantId` is deliberately not
exposed.)
`UserRoleResponseDto`: `roleId`, `key`, `name`, `hierarchyLevel: number`, `isPrimary: boolean`.

* * *

## Module: Authorization

`@Controller('authorization')` → `/api/v1/authorization`. Role catalog & access checks, scoped to the
caller's own tenant.

#### `GET /authorization/roles` *(*`roles:view`, 200)

Roles in the caller's tenant, ordered by hierarchy, privilege keys inline. Response `RoleResponseDto[]`
(bare array).

#### `GET /authorization/privileges` *(*`roles:view`, 200)

The whole platform privilege catalog (global), ordered by key. Response `PrivilegeResponseDto[]` (bare
array).

#### `POST /authorization/check` — check your own access *(auth, no privilege, 200)*

Reports whether the caller's own token holds all requested privileges. Synchronous, no DB.
Request `CheckAccessDto`: `privileges: string[]` (1–50 items, each matching `^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$`).
Response `CheckAccessResponseDto`: `allowed: boolean`, `missing: string[]`.

#### `POST /authorization/roles` — create role *(*`roles:create`, 201)

Creates a tenant role with its grants.
Request `CreateRoleDto`: `key` (≤100, `^[A-Za-z][A-Za-z0-9 _-]*$`, normalised to kebab-case, immutable
after), `name` (≤150), `description?` (≤500), `hierarchyLevel?` (int 1000–100000, default 1000),
`isAssignable?` (boolean, default true), `privilegeKeys: string[]` (non-empty).
Response `RoleResponseDto`. Errors: `2003` key taken (409) · `2006` unknown privilege (422) · `2007`
platform-only privilege (403) · `0001`.

#### `PATCH /authorization/roles/:id` — update role *(*`roles:edit`, 200)

Every field optional. Supplying `privilegeKeys` **replaces** the grant set wholesale and signs out every
holder; a rename alone revokes nothing. `key` cannot change.
Request `UpdateRoleDto`: `name?` (≤150), `description?` (≤500), `hierarchyLevel?` (1000–100000),
`isAssignable?`, `privilegeKeys?` (non-empty). Errors: `2002` not found (404) · `2004` system role
immutable (409) · `2006`/`2007` · `0001`.

#### `DELETE /authorization/roles/:id` — delete role *(*`roles:delete`, 204)

Soft-deletes a tenant role. Errors: `2002` (404) · `2004` system role (409) · `2005` still assigned —
`data` reports how many (409).

### Response shapes

`RoleResponseDto`: `roleId`, `key`, `name`, `description|null`, `hierarchyLevel: number`,
`isSystem: boolean`, `isAssignable: boolean`, `privilegeKeys: string[]`.
`PrivilegeResponseDto`: `key`, `scope`, `action`, `name`, `description|null`.

* * *

## Module: Organizations

`@Controller('organizations')` → `/api/v1/organizations`. The tenant's internal org tree (materialised
path). Reads `masters:view`, writes `masters:edit`; always the caller's own tenant.

#### `GET /organizations` *(*`masters:view`, 200)

Every live org in the tenant, ordered by path (tree order). Response `OrganizationResponseDto[]` (bare
array).

#### `GET /organizations/:id` *(*`masters:view`, 200)

`id` UUID. Another tenant's org reports **not found**. Response `OrganizationResponseDto`. Errors: `8001`
(404).

#### `POST /organizations` *(*`masters:edit`, 201)

Creates an org; `parentId` omitted → root; `path`/`depth` derived.
Request `CreateOrganizationDto`: `code` (≤50, `^[A-Za-z0-9][A-Za-z0-9._-]*$`, no slash), `name` (≤200),
`orgType` (`company|division|region|branch|team`), `parentId?` (UUID). Errors: `8002` code taken (409) ·
`8003` parent invalid (422) · `0001`.

#### `PATCH /organizations/:id` *(*`masters:edit`, 200)

Partial update; changing `parentId` moves the whole subtree (a self-ancestor move is refused). `code`
immutable.
Request `UpdateOrganizationDto` (all optional): `name?` (≤200), `orgType?`, `status?` (`active|inactive`),
`parentId?` (UUID or explicit `null` to promote to root). Errors: `8001` (404) · `8003` (422) · `0001`.

#### `DELETE /organizations/:id` *(*`masters:edit`, 204)

Soft-delete; refused while child orgs or users still belong (response reports how many). Errors: `8001`
(404) · `8004` in use (409).

`OrganizationResponseDto`: `id`, `code`, `name`, `orgType`, `parentId|null`, `path`, `depth: number`,
`status`, `createdAt: Date`, `updatedAt: Date`.

* * *

## Module: Tenants

`@Controller('tenants')` → `/api/v1/tenants`. The **platform's** customer registry — `tenants:*` is held
only by Super Admin in the reserved platform tenant.

#### `GET /tenants` *(*`tenants:view`, 200)

Every non-deleted tenant, oldest first (not paged). Response `TenantResponseDto[]` (bare array).

#### `GET /tenants/:id` *(*`tenants:view`, 200)

Response `TenantResponseDto`. Errors: `4001` not found (404).

#### `POST /tenants` — onboard a tenant *(*`tenants:create`, 201)

Onboards a tenant, allocates its two-digit `tenantCode`, and emits `tenant.created` (which provisions the
tenant's system roles — see workflow).
Request `CreateTenantDto`: `name` (non-empty), `slug` (`@IsSlug` — lowercase, hyphen-separated).
Response `TenantResponseDto`. Errors: `4003` slug taken (409) · `4004` code range exhausted (409) · `0001`.

`TenantResponseDto`: `id`, `name`, `slug`, `tenantCode?` (zero-padded 2-digit, immutable),
`status` (`active|suspended`), `createdAt: Date`.

* * *

## Module: Approvals

`@Controller('approvals')` → `/api/v1/approvals`. Maker-checker. `approvals:view` (read),
`approvals:create` (raise), `approvals:approve` (decide). Maker/checker come from the token, never the
body.

#### `GET /approvals` *(*`approvals:view`, 200)

One page of the tenant's queue, newest first. Query `ListApprovalsQueryDto`: `status?`
(`pending|approved|rejected`), `action?` (≤100), `requestedBy?` (UUID), `limit?` (1–100, default 20),
`offset?` (≥0, default 0). Response `ApprovalPageResponseDto` (envelope).

#### `GET /approvals/:id` *(*`approvals:view`, 200)

Response `ApprovalResponseDto`. Errors: `5001` not found / other tenant (404).

#### `POST /approvals` — raise (maker) *(*`approvals:create`, 201)

Request `RequestApprovalDto`: `action: string` (non-empty, ≤100), `payload: Record<string,unknown>`
(`@IsObject`). Response `ApprovalResponseDto` (pending). Errors: `0001`.

#### `POST /approvals/:id/approve` — decide (checker) *(*`approvals:approve`, 200)

Records approval and emits an event so the raising module applies the gated change.
Request `ApproveApprovalDto`: `reviewNote?` (≤500). Errors: `5001` (404) · `5003` self-review (403) ·
`5002` already decided (409) · `0001`.

#### `POST /approvals/:id/reject` — decide (checker) *(*`approvals:approve`, 200)

Emits an event so the raising module abandons the change. Request `RejectApprovalDto`: `reviewNote`
(**required**, non-empty, ≤500). Same errors as approve.

`ApprovalResponseDto`: `id`, `tenantId`, `action`, `requestedBy`, `payload`, `status`
(`pending|approved|rejected`), `reviewedBy?`, `reviewNote?`, `createdAt: Date`, `reviewedAt?: Date`.

* * *

## Module: Audit

`@Controller('audit-logs')` → `/api/v1/audit-logs`. Read-only cross-module business trail. Both routes
`audit:view`; a caller who also holds `tenants:view` (platform tenant) sees all tenants' entries.

#### `GET /audit-logs` *(*`audit:view`, 200)

Query `AuditLogQueryDto`: `from?`/`until?` (Date, inclusive/exclusive), `tenantId?` (≤100, honoured only
for cross-tenant readers), `module?` (≤50), `action?` (≤100), `actorId?` (≤200), `targetId?` (≤100),
`limit?` (1–200, default 50), `offset?` (≥0, default 0). Response `AuditLogPageResponseDto` (envelope).

#### `GET /audit-logs/:id` *(*`audit:view`, 200)

Response `AuditLogEntryResponseDto`. Errors: `7001` not found / other tenant (404).

`AuditLogEntryResponseDto`: `id`, `action`, `module`, `actorId`, `tenantId?`, `targetId?`,
`metadata: Record<string,unknown>`, `createdAt: Date`.

* * *

## Module: Notifications

`@Controller('notifications')` → `/api/v1/notifications`. Inbox reads are scoped to the caller
(`principal.subjectId`). Sending requires `masters:edit`; inbox read/get/mark-read are authenticated only.

#### `GET /notifications` — inbox *(auth, 200)*

Caller's own inbox, newest first. Query `ReadInboxQueryDto`: `status?` (`unread|read`), `limit?` (1–100,
default 20), `offset?` (≥0, default 0). Response `NotificationPageResponseDto` (envelope +
`unreadCount: number`).

#### `GET /notifications/:id` *(auth, 200)*

Anyone else's notification reports **not found**. Response `NotificationResponseDto`. Errors: `6001` (404).

#### `POST /notifications` — send literal *(*`masters:edit`, 201)

Records and sends a notification with literal content (email real via ACS or log stand-in; push logs).
Request `NotifyDto`: `recipientId: string` (email address, non-empty), `recipientUserId?` (UUID — whose
inbox), `title` (non-empty), `body` (non-empty), `channels: ('email'|'push')[]` (non-empty).
Response `NotificationResponseDto`.

#### `POST /notifications/from-template` — send from template *(*`masters:edit`, 201)

Renders a named template per channel with `variables`, skipping channels with no template.
Request `NotifyFromTemplateDto`: `recipientId` (non-empty), `recipientUserId?` (UUID), `templateKey`
(non-empty), `channels: ('email'|'push')[]` (non-empty), `variables: Record<string,string>`.
Response `NotificationResponseDto`.

#### `POST /notifications/:id/read` — mark read *(auth, 200)*

Idempotent (keeps original `readAt`). Response `NotificationResponseDto`. Errors: `6001` (404).

`NotificationResponseDto`: `id`, `recipientId?`, `title`, `body`, `channels: ('email'|'push')[]`,
`status` (`unread|read`), `createdAt: Date`, `readAt?: Date`.

* * *

## Module: Health

`@Controller({ path: 'health', version: VERSION_NEUTRAL })` — **public**, rate-limit-exempt, outside
`/api/v1`. Plain-interface responses (no DTO/Swagger schema).

#### `GET /health/live` *(200)*

Process-alive only; no dependency checks. `{ status: 'ok', timestamp }`.

#### `GET /health/ready` *(200 ok / 503 error)*

Aggregates dependency checks; returns **503** when overall status is `error`.
`{ status: 'ok'|'error', timestamp, checks: DependencyChecks }`.

#### `GET /health` *(always 200)*

Human overview — readiness plus uptime, environment, version, memory.
`{ status, timestamp, uptimeSeconds, environment, version, memory: { rssMb, heapUsedMb, heapTotalMb }, checks }`.

`DependencyChecks`: `database: 'ok'|'not_configured'|'error'` (real — Prisma `SELECT 1`), plus
always-`ok` placeholders `redis`, `cosmos`, `serviceBus`, `blobStorage`.

* * *

## Workflows

Each workflow below shows the endpoints called, in order. (Diagrams are Mermaid — they render on GitHub
and in Confluence with the Mermaid macro.)

<a id="wf-login"></a>

### 1\. Login + two-factor + session issue

```mermaid
sequenceDiagram
    participant C
    participant API
    C->>API: POST /identity/login {email, password}
    API-->>C: 200 OtpChallengeResponse {challengeToken, maskedEmail}
    Note over API: emails a 6-digit OTP
    opt needs a new code
        C->>API: POST /identity/resend-otp {challengeToken}
        API-->>C: 200 OtpChallengeResponse
    end
    C->>API: POST /identity/verify-otp {challengeToken, code}
    API-->>C: 200 SessionResponse {accessToken, refreshToken, privileges…}
    Note over C: store tokens; call authed APIs with Bearer accessToken
```

 [image: image-20260904-010857.png]

Login never returns tokens — it only proves the password and opens a challenge. Only `verify-otp` issues
the session (and is the sole place the plaintext refresh token appears).

### 2\. Token refresh / rotation

```mermaid
sequenceDiagram
    participant C
    participant API
    C->>API: (any authed call) Authorization: Bearer <accessToken>
    API-->>C: 401 appCode 1201 (access token expired)
    C->>API: POST /identity/refresh {refreshToken}
    API-->>C: 200 SessionResponse {new accessToken, new refreshToken}
    Note over API: old refresh token revoked; reuse ⇒ whole chain revoked (theft)
```

 [image: image-20260904-011116.png]

###
3\. Forgot / reset password

```mermaid
sequenceDiagram
    participant C
    participant API
    C->>API: POST /identity/forgot-password {email}
    API-->>C: 200 (always same response) + emails reset link
    C->>API: POST /identity/reset-password/validate {resetToken}
    API-->>C: 200 {valid, maskedEmail, expiresInSeconds}
    C->>API: POST /identity/reset-password {resetToken, newPassword}
    API-->>C: 204 (password set; every session revoked)
```

 [image: image-20260904-011146.png]

###
4\. Invitation → first password → activation

```mermaid
sequenceDiagram
    participant Admin
    participant API
    participant Invitee
    Admin->>API: POST /users {…, roleId, reportingManagerId}  (users:create)
    API-->>Admin: 201 UserResponse (status "invited")
    Note over API: identity issues an invitation link, emailed to the invitee
    Invitee->>API: POST /identity/accept-invitation/validate {invitationToken}
    API-->>Invitee: 200 {valid, maskedEmail}
    Invitee->>API: POST /identity/accept-invitation {invitationToken, newPassword}
    API-->>Invitee: 204 (account now "active")
    Invitee->>API: POST /identity/login … → verify-otp  (workflow 1)
```

 [image: image-20260904-011234.png]

###
5\. User lifecycle (account actions)

```mermaid
flowchart TD
    A[Active user] -->|POST /users/:id/disable · users:activate| D[Disabled + all sessions revoked]
    D -->|POST /users/:id/enable · users:activate| A
    A -->|too many failed logins| L[Locked - time-boxed]
    L -->|POST /users/:id/unlock · users:edit| A
    A -->|POST /users/:id/force-logout · sessions:delete| A2[Active, but signed out everywhere]
    Note1[All targets must be within the caller's downline; Super Admin sees the whole tenant.<br/>Cannot target your own account for disable / force-logout.]
```

 [image: diagram-20260904-011342.png]

###
6\. Role management & assignment

```mermaid
sequenceDiagram
    participant Admin
    participant API
    Admin->>API: POST /authorization/roles {key, name, privilegeKeys}  (roles:create)
    API-->>Admin: 201 RoleResponse
    Admin->>API: GET /authorization/privileges  (roles:view)
    API-->>Admin: 200 PrivilegeResponse[]
    Admin->>API: PATCH /authorization/roles/:id {privilegeKeys}  (roles:edit)
    API-->>Admin: 200 (grant set replaced; holders signed out)
    Admin->>API: POST /users/:id/roles {roleId, isPrimary}  (roles:approve)
    API-->>Admin: 204 (user granted the role and signed out)
    Admin->>API: DELETE /users/:id/roles/:roleId  (roles:approve)
    API-->>Admin: 204 (grant revoked; user signed out)
```

 [image: image-20260904-011531.png]

###
7\. Approvals (maker-checker)

```mermaid
sequenceDiagram
    participant Maker
    participant API
    participant Checker
    Maker->>API: POST /approvals {action, payload}  (approvals:create)
    API-->>Maker: 201 ApprovalResponse (pending)
    Checker->>API: GET /approvals?status=pending  (approvals:view)
    API-->>Checker: 200 page of pending requests
    alt approve
        Checker->>API: POST /approvals/:id/approve {reviewNote?}  (approvals:approve)
        API-->>Checker: 200 (approved) → event: raising module applies the change
    else reject
        Checker->>API: POST /approvals/:id/reject {reviewNote}  (approvals:approve)
        API-->>Checker: 200 (rejected) → event: raising module abandons the change
    end
    Note over API: the maker cannot decide their own request (appCode 5003)
```

 [image: image-20260904-011627.png]

###
8\. Tenant onboarding (platform)

```mermaid
sequenceDiagram
    participant SuperAdmin
    participant API
    participant Authz as Authorization module
    SuperAdmin->>API: POST /tenants {name, slug}  (tenants:create)
    API-->>SuperAdmin: 201 TenantResponse {tenantCode}
    Note over API: allocates 2-digit tenantCode; emits "tenant.created"
    API-)Authz: tenant.created event
    Authz->>Authz: provision the tenant's system roles
    SuperAdmin->>API: GET /tenants / GET /tenants/:id  (tenants:view)
```

 [image: image-20260904-011716.png]

A tenant with no roles could sign nobody in, so role provisioning is part of onboarding (event-driven).

### 9\. Organization masters (CRUD)

```mermaid
flowchart LR
    Create[POST /organizations · masters:edit] --> List[GET /organizations · masters:view]
    List --> Get[GET /organizations/:id · masters:view]
    Get --> Update[PATCH /organizations/:id · masters:edit<br/>move subtree via parentId]
    Update --> Delete[DELETE /organizations/:id · masters:edit<br/>refused while children/users remain]
```

 [image: diagram (1)-20260904-011816.png]

###
10\. Notifications (send + inbox)

```mermaid
sequenceDiagram
    participant Admin
    participant API
    participant User
    Admin->>API: POST /notifications {recipientId, channels}  (masters:edit)
    API-->>Admin: 201 (email sent; recorded in recipient inbox)
    Note over API: or POST /notifications/from-template {templateKey, variables}
    User->>API: GET /notifications?status=unread  (authed)
    API-->>User: 200 {items, unreadCount}
    User->>API: POST /notifications/:id/read  (authed)
    API-->>User: 200 (marked read, idempotent)
```

 [image: image-20260904-011912.png]
