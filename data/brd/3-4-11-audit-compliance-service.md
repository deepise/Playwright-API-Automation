---
pageId: "7208961"
title: "3.4.11. Audit & Compliance Service"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-09-21T18:10:02.257Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/7208961/3.4.11.+Audit+Compliance+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: ["audit"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.11. Audit & Compliance Service

**Summary:** The platform's record-keeping backbone — every meaningful action gets logged here.

### Purpose & Responsibilities

For a platform handling financial data, this isn't optional tooling — it's often a regulatory requirement to show who did what, and when.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Activity Logs | User-facing actions — logins, data views, exports |
| Application Logs | Technical/operational logs from the platform itself |
| Audit Logs | Compliance-grade record of sensitive actions (role changes, data access, tenant changes) |
| View Activity Logs | Lets authorized users (e.g., tenant admins) review their own organization's activity |
| Export Audit Logs | Allows audit data to be extracted for external compliance review |

### Dependencies

Receives events from every other service — the one service with a relationship to all eleven others, in a write direction.

### Azure Services Used

- **Log Analytics Workspace** — centralized log ingestion and querying

- **Cosmos DB** — structured audit trail records, queryable by tenant/user/date

### Data Owned

Activity logs, application logs, audit trail records.

### Notes

Audit logs specifically should be append-only/immutable — even platform admins shouldn't be able to edit or delete them. The value of an audit trail collapses the moment it can be altered.
