---
pageId: "138346642"
title: "3.6.11.8. Active Clients Read Indexes"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-06T04:41:03.718Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138346642/3.6.11.8.+Active+Clients+Read+Indexes"
parentId: "117866706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.11. Sales CRM Data Model"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.11.8. Active Clients Read Indexes

**Built locally on feat/active-clients (slice 1, commit a8a463b); not pushed, not deployed, GitHub CI not run.** Approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, Data model). Migration as built: 20261101110000\_tenant\_lifecycle (not 20261101090000: that slot is before the already committed 20261101100000\_notification\_audience\_external\_email, and migrations are append-only); it creates IX\_sales\_targets\_completed and IX\_sales\_prospects\_live as defined below, plus IX\_tenants\_organisation\_status on tenants (organisation\_status, tenant\_id) INCLUDE (activated\_at) (see 3.6.4.1). Validated locally on disposable databases only. Publication is not CI or deployment evidence.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D15).** A client is a prospect at stage SUBSCRIBED or LIVE: IX\_sales\_prospects\_live was recreated by migration 20261206120000\_prospect\_stage\_subscribed over both stages, and the Active Clients reads below follow.

## 1\. Entity summary

Active Clients adds no Sales CRM table and no column to sales\_prospects or sales\_targets. The client read model (list, KPIs, filter options, details) is assembled from existing Sales CRM tables joined to the published tenant\_bank\_projection view, which already carries organisation\_status: no view change, so the ADR-0006 published-view contract test is untouched. The lifecycle columns live on tenants (see 3.6.4.1).

## 2\. Indexes (both provisional)

| Index | Definition | Purpose |
| --- | --- | --- |
| IX\_sales\_targets\_completed | sales\_targets (prospect\_id) INCLUDE (completed\_at) WHERE status = 'COMPLETED' | The list's onboarded date and sort. Today there is no index on status = 'COMPLETED': only UX\_sales\_targets\_open\_prospect, IX\_sales\_targets\_assignee, IX\_sales\_targets\_prospect and IX\_sales\_targets\_period\_end. |
| IX\_sales\_prospects\_live | sales\_prospects (owner\_user\_id, tenant\_id) WHERE sales\_stage IN ('SUBSCRIBED', 'LIVE') | The executive filter and the filter options. |

Both are provisional: confirm with the execution plan on the gate database and drop any that the plan does not use.

## 3\. Reads and locks

Reads take no lock; list items and total come from one snapshot-read statement over the bank projection joined to sales\_prospects (stage SUBSCRIBED or LIVE), the COMPLETED target and organisation\_status equal to the requested status. A bank is an active client when its prospect is stage SUBSCRIBED or LIVE, its payment is confirmed (a COMPLETED target with payment state CONFIRMED) and the bank is ACTIVE. Subscribed is included so that a paid bank is listed, and its HR Admin can be invited, before the HR Admin first signs in.

## 4\. Backfill

The one-time backfill that turns existing LIVE banks ACTIVE is defined on 3.6.4.1.
