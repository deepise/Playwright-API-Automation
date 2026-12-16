---
pageId: "165543972"
title: "2.8.0. API Error Codes"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T17:04:02.921Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165543972/2.8.0.+API+Error+Codes"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: []
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.0. API Error Codes

> **Source.** Built from the backend code (every `BusinessException` subclass and the global exception filter) and the repository's error catalogue, `docs/blueprint/error-codes.md`, on 2026-12-07 at commit `f42e3cd4`. All 223 codes below were checked against the code: each appears with the HTTP status shown. If this page and the API disagree, the API is right; raise the difference so the page gets corrected.

This page lists every error the backend sends, grouped by module and sorted by `appCode`. Flow pages (2.8.1 onwards) say what to do with the codes of one journey; this page says what each code means.

## How to read this page

- **Branch on** `appCode`**, not on** `httpCode` **or the message text.** An `appCode` is a 4-digit string and always comes with the same `httpCode`. The first digit tells the module: 0 system, 1 Identity, 2 Authorization, 3 User Management, 4 Tenant Management and Sales CRM, 5 Approvals, 6 Notifications, 7 Audit.

- **Error body.** `{ httpStatus, httpError, appCode, message, traceId, data }`. `data` is normally empty. `0001` puts the field messages there; a few codes put structured detail there and the Reason says so. Log `traceId` with any bug report.

- **Retry-After.** Rate-limit and cooldown codes (`429`, some `403`/`423`) send a `Retry-After` header in seconds. Wait that long before retrying.

- **Every route can return** `401 / 1020` (access token rejected), `403 / 1043` (password change pending), `400 / 0001`, `429` from the platform throttler and `500 / 0000`. They are not repeated in each route's own page.

- **Raised by** names the API numbers (3.5.x.y) or screens that can return the code. Where the backend catalogue gives no route, it names the group of routes instead.

- Codes that are reserved or never returned are listed at the end, so their numbers are not reused.

## System (0000-0999)

