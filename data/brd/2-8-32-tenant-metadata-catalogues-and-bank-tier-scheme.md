---
pageId: "165347329"
title: "2.8.32. Tenant Metadata: Catalogues and Bank Tier Scheme"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-12-07T16:29:57.821Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165347329/2.8.32.+Tenant+Metadata+Catalogues+and+Bank+Tier+Scheme"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["tenants"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.32. Tenant Metadata: Catalogues and Bank Tier Scheme

**Source:** verified against the repository code on 2026-12-07 (commit f42e3cd4, detached HEAD on the dev line). Local code and decision records only; this page is not CI or deployment evidence. Specs: 3.5.4.2 to 3.5.4.9. Common rules (envelope, tokens, `Idempotency-Key`, `If-Match`, paging) are on 2.8.

## When this flow applies

A Super Admin's "Reference data" screens in the Sales app:

- **Catalogues**: the three editable lists of selectable values: bank types (`bank-types`), core banking solutions (`core-banking-solutions`) and lead sources (`lead-sources`). List, view one entry, add, rename, activate and deactivate. Entries are never deleted.

- **Bank tier scheme**: the ranges that turn a bank's number of branches into a tier (for example Tier 1 = 1 to 15 branches). Read the active scheme, and publish a complete new one.

These APIs are **platform-level, not tied to one bank**. They are not under `/tenants/{tenantId}/...` and use no tenant schema; the data is shared. (Bank-owned data in a tenant schema is on 2.8.33 and 2.8.34.)

**Prospect creation metadata** (`GET /api/v1/tenants/prospect-metadata`, 3.5.4.1) is the single read the Add Prospect form uses to fill its dropdowns. It is documented in 2.8.23 and 2.8.24; it is only a pointer here.

### Who may call

| Calls | Who | Permission | Fresh MFA |
| --- | --- | --- | --- |
| Catalogue list and get | The actual Super Admin only | `TENANT.READ` | No |
| Catalogue create, update, activate, deactivate | The actual Super Admin only | `TENANT.UPDATE` | Yes |
| Tier scheme get | Super Admin, or an eligible Sales Head, Manager or Executive | `TENANT.READ` or `TENANT.CREATE` | No (see rules) |
| Tier scheme publish | The actual Super Admin only | `TENANT.UPDATE` | Yes |

"Actual Super Admin" means a current PLATFORM `SUPER_ADMIN` assignment. Holding only the permission through another role is not enough: that is `403 / 2008`. Bank (EXTERNAL) users never reach these routes. A bank user whose bank is not ACTIVE gets `403 / 4002` on every API (see the global table on 2.8).

## APIs used

All paths are under `/api/v1`. Every response is `Cache-Control: no-store`.

