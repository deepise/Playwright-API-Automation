---
pageId: "118030447"
title: "3.5.12.2. Get Approval Request API Specification"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-11-02T03:31:14.619Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118030447/3.5.12.2.+Get+Approval+Request+API+Specification"
parentId: "117899460"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.12. Approvals API Index"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.12.2. Get Approval Request API Specification

> **Info**
>
> **Approved transport amendment —** 2026-10-20

**Approved design —** 2026-10-18

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.12.2 Get Approval Request |
| Method / path | GET /api/v1/approvals/{approvalRequestId} |
| Exposure | PUBLIC HTTP; implementation reported locally, verification qualified in 3.5.0 |
| Owner | Approvals |
| Consumer | Sales Pipeline frontend / authorised catalogue administration |

## 2\. Authentication, permission and scope

APPROVAL.READ + current maker/reviewer/root authority

Approval resource policy is maker ownership, current entitled assigned reviewer or actual Super Admin oversight as specified for this route. Pipeline-wide prospect visibility grants no approval detail or decision authority. Recompute current reporting ancestry and eligible reviewer; no client principal/approver assertion.

Bearer access token, current valid unrestricted Identity session. No cookie mutation and no additional bearer Origin guard. Current Authorization is authoritative; unavailable503/2020 never becomes empty success or generic module error. Identity authentication dependency503/1073 is retained. Resource scope is enforced on reads as well as mutations; no caller-supplied actor/role/approver proof.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log token |
| x-correlation-id | Existing shared correlation validation/generation |
| Content-Type | No request body |
| Idempotency-Key | Not used |
| Response | Cache-Control: no-store; no ETag on Approval routes; X-Correlation-Id as usual; Retry-After on429. |

## 4\. Path, query and request DTO

Path identifier parameters are strict UUID selectors. Only catalogue parameters use the allowlisted slug bank-types, core-banking-solutions or lead-sources. Page defaults20, max100, page<=10000. Reject repeated/unknown/blank parameters and unknown body fields with400/0001. GET body is rejected.

```typescript
// Query parameters are forbidden unless explicitly listed below.
// No request body is accepted. See path/query table and processing rules.
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/approvals/7ed1b478-f3d8-466f-9216-3e10eaa32001
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

UUID path, no query or body. Missing/unauthorized request is 404/5001 after entry authority. Return typed CRM subject, reviewed revision, pinned tier, contacts, notes and permitted routing/decision history. Never expose arbitrary payload JSON.

data.approvalVersion is the current ap1 approval concurrency token (D13); send it as X-Approval-Version to approve, reject or reassign. It identifies decision state, not all response bytes; live labels may change independently. A historical reviewer is not automatically a current authorized reader. Missing required persisted subject is an integrity 500/0000; transient typed dependency errors propagate.

History arrays are bounded at100 and carry historyTotal/historyTruncated flags. Approval modal shows proposed assignment, not effective ownership; target is null until genuinely assigned.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  approvalVersion: string; // required; canonical ap1 token per D13
  approvalRequestId: string;
  requestType: string;
  prospectId: string;
  tenantId: string;
  tenantCode: string;
  bankName: string;
  city: string | null;                    // added 2026-10-30 (same as the List row)
  state: string | null;                   // added 2026-10-30
  stateId: string | null;                 // added 2026-10-30
  branchCount: number | null;             // added 2026-10-30
  leadRating: 'HOT'|'WARM'|'COLD' | null; // added 2026-10-30
  status: 'PENDING'|'APPROVED'|'REJECTED'|'CANCELLED';
  subjectRevision: number;
  submittedBy: {
  userId: string;
  displayName: string;
};
  submitterPositionCode: string | null;   // added 2026-10-30
  proposedOwner: {userId:string;displayName:string}|null;
  approver: {
  userId: string;
  displayName: string;
};
  routingRevision: number;
  requiresReassignment: boolean;
  submittedAt: string;
  subject: {
  notes: Array<{noteId:string;text:string;createdBy:string;createdAt:string}>;
  prospectId: string;
  tenantId: string;
  tenantCode: string;
  bankName: string;
  bankType: {
  id: string;
  code: string;
  name: string;
};
  location: {
  stateId: string;
  state: string;
  city: string;
  district: string;
};
  branchCount: number;
  tier: {
  schemeVersion: number;
  code: string;
  name: string;
};
  leadRating: 'HOT'|'WARM'|'COLD';
  admissionState: 'PENDING_REVIEW'|'ACCEPTED'|'REJECTED'|'WITHDRAWN';
  archivedAt: string | null;
  currentOwner: {userId:string;displayName:string;employeeCode:string|null;positionCode:string|null}|null;
  salesStage: 'BACKLOG' | null;
  target: null;
  nextFollowUpAt: null;
  createdAt: string;
  primaryContact: {
  name: string;
  designation: string | null;
  email: string;
  countryCode: string;
  mobileNumber: string;
};
  address: {
  streetAddress: string;
  stateId: string;
  city: string;
  district: string;
  pinCode: string;
};
  organisation: {
  branchCount: number;
  employeeCount: number | null;
  coreBankingSolutionId: string;
  existingMisSolution: string | null;
};
};
  decisions: Array<{decisionId:string;decision:'APPROVED'|'REJECTED'|'CANCELLED';actorUserId:string;reasonCode:string|null;reviewNote:string|null;subjectRevision:number;routingRevision:number;decidedAt:string}>;
  routingHistory: Array<{routingRevision:number;fromApproverUserId:string|null;toApproverUserId:string;reason:string;createdAt:string}>;
  historyTotal: number;
  historyTruncated: boolean;
};
interface ResponseDto {httpStatus:200;message:string;traceId:string;data:DataDto;}
// UUID strings, ISO8601 UTC instants, integer counts. Null is explicit documented absence.
// Known status/rating fields use the closed enums in the linked constants page.
// Examples do not turn abbreviated metadata catalogues into truncated production lists.
```

