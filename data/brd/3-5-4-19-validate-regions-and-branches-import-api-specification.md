---
pageId: "154304513"
title: "3.5.4.19. Validate Regions and Branches Import API Specification"
spaceKey: "MIDAS"
version: 12
lastModified: "2026-11-30T17:45:51.188Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154304513/3.5.4.19.+Validate+Regions+and+Branches+Import+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.19. Validate Regions and Branches Import API Specification

**Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation. Governing decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA14 and BA15 are the rules of this import). Data models: 3.6.4.7.4 Bank Regions [[3.6.4.7.4. Bank Regions]], 3.6.4.7.5 Bank Branches [[3.6.4.7.5. Bank Branches]].

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.19 Validate Regions and Branches Import |
| Method / path | POST /api/v1/tenants/{tenantId}/regions-branches/import/validate |
| Exposure | PUBLIC HTTP; design only, not implemented |
| Owner | Tenant Management (3.5.4); reads the tenant schema and the shared role-assignment scope tables |
| Consumer | Bank workspace, HR Admin, Import Regions and Branches (CSV) dialog |
| Purpose | Stateless dry run of the CSV import. Parses nothing and writes nothing: it checks the rows, computes the diff against the bank's current regions and branches, lists the users an inactivation would orphan, and returns a validationDigest that 3.5.4.20 Apply must echo. It always answers 200 with a result; problems are data, not HTTP errors. |

## 2\. Authentication, permission and scope

Bearer access token, current valid unrestricted Identity session. Permission `BANK_ORG_STRUCTURE.MANAGE` (BA3; the import is a MANAGE operation) at the TENANT scope of the bank; BANK\_HR\_HEAD and Super Admin. Current Authorization is authoritative (unavailable 503/2020). Fresh MFA is not required for validate (BA4 requires it for apply).

- BA1: tenantId must equal the caller's own bank, else 403/2008; Super Admin with an unknown bank 404/4001. BA2: bank ACTIVE (403/4002) and tenant schema READY (503/4200).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Existing shared validation or generation |
| Content-Type | application/json (the file itself is never uploaded) |
| If-Match | Not used; the result is bound to current state through validationDigest |
| Idempotency-Key | Not used; the call is read-only and stateless (BA14) |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} is a strict UUID. No query parameters. Unknown or repeated body fields are 400/0001.

**The CSV file.** UTF-8 (a leading byte-order mark is tolerated), comma-separated, RFC 4180 quoting, first line the exact header below, one data row per branch, at most 2,000 data rows (BA8). **Parsing the file happens in the client**: the server never receives the CSV text, so there is no file upload and no server-side CSV parser. The client rejects a missing or reordered header before calling this API, trims nothing, and sends every cell as a string (an empty cell is an empty string).

```text
region_code,region_name,branch_code,branch_name,address,city,pincode
REG-01,Pune Region,BR-001,Shivajinagar,"Plot 12, FC Road, Shivajinagar",Pune,411005
```

```typescript
type ImportRow = {
  region_code: string;  // same rules as 3.5.4.15 regionCode (normalised: trim, uppercase)
  region_name: string;  // 1-150
  branch_code: string;  // ^[A-Z0-9_-]{1,30}$ after normalisation
  branch_name: string;  // 1-150
  address: string;      // 1-500
  city: string;         // 1-100
  pincode: string;      // ^[1-9][0-9]{5}$
};
type RequestDto = {
  rows: ImportRow[]; // 1-2000 rows, in file order; every value a string of at most 1000 characters
};
```

The row number reported in results is the CSV file line number: the first data row is row 2 (the header is line 1), so the n-th element of rows is row n+1.

## 5\. Request JSON and HTTP example

```http
POST /api/v1/tenants/5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b/regions-branches/import/validate
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
Content-Type: application/json
```

```json
{
  "rows": [
    { "region_code": "REG-01", "region_name": "Pune Region", "branch_code": "BR-001", "branch_name": "Shivajinagar", "address": "Plot 12, FC Road, Shivajinagar", "city": "Pune", "pincode": "411005" },
    { "region_code": "REG-01", "region_name": "Pune Region", "branch_code": "BR-002", "branch_name": "Kothrud", "address": "17, Karve Road, Kothrud", "city": "Pune", "pincode": "411038" },
    { "region_code": "REG-02", "region_name": "Mumbai Region", "branch_code": "BR-003", "branch_name": "Andheri", "address": "21, Link Road, Andheri West", "city": "Mumbai", "pincode": "400053" }
  ]
}
```

