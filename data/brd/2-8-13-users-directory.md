---
pageId: "113508353"
title: "2.8.13. Users Directory"
spaceKey: "MIDAS"
version: 12
lastModified: "2026-12-07T16:32:16.338Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113508353/2.8.13.+Users+Directory"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["users"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.13. Users Directory

**Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, `dev` line). For exact fields use Swagger. If this page and the API disagree, the API is right.

## When this flow applies

The **Users** screen of the Sales organisation: a table of every Sales member, KPI cards, filters, a View User modal and the row actions Edit, Deactivate, Reactivate and Resend invitation. Add User is a separate flow (2.8.7; its Department picker is 2.8.30). My Team is a separate screen (2.8.22). Bank users are not covered here.

Who can open it: a caller with `USER.READ` at PLATFORM scope **and** a Sales path: the Super Admin, a Sales Head, a Sales Manager or a Sales Executive. Everyone with that path sees the **same flat directory**: every Sales member, the Super Admin root included, with every field. Anyone else (for example Platform Support) gets `403 / 2008`. Acting on a user is narrower and is advertised per row by `allowedActions` (below).

## APIs used

All routes are under `/api/v1`, need `Authorization: Bearer <token>` and are never cached. None of them uses the refresh cookie, so `credentials: 'include'` is not needed.

| # | API | Permission | Purpose |
| --- | --- | --- | --- |
| 1 | `GET /authorization/me/capabilities` | signed in | Page-level buttons (Add User needs `USER.INVITE`). Not for row actions. |
| 2 | `GET /users/summary` | `USER.READ` + Sales path | KPI cards. No query parameters. Ignores the table filters. |
| 3 | `GET /users/filter-options?context=DIRECTORY&kind=ROLE\|REPORTING_MANAGER\|STATUS\|STATE` | same | Filter dropdowns. `search` works for ROLE and REPORTING\_MANAGER only (with STATUS or STATE it is `400 / 0001`). Paged. |
| 4 | `GET /users` | same | The table page. |
| 5 | `GET /users/{userId}` | `USER.READ` (flat directory) or `USER_MANAGEMENT.TEAM.READ` (self or team) | View User modal. Returns the `ETag`. |
| 6 | `GET /users/configuration` | `USER.READ` with a Super Admin, Head or Manager path (an Executive gets `403 / 2008`) | Reason lists for the Deactivate and Reactivate dialogs, note limit, editable fields. |
| 7 | `GET /users/{userId}/edit-options?kind=ROLE`, or `kind=REPORTING_MANAGER&primaryRoleId=...` | `USER.UPDATE`, downline, **fresh MFA** | Role and manager choices in the Edit dialog. |
| 8 | `PATCH /users/{userId}` | `USER.UPDATE`, downline, **fresh MFA** | Edit User. Header `If-Match`. |
| 9 | `POST /users/{userId}/deactivate` | `USER.DEACTIVATE`, downline, **fresh MFA** | Deactivate User. Headers `If-Match` and `Idempotency-Key`. |
| 10 | `POST /users/{userId}/reactivate` | `USER.DEACTIVATE`, downline, **fresh MFA** | Reactivate User. Headers `If-Match` and `Idempotency-Key`. |
| 11 | `POST /identity/invitations/{pendingInvitationId}/resend` | `USER.INVITE` | Resend row action (2.8.8). |
| 12 | `GET /tenants/prospect-metadata` | Sales path + `TENANT.READ` or `TENANT.CREATE` | State choices for the Edit dialog (`states[].id` is the `stateId`). |
| 13 | `GET /authorization/me/assignable-roles?purpose=INVITATION` and `GET /users/eligible-reporting-managers?targetRoleId=...` | `USER.INVITE` | Role and manager choices in the **Reactivate** dialog (the edit-options routes refuse a user who is not ACTIVE). |

CORS lets the browser send `If-Match` and `Idempotency-Key` and read `ETag`, `Retry-After` and `X-User-Management-Action-Id` from the response.

**Step-up.** Routes 7 to 10 answer `403 / 2009` when the user has no recent MFA. See **2.8.28** (Step-up MFA) for how to get fresh MFA, then repeat the action. The reads 1 to 6 never answer `2009`.