### Detail of a TARGET\_REASSIGNMENT request (My Page)

```typescript
// requestType = 'TARGET_REASSIGNMENT': same top-level fields as above, with these differences.
// prospectId = the target's prospect id (the approval subject, My Page C1).
// tenantId, city, state, stateId, branchCount, leadRating and proposedOwner are null; subject is null.
targetReassignment: {
  targetId: string;
  currentAssignee: { userId: string; displayName: string };
  proposedAssignee: { userId: string; displayName: string };
  reason: string;   // the requester's reason, 1-500 characters
};
// decisions, routingHistory, historyTotal and historyTruncated keep their meaning.
// For a PROSPECT_CREATE request targetReassignment is null.
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "approvalRequestId": "7ed1b478-f3d8-466f-9216-3e10eaa34001",
    "requestType": "PROSPECT_CREATE",
    "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa32002",
    "tenantCode": "TEN-1001",
    "bankName": "Example Urban Bank",
    "city": "Pune",
    "state": "Maharashtra",
    "stateId": "7ed1b478-f3d8-466f-9216-3e10eaa31002",
    "branchCount": 7,
    "leadRating": "HOT",
    "status": "PENDING",
    "subjectRevision": 1,
    "submittedBy": {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa33001",
      "displayName": "Example Executive"
    },
    "submitterPositionCode": "SALES_EXECUTIVE",
    "proposedOwner": {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa33001",
      "displayName": "Example Executive"
    },
    "approver": {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa33002",
      "displayName": "Example Head"
    },
    "routingRevision": 1,
    "requiresReassignment": false,
    "submittedAt": "2026-10-18T12:30:00.000Z",
    "subject": {
      "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
      "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa32002",
      "tenantCode": "TEN-1001",
      "bankName": "Example Urban Bank",
      "bankType": {
        "id": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
        "code": "UBC",
        "name": "Urban Co-Operative Banks (UBC)"
      },
      "location": {
        "stateId": "7ed1b478-f3d8-466f-9216-3e10eaa31002",
        "state": "Maharashtra",
        "city": "Pune",
        "district": "Pune"
      },
      "branchCount": 7,
      "tier": {
        "schemeVersion": 1,
        "code": "TIER_3",
        "name": "Tier 3"
      },
      "leadRating": "HOT",
      "admissionState": "PENDING_REVIEW",
      "archivedAt": null,
      "currentOwner": null,
      "salesStage": null,
      "target": null,
      "nextFollowUpAt": null,
      "createdAt": "2026-10-18T12:30:00.000Z",
      "primaryContact": {
        "name": "Example Contact",
        "designation": "Manager",
        "email": "contact@example.org",
        "countryCode": "+91",
        "mobileNumber": "9876543210"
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
      "notes": []
    },
    "decisions": [],
    "routingHistory": [],
    "historyTotal": 0,
    "historyTruncated": false,
    "approvalVersion": "ap1.HSQ-ccDpIk9ghwEsKMRWclu_FPKGQKkiK4Kbepr-MAs"
  }
}
```