Vishwas Bank (TEN-1001, schema tn\_1001). Current state assumed by the success example: REG-01 Pune Region with BR-001 (address 402, Shivajinagar Main Road) and REG-03 Nashik Region with BR-004 Nashik Road, all ACTIVE; the declared No. of Branches is 12.

## 6\. Business rules and processing

1. Edge checks (body at most 1 MiB, JSON syntax, shape: rows is an array of 1 to 2,000 objects with exactly the seven string keys, no unknown keys, values at most 1000 characters), authentication, rate limit, entry authority, tenant gate, schema READY. Structural failures are 400/0001 (413/0003 over the body bound); everything below is reported in the result.

2. **Row checks** (each problem is reported with row and field, never the submitted value): REQUIRED (blank region\_code or region\_name); INVALID\_FORMAT (code, pincode); TOO\_LONG; CONTROL\_CHARACTER; PARTIAL\_BRANCH (some but not all of the five branch columns filled; a row whose five branch columns are all blank is a region-only row and is allowed, see rule 3); DUPLICATE\_BRANCH\_CODE and DUPLICATE\_BRANCH\_NAME (second and later occurrences in the file); REGION\_NAME\_CONFLICT (one region\_code with two different names in the file); REGION\_NAME\_IN\_USE and BRANCH\_NAME\_IN\_USE (a name that belongs to a different code in the file or in the bank's current data; names are compared case-insensitively under the database collation).

3. **Diff** (only when no row error exists), by region\_code and branch\_code after normalisation, against the tenant schema read in a READ COMMITTED unit of work: a code not present is *created*; a code present with a different name (region), name, address, city, pincode or owning region (branch), or currently INACTIVE (it is reactivated because it appears in the file), is *updated*; a code present and identical is *unchanged*; an ACTIVE region or branch missing from the file is *inactivated*; an INACTIVE one missing from the file is *unchanged*. Nothing is ever deleted and a code is never changed (BA15). A region is created, updated or kept ACTIVE only if it appears in the file; branches are placed in the region named on their row (a different region\_code for an existing branch\_code is a move). Region-only rows (PO ruling, 2026-11-24): a row whose five branch columns are all blank creates or keeps that region and does not touch that region's existing branches; branches missing from the file are still inactivated by the diff rule above.

4. **Blocking users**: for every inactivation, the tenant hierarchy port lists the users holding an ACTIVE role assignment scoped to that region (REGION scope), to a branch of that region, or to the inactivated branch (BRANCH scope), from shared user\_role\_assignment\_scopes (scope\_type, region\_id or branch\_id, status ACTIVE, owning assignment ACTIVE). Each blocking user is returned once with display name and assigned role (plus the scope type and code) and no user id; at most 50 are listed and blockingUserTotal gives the full number of distinct users (the same display name and role, no user ids, at most 50 plus a total, as the 4208 response of 3.5.4.16 and 3.5.4.18). A branch whose region stays ACTIVE and is only moved never blocks.

5. **Blocking errors (4214, BA10, BA15)**: a safety net kept on both Validate and Apply for an import that would leave an INACTIVE region holding at least one ACTIVE branch. The result then carries a blocking error with code 4214 and the exact message Region still has active branches, naming the region\_code. Its only trigger is a concurrent change between Validate and Apply, seen when Apply re-validates under the lock (Apply is the safety net). A region-only row or a region omitted from the file cannot trigger it: the diff rule inactivates every ACTIVE branch missing from the file, and a region named in the file is kept ACTIVE. Like blocking users it is data in the 200 result, not an HTTP failure of validate; it makes canApply false and Apply rejects the same condition with HTTP 409/4214.

6. **validationDigest**: `vd1.` followed by the unpadded base64url SHA-256 over the tenantId, the canonical normalised rows sorted by region\_code and branch\_code, and the current version tokens of every region and branch of the bank. It carries no personal data. It is returned whenever the file has no row error (including when blockers exist) and is null otherwise. It expires with any change to the bank's regions or branches, so Apply fails with 4209 if anything changed after validation.

## 7\. Response DTO and field semantics

```typescript
type RowError = {
  row: number;      // CSV line number, first data row is 2
  field: 'region_code' | 'region_name' | 'branch_code' | 'branch_name' | 'address' | 'city' | 'pincode';
  reason: 'REQUIRED' | 'INVALID_FORMAT' | 'TOO_LONG' | 'CONTROL_CHARACTER' | 'PARTIAL_BRANCH'
        | 'DUPLICATE_BRANCH_CODE' | 'DUPLICATE_BRANCH_NAME' | 'REGION_NAME_CONFLICT'
        | 'REGION_NAME_IN_USE' | 'BRANCH_NAME_IN_USE';
  message: string;  // fixed safe text, never echoes the cell value
};
type Counts = { create: number; update: number; inactivate: number; unchanged: number; };
type BlockingUser = {
  displayName: string;  // confidential; not logged, not audited; no user id is returned
  role: string;         // assigned role (display name), for example Branch Manager
  scopeType: 'REGION' | 'BRANCH';
  scopeCode: string;    // region_code or branch_code that would be inactivated
};
type BlockingError = {
  code: '4214';        // Region still has active branches (BA10, BA15)
  message: string;      // exact text: Region still has active branches
  scopeType: 'REGION';
  scopeCode: string;    // region_code of the region that would be inactivated
};
type DataDto = {
  valid: boolean;              // no row error
  canApply: boolean;           // valid, no blocking user and no blocking error
  rowCount: number;            // rows received
  errors: RowError[];          // at most 200, ordered by row then field
  errorTotal: number;          // total errors found
  counts: { regions: Counts; branches: Counts } | null;   // null when errors exist
  blockingUsers: BlockingUser[] | null;  // at most 50; null when errors exist
  blockingUserTotal: number | null;      // distinct users
  blockingErrors: BlockingError[] | null; // 4214 entries; null when errors exist
  notices: { branchesMoved: number; declaredBranchCount: number; activeBranchCountAfter: number } | null;
  validationDigest: string | null;       // vd1.<43 chars>; null when errors exist
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
```

notices is informational: declaredBranchCount (tenants.branch\_count) and the number of ACTIVE branches the import would leave are never synchronised (R2, BA16).

## 8\. Success JSON

The file of section 5: REG-02 and BR-002, BR-003 are created; BR-001 is updated (new address); REG-01 is unchanged; REG-03 and BR-004 are inactivated and no user is assigned to them.

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "valid": true,
    "canApply": true,
    "rowCount": 3,
    "errors": [],
    "errorTotal": 0,
    "counts": {
      "regions": { "create": 1, "update": 0, "inactivate": 1, "unchanged": 1 },
      "branches": { "create": 2, "update": 1, "inactivate": 1, "unchanged": 0 }
    },
    "blockingUsers": [],
    "blockingUserTotal": 0,
    "blockingErrors": [],
    "notices": { "branchesMoved": 0, "declaredBranchCount": 12, "activeBranchCountAfter": 3 },
    "validationDigest": "vd1.Zp4Wk8Qn2Rb6Ty0Uc3Xe7Hf1Jg5Lm9Nd2Sa6Vi0Ow4K"
  }
}
```

Same call with a bad row (row 5 is a fourth row with pincode 01234; HTTP status is still 200):

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "valid": false,
    "canApply": false,
    "rowCount": 4,
    "errors": [
      { "row": 5, "field": "pincode", "reason": "INVALID_FORMAT", "message": "Pincode must be six digits and cannot start with 0" }
    ],
    "errorTotal": 1,
    "counts": null,
    "blockingUsers": null,
    "blockingUserTotal": null,
    "blockingErrors": null,
    "notices": null,
    "validationDigest": null
  }
}
```

