---
pageId: "137920556"
title: "3.5.11.26. Update Organisation Details API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-01T18:10:52.434Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137920556/3.5.11.26.+Update+Organisation+Details+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.26. Update Organisation Details API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New in the My Page release (decision M13; PO rulings C7, C12 and C16). The items formerly marked TBC were settled and are folded into the sections below.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.26 Update Organisation Details |
| Method / path | PUT /api/v1/sales/organisation-details |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (OrganisationDetailsController.update, OrganisationDetailsUpdateGuard, OrganisationDetailsService) |
| Owner | Sales CRM (table sales\_organisation\_details, singleton\_key = 1) |
| Consumer | Super Admin profile screen |

Creates (first save) or replaces the organisation's single details record: legal and billing details and the bank account that Send Payment Details emails. The row is never seeded; the first Super Admin save creates it.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.ORGANISATION\_DETAILS.UPDATE, granted to Super Admin only, with fresh MFA (403/2009 otherwise). Everyone else is 403/2008.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| If-Match | Required once the details exist: the od1. ETag of Get Organisation Details; missing 428/4104; malformed or repeated 400/0001; stale 412/4122 (C12). The very first save, when no row exists, sends no If-Match (C7); an If-Match sent before any save is stale (412/4122) |
| Idempotency-Key | Not used: the version precondition guards a repeat |
| Response | ETag: the new version token; Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

No path or query parameter. The body replaces the whole record; unknown fields are 400/0001. Strings are trimmed; an optional field that is null or absent is cleared.

```typescript
type RequestDto = {
  legalName: string; // required, 1-200
  tradeName?: string | null; // 1-200
  cin?: string | null; // ^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$ (21 characters)
  gstin?: string | null; // ^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$ (15 characters)
  pan?: string | null; // ^[A-Z]{5}[0-9]{4}[A-Z]$ (AAAAA9999A)
  registeredAddress?: string | null; // 1-500
  city?: string | null; // 1-100
  state?: string | null; // 1-100
  pincode?: string | null; // ^[1-9][0-9]{5}$
  billingContactName?: string | null; // 1-150
  billingEmail?: string | null; // valid email, at most 320
  billingPhone?: string | null; // ^[0-9+() -]{5,25}$ (the office-phone rule)
  supportEmail?: string | null; // valid email, at most 320
  bank: { // required
    beneficiaryName: string; // required, 1-200
    bankName: string; // required, 1-150
    branch: string; // required, 1-150
    accountNumber: string; // required, ^[0-9]{9,18}$
    ifsc: string; // required, ^[A-Z]{4}0[A-Z0-9]{6}$ (11 characters)
    accountType: 'CURRENT' | 'SAVINGS'; // required
  };
};
```

## 5\. Request JSON and HTTP example

```http
PUT /api/v1/sales/organisation-details
Authorization: Bearer <access-token>
If-Match: od1.AbCdEf123
Content-Type: application/json
```

```json
{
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
  }
}
```

## 6\. Business rules and processing

**Field validation (decision M13, C16):** required fields are legalName and the six bank fields (beneficiaryName, bankName, branch, accountNumber, ifsc, accountType); every other field is optional. Formats and lengths are those of the request DTO in section 4.

| Field | Rule |
| --- | --- |
| legalName | Required, 1-200 characters |
| cin | ^\[LU\]\[0-9\]{5}\[A-Z\]{2}\[0-9\]{4}\[A-Z\]{3}\[0-9\]{6}$ |
| gstin | ^\[0-9\]{2}\[A-Z\]{5}\[0-9\]{4}\[A-Z\]\[1-9A-Z\]Z\[0-9A-Z\]$ |
| pan | ^\[A-Z\]{5}\[0-9\]{4}\[A-Z\]$ |
| pincode | ^\[1-9\]\[0-9\]{5}$ |
| bank.ifsc | ^\[A-Z\]{4}0\[A-Z0-9\]{6}$ |
| bank.accountNumber | 9-18 digits |
| bank.accountType | CURRENT or SAVINGS |
| billingEmail, supportEmail | Valid email address, at most 320 characters |
| billingPhone | The 25-character office-phone rule: 5-25 characters of digits, spaces, +, -, parentheses |

Any rule failure is 400/0001 and the details list the field names, never the values.

Entry order: route quota 429/4108, then SALES\_CRM.ORGANISATION\_DETAILS.UPDATE (403/2008), then fresh MFA (403/2009), all before the body and If-Match are read. Then the If-Match check (428/4104, 400/0001 when malformed, 412/4122) and validation (400/0001). In one unit of work the single row is created or replaced with updated\_by and updated\_at, row\_version advances and ORGANISATION\_DETAILS\_UPDATED is published. A save that changes nothing is a success that publishes no event.

## 7\. Response DTO and field semantics

The same shape as Get Organisation Details (3.5.11.25), with the unmasked account number, updatedAt and the new version token; the new token is also the ETag header.

