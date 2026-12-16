---
pageId: "112394241"
title: "3.5.3.2. List Eligible Reporting Managers API Specification"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-28T15:02:34.036Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112394241/3.5.3.2.+List+Eligible+Reporting+Managers+API+Specification"
parentId: "112164865"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.3. User Management API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.3.2. List Eligible Reporting Managers API Specification

**Table of Contents**

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> Published development specification. Apply the approved reconciliation for limits and public errors. Implementation and CI status are independently verified gates.

noteeeb032c753eapanel\_c1

**Release 1 amendment — PO-approved 2026-10-28 (ruling 8).** Reporting managers offered when adding a user: every level is offered at once, within the caller's reach (table in section 10). The Super Admin is never offered for a Manager or an Executive. This replaces the earlier "nearest eligible ancestor / a level is skipped only when no nearer-level manager exists" rule. The wider placement matrix (SALES\_POSITION\_PARENTS) remains the validity check used by activation. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Release 1 amendment — PO-approved 2026-10-28 (ruling 8).** Reporting managers offered when adding a user: every level is offered at once, within the caller's reach (table in section 10). The Super Admin is never offered for a Manager or an Executive. This replaces the earlier "nearest eligible ancestor / a level is skipped only when no nearer-level manager exists" rule. The wider placement matrix (SALES\_POSITION\_PARENTS) remains the validity check used by activation. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

## Flexible reporting policy supersedes earlier examples

Release 1 (PO-approved 2026-10-28): every level of reporting manager is offered at once, within the caller's reach (section 10). The earlier adjacent-level preference and nearest-level fallback are superseded. The wider User Management parent matrix (SALES\_POSITION\_PARENTS) remains the validity check; use actual manager IDs and current policy.

Reporting-line schema [[3.6.3.2. User Reporting Lines]]

## 1\. API Name

List Eligible Reporting Managers

## 2\. Purpose

Provide minimal eligible reporting-manager choices for the Add User invitation form without granting a general user-directory privilege.

## 3\. Interface, Exposure and Transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API |
| Exposure | PUBLIC HTTP (authentication requirement below) |
| Consumer | React frontend; approved backend orchestration uses owning application ports |
| Method / endpoint | GET /api/v1/users/eligible-reporting-managers |
| Owner | User Management |

## 4\. Authentication and Restricted Sessions

Global Identity guard validates current user/session/device and credential generation. Unrestricted principal required; restricted sessions get 1043. No role or tenant JWT claim is authority. Bearer-only GET adds no unconditional Origin requirement.

## 5\. Authorization and Scope

USER.INVITE plus allowed target-role delegation and authoritative Sales reporting policy. Do not require broad USER.READ merely for this minimal selector.

## 6\. Step-up MFA and Approval

Read-only discovery never creates an MFA challenge or approval request. Administrative mutations independently enforce their current assurance and approval requirements. Discovering a role/reason/user is not authority to act.

## 7\. Request and Response Headers

- Authorization: Bearer <access-token> for authenticated routes; x-correlation-id optional UUID.

- Return x-correlation-id matching traceId; Cache-Control: no-store. Trusted proxy settings govern server IP.

- 429 responses carry Retry-After in whole seconds, rounded up, minimum 1. No tokens or evidence in headers.

## 8\. Path, Query and Request DTO

```typescript
interface EligibleManagersQueryDto {targetRoleId:string;page?:number;limit?:number;search?:string;}
// Initial release supports INTERNAL Sales-role invitations only.
```

No request body. Reject body properties, unknown query properties, repeated scalar parameters, malformed UUIDs and unsupported enum/sort values; no implicit boolean/date coercion.

| Field | Validation / behavior |
| --- | --- |
| targetRoleId | Required active role UUID; validate actor may invite this role. |
| page / limit | 1+ default1; 1–100 default20. |
| search | Trimmed display-name search1–100; no email query needed. |

## 9\. Request JSON and HTTP Example

