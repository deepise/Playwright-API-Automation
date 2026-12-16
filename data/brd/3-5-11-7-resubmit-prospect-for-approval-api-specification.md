---
pageId: "117997725"
title: "3.5.11.7. Resubmit Prospect for Approval API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-31T21:02:42.986Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117997725/3.5.11.7.+Resubmit+Prospect+for+Approval+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.7. Resubmit Prospect for Approval API Specification

**Approved design —** 2026-10-18

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.7 Resubmit Prospect for Approval |
| Method / path | POST /api/v1/sales/prospects/{prospectId}/resubmit |
| Exposure | PUBLIC HTTP; implementation reported locally, verification qualified in 3.5.0 |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend / authorised catalogue administration |

## 2\. Authentication, permission and scope

TENANT.CREATE + original current active maker

The authenticated principal and current effective grants are resolved server-side. Only the maker of a rejected or withdrawn submission may resubmit it; it stays visible to the maker, the Super Admin and the assigned reviewer. No tenant financial data, geographic authority or permission is inferred from a role label, stateId, createdBy or client selector.

Bearer access token, current valid unrestricted Identity session. No cookie mutation and no additional bearer Origin guard. Current Authorization is authoritative; unavailable503/2020 never becomes empty success or generic module error. Identity authentication dependency503/1073 is retained. Resource scope is enforced on reads as well as mutations; no caller-supplied actor/role/approver proof.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log token |
| x-correlation-id | Existing shared correlation validation/generation |
| Content-Type | application/json; malformed JSON400/0001 |
| If-Match | Required strong tp1 ETag; missing required header428; malformed/weak/wildcard/repeated400; stale412 |
| Idempotency-Key | Required1–100 ASCII \[A-Za-z0-9.\_:-\], see replay section |
| Response | Cache-Control:no-store; ETag where specified, Retry-After on429; shared CORS exposes permitted headers |

## 4\. Path, query and request DTO

Path identifier parameters are strict UUID selectors. Only catalogue parameters use the allowlisted slug bank-types, core-banking-solutions or lead-sources. Page defaults20, max100, page<=10000. Reject repeated/unknown/blank parameters and unknown body fields with400/0001. GET body is rejected.

```typescript
// Query parameters are forbidden unless explicitly listed below.
interface ResubmitProspectDto {
 bank:{name:string;bankTypeId:string;registrationNumber?:string|null;headOfficeLocation:string;website?:string|null};
 address:{stateId:string;streetAddress?:string|null;city?:string|null;district?:string|null;pinCode?:string|null};
 organisation:{branchCount:number;employeeCount?:number|null;coreBankingSolutionId?:string|null;existingMisSolution?:string|null};
 primaryContact:{name:string;designation?:string|null;email:string;countryCode:string;mobileNumber:string;officePhone?:string|null};
 secondaryContact?:{name:string;designation?:string|null;email:string;countryCode:string;mobileNumber:string;officePhone?:string|null}|null; // optional, same fields and validation as primaryContact
 sales:{leadSourceId:string;leadRating:'HOT'|'WARM'|'COLD';notes?:string|null;proposedOwnerUserId?:string|null};
}
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/prospects/7ed1b478-f3d8-466f-9216-3e10eaa32001/resubmit
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "tp1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
Idempotency-Key: prospect-operation-001
Content-Type: application/json
```

```json
{
  "bank": {
    "name": "Example Urban Bank",
    "bankTypeId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
    "registrationNumber": "REG-2001-MH",
    "headOfficeLocation": "Pune",
    "website": "https://example.org"
  },
  "address": {
    "streetAddress": "101 Example Road",
    "stateId": "7ed1b478-f3d8-466f-9216-3e10eaa31002",
    "city": "Pune",
    "district": "Pune",
    "pinCode": "411001"
  },
  "organisation": {
    "branchCount": 7,
    "employeeCount": 50,
    "coreBankingSolutionId": "7ed1b478-f3d8-466f-9216-3e10eaa31003",
    "existingMisSolution": null
  },
  "primaryContact": {
    "name": "Example Contact",
    "designation": "Manager",
    "email": "contact@example.org",
    "countryCode": "+91",
    "mobileNumber": "9876543210"
  },
  "sales": {
    "leadSourceId": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
    "leadRating": "HOT",
    "notes": "Interested in a demonstration.",
    "proposedOwnerUserId": null
  }
}
```

## 6\. Business rules and processing

Only REJECTED/WITHDRAWN prior approval submissions; no pending edit. Body is the same five-section schema as Create, with the same optional fields (registration number, street address, city defaulting to head office, district, PIN code, core banking solution, office phone; State stays required). Registration and bankType must remain the existing identity values (a bank created without a registration number stays without one); attempts to change them 400/0001. Other submitted fields can be corrected. A registration number the bank holds is reserved again on resubmission and may be refused 409/4102 if another prospect has taken it since the rejection. Reuses UUID/code, does not allocate another sequence value.

