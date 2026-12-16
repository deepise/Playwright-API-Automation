---
pageId: "163446786"
title: "3.5.3.28. Update Bank User API Specification"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-12-05T05:59:29.907Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/163446786/3.5.3.28.+Update+Bank+User+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.28. Update Bank User API Specification

**Built and validated locally on 2026-12-05 (unit tests, and end to end on SQL Server through the real login); not pushed, not deployed.** PO rulings D1-D5, E5 and E7 (repository decision record docs/decisions/2026-12-05-bank-user-access-and-profile.md). Publication is not code, migration, seed, CI or deployment evidence. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]].

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.3.28 Update Bank User |
| Method / path | PATCH /api/v1/tenants/{tenantId}/users/{userId} |
| Exposure | PUBLIC HTTP (the Sales Edit User, 3.5.3.17, is unchanged) |
| Owner | Tenant Management (route, bank gate, quota); the change itself goes through the Identity contact port (USER\_CONTACT\_PORT) |
| Consumer | Bank HR Admin web application, Edit User form |
| Status | BUILT (local validation only; see the 3.5.3 User Management API Index [[3.5.3. User Management API Index]] and the 3.5.0 API Implementation Status Index) |

Changes a bank user's first name, last name and phone. The email never changes here, and roles and organisation access go through Update Bank User Access (3.5.2.30). Returns the user's details and the new ba1. ETag.

## 2\. Authentication, permission and scope

| Check | Rule |
| --- | --- |
| Session | Bearer access token, valid unrestricted Identity session; Authorization authoritative (503/2020) |
| Permission | USER.UPDATE at the TENANT scope of {tenantId} (the bank's HR Admin) or PLATFORM scope; otherwise 403/2008 |
| tenantId rule (BA1) | Caller's own bank only (403/2008 otherwise); Super Admin any bank, unknown 404/4001 |
| Tenant gate (BA2) | Bank ACTIVE (403/4002); tenant schema READY (503/4200) |
| Target visibility | The user must be in the bank cohort of 3.5.3.24; otherwise 404/3001, decided only after entry authority |
| Fresh MFA | Not required |

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| If-Match | Required: the user's ba1. ETag from Get Bank User (3.5.3.27). Missing 428/4201; malformed, weak, wildcard or repeated 400/0001; stale 412/4202 (compared after authority, so a lost authority is 403, never 412) |
| x-correlation-id | Optional UUID; returned as traceId |
| Idempotency-Key | Not used: the If-Match version makes a replay stale (412/4202) |
| Response | ETag (the new ba1. version); Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} and {userId} are strict UUIDs. No query parameters (400/0001). The body must contain at least one change; an unknown property (an email included) is 400/0001. The phone is sent as a pair.

```typescript
type PathDto = { tenantId: string; userId: string };
type BodyDto = {
  firstName?: string;     // not blank, bounded length
  lastName?: string;      // not blank, bounded length
  countryCode?: string;   // with mobileNumber, as a pair; for example +91
  mobileNumber?: string;  // must be a possible number for the country
};
```

## 5\. Request JSON and HTTP example

```http
PATCH /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/users/a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002
Authorization: Bearer <access-token>
If-Match: "ba1.Qm9uZUJhbmtVc2VyRXhhbXBsZUV0YWcwMDAwMDAwMDA"
Content-Type: application/json

{ "firstName": "Rahul", "countryCode": "+91", "mobileNumber": "9822012345" }
```

## 6\. Business rules and processing

1. Guards, mutation quota (own bucket users.update), authorize USER.UPDATE for {tenantId}, resolve the tenant (BA1, BA2), then resolve the target inside the bank cohort (404/3001).

2. Only an active user (status group ACTIVE: ACTIVE, LOCKED or SUSPENDED) can be edited. A PENDING (invited, not yet activated) or DELETED user is 409/3023.

