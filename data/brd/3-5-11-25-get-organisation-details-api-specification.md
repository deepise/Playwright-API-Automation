---
pageId: "137723909"
title: "3.5.11.25. Get Organisation Details API Specification"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-31T20:54:37.554Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137723909/3.5.11.25.+Get+Organisation+Details+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.25. Get Organisation Details API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New in the My Page release (decision M13; PO rulings C7, C12 and C16). The items formerly marked TBC were settled and are folded into the sections below.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.25 Get Organisation Details |
| Method / path | GET /api/v1/sales/organisation-details |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (OrganisationDetailsController.get, OrganisationDetailsService) |
| Owner | Sales CRM (table sales\_organisation\_details, one row, never seeded) |
| Consumer | Super Admin profile screen; My Page (read-only bank details) |

Returns the organisation's legal, billing and bank details that Send Payment Details emails to a bank. The bank details are returned unmasked.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.ORGANISATION\_DETAILS.READ, held by everyone who holds PAYMENT\_SEND (Super Admin, Head, Manager, Executive). No fresh MFA. The details are organisation-wide, so no per-record scope applies.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | No request body |
| If-Match / Idempotency-Key | Not used for a read |
| Response | ETag: the od1. version token (equal to data.version); Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

No path parameter. Any query parameter and any body is 400/0001.

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/organisation-details
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

Reads the single row. When no row exists the details are not configured: 409/4120 (C12); nothing is created by a read. Every holder of READ, including an Executive, receives the full unmasked account number (C7: the email carries it anyway); it is never logged and never audited (it is on the sensitive field names list). A store failure fails the whole read.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  legalName: string;
  tradeName: string | null;
  cin: string | null;
  gstin: string | null;
  pan: string | null;
  registeredAddress: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  billingContactName: string | null;
  billingEmail: string | null;
  billingPhone: string | null;
  supportEmail: string | null;
  bank: {
    beneficiaryName: string;
    bankName: string;
    branch: string;
    accountNumber: string; // unmasked
    ifsc: string;
    accountType: 'CURRENT' | 'SAVINGS';
  };
  updatedAt: string; // ISO 8601 UTC
  version: string; // od1. token from row_version, also in the ETag header
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

Required on write: legalName and the six bank fields; every other field is optional and null when not set. The bank fields are grouped under bank. The field set is decision M13; validation formats are on 3.5.11.26.

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "legalName": "Example Software Private Limited",
    "tradeName": "ExampleSoft",
    "cin": "U72900MH2020PTC123456",
    "gstin": "27AAAAA0000A1Z5",
    "pan": "AAAAA0000A",
    "registeredAddress": "1 Example Road, Andheri",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001",
    "billingContactName": "Billing Desk",
    "billingEmail": "billing@example.test",
    "billingPhone": "9876543210",
    "supportEmail": "support@example.test",
    "bank": {
      "beneficiaryName": "Example Software Private Limited",
      "bankName": "Example Bank",
      "branch": "Andheri East",
      "accountNumber": "123456789012",
      "ifsc": "EXMP0000123",
      "accountType": "CURRENT"
    },
    "updatedAt": "2026-10-31T09:00:00.000Z",
    "version": "od1.AbCdEf123"
  }
}
```

## 9\. Concurrency, transaction and replay

Read only: one READ COMMITTED unit of work, no NOLOCK, no business writes, no replay ledger. The ETag lets Update Organisation Details (3.5.11.26) detect a concurrent change (412/4122).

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
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4120 | 409 | Organisation details are not configured |

Business permission denial stays 403 and temporary dependencies stay 503. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

### HTTP 409 / 4120

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4120",
  "message": "Organisation details are not configured",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: reads 120/IP and 60/user per 60 seconds. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

Read only; no business audit event. The response holds the organisation's own bank details, returned only to callers who hold READ, with Cache-Control: no-store. accountNumber is on the sensitive field names list and is masked in logs and audit (mask-account-number utility); nothing from the body is logged. No notification.

## 14\. Frontend behaviour

Super Admin profile: show every field editable and send the ETag with Update. Other roles: show the bank details read-only (only a Super Admin edits them). When 4120 is returned, a Super Admin sees an empty form to complete; others see 'organisation details are not configured'.

## 15\. Acceptance tests

Each role that holds PAYMENT\_SEND (Super Admin, Head, Manager, Executive) reads the details with the account number unmasked; a user without READ 403/2008; not configured 409/4120 and nothing created; ETag (od1.) present and equal to data.version and to the Update precondition; query or body 400/0001; no account number in logs or audit; rate limit 429/4108; no-store header.

## 16\. Release dependencies and references

Consumed by Send Payment Details 3.5.11.23; written by Update Organisation Details 3.5.11.26; table sales\_organisation\_details (3.6.11.7). Decision record docs/decisions/2026-10-31-my-page.md (M13, C7, C12, C16). Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The former section 17 (items to be confirmed) is folded into the body: 409/4120 when not configured, the od1. ETag prefix, the unmasked account number for every READ holder, nullable optional fields including supportEmail, and the published 4120 text.
