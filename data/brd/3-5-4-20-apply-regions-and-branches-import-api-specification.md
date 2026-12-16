---
pageId: "153976844"
title: "3.5.4.20. Apply Regions and Branches Import API Specification"
spaceKey: "MIDAS"
version: 12
lastModified: "2026-12-05T18:53:06.542Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153976844/3.5.4.20.+Apply+Regions+and+Branches+Import+API+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.20. Apply Regions and Branches Import API Specification

**Approved design - 2026-11-23 (PO). Not implemented.** Publication is not code, migration, seed, CI or deployment evidence. New error allocations require repository-wide collision checks before implementation. Governing decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA4, BA6, BA9, BA10, BA14 to BA17). Data models: 3.6.4.7.4 Bank Regions [[3.6.4.7.4. Bank Regions]], 3.6.4.7.5 Bank Branches [[3.6.4.7.5. Bank Branches]].

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.4.20 Apply Regions and Branches Import |
| Method / path | POST /api/v1/tenants/{tenantId}/regions-branches/import/apply |
| Exposure | PUBLIC HTTP; design only, not implemented |
| Owner | Tenant Management (3.5.4); writes the tenant schema |
| Consumer | Bank workspace, HR Admin, Import Regions and Branches (CSV) dialog, after 3.5.4.19 returned canApply true |
| Purpose | Applies the CSV import: upserts regions and branches by code, inactivates those missing from the file, never deletes, all or nothing. It re-validates the same rows under the org-structure lock and refuses (4209) when anything blocks or the state moved since validation, and refuses with 4214 when the import would deactivate a region that still has active branches. The declared No. of Branches is not changed. |

## 2\. Authentication, permission and scope

Bearer access token, current valid unrestricted Identity session. Permission `BANK_ORG_STRUCTURE.MANAGE` (BA3) at the TENANT scope of the bank; BANK\_HR\_HEAD and Super Admin. Fresh MFA is required (BA4): 403/2009 when missing. Current Authorization is authoritative (unavailable 503/2020).

- BA1: tenantId must equal the caller's own bank, else 403/2008; Super Admin with an unknown bank 404/4001. BA2: bank ACTIVE (403/4002) and tenant schema READY (503/4200).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Existing shared validation or generation |
| Content-Type | application/json |
| Idempotency-Key | Required, 1-100 ASCII letters, digits, . \_ : - (BA6); missing or malformed 400/0001 (PO ruling 2026-11-24) |
| If-Match | Not used; staleness is detected by validationDigest |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} is a strict UUID. No query parameters; unknown or repeated body fields are 400/0001. The rows are exactly those of 3.5.4.19 (the same seven columns region\_code, region\_name, branch\_code, branch\_name, address, city, pincode, parsed from the CSV by the client; at most 2,000 rows, 1 MiB) plus the digest returned by validate.

```typescript
type ImportRow = {
  region_code: string; region_name: string;
  branch_code: string; branch_name: string;
  address: string; city: string; pincode: string;
};
type RequestDto = {
  validationDigest: string; // the vd1. value returned by 3.5.4.19 for exactly these rows
  rows: ImportRow[];        // 1-2000 rows, in file order, each value a string of at most 1000 characters
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/tenants/5b1c2d3e-4f60-4a71-8b92-0c1d2e3f4a5b/regions-branches/import/apply
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
Idempotency-Key: regions-import-2026-11-24-001
Content-Type: application/json
```

```json
{
  "validationDigest": "vd1.Zp4Wk8Qn2Rb6Ty0Uc3Xe7Hf1Jg5Lm9Nd2Sa6Vi0Ow4K",
  "rows": [
    { "region_code": "REG-01", "region_name": "Pune Region", "branch_code": "BR-001", "branch_name": "Shivajinagar", "address": "Plot 12, FC Road, Shivajinagar", "city": "Pune", "pincode": "411005" },
    { "region_code": "REG-01", "region_name": "Pune Region", "branch_code": "BR-002", "branch_name": "Kothrud", "address": "17, Karve Road, Kothrud", "city": "Pune", "pincode": "411038" },
    { "region_code": "REG-02", "region_name": "Mumbai Region", "branch_code": "BR-003", "branch_name": "Andheri", "address": "21, Link Road, Andheri West", "city": "Mumbai", "pincode": "400053" }
  ]
}
```

