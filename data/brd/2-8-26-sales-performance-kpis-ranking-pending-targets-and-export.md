---
pageId: "141099009"
title: "2.8.26. Sales Performance: KPIs, Ranking, Pending Targets and Export"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:34:39.374Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/141099009/2.8.26.+Sales+Performance+KPIs+Ranking+Pending+Targets+and+Export"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["sales-performance"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.26. Sales Performance: KPIs, Ranking, Pending Targets and Export

**Source:** verified against the repository code on 2026-12-07 (commit f42e3cd4, dev line).

**Backend built on local branch feat/sales-performance (2026-11-01) from specs 3.5.11.36 to 3.5.11.39; local validation only; not deployed. Frontend integrated on feat/sales-performance-integration and verified against the mock handlers only (VITE\_ENABLE\_MOCK\_API), not against a live backend. Publication is not code, migration, CI or deployment evidence.**

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-50 and IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D4-D8, D15).** Each ranking item has a new boolean isActive; show a row with isActive false (a former member who had targets in the period) greyed out or disabled. The rank and counts are real. Achieved now also counts a bank at Subscribed. Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

> **Info**
>
> **Amendment 2026-12-07 (flow verification).** (1) Scope by role is corrected: a Sales Head sees the whole organisation, as the Super Admin does (PO ruling S3 of docs/decisions/2026-11-01-sales-performance.md); only a Sales Manager sees a team and only a Sales Executive sees themself. (2) A `403 / 2009` on Export is recovered with the Step-Up MFA APIs (2.8.28), without signing out. (3) The ranking and pending lists show at most the server's list cap (10 by default), not always 10. (4) A sequence diagram is added. Sales Performance scope does not follow the 2026-12-07 Sales Team membership rule (2.8.22).

## When this flow applies

The Sales Performance screen of the Sales app: four KPI cards (assigned, achieved, achievement percent, at risk or overdue), the monthly achieved and onboarded trends, the per-team bars, the individual ranking, the pending targets list and a CSV export. What the caller sees depends on the role: a Super Admin and a Sales Head both see the whole active Sales organisation and may filter by team (`scope.kind` `ORGANISATION`); a Sales Manager sees their own row and their downline (`TEAM`), with the period filter only; a Sales Executive sees only themself (`SELF`), with the period filter only. Only the Super Admin can export. The backend decides; the frontend never filters by role. It shows the Team filter only when `scope.canFilterTeam` is true and the Export button only when `scope.canExport` is true.

## APIs used

| API | Needs | Parameters, headers and body |
| --- | --- | --- |
| `GET /api/v1/sales/performance/summary` (3.5.11.36) | REPORT.READ at PLATFORM, on a Sales or Super Admin path | Query `period` (`FY` by default, or `Q1` to `Q4`) and `team` (`ALL`, `USER:{id}` or `TEAM:{id}`). Returns `period`, `scope`, `kpis` (assigned, achieved, achievementPercent or null, atRiskOrOverdue), `months` (month, achieved, onboarded), `teams`, `teamOptions`, `periodOptions` and `hasData`. `meta.evaluatedAt` is set. |
| `GET /api/v1/sales/performance/ranking` (3.5.11.37) | REPORT.READ, same path rule | Same `period` and `team`. Returns `{ items, total }`; each item has rank, userId, name, role, `isActive`, assigned, achieved and achievementPercent. `isActive` is false for a former member (an inactive, locked, suspended or deactivated user who had targets in the selected period). The list is capped (10 by default, set on the server), so `total` can be larger than `items.length`. The Super Admin is never ranked. |
| `GET /api/v1/sales/performance/pending` (3.5.11.38) | REPORT.READ, same path rule | Same `period` and `team`. Returns `{ items, total, overdueCount }`; each item has targetId, bank, tenantCode, owner, dueDate and status (`OVERDUE`, `AT_RISK`, `ON_TRACK` or `ON_HOLD`). Capped like the ranking (10 by default). |
| `POST /api/v1/sales/performance/export` (3.5.11.39) | REPORT.EXPORT with fresh MFA; Super Admin only (a Sales Head does not hold it) | JSON body `{ period, team }`. The answer is a raw `text/csv` file, not the usual envelope: UTF-8 with a BOM and a `Content-Disposition` filename `sales-performance-{period}-{yyyy-mm-dd}.csv`. It has an INDIVIDUAL SUMMARY section and a TARGET DETAIL section; a cell that starts with a formula character is prefixed with an apostrophe. Every export is audited (`SALES_PERFORMANCE_EXPORTED`). |

All routes need a signed-in user; responses are never cached. Rate limits are the Sales CRM budget (429 / 4108 with `Retry-After`).

## Steps

1. Open the screen: call the summary, the ranking and the pending list together, with the same `period` and `team`, so the three panels always describe the same selection. Send `FY` or omit `period` for the financial year. Omit `team` unless the user picked one. A Manager or Executive who sends `team`, even `ALL`, gets 403 / 4130.

2. Fill the filters from the answer: the period list from `periodOptions` and the team list from `teamOptions`. A quarter that has not started is refused with 400 / 0001, so never offer it.

