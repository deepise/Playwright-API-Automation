---
pageId: "138903572"
title: "3.5.11.36. Get Sales Performance Summary API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-06T04:32:47.212Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138903572/3.5.11.36.+Get+Sales+Performance+Summary+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: ["sales-performance"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.36. Get Sales Performance Summary API Specification

**Built locally 2026-11-01 on branch feat/sales-performance (BUILT).** Design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-sales-performance.md; ADR-0067). Local validation only; GitHub CI and deployment unverified. Publication is not CI or deployment evidence.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D11, D15).** A target is achieved while the prospect is Subscription Requested, Subscribed or Live. Onboarded still means payment confirmed (the target is COMPLETED); the bank is then Subscribed and goes Live later, when its HR Admin first signs in. Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. API name and purpose

| Property | Specification |
| --- | --- |
| Contract | 3.5.11.36 Get Sales Performance Summary |
| Route | GET /api/v1/sales/performance/summary (exposure: PUBLIC) |
| Purpose | Everything the Sales Performance screen needs except the two lists: the four KPI figures, the two month-by-month series, the achievement-by-team comparison and the filter options, for one period and one team, within the caller's scope. |
| Permission | REPORT.READ at PLATFORM, and a Super Admin, Sales Head, Sales Manager or Sales Executive path resolved server-side. Never cached. |

## 2\. Scope by role

| Role | Sees | team filter | Export offered |
| --- | --- | --- | --- |
| Super Admin | Whole active sales organisation | Yes | Yes |
| Sales Head | Whole active sales organisation | Yes | No |
| Sales Manager | Own row plus downline | No (403 / 4130) | No |
| Sales Executive | Own row only | No (403 / 4130) | No |

Scope comes from the caller's current position and the reporting hierarchy as of today, never from a client value or a token claim. Inactive users are not in scope.

## 3\. Request

| Query parameter | Rule |
| --- | --- |
| period | Optional. FY (default, the whole financial year to date), Q1 (Apr-Jun), Q2 (Jul-Sep), Q3 (Oct-Dec) or Q4 (Jan-Mar). The financial year is the current April to March year in India time. A quarter that has not started is refused with 400 / 0001. |
| team | Optional, Super Admin and Sales Head only. ALL (default), USER:{userId} (that person alone: any active Head, Manager or Executive) or TEAM:{userId} (that Head or Manager and the whole downline). Any other form is 400 / 0001; an unknown or inactive id, or TEAM: of an Executive, is 404 / 4131. A Manager or Executive sending the parameter, even ALL, gets 403 / 4130. |

Unknown, repeated or blank parameters and any body are 400 / 0001.

## 4\. Response (200)

| Field | Meaning |
| --- | --- |
| period | code, label (e.g. FY 2026-27 to date, Q2 2026-27), startDate, endDate (YYYY-MM-DD) |
| scope | kind (ORGANISATION, TEAM or SELF), canFilterTeam, canExport |
| kpis | assigned, achieved, achievementPercent (whole number, null when assigned is 0), atRiskOrOverdue |
| months\[\] | One entry per month of the period up to the current month, oldest first: month (YYYY-MM), achieved, onboarded |
| teams\[\] | The comparison lines (section 5.5): teamKey, label, assigned, achieved, achievementPercent, months\[\] (month, achieved) |
| teamOptions\[\] | Only when canFilterTeam: key, label, kind (ALL, USER, TEAM), in the order All teams; direct rows (name (direct)) of the Heads, then the Managers, then the Executives, each group by name; then the team entries (name's team) of the Heads, then the Managers. Empty otherwise. |
| periodOptions\[\] | code, label, in the order FY then the quarters that have started |
| hasData | false when the scope has no target in or overdue before the period, so the screen shows Data yet to be populated |
| meta.evaluatedAt | Server time of the read (ISO-8601 UTC) |

## 5\. Rules

1. **Achieved** means Subscription Requested: a target whose prospect stage is Subscription Requested, Subscribed or Live (IB-51). **Onboarded** means the payment is confirmed: the target is COMPLETED (payment confirmed by the Super Admin; the stage is then Subscribed, and Live once the HR Admin first signs in). Achieved always precedes onboarded.

2. **Period of a target** is its completion date: the date it reached Subscription Requested (achievement date, India time); a target not yet achieved belongs to the period of its due date (period end). A target completed before or after its due date counts where it was completed.

3. **Assigned** counts every target in the period, whatever its status, Closed and On Hold included. achievementPercent is achieved / assigned x 100 rounded half up.

4. **Credit** goes to the current assignee only; a reassigned target counts once.

5. **teams\[\]**: ALL gives one line per Head team; TEAM:{head} gives the Head's own row, each direct Manager's team and each direct Executive; TEAM:{manager} gives the Manager's own row and each direct Executive; USER:{id} gives that person alone. A Manager or Executive without a filter gets one line for their own scope. Every member appears once, so lines add up to the total.

6. **atRiskOrOverdue** counts the targets of the pending list (3.5.11.38) before its cap that are Overdue or At Risk. An On Hold target is never Overdue or At Risk and is not counted (amended 2026-11-02, PO ruling; docs/decisions/2026-11-02-sales-dashboard.md T7).

7. **months\[\].achieved** counts targets by the month of their achievement date; **onboarded** by the month the payment was confirmed. Months are India calendar months.

## 6\. Errors

| Status / code | When |
| --- | --- |
| 400 / 0001 | Malformed, unknown, repeated or blank parameter; a quarter that has not started; a body |
| 401 | No valid session |
| 403 / 2008 | No REPORT.READ at PLATFORM, or no Sales or Super Admin path |
| 403 / 4130 | A Manager or Executive sent the team parameter |
| 404 / 4131 | The team id is unknown or inactive, is not a Sales user, or TEAM: names an Executive |
| 429 | The route's per-IP or per-user Sales CRM read quota |
| 503 / 4107 | A Sales CRM or roster read failed or exceeded the read deadline |
| 503 / 2020 | Authorization could not decide |

## 7\. Audit and logging

A read: no audit event. One debug log line per request (route, period, team key kind, scope kind, counts, duration); no names, ids of other users or amounts. Refusals are logged at warn without the parameter values.

## 8\. Dependencies

Targets, events and prospects (Sales CRM); the active sales roster through the INTERNAL contract 3.5.3.I1; the At Risk percentage from configuration (3.3.12.9 and the existing salesCrm.targets setting). No new table, no cache.
