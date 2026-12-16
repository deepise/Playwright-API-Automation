---
pageId: "137854986"
title: "3.5.11.17. Get Target Details API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-06T04:32:26.431Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137854986/3.5.11.17.+Get+Target+Details+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.17. Get Target Details API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** Part of the My Page release (PO decisions in docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01; ADR-0063). Added to the Sales CRM API index as 3.5.11.17. The rules below were settled by the PO; nothing on this page is awaiting confirmation.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D16).** The shared target row (3.5.11.15) gains the additive field prospectStatus (PROSPECT, ACTIVE, ON\_HOLD or LOST, derived from the stage only) and the stage list has 11 stages with SUBSCRIBED between SUBSCRIPTION\_REQUESTED and LIVE. A target whose payment is confirmed now shows stage SUBSCRIBED (LIVE follows the HR Admin's first sign-in), and its event history gains a STAGE\_CHANGED event Subscribed to Live by the signing-in user. Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.17 Get Target Details |
| Method / path | GET /api/v1/sales/targets/{targetId} |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetsController.details, SalesTargetQueryService) |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend (target detail panel of My Page) |

Returns one target with its shared row fields (TargetRowDto of 3.5.11.15), the bank's contacts, the target's event history and the actions the caller may take, with the row ETag the writes need.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.READ at PLATFORM scope; no fresh MFA (read); missing permission is 403/2008. The target must lie inside the caller's visibility (M6 as amended by C20): My Page is the caller's own view, so a Head, Manager or Executive reads only a target assigned to themself and a Super Admin any. A target that does not exist or lies outside the caller's visibility (including a downline member's) is the same 404/4113 with one fixed body that never echoes the id. Unlike the list, COMPLETED and CLOSED targets can be read by id.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | No request body |
| If-Match / Idempotency-Key | Not used for a read |
| Response | ETag: the tg1. row token (same value as data.version); Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path parameter targetId: UUID; malformed is 400/0001. No query parameter (any is 400/0001); no body.

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/targets/7ed1b478-f3d8-466f-9216-3e10eaa35001
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

The row fields follow 3.5.11.15 exactly, including prospectStatus (IB-51) and the derived display status (M4 as amended 2026-11-02: COMPLETED; CLOSED; ON\_HOLD; OVERDUE; AWAITING\_PAYMENT; AT\_RISK; ON\_TRACK, first match wins, computed at read time in India time). Events come from the append-only sales\_target\_events table in order created\_at ascending, then eventId (index target\_id, created\_at, event\_id). Event types: STAGE\_CHANGED, CLOSED, REOPENED, REASSIGNED, TRANSFERRED, PAYMENT\_SENT, PAYMENT\_CONFIRMED. After Confirm Payment the stage event reads Subscription Requested to Subscribed, and the bank HR Admin's first sign-in later appends a STAGE\_CHANGED event Subscribed to Live whose actor is the signing-in user (IB-51). A PAYMENT\_SENT event records the recipientKind (PRIMARY or SECONDARY) and never the address; no event exposes an account number. A held target's resume stage is the fromStage of its last STAGE\_CHANGED event into ON\_HOLD.

**Contacts.** The detail includes the bank's primary and secondary contacts (C19: a prospect may have one optional secondary contact besides its mandatory primary contact) so Send Payment Details can offer the recipient choice. Each contact carries name, designation, email and phone from the prospect's contact data; a missing secondary contact is null.

**allowedActions** as in 3.5.11.15 (UPDATE\_STAGE, REOPEN, REASSIGN, REQUEST\_REASSIGNMENT, SEND\_PAYMENT\_DETAILS, CONFIRM\_PAYMENT), computed for this caller and this state.

Entry order: route quota 429/4108, SALES\_CRM.TARGET.READ (403/2008), path validation (400/0001), then the target lookup and visibility (404/4113).

## 7\. Response DTO and field semantics