| API | Needs | Headers, body and result |
| --- | --- | --- |
| `GET /tenants/catalogues/{catalogue}` (3.5.4.2) | `TENANT.READ` | Query: `status` (`ACTIVE` default, or `INACTIVE`), `search` (1 to 100 characters, literal match on code or name), `page`, `limit` (1 to 100, default 20). Result `data.items[]` of `{ entryId, code, name, description, sortOrder, status }`; root `meta` is `{ page, limit, total, evaluatedAt }`. Ordered by `sortOrder`, name, `entryId`. No `ETag`. |
| `GET /tenants/catalogues/{catalogue}/{entryId}` (3.5.4.3) | `TENANT.READ` | Returns the entry (ACTIVE or INACTIVE) and its strong `ETag` (an `mc1.` value). Query parameters are not accepted. |
| `POST /tenants/catalogues/{catalogue}` (3.5.4.4) | `TENANT.UPDATE`, fresh MFA | `Idempotency-Key`. Body `{ code, name, description?, sortOrder? }`. Answers `201` with the entry and its `ETag`. |
| `PATCH /tenants/catalogues/{catalogue}/{entryId}` (3.5.4.5) | `TENANT.UPDATE`, fresh MFA | `If-Match` (the entry's `ETag`); no `Idempotency-Key`. Body any of `{ name, description, sortOrder }`. Answers `200` with the entry and the new `ETag`. |
| `POST .../{entryId}/activate` (3.5.4.6) | `TENANT.UPDATE`, fresh MFA | `If-Match` and `Idempotency-Key`. Body must be empty (`{}`). Answers `200 { entryId, status }` and the new `ETag`. |
| `POST .../{entryId}/deactivate` (3.5.4.7) | `TENANT.UPDATE`, fresh MFA | Same as activate. |
| `GET /tenants/tier-scheme` (3.5.4.8) | `TENANT.READ` or `TENANT.CREATE` | Returns `{ schemeId, version, ranges[] }` with each range `{ code, name, minBranches, maxBranches }` in branch order, and the scheme's strong `ETag` (a `ts1.` value). |
| `PUT /tenants/tier-scheme` (3.5.4.9) | `TENANT.UPDATE`, fresh MFA | `If-Match` (the active scheme's `ETag`) and `Idempotency-Key`. Body `{ ranges: [...] }`. Answers `200 { schemeId, version }` and the new `ETag`. |

`{catalogue}` must be exactly `bank-types`, `core-banking-solutions` or `lead-sources`; anything else is `400 / 0001`. Only these three are editable. Indian states and union territories, the HOT / WARM / COLD ratings and the prospect stages are fixed and have no edit API. Query parameters on routes that do not list them are `400 / 0001`.

### Field limits

| Field | Rule |
| --- | --- |
| Catalogue `code` | Create only. `^[A-Z][A-Z0-9_]{1,49}$` (upper case, 2 to 50 characters, starts with a letter). Never changes afterwards. |
| Catalogue `name` | 1 to 150 characters, trimmed. Not null. |
| Catalogue `description` | Up to 500 characters. A blank or `null` clears it. |
| Catalogue `sortOrder` | Whole number 0 to 100000. Defaults to 0 on create. Not null on update. |
| Update body | At least one of `name`, `description`, `sortOrder`, otherwise `400 / 0001` with the message "name, description or sortOrder must be provided". `code` and `status` are not accepted (`400 / 0001`). |
| Tier range `code` | `^[A-Z][A-Z0-9_]{1,29}$`, unique inside the scheme. |
| Tier range `name` | 1 to 100 characters. |
| Tier range `minBranches` | Whole number from 1. |
| Tier range `maxBranches` | Whole number, or `null` for the last range only. |
| Tier `ranges` | 1 to 20 ranges. Any other body property (for example pricing or an effective date) is `400 / 0001`. |

## Flow 1: Catalogue screen

```mermaid
sequenceDiagram
    participant UI as Super Admin UI
    participant API as Backend
    UI->>API: GET /tenants/catalogues/bank-types?status=ACTIVE&page=1&limit=20
    alt Allowed
        API-->>UI: 200 items + meta {page, limit, total, evaluatedAt}
    else Not the actual Super Admin
        API-->>UI: 403 / 2008
    else Unknown catalogue or bad query
        API-->>UI: 400 / 0001
    end
    UI->>API: GET /tenants/catalogues/bank-types/{entryId}
    API-->>UI: 200 entry + ETag "mc1...."
    Note over UI: Edit dialog opens. Keep the ETag.
    UI->>API: PATCH .../{entryId} with If-Match: ETag, body {name?, description?, sortOrder?}
    alt Success
        API-->>UI: 200 entry + new ETag
    else Recent MFA missing
        API-->>UI: 403 / 2009 (see 2.8.28)
    else Someone changed it first
        API-->>UI: 412 / 4014
        UI->>API: GET the entry again, show the change, let the user retry
    end
```

```mermaid
sequenceDiagram
    participant UI as Super Admin UI
    participant API as Backend
    UI->>API: POST /tenants/catalogues/{catalogue} with Idempotency-Key, body {code, name, description?, sortOrder?}
    alt Created
        API-->>UI: 201 entry + ETag
    else Code already used (active or inactive)
        API-->>UI: 409 / 4011
    else Same key, different body
        API-->>UI: 409 / 4018
    else Recent MFA missing
        API-->>UI: 403 / 2009 (see 2.8.28)
    end
    UI->>API: POST .../{entryId}/deactivate with If-Match + Idempotency-Key, body {}
    API-->>UI: 200 {entryId, status: INACTIVE} + new ETag
    UI->>API: POST .../{entryId}/activate with If-Match + Idempotency-Key, body {}
    API-->>UI: 200 {entryId, status: ACTIVE} + new ETag
```

Steps:

1. Open the screen with a list call per catalogue. Show a toggle that sends `status=INACTIVE` for the deactivated entries. `meta.total` is the total for the whole filter, also on an empty page.

2. Before an edit, activate or deactivate dialog, read the entry (Get) and keep its `ETag`. Send it back unchanged as `If-Match`. After every success use the `ETag` of the response, not an old one.

3. Create: generate one `Idempotency-Key` per submission. On a timeout or 5xx, resend the same body with the same key; the server returns the original `201`. A new submission needs a new key.

4. Activate and deactivate are idempotent in effect: activating an ACTIVE entry (or deactivating an INACTIVE one) is `200` with no change. A stale `If-Match` is still `412 / 4014` even then.

5. Deactivated entries stop being offered for new selections, but records that already use them keep them. Nothing is ever deleted, so there is no Delete button.

## Flow 2: Bank tier scheme

```mermaid
sequenceDiagram
    participant UI as UI
    participant API as Backend
    UI->>API: GET /tenants/tier-scheme
    alt Allowed
        API-->>UI: 200 {schemeId, version, ranges[]} + ETag "ts1...."
    else Scheme missing or incomplete
        API-->>UI: 503 / 4016
    else Not permitted
        API-->>UI: 403 / 2008
    end
    Note over UI: Super Admin edits the full list of ranges
    UI->>API: PUT /tenants/tier-scheme with If-Match: ts1 ETag + Idempotency-Key, body {ranges}
    alt Published
        API-->>UI: 200 {schemeId, version} + new ETag
    else Ranges invalid (gap, overlap, duplicate code, bounded last range, first not 1)
        API-->>UI: 409 / 4015
    else Scheme published by someone else meanwhile
        API-->>UI: 412 / 4014
        UI->>API: GET /tenants/tier-scheme again, show the new ranges
    else Recent MFA missing
        API-->>UI: 403 / 2009 (see 2.8.28)
    end
```

Steps:

1. Read the active scheme and keep its `ETag`. The scheme is always complete. If it is missing, duplicated or incomplete the API answers `503 / 4016`; it never returns a made-up default.

2. The editor sends the **whole** new list of ranges, in any order; the server stores them in branch order. Rules the form should check first: 1 to 20 ranges; unique codes; the first range starts at 1; each range starts exactly at the previous `maxBranches` plus 1 (no gap, no overlap); the **last** range has `maxBranches: null` and no other range does.

3. Publishing a scheme identical to the active one is `200` with no change. Otherwise the previous scheme is retired and the next version is created. Published rules are never edited: banks already classified, and reviews already pending, keep the rule they were pinned to.

4. After publishing, re-read the scheme for the new `ETag` (the publish response also returns it).

5. The same scheme is returned inside prospect creation metadata (2.8.23) and, for information only, in Bank Details (2.8.33). A bank's own tier is set by Sales, not from this screen.

## Handling responses

| HTTP / appCode | Meaning | UI action |
| --- | --- | --- |
| `400 / 0001` | Unknown catalogue, bad `entryId` (not a UUID), invalid, null or unknown field, empty update, malformed `If-Match` or `Idempotency-Key`, a query parameter that is not accepted | Show the `data` field messages. A malformed header is a frontend bug. |
| `403 / 2008` | Not the actual Super Admin, or the permission is missing. Also for a Sales user on a catalogue route | Hide the screen or show "not permitted". Do not retry. |
| `403 / 2009` | Recent MFA required (all catalogue changes and Publish) | Ask the user to sign in again, then repeat the action. Step-up MFA is described on 2.8.28. |
| `403 / 4002` | A bank user whose bank is not ACTIVE | Fixed "access disabled" screen; see the global table on 2.8. |
| `404 / 4010` | The entry does not exist in that catalogue (another catalogue's id also gives this). Only shown to an authorised caller | Reload the list. |
| `409 / 4011` | Create: the code already exists in that catalogue, active or inactive | Show "code already used"; the user may reactivate the existing entry instead. |
| `409 / 4018` | The `Idempotency-Key` was used for a different request | Frontend bug or a reused key; generate a new key. |
| `409 / 4015` | Publish: ranges are not contiguous from 1, overlap, repeat a code, or the last range is bounded | Show "ranges must start at 1, have no gaps or overlaps, and the last range must have no upper limit". |
| `412 / 4014` | Stale `If-Match`, even for a change that would be a no-op | Re-read, show what changed, let the user decide again. |
| `428 / 4013` | `If-Match` or a required `Idempotency-Key` was not sent | Frontend bug. |
| `429 / 4017` | Route budget used up (per IP and per user) | Disable the action and retry after `Retry-After` seconds. |
| `503 / 4016` | Catalogue store, replay ledger or rate limiter unavailable, more than 500 rows in one catalogue (prospect metadata), or the tier scheme is missing or incomplete | Retry with backoff; do not log out. |
| `503 / 2020` | Authorization could not decide the caller's authority | Retry with backoff. |

## Rules to know

- **Lead sources** are owned by Sales; the catalogue route reads and writes them through Sales. For the frontend there is no difference from the other two catalogues.

- **Replays.** An exact replay of Create, Activate, Deactivate or Publish within 24 hours (same key, same body) returns the original response. The server still checks the caller's authority and recent MFA first, so a replay can answer `403 / 2009`.

- **Fresh MFA** here means a successful login MFA within the last 15 minutes. Reads never need it. The tier scheme read normally needs no MFA either; the one exception is a caller who holds only `TENANT.CREATE` (not `TENANT.READ`), who needs recent MFA for it.

- **Order of checks.** Header syntax (`If-Match`, `Idempotency-Key`) is checked before authority, so a missing header can answer `428` or `400` even to a caller who is later refused.

- **Rate limits.** Each route has its own budget, separate for reads and changes; they replace the platform throttle.

- A catalogue entry's `code` is permanent and upper case. Do not offer to edit it.
