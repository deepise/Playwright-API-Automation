---
pageId: "153911333"
title: "3.5.1.34. Send Bulk Bank User Invitations API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-05T18:53:32.218Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/153911333/3.5.1.34.+Send+Bulk+Bank+User+Invitations+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.34. Send Bulk Bank User Invitations API Specification

**Built locally - 2026-12-01 (design approved by the PO 2026-11-23). Local validation only (unit and end to end on SQL Server); not pushed, not deployed.** Publication is not code, migration, seed, CI or deployment evidence. Errors 1094 and 1095 are now returned by this route. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17) and the PO rulings of 2026-12-01.

## Amendments of 2026-12-04 (as built)

- **Row cap is 100, not 500** (PO G2, 2026-12-01). The throughput was measured on the gate database as the page required: one row costs about 0.4 s (Authorization's plan is three quarters of it), so 500 rows would take about 200 s against the 90 s deadline, and 100 rows take about 40 s. The deadline is not extended. The cap goes back up when Authorization plans a batch with one resolution of the caller's grants (about 0.1 s a row).

- **Transaction lifetime.** The 90 s command deadline is the lifetime of the one SQL transaction, set through a new optional TransactionDeadline.timeoutMs of PrismaService.transaction (passed by IdempotencyLedger.execute). The platform limit of 15 s is unchanged for every other command. At 90 s everything rolls back and the answer is 503/1056.

- **Hosting and lock order.** The route is hosted in Tenant Management (BankBulkInvitationController.send, BankBulkInvitationService.send); Identity does the invitations behind BANK\_USER\_INVITATION\_PORT. Identity takes every invitee's email lock and security gate (sorted by email), then the bank's lifecycle lock; Tenant Management then takes the Exclusive tenants:org-structure:<tenantId> lock in a hook, re-reads the regions, branches and the addresses already in use, and re-validates the rows there (1094) and compares the digest (1095), before any invitation is written. Two rows with the same address are refused.

- **One validation per row.** Authorization's plan validates the plan inside the same transaction; there is no separate validate call.

- **Budget.** The request counts one unit of the invitation-management budget; the batch id appears in the response and in audit metadata only.

- **Expiry.** The batch expiresAt is the earliest expiry of its invitations (each 48 hours from its own issue, PO E1).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.1.34 Send Bulk Bank User Invitations |
| Method / path | POST /api/v1/tenants/{tenantId}/user-invitations/bulk |
| Exposure | PUBLIC HTTP |
| Owner | Tenant Management hosts the route, the entry gate, the org-structure lock and the hierarchy; Identity owns the users and invitations (behind BANK\_USER\_INVITATION\_PORT); Authorization owns the pending assignment plans |
| Consumer | Bank HR Admin web application, Bulk Invite dialog (Send step) |
| Status | BUILT (local validation only; see the 3.5.1 Identity & Authentication API Index [[3.5.1. Identity & Authentication API Index]]) |

Creates every invitation of a validated CSV in one transaction, or none (BA14). It takes the same rows as 3.5.1.33 Validate Bulk Bank User Invitations [[3.5.1.33. Validate Bulk Bank User Invitations API Specification]] plus the validationDigest that call returned, re-validates them under lock, and either commits all invitations (up to 100) or commits nothing. It shares the bank-invitation service with 3.5.1.32 and with 3.5.11.31 Invite HR Admin [[3.5.11.31. Invite HR Admin API Specification]]: each row is the same operation as one 3.5.1.32 call, and it differs from 3.5.1.16, which still refuses bank roles with 503/1056.

## 2\. Authentication, permission and scope

| Check | Rule |
| --- | --- |
| Permission | USER.INVITE for every role of every row: bank HR Head at the TENANT scope of {tenantId} (delegation SAME\_TENANT) or Super Admin at PLATFORM (ANY\_SCOPE). A tenantId that is not the caller's bank is 403/2008 (BA1); unknown bank for a Super Admin is 404/4001. Current Authorization is authoritative (503/2020 when unavailable). |
| Fresh MFA | Required (BA4): 403/2009 when missing or stale. |
| Tenant gate (BA2) | Bank ACTIVE (403/4002); tenant\_schemas.status READY when any row names a region or branch (503/4200). |

Bearer access token, valid unrestricted Identity session (403/1043 for password-change-required).

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Optional UUID; returned as traceId |
| Content-Type | application/json; malformed JSON is 400/0001 |
| Idempotency-Key | Required, 1-100 ASCII letters, digits, . \_ : - (BA6); missing or malformed is 400/0001 (PO ruling 2026-11-24) |
| If-Match | Not used |
| Response | Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} strict UUID; no query parameters; unknown or repeated body fields are 400/0001. Body at most 1 MiB and 100 rows (BA8, cap lowered from 500 by PO G2). The row shape and cell rules are exactly those of 3.5.1.33 (pipe | separates several values; the roles cell holds the role display name mapped to the system role, the role code also tolerated (BA14); regions and branches by code, a name only when it matches exactly one ACTIVE row).

