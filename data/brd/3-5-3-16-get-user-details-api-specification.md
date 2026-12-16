---
pageId: "117145936"
title: "3.5.3.16. Get User Details API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-29T01:08:03.034Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117145936/3.5.3.16.+Get+User+Details+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.16. Get User Details API Specification

**Table of Contents**

> **Info**
>
> Release 1 amendment, PO-approved 2026-10-28

> **Info**
>
> Approved user-lifecycle design on 2026-10-18

## 1\. API purpose and interface

| Property | Contract |
| --- | --- |
| API | 3.5.3.16 Get User Details |
| Method / endpoint | GET /api/v1/users/{userId} |
| Owner / consumer | User Management / authenticated frontend |
| Exposure / release | PUBLIC HTTP/REST; BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |

Read-only View User modal. Core contact/organisation data; Release 1 adds state, allowedActions, pendingInvitationId and assignedBanks to the same response.

## 2\. Authentication and authorization

USER.READ+directory target policy OR TEAM.READ+self/team target policy. No fresh MFA. Release 1 visibility: every Sales caller may view every Sales member and the root; any other target is 404/3001.

| Actor with current scoped permission | View | Edit / Deactivate |
| --- | --- | --- |
| Super Admin | Every Sales member and the root (including self) | Other Sales users across the organisation; root/self-deactivation not permitted |
| Sales Head | Every Sales member and the root | Managers/Executives in own downline only |
| Sales Manager | Every Sales member and the root | Own reporting Executives only |
| Sales Executive | Every Sales member and the root (USER.READ granted to SALES\_EXECUTIVE at PLATFORM) | No administrative edits or deactivation |
| Other/non-Sales-only | No Sales visibility; 404/3001 | No new administrative authority |

Current grants and business scope both apply; role names/profile labels alone are not authority. Release 1: read visibility is flat and grants no action; allowedActions reports what the caller may do, and every mutation re-authorizes against the write downline. Generic directory authority is USER.READ; own/team profile reads may instead use TEAM.READ with the same self/subtree policy. A target that is neither a Sales member nor the root, or does not exist, is 404/3001 after entry authority, without existence disclosure. Missing operation authority 403/2008.

## 3\. Headers and data classification

Bearer-only current Identity guard; HTTPS, no-store, x-correlation-id. No unconditional Origin check/cookie mutation. Disable automatic weak ETags. Release 1: Get User Details and the Update, Deactivate and Reactivate responses emit the caller-specific strong um2 ETag, with Cache-Control: no-store and Vary: Authorization. No credentials, tokens, OTP, counters or raw notes in responses/logs. Reads do not renew session idle time. Edit options deliberately require fresh assurance for their sensitive management permission; ordinary directory/static reads remain unchanged.

PATCH/POST body maximum 32KiB. Required If-Match (um2) on writes; Deactivate and Reactivate also require Idempotency-Key. Invalid current session 401/1020, restricted 403/1043, authentication dependency 503/1073. Owning Authorization unavailable 503/2020.

## 4\. Request DTO and validation

```typescript
interface UserPathDto {userId:string;} // UUID path; no query/body
```

Strict canonical UUIDs,exact enums,unknown/repeated scalar/body fields400/0001. Paged helpers:page1–10000,limit1–100/default20 using validated config; optional search1–100 where specified. Static /configuration registers before /:userId. Entry permission precedes target disclosure. Missing/foreign target share404/3001 after allowed entry.

## 5\. Request JSON and HTTP example

