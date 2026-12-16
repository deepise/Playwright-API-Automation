---
pageId: "153813011"
title: "3.5.3.25. Get Bank Users Summary API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-05T18:53:45.059Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153813011/3.5.3.25.+Get+Bank+Users+Summary+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.25. Get Bank Users Summary API Specification

**Approved design - 2026-11-23 (PO). Built and validated locally on 2026-12-05 (unit tests, and end to end on SQL Server through the real login); not pushed, not deployed.** Amended 2026-12-05 by PO rulings E6, R1 and R2 (repository decision record docs/decisions/2026-12-05-bank-user-reads.md). Publication is not code, migration, seed, CI or deployment evidence. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.3.25 Get Bank Users Summary |
| Method / path | GET /api/v1/tenants/{tenantId}/users/summary |
| Exposure | PUBLIC HTTP |
| Owner | Tenant Management (route, bank gate, read quota; regions and branches counted from tn\_<n>); the user counts are composed in memory from the read-only in-process ports of Authorization, Identity and Notifications |
| Consumer | Bank HR Admin web application, Users screen KPI cards |
| Status | BUILT (local validation only; see the 3.5.3 User Management API Index [[3.5.3. User Management API Index]] and the 3.5.0 API Implementation Status Index) |

The KPI cards of the Users screen: total, active, pending (with its expired and delivery-failed breakdown) and deleted users, plus the number of regions and branches and their ratio. It counts the whole cohort of the bank (the same cohort as 3.5.3.24) and never depends on the list filters: it accepts no query parameters.

## 2\. Authentication, permission and scope

| Check | Rule |
| --- | --- |
| Session | Bearer access token, valid unrestricted Identity session; Authorization authoritative (503/2020 when unavailable) |
| Permission | BANK\_USER.READ (PO ruling E6, 2026-12-05; replaces USER.READ), seeded for BANK\_HR\_HEAD (HR Admin), BANK\_TECH\_ADMIN (Tech Admin), BANK\_BOARD\_DIRECTOR (Banking Leadership), BANK\_REGIONAL\_MANAGER (Regional Manager) and BANK\_BRANCH\_MANAGER (Branch Manager), not for BANK\_AUDITOR (Audit Viewer); a Super Admin holds it through the permission catalogue. Accepted at the TENANT scope of {tenantId} or at a REGION or BRANCH scope inside that bank (ruling R1): every holder sees the whole bank's figures. Otherwise 403/2008. |
| tenantId rule (BA1) | Must equal the caller's own bank (otherwise 403/2008, existence not disclosed); Super Admin names any bank, unknown is 404/4001 |
| Tenant gate (BA2) | Bank ACTIVE (403/4002); tenant schema READY (503/4200) because regions and branches are counted from tn\_<n> |
| Fresh MFA | Not required |

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Optional UUID; returned as traceId |
| Idempotency-Key, If-Match | Not used |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} strict UUID. Any query parameter, repeated or unknown, and any GET body is 400/0001; this guarantees the figures are invariant to the list filters.

```typescript
type PathDto = { tenantId: string };
type QueryDto = Record<string, never>; // no query parameters
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/users/summary
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

## 6\. Business rules and processing

1. Guards, read quota (BA7: 120 per IP and 60 per user per 60 seconds), authorize BANK\_USER.READ for {tenantId}, then resolve the tenant (BA1, BA2).

2. Count the cohort of 3.5.3.24 (users with an ACTIVE or PENDING bank role assignment in this bank, or the retained assignments of a DEACTIVATED or INACTIVE user) by status group and stored value (subStatus) per BA13 (PO ruling D4), in one consistent aggregation.

3. Count regions and branches of tn\_<n> with status ACTIVE. Inactive rows are not counted. A failure to read the tenant schema is 503/4205 (PO ruling, 2026-11-24); no partial figures are returned.

4. Invariants returned to the client: total = active + pending.total + deleted; pending.total = pending.awaiting + pending.expired + pending.deliveryFailed. A violation is a server fault (500/0000), never a returned figure.

5. Writes nothing; no business audit event.

Definitions (BA13, PO ruling D4), each user counted in exactly one group by the stored value: **active** = group ACTIVE, that is stored status ACTIVE, LOCKED or SUSPENDED (locked and suspended users stay in active); **pending** = group PENDING, invited and not yet accepted, split into awaiting (stored value PENDING: live invitation, queued or delivered), expired (EXPIRED: invitation EXPIRED or past expiresAt, not accepted) and deliveryFailed (DELIVERY\_FAILED: the invitation has not expired and its email failed for good, derived from Notifications' recorded status of the latest invitation email, ruling R2; EXPIRED wins when both apply); **deleted** = group DELETED, that is stored status DEACTIVATED or INACTIVE; **total** = active + pending.total + deleted, the whole cohort.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  total: number;
  active: number;
  pending: { total: number; awaiting: number; expired: number; deliveryFailed: number };
  deleted: number;
  regionCount: number;      // ACTIVE regions of this bank
  branchCount: number;      // ACTIVE branches of this bank
  regionBranchRatio: {
    regions: number;        // equals regionCount
    branches: number;       // equals branchCount
    branchesPerRegion: number | null; // branches / regions rounded to one decimal; null when regions is 0
  };
};
interface ResponseDto {
  httpStatus: 200; message: string; traceId: string; data: DataDto;
  meta: { evaluatedAt: string };
}
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "total": 12,
    "active": 8,
    "pending": { "total": 3, "awaiting": 1, "expired": 1, "deliveryFailed": 1 },
    "deleted": 1,
    "regionCount": 2,
    "branchCount": 5,
    "regionBranchRatio": { "regions": 2, "branches": 5, "branchesPerRegion": 2.5 }
  },
  "meta": { "evaluatedAt": "2026-11-23T09:30:00.000Z" }
}
```

