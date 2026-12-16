---
pageId: "154140673"
title: "3.5.4.16. Update Region API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-05T18:53:49.953Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154140673/3.5.4.16.+Update+Region+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.16. Update Region API Specification

**Approved design - 2026-11-23 (PO); implemented and tested locally 2026-11-30 (feat/bank-admin-hr; not deployed).** The amendment at the end of this page (PO rulings of 2026-11-30) wins where it differs. Publication is not CI or deployment evidence. Governing decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17, section 7). Data model: 3.6.4.7.4 Bank Regions [[3.6.4.7.4. Bank Regions]].

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.16 Update Region |
| Method / path | PATCH /api/v1/tenants/{tenantId}/regions/{regionId} |
| Exposure | PUBLIC HTTP; design only, not implemented |
| Owner | Tenant Management (3.5.4); data in the tenant schema |
| Consumer | Bank workspace, HR Admin, Regions and Branches screen |
| Purpose | Renames a region (the code is immutable) and/or changes its status between ACTIVE and INACTIVE. Deactivation is refused while users are assigned and needs fresh MFA; reactivation is allowed. |

## 2\. Authentication, permission and scope

Bearer access token, current valid unrestricted Identity session. Permission `BANK_ORG_STRUCTURE.MANAGE` (BA3) at the TENANT scope of the bank; BANK\_HR\_HEAD and Super Admin. Current Authorization is authoritative (unavailable 503/2020).

- BA1: tenantId must equal the caller's own bank, else 403/2008; Super Admin with an unknown bank 404/4001.

- BA2: bank ACTIVE (else 403/4002) and tenant schema READY (else 503/4200).

- BA4: a request that sets status to INACTIVE requires fresh MFA (2009 when missing). Rename and reactivation do not.

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Existing shared validation or generation |
| Content-Type | application/json; application/merge-patch+json is not accepted |
| If-Match | Required strong quoted rg1. ETag (BA5). Missing 428/4201; malformed, weak, wildcard or repeated 400/0001; stale 412/4202 |
| Idempotency-Key | Not used; PATCH relies on If-Match and exact no-op semantics (BA6) |
| Response | Cache-Control: no-store; ETag of the region after commit; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} and {regionId} are strict UUIDs. No query parameters. At least one of regionName or status is required. regionCode (or any other field, including regionId) in the body is rejected with 400/0001 because the code is immutable. Unknown or repeated fields are 400/0001.

```typescript
type RequestDto = {
  regionName?: string;            // trimmed, 1-150 characters
  status?: 'ACTIVE' | 'INACTIVE';
};
```

## 5\. Request JSON and HTTP example

Deactivate REG-03 Nashik Region of Vishwas Bank (TEN-1001, schema tn\_1001), a region with no assigned users and no ACTIVE branches.

```http
PATCH /api/v1/tenants/5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b/regions/f0a1b2c3-d4e5-4f60-8a71-92b3c4d5e6f7
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "rg1.T5mB8vC1xZ4nQ7wE0rY3uI6oP9aS2dF5gH8jK1lMnoP"
Content-Type: application/json
```

```json
{
  "status": "INACTIVE"
}
```

Rename example (REG-01):

```json
{
  "regionName": "Pune Metropolitan Region"
}
```

## 6\. Business rules and processing

1. Edge checks, authentication, rate limit, entry authority, tenant gate, schema READY (see 3.5.4.15 section 6). A status change to INACTIVE then requires fresh MFA (2009).

2. Validate the body (section 4). Take the Exclusive lock `tenants:org-structure:<tenantId>` (BA9).

3. Load the region by regionId in the tenant schema; absent is 404/4211. Then compare If-Match with the current rg1. version: missing 428/4201, stale 412/4202.

4. Rename: the new name must not belong to another region (case-insensitive); collision is 409/4206. A rename to the same name is not a collision.

5. **Deactivation** (ACTIVE to INACTIVE): refused with 409/4208 while any user holds an ACTIVE role assignment scoped to the region (REGION scope) or to a branch of it (BRANCH scope). The count is made by the tenant hierarchy port from the shared user\_role\_assignment\_scopes rows (scope\_type REGION with region\_id, or BRANCH with a branch\_id of this region, status ACTIVE, and the owning assignment ACTIVE), in a separate shared-schema unit of work under the same application lock; distinct users are counted. The 4208 response data lists the affected users as display name and role only (no user ids), at most 50, with totalAffected and a truncated flag (true when totalAffected exceeds 50); the total is also available as assignedUserCount on 3.5.4.14. Deactivation also requires all branches of the region to be INACTIVE or already moved to another region; it never cascades silently. A region that still has ACTIVE branches is refused with 409/4214 Region still has active branches.

