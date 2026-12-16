---
pageId: "136675340"
title: "3.5.12.7. Pending Review Summary API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-31T21:14:14.157Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/136675340/3.5.12.7.+Pending+Review+Summary+API+Specification"
parentId: "117899460"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.12. Approvals API Index"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.12.7. Pending Review Summary API Specification

**Approved design — October 30, 2026 (PO decisions of the Sales Pipeline phase 1, docs/decisions/2026-10-29-sales-pipeline-phase-1.md, decision 41). Implemented and merged into batch-1 (PR #144); local validation only, no GitHub CI run on batch-1, not deployed.** Added to the Approvals API index as 3.5.12.7 (new in the Sales Pipeline phase 1). Publication is not code, migration, seed, CI or deployment evidence.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.12.7 Pending Review Summary |
| Method / path | GET /api/v1/approvals/summary |
| Exposure | PUBLIC HTTP; authenticated, BUILT (merged into batch-1, PR #144) |
| Owner | Approvals |
| Consumer | Sales Pipeline frontend (approvals screen header) |

Returns the headline counts of the prospect requests waiting for review, so the approvals screen can show them without paging the list.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. APPROVAL.READ, and then only an actual Super Admin or a Sales Head; anyone else is 403/2008. A Super Admin and a Sales Head see the same figures (the whole organisation).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | No request body |
| If-Match / Idempotency-Key | Not used for a read |
| Response | Cache-Control: no-store; no ETag; Retry-After on 429 |

## 4\. Path, query and request DTO

No path or query parameters and no body. Any query parameter or body is 400/0001.

```typescript
// No query parameters. No request body.
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/approvals/summary
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

waiting is every pending prospect request in the organisation. fromManagers and fromExecutives split the pending requests by the submitter's business position (Sales Manager, Sales Executive). hotLeads counts the pending requests whose prospect rating is HOT. A request whose submitter has no business position counts in waiting only. The figures are independent of any list filter. A failure of the count read is 503/5013, never zeros.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  waiting: number;
  fromManagers: number;
  fromExecutives: number;
  hotLeads: number;
  evaluatedAt: string; // ISO8601 UTC, the evaluation start time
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
    "waiting": 7,
    "fromManagers": 3,
    "fromExecutives": 4,
    "hotLeads": 2,
    "evaluatedAt": "2026-10-30T12:30:00.000Z"
  }
}
```

## 9\. Concurrency, transaction and replay

Read only: one READ COMMITTED unit of work, no NOLOCK, no business writes, no replay ledger. evaluatedAt is the evaluation start time, not proof of a single snapshot across the counts.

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
| 5013 | 503 | Approvals temporarily unavailable |
| 5014 | 429 | Approval rate limit exceeded |

Business permission denial stays 403, temporary dependencies stay 503. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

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

### HTTP 503 / 5013

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "5013",
  "message": "Approvals temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 429 / 5014

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "5014",
  "message": "Approval rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: reads 120/IP and 60/user per 60 seconds. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

Read only; no audit event and no notification. The response carries counts only, no names or request data.

## 14\. Frontend behaviour

Show the four figures in the approvals header; refresh after a decision or a Bulk Approve. A 403/2008 hides the header (the caller is not a Super Admin or Sales Head).

## 15\. Acceptance tests

Super Admin and Sales Head get identical figures; Manager and Executive 403/2008; a submitter without a business position counts in waiting only; hotLeads counts HOT only; 400/0001 for any query parameter; count failure 503/5013, not zeros; rate limit 429/5014; no-store.

## 16\. Release dependencies and references

Complements List Approval Requests 3.5.12.1 and Bulk Approve Prospect Requests 3.5.12.6; the Sales Pipeline summary pendingApproval (3.5.11.3) is the same organisation-wide pending count. Local validation, GitHub CI and deployment are distinct.

## Change note (2026-11-01, My Page)

The counters (waiting, fromManagers, fromExecutives, hotLeads) count PENDING PROSPECT\_CREATE requests only. Requests of the new type TARGET\_REASSIGNMENT (an Executive's request to hand a target to a colleague) are never counted here. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.
