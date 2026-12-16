---
pageId: "117833748"
title: "3.5.3.17. Update User API Specification"
spaceKey: "MIDAS"
version: 15
lastModified: "2026-12-01T15:17:24.472Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117833748/3.5.3.17.+Update+User+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.17. Update User API Specification

**Table of Contents**

> **Info**
>
> Release 1 amendment, PO-approved 2026-10-28

> **Info**
>
> **Amendment 2026-12-01 (Jira IB-29), PO-approved 2026-12-01 (docs/decisions/2026-12-01-role-change-refusals.md).** A role change blocked by the target's direct reports, or with no manager to report to, now has its own error instead of the generic 409/3023:
>
> -   **409 / 3032** "User has direct reports who cannot report to the new role." The target's direct reports (ACTIVE, PENDING and invited ones) include some that may not report to the new position (SALES\_POSITION\_PARENTS: a Head reports to the Super Admin, a Manager to a Head, an Executive to a Manager or a Head), for example a Sales Head with Managers demoted to Manager, or a Sales Manager with Executives demoted to Executive. `data[0]` = `{ newPosition, directReportCount, reports: [{ userId, position }] }`, listing only the blocking reports (`position` is null for a report without a profile). Reports are never moved implicitly; the caller moves them first with Update User.
>
> -   **409 / 3033** "No eligible reporting manager exists for the new role." No placed manager within the actor's reach could take the target in the new position (for example the only Sales Head demoted to Manager); returned instead of 403/3012. `data[0]` = `{ newPosition }`.
>
>
> 409/3023 stays for a target that is not ACTIVE, a missing reporting manager, an ambiguous primary assignment and a state that forbids the edit; 403/3012 stays for an ineligible manager when other managers exist. Both are audited as USER\_REPORTING\_LINE\_CHANGE\_REFUSED (result DENIED, reasons REPORTS\_INCOMPATIBLE for 3032 and NO\_ELIGIBLE\_MANAGER for 3033, with proposedManagerUserId when given); the audit reasons were added on 2026-12-01 and are PO-approved 2026-12-01. A bulk "move reports" action is out of scope (separate ticket); Deactivate User still moves reports one level up. Codes registered in 3.3.4.1. Implementation status: see 3.5.0 API Implementation Status Index (built locally on fix/ib-10-login-lockout-threshold; not pushed or deployed).

> **Info**
>
> Approved user-lifecycle design on 2026-10-18

## 1\. API purpose and interface

| Property | Contract |
| --- | --- |
| API | 3.5.3.17 Update User |
| Method / endpoint | PATCH /api/v1/users/{userId} |
| Owner / consumer | User Management / authenticated frontend |
| Exposure / release | PUBLIC HTTP/REST; BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed |

Update permitted contacts, state (Release 1) and explicitly validated primary Sales role/reporting placement.

## 2\. Authentication and authorization

USER.UPDATE+target downline policy+fresh Identity MFA. Release 1: a target that is visible (every Sales member and the root) but outside the caller's write downline is 403/2008. Authorization and fresh MFA are checked before If-Match.

| Actor with current scoped permission | View | Edit / Deactivate |
| --- | --- | --- |
| Super Admin | Every Sales member and the root (including self) | Other Sales users across the organisation; root/self-deactivation not permitted |
| Sales Head | Every Sales member and the root | Managers/Executives in own downline only |
| Sales Manager | Every Sales member and the root | Own reporting Executives only |
| Sales Executive | Every Sales member and the root (USER.READ granted to SALES\_EXECUTIVE at PLATFORM) | No administrative edits or deactivation |
| Other/non-Sales-only | No Sales visibility; 404/3001 | No new administrative authority |

Current grants and business scope both apply; role names/profile labels alone are not authority. Release 1: read visibility is flat and never grants edit/transfer rights; Update User requires the target to be in the caller's write downline. A target that is neither a Sales member nor the root, or does not exist, is 404/3001 after entry authority, without existence disclosure. A visible target outside the write downline, or missing operation authority, is 403/2008.

## 3\. Headers and data classification

Bearer-only current Identity guard; HTTPS, no-store, x-correlation-id. No unconditional Origin check/cookie mutation. Disable automatic weak ETags. Release 1: Get User Details and the Update, Deactivate and Reactivate responses emit the caller-specific strong um2 ETag, with Cache-Control: no-store and Vary: Authorization. No credentials, tokens, OTP, counters or raw notes in responses/logs. Reads do not renew session idle time. Edit options deliberately require fresh assurance for their sensitive management permission; ordinary directory/static reads remain unchanged.

PATCH/POST body maximum 32KiB. Required If-Match (um2) on writes; Deactivate and Reactivate also require Idempotency-Key. Update User has no Idempotency-Key. Invalid current session 401/1020, restricted 403/1043, authentication dependency 503/1073. Owning Authorization unavailable 503/2020.

## 4\. Request DTO and validation