```http
GET /api/v1/users/7ed1b478-f3d8-466f-9216-3e10eaa31403
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON:not applicable; no body.

## 6\. Business rules and processing

Return consistent employee/name/contact/Department/reporting/first-activation data, plus (Release 1) state, allowedActions and assignedBanks. Read visibility grants no assignment or mutation authority. Return one caller-specific strong um2 ETag for the complete response body. No credentials/security counters. Fail closed: if any covered field cannot be read, return 503/3010 (503/2020 for Authorization) with no ETag and no partial body.

## 7\. Concurrency and transactions

- Release 1 (replaces all um1 text): GET core user detail returns one strong ETag that is caller-specific: "um2.<43 base64url characters>", the SHA-256 of the canonical JSON of schema: 2 and the caller's user id; every field um1 covered; the reporting line shown (the current line, or the retained line for a DEACTIVATED user, including status and endReason); stateId and the state's status; assignedBanks exactly as returned; and allowedActions exactly as returned. It validates the whole body for the calling user, so a change to only the caller's allowed actions also changes it. It is not an authentication token or client rowVersion. um1 values are refused with 412/3022.

- Update, Deactivate and Reactivate evaluate in this order: (1) request shape 400/0001, rate limit 429/3028, Idempotency-Key presence where required 428/3017; (2) target exists and is a Sales member, else 404/3001; (3) current authorization: permission at PLATFORM, write downline, protected target 403/2008, self or root 409/3026; (4) fresh MFA 403/2009; (5) If-Match: missing 428/3017; weak, a list, \* or malformed 400/0001; otherwise compared under the operation's locks with the um2 the server computes for the same caller now, a difference being 412/3022; (6) business rules. A caller who has lost authority receives the refusal from step 3 or 4, never 412; an authorized caller presenting a stale version receives 412.

- Planned for R5, not in force in Release 1 (Preview User Deactivation is not exposed): deactivation preview is a passive GET, with no receipt write/session renewal. Return the target managementVersion, recipient, full counts, blockers and dp1.<base64urlSHA256> previewVersion.

- Planned for R5, not in force in Release 1: hash a canonical versioned impact snapshot: actorId, targetId, target management state, recipient identity/eligibility versions, all direct-report IDs/versions/pending-plan versions, all personally owned bank/target IDs and versions or a provider's proven equivalent owner-generation stamp. Counts alone are insufficient. Never return raw fingerprint inputs/large ID arrays.

- Planned for R5, not in force in Release 1: preview fingerprint is unsigned and stateless; no new signing secret/table/expiry claim. It proves neither issuance nor permission. A client-supplied hash cannot bypass current authorization or exact server recomputation. Any material change requires a new preview 409/3025 even when counts remain equal.

- Every CRM assignment/transfer/reporting writer must participate in the same affected-owner/hierarchy lock/fencing protocol. Acquire user gates in sorted order,Department catalogue if needed,hierarchy,protected-administration,Authorization gates,then CRM owner/record gates in stable order. If discovered impact changes the lock set, rollback and bounded restart under the existing protocol.

- Keep the entire action in one SQL UOW; adapters using incompatible stores cannot claim distributed atomicity. Such a provider choice needs a separately approved durable orchestration design before exposure. No app mutex held across remote provider I/O.

## 8\. Success DTO

```typescript
interface UserDetailDto {
 userId:string;employeeCode:string|null;firstName:string;middleName:string|null;lastName:string;displayName:string;
 email:string;countryCode:string|null;mobileNumber:string|null;avatar:{url:string;updatedAt:string}|null;
 primaryRole:{roleId:string;roleCode:string;name:string}|null;
 department:{departmentId:string;departmentCode:string;name:string;status:'ACTIVE'|'INACTIVE'}|null;
 reportingManager:{userId:string;displayName:string;positionCode:string;
  reportingLineStatus:'PENDING'|'ACTIVE'|'ENDED'}|null; // Release 1: ENDED = retained manager of a DEACTIVATED user
 joinedAt:string|null;dateOfJoining:string|null;
 status:'INVITED'|'REGISTERED'|'ACTIVE'|'INACTIVE'|'LOCKED'|'SUSPENDED'|'DEACTIVATED';
 directoryStatus:'PENDING'|'ACTIVE'|'INACTIVE';
 // Release 1 additions
 state:{stateId:string;code:string;name:string;kind:string;status:'ACTIVE'|'INACTIVE'}|null; // null = All India
 allowedActions:Array<'EDIT'|'DEACTIVATE'|'REACTIVATE'|'RESEND_INVITATION'>; // advisory, sorted in this order
 pendingInvitationId:string|null; // uuid; newest PENDING or EXPIRED invitation, set only while allowedActions includes RESEND_INVITATION (ruling 9)
 assignedBanks:Array<{prospectId:string;bankName:string;relation:'PROSPECT_OWNER'|'PROPOSED_PROSPECT_OWNER'}>; // sorted by prospectId
}
// Full envelope:{httpStatus:200,message:string,traceId:string,data:<endpoint DTO>}.
// Headers: ETag "um2.<43 base64url characters>" (caller-specific), Cache-Control: no-store, Vary: Authorization.
```

## 9\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Get User Details completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
    "employeeCode": "EMP-2004",
    "firstName": "Rahul",
    "middleName": null,
    "lastName": "Kulkarni",
    "displayName": "Rahul Kulkarni",
    "email": "rahul@example.invalid",
    "countryCode": "+91",
    "mobileNumber": "9876543213",
    "avatar": null,
    "primaryRole": {
      "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31004",
      "roleCode": "SALES_EXECUTIVE",
      "name": "Sales Executive"
    },
    "department": {
      "departmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31001",
      "departmentCode": "SALES",
      "name": "Sales",
      "status": "ACTIVE"
    },
    "reportingManager": {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
      "displayName": "Saurabh Rane",
      "positionCode": "SALES_MANAGER",
      "reportingLineStatus": "ACTIVE"
    },
    "joinedAt": "2026-10-17T10:00:00.000Z",
    "dateOfJoining": "2026-10-17",
    "status": "ACTIVE",
    "directoryStatus": "ACTIVE",
    "state": {
      "stateId": "7ed1b478-f3d8-466f-9216-3e10eaa31501",
      "code": "IN-MH",
      "name": "Maharashtra",
      "kind": "STATE",
      "status": "ACTIVE"
    },
    "allowedActions": ["EDIT", "DEACTIVATE"],
    "pendingInvitationId": null,
    "assignedBanks": [
      { "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa31701", "bankName": "Example Co-operative Bank", "relation": "PROSPECT_OWNER" },
      { "prospectId": "7ed1b478-f3d8-466f-9216-3e10eaa31702", "bankName": "Sample Urban Bank", "relation": "PROPOSED_PROSPECT_OWNER" }
    ]
  }
}
```

