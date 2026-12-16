---
pageId: "118128757"
title: "3.5.4.1. Get Prospect Creation Metadata API Specification"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-12-06T06:06:09.321Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118128757/3.5.4.1.+Get+Prospect+Creation+Metadata+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.1. Get Prospect Creation Metadata API Specification

**Approved design —** 2026-10-18

note358a84a457aapanel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds the section "In-process access" (State and Union Territory catalogue for User Management). No new route and not a separate API; the HTTP contract below is unchanged. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); the amendment is not built.

> **Info**
>
> **Amendment** 2026-12-06

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-42), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D18).** The response also gains targetPriorities: the priority options of the Assign Target and Reassign Target dropdowns (High, Medium, Low, highest first). The frontend fills those dropdowns from this list and hardcodes nothing. Implemented on branch fix/ib-41-50-51-59-defect-batch; local validation only, GitHub CI and deployment not run.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.1 Get Prospect Creation Metadata |
| Method / path | GET /api/v1/tenants/prospect-metadata |
| Exposure | PUBLIC HTTP; implementation reported locally, verification qualified in 3.5.0 |
| Owner | Tenant Management (lead-source facade invokes CRM owner) |
| Consumer | Sales Pipeline frontend / authorised catalogue administration |

## 2\. Authentication, permission and scope

TENANT.CREATE or TENANT.READ with eligible Sales/root actor

Reference-data scope is separate from the Sales prospect cohort. Creation metadata/active tier reads require the documented eligible Sales/root read path. Administrative catalogue reads and mutations are actual Super Admin-only under their distinct read/write permissions; filters never grant administration authority.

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
GET /api/v1/tenants/prospect-metadata
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable; body absent.

## 6\. Business rules and processing

No query/body. Return all active bounded bank types, CBS, lead sources, all active Indian states/UTs, fixed ratings, the fixed prospect stage vocabulary and the complete active tier scheme. Example arrays are abbreviated; production includes every active reference row. Include metadataVersion and evaluatedAt; no environment dump. Catalogue contents (amended 2026-10-30; the earlier values were removed, not deactivated): bank types UCB, CREDIT\_SOCIETY (Credit Society), NBFC; core banking solutions JJIT\_CBS, FINACLE, TRUST\_BANK, TCS\_BANCS, CUSTODIAN, E\_BANKER, SWIFTCORE, FINACUS (eight codes in the seed catalogue); lead sources INBOUND, TEAM, CAMPAIGN, EXTERNAL; tier scheme version 2 with six tiers, TIER\_1 to TIER\_6: 1-15, 16-50, 51-100, 101-250, 251-500 and 501+ branches. Lead ratings stay HOT, WARM, COLD. prospectStages is a fixed vocabulary in pipeline order and is not part of metadataVersion.

**Stage and status vocabulary (IB-51).** prospectStages lists eleven stages in pipeline order (New, Contacted, Demo Requested, Proposal Sent, Under Negotiation, Subscription Requested, Subscribed, Live, Lost, On Hold, Rejected); each item has code, label and prospectStatus. prospectStatuses is the fixed list of five statuses \[{code, label}\]: PROSPECT, ACTIVE, INACTIVE, ON\_HOLD, LOST. A status is derived from the stage, never stored: PROSPECT for New, Contacted, Demo Requested, Proposal Sent, Under Negotiation and Subscription Requested; ACTIVE for Subscribed and Live; ON\_HOLD for On Hold; LOST for Lost and Rejected. INACTIVE is not the status of any stage; it is the status of an archived bank (Deactivate Client), so no prospectStage maps to it. Subscribed is reached only by Confirm Payment (3.5.11.24) and Live only when the bank's HR Admin first signs in successfully.

**Target priorities (IB-42).** targetPriorities is the fixed list of the three target priorities \[{code, label}\], highest first: HIGH (High), MEDIUM (Medium), LOW (Low). They are the values Assign Target and Reassign Target (3.5.11.21) accept as priority. Like the stages, the list is not part of metadataVersion. It comes from a shared constant, so Tenant Management publishes it without calling Sales CRM.