```typescript
type BulkInvitationRowDto = {
  firstName: string; lastName: string; email: string; phone: string;
  roles: string;                    // role display name(s), e.g. Branch Manager, separated by |; role code also tolerated; as 3.5.1.33
  regions: string; branches: string;   // as 3.5.1.33
};

type RequestDto = {
  rows: BulkInvitationRowDto[];     // 1-100, the rows that were validated
  validationDigest: string;         // 'bv1.' + base64url, as returned by 3.5.1.33
};
```

## 5\. Request JSON and HTTP example

```http
POST /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/user-invitations/bulk
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
Idempotency-Key: bank-bulk-2026-11-23-001
Content-Type: application/json
```

```json
{
  "rows": [
    { "firstName": "Rahul", "lastName": "Kulkarni", "email": "rahul.kulkarni@vishwasbank.example", "phone": "+919822012345", "roles": "Branch Manager", "regions": "", "branches": "BR-001|BR-002" },
    { "firstName": "Sneha", "lastName": "Joshi", "email": "sneha.joshi@vishwasbank.example", "phone": "+919822098765", "roles": "Regional Manager|Audit Viewer", "regions": "REG-01", "branches": "" }
  ],
  "validationDigest": "bv1.4p0b1e0mQ7Q0r7y7oXQ3f0b9mZk2Fq0Yy2nC8k1sE0U"
}
```

## 6\. Business rules and processing

1. Guards, restricted-session gate, strict DTO validation, bank-administration limiter (10 per user per 60 seconds, BA7), Idempotency-Key presence.

2. Authorize USER.INVITE (HR Head SAME\_TENANT or Super Admin ANY\_SCOPE) and require fresh MFA before anything about the tenant or the rows is read.

3. Open one SQL unit of work. Acquire, in the 3.3.1.3 order: the invitee-email locks and then the invitee security gates, both sorted deterministically across all rows; Shared tenants:lifecycle:<tenantId> through TENANT\_OPERATIONAL\_STATUS\_PORT.lockActive (bank must be ACTIVE); Exclusive tenants:org-structure:<tenantId> (BA9), always taken, even when every row holds only TENANT scopes; then protected-administration and Authorization role, delegation and assignment gates. The mode of each lock is chosen before acquisition and never upgraded.

4. Re-validate every row with the 3.5.1.33 rules against current data (this is the authoritative check; the earlier validation was advisory), including the role display name mapping and the limit of 20 regions or branches per row (BA12). Any cell error, including an email taken or a branch deactivated since validation, is 422/1094 and nothing is written; the client then calls 3.5.1.33 again to see the cell errors.

5. Recompute the validationDigest from the re-validated rows and organisation state. A digest that differs from the submitted one (rows edited after validation, or a used region or branch changed version) is 409/1095 and nothing is written.

6. Create all invitations: for each row, the user (INVITED, or a reused INVITED-only identity under the one-bank rule A29), the invitation (PENDING, target\_tenant\_id = {tenantId}, inviter = caller, 48 hours), the PENDING Authorization assignments and scopes (TENANT; one REGION scope per region; one BRANCH scope per branch), and one USER\_INVITATION email in the transactional outbox. Rows are created in row order so ids map to rows.

7. Persist audit events and the idempotency receipt, commit. Provider delivery happens after commit. The whole command has a deadline of 90 seconds (PO ruling D5). Any failure before commit (a port that cannot take part, Notifications refusing the email, lock timeout, database error, the 90-second command deadline or the transaction timeout) rolls back everything and is 503/1056, except that (a) an Authorization or hierarchy-lookup outage, including the access-plan and hierarchy step, is 503/2020 (PO ruling D6, BA2), and (b) a failure to read the tenant schema (regions, branches) is 503/4205 (PO ruling, 2026-11-24); there is no partial success and no partial retry state.

