---
pageId: "154238977"
title: "3.5.4.18. Update Branch API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-05T18:53:16.247Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154238977/3.5.4.18.+Update+Branch+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.18. Update Branch API Specification

**Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation. Governing decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17). Data model: 3.6.4.7.5 Bank Branches [[3.6.4.7.5. Bank Branches]].

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.18 Update Branch |
| Method / path | PATCH /api/v1/tenants/{tenantId}/branches/{branchId} |
| Exposure | PUBLIC HTTP; design only, not implemented |
| Owner | Tenant Management (3.5.4); data in the tenant schema |
| Consumer | Bank workspace, HR Admin, Regions and Branches screen |
| Purpose | Edits a branch's name, address, city and pincode, moves it to another ACTIVE region, and deactivates or reactivates it. The branch code is immutable. A move reports its effect on Regional Manager reach. |

## 2\. Authentication, permission and scope

Bearer access token, current valid unrestricted Identity session. Permission `BANK_ORG_STRUCTURE.MANAGE` (BA3) at the TENANT scope of the bank; BANK\_HR\_HEAD and Super Admin. Current Authorization is authoritative (unavailable 503/2020).

- BA1: tenantId must equal the caller's own bank, else 403/2008; Super Admin with an unknown bank 404/4001. BA2: bank ACTIVE (403/4002) and tenant schema READY (503/4200).

- BA4: setting status to INACTIVE requires fresh MFA (2009 when missing). Edits, moves and reactivation do not.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Existing shared validation or generation |
| Content-Type | application/json |
| If-Match | Required strong quoted br1. ETag (BA5). Missing 428/4201; malformed, weak, wildcard or repeated 400/0001; stale 412/4202 |
| Idempotency-Key | Not used (BA6); exact no-op semantics apply |
| Response | Cache-Control: no-store; ETag of the branch after commit; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} and {branchId} are strict UUIDs. No query parameters. At least one field is required. branchCode and any unknown or repeated field are 400/0001. A request that moves a branch (regionId) and also sets status is rejected with 400/0001: do the move and the status change as two requests (PO ruling, 2026-11-24; the UI sends two calls).

```typescript
type RequestDto = {
  branchName?: string;  // trimmed, 1-150, unique across the bank
  address?: string;     // trimmed, 1-500
  city?: string;        // trimmed, 1-100
  pincode?: string;     // ^[1-9][0-9]{5}$
  regionId?: string;    // UUID of another ACTIVE region of the same bank (a move)
  status?: 'ACTIVE' | 'INACTIVE';
};
```

## 5\. Request JSON and HTTP example

Move BR-002 Kothrud of Vishwas Bank (TEN-1001, schema tn\_1001) from REG-01 Pune Region to REG-05 Pune West Region.

```http
PATCH /api/v1/tenants/5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b/branches/e5f6a7b8-c9d0-4e1f-8a2b-3c4d5e6f7081
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "br1.Wn3Rc7Vb1Xz5Ms9Qa2Ld6Ht0Jf4Gk8Pe1Uy5Ti3Oo2p"
Content-Type: application/json
```

```json
{
  "regionId": "d4e5f6a7-b8c9-4d0e-9f1a-2b3c4d5e6f70"
}
```

Edit example (BR-001 Shivajinagar):

```json
{
  "address": "Plot 12, FC Road, Shivajinagar",
  "pincode": "411005"
}
```

## 6\. Business rules and processing

1. Edge checks, authentication, rate limit, entry authority, tenant gate, schema READY (3.5.4.15 section 6). Status INACTIVE additionally requires fresh MFA (2009).

2. Validate the body; take the Exclusive lock `tenants:org-structure:<tenantId>` (BA9).

3. Load the branch in the tenant schema: absent is 404/4212. Then check If-Match against the current br1. version (428/4201, 412/4202).

4. **Name**: must be unique across the whole bank, case-insensitive; collision is 409/4207.

5. **Move**: the target region must exist (404/4211) and be ACTIVE (409/4210). A move to the current region is a no-op for that field. The branch's BRANCH scopes are unchanged (they point at branch\_id); what changes is which Regional Managers reach it. The response reports the effect (section 7), counted from the shared REGION-scope rows of the source and target regions.

