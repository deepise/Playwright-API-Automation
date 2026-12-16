---
pageId: "154271745"
title: "3.5.4.13. Update Fact Sheet API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-01T03:30:31.616Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154271745/3.5.4.13.+Update+Fact+Sheet+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.13. Update Fact Sheet API Specification

> **Info**
>
> **Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation (done 2026-11-23, see 3.5.4.0.1). Every rule below follows 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.13 Update Fact Sheet |
| Method / path | PATCH /api/v1/tenants/{tenantId}/fact-sheet |
| Exposure | PUBLIC HTTP; not implemented |
| Owner | Tenant Management (writes the tenant schema, 3.6.4.7.3 fact\_sheet) |
| Consumer | Banking workspace, HR Admin module, Fact Sheet screen |
| Purpose | Partially updates the bank's Fact Sheet. An omitted field is unchanged; an explicit null clears a field. The single row always exists (created empty by the provisioning migration), so there is no create call. |

## 2\. Authentication, permission and scope

Permission **BANK\_FACT\_SHEET.UPDATE**, checked at the TENANT scope of the requested bank (BA3). Granted to BANK\_HR\_HEAD and, at PLATFORM scope, Super Admin. No fresh MFA (BA4).

Bearer access token, current valid unrestricted Identity session. A bank user's tenantId must equal the bank in their own TENANT-scoped assignments; any other tenantId is 403/2008 (BA1). A Super Admin names any bank; an unknown id is 404/4001. The bank must be ACTIVE (BA2): PROSPECT or INACTIVE is 403/4002. Tenant-owned data: tenant\_schemas.status must be READY, else 503/4200. Current Authorization is authoritative; unavailable is 503/2020. Authentication dependency failure is 503/1073.

Order of checks: path syntax (400/0001), session (401/1020, 403/1043, 503/1073), body size (413/0003), rate limit (429/4204), entry authority (403/2008, 404/4001), tenant gate (403/4002), schema readiness (503/4200), If-Match header (428/4201, 400/0001), body validation (400/0001), then in the tenant-schema transaction a stale version (412/4202).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation and generation |
| Content-Type | application/json; malformed JSON is 400/0001 |
| If-Match | Required strong quoted fs1 ETag from Get Fact Sheet (3.5.4.12). Missing is 428/4201; malformed, weak, wildcard or repeated is 400/0001; stale is 412/4202 (BA5) |
| Idempotency-Key | Not used (BA6 does not list this route); a retry after a lost response gets 412/4202 and the client re-reads |
| Response | Cache-Control: no-store; **ETag: "fs1.<digest>"** of the resource after commit (the current version on an exact no-op); Retry-After on 429 |

## 4\. Path, query and request DTO

tenantId is a strict UUID. No query parameter is accepted. Reject repeated, unknown or blank parameters and unknown body fields with 400/0001. The body is a flat partial object with at least one of the twelve fields; an empty object is 400/0001. Every field is nullable: an explicit null clears it. A string is trimmed; a string that is empty after trimming is 400/0001 (send null to clear). updatedAt, updatedBy and any other name are unknown fields.

```typescript
// Query parameters: none.
type RequestDto = {
  regulatoryLicenceNumber?: string | null;  // 1-100
  registeredUnder?: string | null;          // 1-200
  regulatoryTier?: 'TIER_1' | 'TIER_2' | 'TIER_3' | 'TIER_4' | null;
  scheduledStatus?: 'SCHEDULED' | 'NON_SCHEDULED' | null;
  areaOfOperation?: string | null;          // 1-200
  yearOfEstablishment?: number | null;      // integer 1800..current UTC year (a future year is refused)
  chairman?: string | null;                 // 1-150
  ceoManagingDirector?: string | null;      // 1-150
  statutoryAuditor?: string | null;         // 1-200
  auditClassification?: 'A' | 'B' | 'C' | 'D' | null;
  supervisoryAction?: 'NONE' | 'PCA' | 'SAF' | 'AID' | null;
  fswm?: boolean | null;                    // null = not answered
};
```

## 5\. Request JSON and HTTP example

```http
PATCH /api/v1/tenants/7ed1b478-f3d8-466f-9216-3e10eaa41001/fact-sheet
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "fs1.Hk2vQ8sLw0TnYb5RzJ3cXe9PdUa7MfIgA1oVtN6yCrE"
Content-Type: application/json
```

```json
{
  "statutoryAuditor": "Kale and Partners, Chartered Accountants",
  "auditClassification": "B",
  "regulatoryLicenceNumber": null
}
```

