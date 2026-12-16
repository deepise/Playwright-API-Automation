---
pageId: "153354262"
title: "3.5.4.15. Create Region API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-05T18:53:05.925Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153354262/3.5.4.15.+Create+Region+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.15. Create Region API Specification

**Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation. Governing decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17). Data model: 3.6.4.7.4 Bank Regions [[3.6.4.7.4. Bank Regions]].

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.15 Create Region |
| Method / path | POST /api/v1/tenants/{tenantId}/regions |
| Exposure | PUBLIC HTTP; design only, not implemented |
| Owner | Tenant Management (3.5.4); data in the tenant schema (3.6.4.7) |
| Consumer | Bank workspace, HR Admin, Regions and Branches screen |
| Purpose | Creates one ACTIVE region (for example REG-01 Pune Region) in the bank's own tenant schema. Regions are later referenced by Regional Manager REGION scopes and by branches. |

## 2\. Authentication, permission and scope

Bearer access token, current valid unrestricted Identity session. Permission `BANK_ORG_STRUCTURE.MANAGE` (BA3) checked at the TENANT scope of the requested bank; granted to BANK\_HR\_HEAD and Super Admin (PLATFORM scope). Current Authorization is authoritative; unavailable is 503/2020. Fresh MFA is not required (BA4).

- BA1: a bank user's {tenantId} must equal the bank in their own TENANT-scoped assignments; any other tenantId is 403/2008 and existence is never disclosed. A Super Admin names any bank; an unknown id is 404/4001.

- BA2: the bank must be ACTIVE (PROSPECT or INACTIVE is 403/4002) and its tenant\_schemas.status must be READY (otherwise 503/4200).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Existing shared validation or generation |
| Content-Type | application/json; malformed JSON is 400/0001 |
| Idempotency-Key | Required, 1-100 ASCII letters, digits, . \_ : - (BA6). Missing or malformed is 400/0001 (PO ruling 2026-11-24) |
| If-Match | Not used on create; a supplied If-Match is ignored |
| Response | Cache-Control: no-store; ETag (strong, quoted, rg1.) and Location on 201; Retry-After on 429; shared CORS exposes ETag and Location |

## 4\. Path, query and request DTO

{tenantId} is a strict UUID. No query parameters; any query parameter, unknown or repeated body field is rejected with 400/0001. A GET-style body is not applicable.

```typescript
type RequestDto = {
  regionCode: string; // trimmed, uppercased, ^[A-Z0-9_-]{1,30}$ ; immutable after creation
  regionName: string; // trimmed, 1-150 characters, no control characters
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/tenants/5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b/regions
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
Idempotency-Key: region-create-reg01-001
Content-Type: application/json
```

```json
{
  "regionCode": "reg-01",
  "regionName": "Pune Region"
}
```

Vishwas Bank (TEN-1001, schema tn\_1001). The code is normalised to REG-01 before validation and storage.

## 6\. Business rules and processing

1. Edge checks: body size (32 KiB, BA8) and JSON syntax; authentication; per-route rate limit; then entry authority (BA1, BA3), tenant gate (BA2) and schema READY (BA2). Resource existence is not disclosed before entry authority.

2. Validate the body: regionCode matches ^\[A-Z0-9\_-\]{1,30}$ after trim and uppercase; regionName is 1-150 characters after trim (internal whitespace is kept, control characters are rejected). Both are required.

3. Take the Exclusive application lock `tenants:org-structure:<tenantId>` (BA9), lower-cased id.

4. Check uniqueness inside the tenant schema: region\_code is unique (exact, after normalisation) and region\_name is unique, case-insensitive under the database collation. Either collision is 409/4206. The unique indexes UX\_regions\_code and UX\_regions\_name are the final guard; a unique-index violation raised by a race is also 4206.

5. Insert the region with status ACTIVE, created\_by and updated\_by set to the trusted actor id. Regions have no parent and no further fields.

6. Create the ETag `rg1.` from the canonical region\_id and row\_version.

## 7\. Response DTO and field semantics

```typescript
type RegionDto = {
  regionId: string;          // UUID, permanent; the value REGION scope rows point at
  regionCode: string;        // normalised, immutable
  regionName: string;
  status: 'ACTIVE' | 'INACTIVE';
  activeBranchCount: number; // integer
  assignedUserCount: number; // integer, see 3.5.4.16
  createdAt: string;         // ISO 8601 UTC
  updatedAt: string;         // ISO 8601 UTC
};
interface ResponseDto { httpStatus: 201; message: string; traceId: string; data: RegionDto; }
```