```http
GET /api/v1/users/eligible-reporting-managers?targetRoleId=7ed1b478-f3d8-466f-9216-3e10eaa31401&page=1&limit=20
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable. Query/path DTOs above describe selectors, never client authority.

## 10\. Business Validation

> **Info**
>
> Current design decision (PO-approved 2026-10-28): the selector offers every eligible level at once for the target position (SELECTABLE\_MANAGER\_POSITIONS: SALES\_HEAD → \[PLATFORM\_ADMIN\]; SALES\_MANAGER → \[SALES\_HEAD\]; SALES\_EXECUTIVE → \[SALES\_MANAGER, SALES\_HEAD\]), filtered to the caller's reach. A level is no longer offered only as a fallback when no nearer-level manager exists. Design publication does not verify code, migrations or CI.

| Caller | Adding a Head | Adding a Manager | Adding an Executive |
| --- | --- | --- | --- |
| Super Admin | the Super Admin | every Sales Head | every Sales Head and Manager |
| Sales Head | n/a | herself | herself and her Managers |
| Sales Manager | n/a | n/a | herself |

- Reach: a Sales Head or Sales Manager is offered candidates only within her own branch (herself and the placed users below her); the Super Admin (USER.INVITE at PLATFORM) is offered candidates across every reporting tree. Only placed, ACTIVE candidates holding the matching role are offered; an inactive or pending user is never offered.

- Every selectable level is offered at once; there is no default-to-nearest or availability-based fallback, and the Super Admin is never offered for a Manager or an Executive. SALES\_POSITION\_PARENTS stays the wider validity matrix: a Manager or Executive may still stand under the Super Admin when Deactivate User moves them there, but that pair is never offered by this selector.

- No automatic reparenting when a new intermediate joins. Explicit authorized reporting-line change closes old history and opens new line.

- User can have multiple Authorization roles but one primary business Sales position. Reporting parent never supplies role grants.

- Authorization permission, delegation rule, scope witness and business placement policy all pass independently. Super Admin reporting root is an actual eligible user ID, not a role code or fabricated record.

- Internal invitation creates PENDING reporting intent in shared UOW; activation (Verify Activation MFA) revalidates the pending line against the wider placement matrix SALES\_POSITION\_PARENTS (isAcceptableManager), not against the choosable list, before ACTIVE. If a newly available intermediate appears, do not silently reparent; require explicit reviewed reassignment.

- Concurrent selection/create/activation/reparent serialize on stable organization/branch hierarchy coordination plus consistent affected-user lock order; manager eligibility must be revalidated within commit.

- Tenant/prospect creation by authorized Super Admin/Head/Manager/Executive starts unassigned: created\_by is provenance, not owner/target. Later assignment does not change reporting lines.

- targetRoleId resolves the server-owned primary business position mapping; no role-code shortcut to authorize.

- Head target offers the actual Super Admin root; Manager target offers every Sales Head within the caller's reach (the Super Admin is not offered).

- Executive target offers every Sales Head and Sales Manager within the caller's reach at once (the Super Admin is not offered).

- Actor still requires USER.INVITE and matching delegation/protected policy. Filter candidates/totals before paging; no broad directory permission needed.

- Send revalidates the chosen manager against the choosable list and the caller's reach; activation revalidates against the wider placement matrix. No automatic reparent if an intermediate appears later.

## 11\. Processing Flow

- Validate actor/purpose target role and USER.INVITE.

- Ask Authorization for eligible target-role policy and User Management for candidate hierarchy.

- Filter active eligible candidates before paging; project minimal IDs/names/position.

## 12\. Response DTO

```typescript
interface ReportingManagerOptionDto {userId:string;displayName:string;positionCode:string;}
// data:ReportingManagerOptionDto[]; top-level meta {page,limit,total}
```

Controller returns endpoint data; platform interceptor owns httpStatus/message/traceId and top-level meta where documented. Date fields are UTC ISO-8601 with explicit Z. IDs are UUIDs; enums are stable codes. No appCode on success.

## 13\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Eligible reporting managers retrieved successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
      "displayName": "Asha Example",
      "positionCode": "SALES_MANAGER"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1
  }
}
```

## 14\. Errors and Public Disclosure

| HTTP | appCode | Meaning |
| --- | --- | --- |
| 400 | 0001 | Validation failed |
| 401 | 1020 | Authenticated session is invalid or expired |
| 403 | 1043 | Password change required |
| 503 | 1073 | Authentication validation temporarily unavailable |
| 403 | 2008 | Operation not permitted |
| 503 | 2020 | Authorization temporarily unavailable |
| 500 | 0000 | Unexpected system failure |
| 429 | 3011 | User directory rate limit exceeded |
| 503 | 3010 | User directory temporarily unavailable |

Approved public error meanings are recorded in 3.5.1.0 and User Management constants. Claude reports collision-free repository registration; this publication does not independently verify the registry, deployed schema or CI. Preserve the allocation and safe error boundary.

## 15\. Error DTO and JSON Examples

