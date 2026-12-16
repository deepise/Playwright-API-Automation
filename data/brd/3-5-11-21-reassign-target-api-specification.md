---
pageId: "137691143"
title: "3.5.11.21. Reassign Target API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-06T06:05:37.436Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137691143/3.5.11.21.+Reassign+Target+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.21. Reassign Target API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New in the My Page release (decision M8; ADR-0063; PO rulings of 2026-11-01). The items formerly marked TBC were settled by the PO and are folded into the sections below.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D16).** The shared target row returned by this API gained the additive field prospectStatus (PROSPECT, ACTIVE, ON\_HOLD or LOST), derived from the prospect's stage. Reassign itself is unchanged.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-42), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D18, D19).** The request gained the optional field priority (HIGH, MEDIUM or LOW). Omitted, or equal to the target's current priority, the priority is unchanged; when it differs it is written in the same transaction as the reassignment and TARGET\_REASSIGNED carries fromPriority and toPriority. Any other value is 400/0001. The options come from targetPriorities of Get Prospect Creation Metadata (3.5.4.1). The target's dates and period never change. This replaces the earlier rule that a reassignment never changes the priority.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.21 Reassign Target |
| Method / path | POST /api/v1/sales/targets/{targetId}/reassign |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetCommandsController.reassign, SalesTargetReassignmentService) |
| Owner | Sales CRM |
| Consumer | My Page frontend (Sales Pipeline) |

Moves one OPEN target, with its prospect, to another eligible Sales user directly. In one transaction the target's assignee and the prospect's owner change, a MANUAL\_ASSIGNMENT ownership-history row is written, reassigned\_from\_user\_id and reassigned\_at record the change, and the due date and period stay as they were. The priority stays too, unless the caller sends a different priority (IB-42), which is written in the same transaction. An Executive cannot call it; an Executive asks through Request Target Reassignment (3.5.11.22).

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.REASSIGN with fresh MFA (403/2009 otherwise). Granted to Super Admin, Sales Head and Sales Manager; an Executive is 403/2008 (an Executive holds only REASSIGN\_REQUEST).

Caller scope (C20): My Page is the caller's own view. A Super Admin may reassign any target to any eligible user; a Sales Head or Sales Manager only a target assigned to themself, and only to an assignee in their downline. A target outside the caller's scope, including a downline member's, is 404/4113 (existence is not disclosed). A Sales Executive is 403/2008 and asks through Request Target Reassignment (3.5.11.22).

Assignee rule (decision M7): Super Admin: any Sales Head, Manager or Executive; Head: downline Managers and Executives; Manager: downline Executives; never the caller and never the current assignee (422/4106). Only a Super Admin may assign a target to a Head. A target in Awaiting Payment (OPEN, stage Subscription Requested, payment state SENT) may be reassigned only by a Super Admin (PO, 2026-10-31): a Head or Manager gets 409/4115 (C10). A target On Hold may be reassigned. The target and its prospect always keep one owner (C22 to C24): this API moves both, and Assign Prospect Owner refuses a prospect that holds an open target (409/4124).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| If-Match | Required: the target ETag token (prefix tg1.) from Get Target (3.5.11.17) or an earlier write; missing 428/4104; malformed or repeated 400/0001; stale 412/4121 |
| Idempotency-Key | Not used: the version precondition makes a repeat safe (the second call is 412/4121). |
| Response | ETag: the new tg1. token; Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path targetId: UUID (malformed 400/0001). No query parameter. Unknown body fields are 400/0001.

```typescript
type RequestDto = {
  assigneeUserId: string; // UUID, the new assignee
  reason?: string; // optional, 1-500 characters after trimming; stored on the event row, never logged or audited
  priority?: 'HIGH' | 'MEDIUM' | 'LOW'; // optional (IB-42); the options are targetPriorities of 3.5.4.1; omitted or equal to the current priority leaves it unchanged; any other value 400/0001
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/targets/7ed1b478-f3d8-466f-9216-3e10eaa35001/reassign
Authorization: Bearer <access-token>
If-Match: tg1.3
Content-Type: application/json
```

```json
{
  "assigneeUserId": "7ed1b478-f3d8-466f-9216-3e10eaa30002",
  "reason": "Executive on leave",
  "priority": "HIGH"
}
```

## 6\. Business rules and processing

