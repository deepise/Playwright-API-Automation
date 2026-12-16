---
pageId: "136282123"
title: "3.5.11.12. Get Target Periods API Specification"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-30T06:43:56.864Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/136282123/3.5.11.12.+Get+Target+Periods+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.12. Get Target Periods API Specification

**Approved design — October 30, 2026 (PO decisions of the Sales Pipeline phase 1, docs/decisions/2026-10-29-sales-pipeline-phase-1.md). Implemented on local branch feat/sales-pipeline; local validation only, not pushed, not deployed.** Added to the Sales CRM API index as 3.5.11.12 (new in the Sales Pipeline phase 1). Publication is not code, migration, seed, CI or deployment evidence.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.12 Get Target Periods |
| Method / path | GET /api/v1/sales/targets/periods |
| Exposure | PUBLIC HTTP; authenticated, BUILT (local branch feat/sales-pipeline) |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend (Assign Target form) |

Lists the target periods of one type on the April to March financial year that have not ended, so the Assign Target form offers only periods a target can still be set for.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. The same entry authority as List Sales Pipeline Prospects: TENANT.READ at PLATFORM scope and a Super Admin, Sales Head, Sales Manager or Sales Executive path (403/2008 otherwise, for example Platform Support). No fresh MFA.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

No path parameter and no body (a body is 400/0001). One required query parameter; unknown, missing or repeated parameters are 400/0001.

```typescript
type Query = { type: 'MONTHLY' | 'QUARTERLY' | 'BI_ANNUAL' | 'ANNUAL' };
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/targets/periods?type=QUARTERLY
Authorization: Bearer <access-token>
```

## 6\. Business rules and processing

The financial year runs 1 April to 31 March and is named by the calendar year it starts in. The response lists the periods of the current and the next financial year whose last day is on or after today, earliest first, judged on today's date in India time (UTC+05:30). Labels: MONTHLY "Apr 2026"; QUARTERLY "Q1 2026" (Apr-Jun), "Q2", "Q3", "Q4" (Jan-Mar); BI\_ANNUAL "H1 2026" (Apr-Sep) and "H2 2026" (Oct-Mar); ANNUAL "2026" (Apr 2026 - Mar 2027). A period's end date is the due date of a target set for it, and a period stays offered on its last day. Nothing is stored and nothing is written.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  type: 'MONTHLY' | 'QUARTERLY' | 'BI_ANNUAL' | 'ANNUAL';
  today: string; // YYYY-MM-DD in India time
  periods: {
    periodType: string;
    periodLabel: string; // sent back as periodLabel by Assign Target
    startDate: string; // YYYY-MM-DD
    endDate: string; // YYYY-MM-DD, the due date
    range: string; // e.g. 'Oct 2026 - Dec 2026'
  }[];
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "type": "QUARTERLY",
    "today": "2026-10-30",
    "periods": [
      { "periodType": "QUARTERLY", "periodLabel": "Q3 2026", "startDate": "2026-10-01", "endDate": "2026-12-31", "range": "Oct 2026 - Dec 2026" },
      { "periodType": "QUARTERLY", "periodLabel": "Q4 2026", "startDate": "2027-01-01", "endDate": "2027-03-31", "range": "Jan 2027 - Mar 2027" }
    ]
  }
}
```

## 9\. Concurrency, transaction and replay

A pure read: no business writes, no session renewal, no events and no replay receipt. Rate counters and normal security telemetry keep their established behaviour.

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

The error table lists the codes this route can return, with their exact messages. Business permission denial stays 403, temporary dependencies stay 503, and resource existence is not disclosed before entry authority. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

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

Distributed SQL counters per route: reads 120/IP and 60/user, mutations 60/IP and 20/user per 60 seconds, separate per-route buckets. Body at most 32 KiB. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

No audit event and no notification; no personal data is involved.

## 14\. Frontend behaviour

Request the list again whenever the period type changes and keep the first entry selected by default. Send periodType and the chosen periodLabel to Assign Target; never send dates. A period that ended since the list was read is refused by Assign Target with 400/0001, so re-read the list.

## 15\. Acceptance tests

Each type returns periods that have not ended with the documented labels and spans; a month ends on its last day including February in a leap year; the period containing today is offered; Super Admin, Head, Manager and Executive are admitted, Platform Support 403/2008; missing, unknown or repeated type, other parameters and a body 400/0001; no-store header.

## 16\. Release dependencies and references

Feeds Assign Target 3.5.11.13. The unit-tested period rules live in the Sales CRM domain (financial-year periods). Local validation, GitHub CI and deployment are distinct.
