---
pageId: "153092116"
title: "3.5.2.31. Change Roles for Many Bank Users API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-04T17:33:11.963Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153092116/3.5.2.31.+Change+Roles+for+Many+Bank+Users+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.31. Change Roles for Many Bank Users API Specification

**Deferred - 2026-12-01 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. The design below was approved on 2026-11-23 and is kept as history. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## Deferred - 2026-12-01 (PO ruling E3)

This API is deferred and is not part of the current release. The product page (Bank User Management, edited 2026-11-30) says roles and scope are changed one user at a time and that there is no bulk reassignment, and the PO confirmed on 2026-12-01 that Change Roles for Many Bank Users is dropped from this batch. Editing one user's roles and access is Update Bank User Access (3.5.2.30). The design below is kept as history; nothing is implemented, and the status index shows it as DEFERRED.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.2.31 Change Roles for Many Bank Users |
| Method / path | POST /api/v1/tenants/{tenantId}/users/role-changes |
| Exposure | PUBLIC HTTP |
| Owner | Authorization (assignments and delegation) |
| Consumer | Bank HR Admin web application, bulk Add role / Remove role action on the Users table (selected rows) |
| Status | DEFERRED (PO ruling E3, 2026-12-01; see the 3.5.2.31 row of the 3.5.2 RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]) |

Adds or removes roles for up to 100 users of one bank in a single all-or-nothing call. It is limited to the roles that have no region or branch scope: HR Admin (BANK\_HR\_HEAD), Tech Admin (BANK\_TECH\_ADMIN), Banking Leadership (BANK\_BOARD\_DIRECTOR) and Audit Viewer (BANK\_AUDITOR), as in the prototype; Regional Manager and Branch Manager need a scope per user and are changed one user at a time through 3.5.2.30. Each add is a TENANT-scoped assignment; each removal revokes that assignment.

## 2\. Authentication, permission and scope

| Check | Rule |
| --- | --- |
| Session | Bearer access token, valid unrestricted Identity session; current Authorization authoritative (503/2020) |
| Permission | USER.UPDATE at the TENANT scope of {tenantId}; for mode ADD, AUTHORIZATION.ASSIGNMENT.CREATE through an ACTIVE delegation rule for every requested role (BANK\_HR\_HEAD with SAME\_TENANT, Super Admin with ANY\_SCOPE); for mode REMOVE, AUTHORIZATION.ASSIGNMENT.REVOKE covering the TENANT scope (no delegation rule needed, as 3.5.2.18). Missing any is 403/2008 for the whole call. |
| tenantId rule (BA1) | Caller's own bank only (403/2008, no disclosure); Super Admin any bank, unknown 404/4001 |
| Tenant gate (BA2) | Bank ACTIVE (403/4002). TENANT-scoped plans read nothing from the tenant schema, so 4200 does not apply. |
| Fresh MFA | Required (BA4): 403/2009 |
| Protected-role rules | The caller's own user id in userIds is 403/2008; a result that leaves the bank without an ACTIVE BANK\_HR\_HEAD is 409/2019 |

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Optional UUID; returned as traceId |
| Content-Type | application/json; malformed JSON is 400/0001 |
| Idempotency-Key | Required, 1-100 ASCII letters, digits, . \_ : - (BA6); missing is 428/4201 |
| If-Match | Not used: the batch is a command over many users, protected by locks, an exact retry by the key, and a deterministic outcome |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} strict UUID; no query parameters; unknown or repeated body fields are 400/0001.

```typescript
type TenantWideBankRoleCode = 'BANK_HR_HEAD' | 'BANK_TECH_ADMIN' | 'BANK_BOARD_DIRECTOR' | 'BANK_AUDITOR';

type RequestDto = {
  mode: 'ADD' | 'REMOVE';
  userIds: string[];                    // 1-100 distinct UUIDs
  roleCodes: TenantWideBankRoleCode[];  // 1-4 distinct
};
```

A roleCode that is a valid bank role but needs a scope (BANK\_REGIONAL\_MANAGER, BANK\_BRANCH\_MANAGER) is 422/2027; any other value (internal roles, unknown codes) is 400/0001. Duplicate user ids or role codes, more than 100 users and an empty list are 400/0001.

## 5\. Request JSON and HTTP example

```http
POST /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/users/role-changes
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
Idempotency-Key: bank-roles-2026-11-23-001
Content-Type: application/json
```

```json
{
  "mode": "ADD",
  "userIds": [
    "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002",
    "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405003",
    "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405005"
  ],
  "roleCodes": ["BANK_AUDITOR"]
}
```

Caller Kavita More (BANK\_HR\_HEAD, Vishwas Bank, TEN-1001) gives Audit Viewer to Rahul Kulkarni, Sneha Joshi and Priya Nair; Priya already holds it.

## 6\. Business rules and processing

