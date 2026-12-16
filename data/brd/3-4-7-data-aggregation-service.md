---
pageId: "6782984"
title: "3.4.7. Data Aggregation Service"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-09-21T18:09:17.556Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/6782984/3.4.7.+Data+Aggregation+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.7. Data Aggregation Service

**Summary:** Transforms raw ingested data into the rolled-up, summarized views that dashboards actually display.

### Purpose & Responsibilities

Directors and CxOs don't want raw transaction-level data — they want monthly, quarterly, half-yearly, and yearly summaries. This service computes those ahead of time so dashboards stay fast.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Data Aggregation | Combines ingested records into summary figures |
| Period Rollups (M / Q / HY / Y) | Pre-computes monthly, quarterly, half-yearly, and yearly aggregates as data arrives |
| Caching | Stores computed rollups for fast retrieval |

### Dependencies

Consumes data from **Data Ingestion Service**. Feeds **Data Visualization Service**, which reads aggregated — not raw — data.

### Azure Services Used

- **Cosmos DB** — source records and computed rollups

- **Redis** — caches hot aggregates

### Data Owned

Aggregated/rolled-up financial summaries by period.

### Notes

Precomputing rollups on ingest (rather than on-demand at view time) trades a small amount of ingest-time latency for consistently fast dashboard loads — the right tradeoff for a CxO-facing tool that needs to feel instant.