Vishwas Bank (TEN-1001, schema tn\_1001); the same file and state as the success example of 3.5.4.19.

## 6\. Business rules and processing

1. Edge checks (body at most 1 MiB, JSON syntax, shape), authentication, rate limit, entry authority, tenant gate, schema READY, then fresh MFA (2009). Structural failures are 400/0001.

2. Idempotent replay lookup (section 9). A completed receipt with the same fingerprint returns the original safe response after current authority and fresh MFA are rechecked.

3. Take the Exclusive application lock `tenants:org-structure:<tenantId>` (BA9). Role-assignment scope writes take the same lock, so no assignment can slip in between the check and the inactivation.

4. **Re-validate** the submitted rows exactly as 3.5.4.19 does (row checks, diff by region\_code and branch\_code, blocking users from shared user\_role\_assignment\_scopes through the tenant hierarchy port, and the 4214 check) against the state read under the lock, and recompute the validationDigest. 4214 is a safety net kept on both Validate and Apply; its only trigger is a concurrent change between Validate and Apply, seen when Apply re-validates under the lock. A region-only row or an omitted region cannot trigger it (the diff rule inactivates every ACTIVE branch missing from the file). If the diff would leave an INACTIVE region holding an ACTIVE branch (BA10, BA15; the blocking error 3.5.4.19 reports as 4214 in its result), nothing is written and the answer is HTTP 409/4214 (Region still has active branches). The request is otherwise applied only when there is no row error, no blocking user and the recomputed digest equals the echoed validationDigest; if not, nothing is written and the answer is 409/4209 (the client must run validate again). A refusal is never partial.

5. **Apply, all or nothing**, in one READ COMMITTED tenant-schema unit of work: insert new regions (ACTIVE) first, then new branches and updates (name, address, city, pincode; moves to the region named on the row), reactivate INACTIVE codes that appear in the file, and set missing ACTIVE regions and branches INACTIVE. Rows are never deleted and codes never change (BA15). A failure of any statement rolls back the whole import.

6. Rows already identical are untouched (their version tokens do not change). An import that changes nothing (every count except unchanged is zero) is a successful no-op: 200, no audit event.

7. **The declared No. of Branches (tenants.branch\_count) is not changed** and the tier is not recomputed (BA16, PO ruling R2). The response only reports the declared figure beside the ACTIVE branches the import leaves.

## 7\. Response DTO and field semantics

```typescript
type Counts = { create: number; update: number; inactivate: number; unchanged: number; };
type DataDto = {
  applied: boolean;  // false only for a no-op import
  counts: { regions: Counts; branches: Counts };
  branchesMoved: number;
  declaredBranchCount: number;     // tenants.branch_count, unchanged
  activeBranchCount: number;       // ACTIVE branches after the import
  branchCountSynchronised: false;  // always false: never synchronised automatically
  validationDigest: string;        // the digest that was applied
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; }
```

The status is 200 OK (not 201): one request mixes creations, updates and inactivations and no single new resource is returned (PO ruling, 2026-11-24). counts are those of the diff that was applied.

## 8\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "applied": true,
    "counts": {
      "regions": { "create": 1, "update": 0, "inactivate": 1, "unchanged": 1 },
      "branches": { "create": 2, "update": 1, "inactivate": 1, "unchanged": 0 }
    },
    "branchesMoved": 0,
    "declaredBranchCount": 12,
    "activeBranchCount": 3,
    "branchCountSynchronised": false,
    "validationDigest": "vd1.Zp4Wk8Qn2Rb6Ty0Uc3Xe7Hf1Jg5Lm9Nd2Sa6Vi0Ow4K"
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED tenant-schema unit of work under the Exclusive lock tenants:org-structure:<tenantId> (BA9; rank 4 of 15 in the canonical lock order of 3.3.1.3, immediately after tenants:lifecycle:<tenantId>). The blocking-user check reads the shared schema in a separate read-only unit under the same lock. No distributed transaction (ADR-0070): the import changes, the REGIONS\_BRANCHES\_IMPORTED audit row (audit\_outbox of the tenant schema, 3.6.4.7.6 audit\_outbox) and the idempotency receipt (idempotency\_receipts of the tenant schema, 3.6.4.7.7 idempotency\_receipts) are written in the same transaction on the tenant client, so they commit or roll back together. A batched drainer over all READY schemas forwards the audit rows to the shared audit pipeline (BA9). No NOLOCK, no dirty reads, no network I/O inside the transaction; a lock timeout is 503/4205 and applies nothing. Two concurrent imports serialise; the second re-validates against the first's result and normally gets 4209 (digest mismatch).

