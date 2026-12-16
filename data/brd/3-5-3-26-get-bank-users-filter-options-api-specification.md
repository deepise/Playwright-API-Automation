---
pageId: "153845784"
title: "3.5.3.26. Get Bank Users Filter Options API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-05T18:53:39.693Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153845784/3.5.3.26.+Get+Bank+Users+Filter+Options+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.26. Get Bank Users Filter Options API Specification

**Approved design - 2026-11-23 (PO). Built and validated locally on 2026-12-05 (unit tests, and end to end on SQL Server through the real login); not pushed, not deployed.** Amended 2026-12-05 by PO rulings E6 and R1 (repository decision record docs/decisions/2026-12-05-bank-user-reads.md). Publication is not code, migration, seed, CI or deployment evidence. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.3.26 Get Bank Users Filter Options |
| Method / path | GET /api/v1/tenants/{tenantId}/users/filter-options |
| Exposure | PUBLIC HTTP |
| Owner | Tenant Management (route, bank gate, read quota, regions and branches from tn\_<n>); the six bank roles are the fixed bank role set with the seeded display names |
| Consumer | Bank HR Admin web application, Users screen filter dropdowns (and the Add User and bulk-invite scope pickers) |
| Status | BUILT (local validation only; see the 3.5.3 User Management API Index [[3.5.3. User Management API Index]] and the 3.5.0 API Implementation Status Index) |

One call returns every option of the Users screen filters: the six bank roles with display names, the bank's regions, its branches with the region each belongs to, and the status options. It is an unpaginated read because a bank has at most 2,000 regions and branches in total (the import cap of BA8).

## 2\. Authentication, permission and scope

| Check | Rule |
| --- | --- |
| Session | Bearer access token, valid unrestricted Identity session; Authorization authoritative (503/2020) |
| Permission | BANK\_USER.READ (PO ruling E6, 2026-12-05; replaces USER.READ), seeded for BANK\_HR\_HEAD (HR Admin), BANK\_TECH\_ADMIN (Tech Admin), BANK\_BOARD\_DIRECTOR (Banking Leadership), BANK\_REGIONAL\_MANAGER (Regional Manager) and BANK\_BRANCH\_MANAGER (Branch Manager), not for BANK\_AUDITOR (Audit Viewer); a Super Admin holds it through the permission catalogue. Accepted at the TENANT scope of {tenantId} or at a REGION or BRANCH scope inside that bank (ruling R1); otherwise 403/2008 |
| tenantId rule (BA1) | Caller's own bank only (403/2008 otherwise, no disclosure); Super Admin any bank, unknown 404/4001 |
| Tenant gate (BA2) | Bank ACTIVE (403/4002); tenant schema READY (503/4200) |
| Fresh MFA | Not required |

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Optional UUID; returned as traceId |
| Idempotency-Key, If-Match | Not used |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} strict UUID. No query parameters and no body: any one is 400/0001.

```typescript
type PathDto = { tenantId: string };
type QueryDto = Record<string, never>;
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/users/filter-options
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

## 6\. Business rules and processing

1. Guards, read quota (BA7), authorize BANK\_USER.READ for {tenantId}, resolve the tenant (BA1, BA2).

2. roles: always the six BANK\_\* roles in the fixed order below, with their seeded display names; independent of which roles the bank's users currently hold. Display names are the platform-wide seeded names after the role display-name change (HR Admin, Banking Leadership, Audit Viewer, and so on); codes never change. Each role carries scopeType (the scope BA12 gives it) so the form knows whether a region or branch picker is needed.

3. regions and branches: every row of tn\_<n> with its status, ACTIVE rows first and then by code; each branch carries its region. INACTIVE rows are included so a filter can still match deleted users who kept a scope there; clients hide them from pickers that create new assignments. A failure to read the tenant schema is 503/4205 (PO ruling, 2026-11-24); a partial list is never returned.

4. statuses: the three BA13 status groups with their subStatuses (the exact stored values, PO ruling D4), as fixed lists: ACTIVE (ACTIVE, LOCKED, SUSPENDED), PENDING (PENDING, EXPIRED, DELIVERY\_FAILED), DELETED (DEACTIVATED, INACTIVE).

5. Writes nothing; no business audit event; no application locks.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  roles: Array<{ roleCode: BankRoleCode; displayName: string; scopeType: 'TENANT' | 'REGION' | 'BRANCH' }>;
  regions: Array<{ regionId: string; regionCode: string; regionName: string; status: 'ACTIVE' | 'INACTIVE' }>;
  branches: Array<{ branchId: string; branchCode: string; branchName: string; regionId: string; regionCode: string; status: 'ACTIVE' | 'INACTIVE' }>;
  statuses: Array<{ value: 'ACTIVE' | 'PENDING' | 'DELETED'; label: string; subStatuses: Array<'ACTIVE' | 'LOCKED' | 'SUSPENDED' | 'PENDING' | 'EXPIRED' | 'DELIVERY_FAILED' | 'DEACTIVATED' | 'INACTIVE'> }>;
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; meta: { evaluatedAt: string } }
// Fixed role order: BANK_HR_HEAD, BANK_TECH_ADMIN, BANK_BOARD_DIRECTOR, BANK_REGIONAL_MANAGER, BANK_BRANCH_MANAGER, BANK_AUDITOR.
// statuses are the BA13 groups: ACTIVE -> ACTIVE, LOCKED, SUSPENDED; PENDING -> PENDING, EXPIRED, DELIVERY_FAILED; DELETED -> DEACTIVATED, INACTIVE.
// No user data, no counts of users, no addresses.
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "roles": [
      { "roleCode": "BANK_HR_HEAD", "displayName": "HR Admin", "scopeType": "TENANT" },
      { "roleCode": "BANK_TECH_ADMIN", "displayName": "Tech Admin", "scopeType": "TENANT" },
      { "roleCode": "BANK_BOARD_DIRECTOR", "displayName": "Banking Leadership", "scopeType": "TENANT" },
      { "roleCode": "BANK_REGIONAL_MANAGER", "displayName": "Regional Manager", "scopeType": "REGION" },
      { "roleCode": "BANK_BRANCH_MANAGER", "displayName": "Branch Manager", "scopeType": "BRANCH" },
      { "roleCode": "BANK_AUDITOR", "displayName": "Audit Viewer", "scopeType": "TENANT" }
    ],
    "regions": [
      { "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201001", "regionCode": "REG-01", "regionName": "Pune Region", "status": "ACTIVE" },
      { "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201002", "regionCode": "REG-02", "regionName": "Mumbai Region", "status": "ACTIVE" }
    ],
    "branches": [
      { "branchId": "3f6a1b92-8d47-4e05-b2c9-7a1e5d304001", "branchCode": "BR-001", "branchName": "Shivajinagar", "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201001", "regionCode": "REG-01", "status": "ACTIVE" },
      { "branchId": "3f6a1b92-8d47-4e05-b2c9-7a1e5d304002", "branchCode": "BR-002", "branchName": "Kothrud", "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201001", "regionCode": "REG-01", "status": "ACTIVE" },
      { "branchId": "3f6a1b92-8d47-4e05-b2c9-7a1e5d304101", "branchCode": "BR-101", "branchName": "Andheri", "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201002", "regionCode": "REG-02", "status": "ACTIVE" }
    ],
    "statuses": [
      { "value": "ACTIVE", "label": "Active", "subStatuses": ["ACTIVE", "LOCKED", "SUSPENDED"] },
      { "value": "PENDING", "label": "Pending", "subStatuses": ["PENDING", "EXPIRED", "DELIVERY_FAILED"] },
      { "value": "DELETED", "label": "Deleted", "subStatuses": ["DEACTIVATED", "INACTIVE"] }
    ]
  },
  "meta": { "evaluatedAt": "2026-11-23T09:30:00.000Z" }
}
```

