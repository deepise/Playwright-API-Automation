---
pageId: "137691204"
title: "3.5.11.23. Send Payment Details API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-12-01T18:11:26.973Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137691204/3.5.11.23.+Send+Payment+Details+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.23. Send Payment Details API Specification

**Approved design — 2026-10-31; implemented on local branch feat/my-page (2026-11-01). Local validation only; GitHub CI and deployment unverified. Publication is not code, migration, seed, CI or deployment evidence.** New in the My Page release (decisions M11, M14; ADR-0064; PO rulings of 2026-11-01). The items formerly marked TBC were settled by the PO and are folded into the sections below.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.23 Send Payment Details |
| Method / path | POST /api/v1/sales/targets/{targetId}/payment-details/send |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetRequestsController.sendPaymentDetails, TargetPaymentSendService) |
| Owner | Sales CRM (delivery by Notifications 3.5.9.9, audience EXTERNAL\_EMAIL) |
| Consumer | My Page frontend |

Emails the bank's primary or secondary contact (C19: the secondary contact is optional) the organisation's legal name and bank details through Notifications, so the bank can pay. The first successful send sets the payment state SENT (the target is then Awaiting Payment). Resend is allowed until payment is confirmed.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.PAYMENT\_SEND, held by Super Admin, Sales Head, Sales Manager and Sales Executive. No fresh MFA (decision M10). Scope (C20): a Head, Manager or Executive may send only for a target assigned to themself; a Super Admin for any. A target outside scope, including a downline member's, is 404/4113. Permission and scope are decided before the body or the Idempotency-Key is read.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| Idempotency-Key | Required, 1-100 ASCII \[A-Za-z0-9.\_:-\]; missing 428/4104; malformed 400/0001 |
| If-Match | Not used (C15): resend is allowed, so the call carries no version precondition |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path targetId: UUID. No query parameter. Unknown body fields are 400/0001.

```typescript
type RequestDto = {
  recipient: 'PRIMARY' | 'SECONDARY'; // PAYMENT_RECIPIENT: which bank contact receives the email
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/targets/7ed1b478-f3d8-466f-9216-3e10eaa35001/payment-details/send
Authorization: Bearer <access-token>
Idempotency-Key: payment-send-001
Content-Type: application/json
```

```json
{
  "recipient": "PRIMARY"
}
```

## 6\. Business rules and processing

Validation order (2026-11-01, G3): entry guard (route quota 429/4108, then SALES\_CRM.TARGET.PAYMENT\_SEND and the target scope 403/2008, 404/4113) before the body and Idempotency-Key are read; then body shape 400/0001 and the Idempotency-Key 428/4104 (this route takes no If-Match, so there is no version step); then the handler rules: status OPEN (a COMPLETED or CLOSED target is 409/4115); stage Subscription Requested (otherwise 409/4117); Organisation Details exist (otherwise 409/4120); the chosen bank contact exists and has an email address (otherwise 409/4117; SECONDARY is 409/4117 when the prospect has no secondary contact).

In one unit of work: Sales CRM asks Notifications (3.5.9.9) to store one request of type SALES\_PAYMENT\_DETAILS (category TRANSACTIONAL, max priority NORMAL, EMAIL only) with audience type EXTERNAL\_EMAIL and audienceValue the chosen contact's email address; a PAYMENT\_SENT row (recipient\_kind, notification\_id, actor) is appended to sales\_target\_events; on the first send the target's payment state becomes SENT with payment\_sent\_at (a resend leaves paymentSentAt as first set) and the row version changes; TARGET\_PAYMENT\_DETAILS\_SENT is published. Delivery by the email provider happens after commit under Notifications' outbox and retries. Every send, first or resend, is audited and recorded in the event history. The email uses the chosen contact's name and address (the secondary contact when recipient is SECONDARY).

**Notification idempotency key:** sales-payment:<targetId>:<recipient>:<sequence>, where the sequence is the number of the target's PAYMENT\_SENT events for that recipient plus one (C13). The API takes one Idempotency-Key through the shared replay ledger. The generated email contains no secret.

