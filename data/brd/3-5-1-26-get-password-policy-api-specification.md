---
pageId: "112263169"
title: "3.5.1.26. Get Password Policy API Specification"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-15T03:16:05.979Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112263169/3.5.1.26.+Get+Password+Policy+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.26. Get Password Policy API Specification

**Table of Contents**

> **Info**
>
> Published development specification. Apply the approved reconciliation for limits and public errors. Implementation and CI status are independently verified gates.

## 1\. API Name

Get Password Policy

## 2\. Purpose

Provide account-independent effective password criteria for initial, reset and change-password forms without exposing cryptographic configuration or user history.

## 3\. Interface, Exposure and Transport

| Property | Contract |
| --- | --- |
| Interface | HTTP API |
| Exposure | PUBLIC HTTP (authentication requirement below) |
| Consumer | React frontend; approved backend orchestration uses owning application ports |
| Method / endpoint | GET /api/v1/identity/password-policy |
| Owner | Identity |

## 4\. Authentication and Restricted Sessions

Public, account-independent metadata only. No access token is required. This GET has no credential mutation and does not require authentication-flow Origin evidence.

## 5\. Authorization and Scope

None; deliberately public policy metadata only.

## 6\. Step-up MFA and Approval

Read-only discovery never creates an MFA challenge or approval request. Administrative mutations independently enforce their current assurance and approval requirements. Discovering a role/reason/user is not authority to act.

## 7\. Request and Response Headers

- Authorization: Bearer <access-token> for authenticated routes; x-correlation-id optional UUID.

- Return x-correlation-id matching traceId; Cache-Control: no-store. Trusted proxy settings govern server IP.

- 429 responses carry Retry-After in whole seconds, rounded up, minimum 1. No tokens or evidence in headers.

## 8\. Path, Query and Request DTO

```typescript
// No path/query parameters or request body.
```

No request body. Reject body properties, unknown query properties, repeated scalar parameters, malformed UUIDs and unsupported enum/sort values; no implicit boolean/date coercion.

| Field | Validation / behavior |
| --- | --- |
| query / body | No selectors or user identifiers accepted. |

## 9\. Request JSON and HTTP Example

