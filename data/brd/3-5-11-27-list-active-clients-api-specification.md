---
pageId: "138444831"
title: "3.5.11.27. List Active Clients API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-06T04:32:55.047Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138444831/3.5.11.27.+List+Active+Clients+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.27. List Active Clients API Specification

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Publication is not CI or deployment evidence. New in the Active Clients release.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D11, D15).** Confirm Payment now sets the stage SUBSCRIBED (LIVE follows the HR Admin's first sign-in), so this list shows banks whose prospect stage is SUBSCRIBED or LIVE (a Subscribed client must be listed, or the Super Admin could not reach Invite HR Admin). Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.27 List Active Clients |
| Method / path | GET /api/v1/sales/clients |
| Exposure | PUBLIC HTTP; authenticated; BUILT 2026-11-01 (commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed |
| Owner | Sales CRM |
| Consumer | Active Clients frontend screen (grid) |

Returns a page of active clients: banks whose prospect is stage SUBSCRIBED or LIVE (IB-51; payment approval makes a bank Subscribed, Live follows its HR Admin's first sign-in), whose payment is confirmed and whose bank (tenant) status is ACTIVE (decision A1). With status=INACTIVE (alias ARCHIVED) it lists archived clients instead. Every Sales role sees every client whatever its creator, owner or target (A8). A row carries no contact value, so no masking applies to this list.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. Permission SALES\_CRM.CLIENT.READ (passive, no step-up MFA), granted to Super Admin, Sales Head, Sales Manager and Sales Executive. There is no path-based narrowing: all four roles see all clients (A8). A caller without the permission is 403/2008. A bank user whose own bank is inactive is refused earlier by the tenant access gate with 403/4002 (never a Sales user).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| If-Match | Not used (read) |
| Idempotency-Key | Not used (read) |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

No path parameter. No body. No unknown or repeated query parameter (400/0001).

| Query parameter | Type | Rule |
| --- | --- | --- |
| page | integer | default 1 |
| limit | integer | default SALES\_CRM\_CLIENTS\_PAGE\_DEFAULT\_LIMIT = 25 (D3: the Sales CRM default is 20, so a module setting is added); maximum 100 |
| search | string | 1-100 characters after trimming; literal, case-insensitive over bank name, Bank ID (tenantCode, for example TEN-1001) and city; the characters %, \_ and \[ are escaped |
| stateId | UUID | state of the bank; a value that matches nothing is an empty page, never 404 |
| executiveUserId | UUID | the current prospect owner (after a deactivation transfer this may be a Manager, a Head or a Super Admin); matching nothing is an empty page |
| status | ACTIVE \| INACTIVE \| ARCHIVED | default ACTIVE; ARCHIVED is accepted case-insensitively as an input alias of INACTIVE; responses always say INACTIVE; any other value is 400/0001 |
| sortBy | onboardedAt \| bankName \| tenantCode \| branchCount | default onboardedAt; other value 400/0001 (D16) |
| sortDirection | asc \| desc (also ASC \| DESC; case-insensitive, PO ruling R5) | default desc for onboardedAt and branchCount, asc for bankName and tenantCode |

Default order: newest onboarded first, where onboarded is completed\_at of the prospect's COMPLETED target; tie-break the numeric suffix of tenantCode ascending.

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/clients?status=ACTIVE&search=urban&page=1&limit=25
Authorization: Bearer <access-token>
```

## 6\. Business rules and processing

Entry order: route quota 429/4108, SALES\_CRM.CLIENT.READ (403/2008), then query validation (400/0001). One snapshot-read statement returns the items and the total over the published bank projection (tenant\_bank\_projection) joined to sales\_prospects (stage SUBSCRIBED or LIVE), the COMPLETED target and organisation\_status equal to the requested status. The executive name is read for the page's owners only (ProspectOwnerLabels). hrAdminState is read from BANK\_FIRST\_USER\_PORT.readStates (3.5.1.I4) for the page's tenant ids (at most 100) after the page is cut, so a failure of Identity is 503/4107 and a partial row set is never returned (D17). hrAdminState is Identity's fact about the bank's first user, not a client status: NOT\_INVITED (also when the invitation expired or was revoked, D15), INVITED (PENDING and unexpired) or ACTIVE. Search, filters and paging take no lock.

## 7\. Response DTO and field semantics

Success envelope ADR-0053 (data), meta per ADR-0051 (page, limit, total, totalPages), top-level. totalPages is total divided by limit rounded up, and 0 when the result is empty (PO ruling R5). meta carries no evaluatedAt.

| Field | Type | Notes |
| --- | --- | --- |
| tenantId | uuid |  |
| tenantCode | string | Bank ID, for example TEN-1001 |
| bankName | string |  |
| bankType | { id, code, name } | read live from the projection |
| city | string |  |
| state | { id, code, name } |  |
| executive | { userId, name } \| null | the current prospect owner; null only for an integrity gap |
| onboardedAt | ISO 8601 UTC | completed\_at of the COMPLETED target |
| branchCount | integer | declared branch count |
| tier | { code, name } | derived from the branch count |
| hrAdminState | NOT\_INVITED \| INVITED \| ACTIVE | see section 6 |
| status | ACTIVE \| INACTIVE | so the UI can grey an inactive row when the archived switch is on (D5); no status column or chip is added |

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
      "tenantCode": "TEN-1001",
      "bankName": "Example Co-operative Bank",
      "bankType": { "id": "7ed1b478-f3d8-466f-9216-3e10eaa36001", "code": "URBAN_CO_OP", "name": "Urban Co-operative Bank" },
      "city": "Pune",
      "state": { "id": "7ed1b478-f3d8-466f-9216-3e10eaa37001", "code": "MH", "name": "Maharashtra" },
      "executive": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30002", "name": "Ravi Example" },
      "onboardedAt": "2026-11-01T09:30:00.000Z",
      "branchCount": 24,
      "tier": { "code": "TIER_2", "name": "Tier 2" },
      "hrAdminState": "NOT_INVITED",
      "status": "ACTIVE"
    }
  ],
  "meta": { "page": 1, "limit": 25, "total": 1, "totalPages": 1 }
}
```

## 9\. Concurrency, transaction and replay

Read only. One snapshot-read statement for items and total, no locks (D17), no NOLOCK, no provider I/O under a lock. No ETag, no Idempotency-Key. SALES\_CRM\_QUERY\_TIMEOUT\_MS bounds the query.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed (unknown or repeated parameter, bad status, sortBy, sortDirection, search, UUID) |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4002 | 403 | Access to this organisation is currently disabled. (only for a bank user whose own bank is not ACTIVE, never a Sales user; ADR-0065 tenant access gate; PO ruling A30) |
| 4107 | 503 | Sales CRM temporarily unavailable (also the Identity port's UNAVAILABLE and an unreachable rate limiter) |
| 4108 | 429 | Sales CRM rate limit exceeded (with a Retry-After header: the actual wait, else the window) |

Messages are the published texts of docs/blueprint/error-codes.md. The 4002 text was fixed by PO ruling A30 (2026-11-01): it carries no tenant id and no state name. Permission denial stays 403, temporary dependencies stay 503.

## 11\. Error JSON examples

### HTTP 400 / 0001

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Sales CRM read budget (SALES\_CRM\_READ\_RATE\_LIMIT\_PER\_IP and \_PER\_USER, window SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS), counted per route per 60-second window through the shared SQL limiter: 120 per server-observed IP and 60 per signed-in actor. SalesCrmRateLimiter.admit runs first in the handler. Over budget is 429/4108 with Retry-After (the actual wait, else the window). An unreachable limiter is 503/4107, never an allow. limit at most 100; search at most 100 characters.

## 13\. Audit, notification and PII

Audit: none (ordinary read). Log: none. No notification. No contact value is returned or logged.

## 14\. Frontend behaviour

Default status=ACTIVE. The archived switch sends status=INACTIVE (ARCHIVED is accepted); grey the row using status. Use filter-options (3.5.11.29) to fill the state and executive dropdowns and the summary (3.5.11.28) for the KPI tiles (the KPIs ignore the list's search and filters). Open details through 3.5.11.30.

## 15\. Acceptance tests

All four Sales roles see all active clients; default is ACTIVE only; status=INACTIVE and status=archived (any case) list archived clients; any other status 400/0001; search escapes %, \_ and \[; stateId and executiveUserId filter, an unknown id gives an empty page; default sort onboardedAt desc with the tenantCode tie-break and each sortBy/sortDirection; limit default 25, over 100 400/0001; unknown or repeated parameter 400/0001; no contact value in a row; an Identity outage gives 503/4107 and no partial rows; a Subscribed bank (payment approved, HR Admin not yet signed in) and a Live bank are listed (IB-51); a bank still PROSPECT is not listed; caller without permission 403/2008; rate limit 429/4108.

## 16\. Release dependencies and references

Depends on Tenant lifecycle (3.5.4.I1, status ACTIVE), BANK\_FIRST\_USER\_PORT.readStates (3.5.1.I4), Confirm Payment (3.5.11.24) and the one-time backfill (A5). Decision record docs/decisions/2026-11-01-active-clients.md (A1, A8 to A11), ADR-0065, ADR-0066, error codes in docs/blueprint/error-codes.md. Siblings: 3.5.11.28 to 3.5.11.35.

## Change note

2026-11-01: page created from the approved design; not built.

2026-11-01: PO ruling A30 fixes the 4002 message as exactly "Access to this organisation is currently disabled." (no tenant id, no state name); the earlier "Tenant <tenantId> is suspended" text and its pending confirmation are withdrawn.

**2026-11-01 (built):** the route is built (commit 75d900b; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). meta is { page, limit, total, totalPages }; sortDirection accepts asc, desc, ASC and DESC (R5). Section 17 records the implementation.

## 17\. Implementation notes (built 2026-11-01)

- Controller: ActiveClientsController.list (src/modules/sales-crm/api/active-clients.controller.ts), route /api/v1/sales/clients, @SkipThrottle with the Sales CRM budgets. Query DTO: api/dto/list-clients-query.dto.ts; meta DTO: api/dto/client-list-meta.dto.ts.

- Service and repository: ActiveClientQueryService (application/active-client-query.service.ts) over ActiveClientReadRepository (infrastructure; one rowset of sales\_prospects stage LIVE, the confirmed COMPLETED target and tenant\_bank\_projection, page and total together). hrAdminState comes from BANK\_FIRST\_USER\_PORT.readStates for the page's tenant ids.

- Default limit 25 through the setting SALES\_CRM\_CLIENTS\_PAGE\_DEFAULT\_LIMIT. status defaults to ACTIVE; INACTIVE and the alias ARCHIVED list archived clients. A row carries no contact value.

- Audit: none (ordinary read).
