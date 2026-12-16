---
pageId: "117145630"
title: "3.3.4.2. User Management Non-Secret Configuration"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-28T13:34:05.823Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117145630/3.3.4.2.+User+Management+Non-Secret+Configuration"
parentId: "112623618"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.4. User Management Constants & Configuration"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.4.2. User Management Non-Secret Configuration

**Table of Contents**

> **Info**
>
> Create-user and Department design approved on 2026-10-17

note19bdc364bc08panel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** `USER_MANAGEMENT_DEACTIVATION_MAX_TRANSFER_ITEMS` (existing; default 1000, range 1–10000) is now read by Deactivate User. No new User Management variable. Identity adds `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS` (3.3.2.2). Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

## 1\. Ownership and environments

Values below have the same initial default in Local, Dev, QA, UAT and Prod. All limits are positive integers; page default ≤ page max ≤100, mapping max ≤100, TTL≥24. Environment overrides remain within structural ceilings.

| Variable | Local | Dev | QA | UAT | Prod | Meaning |
| --- | --- | --- | --- | --- | --- | --- |
| USER\_MANAGEMENT\_API\_PAGE\_DEFAULT | 20 | 20 | 20 | 20 | 20 | Default page size |
| USER\_MANAGEMENT\_API\_PAGE\_MAX | 100 | 100 | 100 | 100 | 100 | Hard maximum page size |
| USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_IP | 120 | 120 | 120 | 120 | 120 | Existing directory/selector per IP |
| USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_USER | 60 | 60 | 60 | 60 | 60 | Existing directory/selector per actor |
| USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_WINDOW\_SECONDS | 60 | 60 | 60 | 60 | 60 | Existing atomic window seconds |
| USER\_MANAGEMENT\_DEPARTMENT\_READ\_RATE\_LIMIT\_PER\_IP | 120 | 120 | 120 | 120 | 120 | Department catalogue read IP/route/minute |
| USER\_MANAGEMENT\_DEPARTMENT\_READ\_RATE\_LIMIT\_PER\_USER | 60 | 60 | 60 | 60 | 60 | Catalogue read actor/route/minute |
| USER\_MANAGEMENT\_DEPARTMENT\_WRITE\_RATE\_LIMIT\_PER\_IP | 60 | 60 | 60 | 60 | 60 | Catalogue mutation IP/route/minute |
| USER\_MANAGEMENT\_DEPARTMENT\_WRITE\_RATE\_LIMIT\_PER\_USER | 20 | 20 | 20 | 20 | 20 | Mutation actor/route/minute |
| USER\_MANAGEMENT\_DEPARTMENT\_MAPPING\_MAX\_ITEMS | 100 | 100 | 100 | 100 | 100 | Maximum full-replacement mapping items |
| USER\_MANAGEMENT\_DEPARTMENT\_IDEMPOTENCY\_TTL\_HOURS | 24 | 24 | 24 | 24 | 24 | Completed create receipt TTL |

## 2\. Validation and public behaviour

Use SQL-backed distributed atomic per-IP/per-validated-user per-route quotas; IP runs before authentication where supported, user quota after authentication. Return Retry-After whole seconds rounded up minimum 1. Selectors retain 3011/3010; department administration uses 3020/3019. Never accept process-local limiter as multi-instance correctness. Body hard limit 32 KiB is a protocol limit (413/0003), not a runtime bypass.

## 3\. Reused infrastructure

Shared DATABASE\_LOCK\_TIMEOUT\_MS, SQL UOW timeout, trusted proxy policy, clock, durable Audit and existing replay ledger cleanup. No department security switch, configurable allow-all, arbitrary role inheritance or per-environment fixed SALES bypass.

## 4\. Migration and secrecy

Remove obsolete department enum assumptions after FK migration. Dynamic department records are persisted metadata, not environment variables. No PII or secret values in configuration response. 3.3.4.3. User Management Secret Configuration [[3.3.4.3. User Management Secret Configuration]].

## Employee codes and final bounded configuration

Employee code prefix/start are fixed schema/code policy, not runtime settings. No new secret or status-switch is introduced. USER\_MANAGEMENT\_DEPARTMENT\_IDEMPOTENCY\_TTL\_HOURS must be an integer24–168, default24 across Local/Dev/QA/UAT/Prod. Eligible Departments uses USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_\* per-route counters,429/3011; own storage/deferred tenant outage503/3010, Authorization outage503/2020. Dedicated catalogue management keeps3020/3019.

## Directory/team query configuration

| Variable | Local / Dev / QA / UAT / Prod | Validation / use |
| --- | --- | --- |
| USER\_MANAGEMENT\_DIRECTORY\_QUERY\_TIMEOUT\_MS | 10000 | Integer1000–30000; total read deadline, including workload |
| USER\_MANAGEMENT\_HIERARCHY\_MAX\_DEPTH | 16 | Integer1–64; cycle/depth overflow integrity failure, never silent truncation |

Reuse page default20/max100 and directory per-IP120/per-user60/window60 distributed quota settings for each of the five read routes. Filter-options contexts have separate actor-context counter keys to avoid one screen exhausting another by metadata polls; per-IP route budget remains shared. page max10000 is a protocol bound. No KPI cache/allow-all/visibility override switch and no new secret. Startup validates all bounds; counts never bypass scope on timeout.

## Per-route quota and collation clarification

Use validated USER\_MANAGEMENT\_API\_PAGE\_DEFAULT/MAX (20/100 defaults, hard maximum100), reusing prerequisite configuration work. Reuse USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_\* settings but use distinct SQL counter keys per route. Filter-option per-user keys also separate DIRECTORY/MY\_TEAM contexts; per-IP route quota stays shared. Detected cycle or configured depth overflow500/0000 with integrity telemetry; query/provider timeout503/3010. No new configuration switch can widen authority.

Search must be case-insensitive/accent-sensitive; actual database collation is reviewed schema/query policy, not a runtime allow-all or arbitrary SQL collation input. No new rate-limit environment keys are needed.

## User lifecycle operation configuration

| Key | Local / Dev / QA / UAT / Prod | Validation and use |
| --- | --- | --- |
| USER\_MANAGEMENT\_MUTATION\_RATE\_LIMIT\_PER\_IP | 60 | Positive integer; distributed per-route IP counter |
| USER\_MANAGEMENT\_MUTATION\_RATE\_LIMIT\_PER\_USER | 20 | Positive integer; per authenticated actor/route |
| USER\_MANAGEMENT\_MUTATION\_RATE\_LIMIT\_WINDOW\_SECONDS | 60 | Positive integer seconds; Retry-After on429/3028 |
| USER\_MANAGEMENT\_DEACTIVATION\_MAX\_TRANSFER\_ITEMS | 1000 | Integer1–10000 hard ceiling. Release 1 (2026-10-28): read by Deactivate User; when direct reports + 1 exceed it, the answer is 409/3026 PLAN\_TOO\_LARGE and the plan is never split. Owned or proposed prospects are not transferred in Release 1 (409/3029); bank and target transfer returns in R5. |

Reads reuse existing directory quotas429/3011; preview/edit-options are reads even though they require fresh assurance for sensitive management authority. Reuse shared SQL UOW/lock/query timeout and successful replay TTL24h/default,max168h. No new preview TTL/signing key or allow-all/recipient-override switch. Above synchronous transfer capacity blocks with PLAN\_TOO\_LARGE/409/3026; no unapproved background partial transfer.
