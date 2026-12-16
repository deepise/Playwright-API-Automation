---
pageId: "137789726"
title: "3.5.11.34. Deactivate Client API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-06T04:40:17.365Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137789726/3.5.11.34.+Deactivate+Client+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.34. Deactivate Client API Specification

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Publication is not CI or deployment evidence. New in the Active Clients release.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D10, D11, D15).** A client is a bank whose prospect stage is Subscribed (payment approved) or Live (its HR Admin has first signed in), so a client at either stage can be archived. Deactivate leaves the prospect at the stage it had; the prospect status shown by the Sales Pipeline becomes INACTIVE for an archived bank whatever its stage (the only way to be INACTIVE). Where this page says the prospect stays LIVE, read: stays at its stage, Subscribed or Live.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.34 Deactivate Client (UI label: Archive) |
| Method / path | POST /api/v1/sales/clients/{tenantId}/deactivate |
| Exposure | PUBLIC HTTP; authenticated; BUILT 2026-11-01 (commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed |
| Owner | Sales CRM (calls TENANT\_LIFECYCLE\_PORT.deactivate, 3.5.4.I1, owned by Tenant Management) |
| Consumer | Active Clients frontend (Archive button) |

Sets the bank INACTIVE (decision A19). The canonical route word is deactivate (matching the INACTIVE value, D1, D2); the UI label stays Archive. The converted prospect (stage Subscribed or Live, amended 2026-12-06 IB-51), the completed target, the ownership and every history row are untouched: the prospect keeps its stage and is still owned. Archived clients leave every KPI and the default list; the status filter shows them.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.CLIENT.DEACTIVATE (requiresStepUpMfa: true) with fresh MFA (403/2009 otherwise). Super Admin only; the actual Super Admin is also confirmed inside the transaction (PLATFORM\_SUPER\_ADMIN\_AUTHORITY). Any other caller is 403/2008.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| If-Match | Not used: the state-based refusals decide (unlike Edit Client) |
| Idempotency-Key | Required (428/4104 missing); operation sales-crm.clients.deactivate, resource the tenant id; same key and request replays the original 200; same key with another request 409/4109 |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path tenantId: UUID (malformed 400/0001). No query parameter. No body (any body field is 400/0001).

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/clients/7ed1b478-f3d8-466f-9216-3e10eaa34001/deactivate
Authorization: Bearer <access-token>
Idempotency-Key: 3a4b5c6d-7e8f-4a1b-9c2d-0e1f2a3b4c5d
```

## 6\. Business rules and processing

Order: route quota 429/4108, 403/2008, 403/2009, 404/4125 (unknown or still PROSPECT), then under the lock the conditional update organisation\_status = INACTIVE WHERE organisation\_status = ACTIVE; deactivating an INACTIVE bank is 409/4126 (a lost race is the same typed refusal, never a double write). inactivated\_at is set; activated\_at is kept. Mapping of the TENANT\_LIFECYCLE\_PORT.deactivate result: DEACTIVATED is the 200; ALREADY (the bank is already INACTIVE; nothing written, no audit event) is 409/4126; NOT\_FOUND or WRONG\_STATE with current PROSPECT is 404/4125; UNAVAILABLE is 503/4107 (Sales CRM), while an Authorization outage answers 503/2020. Nothing is written when a refusal or UNAVAILABLE is returned.

Effect on external users (A20, A20a, A29, ADR-0065): from that moment every user who belongs to this bank is refused by the tenant access gate (one user belongs to exactly one bank; a user with no bank assignment is an internal user and is not gated). The gate runs on every authenticated request, so an active session is blocked at its very next request (403/4002) with no session revocation and no waiting for token expiry. Public answers per step when the bank is not ACTIVE (status unreadable in brackets): access-token guard 403/4002 (503/1073); Login 401/1001, attempt failed TENANT\_INACTIVE, no lockout count (503/1003); Verify Login MFA 401/1007 (503/1010); Refresh Access Token 401/1017 (503/1019); Validate Invitation 400/1040 (503/1042); Accept Invitation 400/1040, the invitation stays PENDING (503/1045); Verify Activation MFA 400/1046 (503/1053). Logout stays allowed. If a status read fails the step fails closed with its own 503 above, never an allow. Nothing is deleted or revoked.

The HR Admin's pending invitation is left PENDING, not revoked (PO answer of 2026-11-01, A26, D11): acceptance is refused while the bank is not ACTIVE, it expires normally (48 hours default), and it works again after Restore. The owner and any Sales ownership obligations are unchanged.

## 7\. Response DTO and field semantics

HTTP 200.

| Field | Type | Notes |
| --- | --- | --- |
| tenantId | uuid |  |
| status | "INACTIVE" |  |
| inactivatedAt | ISO 8601 UTC | set by this call |

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
    "status": "INACTIVE",
    "inactivatedAt": "2026-11-05T11:00:00.000Z"
  }
}
```

## 9\. Concurrency, transaction and replay

READ COMMITTED SQL unit of work, no NOLOCK. Lock order (A22, canonical 14-step order): actor gate (2, if any), tenant lifecycle (3, tenants:lifecycle:<tenantId>), Sales CRM prospect gate (10). Conditional UPDATE ... WHERE organisation\_status = ACTIVE. Deactivate versus restore, and deactivate versus invite, are serialised by the tenant lifecycle lock (step 3; never an invitation on an inactive bank). Replay: the Idempotency-Key ledger.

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
| 4126 | 409 | This client is not active |

## 11\. Error JSON examples

### HTTP 409 / 4126

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4126",
  "message": "This client is not active",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Sales CRM mutation budget: 60 per IP and 20 per actor, per route per 60-second window (SALES\_CRM\_MUTATION\_RATE\_LIMIT\_PER\_IP, \_PER\_USER, SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS); over budget is 429/4108 with Retry-After. No body. A limiter failure is the owning module's 503, never an allow (Sales CRM 503/4107).

## 13\. Audit, notification and PII

Same transaction: Sales CRM CLIENT\_DEACTIVATED (resource type SALES\_CLIENT, resource id the tenant id) and Tenant Management BANK\_DEACTIVATED (resource TENANT), ids and status change only. Refusals (review ruling R4): ONE event type, CLIENT\_COMMAND\_REFUSED (resource SALES\_CLIENT), with result DENIED or FAILED and a reason from this route's subset of CLIENT\_NOT\_ACTIVE (already INACTIVE) and PATH\_NOT\_ALLOWED (a non-Super Admin path); a missing permission or MFA is audited by Authorization and not repeated. Per-request refusals by the tenant access gate are not audited (they would flood the outbox); they log one debug line, warn for a 503. Log: none for this call; the audit events are the record. No notification.

## 14\. Frontend behaviour

Show Archive only when allowedActions contains DEACTIVATE; confirm with the Super Admin that the bank's users will be signed out of access immediately. Use a new Idempotency-Key per submission. After success, refresh details and the grid; the client moves to the archived list.

## 15\. Acceptance tests

Super Admin deactivates an ACTIVE client (at stage Subscribed and at stage Live); any other role 403/2008; stale MFA 403/2009; unknown or PROSPECT 404/4125; already INACTIVE 409/4126; two concurrent deactivations leave one success; deactivate versus restore serialised; prospect keeps its stage (Subscribed or Live) and its prospect status becomes INACTIVE, target, ownership and history untouched; the HR Admin's next request 403/4002, login 401/1001, refresh refused, logout allowed; pending HR invitation stays PENDING and acceptance is refused; a user with no bank assignment (an internal user) is not gated; missing key 428/4104; replay; client leaves KPIs and default list; audit rows CLIENT\_DEACTIVATED and BANK\_DEACTIVATED; rate limit 429/4108.

## 16\. Release dependencies and references

Depends on TENANT\_LIFECYCLE\_PORT.deactivate (3.5.4.I1), EXTERNAL\_TENANT\_ACCESS\_PORT (3.5.2.I4), TENANT\_OPERATIONAL\_STATUS\_PORT (3.5.4.I2), the guard step 3b (3.5.1.I1) and login amendments (3.5.1.1, 3.5.1.2, 3.5.1.4, 3.5.1.13, 3.5.1.14). Decision record docs/decisions/2026-11-01-active-clients.md (A3, A19, A20, A20a, A22, A26, D7, D11, D12, D21), ADR-0065. Siblings: 3.5.11.33, 3.5.11.35.

## Change note

2026-11-01: page created from the approved design; not built. 2026-11-01 (one bank per user, A29): the effect on external users now reads every user who belongs to this bank; the several-memberships and internal-role-never-blocked rules are removed.

**2026-11-01 (built):** the route is built (commit 75d900b; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). Audit of refusals rewritten to the single CLIENT\_COMMAND\_REFUSED event (R4). Section 17 records the implementation.

## 17\. Implementation notes (built 2026-11-01)

- Controller: ActiveClientsController.deactivate (src/modules/sales-crm/api/active-clients.controller.ts), POST /api/v1/sales/clients/:tenantId/deactivate, 200. Guard: ClientCommandEntryGuard (api/client-command-entry.guard.ts). Service: ClientLifecycleService (application/client-lifecycle.service.ts) through TENANT\_LIFECYCLE\_PORT.deactivate; outcome mapping in application/client-outcome-errors.ts. The response DTO is api/dto/client-deactivation-response.dto.ts (tenantId, status, inactivatedAt).

- Deactivate cancels and withdraws nothing: the pending HR Admin invitation stays PENDING and the target and the prospect are untouched. Errors: 4125, 4126 (already inactive), 2008, 2009; nothing else changes.

- Audit of refusals: CLIENT\_COMMAND\_REFUSED, resource SALES\_CLIENT, result DENIED or FAILED, closed reason list for the client commands: CLIENT\_NOT\_ACTIVE, CLIENT\_NOT\_INACTIVE, HR\_ADMIN\_ALREADY\_INVITED, HR\_ADMIN\_INVITATION\_NOT\_RESENDABLE, HR\_ADMIN\_EMAIL\_UNAVAILABLE, RESEND\_COOLDOWN, RESEND\_LIMIT, REGISTRATION\_NUMBER\_TAKEN, PATH\_NOT\_ALLOWED. Published through SalesCrmRefusalAuditInterceptor (subject CLIENT).
