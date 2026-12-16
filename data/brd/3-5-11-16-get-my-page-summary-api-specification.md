---
pageId: "137920539"
title: "3.5.11.16. Get My Page Summary API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-02T08:38:35.071Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137920539/3.5.11.16.+Get+My+Page+Summary+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.16. Get My Page Summary API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** Part of the My Page release (PO decisions in docs/decisions/2026-10-31-my-page.md and the PO rulings of 2026-11-01; ADR-0063). Added to the Sales CRM API index as 3.5.11.16. The rules below were settled by the PO; nothing on this page is awaiting confirmation.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.16 Get My Page Summary |
| Method / path | GET /api/v1/sales/targets/summary |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetsController.summary, SalesTargetQueryService) |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend (My Page KPI cards) |

Returns the My Page KPI counts for the caller's visible targets inside the KPI window (M5): total, onTrack, atRisk, overdue, awaitingPayment, onHold, completed, closed (onHold added 2026-11-02). The route is registered before GET /sales/targets/{targetId} so that the literal segment summary is never read as a target id.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.READ at PLATFORM scope; no fresh MFA (read). Missing permission is 403/2008.

Visibility is the same as 3.5.11.15 (M6 as amended by C20): My Page is the caller's own view. A Head, a Manager and an Executive are counted over the targets assigned to themself only; a Super Admin over every target. The optional assigneeUserId narrows the figures to one assignee inside that visibility; an assignee outside it yields all-zero figures, not an error.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | No request body |
| If-Match / Idempotency-Key | Not used for a read |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

No path parameter. Repeated, unknown or blank query parameters and any body are 400/0001.

```typescript
interface QueryDto {
  assigneeUserId?: string; // UUID
}
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/targets/summary
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

**KPI window (M5).** Targets whose period is in the current financial year (April to March, India time), plus any older target that is still OPEN. COMPLETED targets inside the window are counted in completed even though they no longer appear on My Page (3.5.11.15); the record's figure list includes completed.

**Figures.** Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4). Each target in the window and the visibility is counted once under its derived display status (M4, first match wins: COMPLETED; CLOSED; ON\_HOLD; OVERDUE; AWAITING\_PAYMENT; AT\_RISK; ON\_TRACK). Therefore onTrack + atRisk + overdue + awaitingPayment + onHold + completed + closed = total.

**AT\_RISK (M4 as amended 2026-11-02).** OPEN, not overdue, remaining days (period end minus India today) at most SALES\_TARGET\_AT\_RISK\_REMAINING\_PERCENT (default 25, integer 1-50) of the period length (end minus start plus 1), at any stage (whole-number arithmetic remaining x 100 <= percent x length). ON\_HOLD (OPEN and the prospect stage On Hold) is matched before OVERDUE, so a held target is never overdue or at risk and its due date is unchanged on resume. OVERDUE (OPEN and today after the period end) takes precedence over AWAITING\_PAYMENT. The figures are computed at read time and never stored.

All figures come from one consistent read; a store failure fails the whole read.

Entry order: route quota 429/4108, then SALES\_CRM.TARGET.READ (403/2008), then query validation.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  assigneeUserId: string | null;  // the applied filter, or null
  financialYear: string;          // e.g. 2026-27
  windowStart: string;            // YYYY-MM-DD, 1 April of the current financial year
  windowEnd: string;              // YYYY-MM-DD, 31 March of the current financial year
  total: number;
  onTrack: number;
  atRisk: number;
  overdue: number;
  awaitingPayment: number;
  onHold: number;                 // additive, 2026-11-02
  completed: number;
  closed: number;
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; meta: { evaluatedAt: string } }
```

windowStart and windowEnd describe the financial-year part of the window; older OPEN targets are included in addition.

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "assigneeUserId": null,
    "financialYear": "2026-27",
    "windowStart": "2026-04-01",
    "windowEnd": "2027-03-31",
    "total": 20,
    "onTrack": 7,
    "atRisk": 3,
    "overdue": 2,
    "awaitingPayment": 2,
    "onHold": 1,
    "completed": 4,
    "closed": 1
  },
  "meta": { "evaluatedAt": "2026-10-31T12:30:00.000Z" }
}
```

The example values are illustrative.

## 9\. Concurrency, transaction and replay

Read only: one READ COMMITTED unit of work, no NOLOCK, no business writes, no replay ledger. Counts are a point-in-time snapshot and depend on the current India date; they may differ from a list read a moment later.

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

Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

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

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: reads 120/IP and 60/user per 60 seconds, separate per-route bucket. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

Read only; no business audit event. Counts only; no personal data except the optional echoed assigneeUserId. Never logged beyond ids and counts. No notification.

## 14\. Frontend behaviour

Render the KPI cards: total and the seven status counts (On Track, At Risk, Overdue, Awaiting Payment, On Hold, Completed, Closed). Refresh after any stage update, reopen, reassignment or payment action, and when the page regains focus. A Super Admin passes assigneeUserId to view one person's figures; other roles omit it.

## 15\. Acceptance tests

Executive, Manager and Head each see only their own figures (a downline member's targets are not counted); Super Admin sees all and filters by any assignee; assignee outside visibility is all zeros; window includes current-financial-year targets and older OPEN targets but not an older CLOSED or COMPLETED one; financial-year boundary on 31 March and 1 April India time; each display status counted once and the seven status counts sum to total; AT\_RISK boundary at 25% and just above, at any stage, configured percentage honoured; an On Hold target is counted in onHold only, never in overdue or atRisk, even after the period end; overdue beats awaiting payment; completed counted though absent from the list; unknown, repeated or blank parameters and a body 400/0001; rate limit 429/4108; store outage 503/4107.

## 16\. Release dependencies and references

Decision record docs/decisions/2026-10-31-my-page.md (M4, M5, M6, C20) and docs/decisions/2026-11-02-sales-dashboard.md (T1-T4); ADR-0063; configuration SALES\_TARGET\_AT\_RISK\_REMAINING\_PERCENT; utilities sales-target-status.ts (deriveDisplayStatus, isOnHold, isOverdue, isAtRisk) and financial-year-periods.ts (financialYearOf). Related: 3.5.11.15 List My Page Targets. Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view; a Head and Manager no longer count their downline's targets) is folded into sections 2 and 15; the "Default applied" markers are removed because the PO settled them.

Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4): one global derived display status. Additive onHold count (eight counts; the seven status counts add up to total), At Risk at any stage with a default threshold of 25 percent, On Hold never overdue or at risk.
