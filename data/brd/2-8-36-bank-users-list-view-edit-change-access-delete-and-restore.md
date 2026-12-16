---
pageId: "165838857"
title: "2.8.36. Bank Users: List, View, Edit, Change Access, Delete and Restore"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-12-07T16:33:25.047Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165838857/2.8.36.+Bank+Users+List+View+Edit+Change+Access+Delete+and+Restore"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["tenants","users"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.36. Bank Users: List, View, Edit, Change Access, Delete and Restore

> **Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, detached HEAD at the merge of PR #201 on the `feat/bank-admin-hr` line of work). Controllers, DTOs, error contracts, the permission seed and the end-to-end tests of the bank user routes were read. If this page and the API disagree, the API is right.

## When this flow applies

The **Users** screen of one bank: a directory with KPI cards and filters, a details drawer, and the HR Admin's row actions (edit name and phone, change roles and access, delete, restore, resend an invitation). Every route is under `/api/v1/tenants/{tenantId}/users`, where `{tenantId}` is the bank. These are **new bank routes**: do not use the Sales User Directory routes (`GET /users`, `POST /users/{userId}/deactivate`, 2.8.13) for bank users, because those are platform-scoped and use a different ETag.

How users get into the list is on 2.8.35 (single and bulk invitation). The invitee's own journey is on 2.8.9. Regions and branches are managed on 2.8.34 and are the values a Regional Manager and a Branch Manager are scoped to.

### Who may call

