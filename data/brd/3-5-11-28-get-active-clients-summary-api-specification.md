---
pageId: "137560287"
title: "3.5.11.28. Get Active Clients Summary API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-06T04:39:45.443Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137560287/3.5.11.28.+Get+Active+Clients+Summary+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.28. Get Active Clients Summary API Specification

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Publication is not CI or deployment evidence. New in the Active Clients release.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D11, D15).** A bank is a client from the payment approval: Confirm Payment now sets the prospect stage to Subscribed, and the client becomes Live only when the bank's HR Admin first signs in. Every figure on this page therefore counts the clients whose prospect stage is Subscribed or Live (a Subscribed client must be counted, or the Super Admin could not reach Invite HR Admin). The response shape is unchanged.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.28 Get Active Clients Summary |
| Method / path | GET /api/v1/sales/clients/summary |
| Exposure | PUBLIC HTTP; authenticated; BUILT 2026-11-01 (commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed |
| Owner | Sales CRM |
| Consumer | Active Clients frontend screen (KPI tiles) |

Returns the four global KPIs of the Active Clients screen (decision A11). They are identical for the four roles, global, untouched by the list's search or filters, and computed over ACTIVE clients only: an INACTIVE (archived) bank is in none of them.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.CLIENT.READ (no step-up MFA), granted to Super Admin, Sales Head, Sales Manager and Sales Executive. No path-based narrowing (A8). Missing permission is 403/2008. A bank user whose own bank is inactive is refused earlier by the tenant access gate with 403/4002 (never a Sales user).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| If-Match / Idempotency-Key | Not used (read) |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

No path parameter, no body, and no query parameter (NoQueryParametersDto): any query parameter is 400/0001. The list's filters do not apply.

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/clients/summary
Authorization: Bearer <access-token>
```

## 6\. Business rules and processing

| KPI | Meaning | Source |
| --- | --- | --- |
| totalClients | count of active banks: payment confirmed, prospect stage Subscribed or Live (amended 2026-12-06, IB-51 D15), bank status ACTIVE | Sales CRM (prospect stage SUBSCRIBED or LIVE and tenant ACTIVE through the bank projection) |
| branches | SUM of tenant\_bank\_projection.branch\_count (the declared branch count captured at onboarding) | Sales CRM |
| hrAdminInvited | banks whose Bank HR Head has a PENDING, unexpired invitation only (a revoked, expired, superseded or accepted one does not count) | Identity port BANK\_FIRST\_USER\_PORT.summarize (3.5.1.I4) |
| hrAdminActive | banks whose Bank HR Head user is ACTIVE (has signed in: users.status = ACTIVE, activated\_at set) | the same call |

A bank is in at most one of the last two. Sales CRM reads the count and branch SUM (ActiveClientReadRepository.totals) and then the active tenant ids (activeTenantIds), and passes the ids to the Identity port in batches of at most 1,000 (FIRST\_USER\_STATE\_BATCH\_MAX); Identity never reads tenants and Sales CRM never reads Identity's tables. ActiveClientQueryService.summary assembles the response. If Identity answers UNAVAILABLE the response is 503/4107; partial KPIs are never returned. (Built 2026-11-01: the earlier text named an ActiveClientSummaryRepository and a pure buildClientSummary; neither exists, the read repository and the service do that work.)

## 7\. Response DTO and field semantics

| Field | Type | Notes |
| --- | --- | --- |
| totalClients | integer | active clients |
| branches | integer | sum of declared branch counts of active clients |
| hrAdminInvited | integer | pending, unexpired HR Admin invitations |
| hrAdminActive | integer | HR Admins who have signed in |

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "totalClients": 12,
    "branches": 318,
    "hrAdminInvited": 3,
    "hrAdminActive": 5
  }
}
```

## 9\. Concurrency, transaction and replay

Read only; no locks (D17); the two Identity facts are read after the Sales CRM statement, so the KPIs are a consistent-enough snapshot rather than one transaction. No ETag, no Idempotency-Key.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed (any query parameter) |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4002 | 403 | Access to this organisation is currently disabled. (only for a bank user whose own bank is not ACTIVE, never a Sales user; ADR-0065 tenant access gate; PO ruling A30) |
| 4107 | 503 | Sales CRM temporarily unavailable (also the Identity port's UNAVAILABLE and an unreachable rate limiter) |
| 4108 | 429 | Sales CRM rate limit exceeded (with a Retry-After header: the actual wait, else the window) |

## 11\. Error JSON examples

### HTTP 503 / 4107

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "4107",
  "message": "Sales CRM temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Sales CRM read budget (SALES\_CRM\_READ\_RATE\_LIMIT\_PER\_IP and \_PER\_USER, window SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS), counted per route per 60-second window through the shared SQL limiter: 120 per server-observed IP and 60 per signed-in actor. SalesCrmRateLimiter.admit runs first in the handler. Over budget is 429/4108 with Retry-After (the actual wait, else the window). An unreachable limiter is 503/4107, never an allow.

## 13\. Audit, notification and PII

Audit: none (ordinary read). Log: none. Aggregate integers only; no personal data.

## 14\. Frontend behaviour

Show the four tiles once per screen load and after an invitation, edit, deactivate or restore. The tiles do not change when the grid is searched or filtered. Archived clients are excluded from every tile.

## 15\. Acceptance tests

Identical figures for all four roles; inactive banks excluded from all four; a bank with a PENDING unexpired invitation counts in hrAdminInvited only; revoked, expired, superseded and accepted invitations do not; an ACTIVE HR Admin counts in hrAdminActive only; batches split at 1,000 tenant ids; Identity outage 503/4107; any query parameter 400/0001; missing permission 403/2008; rate limit 429/4108.

## 16\. Release dependencies and references

Depends on BANK\_FIRST\_USER\_PORT.summarize (3.5.1.I4) and Tenant lifecycle (3.5.4.I1). Decision record docs/decisions/2026-11-01-active-clients.md (A11), ADR-0065, ADR-0066. Siblings: 3.5.11.27, 3.5.11.29 to 3.5.11.35.

## Change note

2026-11-01: page created from the approved design; not built.

2026-11-01: PO ruling A30 fixes the 4002 message as exactly "Access to this organisation is currently disabled." (no tenant id, no state name); the earlier "Tenant <tenantId> is suspended" text and its pending confirmation are withdrawn.

**2026-11-01 (built):** the route is built (commit 75d900b; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). Section 6 corrected to the real class names. Section 17 records the implementation.

## 17\. Implementation notes (built 2026-11-01)

- Controller: ActiveClientsController.summary (src/modules/sales-crm/api/active-clients.controller.ts), GET /api/v1/sales/clients/summary; the route takes no query parameter.

- Service: ActiveClientQueryService.summary (application/active-client-query.service.ts) over ActiveClientReadRepository (infrastructure/active-client-read.repository.ts) and BANK\_FIRST\_USER\_PORT.summarize.

- Audit: none (ordinary read).