6. **Reactivation** (INACTIVE to ACTIVE) is allowed and needs no MFA. It does not reactivate branches.

7. Exact no-op (same name, same status after normalisation) returns 200 with the current representation and ETag, no write and no audit event. If-Match is still checked first.

8. Update the row (updated\_by, updated\_at; row\_version moves) and return the new ETag.

## 7\. Response DTO and field semantics

```typescript
type RegionDto = {
  regionId: string;
  regionCode: string;
  regionName: string;
  status: 'ACTIVE' | 'INACTIVE';
  activeBranchCount: number;
  assignedUserCount: number;
  createdAt: string;   // ISO 8601 UTC
  updatedAt: string;   // ISO 8601 UTC
};
type DataDto = { region: RegionDto; changedFields: ('regionName' | 'status')[]; };
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
```

changedFields is empty on an exact no-op. The declared tenants.branch\_count is never changed.

## 8\. Success JSON

```http
HTTP/1.1 200 OK
ETag: "rg1.Kd4Hs8Lm2Qw6Zx0Cv3Bn7Ma1Pe5Tr9Yu2Io6Gf0Ajk"
```

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "region": {
      "regionId": "f0a1b2c3-d4e5-4f60-8a71-92b3c4d5e6f7",
      "regionCode": "REG-03",
      "regionName": "Nashik Region",
      "status": "INACTIVE",
      "activeBranchCount": 0,
      "assignedUserCount": 0,
      "createdAt": "2026-11-24T09:20:03.114Z",
      "updatedAt": "2026-11-24T10:05:57.642Z"
    },
    "changedFields": ["status"]
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED tenant-schema unit of work under the Exclusive lock tenants:org-structure:<tenantId> (BA9), with a preceding shared-schema read-only unit for the assigned-user count under the same lock; no cross-schema transaction (ADR-0070). The region change and its audit row are committed in one transaction on the tenant client: the audit row goes to the audit\_outbox table of the same tenant schema (3.6.4.7.6 audit\_outbox), not to the shared audit outbox, and a batched drainer over all READY schemas forwards it to the shared audit pipeline (BA9). Strong quoted opaque ETag `rg1.`: SHA-256 over canonical regionId and row\_version, base64url without padding (as in 3.5.4.0). A previously read ALLOW or assignedUserCount is advisory; the check under the lock is authoritative. A status flip racing a role assignment serialises on the same lock (assignment-scope writes take it too).

No Idempotency-Key and no replay receipt for PATCH (BA6): a retry after a lost response carries the old If-Match and receives 412/4202 (the client re-reads), or a 200 exact no-op when the state already matches the request and the ETag was current.

## 10\. Error contract

| appCode | HTTP | Exact message | When |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Unclassified failure |
| 0001 | 400 | Validation failed | Bad UUID, JSON, field, empty body, regionCode supplied, malformed If-Match |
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
| 4206 | 409 | Region code or name already exists | Rename collides with another region |
| 4208 | 409 | Region or branch still has assigned users | Deactivation with assigned users |
| 4214 | 409 | Region still has active branches | Deactivation while the region has ACTIVE branches |
| 4211 | 404 | Region not found | regionId absent in this tenant schema |

4203 is not returned (no Idempotency-Key). A business permission denial is 403, temporary dependencies 503; every returned code is a Swagger appCode enum with one example per status and code.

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

### HTTP 409 / 4206

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4206","message":"Region code or name already exists","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 409 / 4208

