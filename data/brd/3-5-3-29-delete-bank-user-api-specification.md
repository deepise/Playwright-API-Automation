---
pageId: "163446811"
title: "3.5.3.29. Delete Bank User API Specification"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-12-05T05:59:30.965Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/163446811/3.5.3.29.+Delete+Bank+User+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.29. Delete Bank User API Specification

**Approved by the PO on 2026-12-05 (route shape L1; rules L2-L8 are recommended defaults taken with that approval and open to correction). Built and validated locally on 2026-12-05 (unit tests, and end to end on SQL Server through the real login); not pushed, not deployed.** Repository decision record docs/decisions/2026-12-05-bank-user-delete-restore.md. Publication is not code, migration, seed, CI or deployment evidence. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]].

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.3.29 Delete Bank User |
| Method / path | POST /api/v1/tenants/{tenantId}/users/{userId}/deactivate |
| Exposure | PUBLIC HTTP. Separate from the Sales Deactivate User (3.5.3.19, POST /users/{userId}/deactivate), which is unchanged: that route needs USER.DEACTIVATE at PLATFORM scope and the Sales downline, hands prospects and targets to a recipient and uses the um2. ETag, none of which fits a bank |
| Owner | Tenant Management (route, bank gate, locks, last-HR-Admin rule); the account status change is Identity's deactivate (in-process contract 3.5.1.I3, IDENTITY\_ACCOUNT\_LIFECYCLE\_PORT) |
| Consumer | Bank HR Admin web application, Delete action of the user details drawer |
| Status | BUILT (local validation only; see the 3.5.3 User Management API Index [[3.5.3. User Management API Index]] and the 3.5.0 API Implementation Status Index) |

Deletes (deactivates) a bank user's account. Roles and scopes stay, so the user remains in the bank's directory as DELETED and can be restored (3.5.3.30).

## 2\. Authentication, permission and scope