Raised by the platform itself, on any route.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 500 | `0000` | Unexpected failure, or any generic error with no dedicated code. The message is always generic; log the traceId. | Any route |
| 400 | `0001` | Request validation failed (a field is missing or wrong, or the body is not valid JSON). data lists the field messages. | Any route with a body or query |
| 404 | `0002` | No endpoint matches the requested URL. | Any URL |
| 413 | `0003` | Request body is larger than the allowed size (global limit or a route's own cap). | Routes with a body |
| 403 | `0005` | Origin check failed on a cookie-based call: the Origin header is missing, untrusted, or the call was a page navigation. | Login, MFA, refresh, password recovery, invitation accept |

## Identity (1000-1999)

Login, MFA, tokens, passwords, invitations, sessions, devices, push tokens, step-up MFA and profile.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 401 | `1001` | Authentication failed | 3.5.1.1 |
| 429 | `1002` | Login request rate limited | 3.5.1.1 |
| 503 | `1003` | Authentication/MFA initiation unavailable | 3.5.1.1 |
| 401 | `1004` | Incorrect Login MFA OTP; retries remain | 3.5.1.2 |
| 401 | `1005` | Login MFA challenge/flow expired | 3.5.1.2 |
| 403 | `1006` | Login MFA attempts exhausted | 3.5.1.2 |
| 401 | `1007` | Login MFA challenge invalid/unusable | 3.5.1.2 |
| 429 | `1009` | Login MFA verification rate limited | 3.5.1.2 |
| 503 | `1010` | Authentication completion unavailable | 3.5.1.2 |
| 429 | `1011` | Login MFA resend cooldown | 3.5.1.3 |
| 403 | `1012` | Login MFA maximum resends exceeded | 3.5.1.3 |
| 401 | `1013` | Login MFA resend challenge invalid/unusable | 3.5.1.3 |
| 401 | `1014` | Login MFA resend authentication flow expired | 3.5.1.3 |
| 429 | `1015` | Login MFA resend rate limited | 3.5.1.3 |
| 503 | `1016` | Login MFA resend unavailable | 3.5.1.3 |
| 401 | `1017` | Refresh credential/session invalid or no longer usable | 3.5.1.4 |
| 429 | `1018` | Refresh requests rate limited | 3.5.1.4 |
| 503 | `1019` | Refresh unavailable | 3.5.1.4 |
| 401 | `1020` | Authenticated session invalid or expired; shared by the global guard on every protected route | 3.5.1.5 / global guard |
| 429 | `1021` | Logout Current Session rate limited | 3.5.1.5 |
| 503 | `1022` | Logout Current Session unavailable | 3.5.1.5 |
| 429 | `1024` | Logout Other Sessions rate limited | 3.5.1.6 |
| 503 | `1025` | Logout Other Sessions unavailable | 3.5.1.6 |
| 429 | `1027` | Logout All Sessions rate limited | 3.5.1.7 |
| 503 | `1028` | Logout All Sessions unavailable | 3.5.1.7 |
| 429 | `1029` | Forgot Password rate limited | 3.5.1.8 |
| 503 | `1030` | Forgot Password initiation unavailable | 3.5.1.8 |
| 400 | `1031` | Reset token invalid or unusable (Verify Password Reset and Reset Password) | 3.5.1.9 |
| 429 | `1032` | Verify Password Reset rate limited | 3.5.1.9 |
| 503 | `1033` | Verify Password Reset unavailable | 3.5.1.9 |
| 400 | `1034` | Password policy/history rejection (Change, Reset and Initial Password) | 3.5.1.10 / 3.5.1.11 |
| 429 | `1035` | Reset Password rate limited | 3.5.1.10 |
| 503 | `1036` | Reset Password unavailable | 3.5.1.10 |
| 400 | `1037` | Current password incorrect | 3.5.1.11 |
| 429 | `1038` | Change Password rate limited | 3.5.1.11 |
| 503 | `1039` | Change Password unavailable | 3.5.1.11 |
| 400 | `1040` | Invitation invalid or unusable (Validate Invitation; Accept Invitation reuses it) | 3.5.1.12 |
| 429 | `1041` | Invitation validation rate limited | 3.5.1.12 |
| 503 | `1042` | Invitation validation unavailable | 3.5.1.12 |
| 403 | `1043` | Password change required; restricted session | Global guard |
| 429 | `1044` | Invitation acceptance rate limit exceeded | 3.5.1.13 |
| 503 | `1045` | Invitation acceptance temporarily unavailable | 3.5.1.13 |
| 409 | `1054` | User cannot be invited in the current state | 3.5.1.16 |
| 429 | `1055` | Invitation management rate limit exceeded | 3.5.1.16 |
| 503 | `1056` | Invitation management temporarily unavailable | 3.5.1.16 |
| 404 | `1057` | Invitation not found | 3.5.1.17 |
| 409 | `1058` | Invitation cannot be changed in the current state | 3.5.1.17 |
| 429 | `1059` | Invitation resend cooldown is active | 3.5.1.17 |
| 403 | `1060` | Invitation resend limit exceeded | 3.5.1.17 |
| 503 | `1061` | Identity context temporarily unavailable | 3.5.1.19 |
| 429 | `1062` | Session list rate limit exceeded | 3.5.1.20 |
| 503 | `1063` | Session list temporarily unavailable | 3.5.1.20 |
| 404 | `1064` | Session not found | 3.5.1.21 |
| 429 | `1065` | Session revocation rate limit exceeded | 3.5.1.21 |
| 503 | `1066` | Session revocation temporarily unavailable | 3.5.1.21 |
| 429 | `1067` | Device list rate limit exceeded | 3.5.1.22 |
| 503 | `1068` | Device list temporarily unavailable | 3.5.1.22 |
| 404 | `1069` | Device not found | 3.5.1.23 |
| 429 | `1070` | Device revocation rate limit exceeded | 3.5.1.23 |
| 503 | `1071` | Device revocation temporarily unavailable | 3.5.1.23 |
| 429 | `1072` | Identity context rate limit exceeded | 3.5.1.19 |
| 503 | `1073` | Authentication validation temporarily unavailable | 3.5.1.I1 / global guard |
| 503 | `1074` | Invitation discovery temporarily unavailable | 3.5.1.24 / 3.5.1.25 |
| 503 | `1075` | Identity metadata temporarily unavailable | 3.5.1.26 / 3.5.1.27 |
| 429 | `1076` | Identity discovery rate limit exceeded | 3.5.1.24-3.5.1.27 |
| 404 | `1077` | Invitation not found or unavailable (Get Invitation) | 3.5.1.25 |
| 429 | `1078` | Step-up MFA resend cooldown | 3.5.1.28 |
| 403 | `1079` | Step-up MFA maximum resends exceeded | 3.5.1.28 |
| 429 | `1080` | Step-up MFA request rate limited | 3.5.1.28 |
| 503 | `1081` | Step-up MFA request unavailable | 3.5.1.28 |
| 401 | `1082` | Incorrect step-up MFA code; retries remain | 3.5.1.29 |
| 401 | `1083` | Step-up MFA challenge expired | 3.5.1.29 |
| 403 | `1084` | Step-up MFA attempts exhausted | 3.5.1.29 |
| 401 | `1085` | Step-up MFA challenge invalid/unusable | 3.5.1.29 |
| 429 | `1086` | Step-up MFA verification rate limited | 3.5.1.29 |
| 503 | `1087` | Step-up MFA verification unavailable | 3.5.1.29 |
| 403 | `1088` | Push registration is not supported for this device. | 3.5.1.30 |
| 429 | `1089` | Push token registration rate limit exceeded. | 3.5.1.30 |
| 503 | `1090` | Push token registration temporarily unavailable. | 3.5.1.30 |
| 429 | `1091` | Push token removal rate limit exceeded. | 3.5.1.31 |
| 503 | `1092` | Push token removal temporarily unavailable. | 3.5.1.31 |
| 422 | `1093` | Bank invitation role or scope is not valid. | 3.5.1.32 |
| 422 | `1094` | Bulk invitation rows are not valid. | 3.5.1.34 |
| 409 | `1095` | Bulk invitation validation is out of date; validate again. | 3.5.1.34 |
| 429 | `1111` | Profile update rate limit exceeded. | 3.5.1.35 |
| 503 | `1112` | Profile update temporarily unavailable. | 3.5.1.35 |
| 423 | `1113` | Account temporarily locked due to too many failed login attempts. | 3.5.1.1 |

## Authorization (2000-2999)

Roles, permissions, role assignments, scopes and delegation rules.

A dependency or lock Authorization needs is unavailable (Tenant Management, User Management or its own state). Also sent when the Super Admin authority cannot be decided. Retry with backoff; do not log the user out.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 404 | `2002` | Role not found / unavailable to caller | 3.5.2.2, 3.5.2.9, 3.5.2.15, 3.5.2.24, 3.5.2.13 and others |
| 409 | `2003` | Role code already exists | 3.5.2.3 |
| 409 | `2004` | System role metadata is immutable through this API | 3.5.2.4 |
| 422 | `2006` | Permission reference is unknown or unavailable | 3.5.2.8, 3.5.2.10, 3.5.2.11 |
| 403 | `2008` | The signed-in user is not allowed to do this. Hide the feature or show "not permitted"; do not retry. | Authorization HTTP endpoints |
| 403 | `2009` | Recent MFA required for this action. Run step-up MFA (2.8.28), then repeat the action. | Authorization HTTP endpoints |
| 409 | `2010` | Required approval is not complete; operation not executed. | Authorization HTTP endpoints (a `PENDING_APPROVAL` decision) |
| 404 | `2011` | Role assignment not found / unavailable to caller. | 3.5.2.16, 3.5.2.19, 3.5.2.20, 3.5.2.18, 3.5.2.21 |
| 404 | `2012` | Assignment scope not found / unavailable to caller. | 3.5.2.21 |
| 404 | `2013` | Role assignment rule not found / unavailable to caller. | 3.5.2.23, 3.5.2.25 |
| 412 | `2014` | Resource changed; fetch current representation and retry deliberately. | 3.5.2.20, 3.5.2.4, 3.5.2.10, 3.5.2.11, 3.5.2.25 and others |
| 409 | `2015` | Requested lifecycle transition cannot be performed. | 3.5.2.20, 3.5.2.15, 3.5.2.6, 3.5.2.10, 3.5.2.18 and others |
| 422 | `2016` | Requested scope or validity window is not eligible. | 3.5.2.15, 3.5.2.20 |
| 409 | `2017` | Equivalent overlapping role assignment already exists. | 3.5.2.15, 3.5.2.20 |
| 409 | `2018` | Equivalent rule already exists as ACTIVE. | 3.5.2.24 |
| 409 | `2019` | Protected-role safeguard prevents this change. | 3.5.2.15, 3.5.2.20, 3.5.2.24, 3.5.2.5, 3.5.2.6 and others |
| 503 | `2020` | Authorization routes, List Users, List Eligible Reporting Managers, List Eligible Departments and the Department routes (3.5.3.3 to 3.5.3.10) |  |
| 429 | `2021` | Authorization request rate limit exceeded | Authorization HTTP endpoints |
| 409 | `2022` | Requested Authorization feature is disabled. | 3.5.2.15, 3.5.2.20, 3.5.2.27, 3.5.2.3, 3.5.2.5 and others |
| 409 | `2023` | Idempotency key reused for a different request. | 3.5.2.15, 3.5.2.20, 3.5.2.24 |
| 409 | `2024` | Equivalent assignment scope already exists as ACTIVE. | 3.5.2.20 |
| 428 | `2025` | Required request precondition is missing | 3.5.2.20, 3.5.2.4, 3.5.2.10, 3.5.2.11, 3.5.2.25 and others |
| 404 | `2026` | User not found or unavailable to caller. | 3.5.2.14, 3.5.2.15 |
| 422 | `2027` | Bank access plan is not valid. | 3.5.2.30 |

## User Management (3000-3999)

Users directory, user lifecycle, departments and Sales Team.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 404 | `3001` | The user in the URL does not exist or is outside the caller's authority; the message never says which. | 3.5.3.16 Get User Details, 3.5.3.17 Update User, 3.5.3.20 List User Edit Options |
| 503 | `3010` | A user-directory read could not reach a dependency (department catalogue, quota, Tenant Management), timed out or its limiter was down; retry later. | 3.5.3.1, 3.5.3.2, 3.5.3.11, 3.5.3.16, 3.5.3.20, 3.5.3.21 (directory reads) |
| 429 | `3011` | Too many user-directory or user-detail reads in a short time. Sends Retry-After. | 3.5.3.1, 3.5.3.2, 3.5.3.16, 3.5.3.20, 3.5.3.21 |
| 403 | `3012` | The chosen reporting manager is not allowed for this person: unknown, inactive, wrong position, outside the actor's reach, not the nearest eligible superior, or stale. | 3.5.1.16 Send User Invitation, 3.5.3.17 Update User |
| 404 | `3013` | The department id does not exist (checked only after the caller is authorised for the department catalogue). | Department administration routes 3.5.3.4-3.5.3.10 |
| 409 | `3014` | A department with this code already exists. | 3.5.3.5 Create Department |
| 422 | `3015` | The department chosen is unknown, inactive, unmapped or not the Sales department where Sales is required; the reason is not disclosed. | 3.5.1.16 Send User Invitation, Update User |
| 412 | `3016` | The If-Match version on a department change is stale; refetch the department and retry, even if it already has the requested state. | Department administration routes 3.5.3.6-3.5.3.8, 3.5.3.10 |
| 428 | `3017` | A required If-Match or Idempotency-Key header is missing from the request. | Department admin routes (3.5.3.5-3.5.3.8, 3.5.3.10), 3.5.3.17 Update User, 3.5.3.19 Deactivate User |
| 409 | `3018` | Department rules prevent the change, for example deactivating Sales, changing a fixed Sales mapping or setting a default on an inactive department. | Department routes 3.5.3.7, 3.5.3.8, 3.5.3.10 |
| 503 | `3019` | The department catalogue, its lock or its rate limiter was unavailable; nothing was changed. Retry later. | Department administration routes 3.5.3.3-3.5.3.10 |
| 429 | `3020` | Too many department-management requests in a short time. Sends Retry-After. | Department administration routes 3.5.3.3-3.5.3.10 |
| 409 | `3021` | The Idempotency-Key was already used with a different Create Department request. | 3.5.3.5 Create Department |
| 412 | `3022` | The user changed since it was loaded (stale If-Match version); refetch the user and retry. | 3.5.3.17 Update User |
| 409 | `3023` | The user's current state does not allow this edit (for example lifecycle state, or an ambiguous primary Sales assignment). | 3.5.3.17 Update User, 3.5.3.20 List User Edit Options |
| 409 | `3024` | The user has direct reports and no ancestor manager is eligible to receive them, so deactivation cannot proceed; nothing changes. | 3.5.3.19 Deactivate User |
| 409 | `3026` | This action is not allowed on this user, for example editing yourself or the root user, or a deactivation plan that is too large. | 3.5.3.17 Update User, 3.5.3.19 Deactivate User, 3.5.3.20 List User Edit Options |
| 503 | `3027` | A user-management command or edit-options read could not complete (lock, dependency, limiter or audit handoff down); nothing was committed. Retry later. | 3.5.3.17 Update User, 3.5.3.19 Deactivate User, 3.5.3.20 List User Edit Options |
| 429 | `3028` | Too many user-management write requests in a short time. Sends Retry-After. | 3.5.3.17 Update User, 3.5.3.19 Deactivate User |
| 409 | `3029` | The user still has open Sales obligations (for example prospects or a pending proposal) and no recipient exists to take them, so deactivation is refused. | 3.5.3.19 Deactivate User |
| 409 | `3030` | The user's lifecycle state does not allow this action, for example deactivating an already deactivated user or reactivating one that is not deactivated. | 3.5.3.19 Deactivate User, 3.5.3.23 Reactivate User, bank-user delete/restore |
| 409 | `3031` | The role or reporting manager chosen for reactivation is not allowed for this actor or not an eligible manager for that role. | 3.5.3.23 Reactivate User |
| 409 | `3032` | The role change is refused because the user's direct reports could not report to the new role. data\[0\] has newPosition, directReportCount and reports. | 3.5.3.17 Update User, 3.5.3.20 List User Edit Options |
| 409 | `3033` | The role change is refused because no eligible reporting manager exists for the new role. data\[0\].newPosition names the role. | 3.5.3.17 Update User, 3.5.3.20 List User Edit Options |

## Tenant Management: catalogues and tenants (4000-4099)

Metadata catalogues, the bank tier scheme and the tenant access guard.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 404 | `4001` | The tenant (bank) id in the request does not match any bank. | Tenant and bank administration routes (tenant lookup) |
| 403 | `4002` | The user's bank is not ACTIVE, so an external user is blocked on every protected route except Logout Current Session. | Global access-token guard; most protected routes |
| 404 | `4010` | The reference-data entry (bank type, CBS, state, lead source) is missing or not of the catalogue named in the path. | Tenant Management 3.5.4.1-3.5.4.9 |
| 409 | `4011` | A new reference-data entry reuses a code already present in that catalogue; codes cannot be changed. | Tenant Management 3.5.4.1-3.5.4.9 |
| 422 | `4012` | A selected bank type, CBS, state or lead source is inactive or not allowed for this new or edited bank or client. | Create/Resubmit Prospect, Update Bank Details, Edit Client |
| 428 | `4013` | A required If-Match or Idempotency-Key header is missing on a Tenant Management request. | Tenant Management 3.5.4.1-3.5.4.9 |
| 412 | `4014` | The catalogue entry or tier scheme changed since it was loaded (stale If-Match); refetch and retry. | Tenant Management 3.5.4.1-3.5.4.9 |
| 409 | `4015` | Published tier ranges are invalid: they must start at 1, have no gaps or overlaps, and end with one unbounded range. | Publish Tier Scheme (Tenant Management 3.5.4.x) |
| 503 | `4016` | Tenant Management is temporarily unavailable (database, lock, limiter or timeout failure); nothing was saved, retry later. | Tenant Management 3.5.4.1-3.5.4.9 |
| 429 | `4017` | Too many Tenant Management requests from this caller; wait before retrying. Sends Retry-After. | Tenant Management 3.5.4.1-3.5.4.9 |
| 409 | `4018` | The same Idempotency-Key was reused with a different request body. | Tenant Management 3.5.4.1-3.5.4.9 |

## Sales CRM (4100-4199)

Prospects, targets, My Page, Active Clients and Sales Performance. This range is delegated by Tenant Management.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 404 | `4101` | The prospect does not exist or is outside the caller's authority; the id is not echoed. | Sales CRM prospect routes 3.5.11.1-3.5.11.7, Assign Prospect Owner 3.5.11.10 |
| 409 | `4102` | The bank registration number already belongs to another bank or prospect. | Create/Edit/Resubmit Prospect (3.5.11.1-3.5.11.7) |
| 409 | `4103` | The prospect's current admission state does not allow this action. | Sales CRM prospect routes 3.5.11.1-3.5.11.7, Assign Prospect Owner 3.5.11.10 |
| 428 | `4104` | A required If-Match or Idempotency-Key header is missing on a Sales CRM request. | Sales CRM prospect routes 3.5.11.1-3.5.11.7, Assign Prospect Owner 3.5.11.10 |
| 412 | `4105` | The prospect changed since it was loaded (stale If-Match); refetch and retry. | Sales CRM prospect routes 3.5.11.1-3.5.11.7, Assign Prospect Owner 3.5.11.10 |
| 422 | `4106` | The proposed Sales owner is not an active, eligible Head, Manager or Executive within the caller's authority (Heads/Managers: self or downline only). | Create Prospect 3.5.11.1, Assign Prospect Owner 3.5.11.10 |
| 503 | `4107` | Sales CRM is temporarily unavailable (database, lock, limiter or timeout failure); nothing was saved, retry later. | Sales CRM prospect routes 3.5.11.1-3.5.11.7 |
| 429 | `4108` | Too many Sales CRM requests from this caller; wait before retrying. Sends Retry-After. | Sales CRM prospect routes 3.5.11.1-3.5.11.7, Assign Prospect Owner 3.5.11.10 |
| 409 | `4109` | The same Idempotency-Key was reused with a different request body. | Sales CRM prospect routes 3.5.11.1-3.5.11.7, Assign Prospect Owner 3.5.11.10 |
| 409 | `4110` | No eligible Sales Head or Super Admin exists above the submitter to review the prospect, so nothing was submitted. | Sales CRM prospect routes 3.5.11.1-3.5.11.7 |
| 409 | `4111` | A prospect in the batch already has an open target, so the whole batch is rolled back. | Assign Target 3.5.11.13 |
| 409 | `4112` | The prospect's lead rating (Hot, Warm, Cold) cannot be changed while it has an open target. | Edit Prospect |
| 404 | `4113` | The target does not exist or is outside the caller's scope. | My Page target reads and writes |
| 409 | `4114` | The requested stage change is not reachable from the target's current stage (or Reopen on a target not Awaiting Payment). | My Page stage change and Reopen |
| 409 | `4115` | The target is completed, closed or Awaiting Payment, so this operation is not allowed on it. | My Page target commands, Confirm Payment, approval decisions |
| 409 | `4116` | A reassignment request is already pending for this target; no second request or direct reassignment. | My Page reassignment request and direct Reassign Target |
| 409 | `4117` | Payment details cannot be sent: the target is not at Subscription Requested or the chosen contact has no address. | My Page Send Payment Details |
| 409 | `4118` | Payment cannot be confirmed because payment details were not sent for this target yet. | My Page Confirm Payment |
| 409 | `4119` | Payment is already confirmed for this target; it is completed. | My Page Confirm Payment |
| 409 | `4120` | No Super Admin has saved the organisation details yet, so payment details cannot be prepared. | My Page Send Payment Details, Organisation Details |
| 412 | `4121` | The target changed since it was loaded (stale If-Match); refetch and retry. | My Page target APIs |
| 412 | `4122` | The organisation details changed since they were loaded (stale If-Match); refetch and retry. | Organisation Details update |
| 409 | `4123` | A prospect created by a Sales Executive who still owns it can only be assigned to that Executive; Heads and Super Admins are exempt. | Assign Target 3.5.11.13 |
| 409 | `4124` | The prospect has an open target, so its owner cannot be changed here; use Reassign Target. | Assign Prospect Owner 3.5.11.10 |
| 404 | `4125` | The client id is unknown or belongs to a bank that is still a prospect. | Active Clients routes (View/Edit/Deactivate/Restore, HR Admin invite) |
| 409 | `4126` | The client is inactive, so Invite/Resend HR Admin, Edit Client or Deactivate Client is refused. | Invite/Resend HR Admin, Edit Client, Deactivate Client |
| 409 | `4127` | The client is not inactive, so it cannot be restored. | Restore Client |
| 409 | `4128` | An HR Admin was already invited (pending unexpired invitation) or is already active for this client. | Invite HR Admin |
| 409 | `4129` | There is no pending HR Admin invitation to resend (none, expired, revoked or accepted). | Resend HR Admin Invitation |
| 403 | `4130` | Only a Super Admin or Sales Head may use the team filter; Managers and Executives sent the team parameter. | Sales Performance summary, ranking, pending targets |
| 404 | `4131` | The selected team key names nobody selectable (unknown, inactive or non-Sales user, or not a Head/Manager). | Sales Performance reads and export |
| 409 | `4132` | The export selection is larger than the allowed target count; narrow the period or team. | Sales Performance export |
| 403 | `4133` | Only a Super Admin or Sales Head can restart a Lost or Rejected prospect; the whole Assign Target batch is refused. | Assign Target 3.5.11.13 |

## Tenant Management: bank administration (4200-4299)

Bank details, fact sheet, regions and branches, import, bank users.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 503 | `4200` | The bank's tenant workspace is not ready (missing or not READY schema), so fact sheet, regions and branches cannot be used. | Bank administration 3.5.4.14-3.5.4.20 |
| 428 | `4201` | The If-Match header is missing on a bank administration request. | Bank administration 3.5.4.14-3.5.4.20 |
| 412 | `4202` | The bank administration data changed since it was loaded (stale If-Match); refetch and retry. | Bank administration 3.5.4.14-3.5.4.20 |
| 409 | `4203` | The same Idempotency-Key was reused with a different request. | Bank administration 3.5.4.14-3.5.4.20 |
| 429 | `4204` | Too many bank administration requests; wait before retrying. Sends Retry-After. | Bank administration 3.5.4.14-3.5.4.20 |
| 503 | `4205` | Bank administration is temporarily unavailable (schema read, limiter or lock failure); retry later. | Bank administration 3.5.4.14-3.5.4.20 |
| 409 | `4206` | A region with this code or name already exists in the bank (case-insensitive). | Create/Update Region, Apply Import (3.5.4.14-3.5.4.20) |
| 409 | `4207` | A branch with this code or name already exists in the bank (case-insensitive). | Create/Update Branch, Apply Import (3.5.4.14-3.5.4.20) |
| 409 | `4208` | The region or branch cannot be deactivated while active users are assigned to it. data lists up to 50 users, totalAffected and truncated. | Deactivate Region/Branch (3.5.4.14-3.5.4.20) |
| 409 | `4209` | The import cannot be applied because re-validation found blocking problems; validate the file and fix them. | Apply Import (3.5.4.14-3.5.4.20) |
| 409 | `4210` | The region is inactive, so a branch cannot be created in or moved to it. | Create/Update Branch (3.5.4.14-3.5.4.20) |
| 404 | `4211` | The region does not exist. | Bank administration 3.5.4.14-3.5.4.20 |
| 404 | `4212` | The branch does not exist. | Bank administration 3.5.4.14-3.5.4.20 |
| 409 | `4214` | The region still has active branches, so it cannot be deactivated. | Deactivate Region (3.5.4.14-3.5.4.20) |
| 409 | `4215` | Active branches would exceed the maximum for the bank's tier. data gives limit and current. | Create Branch, Update Branch (reactivate), Apply Import |

## Approvals (5000-5999)

Approval requests: list, decide, bulk approve, reassign reviewer.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 404 | `5001` | The approval request does not exist or is outside the caller's review authority. | Approvals routes 3.5.12.x (Get, Approve, Reject, Reassign) |
| 409 | `5002` | The approval request is already approved, rejected or cancelled and cannot be decided again. | Approvals Approve, Reject, Reassign |
| 403 | `5003` | The person deciding the request is the one who submitted it; self-review is not allowed. | Approvals Approve, Reject |
| 428 | `5010` | The required X-Approval-Version or Idempotency-Key header is missing (If-Match is not used). | Approvals Approve, Reject, Reassign, Bulk Approve |
| 412 | `5011` | The approval request changed since it was loaded (stale X-Approval-Version); refresh and retry. | Approvals Approve, Reject, Reassign |
| 409 | `5012` | The reviewer for this request changed or is no longer available; reassign before deciding. | Approvals Approve, Reject (3.5.12.3, 3.5.12.4) |
| 503 | `5013` | Approvals could not be read or changed because a dependency, lock, limiter or audit handoff was unavailable; nothing committed. Retry later. | Approvals routes 3.5.12.x |
| 429 | `5014` | Too many approval read or decision requests in a short time. Sends Retry-After. | Approvals routes 3.5.12.x |
| 409 | `5015` | The Idempotency-Key was already used with a different approval request. | Approvals Approve, Reject, Reassign, Bulk Approve |
| 409 | `5016` | This request type (target reassignment) cannot be approved in bulk; it is reported as skipped in the item result, approve it individually. | 3.5.12.6 Bulk Approve (per-item result) |

## Notifications (6000-6999)

In-app inbox and notification preferences.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 404 | `6001` | The notification does not exist, belongs to another user, is not an in-app notification, or is outside the retention window. | Notification inbox: Get, Mark Read, Archive, Dismiss (3.5.9.x) |
| 409 | `6002` | The in-app notification's current state does not allow this change, for example modifying an archived one. | Notification inbox state changes (3.5.9.x) |
| 403 | `6003` | This notification feature (Archive, Dismiss or Preferences update) is switched off in this environment. | Notification Archive, Dismiss, Preferences PUT (3.5.9.x) |
| 409 | `6006` | The notification preference is not user-configurable. | 3.5.9.8 Update Notification Preferences |
| 409 | `6007` | The notification preference was changed by another request; reload and retry. | 3.5.9.8 Update Notification Preferences |
| 503 | `6008` | Notifications could not be served (temporary dependency or rate-limit store outage). Retry later. | Notification inbox and preferences routes 3.5.9.1-3.5.9.8 |
| 429 | `6009` | Too many notification inbox or preference requests in a short time. Sends Retry-After. | Notification inbox and preferences routes 3.5.9.1-3.5.9.8 |

## Audit (7000-7999)

Audit event search and detail.

| httpCode | appCode | Reason | Raised by |
| --- | --- | --- | --- |
| 404 | `7001` | The audit event does not exist, is outside the caller's scope, or is past active retention; the response is the same for all cases. | Get Audit Event (3.5.10.x) |
| 403 | `7004` | The caller asked for an audit scope (tenant, or cross-tenant search) it is not authorised for. | Audit search and detail (3.5.10.x) |
| 400 | `7005` | The audit search date range or result window is too large. | Audit search (3.5.10.x) |
| 403 | `7006` | Audit queries are switched off in this environment. | Audit search and detail (3.5.10.x) |
| 422 | `7007` | The search starts before the active-retention cutoff, so the range needs archived audit history. | Audit search (3.5.10.x) |
| 503 | `7008` | The audit service or its query store was temporarily unavailable or timed out. Retry later. | Audit search and detail (3.5.10.x) |
| 429 | `7009` | Too many audit search or detail requests in a short time. Sends Retry-After. | Audit search and detail (3.5.10.x) |

## Reserved codes (never returned)

| appCode | Note |
| --- | --- |
| `0004` | Never returned. Kept so the number is not reused. |
| `1008`, `1023`, `1026` | Historical Identity codes, superseded by `1005` and `1020`. Never returned. |
| `1046` to `1053` | Activation MFA codes, retired on 2026-11-23 when Accept Invitation started activating the account. Never returned. |
| `3025` | Allocated for a stale deactivation preview. Never raised. |
| `4213` | Allocated for "tier scheme not active". Never returned. |
| `6004`, `6005`, `6010` | Internal notification contracts only. No HTTP route returns them. |
| `7002`, `7003` | Audit ingestion errors between modules. No HTTP route returns them. |
