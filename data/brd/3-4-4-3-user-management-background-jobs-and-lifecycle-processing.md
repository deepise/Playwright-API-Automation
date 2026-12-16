---
pageId: "117178481"
title: "3.4.4.3. User Management Background Jobs and Lifecycle Processing"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-18T05:43:09.076Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117178481/3.4.4.3.+User+Management+Background+Jobs+and+Lifecycle+Processing"
parentId: "6684673"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.4. User Management Service"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.4.3. User Management Background Jobs and Lifecycle Processing

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

## 1\. Jobs required for this slice

No new department or reporting-hierarchy cron is required. Request-time validation is authoritative. No job automatically assigns departments, reactivates mappings, reparents reports or converts pending invitations to active accounts.

## 2\. Existing jobs reused

| Concern | Owner | Rule |
| --- | --- | --- |
| Invitation expiry/token lifecycle | Identity | Expire at request time; normalize stored status through existing job |
| Email dispatch/retry | Notifications | Accepted in invite transaction; provider work after commit |
| Durable audit relay | Audit / shared outbox | Retry existing accepted obligations; no duplicate domain transitions |
| Distributed counter cleanup | Shared SQL limiter | Preserve live windows |
| Create replay receipt cleanup | Existing shared replay ledger | TTL 24h completed receipts; never remove in-flight receipts |
| Department seed/backfill/rename | Migration/deployment tooling | Explicit controlled rollout, never cron |

## 3\. Reporting and data retention

Existing user\_reporting\_lines retains ended history. Inactive departments and mappings remain for references. No automatic hard-delete job. Future privacy/retention policy must preserve required historical attribution and is outside this feature.

## 4\. Operational verification

Monitor catalogue outage, 3018 invariant refusals, lock timeouts and invalid Department selections without logging PII. Alert on missing fixed SALES seed/mappings and migration collisions; do not repair administrator-managed state automatically.

## Directory and My Team background processing

No new job is required for lists, KPIs, employee-code allocation, joining-date projection or workload reads. Joining date follows the synchronous first activation write. Do not schedule a job to guess dates, rebuild duplicate status or silently reparent members. A later materialized KPI cache requires separate freshness/invalidation design; current source-backed queries are the baseline.

## Administrative lifecycle background work

No asynchronous deactivation/transfer job is introduced. Immediate success requires one supported SQL UOW and complete ownership/report/security changes. No preview-expiry cleanup because preview is stateless. Shared replay cleanup remains24h/default; it does not delete successful action history. No automatic note/action purge or invented retention period is added. Large plans require a separately reviewed controlled workflow,not silent chunking.
