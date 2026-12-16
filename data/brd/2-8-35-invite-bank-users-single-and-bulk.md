---
pageId: "165412903"
title: "2.8.35. Invite Bank Users: Single and Bulk"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-12-07T16:32:09.995Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165412903/2.8.35.+Invite+Bank+Users+Single+and+Bulk"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["tenants","users"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.35. Invite Bank Users: Single and Bulk

> **Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, detached HEAD at the merge of PR #201 on the `feat/bank-admin-hr` line of work). Controllers, DTOs, error contracts and the end-to-end tests of the bank invitation routes were read. If this page and the API disagree, the API is right.

## When this flow applies

A bank's **HR Admin** (or the platform **Super Admin**) adds people to one bank, either one at a time (a form) or many at once (a CSV the browser parses). Bank users are not Sales users: these routes live under `/api/v1/tenants/{tenantId}/user-invitations`, where `{tenantId}` is the bank. Do **not** use `POST /identity/invitations` (2.8.7) for bank users.

The invited person then follows the same link flow as everybody else (2.8.9). The bank's user list, details, edit and delete are on 2.8.36. Regions and branches (the values a Regional Manager or Branch Manager is scoped to) are managed on 2.8.34; bank details and the fact sheet on 2.8.32 and 2.8.33.

### Who may call