```typescript
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: GetOrganisationDetailsDataDto } // 3.5.11.25, supportEmail nullable
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "legalName": "Example Software Private Limited",
    "tradeName": null,
    "cin": null,
    "gstin": null,
    "pan": null,
    "registeredAddress": null,
    "city": null,
    "state": null,
    "pincode": null,
    "billingContactName": null,
    "billingEmail": null,
    "billingPhone": null,
    "supportEmail": "support@example.test",
    "bank": { "beneficiaryName": "Example Software Private Limited", "bankName": "Example Bank", "branch": "Andheri East", "accountNumber": "123456789012", "ifsc": "EXMP0000123", "accountType": "CURRENT" },
    "updatedAt": "2026-10-31T09:30:00.000Z",
    "version": "od1.GhIjKl456"
  }
}
```

The example shows a save with the required fields only; the optional fields are returned as saved (null when cleared).

## 9\. Concurrency, transaction and replay

READ COMMITTED SQL unit of work, no NOLOCK, no provider I/O while locks are held. Locks: the Super Admin's security gate, then the singleton row. Conditional write on row\_version; the primary key singleton\_key (CHECK = 1) makes two concurrent first saves collide, and the loser gets 412/4122. Audit handoff shares the unit of work. No replay ledger.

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
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4104 | 428 | Required Sales CRM request precondition is missing |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4122 | 412 | Organisation details changed; refresh and retry |

Business permission denial stays 403 and temporary dependencies stay 503. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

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

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: mutations 60/IP and 20/user per 60 seconds, separate per-route bucket. Body at most 32 KiB. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

ORGANISATION\_DETAILS\_UPDATED (category SALES\_CRM, resource SALES\_ORGANISATION\_DETAILS) lists the names of the changed fields only (for example legalName, bank.ifsc), never values; on the first save every provided field name. accountNumber is on the sensitive field names list and is masked in logs and audit (mask-account-number utility). Refusals on this protected write publish DENIED/FAILED as the module's existing pattern does. Logs carry no field values. No notification.

**Refused-write audit (2026-11-01, G4, C25).** A refused write is audited with result DENIED (FAILED for the 4107 outage) as ORGANISATION\_DETAILS\_CHANGE\_REFUSED (resource type SALES\_ORGANISATION\_DETAILS, the single record), written after the refusing transaction rolled back, in its own short outbox insert (@AuditRefusal, SalesCrmRefusalAuditInterceptor); it never changes the business answer. Metadata is ids, counts and the operation only, never a field value, name or bank detail. failure.reasonCode is one of a closed list of 16 codes covering 4101, 4105-4107, 4110, 4113-4124, 4133 and the path refusal: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE, STALE\_VERSION, TARGET\_NOT\_CHANGEABLE, STAGE\_TRANSITION\_NOT\_ALLOWED, REASSIGNMENT\_PENDING, ASSIGNEE\_NOT\_ELIGIBLE, NO\_ELIGIBLE\_REVIEWER, PAYMENT\_DETAILS\_NOT\_SENDABLE, PAYMENT\_NOT\_SENT, PAYMENT\_ALREADY\_CONFIRMED, ORGANISATION\_DETAILS\_NOT\_CONFIGURED, CREATOR\_MUST\_RECEIVE\_TARGET, CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET, DEPENDENCY\_UNAVAILABLE (the stale version 4122 is recorded as STALE\_VERSION). Permission and fresh-MFA refusals stay audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated; 400/0001, 428 and 429 are not audited.

## 14\. Frontend behaviour

Super Admin profile form: load with Get (3.5.11.25), keep the ETag, validate the patterns client-side as a convenience only, and send the whole record with If-Match (none for the very first save). On 412/4122 reload and re-apply; on 400/0001 show the field errors. Request fresh MFA first (2009).

## 15\. Acceptance tests

Super Admin creates (no If-Match) then updates the details; everyone else 403/2008; stale MFA 403/2009 before the body; each field rule (legal name 0 and 201 characters, CIN 20 and 22, GSTIN 14 and 16, PAN wrong shape, pincode 5 and 7 digits or leading zero, IFSC wrong fifth character, account number 8 and 19 digits, account type other than CURRENT or SAVINGS, invalid emails, invalid phone) 400/0001 with no values echoed; unknown fields 400/0001; missing If-Match once the details exist 428/4104; stale If-Match 412/4122; an If-Match before any save 412/4122; two concurrent first saves leave one row; an unchanged save succeeds with no audit event; audit holds changed field names only and never the account number; logs never hold values; rate limit 429/4108; Send Payment Details then reads the saved details.

## 16\. Release dependencies and references

Read by Get Organisation Details 3.5.11.25; consumed by Send Payment Details 3.5.11.23 (4120 until saved); table sales\_organisation\_details (3.6.11.7). Decision record docs/decisions/2026-10-31-my-page.md (M13, C7, C12, C16). Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The former section 17 (items to be confirmed) is folded into the body: stale version 412/4122 (not 4121), no If-Match on the first save, od1. ETag, the concrete formats and lengths, optional supportEmail, an unchanged save publishes no event, audit resource SALES\_ORGANISATION\_DETAILS.

2026-11-01 (My Page gap review, docs/decisions/2026-10-31-my-page.md G4, C25): refused writes are audited as ORGANISATION\_DETAILS\_CHANGE\_REFUSED (section 13).