## 10\. Error contract

```typescript
interface ApiErrorResponseDto {httpStatus:number;httpError:string;appCode:string;message:string;traceId:string;data:string[];}
```

| HTTP | appCode | Message |
| --- | --- | --- |
| 500 | 0000 | Unexpected system failure |
| 400 | 0001 | Validation failed |
| 401 | 1020 | Authenticated session is invalid or expired |
| 403 | 1043 | Password change required |
| 503 | 1073 | Authentication validation temporarily unavailable |
| 403 | 2008 | Operation not permitted |
| 503 | 2020 | Authorization operation temporarily unavailable |
| 404 | 3001 | User not found |
| 503 | 3010 | User directory temporarily unavailable |
| 429 | 3011 | User directory rate limit exceeded |

3022–3028 are approved DESIGN allocations; verify against the current repo registry before exposure. Existing3001 not-found,3017 precondition,3021 replay meanings stay central. Preserve exact existing global/Identity/Authorization wording; do not silently renumber collisions.

## 11\. Error JSON examples and Swagger

### HTTP 500 / 0000

```json
{
  "httpStatus": 500,
  "httpError": "Internal Server Error",
  "appCode": "0000",
  "message": "Unexpected system failure",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 400 / 0001

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    "Request contains an invalid or unsupported field"
  ]
}
```

### HTTP 401 / 1020

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1020",
  "message": "Authenticated session is invalid or expired",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 1043

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1043",
  "message": "Password change required",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 1073

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1073",
  "message": "Authentication validation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 2008

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "2008",
  "message": "Operation not permitted",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 2020

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "2020",
  "message": "Authorization operation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 404 / 3001

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "3001",
  "message": "User not found",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 3010

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "3010",
  "message": "User directory temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 429 / 3011

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "3011",
  "message": "User directory rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Swagger appCode enum per status and one example per code/status.429 includes Retry-After. Central registry wording wins if an existing historical message differs.

## 12\. Models and owning services

Identity:users/contact/status/security; User Management:profiles/reporting/Department/user\_management\_actions; Authorization:primary assignment/delegation/survivor; CRM:ownership/target/history through owning ports. Reuse shared UOW,locks,clock,replay ledger and durable Audit. No foreign repository writes/loopback HTTP. See3.6.3.6,3.6.3.7,3.4.12.2.

## 13\. Audit, notifications and approvals

