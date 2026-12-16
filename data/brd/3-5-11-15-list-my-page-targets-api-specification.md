---
pageId: "137789446"
title: "3.5.11.15. List My Page Targets API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-06T04:28:54.821Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137789446/3.5.11.15.+List+My+Page+Targets+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.15. List My Page Targets API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** Part of the My Page release (PO decisions in docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01; ADR-0063). Added to the Sales CRM API index as 3.5.11.15. The rules below were settled by the PO; nothing on this page is awaiting confirmation.

> **Info**
>
> **Frontend note 2026-12-01 (Jira IB-40, PO-approved):** includeClosed still defaults to true in the API; My Page sends includeClosed=false by default and keeps an 'Include closed' option, and labels a closed row 'Closed - Rejected' or 'Closed - Lost' from targetStatus and stage. No contract change.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D10, D15, D16).** There are now 11 stages: SUBSCRIBED sits between SUBSCRIPTION\_REQUESTED and LIVE (it is set by Confirm Payment, LIVE follows the bank HR Admin's first sign-in). The target row gains the additive field prospectStatus (PROSPECT, ACTIVE, ON\_HOLD or LOST), derived from the stage only. A target counts as achieved while the prospect is Subscription Requested, Subscribed or Live. Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.15 List My Page Targets |
| Method / path | GET /api/v1/sales/targets |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetsController.list, SalesTargetQueryService) |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend (My Page) |

Lists the targets shown on My Page: OPEN targets and, for greying out, CLOSED ones (Lost or Rejected) of the current financial year. COMPLETED targets (payment confirmed) never appear on My Page (M5). My Page is the caller's own view (C20): the caller sees only the targets assigned to them, except a Super Admin who sees all. This page defines the shared target row (TargetRowDto) that 3.5.11.17 reuses; the write commands 3.5.11.18, .19, .21 and .24 answer a related command row (see those pages).

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.READ at PLATFORM scope; no fresh MFA is required (read). Missing permission is 403/2008.

Visibility (M6 as amended by C20, PO 2026-10-31): My Page is the caller's own view. A Sales Head, a Sales Manager and a Sales Executive see only the targets whose assignee is themself; a Super Admin sees every target and may filter by any assignee. A Head, Manager or Executive with nothing assigned receives an empty page, not an error. A Head can hold a target (M7), but only a Super Admin assigns one to a Head. An assigneeUserId outside the caller's visibility yields an empty page. Grants: Super Admin, Head, Manager and Executive all hold TARGET.READ. A Manager who decides an Executive's reassignment request does so through Approvals, not through this view.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | No request body |
| If-Match / Idempotency-Key | Not used for a read |
| Response | Cache-Control: no-store (personal data); Retry-After on 429 |

## 4\. Path, query and request DTO

No path parameter. Repeated, unknown or blank query parameters and any body are 400/0001.

```typescript
interface QueryDto {
  page?: number;            // default 1, max 10000
  limit?: number;           // default 20, max 100
  search?: string;          // 1-100, literal case-insensitive match on bank name, tenant code, city or state
  stage?: string;           // a stage code of M1 (NEW ... REJECTED)
  status?: string;          // a display status: ON_TRACK | AT_RISK | OVERDUE | AWAITING_PAYMENT | ON_HOLD | CLOSED | COMPLETED
  assigneeUserId?: string;  // UUID
  priority?: 'HIGH' | 'MEDIUM' | 'LOW';
  includeClosed?: boolean;  // default true
}
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/targets?page=1&limit=20&status=AT_RISK&includeClosed=true
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

**Rows.** OPEN targets, plus CLOSED ones when includeClosed is true. COMPLETED targets are never returned (M5); status=COMPLETED is a valid filter value that returns an empty page. A CLOSED target is returned only while its period lies in the current financial year (April to March, India time); an OPEN target is returned whatever its period (C11).

**Sort (M6).** Due date ascending, then priority High, Medium, Low, then bank name; targetId is the final tiebreak.

**Filters (M6).** search (literal, case-insensitive, on bank name, tenant code, city or state), stage (the prospect's stored stage), status (the derived display status below), assigneeUserId, priority, includeClosed (default true). Filters narrow the visible set; they never widen it. An assigneeUserId outside the caller's visibility returns an empty page, not an error.

**Derived display status (M4 as amended 2026-11-02, never stored).** Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4). First match wins: COMPLETED; CLOSED (Lost or Rejected); ON\_HOLD (target OPEN and the prospect's stage is ON\_HOLD; never overdue or at risk while held; the due date is unchanged on resume); OVERDUE (OPEN and India today is after the period end, whatever the stage, Awaiting Payment included); AWAITING\_PAYMENT (OPEN, stage SUBSCRIPTION\_REQUESTED, payment state SENT); AT\_RISK (OPEN, not overdue, and remaining days (period end minus today) at most SALES\_TARGET\_AT\_RISK\_REMAINING\_PERCENT (default 25, integer 1-50) of the period length (end minus start plus 1), at any stage; whole-number arithmetic remaining x 100 <= percent x length); ON\_TRACK. The status is computed at read time in India time.

**allowedActions** is computed for the caller and the row (see section 7).

One authorized rowset supplies items and total before paging. An empty page keeps the total. A store failure fails the whole read; never an empty or partial list.

Entry order: route quota 429/4108, then SALES\_CRM.TARGET.READ (403/2008), then query validation.

## 7\. Response DTO and field semantics

```typescript
type UserRefDto = {
  userId: string;
  displayName: string;
  employeeCode: string | null;
  positionCode: string | null; // e.g. SALES_HEAD, SALES_MANAGER, SALES_EXECUTIVE
};

