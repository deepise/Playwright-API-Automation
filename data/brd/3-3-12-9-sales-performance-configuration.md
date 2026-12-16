---
pageId: "138969115"
title: "3.3.12.9. Sales Performance Configuration"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-11-01T11:44:30.234Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138969115/3.3.12.9.+Sales+Performance+Configuration"
parentId: "118095920"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.12. Sales CRM Constants and Configuration"]
modules: ["sales-performance"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.12.9. Sales Performance Configuration

**Built locally 2026-11-01 on branch feat/sales-performance.** Approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-sales-performance.md). Both settings are in src/config/sales-crm.config.ts, env validation and .env.example. Not deployed; publication is not deployment evidence.

## 1\. Non-secret configuration

| Name | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| SALES\_CRM\_PERFORMANCE\_LIST\_CAP | integer 1 to 50 | 10 | Most rows the ranking and the pending list return (the true total is returned beside them) |
| SALES\_CRM\_PERFORMANCE\_EXPORT\_MAX\_TARGETS | integer 100 to 50000 | 10000 | Most targets one export may contain; above it the export is refused 409 / 4132 |

Existing settings reused: salesCrm.queryTimeoutMs (read deadline) and salesCrm.targets.atRiskRemainingPercent (the At Risk threshold, SALES\_TARGET\_AT\_RISK\_REMAINING\_PERCENT).

## 2\. Secrets

None. The feature adds no secret, key, credential or external service.

## 3\. Deployment

Both values have safe defaults; no App Service setting is required. Any non-default value is applied by the PO per environment.
