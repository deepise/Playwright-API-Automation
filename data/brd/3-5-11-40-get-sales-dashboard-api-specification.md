---
pageId: "141262849"
title: "3.5.11.40. Get Sales Dashboard API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-06T04:38:26.763Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/141262849/3.5.11.40.+Get+Sales+Dashboard+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: ["sales-dashboard"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.40. Get Sales Dashboard API Specification

**Implemented locally 2026-11-03 on branch feat/sales-dashboard (BUILT locally).** Design approved by the PO on 2026-11-02 (docs/decisions/2026-11-02-sales-dashboard.md, answers Q1 to Q11). Local fresh-database gate 2026-11-03: unit (100 percent domain and application gates), integration and spec:check passed. The end-to-end run passed 71 of 72 suites; the failing suite, sales-prospects, hit 5-second timeouts under load and passed alone (53 of 53 together with the 11 dashboard tests). An earlier run's four non-dashboard timeouts also passed alone. Not committed, pushed or merged; GitHub CI and deployment are unverified. Publication is not CI or deployment evidence.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D11, D15).** A paid bank now sits at the new stage Subscribed until its HR Admin first signs in, and only then becomes Live. A target is achieved while the prospect is Subscription Requested, Subscribed or Live, and the Active Clients figures cover banks at Subscribed or Live. The response shape is unchanged.

## 1\. API name and purpose

| Property | Specification |
| --- | --- |
| Contract | 3.5.11.40 Get Sales Dashboard |
| Route | GET /api/v1/sales/dashboard (exposure: PUBLIC) |
| Purpose | The landing page of a Super Admin, Sales Head, Sales Manager or Sales Executive in one read-only call: Active Clients, Backlog, Achievement, Needs Attention and the My Page, Sales Team and User Management cards. Each figure is the figure the owning page shows. |
| Permission | DASHBOARD.READ at PLATFORM to enter. Each section then needs its own permission and is omitted, never zeroed, without it: SALES\_CRM.CLIENT.READ (Active Clients), TENANT.READ with a Sales or Super Admin path (Backlog), REPORT.READ at PLATFORM with a Sales or Super Admin path (Achievement and Needs Attention), SALES\_CRM.TARGET.READ (My Page), USER\_MANAGEMENT.TEAM.READ (Sales Team), USER.READ (User Management). A caller who may see no section, such as a bank user, gets 403 / 2008. |

## 2\. Request

No path parameter, query parameter or body. Any of them is 400 / 0001. The token decides the scope. Bearer authentication is required.

## 3\. Response (200)

The standard success envelope with data and meta.evaluatedAt (ISO 8601 UTC). Cache-Control: no-store. Each section key below is absent when the caller may not see it.

| Key | Content |
| --- | --- |
| greetingName | First word of the caller's display name, or null. |
| scope | The Achievement scope when that section is present, otherwise the My Page scope mapped to ALL or OWN. |
| activeClients | { scope: ALL, total, live, onboarding, branches }. Total = the clients the Active Clients list shows: banks whose payment was approved, at the stage Subscribed or Live (amended 2026-12-06, IB-51 D15). Live = clients whose HR Admin is active; onboarding = total minus live. ALL for every Sales role. |
| backlog | { scope: ALL, total, hot, warm, cold, awaitingApproval }. Total = the Sales Pipeline Total Prospects KPI: accepted, unarchived prospects of banks still prospects with no open target, plus prospects pending approval. Hot + warm + cold = total. awaitingApproval is the pending subset. There is no unassigned figure. |
| achievement | { scope, assigned, achieved, percent, lowestMonth, months\[\] } for the financial year to date. Achieved = the prospect is at Subscription Requested, Subscribed or Live (amended 2026-12-06, IB-51 D15: Subscribed added, because a paid bank now waits at Subscribed until its HR Admin first signs in). Percent is 0 when nothing is assigned. Scope: ALL (Super Admin, Sales Head), TEAM (Sales Manager), OWN (Sales Executive). |
| achievement.months\[\] | { month (YYYY-MM), due, achieved, percent, lateAchieved, latePercent }. A target covers every month of its period; due = targets whose period covers the month; achieved = achieved in that month while inside the period (an earlier achievement counts in the period's first month); percent = achieved / due, null when nothing is due. A target achieved after its period ended counts in the month achieved as lateAchieved; latePercent = lateAchieved / summed due of the earlier periods those targets belonged to, 0 when none. Closed and On Hold targets stay in due. |
| achievement.lowestMonth | { month, percent } or null. The lowest own percent among finished months (current month excluded, months with nothing due skipped, ties to the earlier month), present only when below the configured threshold (SALES\_DASHBOARD\_LOWEST\_MONTH\_PERCENT, 1 to 100, default 60). |
| needsAttention | { scope, count, items\[\] }. Every Overdue or At Risk target in scope in the same call, no paging, at most 100 rows; count is the true total. Item: { targetId, bank, owner { userId, name }, dueDate, status OVERDUE or AT\_RISK }. Order: Overdue first (longest overdue first), then At Risk (soonest due first), then bank name. On Hold, Awaiting Payment, Completed and Closed are never listed. |
| myPage | { scope ALL or OWN, total, achieved, awaitingPayment, atRisk, overdue }. achieved overlaps awaitingPayment. A Super Admin's scope is ALL. |
| salesTeam | { scope ALL or TEAM, members, heads, managers, executives, inactive, banksCovered }. |
| userManagement | { scope: ALL, total, active, inactive }. |

Target display status is the one global derived rule (COMPLETED, CLOSED, ON\_HOLD, OVERDUE, AWAITING\_PAYMENT, AT\_RISK, ON\_TRACK, first match wins; At Risk default 25 percent). See the Dashboard decision record.

## 4\. Errors

| Status / code | When |
| --- | --- |
| 400 / 0001 | A query parameter or a body was sent. |
| 401 | No valid session. |
| 403 / 2008 | No DASHBOARD.READ at PLATFORM, or no section is visible to the caller (for example a bank role). |
| 429 / 4108 | Over the route's own per-IP or per-user read quota (route sales-dashboard, SALES\_CRM\_READ\_RATE\_LIMIT\_\*), with Retry-After. |
| 503 / 4107 | The limiter or a Sales CRM or User Management read failed, or ran past its deadline. |
| 503 / 2020 | Authorization could not decide. |

## 5\. Audit and logging

The read changes nothing, so it writes no audit event and no outbox row. A refused caller is recorded only by Authorization's own decision audit. One debug log line per successful read: Get Sales Dashboard: N sections for scope X, never an id, a name or a figure. Nothing at warn or error is added; an outage is mapped to 503 / 4107 by the services that already log it.

## 6\. Configuration

SALES\_DASHBOARD\_LOWEST\_MONTH\_PERCENT (integer 1 to 100, default 60) sets the lowestMonth threshold. No migration.
