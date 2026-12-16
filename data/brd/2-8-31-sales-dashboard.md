---
pageId: "165642250"
title: "2.8.31. Sales Dashboard"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-12-07T16:36:23.616Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165642250/2.8.31.+Sales+Dashboard"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["sales-dashboard"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.31. Sales Dashboard

**Source:** verified against the repository code on 2026-12-07 (commit f42e3cd4, dev line). Backend: `GET /api/v1/sales/dashboard` (3.5.11.40), built with local validation only (decision record `docs/decisions/2026-11-02-sales-dashboard.md`); not deployed. This page is not code, CI or deployment evidence, and it does not say whether the frontend is wired. If this page and the API disagree, the API is right.

## When this flow applies

The landing page of the Sales app (Dashboard). One read gives every figure on it: Active Clients, Backlog, Achievement (with a monthly series), Needs Attention, My Page, Sales Team and User Management. The call is **read-only and passive**: it changes nothing, writes no audit row, and needs no fresh MFA (so it never returns `403 / 2009`). The page layout, tile wording and what each card opens are in the Dashboard page specification (Confluence 12222537); this page covers only which API to call and what each part of the answer means.

The backend decides what each person sees. The frontend never filters by role: it shows exactly the sections that are present in the answer and hides the others.

## APIs used

| Step | API | Notes |
| --- | --- | --- |
| Load the dashboard | `GET /api/v1/sales/dashboard` (3.5.11.40) | Send **nothing**: no query parameter and no body (any is `400 / 0001`). There are no filters or paging in this release. Needs `DASHBOARD.READ` at PLATFORM, then a permission per section (below). `Authorization: Bearer`, no other header. Read it when the page opens and again after the user returns to it or pulls a refresh; nothing is cached (`Cache-Control: no-store`). |

Success answer: `{ httpStatus, message, traceId, data, meta }`. `meta.evaluatedAt` is the time of the read (UTC). Every figure is read at that moment, so a figure can differ by a moment from the Sales Pipeline or Sales Team screens.

## Sequence: open the dashboard

```mermaid
sequenceDiagram
  autonumber
  actor U as Sales user
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open the Dashboard
  FE->>API: GET /sales/dashboard (Bearer token, no query, no body)
  alt 200
    API-->>FE: greetingName, scope, and only the sections the caller may see
    FE->>U: Greeting, then one tile or card per section present
    Note over FE: A missing section is hidden, never shown as 0
  else 403 / 2008
    API-->>FE: No DASHBOARD.READ, or no section is visible (for example a bank user)
    FE->>U: Not permitted, hide the Sales menu
  else 429 / 4108
    API-->>FE: Over the route quota (Retry-After)
    FE->>U: Wait Retry-After seconds, then reload
  else 503 / 4107 or 503 / 2020
    API-->>FE: A Sales CRM, User Management or Authorization read failed
    FE->>U: Retry with backoff. No partial dashboard is returned and nobody is logged out
  else 401 / 1020
    FE->>API: Refresh once and retry (2.8.4)
  end
```

## Who sees what

Every section is present only when the caller holds its permission. A section the caller may not see is **left out of `data`**, never returned as zeros. A caller who may see no section at all, such as a bank user (they hold `DASHBOARD.READ` but no Sales permission), gets `403 / 2008`.

| `data` key | Permission it needs | Super Admin | Sales Head | Sales Manager | Sales Executive |
| --- | --- | --- | --- | --- | --- |
| `activeClients` | `SALES_CRM.CLIENT.READ` | `scope` ALL | ALL | ALL | ALL |
| `backlog` | `TENANT.READ` | ALL | ALL | ALL | ALL |
| `achievement` | `REPORT.READ` | ALL | ALL | TEAM (own row and downline) | OWN |
| `needsAttention` | `REPORT.READ` | ALL | ALL | TEAM | OWN |
| `myPage` | `SALES_CRM.TARGET.READ` | ALL (every target) | OWN | OWN | OWN |
| `salesTeam` | `USER_MANAGEMENT.TEAM.READ` | ALL | ALL | TEAM | TEAM |
| `userManagement` | `USER.READ` | ALL | ALL | ALL | ALL |

The top-level `scope` is the scope of `achievement` (ALL, TEAM or OWN), or of `myPage` when `achievement` is absent. `greetingName` is the first word of the caller's display name, or `null` when unknown (show a plain greeting then). Active Clients and Backlog are organisation-wide for every Sales role on purpose (PO rulings Q3 and Q1).

## What each section holds

