---
pageId: "153550885"
title: "3.5.4.10. Get Bank Details API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-05T18:52:49.876Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153550885/3.5.4.10.+Get+Bank+Details+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.10. Get Bank Details API Specification

> **Info**
>
> **Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation (done 2026-11-23, see 3.5.4.0.1). Every rule below follows 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.10 Get Bank Details |
| Method / path | GET /api/v1/tenants/{tenantId}/bank-details |
| Exposure | PUBLIC HTTP; not implemented |
| Owner | Tenant Management (shared platform schema read; the branch counts come from the tenant schema when it is READY) |
| Consumer | Banking workspace, HR Admin module, Bank Information screen |
| Purpose | Returns the Bank Information of one bank (the tenants row, 3.6.4.1) with every field marked editable true or false for the caller, the derived tier, the active tier scheme (so the screen can preview a tier change), and the declared branch count next to the count of ACTIVE branches uploaded by the bank (3.6.4.7.5) with a mismatch flag. |

## 2\. Authentication, permission and scope

Permission **BANK\_PROFILE.READ**, checked at the TENANT scope of the requested bank (BA3). Granted to BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR and, at PLATFORM scope, Super Admin. No fresh MFA (BA4: reads never require it).

Bearer access token, current valid unrestricted Identity session. A bank user's tenantId must equal the bank in their own TENANT-scoped assignments; any other tenantId is 403/2008 and existence is never disclosed (BA1). A Super Admin names any bank; an unknown id is 404/4001. The bank must be ACTIVE (BA2): PROSPECT or INACTIVE is 403/4002. Bank Information lives in the shared schema and needs only ACTIVE, not a READY tenant schema. Current Authorization is authoritative; unavailable is 503/2020, never an empty or generic success. Identity authentication dependency failure is 503/1073.

Order of checks: path syntax (400/0001) then session (401/1020, 403/1043, 503/1073) then rate limit (429/4204) then entry authority (403/2008, or 404/4001 for a Super Admin) then tenant gate (403/4002) then processing.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation and generation |
| Content-Type | No request body; a body is rejected with 400/0001 |
| If-Match / If-None-Match | Not supplied for read; If-None-Match is ignored (no 304 handling) |
| Idempotency-Key | Not used |
| Response | Cache-Control: no-store; **ETag: "bp1.<digest>"** (strong, quoted, opaque, BA5); Retry-After on 429; shared CORS exposes ETag |

## 4\. Path, query and request DTO

tenantId is a strict UUID (BA1). No query parameter is accepted; any query parameter, repeated, unknown or blank, and any body is 400/0001.

