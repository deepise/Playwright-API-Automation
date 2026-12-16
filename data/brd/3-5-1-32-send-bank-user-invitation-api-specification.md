---
pageId: "154173441"
title: "3.5.1.32. Send Bank User Invitation API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-12-05T18:53:41.094Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154173441/3.5.1.32.+Send+Bank+User+Invitation+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.32. Send Bank User Invitation API Specification

**Built locally - 2026-12-01 (design approved by the PO 2026-11-23). Local validation only (unit and end to end on SQL Server); not pushed, not deployed.** Publication is not code, migration, seed, CI or deployment evidence. Error 1093 is now returned by this route. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions (BA1-BA17) and the PO rulings of 2026-12-01 (record docs/decisions/2026-12-01-bank-user-invitation-rulings.md in the repository).

## Amendments of 2026-12-04 (as built)

- **Hosting.** The route is hosted in Tenant Management (BankUserInvitationController, BankUserInvitationService), which owns the entry gate, the bank-administration rate limiter, the org-structure lock and the bank's regions and branches. Identity keeps the user, the invitation and the email behind the in-process contract BANK\_USER\_INVITATION\_PORT (BankUserInvitationService.inviteMany); Authorization plans the PENDING assignments through the generic invitation plan (the USER.INVITE delegation rules and the real tenant hierarchy), so no new controlled purpose was added.

- **Lock order (section 6 step 3 and section 9).** Identity takes the invitee-email lock and the invitee's security gate, then the bank's lifecycle lock; Tenant Management then takes the Exclusive tenants:org-structure:<tenantId> lock in a hook Identity calls after the bank lock, and resolves the region and branch ids under it. This is the order of 3.3.1.3 (ranks 1 to 4).

- **One validation.** Authorization's plan validates the whole plan inside the same transaction, so there is no separate validate call before it. A refusal rolls everything back.

- **Expiry and phone.** The invitation is valid for 48 hours (PO E1, 2026-12-01) and the phone is required (PO E2).

- **Body limit.** The body is capped at 32 KiB (413 / 0003 above it) by the route body-limit table.

- **Receipt.** The idempotency receipt is in the shared SQL replay ledger, scoped by the caller, the operation name and the bank, and holds the user id, invitation id, assignment ids and expiry only.

- **Roles.** The six bank roles are shown as HR Admin, Tech Admin, Banking Leadership, Regional Manager, Branch Manager and Audit Viewer (PO G1; the BANK\_\* codes are unchanged).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.1.32 Send Bank User Invitation |
| Method / path | POST /api/v1/tenants/{tenantId}/user-invitations |
| Exposure | PUBLIC HTTP (new route; no in-process contract of its own) |
| Owner | Tenant Management hosts the route, the entry gate, the org-structure lock and the region and branch hierarchy; Identity owns the user and the invitation (behind BANK\_USER\_INVITATION\_PORT); Authorization owns the pending assignment plan |
| Consumer | Bank HR Admin web application (Users screen, Add User) and Super Admin tooling |
| Status | BUILT (local validation only; see the 3.5.1 Identity & Authentication API Index). The generic route 3.5.1.16 still refuses bank roles (503/1056). |

Invites one user of a bank with a role and scope plan over the six bank roles (BANK\_HR\_HEAD, BANK\_TECH\_ADMIN, BANK\_BOARD\_DIRECTOR, BANK\_REGIONAL\_MANAGER, BANK\_BRANCH\_MANAGER, BANK\_AUDITOR). The invitee gets first name, last name and a required phone; no department, employee code or reporting manager exists for bank users.

### How it relates to the other two invitation routes (BA11)

- **3.5.1.16 Send User Invitation** (POST /identity/invitations) stays unchanged for internal users and keeps refusing every bank role with 503/1056. It is not touched by this page.

- 3.5.11.31 Invite HR Admin [[3.5.11.31. Invite HR Admin API Specification]] stays a thin Sales-facing facade (Sales CRM authority rule A14) that calls the same shared bank-invitation service this route calls, with the role fixed to BANK\_HR\_HEAD at one TENANT scope and Sales CRM's one-first-user-per-bank rule (ALREADY\_INVITED) kept in the facade. The shared service is the generalisation of the existing bank first-user invitation service behind BANK\_FIRST\_USER\_PORT (3.5.1.I4); it keeps its transaction, outbox, audit and lock behaviour.

- **3.5.1.32 (this page)** is the HR-facing route: any of the six roles, one invitee per call, caller is the bank's HR Head or a Super Admin. A bank may have several HR Heads: the delegation catalogue lets BANK\_HR\_HEAD appoint BANK\_HR\_HEAD with SAME\_TENANT scope, so this route does not apply the one-first-user rule.

