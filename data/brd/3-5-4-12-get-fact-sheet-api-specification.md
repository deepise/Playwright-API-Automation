---
pageId: "153845764"
title: "3.5.4.12. Get Fact Sheet API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-05T18:53:42.037Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153845764/3.5.4.12.+Get+Fact+Sheet+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.12. Get Fact Sheet API Specification

> **Info**
>
> **Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation (done 2026-11-23, see 3.5.4.0.1). Every rule below follows 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.12 Get Fact Sheet |
| Method / path | GET /api/v1/tenants/{tenantId}/fact-sheet |
| Exposure | PUBLIC HTTP; not implemented |
| Owner | Tenant Management (reads the tenant schema, 3.6.4.7.3 fact\_sheet) |
| Consumer | Banking workspace, HR Admin module, Fact Sheet screen |
| Purpose | Returns the bank's Fact Sheet: the twelve typed, nullable facts about the bank that its HR Admin enters (licence, registration, regulatory tier, scheduled status, area, year, chairman, CEO, auditor, audit classification, supervisory action, FSWM). Head office and CBS platform are not part of it; they stay in Bank Information (3.5.4.10). |

## 2\. Authentication, permission and scope

Permission **BANK\_FACT\_SHEET.READ**, checked at the TENANT scope of the requested bank (BA3). Granted to BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR and, at PLATFORM scope, Super Admin. No fresh MFA (BA4).

Bearer access token, current valid unrestricted Identity session. A bank user's tenantId must equal the bank in their own TENANT-scoped assignments; any other tenantId is 403/2008 and existence is never disclosed (BA1). A Super Admin names any bank; an unknown id is 404/4001. The bank must be ACTIVE (BA2): PROSPECT or INACTIVE is 403/4002. This is tenant-owned data: tenant\_schemas.status must be READY (3.6.4.7.1), else 503/4200 (BA2). Current Authorization is authoritative; unavailable is 503/2020. Authentication dependency failure is 503/1073.

Order of checks: path syntax (400/0001), session (401/1020, 403/1043, 503/1073), rate limit (429/4204), entry authority (403/2008, 404/4001), tenant gate (403/4002), schema readiness (503/4200), processing.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation and generation |
| Content-Type | No request body; a body is rejected with 400/0001 |
| If-Match / If-None-Match | Not supplied for read; If-None-Match is ignored (no 304 handling) |
| Idempotency-Key | Not used |
| Response | Cache-Control: no-store; **ETag: "fs1.<digest>"** (strong, quoted, opaque, BA5); Retry-After on 429; shared CORS exposes ETag |

## 4\. Path, query and request DTO

tenantId is a strict UUID. No query parameter is accepted; any query parameter, repeated, unknown or blank, and any body is 400/0001.

```typescript
// Path: { tenantId: string }  // strict UUID
// Query parameters: none. No request body.
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/tenants/7ed1b478-f3d8-466f-9216-3e10eaa41001/fact-sheet
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

1. Resolve the bank and apply BA1, BA2 including the READY check on tenant\_schemas. The schema name is derived on the server (tn\_1001 for TEN-1001), validated against `^tn_[0-9]+$` and bracket-quoted; a client never supplies it.

2. Read the single fact\_sheet row of that schema. The provisioning migration creates the row empty, so a read never distinguishes "no row" from "no data": an empty sheet returns all twelve fields as null with `updatedBy: null`. A missing row in a READY schema is an integrity failure, 503/4205, never an empty success.

3. Every value field is nullable, because the HR Admin completes the sheet gradually. `fswm` null means not yet answered, not false.

4. Closed enumerations (3.6.4.7.3, held in the module constants page): regulatoryTier TIER\_1, TIER\_2, TIER\_3, TIER\_4 (the RBI regulatory tier, distinct from the commercial Bank Tier of Bank Information); scheduledStatus SCHEDULED, NON\_SCHEDULED; auditClassification A, B, C, D; supervisoryAction NONE, PCA, SAF, AID.

5. Compute the strong ETag fs1 from the canonical tenant id and the row\_version of the fact\_sheet row.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  regulatoryLicenceNumber: string | null;   // max 100
  registeredUnder: string | null;           // max 200
  regulatoryTier: 'TIER_1' | 'TIER_2' | 'TIER_3' | 'TIER_4' | null;
  scheduledStatus: 'SCHEDULED' | 'NON_SCHEDULED' | null;
  areaOfOperation: string | null;           // max 200
  yearOfEstablishment: number | null;       // integer 1800..current year
  chairman: string | null;                  // max 150
  ceoManagingDirector: string | null;       // max 150
  statutoryAuditor: string | null;          // max 200
  auditClassification: 'A' | 'B' | 'C' | 'D' | null;
  supervisoryAction: 'NONE' | 'PCA' | 'SAF' | 'AID' | null;
  fswm: boolean | null;                     // null = not yet answered
  updatedAt: string;                        // ISO 8601 UTC
  updatedBy: string | null;                 // user id; null for the empty initial row
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
// ISO 8601 UTC instants. Null is explicit documented absence.
```