Validation order (2026-11-01, G3): entry guard (route quota 429/4108, then SALES\_CRM.TARGET.REASSIGN and the Super Admin, Head or Manager path 403/2008, then fresh MFA 403/2009), body shape 400/0001, If-Match 428/4104, handler body rules, then, under the locks: target exists in scope (404/4113); status OPEN (a COMPLETED or CLOSED target is 409/4115); then the version (412/4121); no pending reassignment request for the target (409/4116: a pending Executive request blocks a direct reassignment); Awaiting Payment only by a Super Admin (409/4115 for anyone else); assignee eligible and not the current assignee (422/4106).

In one unit of work: sales\_targets.assignee, reassigned\_from\_user\_id, reassigned\_at and the row version change; the prospect's owner changes through the Assign Prospect Owner write (a MANUAL\_ASSIGNMENT ownership-history row and PROSPECT\_OWNER\_ASSIGNED); a REASSIGNED row (from\_user\_id, to\_user\_id, actor\_user\_id, reason) is appended to sales\_target\_events; TARGET\_REASSIGNED is published. When the request carries a priority different from the current one (IB-42, D19), sales\_targets.priority is changed in the same unit of work, for every caller who may reassign (Super Admin, Sales Head, Sales Manager); a refused reassignment changes no priority. Dates, period, stage and payment state are unchanged.

## 7\. Response DTO and field semantics

```typescript
type DataDto = TargetRowDto; // the shared row of 3.5.11.15 and 3.5.11.17, after the change, including allowedActions; version is the new tg1. token, also in the ETag header
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

Row shape (2026-11-01, G2): the success response is the same target row as Get Target Details (3.5.11.17), including allowedActions for the caller on the target as left by the command, built once by buildTargetRow (target-row.ts). The row carries no reassignedAt (Get Target Details still has it); reassignedFrom is the previous assignee. The row also carries prospectStatus, next to stage (added 2026-12-06, IB-51 D16: PROSPECT, ACTIVE, ON\_HOLD or LOST, derived from the stage). No visibility scope is applied to the response row, so a Head or Manager who reassigned the target away still receives it.

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "targetId": "7ed1b478-f3d8-466f-9216-3e10eaa35001",
    "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
    "bankName": "Example Co-operative Bank",
    "tenantCode": "TEN-1001",
    "city": "Pune",
    "state": "Maharashtra",
    "stage": { "code": "PROPOSAL_SENT", "label": "Proposal Sent" },
    "prospectStatus": "PROSPECT",
    "targetStatus": "OPEN",
    "displayStatus": "ON_TRACK",
    "priority": "HIGH",
    "name": "Q3 urban banks push",
    "periodType": "QUARTERLY",
    "periodLabel": "Q3 2026",
    "periodStart": "2026-10-01",
    "dueDate": "2026-12-31",
    "assignee": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30002", "displayName": "Ravi Example", "employeeCode": "EMP-2002", "positionCode": "SALES_EXECUTIVE" },
    "reassignedFrom": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30001", "displayName": "Asha Example", "employeeCode": "EMP-2001", "positionCode": "SALES_EXECUTIVE" },
    "pendingReassignment": null,
    "paymentState": "NOT_SENT",
    "paymentSentAt": null,
    "allowedActions": [],
    "version": "tg1.4"
  }
}
```

## 9\. Concurrency, transaction and replay

READ COMMITTED SQL unit of work, no NOLOCK, no provider I/O while locks are held. Locks follow the published canonical order: security gates of the affected users (previous and new assignee), the reporting hierarchy, then the Sales CRM target and prospect gate and owner gates, then the Approvals request gate (to read the pending-request state). The target version is a conditional write; the filtered unique index keeps one OPEN target per prospect. The durable Audit handoff shares the unit of work. No replay ledger: a repeat after success fails the version check (412/4121).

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
| 4106 | 422 | Proposed Sales owner is not eligible |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4113 | 404 | Target not found |
| 4115 | 409 | This target cannot be changed in its current state |
| 4116 | 409 | A reassignment request is already pending for this target |
| 4121 | 412 | Target state changed; refresh and retry |

Business permission denial stays 403, temporary dependencies stay 503, and resource existence is not disclosed before entry authority. Codes 4113-4121 are the Sales CRM range 4100-4199 allocated by the 2026-10-31 record; the messages are the published texts of docs/blueprint/error-codes.md. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

### HTTP 409 / 4116

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4116",
  "message": "A reassignment request is already pending for this target",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 412 / 4121

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "4121",
  "message": "Target state changed; refresh and retry",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: mutations 60/IP and 20/user per 60 seconds, separate per-route bucket. Body at most 32 KiB. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

