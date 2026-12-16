---
pageId: "137625767"
title: "3.5.11.29. List Active Client Filter Options API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-11-02T03:35:31.280Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137625767/3.5.11.29.+List+Active+Client+Filter+Options+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.29. List Active Client Filter Options API Specification

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Publication is not CI or deployment evidence. New in the Active Clients release.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.29 List Active Client Filter Options |
| Method / path | GET /api/v1/sales/clients/filter-options |
| Exposure | PUBLIC HTTP; authenticated; BUILT 2026-11-01 (commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed |
| Owner | Sales CRM |
| Consumer | Active Clients frontend screen (State and Executive dropdowns) |

Returns the states and the executives (current prospect owners) that hold at least one client of either status (ACTIVE or INACTIVE), each sorted by name, to fill the grid's filter dropdowns. The options do not depend on the list's status filter. Declared before the {tenantId} route so the static segment wins.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.CLIENT.READ (no step-up MFA), granted to Super Admin, Sales Head, Sales Manager and Sales Executive; no path-based narrowing (A8). Missing permission is 403/2008. A bank user whose own bank is inactive is refused earlier by the tenant access gate with 403/4002 (never a Sales user).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| If-Match / Idempotency-Key | Not used (read) |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

No path parameter, no body. No query parameter (NoQueryParametersDto): the route does not follow the list's status, and any parameter, including status, is 400/0001. No search parameter; not paginated (bounded by the number of states and of Sales owners).

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/clients/filter-options
Authorization: Bearer <access-token>
```

## 6\. Business rules and processing

PO answer of 2026-11-01 (decision record A28, D32). States: every state that holds at least one client of either status (bank ACTIVE or INACTIVE), sorted by name. Executives: every user who is the current prospect owner of at least one client of either status; after a deactivation transfer or Assign Prospect Owner that may be a Sales Executive, Manager or Head or a Super Admin, and each user appears once. Each option is { userId, name, role }: name is the display name (the same label as a list row's executive.name) and role is SALES\_EXECUTIVE, SALES\_MANAGER, SALES\_HEAD or SUPER\_ADMIN (a Super Admin is told by the actual platform authority, the others by the owner's business position), so the UI can label the dropdown as Name (Sales Manager). Sorted by name case-insensitively, then userId. The list's executiveUserId and stateId filters work on either status, so a filter picked from these options can legitimately return an empty page for the other status. No lock; one read.

## 7\. Response DTO and field semantics

| Field | Type | Notes |
| --- | --- | --- |
| states | \[{ id, code, name }\] | sorted by name |
| executives | \[{ userId, name, role }\] | sorted by name (case-insensitive), then userId; role is SALES\_EXECUTIVE \| SALES\_MANAGER \| SALES\_HEAD \| SUPER\_ADMIN; the userId is what executiveUserId of the list takes |

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "states": [
      { "id": "7ed1b478-f3d8-466f-9216-3e10eaa37001", "code": "MH", "name": "Maharashtra" }
    ],
    "executives": [
      { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30002", "name": "Ravi Example", "role": "SALES_MANAGER" }
    ]
  }
}
```

## 9\. Concurrency, transaction and replay

Read only; no locks (D17). No ETag, no Idempotency-Key.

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
| 4107 | 503 | Sales CRM temporarily unavailable (also an unreachable rate limiter) |
| 4108 | 429 | Sales CRM rate limit exceeded (with a Retry-After header: the actual wait, else the window) |

## 11\. Error JSON examples

### HTTP 403 / 2008

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "2008",
  "message": "Operation not permitted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Sales CRM read budget (SALES\_CRM\_READ\_RATE\_LIMIT\_PER\_IP and \_PER\_USER, window SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS), counted per route per 60-second window through the shared SQL limiter: 120 per server-observed IP and 60 per signed-in actor. SalesCrmRateLimiter.admit runs first in the handler. Over budget is 429/4108 with Retry-After (the actual wait, else the window). An unreachable limiter is 503/4107, never an allow.

## 13\. Audit, notification and PII

Audit: none. Log: none. Names of users and states only; no contact value.

## 14\. Frontend behaviour

Load once per screen; the options do not change with the archived switch, so no reload is needed when it changes. Show the dropdown label as Name (Role). Send the chosen ids as stateId and executiveUserId to 3.5.11.27; a chosen option may return an empty page for the status being viewed.

## 15\. Acceptance tests

States and owners with at least one client of either status are returned, sorted by name (case-insensitive) then userId; no status parameter, and any query parameter is 400/0001; each executive carries role (SALES\_EXECUTIVE, SALES\_MANAGER, SALES\_HEAD or SUPER\_ADMIN); a post-transfer Manager, Head or Super Admin owner appears once; an owner of only archived clients appears; missing permission 403/2008; rate limit 429/4108.

## 16\. Release dependencies and references

Depends on Tenant lifecycle (3.5.4.I1) and the Active Clients list (3.5.11.27). Decision record docs/decisions/2026-11-01-active-clients.md (A9, A26, A28, D32), ADR-0065. Siblings: 3.5.11.27, 3.5.11.28, 3.5.11.30 to 3.5.11.35.

## Change note

2026-11-01: page created from the approved design; not built. 2026-11-01 (PO answer): the optional status parameter and the proposed default are removed; options cover clients of either status; executives carry role.

2026-11-01: PO ruling A30 fixes the 4002 message as exactly "Access to this organisation is currently disabled." (no tenant id, no state name); the earlier "Tenant <tenantId> is suspended" text and its pending confirmation are withdrawn.

**2026-11-01 (built):** the route is built (commit 75d900b; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). Section 17 records the implementation.

## 17\. Implementation notes (built 2026-11-01)

- Controller: ActiveClientsController.filterOptions (src/modules/sales-crm/api/active-clients.controller.ts), declared before the :tenantId route. Service: ActiveClientQueryService.filterOptions (application/active-client-query.service.ts) over ActiveClientReadRepository (clientStates, clientOwnerIds).

- An owner who is neither a Super Admin nor in a Sales position (not producible after the deactivation transfer) is omitted from executives rather than listed without a role.

- Audit: none (ordinary read).
