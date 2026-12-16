---
pageId: "137560348"
title: "3.3.12.7. Active Clients Configuration"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-11-01T18:25:59.349Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137560348/3.3.12.7.+Active+Clients+Configuration"
parentId: "118095920"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.12. Sales CRM Constants and Configuration"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.12.7. Active Clients Configuration

**Built locally on feat/active-clients (slice 4, commit 75d900b); not pushed, not deployed, GitHub CI not run.** Approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, Configuration section; decision D3). SALES\_CRM\_CLIENTS\_PAGE\_DEFAULT\_LIMIT is in the Joi schema (src/config/env.validation.ts), src/config/sales-crm.config.ts, src/config/README.md and .env.example. No deployment change exists. Publication is not CI or deployment evidence.

## 1\. Non-secret configuration

| Name | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| SALES\_CRM\_CLIENTS\_PAGE\_DEFAULT\_LIMIT | integer, 1-100 | 25 | Default page size of List Active Clients (3.5.11.27) when the caller sends no limit. The PO asked for 25 while ADR-0051 and the Sales CRM default are 20, so a module setting is added (D3). The maximum stays SALES\_CRM\_API\_PAGE\_MAX\_LIMIT = 100. The key is in the Joi schema (src/config/env.validation.ts), src/config/README.md and .env.example (built). |

Reused unchanged: IDENTITY\_INVITATION\_EXPIRY\_HOURS (48), IDENTITY\_INVITATION\_MAX\_RESENDS (5), IDENTITY\_INVITATION\_RESEND\_COOLDOWN\_SECONDS (30), the Identity invitation-management rate limit (IDENTITY\_INVITATION\_MANAGEMENT\_RATE\_LIMIT\_PER\_ACTOR, \_PER\_IP, \_WINDOW\_SECONDS: 10 per actor and 30 per IP per 60-second window) and the Sales CRM read and mutation rate limits (SALES\_CRM\_READ\_RATE\_LIMIT\_PER\_IP / \_PER\_USER and SALES\_CRM\_MUTATION\_RATE\_LIMIT\_PER\_IP / \_PER\_USER per SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS; defaults: read 120 per IP and 60 per actor, mutation 60 per IP and 20 per actor, in 60-second windows; the nine routes use the existing per-route budgets and add no key, D28), and SALES\_CRM\_QUERY\_TIMEOUT\_MS.

## 2\. Secrets

None. Active Clients introduces no secret and no Key Vault entry.

## 3\. App Service settings

None. No App Service setting is added. SALES\_CRM\_CLIENTS\_PAGE\_DEFAULT\_LIMIT is optional and defaults to 25 when absent, so no deployment change is required (deploying a non-default value is a cloud change that needs the PO's approval for that environment).

## 4\. What is not configuration

Client statuses, sort fields, permission grants, audit events and error codes are code constants (3.3.12.6), not environment variables. The tenant lifecycle is data (3.6.4.1).
