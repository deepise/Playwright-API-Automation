---
pageId: "137953300"
title: "3.3.12.5. My Page Configuration"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-11-02T08:37:24.292Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137953300/3.3.12.5.+My+Page+Configuration"
parentId: "118095920"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.12. Sales CRM Constants and Configuration"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.12.5. My Page Configuration

**Approved design — 2026-10-31 (PO decisions in docs/decisions/2026-10-31-my-page.md); implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New error allocations require repository-wide collision checks before implementation. Module order: Tenant 4, Sales CRM 11, Approvals 12; preserve existing section numbering where offsets already exist.

## 1\. Non-secret configuration

| Name | Type and range | Default | Meaning |
| --- | --- | --- | --- |
| SALES\_TARGET\_AT\_RISK\_REMAINING\_PERCENT | integer, 1–50 | 25 | A target is At Risk when it is OPEN, not overdue and its remaining days (period end minus today) are at most this percentage of the period length (period end minus period start plus 1), at any stage (integer arithmetic remainingDays \* 100 <= percent \* periodLengthDays, C4). Amended 2026-11-02 (PO ruling; repository decision record docs/decisions/2026-11-02-sales-dashboard.md T1-T4): the default is 25 (was 20) and the early-stage condition (New, Contacted, Demo Requested, Proposal Sent) is removed; an On Hold target is never At Risk. Validated at start-up by the shared environment schema (src/config/env.validation.ts: an optional integer 1 to 50); a value outside 1–50 or a non-integer fails start-up like any other invalid setting. Read into the salesCrm configuration namespace (targets.atRiskRemainingPercent) by src/config/sales-crm.config.ts; the key is listed in .env.example. |

## 2\. Secrets

None. My Page introduces no secret.

## 3\. App Service settings

No new App Service setting is added. The payment-details email goes through the existing Notifications ACS configuration. `SALES_TARGET_AT_RISK_REMAINING_PERCENT` is optional and defaults to 25 when absent (amended 2026-11-02), so no deployment change is required (deploying a non-default value is a cloud change that needs the PO's approval for that environment).

## 4\. What is not configuration

Stage codes, labels, transition rules, payment states, permission grants and error codes are code constants (3.3.12.4), not environment variables. The organisation's bank details are data (3.6.11.7), not configuration.