Same rules as 3.5.1.32 per row; no department, employee code or reporting manager; HR Admin and other bank roles per BA12; a bank may receive several HR Heads.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  batchId: string;                 // UUID generated for this submit; appears only in audit metadata and this response
  createdCount: number;            // equals rows.length
  invitations: Array<{ row: number; userId: string; invitationId: string }>; // row = 1-based index in rows
  invitationStatus: 'PENDING';
  deliveryStatus: 'QUEUED';        // durable obligations exist, not provider delivery
  expiresAt: string;               // ISO 8601 UTC, same for the batch (48 hours from commit)
};
interface ResponseDto { httpStatus: 201; message: string; traceId: string; data: DataDto; }
```

## 8\. Success JSON

```json
{
  "httpStatus": 201,
  "message": "Bulk bank user invitations created",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "batchId": "d3f5a8c1-9b24-4e7d-a613-8c2e4b509001",
    "createdCount": 2,
    "invitations": [
      { "row": 1, "userId": "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002", "invitationId": "e4b81c3d-5a27-4f90-8c16-2d7f9a306002" },
      { "row": 2, "userId": "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405003", "invitationId": "e4b81c3d-5a27-4f90-8c16-2d7f9a306003" }
    ],
    "invitationStatus": "PENDING",
    "deliveryStatus": "QUEUED",
    "expiresAt": "2026-11-25T09:30:00.000Z"
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED SQL unit of work for all rows (all shared-schema writes: audit and replay receipt use the shared outbox and shared ledger); transaction-owned locks held until commit or rollback; no NOLOCK, dirty read, provider or network I/O inside SQL; bounded restart if lock discovery changes. Sorting all row-level locks by normalized email and user id keeps two concurrent bulk submits (or a bulk submit and a single invite) deadlock-free; the second loses on a shared email with 1094 (email now in use) or on the lifecycle lock. The org-structure lock, always taken, stops a concurrent region or branch deactivation or import apply from invalidating the plan between validation and commit; those writers take the same lock Exclusively.

Idempotency (BA6): key scoped by actor, operation and {tenantId}; the request digest covers the canonical rows and validationDigest; the receipt holds only batchId, createdCount and the (row, userId, invitationId) list, no name, email or phone, in the shared SQL replay ledger for 24 hours (maximum 168). Authority and fresh MFA are rechecked before replay; the same digest returns the original 201 body with no new emails or events; a different digest under the same key is 409/4203. A failed attempt stores no receipt, so a retry with the same key re-runs from scratch.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: structure, unknown field, more than 100 rows, missing digest, missing or malformed Idempotency-Key |
| 0003 | 413 | Request payload too large | Reused: body above 1 MiB |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 1043 | 403 | Password change required | Reused |
| 1055 | 429 | Invitation management rate limit exceeded | Reused from 3.5.1.16: shared invitation-management budget (a bulk request counts ONE unit, not one per row; PO ruling D5) |
| 1056 | 503 | Invitation management temporarily unavailable | Reused from 3.5.1.16: any dependency other than Authorization or the tenant schema, the 90-second command deadline or the transaction failed; nothing committed |
| 1073 | 503 | Authentication validation temporarily unavailable | Reused |
| 1094 | 422 | Bulk invitation rows are not valid | NEW: re-validation found at least one cell error; nothing written |
| 1095 | 409 | Bulk invitation validation is out of date; validate again | NEW: validationDigest does not match the re-validated rows and organisation state |
| 2008 | 403 | Operation not permitted | Reused |
| 2009 | 403 | Recent MFA assurance required | Reused (BA4) |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused: Authorization or hierarchy lookup unavailable, including the access-plan and hierarchy step (D6, BA2; PO ruling 2026-11-24) |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused |
| 4200 | 503 | Bank workspace is not ready | Decision BA2 |
| 4203 | 409 | Bank administration idempotency key conflicts with an earlier request | Decision BA6 |
| 4204 | 429 | Bank administration rate limit exceeded | Decision BA7 (10 per user per 60 seconds), Retry-After |
| 4205 | 503 | Bank administration temporarily unavailable | Decision BA7: limiter failed; also a tenant-schema read failure (regions, branches) during re-validation (PO ruling, 2026-11-24) |

Allocated by this page (Identity block 1093-1110, collision-checked 2026-11-23): 1094 and 1095. 1093 belongs to 3.5.1.32. Business denial is 403, dependency outage 503, existence not disclosed before authority. Every returned code is a Swagger appCode enum with one example per status and code.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["validationDigest must be a string"]}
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

### HTTP 429 / 1055