Clean file that omits REG-03 and BR-004 while a Branch Manager is assigned to BR-004 (digest present, canApply false):

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "valid": true,
    "canApply": false,
    "rowCount": 3,
    "errors": [],
    "errorTotal": 0,
    "counts": {
      "regions": { "create": 1, "update": 0, "inactivate": 1, "unchanged": 1 },
      "branches": { "create": 2, "update": 1, "inactivate": 1, "unchanged": 0 }
    },
    "blockingUsers": [
      { "displayName": "Anita Deshmukh", "role": "Branch Manager", "scopeType": "BRANCH", "scopeCode": "BR-004" }
    ],
    "blockingUserTotal": 1,
    "blockingErrors": [],
    "notices": { "branchesMoved": 0, "declaredBranchCount": 12, "activeBranchCountAfter": 3 },
    "validationDigest": "vd1.Bq8Lz3Mw5Nc1Rv7Ts9Ux2Ya4Df6Hg0Jk3Pe5Qi8Oo1S"
  }
}
```

**Worked example, 4214 (BA10, BA15).** Its single trigger is a concurrent change between Validate and Apply. Current state in the database: region REG-03 (Nashik Region) and its branch BR-004 are both ACTIVE. The HR Admin validates a clean file that omits REG-03 and BR-004 together, with no user assigned: canApply is true, as in the first success example above. After that validation, a concurrent change means that, under the lock, the outcome of the import would be REG-03 INACTIVE while BR-004 is still ACTIVE. Apply re-validates under the lock, finds an INACTIVE region holding an ACTIVE branch and refuses with 4214 naming REG-03 (see 3.5.4.20). The blocking error has the following shape wherever the check reports it in a Validate result (the HTTP status is 200, valid is true, the digest is present and canApply is false). Only the changed fields are shown:

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "valid": true,
    "canApply": false,
    "blockingUsers": [],
    "blockingUserTotal": 0,
    "blockingErrors": [
      { "code": "4214", "message": "Region still has active branches", "scopeType": "REGION", "scopeCode": "REG-03" }
    ]
  }
}
```

