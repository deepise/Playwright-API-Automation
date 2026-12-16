---
pageId: "137691187"
title: "3.5.11.22. Request Target Reassignment API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-01T18:11:35.949Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137691187/3.5.11.22.+Request+Target+Reassignment+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.22. Request Target Reassignment API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New in the My Page release (decision M9; ADR-0064; PO rulings of 2026-11-01). The items formerly marked TBC were settled by the PO and are folded into the sections below.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.22 Request Target Reassignment |
| Method / path | POST /api/v1/sales/targets/{targetId}/reassignment-requests |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetRequestsController.requestReassignment, TargetReassignmentRequestService) |
| Owner | Sales CRM (opens a request through the Approvals-owned submission port) |
| Consumer | My Page frontend (Sales Executive) |

An Executive asks for one of their own OPEN targets to move to another assignee. The call creates an Approvals request of the new type TARGET\_REASSIGNMENT naming the target, the proposed assignee and a reason. Nothing changes on the target until the request is approved. Approvals has no generic creation API; Sales CRM submits through the Approvals port.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.REASSIGN\_REQUEST, held by the Sales Executive only; a Super Admin, Head or Manager is 403/2008 (they use Reassign Target 3.5.11.21). The target must be assigned to the caller (C20); any other target, including another user's, is 404/4113. No fresh MFA (decision M10).

Proposed assignee (C9): an active Sales Executive who reports to the same direct manager as the caller, never the caller and never the current assignee (422/4106). The list is offered by List Eligible Target Reassignees (3.5.11.20).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| If-Match / Idempotency-Key | Not used (C15): the one-pending-request rule 409/4116 prevents a duplicate |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path targetId: UUID. No query parameter. Unknown body fields are 400/0001.

```typescript
type RequestDto = {
  assigneeUserId: string; // UUID, the proposed new assignee
  reason: string; // required, 1-500 characters after trimming; never logged or audited
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/targets/7ed1b478-f3d8-466f-9216-3e10eaa35001/reassignment-requests
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "assigneeUserId": "7ed1b478-f3d8-466f-9216-3e10eaa30003",
  "reason": "The bank is in a region my colleague covers"
}
```

## 6\. Business rules and processing

Validation order (2026-11-01, G3): entry guard (route quota 429/4108, then SALES\_CRM.TARGET.REASSIGN\_REQUEST and the Executive path 403/2008), then the path and body shape 400/0001 (this route takes no If-Match, so there is no 428/4104 step), then the handler rules: the target exists and is the caller's (404/4113); status OPEN and not Awaiting Payment (COMPLETED, CLOSED or Awaiting Payment is 409/4115, C5); no pending reassignment request for the target (409/4116, one pending request per target); proposed assignee eligible (422/4106); a reviewer can be resolved (409/4110).

**Reviewer routing.** The reviewer is the Executive's direct reporting manager; when the Executive reports to a Head, or the manager is ineligible, the Head. A Super Admin may also decide. Approvals recomputes the reviewer at decision time under its gates; a different or unavailable reviewer is 409/5012 on the decision. When no reviewer can be resolved at submission nothing is stored and the answer is 409/4110 (C14).

