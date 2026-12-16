---
pageId: "165412884"
title: "2.8.33. Bank Details and Fact Sheet"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-12-07T16:30:43.242Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165412884/2.8.33.+Bank+Details+and+Fact+Sheet"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["tenants"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.33. Bank Details and Fact Sheet

**Source:** verified against the repository code on 2026-12-07 (commit f42e3cd4, detached HEAD on the dev line) and docs/decisions/2026-12-01-bank-details-fact-sheet-rulings.md (PO-approved 2026-12-01). Local code only; not CI or deployment evidence. Specs: 3.5.4.10 to 3.5.4.13. Common rules (envelope, tokens, `If-Match`, paging) are on 2.8.

## When this flow applies

The two profile screens of a bank's HR Admin area (and the same screens when a Super Admin opens a bank):

- **Bank Details**: bank identity, address and organisation facts, with each fact marked editable or read-only for the caller.

- **Fact Sheet**: twelve regulatory and governance facts about the bank.

Both are single records per bank, so there is no list or create. Both are read, then changed with a partial `PATCH`.

### Who may call, and which bank

Both routes are under `/api/v1/tenants/{tenantId}/...`. `{tenantId}` is the bank's id (it comes from the signed-in user's profile for a bank user).

| Call | Permission | Held by |
| --- | --- | --- |
| `GET .../bank-details` | `BANK_PROFILE.READ` | Super Admin, HR Admin (`BANK_HR_HEAD`), Tech Admin, Banking Leadership (`BANK_BOARD_DIRECTOR`) |
| `PATCH .../bank-details` | `BANK_PROFILE.UPDATE` | Super Admin, HR Admin |
| `GET .../fact-sheet` | `BANK_FACT_SHEET.READ` | Same four as Bank Details read |
| `PATCH .../fact-sheet` | `BANK_FACT_SHEET.UPDATE` | Super Admin, HR Admin |

The permission must be held at the bank's own TENANT scope, or at PLATFORM scope (Super Admin). Regional Managers, Branch Managers and Audit Viewers hold none of these, and Sales users hold none. The grants come from the role catalogue and can be changed by a Super Admin, so read the user's capabilities (2.8.3) rather than hard-coding roles.

- A caller without the permission for that bank, or who names **another bank's** `{tenantId}`, gets `403 / 2008`. The API never says whether the other bank exists.

- A Super Admin naming an unknown `{tenantId}` gets `404 / 4001`.

- **The bank must be ACTIVE.** A prospect or archived (inactive) bank answers `403 / 4002` with a fixed message, to a bank user and to a Super Admin alike. For a bank user this is also the global rule on 2.8: show the "access to this organisation is disabled" screen, stop calling the API and offer logout.

- Neither change route needs fresh MFA or an `Idempotency-Key`. They need `If-Match` only.

### Where the data lives (tenant-schema rule)

Bank Details are stored on the platform's shared bank record, so they need the bank ACTIVE only. The **Fact Sheet is bank-owned data in the bank's own tenant schema**, so it also needs that bank's workspace to be ready. While the workspace is still being provisioned, failed or not registered, Fact Sheet (and the regions and branches on 2.8.34) answer `503 / 4200`, and Bank Details still work (their branch count is then `null`). A bank that has just been activated can therefore show Bank Details before the Fact Sheet is available: retry the Fact Sheet later.

## APIs used

All paths under `/api/v1`. Responses are never cached.

| API | Headers and body | Result |
| --- | --- | --- |
| `GET /tenants/{tenantId}/bank-details` (3.5.4.10) | none; no query parameter or body is accepted | `200` Bank Details and the `ETag` (a `bp1.` value) |
| `PATCH /tenants/{tenantId}/bank-details` (3.5.4.11) | `If-Match` (the `bp1.` `ETag`). Partial body, see below | `200` Bank Details as they now are, plus `update.changedFields`, and the new `ETag` |
| `GET /tenants/{tenantId}/fact-sheet` (3.5.4.12) | none | `200` the twelve facts plus `updatedAt`, `updatedBy`, and the `ETag` (an `fs1.` value) |
| `PATCH /tenants/{tenantId}/fact-sheet` (3.5.4.13) | `If-Match` (the `fs1.` `ETag`). Partial body | `200` the sheet as it now is, plus `update.changedFields`, and the new `ETag` |

### Bank Details response

Every fact is `{ value, editable }`. Show a field as read-only when `editable` is `false`. `editable` follows the caller's current `BANK_PROFILE.UPDATE` grant and is advisory; the update call checks again.

- `tenantId`, `organisationStatus` (always `ACTIVE`), `activatedAt`, `updatedAt`.

