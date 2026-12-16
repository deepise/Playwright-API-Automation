---
pageId: "113049721"
title: "2.8.7. Invite a User"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-12-07T16:30:31.214Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113049721/2.8.7.+Invite+a+User"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth","authorization","users"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.7. Invite a User

> **Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, detached HEAD at the merge of PR #201). For exact fields use Swagger. If this page and the API disagree, the API is right.

> **Inviting users of a bank: see 2.8.35.** This page covers internal (platform) users only. `POST /identity/invitations` refuses every bank role and every tenant, region or branch scope with `503 / 1056` and writes nothing.

Release 1 rules in force (PO ruling 8, 2026-10-28): the reporting-manager picker offers every level at once within the caller's reach. Implementation status: 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

## When this flow applies

An admin with `USER.INVITE` creates a new internal user account by inviting them. The platform has no self-signup: every account except the bootstrapped Super Admin starts here. The invitee then accepts the invitation, sets a password and lands on Login (**2.8.9**). The account is `ACTIVE` as soon as the password is set.

Show the **Invite user** action only when the capabilities map (**2.8.3**) contains `USER.INVITE`. A Sales Executive never invites, even with the grant (`403 / 2008`).

## APIs used

| Step | API | Auth | Purpose |
| --- | --- | --- | --- |
| 1 | `GET /api/v1/identity/configuration` | Bearer + `USER.INVITE` | Option lists with i18n `labelKey`s: invitation and user statuses, revoke reasons, OTP format, default validity |
| 2 | `GET /api/v1/authorization/me/assignable-roles?purpose=INVITATION` | Bearer + `USER.INVITE` | The roles **this admin** may assign, with `allowedScopeTypes`, `requiresTargetContext` and `requiresStepUpMfa` |
| 3 | `GET /api/v1/users/eligible-departments?roleIds=<id>[,<id>...]` | Bearer + `USER.INVITE` and permission to invite every listed role | Department picker (3.5.3.11). Returns `{items[{departmentId, departmentCode, name, applicableRoleIds}], fixedDepartmentId, defaultDepartmentId, selectionMode: FIXED or SELECTABLE}`. Read-only, no step-up. |
| 4 | `GET /api/v1/users/eligible-reporting-managers?targetRoleId=...` | Bearer + `USER.INVITE` | Manager picker. **Sales roles only.** Never asks for step-up, even when Send will. |
| 5 | `POST /api/v1/identity/invitations` | Bearer + `USER.INVITE` (may need step-up) | Send the invitation |

Send takes no `Idempotency-Key` and no `If-Match`. It counts against an administrative budget instead (`429 / 1055`).

## Sequence

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API
  participant M as Email

  A->>FE: Open "Invite user"
  par Load form data
    FE->>API: GET /identity/configuration
    API-->>FE: 200 {invitationStatuses, userStatuses, invitationRevokeReasons, otp, invitation.defaultValiditySeconds}
  and
    FE->>API: GET /authorization/me/assignable-roles?purpose=INVITATION&page=1&limit=20
    API-->>FE: 200 [{roleId, roleCode, name, roleCategory, allowedScopeTypes, requiresTargetContext, requiresStepUpMfa}] + meta
  end

  A->>FE: Pick a role
  FE->>API: GET /users/eligible-departments?roleIds={roleId}
  API-->>FE: 200 {items, fixedDepartmentId, defaultDepartmentId, selectionMode}
  opt roleCode is SALES_HEAD, SALES_MANAGER or SALES_EXECUTIVE
    FE->>API: GET /users/eligible-reporting-managers?targetRoleId={roleId}&search=...
    API-->>FE: 200 [{userId, displayName, positionCode}] + meta
    A->>FE: Pick a reporting manager
  end

  A->>FE: Fill in email, names, phone, department, then Send
  FE->>API: POST /identity/invitations {email, firstName, lastName, middleName?, countryCode, mobileNumber, departmentId, reportingManagerUserId?, stateId?, assignments[{roleId, scopes[{scopeType: PLATFORM}], validFrom?, validUntil?}]}
  alt 200
    API-->>FE: {userId, employeeCode, invitationId, invitationStatus: PENDING, deliveryStatus: QUEUED, expiresAt}
    API-)M: USER_INVITATION email with a link to /invitation/accept?token=...
    FE-->>A: "Invitation sent, expires at {expiresAt}"
  else 400 / 0001
    API-->>FE: Field messages in data[]
  else 409 / 1054
    API-->>FE: Email already has an account past INVITED, or a requested assignment already exists
    FE-->>A: Offer to find it in Invitations and Resend (2.8.8)
  else 403 / 2008
    API-->>FE: Not permitted to assign this role or scope
  else 403 / 3012
    API-->>FE: Selected manager is no longer eligible
    FE->>API: Reload the manager list
  else 422 / 3015
    API-->>FE: Department not eligible for these roles
    FE->>API: Reload the department list
  else 403 / 2009
    API-->>FE: Step-up required: complete step-up MFA (2.8.4), then send again
  else 429 / 1055
    API-->>FE: Invite budget used, wait Retry-After
  else 503 / 1056
    API-->>FE: Temporarily unavailable. Nothing was created.
  end
