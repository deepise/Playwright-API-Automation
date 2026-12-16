---
pageId: "165773313"
title: "2.8.34. Bank Regions and Branches: List, Create, Edit and Import"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-12-07T16:31:50.889Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165773313/2.8.34.+Bank+Regions+and+Branches+List+Create+Edit+and+Import"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["tenants"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.34. Bank Regions and Branches: List, Create, Edit and Import

**Source:** verified against the repository code on 2026-12-07 (commit f42e3cd4, detached HEAD on the dev line) and docs/decisions/2026-11-30-regions-branches-rulings.md (PO-approved 2026-11-30). Local code only; not CI or deployment evidence. Specs: 3.5.4.14 to 3.5.4.20. Common rules (envelope, tokens, `Idempotency-Key`, `If-Match`, paging) are on 2.8.

## When this flow applies

The Regions and Branches screen of a bank's HR Admin area (also usable by a Super Admin for any bank): see the bank's regions with their branches, add a region or a branch, rename, edit, move or deactivate them, and add many at once from a CSV file (import).

Regions and branches are **never deleted**. The UI offers Deactivate, a "Show inactive" filter and Reactivate. A code is permanent: a deactivated unit keeps its code, so the code can never be reused for something else.

### Who may call, and which bank

All routes are under `/api/v1/tenants/{tenantId}/...` (the bank's id).

| Calls | Permission | Held by | Fresh MFA |
| --- | --- | --- | --- |
| List | `BANK_ORG_STRUCTURE.READ` | Super Admin, HR Admin (`BANK_HR_HEAD`), Tech Admin, Banking Leadership (`BANK_BOARD_DIRECTOR`) | No |
| Create region, create branch, Validate import | `BANK_ORG_STRUCTURE.MANAGE` | Super Admin, HR Admin | No |
| Update region, update branch | `BANK_ORG_STRUCTURE.MANAGE` | Super Admin, HR Admin | Only to deactivate (see below) |
| Apply import | `BANK_ORG_STRUCTURE.MANAGE` | Super Admin, HR Admin | Yes |

The permission must be held at the bank's own TENANT scope or at PLATFORM scope (Super Admin). Regional Managers, Branch Managers, Audit Viewers and Sales users hold none; use the user's capabilities (2.8.3) rather than hard-coded roles. Hide the Add, Edit and Import buttons for a user who has READ only.

- No permission for this bank, or another bank's `{tenantId}`: `403 / 2008` (the API never says whether that bank exists).

- A Super Admin naming an unknown bank: `404 / 4001`.

- **The bank must be ACTIVE.** A prospect or archived bank answers `403 / 4002` with a fixed message, to bank users and to a Super Admin. For a bank user show the "access to this organisation is disabled" screen from the global table on 2.8, stop calling the API and offer logout.

### Where the data lives (tenant-schema rule)

Regions and branches are bank-owned data in the **bank's own tenant schema**. Every route here therefore needs the bank's workspace to be ready. While it is still provisioning, failed or not registered, every route answers `503 / 4200`: show "not available yet" and let the user retry later; do not treat it as the bank being disabled. The ids and codes belong to one bank: a `regionId` or `branchId` of another bank is simply not found (`404 / 4211` or `4212`).

## APIs used

All paths under `/api/v1`. Responses are never cached.

| API | Headers and body | Result |
| --- | --- | --- |
| `GET /tenants/{tenantId}/regions` (3.5.4.14) | Query `status` (`ACTIVE` default, `INACTIVE` or `ALL`, upper case), `q` (1 to 100 characters, literal match on region and branch code and name), `limit` (1 to 200 regions, default 50), `cursor`. | `200` regions with their branches nested. No `ETag` header. |
| `POST /tenants/{tenantId}/regions` (3.5.4.15) | `Idempotency-Key`. Body `{ regionCode, regionName }` | `201` the region and its `ETag` (an `rg1.` value). No `Location` header. |
| `PATCH /tenants/{tenantId}/regions/{regionId}` (3.5.4.16) | `If-Match` (the region's `rg1.` version). Body `{ regionName?, status? }`, at least one | `200 { region, changedFields }` and the new `ETag`. |
| `POST /tenants/{tenantId}/regions/{regionId}/branches` (3.5.4.17) | `Idempotency-Key`. Body `{ branchCode, branchName, address, city, pincode }` | `201` the branch and its `ETag` (a `br1.` value). |
| `PATCH /tenants/{tenantId}/branches/{branchId}` (3.5.4.18) | `If-Match` (the branch's `br1.` version). Body any of `{ branchName, address, city, pincode, regionId, status }` | `200 { branch, changedFields, regionMove }` and the new `ETag`. |
| `POST /tenants/{tenantId}/regions-branches/import/validate` (3.5.4.19) | Body `{ rows: [...] }` | `200` always, with the problems as data. Writes nothing. |
| `POST /tenants/{tenantId}/regions-branches/import/apply` (3.5.4.20) | `Idempotency-Key`. Body `{ rows: [...], validationDigest }` | `200` the applied counts. |

### Field limits

| Field | Rule |
| --- | --- |
| `regionCode`, `branchCode` | Trimmed and upper-cased by the server; `^[A-Z0-9_-]{1,30}$`. Set at creation, never changed. Unique across the whole bank, active or inactive. |
| `regionName` | 1 to 150 characters. Unique in the bank, case-insensitive (spaces and punctuation count). |
| `branchName` | 1 to 150 characters. Unique across the **bank**, not only its region, case-insensitive. |
| `address` | 1 to 500 characters. |
| `city` | 1 to 100 characters. |
| `pincode` | Six digits, the first 1 to 9. |
| All text | No control characters. Unknown properties are `400 / 0001` (for example `regionCode` on an update, or `regionId` and `status` on a branch create). |

### List response

- `status`, `q`, `limit`: the filter applied.

- `counts`: the whole bank, unfiltered: `regions` and `branches`, each `{ total, active, inactive }`. Use it for the summary cards.

- `returned`: `{ regions, branches }` in this page. `lastUpdatedAt`: when anything in the bank's structure last changed, or `null` if it has nothing (use it for the "Last updated" stamp).

- `regions[]`: each `{ regionId, regionCode, regionName, status, version, assignedUserCount, branchCounts: { active, inactive }, branches[] }`.

- Each branch: `{ branchId, branchCode, branchName, address, city, pincode, status, version, assignedUserCount }`.

- `version` on a region or branch is the quoted ETag value for its next update: send it unchanged as `If-Match`.

- `nextCursor`: `null` on the last page. `capReached`: `true` when the 2,000-row cap for one listing stopped the list; ask the user to filter with `q` or `status`.

- `assignedUserCount` is a count only (users with an active scope on that unit), never names.

Paging: regions are ordered by region code, `limit` counts regions, not branches. Send `cursor` back unchanged with the **same** `status` and `q`, within one hour. A changed, expired or foreign cursor is `400 / 0001`; start again from the first page.

## Flow 1: List, create and edit

```mermaid
sequenceDiagram
    participant UI as HR Admin UI
    participant API as Backend
    UI->>API: GET /tenants/{tenantId}/regions?status=ALL&limit=50
    alt Allowed, bank ACTIVE, workspace ready
        API-->>UI: 200 counts + regions[] with branches[] + versions + nextCursor
    else Workspace not ready
        API-->>UI: 503 / 4200
    else Bank not ACTIVE
        API-->>UI: 403 / 4002
    else No permission or another bank
        API-->>UI: 403 / 2008
    end
    UI->>API: POST /tenants/{tenantId}/regions with Idempotency-Key, body {regionCode, regionName}
    alt Created
        API-->>UI: 201 region + ETag "rg1...."
    else Code or name already used
        API-->>UI: 409 / 4206
    end
    UI->>API: POST /tenants/{tenantId}/regions/{regionId}/branches with Idempotency-Key, body {branchCode, branchName, address, city, pincode}
    alt Created
        API-->>UI: 201 branch + ETag "br1...."
    else Code or name used in the bank
        API-->>UI: 409 / 4207
    else Region inactive
        API-->>UI: 409 / 4210
    else Tier branch limit reached
        API-->>UI: 409 / 4215 data {limit, current}
    end
```

```mermaid
sequenceDiagram
    participant UI as HR Admin UI
    participant API as Backend
    UI->>API: PATCH /tenants/{tenantId}/branches/{branchId} with If-Match: version, body {branchName?, address?, city?, pincode?, regionId?, status?}
    alt Edited, moved or reactivated
        API-->>UI: 200 {branch, changedFields, regionMove} + new ETag
    else Deactivating without recent MFA
        API-->>UI: 403 / 2009 (see 2.8.28)
    else Users assigned to this branch
        API-->>UI: 409 / 4208 data lists users
    else Stale version
        API-->>UI: 412 / 4202
        UI->>API: GET the list again, show what changed
    end
    UI->>API: PATCH /tenants/{tenantId}/regions/{regionId} with If-Match: version, body {regionName?, status?}
    alt Renamed or reactivated
        API-->>UI: 200 {region, changedFields} + new ETag
    else Deactivating: ACTIVE branches remain
        API-->>UI: 409 / 4214
    else Deactivating: users assigned
        API-->>UI: 409 / 4208 data lists users
    else Deactivating without recent MFA
        API-->>UI: 403 / 2009 (see 2.8.28)
    end
```

Steps:

1. Load the list (the management screen sends `status=ALL`; a picker keeps the default `ACTIVE`). Keep each unit's `version`.

2. **Create**: one `Idempotency-Key` per submission. On a timeout or 5xx resend the same body with the same key (valid 24 hours): the server returns the original `201`. A different body under the same key is `409 / 4203`. A missing or malformed key is `400 / 0001`. Creating a code that exists is always `409 / 4206` (region) or `409 / 4207` (branch); it is never silently skipped. After a create, re-read the list (the create response has no `version` field; it is in the `ETag` header).

3. **Rename or edit**: send only what changed, with `If-Match`. A rename plus a status change in one request is allowed for a region; both are applied.

4. **Deactivate**: ask for fresh MFA only when the unit really goes ACTIVE to INACTIVE. Repeating a deactivation on an already INACTIVE unit is a no-op `200` with no MFA prompt. Rename, edit, move and reactivate need no MFA.

    - A **branch** is blocked only by users assigned to that branch itself (`4208`). Regional Managers of its region do not block.

    - A **region** is blocked first by ACTIVE branches (`4214`: deactivate or move them first), then by users assigned to the region (`4208`). Pending invitees do not block.

    - `4208` carries `data` with up to 50 users (display name and role only), `totalAffected` and `truncated`. Show them so an admin can reassign them (2.8.14, 2.8.15).

5. **Reactivate**: a region needs nothing else, but its branches stay inactive until each is reactivated. A branch needs an ACTIVE region (`4210`) and room under the bank's tier limit (`4215`).

6. **Move a branch** to another ACTIVE region: send only `regionId` (a move together with `status` is `400 / 0001`; make two requests). The branch keeps its Branch Managers. `regionMove` reports `fromRegionId`, `fromRegionCode`, `toRegionId`, `toRegionCode`, `regionalManagersLosingReach` and `regionalManagersGainingReach` (counts only): show them in a confirmation or notice, for example "2 Regional Managers lose this branch". `regionMove` is `null` unless the region changed.

7. **Tier branch limit.** The bank's ACTIVE branches may not exceed the maximum of its tier. At the limit, creating or reactivating a branch is `409 / 4215` with `data: { limit, current }`. The tier is shown on Bank Details (2.8.33).

8. An exact no-op update is `200` with `changedFields: []` and writes nothing.

## Flow 2: Import from a CSV file

The import is **append-only**. It can only add new regions and branches. It never updates, moves, deactivates or reactivates anything, and it never blocks on assigned users. It has two steps: Validate (writes nothing, any number of times), then Apply (all or nothing).

### File and request format

- **The browser parses the CSV; the API receives JSON.** Do not upload the file. Turn each data line into one object of exactly seven string keys: `regionCode`, `regionName`, `branchCode`, `branchName`, `address`, `city`, `pincode`. The CSV header names in the UI template are the UI's business (the design keeps `region_id` and `branch_id` as the code columns); map them to these keys.

- Every value is a string of at most 1,000 characters. An empty cell is an empty string `""`, never `null` or missing. Any other key, or a missing key, is `400 / 0001`.

- **1 to 2,000 rows** per file; more is `400 / 0001`, so check the count before calling. The whole request must also fit the request body limit (1 MB by default); a larger body is refused before validation.

- The server trims every cell and upper-cases the two codes, so the user does not need to.

- **A region-only row** has the four branch cells and `pincode` blank (all five branch cells: `branchCode`, `branchName`, `address`, `city`, `pincode`). It adds the region without a branch. A row with some but not all of those five filled is a row error (`PARTIAL_BRANCH`).

- Many rows may repeat the same region (the same code and name) to list its branches; the region is counted once.

- Keep the rows in file order and drop nothing: the `row` number in errors is the CSV line, with the header as line 1, so the first data row is 2. If the UI removes blank lines or the header, compute `row` accordingly.

### Validate: response

`POST .../import/validate` is a dry run. Problems are data in a `200`, not an HTTP error.

| Field | Meaning |
| --- | --- |
| `valid` | `true` when no row has an error. |
| `canApply` | `true` when `valid` and the file stays within the tier limit. Enable the Apply button only on this. |
| `rowCount` | Rows received. |
| `errors[]` | At most 200, ordered by row then column. Each `{ row, field, reason, message }`; `field` is one of the seven keys. The cell value itself is never echoed. |
| `errorTotal` | The true number of errors. If it is above 200, show "showing the first 200 of N". |
| `counts` | `{ regions: { create, skipped }, branches: { create, skipped } }`, or `null` when any row has an error. |
| `tierLimit` | `{ limit, current, adding, exceeded }`, or `null` when any row has an error. `limit` is `null` when the tier has no maximum. |
| `validationDigest` | A `vd1.` token that Apply needs, or `null` when any row has an error. |

`create` is what Apply will add; `skipped` is what already exists with exactly the same details (a re-upload of the same file skips everything).

### Row error reasons

| `reason` | Meaning and what to tell the user |
| --- | --- |
| `REQUIRED` | A required cell is empty (region code and name always; the branch cells when a branch is given). |
| `INVALID_FORMAT` | A code or pincode has the wrong shape (codes: letters, digits, `_` and `-`, up to 30; pincode six digits, first 1 to 9). |
| `TOO_LONG` | The cell is over its maximum (checked before format). |
| `CONTROL_CHARACTER` | The cell contains a control character. |
| `PARTIAL_BRANCH` | Some branch cells are filled and some blank. Reported on each blank branch cell. |
| `DUPLICATE_BRANCH_CODE`, `DUPLICATE_BRANCH_NAME` | Repeated inside the file; reported on the later rows. |
| `REGION_NAME_CONFLICT` | The same region code appears with different names in the file. |
| `REGION_NAME_IN_USE`, `BRANCH_NAME_IN_USE` | The name belongs to a different existing unit of the bank. |
| `EXISTS_DIFFERENT` | The code already exists with other details, or a branch code exists under another region (that would be a move). Edit it on the screen; the import cannot change it. |
| `EXISTS_INACTIVE` | The code exists but is INACTIVE. Reactivate it from the screen first. |

The `message` is plain English for the cell. Show errors in a table (row, column, message) and let the user fix the file and Validate again. Any error makes the whole file unappliable: there is no partial import.

### Flow

```mermaid
sequenceDiagram
    participant UI as HR Admin UI
    participant API as Backend
    Note over UI: User picks a CSV. The browser parses it into rows (max 2000).
    UI->>API: POST /tenants/{tenantId}/regions-branches/import/validate body {rows}
    alt Row errors
        API-->>UI: 200 valid=false, errors[], errorTotal, counts=null, validationDigest=null
        Note over UI: Show the error table. Apply stays disabled.
    else Valid but over the tier limit
        API-->>UI: 200 valid=true, canApply=false, tierLimit.exceeded=true
        Note over UI: Show limit, current and adding. Apply stays disabled.
    else Valid
        API-->>UI: 200 valid=true, canApply=true, counts, tierLimit, validationDigest
        Note over UI: Show a preview (create and skipped counts). Enable Apply.
    end
    UI->>API: POST /tenants/{tenantId}/regions-branches/import/apply with Idempotency-Key, body {same rows, validationDigest}
    alt Applied
        API-->>UI: 200 applied=true, counts, activeBranchCount, validationDigest
    else Nothing to add (every row already exists)
        API-->>UI: 200 applied=false, counts all skipped
    else Recent MFA missing
        API-->>UI: 403 / 2009 (see 2.8.28)
        Note over UI: Sign in again, then repeat Apply with the same key and body.
    else Rows changed or structure changed since Validate
        API-->>UI: 409 / 4209
        UI->>API: Validate again
    else Past the tier branch limit
        API-->>UI: 409 / 4215 data {limit, current}
    end
```

Steps:

1. Parse, check the row count, call Validate. Show errors or the preview. The user can re-run Validate after editing the file.

2. **Apply** must send exactly the rows that were validated and the `validationDigest` from that Validate response. The digest covers the normalised rows and the bank's whole current structure (every region and branch, with status and version). If anyone changes the structure, or any row differs, after Validate, Apply answers `409 / 4209`: run Validate again.

3. Apply re-checks everything under a lock, so `409 / 4209` can also mean a row error (someone created the same code a moment ago). `409 / 4215` means the file would put the bank past its tier's maximum branches.

4. Apply needs recent MFA. On `403 / 2009` the user signs in again; then resend with the **same** `Idempotency-Key` and body. The key is required (a missing or malformed one is `400 / 0001`).

5. A retry after a network error uses the same key and body; within 24 hours the server returns the original `200`. A different body under the same key is `409 / 4203`.

6. The result is `{ applied, counts, activeBranchCount, validationDigest }`. When `applied` is `false` every row already existed: tell the user "nothing to add". After success reload the list (`status=ALL`).

7. Validate and Apply share a stricter bulk rate-limit bucket (`429 / 4204`); do not auto-run Validate on every keystroke.

## Handling responses

| HTTP / appCode | Meaning | UI action |
| --- | --- | --- |
| `400 / 0001` | Bad ids, malformed `If-Match`, `Idempotency-Key` or `validationDigest`, empty body, field outside its limits, import rows missing, empty, over 2,000, not exactly the seven string keys or a cell over 1,000 characters, a move with a status, a bad `cursor`, a query parameter that is not accepted | Show the `data` messages. Header and import-shape errors are frontend bugs. |
| `403 / 2008` | No permission for this bank, or another bank's id | Hide the screen or the action; do not retry. |
| `403 / 2009` | Recent MFA required: a real deactivation, or Apply import | Ask the user to sign in again, then repeat the action. Step-up MFA is described on 2.8.28. |
| `403 / 4002` | The bank is not ACTIVE | The fixed "access disabled" screen (bank users); offer logout. |
| `404 / 4001` | A Super Admin named an unknown bank | "Bank not found". |
| `404 / 4211` | The region is not a region of this bank (path, or the target of a move) | Reload the list. |
| `404 / 4212` | The branch is not a branch of this bank | Reload the list. |
| `409 / 4203` | The `Idempotency-Key` was used for a different request | Use a new key for a new submission. |
| `409 / 4206` | Region code or name already used (case-insensitive) | Show on the field; a deactivated region also holds its code and name. |
| `409 / 4207` | Branch code or name already used anywhere in the bank | Show on the field. |
| `409 / 4208` | Deactivation blocked by assigned users. `data` lists up to 50 with `totalAffected` and `truncated` | Show the users and offer to reassign them first. |
| `409 / 4209` | Import cannot be applied: row error, or the file or the bank's structure changed since Validate | Validate again. |
| `409 / 4210` | The region is INACTIVE (create or move a branch into it, or reactivate a branch under it) | Reactivate the region first. |
| `409 / 4214` | Region still has ACTIVE branches | Deactivate or move them first. |
| `409 / 4215` | The bank's ACTIVE branches would exceed its tier maximum. `data: { limit, current }` | Show "branch limit for your tier reached (current of limit)". |
| `412 / 4202` | Stale `If-Match` | Re-read, show what changed, let the user decide again. |
| `428 / 4201` | `If-Match` not sent | Frontend bug. |
| `429 / 4204` | Route budget used up | Disable the action and retry after `Retry-After` seconds. |
| `503 / 4200` | The bank's workspace is not ready | "Not available yet"; retry later. |
| `503 / 4205` | Unavailable (rate limiter, a lock, the bank's schema, query deadline or user counts failed). Nothing was changed | Retry with backoff; do not log out. |
| `503 / 2020` | Authorization could not read the caller's grants | Retry with backoff. |

## Rules to know

- **Order of checks.** `If-Match` (and `Idempotency-Key` syntax) and body syntax are checked before the caller's permission.

- **Create has no MFA** and no `Location` header. **Update routes have no `Idempotency-Key`:** after a lost response a retry carries the old version and gets `412 / 4202`, or is an exact no-op; re-read before resending.

- **A move and the user lists.** Moving a branch changes which Regional Managers can see it; the counts are in `regionMove`. Their own screens (2.8.13) update by themselves.

- **Audit.** Changes are audited with counts and field names only; nothing is shown to the user.

- **Deletion.** Nothing is deleted. A "Delete" button from the old prototype must be shown as "Deactivate".
