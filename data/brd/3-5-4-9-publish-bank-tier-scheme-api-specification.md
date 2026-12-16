---
pageId: "117997779"
title: "3.5.4.9. Publish Bank Tier Scheme API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-19T11:23:20.791Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117997779/3.5.4.9.+Publish+Bank+Tier+Scheme+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.9. Publish Bank Tier Scheme API Specification

**Approved design —** 2026-10-18

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.9 Publish Bank Tier Scheme |
| Method / path | PUT /api/v1/tenants/tier-scheme |
| Exposure | PUBLIC HTTP; implementation reported locally, verification qualified in 3.5.0 |
| Owner | Tenant Management (lead-source facade invokes CRM owner) |
| Consumer | Sales Pipeline frontend / authorised catalogue administration |

## 2\. Authentication, permission and scope

Actual current Super Admin + TENANT.UPDATE + fresh MFA

Reference-data scope is separate from the Sales prospect cohort. Creation metadata/active tier reads require the documented eligible Sales/root read path. Administrative catalogue reads and mutations are actual Super Admin-only under their distinct read/write permissions; filters never grant administration authority.

Bearer access token, current valid unrestricted Identity session. No cookie mutation and no additional bearer Origin guard. Current Authorization is authoritative; unavailable503/2020 never becomes empty success or generic module error. Identity authentication dependency503/1073 is retained. Resource scope is enforced on reads as well as mutations; no caller-supplied actor/role/approver proof.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log token |
| x-correlation-id | Existing shared correlation validation/generation |
| Content-Type | application/json; malformed JSON400/0001 |
| If-Match | Required strong ts1 ETag; missing required header428; malformed/weak/wildcard/repeated400; stale412 |
| Idempotency-Key | Required1–100 ASCII \[A-Za-z0-9.\_:-\], see replay section |
| Response | Cache-Control:no-store; ETag where specified, Retry-After on429; shared CORS exposes permitted headers |

## 4\. Path, query and request DTO

Path identifier parameters are strict UUID selectors. Only catalogue parameters use the allowlisted slug bank-types, core-banking-solutions or lead-sources. Page defaults20, max100, page<=10000. Reject repeated/unknown/blank parameters and unknown body fields with400/0001. GET body is rejected.

```typescript
// Query parameters are forbidden unless explicitly listed below.
type RequestDto = {
  ranges: Array<{
  code: string;
  name: string;
  minBranches: number;
  maxBranches: number|null;
}>;
};
```

## 5\. Request JSON and HTTP example

```http
PUT /api/v1/tenants/tier-scheme
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "ts1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
Idempotency-Key: prospect-operation-001
Content-Type: application/json
```

```json
{
  "ranges": [
    {
      "code": "TIER_3",
      "name": "Tier 3",
      "minBranches": 1,
      "maxBranches": 7
    },
    {
      "code": "TIER_2",
      "name": "Tier 2",
      "minBranches": 8,
      "maxBranches": 14
    },
    {
      "code": "TIER_1",
      "name": "Tier 1",
      "minBranches": 15,
      "maxBranches": null
    }
  ]
}
```

## 6\. Business rules and processing

Require ts1 If-Match and Idempotency-Key. Body contains complete ranges array1–20; unique code ^\[A-Z\]\[A-Z0-9\_\]{1,29}$, name1–100, positive inclusive integer bounds and NULL upper bound only on the final range. Coverage starts1 and is contiguous through an unbounded final range. Gap, overlap or duplicate is409/4015. No pricing/effective-date fields.

Canonical identical scheme is a no-op after current preconditions. Real publication inserts an immutable new scheme/rules and retires the previous scheme atomically under one catalogue gate. Existing tenant classifications, pending review digests and prices remain unchanged.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  schemeId: string;
  version: number;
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
    "schemeId": "7ed1b478-f3d8-466f-9216-3e10eaa35002",
    "version": 2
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
| 4013 | 428 | Required Tenant Management request precondition is missing |
| 4014 | 412 | Tenant Management state changed; refresh and retry |
| 4015 | 409 | Tier ranges must cover positive branch counts without gaps or overlaps |
| 4016 | 503 | Tenant Management temporarily unavailable |
| 4017 | 429 | Tenant Management rate limit exceeded |
| 4018 | 409 | Tenant Management idempotency key conflicts with an earlier request |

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

### HTTP 428 / 4013

```json
{
  "httpStatus": 428,
  "httpError": "Precondition Required",
  "appCode": "4013",
  "message": "Required Tenant Management request precondition is missing",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 412 / 4014

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "4014",
  "message": "Tenant Management state changed; refresh and retry",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 4015

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4015",
  "message": "Tier ranges must cover positive branch counts without gaps or overlaps",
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

### HTTP 429 / 4017

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "4017",
  "message": "Tenant Management rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 4018

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4018",
  "message": "Tenant Management idempotency key conflicts with an earlier request",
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

Five-step form keeps local state until final submission; do not make five separate create calls. Display server-generated TEN code and read-only derived tier. Approved/accepted creation refreshes backlog/KPIs; pending Executive creation refreshes submitted/pending review state. Assignment selector is capability/scoped, never a role-name-only UI rule. Show stale412/routing409 as refresh-and-review, not blind retry. Active/Archived are archive filters, not approval or Identity status. Never show final success before transaction commit.

## 15\. Acceptance tests

Test SA/Head/Manager/Executive and multi-role paths; current grants/fresh MFA; Head global initial-owner options versus branch-scoped review; unauthorized PII/count leakage; all five-step bounds, required/immutable fields, duplicate registration, exactly15branches, catalogue inactive and tier-version changes. Real SQL create/review/reject/withdraw/reassign races, owner/reviewer deactivation, same-value no-op, stale If-Match, exact replay/body conflict and Audit rollback. Count/page single-rowset empty-page totals; literal search and deployed CI\_AS collation; stable null/numeric sorting; selected filters; KPIs invariant to filters. Notification outage/claim/retry tests where relevant.

## 16\. Release dependencies and references

No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

Canonical decisions: approved module decisions [[3.5.4.0. Tenant Prospect Metadata Contract Decisions]]. Model index: owning data models [[3.6.4. Tenant Management Data Model]]. Constants/config: module configuration index [[3.3.5. Tenant Management Constants and Configuration]]. Seed contracts: permission extension [[3.7.12. Prospect and Approval Permission Seed Extension]] and reference seeds [[3.7.11. Tenant and Sales Reference Data Seeder]].

## Response ETag and replay representation

Response ETag is the quoted strong version of the resource represented by that response, after commit. A successful first execution or exact no-op returns its current version. An exact replay returns the original safe receipt and its recorded representation/version; never attach today's ETag to an older response body. Current authority and fresh MFA are rechecked before replay. A later GET obtains the latest representation/version.

## Tier ordering and exact no-op

Accept ranges in any input order; validate and normalize by minBranches before comparison, digesting and storage. Ranges must cover all positive branch counts exactly once. An identical canonical scheme returns the current {schemeId, version}, no new revision/event; the successful request receipt is stored. Labels are Tier 3, Tier 2 and Tier 1.