6. **Deactivation**: refused with 409/4208 while any user holds an ACTIVE BRANCH-scoped assignment to the branch. The count is made by the tenant hierarchy port from shared user\_role\_assignment\_scopes (scope\_type BRANCH, branch\_id, status ACTIVE, owning assignment ACTIVE; distinct users) in a separate shared-schema unit of work under the same lock. The refusal lists the affected users in `data` as display name and role only (no user ids), at most 50, with totalAffected and a truncated flag (true when totalAffected exceeds 50). Regional Managers reaching the branch through its region are not blocking: their REGION scope still stands.

7. **Reactivation** is allowed only into an ACTIVE region: if the branch's region is INACTIVE the call is 409/4210.

8. Exact no-op returns 200 with the current representation and ETag, no write and no audit event (If-Match is still checked).

9. Update the row (updated\_by, updated\_at, row\_version) and return the new ETag. The declared tenants.branch\_count is never changed (R2).

## 7\. Response DTO and field semantics

```typescript
type BranchDto = {
  branchId: string; regionId: string; regionCode: string;
  branchCode: string; branchName: string; address: string; city: string; pincode: string;
  status: 'ACTIVE' | 'INACTIVE';
  assignedUserCount: number;   // distinct users with an ACTIVE BRANCH scope on this branch
  createdAt: string; updatedAt: string; // ISO 8601 UTC
};
type RegionMoveDto = {
  fromRegionId: string; fromRegionCode: string;
  toRegionId: string;   toRegionCode: string;
  regionalManagersLosingReach: number;  // distinct users with an ACTIVE REGION scope on the source region
  regionalManagersGainingReach: number; // distinct users with an ACTIVE REGION scope on the target region
};
type DataDto = {
  branch: BranchDto;
  changedFields: ('branchName' | 'address' | 'city' | 'pincode' | 'regionId' | 'status')[];
  regionMove: RegionMoveDto | null; // null unless the branch actually changed region
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
```

The counts are advisory at the time of the call and contain no user identities. A Regional Manager who holds both regions neither loses nor gains reach and is counted in neither figure.

## 8\. Success JSON

```http
HTTP/1.1 200 OK
ETag: "br1.Ds6Fg9Hj2Kl5Zx8Cv1Bn4Mq7We0Rt3Yu6Io9Pa2Sdf4"
```

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "branch": {
      "branchId": "e5f6a7b8-c9d0-4e1f-8a2b-3c4d5e6f7081",
      "regionId": "d4e5f6a7-b8c9-4d0e-9f1a-2b3c4d5e6f70",
      "regionCode": "REG-05",
      "branchCode": "BR-002",
      "branchName": "Kothrud",
      "address": "17, Karve Road, Kothrud",
      "city": "Pune",
      "pincode": "411038",
      "status": "ACTIVE",
      "assignedUserCount": 1,
      "createdAt": "2026-11-24T09:40:22.019Z",
      "updatedAt": "2026-11-24T10:15:09.377Z"
    },
    "changedFields": ["regionId"],
    "regionMove": {
      "fromRegionId": "8a7f1c2e-3d4b-4e5f-9a60-1b2c3d4e5f60",
      "fromRegionCode": "REG-01",
      "toRegionId": "d4e5f6a7-b8c9-4d0e-9f1a-2b3c4d5e6f70",
      "toRegionCode": "REG-05",
      "regionalManagersLosingReach": 1,
      "regionalManagersGainingReach": 1
    }
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED tenant-schema unit of work under the Exclusive lock tenants:org-structure:<tenantId> (BA9), with shared-schema read-only units for the assigned-user and reach counts under the same lock; no cross-schema transaction (ADR-0070). The branch change and its audit row are committed in one transaction on the tenant client: the audit row goes to the audit\_outbox table of the same tenant schema (3.6.4.7.6 audit\_outbox), not to the shared audit outbox, and a batched drainer over all READY schemas forwards it to the shared audit pipeline (BA9). ETag `br1.`: SHA-256 over canonical branchId and row\_version, base64url without padding (3.5.4.0). The target region is read under the lock, so a concurrent region deactivation or branch-scope assignment cannot interleave. A previously displayed assignedUserCount is advisory; the check under the lock is authoritative.