## Sequence: open the screen

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open Users
  par Cards, filters and table
    FE->>API: GET /users/summary
    API-->>FE: 200 {totalUsers, salesHeads, salesManagers, salesExecutives, statusCounts{all, salesHeads, salesManagers, salesExecutives}, evaluatedAt}
  and
    FE->>API: GET /users/filter-options?context=DIRECTORY&kind=ROLE (and REPORTING_MANAGER, STATUS, STATE)
    API-->>FE: 200 {context, kind, items[]} + meta
  and
    FE->>API: GET /users?page=1&limit=20&sort=displayName
    alt 200
      API-->>FE: items[{userId, displayName, email, primaryPosition, department, reportingManager, state, status, directoryStatus, allowedActions, pendingInvitationId, ...}] + meta{page, limit, total, evaluatedAt}
    else 403 / 2008
      API-->>FE: No Sales path: hide the Users navigation
    else 400 / 0001
      API-->>FE: Bad, repeated or unknown query parameter, or status together with directoryStatus
    else 429 / 3011
      API-->>FE: Wait Retry-After and debounce the search box
    else 503 / 3010, 503 / 2020 or 503 / 1073
      API-->>FE: Show an error with Retry. Never show an empty table or zero cards
    end
  end
  A->>FE: Search, filter, sort or page
  FE->>API: GET /users?search=...&roleId=...&directoryStatus=...&stateId=...
  API-->>FE: Rows and meta.total only. The cards do not change
```

### Query parameters of GET /users

| Parameter | Rule |
| --- | --- |
| `search` | 1 to 100 characters. Literal, case-insensitive text in the names, email or employee code. |
| `roleId` | A role UUID from the ROLE filter options; matches the **primary** position only. An unknown role gives an empty page; a malformed UUID gives `400 / 0001`. |
| `reportingManagerUserId` | Direct reports of that user. |
| `directoryStatus` | `PENDING`, `ACTIVE` or `INACTIVE` (the three UI options). |
| `status` | One exact Identity status. **Never send it together with** `directoryStatus` (`400 / 0001`). |
| `stateId` | A catalogue state UUID, or `ALL_INDIA` for users with no state. Options come from filter-options `kind=STATE`. |
| `sort` | `displayName` (default), `employeeCode`, `dateOfJoining`; prefix `-` for descending. Empty codes and dates sort last. |
| `page`, `limit` | `page` 1 to 10000, `limit` 1 to 100 (default 20). |
| `tenantId` | Not usable yet: it answers `503 / 3010`. Do not send it. |

An unknown or repeated query parameter is `400 / 0001`.

### Reading the response

- **Status.** `directoryStatus` is what the table shows: `PENDING` (invited, not yet activated), `ACTIVE`, `INACTIVE` (inactive, locked, suspended or deactivated). The exact `status` comes beside it; keep it for explanations. A temporary wrong-password lockout changes neither.

- **KPI cards.** Show "N active · N inactive" from `statusCounts.all`, `.salesHeads`, `.salesManagers` and `.salesExecutives` (each `{active, pending, inactive}`) and add "· N pending" when pending is not zero. The total card uses `totalUsers` (root included).

- **Names of fields.** A list item has `primaryPosition` and a `roles` array. View User has `primaryRole` instead (`null` when ambiguous) and adds `assignedBanks`.

- **Values.** `state` is `{stateId, code, name, kind, status}` or `null` (All India). `joinedAt` and `dateOfJoining` are `null` until first activation (it is the first activation date, not an employment date). `avatar` is `null`: show initials. `department` is shown even when INACTIVE. `reportingManager` can be `null` (the root, or not yet placed).

- **Row actions.** `allowedActions` is a list of `EDIT`, `DEACTIVATE`, `REACTIVATE`, `RESEND_INVITATION`. It is advisory and names only people in the caller's downline: the Super Admin acts on every other Sales user, a Head on the Managers and Executives below them, a Manager on their own Executives, an Executive on nobody; nobody acts on themselves or the Super Admin. Show a row icon only when its action is listed. Each action is checked again on the server.

- **Resend.** `RESEND_INVITATION` appears only for an `INVITED` user whose invitation is `PENDING` or `EXPIRED`, and the row then carries `pendingInvitationId`. Call route 11 with it directly.

## Sequence: View User, then Edit

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Click View on a row
  FE->>API: GET /users/{userId}
  alt 200
    API-->>FE: user + allowedActions + ETag (starts with um2.)
  else 404 / 3001
    API-->>FE: Not a Sales member, or not visible to you: close and refresh the list
  else 403 / 2008
    API-->>FE: No access
  end

  A->>FE: Click Edit (only if allowedActions has EDIT)
  FE->>API: GET /users/{userId}/edit-options?kind=ROLE
  FE->>API: GET /users/{userId}/edit-options?kind=REPORTING_MANAGER&primaryRoleId={chosen or current role}
  FE->>API: GET /tenants/prospect-metadata (states)
  alt 200
    API-->>FE: items[] + fixedDepartment + meta
  else 403 / 2009
    API-->>FE: Fresh MFA needed: step-up (2.8.28), then reopen the dialog
  else 409 / 3023
    API-->>FE: The user is not ACTIVE, or has no single primary role
  else 409 / 3032
    API-->>FE: Direct reports cannot report to the proposed role: show data[0].reports
  else 409 / 3033
    API-->>FE: No manager could take this user in that role
  end

  A->>FE: Change fields, Save
  FE->>API: PATCH /users/{userId} (If-Match: ETag from View) {changed fields only}
  alt 200
    API-->>FE: Updated user + new ETag. Refresh the row and the cards
  else 412 / 3022
    API-->>FE: The user changed since the dialog opened: close, reopen, retry
  else 428 / 3017
    API-->>FE: If-Match was not sent: frontend bug
  else 403 / 2009
    API-->>FE: Step-up (2.8.28), then send the same save again
  else 403 / 3012
    API-->>FE: The chosen manager is not eligible: reload the manager options
  else 403 / 2008
    API-->>FE: Not permitted: target outside your downline, or role or manager outside your authority
  else 409 / 3032, 3033 or 3023
    API-->>FE: Show the backend message. For 3032 list data[0].reports and name data[0].newPosition
  else 409 / 3026
    API-->>FE: The target is yourself or the Super Admin
  else 400 / 0001
    API-->>FE: Field messages in data[]
  end
```