## 9\. Concurrency, transaction and replay

Read-only, READ COMMITTED, no application locks, no NOLOCK. Identity, Authorization and the tenant schema are counted at slightly different instants, so the user counts and the region and branch counts may not describe one instant; evaluatedAt is the read time and a separate list request may differ. No ETag, idempotency or replay. No business writes, session renewal or events.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused (including a broken count invariant) |
| 0001 | 400 | Validation failed | Reused: any query parameter or body, bad tenantId |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 1043 | 403 | Password change required | Reused |
| 1073 | 503 | Authentication validation temporarily unavailable | Reused |
| 2008 | 403 | Operation not permitted | Reused: no BANK\_USER.READ, tenantId not the caller's bank |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused |
| 3010 | 503 | User directory temporarily unavailable | Reused from 3.5.3.1: a source or the Users module's own hierarchy lookup could not be read, or the quota could not be counted (a tenant-schema read failure is 4205) |
| 3011 | 429 | User directory rate limit exceeded | Reused from 3.5.3.1, with Retry-After |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused |
| 4200 | 503 | Bank workspace is not ready | Decision BA2 |
| 4205 | 503 | Bank administration temporarily unavailable | PO ruling 2026-11-24: reading the tenant schema (regions and branches in tn\_<n>) failed; no partial figures are returned |

No new appCode on this page. The Users module's own hierarchy outage and the read quota use 3010/3011; a tenant-schema read failure is the existing 4205. Business denial is 403, dependency outage 503, existence not disclosed before authority.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["property status should not exist"]}
```

### HTTP 401 / 1020

```json
{"httpStatus":401,"httpError":"Unauthorized","appCode":"1020","message":"Authenticated session is invalid or expired","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 403 / 1043

```json
{"httpStatus":403,"httpError":"Forbidden","appCode":"1043","message":"Password change required","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 1073

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"1073","message":"Authentication validation temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 403 / 2008

```json
{"httpStatus":403,"httpError":"Forbidden","appCode":"2008","message":"Operation not permitted","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 2020

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"2020","message":"Authorization operation temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 3010

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"3010","message":"User directory temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 429 / 3011

```json
{"httpStatus":429,"httpError":"Too Many Requests","appCode":"3011","message":"User directory rate limit exceeded","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 404 / 4001

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"4001","message":"Tenant 5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001 could not be found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 403 / 4002

```json
{"httpStatus":403,"httpError":"Forbidden","appCode":"4002","message":"Access to this organisation is currently disabled.","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 4200

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"4200","message":"Bank workspace is not ready","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 4205

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"4205","message":"Bank administration temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

## 12\. Rate limits and payload bounds

BA7 reads: 120 per IP and 60 per user per 60 seconds, its own bucket; 429/3011 with Retry-After; a limiter failure is 503/3010, never an allow. No body, no query. Query deadline 10 seconds.

## 13\. Audit, notification and PII

No audit event, no notification. The response holds counts only: no names, emails, phones or ids of users. Counts are shown to callers with BANK\_USER.READ for the bank, so they are not an enumeration path across banks.

## 14\. Frontend behaviour

Show the cards Total, Active, Pending (with Expired and Delivery failed as secondary figures), Deleted, and Regions : Branches (for example 2 : 5, branchesPerRegion 2.5). Do not recompute the figures from the list and do not apply list filters to them. Refresh after any invite, resend, delete, restore or access change. Cards and list are separate reads and may differ momentarily; 4002 and 4200 show a workspace-unavailable state.

## 15\. Acceptance tests

Counts for each stored status (ACTIVE, LOCKED, SUSPENDED, PENDING, EXPIRED, DELIVERY\_FAILED, DEACTIVATED, INACTIVE) landing in the right group: LOCKED and SUSPENDED counted in active, DEACTIVATED and INACTIVE counted in deleted, expired and delivery failed counted in pending; deleted users counted and restorable users not double counted; identical figures with and without list filters (and any query parameter rejected); invariants total and pending; regionCount and branchCount ignore INACTIVE rows; ratio null with zero regions; other banks and internal users excluded; HR Head of another bank 403/2008; Super Admin any bank and 4001; tenant not ACTIVE or schema not READY; Users hierarchy outage 503/3010 and tenant-schema read failure 503/4205; no PII in the response or logs; read quota.

## 16\. Release dependencies and references

Same dependencies as 3.5.3.24 List Bank Users [[3.5.3.24. List Bank Users API Specification]]: tenant hierarchy adapter, ADR-0070 infrastructure, Identity invitation facts, Notifications' status read port, and the BANK\_USER.READ seed for the five bank roles above (done). References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.5.3 User Management API Index [[3.5.3. User Management API Index]].

## Open items

- OI-1: regionCount and branchCount count ACTIVE rows only; confirm that the cards should not include INACTIVE ones.

- OI-2: settled by the PO (D4, BA13). LOCKED and SUSPENDED are counted as active; DEACTIVATED and INACTIVE are counted as deleted.

- OI-3: the ratio is given as regions, branches and branchesPerRegion; confirm the card wording.
