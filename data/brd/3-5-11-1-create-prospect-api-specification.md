---
pageId: "117899580"
title: "3.5.11.1. Create Prospect API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-31T21:01:56.860Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117899580/3.5.11.1.+Create+Prospect+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.1. Create Prospect API Specification

**Approved design —** 2026-10-18

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.1 Create Prospect |
| Method / path | POST /api/v1/sales/prospects |
| Exposure | PUBLIC HTTP; implementation reported locally, verification qualified in 3.5.0 |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend / authorised catalogue administration |

## 2\. Authentication, permission and scope

TENANT.CREATE + eligible current Sales/root actor; initial owner additionally SALES\_CRM.PROSPECT.ASSIGN

The authenticated principal and current effective grants are resolved server-side. Every Sales path lists and opens every active prospect; pending submissions are visible to their maker and to a Super Admin or Sales Head holding SALES\_CRM.PROSPECT.VIEW\_PENDING. A successful Head creation-time assignment does not grant unrelated cross-Head transfer rights. No tenant financial data, geographic authority or permission is inferred from a role label, stateId, createdBy or client selector.

Bearer access token, current valid unrestricted Identity session. No cookie mutation and no additional bearer Origin guard. Current Authorization is authoritative; unavailable 503/2020 never becomes empty success or generic module error. Identity authentication dependency 503/1073 is retained. Resource scope is enforced on reads as well as mutations; no caller-supplied actor/role/approver proof.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log token |
| x-correlation-id | Existing shared correlation validation/generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| If-Match | Not required for creation of new resource |
| Idempotency-Key | Required 1–100 ASCII \[A-Za-z0-9.\_:-\], see replay section |
| Response | Cache-Control: no-store; ETag where specified, Retry-After on 429; shared CORS exposes permitted headers |

## 4\. Path, query and request DTO

Path identifier parameters are strict UUID selectors. Only catalogue parameters use the allowlisted slug bank-types, core-banking-solutions or lead-sources. Page defaults 20, max 100, page<=10000. Reject repeated/unknown/blank parameters and unknown body fields with 400/0001. GET body is rejected.

```typescript
// Query parameters are forbidden unless explicitly listed below.
interface CreateProspectDto {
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
POST /api/v1/sales/prospects
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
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

Body has exactly bank,address,organisation,primaryContact,an optional secondaryContact and sales. Required: bank name 1–200, bankTypeId UUID, headOfficeLocation 1–200; stateId UUID; branchCount integer 1–1000000; contact name 1–200, email syntax <=320, normalized phone pair; sales source UUID and rating HOT/WARM/COLD. Optional (null or omitted): registrationNumber (1–100 when sent; blank is 400/0001), website (max 2048, absolute http/https), address street 1–500, district 1–100 and pinCode (six digits, ^\[1-9\]\[0-9\]{5}$, when sent), employeeCount (integer 0–100000000), coreBankingSolutionId (UUID of an active CBS entry when sent), existingMisSolution (<=500), contact designation (<=100) and officePhone (5–25 characters of digits, spaces, + - and parentheses), notes (<=2000), proposedOwnerUserId, secondaryContact. City is optional (1–100) and defaults to headOfficeLocation when absent. Unknown fields—including tenantCode,tierId,status,approverId,createdBy—400.

**Optional secondary contact (My Page C19).** secondaryContact may be absent or null; when an object it has the same fields and validation as primaryContact (name 1–200, optional designation at most 100, email syntax-valid at most 320, countryCode and mobileNumber through the shared phone normalizer with no invented +91, optional officePhone). Its email must not equal the primary email after trimming and lower-casing: 400/0001 (message detail "secondaryContact.email must be different from primaryContact.email"); a secondary phone the normalizer refuses is 400/0001 ("secondaryContact.countryCode and secondaryContact.mobileNumber are not a valid phone"). It is stored as a SECONDARY row of sales\_prospect\_contacts (3.6.11.2) in the same transaction as the primary contact; the primary contact stays mandatory. A pending submission freezes it like the primary contact. The tp1. prospect version and the approval subject digest include it only when present (byte-identical otherwise), so a pending approval cannot be decided after the secondary contact changed (412/5011). The success response and PROSPECT\_SUBMITTED audit metadata are unchanged: no contact value or address appears in audit metadata or logs.

Only a Super Admin or Sales Head creates directly: 201 ACCEPTED, no approval; the optional owner is validated under assignment permission with fresh MFA, within the owner scope of D4 as amended on 26 October 2026 (Super Admin any eligible Head, Manager or Executive; Sales Head themself or an eligible Manager or Executive in their own downline; anything else 422/4106). A Sales Manager or Sales Executive submits for approval: 201 PENDING\_REVIEW with approvalRequestId and currentOwner:null, routed to the one Sales Head in the maker's reporting chain (the Super Admin may also decide); a maker may nominate only themself as proposed owner (anyone else 403/2008), effective on approval. Persist all five sections, contact/note, bank UUID/code, routing request/history/outbox, safe Audit and success receipt in one UOW. Pending is a real created resource, not operational activation or a 202 async promise. Phase 1 decisions: docs/decisions/2026-10-29-sales-pipeline-phase-1.md (rulings 3, 21, 23, 27).

The registration number is optional. When sent it must be unique among pending, accepted and archived prospects (an archived one can be restored, so it still holds the number); a rejected or withdrawn prospect releases it, so the number can be used again. Duplicate 409/4102, decided under the registration reservation lock. Do not reuse another bank's record from an arbitrary POST. Idempotency prevents duplicate email-click/network retries. Sequence gaps on rollback allowed.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  prospectId: string;
  tenantId: string;
  tenantCode: string;
  admissionState: 'PENDING_REVIEW'|'ACCEPTED'|'REJECTED'|'WITHDRAWN';
  approvalRequestId: string | null;
  currentOwner: {userId:string;displayName:string;employeeCode:string|null;positionCode:string}|null;
  tier: {
  schemeVersion: number;
  code: string;
  name: string;
};
  submissionRevision: number;
};
interface ResponseDto {httpStatus:201;message:string;traceId:string;data:DataDto;}
// UUID strings, ISO8601 UTC instants, integer counts. Null is explicit documented absence.
// Known status/rating fields use the closed enums in the linked constants page.
// Examples do not turn abbreviated metadata catalogues into truncated production lists.
```