### Edit User body

Send **only the fields that changed**; at least one is required. Allowed: `firstName`, `middleName` (`null` or blank clears it), `lastName` (names are trimmed, 1 to 100 characters), `countryCode` **and** `mobileNumber` together, `primaryRoleId` (a role from `edit-options?kind=ROLE`), `reportingManagerUserId` (from `edit-options?kind=REPORTING_MANAGER`; it can never be cleared) and `stateId` (a catalogue state UUID, or `null` for All India; it is not in the prospect-metadata list, so send `null` for it). Email, employee code, joining date, Department (always SALES), status and avatar are read-only: sending them is `400 / 0001`.

Header `If-Match` must be the exact `ETag` of the last View User response, quotes included (it starts with `um2.` and is specific to the caller). Role and manager changes need an ACTIVE user; contact and state edits also work for invited users. When the role changes, load managers for the **proposed** role. Direct reports never move automatically: a Head or Manager whose reports cannot follow the new role gets `409 / 3032` until the reports are moved first. An update that changes nothing returns `200` and records no action. `X-User-Management-Action-Id` names the recorded action.

## Sequence: Deactivate and Reactivate

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Click Deactivate (allowedActions has DEACTIVATE)
  FE->>API: GET /users/configuration
  API-->>FE: lifecycleReasons{deactivation[], reactivation[]}, limits.reasonNoteMaxLength
  FE->>API: GET /users/{userId} (fresh ETag)
  A->>FE: Pick a reason, add a note (required for OTHER), confirm
  FE->>API: POST /users/{userId}/deactivate {reasonCode, reasonNote?} + If-Match + Idempotency-Key
  alt 200
    API-->>FE: user with status DEACTIVATED + new ETag. Refresh row and cards
  else 403 / 2009
    API-->>FE: Step-up (2.8.28), then repeat with the same Idempotency-Key
  else 412 / 3022
    API-->>FE: Changed since opened: close, reopen, retry
  else 409 / 3024
    API-->>FE: No eligible manager to receive the direct reports
  else 409 / 3029
    API-->>FE: Sales obligations cannot be moved. Nothing changed
  else 409 / 3026
    API-->>FE: Yourself or the Super Admin, or too many items to transfer
  else 409 / 3030
    API-->>FE: Already deactivated: refresh
  else 409 / 3021
    API-->>FE: This Idempotency-Key was used for a different request: use a new key
  else 400 / 0001
    API-->>FE: OTHER without a note, bad body or bad If-Match
  end

  A->>FE: Click Reactivate (allowedActions has REACTIVATE)
  FE->>API: GET /authorization/me/assignable-roles?purpose=INVITATION, then GET /users/eligible-reporting-managers?targetRoleId={role}
  A->>FE: Confirm role and manager (previous ones preselected), pick a reason
  FE->>API: POST /users/{userId}/reactivate {roleId, reportingManagerUserId, reasonCode, reasonNote?} + If-Match + Idempotency-Key
  alt 200
    API-->>FE: user + reactivationMode (ACTIVE_RESTORE or INVITATION_RESTART) + deliveryStatus QUEUED
  else 409 / 3031
    API-->>FE: The role or manager is not valid for you: reload the choices
  else 409 / 3030
    API-->>FE: The user is not deactivated: refresh
  else 503 / 3027
    API-->>FE: Notifications unavailable: nothing changed, retry later
  end
