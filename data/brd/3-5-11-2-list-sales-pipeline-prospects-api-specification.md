---
pageId: "118096041"
title: "3.5.11.2. List Sales Pipeline Prospects API Specification"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-12-06T04:31:58.922Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118096041/3.5.11.2.+List+Sales+Pipeline+Prospects+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.2. List Sales Pipeline Prospects API Specification

**Approved design —** 2026-10-18

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D9, D10, D16).** Each list item gains the additive field prospectStatus (PROSPECT, ACTIVE, ON\_HOLD, LOST or INACTIVE), derived from salesStage and never stored; it is null before the prospect is accepted and INACTIVE when the bank was archived through Deactivate Client. salesStage lists the 11 stages (SUBSCRIBED between SUBSCRIPTION\_REQUESTED and LIVE; the Lost stage is LOST). Implemented locally on fix/ib-41-50-51-59-defect-batch; local validation only, no GitHub CI run, not deployed.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.2 List Sales Pipeline Prospects |
| Method / path | GET /api/v1/sales/prospects |
| Exposure | PUBLIC HTTP; implementation reported locally, verification qualified in 3.5.0 |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend / authorised catalogue administration |

## 2\. Authentication, permission and scope

TENANT.READ + a Sales path (Super Admin, Sales Head, Manager, Executive)

The authenticated principal and current effective grants are resolved server-side. Visibility (amended 2026-10-30): every Sales path (Super Admin, Sales Head, Manager, Executive) lists every ACTIVE prospect (ACCEPTED, not archived); the Manager downline and Executive own-assignment cohort no longer narrow reads. Pending (PENDING\_REVIEW) submissions are listed to their maker, to a Super Admin (all) and to a Sales Head holding SALES\_CRM.PROSPECT.VIEW\_PENDING (all pending). A maker also lists their own REJECTED and WITHDRAWN submissions so they can open and resubmit them; a Super Admin lists all pending, rejected and withdrawn submissions. Archived prospects (archiveStatus=ARCHIVED) are listed only to a Super Admin or Sales Head; for a Manager or Executive the archived list is empty. Rows carry admissionState so the client can tell them apart. Filters intersect this visibility before counting/paging. A successful Head read/creation-time assignment does not grant unrelated cross-Head transfer rights. No tenant financial data, geographic authority or permission is inferred from a role label, stateId, createdBy or client selector.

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
interface QueryDto {page?:number;limit?:number;search?:string;stateId?:string;bankTypeId?:string;tierCode?:string;branchBand?:'UP_TO_10'|'FROM_11_TO_20'|'FROM_21';leadRating?:'HOT'|'WARM'|'COLD';archiveStatus?:'ACTIVE'|'PENDING'|'ARCHIVED'|'ALL';backlog?:'true'|'false';sortBy?:'bankName'|'tenantCode'|'branchCount'|'createdAt';sortDirection?:'ASC'|'DESC';}
// No request body is accepted. See path/query table and processing rules.
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/sales/prospects?page=1&limit=20
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

Query allowlist page(default20),limit(max100),search1–100 (literal, case-insensitive match on bank name, tenant code, city and state name),stateIdUUID,bankTypeIdUUID,tierCode1–30,branchBand UP\_TO\_10 (1-10 branches)/FROM\_11\_TO\_20 (11-20)/FROM\_21 (21 or more),leadRatingHOT/WARM/COLD,archiveStatus ACTIVE/PENDING/ARCHIVED/ALL,backlog true/false (literals only; any other value 400/0001),sortBybankName/tenantCode/branchCount/createdAt,sortDirectionASC/DESC. archiveStatus (amended 2026-10-30): omitted returns the accepted prospects plus the pending submissions the caller may see (never dropped ones); ACTIVE returns accepted, unarchived prospects only; PENDING returns only the visible pending submissions; ARCHIVED returns dropped prospects (Super Admin and Sales Head; empty for anyone else); ALL returns the omitted view plus dropped rows, the dropped rows last (for anyone but a Super Admin or Sales Head, ALL is the omitted view). backlog=true lists only the backlog: ACCEPTED, unarchived prospects with no open target (what Assign Target can take). A backlog is calculated, never stored. Omit filters for All India/All types/All tiers/All ratings. No ALL pseudo-ID for identifier filters. Reject unknown/repeated/blank values. tierCode values are TIER\_1..TIER\_6 (scheme version 2: 1-15, 16-50, 51-100, 101-250, 251-500, 501+ branches).

Rows follow the visibility rule in section 2 (active ACCEPTED prospects for every Sales path, plus the maker, Super Admin and VIEW\_PENDING Sales Head rows for pending, rejected and withdrawn submissions), within the selected archive dimension. The list is not the pending approvals queue. DefaultcreatedAtDESC+prospectId stable tie. tenantCode uses numeric suffix order; literal name/code search CI\_AS after deployed collation verification. Unknown well-formed filterIDs yield empty authorized page, not broader results. Frozen tierCode filter operates on each submission's pinned rule.

One authorized SQL rowset supplies items and total before pagination; empty page preserves total through anchor. Return top-level meta {page,limit,total,evaluatedAt}. No contacts/notes in rows. Null target/follow-up means known unset; provider failures fail the whole read, never fake absence.

## 7\. Response DTO and field semantics

