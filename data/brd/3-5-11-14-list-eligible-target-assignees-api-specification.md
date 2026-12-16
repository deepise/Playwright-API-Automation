---
pageId: "137297921"
title: "3.5.11.14. List Eligible Target Assignees API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-06T04:27:52.256Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137297921/3.5.11.14.+List+Eligible+Target+Assignees+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.14. List Eligible Target Assignees API Specification

**Approved design — October 30, 2026 (PO decisions of the Sales Pipeline phase 1, decision 41); amended for the My Page release (docs/decisions/2026-10-31-my-page.md M7, C22; PO rulings of 2026-10-31 and 2026-11-01). Implemented and merged into batch-1 (PR #144); the amendments are implemented locally on feat/my-page. Local validation only, no GitHub CI run, not deployed.** Added to the Sales CRM API index as 3.5.11.14. Publication is not code, migration, seed, CI or deployment evidence.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-41), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D1-D3).** The prospectIds restriction of rule C22 (an Executive-created prospect offers only its creator) now applies to a Sales Manager only. For a Sales Head or a Super Admin, prospectIds still validates the named prospects but the options are their whole scope. Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.14 List Eligible Target Assignees |
| Method / path | GET /api/v1/sales/targets/eligible-assignees |
| Exposure | PUBLIC HTTP; authenticated, BUILT (merged into batch-1, PR #144) |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend (assignee selector of Assign Target) |

Lists the users the caller may name as the assignee of Assign Target (3.5.11.13), so the screen offers only valid choices.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.ASSIGN at PLATFORM scope (held; no fresh MFA is required for this read) and a Super Admin, Sales Head or Sales Manager path (an Executive is 403/2008).

Result set, by the assignee rule of Assign Target (3.5.11.13, M7): a Super Admin sees any eligible Sales Head, Manager or Executive; a Sales Head the Managers and Executives in their downline; a Sales Manager only the Executives in their downline. Never the caller. Only a Super Admin may name a Head.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | No request body |
| If-Match / Idempotency-Key | Not used for a read |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

No path parameter. Repeated (other than prospectIds), unknown or blank query parameters and any body are 400/0001.

```typescript
interface QueryDto {
  page?: number;   // default 1, max 10000
  limit?: number;  // default 20, max 100
  search?: string; // 1-100, literal case-insensitive match on display name or employee code
  prospectIds?: string; // comma-separated UUIDs, or the parameter repeated; 1-100 distinct (the Assign Target batch limit)
}
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/targets/eligible-assignees?page=1&limit=20&search=asha
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

One authorized rowset supplies the items and the total before paging; ordered by display name, then user id. An empty page keeps the total. Area is not returned. A provider failure fails the whole read; it never returns an empty or partial list.

**prospectIds (C22; amended IB-41).** Without it the behaviour is as above. With it the named prospects are read first as Assign Target reads them: unknown 404/4101, not ACCEPTED or archived 409/4103, already holding an open target 409/4111; the caller's visibility of the prospect is not consulted, as in Assign Target. A malformed, blank, repeated-id or oversized (over 100) list is 400/0001. For a **Sales Head or a Super Admin** the options then remain their whole scope of section 2 whatever the named prospects' creators are: they are exempt from C22 and may give an Executive-created prospect to any eligible Manager or Executive in their scope. For a **Sales Manager** the options are the intersection of what each named prospect allows. A prospect created by a Sales Executive who still owns it (created\_by equals owner\_user\_id and the creator is a Sales Executive) allows only that Executive, provided the Executive is in the caller's scope and eligible; otherwise it allows nobody. Any other prospect allows the normal list of section 2. Two bound prospects with different creators therefore leave a Manager an empty list. Once ownership has moved (a deactivation transfer, a reassignment, Assign Prospect Owner) the prospect is no longer bound. Assign Target enforces the same rule authoritatively (409/4123 for a Sales Manager only).

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  items: Array<{
    userId: string;
    displayName: string;
    employeeCode: string | null;
    positionCode: string | null; // SALES_HEAD, SALES_MANAGER or SALES_EXECUTIVE
  }>;
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; meta: { page: number; limit: number; total: number; evaluatedAt: string } }
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "items": [
      { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30001", "displayName": "Asha Example", "employeeCode": "EMP-2001", "positionCode": "SALES_EXECUTIVE" }
    ]
  },
  "meta": { "page": 1, "limit": 20, "total": 1, "evaluatedAt": "2026-10-30T12:30:00.000Z" }
}
```

## 9\. Concurrency, transaction and replay

Read only: one READ COMMITTED unit of work, no NOLOCK, no business writes, no replay ledger. Authority is current; a previously read list is advisory and Assign Target rechecks the assignee (422/4106).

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
| 4101 | 404 | Prospect not found (a named prospectId is unknown) |

Business permission denial stays 403, temporary dependencies stay 503, and resource existence is not disclosed before entry authority. Every code is documented in Swagger as an appCode enum with one example per status.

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

### HTTP 429 / 4108

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "4108",
  "message": "Sales CRM rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 4107

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "4107",
  "message": "Sales CRM temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: reads 120/IP and 60/user per 60 seconds. Query at most 100 characters of search. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

Read only; no business audit event. Names and employee codes are returned only to callers who hold the assign authority; they are never logged. No notification.

## 14\. Frontend behaviour

Use as the assignee selector of Assign Target; pass the selected prospect ids as prospectIds so that, for a Sales Manager, an Executive-created prospect offers only its creator (a Sales Head or Super Admin is offered their whole scope); search as the user types and page. Treat the list as advisory: show 4106 or 4123 from Assign Target as a reason to refresh it.

## 15\. Acceptance tests

Super Admin sees any eligible Head, Manager or Executive; a Head only their downline Managers and Executives; a Manager only Executives in their downline and never themself; an Executive 403/2008; search by name and employee code; paging and empty-page total; unknown, repeated or blank parameters 400/0001; rate limit 429/4108; with prospectIds: for a Sales Manager an Executive-created prospect offers only its creator, a mixed batch offers the intersection, two creators offer nobody, a creator outside the Manager's scope offers nobody, a moved prospect offers the normal list; for a Sales Head and a Super Admin an Executive-created prospect (and a mixed batch) offers their whole scope (IB-41); unknown prospect 404/4101, not accepted or archived 409/4103, open target 409/4111, a malformed or oversized list 400/0001.

## 16\. Release dependencies and references

Follows the assignee rule of Assign Target 3.5.11.13. Decision record docs/decisions/2026-10-31-my-page.md (M7, C22). Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: the "My Page amendments (2026-10-31)" and "Amendment 2026-11-01" sections are folded into the body: Heads are eligible for a Super Admin (M7), the optional prospectIds parameter and its 404/4101, 409/4103 and 409/4111 answers (C22).

2026-12-06 (IB-41): the prospectIds restriction (C22) applies to a Sales Manager only; a Sales Head and a Super Admin are exempt and are offered their whole scope (D1-D3).
