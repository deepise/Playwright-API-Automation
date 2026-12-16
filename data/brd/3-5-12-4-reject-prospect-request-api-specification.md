---
pageId: "118063182"
title: "3.5.12.4. Reject Prospect Request API Specification"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-11-02T03:31:35.363Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118063182/3.5.12.4.+Reject+Prospect+Request+API+Specification"
parentId: "117899460"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.12. Approvals API Index"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.12.4. Reject Prospect Request API Specification

> **Info**
>
> **Approved transport amendment —** 2026-10-20

**Approved design —** 2026-10-18

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.12.4 Reject Prospect Request |
| Method / path | POST /api/v1/approvals/{approvalRequestId}/reject |
| Exposure | PUBLIC HTTP; implementation reported locally, verification qualified in 3.5.0 |
| Owner | Approvals |
| Consumer | Sales Pipeline frontend / authorised catalogue administration |

## 2\. Authentication, permission and scope

APPROVAL.DECIDE + fresh MFA + either the exact current eligible routed reviewer or the actual PLATFORM Super Admin; never maker

Approval resource policy is maker ownership, current entitled assigned reviewer or actual Super Admin oversight as specified for this route. Pipeline-wide prospect visibility grants no approval detail or decision authority. Recompute current reporting ancestry and eligible reviewer; no client principal/approver assertion.

Bearer access token, current valid unrestricted Identity session. No cookie mutation and no additional bearer Origin guard. Current Authorization is authoritative; unavailable503/2020 never becomes empty success or generic module error. Identity authentication dependency503/1073 is retained. Resource scope is enforced on reads as well as mutations; no caller-supplied actor/role/approver proof.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log token |
| x-correlation-id | Existing shared correlation validation/generation |
| Content-Type | application/json; malformed JSON400/0001 |
| X-Approval-Version | Required single unquoted ap1 application token from Get or the latest Reassign response. Missing428/5010; quoted/weak/wildcard/list/repeated/non-canonical400/0001; stale412/5011. |
| Idempotency-Key | Required1–100 ASCII \[A-Za-z0-9.\_:-\], see replay section |
| Response | Cache-Control: no-store; no ETag on Approval routes; X-Correlation-Id as usual; Retry-After on429. |

## 4\. Path, query and request DTO

Path identifier parameters are strict UUID selectors. Only catalogue parameters use the allowlisted slug bank-types, core-banking-solutions or lead-sources. Page defaults20, max100, page<=10000. Reject repeated/unknown/blank parameters and unknown body fields with400/0001. GET body is rejected.

```typescript
// Query parameters are forbidden unless explicitly listed below.
type RequestDto = {
  reasonCode: string;
  reviewNote: string;
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/approvals/7ed1b478-f3d8-466f-9216-3e10eaa32001/reject
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
X-Approval-Version: ap1.HSQ-ccDpIk9ghwEsKMRWclu_FPKGQKkiK4Kbepr-MAs
Idempotency-Key: prospect-operation-001
Content-Type: application/json
```

```json
{
  "reasonCode": "INVALID_DETAILS",
  "reviewNote": "Please correct the bank registration details."
}
```

## 6\. Business rules and processing

Require X-Approval-Version and Idempotency-Key. Validate current PENDING state, unchanged subject digest/revision, maker != reviewer and fresh MFA. The actual PLATFORM Super Admin may reject any pending request, not only one assigned to them (amended 2026-10-30; the earlier rule that a Super Admin who is not the assigned reviewer receives 403/2008 is removed). The maker remains 403/5003; any other caller who is neither the assigned reviewer nor the Super Admin receives 404/5001. Current routing is still rechecked: 409/5012 until a Super Admin reassigns when routing changed. Stale version412/5011; already terminal409/5002. Reauthorize and re-read under canonical locks.

Body required reasonCode INVALID\_DETAILS, DUPLICATE\_BANK, OUTSIDE\_BUSINESS\_SCOPE or OTHER, plus required trimmed reviewNote1–500. Atomically set REJECTED and CRM REJECTED, keep owner null and preserve registration/code/history. A rejected submission stays visible to its maker in their prospect list and may be resubmitted (3.5.11.7); no raw note/contact Audit metadata.