- `bank`: `tenantCode`, `bankName`, `registrationNumber`, `bankType` (`{ id, code, name }`), `headOfficeLocation`, `website`.

- `address`: `streetAddress`, `state` (`{ id, code, name, kind }`), `city`, `district`, `pinCode`.

- `organisation`: `branchCount`, `employeeCount`, `tier` (`{ code, name }`), `coreBankingSolution` (`{ id, code, name }` or `null`), `existingMisSolution`.

- `branches`: `{ activeBranchCount, workspaceReady }`.

- `tierScheme`: `{ version, ranges[] }`, for information only (for example to show the range the tier comes from).

**Never editable, whoever the caller is:** `tenantCode`, `bankType`, `tier` and `branchCount`. The tier is fixed at onboarding and changes only through Sales (Edit Client Details, 2.8.25). `branchCount` is the number of ACTIVE branches uploaded (2.8.34) and is `null` while the workspace is not ready; do not show it as zero.

### Update Bank Details: request

Send only the facts that changed; at least one is required. An omitted fact is unchanged.

| Field | Rule |
| --- | --- |
| `bankName` | 1 to 200 characters. Not null. |
| `registrationNumber` | 1 to 100 characters. Not null, cannot be cleared. Must not belong to another bank. |
| `headOfficeLocation` | 1 to 200 characters. Not null. |
| `city` | 1 to 100 characters. Not null. |
| `stateId` | UUID of an ACTIVE state or union territory. Not null. |
| `website` | A full `http://` or `https://` URL, up to 2,048 characters, no user name or password in it. `null` clears it. |
| `streetAddress` | Up to 500 characters. `null` or a blank string clears it. |
| `district` | Up to 100 characters. `null` or blank clears it. |
| `pinCode` | Six digits, the first 1 to 9. `null` or blank clears it. |
| `employeeCount` | Whole number 0 to 100,000,000. `null` clears it. |
| `coreBankingSolutionId` | UUID of an ACTIVE core banking solution. `null` or blank clears it. |
| `existingMisSolution` | Up to 500 characters. `null` or blank clears it. |

Text fields are trimmed and may not contain control characters. `null` on a field that cannot be cleared, a blank `website`, an empty body, and any of `bankType`, `tier`, `tenantCode`, `branchCount`, `organisationStatus` (or any other unknown property) are `400 / 0001`.

### Fact Sheet facts

All twelve are nullable; an empty sheet is a normal `200` with twelve `null` values (and `updatedBy: null`).

| Field | Type and rule |
| --- | --- |
| `regulatoryLicenceNumber` | Text, 1 to 100 |
| `registeredUnder` | Text, 1 to 200 |
| `regulatoryTier` | `TIER_1`, `TIER_2`, `TIER_3` or `TIER_4` |
| `scheduledStatus` | `SCHEDULED` or `NON_SCHEDULED` |
| `areaOfOperation` | Text, 1 to 200 |
| `yearOfEstablishment` | Whole number from 1800 to the current UTC year |
| `chairman` | Text, 1 to 150 |
| `ceoManagingDirector` | Text, 1 to 150 |
| `statutoryAuditor` | Text, 1 to 200 |
| `auditClassification` | `A`, `B`, `C` or `D` |
| `supervisoryAction` | `NONE`, `PCA`, `SAF` or `AID` |
| `fswm` | `true` or `false`; `null` means "not yet answered" |

The update rules: an omitted fact is unchanged; an explicit `null` clears it (`fswm` too); text is trimmed and a blank string is `400 / 0001` (send `null` to clear); at least one fact is required; `updatedAt` and `updatedBy` are server-owned and rejected if sent. `updatedBy` in the response is the editor's user id. `regulatoryTier` here is the bank's regulatory category, unrelated to the Sales tier on Bank Details.

## Flow: open, edit and save

```mermaid
sequenceDiagram
    participant UI as HR Admin UI
    participant API as Backend
    UI->>API: GET /tenants/{tenantId}/bank-details
    alt Allowed and bank ACTIVE
        API-->>UI: 200 details + ETag "bp1...."
    else No permission or another bank
        API-->>UI: 403 / 2008
    else Bank not ACTIVE
        API-->>UI: 403 / 4002 (disabled screen)
    else Unavailable
        API-->>UI: 503 / 4205
    end
    Note over UI: Render each fact; editable=false means read-only. Keep the ETag.
    UI->>API: PATCH /tenants/{tenantId}/bank-details with If-Match: bp1 ETag, body {changed facts only}
    alt Saved
        API-->>UI: 200 details + update.changedFields + new ETag
    else Registration number held by another bank
        API-->>UI: 409 / 4102
    else State or core banking solution not ACTIVE
        API-->>UI: 422 / 4012
    else Changed since it was read
        API-->>UI: 412 / 4202
        UI->>API: GET again, show the new values, let the user redo the edit
    end
```

