---
pageId: "112328705"
title: "3.5.2.28. List My Assignable Roles API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-17T12:12:41.890Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112328705/3.5.2.28.+List+My+Assignable+Roles+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.28. List My Assignable Roles API Specification

**Table of Contents**

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> Published development specification. New endpoint; implementation and CI are not verified by this publication. Dependencies and proposed limits/error allocations below must be reconciled with the repository before release.

## 1\. API Name

List My Assignable Roles

## 2\. Purpose

Populate invitation-role selection from current delegation authority without granting general role-catalogue read access.

## 3\. Interface, Exposure and Transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API |
| Exposure | PUBLIC HTTP (authentication requirement below) |
| Consumer | React frontend; approved backend orchestration uses owning application ports |
| Method / endpoint | GET /api/v1/authorization/me/assignable-roles |
| Owner | Authorization |

## 4\. Authentication and Restricted Sessions

Global Identity guard validates current user/session/device and credential generation. Unrestricted principal required; restricted sessions get 1043. No role or tenant JWT claim is authority. Bearer-only GET adds no unconditional Origin requirement.

## 5\. Authorization and Scope

USER.INVITE for purpose=INVITATION; no AUTHORIZATION.ROLE.READ requirement for this narrow projection. Preserve actor assignment/rule/scope witness provenance.

## 6\. Step-up MFA and Approval

Read-only discovery never creates an MFA challenge or approval request. Administrative mutations independently enforce their current assurance and approval requirements. Discovering a role/reason/user is not authority to act.

## 7\. Request and Response Headers

- Authorization: Bearer <access-token> for authenticated routes; x-correlation-id optional UUID.

- Return x-correlation-id matching traceId; Cache-Control: no-store. Trusted proxy settings govern server IP.

- 429 responses carry Retry-After in whole seconds, rounded up, minimum 1. No tokens or evidence in headers.

## 8\. Path, Query and Request DTO

```typescript
interface AssignableRolesQueryDto { purpose:'INVITATION'; page?:number;limit?:number;search?:string;tenantId?:string;regionId?:string;branchId?:string; }
// Organizational IDs are unverified selectors until owning-port resolution.
```

No request body. Reject body properties, unknown query properties, repeated scalar parameters, malformed UUIDs and unsupported enum/sort values; no implicit boolean/date coercion.

| Field | Validation / behavior |
| --- | --- |
| purpose | Required exact INVITATION; no arbitrary permission override. |
| page / limit | 1+ default1; 1–100 default20. |
| search | Trimmed 1–100 characters; roleCode/display-name only. |
| tenantId / regionId / branchId | Optional canonical UUID hierarchy; child requires parents. No PLATFORM inferred from omitted target. |

## 9\. Request JSON and HTTP Example