Concurrent approve/reject/withdraw has exactly one real-SQL winner. Authorized exact receipt replay returns the original safe200 response with no additional events/history. Owning business/Audit failure rolls back; notification dispatch happens after commit.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  approvalVersion: string; // required; canonical ap1 token per D13
  approvalRequestId: string;
  status: 'PENDING'|'APPROVED'|'REJECTED'|'CANCELLED';
  prospectId: string;
  admissionState: 'PENDING_REVIEW'|'ACCEPTED'|'REJECTED'|'WITHDRAWN';
  decidedAt: string;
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
    "approvalRequestId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
    "status": "REJECTED",
    "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
    "admissionState": "REJECTED",
    "decidedAt": "2026-10-18T12:40:00.000Z",
    "approvalVersion": "ap1.HSQ-ccDpIk9ghwEsKMRWclu_FPKGQKkiK4Kbepr-MAs"
  }
}
```

## 9\. Concurrency, transaction and replay

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

`ap1` is the approval application concurrency token, returned as `data.approvalVersion`. It is not an HTTP entity tag. Value: the literal prefix `ap1.` followed by 43 canonical unpadded base64url characters encoding a 32-byte SHA-256 digest, unquoted. A valid illustrative example is `ap1.HSQ-ccDpIk9ghwEsKMRWclu_FPKGQKkiK4Kbepr-MAs`; it is an example digest, not the computed version of an example database record. Validation must decode the suffix to exactly 32 bytes and re-encode identically; the pattern `^ap1\.[A-Za-z0-9_-]{43}$` alone is insufficient.

Inputs are unchanged: the request’s persisted state and row version, routing revision, reviewed subject revision and frozen subject digest, and the prospect’s persisted business-subject row version (including its proposed owner). Live reference/person display labels and the composite `tp1.` token are not inputs. Label-only edits never change ap1 or force re-review. Other modules’ tp1, mc1, ts1, um1 and ETag/If-Match contracts are unchanged.

Approve, Reject and Reassign require exactly one unquoted `X-Approval-Version` request header. Quoted, weak-prefixed, wildcard, list-valued, repeated, wrong-prefix and non-canonical values are malformed. If-Match is not read on these Approval routes: an If-Match-only request receives 428/5010, with no transition alias. Get returns the current token; Approve/Reject return the token of the state committed by that operation; Reassign returns the resulting token or the current token for an exact no-op. Exact replay retains the recorded token. Approval routes set no ETag response header; Cache-Control: no-store remains. List is unchanged and has no per-item version.

The idempotency digest covers the canonical route/operation, approval request ID and request body; X-Approval-Version is not part of it. After current entry authorization/fresh MFA and required-header syntax validation, look up the matching successful receipt for the same actor, operation/resource and key BEFORE consumed-state, stale-version or routing refusal. The same digest returns the exact recorded response including its approvalVersion, even after a later decision/reassignment/change; no new mutation, event, notification or code results. A conflicting digest with the same key returns409/5015. Never attach today’s version to an older body. An operation-specific receipt incompatible with the documented response, including required approvalVersion, is never reshaped/reconstructed/returned: fail500/0000 with integrity telemetry naming only operation and approval request ID. A later Get returns the latest representation/token. Retain the existing successful-receipt ledger retention and lock-order rules.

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
| 5001 | 404 | Approval request not found |
| 5002 | 409 | Approval request is already decided |
| 5003 | 403 | Self-review is not permitted |
| 5010 | 428 | Required Approval request precondition is missing |
| 5011 | 412 | Approval state changed; refresh and retry |
| 5012 | 409 | Approval routing changed; reassign before deciding |
| 5013 | 503 | Approvals temporarily unavailable |
| 5014 | 429 | Approval rate limit exceeded |
| 5015 | 409 | Approval idempotency key conflicts with an earlier request |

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

### HTTP 404 / 5001

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "5001",
  "message": "Approval request not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 5002

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "5002",
  "message": "Approval request is already decided",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 5003

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "5003",
  "message": "Self-review is not permitted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 428 / 5010

```json
{
  "httpStatus": 428,
  "httpError": "Precondition Required",
  "appCode": "5010",
  "message": "Required Approval request precondition is missing",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 412 / 5011

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "5011",
  "message": "Approval state changed; refresh and retry",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 5012

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "5012",
  "message": "Approval routing changed; reassign before deciding",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 5013

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "5013",
  "message": "Approvals temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 429 / 5014

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "5014",
  "message": "Approval rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 5015

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "5015",
  "message": "Approval idempotency key conflicts with an earlier request",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Use module-specific distributed SQL counters: reads120/IP and60/user, mutations60/IP and20/user per60 seconds, separate per-route buckets; catalogue GETs using sensitive admin permission still use read quotas. Body32 KiB, querydeadline10 seconds default, configured ranges in the module config page. Limiter failure is owning503, not an allow. Optional fields are nullable only where the schema permits; phone uses shared normalizer.

## 13\. Audit, notification and PII

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

Each real mutation emits only its registered transition events into the durable Audit handoff. Reads do not emit business mutations. Approval decision creates its optional notification outbox effect; provider delivery is after commit and uses existing APPROVAL\_\* templates with requestId. The rejection notice (APPROVAL\_REJECTED) reaches the maker, the creating Manager or Executive, by IN\_APP and PUSH only, never by email: the relay requests channels IN\_APP and PUSH, and the notification type keeps its other channel mappings. The relay runs when JOBS\_ENABLED and APPROVAL\_NOTIFICATION\_RELAY\_ENABLED are true. Exact replay/no-op emits nothing new. No contact invitation.

## 14\. Frontend behaviour

Five-step form keeps local state until final submission; do not make five separate create calls. Display server-generated TEN code and read-only derived tier. A direct (Super Admin or Sales Head) creation is accepted at once and refreshes the list and summary; a Manager or Executive creation is PENDING\_REVIEW and refreshes the submitted/pending review state. The backlog is the accepted, unarchived prospects with no open target (stage NEW), calculated, never stored. Assignment selector is capability/scoped, never a role-name-only UI rule. Show stale412/routing409 as refresh-and-review, not blind retry. Active/Archived are archive filters, not approval or Identity status. Never show final success before transaction commit.

## 15\. Acceptance tests

Test SA/Head/Manager/Executive and multi-role paths; current grants/fresh MFA; owner options per D4 as amended (Super Admin any eligible Head, Manager or Executive; Head self or own downline; Manager and Executive self only) versus review routed to the one Sales Head in the maker's reporting chain (Super Admin may also decide); unauthorized PII/count leakage; all five-step bounds, required/immutable fields, duplicate registration, exactly15branches, catalogue inactive and tier-version changes. Real SQL create/review/reject/withdraw/reassign races, owner/reviewer deactivation, same-value no-op, stale X-Approval-Version, exact replay/body conflict and Audit rollback. Count/page single-rowset empty-page totals; literal search and deployed CI\_AS collation; stable null/numeric sorting; selected filters; KPIs invariant to filters. Notification outage/claim/retry tests where relevant.

## 16\. Release dependencies and references

No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

Canonical decisions: approved module decisions [[3.5.12.0. Approvals Contract Decisions]]. Model index: owning data models [[3.6.12. Approvals Data Model]]. Constants/config: module configuration index [[3.3.13. Approvals Constants and Configuration]]. Seed contracts: permission extension [[3.7.12. Prospect and Approval Permission Seed Extension]] and reference seeds [[3.7.11. Tenant and Sales Reference Data Seeder]].

## Response approval version and replay representation

The idempotency digest covers the canonical route/operation, approval request ID and request body; X-Approval-Version is not part of it. After current entry authorization/fresh MFA and required-header syntax validation, look up the matching successful receipt for the same actor, operation/resource and key BEFORE consumed-state, stale-version or routing refusal. The same digest returns the exact recorded response including its approvalVersion, even after a later decision/reassignment/change; no new mutation, event, notification or code results. A conflicting digest with the same key returns409/5015. Never attach today’s version to an older body. An operation-specific receipt incompatible with the documented response, including required approvalVersion, is never reshaped/reconstructed/returned: fail500/0000 with integrity telemetry naming only operation and approval request ID. A later Get returns the latest representation/token. Retain the existing successful-receipt ledger retention and lock-order rules.

## Authority and precondition precedence

For mutations: route rate limit (429/5014) → entry authorization and required fresh MFA (403/2008, 403/2009; Authorization outage 503/2020) → required-header syntax (missing X-Approval-Version or Idempotency-Key: 428/5010; malformed supplied value: 400/0001) → successful idempotency receipt lookup → current state, version and routing checks under the canonical transaction gates. Unauthorized/stale-MFA actors retain 403/2008 or 403/2009. Shared authentication, malformed-JSON middleware and stateless parsing retain their established behaviour. Resource existence is not disclosed before entry authority.

## Decision authority and resulting version

The token authorizes nothing. Approve/Reject still require the current assigned eligible reviewer or the actual PLATFORM Super Admin, APPROVAL.DECIDE, fresh MFA and every current subject, proposed-owner and routing check. Reassign’s returned version permits the next request without another Get only when that next caller independently qualifies. Compute the returned version from the final persisted state in the successful UOW; do not re-read a newer version after commit.

## Precondition error applicability

5010/428 Required Approval request precondition is missing: X-Approval-Version or Idempotency-Key absent. 0001/400 Validation failed includes malformed supplied header values. 5011/412 Approval state changed; refresh and retry: X-Approval-Version is not current on first execution. Public error messages and existing error JSON envelopes remain unchanged. If-Match alone is not a supplied Approval token.

## Approval transport CORS guidance

Add `X-Approval-Version` to the shared Access-Control-Allow-Headers request-header allow-list and test browser preflight for all three mutations. No exposed-header change is required because approvalVersion is in the body; ETag remains exposed for other modules. Header names are case-insensitive; duplicate detection must not rely only on a framework’s already-combined value.

## Transport acceptance tests — 20 October 2026

Canonical decode/re-encode validation; missing, quoted, weak, wildcard, list, repeated and malformed values; If-Match-only refusal; required approvalVersion on all four response DTOs; Reassign token reused for a subsequent independently authorized decision; exact no-op; receipt replay retains its version after a later change; conflicting body; incompatible operation-specific receipt fails500/0000 without internal fields; no Approval ETag; shared CORS preflight allows X-Approval-Version. Keep timeout/rollback, current-authority, lock-order and provider tests.

## Local alignment evidence —

The implementation session reports commit 1937ee3 implements the published transport, response-token, canonical-header, exact-replay, receipt-validation, authority and CORS requirements. Main local gate on freshly migrated/seeded brownbox\_tp\_gate6: 4,851 unit tests with coverage met;243 integration passes plus6 Audit Cosmos tests skipped in that invocation;342/342 e2e across48 suites on the full rerun. Separate REQUIRE\_COSMOS=true emulator run:7/7. Real Azure verification, GitHub CI and deployment remain pending. The status index retains the first-attempt test failures and their unresolved cause.

## My Page: TARGET\_REASSIGNMENT requests (2026-11-01)

This route also rejects a request of requestType TARGET\_REASSIGNMENT (an Executive's request to hand an open target to a colleague; docs/decisions/2026-10-31-my-page.md M9 and C14). Entry authority, X-Approval-Version, Idempotency-Key, the closed reasonCode and the non-blank reviewNote (1-500 characters) are as above; the assigned reviewer (a Manager can decide only requests routed to them) or any actual Super Admin may reject, never the maker (403/5003). Rejection leaves the target and its assignee unchanged, the response carries admissionState null, and the maker is notified through the existing APPROVAL\_REJECTED type (3.7.7.8). A request that stayed PENDING because its approval could not apply (409/4115, 422/4106) can be rejected here. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.