(Abbreviated to three of the bank's branches; production returns every branch.)

## 9\. Concurrency, transaction and replay

Read-only, READ COMMITTED, no application locks, no NOLOCK. Options are advisory: a mutation revalidates the ids it receives under the tenants:org-structure lock, so an option that was deactivated after this read is refused by the write (3.5.1.32, 3.5.2.30). No ETag, idempotency or replay.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: any query parameter or body, bad tenantId |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 1043 | 403 | Password change required | Reused |
| 1073 | 503 | Authentication validation temporarily unavailable | Reused |
| 2008 | 403 | Operation not permitted | Reused |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused |
| 3010 | 503 | User directory temporarily unavailable | Reused from 3.5.3.1: role catalogue or the Users module's own hierarchy lookup unreadable (a tenant-schema read failure is 4205) |
| 3011 | 429 | User directory rate limit exceeded | Reused from 3.5.3.1, with Retry-After |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused |
| 4200 | 503 | Bank workspace is not ready | Decision BA2 |
| 4205 | 503 | Bank administration temporarily unavailable | PO ruling 2026-11-24: reading the tenant schema (regions and branches in tn\_<n>) failed; nothing partial is returned |

No new appCode on this page. The Users module's own hierarchy outage and the read quota use 3010/3011; a tenant-schema read failure is the existing 4205. Business denial is 403, dependency outage 503, existence not disclosed before authority.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["property kind should not exist"]}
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

BA7 reads: 120 per IP and 60 per user per 60 seconds, own bucket; 429/3011 with Retry-After; limiter failure 503/3010. No body, no query. At most 2,000 regions and branches in total, so the response is bounded; query deadline 10 seconds.

## 13\. Audit, notification and PII

No audit event, no notification. The response contains organisation structure and role names only: no user data and no addresses. It is shown only to callers with BANK\_USER.READ for the bank.

## 14\. Frontend behaviour

Load once when the Users screen opens and cache for the session of the screen; reload after a region or branch change. Role dropdown shows displayName and sends roleCode; region and branch dropdowns send regionId and branchId to 3.5.3.24; branch pickers group by region. The status filter offers the three status groups (a locked or suspended user is found under Active, a deactivated or inactive user under Deleted); sub-statuses are shown as labels on rows, not as separate filters. In Add User and bulk-invite pickers hide INACTIVE regions and branches.

## 15\. Acceptance tests

Always six roles in the fixed order with seeded display names; the statuses list is exactly ACTIVE (ACTIVE, LOCKED, SUSPENDED), PENDING (PENDING, EXPIRED, DELIVERY\_FAILED) and DELETED (DEACTIVATED, INACTIVE); regions and branches complete with region link, ACTIVE first; INACTIVE rows present with status; another bank's rows never appear; HR Head of another bank 403/2008; Super Admin any bank and 4001; tenant not ACTIVE or schema not READY; any query parameter rejected; response size at the 2,000-row bound; no user data; Users hierarchy outage 503/3010 and tenant-schema read failure 503/4205; read quota.

## 16\. Release dependencies and references

Tenant hierarchy adapter, ADR-0070 infrastructure, role display-name change, and the BANK\_USER.READ seed for the five bank roles above (done). References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.5.3.24 List Bank Users [[3.5.3.24. List Bank Users API Specification]], 3.5.3 User Management API Index [[3.5.3. User Management API Index]].

## Open items

- OI-1: INACTIVE regions and branches are returned (with status) so filters still work for deleted users; confirm, or return ACTIVE only.

- OI-2: the role list is always all six; confirm it should not be limited to roles the caller may assign (that list is GET /authorization/me/assignable-roles).