The same condition makes 3.5.4.20 Apply answer HTTP 409/4214 (Region still has active branches) and write nothing, because Apply re-validates under the lock. The HR Admin validates again and works from the new result, which reflects the current state. When REG-03 and all its branches are omitted together (and no user is assigned to them), no 4214 is raised, as in the first success example above.

## 9\. Concurrency, transaction and replay

Read-only: one READ COMMITTED tenant-schema read and one shared-schema read (the hierarchy port), no write, no application lock, no replay receipt and no Idempotency-Key (BA14, BA9 applies only to changes). Concurrent region, branch or assignment changes can make the result stale; the digest binds the result to the observed state, and Apply re-validates under tenants:org-structure:<tenantId>. Repeated identical calls return identical results while state is unchanged. A previously read ALLOW is advisory; authorise() runs on every call.

## 10\. Error contract

| appCode | HTTP | Exact message | When |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Unclassified failure |
| 0001 | 400 | Validation failed | Bad UUID, JSON or shape: rows missing, empty, over 2,000, unknown key, non-string value, value over 1000 characters |
| 0003 | 413 | Request payload too large | Body over 1 MiB |
| 1020 | 401 | Authenticated session is invalid or expired | Global guard |
| 1043 | 403 | Password change required | Restricted session |
| 1073 | 503 | Authentication validation temporarily unavailable | Identity dependency |
| 2008 | 403 | Operation not permitted | Missing permission or another bank's tenantId |
| 2020 | 503 | Authorization operation temporarily unavailable | Authorization dependency |
| 4001 | 404 | Tenant <tenantId> could not be found | Super Admin, unknown bank |
| 4002 | 403 | Access to this organisation is currently disabled. | Bank not ACTIVE |
| 4200 | 503 | Bank workspace is not ready | Schema not READY |
| 4204 | 429 | Bank administration rate limit exceeded | 10 per user per 60 seconds exhausted |
| 4205 | 503 | Bank administration temporarily unavailable | Limiter or hierarchy-port failure; never an allow |
| 4214 | 200 (in result) | Region still has active branches | Reported in data.blockingErrors, not an HTTP error of validate: safety net for an import that would leave an INACTIVE region holding an ACTIVE branch (BA10, BA15). Single trigger: a concurrent change between Validate and Apply, seen when Apply re-validates under the lock. Apply answers it as HTTP 409/4214. |

Row problems, blocking users and the 4214 blocking error are never an HTTP error (always 200). 4214 is returned only inside data.blockingErrors of the result; Apply answers it as HTTP 409/4214. 4201 to 4203 and 4206 to 4213 are not returned. Every returned code is a Swagger appCode enum with one example per status and code.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 413 / 0003