1. Guards, restricted-session gate, strict DTO validation, write quota (2021), Idempotency-Key presence.

2. Authorize USER.UPDATE and the assignment permission for the mode and every role, require fresh MFA, apply the self rule. Authority comes before any user existence is revealed.

3. Open one SQL unit of work and take the locks (section 9). Resolve every userId inside the bank cohort (ACTIVE or PENDING users with bank assignments in this tenant). If any id is absent, from another bank or internal, the whole call is 404/2026 and no id is named. If any user is DELETED the whole call is 409/2015.

4. Per user and role: ADD creates a TENANT-scoped assignment (ACTIVE for an ACTIVE user, PENDING with the user's invitation as source for a PENDING user) unless the user already holds that role, which counts as unchanged. REMOVE revokes the user's assignment of that role (reason ROLE\_CHANGED) unless they do not hold it, which counts as unchanged.

5. After computing the whole outcome, refuse the entire batch when any user would end with no bank role (409/2028), or the bank would end with no ACTIVE BANK\_HR\_HEAD (409/2019).

6. Apply all writes, audit and the idempotency receipt in the same transaction; commit all or nothing. A failure of any single write, port or lock rolls back every user.

7. Return counts. Effect on access is immediate (authorization is evaluated per request); sessions are not terminated, as in 3.5.2.18 and 3.5.2.30.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  mode: 'ADD' | 'REMOVE';
  requestedUsers: number;     // userIds.length
  changedUsers: number;       // users with at least one assignment added or revoked
  unchangedUsers: number;     // requestedUsers - changedUsers
  assignmentsAdded: number;
  assignmentsRevoked: number;
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
// Counts only: no user ids, names or emails in the response or the replay receipt.
```

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Bank user roles changed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "mode": "ADD",
    "requestedUsers": 3,
    "changedUsers": 2,
    "unchangedUsers": 1,
    "assignmentsAdded": 2,
    "assignmentsRevoked": 0
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED SQL unit of work. Locks in the 3.3.1.3 order and only the needed subset: the user security gates of all userIds sorted, Shared tenants:lifecycle:<tenantId>, Exclusive tenants:org-structure:<tenantId> (BA9: assignment-scope writes), protected-administration (the HR-Head anti-lockout check), Authorization protectedRole and delegation gates (sorted roleId) and assignment gates (sorted). Lock modes are chosen before acquisition and never upgraded; bounded restart; no NOLOCK; no provider or network I/O inside SQL. Current authorize() is authoritative at commit. Two concurrent batches touching the same user serialise on the user gate and each sees the other's result.

Idempotency (BA6): key scoped by actor, operation and {tenantId}; request digest over mode, sorted userIds and sorted roleCodes; receipt holds only the counts, in the shared SQL replay ledger for 24 hours (maximum 168). Authority and fresh MFA are rechecked before replay; the same digest returns the original response with no new writes or events; a different digest under the same key is 409/4203. A failed attempt stores no receipt.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: DTO, unknown field, more than 100 users, duplicates, empty lists, non-bank role code |
| 0003 | 413 | Request payload too large | Reused: body above 32 KiB |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 1043 | 403 | Password change required | Reused |
| 1073 | 503 | Authentication validation temporarily unavailable | Reused |
| 2008 | 403 | Operation not permitted | Reused: no permission or delegation, caller in userIds, tenantId not the caller's bank |
| 2009 | 403 | Recent MFA assurance required | Reused (BA4) |
| 2015 | 409 | Requested lifecycle transition cannot be performed. | Reused: a listed user is DELETED or not changeable |
| 2019 | 409 | Protected-role safeguard prevents this change. | Reused: the bank would have no ACTIVE BANK\_HR\_HEAD |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused |
| 2021 | 429 | Authorization request rate limit exceeded | Reused, with Retry-After |
| 2026 | 404 | User not found or unavailable to caller. | Reused: any listed user absent, other bank or internal (none named) |
| 2027 | 422 | Bank access plan is not valid | Allocated by 3.5.2.30; here: roleCode needs a scope (Regional or Branch Manager) or is not ACTIVE |
| 2028 | 409 | Role change would leave a user without a bank role | NEW (this page): REMOVE would leave a listed user with no bank role |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused |
| 4201 | 428 | Required bank administration request precondition is missing | Decision BA5/BA6: Idempotency-Key missing |
| 4203 | 409 | Bank administration idempotency key conflicts with an earlier request | Decision BA6 |

2028 is allocated by this page (Authorization block 2027-2040, collision-checked 2026-11-23); 2027 by 3.5.2.30. Business denial is 403, dependency outage 503, existence not disclosed before authority. Every returned code is a Swagger appCode enum with one example per status and code.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["userIds must contain no more than 100 elements"]}
```

### HTTP 413 / 0003

```json
{"httpStatus":413,"httpError":"Payload Too Large","appCode":"0003","message":"Request payload too large","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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

### HTTP 403 / 2009

```json
{"httpStatus":403,"httpError":"Forbidden","appCode":"2009","message":"Recent MFA assurance required","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 409 / 2015

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"2015","message":"Requested lifecycle transition cannot be performed.","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 409 / 2019

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"2019","message":"Protected-role safeguard prevents this change.","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 2020

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"2020","message":"Authorization operation temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 429 / 2021

```json
{"httpStatus":429,"httpError":"Too Many Requests","appCode":"2021","message":"Authorization request rate limit exceeded","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 404 / 2026

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"2026","message":"User not found or unavailable to caller.","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 422 / 2027

```json
{"httpStatus":422,"httpError":"Unprocessable Entity","appCode":"2027","message":"Bank access plan is not valid","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 409 / 2028

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"2028","message":"Role change would leave a user without a bank role","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 404 / 4001

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"4001","message":"Tenant 5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001 could not be found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 403 / 4002

```json
{"httpStatus":403,"httpError":"Forbidden","appCode":"4002","message":"Access to this organisation is currently disabled.","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 428 / 4201

```json
{"httpStatus":428,"httpError":"Precondition Required","appCode":"4201","message":"Required bank administration request precondition is missing","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 409 / 4203

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4203","message":"Bank administration idempotency key conflicts with an earlier request","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

## 12\. Rate limits and payload bounds

Authorization write quota (429/2021, Retry-After) plus the BA7 mutation limits of 60 per IP and 20 per user per 60 seconds in its own bucket; a limiter that cannot count is 503/2020, never an allow. Body 32 KiB, at most 100 users and 4 role codes, query deadline 10 seconds. Counter keys never contain user ids in clear text.

## 13\. Audit, notification and PII

- Existing Authorization events, one per real change, in the same transaction: ROLE\_ASSIGNED (added) and ROLE\_UNASSIGNED (revoked). Ids and codes only: tenantId, userId, assignmentId, roleCode, reason, batch purpose BANK\_USER\_ROLE\_CHANGE and counts. No names or emails. No new event type. Unchanged users and exact replays emit nothing.

- Notification: none. No email is sent for a role change.

- PII: the request carries user ids only; the receipt and response carry counts only.

## 14\. Frontend behaviour

Select up to 100 rows (the list pages are 100 at most), choose Add role or Remove role and one to four roles from Tech Admin, Banking Leadership, Audit Viewer and HR Admin (Regional and Branch Manager are disabled here with a hint to use Edit Access). Generate one Idempotency-Key per attempt and reuse it on retry. Confirm Remove with the count. On 2009 run step-up MFA and retry with the same key; 2019 and 2028 explain that at least one HR Admin and one role per user must remain; 2026 and 2015 tell the editor to refresh the list. Show the counts from the 200 and refresh the list and summary.

## 15\. Acceptance tests

ADD and REMOVE for each of the four roles, with users that already hold or lack the role (unchanged counts); PENDING users get PENDING assignments; DELETED user in the list 2015 with nothing written; user of another bank or internal 2026 with nothing written and no id disclosed; own id 2008; removing a user's last role 2028; removing the last HR Admin of the bank 2019; REGIONAL or BRANCH role code 2027; 100 and 101 users; duplicates; fresh MFA; HR Head of another bank refused; Super Admin any bank; idempotent replay and 4203/4201; all-or-nothing under an injected failure on the last user; concurrent batches on overlapping users and a concurrent 3.5.2.30 update; the target's next request sees the change; no session terminated; audit and receipt carry no PII.

## 16\. Release dependencies and references

Depends on the Authorization commands 3.5.2.15 [[3.5.2.15. Assign Role to User API Specification]] and 3.5.2.18 [[3.5.2.18. Revoke Role Assignment API Specification]] exposed as a transactional batch service, the HR-Head anti-lockout safeguard for banks, a seed of USER.UPDATE at TENANT for BANK\_HR\_HEAD, and the lock-order update on 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]]. References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.5.2.30 Update Bank User Access [[3.5.2.30. Update Bank User Access API Specification]], 3.5.3.24 List Bank Users [[3.5.3.24. List Bank Users API Specification]], 3.5.2 RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]] (the separate 3.5.13 Bank Administration API Index no longer exists; see the superseded index 152961026 [[(Superseded) Bank Administration API Index]]).

## Open items

- OI-1: the prototype limits the bulk change to the four tenant-wide roles; confirm that BANK\_HR\_HEAD stays in the set (the brief lists HR, Tech, Leadership, Auditor).

- OI-2: a REMOVE that would leave any listed user without a bank role is refused (409/2028); confirm, or allow it and route the user to Delete.

- OI-3: the batch takes no If-Match (many users, no single version); the idempotency key and locks protect it. Confirm.

- OI-4: sessions are not terminated (see OI-1 of 3.5.2.30).