**Idempotency (BA6).** Required Idempotency-Key; receipt in the idempotency\_receipts table of the tenant schema (3.6.4.7.7), written in the same transaction as the data on the tenant client, expiring after 24 hours. A receipt is keyed by actor, operation and Idempotency-Key (stored as SHA-256 values); the target tenant is part of the request fingerprint, not of the key. The fingerprint is the SHA-256 of the canonical operation, lower-cased tenantId, the normalised rows (sorted) and the validationDigest. The same key with the same fingerprint returns the original safe response (counts and digest, never today's state) after authority and fresh MFA are rechecked, without writing or auditing again, even though a re-run would now find the state already applied. The same key with a different fingerprint is 409/4203. The receipt holds only the safe response above; no rows, names or addresses are stored in it.

## 10\. Error contract

| appCode | HTTP | Exact message | When |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Unclassified failure |
| 0001 | 400 | Validation failed | Bad UUID, JSON or shape, missing digest, missing or malformed Idempotency-Key |
| 0003 | 413 | Request payload too large | Body over 1 MiB |
| 1020 | 401 | Authenticated session is invalid or expired | Global guard |
| 1043 | 403 | Password change required | Restricted session |
| 1073 | 503 | Authentication validation temporarily unavailable | Identity dependency |
| 2008 | 403 | Operation not permitted | Missing permission or another bank's tenantId |
| 2009 | 403 | Recent MFA assurance required | No fresh MFA |
| 2020 | 503 | Authorization operation temporarily unavailable | Authorization dependency |
| 4001 | 404 | Tenant <tenantId> could not be found | Super Admin, unknown bank |
| 4002 | 403 | Access to this organisation is currently disabled. | Bank not ACTIVE |
| 4200 | 503 | Bank workspace is not ready | Schema not READY |
| 4203 | 409 | Bank administration idempotency key conflicts with an earlier request | Same key, different fingerprint |
| 4204 | 429 | Bank administration rate limit exceeded | 10 per user per 60 seconds exhausted |
| 4205 | 503 | Bank administration temporarily unavailable | Limiter, lock, hierarchy-port or tenant-schema unit failure |
| 4209 | 409 | Import cannot be applied; validate the file and resolve its problems | Row error, blocking user, digest mismatch or state changed since validation |
| 4214 | 409 | Region still has active branches | Safety net: the import would leave an INACTIVE region holding an ACTIVE branch (BA10, BA15). Single trigger: a concurrent change between Validate and Apply, seen when Apply re-validates under the lock; nothing is written |

4201 and 4202 are not returned (no If-Match). Validate 3.5.4.19 reports the same 4214 condition as a blocking error in its 200 result; Apply answers it as HTTP 409/4214. Every returned code is a Swagger appCode enum with one example per status and code.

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

### HTTP 409 / 4209

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4209","message":"Import cannot be applied; validate the file and resolve its problems","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 409 / 4214

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"4214","message":"Region still has active branches","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

Worked example (same condition as 3.5.4.19, BA10, BA15). Single trigger: a concurrent change between Validate and Apply. Current state in the database: region REG-03 (Nashik Region) and its branch BR-004 are both ACTIVE. The HR Admin validated a clean file that omits REG-03 and BR-004 together (3.5.4.19 returned canApply true). After that validation, a concurrent change means that, under the lock, the outcome of the import would be REG-03 INACTIVE while BR-004 is still ACTIVE. When the rows are re-validated under the lock, the same condition is found (3.5.4.19 reports it in a Validate result as a 200 with blockingErrors holding code 4214, message Region still has active branches, scopeType REGION, scopeCode REG-03, and canApply false), nothing is written and the answer is the HTTP 409/4214 above.

## 12\. Rate limits and payload bounds

Import validate and apply routes: 10 per user per 60 seconds (BA7), in the route's own bucket; the per-IP mutation bucket (60 per 60 seconds) also applies (PO ruling, 2026-11-24). 429/4204 carries Retry-After; limiter failure is 503/4205, never an allow. Body at most 1 MiB and 2,000 rows (BA8); query deadline 10 seconds, enforced with set-based statements, so a 2,000-row import applies in a bounded number of statements.

## 13\. Audit, notification and PII

Audit event `REGIONS_BRANCHES_IMPORTED` (resource type TENANT, resource id the tenantId) with the counts of created, updated and inactivated regions and branches, the validationDigest and the new state's version tokens only (never rows, names, addresses or user names; the data model 3.6.4.7.5 limits it to counts, ids, codes and versions). The event is written to the tenant schema's own audit\_outbox (3.6.4.7.6) in the same transaction as the import and forwarded to the shared audit pipeline by a batched drainer over all READY schemas. Individual REGION\_\* and BRANCH\_\* events are not emitted per row. A refusal (4209), a replay and a no-op emit nothing. No notification is sent to users whose reach changes through a branch move. Region and branch data are business data; the blocking-user names of validate never appear here.

## 14\. Frontend behaviour

After a clean validate (canApply true) the client asks for step-up MFA, then sends the same rows with the validationDigest and a new Idempotency-Key, reusing it only to retry a lost response. On 4209 it returns to validate and shows the new result; it never retries blindly. On 4214 (a concurrent change since validation) it shows the text Region still has active branches and validates again. On 4205 or a network failure it retries with the same key. After success it shows the counts, refreshes the Regions and Branches list (3.5.4.14) and shows the notice that the declared No. of Branches (12) was not changed while 3 branches are ACTIVE.

## 15\. Acceptance tests

- Happy path with counts as in the example; verify created, updated, inactivated rows and that unchanged rows keep their version tokens; declared branch\_count and the tier unchanged.

- No fresh MFA 2009; missing digest 0001; digest of other rows 4209; row error 4209; blocking user 4209; state changed between validate and apply (region edited, assignment added) 4209 and nothing written; a concurrent change between validate and apply that would leave a region INACTIVE while an active branch remains in it 409/4214 and nothing written (a region deactivated together with all its branches does not raise 4214; a region-only row or an omitted region does not raise 4214).

- All or nothing: injected failure on the last statement rolls back every row, the tenant audit\_outbox row and the tenant idempotency\_receipts row; lock timeout writes nothing.

- Exact replay returns the original response without a second audit event, even after the state changed; same key, different rows 4203; two concurrent applies serialise (one 200, the other 4209 or replay).

- Concurrent role assignment to a region being inactivated on real SQL under tenants:org-structure; 2,000-row import within the 10-second deadline; no-op import; cross-tenant isolation; Audit holds counts only; limiter failure.

## 16\. Release dependencies and references

- Publication is not implementation evidence; local, CI, deployed and provider results are distinct.

- Needs 3.5.4.15 to 3.5.4.19, the tenant hierarchy port production adapter (today src/modules/authorization UnavailableTenantHierarchyAdapter answers UNAVAILABLE and no blocking check can run), the tenant-schema audit\_outbox and idempotency\_receipts tables (3.6.4.7.6, 3.6.4.7.7) with the batched drainer, BANK\_ORG\_STRUCTURE seeds, the lock-order entry in 3.3.1.3 and the registered REGIONS\_BRANCHES\_IMPORTED audit event.

## Open items

1. Resolved (PO, 2026-11-24): Apply answers 200, not 201, because no single resource is created.

2. Resolved (PO, 2026-11-24): the audit row and the idempotency receipt are written in the tenant schema in the same transaction as the import (BA6, BA9), so a tenant commit can no longer succeed without its receipt and audit row, and a retry with the same key replays.

3. Resolved (PO, 2026-11-24): a missing or malformed Idempotency-Key is answered 400/0001 (BA6). The per-IP mutation bucket (60 per 60 seconds) is kept in addition to 10 per user per 60 seconds (BA7).

4. Settled (PO, 2026-11-24): region-only rows and the row-error reasons are as in 3.5.4.19; tenant routes answer 503/4205 for hierarchy-port, limiter, lock and tenant-schema failures (2020 is not used).

# Amendment 2026-11-30 (PO ruling: the import is append-only)

**This section supersedes every rule above that upserts, updates, moves, deactivates or reactivates, and the status banner at the top of this page.** Apply Import is not implemented yet; this page will be re-published in full when it is built.

1. **Append-only.** Apply re-validates the file under the lock tenants:org-structure:<tenantId> and creates every new region and branch in one tenant transaction, or nothing. Rows identical to existing ones are skipped; any row error rejects the whole file with 409/4209. It never updates, moves, deactivates or reactivates anything and has no blocker check: 4208 and 4214 are not returned.

2. **Tier limit.** If the bank's ACTIVE branches after the file would exceed the maximum of its tier, apply answers 409/4215 with data {limit, current} and writes nothing.

3. **Repeat.** Applying the same file again is accepted and creates nothing (every row is already there and identical, so all are skipped); a file mixing existing identical rows and new rows adds only the new ones.

4. Still true: fresh MFA (2009) and a required Idempotency-Key (400/0001 when missing or malformed, checked before entry authority), the tenant idempotency ledger (24 h), REGIONS\_BRANCHES\_IMPORTED written to the bank's own audit outbox with counts only. See 3.5.4.0.1, BA15 and section 7.

# Implemented locally 2026-11-30: the contract as built

Apply Import is **implemented and tested locally** on feat/bank-admin-hr (unit and end-to-end on SQL Server, including a 2,000-row file and two concurrent applies); it is not deployed. Where this section differs from anything above, **this section wins**. See 3.5.4.19 for the row format, reasons and digest.

1. **Route.** POST /api/v1/tenants/{tenantId}/regions-branches/import/apply, BANK\_ORG\_STRUCTURE.MANAGE, 200, Cache-Control no-store, BULK rate bucket.

2. **Body.** The Validate body plus `validationDigest` (vd1. and 43 characters). A missing or malformed digest, a missing or malformed Idempotency-Key and any shape problem are 400/0001, checked before entry authority.

3. **Order (confirm).** Entry authority (2008, 4001, 4002, 4200), then fresh MFA (2009, also before a replay), then the idempotency ledger. Under the lock tenants:org-structure:<tenantId>: a row error, or a digest that no longer equals the digest of these rows against the bank's current structure, is 409/4209; then a file that would take the bank's ACTIVE branches past its tier's maximum is 409/4215 with data {limit, current}. A unique-index race on insert is 409/4209 (validate again).

4. **Writes.** New regions (ACTIVE) then new branches, in batches of 100 rows, in one tenant transaction together with the REGIONS\_BRANCHES\_IMPORTED audit row (counts and the digest only) and the idempotency receipt. Nothing existing is updated, moved, deactivated or reactivated; there is no blocker check.

5. **Response.** data = {applied, counts: {regions: {create, skipped}, branches: {create, skipped}}, activeBranchCount (ACTIVE branches after the import), validationDigest}. declaredBranchCount and branchCountSynchronised are removed (No. of Branches is the ACTIVE count, read-only).

6. **No-op (confirm).** A file whose rows all exist already (every row skipped) is a 200 with applied false: no write and no audit event; the receipt is stored so a replay returns the same answer.

7. **Idempotency.** Same key and same request (bank, normalised rows sorted, digest): the original answer without writing again; another body under the key is 409/4203. A fresh key after a successful apply fails with 4209, because the digest moved: validate again.

**PO confirmation, 2026-11-30:** the choices marked (confirm) above are confirmed as built: the order 4209 then 4215, and an all-skipped file answering 200 with applied false (no write, no audit).