3. The change is a compare-and-set on the user's contact version through USER\_CONTACT\_PORT.updateContactInTransaction, inside one unit of work that holds the user's security gate. A stale If-Match, or a contact version that moved meanwhile, is 412/4202. A failure to reach the tenant schema or the contact port is 503/4205.

4. Values equal to the stored ones are not changes; changedFields lists only the fields that changed (an exact no-op answers 200 with the current ETag and writes nothing).

5. The details and the new ba1. ETag are read after the commit. Roles, scopes, status and email are never touched.

## 7\. Response DTO and field semantics

The data is the Get Bank User data (3.5.3.27 section 7: userId, names, email, phone, roles, organisationAccess, statusBlock, flags) with one more member.

```typescript
type DataDto = GetBankUserDataDto & {
  changedFields: Array<'firstName' | 'lastName' | 'phone'>; // empty for a no-op
};
interface ResponseDto { httpStatus: 200; message: 'Bank user updated'; traceId: string; data: DataDto; meta: { evaluatedAt: string } }
```

## 8\. Success JSON

Response header: `ETag: "ba1.<new version>"`. Body as 3.5.3.27 section 8 with the new values, `"message": "Bank user updated"` and `"changedFields": ["firstName", "phone"]`.

## 9\. Concurrency, transaction and replay

One SQL unit of work: the user's security gate, then the update with a compare-and-set on the contact version. The ba1. ETag changes with the contact, so a second submit of the same form is 412/4202. No replay record.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: bad ids, malformed If-Match, empty body, blank or over-long name, half a phone pair or impossible number, unknown property, query present |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 2008 | 403 | Operation not permitted | Reused: no USER.UPDATE, tenantId not the caller's bank |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused |
| 3001 | 404 | User not found | Reused: absent, other bank, internal or outside the cohort |
| 3023 | 409 | User update is not permitted in the current state | Reused: the user is PENDING or DELETED |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused |
| 4200 | 503 | Bank workspace is not ready | Decision BA2 |
| 4201 | 428 | Required bank administration request precondition is missing | Missing If-Match |
| 4202 | 412 | Bank administration state changed; refresh and retry | Stale If-Match |
| 4204 | 429 | Bank administration rate limit exceeded | With Retry-After |
| 4205 | 503 | Bank administration temporarily unavailable | Tenant schema or contact port unavailable |

No new appCode on this page.

## 11\. Error JSON examples

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"3023","message":"User update is not permitted in the current state","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

```json
{"httpStatus":412,"httpError":"Precondition Failed","appCode":"4202","message":"Bank administration state changed; refresh and retry","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

All other errors use the standard envelope of 3.5.3.27 section 11.

## 12\. Rate limits and payload bounds

Bank mutation budget, own bucket users.update; 429/4204 with Retry-After. Body limited to the four fields.

## 13\. Audit, notification and PII

The contact port writes the USER\_UPDATED audit event in the same transaction. No notification. Names and phone are confidential contact data and are never logged.

## 14\. Frontend behaviour

Offer Edit when canEdit is true. Send the ETag read from Get Bank User in If-Match and only the changed fields. On 412 re-fetch and show the current values; on 409/3023 close the form and refresh the drawer; on 3001 close the drawer and refresh the list. Keep the returned ETag for the next action.

## 15\. Acceptance tests

Name only, phone only, all fields, a no-op (empty changedFields, same ETag); email or unknown property 400; half a phone pair; missing, malformed and stale If-Match; PENDING and DELETED target 3023; other-bank, internal and absent users 3001; caller without USER.UPDATE 2008; Super Admin any bank; tenant not ACTIVE or schema not READY; quota; the ETag changes after an edit.

## 16\. Release dependencies and references

Identity contact port (contact version compare-and-set), Get Bank User (3.5.3.27) for the ETag. References: 3.5.3.27 Get Bank User [[3.5.3.27. Get Bank User API Specification]], 3.5.2.30 Update Bank User Access, 3.5.3 User Management API Index [[3.5.3. User Management API Index]].