## 2\. Authentication, permission and scope

Bearer access token, current valid unrestricted Identity session (password-change-required is 403/1043). Current Authorization is authoritative; unavailable is 503/2020, never an allow.

| Check | Rule |
| --- | --- |
| Permission | USER.INVITE, checked per requested assignment through Authorization's controlled validation (same mechanism as 3.5.1.16) |
| Bank HR Head caller | USER.INVITE at the TENANT scope of {tenantId}; delegation rule BANK\_HR\_HEAD to each target bank role with scopeRule SAME\_TENANT (system-role-assignment-rule-catalogue). {tenantId} must equal the bank of the caller's own TENANT-scoped assignment; any other value is 403/2008 and existence is not disclosed (BA1). |
| Super Admin caller | USER.INVITE at PLATFORM scope; delegation rule SUPER\_ADMIN to each bank role with ANY\_SCOPE. Names any bank; an unknown id is 404/4001. |
| Other callers | Sales Head, Manager, Executive, Tech Admin, Leadership, Auditor, Regional and Branch Manager: 403/2008. Sales users invite the bank's first user only through 3.5.11.31. |
| Fresh MFA | Required (BA4); missing or stale is 403/2009. Recent MFA never grants authority. |
| Tenant gate (BA2) | The bank must be ACTIVE (TENANT\_OPERATIONAL\_STATUS\_PORT): PROSPECT or INACTIVE is 403/4002. When any assignment has REGION or BRANCH scope, tenant\_schemas.status must be READY, else 503/4200. A TENANT-only plan reads no tenant-schema data and needs only ACTIVE. |
| Step-up on the plan | Where Authorization metadata for the target role requires step-up, the 2009 rule above already satisfies it; no separate endpoint. |

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Optional UUID; shared validation and generation; returned as traceId |
| Content-Type | application/json; malformed JSON is 400/0001 |
| Idempotency-Key | Required, 1-100 ASCII letters, digits, . \_ : - (BA6). Missing or malformed is 400/0001 (PO ruling 2026-11-24). |
| If-Match | Not used (creates a resource) |
| Response | Cache-Control: no-store; Retry-After on 429; no token or link in any header |

## 4\. Path, query and request DTO

{tenantId} is a strict UUID. Query parameters are forbidden (400/0001). Unknown or repeated body fields are 400/0001; employeeCode, employeeId, departmentId, reportingManagerUserId, status and any role id are unknown fields here.

```typescript
type BankRoleCode =
  | 'BANK_HR_HEAD' | 'BANK_TECH_ADMIN' | 'BANK_BOARD_DIRECTOR'
  | 'BANK_REGIONAL_MANAGER' | 'BANK_BRANCH_MANAGER' | 'BANK_AUDITOR';

type PathDto = { tenantId: string };            // UUID

type BankAssignmentInput =
  | { roleCode: 'BANK_HR_HEAD' | 'BANK_TECH_ADMIN' | 'BANK_BOARD_DIRECTOR' | 'BANK_AUDITOR';
      scopeType: 'TENANT' }                      // no ids
  | { roleCode: 'BANK_REGIONAL_MANAGER';
      scopeType: 'REGION'; regionIds: string[] } // 1-20 distinct region ids of tn_<n>.regions
  | { roleCode: 'BANK_BRANCH_MANAGER';
      scopeType: 'BRANCH'; branchIds: string[] };// 1-20 distinct branch ids of tn_<n>.branches

type RequestDto = {
  firstName: string;       // trimmed, 1-100
  lastName: string;        // trimmed, 1-100
  email: string;           // valid, up to 320; shared normalizer
  countryCode: string;     // +, 1-3 digits, no leading zero, recognised calling code
  mobileNumber: string;    // 4-14 digits; total up to 15; possible number for the country (shared normalizePhoneNumber)
  assignments: BankAssignmentInput[]; // 1-6, at most one per roleCode
};
```

BA12 scope per role: TENANT for HR Admin, Tech Admin, Banking Leadership and Audit Viewer; one REGION scope per region for Regional Manager; one BRANCH scope per branch for Branch Manager. A roleCode with the wrong scopeType, ids on a TENANT assignment, a repeated roleCode, a repeated id, or an empty id list is 422/1093 (a malformed id or a non-bank roleCode is 400/0001). The server fills tenantId (from the path) and, for each branch, its regionId (read from tn\_<n>.branches) when it builds the Authorization scope rows; the client never sends them. Role combinations are allowed (for example BANK\_AUDITOR plus BANK\_BRANCH\_MANAGER).

