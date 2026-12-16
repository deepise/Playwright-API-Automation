---
pageId: "125108226"
title: "3.5.11.10. Assign Prospect Owner API Specification"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-12-01T18:12:04.347Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/125108226/3.5.11.10.+Assign+Prospect+Owner+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.10. Assign Prospect Owner API Specification

**Approved design —** 2026-10-26

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.10 Assign Prospect Owner |
| Method / path | POST /api/v1/sales/prospects/{prospectId}/assign-owner |
| Exposure | PUBLIC HTTP; implemented on feat/prospect-owner-assignment (PR #130), local validation only; verification qualified in 3.5.0 |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend (row action “Assign owner” / “Change owner”) |
| Purpose | Give an ACCEPTED, unarchived prospect its first owner, or move an owned prospect to another eligible owner (Sales Head, Sales Manager or Sales Executive) within the caller's scope. Creation-time nomination (3.5.11.1) and approval activation (3.5.11.2) remain the only other owner-setting paths. |

## 2\. Authentication, permission and scope

TENANT.CREATE + SALES\_CRM.PROSPECT.ASSIGN, both PLATFORM-scoped with fresh MFA, on a current eligible senior path. The authenticated principal and current effective grants are resolved server-side; no authority is inferred from a role label, stateId, createdBy or client selector.

Bearer access token, current valid unrestricted Identity session. No cookie mutation and no additional bearer Origin guard. Current Authorization is authoritative; unavailable 503/2020 never becomes empty success or a generic module error. Identity authentication dependency 503/1073 is retained. Resource scope is enforced on the mutation; no caller-supplied actor/role/approver proof.

- **Entry.** Super Admin, Sales Head or Sales Manager path with both permissions. An Executive-only caller is 403/2008 and the UI does not offer the action; missing MFA is 403/2009. Entry authority is decided before the body, If-Match and Idempotency-Key are validated, and before resource existence is disclosed.

- **Visibility.** The prospect must be in the caller's D5 list cohort (Super Admin/Head: the full platform Sales cohort; Manager: current downline-owned prospects plus unassigned prospects created by that downline). Otherwise 404/4101.

- **Who may own, and who may assign whom (D16, amending D4).** An owner is a currently eligible Sales Head, Sales Manager or Sales Executive. Super Admin: any eligible Head, Manager or Executive, platform-wide. Sales Head: themself, or an eligible Manager or Executive in their own current downline; never another Head and never anyone outside their downline. Sales Manager: themself, or an Executive in their own current downline. Sales Executive: nobody (403/2008). Anything else is 422/4106.

- **First assignment (no current owner).** The scope above applies. A first assignment is not a transfer: a Sales Head may give an owner to any unassigned accepted prospect in their cohort, including one created in another Head's downline, but only to an owner in their own downline (D16).

- **Transfer (prospect already owned).** A Head's platform read or creation-time assignment grants no cross-Head transfer right (D5). A Super Admin may transfer any prospect; a Sales Head or Sales Manager only when both the current owner and the new owner are in their current downline (themself included). Otherwise 422/4106.

- **Eligibility.** The new owner must be currently ACTIVE and unrestricted, hold an effective PLATFORM role matching their Sales position (SALES\_HEAD, SALES\_MANAGER or SALES\_EXECUTIVE) and that business position in User Management — the same predicate as 3.5.11.5 Eligible Owners.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log token |
| x-correlation-id | Existing shared correlation validation/generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| If-Match | Required strong tp1. ETag from 3.5.11.4 Get Prospect Details; missing 428/4104; malformed/weak/wildcard/repeated 400/0001; stale 412/4105 |
| Idempotency-Key | Required; 1–100 ASCII \[A-Za-z0-9.\_:-\]; see replay section |
| Response | Cache-Control: no-store; ETag: the prospect's strong tp1. version after commit (current version for a no-op); Retry-After on 429; shared CORS exposes permitted headers |

## 4\. Path, query and request DTO

prospectId is a strict UUID path selector. No query parameter is accepted. Reject repeated/unknown/blank parameters and unknown body fields with 400/0001.

```typescript
// Query parameters are forbidden.
interface AssignProspectOwnerRequestDto {
  ownerUserId: string; // UUID of the eligible Sales Head, Manager or Executive to own the prospect
}
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/prospects/7ed1b478-f3d8-466f-9216-3e10eaa32001/assign-owner HTTP/1.1
Authorization: Bearer <redacted>
Content-Type: application/json
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "tp1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
Idempotency-Key: prospect-owner-7ed1b478-001

{
  "ownerUserId": "3c1f6a52-9d0e-4b7a-8f21-5a6e0c9b1d44"
}
```

## 6\. Business rules and processing

1. Count the route's mutation quota first (429/4108; limiter failure 503/4107). Then resolve entry authority (senior path, TENANT.CREATE, SALES\_CRM.PROSPECT.ASSIGN, fresh MFA). Both happen before the body and the precondition headers are validated.

2. Look up the replay ledger by actor + operation `sales-crm.prospects.assign-owner:<prospectId>` + key. An exact successful replay returns its original response before the now-consumed If-Match is examined.

3. Under the gates (section 9): read the prospect; not visible → 404/4101; not ACCEPTED or archived → 409/4103; tp1. version differs from If-Match → 412/4105.

4. **Open target (C24, 2026-11-01).** Right after the prospect is read, before the owner is judged and before anything is written: a prospect that holds an OPEN target is refused 409/4124 ("This prospect has an open target; use Reassign Target"), naming the current owner included, because a prospect and its open target always have one owner. Reassign Target (3.5.11.21) moves both. Only this route refuses: the internal owner write used by Assign Target, the deactivation transfer and an approved reassignment never does. A prospect with no open target (backlog, Live, Lost, Rejected, a closed or completed target) stays assignable, including a Head or Manager handing a transferred Live prospect to an Executive in their downline.

5. Check the new owner against the scope in section 2 (first assignment or transfer) and current eligibility → 422/4106. Eligibility is checked before the no-op test, so naming a current owner who is no longer eligible is 422/4106, not a no-op.

6. Naming the current owner is an exact no-op: 200, nothing written, no history row, no Audit event; the ETag is the current version. A no-op is a successful result, so its receipt is stored for replay like any other 200.

7. Otherwise one conditional UPDATE on row\_version sets owner\_user\_id (lost race → 412/4105); insert one ownership-history row (from = previous owner or null, to = new owner, reason MANUAL\_ASSIGNMENT, approval\_request\_id null, as the provenance check requires for this reason); publish PROSPECT\_OWNER\_ASSIGNED. All in one unit of work.

8. Admission state, tier, contacts, notes and any review request are unchanged. No owner notification is sent in this slice.

## 7\. Response DTO and field semantics

```typescript
interface ProspectOwnerAssignmentResponseDto {
  prospectId: string;
  tenantId: string;
  tenantCode: string;
  currentOwner: {            // the owner now; null only if the label is unavailable (same rule as 3.5.11.1 and 3.5.11.4)
    userId: string;
    displayName: string;
    employeeCode: string | null;
    positionCode: 'SALES_HEAD' | 'SALES_MANAGER' | 'SALES_EXECUTIVE';
  } | null;
  previousOwnerUserId: string | null; // null when it was unassigned; equals currentOwner.userId for a no-op
}
// Response header: ETag: "tp1.<version after commit>"
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
    "tenantId": "a41d2c7e-5b90-4f3e-8c11-0d6b7e2f9a10",
    "tenantCode": "TEN-1009",
    "currentOwner": {
      "userId": "3c1f6a52-9d0e-4b7a-8f21-5a6e0c9b1d44",
      "displayName": "Rahul Kulkarni",
      "employeeCode": "EMP-2004",
      "positionCode": "SALES_EXECUTIVE"
    },
    "previousOwnerUserId": null
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED SQL unit of work. It takes the applicable subset of the 3.5.11.0 global lock order: sorted user gates (caller and new owner) → user-management:hierarchy → sales-crm:prospect:<id> → sales-crm:owner:<id> for the new owner and, when the owner changes, the current owner, sorted deterministically. Gates are acquired before the authoritative re-read and the mutation, and held until commit/rollback. No NOLOCK, dirty reads or early-release locks. Durable Audit handoff shares the SQL transaction. A transaction SQL Server rolls back entirely as a deadlock victim (two concurrent requests of one actor and operation reserving their replay-ledger rows) wrote nothing and is run again a bounded number of times, so the loser of a race meets the winner's committed change as 412/4105 rather than an outage.

Idempotency-Key is required and scoped by actor + operation + prospect. Only a successful receipt (status, body and ETag header) is persisted in the shared SQL replay ledger for 24 hours (max 168). Current actor authority and fresh MFA are rechecked before replay; the same digest returns the original response without new writes or events; a different digest is 409/4109. The receipt is reserved and the mutation performed under the canonical gates; no early ledger-lock inversion.

## 10\. Error contract

| appCode | HTTP | Exact message | When |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Unhandled failure; no partial write is committed. |
| 0001 | 400 | Validation failed | Invalid or non-UUID prospectId/ownerUserId, any query parameter, unknown body field, malformed JSON, or a malformed/weak/wildcard/repeated If-Match or Idempotency-Key. |
| 0003 | 413 | Request payload too large | Body over 32 KiB. |
| 1020 | 401 | Authenticated session is invalid or expired | Missing, expired or revoked session. |
| 1043 | 403 | Password change required | Restricted session awaiting password change. |
| 1073 | 503 | Authentication validation temporarily unavailable | Session validation dependency unavailable. |
| 2008 | 403 | Operation not permitted | No TENANT.CREATE or SALES\_CRM.PROSPECT.ASSIGN, or no current Super Admin / Sales Head / Sales Manager path (an Executive-only caller). Decided before the body and precondition headers. |
| 2009 | 403 | Recent MFA assurance required | TENANT.CREATE or SALES\_CRM.PROSPECT.ASSIGN held without recent MFA. |
| 2020 | 503 | Authorization operation temporarily unavailable | Authorization or eligibility dependency unavailable. |
| 4101 | 404 | Prospect not found | No such prospect, or outside the caller's D5 visibility cohort (existence is not disclosed). |
| 4103 | 409 | Prospect operation is not permitted in the current state | The prospect is not ACCEPTED (pending, rejected or withdrawn submissions take ownership only through approval activation) or it is archived. |
| 4124 | 409 | This prospect has an open target; use Reassign Target | The prospect holds an OPEN target (C24); nothing is written. |
| 4104 | 428 | Required Sales CRM request precondition is missing | If-Match or Idempotency-Key missing. |
| 4105 | 412 | Prospect state changed; refresh and retry | If-Match is stale, or the conditional owner update lost a race. |
| 4106 | 422 | Proposed Sales owner is not eligible | The new owner is not a currently eligible Sales Head, Manager or Executive in the caller's scope (a Head or Manager: only themself or their current downline; never another Head), or a Head's or Manager's transfer of an owned prospect leaves their current downline. |
| 4107 | 503 | Sales CRM temporarily unavailable | Sales CRM dependency, hierarchy read or rate limiter unavailable. |
| 4108 | 429 | Sales CRM rate limit exceeded | Per-IP or per-user mutation quota exceeded; Retry-After is set. |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request | Same Idempotency-Key reused with a different body for this actor, operation and prospect. |

4124 is the only code allocated for this route (2026-11-01, C24); all others are existing Sales CRM, Authorization and shared allocations. A business permission denial remains 403; temporary dependencies remain 503. Resource existence is not disclosed before entry authority. Document every returned code as a Swagger appCode enum and one example per status/code.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{
  "httpStatus": 500,
  "httpError": "Internal Server Error",
  "appCode": "0000",
  "message": "Unexpected system failure",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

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

### HTTP 413 / 0003

```json
{
  "httpStatus": 413,
  "httpError": "Payload Too Large",
  "appCode": "0003",
  "message": "Request payload too large",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 401 / 1020

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1020",
  "message": "Authenticated session is invalid or expired",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 1043

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1043",
  "message": "Password change required",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 1073

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1073",
  "message": "Authentication validation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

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

### HTTP 403 / 2009

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "2009",
  "message": "Recent MFA assurance required",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 2020

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "2020",
  "message": "Authorization operation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 404 / 4101

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "4101",
  "message": "Prospect not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 4103

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4103",
  "message": "Prospect operation is not permitted in the current state",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 4124

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4124",
  "message": "This prospect has an open target; use Reassign Target",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 428 / 4104

```json
{
  "httpStatus": 428,
  "httpError": "Precondition Required",
  "appCode": "4104",
  "message": "Required Sales CRM request precondition is missing",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 412 / 4105

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "4105",
  "message": "Prospect state changed; refresh and retry",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 422 / 4106

```json
{
  "httpStatus": 422,
  "httpError": "Unprocessable Entity",
  "appCode": "4106",
  "message": "Proposed Sales owner is not eligible",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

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

### HTTP 429 / 4108

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "4108",
  "message": "Sales CRM rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 4109

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4109",
  "message": "Sales CRM idempotency key conflicts with an earlier request",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Module-specific distributed SQL counters with a separate per-route bucket: mutations 60/IP and 20/user per 60 seconds. Body 32 KiB (route body limit). Limiter failure is the owning 503/4107, not an allow.

## 13\. Audit, notification and PII

PROSPECT\_OWNER\_ASSIGNED carries IDs and the reason only: prospectId, tenantId, ownerUserId, previousOwnerUserId (omitted when there was none) and ownershipReason MANUAL\_ASSIGNMENT. The Audit metadata projection allowlist admits MANUAL\_ASSIGNMENT for ownershipReason. No bank, contact or note content is logged or audited. A no-op publishes nothing. No notification is sent.

**Refused-write audit (2026-11-01, G4, C25).** A refused write is audited with result DENIED (FAILED for the 4107 outage) as PROSPECT\_COMMAND\_REFUSED (resource type SALES\_PROSPECT), written after the refusing transaction rolled back, in its own short outbox insert (@AuditRefusal, SalesCrmRefusalAuditInterceptor); it never changes the business answer. Metadata is ids, counts and the operation only, never a name or personal field. failure.reasonCode is one of a closed list of 16 codes covering 4101, 4105-4107, 4110, 4113-4124, 4133 and the path refusal: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE, STALE\_VERSION, TARGET\_NOT\_CHANGEABLE, STAGE\_TRANSITION\_NOT\_ALLOWED, REASSIGNMENT\_PENDING, ASSIGNEE\_NOT\_ELIGIBLE, NO\_ELIGIBLE\_REVIEWER, PAYMENT\_DETAILS\_NOT\_SENDABLE, PAYMENT\_NOT\_SENT, PAYMENT\_ALREADY\_CONFIRMED, ORGANISATION\_DETAILS\_NOT\_CONFIGURED, CREATOR\_MUST\_RECEIVE\_TARGET, CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET (4124), DEPENDENCY\_UNAVAILABLE. Permission and fresh-MFA refusals stay audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated; 400/0001, 428 and 429 are not audited.

## 14\. Frontend behaviour

- Show “Assign owner” (unassigned) or “Change owner” (owned) on ACTIVE accepted rows only when the caller holds SALES\_CRM.PROSPECT.ASSIGN — a capability check, never a role-name-only rule. A Sales Executive never sees the action.

- The dialog loads Get Prospect Details on open, shows the current owner, and sends that tp1. ETag as If-Match. Options come from 3.5.11.5 Eligible Owners; the server remains authoritative for scope.

- 412/4105 and 409/4103 are shown as refresh-and-review (reload the prospect, then decide again), never a blind retry. 409/4109 means the same Idempotency-Key was reused with a different body: send a new key. Other errors, including 422/4106, are shown in the dialog with the backend message.

- Each submission sends a new Idempotency-Key.

- On success, refresh the pipeline list, summary and details.

## 15\. Acceptance tests

- Super Admin, Sales Head and Sales Manager assign an unassigned prospect within the D16 owner scope; Executive-only caller gets 403/2008 before body validation; missing MFA 403/2009.

- A Sales Head and a Sales Manager assign a prospect to themself; a Sales Head assigns a Manager in their downline; the Super Admin assigns any eligible Head, Manager or Executive, including across branches.

- A Sales Head naming an Executive or Manager outside their downline, or another Head, gets 422/4106 with nothing written; a Sales Manager naming a Head, a Manager or an Executive outside their downline gets 422/4106.

- Transfer: Super Admin across branches succeeds; Head or Manager with the current or new owner outside their downline gets 422/4106 with nothing written.

- Prospect outside cohort 404/4101; PENDING\_REVIEW, REJECTED, WITHDRAWN or archived 409/4103; stale If-Match 412/4105; missing headers 428/4104.

- Ineligible owner (inactive, restricted, wrong role/position) 422/4106, including a current owner who is no longer eligible.

- No-op returns 200 with the current ETag and writes nothing.

- Successful assignment writes exactly one MANUAL\_ASSIGNMENT history row and one Audit event, and returns the new tp1. ETag. A no-op writes no history row and no Audit event (it is a success without a change). A refusal publishes no success event; it publishes PROSPECT\_COMMAND\_REFUSED as DENIED (FAILED for the 4107 outage), see section 13.

- Replay with the same key/body returns the original response without new writes; different body 409/4109. Real-SQL race: two concurrent assignments → one 200, one 412/4105.

- A prospect with an open target is 409/4124 and nothing is written (no owner change, history row or audit event), including when the current owner is named; a prospect with no open target is still 200; Reassign Target moves both.

## 16\. Release dependencies and references

- The reason CHECK `CK_sales_prospect_ownership_history_reason` accepts MANUAL\_ASSIGNMENT and the provenance CHECK `CK_sales_prospect_ownership_history_provenance` requires a null approval\_request\_id for INITIAL\_ASSIGNMENT and MANUAL\_ASSIGNMENT. Both are defined in the still-open baseline migration `20261017120000_baseline`; no separate migration exists. The baseline needs DBA review before deployment.

- Depends on 3.5.11.4 Get Prospect Details (ETag), 3.5.11.5 Eligible Owners (options) and the SALES\_CRM.PROSPECT.ASSIGN grant from 3.7.12.

- Canonical decisions: 3.5.11.0 [[3.5.11.0. Prospect Pipeline Contract Decisions]] D4 (as amended 26 October 2026), D5, D16 and the global lock order. Model: 3.6.11.4 Prospect Ownership History [[3.6.11.4. Prospect Ownership History]]. Constants: 3.3.12 Sales CRM Constants and Configuration [[3.3.12. Sales CRM Constants and Configuration]]. Seed: 3.7.12 Permission Seed Extension [[3.7.12. Prospect and Approval Permission Seed Extension]]. Related: 3.5.11.1 Create Prospect; 3.5.0 API implementation status.

- Local validation is not GitHub CI, deployed migration or production evidence.

## Change note

2026-11-01: the "Amendment 2026-11-01" section (PO decision C24, docs/decisions/2026-10-31-my-page.md) is folded into sections 6, 10, 11 and 15: a prospect that holds an open target is refused 409/4124. Implemented locally on feat/my-page; local validation only, not deployed.

2026-11-01 (My Page gap review, docs/decisions/2026-10-31-my-page.md G4, C25): refused writes are audited as PROSPECT\_COMMAND\_REFUSED (section 13). Where section 15 says no Audit event is written on a refusal, it means no success event; the refusal event of section 13 is written.
