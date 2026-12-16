---
pageId: "136380417"
title: "3.5.11.13. Assign Target API Specification"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-12-06T04:26:43.135Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/136380417/3.5.11.13.+Assign+Target+API+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.13. Assign Target API Specification

**Approved design — October 30, 2026 (PO decisions of the Sales Pipeline phase 1, docs/decisions/2026-10-29-sales-pipeline-phase-1.md); amended for the My Page release (docs/decisions/2026-10-31-my-page.md M2, M7, C22; PO rulings of 2026-10-31 and 2026-11-01). Implemented on local branches feat/sales-pipeline (merged as PR #144) and feat/my-page; local validation only, not deployed.** Added to the Sales CRM API index as 3.5.11.13. Table sales\_targets is new. Publication is not code, migration, seed, CI or deployment evidence.

> **Info**
>
> **Amendment 2026-12-01 (Jira IB-40), PO-approved 2026-12-01 (docs/decisions/2026-12-01-closed-prospect-restart.md).** A prospect whose stage is Lost or Rejected returns to the backlog with its closed target kept as history, and a new target restarts it at New. Only a Super Admin or a Sales Head may do that: a Sales Manager naming such a prospect is refused with 403 / 4133 (the whole batch, nothing is written; an Executive stays 403 / 2008). The refusal is audited as a Sales CRM refusal with reason CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED. It is checked once the prospects are read (after 4101, 4103 and 4111) and before the Executive-creator check (4123). Closed targets keep counting in the previous owner's numbers and a closed target is never reopened or reassigned (4115). Implementation status: see 3.5.0 API Implementation Status Index (built locally; not pushed or deployed).

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-41), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D1 to D3).** The Executive-creator rule (C22, 409 / 4123) binds a Sales Manager only. A Sales Head and a Super Admin may give an Executive-created prospect a target to any eligible Sales Manager or Executive in their scope, not only to its creating Executive. Implementation status: see 3.5.0 API Implementation Status Index.

## 1\. API name and purpose

PUBLIC HTTP; authenticated, BUILT (local branches; amended on feat/my-page)

| Property | Contract |
| --- | --- |
| Specification | 3.5.11.13 Assign Target |
| Method / path | POST /api/v1/sales/targets |
| Exposure | PUBLIC HTTP; authenticated, BUILT locally (feat/sales-pipeline, amended on feat/my-page); CI and deployment unverified |
| Owner | Sales CRM |
| Consumer | Sales Pipeline frontend |

Assigns one target, with one name, period and priority, to each of one to a hundred backlog prospects for one assignee, all or nothing. A prospect and its open target always have one owner (C22): the assignee becomes the owner of every prospect in the same transaction. A prospect with an open target leaves the backlog.

## 2\. Authentication, permission and scope

Bearer access token, current unrestricted Identity session. SALES\_CRM.TARGET.ASSIGN at PLATFORM scope with fresh MFA (403/2009 otherwise) and a Super Admin, Sales Head or Sales Manager path (an Executive is 403/2008). The permission is seeded to Sales Head and Sales Manager (and Super Admin).

Assignee (M7): a Super Admin may name any eligible Sales Head, Manager or Executive; a Sales Head a Manager or Executive in their current downline; a Sales Manager only an Executive in their own downline; never the caller (422/4106 otherwise). Only a Super Admin assigns a target to a Head. The caller needs no ownership of the prospects: a Manager may select any backlog prospect. A prospect created by a Sales Executive who still owns it can be given a target by a Sales Manager only to that Executive (C22, 409/4123, section 6); a Sales Head and a Super Admin are not bound by that rule (IB-41).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never log the token |
| x-correlation-id | Existing shared correlation validation or generation |
| Content-Type | application/json; malformed JSON 400/0001 |
| Idempotency-Key | Required, 1-100 ASCII \[A-Za-z0-9.\_:-\]; missing 428/4104; malformed 400/0001 |
| Response | Cache-Control: no-store; Retry-After on 429 |

No If-Match: the batch changes no prospect version the caller read; each prospect is checked under its own gate.