Hard cap500 per catalogue. If exceeded, fail503/4016 and require a paged UI contract amendment; never silently truncate. Frontend derives preview tier from returned rules; Create revalidates server-side. No external geographic API or CBS credentials.

Read lead sources through the CRM-owned port in the same SQL read context. Typed Authorization unavailable remains503/2020.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  bankTypes: Array<{
  id: string;
  code: string;
  name: string;
}>;
  coreBankingSolutions: Array<{
  id: string;
  code: string;
  name: string;
}>;
  states: Array<{
  id: string;
  code: string;
  name: string;
  kind: string;
}>;
  leadSources: Array<{
  id: string;
  code: string;
  name: string;
}>;
  leadRatings: Array<string>;
  prospectStages: Array<{
  code: string;
  label: string;
  prospectStatus: 'PROSPECT'|'ACTIVE'|'INACTIVE'|'ON_HOLD'|'LOST'; // IB-51: the status this stage maps to
}>; // fixed vocabulary in pipeline order (eleven stages); not part of metadataVersion
  prospectStatuses: Array<{
  code: string;
  label: string;
}>; // IB-51: fixed list of the five statuses
  targetPriorities: Array<{
  code: 'HIGH'|'MEDIUM'|'LOW';
  label: string;
}>; // IB-42: priority options for Assign Target and Reassign Target, highest first; not part of metadataVersion
  tierScheme: {
  version: number;
  ranges: Array<{
  code: string;
  name: string;
  minBranches: number;
  maxBranches: number|null;
}>;
};
  metadataVersion: string;
  evaluatedAt: string;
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
    "bankTypes": [
      {
        "id": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
        "code": "UCB",
        "name": "UCB"
      }
    ],
    "coreBankingSolutions": [
      {
        "id": "7ed1b478-f3d8-466f-9216-3e10eaa31003",
        "code": "FINACLE",
        "name": "Infosys Finacle"
      }
    ],
    "states": [
      {
        "id": "7ed1b478-f3d8-466f-9216-3e10eaa31002",
        "code": "IN-MH",
        "name": "Maharashtra",
        "kind": "STATE"
      }
    ],
    "leadSources": [
      {
        "id": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
        "code": "INBOUND",
        "name": "Inbound"
      }
    ],
    "leadRatings": [
      "HOT",
      "WARM",
      "COLD"
    ],
    "prospectStages": [
      { "code": "NEW", "label": "New", "prospectStatus": "PROSPECT" },
      { "code": "CONTACTED", "label": "Contacted", "prospectStatus": "PROSPECT" },
      { "code": "DEMO_REQUESTED", "label": "Demo Requested", "prospectStatus": "PROSPECT" },
      { "code": "PROPOSAL_SENT", "label": "Proposal Sent", "prospectStatus": "PROSPECT" },
      { "code": "UNDER_NEGOTIATION", "label": "Under Negotiation", "prospectStatus": "PROSPECT" },
      { "code": "SUBSCRIPTION_REQUESTED", "label": "Subscription Requested", "prospectStatus": "PROSPECT" },
      { "code": "SUBSCRIBED", "label": "Subscribed", "prospectStatus": "ACTIVE" },
      { "code": "LIVE", "label": "Live", "prospectStatus": "ACTIVE" },
      { "code": "LOST", "label": "Lost", "prospectStatus": "LOST" },
      { "code": "ON_HOLD", "label": "On Hold", "prospectStatus": "ON_HOLD" },
      { "code": "REJECTED", "label": "Rejected", "prospectStatus": "LOST" }
    ],
    "prospectStatuses": [
      { "code": "PROSPECT", "label": "Prospect" },
      { "code": "ACTIVE", "label": "Active" },
      { "code": "INACTIVE", "label": "Inactive" },
      { "code": "ON_HOLD", "label": "On Hold" },
      { "code": "LOST", "label": "Lost" }
    ],
    "targetPriorities": [
      { "code": "HIGH", "label": "High" },
      { "code": "MEDIUM", "label": "Medium" },
      { "code": "LOW", "label": "Low" }
    ],
    "tierScheme": {
      "version": 2,
      "ranges": [
        { "code": "TIER_1", "name": "Tier 1", "minBranches": 1, "maxBranches": 15 },
        { "code": "TIER_2", "name": "Tier 2", "minBranches": 16, "maxBranches": 50 },
        { "code": "TIER_3", "name": "Tier 3", "minBranches": 51, "maxBranches": 100 },
        { "code": "TIER_4", "name": "Tier 4", "minBranches": 101, "maxBranches": 250 },
        { "code": "TIER_5", "name": "Tier 5", "minBranches": 251, "maxBranches": 500 },
        { "code": "TIER_6", "name": "Tier 6", "minBranches": 501, "maxBranches": null }
      ]
    },
    "metadataVersion": "metadata-v1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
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
| 2009 | 403 | Recent MFA assurance required |
| 0000 | 500 | Unexpected system failure |
| 0001 | 400 | Validation failed |
| 1020 | 401 | Authenticated session is invalid or expired |
| 1043 | 403 | Password change required |
| 1073 | 503 | Authentication validation temporarily unavailable |
| 2008 | 403 | Operation not permitted |
| 2020 | 503 | Authorization operation temporarily unavailable |
| 4016 | 503 | Tenant Management temporarily unavailable |
| 4017 | 429 | Tenant Management rate limit exceeded |