| Action | Permission needed (at the bank's TENANT scope, or PLATFORM) | Held by default by |
| --- | --- | --- |
| List, Summary, Filter options, Get user | `BANK_USER.READ` (also accepted at REGION or BRANCH scope inside the bank) | HR Admin, Tech Admin, Banking Leadership, Regional Manager, Branch Manager. **Not Audit Viewer.** Super Admin has it through the catalogue. |
| Edit name and phone | `USER.UPDATE` | HR Admin, Super Admin |
| Change roles and access | `USER.UPDATE`, plus a delegation rule for every role or scope **added** (a removal needs none), and fresh MFA | HR Admin, Super Admin |
| Delete (soft delete) and Restore | `USER.DEACTIVATE`, and fresh MFA | HR Admin, Super Admin |
| Resend invitation | `USER.INVITE` (Identity route, 2.8.8) | HR Admin, Super Admin |

- **Everyone who can read sees the whole bank's directory**, not only their own region or branches (PO ruling R1). Regional and Branch Managers can read but cannot edit.

- A caller holding the permission for **another** bank gets `403 / 2008` (the existence of the bank is never disclosed). A Super Admin naming an unknown bank gets `404 / 4001`.

- Defaults come from the role seed and can be changed on the Capabilities screen (2.8.21). The page-level and row-level flags below, and the capabilities map (2.8.3), are advisory: every route checks again.

- **Bank not active.** If the bank is archived, inactive or still a prospect, **every route here answers** `403 / 4002` (fixed message), also to a Super Admin. A bank user is shown the "access to this organisation is disabled" screen and logged out of API calls (2.8.25, parent page); a Super Admin is told the bank is not active.

### Roles and display names

Bank roles were renamed on 2026-12-01 (codes unchanged). Show the **display names**; send and read `roleCode`.

| Display name | `roleCode` | `scopeType` |
| --- | --- | --- |
| HR Admin | `BANK_HR_HEAD` | `TENANT` |
| Tech Admin | `BANK_TECH_ADMIN` | `TENANT` |
| Banking Leadership | `BANK_BOARD_DIRECTOR` | `TENANT` |
| Regional Manager | `BANK_REGIONAL_MANAGER` | `REGION` (one or more regions) |
| Branch Manager | `BANK_BRANCH_MANAGER` | `BRANCH` (one or more branches) |
| Audit Viewer | `BANK_AUDITOR` | `TENANT` |

## APIs used

All paths are under `/api/v1/tenants/{tenantId}`. All answer `Cache-Control: no-store`.

| Step | API | Purpose |
| --- | --- | --- |
| 1 | `GET /users/summary` (3.5.3.25) | KPI cards. No query parameter. |
| 2 | `GET /users/filter-options` (3.5.3.26) | The six roles, the bank's regions and branches, the three status groups. No query parameter. |
| 3 | `GET /users` (3.5.3.24) | The paged, filtered table. |
| 4 | `GET /users/{userId}` (3.5.3.27) | The details drawer. **Sends the** `ETag` **header**, and the flags `canEdit`, `canDelete`, `canRestore`, `canResend`. |
| 5 | `PATCH /users/{userId}` (3.5.3.28) | Edit first name, last name, phone. `If-Match`. |
| 6 | `PUT /users/{userId}/access` (3.5.2.30) | Replace the user's roles and scopes. `If-Match`, fresh MFA. |
| 7 | `POST /users/{userId}/deactivate` (3.5.3.29) | Delete the user (soft). `If-Match`, fresh MFA. |
| 8 | `POST /users/{userId}/reactivate` (3.5.3.30) | Restore a deleted user. `If-Match`, fresh MFA. |
| 9 | `POST /api/v1/identity/invitations/{invitationId}/resend` (3.5.1.17) | Resend a pending user's invitation (2.8.8). Not a bank route. |

## Load the screen

```mermaid
sequenceDiagram
  autonumber
  actor A as Bank user
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open Users
  par Load in parallel
    FE->>API: GET /tenants/{tenantId}/users/summary
    API-->>FE: 200 {total, active, pending{total, awaiting, expired, deliveryFailed}, deleted, regionCount, branchCount, regionBranchRatio} + meta.evaluatedAt
  and
    FE->>API: GET /tenants/{tenantId}/users/filter-options
    API-->>FE: 200 {roles[6], regions[], branches[], statuses[3]}
  and
    FE->>API: GET /tenants/{tenantId}/users?page=1&limit=20
    API-->>FE: 200 [rows] + meta {page, limit, total, evaluatedAt}
  end
  A->>FE: Search, filter or sort
  FE->>API: GET /tenants/{tenantId}/users?q=...&roleCode=...&status=...&sort=...
  alt 200
    API-->>FE: Rows and meta.total (cards stay unfiltered)
  else 403 / 2008
    API-->>FE: No BANK_USER.READ for this bank, hide the Users screen
  else 403 / 4002
    API-->>FE: Bank not active, show the disabled screen
  else 429 / 3011
    API-->>FE: Debounce the search box, wait Retry-After
  else 503 / 3010 or 503 / 4205 or 503 / 4200
    API-->>FE: Show an error with Retry, never an empty list or zero cards
  end
```

### List query parameters

Unknown, repeated or blank parameters are `400 / 0001`.

| Parameter | Meaning |
| --- | --- |
| `page`, `limit` | `page` 1 to 10000 (default 1). `limit` 1 to 100 (default 20). |
| `q` | 1 to 100 characters; literal, case-insensitive contains over first name, last name, full name and email. |
| `roleCode` | One of the six role codes. |
| `regionId` | A region UUID: Regional Managers of that region **and** Branch Managers of its branches. Tenant-wide roles are never selected by a region. |
| `branchId` | A branch UUID: users with a BRANCH scope on it. |
| `status` | A **group**: `ACTIVE`, `PENDING` or `DELETED`. Default: all three. Filters combine with AND. |
| `sort` | `fullName` (default), `-fullName`, `email`, `-email`, `status`, `-status`, `lastSignInAt`, `-lastSignInAt` (a leading minus is descending; a missing last sign-in sorts last). |

The whole bank is composed on the server and then filtered, sorted and paged, so `meta.total` is the filtered count. `meta` also carries `evaluatedAt`.

### Row and statuses

Each row: `userId`, `fullName`, `email`, `phone {countryCode, mobileNumber}`, `roles[{roleCode, displayName, scopeType}]`, `regions[{regionId, regionCode, regionName}]`, `branches[{branchId, branchCode, branchName, regionId}]`, `status`, `subStatus`, `lastSignInAt` and `invitation` (only while PENDING: `invitationId`, `sentAt`, `expiresAt`, `deliveryStatus`).

| `status` (group, for the badge and filter) | `subStatus` (exact stored value, for the tooltip) | Meaning |
| --- | --- | --- |
| `ACTIVE` | `ACTIVE`, `LOCKED`, `SUSPENDED` | Signed up and usable (LOCKED and SUSPENDED stay in this group). |
| `PENDING` | `INVITED`, `EXPIRED`, `DELIVERY_FAILED` | Not yet accepted. `EXPIRED`: the 48 hours passed. `DELIVERY_FAILED`: Notifications reports the email failed for good (EXPIRED wins if both). |
| `DELETED` | `DEACTIVATED`, `INACTIVE` | Deleted by an HR Admin; can be restored if they had signed in before. |

The summary cards: `total = active + pending.total + deleted`. `pending` splits into `awaiting`, `expired` and `deliveryFailed`. `regionCount` and `branchCount` count **ACTIVE** regions and branches; `regionBranchRatio.branchesPerRegion` is `null` with no region. The cards ignore the table's filters.

The filter-options `regions` and `branches` include INACTIVE ones (so a filter still matches deleted users): list ACTIVE first, mark INACTIVE ones, and offer only ACTIVE ones in the edit form.

## View a user, edit and change access

```mermaid
sequenceDiagram
  autonumber
  actor A as HR Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Click a row
  FE->>API: GET /tenants/{tenantId}/users/{userId}
  alt 200
    API-->>FE: user + header ETag "ba1.xxxx" + Vary Authorization
    Note over FE: Keep the ETag with the drawer. Show Edit, Delete, Restore, Resend only where flags allow.
  else 404 / 3001
    API-->>FE: Not in this bank, internal user or unknown. Close the drawer and refresh the list
  end

  rect rgb(235, 245, 255)
  Note over A,API: Edit name and phone (no MFA)
  A->>FE: Edit first name, last name or phone, Save
  FE->>API: PATCH /tenants/{tenantId}/users/{userId} + If-Match: the ETag, body of the changed fields only
  alt 200
    API-->>FE: user + changedFields[] + NEW ETag header
    FE-->>A: Saved. Replace the stored ETag
  else 412 / 4202
    API-->>FE: The user changed since the drawer opened
    FE->>API: GET the user again, show what changed, let A retry
  else 409 / 3023
    API-->>FE: User is PENDING or DELETED, cannot be edited here
  else 403 / 2008
    API-->>FE: Not permitted, or it is the caller's own profile (use Update My Profile)
  end
  end

  rect rgb(235, 255, 240)
  Note over A,API: Change roles and access (fresh MFA)
  A->>FE: Change roles, regions or branches, Save
  FE->>API: PUT /tenants/{tenantId}/users/{userId}/access + If-Match: the ETag, body the COMPLETE desired assignments[]
  alt 200
    API-->>FE: {userId, status, roles[], organisationAccess, changes{rolesAdded, rolesRemoved, scopesAdded, scopesRemoved}} + NEW ETag header
    FE-->>A: Saved. Applies from the user's next request
  else 403 / 2009
    API-->>FE: Step-up needed
    FE-->>A: Step-up MFA (2.8.28), then repeat the same request
  else 409 / 2019
    API-->>FE: Would leave the bank without an active HR Admin
  else 422 / 2027 or 403 / 2008 or 422 / 2016
    API-->>FE: Plan not valid, not permitted, or scope not eligible
  end
  end
```

### Get Bank User

- Body: `userId`, `firstName`, `lastName`, `fullName`, `email`, `phone`, `roles[{roleCode, displayName, scopeType, assignmentId, assignmentStatus (ACTIVE or PENDING)}]`, `organisationAccess {tenantWide, regions[], branches[]}`, `statusBlock {status, subStatus, invitedAt, invitationId, invitationExpiresAt, deliveryStatus, activatedAt, lastSignInAt, deletedAt}` and `flags {canEdit, canDelete, canRestore, canResend}`. No password, OTP, token or MFA data is ever returned.

- **The** `ETag` **response header** (`"ba1.…"`) is the user's version: contact, status, and every role and scope. It is the value to send in `If-Match` for edit, access, delete and restore. A list row has **no ETag**: always open the details (or re-read) before a change.

- Flags are advisory and caller-specific (`Vary: Authorization`): `canEdit` (has `USER.UPDATE`, user not deleted, not yourself), `canDelete` (has `USER.DEACTIVATE`, user ACTIVE, not yourself, not the bank's last active HR Admin), `canRestore` (user DELETED, had signed in before, has `USER.DEACTIVATE`), `canResend` (user PENDING, has `USER.INVITE`, resends left). Hide or disable the button when the flag is false; the route still decides.

- `organisationAccess.regions` are the Regional Manager's regions and `.branches` the Branch Manager's branches: use them to preselect the edit form (a Regional Manager role maps to `regions`, a Branch Manager role to `branches`).

### If-Match with the ba1 ETag (edit, access, delete, restore)

- Send the `ETag` header value of the last read of **this user** as `If-Match`, exactly as received, quoted (`If-Match: "ba1.…"`). Weak (`W/`), several values or `*` are `400 / 0001`.

- **Missing** is `428 / 4201` (a frontend bug). **Stale** is `412 / 4202`: re-read the user (GET), show the admin what changed, and let them retry with the new ETag. Authority is checked **before** the version: a caller who lost the permission gets 403, never 412.

- Every successful change returns the user's **new** `ETag` in the response header. Store it for the next action instead of re-reading. An exact no-op (nothing changed) is also 200 and returns the current ETag; nothing is written.

- Send `If-Match`, not `Idempotency-Key`: these four routes take no `Idempotency-Key`. They are state-guarded: a replay of Delete or Restore is `409 / 3030`.

- `ETag` is readable by the browser (parent page, CORS). Reading it needs no extra work.

### Edit name and phone (PATCH)

- Body (all optional but **at least one**): `firstName`, `lastName` (trimmed, 1 to 100 characters) and `countryCode` with `mobileNumber` **together** (same rules as 2.8.35: `+` and 1 to 3 digits; 4 to 14 digits; a possible number). An omitted field is unchanged. The email never changes here, and an `email` property is `400 / 0001`.

- Needs `USER.UPDATE` (HR Admin). **No MFA.** The caller cannot edit **their own** profile here (`403 / 2008`: use Update My Profile). A user who is **PENDING** (not yet accepted) or **DELETED** is `409 / 3023`: only ACTIVE, LOCKED or SUSPENDED users can be edited. The response is the user (as Get Bank User) plus `changedFields[]` (empty for a no-op).

### Change roles and access (PUT)

- Body: `{ "assignments": [ ... ] }`, 1 to 6 items, one per `roleCode`, with `scopeType` and `regionIds` or `branchIds` exactly as in 2.8.35. It is the **complete desired plan**: a role or scope that is missing is **revoked**, a new one is added, an identical one is left alone, all in one transaction. At least one role must remain; to remove all access use Delete.

- Build the body from the details: take the current `roles` and ids, apply the admin's changes, and send the whole list. Send ids of **ACTIVE** regions and branches only.

- Needs `USER.UPDATE`, and an ACTIVE delegation rule for every role or scope **added** (a removal needs none): a missing rule is `403 / 2008`. **Fresh MFA** (`403 / 2009`: step-up 2.8.28, then repeat with the same body and ETag).

- Refusals: the caller's own access is `403 / 2008`; the plan can never leave the bank without an active HR Admin (`409 / 2019`); a DELETED user is `409 / 2015` (restore first); a user not in the bank is `404 / 2026` (this route only); a plan that is not valid (a role that is not one of the six bank roles, repeated, wrong scope shape) is `422 / 2027`; a region or branch that is unknown, another bank's or INACTIVE, or a scope not eligible for the role is `422 / 2016`. A **PENDING** user's roles can be changed: the new roles are added as pending assignments.

- The change applies from the user's **next request**; **no session is ended and no email is sent** (PO ruling E4). Tell the admin the user does not need to sign in again.

## Delete and Restore

```mermaid
sequenceDiagram
  autonumber
  actor A as HR Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open a user, click Delete (canDelete is true)
  FE-->>A: Confirm: the user is signed out and loses access. They can be restored later.
  A->>FE: Confirm
  FE->>API: POST /tenants/{tenantId}/users/{userId}/deactivate + If-Match: the ETag, no body
  alt 200
    API-->>FE: user (status DELETED, subStatus DEACTIVATED) + NEW ETag header
    FE-->>A: Deleted. Refresh the list and the cards
  else 403 / 2009
    API-->>FE: Step-up needed
    FE-->>A: Step-up MFA (2.8.28), then repeat the request
  else 409 / 2019
    API-->>FE: Last active HR Admin cannot be deleted
  else 409 / 3030
    API-->>FE: Already deleted, or still pending. Refresh
  else 412 / 4202
    API-->>FE: Stale, re-read and retry
  end

  A->>FE: Open a DELETED user, click Restore (canRestore is true)
  FE->>API: POST /tenants/{tenantId}/users/{userId}/reactivate + If-Match: the ETag, no body
  alt 200
    API-->>FE: user (status ACTIVE) + deliveryStatus QUEUED + NEW ETag header
    FE-->>A: Restored. A set-a-new-password email was queued for the user
  else 409 / 3030
    API-->>FE: Not deleted, or never activated (invite them again)
  else 403 / 2009
    API-->>FE: Step-up needed, then repeat
  end
```

- **Delete** is a soft delete: the account becomes DEACTIVATED, its sessions end, roles and scopes **stay** (so the user stays in the list as `DELETED` and can be restored). The caller cannot delete **themself** (`403 / 2008`). The **last active HR Admin** cannot be deleted (`409 / 2019`; `canDelete` is already false for them). A **PENDING** user cannot be deleted here (`409 / 3030`, `canDelete` false): cancel their invitation with Revoke (2.8.8) instead, and note that the user then leaves the bank's list.

- **Restore** returns the user to ACTIVE with their roles and scopes as they were. The **old password is retired** and a set-a-new-password email is queued (`deliveryStatus: QUEUED`: accepted for delivery, not yet delivered); tell the admin the user must use it before they can sign in. A user who is not DELETED, or who **never signed in** (never activated), is `409 / 3030`: invite them again (2.8.35). The caller cannot restore themself (`403 / 2008`).

- Neither route takes a body or reason, and neither takes an `Idempotency-Key`.

### Resend an invitation (pending users)

For a PENDING user with `canResend` true, call `POST /api/v1/identity/invitations/{invitationId}/resend` with the `invitationId` of the row (`invitation.invitationId`) or the drawer (`statusBlock.invitationId`). A new link is emailed (the old one stops working) and the 48-hour validity restarts. The route is the Identity one (2.8.8): it needs `USER.INVITE`, may ask for step-up (`403 / 2009`), has a 30-second cooldown (`429 / 1059`, wait Retry-After) and at most five resends (`403 / 1060`); `404 / 1057` for an invitation you cannot manage, `409 / 1058` when it is not pending or expired. Refresh the row afterwards. (Resend is reused from the Sales flow; no bank-specific end-to-end test covers it.)

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| all | `401 / 1020` | Refresh once and retry (2.8.4). |
| all | `403 / 1043` | Go to change password (2.8.5). |
| all | `403 / 2008` | Not permitted: no permission for this bank, another bank's id, or acting on oneself. Hide the control, do not retry. |
| all | `403 / 4002` | Bank not active. Show the disabled screen (bank user) or "bank not active" (Super Admin). |
| all | `404 / 4001` | Unknown bank (Super Admin only). |
| all | `503 / 4200` | The bank's workspace is not ready. Retry later. |
| all | `503 / 4205` | The bank's data could not be read. Retry with backoff. |
| all | `503 / 2020` | Authorization unavailable. Retry with backoff. |
| all | `400 / 0001` | A malformed id, parameter, body or `If-Match`: a frontend bug, show `data[]` while developing. |
| reads | `429 / 3011` | Read budget (120 per IP and 60 per user per minute). Debounce, wait `Retry-After`. |
| reads | `503 / 3010` | A source could not be read. Show an error with Retry; never show an empty list or zero cards. |
| get, edit, delete, restore | `404 / 3001` | The user is not in this bank, is internal or does not exist (the same answer for all). Close the drawer and refresh. |
| edit, access, delete, restore | `429 / 4204` | Mutation budget for the route. Disable the button until `Retry-After`. |
| edit, access, delete, restore | `428 / 4201` | `If-Match` missing: frontend bug. |
| edit, access, delete, restore | `412 / 4202` | Stale ETag. Re-read the user, show what changed, retry. |
| access, delete, restore | `403 / 2009` | Fresh MFA required. Run step-up MFA (2.8.28), then repeat the request. Edit name and phone does not need it. |
| edit | `409 / 3023` | The user is PENDING or DELETED. Show "only active users can be edited". |
| access | `404 / 2026` | The user is not in this bank (used by this route only). |
| access | `409 / 2015` | The user is DELETED. Restore first. |
| access | `422 / 2027` | Plan not valid: a role is not a bank role, is repeated, or the scope shape does not fit. |
| access | `422 / 2016` | A region or branch is unknown, another bank's or INACTIVE, or the scope is not eligible. Reload `filter-options`. |
| access, delete | `409 / 2019` | The bank's last active HR Admin: keep at least one. |
| delete, restore | `409 / 3030` | Not allowed in the user's state (already deleted, still pending, not deleted, or never activated). Refresh the user. |
| access | `503 / 2020` | Authorization, a lock or the database could not take part. Nothing was committed. Retry. |
| any change | `200` | Replace the stored ETag with the response header, refresh the row and the cards. |

## Notes

- **Never update the screen before a 2xx** and never fake a delete: show the result only after the backend answers.

- After any change refresh the row and the **summary cards**; counts are computed on each call.

- **An audit trail** exists for each change (ids and role codes only). Do not put emails or phone numbers in logs; log the `traceId`.

- Deleted users stay in the list under the `DELETED` filter: that is how they are found for Restore.