The HTTP status is 201 Created with `Location: /api/v1/tenants/{tenantId}/regions/{regionId}` and the response ETag. The declared tenants.branch\_count is never touched.

## 8\. Success JSON

```http
HTTP/1.1 201 Created
ETag: "rg1.q3Zr1X0mN8e5Vb2cT7yKp4HdLw9sGfJ6uA1oE3iR5xM"
Location: /api/v1/tenants/5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b/regions/8a7f1c2e-3d4b-4e5f-9a60-1b2c3d4e5f60
```

```json
{
  "httpStatus": 201,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "regionId": "8a7f1c2e-3d4b-4e5f-9a60-1b2c3d4e5f60",
    "regionCode": "REG-01",
    "regionName": "Pune Region",
    "status": "ACTIVE",
    "activeBranchCount": 0,
    "assignedUserCount": 0,
    "createdAt": "2026-11-24T09:12:41.208Z",
    "updatedAt": "2026-11-24T09:12:41.208Z"
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED tenant-schema unit of work, on the tenant client, under the Exclusive lock tenants:org-structure:<tenantId> (BA9; rank 4 of 15 in the canonical lock order of 3.3.1.3, immediately after tenants:lifecycle:<tenantId>). No distributed transaction (ADR-0070) is needed: the region insert, its audit row in the tenant schema's audit\_outbox (3.6.4.7.6) and the idempotency receipt in the tenant schema's idempotency\_receipts (3.6.4.7.7) are written in the same transaction and commit or roll back together. A batched drainer over all READY tenant schemas forwards the audit rows to the shared audit pipeline. No NOLOCK, no dirty reads, no provider or network I/O inside the transaction.

**Idempotency (BA6).** Idempotency-Key is required. The receipt is stored in the idempotency\_receipts table of the bank's tenant schema (3.6.4.7.7), in the same transaction as the region, and expires after 24 hours. It is keyed by actor, operation and Idempotency-Key (SHA-256 of those values); the target tenant is part of the request fingerprint, not of the key. The fingerprint is the SHA-256 of the canonical operation, normalised target (ids lower-cased) and the normalised body (regionCode already uppercased). The same key with the same fingerprint replays the original safe response (status, body and recorded ETag, never today's ETag) after current authority is rechecked, with no new row and no new audit event. The same key with a different fingerprint is 409/4203. The receipt holds only the safe response; regionName is business data and may be present, no emails, names of people or phone numbers exist on this page. A refusal or failure rolls the whole transaction back, so a false receipt is never recorded.

Two concurrent creates of the same code serialise on the lock; the second sees 4206 (or the replay when the key is the same).

## 10\. Error contract

| appCode | HTTP | Exact message | When |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Unclassified failure |
| 0001 | 400 | Validation failed | Bad UUID, JSON, field, missing or malformed Idempotency-Key, unknown field or query |
| 0003 | 413 | Request payload too large | Body over 32 KiB |
| 1020 | 401 | Authenticated session is invalid or expired | Global guard |
| 1043 | 403 | Password change required | Restricted session |
| 1073 | 503 | Authentication validation temporarily unavailable | Identity dependency |
| 2008 | 403 | Operation not permitted | Missing BANK\_ORG\_STRUCTURE.MANAGE or another bank's tenantId (BA1) |
| 2020 | 503 | Authorization operation temporarily unavailable | Authorization dependency |
| 4001 | 404 | Tenant <tenantId> could not be found | Super Admin names an unknown bank (existing code) |
| 4002 | 403 | Access to this organisation is currently disabled. | Bank PROSPECT or INACTIVE (existing code) |
| 4200 | 503 | Bank workspace is not ready | tenant\_schemas.status is not READY |
| 4203 | 409 | Bank administration idempotency key conflicts with an earlier request | Same key, different fingerprint |
| 4204 | 429 | Bank administration rate limit exceeded | Counter exhausted; Retry-After |
| 4205 | 503 | Bank administration temporarily unavailable | Limiter, lock, tenant-schema receipt or audit write failure; never an allow |
| 4206 | 409 | Region code or name already exists | Duplicate region\_code or region\_name |

A business permission denial is 403 and temporary dependencies are 503. Every returned code is documented as a Swagger appCode enum with one example per status and code. 4201 and 4202 are not returned: create has no If-Match.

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

### HTTP 409 / 4206

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4206","message":"Region code or name already exists","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

## 12\. Rate limits and payload bounds

Module SQL counters (BA7): mutations 60 per IP and 20 per user per 60 seconds, in a separate per-route bucket. 429/4204 carries Retry-After. Limiter failure is 503/4205, never an allow. JSON body at most 32 KiB (BA8), query deadline 10 seconds.

## 13\. Audit, notification and PII

Audit event `REGION_CREATED` (resource type TENANT, resource id the tenantId) is written to the audit\_outbox table of the bank's tenant schema (3.6.4.7.6), in the same transaction as the region (BA9), with the regionId, regionCode and the new version token only; no names, emails, phones or free text. A batched drainer over all READY schemas forwards it to the shared audit pipeline. An exact replay emits nothing new. A refused or failed request emits no REGION\_CREATED. No notification is sent. Region names and codes are business data, not PII; they are not written to logs beyond the id and code.

## 14\. Frontend behaviour

The Add Region form sends one call per submit and reuses its Idempotency-Key for a network retry of the same submit (a new key for a changed form). Show the generated region in the list (3.5.4.14) and keep the returned ETag for later edits. 4206 maps to a field error on code or name; 4200 and 4205 show a retryable workspace-unavailable message; never show success before the 201.

## 15\. Acceptance tests

- HR Head and Super Admin allowed; Tech Admin, Board Director, Auditor and a user of another bank refused 403/2008; Super Admin with unknown tenant 404/4001; PROSPECT or INACTIVE bank 403/4002; registry not READY 503/4200.

- Code normalisation (reg-01 stored REG-01), invalid characters, 31-character code, blank and 151-character name, unknown field, missing Idempotency-Key.

- Duplicate code and duplicate name (case-insensitive) both 4206; two concurrent creates of one code on real SQL: one 201, one 4206.

- Exact replay returns the original 201 and ETag with no second row or audit; same key with a different body 4203.

- Cross-tenant isolation: two tenant schemas may both hold REG-01. Audit contains no names. Rate limit and limiter-failure tests.

## 16\. Release dependencies and references

- Needs the tenant schema registry and migration 0001 (3.6.4.7.1, 3.6.4.7.2), the tenant audit\_outbox (3.6.4.7.6) and idempotency\_receipts (3.6.4.7.7) tables, the BANK\_ORG\_STRUCTURE permission seeds (3.7.x extension page), the lock-order entry in 3.3.1.3 and the registered audit event.

- Local validation, GitHub CI, deployed migrations and provider evidence are distinct; publication of this page is not implementation evidence.

- References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.6.4.7 Tenant Schema Data Model [[3.6.4.7. Tenant Schema Data Model]], 3.6.4.7.4 Bank Regions [[3.6.4.7.4. Bank Regions]].

## Open items

1. Settled (PO, 2026-11-24): a missing or malformed Idempotency-Key is answered 400/0001, on this route and on every route that requires the key.

2. Settled (PO, 2026-11-24): the earlier window between a tenant-schema commit and a shared-schema Audit handoff and receipt no longer exists, because the audit row and the receipt are written in the tenant schema in the same transaction as the region (3.5.4.0.1 BA6 and BA9). A retry with the same key after a failure replays or re-executes cleanly and does not answer 4206 for its own earlier success.

# Amendment 2026-11-30 (implemented locally; PO rulings)

This section supersedes the status banner at the top of this page: Create Region is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server); it is not deployed. It wins where it differs from the sections above.

1. **No Location header** on the 201 (PO ruling 2026-11-26, D5): no region read route exists to point at. The ETag header (rg1.) is returned.

2. **Order.** The Idempotency-Key (missing or malformed is 400/0001) and the body are validated before entry authority; then the per-route rate limit, entry authority, tenant gate and schema READY. An exact replay re-checks authority and returns the original 201 and ETag with no new row and no audit event.

3. **Existing code.** A code or name already used by any region, ACTIVE or INACTIVE, is 409/4206; a single create is never silently skipped (PO 2026-11-30). A region can be created without any branch.

4. Regions are never deleted; see 3.5.4.16 for deactivation and reactivation.
