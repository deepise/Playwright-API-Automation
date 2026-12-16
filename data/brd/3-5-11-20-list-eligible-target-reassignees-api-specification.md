---
pageId: "137756710"
title: "3.5.11.20. List Eligible Target Reassignees API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-01T04:44:14.277Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137756710/3.5.11.20.+List+Eligible+Target+Reassignees+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.20. List Eligible Target Reassignees API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** Part of the My Page release (PO decisions in docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01; ADR-0063). Added to the Sales CRM API index as 3.5.11.20. The rules below were settled by the PO; nothing on this page is awaiting confirmation.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.20 List Eligible Target Reassignees |
| Method / path | GET /api/v1/sales/targets/{targetId}/eligible-reassignees |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetsController.eligibleReassignees, TargetReassigneeQueryService) |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend (assignee selector of Reassign Target 3.5.11.21 and of the Executive's reassignment request 3.5.11.22) |

Lists the users the caller may name as the new assignee of one target, so the screen offers only valid choices. It follows the assignee rule of M7 and the reassignment rule of M8.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.REASSIGN or SALES\_CRM.TARGET.REASSIGN\_REQUEST at PLATFORM scope (either); no fresh MFA is required for this read (the MFA belongs to Reassign itself, M10). Neither permission held is 403/2008. Grants: REASSIGN to Super Admin, Head and Manager; REASSIGN\_REQUEST to Executive only.

The caller must be able to see the target (M6 as amended by C20): My Page is the caller's own view, so a Head, Manager or Executive may ask only about a target assigned to themself and a Super Admin about any. Otherwise 404/4113 (a downline member's target included).

**Result set (M7, M8).** Active, eligible Sales users, never the caller and never the target's current assignee (M8):

- Super Admin: any Head, Manager or Executive (Heads are no longer excluded, M7).

- Head: Managers and Executives in their downline.

- Manager: Executives in their downline.

- Executive (REASSIGN\_REQUEST): the active Executives who report to the same direct manager as the caller, never the caller and never the current assignee (C9). A Manager or Head is never proposed.

Only a Super Admin can name a Head (M7), including as the target of an approved request.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | No request body |
| If-Match / Idempotency-Key | Not used for a read |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path targetId: UUID; malformed is 400/0001. Repeated, unknown or blank query parameters and any body are 400/0001.

```typescript
interface QueryDto {
  page?: number;   // default 1, max 10000
  limit?: number;  // default 20, max 100
  search?: string; // 1-100, literal case-insensitive match on display name or employee code
}
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/targets/7ed1b478-f3d8-466f-9216-3e10eaa35001/eligible-reassignees?page=1&limit=20&search=asha
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

The target must be OPEN: a COMPLETED or CLOSED target is 409/4115 (M8 blocks reassignment of such a target). For a Head or Manager, a target in Awaiting Payment is also 409/4115, because only a Super Admin may reassign it (M8, C10); a Super Admin gets the M7 list. The list does not apply the Awaiting Payment rule for an Executive (Request Target Reassignment refuses it with 409/4115, C5) or the pending-request rule (a pending request blocks a direct reassignment, 409/4116); the row's allowedActions (3.5.11.15) tells the screen whether to offer the action. The list is advisory: Reassign and Request Target Reassignment recheck the assignee and answer 422/4106 when it is no longer eligible.

One authorized rowset supplies the items and the total before paging; ordered by display name, then user id. An empty page keeps the total. Area is not returned. A provider failure fails the whole read; it never returns an empty or partial list.

Entry order: route quota 429/4108, then the permission (403/2008), path and query validation (400/0001), then the target lookup and visibility (404/4113) and the state (409/4115).

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  items: Array<{
    userId: string;
    displayName: string;
    employeeCode: string | null;
    positionCode: string | null; // SALES_HEAD, SALES_MANAGER or SALES_EXECUTIVE
  }>;   // the UserRefDto of 3.5.11.15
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
      { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30002", "displayName": "Bhavna Example", "employeeCode": "EMP-2002", "positionCode": "SALES_EXECUTIVE" },
      { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30003", "displayName": "Chetan Example", "employeeCode": "EMP-2003", "positionCode": "SALES_MANAGER" }
    ]
  },
  "meta": { "page": 1, "limit": 20, "total": 2, "evaluatedAt": "2026-10-31T12:30:00.000Z" }
}
```

## 9\. Concurrency, transaction and replay

Read only: one READ COMMITTED unit of work, no NOLOCK, no business writes, no replay ledger. Authority is current; a list read earlier is advisory and the write rechecks the assignee (422/4106) and the target version (412/4121).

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
| 4113 | 404 | Target not found |
| 4115 | 409 | This target cannot be changed in its current state |

2009 is not returned (no MFA for this read). 4106 belongs to the writes that consume this list. Business permission denial stays 403, temporary dependencies stay 503, and existence is not disclosed before entry authority. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4115",
  "message": "This target cannot be changed in its current state",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: reads 120/IP and 60/user per 60 seconds, separate per-route bucket. Search at most 100 characters; limit at most 100. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

Read only; no business audit event. Names and employee codes are returned only to callers holding the reassign authority for a target they can see, and are never logged. No notification.

## 14\. Frontend behaviour

Use as the selector of Reassign Target (3.5.11.21) and of the Executive's request (3.5.11.22); search as the user types and page. Treat the list as advisory: show 4106 from the write as a reason to refresh it. Do not call it for a CLOSED or COMPLETED row.

## 15\. Acceptance tests

Super Admin sees any Head, Manager or Executive except the caller and the current assignee; a Head only downline Managers and Executives; a Manager only downline Executives; an Executive only the active Executives under the same direct manager; the caller and current assignee never listed; an inactive user never listed; a user with neither permission 403/2008; target outside visibility (including a downline member's) or unknown 404/4113 with one body; COMPLETED and CLOSED target 409/4115; Head or Manager asking about an Awaiting Payment target 409/4115 while a Super Admin gets the list; search by name and employee code; paging and empty-page total; unknown, repeated or blank parameters and a body 400/0001; rate limit 429/4108; provider failure 503/4107 with no partial list.

## 16\. Release dependencies and references

Decision record docs/decisions/2026-10-31-my-page.md (M6, M7, M8, M9, M10, C5, C9, C10, C20); ADR-0063. Follows the assignee rule of Assign Target 3.5.11.13 as amended by M7 and List Eligible Target Assignees 3.5.11.14. Related: 3.5.11.15 (shared UserRef and row), 3.5.11.21 Reassign Target, 3.5.11.22 Request Target Reassignment. Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view) is folded into section 2; the Executive proposable set is fixed (active Executives under the same direct manager, C9) and the Awaiting Payment answer for a Head or Manager is 409/4115 (C10); the "Default applied" and "PO to confirm" markers are removed; the 4113 and 4115 texts are the published ones.
