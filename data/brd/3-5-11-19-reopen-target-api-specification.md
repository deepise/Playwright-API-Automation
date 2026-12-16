---
pageId: "137855003"
title: "3.5.11.19. Reopen Target API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-06T08:05:42.479Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137855003/3.5.11.19.+Reopen+Target+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.19. Reopen Target API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** Part of the My Page release (PO decisions in docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01; ADR-0063). Added to the Sales CRM API index as 3.5.11.19. The rules below were settled by the PO; nothing on this page is awaiting confirmation.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D16).** The shared target row returned by this API gained the additive field prospectStatus, derived from the stage (PROSPECT, ACTIVE, ON\_HOLD or LOST). A target whose payment was confirmed (stage Subscribed or Live, COMPLETED) is never reopened (409/4115). The Reopen rule itself was later changed by the IB-45 amendment above.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-45), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D20 to D23).** Reopen is no longer possible at Awaiting Payment. It now applies to exactly two cases: an On Hold target returns to the stage it was held at, and a Lost or Rejected target becomes Open again at New with the same assignee, so a bank has one open target. Every other state is refused (409/4114 for an open target that is not On Hold, 409/4115 for a COMPLETED target or a closed one that may not be reopened). The allowedActions list offers REOPEN only when the call would succeed. Sections 1, 6, 7, 8, 9, 14 and 15 below read as amended; where an older sentence says Awaiting Payment, this amendment governs.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.19 Reopen Target |
| Method / path | POST /api/v1/sales/targets/{targetId}/reopen |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetCommandsController.reopen, SalesTargetStageService.reopen) |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend (My Page, On Hold, Lost and Rejected targets) |

Reopens a target in exactly two cases (amended 2026-12-06, IB-45). An On Hold target returns to the stage it was held at (New when no hold is on record). A Lost or Rejected target becomes Open again at New with the same assignee, dates and priority, so the bank has one open target. Reopen is not possible at Awaiting Payment or at any other open stage, and a confirmed payment (COMPLETED) is never reopened (M2).

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.UPDATE\_STAGE at PLATFORM scope; no fresh MFA (M10: not required for Reopen). Missing permission is 403/2008.

Scope (M6 as amended by C20): My Page is the caller's own view. A Head, Manager or Executive may reopen only a target assigned to themself; a Super Admin any. A target outside the caller's scope, including a downline member's, is 404/4113.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json when the optional body is sent; malformed JSON 400/0001 |
| If-Match | Required (C15): the tg1. row version from 3.5.11.15, 3.5.11.17 or a previous write; missing 428/4104; malformed or repeated 400/0001; stale 412/4121 |
| Idempotency-Key | Not used |
| Response | ETag: the new tg1. token; Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path targetId: UUID; malformed is 400/0001. No query parameter. The body is optional: `{ "reason"?: string }` with a trimmed reason of 1-500 characters; an unknown field, a blank or over-long reason is 400/0001.

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/targets/7ed1b478-f3d8-466f-9216-3e10eaa35001/reopen
Authorization: Bearer <access-token>
If-Match: tg1.AbCdEf123
```

```json
{
  "reason": "Bank asked for a revised proposal"
}
```

The body may be omitted. The reason is stored on the REOPENED event row and never in the audit event or logs.

## 6\. Business rules and processing

**Precondition (amended 2026-12-06, IB-45, D20 to D23).** Either the target is OPEN and its stage is ON\_HOLD, or it is CLOSED at stage LOST or REJECTED and reopenable: it is the latest target of its bank, the bank (prospect) is not archived, and the prospect is still owned by the target's assignee. An OPEN target at any other stage, Awaiting Payment included, is 409/4114. A COMPLETED target (payment confirmed), and a CLOSED target that is not reopenable (an older target of the bank, an archived bank, or a bank that changed owner), is 409/4115. OVERDUE does not block an On Hold or Lost target from being reopened.

**Effect (D21, D22).** In one unit of work. On Hold: the prospect's stage returns to the stage it was held at (the fromStage of the target's latest move to ON\_HOLD; NEW when none is recorded); payment state and dates are untouched. Lost or Rejected: the target's status becomes OPEN and closed\_at is cleared, and the prospect's stage becomes NEW. In both cases one sales\_target\_events row (REOPENED, fromStage the stage before, toStage the stage after, the actor and the optional reason); the audit event; a new version. The assignee, dates and priority stay, so a reopened Lost target may be OVERDUE at once.

**Derived display status after the change (M4 as amended 2026-11-02).** The row is derived by the one global rule (first match wins) from the stage the target is reopened at: OVERDUE if India today is after the period end, AT\_RISK if the remaining days are at most the At Risk percentage of the period length, otherwise ON\_TRACK; an On Hold target is no longer ON\_HOLD after it resumes.

Validation order (2026-11-01, G3): entry guard (route quota 429/4108, SALES\_CRM.TARGET.UPDATE\_STAGE 403/2008), body and path shape 400/0001, If-Match 428/4104, handler body rules, the target and scope (404/4113), then the version (412/4121), the state (409/4115) and the precondition (409/4114).

## 7\. Response DTO and field semantics

```typescript
type DataDto = TargetRowDto; // the shared row of 3.5.11.15, after the change; version is the new tg1. token
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