## 8\. Success JSON

HTTP 200 with header `ETag: "fs1.Hk2vQ8sLw0TnYb5RzJ3cXe9PdUa7MfIgA1oVtN6yCrE"` and `Cache-Control: no-store`.

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "regulatoryLicenceNumber": "UBD.MH.412P",
    "registeredUnder": "Multi-State Co-operative Societies Act, 2002",
    "regulatoryTier": "TIER_2",
    "scheduledStatus": "SCHEDULED",
    "areaOfOperation": "Maharashtra",
    "yearOfEstablishment": 1998,
    "chairman": "Suresh Kulkarni",
    "ceoManagingDirector": "Anita Deshpande",
    "statutoryAuditor": "Joshi and Associates, Chartered Accountants",
    "auditClassification": "A",
    "supervisoryAction": "NONE",
    "fswm": true,
    "updatedAt": "2026-11-21T08:30:00.000Z",
    "updatedBy": "7ed1b478-f3d8-466f-9216-3e10eaa44001"
  }
}
```

Example of the empty initial sheet: the same body with all twelve facts null, `"updatedAt"` the provisioning time and `"updatedBy": null`.

## 9\. Concurrency, transaction and replay

Read endpoint: no business writes, no session renewal, no events, no replay receipt. One explicit READ COMMITTED tenant-schema unit of work (no shared-schema write; the registry READY check and the authorisation read are separate shared-schema reads, ADR-0070). No application lock. No NOLOCK or dirty reads.

ETag fs1 is a strong quoted opaque version: SHA-256 over the canonical tenant id and fact\_sheet.row\_version, canonical unpadded base64url (43 characters) after the prefix (BA5). A later GET always returns the latest representation and version. The client sends it as If-Match on Update Fact Sheet (3.5.4.13).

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

Module SQL counters (BA7): reads 120 per IP and 60 per user per 60 seconds, per-route bucket. Limiter failure is 503/4205, never an allow; 429/4204 carries Retry-After. No body accepted. Query deadline 10 seconds. The response is a single bounded object (about 1 KiB).

## 13\. Audit, notification and PII

Reads emit no audit event and no notification. The chairman, CEO and statutory auditor values are business contact data: confidential, returned only to callers holding BANK\_FACT\_SHEET.READ for this bank, and never written to logs, traces or generic Audit metadata (3.6.4.7.3). Logs record route, tenant id, status and trace id only.

## 14\. Frontend behaviour

Render an empty sheet as blank fields, not as an error; show fswm null as "not answered" (a third state), never as No. Keep the ETag header value to send as If-Match on save (3.5.4.13). Hide the save control for callers without BANK\_FACT\_SHEET.UPDATE (Tech Admin, Board Director are read-only). 503/4200 means the bank workspace is still being prepared: show a "workspace is being set up, try again shortly" state with retry, not an empty form (an empty form would invite edits that cannot be saved).

## 15\. Acceptance tests

- HR Head, Tech Admin, Board Director and Super Admin read; Auditor, Regional Manager, Branch Manager and Sales are 403/2008; cross-tenant 403/2008; unknown id as Super Admin 404/4001; PROSPECT and INACTIVE 403/4002.

- Cross-tenant isolation with two schemas holding different sheets in one database: a caller of tenant A never reads tenant B's sheet; a client-supplied schema name is impossible.

- PROVISIONING, FAILED and absent registry give 503/4200; an empty sheet gives 200 with twelve nulls; missing row in a READY schema gives 503/4205.

- ETag present, strong, quoted and changes after Update Fact Sheet; strict UUID, query parameter and body (400/0001); rate-limit and limiter failure 503/4205; Authorization unavailable 503/2020.

## 16\. Release dependencies and references

Depends on the tenant migration 0001 (3.6.4.7.2) with its empty fact\_sheet row, the tenant\_schemas registry and provisioner (3.6.4.7.1), and the BANK\_FACT\_SHEET.\* permission seed extension (3.7.x). Local validation, GitHub CI, deployed migrations and provider evidence are distinct. Decisions: 3.5.4.0.1 [[3.5.4.0.1. Bank Administration Contract Decisions]]. Data: 3.6.4.7 Tenant Schema Data Model, 3.6.4.7.3 Bank Fact Sheet. Related: 3.5.4.13 Update Fact Sheet, 3.5.4.10 Get Bank Details.

## Open items

- O1. updatedAt and updatedBy are returned (the table holds them and the screen can show "last updated"); confirm exposing the editor's user id to bank users.

- O2. A READY schema with a missing fact\_sheet row is treated as an integrity failure (503/4205); the data model guarantees the row, so no separate code is allocated.

# Amendment 2026-12-01 (implemented locally)

Get Fact Sheet is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server, including two banks holding different sheets); it is not deployed. It is built as specified above. **PO confirmation, 2026-12-01:** open item O1 is settled: updatedAt and updatedBy (the editor's user id) are returned to every caller holding BANK\_FACT\_SHEET.READ. The check order puts the schema READY check (503/4200) after entry authority and the tenant gate; a READY schema without the fact\_sheet row is 503/4205.