```typescript
// Path: { tenantId: string }  // strict UUID
// Query parameters: none. No request body.
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/tenants/7ed1b478-f3d8-466f-9216-3e10eaa41001/bank-details
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

1. Resolve the bank per BA1, apply the tenant gate per BA2 (TENANT\_OPERATIONAL\_STATUS\_PORT.statusesOf).

2. Read the tenants row, its bank type, state, core banking solution and tier rule (3.6.4.1). Bank Information never depends on the tenant schema.

3. **Editable flags.** Every field is returned as `{ value, editable }`. `tenantCode`, `bankType` and `tier` are always `editable:false` (immutable code; bank type and tier are classification owned by the Sales and Super Admin flows, 3.5.11.33; the tier is derived from the branch count, BA16). Every other onboarding field (bankName, registrationNumber, headOfficeLocation, website, streetAddress, state, city, district, pinCode, branchCount, employeeCount, coreBankingSolution, existingMisSolution) is `editable:true` only when the caller currently holds BANK\_PROFILE.UPDATE for the bank, otherwise false. The flag is advisory; Update Bank Details (3.5.4.11) authorises again.

4. **Branch counts.** `branches.declaredCount` is tenants.branch\_count. When tenant\_schemas.status (3.6.4.7.1) is READY, `activeBranchCount` is the number of branches with status ACTIVE in the tenant schema, `countMismatch` is `declaredCount != activeBranchCount` and `workspaceReady` is true. Otherwise (no row, PROVISIONING or FAILED) `activeBranchCount` and `countMismatch` are null and `workspaceReady` is false; this is not an error. The two counts are never synchronised automatically (PO ruling R2); the flag is a notice only.

5. A registry status READY whose tenant-schema count read fails is 503/4205, never a silent null.

6. `tierScheme` is the ACTIVE complete tier scheme (3.5.4.9), returned so the HR Admin screen can preview the tier of a changed branch count without calling the Sales-only metadata API. No scheme or an incomplete scheme is 503/4205.

7. Compute the strong ETag bp1 from the canonical tenant id, tenants.row\_version and the tier rule id.

## 7\. Response DTO and field semantics

```typescript
type Field<T> = { value: T; editable: boolean };
type Ref = { id: string; code: string; name: string };
type DataDto = {
  tenantId: string;
  organisationStatus: 'ACTIVE';
  bank: {
    tenantCode: Field<string>;            // editable always false
    bankName: Field<string>;
    registrationNumber: Field<string>;
    bankType: Field<Ref>;                 // editable always false
    headOfficeLocation: Field<string>;
    website: Field<string | null>;
  };
  address: {
    streetAddress: Field<string | null>;  // optional (D9)
    state: Field<Ref & { kind: string }>;
    city: Field<string>;
    district: Field<string | null>;       // optional (D9)
    pinCode: Field<string | null>;        // optional (D9)
  };
  organisation: {
    branchCount: Field<number>;           // declared No. of Branches
    employeeCount: Field<number | null>;
    tier: Field<{ code: string; name: string }>; // editable always false; derived
    coreBankingSolution: Field<Ref | null>; // optional (D9)
    existingMisSolution: Field<string | null>;
  };
  branches: {
    declaredCount: number;
    activeBranchCount: number | null;     // null unless the tenant schema is READY
    countMismatch: boolean | null;        // null when activeBranchCount is null
    workspaceReady: boolean;
  };
  tierScheme: {
    version: number;
    ranges: Array<{ code: string; name: string; minBranches: number; maxBranches: number | null }>;
  };
  activatedAt: string;                    // ISO 8601 UTC
  updatedAt: string;                      // ISO 8601 UTC
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
// UUID strings, ISO 8601 UTC instants, integer counts. Null is explicit documented absence.
```

## 8\. Success JSON

HTTP 200 with header `ETag: "bp1.q3Zt8mY0pXr5LbV2nC9dKfH7sUe1WjA4oGxTiR6yNcM"` and `Cache-Control: no-store`.

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa41001",
    "organisationStatus": "ACTIVE",
    "bank": {
      "tenantCode": { "value": "TEN-1001", "editable": false },
      "bankName": { "value": "Vishwas Bank", "editable": true },
      "registrationNumber": { "value": "MSCS-1998-0412", "editable": true },
      "bankType": { "value": { "id": "7ed1b478-f3d8-466f-9216-3e10eaa31001", "code": "UCB", "name": "UCB" }, "editable": false },
      "headOfficeLocation": { "value": "Pune", "editable": true },
      "website": { "value": "https://www.vishwasbank.example", "editable": true }
    },
    "address": {
      "streetAddress": { "value": "12, Laxmi Road", "editable": true },
      "state": { "value": { "id": "7ed1b478-f3d8-466f-9216-3e10eaa31002", "code": "IN-MH", "name": "Maharashtra", "kind": "STATE" }, "editable": true },
      "city": { "value": "Pune", "editable": true },
      "district": { "value": "Pune", "editable": true },
      "pinCode": { "value": "411030", "editable": true }
    },
    "organisation": {
      "branchCount": { "value": 12, "editable": true },
      "employeeCount": { "value": 240, "editable": true },
      "tier": { "value": { "code": "TIER_1", "name": "Tier 1" }, "editable": false },
      "coreBankingSolution": { "value": { "id": "7ed1b478-f3d8-466f-9216-3e10eaa31003", "code": "FINACLE", "name": "Infosys Finacle" }, "editable": true },
      "existingMisSolution": { "value": null, "editable": true }
    },
    "branches": {
      "declaredCount": 12,
      "activeBranchCount": 2,
      "countMismatch": true,
      "workspaceReady": true
    },
    "tierScheme": {
      "version": 2,
      "ranges": [
        { "code": "TIER_1", "name": "Tier 1", "minBranches": 1, "maxBranches": 15 },
        { "code": "TIER_2", "name": "Tier 2", "minBranches": 16, "maxBranches": 50 },
        { "code": "TIER_3", "name": "Tier 3", "minBranches": 51, "maxBranches": 100 },
        { "code": "TIER_4", "name": "Tier 4", "minBranches": 101, "maxBranches": 250 },
        { "code": "TIER_5", "name": "Tier 5", "minBranches": 251, "maxBranches": 500 },
        { "code": "TIER_6", "name": "Tier 6", "minBranches": 501, "maxBranches": null }
      ]
    },
    "activatedAt": "2026-11-02T09:15:00.000Z",
    "updatedAt": "2026-11-20T11:42:10.000Z"
  }
}
```

Example for a bank whose tenant schema is not READY: `"branches": { "declaredCount": 12, "activeBranchCount": null, "countMismatch": null, "workspaceReady": false }`; everything else unchanged.

## 9\. Concurrency, transaction and replay

Read endpoint: no business writes, no session renewal, no events, no replay receipt. The shared-schema read uses one explicit READ COMMITTED unit of work and no application lock; the tenant-schema count is a separate read (no distributed transaction, ADR-0070), so the two counts may differ by an in-flight change, which is acceptable for a notice. No NOLOCK or dirty reads.

ETag bp1 is a strong quoted opaque version: SHA-256 over the canonical tenant id, tenants.row\_version and the tier rule id, canonical unpadded base64url (43 characters) after the prefix. It does not include the branch counts or the tier scheme list. A later GET always returns the latest representation and version. The client sends it as If-Match on Update Bank Details (3.5.4.11).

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
| 4204 | 429 | Bank administration rate limit exceeded |
| 4205 | 503 | Bank administration temporarily unavailable |

4204 and 4205 are approved design allocations (3.5.4.0.1), not a claim of repository registration; verify collisions before implementation. 4200 is not returned: Bank Information does not need the tenant schema. A business permission denial remains 403; temporary dependencies remain 503. Resource existence is not disclosed before entry authority. Document every returned code as a Swagger appCode enum and one example per status and code.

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

Module SQL counters (BA7): reads 120 per IP and 60 per user per 60 seconds, in a per-route bucket separate from every other route. Limiter failure is 503/4205, never an allow; 429/4204 carries Retry-After. No body is accepted (BA8 32 KiB body limit is moot). Query deadline 10 seconds. The response is a single bounded object (about 3 KiB).

## 13\. Audit, notification and PII

Reads emit no audit event and no notification. Bank Information is business data: bank name, registration number, address and website are not personal data and may be returned; no contact person data is returned by this API. Logs record the route, tenant id, status and trace id only; never the response body.

## 14\. Frontend behaviour

Show tenantCode, bank type and tier as read-only. Render fields with editable false as read-only (a Tech Admin or Board Director sees the screen without edit controls). Keep the ETag header value to send as If-Match on save. The street address, district, pin code and core banking solution may be null (optional); show them as empty, not as an error. When `countMismatch` is true show a non-blocking notice "Declared 12 branches; 2 active branches uploaded" linking to the Regions and Branches screen; when it is null (workspace not ready) show no notice. Use `tierScheme` to preview the tier of an edited branch count and warn before saving; the server decides. Treat 403/4002 as "organisation disabled" and 503 responses as retry later, not as empty data.

## 15\. Acceptance tests

- HR Head, Tech Admin, Board Director and Super Admin read; Auditor, Regional Manager, Branch Manager and a Sales user are 403/2008. Editable true only for callers with BANK\_PROFILE.UPDATE; locked fields always false.

- Cross-tenant: a bank user naming another bank is 403/2008 with no existence leak; a Super Admin with an unknown id is 404/4001; PROSPECT and INACTIVE banks are 403/4002.

- Tenant schema READY gives counts and mismatch true and false cases; PROVISIONING, FAILED and absent registry give nulls with 200; READY with a failing tenant read gives 503/4205.

- Strict UUID, unknown query parameter, body on GET (400/0001); ETag present, strong, quoted and changes after Update Bank Details; Authorization unavailable 503/2020 never an empty success; rate-limit 120 per IP and 60 per user, limiter failure 503/4205.

- Real SQL Server with two tenant schemas in one database; collation-neutral; cross-tenant isolation.

## 16\. Release dependencies and references

Depends on the permission seed extension for BANK\_PROFILE.\* (3.7.x, before implementation), the tenant\_schemas registry (3.6.4.7.1) and the Tenant Management ports. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. Decisions: 3.5.4.0.1 [[3.5.4.0.1. Bank Administration Contract Decisions]]. Data: 3.6.4.1 Tenants and Bank Identity, 3.6.4.7 Tenant Schema Data Model, 3.6.4.7.1 Tenant Schema Registry, 3.6.4.7.5 Bank Branches. Related: 3.5.4.11 Update Bank Details, 3.5.11.33 Edit Client Details, 3.5.4.9 Publish Bank Tier Scheme.

## Open items

- O1. Resolved (PO ruling D9): street\_address, district, pin\_code and core\_banking\_solution\_id are nullable in the Prisma schema and the baseline migration, and tenant creation stores null. The data model 3.6.4.1 is corrected to match; this response returns each of the four as null when unset (streetAddress, district, pinCode and coreBankingSolution are optional).

- O2. Returning the active tier scheme in this response is a design addition (so HR Admin can preview a tier without the Sales-only metadata API); confirm with the PO.

- O3. editable reflects the caller's current BANK\_PROFILE.UPDATE grant; confirm this over a fixed per-role table.

- O4. 4001 keeps the message the code already returns, which echoes the requested tenantId; shown only to a Super Admin.

# Amendment 2026-12-01 (implemented locally; PO rulings)

This section supersedes the banner at the top of this page: Get Bank Details is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server); it is not deployed. It wins where it differs from the sections above. It applies the PO ruling of 2026-11-30 (G7) that No. of Branches is read-only and the tier is fixed at onboarding.

1. **No. of Branches is the ACTIVE branch count.** `organisation.branchCount` is `{ value, editable: false }` and shows the number of ACTIVE branches uploaded, or null while the bank's workspace is not READY. The `branches` block is `{ activeBranchCount, workspaceReady }`: `declaredCount` and `countMismatch` are removed, and tenants.branch\_count (the onboarding figure) is not returned.

2. **tierScheme stays, for information only** (the screen can show the ranges); the tier itself is read-only and changes only through Sales (3.5.11.33). The scheme being missing or incomplete is 503/4205.

3. **editable** follows the caller's current BANK\_PROFILE.UPDATE grant (PLATFORM scope or the bank's TENANT scope) and is advisory; tenantCode, bankType, tier and branchCount are always false.

4. **Order.** The bank must be ACTIVE; a READY workspace is not needed (no 4200). A READY workspace whose branch count cannot be read is 503/4205.

5. The bp1. ETag is the digest of the bank id, tenants.row\_version and the tier rule id, as specified. Also returned: activatedAt (null for a bank never activated) and updatedAt.