Register exact owning events before implementation:USER\_UPDATED for Identity contact transitions,existing USER\_BUSINESS\_PROFILE\_UPDATED/reporting events for User Management,Authorization's true assignment events,USER\_DEACTIVATED and USER\_DEACTIVATION\_COMPLETED for the actual deactivation and action summary. Source modules retain registered casing. Only safe field-name indicators,reason code,counts and actionId in generic Audit payloads; never raw names/phone/reasonNote. Typed actor/affected-user/resource/correlation fields and durable SQL outbox acceptance are mandatory. No duplicate event on no-op/replay. Reads have no business events; existing security-denial/step-up audit remains. No new email/template or Approval workflow is introduced.

## 14\. Limits, configuration, secrets and jobs

Reads reuse directory quotas120/IP60/user/window60 per route. Mutations use60/IP20/user/window60 per route from validated USER\_MANAGEMENT\_MUTATION\_RATE\_LIMIT\_\* config. Preview/options use read quotas despite fresh MFA. Deactivation counts owned bank rows+incomplete target rows+direct-report rewrites:default1000/hard10000 synchronous items. Above capacity409/3026 requires a separately reviewed controlled process, not partial commits. Shared SQL/UOW timeout applies; provider/lock/Audit unavailability503/3027. Receipt TTL24h/default,max168h. No new secret,preview signing key,background transfer job or notification.

## 15\. Frontend behaviour

Email/code/joining date disabled; Sales Department read-only. Retain first/middle/last names. Use configuration for reason labels and target edit-options for roles/managers. Release 1: the assigned-banks section renders assignedBanks from this response, labelling a proposal (PROPOSED\_PROSPECT\_OWNER) separately from ownership; modal actions follow allowedActions. 412 requires refreshed user state. No optimistic success before commit. Deactivation preview is not in Release 1; reactivation is 3.5.3.23 Reactivate User. No self-profile photo, email change or generic status endpoint is added.

## 16\. Acceptance and release gates

- Real permission/actor matrix: flat view for every Sales caller including Executives and the root (Release 1), no edit outside the write downline, non-Sales targets 404/3001, multi-role authority and safe target disclosure; allowedActions per role and target status; caller-specific um2 ETag changes when only the caller's allowed actions change; fail-closed 503 with no ETag.

- Immutable/unknown inputs,pair phone normalization,name bounds,target lifecycle,current no-op versus stale If-Match,ambiguous primary assignment and preservation of secondary roles.

- Role/parent simulation,preferred/fallback manager rules,existing-report incompatibility,pending source-plan migration,cycle prevention and no portfolio movement on Edit.

- Preview/commit races:same counts with changed IDs,manager/account deactivation,new assignments,report changes,rule revocation; one compatible winner and complete rollback.

- Session/refresh/challenge invalidation,login blocked after deactivation,protected administrator survivor races,dates/completion credit preserved.

- Concurrent exact replay/body conflict,failed Audit/CRM rollback,one action row/event set per real success. Real SQL lock-order and actual CRM atomicity/provider tests before exposure.

- Swagger DTO/error appCode enums and one JSON per code/status; measure queries and transaction volume. Local validation,CI,migrations and providers are separate gates.

Core view/contact edit/configuration may proceed after prior foundations. Role/reporting edits require the published USER\_UPDATE Authorization adapter and hierarchy simulation. Assigned-tenants,preview andDeactivate remain unexposed until actual CRM ownership/target/transfer persistence and atomic adapters exist. No stop-gap model or fake zero/null workload. One migration owner; retained environments need forward migrations. Publication does not mark implementation built.

## Related lifecycle specifications and implementation boundaries

