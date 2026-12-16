---
pageId: "153911314"
title: "3.5.4.11. Update Bank Details API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-01T03:30:26.388Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153911314/3.5.4.11.+Update+Bank+Details+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.11. Update Bank Details API Specification

> **Info**
>
> **Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation (done 2026-11-23, see 3.5.4.0.1). Every rule below follows 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.11 Update Bank Details |
| Method / path | PATCH /api/v1/tenants/{tenantId}/bank-details |
| Exposure | PUBLIC HTTP; not implemented |
| Owner | Tenant Management (shared platform schema write on the tenants row) |
| Consumer | Banking workspace, HR Admin module, Bank Information screen |
| Purpose | Partially updates the Bank Information of one bank. The HR Admin edits every onboarding field except bankType, tier and tenantCode (BA16). Changing branchCount recomputes the tier from the ACTIVE tier scheme exactly as Edit Client Details (3.5.11.33) does. Mirrors 3.5.11.33 for the bank's own side; the Sales-side Edit Client Details remains the only way to change bank type. |

## 2\. Authentication, permission and scope

Permission **BANK\_PROFILE.UPDATE**, checked at the TENANT scope of the requested bank (BA3). Granted to BANK\_HR\_HEAD and, at PLATFORM scope, Super Admin. No fresh MFA (BA4: a profile update is not in the fresh-MFA list).

Bearer access token, current valid unrestricted Identity session. A bank user's tenantId must equal the bank in their own TENANT-scoped assignments; any other tenantId is 403/2008 (BA1). A Super Admin names any bank; an unknown id is 404/4001. The bank must be ACTIVE (BA2): PROSPECT or INACTIVE is 403/4002. Only the shared schema is written, so a READY tenant schema is not required. Current Authorization is authoritative; unavailable is 503/2020. Authentication dependency failure is 503/1073. No caller-supplied actor or role proof.

Order of checks: path syntax (400/0001), session (401/1020, 403/1043, 503/1073), body size (413/0003), rate limit (429/4204), entry authority (403/2008, 404/4001), tenant gate (403/4002), If-Match header (428/4201, 400/0001), body validation (400/0001), then under the locks: stale version (412/4202), references (422/4012), registration number (409/4102), tier (422/4213).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation and generation |
| Content-Type | application/json; malformed JSON is 400/0001 |
| If-Match | Required strong quoted bp1 ETag from Get Bank Details (3.5.4.10). Missing is 428/4201; malformed, weak, wildcard or repeated is 400/0001; stale is 412/4202 (BA5) |
| Idempotency-Key | Not used (BA6 does not list this route); a retry after a lost response gets 412/4202 and the client re-reads |
| Response | Cache-Control: no-store; **ETag: "bp1.<digest>"** of the resource after commit (the current version on an exact no-op); Retry-After on 429 |

## 4\. Path, query and request DTO

tenantId is a strict UUID. No query parameter is accepted. Reject repeated, unknown or blank parameters and unknown body fields with 400/0001. The body is a flat, partial object: an omitted field is unchanged; an explicit null clears a field only where it is nullable (website, employeeCount, existingMisSolution and, per PO ruling D9, streetAddress, district, pinCode and coreBankingSolutionId); null on any other field is 400/0001. For streetAddress, district, pinCode and coreBankingSolutionId (optional, nullable in the Prisma schema; tenant creation stores null) a blank value after trimming is treated as null and clears the field; pinCode must still match ^\[1-9\]\[0-9\]{5}$ when present. At least one field is required; an empty object is 400/0001. bankType, bankTypeId, tier, tierRuleId, tenantCode, organisationStatus and every other name are unknown fields (400/0001).

```typescript
// Query parameters: none.
type RequestDto = {
  bankName?: string;                    // 1-200, trimmed
  registrationNumber?: string;          // 1-100, trimmed; NFC + uppercase for uniqueness; cannot be cleared
  headOfficeLocation?: string;          // 1-200, trimmed
  website?: string | null;              // absolute http/https URL, max 2048, no credentials
  streetAddress?: string | null;        // 1-500, trimmed; optional (D9): blank or null clears
  stateId?: string;                     // UUID of an ACTIVE state or union territory
  city?: string;                        // 1-100, trimmed
  district?: string | null;             // 1-100, trimmed; optional (D9): blank or null clears
  pinCode?: string | null;              // ^[1-9][0-9]{5}$ when present (syntax only); optional (D9): blank or null clears
  branchCount?: number;                 // integer 1..1000000; recomputes the tier
  employeeCount?: number | null;        // integer 0..100000000
  coreBankingSolutionId?: string | null; // UUID of an ACTIVE core banking solution; optional (D9): null or blank clears
  existingMisSolution?: string | null;  // max 500, trimmed
};
```

