---
pageId: "117833990"
title: "3.4.5.2. Tenant Metadata Background Jobs"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-18T12:53:04.993Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117833990/3.4.5.2.+Tenant+Metadata+Background+Jobs"
parentId: "6488066"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.5. Tenant Management Service"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.5.2. Tenant Metadata Background Jobs

**Approved design —** 2026-10-18

## 1\. Jobs required by this release

No new business cron job is required. Existing shared SQL rate-limit/replay cleanup is reused; metadata seed checks are deployment gates, not scheduled writes.

## 2\. Explicitly absent automation

No automatic approval, rejection, reviewer reassignment, approval expiry, escalation, tenant provisioning, tier reclassification, target deadline extension or geographic owner assignment. No expiry time is invented; pending remains pending until an authorized explicit action. Future reminders/expiry require separate approved policy. Do not purge business history with idempotency cleanup.

## 3\. Operations and tests

Record job lag, attempts, dead-letter count and sanitized correlation IDs. Test lease race/crash recovery, duplicate dispatch, obsolete request routing, feature disable hold and transient retry separation where applicable. No raw note/contact logs.