New module codes are approved design allocations, not a claim of repository registration. Verify collisions before implementation. A business permission denial remains403; temporary dependencies remain503. Resource existence is not disclosed before entry authority. Document every returned code as a Swagger appCode enum and one example per status/code.

## 11\. Error JSON examples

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

## 12\. Rate limits and payload bounds

Use module-specific distributed SQL counters: reads120/IP and60/user, mutations60/IP and20/user per60seconds, separate per-route buckets; catalogue GETs using sensitive admin permission still use read quotas. Body32KiB, querydeadline10seconds default, configured ranges in the module config page. Limiter failure is owning503, not an allow. Optional fields are nullable only where the schema permits; phone uses shared normalizer.

## 13\. Audit, notification and PII

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

Each real mutation emits only its registered transition events into the durable Audit handoff. Reads do not emit business mutations. Approval decision creates its optional notification outbox effect; provider delivery is after commit and uses existing APPROVAL\_\* templates with requestId. Exact replay/no-op emits nothing new. No contact invitation.

## 14\. Frontend behaviour

Five-step form keeps local state until final submission; do not make five separate create calls. Display server-generated TEN code and read-only derived tier. Approved/accepted creation refreshes backlog/KPIs; pending Executive creation refreshes submitted/pending review state. Assignment selector is capability/scoped, never a role-name-only UI rule. Show stale412/routing409 as refresh-and-review, not blind retry. Active/Archived are archive filters, not approval or Identity status. Never show final success before transaction commit.

## 15\. Acceptance tests

Test SA/Head/Manager/Executive and multi-role paths; current grants/fresh MFA; Head global initial-owner options versus branch-scoped review; unauthorized PII/count leakage; all five-step bounds, required/immutable fields, duplicate registration, exactly15branches, catalogue inactive and tier-version changes. Real SQL create/review/reject/withdraw/reassign races, owner/reviewer deactivation, same-value no-op, stale If-Match, exact replay/body conflict and Audit rollback. Count/page single-rowset empty-page totals; literal search and deployed CI\_AS collation; stable null/numeric sorting; selected filters; KPIs invariant to filters. Notification outage/claim/retry tests where relevant.

**IB-51 acceptance.** prospectStages has eleven entries in the order above, including SUBSCRIBED between SUBSCRIPTION\_REQUESTED and LIVE; every entry has a prospectStatus matching the mapping in section 6 (SUBSCRIBED and LIVE are ACTIVE; LOST and REJECTED are LOST); prospectStatuses has exactly the five codes PROSPECT, ACTIVE, INACTIVE, ON\_HOLD, LOST; no stage maps to INACTIVE.

