---
pageId: "113115221"
title: "2.8. API Integration Flow"
spaceKey: "MIDAS"
version: 12
lastModified: "2026-12-07T16:39:32.213Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113115221/2.8.+API+Integration+Flow"
parentId: null
rootPageId: "113115221"
depth: 0
ancestors: []
modules: []
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8. API Integration Flow

This section tells the frontend team **which backend API to call, in what order, and what to do with each response**. Each subpage covers one user journey. It has a sequence diagram of the happy path, with the main failure branches drawn as `alt` blocks, and a table of how to handle each response.

> **Source of truth.** The flows were re-verified against the backend code, its decision records and its end-to-end tests on 2026-12-07 (commit `f42e3cd4`, the merge of PR #201). For the exact fields in each request and response, use Swagger: every route's error schema lists its possible `appCode` values with an example per code. If this page and the API disagree, the API is right; raise the difference so the page gets corrected. Which of these APIs the React app already calls is tracked on 2.8.0. API Integration Status [[2.8.0. API Integration Status]] (last checked 2026-11-03).

## Flows

| # | Flow | Who | Main APIs |
| --- | --- | --- | --- |
| 2.8.1 | First Login with Forced Password Change | Bootstrapped Super Admin (any account with `mustChangePassword`) | login, mfa/verify, password/change |
| 2.8.2 | Login with MFA | Every user | login, mfa/verify, mfa/resend |
| 2.8.3 | Post-Login Bootstrap | Every signed-in user | identity/me, authorization/me/capabilities |
| 2.8.4 | Session: Token Refresh, Timeouts, Step-up and Logout | Every signed-in user | token/refresh, logout, logout-others, logout-all (step-up MFA: 2.8.28) |
| 2.8.5 | Change Password | Signed-in user | password/change |
| 2.8.6 | Forgot and Reset Password | Anyone | password/forgot, password/reset/verify, password/reset |
| 2.8.7 | Invite a User | Admin with `USER.INVITE` | identity/configuration, me/assignable-roles, users/eligible-reporting-managers, invitations |
| 2.8.8 | Manage Invitations: List, View, Resend, Revoke | Admin with `USER.INVITE` | invitations (list, get, resend, revoke) |
| 2.8.9 | Accept Invitation and Activate Account | Invitee (public) | invitations/{token}/validate, identity/password-policy, invitations/accept (the account is active after accept; there is no activation MFA step) |
| 2.8.10 | Resume an Abandoned Activation (retired) | Invitee who comes back later | None of its own: the activation routes were removed; the page is now a decision table (login, password/forgot) |
| 2.8.11 | Roles and Permissions Catalogue | Admin with `AUTHORIZATION.ROLE.READ` | authorization/configuration, roles, roles/{id}, roles/{id}/permissions, roles/{id}/configuration, roles/{id}/users, permissions |
| 2.8.12 | Delegation Rules | Platform admin with `AUTHORIZATION.RULE.*` | role-assignment-rules (list, get, create, revoke) |
| 2.8.13 | Users Directory | Admin with `USER.READ` | users (list, summary, filter-options, get, configuration, edit-options, update, deactivate, reactivate), users/eligible-reporting-managers |
| 2.8.14 | Assign a Role to a User | Admin with `AUTHORIZATION.ASSIGNMENT.CREATE` | users/{userId}/role-assignments (POST) |
| 2.8.15 | View Role Assignments and Add a Scope | Admin with `AUTHORIZATION.ASSIGNMENT.READ` / `SCOPE.*` | users/{userId}/role-assignments, role-assignments/{id}, role-assignments/{id}/scopes |
| 2.8.16 | Manage Sessions and Devices | Every signed-in user | identity/sessions (list, revoke), identity/devices (list, revoke) |
| 2.8.17 | Manage Roles and Their Permissions | Platform admin with `AUTHORIZATION.ROLE.*` / `PERMISSION.GRANT` / `PERMISSION.REVOKE` | roles (create, update, activate, deactivate), roles/{id}/permissions (grant, revoke) |
| 2.8.18 | Revoke a Role Assignment, a Scope or a Delegation Rule | Admin with `ASSIGNMENT.REVOKE` / `SCOPE.UPDATE` / `RULE.UPDATE` | role-assignments/{id}/revoke, .../scopes/{scopeId}/revoke, role-assignment-rules/{id}/revoke |
| 2.8.19 | In-App Notifications Inbox and Preferences | Every signed-in user | notifications (list, unread-count, get, read, archive, dismiss), notifications/preferences |
| 2.8.20 | Audit Event Viewer | Auditor with `AUDIT.READ` | audit/events (search, get) |
| 2.8.21 | Capabilities: View and Change What Each Role Can Do [[2.8.21. Capabilities: View and Change What Each Role Can Do]] | Super Admin with `AUTHORIZATION.PERMISSION.GRANT` / `PERMISSION.REVOKE` | roles, permissions, roles/{id}/permissions (reads), role-permissions (bulk PATCH) |
| 2.8.22 | Sales Team: View My Team and Its KPIs [[2.8.22. Sales Team: View My Team and Its KPIs]] | Super Admin, Sales Head, Sales Manager or Sales Executive with `USER_MANAGEMENT.TEAM.READ` | users/me/team, users/me/team/summary, users/filter-options (context MY\_TEAM) |
| 2.8.23 | Sales Pipeline: Backlog, New Prospects and Approvals [[2.8.23. Sales Pipeline: Backlog, New Prospects and Approvals]] | Super Admin, Sales Head, Sales Manager or Sales Executive with `TENANT.READ` / `TENANT.CREATE` / `APPROVAL.READ` / `APPROVAL.DECIDE` / `SALES_CRM.PROSPECT.ASSIGN` | tenants/prospect-metadata, sales/prospects (list, summary, get, eligible-owners, create, assign-owner, withdraw), approvals (list, get, approve, reject) |
| 2.8.24 | My Page: Targets, Stages, Reassignment and Payment [[2.8.24. My Page: Targets, Stages, Reassignment and Payment]] | Super Admin, Sales Head, Sales Manager or Sales Executive with `SALES_CRM.TARGET.READ` / `TARGET.UPDATE_STAGE` / `TARGET.REASSIGN` / `TARGET.REASSIGN_REQUEST` / `TARGET.PAYMENT_SEND`; Super Admin with `TARGET.PAYMENT_CONFIRM` / `ORGANISATION_DETAILS.UPDATE` | sales/targets (list, summary, get, stage, reopen, eligible-reassignees, reassign, reassignment-requests), payment-details/send, payment/confirm, sales/organisation-details (get, update) |
| 2.8.25 | Active Clients: List, Details, HR Admin Invitation, Edit and Archive [[2.8.25. Active Clients: List, Details, HR Admin Invitation, Edit and Archive]] | Super Admin, Sales Head, Sales Manager or Sales Executive with `SALES_CRM.CLIENT.READ` / `CLIENT.INVITE_HR_ADMIN`; Super Admin with `CLIENT.UPDATE` / `CLIENT.DEACTIVATE` / `CLIENT.RESTORE` | sales/clients (list, summary, filter-options, get, update), sales/clients/{tenantId}/hr-admin-invitation (invite, resend), deactivate, restore |
| 2.8.26 | Sales Performance: KPIs, Ranking, Pending Targets and Export [[2.8.26. Sales Performance: KPIs, Ranking, Pending Targets and Export]] | Super Admin, Sales Head, Sales Manager or Sales Executive with `REPORT.READ`; Super Admin with `REPORT.EXPORT` | sales/performance (summary, ranking, pending, export) |
| 2.8.27 | Web Push Notifications: Enable, Refresh and Disable [[2.8.27. Web Push Notifications: Enable, Refresh and Disable]] | Every signed-in user of the web app | identity/devices/current/push-token (register, unregister), notifications/preferences |
| 2.8.28 | Step-Up MFA: Confirm It Is You Before a Sensitive Action [[2.8.28. Step-Up MFA: Confirm It Is You Before a Sensitive Action]] | Every signed-in user, after a `403 / 2009` | identity/step-up/mfa/challenge, identity/step-up/mfa/verify |
| 2.8.29 | Update My Profile [[2.8.29. Update My Profile]] | Every signed-in user (bank users included), no permission code | PATCH identity/me |
| 2.8.30 | Departments: List, Create, Edit, Activate and Map Roles [[2.8.30. Departments: List, Create, Edit, Activate and Map Roles]] | Super Admin with `USER_MANAGEMENT.DEPARTMENT.*` / `DEPARTMENT_MAPPING.UPDATE`; invite pickers need `USER.INVITE` | users/departments (list, get, create, update, activate, deactivate), users/departments/{id}/role-mappings (list, replace), users/eligible-departments |
| 2.8.31 | Sales Dashboard [[2.8.31. Sales Dashboard]] | Super Admin, Sales Head, Sales Manager or Sales Executive with `DASHBOARD.READ` (plus per-section permissions) | sales/dashboard |
| 2.8.32 | Tenant Metadata: Catalogues and Bank Tier Scheme [[2.8.32. Tenant Metadata: Catalogues and Bank Tier Scheme]] | Super Admin with `TENANT.READ` / `TENANT.UPDATE`; the tier scheme read is also open to Sales roles with `TENANT.READ` or `TENANT.CREATE` | tenants/catalogues/{catalogue} (list, get, create, update, activate, deactivate), tenants/tier-scheme (get, publish) |
| 2.8.33 | Bank Details and Fact Sheet [[2.8.33. Bank Details and Fact Sheet]] | Super Admin, bank HR Admin with `BANK_PROFILE.READ` / `UPDATE`, `BANK_FACT_SHEET.READ` / `UPDATE` (Tech Admin and Banking Leadership read only) | tenants/{tenantId}/bank-details (get, update), tenants/{tenantId}/fact-sheet (get, update) |
| 2.8.34 | Bank Regions and Branches: List, Create, Edit and Import [[2.8.34. Bank Regions and Branches: List, Create, Edit and Import]] | Super Admin, bank HR Admin with `BANK_ORG_STRUCTURE.MANAGE` (read: also Tech Admin and Banking Leadership with `BANK_ORG_STRUCTURE.READ`) | tenants/{tenantId}/regions (list, create, update), regions/{regionId}/branches (create), branches/{branchId} (update), regions-branches/import (validate, apply) |
| 2.8.35 | Invite Bank Users: Single and Bulk [[2.8.35. Invite Bank Users: Single and Bulk]] | Bank HR Admin and Super Admin with `USER.INVITE` | tenants/{tenantId}/users/filter-options, user-invitations (single), user-invitations/validate-bulk, user-invitations/bulk |
| 2.8.36 | Bank Users: List, View, Edit, Change Access, Delete and Restore [[2.8.36. Bank Users: List, View, Edit, Change Access, Delete and Restore]] | Bank roles with `BANK_USER.READ` (read); HR Admin with `USER.UPDATE` / `USER.DEACTIVATE`; Super Admin | tenants/{tenantId}/users (list, summary, filter-options, get), users/{userId} (PATCH), users/{userId}/access (PUT), users/{userId}/deactivate, users/{userId}/reactivate |

**Not yet available to integrate:**

- The Sales pages (2.8.22 to 2.8.26, 2.8.31) are built on real routes. Where a frontend screen still reads a mock tenant list, target list, activity timeline or sales roster, that is a frontend gap, not a missing API: see 2.8.0 for the call-by-call status.

- Activating a `PENDING` role assignment has no endpoint; activation happens inside the backend when an invitation completes.

- `POST /authorization/check` exists but is slated for removal; use `GET /authorization/me/capabilities` (2.8.3) instead.

## Common rules for every flow

### Base URL and response envelope

- **Base path.** All routes are under `/api/v1`. The exception is health: `/health/live` and `/health/ready` are public, and `/health` needs a token.

- **Success.** The response is `{ httpStatus, message, traceId, data }`. Offset-paged lists add a top-level `meta: { page, limit, total }`.

- **Error.** The response is `{ httpStatus, httpError, appCode, message, traceId, data }`.

    - **Branch on** `appCode`, a 4-digit string. Do not branch on the HTTP status or the message text.

    - For `400 / 0001` (validation), `data` is the list of field messages. Otherwise it is empty.

    - A body that isn't valid JSON is also `400 / 0001`, with `data: ["request body must be valid JSON"]`.

- **Trace id.** `traceId` is also returned in the `X-Correlation-Id` header. Log it with any error report.

- **No caching.** Every response is `Cache-Control: no-store`.

### Tokens, cookie and device id

| Item | How the frontend handles it |
| --- | --- |
| Access token | Returned in the body by `mfa/verify` and `token/refresh`. Keep it **in memory only** and send it as `Authorization: Bearer <token>`. It lasts 10 minutes. |
| Refresh token | Sent as an HttpOnly cookie, `ib_refresh`, with path `/api/v1/identity/token/refresh`. JavaScript never sees it. |
| `credentials: 'include'` | Required on `mfa/verify`, `token/refresh`, `logout`, `logout-all`, `password/change`, `password/reset`, and the session and device revokes (2.8.16), so the browser stores, sends or clears the cookie. |
| `clientDeviceId` | Generate one random id (16–128 characters) per browser install and keep it. `login`, `mfa/verify` and `mfa/resend` must all send the **same** value. |
| Trusted Origin | Public POSTs check the `Origin` header against the allowed frontend origins: login, MFA, refresh, password recovery and invitation accept. A wrong or missing Origin gets `403 / 0005`. Always call these with `fetch` or XHR, never with a form post or a page navigation. The step-up routes (2.8.28) are bearer-only and do not check Origin. |

### CORS headers available to the browser

- **Request headers you may send:** `Content-Type`, `Authorization`, `X-Correlation-Id`, `Idempotency-Key`, `If-Match`.

- **Response headers you can read:** `X-Correlation-Id`, `ETag`, `Location`, `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `X-User-Management-Action-Id`.

### Session limits (defaults)

| Limit | Value |
| --- | --- |
| Access token | 10 min |
| Session idle timeout | 30 min. Only successful, non-passive protected calls renew it; `GET /identity/me`, the sessions, devices, notifications and audit GETs do not. |
| Session absolute timeout | 24 h. Refresh never extends it. |
| OTP code | 6 digits, valid 10 min. Resend after 30 s. At most 5 wrong attempts and 5 resends. |
| Step-up MFA freshness | 15 min since the last login MFA or the last step-up verify (2.8.28) |

### Global response handling

| Response | Meaning | Frontend action |
| --- | --- | --- |
| `401 / 1020` | Access token rejected: expired, session ended, or password changed | Refresh once, with only one refresh in flight at a time, and retry the call once. If that fails, go to login. See 2.8.4. |
| `403 / 1043` | Password change pending (restricted session) | Go to the change-password screen. Only `/identity/me`, `/identity/password/change` and `/identity/logout` work. |
| `403 / 2008` | Not permitted | Hide the feature or show "not permitted". Do not retry. |
| `403 / 2009` | Recent MFA required (step-up) | Run Step-Up MFA (2.8.28): request a code, verify it, then repeat the action. No re-login is needed and the access token stays valid. Keep the user's form data while they confirm. |
| `403 / 0005` | Untrusted Origin | Frontend or deployment configuration problem. |
| `403 / 4002` | Access to this organisation is currently disabled: the bank of a bank (EXTERNAL) user is not `ACTIVE` (archived or otherwise inactive). The message is fixed and names no bank or state. Never returned to a Sales user. Logout is not gated. See 2.8.25. | Show a fixed "access to this organisation is disabled" screen, stop calling the API and offer logout. Do not refresh or retry. Before sign-in the same condition shows only the generic login, MFA and refresh failures (2.8.2). |
| `423 / 1113` | Account locked after repeated wrong passwords (login only). `data[0]` has `lockedUntil` and `retryAfterSeconds`; `Retry-After` is set. | Show the unlock time. Offer Forgot Password (2.8.6) as the way out. Do not retry before `lockedUntil`. See 2.8.2. |
| `412 / 2014` | Stale `If-Match` | Re-read the resource, show the admin what changed, retry with the fresh `ETag`. |
| `428 / 2025` | `Idempotency-Key` or `If-Match` missing | Frontend bug: the route requires the header. |
| `429 / xxxx` | Rate limited; each route has its own code | Disable the action and retry after `Retry-After` seconds. |
| `503 / 2020`, `503 / 6008`, `503 / 7008` | Dependency temporarily unavailable | Retry with backoff. Do not log the user out. |
| `503 / 1073` | Authentication validation temporarily unavailable: a dependency failed while the guard checked the token, the session or the bank's state. The check fails closed, so the request was refused and nothing was changed. | Retry with backoff. Do not log the user out. |
| `500 / 0000` | Unexpected system failure | Show a generic error with the `traceId`. |

### Paging

- **Offset paging:** `page` (from 1) and `limit` (1–100, default 20). The response has `meta.total`. A page past the end returns `data: []`.

- **Cursor paging**, used only by `/authorization/me/capabilities`: send `limit` and `cursor`, and loop until `nextCursor` is `null`.

- **Strict query parameters:** an unknown or repeated query parameter returns `400 / 0001`.

### Writes with Idempotency-Key and If-Match

`Idempotency-Key` is required on the creation POSTs: Assign Role (2.8.14), Add Scope (2.8.15), Create Rule (2.8.12) and Create Role (2.8.17).

- **One key per submission.** Generate a new key (for example `crypto.randomUUID()`) each time the user submits. Allowed characters: letters, digits, `. _ : -`, 1–100 characters.

- **Retries.** On a network error, timeout, 5xx or 429, resend the **same** body with the **same** key. The server returns the original result instead of creating a duplicate. It keeps that result for 24 hours.

- **Changed body.** If the body changes, use a new key. Reusing a key with a different body returns `409 / 2023`.

`If-Match` is required on every change to an existing Authorization resource: Add Scope (2.8.15); Update, Activate and Deactivate Role, Grant and Revoke Permission (2.8.17); Revoke Assignment, Scope and Rule (2.8.18). Send the strong `ETag` from the last read or the last mutation response of **that** resource (for a scope, the scope's own). A stale value returns `412 / 2014`, even when the change would have been a no-op. The one exception is the bulk `PATCH /authorization/role-permissions` (2.8.21): it changes several roles at once, so each role carries its own strong ETag as `ifMatch` in the request body instead of an `If-Match` header.

- The `ETag` is the resource's `rowVersion` in quotes, for example `"AAAAAAAAB9E="`. No `W/`, no list, no `*`; those are `400 / 0001`.

- Every successful mutation returns the new `ETag`; use it for the next call instead of re-reading.

- Authorization resources use `If-Match`. User Management and bank-user routes use their own ETag and codes: for example `428 / 3017`, `412 / 3016` or `3022` and `409 / 3021` for users (2.8.13), and `428 / 4201` and `412 / 4202` for bank users (2.8.36). Read the page of the flow you are building for the exact header and codes. Identity, Notifications (which use `rowVersion` in the body instead) and Audit routes don't use `If-Match`.

### Known backend gaps

- **Bank roles and tenant scopes.** Assigning a bank (EXTERNAL) role or a TENANT, REGION or BRANCH scope is now checked against the real bank hierarchy: a position it does not confirm returns `422 / 2016` (2.8.14, 2.8.15). Reads of assignments, and the users-of-a-role list, still return `503 / 2020` to a reader whose only grant is tenant-, region- or branch-scoped. Region- and branch-scoped audit searches follow the same rule (2.8.20). Bank users have their own screens: 2.8.35 and 2.8.36.

- **State and core banking solution dropdowns for a bank HR Admin.** Update Bank Details (2.8.33) takes `stateId` and `coreBankingSolutionId`, but no route a bank HR Admin can call lists them yet. Open question for the PO.

- **Reading your own profile.** `GET /identity/me` returns only `displayName`, so the Update My Profile form (2.8.29) cannot be pre-filled for most users. Open question for the PO.
