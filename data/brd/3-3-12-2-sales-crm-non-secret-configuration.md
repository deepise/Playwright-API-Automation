---
pageId: "117866740"
title: "3.3.12.2. Sales CRM Non-Secret Configuration"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-26T03:57:26.211Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117866740/3.3.12.2.+Sales+CRM+Non-Secret+Configuration"
parentId: "118095920"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.12. Sales CRM Constants and Configuration"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.12.2. Sales CRM Non-Secret Configuration

**Approved design —** 2026-10-18

## 1\. Environment configuration

| Key | Local/dev/qa/uat/prod default | Validation | Purpose |
| --- | --- | --- | --- |
| SALES\_CRM\_API\_PAGE\_DEFAULT | 20 | 1–100; <=MAX | All bounded read pages |
| SALES\_CRM\_API\_PAGE\_MAX | 100 | 1–100 | Hard max page size; page<=10000 |
| SALES\_CRM\_READ\_RATE\_LIMIT\_PER\_IP | 120 | 1–10000 | Per route, distributed SQL |
| SALES\_CRM\_READ\_RATE\_LIMIT\_PER\_USER | 60 | 1–10000 | Per route, distributed SQL |
| SALES\_CRM\_MUTATION\_RATE\_LIMIT\_PER\_IP | 60 | 1–10000 | Per route |
| SALES\_CRM\_MUTATION\_RATE\_LIMIT\_PER\_USER | 20 | 1–10000 | Per route |
| SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS | 60 | 1–3600 | Stable server buckets |
| SALES\_CRM\_QUERY\_TIMEOUT\_MS | 10000 | 1000–30000 | Total bounded read deadline |

## 2\. Constant request bounds

Body32KiB; notes2000, review/archive reason500; search1–100; names/lengths follow physical schemas. Scheme max20 ranges. Idempotency uses existing shared24h successful receipt TTL, upper168h. These bounded defaults do not change business authority. PIN syntax six digits; only IN currently. Configure at startup, invalid values fail validation, no permissive enabled/default-deny switch.

## 3\. UI-safe metadata

Expose active reference values, fixed rating labels and safe validated limits only. Do not return environment names, SQL details, secret references, timeouts used as authorization assumptions or full startup config. Tier rules are SQL managed policy, not environment variables.