## 6\. Business rules and processing

1. Resolve the bank, apply BA1 and BA2 including the READY check. The schema name is derived on the server and never supplied.

2. Validate against the closed enumerations and bounds of 3.6.4.7.3: strings by the lengths in section 4; regulatoryTier, scheduledStatus, auditClassification and supervisoryAction by their closed sets (a new value needs a migration and a constants change); yearOfEstablishment is 1800 to 2100 in the database and the API also refuses a year later than the current UTC year; fswm is a boolean or null. Any violation is 400/0001.

3. Open one READ COMMITTED tenant-schema unit of work, read the row and compare the supplied fs1 ETag with the current one; stale is 412/4202.

4. **Exact no-op.** If every supplied field equals the stored value (null equals null, after trimming), nothing is written: updated\_at, updated\_by and row\_version are unchanged, no audit event is published, and 200 returns the current sheet with the current ETag and `changedFields: []`.

5. Otherwise write only the supplied changed columns (omitted fields untouched, an explicit null clears), set updated\_by to the trusted caller and updated\_at to the server time, and publish FACT\_SHEET\_UPDATED. Return the committed sheet.

6. There is no hard delete and no status column; an empty sheet is valid at all times. Head office and CBS platform are not fields of this API (Bank Information owns them).

## 7\. Response DTO and field semantics

The data is the Get Fact Sheet DataDto (3.5.4.12 section 7) plus an `update` block.

```typescript
type DataDto = FactSheetDto & {         // exactly the 3.5.4.12 DataDto
  update: { changedFields: string[] };   // API field names; [] on an exact no-op
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
```

## 8\. Success JSON

HTTP 200 with header `ETag: "fs1.Bm9xT3cYq5Lw1VnRz7KdEj2PsHa8UgFiO0oNtA4yCrM"` (new version) and `Cache-Control: no-store`.

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "regulatoryLicenceNumber": null,
    "registeredUnder": "Multi-State Co-operative Societies Act, 2002",
    "regulatoryTier": "TIER_2",
    "scheduledStatus": "SCHEDULED",
    "areaOfOperation": "Maharashtra",
    "yearOfEstablishment": 1998,
    "chairman": "Suresh Kulkarni",
    "ceoManagingDirector": "Anita Deshpande",
    "statutoryAuditor": "Kale and Partners, Chartered Accountants",
    "auditClassification": "B",
    "supervisoryAction": "NONE",
    "fswm": true,
    "updatedAt": "2026-11-23T10:20:44.000Z",
    "updatedBy": "7ed1b478-f3d8-466f-9216-3e10eaa44001",
    "update": {
      "changedFields": ["regulatoryLicenceNumber", "statutoryAuditor", "auditClassification"]
    }
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED tenant-schema unit of work with optimistic concurrency on fact\_sheet.row\_version: the conditional UPDATE carries the row\_version the read observed, so two concurrent editors cannot both succeed (one gets 412/4202). No shared-schema write in the same transaction (3.6.4.7 section 5); no application lock is taken, because the Fact Sheet is not part of the org-structure lock of BA9. No NOLOCK, dirty reads or provider I/O. Restart policy exhaustion is 503/4205.

The strong quoted opaque ETag fs1 (BA5) is SHA-256 over the canonical tenant id and fact\_sheet.row\_version, unpadded base64url. If-Match is required; the current authorize() is authoritative. The response ETag is that of the resource after commit; a later GET obtains the latest.

No Idempotency-Key and no replay receipt: the operation is idempotent by its precondition and exact-no-op semantics; an identical retry after a successful first call fails 412/4202 because the version moved, and the client re-reads.

Audit: FACT\_SHEET\_UPDATED is written to the audit\_outbox table of the same tenant schema (3.6.4.7.6), in the same transaction as the fact\_sheet change, on the tenant client; it is not written to the shared audit outbox. A batched drainer over all READY tenant schemas forwards those rows to the shared audit pipeline (3.5.4.0.1 BA9). An audit write failure rolls the update back.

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
| 4200 | 503 | Bank workspace is not ready |
| 4201 | 428 | Required bank administration request precondition is missing |
| 4202 | 412 | Bank administration state changed; refresh and retry |
| 4204 | 429 | Bank administration rate limit exceeded |
| 4205 | 503 | Bank administration temporarily unavailable |

4200, 4201, 4202, 4204 and 4205 are approved design allocations (3.5.4.0.1), not a claim of repository registration; 4203 is not used on this route (no Idempotency-Key). Verify collisions before implementation. A business permission denial remains 403; temporary dependencies remain 503. Resource existence is not disclosed before entry authority. Document every returned code as a Swagger appCode enum and one example per status and code.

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