## 5\. Request JSON and HTTP example

```http
PATCH /api/v1/tenants/7ed1b478-f3d8-466f-9216-3e10eaa41001/bank-details
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "bp1.q3Zt8mY0pXr5LbV2nC9dKfH7sUe1WjA4oGxTiR6yNcM"
Content-Type: application/json
```

```json
{
  "branchCount": 18,
  "employeeCount": 260,
  "website": "https://www.vishwasbank.example"
}
```

## 6\. Business rules and processing

1. Resolve the bank and apply the tenant gate (BA1, BA2). Require If-Match (bp1).

2. Trim strings; trim and normalise the registration number (NFC, uppercase, internal punctuation and spaces kept). Phone and contact data do not exist on this route.

3. Take the application locks in the canonical order of 3.3.1.3 exactly as Edit Client Details does: tenants:metadata-catalogue Shared (reference eligibility and the tier scheme) and, when the registration number changes, tenants:registration:<sha256> Exclusive; no new lock is introduced. Re-read the tenants row under the locks.

4. Compare the supplied ETag with the current bp1; stale is 412/4202.

5. **Exact no-op.** If every supplied field equals the stored value after normalisation (an omitted field is unchanged), nothing is written: updated\_at, updated\_by, row\_version, audit and events are unchanged and 200 returns the current details with the current ETag and `changedFields: []`.

6. **References.** A changed stateId or coreBankingSolutionId must be an ACTIVE row of the right catalogue, else 422/4012; a reference left unchanged is kept even if since deactivated (as 3.5.11.33). Clearing coreBankingSolutionId (null or blank, D9) needs no eligibility check and never returns 4012 (PO, 2026-11-24: confirmed). The bank type is not an input.

7. **Registration number.** A changed number is re-validated for uniqueness among all bank identities, else 409/4102. It cannot be cleared.

8. **Tier (BA16).** When branchCount changes, find the rule containing the new count in the ACTIVE complete tier scheme; if there is no ACTIVE complete scheme or no rule matches, 422/4213 and nothing is written. When the resulting tier differs from the current tier, store the matching rule id on the tenants row; when the tier does not change, no tier rule id is recorded and the stored one is untouched (PO ruling 2026-11-24, O5). When branchCount does not change, the tier rule is untouched. The tier is never an input and is not written by any other field.

9. **Notice, not error.** Whether the new declared count differs from the number of ACTIVE branches uploaded is reported in the response `branches.countMismatch` (same block as Get Bank Details); the two counts are never synchronised (PO ruling R2) and a mismatch never blocks the update.

10. Write the changed columns, set updated\_by to the trusted caller and updated\_at to the server time, and publish BANK\_PROFILE\_UPDATED into the durable Audit handoff in the same SQL unit of work. Return the committed current details.

## 7\. Response DTO and field semantics

The data is the Get Bank Details DataDto (3.5.4.10 section 7: the Field wrapper with editable flags, branches, tierScheme) plus an `update` block.

```typescript
type DataDto = BankDetailsDto & {      // exactly the 3.5.4.10 DataDto
  update: {
    changedFields: string[];            // API field names, e.g. ["branchCount","employeeCount"]; [] on an exact no-op
    tierChanged: boolean;
    previousTier: { code: string; name: string } | null;  // set only when tierChanged
  };
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
```

## 8\. Success JSON

