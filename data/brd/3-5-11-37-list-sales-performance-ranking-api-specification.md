---
pageId: "138936332"
title: "3.5.11.37. List Sales Performance Ranking API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-06T04:29:13.473Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138936332/3.5.11.37.+List+Sales+Performance+Ranking+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: ["sales-performance"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.37. List Sales Performance Ranking API Specification

**Built locally 2026-11-01 on branch feat/sales-performance (BUILT).** Design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-sales-performance.md; ADR-0067). Local validation only; GitHub CI and deployment unverified. Publication is not CI or deployment evidence.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-50), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D4-D8).** The ranking also lists former members (Sales Heads, Managers and Executives whose account is not active) who had at least one target assigned in the selected period. Each item gains isActive (boolean; false for a former member). The KPI summary, pending list, team options and export stay active-only. Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. API name and purpose

| Property | Specification |
| --- | --- |
| Contract | 3.5.11.37 List Sales Performance Ranking |
| Route | GET /api/v1/sales/performance/ranking (exposure: PUBLIC) |
| Purpose | The individual ranking for one period and team: each person's role, assigned and achieved targets and achievement %. |
| Permission | REPORT.READ at PLATFORM; same scope, period and team rules as 3.5.11.36. Never cached. |

## 2\. Request

Query parameters period and team exactly as in 3.5.11.36 (same validation, 403 / 4130 and 404 / 4131). No paging parameter: the list is capped (SALES\_CRM\_PERFORMANCE\_LIST\_CAP, default 10).

## 3\. Response (200)

| Field | Meaning |
| --- | --- |
| items\[\] | rank (1-based position), userId, name, role (SALES\_HEAD, SALES\_MANAGER, SALES\_EXECUTIVE), isActive (boolean, IB-50: false for a former member, whose account is inactive, locked, suspended or deactivated; the screen shows that row greyed out or disabled), assigned, achieved, achievementPercent (whole number, null when assigned is 0) |
| total | The number of people in the selection before the cap (former members with targets in the period included), so the screen can show 10 of N |
| meta.evaluatedAt | Server time of the read |

## 4\. Rules

1. Who is listed (amended IB-50): the active Sales Heads, Managers and Executives of the selection (the whole scope for All teams, otherwise the person or the team), plus any **former member** of that selection who had at least one target assigned in the selected period. A former member is a Sales Head, Manager or Executive whose account is not active (inactive, locked, suspended or deactivated: the directory's inactive group); one with nothing assigned in the period is not listed. The Super Admin holds no targets and is not ranked. A former member is ranked by the same rules as everyone, counts in total and in the cap, and carries their own counts (targets they completed stay with them, because deactivation moves only open targets); isActive is false.

2. Counting rules (achieved, period, assigned, credit) are those of 3.5.11.36.

3. Order: people with assigned targets first, by achievementPercent descending, a tie broken by the higher role (Head, then Manager, then Executive), then more assigned, then name. People with nothing assigned follow, ordered by joining date, earliest first, then name. The first cap rows are returned.

4. Former-member scope (IB-50, D6): scope follows the reporting line that still places the user, that is their current line, else the line their deactivation ended. All teams takes every former member; a team takes those under its owner, through other former members too; a single person, an Executive's own row and a user no line places take none. A Sales Manager sees the former members of their own downline.

5. The summary KPIs (3.5.11.36), comparison lines, pending targets (3.5.11.38), team options, the Dashboard and the Super Admin export stay active-only (D7), so the ranking rows can exceed the sum of the KPI cards by the former members' targets. Only the ranking reads the former members, through readInactiveMembers of the roster contract 3.5.3.I1.

## 5\. Errors, audit and logging

As 3.5.11.36. A read: no audit event; one debug log line.