```

## Building the form

- **Role picker.** Use `assignable-roles`, **not** `GET /authorization/roles`: it lists only roles this admin may assign. `SUPER_ADMIN` never appears.

- **Scope selector.** Internal roles take `[{"scopeType":"PLATFORM"}]`. Do not offer bank roles here: Send answers `503 / 1056` for them, and the tenant, region and branch selectors of `assignable-roles` answer `503 / 2020`. Bank users are invited from the bank (2.8.35).

- **Department.** Required (`departmentId`, a UUID). Call `eligible-departments` with the selected `roleIds` after the role is chosen. `selectionMode: FIXED` (every Sales role): show `fixedDepartmentId` (SALES) read-only and send it. `SELECTABLE`: let the admin choose from `items`; preselect `defaultDepartmentId` if it is not null, otherwise make them choose. A plan that combines two Sales positions, or a Sales position with another role, is `400 / 0001`. `SUPER_ADMIN`, an unknown or an uninvitable role is `403 / 2008`.

- **Reporting manager:**

    - Required for `SALES_MANAGER` and `SALES_EXECUTIVE`. A Sales Manager inviting an Executive may omit it; it defaults to herself.

    - Optional for `SALES_HEAD`, which defaults to the acting Super Admin.

    - **Must not be sent** for non-Sales roles: that returns `400 / 0001`.

    - A plan may hold at most **one** Sales role.

    - The picker returns `400 / 0001` if `targetRoleId` is not a Sales role, and `403 / 2008` if the admin may not invite that role. Its `search` matches the display name only.

    - **Choices offered (PO ruling 8, 2026-10-28).** Every level at once, within the caller's reach: Super Admin adding a Head -> the Super Admin; adding a Manager -> every Sales Head; adding an Executive -> every Sales Head and Manager. Sales Head adding a Manager -> herself; adding an Executive -> herself and her Managers. Sales Manager adding an Executive -> herself. The Super Admin is never offered for a Manager or an Executive.

- **State (optional, Sales only).** `stateId` is the Sales user's state or union territory from the catalogue in `GET /tenants/prospect-metadata` (states). Omit it or send `null` for All India. An unknown or inactive state, or any state on a non-Sales invitation, is `400 / 0001`.

- **Phone.** `countryCode` (`+` and 1-3 digits, a recognised calling code, e.g. `+91`) and `mobileNumber` (4-14 digits, no spaces) are both required. 15 digits in total at most, and the number must be possible for that country. It is stored in canonical form (for example a UK trunk 0 is removed).

- **Names.** `firstName` and `lastName` required (max 100 each), `middleName` optional. `email` max 320 characters.

- **Never send** `employeeCode`, `employeeId` or a status: any unknown field is `400 / 0001`. The backend generates the employee code (`EMP-<number>`) and returns it.

- **Assignments.** 1-20 items, each with `roleId`, 1-20 `scopes`, and optional ISO-8601 `validFrom` / `validUntil`.

- **Step-up warning.** If the chosen role has `requiresStepUpMfa: true` and the admin's last MFA is older than 15 minutes, warn them before they submit. The pickers won't warn you: only Send checks it.

- **Labels.** Use the `labelKey` values from `identity/configuration` for status chips and the revoke-reason dropdown.

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| configuration | `403 / 2008` | The admin cannot invite. Hide the feature. |
| configuration | `403 / 2009` | Step-up (2.8.4). |
| configuration | `429 / 1076`, `503 / 1075` | Wait `Retry-After` / retry later. |
| assignable-roles | `403 / 2008` | The admin cannot invite. |
| assignable-roles | `429 / 2021` | Wait `Retry-After`. |
| assignable-roles | `503 / 2020` | Tenant selectors are not available. Do not send them. |
| eligible-departments | `400 / 0001` | Bad `roleIds` (1-20 distinct UUIDs, comma separated), a repeated id, or a plan with two Sales positions. A bank plan without `tenantId` is also `0001`; ignore bank plans here. |
| eligible-departments | `403 / 2008` | The admin may not invite one of these roles. |
| eligible-departments | `503 / 3010` | A bank role needs Tenant Management, or a dependency is down. Try later. |
| eligible-reporting-managers | `400 / 0001` | `targetRoleId` is not a Sales role, or a bad query parameter. |
| eligible-reporting-managers | `403 / 2008` | The admin may not invite this role. |
| eligible-reporting-managers | `429 / 3011` | Debounce the search input. |
| eligible-reporting-managers | `503 / 3010` | Try again later. |
| invitations (send) | `200` | Store `invitationId`, `userId` and `employeeCode`. The invitation token is never returned. |
| invitations (send) | `400 / 0001` | Show `data[]` inline. Examples: manager required for this position, manager given for a non-Sales role, more than one Sales role, assignments invalid or repeated, phone not possible for the country, unknown field. |
| invitations (send) | `409 / 1054` | The email belongs to a user who is past INVITED, or a requested assignment already exists. A user who is only INVITED is re-used (the phone is replaced). Offer Resend from the list. |
| invitations (send) | `403 / 2008` | "Not permitted to assign this role or scope." |
| invitations (send) | `403 / 3012` | Re-pick the manager. |
| invitations (send) | `422 / 3015` | Re-pick the Department (unknown, inactive, not mapped to the roles, or not SALES for a Sales role). `data` is empty. |
| invitations (send) | `409 / 2022` | This assignment option is switched off. |
| invitations (send) | `403 / 2009` | Step-up (2.8.4), then send again. |
| invitations (send) | `429 / 1055` | Wait `Retry-After`. Service-level 400s also use this budget (10 per minute per admin). |
| invitations (send) | `503 / 1056` | Retry later. Also returned when Notifications refuses the invitation email, and for any bank role or tenant, region or branch scope. Nothing was created. |

## What happens next

- **On send.** The user is created as `INVITED` and the invitation is `PENDING` (valid **48 h**). The roles are planned as `PENDING` assignments. The user gets an `employeeCode` now; it is reused on resend or re-invite.

- **On accept.** The invitee sets a password (2.8.9). The account becomes `ACTIVE` in the same step, the roles become active and the reporting line starts. There is no activation code.

- **Re-inviting the same email.** This works only while the user is still `INVITED`, with the previous invitation `EXPIRED` or `REVOKED`; otherwise use **Resend** (2.8.8).

## Status shown in the user directory

Identity owns the account status. The directory shows `directoryStatus` beside it.

| Identity status | directoryStatus | Meaning |
| --- | --- | --- |
| INVITED | PENDING | Invitation stage; the invitation itself may be PENDING, EXPIRED, REVOKED or SUPERSEDED. |
| ACTIVE | ACTIVE | Account activated. Permissions and session checks still apply. |
| INACTIVE / LOCKED / SUSPENDED / DEACTIVATED | INACTIVE | Disabled or held. |

`REGISTERED` is no longer reached: Accept goes straight from `INVITED` to `ACTIVE`. "Pending" means onboarding is not finished, not that the invitation is still usable: use `invitationStatus` and `expiresAt` from the invitation APIs (2.8.8) to enable Resend and Revoke. A temporary failed-password lockout does not change the status.

## Joining date and photo

The form does not ask for a joining date or a photo. The joining date is set once, when the invitee first activates (now: when they set their password). Pending users show it as null. There is no photo upload; render initials from `displayName`.