```json
{"httpStatus":413,"httpError":"Payload Too Large","appCode":"0003","message":"Request payload too large","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 401 / 1020

```json
{"httpStatus":401,"httpError":"Unauthorized","appCode":"1020","message":"Authenticated session is invalid or expired","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 403 / 1043

```json
{"httpStatus":403,"httpError":"Forbidden","appCode":"1043","message":"Password change required","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 1073

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"1073","message":"Authentication validation temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 403 / 2008

```json
{"httpStatus":403,"httpError":"Forbidden","appCode":"2008","message":"Operation not permitted","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 2020

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"2020","message":"Authorization operation temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 404 / 4001

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"4001","message":"Tenant 5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b could not be found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 403 / 4002

```json
{"httpStatus":403,"httpError":"Forbidden","appCode":"4002","message":"Access to this organisation is currently disabled.","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 4200

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"4200","message":"Bank workspace is not ready","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 429 / 4204

```json
{"httpStatus":429,"httpError":"Too Many Requests","appCode":"4204","message":"Bank administration rate limit exceeded","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 4205

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"4205","message":"Bank administration temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### 4214 Region still has active branches (blocking error inside a 200 result)

```json
{"code":"4214","message":"Region still has active branches","scopeType":"REGION","scopeCode":"REG-03"}
```

## 12\. Rate limits and payload bounds

Import validate and apply routes: 10 per user per 60 seconds (BA7), in the route's own bucket; the per-IP mutation bucket of 60 per 60 seconds also applies (PO ruling, 2026-11-24). 429/4204 carries Retry-After; limiter failure is 503/4205, never an allow. Body at most 1 MiB and 2,000 rows (BA8); query deadline 10 seconds, so the diff and the blocking-user lookup are bounded set-based reads, not per-row queries.

## 13\. Audit, notification and PII

No business audit event: validate changes nothing. Normal security telemetry and rate counters apply. Rows (business data) and the blocking users' display names (confidential) are never logged, traced or audited; the response carries user display names only to the authorised caller and never a user id, email or phone. Errors never echo a submitted cell. No notification.

## 14\. Frontend behaviour

The client parses the CSV (UTF-8, header check, 2,000 row and 1 MiB limits) and shows its own parse errors; it calls validate with the rows, renders the per-row errors by row and field, the six counts per entity (create, update, inactivate, unchanged) and the notices, and lists the blocking users (with the total if more than 50) so the HR Admin can reassign them via the assignment APIs and validate again. A blocking error 4214 (a concurrent change since the file was validated) is shown as the text Region still has active branches with the region code, and the HR Admin validates again. Enable Apply only when canApply is true and keep the validationDigest and the exact same rows for 3.5.4.20; any edit of the file means validate again. A reminder is displayed that the declared No. of Branches is not changed by the import.

## 15\. Acceptance tests

- Clean file: counts exactly as the example; unchanged-only file; moved branch (branchesMoved 1); reactivation counted as update; INACTIVE code missing from the file unchanged.

- 4214 is raised only for a concurrent change between Validate and Apply that would leave a region INACTIVE while an ACTIVE branch remains in it: Apply refuses with 409/4214 and writes nothing, and a Validate result then carries data.blockingErrors with 4214 Region still has active branches and the region code, canApply false, HTTP status still 200. A region inactivated together with all its branches (and no assigned users) raises no 4214. A region-only row (all five branch columns blank) and a region omitted from the file raise no 4214 (the diff rule inactivates the branches missing from the file). No 4214 and no digest-null change when row errors exist (blockingErrors null).

- Each row-error reason with row and field; error cap of 200 with errorTotal; no cell values in messages; counts, blockers and digest null when errors exist.

- Blocking users for a region with a REGION-scoped manager, a branch of the region, and a branch; 51 users: 50 listed and total 51; no user ids in the response.

- 0001 for empty rows, 2,001 rows, unknown key, numeric value, 1001-character value; 0003 over 1 MiB; always 200 for row problems.

- Determinism: identical input and state give an identical digest; a change to any region or branch changes it. Nothing is written (row counts and audit unchanged) on real SQL; cross-tenant isolation; permission and tenant gates; limiter failure.

## 16\. Release dependencies and references

- Needs 3.5.4.15 to 3.5.4.18, the tenant hierarchy port production adapter (today src/modules/authorization UnavailableTenantHierarchyAdapter answers UNAVAILABLE, so blockers cannot be produced), BANK\_ORG\_STRUCTURE seeds and the client-side CSV parser.

- Publication is not implementation evidence; local, CI, deployed and provider results are distinct.

- References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]]; the sibling write call is 3.5.4.20 Apply Regions and Branches Import.

## Open items

1. Resolved (PO, 2026-11-24): region-only rows are allowed. A row whose five branch columns are all blank creates or keeps that region and does not touch that region's existing branches; branches missing from the file are still inactivated by the diff rule. A partly filled branch is PARTIAL\_BRANCH.

2. Resolved (PO, 2026-11-24): the row-error reason codes, the caps (200 errors, 50 blocking users), the 1000-character cell limit and the vd1. digest format are accepted.

3. Resolved (PO, 2026-11-24): the per-IP mutation bucket (60 per 60 seconds) is kept in addition to 10 per user per 60 seconds.

4. Settled (PO, 2026-11-24): tenant routes answer 503/4205 for hierarchy-port, limiter, lock and tenant-schema failures (2020 is not used).

# Amendment 2026-11-30 (PO ruling: the import is append-only)

**This section supersedes every rule above that upserts, updates, moves, deactivates or reactivates, and the status banner at the top of this page.** Validate Import is not implemented yet; this page will be re-published in full when it is built.

1. **Append-only.** The file only adds regions and branches to the bank's existing structure. A row identical to an existing region or branch is skipped (counted as skipped); a new row is counted as to be created; a row that exists but differs (another name, address, city, pincode or region for the same code, or a name used by another unit) is a row error; a row naming an INACTIVE code is a row error ("exists but is inactive: reactivate it"). Any row error means the file cannot be applied.

2. **No blockers.** Because nothing is deactivated, the result has no blocking-users list and no 4208 or 4214 findings; the diff of inactivated and updated rows is removed.

3. **Region-only rows.** A row with all four branch columns blank creates just the region; partly blank is a row error. Columns: region\_id, region\_name, branch\_id, branch\_name, address, city, pincode (the client maps region\_id and branch\_id to regionCode and branchCode).

4. **Tier limit.** The bank's ACTIVE branches after the file may not exceed the maximum of its tier: the result carries a blocking finding naming the limit, the current count and the branches the file adds (apply answers 409/4215).

5. Still true: the 2,000-row cap, 1 MiB body, stateless and write-free validate, normalisation of codes (trimmed, upper-case) and the pincode rule (six digits, first 1-9). See 3.5.4.0.1, BA15 and section 7.

# Implemented locally 2026-11-30: the contract as built

Validate Import is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server); it is not deployed. Where this section differs from anything above, **this section wins** (it applies the PO ruling that the import is append-only). The PO is asked to confirm the choices marked (confirm).

