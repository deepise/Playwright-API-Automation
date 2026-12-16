---
pageId: "118030413"
title: "3.3.13.2. Approvals Non-Secret Configuration"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-19T11:23:28.757Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118030413/3.3.13.2.+Approvals+Non-Secret+Configuration"
parentId: "117899477"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.13. Approvals Constants and Configuration"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.13.2. Approvals Non-Secret Configuration

**Approved design —** 2026-10-18

## 1\. Environment configuration

| Key | Local/dev/qa/uat/prod default | Validation | Purpose |
| --- | --- | --- | --- |
| APPROVAL\_API\_PAGE\_DEFAULT | 20 | 1–100; <=MAX | All bounded read pages |
| APPROVAL\_API\_PAGE\_MAX | 100 | 1–100 | Hard max page size; page<=10000 |
| APPROVAL\_READ\_RATE\_LIMIT\_PER\_IP | 120 | 1–10000 | Per route, distributed SQL |
| APPROVAL\_READ\_RATE\_LIMIT\_PER\_USER | 60 | 1–10000 | Per route, distributed SQL |
| APPROVAL\_MUTATION\_RATE\_LIMIT\_PER\_IP | 60 | 1–10000 | Per route |
| APPROVAL\_MUTATION\_RATE\_LIMIT\_PER\_USER | 20 | 1–10000 | Per route |
| APPROVAL\_RATE\_LIMIT\_WINDOW\_SECONDS | 60 | 1–3600 | Stable server buckets |
| APPROVAL\_QUERY\_TIMEOUT\_MS | 10000 | 1000–30000 | Total bounded read deadline |
| APPROVAL\_NOTIFICATION\_RELAY\_POLL\_SECONDS | 30 | 5–300 | Poll outbox |
| APPROVAL\_NOTIFICATION\_RELAY\_BATCH\_SIZE | 50 | 1–100 | Bounded claims |
| APPROVAL\_NOTIFICATION\_RELAY\_MAX\_ATTEMPTS | 8 | 1–20 | Transient retries; disabled holds do not consume attempts |
| APPROVAL\_NOTIFICATION\_RELAY\_LEASE\_SECONDS | 120 | 30–600 | Expired claims reclaim |

## 2\. Constant request bounds

Body32KiB; notes2000, review/archive reason500; search1–100; names/lengths follow physical schemas. Scheme max20 ranges. Idempotency uses existing shared24h successful receipt TTL, upper168h. These bounded defaults do not change business authority. PIN syntax six digits; only IN currently. Configure at startup, invalid values fail validation, no permissive enabled/default-deny switch.

## 3\. UI-safe metadata

Expose active reference values, fixed rating labels and safe validated limits only. Do not return environment names, SQL details, secret references, timeouts used as authorization assumptions or full startup config. Tier rules are SQL managed policy, not environment variables.

## Template readiness and relay failure classification

The approval template pages now define EMAIL/PUSH/IN\_APP en-IN content for each existing APPROVAL\_\* type. Seed/validate every active required presentation before enabling relay. An actual feature-disabled error holds for3600seconds without consuming attempts. Missing/inactive template is configuration failure: alert and dead-letter the rejected effect; never mislabel it as disabled or silently drop it. If Notifications already accepted it, delivery-side failure remains owned/monitored there. Business approval stays committed. Controlled replay after repair retains the same logical idempotency key.

3.7.7.6. Approval Requested Template [[3.7.7.6. Approval Requested Template]] · 3.7.7.7. Approval Approved Template [[3.7.7.7. Approval Approved Template]] · 3.7.7.8. Approval Rejected Template [[3.7.7.8. Approval Rejected Template]]

Pin relay defaults: poll30seconds, batch50, lease120seconds, max8 transient attempts; exponential delay60seconds doubling to3600seconds, deterministic bounded jitter up to20%; disabled hold3600seconds. Use the published validated config keys where present; remaining fixed backoff values are module constants. Do not silently inherit unrelated relay behaviour.

## Approval notification relay enablement

| Key | Default (all environments) | Validation | Purpose |
| --- | --- | --- | --- |
| APPROVAL\_NOTIFICATION\_RELAY\_ENABLED | false | Boolean | Effective worker enablement = JOBS\_ENABLED AND this switch; verify template readiness before enabling. |

Business transactions continue to enqueue durable effects while the relay is disabled. Disabling notification dispatch does not disable prospect review or decision execution. Publish only safe validated configuration metadata; no new secret is required.
