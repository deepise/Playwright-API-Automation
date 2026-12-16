---
pageId: "137625602"
title: "3.5.11.24. Confirm Payment API Specification"
spaceKey: "MIDAS"
version: 11
lastModified: "2026-12-06T04:28:29.088Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137625602/3.5.11.24.+Confirm+Payment+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.24. Confirm Payment API Specification

**Approved design — 2026-10-31; implemented on feat/my-page and merged into batch-1 (PR #146, commit a5f16c2); GitHub CI not run on the PR; not deployed. Publication is not code, migration, seed, CI or deployment evidence.** New in the My Page release (decision M12; ADR-0063; PO rulings of 2026-11-01). The items formerly marked TBC were settled and are folded into the sections below.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D11, D13).** Confirm Payment now sets the prospect's stage to SUBSCRIBED (new eleventh stage, status Active), not LIVE. The target is COMPLETED and the bank ACTIVE in the same transaction, and the client's subscription cycle starts here. The stage becomes LIVE only when the bank's HR Admin first signs in successfully (Identity reports it inside the login transaction through TENANT\_FIRST\_SIGN\_IN\_PORT; Sales CRM appends a STAGE\_CHANGED target event Subscribed to Live by the signing-in user and audits CLIENT\_WENT\_LIVE). Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.24 Confirm Payment |
| Method / path | POST /api/v1/sales/targets/{targetId}/payment/confirm |
| Exposure | PUBLIC HTTP; authenticated; BUILT on feat/my-page (MyPageTargetCommandsController.confirmPayment, SalesTargetPaymentConfirmationService) |
| Owner | Sales CRM |
| Consumer | My Page frontend (Super Admin) |

A Super Admin confirms that the bank has paid. In one transaction the target becomes COMPLETED with payment state CONFIRMED, completed\_at and the confirmer are recorded, and the prospect's stage becomes SUBSCRIBED (status Active; amended IB-51, previously LIVE). The client's subscription cycle starts at this moment (the bank's first activation and the target's completion time are both written here). SUBSCRIBED becomes LIVE only when the bank's HR Admin first signs in. This is the only way to reach SUBSCRIBED. It is irreversible: a confirmed payment is never reopened.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.PAYMENT\_CONFIRM, granted to Super Admin only, with fresh MFA (403/2009 otherwise). Head, Manager and Executive are 403/2008 (the Super Admin path is required). A Super Admin may confirm any target, whoever owns it (C20: the only role that sees every target).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | No request body field is accepted (an unknown field is 400/0001) |
| If-Match | Required: the target ETag token (tg1.); missing 428/4104; malformed or repeated 400/0001; stale 412/4121 |
| Idempotency-Key | Not used: a repeat after success is 409/4119 |
| Response | ETag: the new tg1. token; Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

Path targetId: UUID (malformed 400/0001). No query parameter and no body.

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/targets/7ed1b478-f3d8-466f-9216-3e10eaa35001/payment/confirm
Authorization: Bearer <access-token>
If-Match: tg1.5
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

Validation order (2026-11-01, G3): entry guard (route quota 429/4108, then SALES\_CRM.TARGET.PAYMENT\_CONFIRM and the Super Admin path 403/2008, then fresh MFA 403/2009), body and path shape 400/0001, If-Match 428/4104, handler body rules, then, under the locks (C15): the target exists (404/4113); not CLOSED (409/4115); payment state not CONFIRMED, i.e. the target is not already COMPLETED (409/4119); payment state SENT (409/4118 when NOT\_SENT); then the version (412/4121). The only payment precondition is state SENT: an OVERDUE target may be confirmed.

In one unit of work: the target status becomes COMPLETED, payment\_state CONFIRMED, payment\_confirmed\_at, payment\_confirmed\_by (the actor), completed\_at and the row version are set; the prospect's sales stage becomes SUBSCRIBED (IB-51; the stage event reads Subscription Requested to Subscribed); a pending reassignment request on the target is cancelled through Approvals (C14); a PAYMENT\_CONFIRMED event is appended to sales\_target\_events; TARGET\_PAYMENT\_CONFIRMED is published. The owner at that moment keeps the credit. After this, no stage change, reopen, close or reassignment is possible (4115), and the target leaves My Page (Active Clients: built and merged into batch-1 by PR #147, commit 41fdd5e, 2026-11-02; local validation only, GitHub CI not run on the PR, not deployed; see 3.5.11.27 to 3.5.11.35 and the Active Clients decision record). The prospect, being Subscribed, is still owned: on a later user deactivation its owner changes to the recipient while the completed target and its credit stay untouched (C23). The email to the HR Admin stays the manual Invite HR Admin (3.5.11.31); payment approval only unlocks it. **Going Live (D13):** when the bank's HR Admin first signs in successfully, Identity reports it to Sales CRM through TENANT\_FIRST\_SIGN\_IN\_PORT inside the login's transaction; a SUBSCRIBED prospect becomes LIVE, a STAGE\_CHANGED event (Subscribed to Live, by the signing-in user) is appended to the completed target, and CLIENT\_WENT\_LIVE is audited (category SALES\_CRM, resource SALES\_CLIENT; metadata tenantId and prospectId only). Anything else is a no-op, so the report is safe on every login; a failed write rolls the login back (503/1010).

## 7\. Response DTO and field semantics

```typescript
type DataDto = TargetRowDto; // the shared row of 3.5.11.15 and 3.5.11.17, after the confirmation, including allowedActions; version is the new tg1. token, also in the ETag header
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

Row shape (2026-11-01, G2): the success response is the same target row as Get Target Details (3.5.11.17), including allowedActions for the caller on the target as left by the command, built once by buildTargetRow (target-row.ts). After the confirmation the stage is SUBSCRIBED (IB-51; prospectStatus ACTIVE, derived from the stage), targetStatus and displayStatus COMPLETED, paymentState CONFIRMED and pendingReassignment null. The row carries no reassignedAt (Get Target Details still has it). No visibility scope is applied to the response row.

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "targetId": "7ed1b478-f3d8-466f-9216-3e10eaa35001",
    "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
    "bankName": "Example Co-operative Bank",
    "tenantCode": "TEN-1001",
    "city": "Pune",
    "state": "Maharashtra",
    "stage": { "code": "SUBSCRIBED", "label": "Subscribed" },
    "prospectStatus": "ACTIVE",
    "targetStatus": "COMPLETED",
    "displayStatus": "COMPLETED",
    "priority": "HIGH",
    "name": "Q3 urban banks push",
    "periodType": "QUARTERLY",
    "periodLabel": "Q3 2026",
    "periodStart": "2026-10-01",
    "dueDate": "2026-12-31",
    "assignee": { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa30002", "displayName": "Ravi Example", "employeeCode": "EMP-2002", "positionCode": "SALES_EXECUTIVE" },
    "reassignedFrom": null,
    "pendingReassignment": null,
    "paymentState": "CONFIRMED",
    "paymentSentAt": "2026-10-31T09:30:00.000Z",
    "allowedActions": [],
    "version": "tg1.6"
  }
}
```

## 9\. Concurrency, transaction and replay

READ COMMITTED SQL unit of work, no NOLOCK, no provider I/O while locks are held. Locks in the canonical order: the Super Admin's security gate, the owner's gate, the bank's lifecycle lock (step 3, see the Active Clients amendment below), the reporting hierarchy, then the Sales CRM target and prospect gate. The target version and CK\_sales\_targets\_status\_shape (COMPLETED has completed\_at and CONFIRMED; the confirmation fields are all set or all null) guard the write; the target row and the prospect stage commit together or not at all. No replay ledger: a second call is 409/4119.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4104 | 428 | Required Sales CRM request precondition is missing |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4113 | 404 | Target not found |
| 4115 | 409 | This target cannot be changed in its current state |
| 4118 | 409 | Payment details have not been sent for this target |
| 4119 | 409 | Payment is already confirmed for this target |
| 4121 | 412 | Target state changed; refresh and retry |

Business permission denial stays 403, temporary dependencies stay 503, and resource existence is not disclosed before entry authority. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

### HTTP 409 / 4118

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4118",
  "message": "Payment details have not been sent for this target",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: mutations 60/IP and 20/user per 60 seconds, separate per-route bucket. No body. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

TARGET\_PAYMENT\_CONFIRMED (category SALES\_CRM, resource SALES\_PROSPECT) with targetId, prospectId, tenantId, the owner's user id and the actor; no bank detail. Refusals on this protected write publish DENIED/FAILED as the module's existing pattern does. No notification is sent by this call. Logs carry ids only.

**Refused-write audit (2026-11-01, G4, C25).** A refused write is audited with result DENIED (FAILED for the 4107 outage) as TARGET\_COMMAND\_REFUSED (resource type SALES\_TARGET), written after the refusing transaction rolled back, in its own short outbox insert (@AuditRefusal, SalesCrmRefusalAuditInterceptor); it never changes the business answer. Metadata is ids, counts and the operation only (operation, targetId, prospectCount), never a name, reason text, bank detail or personal field. failure.reasonCode is one of a closed list of 16 codes covering 4101, 4105-4107, 4110, 4113-4124, 4133 and the path refusal: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE, STALE\_VERSION, TARGET\_NOT\_CHANGEABLE, STAGE\_TRANSITION\_NOT\_ALLOWED, REASSIGNMENT\_PENDING, ASSIGNEE\_NOT\_ELIGIBLE, NO\_ELIGIBLE\_REVIEWER, PAYMENT\_DETAILS\_NOT\_SENDABLE, PAYMENT\_NOT\_SENT, PAYMENT\_ALREADY\_CONFIRMED, ORGANISATION\_DETAILS\_NOT\_CONFIGURED, CREATOR\_MUST\_RECEIVE\_TARGET, CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET, DEPENDENCY\_UNAVAILABLE. Permission and fresh-MFA refusals stay audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated; 400/0001, 428 and 429 are not audited.

## 14\. Frontend behaviour

Show the action to a Super Admin only, when allowedActions contains CONFIRM\_PAYMENT (an OPEN target with payment state SENT), with a confirmation dialog stating that it cannot be undone; request fresh MFA first (2009). On success remove the target from My Page. Show 4118 as 'payment details have not been sent' and 4119 as 'already confirmed'; on 4121 reload.

## 15\. Acceptance tests

Super Admin confirms a SENT target: COMPLETED, CONFIRMED, completed\_at, confirmer, prospect SUBSCRIBED (not LIVE; prospectStatus ACTIVE), bank ACTIVE, event (Subscription Requested to Subscribed) and audit in one transaction, owner keeps credit; the stage becomes LIVE only after the bank's HR Admin first signs in (one STAGE\_CHANGED Subscribed to Live event and one CLIENT\_WENT\_LIVE audit, none on a second sign-in); Head, Manager and Executive 403/2008; stale MFA 403/2009 before the path; NOT\_SENT 409/4118; second confirm 409/4119; CLOSED 409/4115; unknown target 404/4113; missing If-Match 428/4104; stale If-Match 412/4121; rollback leaves target and prospect unchanged; afterwards stage update, reopen and reassign are refused; rate limit 429/4108.

## 16\. Release dependencies and references

Follows Send Payment Details 3.5.11.23, Reopen 3.5.11.19 (Reopen is refused once confirmed) and the data model 3.6.11.6 and 3.6.11.7. Active Clients: built and merged into batch-1 by PR #147, commit 41fdd5e, 2026-11-02; local validation only, GitHub CI not run on the PR, not deployed (see 3.5.11.27 to 3.5.11.35 and the Active Clients decision record). Decision record docs/decisions/2026-10-31-my-page.md (M12, C6, C14, C15, C20, C23). Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: reconciled with the built code. The 2026-10-31 amendment (C20) and the former section 17 (items to be confirmed) are folded into the body: the check order 4113, 4115, 4119, 4118, 4121 is settled (C15); an OVERDUE target may be confirmed; a pending reassignment request is cancelled; nobody is notified; the response is the command row; the published error texts are used.

2026-11-01 (My Page gap review, docs/decisions/2026-10-31-my-page.md G2, G3, G4, C25): the success response is now the shared target row of 3.5.11.17 with allowedActions and no reassignedAt; the validation order is entry guard, body 400/0001, If-Match 428/4104, handler body rules, version 412/4121; refused writes are audited as TARGET\_COMMAND\_REFUSED.

2026-12-06 (Jira IB-51, docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D11, D13): Confirm Payment sets the stage SUBSCRIBED instead of LIVE (status Active, subscription cycle starts here); LIVE follows the bank HR Admin's first successful sign-in (CLIENT\_WENT\_LIVE); the row gains prospectStatus.

## Active Clients amendment (built, slice 1; merged in PR #147)

**Built on feat/active-clients (slice 1, commit a8a463b) and merged into batch-1 (PR #147, commit 41fdd5e, 2026-11-02); local validation only, GitHub CI not run on the PR, not deployed.** PO-approved design (docs/decisions/2026-11-01-active-clients.md A3, A4, A22; ADR-0065). The code is SalesTargetPaymentConfirmationService.activateBank. The sections below describe the built behaviour and add to the text above.

- Activation in the same transaction (built): in the same unit of work that completes the target and sets the stage SUBSCRIBED (amended IB-51), the service calls the Tenant Management port TENANT\_LIFECYCLE\_PORT.activate (3.5.4.I1), which moves the bank from PROSPECT to ACTIVE (conditional UPDATE WHERE organisation\_status = PROSPECT), sets activated\_at once and publishes the Tenant Management audit event BANK\_ACTIVATED (resource TENANT, ids and status change only) in the same transaction. Sales CRM never writes tenants. TARGET\_PAYMENT\_CONFIRMED is unchanged. From then on the bank leaves the Sales Pipeline and appears in Active Clients (3.5.11.27).

- Rollback and new refusal path (built, A4, D21): if the activation answers anything but ACTIVATED the whole confirmation rolls back, so no half-live bank exists (no target COMPLETED, stage unchanged). UNAVAILABLE answers 503/4107 (Sales CRM temporarily unavailable). ALREADY, NOT\_FOUND and WRONG\_STATE cannot occur for an OPEN target with a PROSPECT bank and are an integrity failure: 500/0000, logged at error level.

- Lock order (A22; as built the lifecycle step is item 3 of the canonical order, labelled 2a in the design): the Super Admin and owner security gates (2) are taken first, then tenants:lifecycle:<tenantId> (3), then the reporting hierarchy (6) and the target and prospect gate (10). The error table above gains no new code.

- Existing bank users and the one-time backfill: banks that are already LIVE when the lifecycle ships are made ACTIVE by the backfill migration (A5); no LIVE bank exists in dev, QA or UAT today.

- Sections 6 and 16 refer to Active Clients; it is built and merged into batch-1 (PR #147, slices 1 to 4), see the Active Clients pages 3.5.11.27 to 3.5.11.35.
