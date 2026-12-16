---
pageId: "153845808"
title: "3.5.2.30. Update Bank User Access API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-05T18:53:36.930Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153845808/3.5.2.30.+Update+Bank+User+Access+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.30. Update Bank User Access API Specification

**BUILT 2026-12-05 - local validation only. Approved design 2026-11-23 (PO), amended by the PO rulings D1 to D5 of 2026-12-05.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation (done 2026-11-23 for 1093-1110, 2027-2040, 3032-3045 and 4200-4229). Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17). As built in Tenant Management, five points differ from the original design: (1) the bank workspace must be READY on every call; (2) the rate-limit bucket answers 429/4204, not 2021; (3) the last-HR-Admin guard is made in Tenant Management, not Authorization; (4) a removal is authorised by the entry permission USER.UPDATE, with no separate revoke check; (5) no audit purpose marker BANK\_USER\_ACCESS\_UPDATE is added. Record: docs/decisions/2026-12-05-bank-user-access-and-profile.md.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.2.30 Update Bank User Access |
| Method / path | PUT /api/v1/tenants/{tenantId}/users/{userId}/access |
| Exposure | PUBLIC HTTP |
| Owner | Tenant Management (route, bank gate, locks, regions and branches, the last-HR-Admin guard), with Authorization behind the in-process port BANK\_USER\_ACCESS\_WRITER (plan, then apply: assignments, scopes, delegation); the tenant hierarchy validates region and branch ids; User Management (3.5.3.27) returns the ba1. bank user access version |
| Consumer | Bank HR Admin web application, Edit Access form on the user drawer |
| Status | BUILT (2026-12-05, local validation only: unit and end-to-end tests on SQL Server; not pushed or deployed). See the 3.5.2.30 row of the 3.5.2 RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]) |

Replaces the complete bank role and scope plan of one user of this bank with the plan in the body. Roles and scopes missing from the body are revoked, new ones are created, and identical ones are left untouched. It composes the existing Authorization lifecycle commands (create assignment 3.5.2.15, add scope 3.5.2.20, revoke assignment 3.5.2.18, revoke scope 3.5.2.21) in one transaction instead of making the screen call them one by one. Contact data, status and invitations are not changed here.

## 2\. Authentication, permission and scope

| Check | Rule |
| --- | --- |
| Session | Bearer access token, valid unrestricted Identity session; current Authorization authoritative (503/2020) |
| Permission | USER.UPDATE at the TENANT scope of {tenantId}; for every role or scope added, USER.UPDATE covered by an ACTIVE delegation rule (RoleAssignmentValidator.authorizeDelegation, PO D2) (BANK\_HR\_HEAD to the target role with SAME\_TENANT; SUPER\_ADMIN with ANY\_SCOPE); a removal needs no rule beyond the entry permission USER.UPDATE. Missing any is 403/2008. |
| tenantId rule (BA1) | Caller's own bank only (403/2008, no disclosure); Super Admin any bank, unknown 404/4001 |
| Tenant gate (BA2) | Bank ACTIVE (403/4002); tenant schema READY on every call (503/4200) |
| Fresh MFA | Required: 403/2009. The step-up requirement of the permissions is satisfied by the same fresh MFA. |
| Protected-role rules | The caller cannot change their own access (403/2008); a plan that would leave the bank without an ACTIVE BANK\_HR\_HEAD is 409/2019 (the anti-lockout rule of 3.5.2.5, 3.5.2.6 and 3.5.2.20 applied to the bank). Super Admin is not a bank role and can never be placed here. |

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Optional UUID; returned as traceId |
| Content-Type | application/json; malformed JSON is 400/0001 |
| If-Match | Required strong quoted ba1. ETag from 3.5.3.27 (BA5; not the um1. or um2. ETag of the Sales user routes). Missing is 428/4201; malformed, weak, wildcard, list or repeated is 400/0001; stale is 412/4202. Read after the permission, MFA and protected-role checks, so lost authority is 403 and never 412, and checked before an exact no-op is recognised. |
| Idempotency-Key | Not required: the PUT replaces state and the ETag makes a retry safe (a retry after success is 412) |
| Response | Cache-Control: no-store; ETag (new, or current for a no-op); Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} and {userId} strict UUIDs. No query parameters. Unknown or repeated body fields are 400/0001.

