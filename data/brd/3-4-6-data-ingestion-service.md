---
pageId: "6848513"
title: "3.4.6. Data Ingestion Service"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-09-21T18:09:09.280Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/6848513/3.4.6.+Data+Ingestion+Service"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.6. Data Ingestion Service

**Summary:** The entry point for external financial data into the platform, via CSV upload.

### Purpose & Responsibilities

Takes raw, untrusted files from tenant and turns them into validated, structured data the rest of the platform can safely use.

### Key Capabilities

| Capability | What it does |
| --- | --- |
| Upload CSV | Accepts file uploads from authenticated tenant users |
| Malware Scan | Every uploaded file is scanned before further processing |
| Schema Validation | Checks the CSV matches the expected structure before accepting it |
| Data Mapping | Maps source columns to the platform's internal data model |
| Data Transformation | Normalizes formats (dates, currency, numeric precision) before storage |

### Dependencies

Feeds **Data Aggregation Service**. Relies on **RBAC** to confirm the uploading user has ingestion rights for their tenant.

### Azure Services Used

- **Blob Storage** — raw upload staging

- **Microsoft Defender for Storage** — malware scanning add-on

- **Cosmos DB** — validated, structured data after processing

### Data Owned

Raw uploaded files (transient), ingestion job status/history, validated financial data records.

### Notes

This is the highest-risk entry point in the platform from a security standpoint — the one place untrusted external files enter the system. That's exactly why malware scanning here is non-negotiable, not optional.
