---
pageId: "138379415"
title: "3.5.11.32. Resend HR Admin Invitation API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-11-02T03:36:08.901Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138379415/3.5.11.32.+Resend+HR+Admin+Invitation+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.32. Resend HR Admin Invitation API Specification

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Publication is not CI or deployment evidence. New in the Active Clients release.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.32 Resend HR Admin Invitation |
| Method / path | POST /api/v1/sales/clients/{tenantId}/hr-admin-invitation/resend |
| Exposure | PUBLIC HTTP; authenticated; BUILT 2026-11-01 (commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed |
| Owner | Sales CRM (calls BANK\_FIRST\_USER\_PORT.resend, 3.5.1.I4, owned by Identity) |
| Consumer | Active Clients frontend (client details, Resend Invite) |

Re-sends the bank's pending HR Admin invitation (decision A16): the token rotates, the previous email is withdrawn and a new USER\_INVITATION email is queued, as Resend User Invitation 3.5.1.17 does. The rotated invitation keeps its target\_tenant\_id.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN with fresh MFA (403/2009 otherwise). Same authority as Invite HR Admin (3.5.11.31): Super Admin for any client; Head, Manager and Executive only for a client they currently own (exact owner, not downline); anyone else 403/2008. The bank must be ACTIVE (404/4125 unknown or PROSPECT; 409/4126 INACTIVE).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| If-Match | Not used (state-based refusals decide) |
| Idempotency-Key | Required (428/4104 missing); ledger operation sales-crm.clients.resend-hr-admin-invite, resource the tenant id. The key must differ per resend click: every Identity resend is not replayable beyond the cooldown. Same key with another request 409/4109. |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path tenantId: UUID (malformed 400/0001). No query parameter. No body (any body field is 400/0001).

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/clients/7ed1b478-f3d8-466f-9216-3e10eaa34001/hr-admin-invitation/resend
Authorization: Bearer <access-token>
Idempotency-Key: 0c8f1d52-2b7e-4a69-8d3a-6e5f4a3b2c1d
```

## 6\. Business rules and processing

Valid only while the bank's invitation is PENDING and unexpired; otherwise 409/4129 (none, expired, revoked, accepted). The existing Resend User Invitation limits apply unchanged because the port reuses InvitationTokenService.rotate and its checks (D18): at most IDENTITY\_INVITATION\_MAX\_RESENDS (default 5) resends per invitation, then 403/1060; at least IDENTITY\_INVITATION\_RESEND\_COOLDOWN\_SECONDS (default 30) between sends, else 429/1059 with Retry-After. Order of checks: 4108, 2008, 2009, 4125, owner rule 2008, 4126, then under the locks 4129, 1059, 1060, and the port's outage and rate-limit refusals (4107, 4108, 2020). Mapping of the port's typed results: TENANT\_NOT\_ACTIVE with current UNKNOWN or PROSPECT is 404/4125 and with current INACTIVE is 409/4126; NOT\_RESENDABLE is 409/4129; COOLDOWN is 429/1059 with Retry-After; LIMIT is 403/1060; RATE\_LIMITED (Identity invitation-management limiter) is 429/4108 with Retry-After; STEP\_UP\_REQUIRED is 403/2009; NOT\_PERMITTED is 403/2008. An unreadable Identity or Tenant Management dependency is the typed UNAVAILABLE result and answers 503/4107 (Sales CRM); an Authorization outage answers 503/2020. Nothing is written when a refusal or UNAVAILABLE is returned. The UI shows Send Invite while the details say there is no pending invitation and Resend Invite while one exists (allowedActions RESEND\_HR\_ADMIN\_INVITE).

## 7\. Response DTO and field semantics

HTTP 200.

| Field | Type | Notes |
| --- | --- | --- |
| tenantId | uuid |  |
| invitationId | uuid | the same invitation, rotated |
| expiresAt | ISO 8601 UTC |  |
| resendCount | integer |  |
| resendsRemaining | integer | 5 minus resendCount |
| nextResendAt | ISO 8601 UTC | send time plus the cooldown |
| deliveryStatus | "QUEUED" |  |

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
    "invitationId": "7ed1b478-f3d8-466f-9216-3e10eaa3a001",
    "expiresAt": "2026-11-04T10:05:00.000Z",
    "resendCount": 1,
    "resendsRemaining": 4,
    "nextResendAt": "2026-11-02T10:05:30.000Z",
    "deliveryStatus": "QUEUED"
  }
}
```

## 9\. Concurrency, transaction and replay

Same unit of work and lock order as Invite HR Admin (A22): invitee email (1), invitee user gate (2), tenant lifecycle 3 (TENANT\_OPERATIONAL\_STATUS\_PORT.lockActive), Authorization locks (8, 9), then the Sales CRM prospect gate (10) where the owner is re-checked. The old token and queued email are withdrawn and the new email queued in the same transaction (as 3.5.1.17). The Idempotency-Key replay returns the original result for the same key and request.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1059 | 429 | Invitation resend cooldown is active (Retry-After) |
| 1060 | 403 | Invitation resend limit exceeded |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted (including a non-owner) |
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4002 | 403 | Access to this organisation is currently disabled. |
| 4104 | 428 | Required Sales CRM request precondition is missing (Idempotency-Key) |
| 4107 | 503 | Sales CRM temporarily unavailable (including the Identity port's or Tenant Management's UNAVAILABLE) |
| 4108 | 429 | Sales CRM rate limit exceeded (also the Identity invitation-management limiter's refusal) |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request |
| 4125 | 404 | Client not found |
| 4126 | 409 | This client is not active |
| 4129 | 409 | There is no pending HR Admin invitation to resend |

## 11\. Error JSON examples

### HTTP 409 / 4129

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4129",
  "message": "There is no pending HR Admin invitation to resend",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 429 / 1059

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1059",
  "message": "Invitation resend cooldown is active",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Sales CRM mutation budget: 60 per IP and 20 per actor, per route per 60-second window (SALES\_CRM\_MUTATION\_RATE\_LIMIT\_PER\_IP, \_PER\_USER, SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS); over budget is 429/4108 with Retry-After. Identity invitation-management limiter (A13): 10 per actor and 30 per IP per 60-second window (IDENTITY\_INVITATION\_MANAGEMENT\_RATE\_LIMIT\_PER\_ACTOR, \_PER\_IP, \_WINDOW\_SECONDS); its refusal is also 429/4108 with Retry-After. Resend cooldown 30 seconds (429/1059) and at most 5 resends per invitation (403/1060). A limiter failure is the owning module's 503, never an allow (Sales CRM 503/4107).

## 13\. Audit, notification and PII

Audit (same transaction): Identity USER\_INVITATION\_RESENT and Sales CRM CLIENT\_HR\_ADMIN\_INVITATION\_RESENT (resource type SALES\_CLIENT, ids only: tenant, invitation, resendCount). Built 2026-11-01 (review ruling R4): a refused resend publishes ONE event type, CLIENT\_COMMAND\_REFUSED (resource SALES\_CLIENT), with result DENIED or FAILED and a reason from this route's subset of CLIENT\_NOT\_ACTIVE, HR\_ADMIN\_INVITATION\_NOT\_RESENDABLE, RESEND\_COOLDOWN, RESEND\_LIMIT and PATH\_NOT\_ALLOWED (a non-owner); a missing permission or step-up MFA is audited by Authorization and not repeated. The earlier wording (FAILED for 4129, cooldown and limit, DENIED for a permission or owner refusal) is superseded. Log: warn on an outage; never the name, email or phone. Notification: one new USER\_INVITATION email (template unchanged).

## 14\. Frontend behaviour

Show Resend Invite only when allowedActions contains RESEND\_HR\_ADMIN\_INVITE. Use a new Idempotency-Key for each click. Disable the button until hrAdmin.invitation.nextResendAt; show 1059 using Retry-After, 1060 as the resend limit reached, 4129 as no pending invitation (reload details).

## 15\. Acceptance tests

Super Admin and exact owner resend; non-owner 403/2008; stale MFA 403/2009; INACTIVE 409/4126; none, expired, revoked or accepted invitation 409/4129; second resend within 30 seconds 429/1059 with Retry-After; sixth resend 403/1060; token rotated and previous email withdrawn; target\_tenant\_id kept; missing key 428/4104; new key per click; same key with other request 409/4109; one new outbox row; audit rows without personal values; rate limit 429/4108.

## 16\. Release dependencies and references

Depends on BANK\_FIRST\_USER\_PORT (3.5.1.I4), TENANT\_OPERATIONAL\_STATUS\_PORT (3.5.4.I2) and Resend User Invitation (3.5.1.17, InvitationTokenService.rotate). Decision record docs/decisions/2026-11-01-active-clients.md (A16, A22, D18), ADR-0066. Siblings: 3.5.11.30, 3.5.11.31.

## Change note

2026-11-01: page created from the approved design; not built. 2026-11-01 (PO ruling A30): the 4002 message is exactly "Access to this organisation is currently disabled." (it no longer names the tenant id). 2026-11-01: lock-step numbers aligned to the canonical order (tenants:lifecycle is step 3, later steps 4 to 14).

**2026-11-01 (built):** the route is built (commit 75d900b; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). Audit section rewritten to the single CLIENT\_COMMAND\_REFUSED event (R4). Section 17 records the implementation.

## 17\. Implementation notes (built 2026-11-01)

- Controller: ActiveClientsController.resendHrAdminInvitation (src/modules/sales-crm/api/active-clients.controller.ts), POST /api/v1/sales/clients/:tenantId/hr-admin-invitation/resend, 200. Guard: ClientCommandEntryGuard (api/client-command-entry.guard.ts). Service: ClientHrAdminService.resend (application/client-hr-admin.service.ts) through BANK\_FIRST\_USER\_PORT.resend in the route's unit of work.

- Errors 4129, 1059 (429 with Retry-After) and 1060 are mapped from the port's typed outcomes (application/client-outcome-errors.ts); 1059 and 1060 are Identity's InvitationResendCooldownException and InvitationResendLimitExceededException, exported from Identity's public-api.

- Audit of refusals: CLIENT\_COMMAND\_REFUSED, resource SALES\_CLIENT, result DENIED or FAILED, closed reason list for the client commands: CLIENT\_NOT\_ACTIVE, CLIENT\_NOT\_INACTIVE, HR\_ADMIN\_ALREADY\_INVITED, HR\_ADMIN\_INVITATION\_NOT\_RESENDABLE, HR\_ADMIN\_EMAIL\_UNAVAILABLE, RESEND\_COOLDOWN, RESEND\_LIMIT, REGISTRATION\_NUMBER\_TAKEN, PATH\_NOT\_ALLOWED. Published through SalesCrmRefusalAuditInterceptor (subject CLIENT).