```http
GET /api/v1/identity/password-policy
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

Request JSON: not applicable. Query/path DTOs above describe selectors, never client authority.

## 10\. Business Validation

- Project the same effective validated configuration used by server password validators; never maintain a second frontend policy.

- Server remains authoritative; initial-password flow must not require nonexistent history.

- No email/name values, password samples, per-user history/match, Argon2 parameters, pepper/key/version references.

- Password is never normalized or trimmed. Character classes and length unit must match existing server validator; publication does not change algorithm semantics.

- policyVersion is an opaque deterministic version of safe policy fields, not a cryptographic key/version.

## 11\. Processing Flow

- Apply public distributed read quota.

- Read validated effective policy snapshot.

- Project allowlisted account-independent fields and version; return no-store envelope.

## 12\. Response DTO

```typescript
interface PasswordPolicyDto { policyVersion:string; minLength:number; maxLength:number; requireUppercase:boolean; requireLowercase:boolean; requireNumber:boolean; requireSpecial:boolean; disallowEmail:boolean; disallowName:boolean; previousPasswordsChecked:number; ruleCodes:string[]; }
// Account-independent; current password is also checked by reset/change server flows.
```

Controller returns endpoint data; platform interceptor owns httpStatus/message/traceId and top-level meta where documented. Date fields are UTC ISO-8601 with explicit Z. IDs are UUIDs; enums are stable codes. No appCode on success.

## 13\. Success JSON

```json
{
  "httpStatus": 200,
  "message": "Password policy retrieved successfully",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "policyVersion": "<opaque-policy-version>",
    "minLength": 12,
    "maxLength": 128,
    "requireUppercase": true,
    "requireLowercase": true,
    "requireNumber": true,
    "requireSpecial": true,
    "disallowEmail": true,
    "disallowName": true,
    "previousPasswordsChecked": 3,
    "ruleCodes": [
      "MIN_LENGTH",
      "MAX_LENGTH",
      "UPPERCASE",
      "LOWERCASE",
      "NUMBER",
      "SPECIAL",
      "NO_EMAIL",
      "NO_NAME",
      "PASSWORD_HISTORY"
    ]
  }
}
```

## 14\. Errors and Public Disclosure

| HTTP | appCode | Meaning |
| --- | --- | --- |
| 400 | 0001 | Validation failed |
| 413 | 0003 | Request payload too large |
| 500 | 0000 | Unexpected system failure |
| 429 | 1076 | Identity discovery rate limit exceeded |
| 503 | 1075 | Identity metadata temporarily unavailable |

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

### HTTP 503 / 1075

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1075",
  "message": "Identity metadata temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

## 16\. Pagination and Ordering

Bounded fixed-size metadata response; no paging. Do not return arbitrary backend objects or reflect configuration keys.

## 17\. Entities and Module Boundaries

| Entity / contract | Use |
| --- | --- |
| Effective runtime configuration | Password criteria only; no database/user lookup |

Only the owning module accesses its repositories. Other modules use explicit ports; no loopback HTTP or direct foreign-table mutation.

## 18\. Configuration and Constants

- IDENTITY\_PASSWORD\_MIN\_LENGTH=12; MAX\_LENGTH=128

- Uppercase/lowercase/number/special required; disallow email/name

- IDENTITY\_PASSWORD\_HISTORY\_COUNT=3; no crypto settings exposed

Limits are server-enforced. Display metadata does not disable enforcement. No module-specific secret is introduced by this endpoint.

## 19\. Utilities and Application Contracts

- PasswordPolicyProvider shared with PasswordPolicyValidator

- Safe policy version projector

- Shared public limiter

## 20\. Transaction, Consistency and Concurrency

Pure projection of one validated effective configuration snapshot. No SQL transaction/user lookup. Configuration failure blocks rather than publishes fabricated policy.

## 21\. Idempotency and Retry

GET is side-effect free; retries read current state. A result is request-scoped discovery, not a reusable authorization ticket. Infrastructure errors are safely retryable; do not automatically retry mutations using this response.

## 22\. Rate Limits and Workload Bounds

Use IDENTITY\_DISCOVERY\_RATE\_LIMIT\_PER\_IP (120) and IDENTITY\_DISCOVERY\_RATE\_LIMIT\_WINDOW\_SECONDS (60). Public and IP-only; no user/identifier lookup. Distributed atomic per-route quota; 429/1076 with Retry-After.

## 23\. Audit and Telemetry

Do not publish an immutable business event for every directory/configuration poll. Log bounded sanitized operational telemetry; security denials use registered owning-module Audit vocabulary under existing volume policy. Never record credentials, tokens, verifiers, full invitation URLs or unrestricted PII.

## 24\. Security and Data Classification

- Return only fields deliberately authorized for the use case.

- Do not expose unfiltered totals, foreign-tenant identities or delegation internals.

- No password hash, credential version, counters, OTP, token/hash, raw client-device identifier or signing/encryption settings.

## 25\. Cookies, Notifications and Background Jobs

Creates no session/token/cookie/notification. No new cron job is required for this read endpoint. Owning lifecycle jobs may update its source state; reads enforce expiry/eligibility independently of cleanup.

## 26\. Frontend Integration

- Localize ruleCodes; use values to render criteria on initial/reset/change forms.

- Client validation assists UX; server 1034 remains authoritative. Re-fetch policy after a stale-policy refusal.

- Never send an entered password to this GET.

## 27\. Acceptance Criteria

- Response reflects effective config; no hash/pepper/user fields.

- No account-dependent result, unsupported query rejected.

- Policy outage fails closed; frontend metadata never relaxes password checks.

## 28\. Implementation and Release Dependencies

- New endpoint; server validator semantics and proposed codes must be reconciled.

- No new secret or hashing algorithm change.

Publication is not evidence of implementation, migration execution, passing tests or GitHub CI. Record those independently against commits.

## 29\. Developer Guidelines

Thin controller, shared strict validation and platform envelopes. Keep policy in application services. No role-name shortcut, raw constant reflection, fabricated fallback values or empty success on dependency outage. Test real module adapters and concurrency-sensitive source behavior.

## 30\. Related Specifications

Identity API index [[3.5.1. Identity & Authentication API Index]]

Identity decisions [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]

Authorization API index [[3.5.2. RBAC & Authorization API Index]]

Authorization decisions [[3.5.2.0. Authorization API Contract Decisions and Review Findings]]
