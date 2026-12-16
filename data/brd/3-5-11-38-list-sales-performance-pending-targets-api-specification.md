---
pageId: "138739801"
title: "3.5.11.38. List Sales Performance Pending Targets API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-02T08:38:08.149Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138739801/3.5.11.38.+List+Sales+Performance+Pending+Targets+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: ["sales-performance"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.38. List Sales Performance Pending Targets API Specification

**Built locally 2026-11-01 on branch feat/sales-performance (BUILT).** Design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-sales-performance.md; ADR-0067). Local validation only; GitHub CI and deployment unverified. Publication is not CI or deployment evidence.

## 1\. API name and purpose

| Property | Specification |
| --- | --- |
| Contract | 3.5.11.38 List Sales Performance Pending Targets |
| Route | GET /api/v1/sales/performance/pending (exposure: PUBLIC) |
| Purpose | The targets still open for one period and team: bank, owner, due date and status. |
| Permission | REPORT.READ at PLATFORM; same scope, period and team rules as 3.5.11.36. Never cached. |

## 2\. Request

Query parameters period and team exactly as in 3.5.11.36. The list is capped (SALES\_CRM\_PERFORMANCE\_LIST\_CAP, default 10).

## 3\. Response (200)

| Field | Meaning |
| --- | --- |
| items\[\] | targetId, bank (bank name), tenantCode, owner (userId, name), dueDate (YYYY-MM-DD, the target's period end), status (OVERDUE, AT\_RISK, ON\_TRACK or ON\_HOLD) |
| total | The number of pending targets in the selection before the cap |
| overdueCount | How many of them are Overdue (an On Hold target is never counted) |
| meta.evaluatedAt | Server time of the read |

## 4\. Rules

1. Pending means the target is still OPEN. A bank that is not Live is pending, Subscription Requested (Awaiting Payment) included. Completed (Live) and Closed (Lost, Rejected) targets are not pending.

2. Which targets: those assigned (currently) to an active member of the selection, that are Overdue whatever their period, plus those whose period (3.5.11.36 rule 2) is the selected period. An overdue target of an earlier period therefore appears in a later period's list.

3. Status uses the My Page derivation (M4), first match wins: ON\_HOLD when the target is open and the prospect stage is On Hold; OVERDUE when it is not On Hold and India today is after the period end, whatever the stage; AT\_RISK when it is open, not On Hold, not overdue, and the remaining days (end minus today) are at most the configured percentage (default 25, SALES\_TARGET\_AT\_RISK\_REMAINING\_PERCENT) of the period length (end minus start plus 1), at ANY stage; otherwise ON\_TRACK. Awaiting Payment is not a status on this screen: such a target is ON\_TRACK unless overdue. An On Hold target stops its clock: it is never Overdue or At Risk, has no days overdue, is not counted in overdueCount, and the "at risk or overdue" KPI (3.5.11.36) does not count it; it remains assigned and in progress. (Amended 2026-11-02, PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T3/T6/T7.)

4. Order: OVERDUE, then AT\_RISK, then ON\_TRACK, then ON\_HOLD; then due date ascending; then bank name (code-unit order); then target id. The first cap rows are returned.

## 5\. Errors, audit and logging

As 3.5.11.36. A read: no audit event; one debug log line.
