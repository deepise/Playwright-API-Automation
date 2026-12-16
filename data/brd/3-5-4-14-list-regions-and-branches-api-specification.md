---
pageId: "154337281"
title: "3.5.4.14. List Regions and Branches API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-05T18:52:55.491Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154337281/3.5.4.14.+List+Regions+and+Branches+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.14. List Regions and Branches API Specification

> **Info**
>
> **Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation (done 2026-11-23, see 3.5.4.0.1). Every rule below follows 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.14 List Regions and Branches |
| Method / path | GET /api/v1/tenants/{tenantId}/regions |
| Exposure | PUBLIC HTTP; not implemented |
| Owner | Tenant Management (reads the tenant schema, 3.6.4.7.4 regions and 3.6.4.7.5 branches; the assigned-user counts come from the shared role-assignment scopes through the tenant hierarchy port) |
| Consumer | Banking workspace, HR Admin module (Regions and Branches screen) and the region and branch pickers of user invitation and access screens |
| Purpose | Returns the bank's regions, each with its branches nested, filtered by status and a literal search, with the number of users assigned to each region and branch and the total counts, and with each item's version token for the update calls (3.5.4.16, 3.5.4.18). |

## 2\. Authentication, permission and scope

Permission **BANK\_ORG\_STRUCTURE.READ**, checked at the TENANT scope of the requested bank (BA3). Granted to BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR and, at PLATFORM scope, Super Admin. No fresh MFA (BA4).

Bearer access token, current valid unrestricted Identity session. A bank user's tenantId must equal the bank in their own TENANT-scoped assignments; any other tenantId is 403/2008 and existence is never disclosed (BA1). A Super Admin names any bank; an unknown id is 404/4001. The bank must be ACTIVE (BA2): PROSPECT or INACTIVE is 403/4002. Tenant-owned data: tenant\_schemas.status must be READY, else 503/4200. Current Authorization is authoritative; unavailable is 503/2020. Authentication dependency failure is 503/1073.

Order of checks: path and query syntax (400/0001), session (401/1020, 403/1043, 503/1073), rate limit (429/4204), entry authority (403/2008, 404/4001), tenant gate (403/4002), schema readiness (503/4200), processing.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation and generation |
| Content-Type | No request body; a body is rejected with 400/0001 |
| If-Match / If-None-Match | Not supplied for read; If-None-Match is ignored (no 304 handling) |
| Idempotency-Key | Not used |
| Response | Cache-Control: no-store; **no ETag header** (a paginated read of many resources, see section 9; each item carries its own version); Retry-After on 429 |

## 4\. Path, query and request DTO

tenantId is a strict UUID. Only the four query parameters below are accepted; any other, repeated or blank parameter and any body is 400/0001. The list is paginated (BA17): the page unit is the region (each region carries its status-matching branches nested), ordered by region\_code, with an opaque cursor and a total cap of 2,000 rows scanned and returned across pages (section 12).

| Query | Type | Rule |
| --- | --- | --- |
| status | ACTIVE \| INACTIVE \| ALL | Optional, default **ACTIVE** (a picker must not offer inactive items; ALL is for the management screen). Case-sensitive upper case; any other value 400/0001 |
| q | string 1-100 | Optional, trimmed; literal case-insensitive contains match (database collation) on region code, region name, branch code and branch name. % \_ \[ \] and other characters have no pattern meaning and are escaped. A blank or over-long value is 400/0001 |
| limit | integer 1-200 | Optional, default **50**, maximum 200: the number of regions in the page. Decimal, signed, blank, zero, non-numeric or above 200 is 400/0001 |
| cursor | opaque string | Optional. The nextCursor of the previous page, to be sent back unchanged with the same status and q. Malformed, tampered, expired or issued for a different bank, status or q is 400/0001. Absent means the first page |

