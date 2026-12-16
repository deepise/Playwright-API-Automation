---
pageId: "154206209"
title: "3.5.4.17. Create Branch API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-05T18:53:24.045Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154206209/3.5.4.17.+Create+Branch+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.17. Create Branch API Specification

**Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation. Governing decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17). Data model: 3.6.4.7.5 Bank Branches [[3.6.4.7.5. Bank Branches]].

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.17 Create Branch |
| Method / path | POST /api/v1/tenants/{tenantId}/regions/{regionId}/branches |
| Exposure | PUBLIC HTTP; design only, not implemented |
| Owner | Tenant Management (3.5.4); data in the tenant schema |
| Consumer | Bank workspace, HR Admin, Regions and Branches screen |
| Purpose | Creates one ACTIVE branch (for example BR-001 Shivajinagar) inside an ACTIVE region of the bank. Branch Manager BRANCH scopes point at the new branch\_id; a Regional Manager of the region reaches it. |

## 2\. Authentication, permission and scope

Bearer access token, current valid unrestricted Identity session. Permission `BANK_ORG_STRUCTURE.MANAGE` (BA3) at the TENANT scope of the bank; BANK\_HR\_HEAD and Super Admin. Current Authorization is authoritative (unavailable 503/2020). Fresh MFA is not required (BA4).

- BA1: tenantId must equal the caller's own bank, else 403/2008; Super Admin with an unknown bank 404/4001.

- BA2: bank ACTIVE (else 403/4002) and tenant schema READY (else 503/4200).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Existing shared validation or generation |
| Content-Type | application/json; malformed JSON is 400/0001 |
| Idempotency-Key | Required, 1-100 ASCII letters, digits, . \_ : - (BA6); missing or malformed 400/0001 (PO ruling 2026-11-24) |
| If-Match | Not used on create |
| Response | Cache-Control: no-store; ETag (strong, quoted, br1.) and Location on 201; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} and {regionId} are strict UUIDs. No query parameters; unknown, repeated or immutable-owner fields (regionId, status) in the body are 400/0001. The region is taken from the path only.

```typescript
type RequestDto = {
  branchCode: string; // trimmed, uppercased, ^[A-Z0-9_-]{1,30}$ ; immutable
  branchName: string; // trimmed, 1-150 characters; unique across the whole bank
  address: string;    // trimmed, 1-500 characters, street address text
  city: string;       // trimmed, 1-100 characters
  pincode: string;    // exactly six digits, first digit 1-9: ^[1-9][0-9]{5}$
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/tenants/5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b/regions/8a7f1c2e-3d4b-4e5f-9a60-1b2c3d4e5f60/branches
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
Idempotency-Key: branch-create-br001-001
Content-Type: application/json
```

```json
{
  "branchCode": "br-001",
  "branchName": "Shivajinagar",
  "address": "402, Shivajinagar Main Road",
  "city": "Pune",
  "pincode": "411005"
}
```

Vishwas Bank (TEN-1001, schema tn\_1001), region REG-01 Pune Region.

## 6\. Business rules and processing

1. Edge checks, authentication, rate limit, entry authority, tenant gate, schema READY (as in 3.5.4.15 section 6).

2. Validate the body (section 4): all five fields are required; control characters rejected; pincode is syntax only and no address or city is inferred from it (3.6.4.7.5).

3. Take the Exclusive lock `tenants:org-structure:<tenantId>` (BA9).

4. Load the region by regionId in the tenant schema: absent is 404/4211; status INACTIVE is 409/4210 (an INACTIVE region cannot receive new branches).

5. Uniqueness across the whole bank (not per region): branch\_code exact after normalisation and branch\_name case-insensitive. Either collision is 409/4207; unique-index violations raised by a race map to 4207.

6. Insert the branch with status ACTIVE, created\_by and updated\_by the trusted actor id, and create the ETag `br1.` from the canonical branch\_id and row\_version.

The declared No. of Branches (tenants.branch\_count) is not changed or synchronised (PO ruling R2); only the ACTIVE branch count shown on the read pages changes.

## 7\. Response DTO and field semantics

