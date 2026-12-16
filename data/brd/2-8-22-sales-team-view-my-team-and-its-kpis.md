---
pageId: "137134081"
title: "2.8.22. Sales Team: View My Team and Its KPIs"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-07T16:28:28.472Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137134081/2.8.22.+Sales+Team+View+My+Team+and+Its+KPIs"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["users"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.22. Sales Team: View My Team and Its KPIs

**Source:** verified against the repository code on 2026-12-07 (commit f42e3cd4, branch dev line; Sales Team membership change is local, not deployed).

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-58), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D24 to D27).** Each row has a View User action that opens a read-only User details modal. It calls the new GET /api/v1/users/me/team/{userId} (Get My Team Member Details, no numbered specification page yet) with the row's userId. The route opens exactly the people the table lists. Local validation only; the frontend is not wired to this change and nothing is deployed.

> **Info**
>
> **Amendment 2026-12-07, PO-approved (docs/decisions/2026-12-07-sales-team-head-organisation.md D1 to D6).** A Sales Head, Sales Manager or Sales Executive now sees the whole organisation of their Sales Head: the Head and every Sales descendant of that Head. Everyone under one Head sees the same people; another Head's organisation is never visible. The Super Admin is no longer in a non-root caller's team (a Head no longer sees the person they report to). The row shape, filters and permissions are unchanged. Local validation only; nothing deployed.

## When this flow applies

The **Sales Team** page (Sales menu, route `/sales/team`). The signed-in user sees their own Sales team as a table, with four KPI cards above it, and can search and filter the table. Rows expand to show contact and joining details. The page is **read-only**: adding, editing or deactivating a user is User Management, not this page.

Both team reads need `USER_MANAGEMENT.TEAM.READ` through a **PLATFORM**\-scoped grant, plus an eligible Sales or root actor path; anyone else gets `403 / 2008`. No fresh MFA is needed (passive reads). The frontend shows the menu item and opens the route only when the user holds the privilege key `sales:team:read`, which it infers from the user's role today (see Known gaps).

**Release status: PARTIAL** (3.5.3.13 and 3.5.3.14). Membership, bank ownership and bank names are real. The two target counts, `incompleteTargets` and `overdueTargets`, are an interim `0` until Release 5 builds targets (PO decision 2026-10-29). The page does not show either count.

### Who is in the team

| Caller | Team shown |
| --- | --- |
| Super Admin | Themself and the whole Sales hierarchy |
| Sales Head | Themself and every Sales descendant of theirs: the whole organisation of their own Sales Head (themself). The Super Admin is not in the team. |
| Sales Manager | The whole organisation of the Sales Head above them: that Head and every Sales descendant of the Head (all Managers and Executives under that Head), themself included. Another Head's organisation is not shown. |
| Sales Executive | The same whole organisation of the Sales Head above them as a Manager sees: the Head and every Sales descendant of that Head, themself included. Not only their manager and peers. |

The backend decides who is in the team and applies every filter. The frontend never builds the team itself. The caller's own row is marked `isSelf` and follows the filters and the sort like any other row, so a search for someone else hides it. Phone and email are shown to every member of the team.

**Special case:** a Manager or Executive with no Sales Head above them (their reporting chain reaches the Super Admin, a non-Sales position or no one without meeting a Head) sees only themself and their own Sales descendants. The backend invents no manager, peers or root. This is an assumption awaiting PO confirmation (decision record, "Assumptions to confirm" 2); the UI never offers that placement.

## APIs used

| Step | API | Notes |
| --- | --- | --- |
| Load the KPI cards | `GET /api/v1/users/me/team/summary` (3.5.3.14) | No query parameter at all (any parameter is `400 / 0001`). The cards ignore the table's search and filters. Read once when the page opens. |
| Load the table | `GET /api/v1/users/me/team` (3.5.3.13) | Offset paging; the frontend follows every page with `limit` 100. Filters below. Read again whenever a filter changes. |
| Load the Role filter | `GET /api/v1/users/filter-options?context=MY_TEAM&kind=ROLE` (3.5.3.15) | Every page, `limit` 100. Choices are the positions present in the caller's whole, unfiltered team. Value to send is `roleId`, label is `name`. |
| Load the Reports To filter | `GET /api/v1/users/filter-options?context=MY_TEAM&kind=REPORTING_MANAGER` (3.5.3.15) | Every page, `limit` 100. Choices are the managers that team members report to. Value to send is `userId`, label is `displayName`. A Head's own manager (the Super Admin) can still appear here as a minimal label, although that person is not a row; filtering by it returns the Head. |

The Status filter has fixed choices (Pending, Active, Inactive), so the frontend does not call `kind=STATUS`. Never use the invitation selectors (`eligible-reporting-managers`, assignable roles) for these filters.

The page reads the KPI cards, the table and both filter lists together when it opens, as four independent requests. They do not depend on each other.

