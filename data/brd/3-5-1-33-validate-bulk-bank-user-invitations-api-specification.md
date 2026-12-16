---
pageId: "153223178"
title: "3.5.1.33. Validate Bulk Bank User Invitations API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-05T18:53:21.951Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153223178/3.5.1.33.+Validate+Bulk+Bank+User+Invitations+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.33. Validate Bulk Bank User Invitations API Specification

**Built locally - 2026-12-01 (design approved by the PO 2026-11-23). Local validation only (unit and end to end on SQL Server); not pushed, not deployed.** Publication is not code, migration, seed, CI or deployment evidence. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17) and the PO rulings of 2026-12-01.

## Amendments of 2026-12-04 (as built)

- **Row cap is 100, not 500.** Wherever this page says 500 rows the cap is 100 (PO G2, 2026-12-01). Measured on the gate database, one row of the bulk send costs about 0.4 s (Authorization's plan is three quarters of it), so 500 rows would take about 200 s against the 90 s deadline of 3.5.1.34; 100 rows take about 40 s. The cap goes back up when Authorization plans a batch with one resolution of the caller's grants.

- **Hosting.** The route is hosted in Tenant Management (BankBulkInvitationController.validate, BankBulkInvitationService.validate), which owns the entry gate, the rate limiter and the tenant hierarchy; Identity answers the email lookup through BANK\_USER\_INVITATION\_PORT.findEmailsInUse.

- **Role names.** The roles cell accepts HR Admin, Tech Admin, Banking Leadership, Regional Manager, Branch Manager and Audit Viewer (PO G1) or the BANK\_\* code, case-insensitively.

- **Phone.** The phone cell is split into calling code and national number by the shortest calling code of one to three digits that the shared normalizer accepts.

- **Digest.** The bv1. digest is built over the bank, the canonical rows and the id, status and version of every region and branch the rows used; a change to any of them after validation changes it.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.1.33 Validate Bulk Bank User Invitations |
| Method / path | POST /api/v1/tenants/{tenantId}/user-invitations/validate-bulk |
| Exposure | PUBLIC HTTP |
| Owner | Tenant Management hosts the route and reads the tenant hierarchy; Identity answers the email lookup (BANK\_USER\_INVITATION\_PORT); the rows are invitation intent; Authorization's role catalogue supplies the role names |
| Consumer | Bank HR Admin web application, Bulk Invite dialog (CSV upload preview) |
| Status | BUILT (local validation only; see the 3.5.1 Identity & Authentication API Index [[3.5.1. Identity & Authentication API Index]]) |

Checks up to 100 parsed CSV rows and reports every problem per cell. It is stateless and writes nothing (BA14): no user, invitation, assignment, outbox email, replay receipt or audit event is created. The result is advisory; 3.5.1.34 re-validates the same rows inside its own transaction. The browser parses the CSV file; this API receives the rows as JSON.

## 2\. Authentication, permission and scope

Bearer access token, current valid unrestricted Identity session. Authorization is authoritative; unavailable is 503/2020.

| Check | Rule |
| --- | --- |
| Permission | USER.INVITE at the TENANT scope of {tenantId} for a bank HR Head (delegation SAME\_TENANT to every bank role); USER.INVITE at PLATFORM for a Super Admin (ANY\_SCOPE). Anyone else is 403/2008. A tenantId that is not the caller's own bank is 403/2008 (BA1); a Super Admin naming an unknown bank gets 404/4001. |
| Fresh MFA | Not required (nothing is written; BA4 lists only the submit). |
| Tenant gate (BA2) | Bank must be ACTIVE (403/4002 otherwise). When any row names a region or a branch, tenant\_schemas.status must be READY (503/4200). |

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Optional UUID; returned as traceId |
| Content-Type | application/json; malformed JSON is 400/0001 |
| Idempotency-Key, If-Match | Not used and not required (stateless) |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} is a strict UUID. No query parameters. Unknown or repeated body fields and a non-array rows are 400/0001. Body at most 1 MiB and at most 100 rows (BA8, cap lowered from 500 by PO G2); more than 100 rows is 400/0001, a larger body is 413/0003; an empty array is 400/0001. Every row object must carry exactly the seven fields below (cell text may be empty, the key may not be missing).