```typescript
interface UpdateUserRequestDto {
 firstName?:string;middleName?:string|null;lastName?:string;
 countryCode?:string;mobileNumber?:string;
 primaryRoleId?:string; // role UUID (roles.role_id)
 reportingManagerUserId?:string;
 stateId?:string|null; // Release 1: ACTIVE catalogue state UUID; null = All India
} // At least one property; no query. Required strong um2 If-Match.
```

Strict canonical UUIDs,exact enums,unknown/repeated scalar/body fields400/0001. Paged helpers:page1–10000,limit1–100/default20 using validated config; optional search1–100 where specified. Static /configuration registers before /:userId. Entry permission precedes target disclosure. Missing/foreign target share404/3001 after allowed entry.

## 5\. Request JSON and HTTP example

```http
PATCH /api/v1/users/7ed1b478-f3d8-466f-9216-3e10eaa31403
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
If-Match: "um2.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
Content-Type: application/json
```

```json
{
  "firstName": "Rahul",
  "middleName": null,
  "lastName": "Kulkarni",
  "countryCode": "+91",
  "mobileNumber": "9876543213"
}
```

## 6\. Business rules and processing

- Editable contact fields: firstName,lastName (trimmed1–100),middleName(optional≤100;null explicitly clears),countryCode/mobileNumber as a pair with existing possible-number normalization. At least one field; unknown/read-only fields rejected400/0001.

- Employee code, email, joinedAt/dateOfJoining, departmentId, status,directoryStatus, arbitrary roles/scopes and avatar are not PATCH inputs. SALES remains fixed/read-only. Photo and self-profile changes are separate future scope.

- Contact-only and state edits support INVITED/REGISTERED/ACTIVE targets. Role/reporting-manager changes require ACTIVE. Other lifecycle states return 409/3023 for this slice; Update User never edits a DEACTIVATED user (409/3023; use 3.5.3.23 Reactivate User). Pending invitation placement changes use existing revoke/re-invite workflows rather than rewriting accepted provenance.

- primaryRoleId is a role UUID (roles.role\_id) and changes the one primary Sales business position; a UUID that is not SALES\_HEAD, SALES\_MANAGER or SALES\_EXECUTIVE is 403/2008. Preserve all unrelated secondary assignments/scopes. Authorization resolves exactly one old primary Sales assignment using current position, explicit PLATFORM scope and source provenance; ambiguity returns 409/3023 for explicit reconciliation. Never revoke every assignment or infer a new primary role arbitrarily.

    stateId (Release 1) references one row of Tenants' State and Union Territory catalogue (geographic\_subdivisions); null means All India. Writes accept only an ACTIVE catalogue state; anything else, including the ALL\_INDIA selector, is 400/0001 (send stateId: null instead). A stored state that later becomes INACTIVE is still shown, with its status. State is descriptive only and grants no authority, visibility or default filter.

- Authorization validates a trusted USER\_UPDATE operation purpose mapped only to USER.UPDATE, targetUserId required, one new Sales-role plan with PLATFORM scope, existing delegation and protected rules. It atomically replaces only the old primary assignment through its owning mutation port; no broad ASSIGNMENT.CREATE/REVOKE grant is added to Sales roles. Public Authorization APIs cannot accept the internal purpose.

- reportingManagerUserId never clears the required parent. Role/manager changes validate the simulated post-change hierarchy including existing direct reports, exclude self/descendants as candidate parents, and preserve actor scope. Direct reports that cannot follow the new role are refused with 409/3032 (data names them; IB-29, 2026-12-01) and a role change with no manager to report to with 409/3033; no implicit report reassignment during Edit.

- Existing personally owned banks/targets and historical credit stay with the person on role/manager change. Reporting visibility reflects the new committed hierarchy. Reparent closes old edge and opens the new edge at one UTC boundary; position/assignment/profile changes commit together.

- Immutable email/employee code/first activated\_at and credentials remain unchanged. New phone is canonical contact data, not a verified OTP/login identifier. Actual no-op with current If-Match changes no versions, action record or business event.

Successful real PATCH/Deactivate writes an immutable User Management action row in the same SQL UOW. It stores trusted actor/target/recipient,reason code,optional bounded restricted note,impact counts,version fingerprints,correlation and action provenance. Do not copy credentials or full personal snapshots. Raw note is never placed in generic Audit metadata,logs or response; SQL access is restricted and retains existing platform database encryption controls. Existing shared replay-ledger cleanup does not delete action history.

Real change returns the new um2 ETag and X-User-Management-Action-Id. Release 1: the response is composed inside the transaction: after its writes, the mutation reads everything the response needs, including allowedActions and assignedBanks, computes the um2 ETag from those reads and only then commits. If any of those reads fails the whole mutation rolls back with 503/3027 (503/2020 for Authorization); nothing is committed and no partial body is returned. There is no post-commit fallback, and the API never returns a fabricated allowedActions: \[\] or assignedBanks: \[\]. Current exact no-op has no new action/event/stamp. Update User has no Idempotency-Key: if a retried PATCH reaches the server after the first attempt committed, its If-Match no longer matches and the answer is 412/3022; the client then reads the user again. Identity owns contact writes; Authorization owns assignment changes; User Management owns profile/hierarchy/state.

## 7\. Concurrency and transactions