### Table filters (query parameters of `GET /users/me/team`)

| Control on the page | Parameter | Rules |
| --- | --- | --- |
| Search box | `search` | Sent 300 ms after the user stops typing, trimmed, 1 to 100 characters. Literal, case-insensitive text within the name, email or employee code; wildcards are plain text. Omit it when empty. |
| Role | `roleId` | UUID from the Role filter options. Omit for All. |
| Reports To | `reportingManagerUserId` | UUID. Returns only direct reports of that user. Omit for All. |
| Status | `directoryStatus` | `PENDING`, `ACTIVE` or `INACTIVE` (INACTIVE also covers locked, suspended and deactivated users). Omit for All. Do not send `status` as well: both together is `400 / 0001`. |
| (none) | `page`, `limit` | The frontend sends them itself: `limit` 100, `page` from 1 until it has the reported `meta.total`. |

Never send `tenantId` (not accepted on this route) or any other unknown or repeated parameter: that is `400 / 0001`. `sort` is not sent; the default order is by display name. Omitting a filter means All; `ALL` is not an accepted value.

### Response fields the page uses

| Where | Field | Shown as |
| --- | --- | --- |
| KPI card "Team size" | `teamSize` | Everyone in the team, the caller included. The Super Admin is counted only in the Super Admin's own team. Also the "of N" total under the table. |
| KPI card "Managers" | `salesManagers` | Count of Sales Managers. |
| KPI card "Executives" | `salesExecutives` | Count of Sales Executives. |
| KPI card "Banks covered" | `assignedTenants` | Distinct banks owned directly by anyone in the team, each counted once. |
| Employee column | `displayName`, `email`, `isSelf` | Initials from the name (the API has no avatar), the email under the name, and a "You" tag on the caller's own row. |
| Employee ID column | `employeeCode` | The code, or a dash when null. |
| Role column | `primaryPosition.name` and `.code` | Badge; Sales Executive is grey, every other position is blue. |
| Reports To column | `reportingManager.displayName` | The name, or a dash when the member has no manager placement. |
| Assigned Banks column | `workload.currentAssignedTenants` | Banks the member owns directly. Never a roll-up of their reports. |
| Status column | `directoryStatus` | Badge: Active (green), Pending (amber), Inactive (grey). |
| Expanded details | `countryCode` with `mobileNumber`, `department.name`, `dateOfJoining` | Phone, Department and Date of joining. A dash when empty. The date is a calendar date (YYYY-MM-DD), shown as "01 Apr 2025". |

The response carries more than the page shows: `assignedBanks` (names of the owned banks), `directReports`, `state`, `roles`, `workload.incompleteTargets`, `workload.overdueTargets`, the summary's `platformAdministrators`, `salesHeads` and `overdueTargets`, and `meta.evaluatedAt` and `workloadEvaluatedAt`. Do not rely on any of the target counts until Release 5.

## Sequence: open the page and change a filter

```mermaid
sequenceDiagram
  autonumber
  actor U as Sales user
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open Sales Team
  par KPI cards, table and filter choices
    FE->>API: GET /users/me/team/summary
    API-->>FE: 200 teamSize, salesManagers, salesExecutives, assignedTenants ...
  and
    loop every page (limit 100)
      FE->>API: GET /users/me/team?page=n&limit=100
      API-->>FE: 200 members, meta.total
    end
  and
    FE->>API: GET /users/filter-options?context=MY_TEAM&kind=ROLE (all pages)
    API-->>FE: 200 roles
  and
    FE->>API: GET /users/filter-options?context=MY_TEAM&kind=REPORTING_MANAGER (all pages)
    API-->>FE: 200 managers
  end
  FE->>U: KPI cards and table
  alt The table read fails
    API-->>FE: 403 / 2008, 429 / 3011, 503 / 3010 ...
    FE->>U: Error message in place of the table
  end
  U->>FE: Type in search, or pick Role, Reports To or Status
  FE->>FE: Wait 300 ms after the last keystroke (search only)
  loop every page (limit 100)
    FE->>API: GET /users/me/team?search=&roleId=&reportingManagerUserId=&directoryStatus=&page=n&limit=100
    API-->>FE: 200 matching members
  end
  FE->>U: Rows replaced (old rows stay until the new ones arrive). KPI cards unchanged.
  U->>FE: Click a row
  FE->>U: Show phone, Department, date of joining (no API call)
```

Expanding a row calls nothing: every detail it shows is already in the table response. The View User action is the exception (see the next section).

## View User: the User details modal (IB-58)

Call `GET /api/v1/users/me/team/{userId}` with the row's `userId` when the user chooses View User. Permission is `USER_MANAGEMENT.TEAM.READ` at PLATFORM plus an eligible actor path (`403 / 2008`). The member must be in the caller's team, the same people the table returns; anyone else, or an unknown id, is `404 / 3001`. The view is read-only: no `allowedActions` and no ETag; management actions stay in User Management (2.8.13, Get User Details).

