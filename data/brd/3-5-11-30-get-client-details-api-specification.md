---
pageId: "138477622"
title: "3.5.11.30. Get Client Details API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-08T08:33:46.953Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138477622/3.5.11.30.+Get+Client+Details+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.30. Get Client Details API Specification

**Built 2026-11-01 (Active Clients slice 4, branch feat/active-clients, commit 75d900b).** Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. The PO review of 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, review rulings R1 to R5) is built in. Publication is not CI or deployment evidence. New in the Active Clients release.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.30 Get Client Details |
| Method / path | GET /api/v1/sales/clients/{tenantId} |
| Exposure | PUBLIC HTTP; authenticated; BUILT 2026-11-01 (commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed |
| Owner | Sales CRM |
| Consumer | Active Clients frontend screen (details modal) |

Returns one client for the details modal: Organisation, Location, Primary contact, optional Secondary contact, Bank HR Head with invitation state, Relationship, contactsMasked and allowedActions (decisions A10, A12, A13). It also supplies the ETag that Edit Client (3.5.11.33) sends as If-Match. An INACTIVE client is returned (read-only for display).

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.CLIENT.READ (no step-up MFA), granted to Super Admin, Sales Head, Sales Manager and Sales Executive; every role may read every client (A8). What differs by caller is contact disclosure (A12) and allowedActions.

Contact disclosure (A12): every contact email and phone (primary contact, secondary contact, Bank HR Head, and the office phone, which is treated as a phone) is exactly one field each. A Super Admin and a Sales Head always get them in full. A Sales Manager or Sales Executive gets them in full only for a client they own (the prospect's owner\_user\_id equals the caller) and masked for every other client. The decision is made once per response by one helper (contactDisclosureOf). Masking uses the platform's maskEmail and maskPhone (src/shared/utils/masking.ts, outputs verified against the code): email keeps the first character of the local part and the whole domain, every other local-part character becoming \* (rajesh@bank.com becomes r\*\*\*\*\*@bank.com; a one-character local part is fully hidden, a@bank.com becomes \*@bank.com; a value that is not local@domain becomes \*\*\*); phone keeps a leading + and the last four digits, every other digit becoming \* and formatting characters being dropped (+919876543210, twelve digits, becomes +\*\*\*\*\*\*\*\*3210, that is eight asterisks; four digits or fewer become \*\*\*). The stored countryCode and mobileNumber are joined as +<countryCode><mobileNumber> before masking and output. contactsMasked is true when the caller received masked values.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| If-Match / Idempotency-Key | Not used (read) |
| Response | ETag: "tp1.<token>" (the existing prospect version, which already covers the bank stamp, the contacts and the stage; it is the If-Match of Edit Client); Cache-Control: no-store (the response carries contacts and Identity facts); Retry-After on 429 |

## 4\. Path, query and request DTO

Path tenantId: UUID (malformed 400/0001). No query parameter (any is 400/0001). No body.

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/clients/7ed1b478-f3d8-466f-9216-3e10eaa34001
Authorization: Bearer <access-token>
```

## 6\. Business rules and processing

A tenant that is unknown or still a PROSPECT is 404/4125. An INACTIVE client is returned. The response is assembled by Sales CRM from its prospect, target, contact and ownership tables joined to the published bank projection; the HR Admin block comes from BANK\_FIRST\_USER\_PORT.readDetail (3.5.1.I4). If Identity is unavailable the response is 503/4107 (no partial details).

allowedActions (a convenience; each route still enforces everything): INVITE\_HR\_ADMIN when the caller holds the permission, is the Super Admin or the exact owner (owner\_user\_id equals the caller; not a Head's or Manager's downline), the client is ACTIVE and hrAdmin.state is NOT\_INVITED; RESEND\_HR\_ADMIN\_INVITE when the same authority holds and hrAdmin.state is INVITED; EDIT and DEACTIVATE for a Super Admin on an ACTIVE client; RESTORE for a Super Admin on an INACTIVE client.

hrAdmin.state is derived: ACTIVE when userStatus is ACTIVE; INVITED when the latest invitation is PENDING and unexpired; otherwise NOT\_INVITED (D15: includes expired or revoked, so the UI offers Send Invite again; hrAdmin.invitation.status says which). invitationsSent is the sum of (resend\_count + 1) over the bank's invitations. A PENDING invitation past expires\_at is reported EXPIRED. nextResendAt is lastSentAt plus the cooldown. The design's Manager under Relationship is omitted.

## 7\. Response DTO and field semantics

manager omitted. subscriptionStartDate (ISO 8601 UTC) is the instant the prospect moved to SUBSCRIBED, which is the confirmed payment time and equals onboardedAt. subscriptionEndDate (ISO 8601 UTC) is one year after the start: the same UTC moment a year later (29 February becomes 28 February in a non-leap year). Both are derived on read from the confirmed payment and nothing new is stored; renewals are not modelled, so the end is always start plus one year. An expired subscription is returned as is. Added 2026-12-08 (IB-62).

| Field | Type | Notes |
| --- | --- | --- |
| tenantId, tenantCode, bankName, status | uuid, string, string, ACTIVE \| INACTIVE |  |
| organisation | { bankType, registrationNumber, website, headOfficeLocation, streetAddress, branchCount, employeeCount, tier, coreBankingSolution, existingMisSolution } | references as { id, code, name }; nullable fields are null |
| location | { city, district, state, pinCode } | state as { id, code, name } |
| primaryContact | { countryCode, mobileNumber, name, designation, email, phone, officePhone } | disclosure A12 (masked or full). Built (review ruling R1): when the contact is shown in full, countryCode and mobileNumber are the stored values beside the joined phone; when masked both are null, so a masked caller can never rebuild the number. The secondary contact has the same shape. |
| secondaryContact | same shape or null | disclosure A12 |
| hrAdmin | null when the bank never had a first-user invitation, else the object below |  |
| relationship | { executive: { userId, name }, onboardedAt, subscriptionStartDate, subscriptionEndDate } |  |
| contactsMasked | boolean | true when the caller got masked values |
| sales | { leadSource: { id, code, name }, leadRating } \| null | Built (review ruling R1): returned to a Super Admin only, the one caller who may edit a client, so the Edit Client form can prefill the lead source and rating; null for every other caller. Notes are never returned: they are append-only and Edit Client appends the text it receives, so a prefilled note would be written again on every save. |
| allowedActions | string\[\] | INVITE\_HR\_ADMIN, RESEND\_HR\_ADMIN\_INVITE, EDIT, DEACTIVATE, RESTORE |

hrAdmin object:

| Field | Type | Notes |
| --- | --- | --- |
| userId, name | uuid, string |  |
| designation | string | constant "HR Admin" (UI label; the system role stays BANK\_HR\_HEAD) |
| email, phone | string | obey A12 (the HR Head is a contact too) |
| userStatus | string | Identity user status |
| state | NOT\_INVITED \| INVITED \| ACTIVE | derived, see section 6 |
| invitedBy | { userId, name } | the Sales user who invited |
| invitedAt, invitationsSent | ISO 8601 UTC, integer |  |
| invitation | { invitationId, status, sentAt, lastSentAt, expiresAt, resendCount, resendsRemaining, nextResendAt } \| null | latest invitation of the first user; status PENDING \| ACCEPTED \| EXPIRED \| REVOKED \| SUPERSEDED |

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
    "tenantCode": "TEN-1001",
    "bankName": "Example Co-operative Bank",
    "status": "ACTIVE",
    "organisation": {
      "bankType": { "id": "7ed1b478-f3d8-466f-9216-3e10eaa36001", "code": "URBAN_CO_OP", "name": "Urban Co-operative Bank" },
      "registrationNumber": "UCB/MH/2001/0042",
      "website": "https://www.example-bank.example",
      "headOfficeLocation": "Pune",
      "streetAddress": "12 Example Road",
      "branchCount": 24,
      "employeeCount": 310,
      "tier": { "code": "TIER_2", "name": "Tier 2" },
      "coreBankingSolution": { "id": "7ed1b478-f3d8-466f-9216-3e10eaa38001", "code": "CBS_A", "name": "CBS A" },
      "existingMisSolution": null
    },
    "location": { "city": "Pune", "district": "Pune", "state": { "id": "7ed1b478-f3d8-466f-9216-3e10eaa37001", "code": "MH", "name": "Maharashtra" }, "pinCode": "411001" },
    "primaryContact": { "name": "Rajesh Example", "designation": "CEO", "email": "r*****@bank.example", "phone": "+********3210", "officePhone": "+********4567" },
    "secondaryContact": null,
    "hrAdmin": {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa39001",
      "name": "Meera Example",
      "designation": "HR Admin",
      "email": "m****@bank.example",
      "phone": "+********1234",
      "userStatus": "INVITED",
      "state": "INVITED",
      "invitedBy": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30002", "name": "Ravi Example" },
      "invitedAt": "2026-11-02T10:00:00.000Z",
      "invitationsSent": 1,
      "invitation": {
        "invitationId": "7ed1b478-f3d8-466f-9216-3e10eaa3a001",
        "status": "PENDING",
        "sentAt": "2026-11-02T10:00:00.000Z",
        "lastSentAt": "2026-11-02T10:00:00.000Z",
        "expiresAt": "2026-11-04T10:00:00.000Z",
        "resendCount": 0,
        "resendsRemaining": 5,
        "nextResendAt": "2026-11-02T10:00:30.000Z"
      }
    },
    "relationship": {
      "executive": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30002", "name": "Ravi Example" },
      "onboardedAt": "2026-11-01T09:30:00.000Z",
      "subscriptionStartDate": "2026-11-01T09:30:00.000Z",
      "subscriptionEndDate": "2027-11-01T09:30:00.000Z"
    },
    "contactsMasked": true,
    "allowedActions": []
  }
}
```

Response header: ETag: "tp1.7". Masked values above are the code's output for the stored inputs rajesh@bank.example, +919876543210 (countryCode 91 joined with mobileNumber 9876543210), meera@bank.example and +919876541234; the masked office phone is the output of maskPhone for whatever free text was stored. Contact phones (PO ruling A32, 2026-11-01, corrected): the mobile number is stored as a calling code plus a national number (countryCode and mobileNumber, canonical E.164, as the Add Prospect mobile numbers, 3.5.11.1) and is joined as +<countryCode><mobileNumber> before masking; the office phone is a single free-text field officePhone of at most 25 characters, exactly as Add Prospect has it, with no calling-code handling, and is masked as a phone by maskPhone.

Built 2026-11-01 (R1): the example above predates the review ruling; in the built response each contact also carries countryCode and mobileNumber (null here, because the contacts are masked), and a Super Admin additionally receives the sales section.

## 9\. Concurrency, transaction and replay

Read only; no locks (D17). The ETag is the optimistic-concurrency token for Edit Client; the details read is not replayed or cached (Cache-Control: no-store).

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed (malformed tenantId, any query parameter) |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4002 | 403 | Access to this organisation is currently disabled. (fixed message, no tenant id; only for a bank user whose own bank is not ACTIVE, never a Sales user; ADR-0065; PO ruling A30, 2026-11-01) |
| 4107 | 503 | Sales CRM temporarily unavailable (also the Identity port's UNAVAILABLE and an unreachable rate limiter) |
| 4108 | 429 | Sales CRM rate limit exceeded (with a Retry-After header: the actual wait, else the window) |
| 4125 | 404 | Client not found (tenant id unknown or the bank is still a PROSPECT) |

## 11\. Error JSON examples

### HTTP 404 / 4125

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "4125",
  "message": "Client not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Sales CRM read budget (SALES\_CRM\_READ\_RATE\_LIMIT\_PER\_IP and \_PER\_USER, window SALES\_CRM\_RATE\_LIMIT\_WINDOW\_SECONDS), counted per route per 60-second window through the shared SQL limiter: 120 per server-observed IP and 60 per signed-in actor. SalesCrmRateLimiter.admit runs first in the handler. Over budget is 429/4108 with Retry-After (the actual wait, else the window). An unreachable limiter is 503/4107, never an allow.

## 13\. Audit, notification and PII

Audit: none (ordinary read). Log: none. Contacts are returned according to A12 and never logged. Known gap (open item parked by the PO until frontend integration): Get Prospect Details (3.5.11.4) and Get Target Details (3.5.11.17) return contacts unmasked to every Sales path, so masking on this screen can be bypassed until those pages adopt the same helper.

## 14\. Frontend behaviour

Show masked values as received and hide nothing based on role; use contactsMasked to explain the masking. Show an action only when allowedActions contains it. Keep the ETag and send it as If-Match on Edit Client. Show the HR Admin block as Send Invite when hrAdmin is null or state is NOT\_INVITED, and as Resend Invite when state is INVITED. An INACTIVE client is read-only (only RESTORE, for a Super Admin).

## 15\. Acceptance tests

Super Admin and Head see full contacts of every client; a Manager or Executive sees full contacts of an owned client and masked contacts of another (contactsMasked true); masking formats as above; allowedActions matrix for each role, owner and non-owner, ACTIVE and INACTIVE, each hrAdmin.state; unknown or PROSPECT tenant 404/4125; INACTIVE returned; ETag present and accepted as If-Match by Edit Client; hrAdmin null before any invitation; EXPIRED reported for a pending invitation past expires\_at; Identity outage 503/4107; malformed tenantId 400/0001; no contact value in logs.

## 16\. Release dependencies and references

Depends on BANK\_FIRST\_USER\_PORT.readDetail (3.5.1.I4), Tenant lifecycle (3.5.4.I1) and the shared masking utilities (3.4.1 section 32). Decision record docs/decisions/2026-11-01-active-clients.md (A10, A12 to A16), ADR-0065, ADR-0066. Siblings: 3.5.11.27 to 3.5.11.29, 3.5.11.31 to 3.5.11.35.

## Change note

2026-11-01: page created from the approved design; not built. 2026-11-01 (PO rulings A30 and A32): the 4002 message is "Access to this organisation is currently disabled."; the mobile number is a calling code plus a national number (countryCode, mobileNumber), while the office phone is a single free-text field officePhone of at most 25 characters as Add Prospect (corrects an earlier wording that gave the office phone a calling code and the example +912012344567).

**2026-11-01 (built):** the route is built (commit 75d900b; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). Review ruling R1 adds countryCode and mobileNumber to each contact and the Super Admin-only sales section; notes are not returned. Section 17 records the implementation.

**2026-12-08 (IB-62, PO):** relationship gains subscriptionStartDate (the instant the prospect became SUBSCRIBED; equals onboardedAt) and subscriptionEndDate (one year later, UTC). Derived on read from the confirmed payment: no column, no migration, no new error. Renewals are not modelled. The list (3.5.11.27) is unchanged. Decision record docs/decisions/2026-12-08-client-subscription-dates.md. Built locally on feat/client-subscription-dates; not pushed or deployed.

## 17\. Implementation notes (built 2026-11-01)

- Controller: ActiveClientsController.details (src/modules/sales-crm/api/active-clients.controller.ts), GET /api/v1/sales/clients/:tenantId, response DTO api/dto/client-details-response.dto.ts, ETag tp1. set on the response. Service: ActiveClientQueryService.details (application/active-client-query.service.ts); disclosure in domain/client-contact-disclosure.ts; allowedActions in domain/client-allowed-actions.ts; HR Admin block from BANK\_FIRST\_USER\_PORT.readDetail.

- The ETag returned here is the If-Match of Edit Client (3.5.11.33).

- Audit: none (ordinary read).
