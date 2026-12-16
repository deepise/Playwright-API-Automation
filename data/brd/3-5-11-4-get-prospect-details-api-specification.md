---
pageId: "117997698"
title: "3.5.11.4. Get Prospect Details API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-10-31T21:02:22.777Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117997698/3.5.11.4.+Get+Prospect+Details+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.4. Get Prospect Details API Specification

**Approved design —** 2026-10-18

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.4 Get Prospect Details |
| Method / path | GET /api/v1/sales/prospects/{prospectId} |
| Exposure | PUBLIC HTTP; implementation reported locally, verification qualified in 3.5.0 |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend / authorised catalogue administration |

## 2\. Authentication, permission and scope

TENANT.READ + normal cohort OR explicitly authorized current approval-subject read

The authenticated principal and current effective grants are resolved server-side. Every Sales path opens every active (accepted, unarchived) prospect. A pending submission is opened by its maker, by the assigned reviewer, and by a Super Admin or Sales Head holding SALES\_CRM.PROSPECT.VIEW\_PENDING; rejected and withdrawn submissions only by their maker, the Super Admin and the assigned reviewer; an archived prospect only by a Super Admin or Sales Head. No tenant financial data, geographic authority or permission is inferred from a role label, stateId, createdBy or client selector.

Bearer access token, current valid unrestricted Identity session. No cookie mutation and no additional bearer Origin guard. Current Authorization is authoritative; unavailable503/2020 never becomes empty success or generic module error. Identity authentication dependency503/1073 is retained. Resource scope is enforced on reads as well as mutations; no caller-supplied actor/role/approver proof.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log token |
| x-correlation-id | Existing shared correlation validation/generation |
| Content-Type | No request body |
| If-Match | Not supplied for read |
| Idempotency-Key | Not used |
| Response | Cache-Control:no-store; ETag where specified, Retry-After on429; shared CORS exposes permitted headers |

## 4\. Path, query and request DTO

Path identifier parameters are strict UUID selectors. Only catalogue parameters use the allowlisted slug bank-types, core-banking-solutions or lead-sources. Page defaults20, max100, page<=10000. Reject repeated/unknown/blank parameters and unknown body fields with400/0001. GET body is rejected.

