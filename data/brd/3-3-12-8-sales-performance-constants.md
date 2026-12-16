---
pageId: "139001873"
title: "3.3.12.8. Sales Performance Constants"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-11-02T08:37:20.621Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/139001873/3.3.12.8.+Sales+Performance+Constants"
parentId: "118095920"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.12. Sales CRM Constants and Configuration"]
modules: ["sales-performance"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.12.8. Sales Performance Constants

**Built locally 2026-11-01 on branch feat/sales-performance.** Approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-sales-performance.md; ADR-0067). Local validation only; CI and deployment unverified. Publication is not code evidence.

## 1\. Constants (src/modules/sales-crm/domain/sales-performance-constants.ts)

| Constant | Values |
| --- | --- |
| SALES\_PERFORMANCE\_PERIOD | FY, Q1, Q2, Q3, Q4 (default FY) |
| SALES\_PERFORMANCE\_TEAM\_KEY\_KIND | ALL (the literal ALL), USER (prefix USER:), TEAM (prefix TEAM:) |
| SALES\_PERFORMANCE\_PENDING\_STATUS | OVERDUE, AT\_RISK, ON\_TRACK, ON\_HOLD (an On Hold target is never Overdue or At Risk; amended 2026-11-02, PO ruling T7) |
| SALES\_PERFORMANCE\_STATUS\_PRIORITY | OVERDUE 0, AT\_RISK 1, ON\_TRACK 2, ON\_HOLD 3 (lower sorts first) |
| SALES\_PERFORMANCE\_ROLE\_ORDER | SALES\_HEAD 0, SALES\_MANAGER 1, SALES\_EXECUTIVE 2 (lower is the higher role) |
| SALES\_PERFORMANCE\_SCOPE\_KIND | ORGANISATION, TEAM, SELF |
| SALES\_PERFORMANCE\_EXPORT\_FORMAT | csv |
| SALES\_CRM\_AUDIT\_EVENT\_TYPE.SALES\_PERFORMANCE\_EXPORTED | SALES\_PERFORMANCE\_EXPORTED (resource type SALES\_PERFORMANCE) |

## 2\. Error codes (Sales CRM range 4100-4199)

| Code | Status | Message |
| --- | --- | --- |
| 4130 | 403 | The team filter is not available to this user |
| 4131 | 404 | The selected team was not found |
| 4132 | 409 | The export is larger than the allowed size |

Allocated after Active Clients (4125 to 4129); registered in docs/blueprint/error-codes.md on feat/sales-performance. Repository-wide collision check at merge.

## 3\. Permissions

No new permission. REPORT.READ (all four Sales roles, Super Admin) and REPORT.EXPORT (Super Admin only for Sales; the seeded Sales Head grant is revoked, see 3.7.12).