## 8\. Success JSON

```json
{
  "httpStatus": 201,
  "message": "Created",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa32002",
    "tenantCode": "TEN-1001",
    "admissionState": "ACCEPTED",
    "approvalRequestId": null,
    "currentOwner": null,
    "tier": {
      "schemeVersion": 1,
      "code": "TIER_3",
      "name": "Tier 3"
    },
    "submissionRevision": 1
  }
}
```

## 9\. Concurrency, transaction and replay

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

Strong quoted opaque versions: tp1. for core prospect aggregate, ap1. for approval request+subject/routing version, mc1. for catalogue entry, ts1. for active complete tier scheme. SHA-256 over canonical relevant IDs/versions, canonical unpadded base64url. Login-only users.row\_version is not an input; use Identity contact\_version and relevant current eligibility evidence. If-Match required for existing-record mutations; missing precondition, weak/wildcard/repeated/malformed or stale values fail with the owning documented error. A previously read ALLOW is advisory; current authorize() is authoritative.

Create/decide/withdraw/resubmit/archive/restore/catalogue-create/tier-publish use required Idempotency-Key (1–100 ASCII letters/digits/.\_:-), scoped by actor+operation+resource. Persist only successful response receipt in the existing shared SQL replay ledger for 24 hours (max 168). Recheck current actor authority/fresh MFA before replay; same digest returns original safe response without new code/action/events, different digest 409 replay-conflict. For a completed decision receipt, check before rejecting its already-consumed state/version. First executions reserve receipt and mutate under canonical gates; do not introduce an early ledger-lock inversion. Never store raw notes/contacts in logs or generic digest metadata.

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
| 4102 | 409 | Bank registration number already exists |
| 4104 | 428 | Required Sales CRM request precondition is missing |
| 4106 | 422 | Proposed Sales owner is not eligible |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request |
| 4110 | 409 | No eligible prospect reviewer is available |
| 4012 | 422 | Reference data is not eligible |
| 4016 | 503 | Tenant Management temporarily unavailable |