data carries totalAffected, the affected users (display name and role only, at most 50, no user ids) and truncated (true when totalAffected exceeds 50).

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4208","message":"Region or branch still has assigned users","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":{"totalAffected":2,"users":[{"displayName":"Asha Kulkarni","role":"Branch Manager"},{"displayName":"R. Menon","role":"Regional Manager"}],"truncated":false}}
```

### HTTP 409 / 4214

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4214","message":"Region still has active branches","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 404 / 4211

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"4211","message":"Region not found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

## 12\. Rate limits and payload bounds

Mutations 60 per IP and 20 per user per 60 seconds in a separate per-route bucket (BA7); 429/4204 with Retry-After; limiter failure 503/4205, never an allow. JSON body at most 32 KiB; query deadline 10 seconds (BA8).

## 13\. Audit, notification and PII

Events (resource type TENANT, resource id the tenantId): `REGION_UPDATED` on a rename, `REGION_DEACTIVATED` on ACTIVE to INACTIVE, `REGION_REACTIVATED` on INACTIVE to ACTIVE; a request that renames and changes status emits both. Each carries regionId, regionCode, changed field names and the new version token only; never the old or new name, user names or free text. The events are written to the tenant schema's own audit\_outbox (3.6.4.7.6) in the same transaction as the region change and forwarded to the shared audit pipeline by a batched drainer over all READY schemas. A no-op, a replay and a refusal emit nothing. The 4208 user list is returned to the authorised caller only and is never written to logs, traces or Audit. No notification.

## 14\. Frontend behaviour

Use assignedUserCount and activeBranchCount from the list (3.5.4.14) to warn before deactivation and to prompt for MFA step-up first. Send If-Match from the last read; on 412/4202 reload and review, never blind retry. On 4208 show the returned users (display name and role, with the total) and tell the HR Admin to reassign or revoke them (the 3.5.2 assignment APIs) before trying again. On 4214 tell the HR Admin to deactivate or move the region's active branches first. A reactivated region does not reactivate its branches.

## 15\. Acceptance tests

- Rename ok; duplicate name 4206; code in body 0001; empty body 0001; exact no-op 200 without audit.

- Deactivate without MFA 2009; with REGION-scoped user 4208 (data lists display name and role, no ids, at most 50 plus totalAffected); with a user scoped to a branch of the region 4208; with ACTIVE branches 409/4214; after branches inactivated or moved and no users, 200.

- Reactivate INACTIVE to ACTIVE without MFA; branches stay INACTIVE.

- Missing, stale, weak, wildcard and repeated If-Match; unknown regionId 4211; cross-tenant regionId 4211 inside own bank and 2008 for another bank.

- Real SQL race: role assignment to the region versus deactivation under tenants:org-structure; the region change and its tenant audit\_outbox row commit or roll back together; hierarchy port unavailable gives 503, never a deactivation.

## 16\. Release dependencies and references

- Needs 3.5.4.15 (regions exist), the tenant hierarchy port production adapter that counts shared user\_role\_assignment\_scopes (today src/modules/authorization UnavailableTenantHierarchyAdapter always answers UNAVAILABLE), the BANK\_ORG\_STRUCTURE seeds and the lock-order entry in 3.3.1.3.

- Publication of this page is not implementation evidence; local, CI, deployed and provider results are reported separately.

- References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.6.4.7.4 Bank Regions [[3.6.4.7.4. Bank Regions]].

## Open items

1. Resolved (PO, 2026-11-24): deactivation refused because the region still has ACTIVE branches is 409/4214 Region still has active branches (3.5.4.0.1).

2. Resolved (PO, 2026-11-24): the 4208 response data lists the affected users as display name and role (no user ids), at most 50, with totalAffected and truncated (BA10).

3. Resolved (PO, 2026-11-24): the audit row is written to the tenant schema's audit\_outbox in the same transaction as the data and forwarded by a batched drainer (BA9), so the tenant-commit and audit-handoff gap no longer exists.

4. Settled (PO, 2026-11-24): when the hierarchy port is unavailable the count cannot be made and this page answers 503/4205; tenant routes use 4205, not 2020.

# Amendment 2026-11-30 (PO rulings after the updated design)

1. **MFA only for a real deactivation.** Fresh MFA (2009) is required only when the request really moves the region from ACTIVE to INACTIVE. A repeat of a deactivation on an INACTIVE region is an exact no-op (200, changedFields empty) with no MFA prompt. Rename and reactivation need none. The check follows the If-Match comparison, so an unknown region is 4211 and a stale version 4202 first.

2. **Order of refusals on deactivation.** 2009, then 409/4214 (the region still has ACTIVE branches), then 409/4208 (an active user is assigned to the region: a Regional Manager of it, or a user scoped to a branch of it). Pending invitees do not block. Authorization unavailable is 503/4205.

3. **Soft lifecycle.** A region is never deleted; Reactivation (INACTIVE to ACTIVE) does not reactivate its branches. The UI shows Deactivate, Show inactive and Reactivate.

4. **Header order.** If-Match presence and syntax (428/4201, 400/0001) and the body (empty body, regionCode, unknown field, invalid status or name: 400/0001) are checked before entry authority; the rate limit then applies; then entry authority, tenant gate and schema READY.

5. **Response.** As specified in section 7; the ETag header is the region's new rg1 version (unchanged on a no-op). A rename together with a status change emits both REGION\_UPDATED and the status event.

6. **Follow-up.** Authorization's own assignment-scope writes do not yet take the lock tenants:org-structure:<tenantId>, so a role assignment racing a deactivation is narrow but not fully excluded (section 9 says they take it). Recorded in docs/decisions/2026-11-30-regions-branches-rulings.md.