No Idempotency-Key and no receipt for PATCH (BA6): a retry with a stale If-Match is 412/4202; a retry that already matches the stored state with a current ETag is a 200 exact no-op.

## 10\. Error contract

| appCode | HTTP | Exact message | When |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Unclassified failure |
| 0001 | 400 | Validation failed | Bad UUID, JSON, field, empty body, branchCode supplied, move plus status, malformed If-Match |
| 0003 | 413 | Request payload too large | Body over 32 KiB |
| 1020 | 401 | Authenticated session is invalid or expired | Global guard |
| 1043 | 403 | Password change required | Restricted session |
| 1073 | 503 | Authentication validation temporarily unavailable | Identity dependency |
| 2008 | 403 | Operation not permitted | Missing permission or another bank's tenantId |
| 2009 | 403 | Recent MFA assurance required | Deactivation without fresh MFA |
| 2020 | 503 | Authorization operation temporarily unavailable | Authorization dependency |
| 4001 | 404 | Tenant <tenantId> could not be found | Super Admin, unknown bank |
| 4002 | 403 | Access to this organisation is currently disabled. | Bank not ACTIVE |
| 4200 | 503 | Bank workspace is not ready | Schema not READY |
| 4201 | 428 | Required bank administration request precondition is missing | If-Match missing |
| 4202 | 412 | Bank administration state changed; refresh and retry | Stale If-Match |
| 4204 | 429 | Bank administration rate limit exceeded | Counter exhausted |
| 4205 | 503 | Bank administration temporarily unavailable | Limiter, lock, hierarchy-port or shared-unit failure |
| 4207 | 409 | Branch code or name already exists | Rename collides with another branch |
| 4208 | 409 | Region or branch still has assigned users | Deactivation with BRANCH-scoped users |
| 4210 | 409 | Region is inactive | Move target, or reactivation region, is INACTIVE |
| 4211 | 404 | Region not found | Move target regionId absent in this tenant schema |
| 4212 | 404 | Branch not found | branchId absent in this tenant schema |

4203 is not returned. Every returned code is a Swagger appCode enum with one example per status and code.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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

### HTTP 503 / 2020

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"2020","message":"Authorization operation temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 404 / 4001

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"4001","message":"Tenant 5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b could not be found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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

### HTTP 429 / 4204

```json
{"httpStatus":429,"httpError":"Too Many Requests","appCode":"4204","message":"Bank administration rate limit exceeded","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 4205

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"4205","message":"Bank administration temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 409 / 4207

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4207","message":"Branch code or name already exists","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 409 / 4208

data carries totalAffected, the affected users (display name and role only, at most 50, no user ids) and truncated (true when totalAffected exceeds 50).

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4208","message":"Region or branch still has assigned users","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":{"totalAffected":2,"users":[{"displayName":"Asha Kulkarni","role":"Branch Manager"},{"displayName":"R. Menon","role":"Regional Manager"}],"truncated":false}}
```

### HTTP 409 / 4210

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4210","message":"Region is inactive","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 404 / 4211

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"4211","message":"Region not found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 404 / 4212

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"4212","message":"Branch not found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

## 12\. Rate limits and payload bounds

Mutations 60 per IP and 20 per user per 60 seconds, separate per-route bucket (BA7); 429/4204 with Retry-After; limiter failure 503/4205, never an allow. JSON body at most 32 KiB; query deadline 10 seconds (BA8).

## 13\. Audit, notification and PII

Events (resource type TENANT, resource id the tenantId): `BRANCH_UPDATED` for field edits and moves (changed field names, branchId, branchCode, from and to regionId when moved, new version token), `BRANCH_DEACTIVATED` and `BRANCH_REACTIVATED` on status changes. The events are written to the tenant schema's own audit\_outbox (3.6.4.7.6) in the same transaction as the branch change and forwarded to the shared audit pipeline by a batched drainer over all READY schemas. No name, address, city, pincode value, user name or free text. A no-op, a refusal and the reach counts emit nothing extra. The 4208 user list is returned to the authorised caller only and never logged or audited. No notification is sent to affected Regional Managers by this API.