```typescript
type PathDto = { tenantId: string };

// One CSV data row. The CSV 'full name' column is split by the client into first and last name.
type BulkInvitationRowDto = {
  firstName: string;   // CSV first_name, trimmed, 1-100
  lastName: string;    // CSV last_name, trimmed, 1-100
  email: string;       // CSV email, up to 320
  phone: string;       // CSV phone: international number with calling code, e.g. +919822012345
  roles: string;       // CSV role column: one or more role DISPLAY NAMES (e.g. Branch Manager) mapped to the system role, separated by |; the role code (e.g. BANK_BRANCH_MANAGER) is also tolerated
  regions: string;     // CSV regions: codes separated by |; a name only when it matches exactly one ACTIVE region
  branches: string;    // CSV branches: codes separated by |; a name only when it matches exactly one ACTIVE branch
};

type RequestDto = { rows: BulkInvitationRowDto[] };  // 1-100
```

The pipe | separates several values in roles, regions and branches. Values are trimmed and compared case-insensitively; codes are matched against region\_code and branch\_code of the bank's tenant schema tn\_<n>. A name is accepted only when it matches exactly one ACTIVE row of that kind; a name that matches none or several is a cell error, never a guess. The roles cell holds the role display name as the platform shows it (for example Branch Manager, Regional Manager, HR Admin, Banking Leadership, Audit Viewer), which the server maps to the system role code (BA14); the role code itself is also tolerated. A value that matches neither a bank role display name nor a bank role code is an unknown role. The phone cell is parsed by the shared phone normalizer into countryCode and national number (same rules as 3.5.1.16: recognised calling code, 4-14 national digits, at most 15 in all, possible number).

## 5\. Request JSON and HTTP example

```http
POST /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/user-invitations/validate-bulk
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
Content-Type: application/json
```

```json
{
  "rows": [
    { "firstName": "Rahul", "lastName": "Kulkarni", "email": "rahul.kulkarni@vishwasbank.example", "phone": "+919822012345", "roles": "Branch Manager", "regions": "", "branches": "BR-001|BR-002" },
    { "firstName": "Sneha", "lastName": "Joshi", "email": "sneha.joshi@vishwasbank.example", "phone": "+919822098765", "roles": "Regional Manager|Audit Viewer", "regions": "REG-01", "branches": "" },
    { "firstName": "Rahul", "lastName": "Kulkarni", "email": "Rahul.Kulkarni@vishwasbank.example", "phone": "98220", "roles": "Branch Manager", "regions": "REG-01", "branches": "BR-777" }
  ]
}
```

## 6\. Business rules and processing

Validation never stops at the first error: every row is checked and every problem is reported, in row order then field order (firstName, lastName, email, phone, roles, regions, branches).

| Field | Check | Cell message |
| --- | --- | --- |
| firstName, lastName | Required, 1-100 after trimming | First name is required; Last name is required; First name must be at most 100 characters |
| email | Valid address, up to 320, normalized by the shared identifier contract | Email is not valid |
| email | Duplicate inside the file (normalized): the first occurrence is kept, every later one fails | Duplicate of row {n} |
| email | Already a user: an identity with this normalized email already exists, or a live invitation holds it, whichever bank or status. One generic message so a bank cannot learn which bank holds the email (A29). | Email is already in use |
| phone | Required; international number; shared normalizer | Phone must include the country code, for example +919822012345 |
| roles | At least one; each value is the display name of one of the six bank roles (mapped to the system role; the BANK\_\* role code is also tolerated); none repeated; anything else is unknown (SUPER\_ADMIN, Sales and internal roles included) | At least one role is required; Unknown role: {value}; Role listed twice: {value} (a role named once by display name and once by code counts as listed twice) |
| regions | Required and non-empty exactly when roles contains BANK\_REGIONAL\_MANAGER; must be empty otherwise (TENANT-scoped roles and Branch Manager take no region cell) | Region is required for Regional Manager; Regions are only allowed for Regional Manager |
| regions | Each value resolves to one region of this bank by region\_code, or by name when exactly one ACTIVE region has that name | Region not found in this bank: {value}; Region name matches more than one region: {value}; Region is inactive: {value}; Region listed twice: {value} |
| branches | Required and non-empty exactly when roles contains BANK\_BRANCH\_MANAGER; empty otherwise; same resolution by branch\_code or unique ACTIVE name | Branch is required for Branch Manager; Branches are only allowed for Branch Manager; Branch not found in this bank: {value}; Branch name matches more than one branch: {value}; Branch is inactive: {value}; Branch listed twice: {value} |
| scope size | At most 20 regions and at most 20 branches in one row (the Authorization cap of 20 scopes per assignment) | A row can name at most 20 regions or branches |