3. Show the figures exactly as returned. Never compute a total, a percentage or a rank on the client. `achievementPercent` can be null when nothing is assigned; show a dash.

4. When `total` is greater than `items.length` in the ranking or the pending list, show a note that only the first `items.length` are listed.

5. When `hasData` is false, show "Data yet to be populated" instead of the charts and lists.

6. Export (Super Admin only): POST `{ period, team }` with the current selection, read the filename from `Content-Disposition` and save the body as a file. The export, the summary figures and the pending list stay active-only, so they do not include a former member. On `403 / 2009` do not sign the user out: run the Step-Up MFA APIs (`POST /api/v1/identity/step-up/mfa/challenge`, then `POST /api/v1/identity/step-up/mfa/verify` with `{ challengeId, code }`, 2.8.28) and repeat the export. Show every other refusal inline on the page; do not redirect.

7. After a change of period or team, read all three lists again; nothing is kept from the previous selection.

## Sequence: open the screen, change the selection, export

```mermaid
sequenceDiagram
  autonumber
  actor U as Sales user
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open Sales Performance
  par Same period and team for all three
    FE->>API: GET /sales/performance/summary?period=FY
    API-->>FE: 200 scope, kpis, months, teams, teamOptions, periodOptions, hasData
  and
    FE->>API: GET /sales/performance/ranking?period=FY
    API-->>FE: 200 items (with isActive), total
  and
    FE->>API: GET /sales/performance/pending?period=FY
    API-->>FE: 200 items, total, overdueCount
  end
  alt hasData is false
    FE->>U: Data yet to be populated
  else
    FE->>U: KPI cards, charts, ranking, pending list
  end
  U->>FE: Pick a quarter or a team (Super Admin and Sales Head only)
  FE->>API: Read all three again with period and team
  alt 403 / 4130 (a Manager or Executive sent team)
    API-->>FE: Not allowed to filter by team
    FE->>U: Remove the team control, read again without team
  else 404 / 4131
    API-->>FE: That team or person no longer exists
    FE->>U: Reload the options, fall back to All
  end
  opt Export (scope.canExport, Super Admin)
    U->>FE: Export
    FE->>API: POST /sales/performance/export {period, team}
    alt 200 text/csv
      API-->>FE: CSV file, filename in Content-Disposition
    else 403 / 2009
      API-->>FE: Fresh MFA required
      FE->>API: POST /identity/step-up/mfa/challenge, then /verify (2.8.28), then repeat the export
    else 409 / 4132
      API-->>FE: Too many targets, narrow the period or team
    end
  end
```

## How the figures are counted

**Achieved** means the prospect is at Subscription Requested, Subscribed or Live. **Onboarded** means the target is COMPLETED (payment confirmed). A target counts in the period of its completion date, or in the period of its due date while it is not achieved. Credit goes to the current assignee, so a reassigned target moves with its target. An On Hold target is never overdue or at risk: it shows as `ON_HOLD`, and it is not counted in `overdueCount` or in the `atRiskOrOverdue` KPI. The ranking alone also lists a former member (`isActive` false) with the targets they had in the period, so its rows can add up to more than the KPI cards.

Ranking order: people with assigned targets come first, by achievement percent from high to low (ties go to the higher role, then to more assigned, then by name); people with nothing assigned follow, by joining date. Pending order: OVERDUE, AT\_RISK, ON\_TRACK, ON\_HOLD, then due date, bank name and target id.

## Handling responses

| Response | What to do |
| --- | --- |
| `400 / 0001` | A parameter or the body is not accepted, for example a quarter that has not started or an unknown query parameter. Show the field messages and reset to `FY`. |
| `403 / 2008` | Not permitted for this caller. Hide the screen or show "not permitted". Do not retry. |
| `403 / 4130` | The caller may not filter by team (only a Super Admin and a Sales Head may). Remove the team control and read again without `team`. |
| `403 / 2009` | Export needs fresh MFA. Nothing was exported. Request and verify a step-up code (2.8.28), then repeat the export with the same body. The access token stays the same; the user stays signed in. |
| `404 / 4131` | The chosen team or person does not exist (any longer). Reload the team options and fall back to All. |
| `409 / 4132` | Export refused: the selection has too many targets. Ask the user to narrow the period or the team. |
| `429 / 4108` | Rate limit; respect `Retry-After` and disable the action meanwhile. |
| `503 / 4107`, `503 / 2020` | Sales CRM or a dependency is unavailable; nothing was changed. Offer a retry and do not log the user out. |
| `401 / 1020` | Handled globally: refresh once and retry, otherwise go to login (2.8.4). |

## Related

My Page (targets and the stages that make them achieved or completed): 2.8.24. Sales Pipeline (prospects and approvals): 2.8.23. Sales team and who sits under whom: 2.8.22. Backend specs: 3.5.11.36, 3.5.11.37, 3.5.11.38 and 3.5.11.39.

## Change note - 2026-11-02

New page, written from the backend specs 3.5.11.36 to 3.5.11.39 and the frontend integration on feat/sales-performance-integration. The frontend is checked against mocks only; nothing here is deployed.