TARGET\_REASSIGNED (category SALES\_CRM, resource SALES\_PROSPECT) with targetId, prospectId, tenantId, fromUserId, toUserId and the actor, plus fromPriority and toPriority only when the priority changed (IB-42); never the reason text or the bank name. PROSPECT\_OWNER\_ASSIGNED is published for the owner change. A pending reassignment request cannot exist here (4116). Refusals on this protected write publish DENIED/FAILED as the module's existing pattern does. Logs: warn on a store outage; never the reason. No notification is sent by this call.

**Refused-write audit (2026-11-01, G4, C25).** A refused write is audited with result DENIED (FAILED for the 4107 outage) as TARGET\_COMMAND\_REFUSED (resource type SALES\_TARGET), written after the refusing transaction rolled back, in its own short outbox insert (@AuditRefusal, SalesCrmRefusalAuditInterceptor); it never changes the business answer. Metadata is ids, counts and the operation only (operation, targetId, prospectCount), never a name, reason text, bank detail or personal field. failure.reasonCode is one of a closed list of 16 codes covering 4101, 4105-4107, 4110, 4113-4124, 4133 and the path refusal: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE, STALE\_VERSION, TARGET\_NOT\_CHANGEABLE, STAGE\_TRANSITION\_NOT\_ALLOWED, REASSIGNMENT\_PENDING, ASSIGNEE\_NOT\_ELIGIBLE, NO\_ELIGIBLE\_REVIEWER, PAYMENT\_DETAILS\_NOT\_SENDABLE, PAYMENT\_NOT\_SENT, PAYMENT\_ALREADY\_CONFIRMED, ORGANISATION\_DETAILS\_NOT\_CONFIGURED, CREATOR\_MUST\_RECEIVE\_TARGET, CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET, DEPENDENCY\_UNAVAILABLE. Permission and fresh-MFA refusals stay audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated; 400/0001, 428 and 429 are not audited.

## 14\. Frontend behaviour

Offer the assignees of List Eligible Target Reassignees (3.5.11.20). Show a Priority dropdown between Assign To and Reason, filled from targetPriorities of Get Prospect Creation Metadata (3.5.4.1), never hardcoded, with the target's current priority pre-selected; send priority only when the user picks a different value. Send the ETag of the last read target as If-Match; on 4121 reload the target and retry. Show 4116 as 'a reassignment request is waiting for a decision' and 4106 as a reason to refresh the list. Show the action only when allowedActions contains REASSIGN (hidden for an Executive and, for a Head or Manager, on an Awaiting Payment target).

## 15\. Acceptance tests

Super Admin reassigns to a Head, Manager and Executive; a Head only within the downline (a Head naming a Head 4106); a Manager only to an own-downline Executive; the caller and the current assignee 4106; an Executive 403/2008; stale MFA 403/2009 before the body; Awaiting Payment by a Head or Manager 409/4115 and by a Super Admin succeeds; On Hold succeeds; COMPLETED or CLOSED 409/4115; pending request 409/4116; missing If-Match 428/4104; stale If-Match 412/4121; target not assigned to the Head or Manager (a downline member's target included) 404/4113; one transaction (owner, ownership history, target columns, event, audit all or nothing); dates and period unchanged; priority unchanged when omitted or equal; a Manager changes HIGH to LOW while distributing to an Executive, the priority is LOW afterwards, the dates are kept and TARGET\_REASSIGNED carries fromPriority HIGH and toPriority LOW (IB-42); an unknown priority such as URGENT 400/0001 and nothing changes; unknown fields and a reason over 500 characters 400/0001; rate limit 429/4108; no reason or id in logs.

## 16\. Release dependencies and references

Uses Assign Prospect Owner 3.5.11.10 (ownership write), Get Target Details 3.5.11.17 (ETag), List Eligible Target Reassignees 3.5.11.20, Request Target Reassignment 3.5.11.22 and the data model 3.6.11.6 and 3.6.11.7. Decision record docs/decisions/2026-10-31-my-page.md (M7, M8, C10, C20, C22 to C24). Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view) and the former section 17 (items to be confirmed) are folded into the body: reason optional 1-500; no Idempotency-Key; no notification; a Head or Manager gets 409/4115 (not 403/2008) for an Awaiting Payment target; the response is the command row; the error texts are the published ones.

2026-11-01 (My Page gap review, docs/decisions/2026-10-31-my-page.md G2, G3, G4, C25): the success response is now the shared target row of 3.5.11.17 with allowedActions and no reassignedAt (no visibility scope on the response); the validation order is entry guard, body 400/0001, If-Match 428/4104, handler body rules, version 412/4121; refused writes are audited as TARGET\_COMMAND\_REFUSED.
