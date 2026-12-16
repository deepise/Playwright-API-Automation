---
pageId: "105938945"
title: "3.5.1.19. Get Current User Identity Context API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-10T16:27:43.530Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105938945/3.5.1.19.+Get+Current+User+Identity+Context+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.19. Get Current User Identity Context API Specification

**Table of Contents**

> **Info**
>
> Approved design contract. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. Required code and migration changes are implementation work.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

No request-body DTO. Use only the documented path/query selectors, Bearer header or refresh cookie as applicable.

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface CurrentUserIdentityContextDto {
  userId: string; email: string; displayName: string; status: 'ACTIVE';
  mustChangePassword: boolean;
  session: {
    sessionId: string; deviceId: string; authenticationMethod: 'PASSWORD_MFA';
    mfaVerifiedAt: string; absoluteExpiresAt: string; idleExpiresAt: string | null;
  } | null; // null only in mandatory-password-change restricted projection
}

interface GetCurrentUserIdentityContextHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: CurrentUserIdentityContextDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Current user identity context retrieved",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "email": "priya@samplebank.com",
    "displayName": "Priya Sharma",
    "status": "ACTIVE",
    "mustChangePassword": false,
    "session": {
      "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "authenticationMethod": "PASSWORD_MFA",
      "mfaVerifiedAt": "2026-10-10T06:55:00.000Z",
      "absoluteExpiresAt": "2026-10-11T06:55:00.000Z",
      "idleExpiresAt": "2026-10-10T07:25:00.000Z"
    }
  }
}
```

### Response JSON / restricted identity context

```json
{
  "httpStatus": 200,
  "message": "Current user identity context retrieved",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "email": "priya@samplebank.com",
    "displayName": "Priya Sharma",
    "status": "ACTIVE",
    "mustChangePassword": true,
    "session": null
  }
}
```

### Error response DTO

```typescript
interface ApiErrorResponseDto {
  httpStatus: number; // must match the actual HTTP status
  httpError: string; // standard status name, e.g. 'Bad Request'
  appCode: string; // four digits; preserve leading zeroes
  message: string; // safe developer-facing message, not an internal failure reason
  traceId: string; // same value as x-correlation-id
  data: string[]; // validation messages for 0001; [] for other failures
}
// Errors omit success data, tokens, policy witnesses and pagination metadata.
// Retry-After is an HTTP response header, not a JSON property.
```

### Error JSON examples

HTTP 500 / 0000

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

HTTP 400 / 0001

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

HTTP 401 / 1020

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

HTTP 503 / 1061

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1061",
  "message": "Identity context temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1072

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1072",
  "message": "Identity context rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1073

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

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Get Current User Identity Context

# 2\. Purpose

Return the current authenticated user’s safe Identity and session context from authoritative state. It supports the password-change gate without making Identity the source of effective roles or permissions.

# 3\. Interface Type

HTTP API

# 4\. API Exposure

PUBLIC — exposed HTTP does not mean unauthenticated.

# 5\. Primary Consumer

React Web Application

# 6\. Transport

HTTP / REST externally

# 7\. HTTP Method

GET

# 8\. Endpoint

`GET /api/v1/identity/me`

# 9\. Authentication Requirement

Global APP\_GUARD; signature, RS256, issuer, audience, expiry and required claims followed by authoritative user/session/device/credential validation. Invalid authentication returns 401 / 1020.

# 10\. Authorization Requirement

Self ownership only; administrative in-process mode requires explicit permission/scope checks.

# 11\. Required Permission

None for own Identity/security-resource operation; administrative permissions are separate.

# 12\. Applicable Scope

Only resources owned by principal.userId

# 13\. Step-Up MFA Requirement

No extra step-up for ordinary self-service baseline; internal admin mode follows permission policy.

# 14\. Request Headers

Authorization: Bearer <access-token>

x-correlation-id: optional UUID. Use server-observed IP and sanitized User-Agent. Mutation browser requests use an explicit trusted Origin, or trusted Referer fallback under the approved CSRF policy.

# 15\. Response Headers

x-correlation-id matches traceId; Cache-Control: no-store. Retry-After is included for cooldown/rate-limit rejection where a safe delay is known. No sensitive state in headers.

# 16\. Path and Query Parameters

None. Reject undocumented targeting/filter parameters.

# 17\. Request DTO

```typescript
// No request body, path parameter or query parameter.
```

# 18\. Field Validation Summary

Reject unknown properties through the shared ValidationPipe; enforce strict scalar/UUID/array bounds and the field table above. Do not coerce an OTP to a number or normalize a password. Structural errors use 400 / 0001 with data as the platform validation array; oversized bodies use 413 / 0003.

# 19\. Self-only identity

userId comes exclusively from the validated principal. No userId/email/tenant query is accepted; a custom query cannot make this endpoint view another user.

# 20\. Authoritative fields

Read must\_change\_password from current user\_credentials; status from users. displayName is derived from first\_name, optional middle\_name and last\_name; no display\_name column is assumed.

# 21\. Restricted projection

Restricted session may call /me, but receives only userId/email/displayName/status/mustChangePassword and session=null. Frontend uses the flag for navigation; server enforcement remains centralized. This preserves the minimal implemented /me fields as a subset.

# 22\. Full projection

Normal response includes own server session/device IDs, authentication method, MFA timestamp and idle/absolute expiry. No credential version/hash, counters, raw user-agent, exact geolocation, verifiers or tokens are returned.

# 23\. Authorization separation

Roles, permissions, tenant choices and scope/capability projections come from Authorization’s application/API contracts. An ACTIVE Identity user or successful /me response does not imply a business permission.

# 24\. No token refresh

/me issues no tokens or cookie changes. Expired access tokens go through Refresh independently; invalid session returns 401/1020.

# 25\. Read consistency

If user/session/device is invalidated after the first guard check and before projection, revalidation must prevent a contradictory success from stale reads. An authoritative invalidation maps to 1020; storage failure is 1061.

# 26\. Cache and activity

Responses are no-store. A /me background poll must not extend session idle lifetime; explicit user activity is tracked through approved request policy, not untrusted heartbeat claims.

# 27\. Processing Flow

1. Global guard validates bearer token and persisted state.

2. Read current own user and credential state; confirm IDs match validated principal.

3. For must\_change\_password return minimal projection with session=null.

4. Otherwise return safe validated Identity/session projection with no authority claims.

# 28\. Rate Limiting

Apply the endpoint policy from approved decision D7. Use protected user/context keys and server-observed IP; never raw token, OTP, email or password as a cache key. Internal callers also obey use-case abuse controls. Counters are distributed/atomic; client headers do not choose limiter identity.

# 29\. Account Enumeration and Resource Disclosure

Do not return internal lifecycle, tenant or assignment reasons to pre-authentication callers. For authenticated resource operations resolve authority before exposing target details; foreign and absent resources use the same safe missing response.

# 30\. Transaction Boundary

Read-only projection over a validated consistent Identity snapshot. No new SQL lifecycle transition except necessary conditional expiry materialization by the shared evaluator.

# 31\. Concurrency

Coordinate projection with evaluator state/version checks; a late revocation invalidates subsequent requests immediately. Do not cache a principal as timeless authority.

# 32\. Idempotency and Retry

Repeated reads return current state without issuing tokens or changing password/session security state.

# 33\. Success HTTP Status

200 OK.

# 34\. Success Message

`Current user identity context retrieved`

`@SuccessMessage('Current user identity context retrieved')`

# 35\. Success Response DTO

```typescript
interface CurrentUserIdentityContextDto {
  userId: string; email: string; displayName: string; status: 'ACTIVE';
  mustChangePassword: boolean;
  session: {
    sessionId: string; deviceId: string; authenticationMethod: 'PASSWORD_MFA';
    mfaVerifiedAt: string; absoluteExpiresAt: string; idleExpiresAt: string | null;
  } | null; // null only in mandatory-password-change restricted projection
}
```

# 36\. HTTP Success Response

```json
{
  "httpStatus": 200,
  "message": "Current user identity context retrieved",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "email": "priya@samplebank.com",
    "displayName": "Priya Sharma",
    "status": "ACTIVE",
    "mustChangePassword": false,
    "session": {
      "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
      "authenticationMethod": "PASSWORD_MFA",
      "mfaVerifiedAt": "2026-10-10T06:55:00.000Z",
      "absoluteExpiresAt": "2026-10-11T06:55:00.000Z",
      "idleExpiresAt": "2026-10-10T07:25:00.000Z"
    }
  }
}
```

# 37\. Public Application Error Codes

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Structural validation | 400 | 0001 | Validation failed |
| Invalid/expired authentication | 401 | 1020 | Authenticated session is invalid or expired |
| Authentication dependency failure | 503 | 1073 | Authentication validation temporarily unavailable |
| Approved CSRF rejection | 403 | 0005 | Request rejected by CSRF policy |
| Identity context throttle | 429 | 1072 | Identity context rate limit exceeded |
| Dependency unavailable | 503 | 1061 | Identity context temporarily unavailable |
| Unexpected failure | 500 | 0000 | Platform-standard generic failure |

Identity allocations 1044–1073 are defined in the approved shared error catalogue. Existing Authorization denied/step-up responses retain their published catalogue; no Identity code is allocated for another module’s decision.

# 38\. Internal Failure Mapping

Unknown/unusable public tokens collapse into their declared safe public code. Persist detailed approved internal reasons only for operational/audit use. Database/provider/Authorization outages map to the listed 503, not to authentication failure or a fabricated success.

# 39\. Failure Example

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1061",
  "message": "Identity context temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

# 40\. Frontend Localization Contract

Branch on httpStatus + appCode; use nextStep/loginRequired/mustChangePassword when present. Human-readable message is for developers and must stay enumeration-safe. Never branch on translated strings.

# 41\. Entities Used

users, user\_credentials, user\_sessions and user\_devices: validated self reads; linked VERIFIED mfa\_challenges supplies MFA timestamp under the session contract. No Authorization persistence reads.

# 42\. Entity Ownership

Identity owns its SQL entities. Authorization alone owns assignments/scopes and eligibility decisions. Notifications owns catalogue/templates/delivery; Audit owns immutable Cosmos events. Access other modules through application ports, not repository imports.

# 43\. Configuration Used

Shared JWT/session validation and mandatory-password-change controls; identity-context read throttle approved in review.

# 44\. Services and Utilities

SessionPolicyEvaluator, AuthenticatedPrincipalBuilder; existing Identity query application service; safe display-name projection.

Listed wrappers are capabilities, not proof of implemented classes. Reuse published utilities; any added contract must be documented with its owner and transaction behavior.

# 45\. Audit Events

Normal self-context reads use operational request telemetry; no immutable security event per poll. Session-invalid/security outcomes use the evaluator’s canonical handling.

# 46\. Audit Context

Use trusted actor/target/resource IDs, UTC time, traceId/correlationId, safe normalized reason and actual transition outcome. Durable event IDs/idempotency keys prevent duplicate publication; no Cosmos calls occur while holding the SQL transaction. Verify events against the merged Audit validation contract.

# 47\. Notifications and Delivery

No new notification is required by this response. Existing domain obligations, if invoked, use registered templates and durable dispatch; no synchronous provider call may weaken the transaction guarantee.

# 48\. Cookie Behavior

No session or cookie is issued, changed or cleared by this endpoint. Browser refresh token never appears in JSON.

# 49\. Token Transport

No bearer/refresh token is returned by these remaining endpoints under approved D2. Future normal Login MFA/Refresh retain web access token in response and HttpOnly refresh cookie; this batch does not introduce mobile transport.

# 50\. Security Considerations

HTTPS; no-store; purpose isolation; UTC expiry; request-time lifecycle checks; single-use security artifacts; database-enforced concurrency. No raw secret/token/verifier in logs, traces, metrics, response or Audit. Redact token-bearing routes/activation URLs at proxy/APM and use Referrer-Policy: no-referrer.

# 51\. Browser CSRF and CORS

For browser mutation authentication/cookie flows enforce the approved policy: reject null/malformed/untrusted Origin; if absent require trusted parsed Referer; otherwise reject with 403/0005. Exact scheme/host/port allowlist includes Local http://localhost:5173. Fetch Metadata is additional evidence, not a substitute; do not blanket-deny a trusted cross-origin frontend. Bearer-only business APIs do not acquire an unconditional Origin requirement.

# 52\. Swagger and OpenAPI

Document the request/response DTO, standard envelopes, every public status/code above, safe examples, route security and cookies only where applicable. HTTP bearer security is absent only for the declared pre-authentication routes. No real secrets in examples.

# 53\. Example Request

`GET /api/v1/identity/me`

No JSON body and no query parameters; any query parameter is rejected with 400 / 0001.

For protected routes supply Bearer authorization. Browser/curl mutation examples use `Origin: http://localhost:5173` under configured Local policy.

