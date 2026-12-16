---
pageId: "136282140"
title: "3.5.12.6. Bulk Approve Prospect Requests API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-31T21:04:30.448Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/136282140/3.5.12.6.+Bulk+Approve+Prospect+Requests+API+Specification"
parentId: "117899460"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.12. Approvals API Index"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.12.6. Bulk Approve Prospect Requests API Specification

**Approved design — October 30, 2026 (PO decisions of the Sales Pipeline phase 1, docs/decisions/2026-10-29-sales-pipeline-phase-1.md). Implemented on local branch feat/sales-pipeline; local validation only, not pushed, not deployed.** Added to the Approvals API index as 3.5.12.6 (new in the Sales Pipeline phase 1). It decides each request with the rules of Approve Prospect Request (3.5.12.3). Publication is not code, migration, seed, CI or deployment evidence.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.12.6 Bulk Approve Prospect Requests |
| Method / path | POST /api/v1/approvals/bulk-approve |
| Exposure | PUBLIC HTTP; authenticated, BUILT (local branch feat/sales-pipeline) |
| Owner | Approvals |
| Consumer | Sales Pipeline frontend (approvals list) |

Approves up to 50 pending prospect review requests in one call. Each request is decided on its own; one that cannot be approved is reported as skipped and does not affect the others.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. APPROVAL.DECIDE at PLATFORM scope with fresh MFA (403/2008, 403/2009), decided before the body or any header is read. For each request the caller must be its assigned reviewer whose routing still resolves to them, or the actual Super Admin, who may decide any request; the maker of a request can never decide it. A request the caller may not decide is skipped with the code Approve would have answered.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| Idempotency-Key | Required, 1-100 ASCII \[A-Za-z0-9.\_:-\]; missing 428/5010; malformed 400/0001 |
| X-Approval-Version | Not used: each item carries its own ap1 token in the body |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

No path or query parameter. Unknown fields, an empty list, more than 50 items, a repeated request id, a malformed ap1 token and a note over 500 characters are 400/0001.

```typescript
type RequestDto = {
  items: { approvalRequestId: string; approvalVersion: string }[]; // 1-50 distinct requests; the ap1 token of each Get
  reviewNote?: string | null; // at most 500, trimmed, recorded on every decision
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/approvals/bulk-approve
Authorization: Bearer <access-token>
Idempotency-Key: bulk-approve-001
Content-Type: application/json
```

```json
{
  "items": [
    { "approvalRequestId": "7ed1b478-f3d8-466f-9216-3e10eaa34001", "approvalVersion": "ap1.HSQ-ccDpIk9ghwEsKMRWclu_FPKGQKkiK4Kbepr-MAs" },
    { "approvalRequestId": "7ed1b478-f3d8-466f-9216-3e10eaa34002", "approvalVersion": "ap1.HSQ-ccDpIk9ghwEsKMRWclu_FPKGQKkiK4Kbepr-MAs" }
  ],
  "reviewNote": null
}
```

## 6\. Business rules and processing

After the entry checks, each item runs in order through the Approve Prospect Request path in its own transaction: discovery and authority, the canonical gates, the ap1 version and the frozen subject, current routing, then in one unit of work the request becomes APPROVED, the prospect ACCEPTED with its proposed owner activated (an ineligible owner is 422/4106 and that item changes nothing), the decision, ownership history, Audit and the maker's notification. The call is not all-or-nothing and is 200 once admitted, whatever the items' outcomes.

An item that fails with an application error is skipped with that error's appCode and message (for example 5001 not found or not the caller's, 5002 already decided, 5003 own request, 5011 stale version, 5012 routing changed, 4106 owner not eligible); an unexpected failure fails the whole call with 500/0000 (items already approved stay approved and a retry replays them). Items are decided in the order given.

**Request types.** Only PROSPECT\_CREATE requests are approved in bulk. A request of requestType TARGET\_REASSIGNMENT (My Page, an Executive's request to hand a target to a colleague) is decided one at a time through 3.5.12.3: when the caller could decide it, the item is reported in skipped with appCode 5016 and the message "This approval request type cannot be approved in bulk", and nothing about the request changes. 5016 is a per-item outcome only and never the status of the call.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  approved: { approvalRequestId: string; prospectId: string; approvalVersion: string; replayed: boolean }[];
  skipped: { approvalRequestId: string; appCode: string; message: string }[];
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Bulk Approve Prospect Requests completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "approved": [
      { "approvalRequestId": "7ed1b478-f3d8-466f-9216-3e10eaa34001", "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001", "approvalVersion": "ap1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "replayed": false }
    ],
    "skipped": [
      { "approvalRequestId": "7ed1b478-f3d8-466f-9216-3e10eaa34002", "appCode": "5011", "message": "Approval state changed; refresh and retry" }
    ]
  }
}
```

## 9\. Concurrency, transaction and replay

Each item uses the locks, conditional writes and fencing of Approve Prospect Request. The ledger key of an item is derived from the batch Idempotency-Key and the request id, so a retry of the same call replays the items already approved (replayed: true, with their recorded approvalVersion) and decides the rest; an item whose key was used for another body is skipped with 5015.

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
| 5010 | 428 | Required Approval request precondition is missing |
| 5013 | 503 | Approvals temporarily unavailable |
| 5014 | 429 | Approval rate limit exceeded |
| 5016 | 409 | This approval request type cannot be approved in bulk |

Per-item codes appear in skipped and use the table of Approve Prospect Request (3.5.12.3): 5001, 5002, 5003, 5011, 5012, 5015, 4106 and 2009 when the MFA window ends mid-batch.

Per-item code 5016 (409) is added by My Page for a TARGET\_REASSIGNMENT request, which is not bulk-approvable. A TARGET\_REASSIGNMENT request that the caller is neither assigned to nor entitled to decide as Super Admin is left to the single-request approval and is skipped with the code it answers (for example 5001, or 5003 for the maker).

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

The route has its own SQL budget (mutations 60/IP and 20/user per 60 seconds, 429/5014; limiter down 503/5013), counted once per call by the decision guard, not per item. Body at most 32 KiB; at most 50 items.

## 13\. Audit, notification and PII

Each approved item publishes the events of Approve Prospect Request (APPROVAL\_APPROVED, PROSPECT\_ACCEPTED, PROSPECT\_OWNER\_ASSIGNED where an owner is activated) and queues the maker's APPROVAL\_APPROVED notice; a skipped item writes nothing. The review note is stored only on the decision row, never in Audit, logs or notices.

## 14\. Frontend behaviour

Send the ap1 token of each row from the last read. Show the approved rows as done and the skipped rows with their message; refresh and review skipped 5011 and 5012 rows individually. Retry the whole call with the same Idempotency-Key after a network failure.

## 15\. Acceptance tests

Three requests, one with a stale version and one unknown: two approved, two skipped with 5011 and 5001, prospects accepted; retry with the same key replays the approved items; a request the caller made while holding APPROVAL.DECIDE is skipped with 5003, and a caller without APPROVAL.DECIDE is refused 403/2008 for the whole call; entry authority and MFA before the body (403/2008, 403/2009); missing key 428/5010; duplicates, an empty list, 51 items, a malformed token, extra fields and a long note 400/0001; the Super Admin approves a request routed to a Head.

## 16\. Release dependencies and references

Uses Approve Prospect Request 3.5.12.3 and Get Approval Request 3.5.12.2 (the ap1 token). The rejection notice and cancellations are unchanged. Local validation, GitHub CI and deployment are distinct.

## Change note (2026-11-01, My Page)

Added the skipped code 5016 for TARGET\_REASSIGNMENT requests (sections 6 and 10). Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.