Since 2026-12-07 the cohort is the Sales Head organisation described above: a non-root caller who opens the Super Admin, another Head's organisation or any unknown id gets `404 / 3001` (the same answer for all, so nothing leaks). Only a Super Admin caller can open the Super Admin's own row.

Fields: `displayName`, `email`, `countryCode` with `mobileNumber`, `employeeCode`, `primaryRole.name` (role chip), `directoryStatus` (status chip), `department.name`, `state.name` (null means All India), `reportingManager.displayName` with `positionName`, `dateOfJoining`, `isSelf`. `assignedBanks` lists the banks the member owns (accepted, unarchived prospects), sorted by name, each with `bankName`, `stateName`, `branchCount`, `stage` {code, label} and `targetDisplayStatus` (the bank's open target, else its latest, by the My Page rule; null when the bank never had a target, so hide the target chip). Errors: `404 / 3001` not in the team, `403 / 2008`, `429 / 3011` (wait `Retry-After`), `503 / 2020` and `503 / 3010` (retry with backoff). Nothing is audited.

## Response handling

| Response | Frontend action |
| --- | --- |
| `200` (table) | Show the rows. An empty list shows "no members" when no filter is set, and "no results" with a Clear filters button when one is. |
| `200` (KPI cards) | Show the four cards. While loading they show a skeleton. |
| `400 / 0001` | Frontend bug: an unknown or repeated parameter, `tenantId`, a query on the summary route, or `status` with `directoryStatus`. `data` lists the field messages. |
| `401 / 1020` | Refresh once and retry (2.8.4); handled for every call by the shared HTTP client. |
| `403 / 2008` | The caller lacks `USER_MANAGEMENT.TEAM.READ` at PLATFORM scope or has no eligible actor path. The menu item should already be hidden; if it is reached anyway, the table shows its error message. |
| `429 / 3011` | Over the route's directory quota (per IP and per user, counted per route and, for filter options, per context). Wait `Retry-After` seconds, then reload. Typing in the search box can trigger several reads, which is why it is debounced. |
| `503 / 2020` | Authorization could not decide. Retry with backoff; do not log the user out. |
| `503 / 3010` | The read exceeded its deadline, or the read model, the Sales CRM workload lookup or a dependency is unavailable. The backend never invents a figure: no row or card is shown with a made-up number. Retry with backoff. |

What the page does today when a call fails: a failed **table** read (any page of it) replaces the whole table with one error line ("could not load the team"); a failed **KPI** read leaves the cards showing a dash; a failed **filter-options** read leaves that filter offering only "All". None of these tells the user which error it was.

## Rules to know

- **The cards do not follow the filters.** Team size, Managers, Executives and Banks covered always describe the whole team. The line under the table ("shown of total") compares the filtered rows with `teamSize`, so it reads smaller than the total while a filter is set.

- **Banks are owned directly, never rolled up.** A member's Assigned Banks counts only the banks they own through an accepted, unarchived prospect. A manager's number does not include their reports' banks. "Banks covered" counts every bank the team owns once, so it is not the sum of the column.

- **Everyone is shown once.** The caller is in their own team. The root (Super Admin) is in the team, and counted in `teamSize` and `platformAdministrators`, only for a Super Admin caller; `platformAdministrators` is 0 for everyone else. A Head's Reports To value may still name the Super Admin even though that person is not a row.

- **Statuses are derived.** Pending covers invited and registered users; Inactive covers inactive, locked, suspended and deactivated users.

- **Real-time, not cached.** Every response is `Cache-Control: no-store`. The table and the cards are evaluated separately, so a card can be a moment older or newer than the rows.

- **No actions here.** Team rows omit `allowedActions` and `pendingInvitationId`. To view or edit a user, use User Management (2.8.13).

## Known gaps

- **Target counts are an interim 0.** `incompleteTargets`, `overdueTargets` and the summary's `overdueTargets` are 0 for everyone until Release 5 (My Page) builds targets. The page does not show them. Do not add a column for them yet.

- **The page's access check is inferred.** The backend permission is `USER_MANAGEMENT.TEAM.READ`, but `GET /authorization/me/capabilities` (2.8.3) is mapped today to the frontend key `sales:team:read` by inferring the user's role from the permission codes held. A custom role has no such key, so its holders do not see the page even when the backend would allow it. The 403 / 2008 path is the real check.

- **Generic errors.** The page does not tell a 403, a rate limit and an outage apart, and has no retry button for the table. Handling `429 / 3011` (wait, then retry) and `503 / 3010` (retry with backoff) as in the table above is the behaviour to build.

- **Every page is read.** The frontend loads the whole team (100 at a time, at most 50 pages) and filters on the server, so a large team costs several requests per filter change. Server-side paging in the table is not built.

- **Unused response data.** Bank names (`assignedBanks`), `directReports` and `state` are returned but not shown yet.