Scope per role is BA12: TENANT for BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR and BANK\_AUDITOR, one REGION scope per region for BANK\_REGIONAL\_MANAGER, one BRANCH scope per branch for BANK\_BRANCH\_MANAGER. A region or branch code that exists in another bank is reported as not found in this bank and never named. Delegation (HR Head SAME\_TENANT or Super Admin ANY\_SCOPE) covers all six roles, so it adds no cell errors; a caller without it is refused with 403/2008 before any row is read.

Nothing is written. Reads use the tenant hierarchy port against tn\_<n> and Identity's normalized-email index, at READ COMMITTED, with no application locks (the result is advisory, revalidated by 3.5.1.34 under the tenants:org-structure lock). Rows are processed in memory. When Authorization or the hierarchy lookup of the access-plan step is unavailable the answer is 503/2020 (PO ruling D6, BA2); when reading the tenant schema (regions and branches in tn\_<n>) fails it is 503/4205; an unavailable email lookup is 503/1056. Never a partial report.

## 7\. Response DTO and field semantics

```typescript
type CellErrorDto = {
  row: number;      // 1-based index in the request rows array (CSV line = row + 1 when the file has a header)
  field: 'firstName' | 'lastName' | 'email' | 'phone' | 'roles' | 'regions' | 'branches';
  message: string;  // safe, human-readable; never contains an email or phone value
};

type DataDto = {
  summary: { totalRows: number; validRows: number; invalidRows: number; errorCount: number };
  errors: CellErrorDto[];        // at most 1000, in row then field order; empty when valid
  errorsTruncated: boolean;      // true when errorCount exceeds the 1000 returned
  canSubmit: boolean;            // errorCount === 0
  validationDigest: string | null; // 'bv1.' + base64url SHA-256; null when canSubmit is false
  evaluatedAt: string;           // ISO 8601 UTC
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
```

validationDigest (bv1.) is SHA-256 over the canonical normalized rows (trimmed names, lowercased email, normalized phone, role codes sorted, region and branch resolved to ids) plus the tenantId and the id and row\_version of every region and branch used, canonical unpadded base64url. It binds the validation result to exactly those rows and that organisation state. It is not a secret and not a signature, and it never replaces re-validation. A row-less or invalid file gets null.

## 8\. Success JSON

The file above, with row 1 valid, row 2 valid and row 3 invalid. Always HTTP 200 for a processed file, valid or not.

```json
{
  "httpStatus": 200,
  "message": "Bulk invitation validation completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "summary": { "totalRows": 3, "validRows": 2, "invalidRows": 1, "errorCount": 4 },
    "errors": [
      { "row": 3, "field": "email", "message": "Duplicate of row 1" },
      { "row": 3, "field": "phone", "message": "Phone must include the country code, for example +919822012345" },
      { "row": 3, "field": "regions", "message": "Regions are only allowed for Regional Manager" },
      { "row": 3, "field": "branches", "message": "Branch not found in this bank: BR-777" }
    ],
    "errorsTruncated": false,
    "canSubmit": false,
    "validationDigest": null,
    "evaluatedAt": "2026-11-23T09:30:00.000Z"
  }
}
```

A fully valid file returns errors \[\], canSubmit true and validationDigest "bv1.4p0b1e0mQ7Q0r7y7oXQ3f0b9mZk2Fq0Yy2nC8k1sE0U".

## 9\. Concurrency, transaction and replay

No transaction is opened for writes and no lock is taken; reads are READ COMMITTED snapshots per statement group. Two validations of the same file may differ if the organisation changes between them (a branch deactivated, an email invited); that is why 3.5.1.34 re-validates under lock and rejects a stale digest. No Idempotency-Key and no replay receipt: repeating the call recomputes the result. No session renewal, no business events.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: structure only (rows missing, empty, above 100, unknown or missing row key, non-string cell, bad tenantId, query present). Cell problems are never an error response. |
| 0003 | 413 | Request payload too large | Reused: body above 1 MiB |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 1043 | 403 | Password change required | Reused |
| 1056 | 503 | Invitation management temporarily unavailable | Reused from 3.5.1.16: email lookup unavailable (an Authorization outage in the access-plan and hierarchy step is 2020, D6) |
| 1073 | 503 | Authentication validation temporarily unavailable | Reused |
| 2008 | 403 | Operation not permitted | Reused: no USER.INVITE, not HR Head or Super Admin, tenantId not the caller's bank |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused: Authorization or the access-plan and hierarchy lookup unavailable (a tenant-schema read failure is 4205) |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused: Super Admin, unknown bank |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused: bank not ACTIVE |
| 4200 | 503 | Bank workspace is not ready | Decision BA2: tenant schema not READY while rows name a region or branch |
| 4204 | 429 | Bank administration rate limit exceeded | Decision BA7: 10 per user per 60 seconds, Retry-After |
| 4205 | 503 | Bank administration temporarily unavailable | Decision BA7: the limiter failed, or reading the tenant schema (regions and branches) failed (never an allow) |