| Page | Purpose |
| --- | --- |
| 3.5.3.16. Get User Details API Specification | GET /api/v1/users/{userId} |
| 3.5.3.17. Update User API Specification [[3.5.3.17. Update User API Specification]] | PATCH /api/v1/users/{userId} |
| 3.5.3.18. Preview User Deactivation API Specification [[3.5.3.18. Preview User Deactivation API Specification]] | GET /api/v1/users/{userId}/deactivation-preview |
| 3.5.3.19. Deactivate User API Specification [[3.5.3.19. Deactivate User API Specification]] | POST /api/v1/users/{userId}/deactivate |
| 3.5.3.20. List User Edit Options API Specification [[3.5.3.20. List User Edit Options API Specification]] | GET /api/v1/users/{userId}/edit-options |
| 3.5.3.21. Get User Management Configuration API Specification [[3.5.3.21. Get User Management Configuration API Specification]] | GET /api/v1/users/configuration |
| 3.5.3.22. List User Assigned Tenants API Specification [[3.5.3.22. List User Assigned Tenants API Specification]] | GET /api/v1/users/{userId}/assigned-tenants |
| 3.6.3.6. User Management Actions [[3.6.3.6. User Management Actions]] | New SQL action history |
| 3.6.3.7. User Management Version and Deactivation Impact Read Model [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] | Logical version/impact model |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] | Future CRM transfer adapter contract |