| Check | Rule |
| --- | --- |
| Session | Bearer access token, valid unrestricted Identity session; Authorization authoritative (503/2020) |
| Permission | USER.DEACTIVATE at the TENANT scope of {tenantId} (the bank's HR Admin) or PLATFORM scope; otherwise 403/2008 |
| tenantId rule (BA1) | Caller's own bank only (403/2008 otherwise); Super Admin any bank, unknown 404/4001 |
| Tenant gate (BA2) | Bank ACTIVE (403/4002); tenant schema READY (503/4200) |
| Fresh MFA | Required: 403/2009 when the caller's MFA is not recent |
| Self | The caller cannot delete themself: 403/2008 |
| Target visibility | The user must be in the bank cohort of 3.5.3.24; otherwise 404/3001, decided only after entry authority |

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| If-Match | Required: the user's ba1. ETag from Get Bank User (3.5.3.27). Missing 428/4201; malformed, weak, wildcard or repeated 400/0001; stale 412/4202, compared after authority and the state checks |
| x-correlation-id | Optional UUID; returned as traceId |
| Idempotency-Key | Not used: the route is state-guarded, so a replay is 409/3030 |
| Response | ETag (the user's new ba1. version); Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} and {userId} are strict UUIDs. No query parameters and no body (400/0001).

```typescript
type PathDto = { tenantId: string; userId: string };
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/users/a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002/deactivate
Authorization: Bearer <access-token>
If-Match: "ba1.Qm9uZUJhbmtVc2VyRXhhbXBsZUV0YWcwMDAwMDAwMDA"
```

## 6\. Business rules and processing

1. Guards, mutation quota (own bucket users.deactivate), entry authority for USER.DEACTIVATE, fresh MFA, tenant gate, self check.

2. One SQL unit of work takes the user's security gate, the bank's lifecycle lock (Shared) and org-structure lock (Exclusive), composes the bank cohort and finds the user (404/3001 if absent).

3. Only a user whose status group is ACTIVE (ACTIVE, LOCKED or SUSPENDED) can be deleted. A user already DELETED, or still PENDING, is 409/3030. A pending invitation is cancelled through Revoke Invitation, which also cancels the pending roles; canDelete is false for a pending user.

4. The last active HR Admin of the bank cannot be deleted: 409/2019, decided under the exclusive org-structure lock on the composed cohort.

5. The If-Match version is compared with the user's current ba1. version; a difference is 412/4202.

6. Identity deactivates the account (3.5.1.I3): the account becomes DEACTIVATED, its sessions are revoked (the user's next call is 401) and Identity's success audit events are written in the same transaction. A refusal from Identity rolls everything back (a concurrent status change 412/4202; Identity unavailable 503/4205).

7. Roles and scopes are not changed. No User Management action row is created, and nothing is handed over (bank users have no reporting line, prospects or targets).

8. The details and the new ETag are read after the commit.

## 7\. Response DTO and field semantics

The data is the Get Bank User data (3.5.3.27 section 7), now with statusBlock.status DELETED, subStatus DEACTIVATED, deletedAt set, canDelete false and canRestore true (when the user had ever been activated).

```typescript
interface ResponseDto { httpStatus: 200; message: 'Bank user deleted'; traceId: string; data: GetBankUserDataDto; meta: { evaluatedAt: string } }
```

## 8\. Success JSON

Response header: `ETag: "ba1.<new version>"`. Body as 3.5.3.27 section 8 with `"message": "Bank user deleted"`, `statusBlock` { status DELETED, subStatus DEACTIVATED, deletedAt set } and `flags` { canEdit false, canDelete false, canRestore true, canResend false }.

## 9\. Concurrency, transaction and replay

Lock order: user security gate, tenant lifecycle (Shared), org-structure (Exclusive). A lock not granted in time is 503/4205. The ba1. ETag makes a concurrent change visible (412/4202). A replay finds the user DELETED and is 409/3030.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: bad ids, malformed If-Match, query or body present |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 2008 | 403 | Operation not permitted | Reused: no USER.DEACTIVATE, tenantId not the caller's bank, the caller's own account |
| 2009 | 403 | Recent MFA assurance required | Reused: fresh MFA missing |
| 2019 | 409 | Protected-role safeguard prevents this change. | Reused: the last active HR Admin of the bank |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused |
| 3001 | 404 | User not found | Reused: absent, other bank, internal or outside the cohort |
| 3030 | 409 | User lifecycle state does not allow this action | Reused: the user is already DELETED or still PENDING |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused |
| 4200 | 503 | Bank workspace is not ready | Decision BA2 |
| 4201 | 428 | Required bank administration request precondition is missing | Missing If-Match |
| 4202 | 412 | Bank administration state changed; refresh and retry | Stale If-Match, or the account status changed meanwhile |
| 4204 | 429 | Bank administration rate limit exceeded | With Retry-After |
| 4205 | 503 | Bank administration temporarily unavailable | Lock not granted, Identity unavailable, or the tenant schema unreadable |

No new appCode on this page.

## 11\. Error JSON examples

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"2019","message":"Protected-role safeguard prevents this change.","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"3030","message":"User lifecycle state does not allow this action","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

All other errors use the standard envelope of 3.5.3.27 section 11.

## 12\. Rate limits and payload bounds

Bank mutation budget, own bucket users.deactivate; 429/4204 with Retry-After. No body, no query.

## 13\. Audit, notification and PII

Identity's lifecycle port writes its account-deactivation audit events in the same transaction, with a generated action id. No notification is sent. Sessions of the user are revoked. No PII is returned beyond Get Bank User and none is logged.

## 14\. Frontend behaviour

Show Delete only when canDelete is true; ask for confirmation and fresh MFA (on 2009 run the step-up and retry). Send the ETag from Get Bank User in If-Match. On success show the user as Deleted and keep the returned ETag. On 412 re-fetch; on 2019 explain that the last HR Admin must stay; on 3030 refresh the drawer; on 3001 close the drawer and refresh the list.

## 15\. Acceptance tests

Delete an active user (DELETED, new ETag, sessions revoked so the next call is 401); repeat delete 3030; pending user 3030 with canDelete false; last active HR Admin 2019 (a Super Admin can delete a spare one); own account 2008; caller without USER.DEACTIVATE 2008; stale MFA 2009; missing, malformed and stale If-Match; other-bank and absent users 3001; tenant not ACTIVE or schema not READY; quota; roles and scopes unchanged after the delete.

## 16\. Release dependencies and references

Identity account lifecycle port 3.5.1.I3 (deactivate), Get Bank User (3.5.3.27) for the ETag and flags. References: 3.5.3.27 Get Bank User [[3.5.3.27. Get Bank User API Specification]], 3.5.3.30 Restore Bank User, 3.5.3 User Management API Index [[3.5.3. User Management API Index]].
