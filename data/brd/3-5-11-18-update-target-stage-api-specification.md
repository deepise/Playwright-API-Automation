---
pageId: "137789473"
title: "3.5.11.18. Update Target Stage API Specification"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-12-06T04:31:06.711Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137789473/3.5.11.18.+Update+Target+Stage+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.18. Update Target Stage API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** Part of the My Page release (PO decisions in docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01; ADR-0063). Added to the Sales CRM API index as 3.5.11.18. The rules below were settled by the PO; nothing on this page is awaiting confirmation.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D13, D14).** There is a new eleventh stage SUBSCRIBED between SUBSCRIPTION\_REQUESTED and LIVE. Update Target Stage cannot move a target into SUBSCRIBED, LIVE or NEW, and cannot move one out of SUBSCRIBED, LIVE, LOST or REJECTED (409/4114). SUBSCRIBED is reached only by Confirm Payment (3.5.11.24) and LIVE only when the bank's HR Admin first signs in. allowedNextStages is empty from Subscribed. Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.18 Update Target Stage |
| Method / path | POST /api/v1/sales/targets/{targetId}/stage |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetCommandsController.updateStage, SalesTargetStageService) |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend (My Page stage control) |

Moves the bank of one target through the sales stages: forward, to Lost, On Hold or Rejected with a reason, or resuming from On Hold. It never reaches Subscribed or Live: Subscribed is reached only by Confirm Payment (3.5.11.24, M12) and Live only when the bank's HR Admin first signs in (IB-51). The stage is stored once, on the prospect (sales\_prospects.sales\_stage); a target has no stage of its own.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.UPDATE\_STAGE at PLATFORM scope; no fresh MFA (M10). Missing permission is 403/2008. Grants: Super Admin, Head, Manager and Executive.

Scope (M6 as amended by C20): My Page is the caller's own view. A Head, Manager or Executive may change only a target assigned to themself; a Super Admin any. A target outside the caller's scope, including a downline member's, is 404/4113 (existence not disclosed).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| If-Match | Required: the tg1. row version from 3.5.11.15, 3.5.11.17 or a previous write; missing 428/4104; malformed or repeated 400/0001; stale 412/4121 |
| Idempotency-Key | Not used (the record specifies If-Match only; a repeated move is refused by the transition rule and by the version) |
| Response | ETag: the new tg1. token; Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path targetId: UUID. No query parameter. Unknown body fields are 400/0001.

```typescript
type RequestDto = {
  toStage: 'CONTACTED' | 'DEMO_REQUESTED' | 'PROPOSAL_SENT' | 'UNDER_NEGOTIATION'
         | 'SUBSCRIPTION_REQUESTED' | 'LOST' | 'ON_HOLD' | 'REJECTED' | 'NEW'; // any code of M1; the rules below decide
  reason?: string; // 1-500 characters, trimmed; required for LOST, ON_HOLD and REJECTED
};
```

An unknown stage code, a missing reason for LOST, ON\_HOLD or REJECTED, a blank or over-long reason, or a reason sent with another target stage is 400/0001 (C11). A toStage that is a known code but not allowed (including SUBSCRIBED, LIVE, NEW and the current stage) is 409/4114.

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/targets/7ed1b478-f3d8-466f-9216-3e10eaa35001/stage
Authorization: Bearer <access-token>
If-Match: tg1.AbCdEf123
Content-Type: application/json
```

```json
{
  "toStage": "ON_HOLD",
  "reason": "Bank board meeting postponed to January"
}
```

## 6\. Business rules and processing

**Transitions (M2, amended IB-51).** Pipeline order: NEW, CONTACTED, DEMO\_REQUESTED, PROPOSAL\_SENT, UNDER\_NEGOTIATION, SUBSCRIPTION\_REQUESTED, SUBSCRIBED, LIVE (11 stages with LOST, ON\_HOLD and REJECTED). Only CONTACTED to SUBSCRIPTION\_REQUESTED are ever a toStage of a forward move.

- Forward moves go to any later stage up to SUBSCRIPTION\_REQUESTED (stages may be skipped, PO-settled); never backwards and never to the same stage.

- SUBSCRIBED, LIVE and NEW are never accepted as a toStage: 409/4114. Subscribed is reached only by Confirm Payment and Live only by the bank HR Admin's first sign-in; the rule also refuses any move out of SUBSCRIBED, LIVE, LOST or REJECTED (409/4114; allowedNextStages is empty from them).

- From any stage before Subscribed, a target may move to LOST, ON\_HOLD or REJECTED with a required reason of 1-500 characters. Once Subscribed or Live none of the three is possible (the target is COMPLETED, so the state check answers 409/4115 first).

- ON\_HOLD keeps the target OPEN. It may resume to the stage it was held at (the fromStage of the latest STAGE\_CHANGED event into the hold) or any later forward stage up to SUBSCRIPTION\_REQUESTED; no earlier stage from ON\_HOLD. From ON\_HOLD the target may also move to LOST or REJECTED.

- LOST and REJECTED close the target (status CLOSED, closed\_at set), cancel a pending reassignment request and are final for that target. The prospect returns to the backlog (accepted, unarchived, no open target) keeping its LOST or REJECTED stage and its owner; Assign Target (3.5.11.13) on such a prospect resets the stage to NEW (the PO kept this restart at NEW).

- Moving out of SUBSCRIPTION\_REQUESTED while payment state is SENT (to ON\_HOLD, LOST or REJECTED) is allowed by M2 and leaves the payment state unchanged; the row is shown as Awaiting Payment only while the stage is SUBSCRIPTION\_REQUESTED.

**Target state.** A COMPLETED or CLOSED target is refused with 409/4115. A target with a pending reassignment request may still change stage (the request is cancelled only by close, completion, reopening or transfer).

**Derived display status after the move (M4 as amended 2026-11-02).** Returned in the row, first match wins: COMPLETED; CLOSED; ON\_HOLD (OPEN and the prospect stage is ON\_HOLD); OVERDUE (OPEN and India today after the period end, whatever the stage); AWAITING\_PAYMENT (OPEN, SUBSCRIPTION\_REQUESTED, payment SENT); AT\_RISK (OPEN, not overdue, remaining days at most 25% of the period length (SALES\_TARGET\_AT\_RISK\_REMAINING\_PERCENT, default 25) at any stage); otherwise ON\_TRACK. A hold is never overdue or at risk: moving to ON\_HOLD returns displayStatus ON\_HOLD, and the due date is unchanged on resume.

In one unit of work: the prospect's stage (and, for LOST or REJECTED, the target status, closed\_at), one sales\_target\_events row (STAGE\_CHANGED, or CLOSED for LOST and REJECTED, with fromStage, toStage, the actor and the reason), the audit event and the new version. Validation order (2026-11-01, G3): entry guard (route quota 429/4108, SALES\_CRM.TARGET.UPDATE\_STAGE 403/2008), body shape 400/0001, If-Match 428/4104, handler body rules, the target and scope (404/4113), then the version (412/4121), then the state (409/4115) and the transition (409/4114).

## 7\. Response DTO and field semantics

```typescript
type DataDto = TargetRowDto; // the shared row of 3.5.11.15, after the change; version is the new tg1. token
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