```typescript
interface ApiErrorResponseDto { httpStatus: number; httpError: string; appCode: string; message: string; traceId: string; data: string[]; }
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
  "message": "Authorization temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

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

## 16\. Pagination and Ordering

Page/limit; displayName/userId stable order, minimal visible totals. No emails/phone numbers or complete user profiles.

## 17\. Entities and Module Boundaries

| Entity / contract | Use |
| --- | --- |
| User Management reporting/position contract | Candidate eligibility and permitted hierarchy |
| Identity active-user projection | Current candidate eligibility |
| Authorization delegation port | Actor may invite target role |

Only the owning module accesses its repositories. Other modules use explicit ports; no loopback HTTP or direct foreign-table mutation.

## 18\. Configuration and Constants

- Proposed selector pages/quotas

- Product-defined position/manager policy; no new role grants

Limits are server-enforced. Display metadata does not disable enforcement. No module-specific secret is introduced by this endpoint.

## 19\. Utilities and Application Contracts

- ReportingManagerEligibilityResolver

- Authorization role-assignment validator

- Identity user eligibility port

## 20\. Transaction, Consistency and Concurrency

Read a current consistent projection. Filter authorization before rows/counts/pagination. Recheck source eligibility where needed; do not cache positive authority without coherent freshness. Any later mutation revalidates inside its own protected transaction.

## 21\. Idempotency and Retry

GET is side-effect free; retries read current state. A result is request-scoped discovery, not a reusable authorization ticket. Infrastructure errors are safely retryable; do not automatically retry mutations using this response.

## 22\. Rate Limits and Workload Bounds

Use USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_IP=120, USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_PER\_USER=60 and USER\_MANAGEMENT\_DIRECTORY\_RATE\_LIMIT\_WINDOW\_SECONDS=60. Per-route shared SQL atomic counters; 429/3011 with Retry-After. Scope filtering and bounded paging precede response projection.

## 23\. Audit and Telemetry

Do not publish an immutable business event for every directory/configuration poll. Log bounded sanitized operational telemetry; security denials use registered owning-module Audit vocabulary under existing volume policy. Never record credentials, tokens, verifiers, full invitation URLs or unrestricted PII.

## 24\. Security and Data Classification

- Return only fields deliberately authorized for the use case.

- Do not expose unfiltered totals, foreign-tenant identities or delegation internals.

- No password hash, credential version, counters, OTP, token/hash, raw client-device identifier or signing/encryption settings.

## 25\. Cookies, Notifications and Background Jobs

Creates no session/token/cookie/notification. No new cron job is required for this read endpoint. Owning lifecycle jobs may update its source state; reads enforce expiry/eligibility independently of cleanup.

## 26\. Frontend Integration

- Call after choosing role; clear prior selection when role changes.

- Use returned userId as reportingManagerUserId in Send; never infer authority from positionCode.

- If no eligible manager exists, show blocked workflow rather than fabricate a manager.

## 27\. Acceptance Criteria

- Manager cannot select unrelated Head/Manager's downline.

- Direct Head→Executive valid; inactive candidates excluded.

- Changed hierarchy between selection/send refused at send.

- Unavailable resolver never returns all users; no PII beyond approved selector fields.

- Super Admin adding an Executive sees every Sales Head and Manager at once; a Sales Head sees herself and her Managers; the Super Admin is never offered for a Manager or an Executive.

## 28\. Implementation and Release Dependencies

- Published design, not implementation/CI claim.

- Implement user\_business\_profiles and user\_reporting\_lines first, then transaction-aware hierarchy/eligibility ports.

- Root default is actual acting designated eligible administrator for Head invitation; other placements require trusted authorization.

- Approved public error meanings are recorded in 3.5.1.0 and User Management constants. Claude reports collision-free repository registration; this publication does not independently verify the registry, deployed schema or CI. Preserve the allocation and safe error boundary.

User Management model [[3.6.3. User Management]]

Constants [[3.3.4. User Management Constants & Configuration]]

Delegation seed [[3.7.4. Role Assignment Rules Data Seeder]]

## 29\. Developer Guidelines

Thin controller, shared strict validation and platform envelopes. Keep policy in application services. No role-name shortcut, raw constant reflection, fabricated fallback values or empty success on dependency outage. Test real module adapters and concurrency-sensitive source behavior.

## 30\. Related Specifications

Identity API index [[3.5.1. Identity & Authentication API Index]]

Identity decisions [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]

Authorization API index [[3.5.2. RBAC & Authorization API Index]]

Authorization decisions [[3.5.2.0. Authorization API Contract Decisions and Review Findings]]

## Authorized placement branch definition

A placement branch is a server-resolved reporting-tree context, not a tenant/region/branch scope and not a client assertion. A Sales Head’s ordinary placement context contains the Head and their current eligible reporting descendants; a Sales Manager places Executives under themselves. Super Admin may choose an eligible parent across authorized Head branches; their context is not limited to a Sales-only subtree, and no client-supplied manager ID creates authority.

Release 1 (PO-approved 2026-10-28): there is no fallback test for absent intermediate levels; every selectable level in the caller's reach is offered at once (section 10). A Head may directly receive an Executive whether or not she has Managers. Use ACTIVE effective reporting lines, current Identity eligibility and compatible current role grants, not profile position alone. Never silently reparent existing or pending users. Revalidate source placement within the SQL transaction and serialize against hierarchy changes.

## Create-user frontend and authorization amendment

Use this selector only after selecting an eligible Sales target role. An inviting Manager selects herself for her Executive; it is not a list of users above the caller. Every selectable level within the caller's branch is offered at once (PO ruling 2026-10-28). Sales Executives cannot call the invitation selector through this workflow. Department is obtained through 3.5.3.11, never inferred from manager IDs. Read-only discovery never creates a challenge or excuses required MFA on Send.

## Edit User manager selection boundary

Existing eligible-reporting-managers is an invitation selector,not an Edit selector. Use 3.5.3.20 [[3.5.3.20. List User Edit Options API Specification]] for target-specific proposed-role simulation,existing children and edit scope under USER.UPDATE. This addition does not alter the invitation route's recorded implementation.
