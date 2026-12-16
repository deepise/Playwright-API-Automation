---
pageId: "7241729"
title: "3.4.13. System Health Service"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-09-21T18:10:38.027Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/7241729/3.4.13.+System+Health+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: ["health"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.13. System Health Service

**Summary:** The platform's own dashboard — real-time visibility into whether the platform itself is healthy.

### Purpose & Responsibilities

Distinct from Data Visualization (which shows business data to customers), this shows operational/technical health to the platform's own team.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Real-time Health Panel (API / Redis / DB) | Live status of core infrastructure — is the API responding, is the cache reachable, is the database healthy |

### Dependencies

Reads operational telemetry from every layer of the stack. Doesn't feed data to other services — this is a leaf/consumer node in the dependency graph.

### Azure Services Used

- **Application Insights** — application-level telemetry

- **Azure Monitor** — infrastructure metrics

- **Log Analytics** — underlying storage/query engine for both

### Data Owned

None in the traditional sense — this service surfaces telemetry rather than owning business data.

### Notes

A good candidate to build early, even before other services are complete. A working health panel makes every other sprint's testing and debugging easier, since it gives an instant answer to "is the platform even up" during dev and QA.