```typescript
type UserRefDto = { userId: string; displayName: string; employeeCode: string | null; positionCode: string | null };

type TargetRowDto = {   // identical to 3.5.11.15
  targetId: string; prospectId: string; bankName: string; tenantCode: string;
  city: string | null; state: string | null;
  stage: { code: string; label: string };   // 11 stages since IB-51, incl. SUBSCRIBED
  prospectStatus: 'PROSPECT' | 'ACTIVE' | 'ON_HOLD' | 'LOST';   // IB-51, derived from the stage only
  targetStatus: 'OPEN' | 'CLOSED' | 'COMPLETED';
  displayStatus: 'ON_TRACK' | 'AT_RISK' | 'OVERDUE' | 'AWAITING_PAYMENT' | 'ON_HOLD' | 'CLOSED' | 'COMPLETED';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  name: string;
  periodType: 'MONTHLY' | 'QUARTERLY' | 'BI_ANNUAL' | 'ANNUAL'; periodLabel: string;
  periodStart: string; dueDate: string;
  assignee: UserRefDto;
  reassignedFrom: UserRefDto | null;
  pendingReassignment: { approvalRequestId: string; proposedAssignee: UserRefDto; requestedBy: UserRefDto; requestedAt: string } | null;
  paymentState: 'NOT_SENT' | 'SENT' | 'CONFIRMED';
  paymentSentAt: string | null;
  allowedActions: ('UPDATE_STAGE' | 'REOPEN' | 'REASSIGN' | 'REQUEST_REASSIGNMENT' | 'SEND_PAYMENT_DETAILS' | 'CONFIRM_PAYMENT')[];
  version: string; // tg1. token
};

type ContactDto = { name: string; designation: string | null; email: string | null; phone: string | null };

type TargetEventDto = {
  eventId: string;
  eventType: 'STAGE_CHANGED' | 'CLOSED' | 'REOPENED' | 'REASSIGNED' | 'TRANSFERRED' | 'PAYMENT_SENT' | 'PAYMENT_CONFIRMED';
  fromStage: string | null;
  toStage: string | null;
  fromUser: UserRefDto | null;
  toUser: UserRefDto | null;
  actor: UserRefDto;
  reason: string | null;          // 1-500 characters when present
  recipientKind: 'PRIMARY' | 'SECONDARY' | null;
  createdAt: string;              // ISO 8601 UTC
};

type DataDto = TargetRowDto & {
  reassignedAt: string | null;           // ISO 8601 UTC, from reassigned_at
  closedAt: string | null;
  completedAt: string | null;
  paymentConfirmedAt: string | null;
  contacts: { primary: ContactDto | null; secondary: ContactDto | null };
  events: TargetEventDto[];              // at most 100, oldest first
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

reason is shown to callers who can read the target. Bank details and the organisation's details never appear here (3.5.11.25).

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
    "stage": { "code": "SUBSCRIPTION_REQUESTED", "label": "Subscription Requested" },
    "targetStatus": "OPEN",
    "displayStatus": "AWAITING_PAYMENT",
    "priority": "HIGH",
    "name": "Q3 urban banks push",
    "periodType": "QUARTERLY",
    "periodLabel": "Q3 2026",
    "periodStart": "2026-10-01",
    "dueDate": "2026-12-31",
    "assignee": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30001", "displayName": "Asha Example", "employeeCode": "EMP-2001", "positionCode": "SALES_EXECUTIVE" },
    "reassignedFrom": null,
    "pendingReassignment": null,
    "paymentState": "SENT",
    "paymentSentAt": "2026-10-31T09:00:00.000Z",
    "allowedActions": ["UPDATE_STAGE", "REOPEN", "SEND_PAYMENT_DETAILS", "REQUEST_REASSIGNMENT"],
    "version": "tg1.AbCdEf123",
    "reassignedAt": null,
    "closedAt": null,
    "completedAt": null,
    "paymentConfirmedAt": null,
    "contacts": {
      "primary": { "name": "R. Example", "designation": "CTO", "email": "r.example@examplebank.test", "phone": "+91 20 5550 0100" },
      "secondary": null
    },
    "events": [
      { "eventId": "7ed1b478-f3d8-466f-9216-3e10eaa38001", "eventType": "STAGE_CHANGED", "fromStage": "UNDER_NEGOTIATION", "toStage": "SUBSCRIPTION_REQUESTED", "fromUser": null, "toUser": null, "actor": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30001", "displayName": "Asha Example", "employeeCode": "EMP-2001", "positionCode": "SALES_EXECUTIVE" }, "reason": null, "recipientKind": null, "createdAt": "2026-10-30T10:00:00.000Z" }
    ]
  }
}
```

The example values are illustrative.

## 9\. Concurrency, transaction and replay

Read only: one READ COMMITTED unit of work, no NOLOCK, no business writes, no replay ledger. The ETag and the events are read in the same unit of work so they agree. The ETag is the tg1. token (sales-target-version.ts) that If-Match of 3.5.11.18 and 3.5.11.19 compares; a stale token on those writes is 412/4121.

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

4113 is new in this release (Sales CRM range 4100-4199). Existence is not disclosed before entry authority. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "4113",
  "message": "Target not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: reads 120/IP and 60/user per 60 seconds, separate per-route bucket. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

Read only; no business audit event. The response carries names, employee codes, contact details and event reasons, returned only inside the visibility rule and never logged (logs carry ids and counts only). No notification.

## 14\. Frontend behaviour

Open from a My Page row. Keep the ETag (or data.version) and send it as If-Match on stage updates and reopen; reload on 412/4121. Offer only allowedActions. Show the event history as the target's timeline and the pending reassignment, if any.

## 15\. Acceptance tests

The assignee and a Super Admin can read; a Head, Manager or Executive cannot read another user's target, including a downline member's (404/4113); unknown id 404/4113 with the same body as an out-of-scope id; COMPLETED and CLOSED targets are readable; ETag header equals data.version; events ordered and complete after stage change, close, reopen, reassignment, transfer, payment sent (recipientKind, no address) and confirmed; secondary contact returned when the prospect has one and null otherwise; pendingReassignment present while a request is open; allowedActions per role and state; malformed id or any query 400/0001; rate limit 429/4108; store outage 503/4107.

## 16\. Release dependencies and references

Decision record docs/decisions/2026-10-31-my-page.md (M2-M6, M8, M9, M11, C11, C19, C20); ADR-0063. Tables sales\_targets and sales\_target\_events. Related: 3.5.11.15 (shared row), 3.5.11.18, 3.5.11.19, 3.5.11.21 to 3.5.11.25. Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view) is folded into sections 2 and 15; the "Default applied" and "PO to confirm" markers are removed because the PO settled them; contacts now include the optional secondary contact (C19); the 4113 message is the published text.

Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4): displayStatus gains ON\_HOLD (one global derived status; first match wins, ON\_HOLD before OVERDUE).

2026-12-06 (Jira IB-51, docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D13, D16): the shared row gains prospectStatus; the stage list gains SUBSCRIBED; a Subscribed to Live STAGE\_CHANGED event follows the HR Admin's first sign-in.