```json
{"httpStatus":429,"httpError":"Too Many Requests","appCode":"1055","message":"Invitation management rate limit exceeded","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 1056

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"1056","message":"Invitation management temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 1073

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"1073","message":"Authentication validation temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 422 / 1094

```json
{"httpStatus":422,"httpError":"Unprocessable Entity","appCode":"1094","message":"Bulk invitation rows are not valid","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 409 / 1095

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"1095","message":"Bulk invitation validation is out of date; validate again","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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

## 12\. Rate limits and payload bounds

BA7: 10 per user per 60 seconds on the bulk invitation routes plus the IP quota; limiter failure 503/4205, never an allow; 429/4204 with Retry-After. The shared Identity invitation-management budget (429/1055) counts ONE unit per bulk request, not per row (PO ruling D5). Body 1 MiB, at most 100 rows (a larger file is split by the client into separate submits, each all-or-nothing). Command deadline 90 seconds (PO ruling D5), the lifetime of the one transaction. Measured on the gate database: about 0.4 s per row, about 40 s for 100 rows; the cap was lowered from 500 and the deadline was not extended. Counter keys never contain email, phone or digest.

## 13\. Audit, notification and PII

- Audit per invitation, as 3.5.1.16: USER\_INVITED and USER\_INVITATION\_SENT, plus Authorization's pending-assignment events; written in the same transaction (durable handoff). Metadata: ids and codes only (tenantId, userId, invitationId, assignmentIds, roleCodes, regionIds, branchIds, batchId, row index, purpose BANK\_USER\_INVITATION\_BULK, send generation). No names, emails, phones, tokens, links or CSV content. No new event type.

- Notifications: one USER\_INVITATION email per invitation through the transactional outbox, in the same transaction; delivery after commit; QUEUED is not delivered. Each invitee can be resent with 3.5.1.17.

- PII: rows hold confidential contact data; redacted from logs, traces, the replay receipt and audit.

## 14\. Frontend behaviour

Send is enabled only after 3.5.1.33 returned canSubmit true; submit the same rows with the digest and a fresh Idempotency-Key per attempt (reuse it only when retrying the same submit). 2009: run step-up MFA and retry with the same key. 1094: go back to the validation grid by calling 3.5.1.33 again. 1095: call 3.5.1.33 again and re-confirm. 503 means nothing was created, so a retry is safe. On 201 show the created count, refresh the users list, summary and Pending count (3.5.3.24, 3.5.3.25). Never show partial success.

## 15\. Acceptance tests

All-or-nothing: one failing row among 100 leaves no user, invitation, assignment, outbox or audit row; injected failure at the last row, in Notifications, in the hierarchy port (503/2020 when Authorization is unavailable) and at the transaction timeout roll back everything; digest mismatch, rows edited after validation, a used branch deactivated or an email invited between validate and submit; 101 rows, 1 MiB boundary; fresh MFA; HR Head of another bank refused; idempotent replay (same body returns the same ids and sends no second email), different body under the same key 4203, missing or malformed key 400/0001; two concurrent submits with overlapping emails and with a concurrent branch deactivation or import apply; a 100-row transaction measured on the gate database against the 90-second command deadline (about 40 s; the cap was lowered from 500, not the deadline); a bulk request consumes one unit of the invitation budget; reuse of an INVITED-only identity of this bank, refusal for another bank's invitee (one bank per user); no PII in logs, audit or receipt.

## 16\. Release dependencies and references

Depends on 3.5.1.33, the shared bank-invitation service, the tenant hierarchy adapter, ADR-0070 infrastructure, the outbox and lock-order update on 3.3.1.3 (tenants:org-structure position proposed in BA9). Local validation, GitHub CI, deployed migrations and provider evidence are distinct. References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.5.1.32 Send Bank User Invitation [[3.5.1.32. Send Bank User Invitation API Specification]], 3.5.1.33 Validate Bulk Bank User Invitations [[3.5.1.33. Validate Bulk Bank User Invitations API Specification]], 3.5.1 Identity & Authentication API Index [[3.5.1. Identity & Authentication API Index]].

## Open items

- OI-1: settled by the PO (D5). The command deadline of the all-or-nothing transaction is 90 seconds, a timeout rolls back with 503/1056. Open for implementation: measure throughput on the gate database (estimate 100 to 200 ms per row on Azure SQL Basic) and lower the 500-row cap, not the deadline, if 500 rows exceed 90 seconds. Resolved by the PO (G2, 2026-12-01): measured about 0.4 s per row, so the cap is 100.

- OI-2: settled by the PO (D5). The shared Identity invitation-management budget counts ONE unit per bulk request, not per row.

- OI-3: batchId is generated per submit and kept only in audit metadata and this response; confirm it is wanted (no table).

- OI-4: digest mismatch is refused even when the rows are still valid (strict binding to organisation state); a lenient rule (re-validate only) is possible if the PO prefers.
