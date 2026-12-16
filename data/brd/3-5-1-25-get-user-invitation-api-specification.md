---
pageId: "112230401"
title: "3.5.1.25. Get User Invitation API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-17T12:14:04.813Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112230401/3.5.1.25.+Get+User+Invitation+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.25. Get User Invitation API Specification

**Table of Contents**

> **Info**
>
> Approved create-user amendment — 2026-10-17

> **Info**
>
> Published development specification. Apply the approved reconciliation for limits and public errors. Implementation and CI status are independently verified gates.

## 1\. API Name

Get User Invitation

## 2\. Purpose

Return a safe administrative view of one authorized invitation and its pending assignment intent, distinct from public bearer-token validation.

## 3\. Interface, Exposure and Transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API |
| Exposure | PUBLIC HTTP (authentication requirement below) |
| Consumer | React frontend; approved backend orchestration uses owning application ports |
| Method / endpoint | GET /api/v1/identity/invitations/{invitationId} |
| Owner | Identity |

## 4\. Authentication and Restricted Sessions

Global Identity guard validates current user/session/device and credential generation. Unrestricted principal required; restricted sessions get 1043. No role or tenant JWT claim is authority. Bearer-only GET adds no unconditional Origin requirement.

## 5\. Authorization and Scope

USER.INVITE plus current resource scope/delegation/hierarchy policy; creator-only access is not sufficient.

## 6\. Step-up MFA and Approval

Read-only discovery never creates an MFA challenge or approval request. Administrative mutations independently enforce their current assurance and approval requirements. Discovering a role/reason/user is not authority to act.

## 7\. Request and Response Headers

- Authorization: Bearer <access-token> for authenticated routes; x-correlation-id optional UUID.

- Return x-correlation-id matching traceId; Cache-Control: no-store. Trusted proxy settings govern server IP.

- 429 responses carry Retry-After in whole seconds, rounded up, minimum 1. No tokens or evidence in headers.

## 8\. Path, Query and Request DTO

```typescript
interface GetInvitationPathDto { invitationId:string; }
// No query parameters or request body.
```

No request body. Reject body properties, unknown query properties, repeated scalar parameters, malformed UUIDs and unsupported enum/sort values; no implicit boolean/date coercion.

| Field | Validation / behavior |
| --- | --- |
| invitationId | Required canonical UUID, bounded 36 characters. |
| query | All query properties rejected. |

## 9\. Request JSON and HTTP Example

