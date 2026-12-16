---
pageId: "137691417"
title: "3.5.11.31. Invite HR Admin API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-11-02T03:35:56.895Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137691417/3.5.11.31.+Invite+HR+Admin+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.31. Invite HR Admin API Specification

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Publication is not CI or deployment evidence. New in the Active Clients release.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.31 Invite HR Admin |
| Method / path | POST /api/v1/sales/clients/{tenantId}/hr-admin-invitation |
| Exposure | PUBLIC HTTP; authenticated; BUILT 2026-11-01 (commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed |
| Owner | Sales CRM (calls BANK\_FIRST\_USER\_PORT, 3.5.1.I4, owned by Identity) |
| Consumer | Active Clients frontend (client details, Send Invite) |

Invites the bank's first user, the Bank HR Head (system role BANK\_HR\_HEAD; HR Admin is a UI label only), from the client details (decision A13). It sends one USER\_INVITATION email (same template, flow and transactional email outbox as Send User Invitation 3.5.1.16), plans a PENDING BANK\_HR\_HEAD assignment scoped to the tenant, creates or reuses the INVITED user and records the Sales user as the inviter. The designation is fixed (the constant "HR Admin"); it is not an input.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN (requiresStepUpMfa: true) with fresh MFA (403/2009 otherwise). Granted to Super Admin, Sales Head, Sales Manager and Sales Executive. Authority (A14): a Super Admin for any client; every other role (Head, Manager, Executive) only for a client they currently own (owner\_user\_id equals the caller, exact, not a Head's or Manager's downline). Anyone else is 403/2008 with no hint. The owner is read before the transaction (advisory) and re-checked after the Identity port's locks under the prospect gate, so an ownership transfer racing the invitation rolls it back. The bank must be ACTIVE: unknown or PROSPECT is 404/4125, INACTIVE is 409/4126.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| If-Match | Not used (a create) |
| Idempotency-Key | Required; missing 428/4104; same key and same body replays the original 201; same key with another body 409/4109; ledger operation sales-crm.clients.invite-hr-admin, resource the tenant id |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path tenantId: UUID (malformed 400/0001). No query parameter. Unknown body fields are 400/0001. Same validation and normalisation as Send User Invitation (3.5.1.16): names 1-100 characters, email normalised and encrypted at rest by Identity, phone by normalizePhoneNumber (the platform phone rule, no fixed 10 digits).

```typescript
type RequestDto = {
  firstName: string;   // 1-100 characters
  middleName?: string; // optional, 1-100 characters
  lastName: string;    // 1-100 characters
  email: string;       // normalised by Identity
  countryCode: string; // platform phone rule
  mobileNumber: string;
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/clients/7ed1b478-f3d8-466f-9216-3e10eaa34001/hr-admin-invitation
Authorization: Bearer <access-token>
Idempotency-Key: 5b0f6b0e-8a2c-4f0e-9d0b-1f2f3a4b5c6d
Content-Type: application/json
```

```json
{
  "firstName": "Meera",
  "lastName": "Example",
  "email": "meera@bank.example",
  "countryCode": "+91",
  "mobileNumber": "9876543210"
}
```

## 6\. Business rules and processing

Order of checks: route quota 429/4108, entry permission 403/2008, step-up 403/2009, tenant 404/4125, owner rule 403/2008, client ACTIVE 409/4126; then, under the locks (section 9): 409/4128, then the Identity port's own refusals (1054, 4108 rate limit, 4107 outage, 2020). Mapping of the port's typed results: TENANT\_NOT\_ACTIVE with current UNKNOWN or PROSPECT is 404/4125 and with current INACTIVE is 409/4126; ALREADY\_INVITED is 409/4128; EMAIL\_UNAVAILABLE is 409/1054; RATE\_LIMITED (Identity invitation-management limiter) is 429/4108 with Retry-After; STEP\_UP\_REQUIRED is 403/2009; NOT\_PERMITTED is 403/2008; INVALID\_REQUEST is 400/0001. An unreadable Identity or Tenant Management dependency is the typed UNAVAILABLE result and answers 503/4107 (Sales CRM); an Authorization outage answers 503/2020. Nothing is written when a refusal or UNAVAILABLE is returned; the unit of work rolls back.

One Bank HR Head per bank (A15): the first user is identified by Identity from user\_invitations.target\_tenant\_id. A new invitation is refused 409/4128 while the bank has a PENDING, unexpired invitation or a first user whose status is ACTIVE. An expired, revoked or superseded invitation allows a new one (the new invitee becomes the bank's first user; the old invitee stays an INVITED user with a dead invitation); a deactivated or locked first user also allows a new invitation (D10). An email that already belongs to a user past INVITED, or has an unexpired pending invitation elsewhere, is the existing 409/1054, exactly as 3.5.1.16.

Controlled path (A17, ADR-0066): the generic Send User Invitation and every other EXTERNAL role stay 503/1056; only this route, for exactly BANK\_HR\_HEAD at exactly a TENANT scope on exactly that tenant, uses controlled validate/plan/activate on the Authorization invitation port, with the status check through TENANT\_OPERATIONAL\_STATUS\_PORT (3.5.4.I2): the tenant must be ACTIVE at plan time and again at activation.

In one transaction: the user (created INVITED, or an invited-only user reused with the phone replaced), the invitation (target\_tenant\_id set, the Sales user as invited\_by\_user\_id), the PENDING BANK\_HR\_HEAD assignment scoped to the tenant, the encrypted email in the outbox, and the audit events. After commit, dispatch is woken. The token and link are never returned.

## 7\. Response DTO and field semantics

HTTP 201.

| Field | Type | Notes |
| --- | --- | --- |
| tenantId | uuid |  |
| userId | uuid | the invited HR Admin user |
| invitationId | uuid |  |
| expiresAt | ISO 8601 UTC | IDENTITY\_INVITATION\_EXPIRY\_HOURS (48 default) |
| hrAdminState | "INVITED" |  |
| deliveryStatus | "QUEUED" | the email is queued, not yet delivered |

## 8\. Success JSON

```json
{
  "httpStatus": 201,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa39001",
    "invitationId": "7ed1b478-f3d8-466f-9216-3e10eaa3a001",
    "expiresAt": "2026-11-04T10:00:00.000Z",
    "hrAdminState": "INVITED",
    "deliveryStatus": "QUEUED"
  }
}
```

## 9\. Concurrency, transaction and replay

READ COMMITTED SQL unit of work, no NOLOCK, no provider I/O while locks are held. Lock order (A22, step 3 tenants:lifecycle:<tenantId> between the user security gate and the Department catalogue): Identity invitee email lock (1), invitee user security gate (2), tenant lifecycle (3, through TENANT\_OPERATIONAL\_STATUS\_PORT.lockActive), Authorization role locks (8) and assignment lock (9), then the Sales CRM prospect gate (10), where the owner is re-read and the call rolls back if it is no longer the caller. Two simultaneous invitations for one bank leave exactly one success and one 4128. Invite versus deactivate never leaves an invitation on an inactive bank. Replay: the Idempotency-Key ledger returns the original 201 for the same key and body.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 0003 | 413 | Request body too large (a body over 32 KiB is refused before parsing and before authentication; ROUTE\_BODY\_LIMITS, review ruling R5) |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1054 | 409 | User cannot be invited in the current state (email belongs to a user past INVITED) |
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
| 4128 | 409 | An HR Admin has already been invited for this client |

## 11\. Error JSON examples

### HTTP 409 / 4128

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4128",
  "message": "An HR Admin has already been invited for this client",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 2008 (non-owner)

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

Sales CRM mutation budget: 60 per IP and 20 per actor, per route per 60-second window (SALES\_CRM\_MUTATION\_RATE\_LIMIT\_PER\_IP, \_PER\_USER, SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS); over budget is 429/4108 with Retry-After. Identity invitation-management limiter (A13): 10 per actor and 30 per IP per 60-second window (IDENTITY\_INVITATION\_MANAGEMENT\_RATE\_LIMIT\_PER\_ACTOR, \_PER\_IP, \_WINDOW\_SECONDS); its refusal is also 429/4108 with Retry-After. A limiter failure is the owning module's 503, never an allow (Sales CRM 503/4107). Body at most 32 KiB.

Built 2026-11-01 (R5): a body over 32 KiB is refused with 413/0003 before the body is parsed and before authentication (ROUTE\_BODY\_LIMITS in src/infrastructure/route-body-limits.ts).

## 13\. Audit, notification and PII

Audit (same transaction): Identity USER\_INVITED and USER\_INVITATION\_SENT (actor the Sales user, metadata purpose BANK\_FIRST\_USER and tenantId) and Sales CRM CLIENT\_HR\_ADMIN\_INVITED (resource type SALES\_CLIENT, ids only: tenant, invitation, user). Built 2026-11-01 (review ruling R4): a refused invitation publishes ONE event type, CLIENT\_COMMAND\_REFUSED (resource SALES\_CLIENT), with result DENIED or FAILED and a closed reason from this route's subset of CLIENT\_NOT\_ACTIVE, HR\_ADMIN\_ALREADY\_INVITED, HR\_ADMIN\_EMAIL\_UNAVAILABLE and PATH\_NOT\_ALLOWED (a non-owner); a missing permission or step-up MFA is audited by Authorization and not repeated. The earlier wording of separate DENIED and FAILED events with failureReasonCode is superseded. Log: warn for a rate limit or outage; never the name, email or phone. Notification: one USER\_INVITATION email through the existing template user-invitation/email/en-IN.html (role-neutral; no new template, CC parked).

## 14\. Frontend behaviour

Show Send Invite only when allowedActions of Get Client Details contains INVITE\_HR\_ADMIN. Generate a new Idempotency-Key per submission, reuse it only to retry the same body. Show 4128 as an invitation already exists (reload details), 4126 as the client being archived, 1054 as the email being unavailable, 2009 as a prompt for fresh MFA.

## 15\. Acceptance tests

Super Admin invites for any client; Head, Manager and Executive only for an exact-owner client; a Head or Manager for a downline member's client 403/2008; non-owner 403/2008 with no hint; stale MFA 403/2009; PROSPECT or unknown 404/4125; INACTIVE 409/4126; second invitation while PENDING or ACTIVE 409/4128; after expiry or revoke a new invitation succeeds; email of a user past INVITED 409/1054; two concurrent invitations leave one success and one 4128; owner transfer racing the invitation rolls back; invite versus deactivate; missing Idempotency-Key 428/4104; replay returns the original 201; another body 409/4109; the generic Send User Invitation still 503/1056 for a bank role; unknown fields 400/0001; one USER\_INVITATION outbox row; audit rows present without personal values; rate limit 429/4108.

## 16\. Release dependencies and references

Depends on BANK\_FIRST\_USER\_PORT (3.5.1.I4), TENANT\_OPERATIONAL\_STATUS\_PORT (3.5.4.I2), the controlled option of the Authorization invitation port (3.5.2.15, 3.5.2.17 section 13), the column user\_invitations.target\_tenant\_id (built in migration 20261101120000\_external\_tenant\_gate; the earlier name 20261101100000\_invitation\_target\_tenant was never used) and the permission SALES\_CRM.CLIENT.INVITE\_HR\_ADMIN. Consequence to know (A17, A26): a Bank HR Head can accept, set a password and sign in, but tenant-scoped authorization decisions keep answering 503/2020 until the real hierarchy adapter ships. Decision record docs/decisions/2026-11-01-active-clients.md (A13 to A15, A17, A22), ADR-0066. Siblings: 3.5.11.30, 3.5.11.32.

## Change note

2026-11-01: page created from the approved design; not built. 2026-11-01 (PO ruling A30): the 4002 message is exactly "Access to this organisation is currently disabled." (it no longer names the tenant id). 2026-11-01: lock-step numbers aligned to the canonical order (tenants:lifecycle is step 3, later steps 4 to 14).

**2026-11-01 (built):** the route is built (commit 75d900b; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). Audit section rewritten to the single CLIENT\_COMMAND\_REFUSED event (R4); 413/0003 added (R5); the migration name corrected. Section 17 records the implementation.

## 17\. Implementation notes (built 2026-11-01)

- Controller: ActiveClientsController.inviteHrAdmin (src/modules/sales-crm/api/active-clients.controller.ts), POST /api/v1/sales/clients/:tenantId/hr-admin-invitation, 201. Guard: ClientCommandEntryGuard (api/client-command-entry.guard.ts: route quota, then the entry permission and fresh MFA, before the body is read). Service: ClientHrAdminService.invite (application/client-hr-admin.service.ts) through BANK\_FIRST\_USER\_PORT.invite in the route's unit of work; the tenant (4125), the owner rule (2008) and the client state (4126) are decided in the service before the transaction, 4128 and the Identity refusals inside it; the owner is re-read under the prospect gate after the port's locks.

- The Identity refusal for an unavailable email is Identity's UserCannotBeInvitedException (1054), exported from Identity's public-api. A shared BankFirstUserEmailUnavailableException does not exist; any earlier reference to it (the decision record, the constants page) is superseded.

- Audit of refusals: CLIENT\_COMMAND\_REFUSED, resource SALES\_CLIENT, result DENIED or FAILED, closed reason list for the client commands: CLIENT\_NOT\_ACTIVE, CLIENT\_NOT\_INACTIVE, HR\_ADMIN\_ALREADY\_INVITED, HR\_ADMIN\_INVITATION\_NOT\_RESENDABLE, HR\_ADMIN\_EMAIL\_UNAVAILABLE, RESEND\_COOLDOWN, RESEND\_LIMIT, REGISTRATION\_NUMBER\_TAKEN, PATH\_NOT\_ALLOWED. Published through SalesCrmRefusalAuditInterceptor (subject CLIENT).