## 12\. Rate limits and payload bounds

Module SQL counters (BA7): mutations 60 per IP and 20 per user per 60 seconds, a per-route bucket. Limiter failure is 503/4205, never an allow; 429/4204 carries Retry-After. JSON body 32 KiB (BA8), over that 413/0003. Query deadline 10 seconds.

## 13\. Audit, notification and PII

Audit event **FACT\_SHEET\_UPDATED** (resource type TENANT) is written to the tenant schema's own audit\_outbox (3.6.4.7.6) in the same transaction as the data and forwarded to the shared audit pipeline by a batched drainer over all READY schemas (BA9). It carries only the tenant id, the changed field names and the new version (3.6.4.7.3). It never carries the chairman, CEO or auditor names, the licence number or any other value, and these values never reach logs, traces or generic Audit metadata. Refused requests (403, 412, 503, validation) and exact no-ops emit nothing. No notification is created. The names are confidential business contact data.

## 14\. Frontend behaviour

Load Get Fact Sheet and send only the fields the user changed, with If-Match from the ETag header; replace local state and ETag from the response. Let the user clear a field (send null); offer fswm as Yes, No, Not answered. Limit year to 1800 through the current year in the control. 412/4202: reload and let the user re-apply; never blind retry. 503/4200: workspace being prepared, keep the form disabled with a retry. Never show success before the 200.

## 15\. Acceptance tests

- HR Head and Super Admin succeed; Tech Admin, Board Director, Auditor, Regional and Branch Manager and Sales are 403/2008; cross-tenant 403/2008; unknown id as Super Admin 404/4001; PROSPECT and INACTIVE 403/4002; schema not READY 503/4200.

- Each enumeration and bound (every CHECK in 3.6.4.7.3, year 1799, 1800, current year, next year, 2101), empty body, blank string, unknown field and wrong type are 400/0001; partial update leaves omitted fields; explicit null clears each field including fswm.

- Missing If-Match 428/4201; malformed, weak, wildcard, repeated 400/0001; stale 412/4202; two concurrent edits on real SQL Server give one success and one 412.

- Exact no-op leaves updated\_at, row\_version, ETag and audit unchanged; a change writes exactly one FACT\_SHEET\_UPDATED with field names only; audit failure rolls the update back.

- Cross-tenant isolation with two schemas: tenant A's caller can read or change nothing of tenant B; rate limits and limiter failure 503/4205; Authorization unavailable 503/2020.

## 16\. Release dependencies and references

Depends on tenant migration 0001 with the empty fact\_sheet row (3.6.4.7.2), the registry and provisioner (3.6.4.7.1), the BANK\_FACT\_SHEET.\* permission seed extension (3.7.x) and the module constants page for the closed enumerations. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. Decisions: 3.5.4.0.1 [[3.5.4.0.1. Bank Administration Contract Decisions]]. Data: 3.6.4.7 Tenant Schema Data Model, 3.6.4.7.3 Bank Fact Sheet. Related: 3.5.4.12 Get Fact Sheet.

## Open items

- O1. Settled (PO, 2026-11-24): audit for tenant-schema writes goes to the per-tenant audit\_outbox (3.6.4.7.6) in the same transaction as the data and is forwarded by a batched drainer over all READY schemas (3.5.4.0.1 BA9 and section 4); no shared-schema write is needed in the tenant transaction.

- O2. Settled (PO, 2026-11-24, D2): this route takes If-Match only and no Idempotency-Key (3.5.4.0.1 BA5 and BA6); a lost-response retry gets 412/4202 and the client re-reads.

- O3. Settled (PO, 2026-11-24, confirmed): an empty body is 400/0001 rather than a no-op; a blank string is 400/0001 (null clears).

# Amendment 2026-12-01 (implemented locally)

Update Fact Sheet is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server); it is not deployed. It is built as specified above, with these points settled in the implementation: the If-Match header and the body (empty body, blank text, enumerations, the year from 1800 to the current UTC year, unknown fields such as updatedAt) are validated before entry authority; the conditional UPDATE on fact\_sheet.row\_version means that of two concurrent edits of one version one succeeds and the other is 412/4202; FACT\_SHEET\_UPDATED (changed field names, the bank id and the new fs1. version only, resource type TENANT) is written to the bank's own tenant audit\_outbox in the same transaction; a READY schema without the fact\_sheet row is 503/4205.