## 4\. Path, query and request DTO

No path or query parameter. Unknown body fields, more than 100 or duplicate prospect ids and an empty list are 400/0001.

```typescript
type RequestDto = {
  name: string; // 1-150, trimmed
  periodType: 'MONTHLY' | 'QUARTERLY' | 'BI_ANNUAL' | 'ANNUAL';
  periodLabel: string; // a periodLabel of Get Target Periods for that type
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  assigneeUserId: string; // UUID
  prospectIds: string[]; // 1-100 distinct UUIDs
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/sales/targets
Authorization: Bearer <access-token>
Idempotency-Key: target-batch-001
Content-Type: application/json
```

```json
{
  "name": "Q3 urban banks push",
  "periodType": "QUARTERLY",
  "periodLabel": "Q3 2026",
  "priority": "HIGH",
  "assigneeUserId": "7ed1b478-f3d8-466f-9216-3e10eaa30001",
  "prospectIds": ["7ed1b478-f3d8-466f-9216-3e10eaa32001", "7ed1b478-f3d8-466f-9216-3e10eaa32011"]
}
```

## 6\. Business rules and processing

The period must be one Get Target Periods lists for that type today in India time; an unknown label or a period that has ended is 400/0001. The due date of every target is the period end. Every prospect must exist (404/4101), be ACCEPTED and not archived (409/4103) and hold no open target (409/4111). The first refusal rolls back every target and ownership change.