| Section | Fields | How to show them |
| --- | --- | --- |
| `activeClients` | `total`, `live`, `onboarding`, `branches` | `live` is clients whose HR Admin is active; `onboarding` is every other active client, so `live` + `onboarding` = `total`. `branches` is the branch total of those clients. Same figures as the Active Clients screen (2.8.25). |
| `backlog` | `total`, `hot`, `warm`, `cold`, `awaitingApproval` | The Sales Pipeline "Total" (2.8.23): accepted, unarchived prospects with no open target, plus prospects pending approval. `hot` + `warm` + `cold` = `total`. `awaitingApproval` is the pending-review subset of `total`. There is no "unassigned" figure. |
| `achievement` | `assigned`, `achieved`, `percent`, `lowestMonth`, `months` | The financial year to date (1 April to today). `achieved` counts targets whose prospect is at Subscription Requested or later. `percent` is `0` when `assigned` is `0`: use `assigned` to tell "nothing assigned" from "none achieved". |
| `achievement.months[]` | `month` (`YYYY-MM`), `due`, `achieved`, `percent`, `lateAchieved`, `latePercent` | One entry per month of the year so far. `due` is the targets whose period covers the month, `achieved` how many of them were achieved in it, `percent` = `achieved / due` (0 to 100, `null` when nothing is due: show a dash). `lateAchieved` counts targets of an earlier, ended period achieved in this month, with `latePercent` (0 when none). Never add or recompute them on the client. |
| `achievement.lowestMonth` | `month`, `percent` | Present only when the lowest finished month is under the configured threshold (60% by default); otherwise `null`: show no warning. |
| `needsAttention` | `count`, `items[]` | Every Overdue or At Risk target in scope, Overdue first (longest overdue first), then At Risk (soonest due first). Each item: `targetId`, `bank`, `owner` (`userId`, `name`), `dueDate`, `status` (`OVERDUE` or `AT_RISK`). On Hold, Awaiting Payment, Completed and Closed are never listed. `items` holds at most 100; `count` is the true total, so when `count` is above `items.length` show "showing N of count". `count` 0 with empty `items` is the empty state. A row can open the target on My Page (2.8.24). |
| `myPage` | `total`, `achieved`, `awaitingPayment`, `atRisk`, `overdue` | The caller's own targets (a Super Admin: every target). `achieved` overlaps `awaitingPayment` (an Awaiting Payment target is also achieved), so the figures are not meant to add up to `total`. |
| `salesTeam` | `members`, `heads`, `managers`, `executives`, `inactive`, `banksCovered` | The same people as Sales Team (2.8.22): a Super Admin everyone in Sales (the Super Admin counted in `members`); a Head, Manager or Executive the whole organisation of their Sales Head (since 2026-12-07). `inactive` counts inactive, locked, suspended and deactivated members. `banksCovered` is distinct banks owned directly by the team. |
| `userManagement` | `total`, `active`, `inactive` | The whole Sales directory (2.8.13), the same for every role. |

Target statuses on this page follow the one global rule (PO, 2026-11-02): On Hold stops the clock, so an On Hold target is never Overdue or At Risk; At Risk means 25% or less of the period is left (configurable); Lost and Rejected are Closed.

## Response handling

| Response | Frontend action |
| --- | --- |
| `200` | Render each section present in `data`; hide each missing one. A section with all zeros is a real answer and is shown (for example a new Executive with no targets). |
| `400 / 0001` | Frontend bug: a query parameter or a body was sent. `data` lists the messages. |
| `401 / 1020` | Refresh once and retry (2.8.4); handled for every call by the shared HTTP client. |
| `403 / 2008` | The caller has no `DASHBOARD.READ`, or may see no section (a bank user). Show "not permitted"; do not retry. |
| `429 / 4108` | Over the route's per-IP or per-user quota (shared with the My Page reads). Disable reload and retry after `Retry-After` seconds. |
| `503 / 4107` | A Sales CRM or User Management read failed, or the read ran past its deadline. The backend never returns a partly filled dashboard or invented zeros. Retry with backoff; do not log the user out. |
| `503 / 2020` | Authorization could not decide. Retry with backoff; do not log the user out. |
| `503 / 1073` | Token validation was temporarily unavailable (global handling, 2.8). Retry with backoff. |

## Rules to know

- **Omitted, never zero.** A missing key means "not for this caller". Do not default a missing section to 0.

- **One call, one moment.** Do not stitch the dashboard together from the Sales Pipeline, Sales Team or Active Clients reads: their rules differ in places (for example the Pipeline list is a cohort, the dashboard Backlog is organisation-wide).

- **No actions here.** Every card only navigates; creating or changing anything happens on the other Sales pages (2.8.22 to 2.8.26).

- **Nothing is audited and nothing is cached.** A refused call is recorded only by Authorization, not by Sales CRM.

## Known gaps

- **Sales Team scope label.** For a Sales Head the `salesTeam` section says `scope` ALL, but since 2026-12-07 its figures cover only that Head's own organisation, not the whole Sales hierarchy; a Manager or Executive is labelled TEAM although they see the same organisation. Use the figures, not the label, for wording.

- **Not on the dashboard.** Upcoming and Recent Activities, filters, reassignment requests and payments awaiting confirmation are not built (PO ruling D5); they stay on the notification bell.

- **Not deployed.** Local validation only.