## 14\. Frontend behaviour

Show assignedUserCount before offering deactivation and ask for step-up MFA first. Before a move, warn that Regional Managers of the old region lose reach and those of the new region gain it; after the call display the returned counts. Reactivation is disabled when the region is INACTIVE (reactivate the region first). On 4202 reload the branch and review; on 4208 show the listed users and point to the assignment APIs.

## 15\. Acceptance tests

- Edit name, address, city, pincode (bounds, duplicate name 4207); branchCode in body 0001; move plus status 0001; empty body 0001; exact no-op 200 with no audit.

- Move to an ACTIVE region with correct regionMove counts (including a manager holding both regions); to an INACTIVE region 4210; to an unknown region 4211; BRANCH scopes unchanged after the move.

- Deactivate without MFA 2009; with BRANCH-scoped user 4208 (data lists display name and role, no ids, at most 50 plus totalAffected); with only a Regional Manager of the region, allowed; reactivate into ACTIVE region ok, into INACTIVE region 4210.

- Missing, stale, weak, wildcard, repeated If-Match; unknown branchId 4212; cross-tenant isolation; real SQL race of branch-scope assignment against deactivation; the branch change and its tenant audit\_outbox row commit or roll back together; no names or addresses in Audit.

## 16\. Release dependencies and references

- Needs 3.5.4.15 to 3.5.4.17, the tenant hierarchy port production adapter reading shared user\_role\_assignment\_scopes (today src/modules/authorization UnavailableTenantHierarchyAdapter answers UNAVAILABLE and the counts cannot be produced), BANK\_ORG\_STRUCTURE seeds, the lock-order entry in 3.3.1.3 and the registered audit events.

- Publication is not implementation evidence; local, CI, deployed and provider results are distinct.

- References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.6.4.7.5 Bank Branches [[3.6.4.7.5. Bank Branches]].

## Open items

1. Resolved (PO, 2026-11-24): a move combined with a status change in one PATCH stays rejected with 400/0001; the UI sends two calls.

2. Resolved (PO, 2026-11-24): 4208 returns the user list in data as display name and role (no user ids), at most 50, with totalAffected and truncated (BA10).

3. Recovery between the tenant commit and the audit handoff is resolved (PO, 2026-11-24): the audit row is written to the tenant schema's audit\_outbox in the same transaction (BA9). Settled (PO, 2026-11-24): an unavailable hierarchy port is answered 503/4205; tenant routes use 4205, not 2020.

# Amendment 2026-11-30 (implemented locally; PO rulings)

This section supersedes the status banner at the top of this page: Update Branch is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server); it is not deployed. It wins where it differs from the sections above.

1. **A move realigns the scope rows (PO ruling M1, option A).** The statement that a branch's BRANCH scopes are unchanged by a move is replaced: the shared BRANCH scope rows of the branch are pointed at the new region through the in-process contract BRANCH\_REGION\_REALIGNMENT\_PORT (Authorization owns it), so the hierarchy check keeps resolving them. A Branch Manager keeps the branch; the old region's Regional Manager no longer reaches it; the new region's does. The response regionMove counts the Regional Managers losing and gaining reach (a user holding both regions is counted in neither). The tenant row update and the shared realignment are two transactions (ADR-0070): the realignment runs after the row update and before commit, so a failed realignment rolls the move back, and it is idempotent.

2. **Deactivation** needs fresh MFA (2009) only for a real ACTIVE to INACTIVE change (a repeat on an INACTIVE branch is an exact no-op with no prompt), and is refused with 409/4208 only while an active user is assigned to the branch itself (BRANCH scope). Regional Managers of its region do not block; pending invitees do not block.

3. **Reactivation** needs an ACTIVE region (409/4210) and room under the bank's tier limit: 409/4215 with data {limit, current} (PO 2026-11-30; see 3.5.4.17 and 3.5.4.0.1 section 7). No MFA.

4. A move together with a status change in one request stays 400/0001 (two requests). If-Match presence and syntax and the body are validated before entry authority. Branches are never deleted; the UI offers Deactivate and Reactivate and a Move to another region action.