```typescript
// Path: { tenantId: string }  // strict UUID
type QueryDto = { status?: 'ACTIVE' | 'INACTIVE' | 'ALL'; q?: string; limit?: number; cursor?: string };
// status defaults to ACTIVE; limit defaults to 50 (max 200). No request body.
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/tenants/7ed1b478-f3d8-466f-9216-3e10eaa41001/regions?status=ACTIVE
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

1. Resolve the bank and apply BA1, BA2 including the READY check. The schema name is derived on the server and never supplied.

2. **Status filter.** A branch is returned only when its own status matches (ALL matches both). A region is returned when its own status matches, or when it is needed as the container of a returned branch: for INACTIVE, an ACTIVE region that has INACTIVE branches is returned with its own status ACTIVE. Under ACTIVE every ACTIVE region is returned even with no ACTIVE branch (its branches array is empty), because a Regional Manager can be assigned to a region before branches are uploaded. An INACTIVE region never has ACTIVE branches (3.6.4.7.4/5), so ACTIVE never returns one.

3. **Search.** q matches a region by region\_code or region\_name and a branch by branch\_code or branch\_name. A region that matches by itself is returned with all its status-matching branches; a region that does not match is returned only when at least one of its status-matching branches matches, and then only with the matching branches.

4. **Order.** Regions by region\_code ascending, branches by branch\_code ascending (deterministic, binary order of the stored upper-case code).

5. **assignedUserCount.** For a branch: the number of distinct users holding an active role assignment with a BRANCH scope on it. For a region: the number of distinct users holding an active assignment with a REGION scope on it or a BRANCH scope on one of its branches (the same set that blocks deactivation, BA10, 3.6.4.7.4). Counts only; no user is named. The count is advisory so the UI can warn before a deactivation; the authoritative check runs under the lock tenants:org-structure:<tenantId> on the write.

6. **Counts.** `counts` covers every region and branch of the bank, independent of status and q, so a screen can show totals and compare the active branch total with the declared count of Bank Information. `returned` counts what this response contains. Each region also carries `branchCounts` (active and inactive branches of that region, independent of the filters).

7. Each region and branch carries its strong version token (`rg1.`, `br1.` ETag value including the quotes, BA5) to send as If-Match on update; it changes with the item's row\_version.

8. **Pagination (BA17).** Regions are returned in pages of at most `limit` regions (default 50, maximum 200), in region\_code order, each with its status-matching branches nested. `nextCursor` is an opaque token for the next page and is null on the last page. A total cap of 2,000 rows (region and branch rows) is scanned and returned across all pages of one listing; the cap is enforced while building each page, and `nextCursor` is null once the cap is reached. `capReached` is a boolean: true when the 2,000-row cap stopped the page chain (and nextCursor is therefore null although more rows exist), false otherwise (including every page that has a non-null nextCursor and the natural last page). `counts` still covers the whole bank. Every page is a separate read in its own READ COMMITTED unit of work, so a concurrent change between pages may shift items; the cursor is a keyset position, not a snapshot.

## 7\. Response DTO and field semantics

```typescript
type BranchDto = {
  branchId: string;
  branchCode: string;
  branchName: string;
  address: string;
  city: string;
  pincode: string;                  // six digits (field name as in 3.6.4.7.5)
  status: 'ACTIVE' | 'INACTIVE';
  version: string;                  // quoted br1. ETag value
  assignedUserCount: number;
};
type RegionDto = {
  regionId: string;
  regionCode: string;
  regionName: string;
  status: 'ACTIVE' | 'INACTIVE';
  version: string;                  // quoted rg1. ETag value
  assignedUserCount: number;
  branchCounts: { active: number; inactive: number };  // all branches of the region
  branches: BranchDto[];
};
type Counts = { total: number; active: number; inactive: number };
type DataDto = {
  status: 'ACTIVE' | 'INACTIVE' | 'ALL';   // the filter applied (default ACTIVE)
  q: string | null;
  limit: number;                           // the page size applied (default 50)
  counts: { regions: Counts; branches: Counts };   // whole bank, unfiltered
  returned: { regions: number; branches: number }; // this page only
  regions: RegionDto[];                    // at most limit regions
  nextCursor: string | null;               // opaque; null on the last page or when the 2,000-row cap is reached
  capReached: boolean;                     // true when the 2,000-row cap stopped the page chain (nextCursor is null); false otherwise
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
// UUID strings, integer counts. Null is explicit documented absence. No audit or actor fields.
```

## 8\. Success JSON

HTTP 200 for the request of section 5 (status ACTIVE, no q, default limit 50, no cursor): the first and only page, with two ACTIVE regions; BR-003 Andheri is INACTIVE and therefore absent, which is why REG-02 returns an empty branches array. Both regions fit one page, so `nextCursor` is null and `capReached` is false; `limit` echoes the page size applied and `returned` counts this page only. A page that is not the last carries a non-null `nextCursor`, for example `"nextCursor": "eyJyIjoiUkVHLTUwIn0"` (opaque; clients never parse it), which is sent back unchanged as `cursor` with the same status and q to get the next page. When the 2,000-row cap is reached (BA17) the response carries `"nextCursor": null` and `"capReached": true`.

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "status": "ACTIVE",
    "q": null,
    "limit": 50,
    "counts": {
      "regions": { "total": 2, "active": 2, "inactive": 0 },
      "branches": { "total": 3, "active": 2, "inactive": 1 }
    },
    "returned": { "regions": 2, "branches": 2 },
    "regions": [
      {
        "regionId": "7ed1b478-f3d8-466f-9216-3e10eaa42001",
        "regionCode": "REG-01",
        "regionName": "Pune Region",
        "status": "ACTIVE",
        "version": "\"rg1.Wd3nQ6tYb9LkV1cXz4PeJ8sRa2UhMfIgO5oNtA7yCrE\"",
        "assignedUserCount": 3,
        "branchCounts": { "active": 2, "inactive": 0 },
        "branches": [
          {
            "branchId": "7ed1b478-f3d8-466f-9216-3e10eaa43001",
            "branchCode": "BR-001",
            "branchName": "Shivajinagar",
            "address": "402, Shivajinagar Main Road",
            "city": "Pune",
            "pincode": "411005",
            "status": "ACTIVE",
            "version": "\"br1.Qe5xT9cYq2Lw7VnRz1KdPj4NsHa6UgFiO8oMtA3yBrD\"",
            "assignedUserCount": 1
          },
          {
            "branchId": "7ed1b478-f3d8-466f-9216-3e10eaa43002",
            "branchCode": "BR-002",
            "branchName": "Kothrud",
            "address": "15, Paud Road, Kothrud",
            "city": "Pune",
            "pincode": "411038",
            "status": "ACTIVE",
            "version": "\"br1.Ju7mC3sLw9TnYb4RzV2cXe1PdUa5MfIgK8oQtN6yHrE\"",
            "assignedUserCount": 1
          }
        ]
      },
      {
        "regionId": "7ed1b478-f3d8-466f-9216-3e10eaa42002",
        "regionCode": "REG-02",
        "regionName": "Mumbai Region",
        "status": "ACTIVE",
        "version": "\"rg1.Tp8vH2sLw5NnYb1RzK3cXe7QdUa9MfIgA4oVtJ6yCrE\"",
        "assignedUserCount": 0,
        "branchCounts": { "active": 0, "inactive": 1 },
        "branches": []
      }
    ],
    "nextCursor": null,
    "capReached": false
  }
}
```

With `?status=INACTIVE` the same bank returns `"counts"` unchanged, `"returned": { "regions": 1, "branches": 1 }` and only REG-02 (own status ACTIVE, returned as the container) with branch BR-003:

```json
{
  "regionCode": "REG-02",
  "regionName": "Mumbai Region",
  "status": "ACTIVE",
  "assignedUserCount": 0,
  "branchCounts": { "active": 0, "inactive": 1 },
  "branches": [
    {
      "branchCode": "BR-003",
      "branchName": "Andheri",
      "address": "88, Andheri Kurla Road",
      "city": "Mumbai",
      "pincode": "400059",
      "status": "INACTIVE",
      "assignedUserCount": 0
    }
  ]
}
```

(ids and version fields omitted from this excerpt only.) A bank with no regions returns 200 with `regions: []` and zero counts.

## 9\. Concurrency, transaction and replay

Read endpoint: no business writes, no session renewal, no events, no replay receipt, no application lock. The regions and branches are read in one explicit READ COMMITTED tenant-schema unit of work; the assigned-user counts are read afterwards from the shared schema (no distributed transaction, ADR-0070), so a count may lag an in-flight role change by that moment; this is acceptable because the count is a warning and deactivation re-checks under the lock tenants:org-structure:<tenantId>. No NOLOCK or dirty reads.

**Paginated, ETag-free read.** Each page aggregates many independent resources, each with its own ETag (rg1., br1.); there is no meaningful single version of the list or of a page, and no list-level If-None-Match or 304 is offered. Pages are keyset-paginated by region (BA17): the cursor encodes the position after the last region of the previous page and is bound to the bank, the status filter and the search text; it is a position, not a snapshot, and each page is read in its own unit of work. A caller that wants to change an item takes that item's version from the page it read (or from the update responses) and sends it as If-Match; a stale item is 412/4202. A later GET returns the latest representation.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4001 | 404 | Tenant {tenantId} could not be found (Super Admin only) |
| 4002 | 403 | Access to this organisation is currently disabled. |
| 4200 | 503 | Bank workspace is not ready |
| 4204 | 429 | Bank administration rate limit exceeded |
| 4205 | 503 | Bank administration temporarily unavailable |

4200, 4204 and 4205 are approved design allocations (3.5.4.0.1), not a claim of repository registration; verify collisions before implementation. A business permission denial remains 403; temporary dependencies remain 503. Resource existence is not disclosed before entry authority. Document every returned code as a Swagger appCode enum and one example per status and code.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{
  "httpStatus": 500,
  "httpError": "Internal Server Error",
  "appCode": "0000",
  "message": "Unexpected system failure",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 400 / 0001

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 401 / 1020

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1020",
  "message": "Authenticated session is invalid or expired",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 1043

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1043",
  "message": "Password change required",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 1073

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1073",
  "message": "Authentication validation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 2008

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "2008",
  "message": "Operation not permitted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 2020

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "2020",
  "message": "Authorization operation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 404 / 4001

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "4001",
  "message": "Tenant 7ed1b478-f3d8-466f-9216-3e10eaa49999 could not be found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 4002

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "4002",
  "message": "Access to this organisation is currently disabled.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 4200

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "4200",
  "message": "Bank workspace is not ready",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 429 / 4204

Carries `Retry-After: 30`.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "4204",
  "message": "Bank administration rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 4205

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "4205",
  "message": "Bank administration temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Module SQL counters (BA7): reads 120 per IP and 60 per user per 60 seconds, per-route bucket. Limiter failure is 503/4205, never an allow; 429/4204 carries Retry-After. No body accepted. Query deadline 10 seconds (BA8).

**Pagination and bound (BA17).** limit defaults to 50 and is at most 200 regions per page. A total cap of 2,000 rows (region and branch rows) is scanned and returned across the pages of one listing, the same figure as the regions and branches import bound (BA8); when the cap stops the chain the response carries nextCursor null and capReached true. A page is built within the query deadline; a page whose rows cannot be read within it, or any other failure to read, is 503/4205, never a partial or silently truncated page. A page is at most about 600 KiB uncompressed.

## 13\. Audit, notification and PII

Reads emit no audit event and no notification. Region names, branch names and branch addresses are business data, not personal data. assignedUserCount is a count only; no user id, name or email is returned, so the list leaks no user data. Logs record route, tenant id, the status filter value, result counts and trace id only; never q or the response body.

## 14\. Frontend behaviour

**Management screen:** call with status=ALL and show inactive items greyed; pickers (user invitation, role assignment) call with the default ACTIVE and never offer an inactive item. Search is a debounced server call with q; show the empty state for no match. **Paging:** request the first page without cursor; while `nextCursor` is not null, load further pages by sending it back unchanged as cursor with the same status and q (for example on scroll or a Load more control); stop when it is null. Restart from the first page, discarding the old cursor, whenever status or q changes (a cursor sent with a different status or q is 400/0001). Pass `limit` only to change the page size (default 50, maximum 200). Pages are keyset reads, not a snapshot, so de-duplicate by regionId and re-read after any write. When `capReached` is true the 2,000-row cap stopped the list before the end; tell the user the list is incomplete and ask them to narrow it with q (compare the loaded totals with `counts` if needed). Before deactivating, warn when assignedUserCount is above zero (the server still refuses with 4208). Keep each item's version for update calls; after any write re-read. A region with an empty branches array under ACTIVE is a normal state, not an error. Compare `counts.branches.active` with the declared branch count of Bank Information to show the mismatch notice. 503/4200: workspace being prepared, retry later; 503/4205: retry, never treat as an empty list.

## 15\. Acceptance tests

- HR Head, Tech Admin, Board Director and Super Admin read; Auditor, Regional Manager, Branch Manager and Sales are 403/2008; cross-tenant 403/2008; unknown id as Super Admin 404/4001; PROSPECT and INACTIVE 403/4002; schema not READY 503/4200.

- Default ACTIVE, INACTIVE (container region with its inactive branches) and ALL; invalid status value, lower-case value, repeated or unknown parameter, blank and 101-character q, invalid limit (0, 201, non-numeric, repeated), malformed or tampered cursor, a cursor reused with a different status or q, and a body are 400/0001. Default limit 50; limit 200 accepted; the last page has nextCursor null; paging through all pages returns every item once in region\_code order.

- q literal contains on each of the four columns, case-insensitive under the deployed collation, with % \_ \[ treated literally; matching region returns all its branches, matching branch returns only itself under its region.

- Deterministic order; counts unfiltered; assignedUserCount for a region includes both REGION and BRANCH-scoped users once each; no user data in the response.

- Cross-tenant isolation with two schemas both holding REG-01 and BR-001; a cursor from tenant A used on tenant B is 400/0001; paging stops at the 2,000-row cap (nextCursor null, capReached true) without error or duplication, and capReached is false on every other page including the natural last page; a 200-region page within the query deadline; empty bank returns 200 with empty array, nextCursor null and capReached false; rate limits and limiter failure 503/4205; Authorization unavailable 503/2020.

## 16\. Release dependencies and references

Depends on tenant migration 0001 with the regions and branches tables (3.6.4.7.2), the registry and provisioner (3.6.4.7.1), the tenant hierarchy port over the shared scope rows (BA12), and the BANK\_ORG\_STRUCTURE.\* permission seed extension (3.7.x). Local validation, GitHub CI, deployed migrations and provider evidence are distinct. Decisions: 3.5.4.0.1 [[3.5.4.0.1. Bank Administration Contract Decisions]]. Data: 3.6.4.7 Tenant Schema Data Model, 3.6.4.7.4 Bank Regions, 3.6.4.7.5 Bank Branches. Related: 3.5.4.15 to 3.5.4.20 (create, update and import), 3.5.4.10 Get Bank Details.

## Open items

- O1. Default status is ACTIVE (decided on this page, not in 3.5.4.0.1): ALL would put inactive items into pickers. Confirm.

- O2. Settled (PO, 2026-11-24, BA17): List Regions and Branches is paginated (limit default 50, maximum 200, opaque cursor) with the region as the page unit (branches nested), a total cap of 2,000 rows counting region and branch rows across pages, nextCursor null on the last page and at the cap, and a cursor bound to the bank, status and search text. Settled (PO, 2026-11-24): the response signals the cap with a boolean `capReached` (true when the cap stopped the page chain, false otherwise).

- O3. Region assignedUserCount includes users scoped to the region's branches (matching the deactivation rule of 3.6.4.7.4); confirm the definition, and whether Tech Admin and Board Director should see the counts at all.

- O4. Branch field is named pincode (as in 3.6.4.7.5) while Bank Information uses pinCode (as in tenants); confirm one spelling before the create and update pages are published.

- O5. The list is not scoped by the caller's own region or branch; only the BA3 roles (all TENANT-scoped or Super Admin) can read, so no per-region visibility rule is needed today.

# Amendment 2026-11-30 (implemented locally; PO rulings)

This section supersedes the status banner at the top of this page: List Regions and Branches is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server); it is not deployed.

1. **Cursor.** The opaque cursor is bound to the bank, status filter and search text and expires after one hour, but it is not HMAC-signed (a documented deviation; it carries no authority and is revalidated on use).

2. **No deletion.** Regions and branches are deactivated and reactivated, never deleted, so the UI needs the status filter (ACTIVE default, INACTIVE, ALL) for a Show inactive toggle and a Reactivate action (PO 2026-11-30).

3. **Counts and tier.** The bank-wide counts of ACTIVE branches are what Bank Details shows as No. of Branches (read-only); the number of ACTIVE branches may not exceed the maximum of the bank's tier (error 4215 on the write routes).

# Amendment 2026-11-30 (lastUpdatedAt, implemented locally)

The response data gains `lastUpdatedAt` (ISO instant, or null for a bank with no region or branch): the latest updated\_at of any region or branch of the whole bank, unfiltered, for the screen's "Last Updated" stamp. Additive; no other field changes.