/** Shared target row, reused by 3.5.11.17 (the command answers of 3.5.11.18, .19, .21 and .24 use a related row, see those pages) */
type TargetRowDto = {
  targetId: string;
  prospectId: string;
  bankName: string;
  tenantCode: string;
  city: string | null;
  state: string | null;
  stage: { code: string; label: string };   // the prospect's stored stage (M1; 11 stages since IB-51, incl. SUBSCRIBED)
  prospectStatus: 'PROSPECT' | 'ACTIVE' | 'ON_HOLD' | 'LOST'; // IB-51, derived from the stage only (never INACTIVE here)
  targetStatus: 'OPEN' | 'CLOSED' | 'COMPLETED';   // stored (M3)
  displayStatus: 'ON_TRACK' | 'AT_RISK' | 'OVERDUE' | 'AWAITING_PAYMENT' | 'ON_HOLD' | 'CLOSED' | 'COMPLETED'; // derived (M4, amended 2026-11-02)
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  name: string;                              // the target name
  periodType: 'MONTHLY' | 'QUARTERLY' | 'BI_ANNUAL' | 'ANNUAL';
  periodLabel: string;
  periodStart: string;                       // YYYY-MM-DD
  dueDate: string;                           // YYYY-MM-DD, the period end
  assignee: UserRefDto;
  reassignedFrom: UserRefDto | null;         // previous assignee after a reassignment or transfer
  pendingReassignment: {
    approvalRequestId: string;
    proposedAssignee: UserRefDto;
    requestedBy: UserRefDto;
    requestedAt: string;                     // ISO 8601 UTC
  } | null;                                  // non-null while a TARGET_REASSIGNMENT request is open (M9)
  paymentState: 'NOT_SENT' | 'SENT' | 'CONFIRMED';
  paymentSentAt: string | null;              // ISO 8601 UTC, first successful send
  allowedActions: ('UPDATE_STAGE' | 'REOPEN' | 'REASSIGN' | 'REQUEST_REASSIGNMENT' | 'SEND_PAYMENT_DETAILS' | 'CONFIRM_PAYMENT')[];
  version: string;                           // tg1. token, the row ETag
};

interface ResponseDto {
  httpStatus: 200; message: string; traceId: string;
  data: { items: TargetRowDto[] };
  meta: { page: number; limit: number; total: number; evaluatedAt: string };
}
```

**Stage labels (M1; amended IB-51, 11 stages):** NEW New, CONTACTED Contacted, DEMO\_REQUESTED Demo Requested, PROPOSAL\_SENT Proposal Sent, UNDER\_NEGOTIATION Under Negotiation, SUBSCRIPTION\_REQUESTED Subscription Requested, SUBSCRIBED Subscribed, LIVE Live, LOST Lost, ON\_HOLD On Hold, REJECTED Rejected.

**prospectStatus (IB-51, D10, D16).** Derived from the stage, never stored: NEW, CONTACTED, DEMO\_REQUESTED, PROPOSAL\_SENT, UNDER\_NEGOTIATION and SUBSCRIPTION\_REQUESTED are PROSPECT; SUBSCRIBED and LIVE are ACTIVE; ON\_HOLD is ON\_HOLD; LOST and REJECTED are LOST. This row shows the stage-derived status only: a client archived through Deactivate Client is INACTIVE on Active Clients and Sales Pipeline, but its completed target here still reads ACTIVE. Counting follows the stage: a target is achieved while the prospect is Subscription Requested, Subscribed or Live (D15).

**allowedActions**: any of UPDATE\_STAGE, REOPEN, REASSIGN, REQUEST\_REASSIGNMENT, SEND\_PAYMENT\_DETAILS, CONFIRM\_PAYMENT. Each is present only when the caller holds the permission, the target is in scope, the target and stage allow it and no pending request blocks it (for example REASSIGN is absent for a CLOSED or COMPLETED target, while a request is pending, and in Awaiting Payment unless the caller is a Super Admin; REQUEST\_REASSIGNMENT is for an Executive only and absent in Awaiting Payment; CONFIRM\_PAYMENT only for a Super Admin with payment state SENT; REOPEN only in Awaiting Payment). The list is advisory; each action rechecks.

version is the tg1. token of the row (the same value as the ETag of 3.5.11.17). It is sent back in If-Match on writes.

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "items": [
      {
        "targetId": "7ed1b478-f3d8-466f-9216-3e10eaa35001",
        "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
        "bankName": "Example Cooperative Bank",
        "tenantCode": "TEN-1001",
        "city": "Pune",
        "state": "Maharashtra",
        "stage": { "code": "PROPOSAL_SENT", "label": "Proposal Sent" },
        "prospectStatus": "PROSPECT",
        "targetStatus": "OPEN",
        "displayStatus": "AT_RISK",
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
        "version": "tg1.AbCdEf123"
      }
    ]
  },
  "meta": { "page": 1, "limit": 20, "total": 1, "evaluatedAt": "2026-10-31T12:30:00.000Z" }
}
```