```

- **Deactivate** keeps the history and signs the user out everywhere. In one step the backend moves the user's direct reports one level up and moves every prospect the user owns, with their open targets, to a recipient: the reporting manager, the Head for a Manager, the acting Super Admin for a Sales Head. It sends no email. If any part fails, nothing changes. Reasons: `LEFT_ORGANISATION`, `ROLE_NO_LONGER_REQUIRED`, `DUPLICATE_ACCOUNT`, `SECURITY_POLICY`, `OTHER`; take the labels from `lifecycleReasons.deactivation`.

- **Reactivate** reasons: `RETURNED_TO_ORGANISATION`, `DEACTIVATED_IN_ERROR`, `OTHER`; labels from `lifecycleReasons.reactivation`. `reasonNote` is trimmed, 1 to 500 characters (`limits.reasonNoteMaxLength`), required for `OTHER`. `ACTIVE_RESTORE`: the user had activated; they are ACTIVE again, the old password stops working and a welcome-back email with a set-new-password link (valid 24 hours) is queued. `INVITATION_RESTART`: they never activated and are re-invited (status goes back to INVITED). `QUEUED` means accepted for delivery, not delivered. Reports moved away at deactivation stay where they are.

- **Retry safely.** After a network error or timeout, resend the same body with the same `Idempotency-Key`: the stored answer is returned and no second email is sent. A new submission gets a new key (letters, digits and `. _ : -`, 1 to 100 characters).

## Response handling

| HTTP / appCode | Where | What the UI does |
| --- | --- | --- |
| `401 / 1020` | any | Refresh the token once and retry (2.8.4). |
| `403 / 1043` | any | Go to change password. |
| `403 / 2008` | any | No permission or no Sales path, or the target is outside your downline. Hide the feature or the action. |
| `403 / 2009` | edit-options, update, deactivate, reactivate | Fresh MFA needed. Run step-up (2.8.28), then repeat. |
| `403 / 3012` | update | Manager not eligible. Reload the manager options. |
| `404 / 3001` | view, edit routes | User not visible or not found. Refresh the list. |
| `400 / 0001` | any | Show the `data[]` messages. Includes a malformed `If-Match`, an unknown field, `OTHER` without a note and half a phone pair. |
| `412 / 3022` | update, deactivate, reactivate | Stale ETag. Close, reopen the dialog, retry. |
| `428 / 3017` | update, deactivate, reactivate | `If-Match` or `Idempotency-Key` missing: frontend bug. |
| `409 / 3021` | deactivate, reactivate | Key reused for another body: use a new key. |
| `409 / 3023` | edit-options, update | User not ACTIVE, or primary role missing or ambiguous. Show the message. |
| `409 / 3024` | deactivate | No eligible recipient for the direct reports. |
| `409 / 3026` | update, deactivate, reactivate | Yourself, the Super Admin, or a plan over the transfer limit. |
| `409 / 3029` | deactivate | Sales obligations that cannot move (no recipient, or the user is proposed as owner of a pending prospect). Nothing changed. |
| `409 / 3030` | deactivate, reactivate | Not allowed in the user's current lifecycle state. Refresh. |
| `409 / 3031` | reactivate | Role or manager not valid. Reload the choices. |
| `409 / 3032` | update, edit-options | Direct reports cannot follow the new role. `data[0]` has `newPosition`, `directReportCount` and `reports[{userId, position}]` (only the blocking reports; no names). Ask the admin to move them first. |
| `409 / 3033` | update, edit-options | No manager within your reach could take the user in the new role (for example the only Head demoted to Manager). `data[0].newPosition`. Use a different message from 3032. |
| `429 / 3011` | reads | Wait `Retry-After`; debounce search. |
| `429 / 3028` | update, deactivate, reactivate | Wait `Retry-After`; keep the dialog open. |
| `503 / 3010` | reads | Directory unavailable. Retry. Do not show empty or zero. |
| `503 / 3027` | update, deactivate, reactivate | Nothing changed (also when the welcome-back email cannot be queued). Retry later. |
| `503 / 2020`, `503 / 1073` | any | Retry with backoff. Do not sign the user out. |
| `500 / 0000` | any | Show the `traceId`. |

Code `3025` is allocated but never returned today.

## Rules to know

- **The cards are independent of the table.** Never compute them from the page.

- **No optimistic updates** for Edit, Deactivate or Reactivate: change the screen only after a 2xx, then reload the row (View User) and `GET /users/summary`.

- **Add User** comes from capabilities (`USER.INVITE`), not from `allowedActions`.

- **My Team** (`GET /users/me/team`, its summary and `users/me/team/{userId}`) is a different screen with its own membership rule: see 2.8.22. Its filter options use `context=MY_TEAM`.

- A Sales Executive sees the whole directory read-only: no `allowedActions`, and `GET /users/configuration` is refused for them.