3.5.3.0 §14 approved lifecycle decisions [[3.5.3.0. Create User and Department Contract Decisions]]; constants/errors/Audit [[3.3.4.1. User Management Code Constants]]; non-secret limits [[3.3.4.2. User Management Non-Secret Configuration]]; owning utilities and exact replay order [[3.4.4.2. User Management Module Utilities and Contracts]]; AuthorizationI2 USER_UPDATE extension [[3.5.2.I2. Validate Role Assignment Contract Specification]]. Implementation status per route: see the 3.5.0 API Implementation Status Index. The four core lifecycle/helper APIs, Deactivate User and Reactivate User are BUILT (Release 1 on feat/r1-user-management, PR #140 into dev, 2026-10-29; not yet deployed); Preview and Assigned Tenants remain NOT STARTED/unexposed.

Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.

## 18 October 2026 — Identity contact version and management ETag clarification

users.contact\_version is INT NOT NULL DEFAULT 0 with CHECK (contact\_version >= 0). Identity owns this concurrency value. Every actual change to managed first/middle/last names or canonical phone increments it in the same SQL statement as the contact write; case-only changes count. Compare normalized values with case-sensitive/binary semantics rather than relying on the database's case-insensitive equality. Exact normalized no-op changes nothing.

Login, session activity, status-only, email-only and MFA-only changes do not increment contact\_version. It is not an editable field, public DTO property or access-token claim and is not exported in the published Identity read views. Preserve the value on seed reruns; do not reset it to zero. Exhaustion must fail safely without wrapping.

Release 1: the um1 validator described here is withdrawn and um1 values are refused with 412/3022. contact\_version and the other owning source versions remain internal concurrency values. The ETag is now the caller-specific um2 SHA-256 of the canonical JSON of schema 2, the caller's user id, every field um1 covered, the reporting line shown, stateId and the state's status, assignedBanks and allowedActions exactly as returned. Do not hash users.row\_version: login must not invalidate an Edit.

Re-read and compare inside the published transaction/gates. A contact change followed by restoration still invalidates the old validator. Status and other relevant current state remain inputs even though they do not increment contact\_version. This is a current-state precondition, not a security token; authorization and hierarchy eligibility are always revalidated.

## 18 October 2026 — primary role response clarification

primaryRole is nullable in UserDetailDto and the Update User response. For Sales, return the role matching the canonical business-profile position, including pending/inactive users; it is not selected arbitrarily from currently effective access grants. For an otherwise authorized non-Sales representation return the single unambiguous applicable PLATFORM role; root/no-position or ambiguous cases return null. This does not widen target visibility.

Business-position display resolution and primary-assignment mutation resolution are separate. Role replacement requires exactly one eligible primary assignment identified by position, scope and provenance; ambiguity is 409/3023. Preserve unrelated grants and validity bounds. An otherwise permitted contact-only edit need not fail solely because role replacement would be ambiguous.

## 18 October 2026 — current manager and dependency errors

reportingManager in core Get User Details is resolved from the current PENDING/ACTIVE reporting line. Release 1: for a DEACTIVATED user it is the retained manager (the manager\_user\_id of the line ended with USER\_DEACTIVATED, found through the target's newest DEACTIVATE\_USER action) with reportingLineStatus ENDED, matching List Users. The retained manager is display and reactivation-authority information only, never an editable current placement. With no current or retained line it is null.

Authorization dependency failure at entry or during response composition remains 503/2020, message Authorization operation temporarily unavailable. Do not remap it to 3010. Use 503/3010 for the owning directory/read-model or distributed read-limiter unavailability; unavailable Identity authentication validation remains 503/1073. Failures never become an empty or partially composed success.

## 18 October 2026 — implementation evidence boundary

Reported implemented on local feat/user-lifecycle from feat/user-management at 2b16942. No push or pull request yet; GitHub Actions and deployed migrations have not run for this slice. This records the implementation session's report, not an independent repository review. Canonical implementation status is in 3.5.0.

## Release 1 amendment (28 October 2026)

PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md), including ruling 9 (pendingInvitationId). Implementation status: BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed; see 3.5.0.

### Visibility

Every Sales member and the root, for every Sales caller (Super Admin root, Head, Manager, Executive). Anyone else is 404/3001. Visibility grants no action.

### state

state: { stateId, code, name, kind, status } | null. stateId references one row of Tenants' State and Union Territory catalogue (geographic\_subdivisions); null means All India. A stored state that later becomes INACTIVE is still shown, with its status. State grants no authority, visibility or default filter.

### allowedActions (advisory, permission-aware)

("EDIT" | "DEACTIVATE" | "REACTIVATE" | "RESEND\_INVITATION")\[\], sorted in that order. An action is listed only when the caller holds its permission at PLATFORM (EDIT: USER.UPDATE; DEACTIVATE and REACTIVATE: USER.DEACTIVATE; RESEND\_INVITATION: USER.INVITE), the target is in the caller's write downline (through the retained placement for a DEACTIVATED target), and the target status allows it (EDIT: INVITED, REGISTERED, ACTIVE; DEACTIVATE: any status except DEACTIVATED; REACTIVATE: DEACTIVATED; RESEND\_INVITATION: INVITED with a PENDING or EXPIRED invitation). It ignores MFA freshness, Sales obligations and recipient availability. Every mutation re-authorizes under its own locks.

**pendingInvitationId (PO ruling 9, 2026-10-28).** string (uuid) | null: the newest PENDING or EXPIRED invitation of the user, set only while allowedActions includes RESEND\_INVITATION, so the View User modal's Resend action calls POST /identity/invitations/{invitationId}/resend directly; null otherwise. RESEND\_INVITATION is offered only for an INVITED user who has a PENDING or EXPIRED invitation. Identity serves it through a new read on its existing USER\_CONTACT\_PORT (findOpenInvitations), an extension of an existing internal contract, not a new API. Implemented locally (unit tests only), not deployed; see 3.5.0.

### assignedBanks

\[{ prospectId, bankName, relation }\], sorted by prospectId, read through 3.5.11.I1 Sales User Obligations.

| relation | Meaning |
| --- | --- |
| PROSPECT\_OWNER | Current effective ownership: owner\_user\_id = the user, admission\_state = ACCEPTED, archived\_at IS NULL. |
| PROPOSED\_PROSPECT\_OWNER | A pending proposal: proposed\_owner\_user\_id = the user, admission\_state = PENDING\_REVIEW. This is not ownership. |

- A proposal is never described, labelled or counted as current ownership.

- R5 adds target relations to the same array.

- My Team's assignedTenants KPI is unchanged: it counts only accepted, non-archived prospects with effective ownership and never includes proposals.

**PO ruling 2026-10-29: converted banks stay with their users.** A bank whose prospect has converted to a client stays with its owner. PROSPECT\_OWNER (and the Deactivate User obligations count) includes every accepted, unarchived owned prospect whatever its organisation\_status; only the Sales pipeline list additionally filters on PROSPECT.

### Deactivated user

reportingManager is the retained manager, with reportingLineStatus "ENDED".

### ETag (um2)

- The ETag is a strong validator of the whole body for the calling user: "um2.<43 base64url characters>", the SHA-256 of the canonical JSON of schema: 2 and the caller's user id; every field um1 covered; the reporting line shown (current, or retained for a DEACTIVATED user, including status and endReason); stateId and the state's status; assignedBanks exactly as returned; allowedActions exactly as returned.

- Responses carry Cache-Control: no-store and Vary: Authorization.

- Get User Details fails closed if any covered field cannot be read: 503/3010, or 503/2020 for Authorization, with no ETag.

- um1 values are not accepted after this change (412/3022).