```typescript
type BankAssignmentInput =
  | { roleCode: 'BANK_HR_HEAD' | 'BANK_TECH_ADMIN' | 'BANK_BOARD_DIRECTOR' | 'BANK_AUDITOR'; scopeType: 'TENANT' }
  | { roleCode: 'BANK_REGIONAL_MANAGER'; scopeType: 'REGION'; regionIds: string[] }   // 1-20 distinct
  | { roleCode: 'BANK_BRANCH_MANAGER'; scopeType: 'BRANCH'; branchIds: string[] };    // 1-20 distinct

type RequestDto = { assignments: BankAssignmentInput[] }; // the complete desired plan, 1-6, one per roleCode
```

The plan is complete: it is the desired final state, not a patch. At least one assignment is required (to remove all access use Delete, the existing deactivate route). BA12 scope per role applies exactly as in 3.5.1.32, including at most 20 scopes per role assignment (more than 20 region or branch ids in one assignment is 422/2027); role combinations are allowed.

## 5\. Request JSON and HTTP example

```http
PUT /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/users/a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002/access
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "ba1.Qm9uZUJhbmtVc2VyRXhhbXBsZUV0YWcwMDAwMDAwMDA"
Content-Type: application/json
```

```json
{
  "assignments": [
    {
      "roleCode": "BANK_BRANCH_MANAGER",
      "scopeType": "BRANCH",
      "branchIds": [
        "3f6a1b92-8d47-4e05-b2c9-7a1e5d304001",
        "3f6a1b92-8d47-4e05-b2c9-7a1e5d304002"
      ]
    }
  ]
}
```

Rahul Kulkarni currently holds BANK\_BRANCH\_MANAGER for BR-001 Shivajinagar and BANK\_AUDITOR; this plan adds BR-002 Kothrud and drops Audit Viewer. Caller: Kavita More (BANK\_HR\_HEAD, Vishwas Bank, TEN-1001).

## 6\. Business rules and processing

1. Guards, restricted-session gate, strict DTO validation, write quota (BA7: 60 per IP and 20 per user per 60 seconds; route bucket users.update-access; an exhausted bucket answers 429/4204).

2. Authorize USER.UPDATE and the assignment permissions against the diff, require fresh MFA, apply the self and protected-role rules, then read If-Match. Existence of the user is decided only after entry authority.

3. Resolve the target inside the bank cohort (an ACTIVE or PENDING user with bank assignments in this tenant). Absent, other-bank or internal is 404/2026 (User not found or unavailable to caller); 2026 is used by this route only (PO D1), and Update Bank User and the reads answer 3001. A DELETED user is 409/2015 (restore first); a user whose lifecycle forbids the change is 409/2015.

4. Validate the plan (shape per role, no duplicates, at most 20 ids per assignment (BA12), role exists and is ACTIVE) as 422/2027, and the ids through the tenant hierarchy port against tn\_<n> (this bank, ACTIVE) as 422/2016 with no disclosure of which id or why.

5. Take the locks (section 9), re-read the current plan and recompute the ba1. version. A different version is 412/4202. Compute the diff: roles added, roles removed, scopes added and removed inside a kept role. An empty diff is an exact no-op: 200, nothing written, current ETag.