TargetRowDto is defined in 3.5.11.15: targetId, prospectId, bankName, tenantCode, city, state, stage {code,label}, targetStatus, displayStatus, priority, name, periodType, periodLabel, periodStart, dueDate, assignee {userId,displayName,employeeCode,positionCode}, reassignedFrom, pendingReassignment {approvalRequestId, proposedAssignee, requestedBy, requestedAt}, paymentState, paymentSentAt, allowedActions, version. The ETag response header equals data.version. Status is 200. Row shape (2026-11-01, G2): the success response is the same target row as Get Target Details (3.5.11.17), including allowedActions for the caller on the target as left by the command, built once by buildTargetRow (target-row.ts); the row carries no reassignedAt (Get Target Details still has it). No visibility scope is applied to the response row.

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "targetId": "7ed1b478-f3d8-466f-9216-3e10eaa35001",
    "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
    "bankName": "Example Cooperative Bank",
    "tenantCode": "TEN-1001",
    "city": "Pune",
    "state": "Maharashtra",
    "stage": { "code": "ON_HOLD", "label": "On Hold" },
    "targetStatus": "OPEN",
    "displayStatus": "ON_HOLD",
    "priority": "HIGH",
    "name": "Q3 urban banks push",
    "periodType": "QUARTERLY",
    "periodLabel": "Q3 2026",
    "periodStart": "2026-10-01",
    "dueDate": "2026-12-31",
    "assignee": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30001", "displayName": "Asha Example", "employeeCode": "EMP-2001", "positionCode": "SALES_EXECUTIVE" },
    "reassignedFrom": null,
    "pendingReassignment": null,
    "paymentState": "NOT_SENT",
    "paymentSentAt": null,
    "allowedActions": ["UPDATE_STAGE", "REQUEST_REASSIGNMENT"],
    "version": "tg1.GhIjKl456"
  }
}
```

## 9\. Concurrency, transaction and replay

Platform READ COMMITTED SQL unit of work, no NOLOCK and no provider I/O while locks are held. Locks are taken in the published canonical order (the Sales CRM prospect gate, then the target row; Approvals request gate where a pending request exists). The write is conditional on the tg1. version, so two concurrent updates cannot both succeed: the loser is 412/4121. A target and its prospect always agree because the stage is not duplicated. The durable Audit handoff shares the unit of work. No replay ledger: a repeated identical request carries a stale version (412/4121) or an invalid transition (409/4114).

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
| 4104 | 428 | Required Sales CRM request precondition is missing |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4113 | 404 | Target not found |
| 4114 | 409 | Stage change is not allowed |
| 4115 | 409 | This target cannot be changed in its current state |
| 4121 | 412 | Target state changed; refresh and retry |

Messages for 4113-4121 are the published texts of docs/blueprint/error-codes.md. 2009 is not returned: MFA is not required (M10). Business permission denial stays 403, temporary dependencies stay 503. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

### HTTP 409 / 4114

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4114",
  "message": "Stage change is not allowed",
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

Distributed SQL counters per route: mutations 60/IP and 20/user per 60 seconds, separate per-route bucket. Body at most 32 KiB; reason at most 500 characters. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

TARGET\_STAGE\_CHANGED (category SALES\_CRM, resource SALES\_PROSPECT) for forward moves, hold and resume; TARGET\_CLOSED when the target moves to LOST or REJECTED (a close publishes TARGET\_CLOSED only, not also TARGET\_STAGE\_CHANGED); each in the same transaction, with prospectId, tenantId, targetId, fromStage and toStage and ids and field names only, never the reason text. Refusals on this protected write publish DENIED or FAILED as the module's existing pattern does. Logs: warn on a store outage; never the reason, names or bank details. No notification.

**Refused-write audit (2026-11-01, G4, C25).** A refused write is audited with result DENIED (FAILED for the 4107 outage) as TARGET\_COMMAND\_REFUSED (resource type SALES\_TARGET), written after the refusing transaction rolled back, in its own short outbox insert (@AuditRefusal, SalesCrmRefusalAuditInterceptor); it never changes the business answer. Metadata is ids, counts and the operation only (operation, targetId, prospectCount), never a name, reason text, bank detail or personal field. failure.reasonCode is one of a closed list of 16 codes covering 4101, 4105-4107, 4110, 4113-4124, 4133 and the path refusal: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE, STALE\_VERSION, TARGET\_NOT\_CHANGEABLE, STAGE\_TRANSITION\_NOT\_ALLOWED, REASSIGNMENT\_PENDING, ASSIGNEE\_NOT\_ELIGIBLE, NO\_ELIGIBLE\_REVIEWER, PAYMENT\_DETAILS\_NOT\_SENDABLE, PAYMENT\_NOT\_SENT, PAYMENT\_ALREADY\_CONFIRMED, ORGANISATION\_DETAILS\_NOT\_CONFIGURED, CREATOR\_MUST\_RECEIVE\_TARGET, CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET, DEPENDENCY\_UNAVAILABLE. Permission and fresh-MFA refusals stay audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated; 400/0001, 428 and 429 are not audited.

## 14\. Frontend behaviour

Offer only the stages the target can move to (forward stages, On Hold, Lost, Rejected, or the resume stages from On Hold; the API's allowedNextStages already omits Subscribed, Live and New) and ask for a reason for the last three. Send the row's version in If-Match; on 412/4121 reload and show the current stage; on 409/4114 refresh the row. After LOST or REJECTED grey the row and refresh the KPI cards (3.5.11.16). Subscribed and Live are never offered here.

## 15\. Acceptance tests

Every allowed forward pair and each skip; never backwards or the same stage; LIVE refused 409/4114 for every role including Super Admin; LOST, ON\_HOLD and REJECTED need a reason (missing, blank, 501 characters 400/0001) and work from every stage before Live; a reason with any other stage 400/0001; hold then resume to the held stage and to a later stage but not an earlier one; LOST and REJECTED close the target, set closed\_at, cancel a pending reassignment request, return the prospect to the backlog with its stage and a later Assign Target resets it to NEW; CLOSED and COMPLETED targets 409/4115; one OPEN target per prospect preserved; Executive, Manager and Head on their own target only (a downline member's target 404/4113); Super Admin any; missing If-Match 428/4104, stale 412/4121, two concurrent updates with one winner; no MFA required (stale MFA still succeeds); event row and audit event written once per change with no reason in audit; DENIED audit on refusal; unknown fields and bad stage code 400/0001; rate limit 429/4108; store outage 503/4107 with nothing committed.

## 16\. Release dependencies and references

Decision record docs/decisions/2026-10-31-my-page.md (M1, M2, M3, M4, M10, C11, C20); ADR-0063; utilities sales-target-stages.ts (decideTransition) and sales-target-version.ts. Related: 3.5.11.15 (shared row), 3.5.11.19 Reopen Target, 3.5.11.24 Confirm Payment, 3.5.11.13 Assign Target (stage reset to NEW), 3.5.4.1 metadata (stage list). Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view) is folded into sections 2 and 15; the "Default applied" and open-point markers are removed because the PO settled them (forward skips allowed, Lost and Rejected restart at NEW, close publishes TARGET\_CLOSED only); error messages are the published texts.

2026-11-01 (My Page gap review, docs/decisions/2026-10-31-my-page.md G2, G3, G4, C25): the success response is now the shared target row of 3.5.11.17 with allowedActions and no reassignedAt; the validation order is entry guard, body 400/0001, If-Match 428/4104, handler body rules, version 412/4121; refused writes are audited as TARGET\_COMMAND\_REFUSED.

Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4): one global derived display status. ON\_HOLD is a display status (a held target is never overdue or at risk), At Risk applies at any stage with a default threshold of 25 percent; the success example now shows displayStatus ON\_HOLD.

2026-12-06 (Jira IB-51, docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D13, D14): the stage list gains SUBSCRIBED; no move into SUBSCRIBED, LIVE or NEW and none out of SUBSCRIBED, LIVE, LOST or REJECTED; the target row gains prospectStatus (3.5.11.15).