The example values are illustrative.

## 9\. Concurrency, transaction and replay

Read only: one READ COMMITTED unit of work, no NOLOCK, no business writes, no replay ledger. The list is a snapshot; a row's version may be stale by the time a write is attempted (412/4121 on the write). Display status depends on the current India date.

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

Business permission denial stays 403, temporary dependencies stay 503. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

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

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: reads 120/IP and 60/user per 60 seconds, separate per-route bucket. Search at most 100 characters; limit at most 100. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

Read only; no business audit event. Bank names, assignee names and employee codes are returned only to callers inside the visibility rule and are never logged. Logs: warn on a store outage with ids and counts only. No notification.

## 14\. Frontend behaviour

Render My Page from the rows: show CLOSED rows greyed out, show pendingReassignment as a badge, enable buttons only from allowedActions and send version as If-Match on writes. Use displayStatus for the Overdue, Awaiting Payment, On Hold, At Risk and On Track chips and the KPI cards from 3.5.11.16. Read prospectStatus for the status column instead of deriving it from the stage. The stage list has Subscribed between Subscription Requested and Live; Subscribed and Live are never offered in Change Stage. A Super Admin uses assigneeUserId to narrow the page.

## 15\. Acceptance tests

Executive, Manager and Head each see only the targets assigned to themself (a downline member's target is absent from the list and summary); a Head with nothing assigned gets an empty page; Super Admin sees all and filters by any assignee; assignee filter outside visibility is an empty page; OPEN and CLOSED rows returned, COMPLETED never; includeClosed=false drops CLOSED; each filter (search over bank name, tenant code, city, state; stage; status including ON\_HOLD; priority) and their combination; sort by due date, priority High-Medium-Low, bank name; display status cases (COMPLETED, CLOSED, ON\_HOLD never overdue or at risk even after the period end, OVERDUE including Awaiting Payment, AWAITING\_PAYMENT, AT\_RISK boundary at exactly 25% of the period and just above and at any stage, ON\_TRACK); configured percentage honoured; pendingReassignment present while a request is open; allowedActions per role and state; paging and empty-page total; unknown, repeated or blank parameters and a body 400/0001; rate limit 429/4108; store outage 503/4107 with no partial data.

## 16\. Release dependencies and references

Decision record docs/decisions/2026-10-31-my-page.md (M1, M3-M7, M9, C11, C20); ADR-0063. Data: sales\_targets (new columns), sales\_prospects.sales\_stage, approval\_requests (TARGET\_REASSIGNMENT). Related: 3.5.11.16 Get My Page Summary, 3.5.11.17 Get Target Details, 3.5.11.13 Assign Target. Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view: Head and Manager no longer see their downline's targets; a target outside the scope is 404/4113 on every other target route) is folded into sections 2 and 6; the "Default applied" markers are removed because the PO settled them; the example allowedActions and positionCode (nullable) match the DTO.

Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4): one global derived display status. ON\_HOLD is a value of the status filter and of displayStatus; At Risk applies at any stage with a default threshold of 25 percent; an On Hold target is never Overdue or At Risk.

2026-12-06 (Jira IB-51, docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D10, D15, D16): the stage list gains SUBSCRIBED (11 stages); the target row gains prospectStatus (stage-derived); a target is achieved while the prospect is Subscription Requested, Subscribed or Live.