**IB-42 acceptance.** targetPriorities has exactly three entries in this order: HIGH High, MEDIUM Medium, LOW Low; they are the values Reassign Target and Assign Target accept as priority.

## 16\. Release dependencies and references

No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

Canonical decisions: approved module decisions [[3.5.4.0. Tenant Prospect Metadata Contract Decisions]]. Model index: owning data models [[3.6.4. Tenant Management Data Model]]. Constants/config: module configuration index [[3.3.5. Tenant Management Constants and Configuration]]. Seed contracts: permission extension [[3.7.12. Prospect and Approval Permission Seed Extension]] and reference seeds [[3.7.11. Tenant and Sales Reference Data Seeder]].

## Metadata read assurance

Prefer an independently qualifying TENANT.READ path without step-up. 403/2009 is possible only when TENANT.CREATE is the sole qualifying grant and its fresh-MFA requirement is unsatisfied. Current eligible Sales/root actor rules still apply.

## Opaque metadata version

metadataVersion is metadata-v1.<digest>, where digest is the canonical unpadded base64url SHA-256 of deterministically ordered returned reference IDs and row versions, the active tier-scheme identity/version and the returned fixed-vocabulary version. Relevant label/status/sort edits must change the digest; evaluatedAt must not. It is a comparison token, not a secret or an ETag substitute.

## In-process access (Release 1 amendment) —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. Not built.

User Management reads the same State and Union Territory catalogue (`geographic_subdivisions`, 36 rows, codes `IN-XX`) that this API returns as `states`, through a Tenant Management in-process port:

- `listActive()` — every `ACTIVE` state, in catalogue order;

- `findByIds(stateIds)` — at most 100 ids per call.

Each returns `{ stateId, code, name, kind, status, sortOrder }`.

- The access is read-only and has no cross-module foreign key (`user_business_profiles.state_id` stores the UUID without a foreign key).

- It is an extension of this existing reference data, specified here as an implementation port. It adds no route and is not a separate or separately counted API.

- User Management uses it for the descriptive user `state` (Release 1): writes accept only an `ACTIVE` state; a stored state that later becomes `INACTIVE` is still shown with its `status`. `ALL_INDIA` is a User Management selector meaning no state; it is not a catalogue row. State grants no authority.

## My Page amendments (2026-10-31)

**Superseded by the IB-51 amendment of 2026-12-06 above (eleven stages including SUBSCRIBED).** PO ruling M1 of docs/decisions/2026-10-31-my-page.md and ADR-0063 replaced the earlier list with the ten stages below; IB-51 then re-added `SUBSCRIBED` between Subscription Requested and Live (the current list has eleven stages).

1. `NEW` New

2. `CONTACTED` Contacted

3. `DEMO_REQUESTED` Demo Requested

4. `PROPOSAL_SENT` Proposal Sent

5. `UNDER_NEGOTIATION` Under Negotiation

6. `SUBSCRIPTION_REQUESTED` Subscription Requested

7. `LIVE` Live

8. `LOST` Lost

9. `ON_HOLD` On Hold

10. `REJECTED` Rejected

- History (My Page, 2026-10-31): `SUBSCRIBED` was dropped then (existing rows became `SUBSCRIPTION_REQUESTED`) and `CLOSED_LOST` was renamed `LOST`. IB-51 (2026-12-06) re-adds `SUBSCRIBED` through the append-only migration `20261206120000_prospect_stage_subscribed`, which widens the stage list in `CK_sales_prospects_admission_shape`; no data migration (a prospect already `LIVE` stays `LIVE`).

- The initial stage of a newly accepted prospect remains `NEW`. Subscribed is reached only by Confirm Payment (3.5.11.24) and Live only by the bank HR Admin's first successful sign-in, never by a stage update.