| Caller | Result |
| --- | --- |
| HR Admin of **this** bank (holds `USER.INVITE` at the bank's TENANT scope) | May invite all six bank roles, **including another HR Admin**. |
| Super Admin (`USER.INVITE` at PLATFORM scope) | May invite into any bank. An unknown `tenantId` answers `404 / 4001` (only a caller entitled to name any bank sees it). |
| Any other bank role (Tech Admin, Banking Leadership, Regional Manager, Branch Manager, Audit Viewer) | `403 / 2008`. They hold no `USER.INVITE`. |
| An HR Admin naming **another** bank's `tenantId` | `403 / 2008` (existence is never disclosed). |
| The bank is a PROSPECT, INACTIVE or archived | `403 / 4002` on every route here. See "Bank not active" below. |

Show the **Add user** action only when `GET /authorization/me/capabilities` (2.8.3) contains `USER.INVITE`; the capability map is advisory and every route checks again. The permission defaults come from the role seed and can be changed on the Capabilities screen (2.8.21); trust the capabilities map and the response, not this table.

### The six bank roles

Roles are sent by `roleCode` in the single form and by **display name** (or code) in the CSV. The display names were renamed on 2026-12-01 and the codes did not change. Do not show the old names.

| Display name (use in the UI) | `roleCode` | `scopeType` to send | Ids to send |
| --- | --- | --- | --- |
| HR Admin | `BANK_HR_HEAD` | `TENANT` | none |
| Tech Admin | `BANK_TECH_ADMIN` | `TENANT` | none |
| Banking Leadership | `BANK_BOARD_DIRECTOR` | `TENANT` | none |
| Regional Manager | `BANK_REGIONAL_MANAGER` | `REGION` | `regionIds`: 1 to 20 distinct |
| Branch Manager | `BANK_BRANCH_MANAGER` | `BRANCH` | `branchIds`: 1 to 20 distinct (the branch's region is read by the backend, never sent) |
| Audit Viewer | `BANK_AUDITOR` | `TENANT` | none |

One user may hold up to six roles (each at most once). `GET .../users/filter-options` (2.8.36) returns exactly this list, in this order, with `roleCode`, `displayName` and `scopeType`: use it to fill the role picker instead of hard-coding. `GET /authorization/me/assignable-roles` is the Sales role picker of 2.8.7 and is not needed here.

## APIs used

All paths are under `/api/v1/tenants/{tenantId}`. Every route needs a Bearer access token, answers `Cache-Control: no-store` and takes **no query parameter** (any query parameter is `400 / 0001`).

| Step | API | Permission (bank TENANT scope, or PLATFORM) | Purpose |
| --- | --- | --- | --- |
| 1 | `GET /users/filter-options` (3.5.3.26) | `BANK_USER.READ` | The six roles and the bank's regions and branches (ids, codes, names, status) for the pickers. See 2.8.36. |
| 2 | `POST /user-invitations` (3.5.1.32) | `USER.INVITE` for every requested role; fresh MFA | Invite one user. Needs `Idempotency-Key`. |
| 3 | `POST /user-invitations/validate-bulk` (3.5.1.33) | `USER.INVITE`; no MFA | Check up to 100 CSV rows, write nothing. |
| 4 | `POST /user-invitations/bulk` (3.5.1.34) | `USER.INVITE` for every role of every row; fresh MFA | Send every invitation of a validated file, all or none. Needs `Idempotency-Key`. |

The HR Admin holds `BANK_USER.READ` by default, so step 1 works for the same caller. A caller who can invite but not read the directory (a custom setup) gets `403 / 2008` on step 1: then type the role and region/branch pickers from another source, or hide the feature.

## Single invitation

```mermaid
sequenceDiagram
  autonumber
  actor A as HR Admin
  participant FE as Frontend
  participant API as Backend API
  participant M as Email

  A->>FE: Open "Add user" (USER.INVITE in capabilities)
  FE->>API: GET /tenants/{tenantId}/users/filter-options
  API-->>FE: 200 {roles[6], regions[{regionId, regionCode, regionName, status}], branches[...], statuses[3]}
  A->>FE: Fill first name, last name, email, phone, pick roles and regions or branches
  Note over FE: Offer only ACTIVE regions and branches. Generate one Idempotency-Key per submit.
  FE->>API: POST /tenants/{tenantId}/user-invitations + Idempotency-Key {firstName, lastName, email, countryCode, mobileNumber, assignments[]}
  alt 201 Created
    API-->>FE: {userId, invitationId, invitationStatus: PENDING, deliveryStatus: QUEUED, expiresAt, assignments[{assignmentId, roleCode, status: PENDING}]}
    API-)M: Invitation email with a link to the accept page (queued, not yet delivered)
    FE-->>A: "Invitation sent. It expires at {expiresAt}"
  else 403 / 2009 (MFA not recent)
    API-->>FE: Step-up required
    FE-->>A: Run step-up MFA (2.8.28), then resend with the SAME Idempotency-Key
  else 400 / 0001
    API-->>FE: Field messages in data[]
    FE-->>A: Show them next to the fields
  else 422 / 1093
    API-->>FE: Role or scope plan not valid (never says which part)
    FE-->>A: Ask the admin to re-check roles, regions and branches; reload filter-options
  else 409 / 1054
    API-->>FE: Email cannot be invited
    FE-->>A: Explain, offer the Users list (2.8.36)
  else 429 / 1055 or 429 / 4204
    API-->>FE: Rate limited, Retry-After
  else 403 / 4002
    API-->>FE: Bank not active
  end
```

### Request body (single)

| Field | Rule |
| --- | --- |
| `firstName`, `lastName` | Required, trimmed, 1 to 100 characters. |
| `email` | Required, a valid email, at most 320 characters. |
| `countryCode` | Required: `+` and 1 to 3 digits, no leading zero, a recognised calling code (for example `+91`). |
| `mobileNumber` | Required (PO ruling E2): 4 to 14 digits, no spaces or punctuation, a possible number for that country. |
| `assignments` | Required, 1 to 6 items, **one per** `roleCode`. Each item: `roleCode` (one of the six codes), `scopeType` (`TENANT`, `REGION` or `BRANCH`, as in the table above) and, for REGION or BRANCH only, `regionIds` or `branchIds` (1 to 20 distinct UUIDs). |

Any other property is `400 / 0001`. This includes `departmentId`, an employee code, a role id and a middle name: **bank invitations have no department, no reporting manager and no employee code.** Send ids that came from `filter-options`.

Example (a user who is Regional Manager of one region and Audit Viewer):

```json
{
  "firstName": "Rahul", "lastName": "Kulkarni",
  "email": "rahul.kulkarni@bank.example",
  "countryCode": "+91", "mobileNumber": "9822012345",
  "assignments": [
    { "roleCode": "BANK_REGIONAL_MANAGER", "scopeType": "REGION", "regionIds": ["<regionId>"] },
    { "roleCode": "BANK_AUDITOR", "scopeType": "TENANT" }
  ]
}
```

### Headers (single and bulk send)

- `Idempotency-Key` is **required** on `POST /user-invitations` and `POST /user-invitations/bulk`. Allowed: letters, digits and `. _ : -`, 1 to 100 characters. Missing or malformed is `400 / 0001`.

- Generate **one new key per submit** (for example `crypto.randomUUID()`). After a network error, timeout, 5xx or 429, resend the **same body with the same key**: within 24 hours the server returns the original 201 instead of inviting twice. The same key with a different body is `409 / 4203`: that is a frontend bug (use a new key for a changed form).

- After a `403 / 2009` the step-up changes nothing about the request: retry with the **same** key.

- `If-Match` is not used by these routes.

### Rules to know (single)

- **48 hours.** The invitation is valid for 48 hours (`expiresAt` in the response). The email is only queued: `deliveryStatus: QUEUED` means accepted for delivery, not delivered. The invitation link is never returned.

- **One bank per user.** An email that belongs to an ACTIVE user, to an invited-only user with an unexpired pending invitation or an invitation for another bank, or to a holder of an internal (Sales/platform) role is `409 / 1054`. Only an address whose earlier invitation expired or was revoked can be invited again. For a user already in this bank use the Users list: Resend (2.8.36) for a pending one.

- **Workspace.** A region or branch assignment needs the bank's workspace to be ready (`503 / 4200` otherwise). A plan with only TENANT roles does not.

- **A plan that is not valid is** `422 / 1093` with no detail: a scope type that does not fit the role, a repeated role or id, no ids or more than 20, or an unknown, another bank's or INACTIVE region or branch. Because the message never says which, build the pickers only from the bank's ACTIVE regions and branches.

- **Roles are PENDING until the invitee accepts.** The new user shows as PENDING in the Users list (2.8.36).

## Bulk invitation (CSV)

The backend takes **JSON, not a file**. The browser reads the CSV, turns each data row into an object with seven string cells, and calls Validate, shows the problems, and only then calls Send with the same rows plus the digest. There is no template endpoint and no upload route: the frontend owns the file format.

### The file (what the CSV must hold)

One row per person. The frontend maps its columns to these seven keys; every key is required in every row (use an empty string for "none"):

| Key (CSV column) | Content |
| --- | --- |
| `firstName` | 1 to 100 characters. |
| `lastName` | 1 to 100 characters. |
| `email` | A valid email. Must be unique within the file (case-insensitive) and not already in use. |
| `phone` | International number **with the country code**, for example `+919822012345`. The backend splits it into code and number. |
| `roles` | One or more role **display names** (the `BANK_*` code is accepted too), separated by `\|`, for example `Regional Manager\|Audit Viewer`. Matching is case-insensitive. |
| `regions` | Region **codes** separated by `\|`; a region name is accepted only if exactly one ACTIVE region has that name. Required for Regional Manager, **must be empty** otherwise. |
| `branches` | Branch **codes** separated by `\|` (same name rule). Required for Branch Manager, **must be empty** otherwise. |

Limits: **1 to 100 rows** per request (PO ruling G2 and 2026-12-05: the specification's 500 was lowered after measuring; the cap is the same for Validate and Send). Each cell is at most 2,000 characters. Trim is applied to every cell. A file with more than 100 rows must be split in the browser into several files: each Send is its own all-or-nothing batch and counts as one unit of the invitation budget. A region or branch value may list at most 20 entries per row.

Row numbers in every answer are **1-based positions in the** `rows` **array you sent** (not CSV line numbers). If the CSV has a header line, CSV line = row number + 1.

### Validate, then send

```mermaid
sequenceDiagram
  autonumber
  actor A as HR Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Choose a CSV file
  FE->>FE: Parse it in the browser, check columns and the 100-row cap, build rows[]
  FE->>API: POST /tenants/{tenantId}/user-invitations/validate-bulk {rows[]}
  alt 200 OK (always for a file that was processed)
    API-->>FE: {summary{totalRows, validRows, invalidRows, errorCount}, errors[{row, field, message}], errorsTruncated, canSubmit, validationDigest, evaluatedAt}
    alt canSubmit is false
      FE-->>A: Show the errors grouped by row, A fixes the file and picks it again
    else canSubmit is true
      FE-->>A: "{validRows} users ready to invite. Confirm?"
      A->>FE: Confirm
      FE->>API: POST /tenants/{tenantId}/user-invitations/bulk + Idempotency-Key {rows[] (unchanged), validationDigest}
      alt 201 Created
        API-->>FE: {batchId, createdCount, invitations[{row, userId, invitationId}], invitationStatus: PENDING, deliveryStatus: QUEUED, expiresAt}
        FE-->>A: "{createdCount} invitations sent"
      else 403 / 2009
        API-->>FE: Step-up required
        FE-->>A: Step-up MFA (2.8.28), then repeat with the SAME key and body
      else 422 / 1094
        API-->>FE: A cell is no longer valid, nothing written
        FE->>API: Validate again, show the cell errors
      else 409 / 1095
        API-->>FE: Digest is stale (rows or regions or branches changed), nothing written
        FE->>API: Validate again and ask A to confirm again
      else 503 / 1056
        API-->>FE: Unavailable or over the 90 second deadline, nothing committed
        FE-->>A: Offer Retry (same key and body)
      end
    end
  else 400 / 0001 or 403 or 429 or 503
    API-->>FE: Request refused, see the table
  end
```

### Validate Bulk answer

- **HTTP 200 whenever the file was processed**, even if every row is wrong. Cell problems are **never** an error response. Do not branch on the status for them: branch on `canSubmit`.

- `summary`: `totalRows`, `validRows`, `invalidRows`, `errorCount`.

- `errors[]`: `{ row, field, message }`, in row order and then field order (`firstName`, `lastName`, `email`, `phone`, `roles`, `regions`, `branches`). At most **1,000** are returned; when more exist `errorsTruncated` is `true` (show "and more: fix these first"). Show `message` as is; it is already readable English. Examples: `Email is already in use`, `Duplicate of row 2`, `Phone must include the country code, for example +919822012345`, `Unknown role: Manager`, `Region is required for Regional Manager`, `Regions are only allowed for Regional Manager`, `Branch not found in this bank: BR-777`, `Branch is inactive: BR-009`.

- `canSubmit` is `true` only when there is no error. `validationDigest` (`bv1.` plus 43 characters) is present only then, otherwise `null`. `evaluatedAt` is the check time.

- Validate is **advisory**: it writes nothing and takes no MFA, but Send checks everything again under a lock. It is a cheap call, so run it again after the admin edits anything.

### Send Bulk

- Send the **same** `rows`**, unchanged** (same order and values), plus `validationDigest` from the last Validate. The digest covers the rows and the state of the regions and branches they use. Do not let the admin edit rows between Validate and Send; if they do, validate again.

- **All rows or none.** The whole file is created in one transaction (up to 90 seconds). The answer is either `201` with every invitation or an error with nothing written. There is no partial success.

- `201` body: `batchId`, `createdCount`, `invitations[{row, userId, invitationId}]` (use `row` to match them to the file), `invitationStatus: PENDING`, `deliveryStatus: QUEUED`, `expiresAt` (48 hours; the same for all).

- Show a **progress/waiting state**: a 100-row Send can take around 40 seconds (about 0.4 s per row measured). Do not time the call out before about 90 seconds, and do not let the admin submit twice: on a timeout or 5xx repeat with the **same key** and body.

- The audit log carries a purpose marker per invitation and the `batchId`.

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| all | `401 / 1020` | Refresh the token once and retry (2.8.4). |
| all | `403 / 1043` | Password change pending: go to change password (2.8.5). |
| all | `403 / 2008` | Not permitted for this bank or role. Hide the feature; do not retry. |
| all | `404 / 4001` | Unknown bank (only a Super Admin sees it). Fix the `tenantId`. |
| all | `403 / 4002` | The bank is not ACTIVE (archived, inactive or still a prospect). See "Bank not active". |
| all | `503 / 4200` | The bank's workspace is not ready (still provisioning or failed). Retry later. It is needed only when the request names a region or branch (a REGION or BRANCH assignment, or a CSV row with regions or branches); a TENANT-roles-only request does not need it. |
| all | `503 / 4205` | The bank's data could not be read. Retry with backoff. |
| all | `503 / 2020` | Authorization unavailable. Retry with backoff. |
| all | `429 / 4204` | Bank-administration rate limit for this route. Disable the action until `Retry-After` seconds pass. |
| single, bulk send | `429 / 1055` | The invitation-management budget is used (shared with the Sales invite and Invite HR Admin). Wait `Retry-After`. A bulk Send counts as one unit. |
| single, bulk send | `403 / 2009` | Fresh MFA needed: run step-up MFA (2.8.28), then repeat the request with the same `Idempotency-Key` and body. |
| single, bulk send | `409 / 4203` | The `Idempotency-Key` was already used for a different body. Frontend bug: use a new key for a changed form. |
| single, validate, bulk send | `400 / 0001` | Show `data[]` messages. Single: bad name, email or phone, a role listed twice, unknown property. Bulk: missing, empty, over 100 rows or non-array `rows`, a missing or non-string cell, an unknown property, a malformed `validationDigest`. |
| single | `422 / 1093` | Role or scope plan not valid. Reload `filter-options` (a region or branch may have been deactivated) and re-check. |
| single | `409 / 1054` | Email cannot be invited (already a user, or an unexpired invitation, or an internal user). |
| single, bulk send | `503 / 1056` | Notifications, a lock, the database or the deadline failed. **Nothing was created**; retry with the same key. |
| bulk send | `422 / 1094` | At least one cell became invalid under the final check (an email taken or a branch deactivated since Validate). Nothing written: validate again for the cell errors. |
| bulk send | `409 / 1095` | Digest no longer matches. Nothing written: validate again and ask the admin to confirm again. |
| validate | `200` | Branch on `canSubmit`, not on the status. |
| single | `201` | Show success with `expiresAt`. Keep `userId` and `invitationId` if you link to the user. |
| bulk send | `201` | Show `createdCount`. Use `invitations[].row` to match rows. |

### Bank not active

- **Caller is a bank user** (an HR Admin of a bank that was archived or deactivated): every API answers `403 / 4002` with a fixed message. Show a fixed "access to this organisation is disabled" screen, stop calling the API and offer logout (parent page, 2.8.25).

- **Caller is a Super Admin** working on that bank: these routes answer `403 / 4002` too, until the bank is restored. Show "this bank is not active" and send the admin to the client record (2.8.25).

## What the invitee does next

1. The invitee receives an email with a link to the accept-invitation page. It is valid for **48 hours**. If the email did not arrive or expired, an admin resends it from the Users list (2.8.36: Resend) or revokes it (2.8.8).

2. They open the link and **accept the invitation by setting a password**; in the same step the account becomes ACTIVE and the roles become active (2.8.9). There is **no activation code** (the earlier Verify and Resend Activation MFA steps were retired).

3. They then **sign in** with email, password and the login code (2.8.2), and the post-login bootstrap loads their capabilities (2.8.3).

4. If the bank was archived or deactivated before they accepted, accept is refused with the generic `400 / 1040` and nothing changes; after sign-in a disabled bank answers `403 / 4002`.

An invited person who has not accepted yet appears in the bank's Users list as PENDING with sub-status `INVITED`, `EXPIRED` (the 48 hours passed) or `DELIVERY_FAILED` (Notifications reports the email failed for good); all three can be resent.

## Notes

- **Phone is required** in both forms (PO ruling E2). **Invitations last 48 hours** (PO ruling E1), not 72.

- **Role changes after sending**: edit a pending user's roles with Update Bank User Access (2.8.36); there is no bulk role change (deferred by the PO).

- **Audit and privacy**: the audit log records ids and role codes only. Never put an email or phone in a log or error report; log the `traceId`.

- **Regional Manager and Branch Manager** invitees need regions and branches to exist first (2.8.34). An empty bank can still invite TENANT roles (HR Admin, Tech Admin, Banking Leadership, Audit Viewer).