```http
GET /api/v1/identity/invitations/7ed1b478-f3d8-466f-9216-3e10eaa31503
Authorization: Bearer <access-token>
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable. Query/path DTOs above describe selectors, never client authority.

## 10\. Business Validation

- Absent and inaccessible invitation use the same safe missing response.

- Resolve source-linked assignment intent through Authorization; no foreign repository query.

- reportingManagerUserId is authoritative User Management context, not evidence of permission.

- Return history fields only to eligible administrators; no raw token/hash/counters.

## 11\. Processing Flow

- Validate guard/path and quotas.

- Resolve operation authority before disclosing record details.

- Resolve visible invitation/source plan and project safe detail.

## 12\. Response DTO

```typescript
interface InvitationDetailDto { invitationId:string; userId:string; email:string; displayName:string; status:string; createdAt:string; expiresAt:string; acceptedAt:string|null; revokedAt:string|null; revokeReason:string|null; reportingManagerUserId:string|null; assignments:Array<{roleId:string;status:string;scopes:Array<{scopeType:string;tenantId?:string;regionId?:string;branchId?:string}>}>; }
// data: InvitationDetailDto; standard success envelope.
```

Controller returns endpoint data; platform interceptor owns httpStatus/message/traceId and top-level meta where documented. Date fields are UTC ISO-8601 with explicit Z. IDs are UUIDs; enums are stable codes. No appCode on success.

## 13\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "User invitation retrieved successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "invitationId": "7ed1b478-f3d8-466f-9216-3e10eaa31503",
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
    "email": "invitee@example.invalid",
    "displayName": "Asha Example",
    "status": "PENDING",
    "createdAt": "2026-10-14T15:00:00.000Z",
    "expiresAt": "2026-10-16T15:00:00.000Z",
    "acceptedAt": null,
    "revokedAt": null,
    "revokeReason": null,
    "reportingManagerUserId": null,
    "assignments": [
      {
        "roleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
        "status": "PENDING",
        "scopes": [
          {
            "scopeType": "PLATFORM"
          }
        ]
      }
    ]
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
| 404 | 1077 | Invitation not found or unavailable |
| 429 | 1076 | Identity discovery rate limit exceeded |
| 503 | 1074 | Invitation discovery temporarily unavailable |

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

### HTTP 404 / 1077

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "1077",
  "message": "Invitation not found or unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 429 / 1076

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1076",
  "message": "Identity discovery rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

### HTTP 503 / 1074

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1074",
  "message": "Invitation discovery temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 16\. Pagination and Ordering

Bounded fixed-size metadata response; no paging. Do not return arbitrary backend objects or reflect configuration keys.

## 17\. Entities and Module Boundaries

| Entity / contract | Use |
| --- | --- |
| Identity invitation / user | Visible detail and authoritative expiry |
| Authorization invitation-source port | Pending assignment intent |
| User Management profile/context port | Reporting relationship |

Only the owning module accesses its repositories. Other modules use explicit ports; no loopback HTTP or direct foreign-table mutation.

## 18\. Configuration and Constants

- Registered invitation/revocation enums; UTC clock.

- Proposed discovery quotas; no secrets.

Limits are server-enforced. Display metadata does not disable enforcement. No module-specific secret is introduced by this endpoint.

## 19\. Utilities and Application Contracts

- InvitationQueryService

- Scoped Authorization resolver

- User Management contextual projection

## 20\. Transaction, Consistency and Concurrency

Read a current consistent projection. Filter authorization before rows/counts/pagination. Recheck source eligibility where needed; do not cache positive authority without coherent freshness. Any later mutation revalidates inside its own protected transaction.

## 21\. Idempotency and Retry

GET is side-effect free; retries read current state. A result is request-scoped discovery, not a reusable authorization ticket. Infrastructure errors are safely retryable; do not automatically retry mutations using this response.

## 22\. Rate Limits and Workload Bounds

Use IDENTITY\_DISCOVERY\_RATE\_LIMIT\_PER\_IP (120), IDENTITY\_DISCOVERY\_RATE\_LIMIT\_PER\_USER (60) and IDENTITY\_DISCOVERY\_RATE\_LIMIT\_WINDOW\_SECONDS (60). Distributed atomic per-route quotas; 429/1076 with Retry-After.

## 23\. Audit and Telemetry

Do not publish an immutable business event for every directory/configuration poll. Log bounded sanitized operational telemetry; security denials use registered owning-module Audit vocabulary under existing volume policy. Never record credentials, tokens, verifiers, full invitation URLs or unrestricted PII.

## 24\. Security and Data Classification

- Return only fields deliberately authorized for the use case.

- Do not expose unfiltered totals, foreign-tenant identities or delegation internals.

- No password hash, credential version, counters, OTP, token/hash, raw client-device identifier or signing/encryption settings.

## 25\. Cookies, Notifications and Background Jobs

Creates no session/token/cookie/notification. No new cron job is required for this read endpoint. Owning lifecycle jobs may update its source state; reads enforce expiry/eligibility independently of cleanup.

## 26\. Frontend Integration

- For admin detail, resend and revoke forms; public /{token}/validate remains separate.

- Use configuration API for selectable reasons; server revalidates every mutation.

## 27\. Acceptance Criteria

- Foreign and absent IDs return identical missing contract.

- Terminal and expired invitation details remain read-only.

- No secrets/counters; no unknown query accepted.

- Source-port outage refuses projection.

## 28\. Implementation and Release Dependencies

- New endpoint not verified implemented.

- Safe missing code reconciliation and scoped source resolver.

Publication is not evidence of implementation, migration execution, passing tests or GitHub CI. Record those independently against commits.

## 29\. Developer Guidelines

Thin controller, shared strict validation and platform envelopes. Keep policy in application services. No role-name shortcut, raw constant reflection, fabricated fallback values or empty success on dependency outage. Test real module adapters and concurrency-sensitive source behavior.

## 30\. Related Specifications

Identity API index [[3.5.1. Identity & Authentication API Index]]

Identity decisions [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]

Authorization API index [[3.5.2. RBAC & Authorization API Index]]

Authorization decisions [[3.5.2.0. Authorization API Contract Decisions and Review Findings]]

## Department intent visibility

This amendment adds no contact/security exposure or Department filter to invitation reads. Do not infer bank Department membership from global Sales profiles. Existing invitation read DTOs remain unchanged; UI reloads current Department options before a new submission.