TargetRowDto (3.5.11.15): targetId, prospectId, bankName, tenantCode, city, state, stage {code,label}, prospectStatus (added 2026-12-06, IB-51 D16: PROSPECT, ACTIVE, ON\_HOLD or LOST, derived from the stage), targetStatus, displayStatus, priority, name, periodType, periodLabel, periodStart, dueDate, assignee {userId,displayName,employeeCode,positionCode}, reassignedFrom, pendingReassignment {approvalRequestId, proposedAssignee, requestedBy, requestedAt}, paymentState, paymentSentAt, allowedActions, version. A reopen does not change paymentState or paymentSentAt. The ETag header equals data.version. Status is 200. Row shape (2026-11-01, G2): the success response is the same target row as Get Target Details (3.5.11.17), including allowedActions for the caller on the target as left by the command, built once by buildTargetRow (target-row.ts); the row carries no reassignedAt (Get Target Details still has it). No visibility scope is applied to the response row.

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
    "stage": { "code": "NEW", "label": "New" },
    "prospectStatus": "PROSPECT",
    "targetStatus": "OPEN",
    "displayStatus": "ON_TRACK",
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
    "version": "tg1.MnOpQr789"
  }
}
```

## 9\. Concurrency, transaction and replay

Platform READ COMMITTED SQL unit of work, no NOLOCK and no provider I/O while locks are held, in the published canonical lock order (prospect gate, then the target row). The write is conditional on the tg1. version; a concurrent Send Payment Details, Confirm Payment, reassignment or stage update that commits first makes this request 412/4121, and a concurrent Confirm Payment that wins makes it 409/4115. No replay ledger: an identical retry finds the target already reopened (409/4114, or 409/4115 when it was reopened from Lost or Rejected and is no longer closed) or a stale version (412/4121).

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
| 4104 | 428 | Required Sales CRM request precondition is missing |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4113 | 404 | Target not found |
| 4114 | 409 | Stage change is not allowed |
| 4115 | 409 | This target cannot be changed in its current state |
| 4121 | 412 | Target state changed; refresh and retry |

Messages for 4113-4121 are the published texts of docs/blueprint/error-codes.md. 2009 is not returned: MFA is not required (M10). Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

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

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: mutations 60/IP and 20/user per 60 seconds, separate per-route bucket. Body at most 32 KiB; reason at most 500 characters. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

TARGET\_REOPENED (category SALES\_CRM, resource SALES\_PROSPECT) with prospectId, tenantId, targetId, fromStage and toStage only, in the same transaction. Refusals on this protected write publish DENIED or FAILED as the module's existing pattern does. Logs: warn on a store outage; never names or bank details. No notification.

**Refused-write audit (2026-11-01, G4, C25).** A refused write is audited with result DENIED (FAILED for the 4107 outage) as TARGET\_COMMAND\_REFUSED (resource type SALES\_TARGET), written after the refusing transaction rolled back, in its own short outbox insert (@AuditRefusal, SalesCrmRefusalAuditInterceptor); it never changes the business answer. Metadata is ids, counts and the operation only (operation, targetId, prospectCount), never a name, reason text, bank detail or personal field. failure.reasonCode is one of a closed list of 16 codes covering 4101, 4105-4107, 4110, 4113-4124, 4133 and the path refusal: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE, STALE\_VERSION, TARGET\_NOT\_CHANGEABLE, STAGE\_TRANSITION\_NOT\_ALLOWED, REASSIGNMENT\_PENDING, ASSIGNEE\_NOT\_ELIGIBLE, NO\_ELIGIBLE\_REVIEWER, PAYMENT\_DETAILS\_NOT\_SENDABLE, PAYMENT\_NOT\_SENT, PAYMENT\_ALREADY\_CONFIRMED, ORGANISATION\_DETAILS\_NOT\_CONFIGURED, CREATOR\_MUST\_RECEIVE\_TARGET, CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET, DEPENDENCY\_UNAVAILABLE. Permission and fresh-MFA refusals stay audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated; 400/0001, 428 and 429 are not audited.

## 14\. Frontend behaviour

Show Reopen only when allowedActions contains REOPEN (On Hold, Lost and Rejected rows; never Awaiting Payment). After the call read the returned row: an On Hold target is back at its held stage, a Lost or Rejected one is Open at New with the same assignee. Send the row version in If-Match; on 412/4121 reload; on 409/4115 the target changed meanwhile, so refresh the row and the KPI cards.

## 15\. Acceptance tests

An On Hold target reopens at the stage it was held at (New when no hold is recorded) with a REOPENED event (with the reason when sent); a Lost or Rejected target that is the bank's latest reopens OPEN at New with the same assignee, dates and priority and closed\_at cleared, and the bank then has one open target; an older closed target, an archived bank, or a bank owned by someone else is 409/4115; an Awaiting Payment target, any other open stage and an already resumed target are 409/4114; a COMPLETED target is 409/4115; allowedActions offers REOPEN only in the reopenable cases; Executive, Manager and Head on their own target only (a downline member's target 404/4113), Super Admin any; no MFA required; missing If-Match 428/4104, stale 412/4121; audit event and event row written once, no reason in audit; unknown fields or parameters, or a blank reason 400/0001; rate limit 429/4108; store outage 503/4107 with nothing committed.

## 16\. Release dependencies and references

Decision record docs/decisions/2026-10-31-my-page.md (M2, M3, M4, M10, M11, M12, C11, C14, C15, C20); ADR-0063. Related: 3.5.11.15 (shared row), 3.5.11.18 Update Target Stage, 3.5.11.23 Send Payment Details, 3.5.11.24 Confirm Payment. Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view) is folded into sections 2 and 15; the "Default applied" markers are removed because the PO settled them; the optional reason body, the cancellation of a pending reassignment request and the published error texts are documented.

2026-11-01 (My Page gap review, docs/decisions/2026-10-31-my-page.md G2, G3, G4, C25): the success response is now the shared target row of 3.5.11.17 with allowedActions and no reassignedAt; the validation order is entry guard, body 400/0001, If-Match 428/4104, handler body rules, version 412/4121; refused writes are audited as TARGET\_COMMAND\_REFUSED.

Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4): the display status after a reopen follows the one global rule; Under Negotiation is no longer exempt from At Risk.

Amended 2026-12-06 (Jira IB-45, PO ruling; repository decision record docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D20 to D23, assumptions A7 to A9): Reopen is removed at Awaiting Payment and offered for On Hold (back to the held stage) and Lost or Rejected (back to New, same assignee, one open target per bank); allowedActions follows the rule. Built and tested locally on fix/ib-41-50-51-59-defect-batch (PR #196): unit, and end to end on SQL Server; GitHub CI and deployment unverified.