```mermaid
sequenceDiagram
    participant UI as HR Admin UI
    participant API as Backend
    UI->>API: GET /tenants/{tenantId}/fact-sheet
    alt Workspace ready
        API-->>UI: 200 twelve facts + updatedAt + updatedBy + ETag "fs1...."
    else Workspace not ready
        API-->>UI: 503 / 4200
    end
    UI->>API: PATCH /tenants/{tenantId}/fact-sheet with If-Match: fs1 ETag, body {changed facts only}
    alt Saved
        API-->>UI: 200 sheet + update.changedFields + new ETag
    else Two editors, one lost
        API-->>UI: 412 / 4202
        UI->>API: GET again, show the new values
    end
```

Steps:

1. On opening the screen call the Get API and keep the `ETag`. Read it again each time a form opens; do not reuse an old one.

2. Build the `PATCH` body from the fields the user actually changed. An unchanged form should not call the API.

3. After a `200`, show the response (it is the full record as it now is) and keep the new `ETag`. `update.changedFields` lists the API field names that changed. An empty list means nothing was different: nothing was written and the `ETag` still works.

4. There is no `Idempotency-Key`. After a lost response, a retry carries the old `If-Match` and gets `412 / 4202`; re-read to see whether the first save landed. Do not blindly resend.

5. The Bank Details `bp1.` version also moves when Sales edits the bank or the bank's lifecycle changes, so a `412` can happen without another HR user editing.

6. **State and core banking solution dropdowns.** `stateId` and `coreBankingSolutionId` must be ids of ACTIVE entries. See "Open question" below about where a bank user gets the list.

## Handling responses

| HTTP / appCode | Meaning | UI action |
| --- | --- | --- |
| `400 / 0001` | Bad `tenantId`, malformed, weak (`W/`), wildcard or repeated `If-Match`, empty body, field outside its limits, blank text, a field that cannot be changed or cleared, a query parameter or a body on a Get | Show the `data` messages next to the fields. A malformed `If-Match` is a frontend bug. |
| `403 / 2008` | No permission for this bank, or another bank's id | Hide the screen or the Edit button; do not retry. |
| `403 / 4002` | The bank is not ACTIVE (prospect or archived) | The fixed "access to this organisation is disabled" screen; offer logout. |
| `404 / 4001` | A Super Admin named a bank that does not exist | Show "bank not found". |
| `409 / 4102` | Bank Details: the new registration number belongs to another bank | Show "registration number already used" on that field. An archived or prospect bank can also hold the number until Sales frees it. |
| `412 / 4202` | Stale `If-Match` (Bank Details or Fact Sheet) | Re-read, show what changed, let the user decide again. |
| `422 / 4012` | A changed `stateId` or `coreBankingSolutionId` is not an ACTIVE entry. An unchanged one is kept even if it was deactivated since | Reload the options and ask the user to pick again. |
| `428 / 4201` | `If-Match` not sent | Frontend bug. |
| `429 / 4204` | Route budget used up | Disable the action and retry after `Retry-After` seconds. |
| `503 / 4200` | Fact Sheet: the bank's workspace is not ready | Show "not available yet" and let the user retry later. |
| `503 / 4205` | Unavailable: the bank record, its schema, the branch count or the active tier scheme could not be read, or the Fact Sheet row is missing | Retry with backoff; do not log out. |
| `503 / 2020` | Authorization could not read the caller's grants | Retry with backoff. |

## Rules to know

- **No MFA.** Neither update asks for recent MFA, so these routes never answer `403 / 2009`.

- **Order of checks.** `If-Match` and body syntax are checked before the caller's permission, so a stale or missing `If-Match` can be reported before `403 / 2008`.

- **Audit.** Both updates are audited with field names only, never values. Nothing is shown to the user.

- **Tier.** Bank Details never recompute the tier. The old "declared branch count" and mismatch notice no longer exist: do not build them.

- **Registration number.** It is compared trimmed and upper-case.

## Open question for the PO

Update Bank Details needs `stateId` and `coreBankingSolutionId`, but the routes that list those options (catalogue reads on 2.8.32; prospect creation metadata on 2.8.23) are limited to the Super Admin and Sales users. No route found in the code lets an HR Admin list states or core banking solutions. Until this is decided, an HR Admin edit form can show the current values but cannot offer new choices for those two fields.