1. **Route.** POST /api/v1/tenants/{tenantId}/regions-branches/import/validate, BANK\_ORG\_STRUCTURE.MANAGE, always 200 for row problems, Cache-Control no-store, BULK rate bucket (10 per user per 60 s, 60 per IP).

2. **Body (confirm).** {rows: \[...\]} with 1 to 2,000 rows, each exactly the seven string keys `regionCode, regionName, branchCode, branchName, address, city, pincode` (camelCase like Create Region and Create Branch; the client maps the CSV headers region\_id and branch\_id), each at most 1,000 characters, an empty cell an empty string. Any other shape is 400/0001. The server trims every cell and upper-cases the two codes.

3. **Row reasons.** REQUIRED, INVALID\_FORMAT, TOO\_LONG (checked before the format), CONTROL\_CHARACTER, PARTIAL\_BRANCH (on each blank branch cell), DUPLICATE\_BRANCH\_CODE, DUPLICATE\_BRANCH\_NAME (later occurrences), REGION\_NAME\_CONFLICT, REGION\_NAME\_IN\_USE, BRANCH\_NAME\_IN\_USE and, for the append-only rule, **EXISTS\_DIFFERENT** (the code exists with other details, or a branch code under another region) and **EXISTS\_INACTIVE** (reactivate it from the screen). Names compare case-insensitively. Each error carries row (CSV line, first data row 2), field, reason and a fixed message, never the cell.

4. **Result.** data = {valid, canApply, rowCount, errors (at most 200, by row then column), errorTotal, counts: {regions: {create, skipped}, branches: {create, skipped}} | null, tierLimit: {limit | null, current, adding, exceeded} | null, validationDigest | null}. counts, tierLimit and validationDigest are null when any row has an error. canApply = valid and not tierLimit.exceeded. There are no blocking users, no 4214 entries and no update or inactivate counts.

5. **Digest.** vd1. and 43 base64url characters: SHA-256 over the lower-cased bank id, the normalised rows sorted, and the id, status and version of every region and branch of the bank. Any change to the bank's structure after validation changes it.

6. Validate reads in one READ COMMITTED tenant unit of work (deadline 10 s), takes no lock and writes nothing, audits nothing.

**PO confirmation, 2026-11-30:** the choices marked (confirm) above are confirmed: camelCase row keys, the reasons EXISTS\_DIFFERENT and EXISTS\_INACTIVE, tierLimit in the result (canApply false when exceeded), as built.