# 54\. Verification and Acceptance Criteria

- Placeholder principal is eliminated; token user/session resolve to the real self.

- Restricted session receives minimal projection and cannot call normal protected routes.

- Password-change flag set after token issuance is visible and enforced.

- Roles/scopes/credential generation and secrets never appear.

- Background /me polls do not keep an idle session alive.

Also test malformed input, centralized errors, CSRF rejection before security mutation, secret exclusion and actual durable audit dispatch. Tests listed here are implementation requirements, not tests executed on a repository.

# 55\. Developer Guidelines

Keep orchestration in application services; DTOs contain no authority. Use conditional writes/unique constraints and one security lock order; do not throw an HTTP exception inside a transaction that must commit failed-attempt accounting. Keep provider I/O after commit, preserve terminal history and allocate errors centrally. Check existing entity fields before adding migrations.

# 56\. Implementation Dependencies

Implement the approved D1–D8 decisions, registered errors, transaction-aware ports, schema migrations and catalogue/template changes before release. Publication defines the design contract; it does not establish that the implementation or its tests are complete.

# 57\. API Summary

Get Current User Identity Context: `GET /api/v1/identity/me`. Return the current authenticated user’s safe Identity and session context from authoritative state. It supports the password-change gate without making Identity the source of effective roles or permissions.

# 58\. Final Principle

Identity establishes and enforces authentication/security lifecycle. Authorization separately decides effective access; a successful Identity response never grants a role or permission by implication.