6. Apply in one transaction. Added role: a new assignment (ACTIVE for an ACTIVE user; PENDING with the user's invitation as source for a PENDING user) with its scopes. Removed role: revoke the assignment with reason ROLE\_CHANGED. Changed scopes inside a kept role: add scopes (ROLE\_ASSIGNMENT\_SCOPE\_ADDED) and revoke scopes with reason RESPONSIBILITY\_CHANGED; history is kept, nothing is deleted. Validity windows are not inputs (open-ended, as invitations).

7. Write audit and commit, then return the new representation and ETag.

**Effect and sessions.** The change takes effect immediately: every request is authorised against the current assignments (the role and scope data is not baked into the access token), so the user's next request after commit sees the new plan, and a removed scope or role is gone at once. This is the same behaviour as 3.5.2.18 and 3.5.2.21, which revoke grants and explicitly do not touch Identity sessions or credentials. Accordingly this API does not terminate the user's sessions; it does not invalidate the refresh token. Forcing the user to sign in again would need a session-termination call to Identity, which the revocation APIs do not make (see Open items).

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  userId: string;
  status: 'ACTIVE' | 'PENDING';
  roles: Array<{ assignmentId: string; roleCode: BankRoleCode; displayName: string; scopeType: 'TENANT' | 'REGION' | 'BRANCH'; assignmentStatus: 'ACTIVE' | 'PENDING' }>;
  organisationAccess: {
    tenantWide: boolean;
    regions: Array<{ regionId: string; regionCode: string; regionName: string }>;
    branches: Array<{ branchId: string; branchCode: string; branchName: string; regionId: string; regionCode: string }>;
  };
  changes: { rolesAdded: number; rolesRemoved: number; scopesAdded: number; scopesRemoved: number }; // all 0 for a no-op
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

## 8\. Success JSON

Response header: `ETag: "ba1.Rm9sbG93VXBCYW5rVXNlckV0YWcwMDAwMDAwMDA"`

```json
{
  "httpStatus": 200,
  "message": "Bank user access updated",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002",
    "status": "ACTIVE",
    "roles": [
      { "assignmentId": "b6d92f47-1c85-4a3e-9d70-5e8a1b207001", "roleCode": "BANK_BRANCH_MANAGER", "displayName": "Branch Manager", "scopeType": "BRANCH", "assignmentStatus": "ACTIVE" }
    ],
    "organisationAccess": {
      "tenantWide": false,
      "regions": [],
      "branches": [
        { "branchId": "3f6a1b92-8d47-4e05-b2c9-7a1e5d304001", "branchCode": "BR-001", "branchName": "Shivajinagar", "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201001", "regionCode": "REG-01" },
      { "branchId": "3f6a1b92-8d47-4e05-b2c9-7a1e5d304002", "branchCode": "BR-002", "branchName": "Kothrud", "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201001", "regionCode": "REG-01" }
    ],
    "changes": { "rolesAdded": 0, "rolesRemoved": 1, "scopesAdded": 1, "scopesRemoved": 0 }
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED SQL unit of work covers every assignment and scope write, the durable audit handoff and the new version (all shared-schema writes: audit uses the shared outbox). Locks in the 3.3.1.3 order, only the needed subset: the user security gate (target), Shared tenants:lifecycle:<tenantId>, Exclusive tenants:org-structure:<tenantId> (BA9, always taken, even when the old and new plans hold only TENANT scopes, so concurrent region or branch deactivation, import apply and invitations serialise with this write), the last-active-HR-Admin check, made in Tenant Management on the composed cohort under the org-structure lock (PO D3), then Authorization delegation gates (sorted roleId) and the assignment gates (sorted). The mode of each lock is chosen before acquisition and never upgraded; bounded restart if discovery changes the set; no NOLOCK, no provider or network I/O inside SQL. The version is recomputed under lock; a concurrent change makes the second writer 412/4202. A previously read ALLOW is advisory; current authorize() is authoritative. Replay: none by key; a lost response is recovered by re-reading 3.5.3.27 (a retry with the old ETag is 412/4202, with the new ETag a no-op 200).

Version (ba1.) is the one 3.5.3.27 documents (BA5): SHA-256 over canonical user id, Identity contact\_version and status, and the sorted ids and row versions of the user's bank assignments and scopes in this tenant, unpadded base64url.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: DTO, unknown field, malformed or weak If-Match, bad ids, non-bank roleCode |
| 0003 | 413 | Request payload too large | Reused: body above 32 KiB |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 1043 | 403 | Password change required | Reused |
| 1073 | 503 | Authentication validation temporarily unavailable | Reused |
| 2008 | 403 | Operation not permitted | Reused: no permission or delegation, own access, tenantId not the caller's bank |
| 2009 | 403 | Recent MFA assurance required | Reused |
| 2015 | 409 | Requested lifecycle transition cannot be performed. | Reused: target DELETED or otherwise not changeable |
| 2016 | 422 | Requested scope or validity window is not eligible. | Reused: region or branch unknown, in another bank or INACTIVE |
| 2019 | 409 | Protected-role safeguard prevents this change. | Reused: would remove the bank's last ACTIVE BANK\_HR\_HEAD; decided in Tenant Management under the org-structure lock (PO D3) |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused: Authorization, hierarchy port or lock unavailable |
| 2021 | 429 | Authorization request rate limit exceeded | Not returned by this route: its rate-limit bucket answers 4204 (deviation 2) |
| 2026 | 404 | User not found or unavailable to caller. | Reused: absent, other bank or internal target |
| 2027 | 422 | Bank access plan is not valid | NEW (this page): wrong scopeType for the role, duplicate role or id, empty id list, more than 20 ids in one assignment (BA12), role not one of the six or not ACTIVE |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused |
| 4200 | 503 | Bank workspace is not ready | Decision BA2 |
| 4201 | 428 | Required bank administration request precondition is missing | Decision BA5: If-Match missing (not 2025) |
| 4202 | 412 | Bank administration state changed; refresh and retry | Decision BA5: stale ba1. ETag (not um1. / 2014) |
| 4204 | 429 | Bank administration rate limit exceeded | Returned with Retry-After: the route bucket users.update-access is exhausted (instead of 2021). |
| 4205 | 503 | Bank administration temporarily unavailable | A tenant-schema read, the rate limiter or the lock cannot take part; nothing is committed. |

2027 is allocated by this page (Authorization block 2027-2040, collision-checked 2026-11-23); 2028 is allocated by 3.5.2.31. Business denial is 403, dependency outage 503, existence not disclosed before authority. Every returned code is a Swagger appCode enum with one example per status and code.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["If-Match must be a strong ba1. ETag"]}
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

### HTTP 422 / 2016

```json
{"httpStatus":422,"httpError":"Unprocessable Entity","appCode":"2016","message":"Requested scope or validity window is not eligible.","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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

### HTTP 428 / 4201

```json
{"httpStatus":428,"httpError":"Precondition Required","appCode":"4201","message":"Required bank administration request precondition is missing","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 412 / 4202

```json
{"httpStatus":412,"httpError":"Precondition Failed","appCode":"4202","message":"Bank administration state changed; refresh and retry","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

## 12\. Rate limits and payload bounds

The BA7 mutation limits of 60 per IP and 20 per user per 60 seconds in its own bucket (users.update-access), answering 429/4204 with Retry-After. Body 32 KiB, 1-6 assignments, 1-20 ids per assignment, query deadline 10 seconds. A limiter that cannot count is 503/4205, never an allow.

## 13\. Audit, notification and PII

- Existing Authorization events, one per real change, written in the same transaction: ROLE\_ASSIGNED (added role), ROLE\_UNASSIGNED (removed role), ROLE\_ASSIGNMENT\_SCOPE\_ADDED and ROLE\_ASSIGNMENT\_SCOPE\_REVOKED. Resource ids, assignmentIds, roleCodes, tenantId, regionIds, branchIds, reasons and counts only; no purpose marker is added (deviation 5). No names, emails or phones. No new event type. An exact no-op emits nothing.

- Notification: none (no email on an access change). A PENDING user's invitation is not resent.

- PII: no personal data in the request or response beyond ids.

## 14\. Frontend behaviour

Open Edit Access from the drawer (canEdit true), load 3.5.3.27 for the plan and ETag, 3.5.3.26 for regions and branches. Send the full desired plan with If-Match. On 2009 run step-up MFA and retry; on 412 reload the drawer and show what changed; 2019 explains that a bank needs at least one HR Admin; 2016 and 2027 refresh the hierarchy and re-validate the form. After 200 refresh the drawer, the list and the summary. Tell the editor that the change applies from the user's next action; the user is not signed out.

## 15\. Acceptance tests

Add, remove and change roles and scopes in one call; exact no-op (no events, current ETag); stale (412/4202), missing (428/4201), weak and malformed If-Match, and 412/4202 even for a no-op; a um1. ETag is refused as stale or malformed; lost authority is 403 not 412; HR Head of another bank 2008; Super Admin any bank; own access refused; last HR Admin removal 2019; DELETED target 2015; PENDING target keeps PENDING assignments; scopeType mismatch, duplicates, more than 20 ids per assignment and non-bank roles 2027/0001; foreign or INACTIVE ids 2016 without disclosure; concurrent branch deactivation versus update serialises on the org-structure lock (also for TENANT-only plans, which take the lock too); two concurrent updates leave one 412/4202; rollback of any single write leaves the old plan; the target's next request sees the new plan and a removed scope is denied at once; no session is terminated; audit events and no PII; tenant not ACTIVE or schema not READY.

## 16\. Release dependencies and references

Depends on the Authorization commands 3.5.2.15 [[3.5.2.15. Assign Role to User API Specification]], .18 [[3.5.2.18. Revoke Role Assignment API Specification]], .20 [[3.5.2.20. Add Assignment Scope API Specification]], .21 [[3.5.2.21. Revoke Assignment Scope API Specification]] exposed as one transactional application service, the tenant hierarchy adapter, ADR-0070 infrastructure, the ba1. access-plan version from the Authorization read port, a seed of USER.UPDATE at TENANT for BANK\_HR\_HEAD, and the lock-order update on 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]]. References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.5.3.27 Get Bank User [[3.5.3.27. Get Bank User API Specification]], 3.5.1.32 Send Bank User Invitation [[3.5.1.32. Send Bank User Invitation API Specification]], 3.5.2 RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]] (the separate 3.5.13 Bank Administration API Index no longer exists; see the superseded index 152961026 [[(Superseded) Bank Administration API Index]]).

## Open items

- OI-1 (conflicts with the brief): the brief says the user's active sessions must re-authenticate. The existing 3.5.2 revocation APIs (3.5.2.18, 3.5.2.21) explicitly do not touch Identity sessions, and every request is authorised against current assignments, so the change is immediate without it. This page therefore does not terminate sessions. If the PO wants forced re-sign-in, Identity must expose a revoke-all-sessions-of-user port for Authorization to call after commit (the deactivate flow already signs a user out everywhere) and an Identity error code from block 1093-1110 would be needed for its outage.

- OI-2: revoked roles use reason ROLE\_CHANGED and removed scopes RESPONSIBILITY\_CHANGED from the existing controlled lists; confirm no new reason value is wanted. Resolved by the PO on 2026-12-05 (D4): no new reason value.

- OI-3: the full-replacement plan cannot be empty; removing all access is the Delete (deactivate) route.

- OI-4: resolved by the PO (BA5, D3): the access ETag uses the prefix ba1. with 428/4201 and 412/4202, so it never meets the um1. or um2. ETags of the Sales user routes.

- OI-5: own-access edits are refused (403/2008). Confirmed by the PO on 2026-12-05 (D4).