**Email template SALES\_PAYMENT\_DETAILS** (seeded from the PO-supplied HTML design, subject "Payment details for your InsightBox subscription", never carries a code comment). Sales CRM supplies these business variables (C18, which supersedes the C13 list); an optional organisation value that is not set is sent as an em dash (U+2014) and nothing else, required ones as stored:

| Placeholder | Source |
| --- | --- |
| contactName | The chosen bank contact's name (primary or secondary) |
| bankName | The prospect's bank name (the bank being invoiced) |
| referenceCode | The bank's tenant code |
| legalName | Organisation Details: legal name |
| beneficiaryName | Organisation Details: bank beneficiary name |
| orgBankName | Organisation Details: the organisation's bank name |
| branch | Organisation Details: bank branch |
| accountNumber | Organisation Details: bank account number (full, in the email body only; never in audit or logs) |
| ifscCode | Organisation Details: IFSC |
| accountType | Organisation Details: CURRENT or SAVINGS |
| cin, gstin, pan, registeredAddress | Organisation Details (optional; em dash when not set) |
| billingContactName, billingEmail, billingPhone | Organisation Details (optional; em dash when not set) |
| senderName, senderPosition | The acting user's display name and business position label (for example Sales Executive) |

supportEmail, logoUrl, companyAddress, appVersion, currentYear and recipientEmail are platform-filled by Notifications; the organisation's own support email is never sent.

**Resend rule:** allowed while the target is OPEN at Subscription Requested, any number of times and to either recipient, until Confirm Payment (3.5.11.24); after confirmation 409/4115. Each resend uses a new Idempotency-Key and a new sequence. Reopen (3.5.11.19) returns the target to Under Negotiation and clears the SENT state.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  targetId: string;
  recipient: 'PRIMARY' | 'SECONDARY';
  paymentState: 'SENT';
  paymentSentAt: string; // ISO 8601 UTC
  displayStatus: 'AWAITING_PAYMENT' | 'OVERDUE';
  version: string; // tg1. token
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