**Optional secondary contact (My Page C19).** The body may carry secondaryContact with the same fields and validation as primaryContact (see 3.5.11.1). Its email must not equal the primary email after trimming and lower-casing: 400/0001 ("secondaryContact.email must be different from primaryContact.email"); a secondary phone the normalizer refuses is 400/0001. A resubmission carries the whole corrected submission: an object sets or replaces the secondary contact, and leaving it out (or null) removes it, so a resubmission never silently keeps an old secondary contact. The primary contact stays mandatory. The new revision's approval subject digest and tp1 version include the secondary contact only when present. No contact value or address appears in audit metadata or logs. The response is unchanged.

Always creates a new PENDING request/revision even if the maker has since become senior; never self-approve or erase prior rejection. Re-derive active tier snapshot, validate active references/contact, propose the maker only if currently an eligible Manager or Executive; otherwise an explicit reviewed owner correction workflow is required 409/4103. Route to the Sales Head in the maker's chain (the Super Admin may also decide); no eligible reviewer 4110. Old request/decision immutable, retained.

tp1 If-Match+Idempotency-Key; one UOW contact/corrected profile/CRMrevision/note/newrequest/routing/outbox/Audit. No provider I/O.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  prospectId: string;
  tenantId: string;
  tenantCode: string;
  admissionState: 'PENDING_REVIEW'|'ACCEPTED'|'REJECTED'|'WITHDRAWN';
  approvalRequestId: string;
  submissionRevision: number;
};
interface ResponseDto {httpStatus:200;message:string;traceId:string;data:DataDto;}
// UUID strings, ISO8601 UTC instants, integer counts. Null is explicit documented absence.
// Known status/rating fields use the closed enums in the linked constants page.
// Examples do not turn abbreviated metadata catalogues into truncated production lists.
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
    "approvalRequestId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
    "submissionRevision": 2
  }
}
```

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
| 0003 | 413 | Request payload too large |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2009 | 403 | Recent MFA assurance required |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4101 | 404 | Prospect not found |
| 4103 | 409 | Prospect operation is not permitted in the current state |
| 4104 | 428 | Required Sales CRM request precondition is missing |
| 4105 | 412 | Prospect state changed; refresh and retry |
| 4106 | 422 | Proposed Sales owner is not eligible |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request |
| 4110 | 409 | No eligible prospect reviewer is available |
| 4012 | 422 | Reference data is not eligible |
| 4016 | 503 | Tenant Management temporarily unavailable |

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

### HTTP 409 / 4110

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4110",
  "message": "No eligible prospect reviewer is available",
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

Pre-fill the form from Details (3.5.11.4); the optional fields are the ones listed in section 6, and null values returned by Details stay empty. Display server-generated TEN code and read-only derived tier. A resubmission appears in the maker's pending list. Assignment selector is capability/scoped, never a role-name-only UI rule. Show stale 412/routing 409 as refresh-and-review, not blind retry. Never show final success before transaction commit.

## 15\. Acceptance tests

Test Manager and Executive makers and multi-role paths; current grants/fresh MFA; owner proposal limited to the maker; routing to the maker's Sales Head; unauthorized PII leakage; five-section bounds, optional and required fields, immutable registration/bank type, a bank with no registration number, registration taken since the rejection (409/4102), exactly 15 branches (Tier 1), catalogue inactive and tier-version changes. Real SQL resubmit races, same-value no-op, stale If-Match, exact replay/body conflict and Audit rollback.

## 16\. Release dependencies and references

No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

Canonical decisions: approved module decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]]. Model index: owning data models [[3.6.11. Sales CRM Data Model]]. Constants/config: module configuration index [[3.3.12. Sales CRM Constants and Configuration]]. Seed contracts: permission extension [[3.7.12. Prospect and Approval Permission Seed Extension]] and reference seeds [[3.7.11. Tenant and Sales Reference Data Seeder]].

## Fresh MFA and metadata eligibility

TENANT.CREATE requires fresh MFA on this endpoint, including Executive pending submissions. Unknown/inactive or invalid selectable bank-type/CBS/state/lead-source references fail422/4012 with safe field detail, not internal500 or fake metadata fallback. Metadata source unavailability is503/4016, Authorization503/2020. Root reviewer fallback is the submitter's own actual root, never a different Super Admin.

### HTTP422 / 4012

```json
{
  "httpStatus": 422,
  "httpError": "Unprocessable Entity",
  "appCode": "4012",
  "message": "Reference data is not eligible",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP503 / 4016

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "4016",
  "message": "Tenant Management temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## Response ETag and replay representation

Response ETag is the quoted strong version of the resource represented by that response, after commit. A successful first execution or exact no-op returns its current version. An exact replay returns the original safe receipt and its recorded representation/version; never attach today's ETag to an older response body. Current authority and fresh MFA are rechecked before replay. A later GET obtains the latest representation/version.

## Owner authority versus owner eligibility

A Manager or Executive maker may propose only themselves. Naming another owner is 403/2008 on both Create and Resubmit. 422/4106 applies when the proposed owner is not eligible. This preserves the authority/validation distinction; it does not widen assignment authority.

# Change note 2026-11-01

The optional secondaryContact (PO decision 2026-10-31, My Page C19) was folded into sections 4 and 6 above; implemented on local branch feat/my-page, local validation only, GitHub CI and deployment unverified.