```typescript
// Query parameters are forbidden unless explicitly listed below.
// No request body is accepted. See path/query table and processing rules.
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/prospects/7ed1b478-f3d8-466f-9216-3e10eaa32001
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

No query/body; UUID path; scope before disclosure404/4101. Return all five sections (the contact section carries the primary contact and the optional secondary contact), pinned tier, safe current owner/reviewer labels and permitted history in one consistent SQL read. ETag tp1 protects the complete reviewed aggregate; it includes the secondary contact only when one exists, so the ETag of a prospect without a secondary contact is unchanged and any change to the secondary contact changes it. Empty ownership history is valid only after authoritative lookup.

**Secondary contact (My Page C19).** secondaryContact has the same shape as primaryContact and is null when the prospect has none. It is disclosed exactly as the primary contact: only to a caller the disclosure policy admits (accepted prospect in the caller's cohort; a pending, rejected or withdrawn submission only to its maker, an actual Super Admin or its current assigned reviewer), never cached (Cache-Control: no-store), confidential. List rows (3.5.11.2) are unchanged.

Pending access for maker/current authorized reviewer/root uses the Approvals-owned subject witness; a Head's global pipeline visibility alone is not pending contact disclosure. Do not add general caller-supplied approveAs/tenant selectors.

Contacts/notes confidential, no-store. Bounded initial note/history arrays max100 with explicit historyTruncated boolean and historyTotal; if more historical data exists, show the bound/flag rather than silently claiming complete history. No generic activities/payment/subscription fields are invented.

## 7\. Response DTO and field semantics

```typescript
type PersonRef = {userId:string;displayName:string;employeeCode:string|null;positionCode:string|null};
type ContactDto = {name:string;designation:string|null;email:string;countryCode:string;mobileNumber:string;officePhone:string|null};
type DataDto = {
  prospectId: string;
  tenantId: string;
  tenantCode: string;
  bankName: string;
  bankType: {id:string;code:string;name:string};
  location: {stateId:string;state:string;city:string;district:string|null};
  branchCount: number;
  tier: {schemeVersion:number;code:string;name:string};
  leadRating: 'HOT'|'WARM'|'COLD';
  admissionState: 'PENDING_REVIEW'|'ACCEPTED'|'REJECTED'|'WITHDRAWN';
  archivedAt: string | null;
  createdBy: PersonRef | null;          // added 2026-10-30
  archivedBy: PersonRef | null;         // added 2026-10-30; null while not archived
  archiveReason: string | null;         // added 2026-10-30
  currentOwner: {userId:string;displayName:string;employeeCode:string|null;positionCode:string|null}|null;
  salesStage: string | null;            // NEW, CONTACTED, ... LIVE for an accepted prospect; null otherwise
  target: {targetId:string;name:string;periodType:string;periodLabel:string;dueDate:string;priority:string;assigneeUserId:string}|null; // the open target
  nextFollowUpAt: null;
  createdAt: string;
  bank: {name:string;bankTypeId:string;registrationNumber:string|null;headOfficeLocation:string;website:string|null};
  address: {streetAddress:string|null;stateId:string;city:string;district:string|null;pinCode:string|null};
  organisation: {branchCount:number;employeeCount:number|null;coreBankingSolutionId:string|null;existingMisSolution:string|null};
  primaryContact: ContactDto;
  secondaryContact: ContactDto | null;  // My Page C19; null when the prospect has none
  leadSource: {id:string;code:string;name:string};
  notes: Array<{noteId:string;text:string;createdBy:string;createdAt:string}>;
  ownershipHistory: Array<{ownershipHistoryId:string;fromOwnerUserId:string|null;toOwnerUserId:string;actorUserId:string;reason:string;createdAt:string}>;
  approval: {approvalRequestId:string;status:'PENDING'|'APPROVED'|'REJECTED'|'CANCELLED';routingRevision:number}|null;
  historyTotal: number;
  historyTruncated: boolean;
};
interface ResponseDto {httpStatus:200;message:string;traceId:string;data:DataDto;}
// UUID strings, ISO8601 UTC instants, integer counts. Null is explicit documented absence.
// The optional create fields (registrationNumber, streetAddress, district, pinCode, coreBankingSolutionId, officePhone) are null when not given.
// createdBy, archivedBy and archiveReason have the same meaning as in 3.5.11.2 (amended 2026-10-30).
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
    "bankName": "Example Urban Bank",
    "bankType": {"id": "7ed1b478-f3d8-466f-9216-3e10eaa31001", "code": "UCB", "name": "UCB"},
    "location": {"stateId": "7ed1b478-f3d8-466f-9216-3e10eaa31002", "state": "Maharashtra", "city": "Pune", "district": null},
    "branchCount": 7,
    "tier": {"schemeVersion": 2, "code": "TIER_1", "name": "Tier 1"},
    "leadRating": "HOT",
    "admissionState": "ACCEPTED",
    "archivedAt": null,
    "createdBy": {"userId": "7ed1b478-f3d8-466f-9216-3e10eaa33001", "displayName": "Example Sales Head", "employeeCode": "EMP-2001", "positionCode": "SALES_HEAD"},
    "archivedBy": null,
    "archiveReason": null,
    "currentOwner": null,
    "salesStage": "NEW",
    "target": null,
    "nextFollowUpAt": null,
    "createdAt": "2026-10-18T12:30:00.000Z",
    "bank": {"name": "Example Urban Bank", "bankTypeId": "7ed1b478-f3d8-466f-9216-3e10eaa31001", "registrationNumber": null, "headOfficeLocation": "Pune", "website": "https://example.org"},
    "address": {"streetAddress": null, "stateId": "7ed1b478-f3d8-466f-9216-3e10eaa31002", "city": "Pune", "district": null, "pinCode": null},
    "organisation": {"branchCount": 7, "employeeCount": 50, "coreBankingSolutionId": null, "existingMisSolution": null},
    "primaryContact": {"name": "Example Contact", "designation": "Manager", "email": "contact@example.org", "countryCode": "+91", "mobileNumber": "9876543210", "officePhone": null},
    "leadSource": {"id": "7ed1b478-f3d8-466f-9216-3e10eaa31004", "code": "INBOUND", "name": "Inbound"},
    "notes": [{"noteId": "7ed1b478-f3d8-466f-9216-3e10eaa32003", "text": "Interested in a demonstration.", "createdBy": "7ed1b478-f3d8-466f-9216-3e10eaa33001", "createdAt": "2026-10-18T12:30:00.000Z"}],
    "ownershipHistory": [],
    "approval": null,
    "historyTotal": 1,
    "historyTruncated": false
  }
}
```

In the example above the prospect has no secondary contact, so `secondaryContact` is null (an object with the primary contact's fields otherwise).

## 9\. Concurrency, transaction and replay

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

Strong quoted opaque versions: tp1. for core prospect aggregate, ap1. for approval request+subject/routing version, mc1. for catalogue entry, ts1. for active complete tier scheme. SHA-256 over canonical relevant IDs/versions, canonical unpadded base64url. Login-only users.row\_version is not an input; use Identity contact\_version and relevant current eligibility evidence. If-Match required for existing-record mutations; missing precondition, weak/wildcard/repeated/malformed or stale values fail with the owning documented error. A previously read ALLOW is advisory; current authorize() is authoritative.

Create/decide/withdraw/resubmit/archive/restore/catalogue-create/tier-publish use required Idempotency-Key (1–100 ASCII letters/digits/.\_:-), scoped by actor+operation+resource. Persist only successful response receipt in the existing shared SQL replay ledger for 24 hours (max168). Recheck current actor authority/fresh MFA before replay; same digest returns original safe response without new code/action/events, different digest 409 replay-conflict. For a completed decision receipt, check before rejecting its already-consumed state/version. First executions reserve receipt and mutate under canonical gates; do not introduce an early ledger-lock inversion. Never store raw notes/contacts in logs or generic digest metadata.

Read endpoints have no business writes, session renewal, approval creation or decision events; rate counters and normal security telemetry retain their established behaviour. PATCH catalogue updates use If-Match and exact-no-op semantics; no replay receipt is required there.

## 10\. Error contract

| appCode | HTTP | Exact message |
| --- | --- | --- |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4101 | 404 | Prospect not found |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |

New module codes are approved design allocations, not a claim of repository registration. Verify collisions before implementation. A business permission denial remains403; temporary dependencies remain503. Resource existence is not disclosed before entry authority. Document every returned code as a Swagger appCode enum and one example per status/code.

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

## 12\. Rate limits and payload bounds

Use module-specific distributed SQL counters: reads120/IP and60/user, mutations60/IP and20/user per60seconds, separate per-route buckets; catalogue GETs using sensitive admin permission still use read quotas. Body32KiB, querydeadline10seconds default, configured ranges in the module config page. Limiter failure is owning503, not an allow. Optional fields are nullable only where the schema permits; phone uses shared normalizer.

## 13\. Audit, notification and PII

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

Each real mutation emits only its registered transition events into the durable Audit handoff. Reads do not emit business mutations. Approval decision creates its optional notification outbox effect; provider delivery is after commit and uses existing APPROVAL\_\* templates with requestId. Exact replay/no-op emits nothing new. No contact invitation.

## 14\. Frontend behaviour

Show a null field as empty, never as a placeholder value. Display the server-generated TEN code and the read-only derived tier, the stage label from the Creation Metadata (3.5.4.1) list of prospect stages, and the open target when present. Edit (3.5.11.11) takes the ETag of this response as If-Match. Show stale 412/routing 409 as refresh-and-review, not blind retry. Active/Archived are archive filters, not approval or Identity status.

## 15\. Acceptance tests

Test SA/Head/Manager/Executive visibility (active for all, pending only to maker/reviewer/Super Admin/Head with VIEW\_PENDING, archived to Super Admin and Head); a prospect created without the optional fields returns nulls; a prospect with an open target returns the target summary; stage values; unauthorized PII leakage; stale and weak ETags on the follow-up Edit; bounded history truncation. Real SQL reads on a consistent snapshot.

## 16\. Release dependencies and references

No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

Canonical decisions: approved module decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]]. Model index: owning data models [[3.6.11. Sales CRM Data Model]]. Constants/config: module configuration index [[3.3.12. Sales CRM Constants and Configuration]]. Seed contracts: permission extension [[3.7.12. Prospect and Approval Permission Seed Extension]] and reference seeds [[3.7.11. Tenant and Sales Reference Data Seeder]].

## Bounded history semantics

historyTotal is the full count of notes plus ownership-history rows before truncation. Each array is bounded to 100 in its documented stable order; historyTruncated is true if either full array exceeds its returned cap. Truncation never changes authoritative aggregate state.

# Change note 2026-11-01

secondaryContact (PO decision 2026-10-31, My Page C19) was folded into sections 6 and 7 above; implemented on local branch feat/my-page, local validation only, GitHub CI and deployment unverified.
