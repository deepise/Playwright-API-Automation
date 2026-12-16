---
pageId: "153518082"
title: "3.5.3.24. List Bank Users API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-05T18:52:56.351Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153518082/3.5.3.24.+List+Bank+Users+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.24. List Bank Users API Specification

**Approved design - 2026-11-23 (PO). Built and validated locally on 2026-12-05 (unit tests, and end to end on SQL Server through the real login); not pushed, not deployed.** Amended 2026-12-05 by PO rulings E6, R1 and R2 (repository decision record docs/decisions/2026-12-05-bank-user-reads.md). Publication is not code, migration, seed, CI or deployment evidence. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.3.24 List Bank Users |
| Method / path | GET /api/v1/tenants/{tenantId}/users |
| Exposure | PUBLIC HTTP (new tenant-scoped route; the Sales directory GET /users, 3.5.3.1, is unchanged) |
| Owner | Tenant Management (route, bank gate, read quota and the bank's regions and branches from tn\_<n>); the directory is composed in memory from three read-only in-process ports: Authorization (roles and scopes), Identity (contact, status, invitation) and Notifications (delivery status of the invitation email) |
| Consumer | Bank HR Admin web application, Users screen table |
| Status | BUILT (local validation only; see the 3.5.3 User Management API Index [[3.5.3. User Management API Index]] and the 3.5.0 API Implementation Status Index) |

Paged, filterable list of the users of one bank, for the HR Admin Users screen. The KPI cards come from 3.5.3.25 and the filter dropdowns from 3.5.3.26. Bank users have no employee code, department or reporting line, and none is returned or searchable.

## 2\. Authentication, permission and scope

Bearer access token, valid unrestricted Identity session. Current Authorization is authoritative (503/2020 when unavailable, never an empty success).

| Check | Rule |
| --- | --- |
| Permission | BANK\_USER.READ (PO ruling E6, 2026-12-05; replaces USER.READ). Seeded for BANK\_HR\_HEAD (HR Admin), BANK\_TECH\_ADMIN (Tech Admin), BANK\_BOARD\_DIRECTOR (Banking Leadership), BANK\_REGIONAL\_MANAGER (Regional Manager) and BANK\_BRANCH\_MANAGER (Branch Manager); not for BANK\_AUDITOR (Audit Viewer). A Super Admin holds it through the permission catalogue. It is accepted at the TENANT scope of {tenantId}, or at a REGION or BRANCH scope inside that bank (ruling R1): every holder reads the whole bank's directory, not only their own region or branches. No permission is 403/2008. |
| tenantId rule (BA1) | A bank user's {tenantId} must equal the bank of their own TENANT-scoped assignment; any other value is 403/2008 and existence is not disclosed. A Super Admin names any bank; an unknown id is 404/4001. |
| Tenant gate (BA2) | Bank ACTIVE (403/4002 otherwise); tenant\_schemas.status READY because regions and branches are read from tn\_<n> (503/4200). |
| Fresh MFA | Not required (reads, BA4). |

Cohort: users with a bank role assignment in this bank that is ACTIVE or PENDING, or retained for a DEACTIVATED or INACTIVE user (group DELETED, so those users can be restored). Assignments that were revoked, superseded or cancelled with their invitation do not put a user in the cohort. Users of other banks and internal users never appear.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Optional UUID; returned as traceId |
| Idempotency-Key, If-Match | Not used |
| Response | Cache-Control: no-store; Retry-After on 429; GET body rejected (400/0001) |

## 4\. Path, query and request DTO

{tenantId} strict UUID. Unknown, repeated, blank or malformed query parameters are 400/0001. Page defaults 1 and limit 20, limit at most 100, page at most 10000 (as 3.5.3.1).

```typescript
type BankRoleCode =
  | 'BANK_HR_HEAD' | 'BANK_TECH_ADMIN' | 'BANK_BOARD_DIRECTOR'
  | 'BANK_REGIONAL_MANAGER' | 'BANK_BRANCH_MANAGER' | 'BANK_AUDITOR';

type QueryDto = {
  page?: number;        // 1-10000, default 1
  limit?: number;       // 1-100, default 20 (the page size)
  q?: string;           // 1-100 characters, trimmed; literal, case-insensitive contains over full name and email
  roleCode?: BankRoleCode;          // users holding this role in this bank
  regionId?: string;    // UUID of a region of this bank (see rule below)
  branchId?: string;    // UUID of a branch of this bank
  status?: 'ACTIVE' | 'PENDING' | 'DELETED'; // status GROUP (BA13, D4); default: all three groups
  sort?: 'fullName' | '-fullName' | 'email' | '-email' | 'status' | '-status' | 'lastSignInAt' | '-lastSignInAt'; // default fullName
};
```

- q: matches first name, last name, the display name (first + last) and email as plain text (wildcards, percent and underscore are literal; case-insensitive under the CI\_AS collation). It never matches phone, ids or role names.

- roleCode: must be one of the six BANK\_\* codes; any other value is 400/0001.

- regionId: users with a REGION scope on that region (Regional Managers) or a BRANCH scope on a branch of that region. branchId: users with a BRANCH scope on that branch. TENANT-scoped roles are matched only by roleCode and are never selected by regionId or branchId. An id that is well-formed but unknown, inactive-and-unused, or of another bank gives an empty page, never an error and never a disclosure.

- Filters combine with AND, and each filter is applied before the total is counted.

- status: selects a group, not a stored value (BA13, D4). ACTIVE returns users whose stored status is ACTIVE, LOCKED or SUSPENDED; PENDING returns PENDING, EXPIRED and DELIVERY\_FAILED; DELETED returns DEACTIVATED and INACTIVE. The exact stored value is in each row's subStatus. Any other value is 400/0001.

- sort: leading minus descends; NULL lastSignInAt sorts last either way; userId breaks ties.

## 5\. Request JSON and HTTP example

```http
GET /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/users?q=kul&roleCode=BANK_BRANCH_MANAGER&regionId=9d4c7e10-2b5a-4c38-a1f6-3e8b7d201001&status=ACTIVE&page=1&limit=20&sort=fullName
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

No request body. The caller is Kavita More (BANK\_HR\_HEAD, Vishwas Bank, TEN-1001, schema tn\_1001).

## 6\. Business rules and processing

1. Guards, restricted-session gate, strict query validation, read quota (BA7: reads 120 per IP and 60 per user per 60 seconds, separate per-route bucket).

2. Authorize BANK\_USER.READ for {tenantId}; only then resolve the tenant (BA1, BA2). Absent and foreign tenants are indistinguishable for a bank caller.

3. Resolve the cohort with one batched read per source (Authorization, Identity, Notifications and the bank's regions and branches), compose it, then apply the filters, sort and page in memory, counting the filtered set so an empty page still returns the right total. A bank's staff is hundreds to low thousands of users; if a bank ever holds tens of thousands the composition moves to a published read view. The read quota bounds the load.

4. Status per BA13 (PO ruling D4): status is one of three groups and subStatus carries the exact stored value. **ACTIVE** group = subStatus ACTIVE, LOCKED or SUSPENDED (a locked or suspended user stays in group ACTIVE); **PENDING** group = invited and not yet accepted, with subStatus PENDING (live invitation, delivery queued or sent), EXPIRED (invitation EXPIRED or past expiresAt and not accepted) or DELIVERY\_FAILED (the invitation has not expired and its email failed for good; ruling R2: derived from Notifications' recorded status of the invitation's latest email, where completed is SENT, failed, partly failed or expired is FAILED, and anything else or no record is QUEUED; no new tracking). EXPIRED wins over DELIVERY\_FAILED when both apply, because both lead to Resend. **DELETED** group = subStatus DEACTIVATED (deactivated through the 3.5.3 deactivate route, restored by reactivate) or INACTIVE. Accepting the invitation activates the account (activation MFA is retired), so there is no separate registered state (a retired REGISTERED user, if one exists, is shown as ACTIVE).

5. Assemble each row from Identity (name, email, phone, status, last sign-in, invitation), Authorization (assignments and scopes in this tenant only), Notifications (delivery status of the invitation) and the bank's region and branch codes and names from the tenant schema. A failure of any source or of the limiter fails the whole response (503/3010); a failure to read the tenant schema (regions and branches in tn\_<n>) is 503/4205 (PO ruling, 2026-11-24); a source that disagrees with another (an assignment for a user Identity does not know, a scope on a region or branch the bank does not have) is an integrity failure, 500/0000; a partial row is never returned.

6. Return the page with `meta` at the root (ADR-0051: page, limit, total) plus evaluatedAt. Reads write nothing, renew no session and emit no business audit event.

## 7\. Response DTO and field semantics

```typescript
type BankUserRowDto = {
  userId: string;
  fullName: string;                       // first + last name
  email: string;                          // normalized
  phone: { countryCode: string; mobileNumber: string };
  roles: Array<{ roleCode: BankRoleCode; displayName: string; scopeType: 'TENANT' | 'REGION' | 'BRANCH' }>;
  regions: Array<{ regionId: string; regionCode: string; regionName: string }>;   // REGION scopes, sorted by code
  branches: Array<{ branchId: string; branchCode: string; branchName: string; regionId: string }>; // BRANCH scopes, sorted by code
  status: 'ACTIVE' | 'PENDING' | 'DELETED';   // group (BA13, D4)
  subStatus: 'ACTIVE' | 'LOCKED' | 'SUSPENDED' | 'PENDING' | 'EXPIRED' | 'DELIVERY_FAILED' | 'DEACTIVATED' | 'INACTIVE'; // exact stored value
  // status ACTIVE   -> subStatus ACTIVE, LOCKED, SUSPENDED
  // status PENDING  -> subStatus PENDING, EXPIRED, DELIVERY_FAILED
  // status DELETED  -> subStatus DEACTIVATED, INACTIVE
  lastSignInAt: string | null;            // ISO 8601 UTC; null before first sign-in
  invitation: null | {                    // present only while status is PENDING
    invitationId: string;
    sentAt: string | null;
    expiresAt: string;
    deliveryStatus: 'QUEUED' | 'SENT' | 'FAILED';
  };
};
interface ResponseDto {
  httpStatus: 200; message: string; traceId: string;
  data: BankUserRowDto[];
  meta: { page: number; limit: number; total: number; evaluatedAt: string };
}
// roles[].displayName is the seeded display name (HR Admin, Tech Admin, Banking Leadership,
// Regional Manager, Branch Manager, Audit Viewer); BANK_* codes are the stable identifiers.
// No employeeCode, department, reportingManager, password, OTP, token or MFA data.
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "userId": "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002",
      "fullName": "Rahul Kulkarni",
      "email": "rahul.kulkarni@vishwasbank.example",
      "phone": { "countryCode": "+91", "mobileNumber": "9822012345" },
      "roles": [
        { "roleCode": "BANK_BRANCH_MANAGER", "displayName": "Branch Manager", "scopeType": "BRANCH" }
      ],
      "regions": [],
      "branches": [
        { "branchId": "3f6a1b92-8d47-4e05-b2c9-7a1e5d304001", "branchCode": "BR-001", "branchName": "Shivajinagar", "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201001" }
      ],
      "status": "ACTIVE",
      "subStatus": "ACTIVE",
      "lastSignInAt": "2026-11-22T10:15:00.000Z",
      "invitation": null
    },
    {
      "userId": "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405003",
      "fullName": "Sneha Joshi",
      "email": "sneha.joshi@vishwasbank.example",
      "phone": { "countryCode": "+91", "mobileNumber": "9822098765" },
      "roles": [
        { "roleCode": "BANK_REGIONAL_MANAGER", "displayName": "Regional Manager", "scopeType": "REGION" }
      ],
      "regions": [
        { "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201001", "regionCode": "REG-01", "regionName": "Pune Region" }
      ],
      "branches": [],
      "status": "PENDING",
      "subStatus": "EXPIRED",
      "lastSignInAt": null,
      "invitation": { "invitationId": "e4b81c3d-5a27-4f90-8c16-2d7f9a306003", "sentAt": "2026-11-18T09:30:00.000Z", "expiresAt": "2026-11-20T09:30:00.000Z", "deliveryStatus": "SENT" }
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 2, "evaluatedAt": "2026-11-23T09:30:00.000Z" }
}
```

(The example shows two rows to illustrate fields; the request filters above would return only the first.)

## 9\. Concurrency, transaction and replay

Read-only; READ COMMITTED snapshot per statement group, no application locks, no NOLOCK, no dirty reads. The sources (Identity, Authorization, tenant schema) are read at slightly different instants; evaluatedAt states when the read observed them, and nothing promises one snapshot across a list and its summary. No ETag, no replay, no idempotency. Read endpoints perform no business writes, session renewal or events; only rate counters and normal security telemetry.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: bad query, unknown or repeated parameter, bad tenantId, body present |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 1043 | 403 | Password change required | Reused |
| 1073 | 503 | Authentication validation temporarily unavailable | Reused |
| 2008 | 403 | Operation not permitted | Reused: no BANK\_USER.READ, tenantId not the caller's bank |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused |
| 3010 | 503 | User directory temporarily unavailable | Reused from 3.5.3.1: a source or the Users module's own hierarchy lookup could not be read, or the quota could not be counted (a tenant-schema read failure is 4205) |
| 3011 | 429 | User directory rate limit exceeded | Reused from 3.5.3.1, with Retry-After |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused: Super Admin, unknown bank |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused: bank not ACTIVE |
| 4200 | 503 | Bank workspace is not ready | Decision BA2 |
| 4205 | 503 | Bank administration temporarily unavailable | PO ruling 2026-11-24: reading the tenant schema (regions and branches in tn\_<n>) failed; nothing partial is returned |

This page allocates no new appCode. The read quota and the Users module's own hierarchy outage reuse the module's 3011/3010 (see Open items); a tenant-schema read failure is the existing 4205. Business denial is 403, dependency outage 503, existence not disclosed before authority.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["roleCode must be one of the following values: BANK_HR_HEAD, BANK_TECH_ADMIN, BANK_BOARD_DIRECTOR, BANK_REGIONAL_MANAGER, BANK_BRANCH_MANAGER, BANK_AUDITOR"]}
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

BA7 read quotas: 120 per IP and 60 per user per 60 seconds, a separate bucket for this route; exhaustion is 429/3011 with Retry-After; a limiter that cannot count is 503/3010, never an allow. No body. Query deadline 10 seconds (exceeded is 503/3010). Page size at most 100.

## 13\. Audit, notification and PII

No audit event and no notification (read). Names, emails and phones are confidential contact data: returned only to authorised callers, never logged, never in traces or generic audit. The q parameter value is not logged. Password hashes, OTP, tokens, MFA material and invitation tokens or links are never returned.

## 14\. Frontend behaviour

Users screen: fetch 3.5.3.26 once for the dropdowns and 3.5.3.25 for the cards, then this list with the current search and filters (debounce q). Show the status group with its subStatus label (Active, Locked, Suspended, Pending, Expired, Delivery failed, Deactivated, Inactive); the status filter selects the group. Render roles\[\].displayName with the scope: TENANT roles as All branches, Regional Manager with regions, Branch Manager with branches. Row actions come from 3.5.3.27 (canEdit, canDelete, canRestore, canResend). The list and the cards are separate reads and may differ momentarily. 429 waits for Retry-After; 4002 and 4200 show a workspace-unavailable state.

## 15\. Acceptance tests

HR Head sees only their bank; another tenantId is 403/2008; Super Admin any bank and 4001; users of other banks and internal users never listed; each filter alone and combined; q literal (percent, underscore, brackets), case-insensitive, name and email only, no phone or id match; regionId includes Regional Managers and branch managers of that region but not TENANT roles; foreign or unknown ids give an empty page; status group and subStatus mapping for every stored value: ACTIVE, LOCKED and SUSPENDED in group ACTIVE; PENDING live, EXPIRED and DELIVERY\_FAILED in group PENDING; DEACTIVATED and INACTIVE in group DELETED; the status filter selects the whole group (status=ACTIVE returns locked and suspended users, status=DELETED returns deactivated and inactive users); revoked or superseded plans excluded; sort ascending and descending with stable null and tie-break; pagination boundaries and empty-page total; no employee code or department in the response; Users hierarchy outage 503/3010 and tenant-schema read failure 503/4205, each with no partial rows; deployed CI\_AS collation; no PII in logs; read quota 3011.

## 16\. Release dependencies and references

Depends on the tenant hierarchy adapter and ADR-0070 infrastructure (tn\_<n> regions and branches), the role display-name change, the Authorization read port for assignments by tenant, Identity's invitation facts, Notifications' status read port, and a permission seed granting BANK\_USER.READ to the five bank roles above (done: 72 permissions and 193 baseline rows). References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.5.3.1 List Users [[3.5.3.1. List Users API Specification]], 3.6.4.7 Tenant Schema Data Model [[3.6.4.7. Tenant Schema Data Model]], 3.5.3 User Management API Index [[3.5.3. User Management API Index]].

## Open items

- OI-1: the brief names the page size pageSize and the search q; this page uses limit (to match 3.5.3.1 and meta.limit) and q. Confirm the names.

- OI-2: settled by the PO (D4, BA13). Status is a group (ACTIVE, PENDING, DELETED) and subStatus carries the stored value: LOCKED and SUSPENDED stay in group ACTIVE, DEACTIVATED and INACTIVE are in group DELETED.

- OI-3: settled (PO, 2026-11-24): read quotas and the Users module's own hierarchy outage keep 3011 and 3010 (the module's directory codes); a failure reading the tenant schema (regions and branches in tn\_<n>) is 503/4205.

- OI-4: regionId semantics (Regional Manager or a branch scope inside the region) and the exclusion of TENANT-scoped roles from region and branch filters are proposed here.