- Release 1 (replaces all um1 text): the ETag is caller-specific: "um2.<43 base64url characters>", the SHA-256 of the canonical JSON of schema: 2 and the caller's user id; every field um1 covered; the reporting line shown (the current line, or the retained line for a DEACTIVATED user, including status and endReason); stateId and the state's status; assignedBanks exactly as returned; and allowedActions exactly as returned. It validates the whole body for the calling user, so a change to only the caller's allowed actions also changes it. It is not an authentication token or client rowVersion. um1 values are refused with 412/3022.

- Evaluation order for Update (also Deactivate and Reactivate): (1) request shape 400/0001, rate limit 429/3028; (2) target exists and is a Sales member, else 404/3001; (3) current authorization: USER.UPDATE at PLATFORM, write downline, protected target 403/2008, self or root 409/3026; (4) fresh MFA 403/2009; (5) If-Match: missing 428/3017; weak, a list, \* or malformed 400/0001; otherwise compared under the operation's locks with the um2 the server computes for the same caller now, a difference being 412/3022; (6) business rules. A caller who has lost authority receives the refusal from step 3 or 4, never 412; an authorized caller presenting a stale version receives 412, including when only their own allowed actions changed. Stale retries fail before no-op recognition.

- Planned for R5, not in force in Release 1 (Preview User Deactivation is not exposed): deactivation preview is a passive GET, with no receipt write/session renewal. Return the target managementVersion, recipient, full counts, blockers and dp1.<base64urlSHA256> previewVersion.

- Planned for R5, not in force in Release 1: hash a canonical versioned impact snapshot: actorId, targetId, target management state, recipient identity/eligibility versions, all direct-report IDs/versions/pending-plan versions, all personally owned bank/target IDs and versions or a provider's proven equivalent owner-generation stamp. Counts alone are insufficient. Never return raw fingerprint inputs/large ID arrays.

- Planned for R5, not in force in Release 1: preview fingerprint is unsigned and stateless; no new signing secret/table/expiry claim. It proves neither issuance nor permission. A client-supplied hash cannot bypass current authorization or exact server recomputation. Any material change requires a new preview 409/3025 even when counts remain equal.

- Every CRM assignment/transfer/reporting writer must participate in the same affected-owner/hierarchy lock/fencing protocol. Acquire user gates in sorted order,Department catalogue if needed,hierarchy,protected-administration,Authorization gates,then CRM owner/record gates in stable order. If discovered impact changes the lock set, rollback and bounded restart under the existing protocol.

- Keep the entire action in one SQL UOW; adapters using incompatible stores cannot claim distributed atomicity. Such a provider choice needs a separately approved durable orchestration design before exposure. No app mutex held across remote provider I/O.

## 8\. Success DTO

```typescript
interface UserDetailDto { // same representation as 3.5.3.16 Get User Details
 userId:string;employeeCode:string|null;firstName:string;middleName:string|null;lastName:string;displayName:string;
 email:string;countryCode:string|null;mobileNumber:string|null;avatar:{url:string;updatedAt:string}|null;
 primaryRole:{roleId:string;roleCode:string;name:string}|null;
 department:{departmentId:string;departmentCode:string;name:string;status:'ACTIVE'|'INACTIVE'}|null;
 reportingManager:{userId:string;displayName:string;positionCode:string;
  reportingLineStatus:'PENDING'|'ACTIVE'|'ENDED'}|null;
 joinedAt:string|null;dateOfJoining:string|null;
 status:'INVITED'|'REGISTERED'|'ACTIVE'|'INACTIVE'|'LOCKED'|'SUSPENDED'|'DEACTIVATED';
 directoryStatus:'PENDING'|'ACTIVE'|'INACTIVE';
 // Release 1 additions, composed inside the transaction
 state:{stateId:string;code:string;name:string;kind:string;status:'ACTIVE'|'INACTIVE'}|null; // null = All India
 allowedActions:Array<'EDIT'|'DEACTIVATE'|'REACTIVATE'|'RESEND_INVITATION'>; // advisory, sorted in this order
 pendingInvitationId:string|null; // uuid; newest PENDING or EXPIRED invitation, set only while allowedActions includes RESEND_INVITATION (ruling 9)
 assignedBanks:Array<{prospectId:string;bankName:string;relation:'PROSPECT_OWNER'|'PROPOSED_PROSPECT_OWNER'}>; // sorted by prospectId
}
// Full envelope:{httpStatus:200,message:string,traceId:string,data:<endpoint DTO>}.
// Headers: ETag "um2.<43 base64url characters>" (caller-specific), X-User-Management-Action-Id, Cache-Control: no-store, Vary: Authorization.
```

## 9\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Update User completed",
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
    "assignedBanks": []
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
| 413 | 0003 | Request payload too large |
| 403 | 2009 | Recent MFA assurance required |
| 404 | 3001 | User not found |
| 403 | 3012 | Reporting manager not eligible |
| 428 | 3017 | Required User Management request precondition is missing |
| 412 | 3022 | User management state changed; fetch current representation and retry |
| 409 | 3023 | User update is not permitted in the current state |
| 409 | 3032 | User has direct reports who cannot report to the new role. |
| 409 | 3033 | No eligible reporting manager exists for the new role. |
| 503 | 3027 | User management operation temporarily unavailable |
| 429 | 3028 | User management write rate limit exceeded |
| 409 | 3026 | User management action cannot be performed |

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