New module codes are approved design allocations, not a claim of repository registration. Verify collisions before implementation. A business permission denial remains 403; temporary dependencies remain 503. Resource existence is not disclosed before entry authority. Document every returned code as a Swagger appCode enum and one example per status/code.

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

### HTTP 409 / 4102

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4102",
  "message": "Bank registration number already exists",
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

Use module-specific distributed SQL counters: reads 120/IP and 60/user, mutations 60/IP and 20/user per 60 seconds, separate per-route buckets; catalogue GETs using sensitive admin permission still use read quotas. Body 32 KiB, query deadline 10 seconds default, configured ranges in the module config page. Limiter failure is owning 503, not an allow. Optional fields are nullable only where the schema permits; phone uses shared normalizer.

## 13\. Audit, notification and PII

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

Each real mutation emits only its registered transition events into the durable Audit handoff. Reads do not emit business mutations. Approval decision creates its optional notification outbox effect; provider delivery is after commit and uses existing APPROVAL\_\* templates with requestId. Exact replay/no-op emits nothing new. No contact invitation.

## 14\. Frontend behaviour

Five-step form keeps local state until final submission; do not make five separate create calls. Mark required only the fields listed in section 6 (State is the only required address field; City is pre-filled from Head Office Location). Display server-generated TEN code and read-only derived tier. An ACCEPTED creation appears in the prospect list as an active prospect; a PENDING\_REVIEW creation appears in the maker's own pending list. Assignment selector is capability/scoped, never a role-name-only UI rule; its options come from 3.5.11.5 and a Sales Executive or Manager is offered only themself. Show stale 412/routing 409 as refresh-and-review, not blind retry. Active/Archived are archive filters, not approval or Identity status. Never show final success before transaction commit.

## 15\. Acceptance tests

Test SA/Head/Manager/Executive and multi-role paths; current grants/fresh MFA; initial-owner scope per role (Super Admin any eligible Head, Manager or Executive; Head themself or their downline, 422/4106 outside it; Manager and Executive themself only, 403/2008 otherwise) versus the approval routing to the maker's Sales Head; unauthorized PII leakage; all five-section bounds, required/optional fields (street, district, pinCode, CBS, officePhone, registration number omitted; city defaulting to head office), duplicate registration with reuse after rejection, exactly 15 branches (Tier 1), catalogue inactive and tier-version changes. Real SQL create/review/reject/withdraw races, same-value no-op, stale If-Match, exact replay/body conflict and Audit rollback.

## 16\. Release dependencies and references

No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

Canonical decisions: approved module decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]]. Model index: owning data models [[3.6.11. Sales CRM Data Model]]. Constants/config: module configuration index [[3.3.12. Sales CRM Constants and Configuration]]. Seed contracts: permission extension [[3.7.12. Prospect and Approval Permission Seed Extension]] and reference seeds [[3.7.11. Tenant and Sales Reference Data Seeder]].

## Fresh MFA and metadata eligibility

TENANT.CREATE requires fresh MFA on this endpoint, including Executive pending submissions. Unknown/inactive or invalid selectable bank-type/CBS/state/lead-source references fail 422/4012 with safe field detail, not internal 500 or fake metadata fallback. Metadata source unavailability is 503/4016, Authorization 503/2020. Root reviewer fallback is the submitter's own actual root, never a different Super Admin.

### HTTP 422 / 4012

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

### HTTP 503 / 4016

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

## Owner authority versus owner eligibility

An Executive-only actor may propose only themselves. Naming another owner is 403/2008 on both Create and Resubmit. 422/4106 applies when an actor is authorized to nominate an owner but that candidate is not eligible or is outside the actor's scope (D4 as amended 26 October 2026: Super Admin any eligible Head, Manager or Executive; Sales Head themself or their own downline's Managers and Executives; Sales Manager themself or their downline's Executives). This preserves the authority/validation distinction.

## Indian PIN validation

pinCode is optional; when sent it is a six-digit string matching ^\[1-9\]\[0-9\]{5}$. Preserve it as text; absent it is stored and returned as null.

# Change note 2026-11-01

The optional secondaryContact (PO decision 2026-10-31, My Page C19) was folded into sections 4 and 6 above; it is implemented on local branch feat/my-page (migration 20261031130000\_prospect\_secondary\_contact), local validation only, GitHub CI and deployment unverified.