HTTP 200 with header `ETag: "bp1.Zr4uP7wKd1TqLb8NxC2eVj5HsYa0MgFiO3oRtA9yWnE"` (new version) and `Cache-Control: no-store`. Branch count moves 12 to 18: the tier moves from Tier 1 to Tier 2 and the mismatch notice remains (18 declared, 2 active).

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
      "branchCount": { "value": 18, "editable": true },
      "employeeCount": { "value": 260, "editable": true },
      "tier": { "value": { "code": "TIER_2", "name": "Tier 2" }, "editable": false },
      "coreBankingSolution": { "value": { "id": "7ed1b478-f3d8-466f-9216-3e10eaa31003", "code": "FINACLE", "name": "Infosys Finacle" }, "editable": true },
      "existingMisSolution": { "value": null, "editable": true }
    },
    "branches": {
      "declaredCount": 18,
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
    "updatedAt": "2026-11-23T10:05:31.000Z",
    "update": {
      "changedFields": ["branchCount", "employeeCount"],
      "tierChanged": true,
      "previousTier": { "code": "TIER_1", "name": "Tier 1" }
    }
  }
}
```

The website in the request equals the stored value, so it is not in changedFields. An exact no-op returns the same body shape with the unchanged values, the current ETag and `"update": { "changedFields": [], "tierChanged": false, "previousTier": null }`.

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED shared-schema SQL unit of work. Acquire the applicable resources in the global order of 3.3.1.3 (tenants:metadata-catalogue Shared, then tenants:registration:<sha256> Exclusive only when the registration number changes); choose the mode before acquisition, never upgrade mid-transaction. Acquire gates before the authoritative re-read and mutation; if discovery changes the lock set, roll back and use the existing bounded restart policy, whose exhaustion is 503/4205. Keep locks until commit or rollback. No NOLOCK, dirty reads, provider or network I/O. The durable Audit handoff shares the SQL transaction; no notification is sent.

The strong quoted opaque ETag bp1 (BA5) is SHA-256 over the canonical tenant id, tenants.row\_version and tier rule id, unpadded base64url. If-Match is required; a previously read ALLOW is advisory and the current authorize() is authoritative. The conditional UPDATE uses the row\_version the locked re-read observed, so two concurrent editors cannot both succeed.

No Idempotency-Key and no replay receipt: the operation is idempotent by its precondition and exact-no-op semantics (a repeated identical request after success fails 412/4202 because the version moved; the client re-reads with Get Bank Details). The response ETag is that of the resource after commit.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 0003 | 413 | Request payload too large |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4001 | 404 | Tenant {tenantId} could not be found (Super Admin only) |
| 4002 | 403 | Access to this organisation is currently disabled. |
| 4012 | 422 | Reference data is not eligible |
| 4102 | 409 | Bank registration number already exists |
| 4201 | 428 | Required bank administration request precondition is missing |
| 4202 | 412 | Bank administration state changed; refresh and retry |
| 4204 | 429 | Bank administration rate limit exceeded |
| 4205 | 503 | Bank administration temporarily unavailable |
| 4213 | 422 | Branch count would change the tier to a scheme that is not active |

4201-4205 and 4213 are approved design allocations (3.5.4.0.1); 4012 and 4102 are existing codes reused (see Open items O1). Verify collisions before implementation. A business permission denial remains 403; temporary dependencies remain 503. Resource existence is not disclosed before entry authority. Document every returned code as a Swagger appCode enum and one example per status and code.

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

### HTTP 413 / 0003

```json
{
  "httpStatus": 413,
  "httpError": "Payload Too Large",
  "appCode": "0003",
  "message": "Request payload too large",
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

### HTTP 422 / 4012

```json
{
  "httpStatus": 422,
  "httpError": "Unprocessable Entity",
  "appCode": "4012",
  "message": "Reference data is not eligible",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 4102

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4102",
  "message": "Bank registration number already exists",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 428 / 4201

```json
{
  "httpStatus": 428,
  "httpError": "Precondition Required",
  "appCode": "4201",
  "message": "Required bank administration request precondition is missing",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 412 / 4202

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "4202",
  "message": "Bank administration state changed; refresh and retry",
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

### HTTP 422 / 4213

For example a branchCount of 600 while the ACTIVE scheme has no matching rule, or no ACTIVE complete scheme exists.

```json
{
  "httpStatus": 422,
  "httpError": "Unprocessable Entity",
  "appCode": "4213",
  "message": "Branch count would change the tier to a scheme that is not active",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Module SQL counters (BA7): mutations 60 per IP and 20 per user per 60 seconds, a per-route bucket separate from Get Bank Details. Limiter failure is 503/4205, never an allow; 429/4204 carries Retry-After. JSON body 32 KiB (BA8), over that 413/0003. Query deadline 10 seconds. Strings are trimmed; lengths and ranges as in section 4.

## 13\. Audit, notification and PII

Audit event **BANK\_PROFILE\_UPDATED** (resource type TENANT), published into the durable Audit handoff in the same SQL transaction, once per real change, carrying only: tenant id, the changed field names, the old and new branch count and tier code when they changed, and the new version. No bank name, registration number, address, website or any free text value (3.5.4.0.1 section 4: ids, codes, field names, counts and versions only). A refused request (403, 409, 412, 422) emits no business event; an exact no-op emits nothing. No notification is created. The existing Sales-side BANK\_UPDATED event is not emitted by this route. Bank Information is business data, not personal data; logs never contain the request body.

## 14\. Frontend behaviour

Load Get Bank Details, send only the fields the user changed (or all changed-by-diff) with If-Match from the ETag header, replace local state and ETag from the response. Before saving a branch count that crosses a tier boundary, show the previewed tier (from tierScheme) and ask for confirmation; if the server answers 4213 show that the tier scheme cannot place the count and to contact support. Show the mismatch notice from `branches.countMismatch` after save. 412/4202: refresh and let the user re-apply, never blind retry. 409/4102: mark the registration number field. 422/4012: refresh and reselect state or core banking solution. Never show success before the 200.

## 15\. Acceptance tests

- HR Head and Super Admin succeed; Tech Admin, Board Director, Auditor and a Sales user are 403/2008; cross-tenant 403/2008 with no leak; unknown id as Super Admin 404/4001; PROSPECT and INACTIVE 403/4002.

- Locked fields (bankType, tier, tenantCode) and unknown fields are 400/0001; null on a non-nullable field and an empty body are 400/0001; each bound (lengths, pin code, URL, counts) tested at the edge.

- Missing If-Match 428/4201; malformed, weak, wildcard and repeated 400/0001; stale 412/4202; two concurrent edits on real SQL Server give one success and one 412.

- branchCount 12 to 18 recomputes TIER\_1 to TIER\_2; same-tier change updates only the count; no ACTIVE or incomplete scheme and no matching rule give 422/4213 with nothing written; countMismatch reported both ways and never blocking.

- Exact no-op leaves updated\_at, row\_version, audit and ETag unchanged; changed fields write exactly one BANK\_PROFILE\_UPDATED with no values; Audit failure rolls the update back; duplicate registration number 409/4102; inactive state or CBS 422/4012; unchanged deactivated reference kept.

- Rate limits and limiter failure 503/4205; Authorization unavailable 503/2020.

## 16\. Release dependencies and references

Depends on the BANK\_PROFILE.\* permission seed extension (3.7.x), the active tier scheme (3.5.4.9) and the lock order of 3.3.1.3. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. Decisions: 3.5.4.0.1 [[3.5.4.0.1. Bank Administration Contract Decisions]]. Data: 3.6.4.1 Tenants and Bank Identity. Related: 3.5.4.10 Get Bank Details, 3.5.11.33 Edit Client Details (the Sales-side counterpart), 3.5.4.9 Publish Bank Tier Scheme.

## Open items

- O1. Settled (PO, 2026-11-24, D1): HR Admin may edit the registration number, reusing 4012 (Reference data is not eligible) and 4102 (Bank registration number already exists) exactly as Edit Client Details (3.5.11.33) does; organisation type (bankType) and tier are not editable. 3.5.4.0.1 BA16 records this.

- O2. Settled by the approved contract 3.5.4.0.1 section 4 (BA1-BA17): audit events carry ids, codes, field names, counts and versions only, so BANK\_PROFILE\_UPDATED records field names, branch count and tier code transitions and not the old and new registration number that BANK\_UPDATED records.

- O3. Settled (PO, 2026-11-24): an empty body is 400/0001, not a no-op.

- O4. Settled (PO, 2026-11-24, D2): this route takes If-Match only and no Idempotency-Key (3.5.4.0.1 BA5 and BA6); a lost-response retry gets 412/4202 and the client re-reads.

- O5. Settled (PO, 2026-11-24): when the tier does not change, no tier rule id is recorded (the stored tier rule id is left untouched); a tier rule id is recorded only when the recomputed tier differs from the current tier.

# Amendment 2026-12-01 (implemented locally; PO rulings)

This section supersedes the banner at the top of this page: Update Bank Details is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server); it is not deployed. It wins where it differs from the sections above. It applies the PO ruling of 2026-11-30 (G7): No. of Branches is read-only and the tier is fixed at onboarding.

1. **branchCount is not an input.** The request no longer accepts `branchCount` (400/0001, like bankType, tier, tenantCode, organisationStatus). The tier is never recomputed: rules 8 and 9 (tier and mismatch notice), error **4213** (not used), and `update.tierChanged` and `update.previousTier` are removed. The tier changes only through Sales (3.5.11.33).

2. **Response.** The data is the Get Bank Details data (3.5.4.10 as amended: read-only ACTIVE branch count, informative tierScheme) plus `update: { changedFields }` (API field names; empty on an exact no-op).

3. **Order under the locks.** The metadata catalogue lock Shared (when anything changes) and the registration lock Exclusive (only when the number changes), then: stale bp1. 412/4202; changed state or core banking solution not ACTIVE 422/4012 (an unchanged reference is kept even if deactivated; clearing the core banking solution is never refused); a registration number held by another bank 409/4102 (any other bank row holds it, including a PROSPECT whose number Sales has not yet freed); the registration number cannot be cleared.

4. **Write and audit.** One conditional write of the bank row (the shared Edit Client write, with the bank type, branch count and tier rule unchanged) and the audit event **BANK\_PROFILE\_UPDATED** (field names, bank id and the new bp1. version only; the PIN is named postalCode) in the same SQL transaction. An exact no-op writes nothing and audits nothing; the Sales-side BANK\_UPDATED is not emitted. A bank that is ACTIVE but whose workspace is not READY can be edited (no 4200).
