---
pageId: "132513821"
title: "2.8.0. API Integration Status"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-11-03T06:54:40.826Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/132513821/2.8.0.+API+Integration+Status"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: []
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.0. API Integration Status

This page tracks, API by API, how far the React app has been wired to the backend. The API list and backend status come from 3.5.0 API Implementation Status Index; the frontend status comes from reading the `brownbox-react-blueprint` code (services, hooks and the pages that use them) on branch `batch-1`, commit `a6537f7` (PR #98 merged), checked on 2026-11-03.

> **How to read this.** INTEGRATED means a service in the React app calls the real backend route and a screen uses it. It does not mean it was tested against a live backend: the code was read, not run. Mock handlers still exist for these routes and are switched on by `VITE_ENABLE_MOCK_API=true` (the default in `.env.example` and `.env.dev`; off in QA, UAT and production examples). With the flag on, nothing reaches the backend.

## Status legend

| Frontend status | Meaning |
| --- | --- |
| **INTEGRATED** | Backend route exists (BUILT or PARTIAL) and the React app calls it end to end (not a mock-only path). |
| **NOT INTEGRATED** | Backend route is built but the React app does not call it yet. |
| **BLOCKED** | Backend route is NOT STARTED or DEFERRED, so there is nothing to integrate. |

## Summary

Backend HTTP routes listed: 146 (internal in-process contracts excluded). Backend status for these: 140 BUILT, 2 PARTIAL (3.5.3.13, 3.5.3.14), 2 NOT STARTED (3.5.3.18, 3.5.3.22) and 2 DEFERRED (3.5.10.4, 3.5.10.5).

| Module | HTTP APIs | Integrated | Not integrated | Blocked |
| --- | --- | --- | --- | --- |
| 3.5.1 Identity | 27 | 23 | 4 | 0 |
| 3.5.2 Authorization | 28 | 6 | 22 | 0 |
| 3.5.3 User Management | 23 | 13 | 8 | 2 |
| 3.5.9 Notifications | 8 | 3 | 5 | 0 |
| 3.5.10 Audit | 4 | 2 | 0 | 2 |
| 3.5.4 Tenant Management | 9 | 1 | 8 | 0 |
| 3.5.11 Sales CRM | 40 | 29 | 11 | 0 |
| 3.5.12 Approvals | 7 | 6 | 1 | 0 |
| **Total** | **146** | **83** | **59** | **4** |

Since the last check (2026-10-28, 48 integrated): Capabilities page (3.5.2.1, .7, .9, .29), User Management deactivate, reactivate and configuration (3.5.3.19, .21, .23), My Team (3.5.3.13, .14), Audit Log (3.5.10.1, .2), Sales Pipeline edit, archive and restore (3.5.11.8, .9, .11), Assign Target (3.5.11.12 to .14), My Page and Organisation Details (3.5.11.15 to .26), Sales Performance (3.5.11.36 to .39), and bulk approve and the pending summary (3.5.12.6, .7).

## Frontend calls with no backend route (mock only)

These calls exist in the React app but the backend has no matching route. They only work with `VITE_ENABLE_MOCK_API=true` and must not be treated as integrated.

| Frontend call | Used by | Notes |
| --- | --- | --- |
| `GET/POST /sales/tenants`, `GET/PATCH /sales/tenants/{id}`, `POST .../approve`, `.../archive`, `.../restore` | Active Clients, Dashboard, Sales Pipeline legacy actions | Legacy Tenant model. Replaced by 3.5.11.27 to .35 (Active Clients) once that page is integrated. |
| `GET/POST /sales/tenants/{id}/activities` | Tenant activity timeline | No backend route. |
| `GET /sales/targets` (tenant-target shape), `GET/PATCH /sales/targets/{id}`, `PATCH .../stage`, `.../reassign`, `.../follow-up`, `POST .../confirm-payment` | Dashboard, Active Clients, Sales Pipeline legacy actions | Legacy mock Target model (`targets.service.ts`). The paths overlap the real My Page routes (3.5.11.15 to .24) with a different shape and methods, so these must not run against a real backend. |
| `GET/PATCH /sales/sales-users`, `GET .../{id}`, `GET .../deactivation-impact`, `POST .../deactivate`, `.../reactivate` | Sales roster in Active Clients and Dashboard | Roster is only fetched when the mock flag is on. |
| `GET /banking/data` | All Banking pages | Static sample data; no backend route. |
| `POST /notifications/device-tokens` | Push (FCM) token registration | Not in the backend contract. |

## API integration status

### 3.5.1 Identity

| # | API | Method and path | Backend | Frontend | Notes |
| --- | --- | --- | --- | --- | --- |
| 3.5.1.1 | Login | `POST /identity/login` | BUILT | **INTEGRATED** |  |
| 3.5.1.2 | Verify Login MFA | `POST /identity/mfa/verify` | BUILT | **INTEGRATED** |  |
| 3.5.1.3 | Resend Login MFA OTP | `POST /identity/mfa/resend` | BUILT | **INTEGRATED** |  |
| 3.5.1.4 | Refresh Access Token | `POST /identity/token/refresh` | BUILT | **INTEGRATED** | Handled by the 401/1020 response interceptor (single-flight, cross-tab lock); not a screen. |
| 3.5.1.5 | Logout Current Session | `POST /identity/logout` | BUILT | **INTEGRATED** | Called on sign-out (`useLogout`). |
| 3.5.1.6 | Logout All Other Sessions | `POST /identity/logout-others` | BUILT | **NOT INTEGRATED** | No frontend call yet. |
| 3.5.1.7 | Logout All Sessions | `POST /identity/logout-all` | BUILT | **INTEGRATED** | Sessions panel "sign out everywhere". |
| 3.5.1.8 | Forgot Password | `POST /identity/password/forgot` | BUILT | **INTEGRATED** |  |
| 3.5.1.9 | Verify Password Reset | `POST /identity/password/reset/verify` | BUILT | **INTEGRATED** |  |
| 3.5.1.10 | Reset Password | `POST /identity/password/reset` | BUILT | **INTEGRATED** |  |
| 3.5.1.11 | Change Password | `POST /identity/password/change` | BUILT | **INTEGRATED** |  |
| 3.5.1.12 | Validate Invitation | `GET /identity/invitations/{token}/validate` | BUILT | **INTEGRATED** |  |
| 3.5.1.13 | Accept Invitation / Set Password | `POST /identity/invitations/accept` | BUILT | **INTEGRATED** |  |
| 3.5.1.14 | Verify Activation MFA | `POST /identity/activation/mfa/verify` | BUILT | **INTEGRATED** |  |
| 3.5.1.15 | Resend Activation MFA | `POST /identity/activation/mfa/resend` | BUILT | **INTEGRATED** |  |
| 3.5.1.16 | Send User Invitation | `POST /identity/invitations` | BUILT | **INTEGRATED** |  |
| 3.5.1.17 | Resend User Invitation | `POST /identity/invitations/{invitationId}/resend` | BUILT | **INTEGRATED** |  |
| 3.5.1.18 | Revoke User Invitation | `POST /identity/invitations/{invitationId}/revoke` | BUILT | **INTEGRATED** |  |
| 3.5.1.19 | Get Current User Identity Context | `GET /identity/me` | BUILT | **INTEGRATED** | Post-login bootstrap (`session.service`). |
| 3.5.1.20 | List Active Sessions | `GET /identity/sessions` | BUILT | **INTEGRATED** | Active Sessions panel. |
| 3.5.1.21 | Revoke Session | `DELETE /identity/sessions/{sessionId}` | BUILT | **INTEGRATED** | Active Sessions panel (revoke). |
| 3.5.1.22 | List Recognized Devices | `GET /identity/devices` | BUILT | **NOT INTEGRATED** | No frontend call yet (2.8.16 devices UI not built). |
| 3.5.1.23 | Revoke Device | `DELETE /identity/devices/{deviceId}` | BUILT | **NOT INTEGRATED** | No frontend call yet. |
| 3.5.1.24 | List User Invitations | `GET /identity/invitations` | BUILT | **INTEGRATED** |  |
| 3.5.1.25 | Get User Invitation | `GET /identity/invitations/{invitationId}` | BUILT | **NOT INTEGRATED** | List is used; no single-invitation read. |
| 3.5.1.26 | Get Password Policy | `GET /identity/password-policy` | BUILT | **INTEGRATED** |  |
| 3.5.1.27 | Get Identity Configuration Metadata | `GET /identity/configuration` | BUILT | **INTEGRATED** |  |

### 3.5.2 Authorization

| # | API | Method and path | Backend | Frontend | Notes |
| --- | --- | --- | --- | --- | --- |
| 3.5.2.1 | List Roles | `GET /authorization/roles` | BUILT | **INTEGRATED** | Capabilities page: the role list. |
| 3.5.2.2 | Get Role | `GET /authorization/roles/{roleId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.3 | Create Custom Role | `POST /authorization/roles` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.4 | Update Role | `PATCH /authorization/roles/{roleId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.5 | Activate Role | `POST /authorization/roles/{roleId}/activate` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.6 | Deactivate Role | `POST /authorization/roles/{roleId}/deactivate` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.7 | List Permissions | `GET /authorization/permissions` | BUILT | **INTEGRATED** | Capabilities page: the permission list (active and inactive). |
| 3.5.2.8 | Get Permission | `GET /authorization/permissions/{permissionId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.9 | List Role Permissions | `GET /authorization/roles/{roleId}/permissions` | BUILT | **INTEGRATED** | Capabilities page: the permission list of each active role. |
| 3.5.2.10 | Grant Permission to Role | `POST /authorization/roles/{roleId}/permissions` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.11 | Revoke Permission from Role | `DELETE /authorization/roles/{roleId}/permissions/{permissionId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.12 | Get Role Configuration Summary | `GET /authorization/roles/{roleId}/configuration` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.13 | List Users Assigned to Role | `GET /authorization/roles/{roleId}/users` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.14 | List User Role Assignments | `GET /authorization/users/{userId}/role-assignments` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.15 | Assign Role to User | `POST /authorization/users/{userId}/role-assignments` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.16 | Get Role Assignment | `GET /authorization/role-assignments/{assignmentId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.18 | Revoke Role Assignment | `POST /authorization/role-assignments/{assignmentId}/revoke` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.19 | List Assignment Scopes | `GET /authorization/role-assignments/{assignmentId}/scopes` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.20 | Add Assignment Scope | `POST /authorization/role-assignments/{assignmentId}/scopes` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.21 | Revoke Assignment Scope | `POST /authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.22 | List Role Assignment Rules | `GET /authorization/role-assignment-rules` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.23 | Get Role Assignment Rule | `GET /authorization/role-assignment-rules/{ruleId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.24 | Create Role Assignment Rule | `POST /authorization/role-assignment-rules` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.25 | Revoke Role Assignment Rule | `POST /authorization/role-assignment-rules/{ruleId}/revoke` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.26 | Get Authorization Configuration Metadata | `GET /authorization/configuration` | BUILT | **NOT INTEGRATED** |  |
| 3.5.2.27 | Get My Effective Capabilities | `GET /authorization/me/capabilities` | BUILT | **INTEGRATED** | Loaded after login; drives route and action gating. |
| 3.5.2.28 | List My Assignable Roles | `GET /authorization/me/assignable-roles` | BUILT | **INTEGRATED** | Invite/Add User role picker. |
| 3.5.2.29 | Update Role Permissions | `PATCH /authorization/role-permissions` | BUILT | **INTEGRATED** | Capabilities page Save; sends each role version (`If-Match`). |

### 3.5.3 User Management

| # | API | Method and path | Backend | Frontend | Notes |
| --- | --- | --- | --- | --- | --- |
| 3.5.3.1 | List Users | `GET /users` | BUILT | **INTEGRATED** | User Management directory. |
| 3.5.3.2 | List Eligible Reporting Managers | `GET /users/eligible-reporting-managers` | BUILT | **INTEGRATED** | Invite User reporting-manager picker. |
| 3.5.3.3 | List Departments | `GET /users/departments` | BUILT | **NOT INTEGRATED** |  |
| 3.5.3.4 | Get Department | `GET /users/departments/{departmentId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.3.5 | Create Department | `POST /users/departments` | BUILT | **NOT INTEGRATED** |  |
| 3.5.3.6 | Update Department | `PATCH /users/departments/{departmentId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.3.7 | Activate Department | `POST /users/departments/{departmentId}/activate` | BUILT | **NOT INTEGRATED** |  |
| 3.5.3.8 | Deactivate Department | `POST /users/departments/{departmentId}/deactivate` | BUILT | **NOT INTEGRATED** |  |
| 3.5.3.9 | List Department Role Mappings | `GET /users/departments/{departmentId}/role-mappings` | BUILT | **NOT INTEGRATED** |  |
| 3.5.3.10 | Replace Department Role Mappings | `PUT /users/departments/{departmentId}/role-mappings` | BUILT | **NOT INTEGRATED** |  |
| 3.5.3.11 | List Eligible Departments | `GET /users/eligible-departments` | BUILT | **INTEGRATED** | Invite/Add User department picker. |
| 3.5.3.12 | Get Users Summary | `GET /users/summary` | BUILT | **INTEGRATED** | User Management KPI cards. |
| 3.5.3.13 | List My Team | `GET /users/me/team` | PARTIAL | **INTEGRATED** | My Team page. Backend PARTIAL (see 3.5.0). |
| 3.5.3.14 | Get My Team Summary | `GET /users/me/team/summary` | PARTIAL | **INTEGRATED** | My Team KPI cards. Backend PARTIAL (see 3.5.0). |
| 3.5.3.15 | List User Filter Options | `GET /users/filter-options` | BUILT | **INTEGRATED** | Directory filters. |
| 3.5.3.16 | Get User Details | `GET /users/{userId}` | BUILT | **INTEGRATED** | View User modal. |
| 3.5.3.17 | Update User | `PATCH /users/{userId}` | BUILT | **INTEGRATED** | Edit User modal. |
| 3.5.3.18 | Preview User Deactivation | `GET /users/{userId}/deactivation-preview` | NOT STARTED | **BLOCKED** | Backend NOT STARTED (returns with the R5 transfer). |
| 3.5.3.19 | Deactivate User | `POST /users/{userId}/deactivate` | BUILT | **INTEGRATED** | Deactivate User dialog (`Idempotency-Key`). |
| 3.5.3.20 | List User Edit Options | `GET /users/{userId}/edit-options` | BUILT | **INTEGRATED** | Edit User modal options. |
| 3.5.3.21 | Get User Management Configuration | `GET /users/configuration` | BUILT | **INTEGRATED** | User Management configuration read. |
| 3.5.3.22 | List User Assigned Tenants | `GET /users/{userId}/assigned-tenants` | NOT STARTED | **BLOCKED** | Backend NOT STARTED. |
| 3.5.3.23 | Reactivate User | `POST /users/{userId}/reactivate` | BUILT | **INTEGRATED** | Reactivate User dialog (`Idempotency-Key`). |

### 3.5.9 Notifications

| # | API | Method and path | Backend | Frontend | Notes |
| --- | --- | --- | --- | --- | --- |
| 3.5.9.1 | List My Notifications | `GET /notifications` | BUILT | **INTEGRATED** | Notification history (`getNotificationHistory`). |
| 3.5.9.2 | Get My Notification | `GET /notifications/{notificationDeliveryId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.9.3 | Mark Notification Read | `POST /notifications/{notificationDeliveryId}/read` | BUILT | **INTEGRATED** | Mark one / mark all read (per-id calls). |
| 3.5.9.4 | Archive Notification | `POST /notifications/{notificationDeliveryId}/archive` | BUILT | **NOT INTEGRATED** |  |
| 3.5.9.5 | Dismiss Notification | `POST /notifications/{notificationDeliveryId}/dismiss` | BUILT | **NOT INTEGRATED** |  |
| 3.5.9.6 | Get Unread Badge Count | `GET /notifications/unread-count` | BUILT | **INTEGRATED** | Header bell badge. |
| 3.5.9.7 | Get Notification Preferences | `GET /notifications/preferences` | BUILT | **NOT INTEGRATED** |  |
| 3.5.9.8 | Update Notification Preferences | `PUT /notifications/preferences` | BUILT | **NOT INTEGRATED** |  |

### 3.5.10 Audit

| # | API | Method and path | Backend | Frontend | Notes |
| --- | --- | --- | --- | --- | --- |
| 3.5.10.1 | Search Audit Events | `GET /audit/events` | BUILT | **INTEGRATED** | Audit Log page (search and filters). |
| 3.5.10.2 | Get Audit Event | `GET /audit/events/{auditEventId}` | BUILT | **INTEGRATED** | Audit Log event details. |
| 3.5.10.4 | Request Audit Export | `POST /audit/exports` | DEFERRED | **BLOCKED** | Backend DEFERRED (Phase 2). |
| 3.5.10.5 | Get / Download Audit Export | `GET /audit/exports/{exportId}` | DEFERRED | **BLOCKED** | Backend DEFERRED (Phase 2). |

### 3.5.4 Tenant Management

| # | API | Method and path | Backend | Frontend | Notes |
| --- | --- | --- | --- | --- | --- |
| 3.5.4.1 | Get Prospect Creation Metadata | `GET /tenants/prospect-metadata` | BUILT | **INTEGRATED** | Create Prospect form metadata. |
| 3.5.4.2 | List Metadata Catalogue Entries | `GET /tenants/catalogues/{catalogue}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.4.3 | Get Metadata Catalogue Entry | `GET /tenants/catalogues/{catalogue}/{entryId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.4.4 | Create Metadata Catalogue Entry | `POST /tenants/catalogues/{catalogue}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.4.5 | Update Metadata Catalogue Entry | `PATCH /tenants/catalogues/{catalogue}/{entryId}` | BUILT | **NOT INTEGRATED** |  |
| 3.5.4.6 | Activate Metadata Catalogue Entry | `POST /tenants/catalogues/{catalogue}/{entryId}/activate` | BUILT | **NOT INTEGRATED** |  |
| 3.5.4.7 | Deactivate Metadata Catalogue Entry | `POST /tenants/catalogues/{catalogue}/{entryId}/deactivate` | BUILT | **NOT INTEGRATED** |  |
| 3.5.4.8 | Get Active Bank Tier Scheme | `GET /tenants/tier-scheme` | BUILT | **NOT INTEGRATED** |  |
| 3.5.4.9 | Publish Bank Tier Scheme | `PUT /tenants/tier-scheme` | BUILT | **NOT INTEGRATED** |  |

### 3.5.11 Sales CRM

| # | API | Method and path | Backend | Frontend | Notes |
| --- | --- | --- | --- | --- | --- |
| 3.5.11.1 | Create Prospect | `POST /sales/prospects` | BUILT | **INTEGRATED** | Create Prospect (`Idempotency-Key`). |
| 3.5.11.2 | List Sales Pipeline Prospects | `GET /sales/prospects` | BUILT | **INTEGRATED** | Pipeline backlog (all pages). |
| 3.5.11.3 | Get Sales Pipeline Summary | `GET /sales/prospects/summary` | BUILT | **INTEGRATED** | Pipeline KPI cards. |
| 3.5.11.4 | Get Prospect Details | `GET /sales/prospects/{prospectId}` | BUILT | **INTEGRATED** | Prospect details + ETag. |
| 3.5.11.5 | List Eligible Prospect Owners | `GET /sales/prospects/eligible-owners` | BUILT | **INTEGRATED** | Create Prospect / Assign Owner picker. |
| 3.5.11.6 | Withdraw Prospect Submission | `POST /sales/prospects/{prospectId}/withdraw` | BUILT | **INTEGRATED** | Withdraw dialog (`If-Match`). |
| 3.5.11.7 | Resubmit Prospect for Approval | `POST /sales/prospects/{prospectId}/resubmit` | BUILT | **NOT INTEGRATED** | No frontend call yet. |
| 3.5.11.8 | Archive Prospect | `POST /sales/prospects/{prospectId}/archive` | BUILT | **INTEGRATED** | Archive Prospect dialog (`If-Match`). |
| 3.5.11.9 | Restore Archived Prospect | `POST /sales/prospects/{prospectId}/restore` | BUILT | **INTEGRATED** | Restore Archived Prospect dialog (`If-Match`). |
| 3.5.11.10 | Assign Prospect Owner | `POST /sales/prospects/{prospectId}/assign-owner` | BUILT | **INTEGRATED** | Assign Owner dialog (`If-Match`). |
| 3.5.11.11 | Edit Prospect | `PATCH /sales/prospects/{prospectId}` | BUILT | **INTEGRATED** | Edit Prospect dialog (`If-Match`). |
| 3.5.11.12 | Get Target Periods | `GET /sales/targets/periods` | BUILT | **INTEGRATED** | Assign Target: period options. |
| 3.5.11.13 | Assign Target | `POST /sales/targets` | BUILT | **INTEGRATED** | Assign Target (batch, `Idempotency-Key`). |
| 3.5.11.14 | List Eligible Target Assignees | `GET /sales/targets/eligible-assignees` | BUILT | **INTEGRATED** | Assign Target: assignee picker. |
| 3.5.11.15 | List My Page Targets | `GET /sales/targets` | BUILT | **INTEGRATED** | My Page target table (all pages). |
| 3.5.11.16 | Get My Page Summary | `GET /sales/targets/summary` | BUILT | **INTEGRATED** | My Page KPI tiles. |
| 3.5.11.17 | Get Target Details | `GET /sales/targets/{targetId}` | BUILT | **INTEGRATED** | My Page target details. |
| 3.5.11.18 | Update Target Stage | `POST /sales/targets/{targetId}/stage` | BUILT | **INTEGRATED** | My Page Update Stage dialog (`If-Match`). |
| 3.5.11.19 | Reopen Target | `POST /sales/targets/{targetId}/reopen` | BUILT | **INTEGRATED** | My Page Reopen dialog (`If-Match`). |
| 3.5.11.20 | List Eligible Target Reassignees | `GET /sales/targets/{targetId}/eligible-reassignees` | BUILT | **INTEGRATED** | My Page Reassign dialog: assignee picker. |
| 3.5.11.21 | Reassign Target | `POST /sales/targets/{targetId}/reassign` | BUILT | **INTEGRATED** | My Page Reassign dialog (`If-Match`; needs a recent MFA sign-in). |
| 3.5.11.22 | Request Target Reassignment | `POST /sales/targets/{targetId}/reassignment-requests` | BUILT | **INTEGRATED** | My Page Request Reassignment (Executive route, no `If-Match`). |
| 3.5.11.23 | Send Payment Details | `POST /sales/targets/{targetId}/payment-details/send` | BUILT | **INTEGRATED** | My Page Send Payment Details (kept `Idempotency-Key`). |
| 3.5.11.24 | Confirm Payment | `POST /sales/targets/{targetId}/payment/confirm` | BUILT | **INTEGRATED** | My Page Confirm Payment (`If-Match`; Super Admin, recent MFA sign-in). |
| 3.5.11.25 | Get Organisation Details | `GET /sales/organisation-details` | BUILT | **INTEGRATED** | My Page Organisation Details (read). |
| 3.5.11.26 | Update Organisation Details | `PUT /sales/organisation-details` | BUILT | **INTEGRATED** | My Page Organisation Details (save; `If-Match`, none for the first save). |
| 3.5.11.27 | List Active Clients | `GET /sales/clients` | BUILT | **NOT INTEGRATED** | Called by the Active Clients page on branch `feat/active-client-integration`, which is not merged to batch-1 yet. Stays NOT INTEGRATED until it lands. |
| 3.5.11.28 | Get Active Clients Summary | `GET /sales/clients/summary` | BUILT | **NOT INTEGRATED** | Called by the Active Clients page on branch `feat/active-client-integration`, which is not merged to batch-1 yet. Stays NOT INTEGRATED until it lands. |
| 3.5.11.29 | List Active Client Filter Options | `GET /sales/clients/filter-options` | BUILT | **NOT INTEGRATED** | Called by the Active Clients page on branch `feat/active-client-integration`, which is not merged to batch-1 yet. Stays NOT INTEGRATED until it lands. |
| 3.5.11.30 | Get Client Details | `GET /sales/clients/{tenantId}` | BUILT | **NOT INTEGRATED** | Called by the Active Clients page on branch `feat/active-client-integration`, which is not merged to batch-1 yet. Stays NOT INTEGRATED until it lands. |
| 3.5.11.31 | Invite HR Admin | `POST /sales/clients/{tenantId}/hr-admin-invitation` | BUILT | **NOT INTEGRATED** | Called by the Active Clients page on branch `feat/active-client-integration`, which is not merged to batch-1 yet. Stays NOT INTEGRATED until it lands. |
| 3.5.11.32 | Resend HR Admin Invitation | `POST /sales/clients/{tenantId}/hr-admin-invitation/resend` | BUILT | **NOT INTEGRATED** | Called by the Active Clients page on branch `feat/active-client-integration`, which is not merged to batch-1 yet. Stays NOT INTEGRATED until it lands. |
| 3.5.11.33 | Edit Client Details | `PATCH /sales/clients/{tenantId}` | BUILT | **NOT INTEGRATED** | Called by the Active Clients page on branch `feat/active-client-integration`, which is not merged to batch-1 yet. Stays NOT INTEGRATED until it lands. |
| 3.5.11.34 | Deactivate Client | `POST /sales/clients/{tenantId}/deactivate` | BUILT | **NOT INTEGRATED** | Called by the Active Clients page on branch `feat/active-client-integration`, which is not merged to batch-1 yet. Stays NOT INTEGRATED until it lands. |
| 3.5.11.35 | Restore Client | `POST /sales/clients/{tenantId}/restore` | BUILT | **NOT INTEGRATED** | Called by the Active Clients page on branch `feat/active-client-integration`, which is not merged to batch-1 yet. Stays NOT INTEGRATED until it lands. |
| 3.5.11.36 | Get Sales Performance Summary | `GET /sales/performance/summary` | BUILT | **INTEGRATED** | Sales Performance KPIs, charts and team bars. |
| 3.5.11.37 | List Sales Performance Ranking | `GET /sales/performance/ranking` | BUILT | **INTEGRATED** | Sales Performance ranking. |
| 3.5.11.38 | List Sales Performance Pending Targets | `GET /sales/performance/pending` | BUILT | **INTEGRATED** | Sales Performance pending targets. |
| 3.5.11.39 | Export Sales Performance | `POST /sales/performance/export` | BUILT | **INTEGRATED** | Sales Performance Export CSV (Super Admin, recent MFA sign-in). |
| 3.5.11.40 | Get Sales Dashboard | `GET /sales/dashboard` | BUILT | **NOT INTEGRATED** | Dashboard still reads the legacy mock tenant/target model. |

### 3.5.12 Approvals

| # | API | Method and path | Backend | Frontend | Notes |
| --- | --- | --- | --- | --- | --- |
| 3.5.12.1 | List Approval Requests | `GET /approvals` | BUILT | **INTEGRATED** | Pending Approvals panel. |
| 3.5.12.2 | Get Approval Request | `GET /approvals/{approvalRequestId}` | BUILT | **INTEGRATED** | Approve/Reject dialogs. |
| 3.5.12.3 | Approve Prospect Request | `POST /approvals/{approvalRequestId}/approve` | BUILT | **INTEGRATED** | Sends `X-Approval-Version`. |
| 3.5.12.4 | Reject Prospect Request | `POST /approvals/{approvalRequestId}/reject` | BUILT | **INTEGRATED** | Sends `X-Approval-Version`. |
| 3.5.12.5 | Reassign Pending Approval Reviewer | `POST /approvals/{approvalRequestId}/reassign` | BUILT | **NOT INTEGRATED** | No frontend call yet. |
| 3.5.12.6 | Bulk Approve Prospect Requests | `POST /approvals/bulk-approve` | BUILT | **INTEGRATED** | Pending Approvals bulk approve (up to 50 per request). |
| 3.5.12.7 | Pending Review Summary | `GET /approvals/summary` | BUILT | **INTEGRATED** | Pending Approvals summary tiles. |

## Not integrated, backend ready

Built in the backend but not yet called by the React app on batch-1: Active Clients (3.5.11.27 to .35; wired on branch `feat/active-client-integration`, not merged yet, so the batch-1 page still reads the mock tenant model), the Sales Dashboard (3.5.11.40), recognised devices (2.8.16), logout-others, single-invitation read, role, assignment, scope and rule administration beyond the capabilities matrix (2.8.11, 2.8.12, 2.8.14, 2.8.15, 2.8.17, 2.8.18), departments administration, notification preferences, get, archive and dismiss, tenant metadata catalogue admin and tier scheme, resubmit prospect, and reassign approval reviewer.

## How this page is kept up to date

On each backend status refresh (3.5.0) or frontend change that adds or removes an API call, re-read `src/features/*/services/*.ts` and the page hooks, then update the Frontend column and the counts. Status is based on code reading only.