```typescript
type BranchDto = {
  branchId: string;          // UUID, permanent; the value BRANCH scope rows point at
  regionId: string;
  regionCode: string;
  branchCode: string;        // normalised, immutable
  branchName: string;
  address: string;
  city: string;
  pincode: string;
  status: 'ACTIVE' | 'INACTIVE';
  assignedUserCount: number; // integer, see 3.5.4.18
  createdAt: string;         // ISO 8601 UTC
  updatedAt: string;         // ISO 8601 UTC
};
interface ResponseDto { httpStatus: 201; message: string; traceId: string; data: BranchDto; }
```

201 Created with `Location: /api/v1/tenants/{tenantId}/branches/{branchId}` and the response ETag.

## 8\. Success JSON

```http
HTTP/1.1 201 Created
ETag: "br1.Hk2N9pQ7sT1vXy4Zb6Cd8Ef0Gj3Lm5Rt7Uw9Ax2Bc4D"
Location: /api/v1/tenants/5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b/branches/c3d4e5f6-a7b8-4c9d-8e0f-1a2b3c4d5e6f
```

```json
{
  "httpStatus": 201,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "branchId": "c3d4e5f6-a7b8-4c9d-8e0f-1a2b3c4d5e6f",
    "regionId": "8a7f1c2e-3d4b-4e5f-9a60-1b2c3d4e5f60",
    "regionCode": "REG-01",
    "branchCode": "BR-001",
    "branchName": "Shivajinagar",
    "address": "402, Shivajinagar Main Road",
    "city": "Pune",
    "pincode": "411005",
    "status": "ACTIVE",
    "assignedUserCount": 0,
    "createdAt": "2026-11-24T09:31:18.527Z",
    "updatedAt": "2026-11-24T09:31:18.527Z"
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED tenant-schema unit of work under the Exclusive lock tenants:org-structure:<tenantId> (BA9). The region is read under the lock so a concurrent region deactivation cannot interleave (a branch cannot be created in a region being deactivated). No distributed transaction (ADR-0070): the branch row, its audit row (audit\_outbox of the tenant schema, 3.6.4.7.6 audit\_outbox) and its idempotency receipt (idempotency\_receipts of the tenant schema, 3.6.4.7.7 idempotency\_receipts) are written in the same transaction on the tenant client. A batched drainer over all READY schemas forwards the audit rows to the shared audit pipeline (BA9).

**Idempotency (BA6).** Required Idempotency-Key; receipt in the idempotency\_receipts table of the tenant schema (3.6.4.7.7), written in the same transaction as the data on the tenant client, expiring after 24 hours. A receipt is keyed by actor, operation and Idempotency-Key (stored as SHA-256 values); the target region and tenant are part of the request fingerprint, not of the key. Fingerprint: SHA-256 of the canonical operation, lower-cased ids and the normalised body. The same key with the same fingerprint replays the original safe response and recorded ETag after current authority is rechecked, with no new row or audit; the same key with a different fingerprint is 409/4203. The receipt holds only the safe response (business data: codes, names, address text; no personal data).

## 10\. Error contract

| appCode | HTTP | Exact message | When |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Unclassified failure |
| 0001 | 400 | Validation failed | Bad UUID, JSON, field format, missing or malformed Idempotency-Key |
| 0003 | 413 | Request payload too large | Body over 32 KiB |
| 1020 | 401 | Authenticated session is invalid or expired | Global guard |
| 1043 | 403 | Password change required | Restricted session |
| 1073 | 503 | Authentication validation temporarily unavailable | Identity dependency |
| 2008 | 403 | Operation not permitted | Missing permission or another bank's tenantId |
| 2020 | 503 | Authorization operation temporarily unavailable | Authorization dependency |
| 4001 | 404 | Tenant <tenantId> could not be found | Super Admin, unknown bank |
| 4002 | 403 | Access to this organisation is currently disabled. | Bank not ACTIVE |
| 4200 | 503 | Bank workspace is not ready | Schema not READY |
| 4203 | 409 | Bank administration idempotency key conflicts with an earlier request | Same key, different fingerprint |
| 4204 | 429 | Bank administration rate limit exceeded | Counter exhausted |
| 4205 | 503 | Bank administration temporarily unavailable | Limiter, lock or tenant-schema unit failure |
| 4207 | 409 | Branch code or name already exists | Duplicate branch\_code or branch\_name in the bank |
| 4210 | 409 | Region is inactive | Target region is INACTIVE |
| 4211 | 404 | Region not found | regionId absent in this tenant schema |

4201 and 4202 are not returned (no If-Match). Every returned code is a Swagger appCode enum with one example per status and code.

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

### HTTP 409 / 4203

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4203","message":"Bank administration idempotency key conflicts with an earlier request","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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

### HTTP 409 / 4210

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4210","message":"Region is inactive","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 404 / 4211

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"4211","message":"Region not found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

## 12\. Rate limits and payload bounds

Mutations 60 per IP and 20 per user per 60 seconds, separate per-route bucket (BA7); 429/4204 with Retry-After; limiter failure 503/4205, never an allow. JSON body at most 32 KiB; query deadline 10 seconds (BA8).

## 13\. Audit, notification and PII

Audit event `BRANCH_CREATED` (resource type TENANT, resource id the tenantId) with branchId, branchCode, regionId and the new version token only, written to the tenant schema's audit\_outbox (3.6.4.7.6) in the same transaction as the branch row and forwarded to the shared audit pipeline by a batched drainer. No branch name, address, city or free text in Audit or logs (business data, not PII, but the decisions page limits events to ids, codes, field names, counts and versions). Replays and refusals emit nothing. No notification.

## 14\. Frontend behaviour

Add Branch is offered inside an ACTIVE region; hide it for INACTIVE regions and still handle 4210 (state may have changed). Show a pincode format hint, not a lookup. Reuse the Idempotency-Key only for a retry of the same submit. 4207 maps to code or name field errors; 4211 refreshes the region list. Do not touch the declared branch count; the read page shows declared versus ACTIVE branches as a notice.

## 15\. Acceptance tests

- HR Head and Super Admin allowed; other roles and other banks 2008; 4001, 4002, 4200 gates.

- Field bounds: code 31 chars, name 151, address 501, city 101, pincode 5 and 7 digits, leading 0, non-digits; unknown field; regionId in body.

- Duplicate code and duplicate name across different regions both 4207; same code in a second tenant schema allowed.

- INACTIVE region 4210; unknown region 4211; region deactivation racing branch creation on real SQL.

- Replay, key conflict, concurrent same-key requests, branch row, tenant audit\_outbox row and tenant idempotency\_receipts row committed or rolled back together, no names or addresses in Audit, rate limit and limiter failure.

## 16\. Release dependencies and references

- Needs 3.5.4.15/16 (regions), tenant migration 0001, BANK\_ORG\_STRUCTURE seeds, the lock-order entry in 3.3.1.3 and the registered BRANCH\_CREATED audit event.

- Publication is not implementation evidence; local, CI, deployed and provider results are distinct.

- References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.6.4.7.5 Bank Branches [[3.6.4.7.5. Bank Branches]].

## Open items

1. Settled (PO, 2026-11-24): a missing or malformed Idempotency-Key is answered 400/0001, on this route and on every route that requires the key.

2. Resolved (PO, 2026-11-24): the audit row and the idempotency receipt are written in the tenant schema in the same transaction as the data (BA6, BA9), so the tenant-commit and shared-handoff gap no longer exists.

# Amendment 2026-11-30 (implemented locally; PO rulings)

This section supersedes the status banner at the top of this page: Create Branch is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server); it is not deployed. It wins where it differs from the sections above.

1. **New error 409/4215 "Branch limit for the bank's tier reached"** with data {limit, current}. The bank's ACTIVE branches may not exceed max\_branches of its frozen tier rule (no maximum means no limit; a bank without a tier rule is an internal error, never unlimited). Only ACTIVE branches count; the check runs under the org-structure lock after the uniqueness check. Allocated by the PO on 2026-11-30 (3.5.4.0.1, section 7).

2. **Order of refusals** in the tenant transaction: 4211 (region not found, including a region of another bank), 4210 (region INACTIVE), 4207 (code or name used by any branch of the bank, active or inactive, in any region), 4215 (tier limit).

3. **No Location header** (PO 2026-11-26, D5). The pincode is six digits with the first digit 1-9. The Idempotency-Key and body are validated before entry authority.

4. Branches are never deleted; see 3.5.4.18. The declared tenants.branch\_count is no longer shown as editable: Bank Details shows the number of ACTIVE branches (3.5.4.0.1, BA16).