```typescript
type PersonRef = {userId:string;displayName:string;employeeCode:string|null;positionCode:string|null};
type DataDto = {
  items: Array<{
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
  createdBy: PersonRef | null;
  archivedBy: PersonRef | null; // null while not archived
  archiveReason: string | null;
  currentOwner: {userId:string;displayName:string;employeeCode:string|null;positionCode:string|null}|null;
  salesStage: 'NEW'|'CONTACTED'|'DEMO_REQUESTED'|'PROPOSAL_SENT'|'UNDER_NEGOTIATION'|'SUBSCRIPTION_REQUESTED'|'SUBSCRIBED'|'LIVE'|'LOST'|'ON_HOLD'|'REJECTED' | null;
  prospectStatus: 'PROSPECT'|'ACTIVE'|'ON_HOLD'|'LOST'|'INACTIVE' | null; // IB-51: derived from salesStage; null before accepted; INACTIVE for an archived bank
  target: {targetId:string;name:string;periodType:'MONTHLY'|'QUARTERLY'|'BI_ANNUAL'|'ANNUAL';periodLabel:string;dueDate:string;priority:'HIGH'|'MEDIUM'|'LOW';assigneeUserId:string} | null;
  nextFollowUpAt: null;
  createdAt: string;
}>;
};
interface ResponseDto {httpStatus:200;message:string;traceId:string;data:DataDto;meta:{page:number;limit:number;total:number;evaluatedAt:string};}
// UUID strings, ISO8601 UTC instants, integer counts. dueDate is YYYY-MM-DD. Null is explicit documented absence.
// createdBy, archivedBy and archiveReason added 2026-10-30; archivedAt unchanged.
// target is the prospect's open target, else null. The initial salesStage is NEW; stage labels are published by 3.5.4.1 prospectStages.
// prospectStatus (IB-51): NEW to SUBSCRIPTION_REQUESTED are PROSPECT; SUBSCRIBED and LIVE are ACTIVE; ON_HOLD is ON_HOLD; LOST and REJECTED are LOST; a bank archived through Deactivate Client is INACTIVE whatever its stage.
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
          "schemeVersion": 2,
          "code": "TIER_1",
          "name": "Tier 1"
        },
        "leadRating": "HOT",
        "admissionState": "ACCEPTED",
        "archivedAt": null,
        "createdBy": {
          "userId": "7ed1b478-f3d8-466f-9216-3e10eaa33001",
          "displayName": "Example Sales Head",
          "employeeCode": "EMP-2001",
          "positionCode": "SALES_HEAD"
        },
        "archivedBy": null,
        "archiveReason": null,
        "currentOwner": null,
        "salesStage": "NEW",
        "prospectStatus": "PROSPECT",
        "target": null,
        "nextFollowUpAt": null,
        "createdAt": "2026-10-18T12:30:00.000Z"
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

Five-step form keeps local state until final submission; do not make five separate create calls. Display server-generated TEN code and read-only derived tier. A direct (Super Admin or Sales Head) creation is accepted at once and refreshes the list and summary; a Manager or Executive creation is PENDING\_REVIEW and refreshes the submitted/pending review state. The backlog is the accepted, unarchived prospects with no open target (stage NEW), calculated, never stored. Read prospectStatus for the status column instead of deriving it from the stage; the stage list has Subscribed between Subscription Requested and Live. Assignment selector is capability/scoped, never a role-name-only UI rule. Show stale412/routing409 as refresh-and-review, not blind retry. Active/Archived are archive filters, not approval or Identity status. Never show final success before transaction commit.

## 15\. Acceptance tests

Test SA/Head/Manager/Executive and multi-role paths; current grants/fresh MFA; every Sales path lists every active prospect, while pending, rejected, withdrawn and archived rows follow the section 2 visibility; owner options per D4 as amended (Super Admin any eligible Head, Manager or Executive; Head self or own downline; Manager and Executive self only) versus review routed to the one Sales Head in the maker's reporting chain (Super Admin may also decide); unauthorized PII/count leakage; all five-step bounds, required/immutable fields, duplicate registration, exactly15branches, catalogue inactive and tier-version changes. Real SQL create/review/reject/withdraw/reassign races, owner/reviewer deactivation, same-value no-op, stale If-Match, exact replay/body conflict and Audit rollback. Count/page single-rowset empty-page totals; literal search and deployed CI\_AS collation; stable null/numeric sorting; selected filters; KPIs invariant to filters. Notification outage/claim/retry tests where relevant.

## 16\. Release dependencies and references

No follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. nextFollowUpAt:null means authoritatively unset, not provider failure; target is the prospect's open target or null (amended 2026-10-30; it was always null). Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

Canonical decisions: approved module decisions [[3.5.11.0. Prospect Pipeline Contract Decisions]]. Model index: owning data models [[3.6.11. Sales CRM Data Model]]. Constants/config: module configuration index [[3.3.12. Sales CRM Constants and Configuration]]. Seed contracts: permission extension [[3.7.12. Prospect and Approval Permission Seed Extension]] and reference seeds [[3.7.11. Tenant and Sales Reference Data Seeder]].

## Active Clients amendment (built locally, slice 1)

**Built locally on feat/active-clients (slice 1, commit a8a463b); not pushed, not deployed, GitHub CI not run.** PO-approved design (docs/decisions/2026-11-01-active-clients.md A1, A6). Once Confirm Payment makes the bank ACTIVE (3.5.11.24), the existing predicate organisation\_status = PROSPECT of this list drops the bank: a live client no longer appears in this list, with no change to the query. Clients are listed by List Active Clients (3.5.11.27, built locally in slice 4). The regression test named in the design (an ACTIVE or INACTIVE bank is absent from the list, the summary KPIs and the pending count) was not independently verified by this publication.
