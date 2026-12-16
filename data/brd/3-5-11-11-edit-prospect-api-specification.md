---
pageId: "136347649"
title: "3.5.11.11. Edit Prospect API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-11-01T18:29:28.212Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/136347649/3.5.11.11.+Edit+Prospect+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.11. Edit Prospect API Specification

**Approved design — October 30, 2026 (PO decisions of the Sales Pipeline phase 1, docs/decisions/2026-10-29-sales-pipeline-phase-1.md); amended for the My Page release (docs/decisions/2026-10-31-my-page.md C19, optional secondary contact, PO decision 2026-10-31). Implemented on local branch feat/sales-pipeline (merged as PR #144) and, for the secondary contact, on local branch feat/my-page (2026-11-01); local validation only; GitHub CI and deployment unverified.** Added to the Sales CRM API index as 3.5.11.11 (new in the Sales Pipeline phase 1). Publication is not code, migration, seed, CI or deployment evidence.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.11 Edit Prospect |
| Method / path | PATCH /api/v1/sales/prospects/{prospectId} |
| Exposure | PUBLIC HTTP; authenticated, BUILT (local branch feat/sales-pipeline) |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend |

Corrects a prospect with the same five sections as Create Prospect (3.5.11.1). A Super Admin or Sales Head edits any accepted prospect in place; a Manager or Executive edits only their own pending submission, which becomes the next revision with a fresh approval request.

## 2\. Authentication, permission and scope

Bearer access token with a current, unrestricted Identity session. The caller's path is resolved server-side from current owning state (never from a token claim or role label).

Super Admin or Sales Head: SALES\_CRM.PROSPECT.UPDATE at PLATFORM scope; no step-up MFA (the permission is sensitive but needs no fresh MFA). Manager or Executive: TENANT.CREATE at PLATFORM scope with fresh MFA (403/2009 otherwise), and the caller must be the submission's maker. SALES\_CRM.PROSPECT.UPDATE is seeded to Sales Head and Super Admin only.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| If-Match | Required strong tp1 ETag of Get Prospect Details; missing 428/4104; malformed, weak, wildcard or repeated 400/0001; stale 412/4105 |
| Idempotency-Key | Required, 1-100 ASCII \[A-Za-z0-9.\_:-\]; see section 9 |
| Response | Cache-Control: no-store; ETag (the new tp1 version) after commit; Retry-After on 429 |

## 4\. Path, query and request DTO

prospectId is a strict UUID. No query parameter is accepted. Unknown or repeated parameters and unknown body fields are 400/0001. The body is the whole five-section submission of Create Prospect with the corrected values and the same optional fields (street address, city, district, PIN code, core banking solution, office phone, registration number, secondary contact); the registration number (or its absence) and bank type must equal the stored ones and sales.proposedOwnerUserId must be absent or null. An optional field sent as null or left out is cleared, except secondaryContact, which follows its own rule below.

**Optional secondary contact (My Page C19).** secondaryContact has the same fields and validation as primaryContact (see 3.5.11.1). Absent (the key is not in the body): the secondary contact is left unchanged. An object: adds the secondary contact, or replaces it when one exists. Explicit null: removes it. Its email must not equal the primary email after trimming and lower-casing: 400/0001 ("secondaryContact.email must be different from primaryContact.email"). The primary contact stays mandatory.

```typescript
type RequestDto = {
  bank: { name: string; bankTypeId: string; registrationNumber?: string | null; headOfficeLocation: string; website?: string | null };
  address: { stateId: string; streetAddress?: string | null; city?: string | null; district?: string | null; pinCode?: string | null };
  organisation: { branchCount: number; employeeCount?: number | null; coreBankingSolutionId?: string | null; existingMisSolution?: string | null };
  primaryContact: { name: string; designation?: string | null; email: string; countryCode: string; mobileNumber: string; officePhone?: string | null };
  secondaryContact?: { name: string; designation?: string | null; email: string; countryCode: string; mobileNumber: string; officePhone?: string | null } | null; // absent: unchanged; object: add or replace; null: remove
  sales: { leadSourceId: string; leadRating: 'HOT' | 'WARM' | 'COLD'; notes?: string | null; proposedOwnerUserId?: null };
};
```

## 5\. Request JSON and HTTP example

```http
PATCH /api/v1/sales/prospects/7ed1b478-f3d8-466f-9216-3e10eaa32001
Authorization: Bearer <access-token>
If-Match: "tp1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
Idempotency-Key: prospect-edit-001
Content-Type: application/json
```

```json
{
  "bank": { "name": "Example Urban Bank", "bankTypeId": "7ed1b478-f3d8-466f-9216-3e10eaa31001", "registrationNumber": "REG-2001-MH", "headOfficeLocation": "Pune", "website": null },
  "address": { "streetAddress": "101 Example Road", "stateId": "7ed1b478-f3d8-466f-9216-3e10eaa31101", "city": "Pune", "district": "Pune", "pinCode": "411001" },
  "organisation": { "branchCount": 120, "employeeCount": 50, "coreBankingSolutionId": "7ed1b478-f3d8-466f-9216-3e10eaa31201", "existingMisSolution": null },
  "primaryContact": { "name": "Example Contact", "designation": "Manager", "email": "contact@example.org", "countryCode": "+91", "mobileNumber": "9876543210" },
  "sales": { "leadSourceId": "7ed1b478-f3d8-466f-9216-3e10eaa31301", "leadRating": "WARM", "notes": "Corrected after a call." }
}
```

## 6\. Business rules and processing

Super Admin or Sales Head: the prospect must be ACCEPTED and not archived (409/4103; a pending submission is approved or rejected, never edited by its reviewer; an archived prospect is restored first). The bank, primary contact, lead source and rating are rewritten under one conditional update on the tp1 version, and an optional note is appended to the current revision. No approval is involved and the submission revision does not change.

Manager or Executive: the submission must be PENDING\_REVIEW and their own (a submission they cannot see is 404/4101; one they can see but did not create is 403/2008; another state is 409/4103). It stays one prospect row (same id, higher row version) at the next submissionRevision. In one unit of work the earlier approval request is cancelled (CANCELLED with decision reason SUPERSEDED\_BY\_EDIT, its undelivered review notices suppressed) and a fresh routed request is opened for the new revision to the Sales Head in the maker's chain (409/4110 when nobody may review; everything rolls back).

For every editor: references are revalidated and the tier is re-derived from the active scheme (422/4012, 503/4016); the registration number and bank type may not change and the owner is never edited here (400/0001; use Assign Prospect Owner); the lead rating cannot change while the prospect holds an open target (409/4112). The prospect's TEN code and UUID never change.

Integrity of the secondary contact: for a pending submission the edit opens the next revision and a new review request; the approval subject digest and the tp1 version include the secondary contact only when present (byte-identical for prospects without one), so a pending approval cannot be decided after the secondary contact changed (412/5011). For an accepted prospect the secondary contact is written in the same unit of work as the primary contact.

Entry order: route quota 429/4108, then the permission and path (403/2008), then fresh MFA where required (403/2009), all before the body and precondition headers are read.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  prospectId: string;
  tenantId: string;
  tenantCode: string;
  admissionState: 'PENDING_REVIEW' | 'ACCEPTED';
  approvalRequestId: string | null; // the new request for a pending edit; null for an accepted prospect
  submissionRevision: number;
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa32002",
    "tenantCode": "TEN-1001",
    "admissionState": "PENDING_REVIEW",
    "approvalRequestId": "7ed1b478-f3d8-466f-9216-3e10eaa34002",
    "submissionRevision": 2
  }
}
```

## 9\. Concurrency, transaction and replay

Use the platform READ COMMITTED SQL unit of work, no NOLOCK and no provider I/O while locks are held. Locks are taken in the published canonical order (security gates of the affected users, the reporting hierarchy, then the Sales CRM prospect and owner gates and the Approvals request gate). Conditional version writes and unique constraints prevent double writes; the durable Audit handoff shares the unit of work and external delivery happens after commit.

Idempotency-Key is scoped by actor, operation and prospect in the shared SQL replay ledger for 24 hours. The caller's authority is rechecked before a replay; the same body returns the original result without a new write, event or request, another body is 409/4109. An exact successful replay is answered before the consumed If-Match is examined.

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
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4012 | 422 | Reference data is not eligible |
| 4016 | 503 | Tenant Management temporarily unavailable |
| 4101 | 404 | Prospect not found |
| 4103 | 409 | Prospect operation is not permitted in the current state |
| 4104 | 428 | Required Sales CRM request precondition is missing |
| 4105 | 412 | Prospect state changed; refresh and retry |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request |
| 4110 | 409 | No eligible prospect reviewer is available |
| 4112 | 409 | Lead rating cannot change once a target is assigned |

The error table lists the codes this route can return, with their exact messages. Business permission denial stays 403, temporary dependencies stay 503, and resource existence is not disclosed before entry authority. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

All errors use the platform error envelope with httpStatus, httpError, appCode, message, traceId and an empty data array, for example:

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4112",
  "message": "Lead rating cannot change once a target is assigned",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: reads 120/IP and 60/user, mutations 60/IP and 20/user per 60 seconds, separate per-route buckets. Body at most 32 KiB. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

PROSPECT\_UPDATED is published in the same unit of work with ids, bank code, submission revision, admission state and (for a pending edit) the new request id only; never a field value, contact (primary or secondary) or note. Cancelling the earlier request publishes APPROVAL\_CANCELLED with reason SUPERSEDED\_BY\_EDIT and opening the new one publishes APPROVAL\_REQUESTED. The new reviewer receives the usual APPROVAL\_REQUESTED notice; the superseded request sends none. Contact data and notes stay confidential and out of logs.

## 14\. Frontend behaviour

Send the whole form with the ETag from the last Details read. Show 412/4105 as refresh-and-review. After a pending edit show the new revision as awaiting approval; the earlier request appears as Cancelled with its reason. A Head or Super Admin sees no Edit action on a pending submission (use Approve or Reject).

## 15\. Acceptance tests

Head and Super Admin edit an accepted prospect in place; Manager and Executive edit their own pending submission and get revision+1, a cancelled SUPERSEDED\_BY\_EDIT request and a new PENDING request; another Executive 404, a Manager who is not the maker 404 (cannot see), a non-maker who can see it 403/2008, an Executive on an accepted prospect 403/2008, a Head on a pending or archived prospect 409/4103; changed registration number or bank type and a named owner 400/0001; rating change with an open target 409/4112; missing headers 428, stale If-Match 412, exact replay and body conflict; entry authority and MFA before the body; exactly one PROSPECT\_UPDATED per edit.

## 16\. Release dependencies and references

Depends on Create Prospect 3.5.11.1, Get Prospect Details 3.5.11.4 (ETag), Assign Prospect Owner 3.5.11.10 (the owner), Resubmit 3.5.11.7 (rejected or withdrawn submissions), Approvals 3.5.12 and Assign Target 3.5.11.13 (the rating lock). Correcting the registration number of a Live bank belongs to Active Clients, built locally (slices 1 to 4; see 3.5.11.27 to 3.5.11.35 and the Active Clients decision record); Edit Client Details 3.5.11.33 is the only path. Local validation, GitHub CI and deployment are distinct.

# Change note 2026-11-01

The optional secondaryContact (PO decision 2026-10-31, My Page C19: absent unchanged, object adds or replaces, null removes) was folded into sections 4 and 6 above; implemented on local branch feat/my-page, local validation only, GitHub CI and deployment unverified.

## Active Clients amendment (built locally, slices 1 and 4)

**Built locally on feat/active-clients (slice 1, commit a8a463b; Edit Client Details slice 4, commit 75d900b); not pushed, not deployed, GitHub CI not run.** PO-approved design (docs/decisions/2026-11-01-active-clients.md A6c, A18). Edit Prospect additionally refuses a prospect whose bank is no longer PROSPECT (ACTIVE or INACTIVE, that is a client) with the existing 409/4103 "Prospect operation is not permitted in the current state" (an explicit pre-check, covered by prospect-edit.service.spec.ts). No new error code. The only editing path for a client is Edit Client Details (3.5.11.33, Super Admin only), which also allows a changed registration number and bank type; it supersedes the sentence of section 16 that correcting the registration number of a Live bank is a later Tenant Management API. The rules of this page for prospects (registration number and bank type immutable, ACCEPTED and unarchived) do not loosen.