## 5\. Request JSON and HTTP example

```http
POST /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/user-invitations
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
Idempotency-Key: bank-invite-2026-11-23-001
Content-Type: application/json
```

```json
{
  "firstName": "Rahul",
  "lastName": "Kulkarni",
  "email": "rahul.kulkarni@vishwasbank.example",
  "countryCode": "+91",
  "mobileNumber": "9822012345",
  "assignments": [
    {
      "roleCode": "BANK_BRANCH_MANAGER",
      "scopeType": "BRANCH",
      "branchIds": ["3f6a1b92-8d47-4e05-b2c9-7a1e5d304001"]
    },
    {
      "roleCode": "BANK_AUDITOR",
      "scopeType": "TENANT"
    }
  ]
}
```

Context: caller Kavita More (BANK\_HR\_HEAD of Vishwas Bank, TEN-1001, schema tn\_1001). Branch 3f6a1b92-...-304001 is BR-001 Shivajinagar in REG-01 Pune Region.

## 6\. Business rules and processing

1. Guards, restricted-session gate, strict DTO validation, and the rate limits (BA7): the module mutation quota of 60 per IP and 20 per user per 60 seconds in a separate per-route bucket (429/4204 with Retry-After; limiter failure 503/4205, never an allow), plus the Identity invitation-management budget shared with 3.5.1.16 and 3.5.11.31 (429/1055).

2. Authorize USER.INVITE for every assignment (HR Head SAME\_TENANT, Super Admin ANY\_SCOPE) and require fresh MFA. Authority is established before any tenant or hierarchy detail is revealed.

3. Tenant gate (BA2). Take the invitee-email lock, then the invitee's security gate (an INVITED-only identity is reused with its phone replaced, otherwise a user is created INVITED, exactly as the bank first-user service), then the Shared lock tenants:lifecycle:<tenantId> through TENANT\_OPERATIONAL\_STATUS\_PORT.lockActive, then the Exclusive application lock tenants:org-structure:<tenantId> (BA9), always taken, even when the plan holds only TENANT scopes, then the protected-administration and Authorization role/delegation gates. The position of the org-structure lock after the lifecycle lock is the proposal of BA9, confirmed when 3.3.1.3 is updated before implementation.

4. Validate region and branch ids through the tenant hierarchy port against schema tn\_<n> (regions and branches of this bank, status ACTIVE, branch regionId resolved). Any id that is unknown, belongs to another bank, or is INACTIVE is 422/1093 without saying which. When Authorization or the hierarchy lookup of the access-plan step is unavailable the answer is 503/2020; when reading the tenant schema itself (regions and branches in tn\_<n>) fails the answer is 503/4205 (PO rulings D6, BA2). Existence of ids is only revealed after authority.

5. One bank per user (A29, D33): an existing identity is reused only when it is INVITED-only, credential-free (or retired) and every invitation it holds targets this same bank; an ACTIVE or REGISTERED identity, an identity with an invitation for another bank, a holder of an internal role, or a still-live invitation is 409/1054 (existing code, same message as 3.5.1.16). Email existence is not otherwise disclosed.

6. Create the invitation (PENDING, target\_tenant\_id = {tenantId}, inviter = caller, 48 hours expiry, 32-byte token, SHA-256 verifier as 3.5.1.16 D1). Create one PENDING Authorization assignment per roleCode through the invitation assignment port (source = invitationId; TENANT scope, one REGION scope per region, one BRANCH scope per branch). Assignments become ACTIVE on acceptance as for every invitation; nothing grants access before then.

7. Queue one USER\_INVITATION email (invitationUrl, expiresInHours) through the transactional outbox in the same transaction; the raw token only in the protected delivery payload, never in rows, logs or audit. Notifications refusing the email (disabled or inactive type) is 503/1056 and nothing is committed (6003/6004 never returned).

