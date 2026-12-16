---
pageId: "138969131"
title: "3.4.12.7. Sales Performance Utilities and Adapters"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-11-01T11:44:31.471Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138969131/3.4.12.7.+Sales+Performance+Utilities+and+Adapters"
parentId: "6815747"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.12. Sales / CRM Service"]
modules: ["sales-performance"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.12.7. Sales Performance Utilities and Adapters

**Built locally 2026-11-01 on branch feat/sales-performance.** Approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-sales-performance.md; ADR-0067). The files below exist on that branch. Local validation only; publication is not CI or deployment evidence.

## 1\. Domain helpers (Sales CRM, src/modules/sales-crm/domain)

| File | Function | Behaviour |
| --- | --- | --- |
| sales-performance-constants.ts | constants | See 3.3.12.8 |
| sales-performance-period.ts | performancePeriodOf(code, today), performancePeriodOptions(today) | The FY or quarter window of the current April to March year in India time; a quarter that has not started is refused; the months of the window up to the current month |
| sales-performance-team.ts | parseTeamKey, buildTeamIndex, teamOptionsOf, teamMembersOf, comparisonOf | Parses ALL, USER:{id}, TEAM:{id}; builds the team tree from the roster; lists the options and the comparison lines of a selection |
| sales-performance-metrics.ts | indiaDateOf, achievementDateOf, isAchieved, anchorDateOf, onboardedDateOf, isAssignedIn, displayStatusOf, pendingStatusOf, isPendingIn, daysOverdueOf, tallyOf, percentOf, monthlySeriesOf, rankPeople, sortPending | Pure rules of 3.5.11.36 to 3.5.11.38: achieved, period anchor, assigned, achievement %, ranking order, pending order |
| sales-performance-csv.ts | buildPerformanceCsv | The two-section CSV of 3.5.11.39, with escaping and formula-injection prefixing |

## 2\. Application services (Sales CRM, src/modules/sales-crm/application)

| Class | Responsibility |
| --- | --- |
| SalesPerformanceScopeService | Entry permission (REPORT.READ), the caller's path, the roster, the effective scope and the validated team selection |
| SalesPerformanceQueryService | Summary, ranking and pending reads in one READ COMMITTED unit of work under the read deadline |
| SalesPerformanceExportService | Export: Super Admin path, REPORT.EXPORT with fresh MFA, size check, CSV, audit |

## 3\. Repository and ports

| Item | Behaviour |
| --- | --- |
| SalesPerformanceReadRepository (domain contract, Prisma implementation) | Reads the targets of a set of assignees with their prospect stage and bank name, plus the latest Subscription Requested stage event of each, in bounded batches |
| SALES\_PERFORMANCE\_ROSTER\_PORT (3.5.3.I1) | Provided by User Management (SalesPerformanceRosterService); consumed by Sales CRM |

## 4\. Controller

SalesPerformanceController at sales/performance: GET summary, GET ranking, GET pending, POST export. Each route counts its own Sales CRM quota first and sets Cache-Control no-store.