### HTTP 413 / 0003

```json
{
  "httpStatus": 413,
  "httpError": "Request Entity Too Large",
  "appCode": "0003",
  "message": "Request payload too large",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 403 / 2009

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "2009",
  "message": "Recent MFA assurance required",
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

### HTTP 403 / 3012

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "3012",
  "message": "Reporting manager not eligible",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 428 / 3017

```json
{
  "httpStatus": 428,
  "httpError": "Precondition Required",
  "appCode": "3017",
  "message": "Required User Management request precondition is missing",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 412 / 3022

```json
{
  "httpStatus": 412,
  "httpError": "Precondition Failed",
  "appCode": "3022",
  "message": "User management state changed; fetch current representation and retry",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 3023

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3023",
  "message": "User update is not permitted in the current state",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 409 / 3032

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3032",
  "message": "User has direct reports who cannot report to the new role.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "newPosition": "SALES_MANAGER",
      "directReportCount": 2,
      "reports": [
        { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31411", "position": "SALES_MANAGER" },
        { "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31412", "position": "SALES_MANAGER" }
      ]
    }
  ]
}
```

### HTTP 409 / 3033

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3033",
  "message": "No eligible reporting manager exists for the new role.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [{ "newPosition": "SALES_MANAGER" }]
}
```

### HTTP 503 / 3027

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "3027",
  "message": "User management operation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 429 / 3028

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "3028",
  "message": "User management write rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Swagger appCode enum per status and one example per code/status.429 includes Retry-After. Central registry wording wins if an existing historical message differs.

### HTTP 409 / 3026

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "3026",
  "message": "User management action cannot be performed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 12\. Models and owning services

Identity:users/contact/status/security; User Management:profiles/reporting/Department/user\_management\_actions; Authorization:primary assignment/delegation/survivor; CRM:ownership/target/history through owning ports. Reuse shared UOW,locks,clock,replay ledger and durable Audit. No foreign repository writes/loopback HTTP. See3.6.3.6,3.6.3.7,3.4.12.2.

## 13\. Audit, notifications and approvals

Register exact owning events before implementation:USER\_UPDATED for Identity contact transitions,existing USER\_BUSINESS\_PROFILE\_UPDATED/reporting events for User Management,Authorization's true assignment events,USER\_DEACTIVATED and USER\_DEACTIVATION\_COMPLETED for the actual deactivation and action summary. Source modules retain registered casing. Only safe field-name indicators,reason code,counts and actionId in generic Audit payloads; never raw names/phone/reasonNote. Typed actor/affected-user/resource/correlation fields and durable SQL outbox acceptance are mandatory. No duplicate event on no-op/replay. Reads have no business events; existing security-denial/step-up audit remains. No new email/template or Approval workflow is introduced.

## 14\. Limits, configuration, secrets and jobs

Reads reuse directory quotas120/IP60/user/window60 per route. Mutations use60/IP20/user/window60 per route from validated USER\_MANAGEMENT\_MUTATION\_RATE\_LIMIT\_\* config. Preview/options use read quotas despite fresh MFA. Deactivation counts owned bank rows+incomplete target rows+direct-report rewrites:default1000/hard10000 synchronous items. Above capacity409/3026 requires a separately reviewed controlled process, not partial commits. Shared SQL/UOW timeout applies; provider/lock/Audit unavailability503/3027. Receipt TTL24h/default,max168h. No new secret,preview signing key,background transfer job or notification.

## 15\. Frontend behaviour

Email/code/joining date disabled; Sales Department read-only. Retain first/middle/last names. Use configuration for reason labels and target edit-options for roles/managers. Release 1: the State selector sends stateId (null for All India); the assigned-banks section renders assignedBanks from the response; actions follow allowedActions. 412 requires refreshed user state. No optimistic success before commit. Deactivation preview is not in Release 1; reactivation is 3.5.3.23 Reactivate User. No self-profile photo, email change or generic status endpoint is added.

## 16\. Acceptance and release gates

- Real permission/actor matrix: flat read visibility (Release 1) but no edit outside the write downline (403/2008), Manager own Executive, Executive no edit, non-Sales 404/3001, multi-role authority and safe target disclosure; a caller whose USER.UPDATE was revoked and who sends a stale ETag gets 403/2008, not 412; stale MFA gets 403/2009; an authorized caller with a stale version gets 412/3022, including when only their own allowed actions changed; a failed response read rolls back with 503/3027 and a retry with the same If-Match then succeeds.

- Immutable/unknown inputs,pair phone normalization,name bounds,target lifecycle,current no-op versus stale If-Match,ambiguous primary assignment and preservation of secondary roles.

- Role/parent simulation, every-level-at-once manager choices within the caller's reach (Super Admin never offered for a Manager or Executive), existing-report incompatibility, pending source-plan migration, cycle prevention and no portfolio movement on Edit.

- Preview/commit races:same counts with changed IDs,manager/account deactivation,new assignments,report changes,rule revocation; one compatible winner and complete rollback.

- Session/refresh/challenge invalidation,login blocked after deactivation,protected administrator survivor races,dates/completion credit preserved.

- Concurrent exact replay/body conflict,failed Audit/CRM rollback,one action row/event set per real success. Real SQL lock-order and actual CRM atomicity/provider tests before exposure.

- Swagger DTO/error appCode enums and one JSON per code/status; measure queries and transaction volume. Local validation,CI,migrations and providers are separate gates.

Core view/contact edit/configuration may proceed after prior foundations. Role/reporting edits require the published USER\_UPDATE Authorization adapter and hierarchy simulation. Assigned-tenants,preview andDeactivate remain unexposed until actual CRM ownership/target/transfer persistence and atomic adapters exist. No stop-gap model or fake zero/null workload. One migration owner; retained environments need forward migrations. Publication does not mark implementation built.

## Related lifecycle specifications and implementation boundaries

| Page | Purpose |
| --- | --- |
| 3.5.3.16. Get User Details API Specification [[3.5.3.16. Get User Details API Specification]] | GET /api/v1/users/{userId} |
| 3.5.3.17. Update User API Specification | PATCH /api/v1/users/{userId} |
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

A primary Sales-role edit uses a new trusted internal operationPurpose USER\_UPDATE, fixed to USER.UPDATE, with targetUserId required and one supported Sales-role/PLATFORM plan. It reuses current delegation/protected policy,simulates final hierarchy and revalidates in the caller SQL UOW. Authorization replaces only the unambiguous old primary assignment; preserves unrelated grants and old validity-window bounds; never converts a temporary grant to permanent. USER\_UPDATE is not an assignment source type: use existing ADMIN\_ASSIGNMENT provenance with the owning approved action reference. No free permission string,public purpose override or broad ASSIGNMENT.CREATE/REVOKE grants are added to Sales roles.

Management-version wire syntax (Release 1) is exactly a quoted um2. plus canonical base64url encoding of 32 SHA256 bytes (43 unpadded characters); um1 values are refused with 412/3022. Reject wildcard, weak, multiple tags and noncanonical encodings (400/0001). A no-op still requires a current tag. Middle-name empty/whitespace input normalizes to null; first/last names cannot be empty.

## 18 October 2026 — Identity contact version and management ETag clarification

users.contact\_version is INT NOT NULL DEFAULT 0 with CHECK (contact\_version >= 0). Identity owns this concurrency value. Every actual change to managed first/middle/last names or canonical phone increments it in the same SQL statement as the contact write; case-only changes count. Compare normalized values with case-sensitive/binary semantics rather than relying on the database's case-insensitive equality. Exact normalized no-op changes nothing.

Login, session activity, status-only, email-only and MFA-only changes do not increment contact\_version. It is not an editable field, public DTO property or access-token claim and is not exported in the published Identity read views. Preserve the value on seed reruns; do not reset it to zero. Exhaustion must fail safely without wrapping.

Release 1: the um1 validator described here is withdrawn. contact\_version and the other owning source versions remain internal concurrency values. The ETag is now the caller-specific um2 SHA-256 of the canonical JSON of schema 2, the caller's user id, every field um1 covered, the reporting line shown, stateId and the state's status, assignedBanks and allowedActions exactly as returned. Do not hash users.row\_version: login must not invalidate an Edit.

Re-read and compare inside the published transaction/gates. A contact change followed by restoration still invalidates the old validator. Status and other relevant current state remain inputs even though they do not increment contact\_version. This is a current-state precondition, not a security token; authorization and hierarchy eligibility are always revalidated.

## 18 October 2026 — primary role response clarification

primaryRole is nullable in UserDetailDto and the Update User response. For Sales, return the role matching the canonical business-profile position, including pending/inactive users; it is not selected arbitrarily from currently effective access grants. For an otherwise authorized non-Sales representation return the single unambiguous applicable PLATFORM role; root/no-position or ambiguous cases return null. This does not widen target visibility.

Business-position display resolution and primary-assignment mutation resolution are separate. Role replacement requires exactly one eligible primary assignment identified by position, scope and provenance; ambiguity is 409/3023. Preserve unrelated grants and validity bounds. An otherwise permitted contact-only edit need not fail solely because role replacement would be ambiguous.

## 18 October 2026 — target refusals and role-only changes

Self/root mutation returns 409/3026 with the neutral central message User management action cannot be performed. A protected Super Admin target without eligible protected-administrator caller provenance returns undisclosing 403/2008.

A role-only change must validate the retained current manager against the proposed role's choosable manager levels (PO ruling 2026-10-28: Manager → a Sales Head; Executive → a Sales Manager or Sales Head; Head → the Super Admin), existing children and actor authority. It is not grandfathered merely because the manager ID was omitted. Failure requires an explicit valid combined plan, not silent reassignment.

## 18 October 2026 — implementation evidence boundary

Reported implemented on local feat/user-lifecycle from feat/user-management at 2b16942. No push or pull request yet; GitHub Actions and deployed migrations have not run for this slice. This records the implementation session's report, not an independent repository review. Canonical implementation status is in 3.5.0.

## 18 October 2026 — final dependency-error clarification

Get User Details, Update User and List User Edit Options preserve a typed Authorization dependency failure as HTTP 503 / 2020, message Authorization operation temporarily unavailable, whether it occurs at entry, delegation, protected-role checks or response composition. Do not wrap this typed failure as 3010 or 3027. Business DENY/STEP\_UP results remain their documented 403 errors. Use 503/3010 for owning directory/read-model or distributed read-limiter unavailability, and 503/3027 for owning mutation/UOW/lock/Audit availability failures that are not a separately classified dependency error. Preserve the existing 503/1073 authentication-validation boundary. Unknown exceptions remain subject to the central 500/0000 policy.

Both 2020 and 3027 are valid table entries with different causes; the existence of a 3027 row does not authorize remapping every dependency failure. Verify typed propagation and rollback with meaningful tests on both Edit-side routes.

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

### A. Refusal ownership and endpoint policy

A1. The module that EVALUATES a rule is not necessarily the module that OWNS its refusal event. Ownership follows the typed internal outcome, never the public appCode. Public responses are unchanged; no new public appCode.

A2. Authorization owns Update User's genuine permission denials and step-up requirements: ACCESS\_DENIED or STEP\_UP\_MFA\_REQUIRED, DENIED, recorded durably outside the rolled-back business transaction through an explicit Authorization-owned refusal-recording step that Update User calls after rollback. User Management never duplicates them.

A3. User Management owns OUTSIDE\_AUTHORITY, MANAGER\_OUTSIDE\_AUTHORITY, PROTECTED\_TARGET and ROLE\_UNAVAILABLE (including a non-Sales position), even when Authorization supplies the typed decision, plus MANAGER\_NOT\_ELIGIBLE. Authorization records no ACCESS\_DENIED for them.

A4. One refusal produces exactly one owning event. Never both an Authorization event and a User Management event, and never both STEP\_UP\_MFA\_REQUIRED and ROLE\_ASSIGNED/DENIED for one refusal.

A5. Update User NOT\_PERMITTED -> Authorization ACCESS\_DENIED failure.reasonCode:

\- the actual safe Authorization deny reason when the typed outcome carries it;

\- PERMISSION\_MISSING only where that is established;

\- the internal Audit reason NOT\_PERMITTED only where the existing outcome has genuinely lost that detail (the collapsed Update User outcome). Public 403/2008 unchanged. NOT\_PERMITTED is registered in the Authorization-owned Audit reason catalogue and allowed for authorization:ACCESS\_DENIED only. It is an internal Audit reason, not a public appCode.

A6. Purity: the I2/I3 contracts and the shared validator publish nothing (separate rule from endpoint audit policy).

A7. Edit Options (GET): explicit endpoint-specific coverage exception. No refusal Audit events from Edit Options in this slice. This is an endpoint decision, not a consequence of GET semantics or of I2/I3 purity (read endpoints can have Audit side effects).

### B. USER\_REPORTING\_LINE\_CHANGE\_REFUSED

| Field | Required value |
| --- | --- |
| sourceModule / category / result | `users / USER_MANAGEMENT / DENIED` |
| resource | `USER`; resourceId equals affectedUserId, both the real target user ID |
| actor | Explicit caller through userAuditActor |
| metadata | Optional proposedManagerUserId, UUID\_ID; no primaryRoleChangeRequested or other keys |
| failure.reasonCode | Exactly one of the seven closed USER\_REPORTING\_LINE\_REFUSAL\_REASON values below |

| Typed outcome | Internal reason / unchanged public response |
| --- | --- |
| Target outside caller downline | `OUTSIDE_AUTHORITY`; 403/2008 or undisclosing 404/3001 |
| Simulation: manager outside authority | `MANAGER_OUTSIDE_AUTHORITY`; 403/2008 |
| Protected target, including primary-role port | `PROTECTED_TARGET`; 403/2008 |
| Unassignable role or non-Sales position | `ROLE_UNAVAILABLE`; 403/2008 |
| Simulation manager ineligible / invitation NOT\_ELIGIBLE | `MANAGER_NOT_ELIGIBLE`; existing 403/3012, subject to durable target identity condition |
| Direct reports cannot follow the new role (409/3032; added 2026-12-01, Jira IB-29) | `REPORTS_INCOMPATIBLE`; 409/3032 |
| No eligible reporting manager for the new role (409/3033; added 2026-12-01, Jira IB-29) | `NO_ELIGIBLE_MANAGER`; 409/3033 |

The 404/3001 OUTSIDE\_AUTHORITY outcome is audited with the same reason and the public response stays undisclosing. Genuine unknown-user outcomes are not audited as OUTSIDE\_AUTHORITY. Only approved identifiers are recorded; no foreign profile/contact data is loaded to enrich the event. Not audited by this event: MANAGER\_REQUIRED, POSITION\_CONFLICT, 3022, 3023, 3026 (deferred to a general user-management refusal contract), TARGET\_NOT\_FOUND, outages. For these new User Management refusals, do not publish existing successful-transition event types with FAILED. Existing registered Authorization FAILED producers keep their documented contracts. primaryRoleChangeRequested is not a metadata key. Publication: from UserUpdateService.update's catch block after rollback, via the existing durable refusal-publication policy (no refused business unit of work is passed; an awaited independent durable-acceptance attempt, best-effort as to outcome; a publish failure is logged with event type and reason only and never masks the refusal). Invitations: published only when the target identity existed durably before the refused transaction (for example a reused invited identity). A user ID allocated inside the rolled-back transaction does not qualify; no ID is invented and no email replaces it. New-invitee placement refusals are EXCLUDED from this event in this slice. Identity may invoke the User Management refusal publisher after rollback; the event stays sourceModule users / USER\_MANAGEMENT; ownership does not move to Identity. Successful reporting-line events keep resourceType USER\_REPORTING\_LINE and the real line ID.

USER\_REPORTING\_LINE\_REFUSAL\_REASON contains exactly the seven symbolic values in the table (REPORTS\_INCOMPATIBLE and NO\_ELIGIBLE\_MANAGER added 2026-12-01, Jira IB-29, PO-approved 2026-12-01). The publisher may use its own independent persistence boundary for the Audit outbox; “no unit of work” never means that the failed business transaction is reused or durable acceptance is skipped. No fire-and-forget publication. A logged publication failure is an Audit gap, not an accepted event; it preserves the original refusal.

### C. DEPARTMENT\_CHANGE\_REFUSED

| Field | Required value |
| --- | --- |
| sourceModule / category / result | `users / USER_MANAGEMENT / DENIED` |
| resource | `DEPARTMENT`; resourceId is the real parent Department ID |
| actor / affected user | Explicit caller; no affectedUserId |
| metadata | No metadata keys |
| failure.reasonCode | Closed reasons: `SALES_DEPARTMENT_PROTECTED`, `FIXED_SALES_ROLE_MAPPING_PROTECTED` |

Deactivate Sales Department -> SALES\_DEPARTMENT\_PROTECTED fixed Sales role mapped outside Sales / as non-default -> FIXED\_SALES\_ROLE\_MAPPING\_PROTECTED active fixed Sales role omitted from Sales' mappings -> FIXED\_SALES\_ROLE\_MAPPING\_PROTECTED Operational diagnostics only (structured, redacted; no raw payloads, request bodies or Idempotency-Key values): 3014, 3016, 3013, 3021, DEFAULT\_ON\_INACTIVE\_DEPARTMENT (routine state validation), routine 0001 such as an inactive role. A 0001 refusal because the actor lacks delegation/assignment authority is a policy denial and follows section A. 3018 is never classified by its code alone.

Apply this event only to the three typed protected-rule conditions above, with the actual parent Department ID. Ordinary catalogue validation on other routes does not become an auditable refusal merely because it shares appCode 3018. New events follow the approved independent refusal-publication boundary and failure-preserves-refusal policy.

### E. Role-replacement atomicity — correctness gate

Code reading (not yet test-proved): UserUpdateRoleAssignmentService.replace revokes the old assignment and creates the new one in the same unit of work (user-update-role-assignment.service.ts:325-361); a REFUSED creation returns an outcome, User Management throws (user-update.service.ts:559-572), and the transaction callback rejects, so the revocation should roll back (user-update.service.ts:223-240). This is to be PROVED by test T13 before any audit follow-up is deferred. If the old assignment can remain durably revoked after a failed replacement, that is a correctness defect, to be fixed as a defect and not deferred as an Audit follow-up.

T13 is NOT RUN by publication. Do not mark atomicity proved, defer a correctness defect, or close the audit follow-up based on code reading alone. Before wiring A5, inspect which precise safe reason survives the actual Update User typed outcome; preserve it where available. Use NOT\_PERMITTED only where that detail is truly lost. If an available safe reason is missing from the closed registration, reconcile it explicitly rather than replacing it with a false PERMISSION\_MISSING or NOT\_PERMITTED.

The Edit Options exception excludes refusal Audit events from that endpoint; it does not suppress independent Identity session-network observations or other already-approved infrastructure events. Pure I2/I3/validator calls publish no events themselves. Count refusal ownership using matching event types and correlation, not by assuming an HTTP request produces no Audit activity.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].

## Update User refusal recording versus Audit-volume switches —

**Approved clarification; implementation and T17/T18 validation pending.** No new environment variable, HTTP API, public appCode or count change. Defaults remain true. No deployed setting is changed or verified by publication.

`recordUpdateRefusal` is an explicitly non-pure, Authorization-owned recording operation, separate from I2/I3 validation. Update User invokes it outside the refused business transaction, after rollback if a transaction was started. For every genuine permission denial or step-up requirement it attempts `ACCESS_DENIED` or `STEP_UP_MFA_REQUIRED`, result DENIED, regardless of `AUTHORIZATION_AUDIT_ACCESS_DENIED_ENABLED` and `AUTHORIZATION_AUDIT_STEP_UP_MFA_REQUIRED_ENABLED`. User Management does not duplicate these events.

The exception bypasses only those two Authorization audit-volume switches. It does not bypass `AUDIT_MODULE_ENABLED`, shared publication validation, actor/resource rules, payload protection or durable-acceptance handling. With `AUDIT_MODULE_ENABLED=false`, the shared publisher accepts nothing and the recording call reports false. Audit being disabled or a publication failure preserves the original refusal, is logged with event type and safe reason only, and is never counted as an accepted Audit event. No fire-and-forget or reuse of a rolled-back business transaction.

All other Authorization decision-engine, administration publishDenied and administration mutation paths retain their existing switch policies. `AUTHORIZATION_AUDIT_ACCESS_ALLOWED_ENABLED` and `AUTHORIZATION_AUDIT_ADMIN_MUTATIONS_ENABLED` are unchanged. I2/I3/shared validators remain pure, and the Edit Options refusal-coverage exception is unchanged.

Implement this through a dedicated internal publisher entry constrained to the Update User refusal-recording path. Do not add a general bypass/force parameter to publish(), an HTTP flag or a client-selectable override. The recording entry remains subject to the shared Audit module switch and validation.

Canonical publisher behaviour: 3.4.3.1 §22 AuthorizationAuditPublisher [[3.4.3.1. Authorization Module Utilities]]. Configuration: 3.3.3.2 Authorization Non-Secret Config [[3.3.3.2. Non-Secret Config]]. T17/T18: 6.1.6.3.17 Update User Detailed Test Cases [[6.1.6.3.17. Update User Detailed Test Cases]].

## Release 1 amendment (28 October 2026)

PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md), including rulings 8 (reporting managers offered at every level) and 9 (pendingInvitationId). Implementation status: BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); not yet deployed; see 3.5.0.

- Evaluation order: request shape (400/0001), rate limit (429/3028); target exists and is a Sales member (404/3001); current authorization (USER.UPDATE at PLATFORM, write downline, protected target 403/2008, self or root 409/3026); fresh MFA (403/2009); If-Match (missing 428/3017; weak, list, \* or malformed 400/0001; different from the server's um2 for the same caller, under the locks, 412/3022); business rules. A visible target outside the caller's write downline is 403/2008.

- primaryRoleId is a role UUID.

- stateId (new): an ACTIVE catalogue state UUID, or null for All India; anything else is 400/0001.

- Response: composed inside the transaction, with state, allowedActions, assignedBanks and the um2 ETag. If a response read fails, the whole update rolls back: 503/3027 (503/2020 for Authorization). No post-commit fallback; no fabricated empty arrays.

- No retry key: Update User keeps no Idempotency-Key. A retried PATCH after a committed first attempt gets 412/3022, and the client reads the user again. No partial success is possible.

- Deactivated targets: Update User never edits a DEACTIVATED user (409/3023).

- allowedActions (advisory): an action is listed when the caller holds its permission at PLATFORM (EDIT: USER.UPDATE; DEACTIVATE and REACTIVATE: USER.DEACTIVATE; RESEND\_INVITATION: USER.INVITE), the target is in the caller's write downline, and the target status allows it (EDIT: INVITED, REGISTERED, ACTIVE; DEACTIVATE: any except DEACTIVATED; REACTIVATE: DEACTIVATED; RESEND\_INVITATION: INVITED with a PENDING or EXPIRED invitation; an invitee with no open invitation is not offered a resend). It ignores MFA freshness, Sales obligations and recipient availability.

- pendingInvitationId (ruling 9, PO-approved 2026-10-28): string (uuid) | null. The newest PENDING or EXPIRED invitation of the user, set only while allowedActions includes RESEND\_INVITATION, so the screen calls POST /identity/invitations/{invitationId}/resend directly; null otherwise. Served by Identity through a new read on its existing USER\_CONTACT\_PORT (findOpenInvitations), an extension of an existing internal contract, not a new API. Implemented locally (unit tests only), not deployed.

- um2 ETag: "um2.<43 base64url characters>", SHA-256 of the canonical JSON of schema 2, the caller's user id, every field um1 covered, the reporting line shown, stateId and state status, assignedBanks and allowedActions exactly as returned. Cache-Control: no-store; Vary: Authorization. um1 values are refused (412/3022).

- Reporting managers (ruling 8, PO-approved 2026-10-28): when an edit changes the reporting manager, the new manager must be one the caller may choose; when an edit changes the position but keeps the manager, the kept manager is revalidated as one the caller may choose for the new position. An edit that changes neither the manager nor the position (for example contact fields only) does not re-check the existing manager, so a user moved under the Super Admin by Deactivate User can still have other fields edited. Choosable managers: every level offered at once within the caller's reach (3.5.3.20 kind=REPORTING\_MANAGER): Head → the Super Admin; Manager → a Sales Head; Executive → a Sales Manager or Sales Head. The Super Admin is never offered for a Manager or an Executive. This replaces the preferred/fallback (nearest eligible ancestor) rule. Implemented locally (unit tests only), not deployed.