## 9\. Concurrency, transaction and replay

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

`ap1` is the approval application concurrency token, returned as `data.approvalVersion`. It is not an HTTP entity tag. Value: the literal prefix `ap1.` followed by 43 canonical unpadded base64url characters encoding a 32-byte SHA-256 digest, unquoted. A valid illustrative example is `ap1.HSQ-ccDpIk9ghwEsKMRWclu_FPKGQKkiK4Kbepr-MAs`; it is an example digest, not the computed version of an example database record. Validation must decode the suffix to exactly 32 bytes and re-encode identically; the pattern `^ap1\.[A-Za-z0-9_-]{43}$` alone is insufficient.

Inputs are unchanged: the request’s persisted state and row version, routing revision, reviewed subject revision and frozen subject digest, and the prospect’s persisted business-subject row version (including its proposed owner). Live reference/person display labels and the composite `tp1.` token are not inputs. Label-only edits never change ap1 or force re-review. Other modules’ tp1, mc1, ts1, um1 and ETag/If-Match contracts are unchanged.

Approve, Reject and Reassign require exactly one unquoted `X-Approval-Version` request header. Quoted, weak-prefixed, wildcard, list-valued, repeated, wrong-prefix and non-canonical values are malformed. If-Match is not read on these Approval routes: an If-Match-only request receives 428/5010, with no transition alias. Get returns the current token; Approve/Reject return the token of the state committed by that operation; Reassign returns the resulting token or the current token for an exact no-op. Exact replay retains the recorded token. Approval routes set no ETag response header; Cache-Control: no-store remains. List (3.5.12.1) now returns the same token per row as `approvalVersion` (amended 2026-10-30), the version Bulk Approve (3.5.12.6) takes.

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
| 5001 | 404 | Approval request not found |
| 5013 | 503 | Approvals temporarily unavailable |
| 5014 | 429 | Approval rate limit exceeded |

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

## 12\. Rate limits and payload bounds

Use module-specific distributed SQL counters: reads120/IP and60/user, mutations60/IP and20/user per60 seconds, separate per-route buckets; catalogue GETs using sensitive admin permission still use read quotas. Body32 KiB, querydeadline10 seconds default, configured ranges in the module config page. Limiter failure is owning503, not an allow. Optional fields are nullable only where the schema permits; phone uses shared normalizer.

## 13\. Audit, notification and PII

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

Each real mutation emits only its registered transition events into the durable Audit handoff. Reads do not emit business mutations. Approval decision creates its optional notification outbox effect; provider delivery is after commit and uses existing APPROVAL\_\* templates with requestId. Exact replay/no-op emits nothing new. No contact invitation.

## 14\. Frontend behaviour

Five-step form keeps local state until final submission; do not make five separate create calls. Display server-generated TEN code and read-only derived tier. Approved/accepted creation refreshes backlog/KPIs; pending Executive creation refreshes submitted/pending review state. Assignment selector is capability/scoped, never a role-name-only UI rule. Show stale412/routing409 as refresh-and-review, not blind retry. Active/Archived are archive filters, not approval or Identity status. Never show final success before transaction commit.

