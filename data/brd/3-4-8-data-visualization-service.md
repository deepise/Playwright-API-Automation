---
pageId: "6946824"
title: "3.4.8. Data Visualization Service"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-09-21T18:09:27.980Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/6946824/3.4.8.+Data+Visualization+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.8. Data Visualization Service

**Summary:** Serves the dashboard and widget layer — the actual visual product Directors and CxOs interact with.

### Purpose & Responsibilities

Owns how aggregated data gets arranged, displayed, and personalized per user.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Dashboard / Widget Definitions | Configuration of what widgets exist and what data they show |
| Per-user Layout Caching | Remembers each user's personalized dashboard arrangement for fast reload |

### Dependencies

Reads from **Data Aggregation Service**. Enforces **RBAC** so a user only sees widgets and data their role and tenant permit.

### Azure Services Used

- **Cosmos DB** — widget and dashboard configuration

- **Redis** — per-user layout cache

### Data Owned

Dashboard and widget definitions, per-user layout preferences.

### Notes

This service should never query raw ingested data directly. Keeping a strict dependency on Data Aggregation (not Data Ingestion) keeps dashboards fast and keeps a clean separation between computing numbers and displaying them.