**Executive-created prospects (C22).** A prospect created by a Sales Executive who still owns it (sales\_prospects.created\_by equals owner\_user\_id and the creator's business position is Sales Executive) can be given a target by a **Sales Manager** only to that same Executive. The creator must still pass the normal assignee rule for the caller (in scope and eligible), otherwise 422/4106. The rule is checked under the locks, after the prospects are read and before anything is written: if any prospect of the batch is bound to a creator other than the chosen assignee, the whole batch is refused with 409/4123 (no partial write, no split). A **Sales Head and a Super Admin are exempt (IB-41, 2026-12-06)**: they may name any eligible Manager or Executive in their scope, and the normal assignee rule (422/4106) still applies. Once ownership has moved (a deactivation transfer, Reassign Target, Assign Prospect Owner) the prospect is no longer bound and the normal rules apply again; a prospect created by a Head, Manager or Super Admin is never bound.

**Stage reset (M2).** A prospect returning from a Lost or Rejected target (stage LOST or REJECTED, accepted, unarchived, no open target) keeps that stage in the backlog; assigning a new target to it resets the prospect stage to NEW (the PO kept this restart at NEW). Only a Super Admin or Sales Head may restart a Lost or Rejected prospect (403 / 4133 for a Sales Manager).

In one unit of work: one sales\_targets row per prospect (status OPEN, a shared batch id, the assignee, the caller as assigner), the assignee becomes the prospect owner through the Assign Prospect Owner write (a MANUAL\_ASSIGNMENT ownership-history row and PROSPECT\_OWNER\_ASSIGNED; nothing when the assignee already owns it), and TARGET\_ASSIGNED for each prospect. At most one OPEN target per prospect is also enforced by a filtered unique index. A target's dates and priority are never edited after creation; moving, closing, reopening and completing it are the My Page APIs 3.5.11.18 to 3.5.11.24 (Reassign Target moves the target and its prospect together).

While a target is open the prospect cannot be archived (409/4103) and its lead rating (HOT, WARM, COLD) cannot be changed (409/4112). The prospect is no longer in the backlog (List Sales Pipeline Prospects with backlog=true).

Entry order: route quota 429/4108, then SALES\_CRM.TARGET.ASSIGN and the path (403/2008), then fresh MFA (403/2009), all before the body and the Idempotency-Key are read.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  batchId: string;
  assigneeUserId: string;
  periodType: string;
  periodLabel: string;
  dueDate: string; // YYYY-MM-DD, the period end
  priority: string;
  items: { prospectId: string; targetId: string; tenantCode: string }[];
};
interface ResponseDto { httpStatus: 201; message: string; traceId: string; data: DataDto }
```

## 8\. Success JSON

```json
{
  "httpStatus": 201,
  "message": "Created",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "batchId": "7ed1b478-f3d8-466f-9216-3e10eaa36001",
    "assigneeUserId": "7ed1b478-f3d8-466f-9216-3e10eaa30001",
    "periodType": "QUARTERLY",
    "periodLabel": "Q3 2026",
    "dueDate": "2026-12-31",
    "priority": "HIGH",
    "items": [
      { "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa32001", "targetId": "7ed1b478-f3d8-466f-9216-3e10eaa35001", "tenantCode": "TEN-1001" }
    ]
  }
}
```

## 9\. Concurrency, transaction and replay

Use the platform READ COMMITTED SQL unit of work, no NOLOCK and no provider I/O while locks are held. Locks are taken in the published canonical order (security gates of the affected users, the reporting hierarchy, then the Sales CRM prospect and owner gates and the Approvals request gate). Conditional version writes and unique constraints prevent double writes; the durable Audit handoff shares the unit of work and external delivery happens after commit.

Prospect gates are taken in sorted id order, then the owner gates of the assignee and of every previous owner. Idempotency-Key is scoped by actor and operation in the shared SQL replay ledger for 24 hours: the authority is rechecked, the same body returns the original result with no new write or event, another body is 409/4109.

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
| 4106 | 422 | Proposed Sales owner is not eligible |
| 4107 | 503 | Sales CRM temporarily unavailable |
| 4108 | 429 | Sales CRM rate limit exceeded |
| 4109 | 409 | Sales CRM idempotency key conflicts with an earlier request |
| 4111 | 409 | Prospect already has an open target |
| 4123 | 409 | A prospect created by a Sales Executive who still owns it can only be assigned to that Executive |
| 4133 | 403 | Only a Super Admin or Sales Head can restart a closed prospect. |

The error table lists the codes this route can return, with their exact messages. Business permission denial stays 403, temporary dependencies stay 503, and resource existence is not disclosed before entry authority. Every code is documented in Swagger as an appCode enum with one example per status.

## 11\. Error JSON examples

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4111",
  "message": "Prospect already has an open target",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "4123",
  "message": "A prospect created by a Sales Executive who still owns it can only be assigned to that Executive",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 4133

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "4133",
  "message": "Only a Super Admin or Sales Head can restart a closed prospect.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Rate limits and payload bounds

Distributed SQL counters per route: reads 120/IP and 60/user, mutations 60/IP and 20/user per 60 seconds, separate per-route buckets. Body at most 32 KiB. A limiter failure is the owning module's 503, never an allow.

## 13\. Audit, notification and PII

TARGET\_ASSIGNED (category SALES\_CRM, resource SALES\_PROSPECT) is published per prospect with prospectId, tenantId, targetId, assigneeUserId, periodType and priority only; never the target name. PROSPECT\_OWNER\_ASSIGNED is published for each owner change. No notification is sent in this release.

**Refused-write audit (2026-11-01, G4, C25).** A refused write is audited with result DENIED (FAILED for the 4107 outage) as PROSPECT\_COMMAND\_REFUSED (resource type SALES\_PROSPECT), written after the refusing transaction rolled back, in its own short outbox insert (@AuditRefusal, SalesCrmRefusalAuditInterceptor); it never changes the business answer. Metadata is ids, counts and the operation only; a bulk Assign Target names the first prospect and the count (prospectCount), never a name, target name or personal field. failure.reasonCode is one of a closed list of 16 codes covering 4101, 4105-4107, 4110, 4113-4124, 4133 and the path refusal: PATH\_NOT\_ALLOWED, NOT\_FOUND\_OR\_OUT\_OF\_SCOPE, STALE\_VERSION, TARGET\_NOT\_CHANGEABLE, STAGE\_TRANSITION\_NOT\_ALLOWED, REASSIGNMENT\_PENDING, ASSIGNEE\_NOT\_ELIGIBLE, NO\_ELIGIBLE\_REVIEWER, PAYMENT\_DETAILS\_NOT\_SENDABLE, PAYMENT\_NOT\_SENT, PAYMENT\_ALREADY\_CONFIRMED, ORGANISATION\_DETAILS\_NOT\_CONFIGURED, CREATOR\_MUST\_RECEIVE\_TARGET (4123), CLOSED\_PROSPECT\_RESTART\_NOT\_PERMITTED (4133; added 2026-12-01 (Jira IB-40), PO-approved), OWNER\_CHANGE\_BLOCKED\_BY\_TARGET, DEPENDENCY\_UNAVAILABLE. Permission and fresh-MFA refusals stay audited by Authorization (ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED) and are not repeated; 400/0001, 428 and 429 are not audited.

## 14\. Frontend behaviour

Offer the backlog (List Sales Pipeline Prospects with backlog=true) for selection, the periods from Get Target Periods and, as assignees, the options of List Eligible Target Assignees (3.5.11.14) called with the selected prospectIds (for a Sales Manager an Executive-created prospect offers only its creator; a Sales Head or Super Admin sees every eligible assignee in their scope). Show 4111, 4103 or 4123 as a reason the batch was refused and refresh the backlog; nothing was assigned. Re-use the Idempotency-Key only for an identical retry.

## 15\. Acceptance tests

A Head assigns a batch to a Manager in their downline: targets and owners written, history rows, one TARGET\_ASSIGNED per prospect, the prospects leave the backlog and show their target; a Manager assigns to their own Executive and is refused for themself, a Head and another branch; a Head cannot name another Head; a Super Admin names any Head, Manager or Executive; an Executive 403/2008 and stale MFA 403/2009 before the body; pending, archived, unknown and already-targeted prospects refuse the whole batch with no writes; an ended or unknown period, more than 100, duplicates and unknown fields 400/0001; replay and body conflict; Archive and a rating change are refused while a target is open; a different assignee for an Executive-created prospect is 409/4123 with nothing written; a mixed batch with one bound prospect and another assignee is refused as a whole; the creating Executive is accepted; a prospect whose ownership has moved follows the normal rules; a Lost or Rejected prospect restarts at NEW.

## 16\. Release dependencies and references

Uses Get Target Periods 3.5.11.12, Assign Prospect Owner 3.5.11.10 (ownership write), Edit Prospect 3.5.11.11 (rating lock), Archive Prospect 3.5.11.8 and List Eligible Target Assignees 3.5.11.14. The My Page APIs 3.5.11.15 to 3.5.11.26 handle the target after assignment. Decision records docs/decisions/2026-10-29-sales-pipeline-phase-1.md and 2026-10-31-my-page.md (M2, M7, C22). Local validation, GitHub CI and deployment are distinct.

## Change note

2026-11-01: the "My Page amendments (2026-10-31)" and "Amendment 2026-11-01" sections are folded into sections 2, 6, 10, 11, 14 and 15: the assignee rule (Heads may be named by a Super Admin), the stage reset to NEW, and the Executive-created prospect rule (409/4123, C22).

2026-11-01 (My Page gap review, docs/decisions/2026-10-31-my-page.md G4, C25): refused writes are audited as PROSPECT\_COMMAND\_REFUSED (section 13).

## Active Clients amendment (built locally, slice 1)

**Built locally on feat/active-clients (slice 1, commit a8a463b); not pushed, not deployed, GitHub CI not run.** PO-approved design (docs/decisions/2026-11-01-active-clients.md A6b). Defect found in the design review: a LIVE bank was still PROSPECT, so Assign Target accepted it and could give a second target to a bank with a COMPLETED target while it kept stage LIVE. Fix as built: Assign Target refuses an ACTIVE or INACTIVE bank (a client) with the existing 409/4103 "Prospect operation is not permitted in the current state" (covered by sales-target-assignment.service.spec.ts). No new error code. Once a bank is ACTIVE it also leaves the backlog view (organisation\_status = PROSPECT predicate).
