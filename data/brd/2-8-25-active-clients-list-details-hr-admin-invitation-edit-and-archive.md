---
pageId: "138936447"
title: "2.8.25. Active Clients: List, Details, HR Admin Invitation, Edit and Archive"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-07T16:33:51.642Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138936447/2.8.25.+Active+Clients+List+Details+HR+Admin+Invitation+Edit+and+Archive"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["sales-clients","auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.25. Active Clients: List, Details, HR Admin Invitation, Edit and Archive

**Source:** verified against the repository code on 2026-12-07 (commit f42e3cd4, dev line).

> **Info**
>
> **Status.** Built on the backend branch `feat/active-clients`, merged into batch-1 (PR #147, commit 41fdd5e); local validation only; GitHub CI not run on the PR; **not deployed**. This page is not code, CI or deployment evidence. Source: the API specifications 3.5.11.27 to 3.5.11.35 and `docs/decisions/2026-11-01-active-clients.md`. Whether the frontend is wired to these APIs is tracked in 2.8.0; this page does not claim it. If this page and the API disagree, the API is right.

> **Info**
>
> **Amendment** 2026-12-06

> **Info**
>
> **Amendment 2026-12-07 (flow verification).** (1) A `403 / 2009` on invite, resend, edit, archive or restore is recovered with the Step-Up MFA APIs (2.8.28), without signing out. (2) Confirm Payment (2.8.24) sends no email to the bank: the HR Admin invitation here stays a manual step by the Super Admin or the client's owner (decision D12 of 2026-12-06). The stage turns Live by itself when the HR Admin first signs in. The frontend wiring is not verified by this page.

## When this flow applies

The **Active Clients** screen: the banks that went live through the Sales Pipeline (2.8.23) and are now clients. The user sees four KPI tiles and a grid of clients, can search and filter it, switch to the archived clients, and open one client in a details modal. From the modal an authorised user sends or resends the invitation of the bank's first user (the **HR Admin**), and a Super Admin edits, archives (deactivates) or restores the client. The page layout and wording are in the Active Clients page specification; this page covers only which APIs to call and what to do with each response.

An **active client** is a bank whose prospect is `SUBSCRIBED` (payment confirmed, HR Admin not yet signed in) or `LIVE` (the HR Admin has signed in), whose payment is confirmed and whose bank status is `ACTIVE`. An **archived** client has bank status `INACTIVE`; its prospect, target, owner and history are untouched. The system role of the HR Admin is `BANK_HR_HEAD`; *HR Admin* is the UI label only.

### Who sees and does what

| Caller | Reads (grid, KPIs, filters, details) | Contacts in the details | Invite and Resend HR Admin | Edit, Archive, Restore |
| --- | --- | --- | --- | --- |
| Super Admin | Every client | Always in full | Any client | Yes |
| Sales Head | Every client | Always in full | Only a client they own | No |
| Sales Manager, Sales Executive | Every client | In full only for a client they own; masked for every other client | Only a client they own | No |

Reading needs `SALES_CRM.CLIENT.READ` (no step-up). Invite and Resend need `SALES_CRM.CLIENT.INVITE_HR_ADMIN` with fresh MFA. Edit, Archive and Restore need `SALES_CRM.CLIENT.UPDATE`, `.DEACTIVATE` and `.RESTORE`, each with fresh MFA, and are Super Admin only. **Owner** means the client's current prospect owner exactly; a Head's or Manager's downline does not count. The backend decides all of this: the frontend never filters or guards by role name. Show an action only when `allowedActions` of the details response contains it (see Rules to know).

## APIs used

| Step | API | Headers | Notes |
| --- | --- | --- | --- |
| KPI tiles | `GET /api/v1/sales/clients/summary` (3.5.11.28) | none | No query parameter at all (any is `400 / 0001`). Returns `totalClients`, `branches`, `hrAdminInvited`, `hrAdminActive`. Global, the same for every role, ignores the grid's search and filters, counts active clients only. |
| Filter choices | `GET /api/v1/sales/clients/filter-options` (3.5.11.29) | none | No query parameter, not paged. Returns `states` and `executives` (`{userId, name, role}`) that hold at least one client of either status. Label the dropdown as Name (Role). Load once per screen. |
| Grid | `GET /api/v1/sales/clients` (3.5.11.27) | none | Offset paging with top-level `meta` (`page, limit, total, totalPages`). Query parameters below. |
| Details modal | `GET /api/v1/sales/clients/{tenantId}` (3.5.11.30) | reads `ETag` | Organisation, location, contacts, HR Admin block, relationship, `contactsMasked`, `allowedActions`. The `ETag` (`tp1.<token>`) is the `If-Match` of Edit. An archived client is returned too, read-only. |
| Send Invite | `POST /api/v1/sales/clients/{tenantId}/hr-admin-invitation` (3.5.11.31) | `Idempotency-Key` | Body `{firstName, middleName?, lastName, email, countryCode, mobileNumber}`. Returns `201` with `{tenantId, userId, invitationId, expiresAt, hrAdminState: INVITED, deliveryStatus: QUEUED}`. The token and link are never returned. |
| Resend Invite | `POST /api/v1/sales/clients/{tenantId}/hr-admin-invitation/resend` (3.5.11.32) | `Idempotency-Key` (new per click) | No body. Returns `200` with `{tenantId, invitationId, expiresAt, resendCount, resendsRemaining, nextResendAt, deliveryStatus}`. |
| Edit client | `PATCH /api/v1/sales/clients/{tenantId}` (3.5.11.33) | `If-Match`, `Idempotency-Key` | Super Admin only. Returns `200` with the details shape and a fresh `ETag`. |
| Archive | `POST /api/v1/sales/clients/{tenantId}/deactivate` (3.5.11.34) | `Idempotency-Key` | Super Admin only. No body. Returns `200` with `{tenantId, status: INACTIVE, inactivatedAt}`. |
| Restore | `POST /api/v1/sales/clients/{tenantId}/restore` (3.5.11.35) | `Idempotency-Key` | Super Admin only. No body. Returns `200` with `{tenantId, status: ACTIVE}`. |

### Grid query parameters (`GET /sales/clients`)

| Parameter | Rule |
| --- | --- |
| `page`, `limit` | `page` from 1. `limit` default 25, maximum 100 (above that is `400 / 0001`). |
| `search` | 1 to 100 characters. Literal, case-insensitive match on bank name, Bank ID (`tenantCode`, for example `TEN-1001`) and city. |
| `stateId`, `executiveUserId` | UUIDs from filter-options. A value that matches nothing is an empty page, never 404. `executiveUserId` is the current owner, which after a transfer may be a Manager, a Head or a Super Admin. |
| `status` | `ACTIVE` (default) or `INACTIVE`; `ARCHIVED` is accepted as an alias of `INACTIVE`, in any case. Responses always say `INACTIVE`. Anything else is `400 / 0001`. The archived switch sends this. |
| `sortBy`, `sortDirection` | `sortBy`: `onboardedAt` (default), `bankName`, `tenantCode`, `branchCount`. `sortDirection`: `asc` or `desc` (any case). Default is newest onboarded first. |

An unknown or repeated query parameter is `400 / 0001`. A grid row carries no contact value. `hrAdminState` on a row is `NOT_INVITED`, `INVITED` or `ACTIVE`; it is the state of the bank's first user, not a client status. `NOT_INVITED` also covers an expired or revoked invitation, so the UI offers Send Invite again.

## Sequence: open the screen, search and open a client

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open Active Clients
  par Load the screen
    FE->>API: GET /sales/clients/summary
    API-->>FE: 200 {totalClients, branches, hrAdminInvited, hrAdminActive}
  and
    FE->>API: GET /sales/clients/filter-options
    API-->>FE: 200 {states[], executives[{userId, name, role}]}
  and
    FE->>API: GET /sales/clients?status=ACTIVE&page=1&limit=25
    API-->>FE: 200 [rows] + meta {page, limit, total, totalPages}
  end

  U->>FE: Search, pick a state or executive, or switch to Archived
  FE->>API: GET /sales/clients?search=...&stateId=...&executiveUserId=...&status=INACTIVE
  API-->>FE: 200 [rows] + meta (an empty page is a valid answer)

  U->>FE: Open a client
  FE->>API: GET /sales/clients/{tenantId}
  alt 200
    API-->>FE: {organisation, location, primaryContact, secondaryContact, hrAdmin, relationship, contactsMasked, allowedActions} + ETag
    FE-->>U: Details modal, actions from allowedActions
  else 404 / 4125
    API-->>FE: Client not found
    FE-->>U: Close the modal, reload the grid
  else 503 / 4107
    API-->>FE: Identity could not be read, no partial details
    FE-->>U: Retry later
  end
```

## Sequence: invite and resend the HR Admin

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  Note over FE: Show Send Invite only if allowedActions has INVITE_HR_ADMIN, Resend Invite only if it has RESEND_HR_ADMIN_INVITE
  U->>FE: Send Invite (name, email, phone)
  FE->>API: POST /sales/clients/{tenantId}/hr-admin-invitation (Idempotency-Key, new per submission)
  alt 201
    API-->>FE: {userId, invitationId, expiresAt, hrAdminState: INVITED, deliveryStatus: QUEUED}
    FE->>API: GET /sales/clients/{tenantId} and GET /sales/clients/summary
  else 403 / 2009
    API-->>FE: Fresh MFA needed
    FE->>API: POST /identity/step-up/mfa/challenge, then /verify (2.8.28), then repeat
  else 409 / 4128
    API-->>FE: An HR Admin was already invited, reload the details
  else 409 / 4126
    API-->>FE: The client is archived
  else 409 / 1054
    API-->>FE: That email cannot be invited
  end

  U->>FE: Resend Invite (button enabled from hrAdmin.invitation.nextResendAt)
  FE->>API: POST /sales/clients/{tenantId}/hr-admin-invitation/resend (new Idempotency-Key per click)
  alt 200
    API-->>FE: {expiresAt, resendCount, resendsRemaining, nextResendAt}
  else 429 / 1059
    API-->>FE: Cooldown, wait Retry-After
  else 403 / 1060
    API-->>FE: Resend limit reached
  else 409 / 4129
    API-->>FE: No pending invitation, reload the details
  end
```

## Sequence: edit, archive and restore (Super Admin)

```mermaid
sequenceDiagram
  autonumber
  actor A as Super Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Edit (allowedActions has EDIT)
  FE->>API: GET /sales/clients/{tenantId}
  API-->>FE: Details with full contacts and sales {leadSource, leadRating} + ETag tp1.n
  A->>FE: Change fields, confirm a changed registration number or bank type
  FE->>API: PATCH /sales/clients/{tenantId} (If-Match: tp1.n, Idempotency-Key)
  alt 200
    API-->>FE: Details + new ETag (keep it for the next write)
  else 412 / 4105
    API-->>FE: Stale, reload the details and re-apply
  else 409 / 4102
    API-->>FE: Registration number already used
  else 422 / 4012
    API-->>FE: A changed reference is not eligible
  end

  A->>FE: Archive (allowedActions has DEACTIVATE)
  FE->>API: POST /sales/clients/{tenantId}/deactivate (Idempotency-Key)
  alt 200
    API-->>FE: {status: INACTIVE, inactivatedAt}
    FE->>API: Reload details and grid, client moves to the archived list
  else 409 / 4126
    API-->>FE: Already archived
  end

  A->>FE: Restore (archived list, allowedActions has RESTORE)
  FE->>API: POST /sales/clients/{tenantId}/restore (Idempotency-Key)
  alt 200
    API-->>FE: {status: ACTIVE}
  else 409 / 4127
    API-->>FE: Not archived
  end
```

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| all nine | `400 / 0001` | Field messages in `data[]`: a bad query value, a malformed `tenantId`, an unknown body field, an unknown or repeated query parameter, a body on a no-body route, a malformed `If-Match`. For the grid it also covers `limit` over 100 and a bad `status`, `sortBy` or `sortDirection`. |
| all nine | `401 / 1020`, `503 / 1073` | Global handling in 2.8 (refresh once, or retry with backoff and do not log the user out). |
| all nine | `403 / 2008` | Not permitted (missing permission, a non-owner on invite or resend, a non-Super Admin on edit, archive or restore). Hide the action; do not retry. The backend gives no hint which rule failed. |
| all nine | `403 / 4002` | Only a bank (EXTERNAL) user whose own bank is not `ACTIVE` gets it, never a Sales user. Show a fixed "access to this organisation is disabled" screen, stop calling the API and offer logout. Do not refresh or retry. See the global handling in 2.8. |
| all nine | `503 / 2020` | Authorization is temporarily unavailable. Retry with backoff. |
| all nine | `429 / 4108` | Sales CRM budget used. Disable the action and retry after `Retry-After`. Reads allow 60 a minute per user per route and writes 20; the invite and resend routes also share Identity's invitation limiter, which answers the same `429 / 4108`. |
| all nine | `503 / 4107` | Sales CRM, Identity or Tenant Management temporarily unavailable, or the rate limiter could not be read. Nothing was written and no partial rows or details are returned. Retry with backoff. |
| summary, filter-options | `200` | Render the tiles and dropdown options. Reload the tiles after an invite, edit, archive or restore. |
| grid | `200` | Render rows; an empty `data` is a valid page. Grey a row when `status` is `INACTIVE`. |
| details, invite, resend, edit, archive, restore | `404 / 4125` | The client does not exist, or the bank is still a prospect. Close the modal and reload the grid. |
| invite, resend, edit | `409 / 4126` | The client is archived. Reload the details; only Restore is possible, for a Super Admin. |
| invite, resend, edit, archive, restore | `403 / 2009` | Fresh MFA required. Nothing was changed. Do not sign the user out: call `POST /api/v1/identity/step-up/mfa/challenge` (no body, emails a code), then `POST /api/v1/identity/step-up/mfa/verify` with `{ challengeId, code }`, and on `200` repeat the action with the same body (edit: the same `If-Match`). The access token stays the same. See 2.8.28. |
| invite, resend, edit, archive, restore | `428 / 4104` | Frontend bug: `Idempotency-Key` (all five) or `If-Match` (edit) is missing. |
| invite, resend, edit, archive, restore | `409 / 4109` | The key was reused with a different request. Use a new key per submission. |
| invite, edit | `413 / 0003` | The body is over 32 KiB. A frontend bug. It is refused before the body is parsed and before authentication. |
| invite | `201` | Show "invitation sent, expires at {expiresAt}". Reload the details and the tiles. Delivery is queued, not confirmed. |
| invite | `409 / 4128` | An HR Admin has already been invited for this client (pending, or already active). Reload the details. |
| invite | `409 / 1054` | That email cannot be invited (it belongs to a user past the invited stage, or has an unexpired pending invitation elsewhere). Ask for another email. |
| resend | `200` | Update the resend count and disable the button until `nextResendAt`. |
| resend | `409 / 4129` | There is no pending invitation to resend (none, expired, revoked or accepted). Reload the details; the UI will offer Send Invite. |
| resend | `429 / 1059` | Cooldown (30 seconds by default). Wait `Retry-After`. |
| resend | `403 / 1060` | Resend limit reached (5 by default). Disable Resend for this invitation. |
| edit | `200` | Replace the modal data with the response and keep the new `ETag` for the next write. A save that changes nothing returns `200` with the current state and ETag. |
| edit | `412 / 4105` | The client changed since the details were read. Reload the details, show what changed, and let the user re-apply. This is the Sales CRM form of the stale-`If-Match` answer (global `412 / 2014` is the Authorization one). |
| edit | `409 / 4102` | The registration number is already used by another bank. Show it as already used. |
| edit | `422 / 4012` | A changed bank type, state, core banking solution or lead source is not an active catalogue entry. Reload the choices. |
| edit | `503 / 4016` | Tenant Management is temporarily unavailable. Retry later. |
| archive | `200` | Reload the details and the grid; the client moves to the archived list. |
| archive | `409 / 4126` | Already archived. Reload. |
| restore | `200` | Reload the details and the grid; the client returns to the default list. |
| restore | `409 / 4127` | The client is not archived. Reload. |

## Rules to know

- **Use** `allowedActions`**, not the role name.** The details response lists the actions the caller may take now: `INVITE_HR_ADMIN`, `RESEND_HR_ADMIN_INVITE`, `EDIT`, `DEACTIVATE`, `RESTORE`. Invite needs the owner or a Super Admin, an `ACTIVE` client and `hrAdmin.state` `NOT_INVITED`; Resend needs the same authority and state `INVITED`. Each route still enforces everything.

- **Masked contacts.** Every contact email and phone (primary, secondary, the HR Admin and the office phone) is masked as a unit for a Manager or Executive who does not own the client. Show the values as received and use `contactsMasked` to explain why. When masked, `countryCode` and `mobileNumber` are `null`; never try to rebuild a number. A Super Admin and a Sales Head always get full values.

- **Super Admin-only sections.** Edit, Archive and Restore, and the `sales` block of the details (`leadSource`, `leadRating`, used to prefill the edit form), are returned or allowed to a Super Admin only; `sales` is `null` for everyone else. Notes are append-only and never returned, so do not prefill a note field.

- **Idempotency-Key.** Required on invite, resend, edit, archive and restore. Generate a new key (for example `crypto.randomUUID()`) for each submission, and reuse it only to retry the same request after a network error, timeout or 5xx. Resend needs a new key for every click.

- **ETag and If-Match.** Only Edit uses `If-Match`. Send the `tp1.<token>` value exactly as the details (or the last edit response) returned it. This is not the quoted `rowVersion` form of the Authorization resources. A replayed edit with the same key answers the client's *current* details and ETag. Invite, resend, archive and restore take no `If-Match`; their state refusals decide.

- **Edit is a full replacement.** Send the `bank`, `address`, `organisation` and `primaryContact` sections every time. `secondaryContact`: leave it out to keep it, send an object to add or replace it, send `null` to remove it. `sales` is optional; when sent, `leadSourceId` and `leadRating` are both required. An optional field sent as `null` or left out is cleared. Mobile numbers are `countryCode` plus `mobileNumber` as separate fields; the backend never assumes a country. `officePhone` is one free-text field of at most 25 characters.

- **Tier is derived.** There is no tier input; the tier follows the branch count, and a bank-type change does not move it. Show the tier the response returns.

- **Confirm risky edits.** Show a confirmation before submitting a changed registration number or bank type. Clearing the registration number of a live client is `400 / 0001`.

- **What archiving does to bank users.** From that moment every user of the bank is refused at their next request with `403 / 4002` (no session revocation, no wait for token expiry); sign-in, token refresh and invitation steps for them are refused with each step's generic code (see 2.8.2). Logout still works. The HR Admin's pending invitation stays `PENDING`, is refused at acceptance while the bank is archived, and works again after Restore if it has not expired. After Restore the bank's unexpired sessions work again. Confirm with the Super Admin before archiving.

- **HR Admin block.** `hrAdmin` is `null` if the bank never had a first-user invitation. Otherwise `state` is `NOT_INVITED` (also for an expired or revoked invitation; `hrAdmin.invitation.status` says which), `INVITED` (pending and unexpired) or `ACTIVE`. Show Send Invite when `hrAdmin` is `null` or `NOT_INVITED`, Resend Invite when `INVITED`.

- **Grid and KPIs.** The default grid is `ACTIVE` only. The KPIs ignore the grid's search and filters and exclude archived clients. The filter dropdowns do not change with the archived switch, so a chosen option can legitimately return an empty page.

- **Responses are not cached.** Every response is `Cache-Control: no-store`; the details carry contacts.

## Known gaps

- **Not deployed.** The routes exist on `feat/active-clients`, merged into batch-1 (PR #147, commit 41fdd5e), with local validation only; GitHub CI not run on the PR. Nothing on this page is claimed as running on a deployed environment.

- **Bank HR Admin and tenant-scoped decisions.** A bank HR Admin can accept the invitation, set a password and sign in, but tenant-scoped decisions answer `503 / 2020` until the real hierarchy adapter ships.

- **Masking elsewhere.** Get Prospect Details (3.5.11.4) and Get Target Details (3.5.11.17) still return contacts unmasked to every Sales path, so masking on this screen can be bypassed through those routes until they adopt the same rule. The PO has parked this until frontend integration.

- **Client-side wiring.** The React blueprint calls all nine routes from the Active Clients screen on branch `feat/active-client-integration` (commit 17199b5 and follow-up fixes), not yet merged and not deployed. It follows this page: the details `allowedActions` (`INVITE_HR_ADMIN`, `RESEND_HR_ADMIN_INVITE`, `EDIT`, `DEACTIVATE`, `RESTORE`) decide every button; the five commands keep one Idempotency-Key across retries; Edit sends the `tp1.` ETag as If-Match and treats only `412 / 4105` as stale. Only unit tests have run, locally; lint, typecheck and GitHub CI have not been run on it. The status of the wiring is still tracked in 2.8.0, not here.