Success means Notifications durably accepted the email request (outbox), not that the bank received it (C13).

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "targetId": "7ed1b478-f3d8-466f-9216-3e10eaa35001",
    "recipient": "PRIMARY",
    "paymentState": "SENT",
    "paymentSentAt": "2026-10-31T09:30:00.000Z",
    "displayStatus": "AWAITING_PAYMENT",
    "version": "tg1.5"
  }
}
```

## 9\. Concurrency, transaction and replay

READ COMMITTED SQL unit of work, no NOLOCK, no provider I/O while locks are held (email delivery is after commit). Locks in the canonical order, then the target gate; Organisation Details are read in the same unit. Idempotency-Key is scoped by actor and operation in the shared SQL replay ledger for 24 hours: authority is rechecked, the same body returns the original result with no new email, event or audit, another body is 409/4109. Two concurrent first sends serialise on the target gate; the second is a resend.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 0003 | 413 | Request payload too large |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4104 | 428 | Required Sales CRM request precondition is missing |
| 4107 | 503 | Sales CRM temporarily unavailable (including a Notifications outage; nothing committed) |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request |
| 4113 | 404 | Target not found |
| 4115 | 409 | This target cannot be changed in its current state |
| 4117 | 409 | Payment details cannot be sent for this target |
| 4120 | 409 | Organisation details are not configured |

Business permission denial stays 403, temporary dependencies stay 503, and resource existence is not disclosed before entry authority. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

### HTTP 409 / 4120

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4120",
  "message": "Organisation details are not configured",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: mutations 60/IP and 20/user per 60 seconds, separate per-route bucket. Body at most 32 KiB. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

TARGET\_PAYMENT\_DETAILS\_SENT (category SALES\_CRM, resource SALES\_PROSPECT) with targetId, prospectId, tenantId, recipient kind (PRIMARY or SECONDARY), notificationId and the actor; never the email address, account number or any bank detail. Email delivery is audited by Notifications. Notifications keeps the address in the recipient (external\_email) and delivery rows like any destination, with the same retention and masking. Logs: warn on a Notifications or store outage; never an address or account number.

**Refused-write audit (2026-11-01, G4, C25).** A refused write is audited with result DENIED (FAILED for the 4107 outage) as TARGET\_COMMAND\_REFUSED (resource type SALES\_TARGET), written after the refusing transaction rolled back, in its own short outbox insert (@AuditRefusal, SalesCrmRefusalAuditInterceptor); it never changes the business answer. Metadata is ids, counts and the operation only (operation, targetId, prospectCount), never a name, reason text, bank detail, email address or personal field. failure.reasonCode is one of a closed list of 16 codes covering 4101, 4105-4107, 4110, 4113-4124, 4133 and the path refusal: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE, STALE\_VERSION, TARGET\_NOT\_CHANGEABLE, STAGE\_TRANSITION\_NOT\_ALLOWED, REASSIGNMENT\_PENDING, ASSIGNEE\_NOT\_ELIGIBLE, NO\_ELIGIBLE\_REVIEWER, PAYMENT\_DETAILS\_NOT\_SENDABLE, PAYMENT\_NOT\_SENT, PAYMENT\_ALREADY\_CONFIRMED, ORGANISATION\_DETAILS\_NOT\_CONFIGURED, CREATOR\_MUST\_RECEIVE\_TARGET, CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET, DEPENDENCY\_UNAVAILABLE. Permission and fresh-MFA refusals stay audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated; 400/0001, 428 and 429 are not audited.

## 14\. Frontend behaviour

Offer Send only for an OPEN target at Subscription Requested, with a PRIMARY or SECONDARY choice; after the first success show Awaiting Payment and keep the action as Resend. Generate a new Idempotency-Key per user action and reuse it only for an identical retry. Show 4120 as 'ask a Super Admin to configure the organisation details'. Bank details are read-only here; only a Super Admin edits them (3.5.11.26).

## 15\. Acceptance tests

Each of Executive, Manager and Head sends for own target only (a downline member's target 404/4113); Super Admin sends for any; wrong stage 409/4117; closed or completed 409/4115; no organisation details 409/4120; first send sets SENT and paymentSentAt and writes event, audit and one EXTERNAL\_EMAIL notification; resend to the other recipient allowed and audited; SECONDARY works when the prospect has a secondary contact and is 409/4117 when it has none; replay returns the original result with no second email; body conflict 409/4109; missing key 428/4104; the template renders every placeholder and contains no secret; an unset optional organisation value renders as an em dash; the address and account number never appear in logs or audit; Notifications outage 503/4107 with nothing committed; rate limit 429/4108; no MFA required.

## 16\. Release dependencies and references

Uses Notifications 3.5.9.9 (EXTERNAL\_EMAIL audience, type SALES\_PAYMENT\_DETAILS, ADR-0064), Get Organisation Details 3.5.11.25, Reopen 3.5.11.19, Confirm Payment 3.5.11.24 and the data model 3.6.11.2 (contact\_kind), 3.6.11.6 and 3.6.11.7. Decision record docs/decisions/2026-10-31-my-page.md (M11, M14, C13, C18, C19, C20). Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20, my own view) and the former section 17 (items to be confirmed) are folded into the body: the C18 template variables replace the earlier placeholder list; the notification key sequence, accepted-by-Notifications meaning of success, 4117 for a missing secondary contact, 4115 after confirmation and a resend keeping paymentSentAt are settled; the secondary recipient now works (C19); the published error texts are used.

2026-11-01 (My Page gap review, docs/decisions/2026-10-31-my-page.md G2, G3, G4, C25): the response keeps its own shape (targetId, recipient, paymentState, paymentSentAt, displayStatus, version); it is not the shared target row that Update Stage, Reopen, Reassign and Confirm Payment now answer. The validation order is stated in section 6; refused writes are audited as TARGET\_COMMAND\_REFUSED (section 13).