```http
GET /api/v1/authorization/me/assignable-roles?purpose=INVITATION&page=1&limit=20
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable. Query/path DTOs above describe selectors, never client authority.

## 10\. Business Validation

- Without organization selectors return safe role candidates and shapes supported by current actor grants/rules, not permission over every possible tenant.

- With selectors resolve authoritative hierarchy and filter candidates; no mock tenant resolution.

- Only active target roles with an eligible assigner witness and rule; protected-role policy always applies.

- An eligible role needing fresh MFA may be projected with requiresStepUpMfa=true; discovery does not waive assurance for send.

- PLATFORM-shaped Sales grants remain constrained by reporting hierarchy and business policy.

- Every requested assignment/scope is revalidated during Send in shared mutation UOW; this endpoint does not create grants.

## 11\. Processing Flow

- Validate self principal and fixed purpose; authorize scoped USER.INVITE.

- Resolve trusted optional target hierarchy; read active eligible actor grants, roles and rules preserving provenance.

- Apply protected and scope-shape policy; deduplicate candidates; authorize-filter count and page.

## 12\. Response DTO

```typescript
interface AssignableRoleDto { roleId:string;roleCode:string;name:string;roleCategory:'INTERNAL'|'EXTERNAL';allowedScopeTypes:Array<'PLATFORM'|'TENANT'|'REGION'|'BRANCH'|'SELF'>;requiresTargetContext:boolean;requiresStepUpMfa:boolean; }
// data: AssignableRoleDto[]; top-level meta {page,limit,total}
```

Controller returns endpoint data; platform interceptor owns httpStatus/message/traceId and top-level meta where documented. Date fields are UTC ISO-8601 with explicit Z. IDs are UUIDs; enums are stable codes. No appCode on success.

## 13\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Assignable roles retrieved successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": [
    {
      "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
      "roleCode": "SALES_EXECUTIVE",
      "name": "Sales Executive",
      "roleCategory": "INTERNAL",
      "allowedScopeTypes": [
        "PLATFORM"
      ],
      "requiresTargetContext": false,
      "requiresStepUpMfa": false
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
| 429 | 2021 | Authorization request rate limit exceeded |
| 503 | 2020 | Authorization temporarily unavailable |

Existing published meanings are preserved. Proposed new endpoint codes require central repository reconciliation before exposing the route. Dependency failure never fabricates an empty successful response or an ALLOW decision.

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

### HTTP 429 / 2021

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "2021",
  "message": "Authorization request rate limit exceeded",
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

## 16\. Pagination and Ordering

Page/limit top-level meta; roleCode + roleId stable order. No rule IDs/actor assignment IDs returned. Filter authorization before total; return \[\] only when genuinely no eligible candidates.

## 17\. Entities and Module Boundaries

| Entity / contract | Use |
| --- | --- |
| roles / assignments / scopes / role\_assignment\_rules | Owning Authorization current state |
| Identity eligibility/assurance port | Current actor security context |
| Tenant hierarchy port | Validate supplied organization selectors |
| User Management hierarchy policy | Sales delegation boundaries |

Only the owning module accesses its repositories. Other modules use explicit ports; no loopback HTTP or direct foreign-table mutation.

## 18\. Configuration and Constants

- Authorization API read quotas and page bounds

- Current protected-role policy and permission requires\_step\_up\_mfa metadata

- No new permission grants or seed broadening assumed

Limits are server-enforced. Display metadata does not disable enforcement. No module-specific secret is introduced by this endpoint.

## 19\. Utilities and Application Contracts

- AssignableRoleResolver (owning application capability)

- RoleAssignmentPolicyEvaluator / ScopeEvaluator

- Identity assurance metadata port

## 20\. Transaction, Consistency and Concurrency

Read a current consistent projection. Filter authorization before rows/counts/pagination. Recheck source eligibility where needed; do not cache positive authority without coherent freshness. Any later mutation revalidates inside its own protected transaction.

## 21\. Idempotency and Retry

GET is side-effect free; retries read current state. A result is request-scoped discovery, not a reusable authorization ticket. Infrastructure errors are safely retryable; do not automatically retry mutations using this response.

## 22\. Rate Limits and Workload Bounds

Use distributed atomic read quotas: proposed 120/IP and 60/authenticated actor per minute, plus bounded page/input sizes. Reconcile module configuration before release. Unknown tokens/emails are never raw limiter keys.

## 23\. Audit and Telemetry

Do not publish an immutable business event for every directory/configuration poll. Log bounded sanitized operational telemetry; security denials use registered owning-module Audit vocabulary under existing volume policy. Never record credentials, tokens, verifiers, full invitation URLs or unrestricted PII.

## 24\. Security and Data Classification

- Return only fields deliberately authorized for the use case.

- Do not expose unfiltered totals, foreign-tenant identities or delegation internals.

- No password hash, credential version, counters, OTP, token/hash, raw client-device identifier or signing/encryption settings.

## 25\. Cookies, Notifications and Background Jobs

Creates no session/token/cookie/notification. No new cron job is required for this read endpoint. Owning lifecycle jobs may update its source state; reads enforce expiry/eligibility independently of cleanup.

## 26\. Frontend Integration

- Populate role dropdown with this API, not List Roles.

- allowedScopeTypes controls candidate UI shapes; requiresTargetContext means a picker is needed, not all selectable values are authorized.

- Invite CTA comes from capabilities; Send always revalidates.

## 27\. Acceptance Criteria

- Manager cannot see protected SUPER\_ADMIN as assignable.

- USER.INVITE without ROLE.READ can discover permitted candidates.

- Unrelated grants/rules not spliced; no foreign tenant candidate leakage.

- Revoked rule/current hierarchy change removes eligibility; unavailable resolver refuses.

## 28\. Implementation and Release Dependencies

- New endpoint not implemented/CI-verified by publication.

- Authoritative Sales reporting hierarchy needed before enabling Head/Manager flows.

- Tenant-bearing filter support remains blocked until Tenant Management exists.

Publication is not evidence of implementation, migration execution, passing tests or GitHub CI. Record those independently against commits.

## 29\. Developer Guidelines

Thin controller, shared strict validation and platform envelopes. Keep policy in application services. No role-name shortcut, raw constant reflection, fabricated fallback values or empty success on dependency outage. Test real module adapters and concurrency-sensitive source behavior.

## 30\. Related Specifications

Identity API index [[3.5.1. Identity & Authentication API Index]]

Identity decisions [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]

Authorization API index [[3.5.2. RBAC & Authorization API Index]]

Authorization decisions [[3.5.2.0. Authorization API Contract Decisions and Review Findings]]

## Approved invitation actor matrix and Department integration

- Open Add User only when current capabilities and business actor policy allow USER.INVITE. Sales Executives never see or execute Add User, including bank HR invitations.

- Load assignable roles through 3.5.2.28; exclude SUPER\_ADMIN for every actor. Super Admin sees eligible active remaining roles; Head sees Manager/Executive in their authorized branch; Manager sees Executive; Bank HR sees eligible tenant roles in their own bank.

- On role selection load 3.5.3.11 eligible departments. Fixed Sales is selected read-only. For applicable internal Sales roles, load 3.5.3.2 eligible reporting managers based on invitee target role, never a generic directory.

- Submit the existing POST /identity/invitations. First/last names and countryCode/mobileNumber are required; middleName optional. departmentId is required for ordinary invitations, including read-only SALES; reportingManagerUserId follows the existing flexible parent policy.

- The server checks all role/scope/department/hierarchy choices inside the shared SQL unit of work. Identity owns account/invitation; User Management owns business profile/reporting; Authorization owns pending grants; Notifications and Audit accept durable work in that same unit of work. Provider I/O is after commit.

- Accept/activation revalidate department and reporting placement; inactive metadata never grants stale access. Existing invitations missing new contact/department data require an explicit compatibility/backfill plan; no fabricated phone numbers or silently chosen departments.

These are candidate filters applied after current permission/delegation/scope validation. SALES\_EXECUTIVE as a primary Sales position is refused for this invitation workflow (403/2008), even if a misconfigured broad invitation permission is present. Super Admin sees active eligible remaining roles, never the protected Super Admin appointment path. Roles without eligible Department mappings can be returned as assignable roles but the form cannot submit until an eligible Department is available. No catalogue role-read privilege is added to Sales users.