8. Persist the idempotency receipt and audit events, commit. Provider delivery happens after commit.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  userId: string;
  invitationId: string;
  invitationStatus: 'PENDING';
  deliveryStatus: 'QUEUED';        // durable obligation exists, not provider delivery
  expiresAt: string;               // ISO 8601 UTC
  assignments: Array<{ assignmentId: string; roleCode: BankRoleCode; status: 'PENDING' }>;
};
interface ResponseDto { httpStatus: 201; message: string; traceId: string; data: DataDto; }
// No employeeCode, no token, no invitation URL, no email or phone echo.
```

## 8\. Success JSON

```json
{
  "httpStatus": 201,
  "message": "Bank user invitation created",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002",
    "invitationId": "e4b81c3d-5a27-4f90-8c16-2d7f9a306002",
    "invitationStatus": "PENDING",
    "deliveryStatus": "QUEUED",
    "expiresAt": "2026-11-25T09:30:00.000Z",
    "assignments": [
      { "assignmentId": "b6d92f47-1c85-4a3e-9d70-5e8a1b207001", "roleCode": "BANK_BRANCH_MANAGER", "status": "PENDING" },
      { "assignmentId": "b6d92f47-1c85-4a3e-9d70-5e8a1b207002", "roleCode": "BANK_AUDITOR", "status": "PENDING" }
    ]
  }
}
```

## 9\. Concurrency, transaction and replay

One explicit READ COMMITTED SQL unit of work covers the Identity user and invitation, Authorization pending assignments and scopes, the outbox email and durable audit, committed all or nothing (all shared-schema writes: the audit and replay receipt use the shared outbox and shared ledger). Locks, in the 3.3.1.3 order and only the needed subset: invitee-email, user security gate, tenants:lifecycle:<tenantId> (Shared), tenants:org-structure:<tenantId> (Exclusive, always taken, including TENANT-only plans), protected-administration, Authorization role, delegation and assignment gates. Acquire before the authoritative re-read; keep transaction-owned until commit; no NOLOCK; no provider or network I/O inside SQL; bounded restart if discovery changes the lock set. The tenant hierarchy is read from tn\_<n> inside the same request; there is no distributed transaction (ADR-0070), so the org-structure lock is what stops a concurrent region or branch deactivation (3.5.4.16, 3.5.4.18, import apply) from invalidating the plan between validation and commit. Two simultaneous invitations for one email leave one success; the other is 409/1054.

Idempotency (BA6): the key is scoped by actor, operation and {tenantId}; the receipt (userId, invitationId, assignment ids, expiresAt only; no name, email or phone) lives in the shared SQL replay ledger for 24 hours (maximum 168). Current actor authority and fresh MFA are rechecked before replay; the same digest returns the original safe response without a second email or event; a different digest under the same key is 409/4203.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: DTO, unknown field, strict UUID, bad JSON, query present, missing or malformed Idempotency-Key |
| 0003 | 413 | Request payload too large | Reused: body above 32 KiB |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 1043 | 403 | Password change required | Reused |
| 1054 | 409 | User cannot be invited in the current state | Reused from 3.5.1.16: email unavailable, one-bank rule, live invitation |
| 1055 | 429 | Invitation management rate limit exceeded | Reused from 3.5.1.16: the shared invitation-management budget |
| 1056 | 503 | Invitation management temporarily unavailable | Reused from 3.5.1.16: a dependency (Notifications, outbox, lock, DB) could not take part; an Authorization outage in the access-plan and hierarchy step is 2020, not 1056 (D6) |
| 1073 | 503 | Authentication validation temporarily unavailable | Reused |
| 1093 | 422 | Bank invitation role or scope is not valid | NEW (this page): wrong scopeType for the role, duplicate role or id, empty ids, more than 20 ids in one assignment (BA12), region or branch unknown, in another bank or INACTIVE |
| 2008 | 403 | Operation not permitted | Reused: not a HR Head or Super Admin, no USER.INVITE, tenantId not the caller's bank, delegation refused |
| 2009 | 403 | Recent MFA assurance required | Reused (BA4) |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused: Authorization or the access-plan and hierarchy lookup unavailable (a tenant-schema read failure is 4205) |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused: Super Admin names an unknown bank |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused: bank not ACTIVE (BA2) |
| 4200 | 503 | Bank workspace is not ready | Decision BA2: tenant schema not READY (REGION or BRANCH plans) |
| 4203 | 409 | Bank administration idempotency key conflicts with an earlier request | Decision BA6 |
| 4204 | 429 | Bank administration rate limit exceeded | Decision BA7, with Retry-After |
| 4205 | 503 | Bank administration temporarily unavailable | Decision BA7: the limiter failed, or reading the tenant schema (regions and branches) failed (never an allow) |

Only 1093 is allocated by this page (Identity block 1093-1110, collision-checked 2026-11-23: unused in docs/blueprint/error-codes.md and src). A business permission denial is 403, temporary dependencies are 503, and resource existence is not disclosed before entry authority. Every returned code is a Swagger appCode enum with one example per status and code.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["mobileNumber must be 4-14 digits"]}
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

### HTTP 409 / 1054

```json
{"httpStatus":409,"httpError":"Conflict","appCode":"1054","message":"User cannot be invited in the current state","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 429 / 1055

Response header: Retry-After: 30 (computed from the limiter, not hardcoded).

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

### HTTP 422 / 1093

```json
{"httpStatus":422,"httpError":"Unprocessable Entity","appCode":"1093","message":"Bank invitation role or scope is not valid","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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

BA7: mutations 60 per IP and 20 per user per 60 seconds in a separate per-route bucket (module SQL counters; limiter failure is 503/4205, never an allow; 429/4204 carries Retry-After). Separately the Identity invitation-management budget shared with 3.5.1.16 and 3.5.11.31 applies (429/1055). Body 32 KiB, query deadline 10 seconds, 1-6 assignments, 1-20 ids per assignment. Counter keys use protected user and IP keys, never email, token or phone.

## 13\. Audit, notification and PII

- Audit events as 3.5.1.16 (no new event types): USER\_INVITED and USER\_INVITATION\_SENT (sent means durable acceptance, not delivery), plus Authorization's pending-assignment events. Resource types USER and USER\_INVITATION; metadata is ids only: tenantId, userId, invitationId, assignmentIds, roleCodes, regionIds, branchIds, send generation and the purpose marker BANK\_USER\_INVITATION. Never name, email, phone, token or link.

- Notification: one USER\_INVITATION email (invitationUrl, expiresInHours = 48) through the transactional outbox in the same transaction; QUEUED is not delivered. Resend uses the existing 3.5.1.17.

- PII: first name, last name, email and phone are confidential contact data, stored under existing SQL controls; redacted from logs, traces, the replay receipt and audit.

## 14\. Frontend behaviour

Add User on the HR Admin Users screen: load roles from GET /authorization/me/assignable-roles, regions and branches from 3.5.3.26 (or Tenant Management 3.5.4.14), build the plan per role (scope picker only for Regional and Branch Manager), generate one Idempotency-Key per submit attempt and reuse it on retry. Handle 2009 by running step-up MFA and retrying with the same key. 1093 means refresh the hierarchy lists; 1054 shows a generic cannot-invite message; 4002 and 4200 show a workspace-unavailable state. On 201 show Pending status and refresh 3.5.3.24 and 3.5.3.25. Never show success before the response.

## 15\. Acceptance tests

HR Head invites each of the six roles; HR Head for another tenantId is 403/2008 (indistinguishable from unknown); Super Admin any bank and unknown bank 404/4001; non-HR and Sales callers refused; missing or stale MFA; missing or malformed Idempotency-Key 400/0001; exact replay returns the original response with one email and one event set; different body under the same key is 4203; ids from another bank or INACTIVE refused 1093; Regional Manager with BRANCH scope refused; one-bank rule (email already invited by another bank, ACTIVE user, live invitation) 1054; concurrent invites for one email leave one; concurrent branch deactivation versus invite serialises on tenants:org-structure; tenant PROSPECT/INACTIVE 4002; tenant schema not READY 4200 for REGION/BRANCH plans only; Notifications disabled rolls everything back (1056); no token, email or phone in logs, audit or receipt; Invite HR Admin (3.5.11.31) and 3.5.1.16 regression (3.5.1.16 still 503/1056 for bank roles).

## 16\. Release dependencies and references

Depends on: the generalised bank-invitation service (refactor of the bank first-user service; no behaviour change for 3.5.11.31); the real tenant hierarchy adapter replacing UnavailableTenantHierarchyAdapter (A26); ADR-0070 infrastructure (tenant\_schemas, provisioner, TenantPrismaRegistry); seeded role display-name change (HR Admin, Banking Leadership, Audit Viewer, and so on; codes unchanged); lock-order update on 3.3.1.3; permission seed extension. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.5.1.16 Send User Invitation [[3.5.1.16. Send User Invitation API Specification]], 3.6.4.7 Tenant Schema Data Model [[3.6.4.7. Tenant Schema Data Model]], 3.5.1 Identity & Authentication API Index [[3.5.1. Identity & Authentication API Index]].

## Open items

- OI-1: this route answers 201 Created (3.5.1.16 answers 200). Confirmed by the PO (BA11, D7).

- OI-2: at most 20 scopes per role assignment, so a Regional or Branch Manager is limited to 20 regions or 20 branches per invitation. Confirmed by the PO (BA12, D8); more than 20 is 422/1093.

- OI-3: the BA7 mutation quota text names 4204 and 4205 for the module counters; this Identity page returns them for the route bucket and keeps 1055/1056 for the shared invitation budget and dependency failures. Confirm the split.

- OI-4: BA11 reads 3.5.1.1-series for the internal invite; this page treats it as 3.5.1.16 Send User Invitation (typo noted in the brief).