**Effects.** Submission: an approval request (type TARGET\_REASSIGNMENT, subject the target's prospect id, status PENDING) is stored in Approvals; Sales CRM stores the proposed assignee and the reason in its own table sales\_target\_reassignment\_requests (C1); the target row then shows pendingReassignment while the request is open; TARGET\_REASSIGNMENT\_REQUESTED is published (audit) and the Approvals relay sends the reviewer the notification type TARGET\_REASSIGNMENT\_REQUESTED (EMAIL and IN\_APP, C18) instead of APPROVAL\_REQUESTED. The target, owner, stage and dates are unchanged.

**Approve** (Approvals decide, 3.5.12.3): in the deciding transaction Approvals calls the Sales CRM-owned TARGET\_REASSIGNMENT\_PORT, which applies exactly the Reassign Target change of 3.5.11.21 (assignee and prospect owner change, MANUAL\_ASSIGNMENT history row, reassigned\_from\_user\_id, reassigned\_at, a REASSIGNED event; dates and priority stay). **Reject:** the target is unchanged. Both approval and rejection notify the requester through the existing Notifications relay (APPROVAL\_APPROVED, APPROVAL\_REJECTED). A TARGET\_REASSIGNMENT request is approved one at a time: Bulk Approve refuses it with 409/5016. An approval that can no longer apply (the target is no longer OPEN, or the proposed assignee is no longer eligible) answers 409/4115 or 422/4106 and leaves the request pending so it can be rejected (C14).

**Approvals APIs.** List Approval Requests (3.5.12.1) and Get Approval Request (3.5.12.2) return TARGET\_REASSIGNMENT requests beside PROSPECT\_CREATE ones, filterable by type, with the subject projected as the target (targetId, bank name, tenant code, current and proposed assignee) and the submitter's reason; a reviewer sees only requests routed to them (a Manager's APPROVAL.DECIDE is limited to requests routed to them; a Super Admin sees all). Decide (3.5.12.3) approves or rejects with the Approvals preconditions (X-Approval-Version and Idempotency-Key: 5010, stale 5011, key reuse 5015) and the checks 5001, 5002 (already decided or cancelled), 5003 (the submitter cannot review) and 5012. A pending request is cancelled when the target closes, completes, reopens or is transferred (by a user deactivation, 3.5.11.I1) (C14).

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  approvalRequestId: string; // Approvals request id
  status: 'PENDING';
  proposedAssignee: { userId: string; displayName: string; employeeCode: string | null; positionCode: string | null };
};
interface ResponseDto { httpStatus: 201; message: string; traceId: string; data: DataDto }
```

## 8\. Success JSON

```json
{
  "httpStatus": 201,
  "message": "Created",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "approvalRequestId": "7ed1b478-f3d8-466f-9216-3e10eaa38001",
    "status": "PENDING",
    "proposedAssignee": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30003", "displayName": "Meera Example", "employeeCode": "EMP-2003", "positionCode": "SALES_EXECUTIVE" }
  }
}
```

## 9\. Concurrency, transaction and replay

READ COMMITTED SQL unit of work, no NOLOCK, no provider I/O while locks are held. Locks in the canonical order: security gates of the caller, the proposed assignee and the reviewer, the reporting hierarchy, the Sales CRM target and prospect gate, then the Approvals request gate. A filtered unique index (one pending request per target) enforces 4116 under a race. Request, subject link and audit handoff commit together; the notification relay runs after commit. No replay ledger.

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
| 4106 | 422 | Proposed Sales owner is not eligible |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4113 | 404 | Target not found |
| 4115 | 409 | This target cannot be changed in its current state |
| 4116 | 409 | A reassignment request is already pending for this target |
| 4110 | 409 | No eligible prospect reviewer is available |

Business permission denial stays 403, temporary dependencies stay 503, and resource existence is not disclosed before entry authority. MFA is not required, so 2009 is not returned. Every code is documented in Swagger as an appCode enum with one example per status.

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

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: mutations 60/IP and 20/user per 60 seconds, separate per-route bucket. Body at most 32 KiB. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

TARGET\_REASSIGNMENT\_REQUESTED (category SALES\_CRM, resource SALES\_PROSPECT) with targetId, prospectId, tenantId, proposedAssigneeUserId, requestId and the actor; never the reason. Approvals publishes its own submission and decision events. The decision (approve or reject) and the applied REASSIGNED change are audited by their own owners. Notifications: the reviewer receives TARGET\_REASSIGNMENT\_REQUESTED on submission, the requester receives the approved or rejected notice (C18). Logs never carry the reason.

**Refused-write audit (2026-11-01, G4, C25).** A refused write is audited with result DENIED (FAILED for the 4107 outage) as TARGET\_COMMAND\_REFUSED (resource type SALES\_TARGET), written after the refusing transaction rolled back, in its own short outbox insert (@AuditRefusal, SalesCrmRefusalAuditInterceptor); it never changes the business answer. Metadata is ids, counts and the operation only (operation, targetId, prospectCount), never a name, reason text, bank detail or personal field. failure.reasonCode is one of a closed list of 16 codes covering 4101, 4105-4107, 4110, 4113-4124, 4133 and the path refusal: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE, STALE\_VERSION, TARGET\_NOT\_CHANGEABLE, STAGE\_TRANSITION\_NOT\_ALLOWED, REASSIGNMENT\_PENDING, ASSIGNEE\_NOT\_ELIGIBLE, NO\_ELIGIBLE\_REVIEWER, PAYMENT\_DETAILS\_NOT\_SENDABLE, PAYMENT\_NOT\_SENT, PAYMENT\_ALREADY\_CONFIRMED, ORGANISATION\_DETAILS\_NOT\_CONFIGURED, CREATOR\_MUST\_RECEIVE\_TARGET, CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET, DEPENDENCY\_UNAVAILABLE. Permission and fresh-MFA refusals stay audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated; 400/0001, 428 and 429 are not audited.

## 14\. Frontend behaviour

Show the action to an Executive on their own OPEN target without a pending request; load assignees from 3.5.11.20. After success show the target as 'reassignment requested' (pendingReassignment) and disable the action; show 4116 as 'a request is already waiting'. Direct Reassign is not offered to an Executive.

## 15\. Acceptance tests

An Executive requests for own target: request PENDING, reviewer routed to the direct manager (Head when reporting to a Head or manager ineligible), target unchanged, pendingReassignment shown, event audited; another user's target 404/4113; Head, Manager and Super Admin 403/2008; second request 409/4116 and race safe; COMPLETED, CLOSED or Awaiting Payment 409/4115; ineligible, same or self assignee 422/4106; nobody to review 409/4110; Approvals list and get show the request to the routed reviewer and Super Admin only; approve applies the reassignment in the deciding transaction; an approval that cannot apply answers 4115 or 4106 and stays pending; reject leaves the target unchanged and notifies the requester; the submitter cannot decide (5003); bulk approve refuses it 5016; a direct Reassign while pending is 4116; closing, reopening, completing or transferring the target cancels the request; no reason in logs; rate limit 429/4108.

## 16\. Release dependencies and references

Uses Reassign Target 3.5.11.21 (the applied change), List Eligible Target Reassignees 3.5.11.20, Approvals 3.5.12.1, 3.5.12.2, 3.5.12.3, TARGET\_REASSIGNMENT\_PORT and ADR-0064. Decision record docs/decisions/2026-10-31-my-page.md (M9, C1, C5, C9, C14, C15, C18, C20). Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view) and the former section 17 (items to be confirmed) are folded into the body: reason required; no reviewer 409/4110; Executive proposal scope fixed (C9); an Awaiting Payment target is refused 409/4115 (C5); pending request cancelled on close, completion, reopen and transfer; approval and rejection both notify the requester; reviewer notified with TARGET\_REASSIGNMENT\_REQUESTED; response is approvalRequestId, status, proposedAssignee.

## Change note (2026-11-01, My Page C27)

Where this page or the pages it links say the requester's outcome notices keep the existing APPROVAL\_APPROVED and APPROVAL\_REJECTED types, that is superseded: the requester is notified of an approved or rejected reassignment request by TARGET\_REASSIGNMENT\_APPROVED or TARGET\_REASSIGNMENT\_REJECTED (3.7.7.17, 3.7.7.18), with the bank name, the new assignee's name (approval only) and the request reference. The request, response and error contracts of this API do not change. Implemented on local branch feat/my-page; local validation only.

## Change note (2026-11-01, My Page gap review)

2026-11-01 (docs/decisions/2026-10-31-my-page.md G2, G3, G4, C25): the response keeps its own shape (approvalRequestId, status, proposedAssignee, 201); it is not the shared target row that Update Stage, Reopen, Reassign and Confirm Payment now answer. The validation order is stated in section 6; refused writes are audited as TARGET\_COMMAND\_REFUSED (section 13).
