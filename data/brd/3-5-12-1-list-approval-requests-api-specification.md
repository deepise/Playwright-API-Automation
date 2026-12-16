---
pageId: "117866757"
title: "3.5.12.1. List Approval Requests API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-31T21:02:53.486Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117866757/3.5.12.1.+List+Approval+Requests+API+Specification"
parentId: "117899460"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.12. Approvals API Index"]
modules: ["approvals"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.12.1. List Approval Requests API Specification

**Approved design —** 2026-10-18

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.12.1 List Approval Requests |
| Method / path | GET /api/v1/approvals |
| Exposure | PUBLIC HTTP; implementation reported locally, verification qualified in 3.5.0 |
| Owner | Approvals |
| Consumer | Sales Pipeline frontend / authorised catalogue administration |

## 2\. Authentication, permission and scope

APPROVAL.READ + maker/current entitled reviewer/Super Admin scope

Approval resource policy is maker ownership, current entitled assigned reviewer or actual Super Admin oversight as specified for this route. Pipeline-wide prospect visibility grants no approval detail or decision authority. Recompute current reporting ancestry and eligible reviewer; no client principal/approver assertion.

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
interface QueryDto {page?:number;limit?:number;context?:'REVIEW'|'SUBMITTED'|'OVERSIGHT';status?:'PENDING'|'APPROVED'|'REJECTED'|'CANCELLED';requestType?:'PROSPECT_CREATE'|'TARGET_REASSIGNMENT';submitterUserId?:string;leadRating?:'HOT'|'WARM'|'COLD';search?:string;sortDirection?:'ASC'|'DESC';}
// No request body is accepted. See path/query table and processing rules.
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/approvals?page=1&limit=20
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

Query allowlist: context=REVIEW (default), SUBMITTED or OVERSIGHT; status=PENDING (default), APPROVED, REJECTED or CANCELLED; requestType=PROSPECT\_CREATE (default) or TARGET\_REASSIGNMENT (My Page, an Executive's request to hand a target to a colleague; the list returns one request type at a time); page and limit; and, amended 2026-10-30, submitterUserId (uuid), leadRating (HOT, WARM or COLD), search (1-100 characters, literal case-insensitive match on bank name, city and state name) and sortDirection (ASC or DESC, on submittedAt). leadRating and search describe prospects and are refused with 400/0001 when requestType=TARGET\_REASSIGNMENT. OVERSIGHT requires actual Super Admin authority. No arbitrary requestedBy/approverId selector can widen scope. Reject repeated, unknown or unsupported values. A leadRating or search match over more than 5,000 pending prospects is 503/5013 (Approvals temporarily unavailable), never a truncated or empty page.

REVIEW includes currently entitled assigned requests. A former reviewer loses authority after hierarchy changes; a newly eligible candidate does not automatically become the assigned reviewer. Maker SUBMITTED and admin OVERSIGHT expose requiresReassignment. Pending KPI counts only actionable requests. Rows contain minimal bank/submitter/assignee/reviewer/date data, not contacts or notes.

One authorized SQL rowset supplies items and total; default order (amended 2026-10-30) is oldest first: submittedAt ASC, then the request ID; sortDirection=DESC reverses the submittedAt order. Top-level pagination meta. No generic arbitrary POST /approvals endpoint.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  items: Array<{
  approvalRequestId: string;
  requestType: 'PROSPECT_CREATE' | 'TARGET_REASSIGNMENT';
  prospectId: string;                    // for TARGET_REASSIGNMENT: the target's prospect id (the approval subject)
  tenantId: string | null;               // null for TARGET_REASSIGNMENT
  tenantCode: string;
  bankName: string;
  city: string | null;                   // added 2026-10-30; null for TARGET_REASSIGNMENT
  state: string | null;                  // added 2026-10-30; null for TARGET_REASSIGNMENT
  stateId: string | null;                // added 2026-10-30; null for TARGET_REASSIGNMENT
  branchCount: number | null;            // added 2026-10-30; null for TARGET_REASSIGNMENT
  leadRating: 'HOT'|'WARM'|'COLD' | null; // added 2026-10-30; null for TARGET_REASSIGNMENT
  status: 'PENDING'|'APPROVED'|'REJECTED'|'CANCELLED';
  subjectRevision: number;
  submittedBy: {
  userId: string;
  displayName: string;
};
  submitterPositionCode: string | null;  // added 2026-10-30
  proposedOwner: {
  userId: string;
  displayName: string;
} | null;                                // null for TARGET_REASSIGNMENT (see targetReassignment)
  approver: {
  userId: string;
  displayName: string;
};
  routingRevision: number;
  approvalVersion: string;               // added 2026-10-30: the ap1. token Get Approval Request returns; the version Bulk Approve takes
  requiresReassignment: boolean;
  submittedAt: string;
  targetReassignment: {                  // My Page: present for TARGET_REASSIGNMENT only, otherwise null
    targetId: string;
    currentAssignee: { userId: string; displayName: string };
    proposedAssignee: { userId: string; displayName: string };
    reason: string;                      // the requester's reason, 1-500 characters
  } | null;
}>;
};
interface ResponseDto {httpStatus:200;message:string;traceId:string;data:DataDto;meta:{page:number;limit:number;total:number;evaluatedAt:string};}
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
    "items": [
      {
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
        "approvalVersion": "ap1.\"example-version-token\"",
        "requiresReassignment": false,
        "submittedAt": "2026-10-18T12:30:00.000Z"
      }
    ]
  },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "evaluatedAt": "2026-10-18T12:30:00.000Z"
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
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2020 | 503 | Authorization operation temporarily unavailable |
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

Canonical decisions: approved module decisions [[3.5.12.0. Approvals Contract Decisions]]. Model index: owning data models [[3.6.12. Approvals Data Model]]. Constants/config: module configuration index [[3.3.13. Approvals Constants and Configuration]]. Seed contracts: permission extension [[3.7.12. Prospect and Approval Permission Seed Extension]] and reference seeds [[3.7.11. Tenant and Sales Reference Data Seeder]].

## REVIEW list lifecycle and current authority

REVIEW returns PENDING requests whose current eligible routing resolves to the caller; final requests may be returned when the caller was the final assigned reviewer and remains currently authorized under APPROVAL.READ and the reviewer business-scope policy. Historical reviewer identity alone does not grant permanent access. Actual Super Admin oversight is a separate authorized path. No PII or totals from unauthorized requests.

## Change note (2026-11-01, My Page)

Implemented on local branch feat/my-page (local validation only; GitHub CI and deployment unverified). Rows of requestType=TARGET\_REASSIGNMENT (docs/decisions/2026-10-31-my-page.md, M9 and C1) carry the target facts in targetReassignment (targetId, currentAssignee, proposedAssignee, reason) and null for tenantId, city, state, stateId, branchCount, leadRating and proposedOwner; prospectId holds the target's prospect id. Visibility follows the reviewer routing in 3.5.12: a Manager or Head sees the requests assigned to them in REVIEW, an Executive sees their own in SUBMITTED, a Super Admin sees all in OVERSIGHT. The Pending Review Summary (3.5.12.7) counts prospect requests only. The earlier "design, not built" amendment is folded into the sections above.
