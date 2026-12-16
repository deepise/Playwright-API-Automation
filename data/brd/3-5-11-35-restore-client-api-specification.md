---
pageId: "137625786"
title: "3.5.11.35. Restore Client API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-06T04:40:31.885Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137625786/3.5.11.35.+Restore+Client+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.35. Restore Client API Specification

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Publication is not CI or deployment evidence. New in the Active Clients release.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D10, D15).** An archived client may be at the stage Subscribed or Live; Restore changes only the bank status and leaves the prospect at that stage. After a restore the prospect status shown by the Sales Pipeline returns to the one derived from its stage (ACTIVE for Subscribed and Live).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.35 Restore Client |
| Method / path | POST /api/v1/sales/clients/{tenantId}/restore |
| Exposure | PUBLIC HTTP; authenticated; BUILT 2026-11-01 (commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed |
| Owner | Sales CRM (calls TENANT\_LIFECYCLE\_PORT.restore, 3.5.4.I1, owned by Tenant Management) |
| Consumer | Active Clients frontend (archived list, Restore) |

Sets an INACTIVE (archived) bank ACTIVE again (decision A19). The design file has Archive only; Restore is a PO-approved addition. The converted prospect (stage Subscribed or Live, amended 2026-12-06 IB-51), target, ownership and history were never changed, so nothing is rebuilt.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.CLIENT.RESTORE (requiresStepUpMfa: true) with fresh MFA (403/2009 otherwise). Super Admin only; the actual Super Admin is also confirmed inside the transaction (PLATFORM\_SUPER\_ADMIN\_AUTHORITY). Any other caller is 403/2008.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| If-Match | Not used: the state-based refusals decide |
| Idempotency-Key | Required (428/4104 missing); operation sales-crm.clients.restore, resource the tenant id; same key and request replays the original 200; same key with another request 409/4109 |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path tenantId: UUID (malformed 400/0001). No query parameter. No body (any body field is 400/0001).

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/clients/7ed1b478-f3d8-466f-9216-3e10eaa34001/restore
Authorization: Bearer <access-token>
Idempotency-Key: 6d7e8f90-a1b2-4c3d-8e4f-5a6b7c8d9e0f
```

## 6\. Business rules and processing

Order: route quota 429/4108, 403/2008, 403/2009, 404/4125 (unknown or still PROSPECT), then under the lock the conditional update organisation\_status = ACTIVE WHERE organisation\_status = INACTIVE; restoring a client that is not INACTIVE (for example an ACTIVE one) is 409/4127 (a lost race is the same typed refusal). inactivated\_at is cleared; activated\_at is kept (it is set once and immutable). Mapping of the TENANT\_LIFECYCLE\_PORT.restore result: RESTORED is the 200; ALREADY (the bank is already ACTIVE; nothing written, no audit event) is 409/4127; NOT\_FOUND or WRONG\_STATE with current PROSPECT is 404/4125; UNAVAILABLE is 503/4107 (Sales CRM), while an Authorization outage answers 503/2020. Nothing is written when a refusal or UNAVAILABLE is returned.

Effect on external users: the tenant access gate allows the bank's users again. Users can sign in again on their next attempt; existing unexpired sessions resume until their own expiry (no re-login storm); the HR Admin's invitation that stayed PENDING is usable again if it has not expired. Restore re-appears the client in the default list and in every KPI.

## 7\. Response DTO and field semantics

HTTP 200.

| Field | Type | Notes |
| --- | --- | --- |
| tenantId | uuid |  |
| status | "ACTIVE" |  |

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
    "status": "ACTIVE"
  }
}
```

## 9\. Concurrency, transaction and replay

READ COMMITTED SQL unit of work, no NOLOCK. Lock order (A22, canonical 14-step order): actor gate (2, if any), tenant lifecycle (3, tenants:lifecycle:<tenantId>), Sales CRM prospect gate (10). Conditional UPDATE ... WHERE organisation\_status = INACTIVE. Restore versus deactivate is serialised by the tenant lifecycle lock (step 3). Replay: the Idempotency-Key ledger.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4104 | 428 | Required Sales CRM request precondition is missing (Idempotency-Key) |
| 4107 | 503 | Sales CRM temporarily unavailable (including the Tenant Management port's UNAVAILABLE) |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request |
| 4125 | 404 | Client not found |
| 4127 | 409 | This client is not archived |

## 11\. Error JSON examples

### HTTP 409 / 4127

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4127",
  "message": "This client is not archived",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Sales CRM mutation budget: 60 per IP and 20 per actor, per route per 60-second window (SALES\_CRM\_MUTATION\_RATE\_LIMIT\_PER\_IP, \_PER\_USER, SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS); over budget is 429/4108 with Retry-After. No body. A limiter failure is the owning module's 503, never an allow (Sales CRM 503/4107).

## 13\. Audit, notification and PII

Same transaction: Sales CRM CLIENT\_RESTORED (resource type SALES\_CLIENT, resource id the tenant id) and Tenant Management BANK\_RESTORED (resource TENANT), ids and status change only. Refusals (review ruling R4): ONE event type, CLIENT\_COMMAND\_REFUSED (resource SALES\_CLIENT), with result DENIED or FAILED and a reason from this route's subset of CLIENT\_NOT\_INACTIVE (not archived) and PATH\_NOT\_ALLOWED (a non-Super Admin path); a missing permission or MFA is audited by Authorization and not repeated. Log: none. No notification.

## 14\. Frontend behaviour

Show Restore only on the archived list when allowedActions contains RESTORE. Use a new Idempotency-Key per submission. After success refresh details and the grid; the client returns to the default list.

## 15\. Acceptance tests

Super Admin restores an INACTIVE client; any other role 403/2008; stale MFA 403/2009; unknown or PROSPECT 404/4125; ACTIVE client 409/4127; concurrent restores leave one success; restore versus deactivate serialised; activated\_at kept and inactivated\_at cleared; the bank's users can sign in again and existing unexpired sessions work; the pending HR invitation is usable if unexpired; missing key 428/4104; replay; audit rows CLIENT\_RESTORED and BANK\_RESTORED; rate limit 429/4108.

## 16\. Release dependencies and references

Depends on TENANT\_LIFECYCLE\_PORT.restore (3.5.4.I1) and the tenant access gate (3.5.2.I4, 3.5.1.I1). Decision record docs/decisions/2026-11-01-active-clients.md (A3, A19, A20a, A22, D21), ADR-0065. Siblings: 3.5.11.33, 3.5.11.34.

## Change note

2026-11-01: page created from the approved design; not built.

**2026-11-01 (built):** the route is built (commit 75d900b; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). Audit of refusals rewritten to the single CLIENT\_COMMAND\_REFUSED event (R4). Section 17 records the implementation.

## 17\. Implementation notes (built 2026-11-01)

- Controller: ActiveClientsController.restore (src/modules/sales-crm/api/active-clients.controller.ts), POST /api/v1/sales/clients/:tenantId/restore, 200. Guard: ClientCommandEntryGuard (api/client-command-entry.guard.ts). Service: ClientLifecycleService (application/client-lifecycle.service.ts) through TENANT\_LIFECYCLE\_PORT.restore; outcome mapping in application/client-outcome-errors.ts. The response DTO is api/dto/client-restoration-response.dto.ts (tenantId, status).

- Errors: 4125, 4127 (not inactive), 2008, 2009; nothing else changes.

- Audit of refusals: CLIENT\_COMMAND\_REFUSED, resource SALES\_CLIENT, result DENIED or FAILED, closed reason list for the client commands: CLIENT\_NOT\_ACTIVE, CLIENT\_NOT\_INACTIVE, HR\_ADMIN\_ALREADY\_INVITED, HR\_ADMIN\_INVITATION\_NOT\_RESENDABLE, HR\_ADMIN\_EMAIL\_UNAVAILABLE, RESEND\_COOLDOWN, RESEND\_LIMIT, REGISTRATION\_NUMBER\_TAKEN, PATH\_NOT\_ALLOWED. Published through SalesCrmRefusalAuditInterceptor (subject CLIENT).
