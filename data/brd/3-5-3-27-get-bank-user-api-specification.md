---
pageId: "154337300"
title: "3.5.3.27. Get Bank User API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-12-05T03:25:30.288Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154337300/3.5.3.27.+Get+Bank+User+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.27. Get Bank User API Specification

**Approved design - 2026-11-23 (PO). Built and validated locally on 2026-12-05 (unit tests, and end to end on SQL Server through the real login); not pushed, not deployed.** Amended 2026-12-05 by PO rulings E6, R1 and R2 (repository decision record docs/decisions/2026-12-05-bank-user-reads.md). Publication is not code, migration, seed, CI or deployment evidence. Decisions: 3.5.4.0.1 Bank Administration Contract Decisions [[3.5.4.0.1. Bank Administration Contract Decisions]] (BA1-BA17).

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.3.27 Get Bank User |
| Method / path | GET /api/v1/tenants/{tenantId}/users/{userId} |
| Exposure | PUBLIC HTTP (the Sales View User, 3.5.3.16 GET /users/{userId}, is unchanged) |
| Owner | Tenant Management (route, bank gate, read quota, regions and branches from tn\_<n>); the user is composed from three read-only in-process ports: Authorization (this user's assignments and scopes, with their row versions), Identity (contact, status, invitation and sign-in facts) and Notifications (delivery status of the invitation email) |
| Consumer | Bank HR Admin web application, user details drawer and the Edit Access form (which needs the ETag) |
| Status | BUILT (local validation only; see the 3.5.3 User Management API Index [[3.5.3. User Management API Index]] and the 3.5.0 API Implementation Status Index) |

Details drawer of one bank user: contact, roles, organisation access, a status block and the actions the caller may take. It also returns the ba1. ETag that Update Bank User Access (3.5.2.30) requires in If-Match. Passwords, OTPs, tokens, invitation links and MFA material are never returned.

## 2\. Authentication, permission and scope

| Check | Rule |
| --- | --- |
| Session | Bearer access token, valid unrestricted Identity session; Authorization authoritative (503/2020) |
| Permission | BANK\_USER.READ (PO ruling E6, 2026-12-05; replaces USER.READ), seeded for BANK\_HR\_HEAD (HR Admin), BANK\_TECH\_ADMIN (Tech Admin), BANK\_BOARD\_DIRECTOR (Banking Leadership), BANK\_REGIONAL\_MANAGER (Regional Manager) and BANK\_BRANCH\_MANAGER (Branch Manager), not for BANK\_AUDITOR (Audit Viewer); a Super Admin holds it through the permission catalogue. Accepted at the TENANT scope of {tenantId} or at a REGION or BRANCH scope inside that bank (ruling R1): every holder reads any user of the bank. Otherwise 403/2008 |
| tenantId rule (BA1) | Caller's own bank only (403/2008 otherwise, no disclosure); Super Admin any bank, unknown 404/4001 |
| Tenant gate (BA2) | Bank ACTIVE (403/4002); tenant schema READY (503/4200) |
| Target visibility | The user must be in the bank cohort of 3.5.3.24. A user who does not exist, belongs to another bank or is internal is 404/3001 (User not found, fixed message, never echoing the id), decided only after entry authority. |
| Fresh MFA | Not required |

## 3\. Headers and preconditions

| Header | Rule |
| --- | --- |
| Authorization | Required Bearer; never logged |
| x-correlation-id | Optional UUID; returned as traceId |
| Idempotency-Key, If-Match | Not used on this read |
| Response | ETag (strong, quoted, ba1.) and Vary: Authorization; Cache-Control: no-store; Retry-After on 429 |

## 4\. Path, query and request DTO

{tenantId} and {userId} are strict UUIDs. No query parameters and no body (400/0001).

```typescript
type PathDto = { tenantId: string; userId: string };
type QueryDto = Record<string, never>;
```

## 5\. Request JSON and HTTP example

```http
GET /api/v1/tenants/5b2e9a14-6c3d-4f7a-8e21-0a9d3c7b1001/users/a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

## 6\. Business rules and processing

1. Guards, read quota (BA7), authorize BANK\_USER.READ for {tenantId}, resolve the tenant (BA1, BA2), then resolve the target inside the bank cohort.

2. Compose the user from Identity (name, email, phone, status, invitation and sign-in facts), Authorization (this user's assignments and scopes in this tenant only; assignments the user holds elsewhere are never shown), Notifications (delivery status of the invitation, ruling R2) and the bank's region and branch codes and names from the tenant schema. Any unreadable source fails the whole response (503/3010); a failure to read the tenant schema is 503/4205 (PO ruling 2026-11-24); a source that disagrees with another is an integrity failure (500/0000); no ETag is issued for a partial composition.

3. Status group and subStatus per BA13 (PO ruling D4): group ACTIVE with subStatus ACTIVE, LOCKED or SUSPENDED; group PENDING with subStatus PENDING, EXPIRED or DELIVERY\_FAILED; group DELETED with subStatus DEACTIVATED or INACTIVE. subStatus carries the exact stored value, except that an invited user is EXPIRED when the invitation is EXPIRED or past its expiry, and DELIVERY\_FAILED when the invitation has not expired and Notifications records its latest email as failed (ruling R2). EXPIRED wins over DELIVERY\_FAILED.

4. Flags for the caller, computed from current authority and are advisory (each action route decides again, with fresh MFA where required):

    - canEdit: the user is live (status group ACTIVE or PENDING), the caller holds USER.UPDATE for this bank, and the target is not the caller (own access is changed by a Super Admin). The flag is advisory and does not evaluate the delegation rules: Update Bank User Access (3.5.2.30) decides those, per role, when it runs.

    - canDelete: status group ACTIVE or PENDING, caller holds USER.DEACTIVATE for this bank, target is not the caller, and no protected-role safeguard applies (for example the last HR Admin of the bank).

    - canRestore: status group DELETED (subStatus DEACTIVATED or INACTIVE, both restorable through the same reactivate route; PO ruling 2026-11-24) and the caller holds USER.DEACTIVATE for this bank.

    - canResend: status group PENDING (subStatus PENDING, EXPIRED or DELIVERY\_FAILED), caller holds USER.INVITE for this bank, and the resend limit of 3.5.1.17 is not exhausted.

5. Compute the ba1. ETag from the same composed state (section 9). Reads write nothing and emit no business audit event.

## 7\. Response DTO and field semantics

```typescript
type DataDto = {
  userId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: { countryCode: string; mobileNumber: string };
  roles: Array<{
    assignmentId: string;
    roleCode: BankRoleCode;
    displayName: string;                  // seeded display name, for example Branch Manager
    scopeType: 'TENANT' | 'REGION' | 'BRANCH';
    assignmentStatus: 'ACTIVE' | 'PENDING';
  }>;
  organisationAccess: {
    tenantWide: boolean;                  // true when any role has TENANT scope
    regions: Array<{ regionId: string; regionCode: string; regionName: string }>;
    branches: Array<{ branchId: string; branchCode: string; branchName: string; regionId: string; regionCode: string }>;
  };
  statusBlock: {
    status: 'ACTIVE' | 'PENDING' | 'DELETED';   // group (BA13, D4)
    subStatus: 'ACTIVE' | 'LOCKED' | 'SUSPENDED' | 'PENDING' | 'EXPIRED' | 'DELIVERY_FAILED' | 'DEACTIVATED' | 'INACTIVE'; // exact stored value
    // status ACTIVE -> ACTIVE, LOCKED, SUSPENDED; PENDING -> PENDING, EXPIRED, DELIVERY_FAILED; DELETED -> DEACTIVATED, INACTIVE
    invitedAt: string | null;
    invitationId: string | null;          // present while PENDING
    invitationExpiresAt: string | null;
    deliveryStatus: 'QUEUED' | 'SENT' | 'FAILED' | null;
    activatedAt: string | null;           // first activation
    lastSignInAt: string | null;
    deletedAt: string | null;             // set while status is DELETED
  };
  flags: { canEdit: boolean; canDelete: boolean; canRestore: boolean; canResend: boolean };
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto; meta: { evaluatedAt: string } }
// Never returned: password or hash, OTP, token, invitation URL, MFA secret, employeeCode, department, reporting line.
```

## 8\. Success JSON

Response header: `ETag: "ba1.Qm9uZUJhbmtVc2VyRXhhbXBsZUV0YWcwMDAwMDAwMDA"`

```json
{
  "httpStatus": 200,
  "message": "Success",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "a7c2e5b1-4d93-4f68-9b0e-1c6d8f405002",
    "firstName": "Rahul",
    "lastName": "Kulkarni",
    "fullName": "Rahul Kulkarni",
    "email": "rahul.kulkarni@vishwasbank.example",
    "phone": { "countryCode": "+91", "mobileNumber": "9822012345" },
    "roles": [
      { "assignmentId": "b6d92f47-1c85-4a3e-9d70-5e8a1b207001", "roleCode": "BANK_BRANCH_MANAGER", "displayName": "Branch Manager", "scopeType": "BRANCH", "assignmentStatus": "ACTIVE" },
      { "assignmentId": "b6d92f47-1c85-4a3e-9d70-5e8a1b207002", "roleCode": "BANK_AUDITOR", "displayName": "Audit Viewer", "scopeType": "TENANT", "assignmentStatus": "ACTIVE" }
    ],
    "organisationAccess": {
      "tenantWide": true,
      "regions": [],
      "branches": [
        { "branchId": "3f6a1b92-8d47-4e05-b2c9-7a1e5d304001", "branchCode": "BR-001", "branchName": "Shivajinagar", "regionId": "9d4c7e10-2b5a-4c38-a1f6-3e8b7d201001", "regionCode": "REG-01" }
      ]
    },
    "statusBlock": {
      "status": "ACTIVE",
      "subStatus": "ACTIVE",
      "invitedAt": "2026-11-10T09:30:00.000Z",
      "invitationId": null,
      "invitationExpiresAt": null,
      "deliveryStatus": null,
      "activatedAt": "2026-11-11T05:12:00.000Z",
      "lastSignInAt": "2026-11-22T10:15:00.000Z",
      "deletedAt": null
    },
    "flags": { "canEdit": true, "canDelete": true, "canRestore": false, "canResend": false }
  },
  "meta": { "evaluatedAt": "2026-11-23T09:30:00.000Z" }
}
```

## 9\. Concurrency, transaction and replay

Read-only, READ COMMITTED, no application locks, no NOLOCK. ETag (BA5 convention, strong, quoted, opaque): `ba1.` followed by the unpadded base64url SHA-256 over the bank, the canonical user id, Identity contact\_version and stored status, and the sorted ids, statuses and row versions of the user's assignments and scopes in this tenant (the bank user access version). It is the value 3.5.2.30 requires in If-Match, and it changes when contact, status or the access plan changes, so a stale form is refused with 412/4202 (a missing If-Match is 428/4201). It is not the login-only users.row\_version, and it is not the um1. or um2. ETag of the Sales user routes, which 3.5.2.30 does not accept. Vary: Authorization because the flags are caller-specific; the ETag excludes the flags. No replay.

## 10\. Error contract

| appCode | HTTP | Exact message | When / source |
| --- | --- | --- | --- |
| 0000 | 500 | Unexpected system failure | Reused |
| 0001 | 400 | Validation failed | Reused: bad tenantId or userId, query or body present |
| 1020 | 401 | Authenticated session is invalid or expired | Reused |
| 1043 | 403 | Password change required | Reused |
| 1073 | 503 | Authentication validation temporarily unavailable | Reused |
| 2008 | 403 | Operation not permitted | Reused: no BANK\_USER.READ, tenantId not the caller's bank |
| 2020 | 503 | Authorization operation temporarily unavailable | Reused |
| 3001 | 404 | User not found | Reused from 3.5.3.16: absent, other bank, internal or outside the cohort; same answer for all |
| 3010 | 503 | User directory temporarily unavailable | Reused from 3.5.3.1: a part of the composition (including the Users module's own hierarchy lookup) could not be read, so no ETag; a tenant-schema read failure is 4205 |
| 3011 | 429 | User directory rate limit exceeded | Reused from 3.5.3.1, with Retry-After |
| 4001 | 404 | Tenant {tenantId} could not be found | Reused |
| 4002 | 403 | Access to this organisation is currently disabled. | Reused |
| 4200 | 503 | Bank workspace is not ready | Decision BA2 |
| 4205 | 503 | Bank administration temporarily unavailable | PO ruling 2026-11-24: reading the tenant schema (regions and branches in tn\_<n>) failed; no ETag is issued |

No new appCode on this page. The Users module's own hierarchy outage and the read quota use 3010/3011; a tenant-schema read failure is the existing 4205. Business denial is 403, dependency outage 503, existence not disclosed before authority.

## 11\. Error JSON examples

### HTTP 500 / 0000

```json
{"httpStatus":500,"httpError":"Internal Server Error","appCode":"0000","message":"Unexpected system failure","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 400 / 0001

```json
{"httpStatus":400,"httpError":"Bad Request","appCode":"0001","message":"Validation failed","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":["userId must be a UUID"]}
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

### HTTP 404 / 3001

```json
{"httpStatus":404,"httpError":"Not Found","appCode":"3001","message":"User not found","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 503 / 3010

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"3010","message":"User directory temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

### HTTP 429 / 3011

```json
{"httpStatus":429,"httpError":"Too Many Requests","appCode":"3011","message":"User directory rate limit exceeded","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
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

### HTTP 503 / 4205

```json
{"httpStatus":503,"httpError":"Service Unavailable","appCode":"4205","message":"Bank administration temporarily unavailable","traceId":"2efa93bb-3ab4-42ac-b29e-cac799034e67","data":[]}
```

## 12\. Rate limits and payload bounds

BA7 reads: 120 per IP and 60 per user per 60 seconds, own bucket; 429/3011 with Retry-After; limiter failure 503/3010. No body, no query. Query deadline 10 seconds. At most 6 roles and, per role, the scopes of the 20-scope assignment cap.

## 13\. Audit, notification and PII

No audit event, no notification, no session renewal. Name, email and phone are confidential contact data, returned only to an authorised caller, never logged or traced. Passwords, hashes, OTPs, tokens, links and MFA data are never returned. A 3001 refusal is not audited as a business event.

## 14\. Frontend behaviour

Open the drawer on row click. Show contact, roles with display names and scopes, organisation access (All branches when tenantWide), and the status block (the group with its subStatus label: Active, Locked, Suspended, Pending, Expired, Delivery failed, Deactivated, Inactive; last sign-in, deleted date). Show Edit, Delete, Restore and Resend only when the matching flag is true; the flags are advisory and a refusal (2008) after clicking is handled as a normal denial. Keep the ETag from this response for the Edit Access form and send it in If-Match to 3.5.2.30; re-fetch on 412. 3001 closes the drawer and refreshes the list.

## 15\. Acceptance tests

Fields and nulls for each stored status: ACTIVE, LOCKED and SUSPENDED (group ACTIVE), PENDING live, EXPIRED and DELIVERY\_FAILED (group PENDING), DEACTIVATED and INACTIVE (group DELETED); canRestore true for both DEACTIVATED and INACTIVE; only this bank's assignments are shown (a user who also appears in another bank is impossible by the one-bank rule A29, but a stray other-bank assignment is never leaked); other-bank, internal and absent users all 3001; HR Head of another bank 403/2008; Super Admin any bank; flags per role, status group and self target, including the last HR Admin; ETag changes with contact, status or access plan changes and is stable otherwise; no ETag on 503 (Users hierarchy outage 3010 and tenant-schema read failure 4205); no password, OTP, token or link in the body or logs; tenant not ACTIVE or schema not READY; read quota.

## 16\. Release dependencies and references

Same as 3.5.3.24, plus the access-plan version (assignment and scope ids, statuses and row versions) exposed by Authorization's read port for the ba1. ETag and the last-active-HR-Admin check used by canDelete. References: 3.5.4.0.1 decisions [[3.5.4.0.1. Bank Administration Contract Decisions]], 3.5.3.24 List Bank Users [[3.5.3.24. List Bank Users API Specification]], 3.5.2.30 Update Bank User Access, 3.5.3 User Management API Index [[3.5.3. User Management API Index]].

## Open items

- OI-1: resolved by the PO (BA5, D3): the bank user access ETag uses its own prefix ba1. (canonical input: the access plan version), so it never meets the um1. or um2. ETags of the Sales user routes.

- OI-2: canEdit and canDelete are false for the caller's own account (an HR Admin cannot edit or delete themself); confirm.

- OI-3: the last-HR-Admin safeguard (canDelete false) assumes the BANK\_HR\_HEAD anti-lockout of the protected-role rules; confirm that it applies to banks.