This page allocates no new appCode. Per-cell messages above are data, not error codes. Business denial is 403, dependency outage 503, existence not disclosed before authority.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["rows must contain no more than 100 elements"]}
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

### HTTP 503 / 1056

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"1056","message":"Invitation management temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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
{"httpStatus":404,"httpError":"Not Found","appCode":"4001","message":"Tenant 5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001 could not be found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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

## 12\. Rate limits and payload bounds

BA7: 10 per user per 60 seconds on the bulk invitation routes (validate-bulk and bulk share the family quota but separate per-route buckets), IP quota per BA7; limiter failure is 503/4205 and never an allow; 429/4204 carries Retry-After. Body 1 MiB, at most 100 rows, errors list capped at 1000 entries, query deadline 10 seconds (a timeout is 503/1056). Counter keys never contain email or phone.

## 13\. Audit, notification and PII

No audit event, no notification, no outbox row: the call writes nothing. Normal security telemetry and rate counters still apply. Rows contain names, emails and phones (confidential contact data): never logged, traced, cached or placed in the response; cell messages quote only role, region and branch values the user typed and the row number. The digest contains no personal data in the clear.

## 14\. Frontend behaviour

Parse the CSV in the browser, split full name into first and last name, map headers to the seven fields, and send at most 100 rows (reject larger files before the call; a larger file is split into several submits). Show the per-cell errors in a grid by row and field, the summary counts, and enable Send only when canSubmit is true; keep the validationDigest to send with 3.5.1.34. Re-run validation after the user edits a row. A 200 with errors is a normal outcome, not a failure; 4002 and 4200 show a workspace-unavailable state; 4204 waits for Retry-After.

## 15\. Acceptance tests

Each check in section 6 with one failing and one passing row; duplicate email case-insensitive; email already a user in this bank, in another bank and as a live invitation all give the same message; role given by display name (maps to the system role), by role code (tolerated), unknown role name, and the same role by name and code (listed twice); names resolving to none, one and several ACTIVE rows; region and branch inactive; code from another bank reported as not found; Regional Manager without region, Branch Manager with region cell; more than 20 branches in a row; 0, 1, 100 and 101 rows; body above 1 MiB; HTTP 200 with errors and canSubmit false; digest present only when valid and stable for equal rows; digest changes when a used branch changes status; nothing written (no rows in users, user\_invitations, assignments, outbox, replay ledger or audit); HR Head of another bank refused; tenant not ACTIVE, schema not READY; limiter failure 4205; no PII in logs.

## 16\. Release dependencies and references

Depends on the real tenant hierarchy adapter and ADR-0070 infrastructure (tn\_<n> regions and branches), the shared role display-name change, and the shared bank-invitation service used by 3.5.1.32 and 3.5.1.34 for row-to-plan conversion so validation and submission cannot drift. References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.5.1.32 Send Bank User Invitation [[3.5.1.32. Send Bank User Invitation API Specification]], 3.5.1.34 Send Bulk Bank User Invitations [[3.5.1.34. Send Bulk Bank User Invitations API Specification]], 3.6.4.7 Tenant Schema Data Model [[3.6.4.7. Tenant Schema Data Model]].

## Open items

- OI-1: JSON rows, not multipart CSV, are the transport (the browser parses the file); confirm.

- OI-2: the roles cell holds the role display name (the platform-wide seeded names: HR Admin, Banking Leadership, Audit Viewer, and so on), mapped to the system role; the role code is also tolerated. Decided by the PO (BA14). Display names are only available after the seeded role display-name change.

- OI-3: the phone column is a single international number string split by the shared normalizer; the CSV template must say so.

- OI-4: the 20-scope cap per assignment (OI-2 of 3.5.1.32) also limits regions and branches per row.
