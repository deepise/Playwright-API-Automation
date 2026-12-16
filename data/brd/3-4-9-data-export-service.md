---
pageId: "7077889"
title: "3.4.9. Data Export Service"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-09-21T18:09:38.269Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/7077889/3.4.9.+Data+Export+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.9. Data Export Service

**Summary:** Lets users get platform data out — as generated PDF/CSV reports, delivered by email.

### Purpose & Responsibilities

Directors and CxOs often need to share or archive a snapshot of a dashboard. This service turns live data into a static, shareable artifact.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Async PDF/CSV Generation | Report generation runs as a background job rather than blocking the request |
| Scheduled Email Delivery | Reports can be generated and emailed on a recurring schedule, not just on demand |

### Dependencies

Reads from **Data Visualization / Aggregation**. Hands off to **Notification / Alert Service** for actual email delivery.

### Azure Services Used

- **Blob Storage** — generated PDF/CSV files

- **Azure Communication Services** — email delivery

### Data Owned

Generated report files, export job history and status.

### Notes

Async generation means this needs a background job or scheduled-task mechanism — worth flagging now since it's the one Business service that doesn't fit a simple request/response pattern, which matters if it's ever extracted into its own microservice.
