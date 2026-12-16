---
pageId: "163479553"
title: "3.5.3.30. Restore Bank User API Specification"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-12-05T05:59:32.029Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/163479553/3.5.3.30.+Restore+Bank+User+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.30. Restore Bank User API Specification

**Approved by the PO on 2026-12-05 (route shape L1; rules L2-L8 are recommended defaults taken with that approval and open to correction). Built and validated locally on 2026-12-05 (unit tests, and end to end on SQL Server through the real login); not pushed, not deployed.** Repository decision record docs/decisions/2026-12-05-bank-user-delete-restore.md. Publication is not code, migration, seed, CI or deployment evidence. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]].

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.3.30 Restore Bank User |
| Method / path | POST /api/v1/tenants/{tenantId}/users/{userId}/reactivate |
| Exposure | PUBLIC HTTP. Separate from the Sales Reactivate User (3.5.3.23, POST /users/{userId}/reactivate), which is unchanged (PLATFORM scope, Sales hierarchy, um2. ETag) |
| Owner | Tenant Management (route, bank gate, locks); the account status change is Identity's reactivate (in-process contract 3.5.1.I3, IDENTITY\_ACCOUNT\_LIFECYCLE\_PORT); the email is queued through Notifications by Identity |
| Consumer | Bank HR Admin web application, Restore action of the user details drawer |
| Status | BUILT (local validation only; see the 3.5.3 User Management API Index [[3.5.3. User Management API Index]] and the 3.5.0 API Implementation Status Index) |

Restores a DELETED bank user who had signed in before: the account returns to ACTIVE with its roles and scopes as they were, and a set-a-new-password email is queued.

## 2\. Authentication, permission and scope

| Check | Rule |
| --- | --- |
| Session | Bearer access token, valid unrestricted Identity session; Authorization authoritative (503/2020) |
| Permission | USER.DEACTIVATE at the TENANT scope of {tenantId} (the bank's HR Admin) or PLATFORM scope; otherwise 403/2008 |
| tenantId rule (BA1) | Caller's own bank only (403/2008 otherwise); Super Admin any bank, unknown 404/4001 |
| Tenant gate (BA2) | Bank ACTIVE (403/4002); tenant schema READY (503/4200) |
| Fresh MFA | Required: 403/2009 |
| Self | The caller cannot restore themself: 403/2008 |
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
POST /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/users/a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002/reactivate
Authorization: Bearer <access-token>
If-Match: "ba1.Qm9uZUJhbmtVc2VyRXhhbXBsZUV0YWcwMDAwMDAwMDA"
```

## 6\. Business rules and processing

1. Guards, mutation quota (own bucket users.reactivate), entry authority for USER.DEACTIVATE, fresh MFA, tenant gate, self check.

2. One SQL unit of work takes the user's security gate, the bank's lifecycle lock (Shared) and org-structure lock (Exclusive), composes the bank cohort and finds the user (404/3001 if absent).

3. Only a user whose status group is DELETED can be restored. A user who is not DELETED is 409/3030. A user who was never activated (activatedAt empty) is also 409/3030 and canRestore is false: deleting such a user revoked their invitation and cancelled their pending roles, so they are invited again through Send Bank User Invitation.

4. The If-Match version is compared with the user's current ba1. version; a difference is 412/4202.

5. Identity reactivates the account (3.5.1.I3): the user returns to ACTIVE, the old password is retired and a set-a-new-password email is queued in the same transaction, with Identity's audit events. A concurrent status change is 412/4202; a lifecycle mode mismatch is 409/3030; the outbox or Identity unavailable is 503/4205 and nothing commits.

6. After the commit the queued email's delivery is woken (best effort; delivery status in the response is QUEUED).

7. Roles and scopes are as they were; nothing is re-assigned. The details and the new ETag are read after the commit.

## 7\. Response DTO and field semantics

The data is the Get Bank User data (3.5.3.27 section 7), now with statusBlock.status ACTIVE, deletedAt null, plus deliveryStatus.

```typescript
type DataDto = GetBankUserDataDto & { deliveryStatus: 'QUEUED' };
interface ResponseDto { httpStatus: 200; message: 'Bank user restored'; traceId: string; data: DataDto; meta: { evaluatedAt: string } }
```

## 8\. Success JSON

Response header: `ETag: "ba1.<new version>"`. Body as 3.5.3.27 section 8 with `"message": "Bank user restored"`, statusBlock.status ACTIVE, deletedAt null and `"deliveryStatus": "QUEUED"`.

## 9\. Concurrency, transaction and replay

Same lock order as Delete Bank User (3.5.3.29). The ba1. ETag makes a concurrent change visible (412/4202). A replay finds the user ACTIVE and is 409/3030.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: bad ids, malformed If-Match, query or body present |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 2008 | 403 | Operation not permitted | Reused: no USER.DEACTIVATE, tenantId not the caller's bank, the caller's own account |
| 2009 | 403 | Recent MFA assurance required | Reused: fresh MFA missing |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused |
| 3001 | 404 | User not found | Reused: absent, other bank, internal or outside the cohort |
| 3030 | 409 | User lifecycle state does not allow this action | Reused: the user is not DELETED, or was never activated |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused |
| 4200 | 503 | Bank workspace is not ready | Decision BA2 |
| 4201 | 428 | Required bank administration request precondition is missing | Missing If-Match |
| 4202 | 412 | Bank administration state changed; refresh and retry | Stale If-Match, or the account status changed meanwhile |
| 4204 | 429 | Bank administration rate limit exceeded | With Retry-After |
| 4205 | 503 | Bank administration temporarily unavailable | Lock not granted, Identity or the email outbox unavailable, or the tenant schema unreadable |

No new appCode on this page.

## 11\. Error JSON examples

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"3030","message":"User lifecycle state does not allow this action","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

```json
{"httpStatus":403,"httpError":"Forbidden","appCode":"2009","message":"Recent MFA assurance required","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

All other errors use the standard envelope of 3.5.3.27 section 11.

## 12\. Rate limits and payload bounds

Bank mutation budget, own bucket users.reactivate; 429/4204 with Retry-After. No body, no query.

## 13\. Audit, notification and PII

Identity's lifecycle port writes its account-reactivation audit events in the same transaction, with a generated action id. One email (set a new password) is queued through Notifications in the same transaction; its link is never returned or logged. No PII beyond Get Bank User is returned.

## 14\. Frontend behaviour

Show Restore only when canRestore is true; ask for confirmation and fresh MFA. Send the ETag from Get Bank User in If-Match. On success show the user as Active and tell the HR Admin that the user receives an email to set a new password. On 412 re-fetch; on 3030 refresh the drawer (a never-activated user is invited again); on 3001 close the drawer and refresh the list.

## 15\. Acceptance tests

Restore a deleted user who had signed in (ACTIVE, deliveryStatus QUEUED, new ETag, roles and scopes unchanged); restore of an ACTIVE user 3030; restore of a never-activated user 3030 with canRestore false; own account 2008; caller without USER.DEACTIVATE 2008; stale MFA 2009; missing, malformed and stale If-Match; other-bank and absent users 3001; outbox or Identity failure rolls back; tenant not ACTIVE or schema not READY; quota.

## 16\. Release dependencies and references

Identity account lifecycle port 3.5.1.I3 (reactivate, dispatchQueuedEmail), Notifications outbox, Get Bank User (3.5.3.27). References: 3.5.3.27 Get Bank User [[3.5.3.27. Get Bank User API Specification]], 3.5.3.29 Delete Bank User, 3.5.3 User Management API Index [[3.5.3. User Management API Index]].