## 15\. Acceptance tests

Test SA/Head/Manager/Executive and multi-role paths; current grants/fresh MFA; Head global initial-owner options versus branch-scoped review; unauthorized PII/count leakage; all five-step bounds, required/immutable fields, duplicate registration, exactly15branches, catalogue inactive and tier-version changes. Real SQL create/review/reject/withdraw/reassign races, owner/reviewer deactivation, same-value no-op, stale If-Match, exact replay/body conflict and Audit rollback. Count/page single-rowset empty-page totals; literal search and deployed CI\_AS collation; stable null/numeric sorting; selected filters; KPIs invariant to filters. Notification outage/claim/retry tests where relevant.

## 16\. Release dependencies and references

No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

Canonical decisions: approved module decisions [[3.5.12.0. Approvals Contract Decisions]]. Model index: owning data models [[3.6.12. Approvals Data Model]]. Constants/config: module configuration index [[3.3.13. Approvals Constants and Configuration]]. Seed contracts: permission extension [[3.7.12. Prospect and Approval Permission Seed Extension]] and reference seeds [[3.7.11. Tenant and Sales Reference Data Seeder]].

## Scoped notes projection

subject.notes contains the permitted submitted note projection {noteId,text,createdBy,createdAt}; bounded by the documented history limit/flags. The pending example uses PENDING\_REVIEW with no effective owner or sales stage. Read-side permissions apply to note text; never copy it to notification or generic Audit payload.

## History and owner nullability

historyTotal counts decision rows plus routing-history rows before truncation; it excludes subject.notes. historyTruncated is true if decisions, routingHistory or subject.notes exceeds its own cap of 100. currentOwner may be null; a displayed currentOwner.positionCode is string|null. proposedOwner is the documented user projection or null; null is explicit absence, not a lookup failure.

## Approval transport CORS guidance

Add `X-Approval-Version` to the shared Access-Control-Allow-Headers request-header allow-list and test browser preflight for all three mutations. No exposed-header change is required because approvalVersion is in the body; ETag remains exposed for other modules. Header names are case-insensitive; duplicate detection must not rely only on a framework’s already-combined value.

## Transport acceptance tests — 20 October 2026

Canonical decode/re-encode validation; missing, quoted, weak, wildcard, list, repeated and malformed values; If-Match-only refusal; required approvalVersion on all four response DTOs; Reassign token reused for a subsequent independently authorized decision; exact no-op; receipt replay retains its version after a later change; conflicting body; incompatible operation-specific receipt fails500/0000 without internal fields; no Approval ETag; shared CORS preflight allows X-Approval-Version. Keep timeout/rollback, current-authority, lock-order and provider tests.

## Local alignment evidence —

The implementation session reports commit 1937ee3 implements the published transport, response-token, canonical-header, exact-replay, receipt-validation, authority and CORS requirements. Main local gate on freshly migrated/seeded brownbox\_tp\_gate6: 4,851 unit tests with coverage met;243 integration passes plus6 Audit Cosmos tests skipped in that invocation;342/342 e2e across48 suites on the full rerun. Separate REQUIRE\_COSMOS=true emulator run:7/7. Real Azure verification, GitHub CI and deployment remain pending. The status index retains the first-attempt test failures and their unresolved cause.

## Change note (2026-11-01, My Page)

Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified. The detail of a TARGET\_REASSIGNMENT request is specified in section 7 (docs/decisions/2026-10-31-my-page.md, M9, C1 and C14): subject is null and targetReassignment carries the target, the current and proposed assignee and the requester's reason; the maker, the assigned reviewer (a Manager can read only requests routed to them) and an actual Super Admin may read it, anyone else gets 404/5001. Approving applies the reassignment through the Sales CRM-owned TARGET\_REASSIGNMENT port in the deciding transaction; rejecting leaves the target unchanged. The earlier "design, not built" amendment is folded into section 7.
