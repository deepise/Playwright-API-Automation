---
pageId: "104726534"
title: "3.5.1.12. Validate Invitation API Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-11-01T19:13:49.421Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/104726534/3.5.1.12.+Validate+Invitation+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.12. Validate Invitation API Specification

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

notef94797e808e4panel\_c1

**Amendment 2026-11-01 (Built in Active Clients slices 2 and 3, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, D31, ADR-0065, ADR-0066); the gate is built locally in slice 2 ("Build log: slice 2" in the record, migration `20261101120000_external_tenant_gate` adds `user_invitations.target_tenant_id`). The bank first-user invitation that writes `target_tenant_id` (3.5.1.I4) is built locally in slice 3 ("Build log: slice 3"). Commits on feat/active-clients: slice 2 d54af62 and 84590bd, slice 3 0040c56; not pushed, not deployed, GitHub CI not run. Evidence: local validation only. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **Bank gate on validation.** For an invitation whose `target_tenant_id` (3.5.1.I4 [[3.5.1.I4. Bank First User Contract Specification]], bank first-user invitation) names a bank, Validate Invitation reads the bank status, read only, with `TENANT_OPERATIONAL_STATUS_PORT.statusesOf([target_tenant_id])`. Bank not `ACTIVE` (also unknown): `400/1040` (the same generic invalid-link answer, no new code). Bank status cannot be read: `503/1042`, fail closed.

- An invitation without a `target_tenant_id` (every existing invitation) skips the call and is unaffected. The invitation is not revoked or changed by this check; it becomes usable again after Restore Client. Resend Login MFA and Resend Activation MFA are not gated (their challenge exists only after a gated step). The per-step table is on 3.5.1.I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]].

**Amendment 2026-11-01 (Built in Active Clients slices 2 and 3, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, D31, ADR-0065, ADR-0066); the gate is built locally in slice 2 ("Build log: slice 2" in the record, migration `20261101120000_external_tenant_gate` adds `user_invitations.target_tenant_id`). The bank first-user invitation that writes `target_tenant_id` (3.5.1.I4) is built locally in slice 3 ("Build log: slice 3"). Commits on feat/active-clients: slice 2 d54af62 and 84590bd, slice 3 0040c56; not pushed, not deployed, GitHub CI not run. Evidence: local validation only. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **Bank gate on validation.** For an invitation whose `target_tenant_id` ([3.5.1.I4](/wiki/spaces/IB/pages/137560304/3.5.1.I4.+Bank+First+User+Contract+Specification), bank first-user invitation) names a bank, Validate Invitation reads the bank status, read only, with `TENANT_OPERATIONAL_STATUS_PORT.statusesOf([target_tenant_id])`. Bank not `ACTIVE` (also unknown): `400/1040` (the same generic invalid-link answer, no new code). Bank status cannot be read: `503/1042`, fail closed.

- An invitation without a `target_tenant_id` (every existing invitation) skips the call and is unaffected. The invitation is not revoked or changed by this check; it becomes usable again after Restore Client. Resend Login MFA and Resend Activation MFA are not gated (their challenge exists only after a gated step). The per-step table is on [3.5.1.I1](/wiki/spaces/IB/pages/105873428/3.5.1.I1.+Validate+Authenticated+Session+Contract+Specification).

# Approved invitation verifier and error contract

New invitation tokens use 32 CSPRNG bytes, canonical base64url and SHA-256 verifiers; issuance validity is 48 hours and persisted expires\_at is authoritative. Retained HMAC-era tokens require an explicit compatibility verifier or controlled supersession; never silently mix issuer/verifier algorithms.

Generic invalid/unusable invitation is 400/1040, validation rate limit 429/1041, unavailable 503/1042. Validation does not consume a token or reserve acceptance. REGISTERED users resume activation by correct-password Login. Public limits: 30 requests/IP and 10/protected-token key per 60 seconds; no raw token limiter key.

* * *

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
class ValidateInvitationParamsDto {
  token: string;
}
```

### Request JSON

Not applicable — send no JSON request body; path/query/header values remain as documented.

### Response DTO

```typescript
interface ValidateInvitationResponseDto {
  valid: true;
  nextStep: 'SET_PASSWORD';
}

interface ValidateInvitationHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: ValidateInvitationResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Invitation validated",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "valid": true,
    "nextStep": "SET_PASSWORD"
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

HTTP 400 / 1040

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1040",
  "message": "Invitation link is invalid or no longer usable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1041

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1041",
  "message": "Invitation validation rate limit exceeded",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1042

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1042",
  "message": "Invitation validation temporarily unavailable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Validate Invitation

* * *

# 2\. Purpose

Validate the single-use activation-link token before allowing an invited user to proceed to initial password setup. This endpoint checks invitation and user eligibility without accepting the invitation, creating credentials, activating the account, or issuing authentication tokens.

```text
Invitation issued → User opens link → Validate Invitation → Accept Invitation / Set Password → Activation MFA → ACTIVE
```

* * *

# 3\. Interface Type

```text
HTTP API
```

* * *

# 4\. API Exposure

```text
PUBLIC
```

Pre-authentication endpoint; token possession is narrowly scoped and does not create a login session.

* * *

# 5\. Primary Consumer

```text
React Web Application
Future: iOS / Android
```

* * *

# 6\. Transport

```text
HTTP / REST
```

* * *

# 7\. HTTP Method

```text
GET
```

* * *

# 8\. Endpoint

```text
GET /api/v1/identity/invitations/{token}/validate
```

* * *

# 9\. Authentication Requirement

```text
None
```

An invitation token is required but is not a JWT or authenticated session.

* * *

# 10\. Authorization Requirement

```text
None
```

Authorization evaluates invitation issuance and pending role assignments, not public link validation.

* * *

# 11\. Required Permission

```text
None
```

* * *

# 12\. Applicable Scope

```text
None
```

* * *

# 13\. Step-Up MFA Requirement

```text
Not applicable
```

Activation MFA is performed after initial password setup, not during invitation validation.

* * *

# 14\. Request Headers

```text
x-correlation-id: <optional UUID>
```

Use trusted server-observed IP and User-Agent. The endpoint has no request body.

* * *

# 15\. Response Headers

```text
x-correlation-id
Cache-Control: no-store
```

Correlation header matches traceId. Sensitive responses must not be cached.

* * *

# 16\. Path Parameter

```text
token: string (required)
```

Opaque high-entropy invitation token from the approved activation link. Validate encoding and bounded length. Do not accept invitationId, email, role, tenant or scope as authority.

* * *

# 17\. Request DTO

```text
class ValidateInvitationParamsDto {
  token: string;
}

GET /api/v1/identity/invitations/<opaque-token>/validate
```

No JSON body or user identifier is required.

* * *

# 18\. Field Validation Summary

| Field | Required | Validation |
| --- | --- | --- |
| token (path) | Yes | Opaque supported encoding; nonempty; bounded length |
| email/userId | No | Not accepted |
| role/scope/tenant | No | Not accepted |
| request body | No | Not required |

* * *

# 19\. Invitation Token Design

The user\_invitations entity stores token\_hash (VARBINARY 32) and never the raw token. Use the exact shared invitation-token hashing contract employed during invitation issuance. The entity documentation assumes a SHA-256 verifier for a high-entropy random token; older invitation specifications reference HMAC-SHA-256 with a token pepper. These sources differ, so implementation must use the approved issuer/verifier pair consistently rather than guessing or mixing algorithms.

* * *

# 20\. Token Lookup

```text
Raw token → validate format → approved shared invitation verifier → user_invitations.token_hash
```

Lookup by token\_hash, not by untrusted user/email parameters. Token hash and raw token are excluded from logs and audit.

* * *

# 21\. Invitation Status Eligibility

| Status | Validation outcome |
| --- | --- |
| PENDING | Eligible if all checks pass |
| ACCEPTED | Invalid; consumed |
| EXPIRED | Invalid |
| REVOKED | Invalid |
| SUPERSEDED | Invalid |

Only PENDING may validate successfully. The API never transitions an invitation to ACCEPTED.

* * *

# 22\. Invitation Expiry

```text
current_utc_time < user_invitations.expires_at
```

The authoritative timestamp is the persisted expires\_at. Existing Confluence sources contain differing invitation lifetimes (onboarding flow says seven days; newer invitation records illustrate 48 hours). Do not hardcode a TTL in this API until the runtime configuration and product policy are reconciled. Always reject at/after expires\_at.

* * *

# 23\. Invitation User Eligibility

Resolve the linked users record. For initial onboarding, the user must remain eligible for invitation acceptance (typically INVITED). REGISTERED users resume activation/login through the existing onboarding flow rather than setting their password again. ACTIVE users must not be invited to repeat initial password setup.

* * *

# 24\. Account Status and Link Ordering

Validate the token first, then evaluate the trusted linked user status. If an invalid token cannot be resolved to a user, do not infer status from query strings, cookies or user-supplied identifiers. The onboarding flow describes distinct REGISTERED/ACTIVE user journeys only when identity is established by trusted state.

* * *

# 25\. Authorization Boundary

Identity validates the invitation. It must not infer effective roles, tenant, region, branch or platform scope from user\_invitations. Pending assignments are owned by Authorization and are activated only after successful activation MFA.

* * *

# 26\. Processing Flow

```text
Receive GET /invitations/{token}/validate
 ↓
Validate path parameter and request context
 ↓
Apply public abuse rate limiting
 ↓
Hash token with shared invitation verifier
 ↓
Lookup user_invitations by token_hash
 ↓
Check PENDING status and authoritative expires_at
 ↓
Resolve linked user and validate onboarding eligibility
 ↓
Return safe invitation-valid response

Failure → generic invalid/unusable invitation response
No password update, invitation consumption or account activation
```

* * *

# 27\. Unknown Token

Return the same generic invalid-invitation response as expired/revoked/superseded/accepted links. Do not reveal whether a user or email exists.

* * *

# 28\. Expired Invitation

At/after expires\_at reject even when stored status is PENDING. A background lifecycle job may subsequently mark EXPIRED; any synchronous status update must be conditional and must not overwrite terminal states.

* * *

# 29\. Revoked Invitation

REVOKED is terminal and never reactivated by validation.

* * *

# 30\. Superseded Invitation

SUPERSEDED is terminal. The old link must not work after resend/replacement creates a newer token.

* * *

# 31\. Accepted Invitation

ACCEPTED is terminal and cannot be used to set another initial password. A REGISTERED user can resume activation through the documented login/MFA path.

* * *

# 32\. Registered User

A REGISTERED user has already established the initial password. This endpoint must not reopen invitation acceptance. UI may guide the user to login/complete activation only when the user status is established from trusted server-side context.

* * *

# 33\. Active User

ACTIVE users must not set an initial password again. Existing onboarding guidance requires a valid, MFA-completed session for authenticated Active-user flows; this public endpoint does not create such a session.

* * *

# 34\. Rate Limiting

Apply the existing public Identity throttling policy using server-observed IP and other approved protected keys. Do not invent a new numerical threshold or include raw invitation tokens in limiter keys.

* * *

# 35\. Rate-Limit Keys

```text
identity:invitation-validate:ip:<normalized-ip>
```

Any additional token-derived key must use a protected nonreversible representation.

* * *

# 36\. Account Enumeration Protection

Use one externally safe failure contract for unknown, expired, revoked, superseded, accepted and user-ineligible invitations. Do not return user ID, inviter ID, role assignments, scopes or account status on failure.

* * *

# 37\. Transaction Boundary

This is a read-only validation endpoint. No SQL transaction is required merely to read current state, but reads must be consistent with authoritative lifecycle rules. The subsequent Accept Invitation API must independently revalidate and atomically consume the invitation.

* * *

# 38\. Concurrency

A successful validation does not reserve a token. Revocation, supersession, expiry or acceptance can occur immediately afterward. Never treat a previous 200 as authorization to accept without rechecking.

* * *

# 39\. Idempotency

Repeated validation of the same still-eligible PENDING invitation may return 200. It must not change sent\_at, last\_sent\_at, resend\_count, accepted\_at or user status.

* * *

# 40\. Success HTTP Status

```text
200 OK
```

* * *

# 41\. Success Message

```text
Invitation validated
@SuccessMessage('Invitation validated')
```

* * *

# 42\. Success Response DTO

```text
class ValidateInvitationResponseDto {
  valid: true;
  nextStep: 'SET_PASSWORD';
}
```

Keep the response minimal. The initial-password form can proceed without disclosing the target account's roles, permissions or tenant scopes.

* * *

# 43\. HTTP Success Response

```text
{
  "httpStatus": 200,
  "message": "Invitation validated",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "valid": true,
    "nextStep": "SET_PASSWORD"
  }
}
```

Global SuccessResponseInterceptor owns the envelope.

* * *

# 44\. Invalid Invitation Response

Return one generic invalid/unusable invitation-link error. The public message must not reveal whether the token was accepted, expired, revoked or superseded.

* * *

# 45\. Public Application Error Codes

**Developer Note — Identity appCode Allocation**

For public errors marked To be allocated, implementation must assign the next available incremental Identity-specific appCode from the centralized source-code catalogue and register it in error-codes.md. Reuse an existing code only where its public meaning is identical. Never repurpose or renumber published codes. Preserve the HTTP status and enumeration-safe mapping documented here.

| Scenario | HTTP | appCode | Public message |
| --- | --- | --- | --- |
| Path validation | 400 | 0001 | Validation failed |
| Unknown/expired/revoked/accepted/superseded/ineligible invitation | 400 | 1040 | Invitation link is invalid or no longer usable |
| Public rate limit | 429 | 1041 | Invitation validation rate limit exceeded |
| Infrastructure unavailable | 503 | 1042 | Invitation validation temporarily unavailable |
| Unexpected failure | 500 | 0000 | Platform-standard generic message |

* * *

# 46\. Internal vs Public Outcome Mapping

| Internal outcome | Public outcome |
| --- | --- |
| TOKEN\_NOT\_FOUND | Generic invalid invitation |
| INVITATION\_EXPIRED | Generic invalid invitation |
| INVITATION\_REVOKED | Generic invalid invitation |
| INVITATION\_SUPERSEDED | Generic invalid invitation |
| INVITATION\_ACCEPTED | Generic invalid invitation |
| USER\_INELIGIBLE | Generic invalid invitation |
| PENDING + valid + eligible | 200 invitation validated |

* * *

# 47\. Validation Error Example

```text
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": ["token has an invalid format"]
}
```

* * *

# 48\. Invalid Link Error Example

```text
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "1040",
  "message": "Invitation link is invalid or no longer usable",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

The placeholder is documentation-only and must be replaced by the allocated Identity code before implementation release.

* * *

# 49\. Frontend Localization Contract

Frontend branches on httpStatus + appCode, not the developer-facing message. Display a localized generic invalid-link page and a safe login/recovery navigation path without inferring identity.

* * *

# 50\. Entities Used

| Entity | Operation |
| --- | --- |
| user\_invitations | Read token\_hash, status, expires\_at, user\_id |
| users | Read onboarding eligibility |
| audit\_events (Cosmos DB) | Durable security audit via shared pipeline |

Do not query Authorization tables for roles/scopes or mutate credentials.

* * *

# 51\. Entity Responsibilities

```text
user_invitations → token verifier and lifecycle
users → authoritative account status
Authorization → pending role/scope assignments (not returned)
```

* * *

# 52\. Configuration Used

Reuse approved invitation-token hashing, invitation TTL at issuance, and public rate-limit configuration. The source documents conflict on numeric invitation TTL; persisted expires\_at is authoritative for this endpoint.

* * *

# 53\. Services / Utilities

```text
InvitationValidationService
InvitationTokenHasher / shared verifier
IdentityRateLimiter
IdentityAuditPublisher
getClientIp()
getUtcNow()
getRequestCorrelationId()
```

* * *

# 54\. Audit Events

```text
USER_INVITATION_VALIDATED
USER_INVITATION_VALIDATION_FAILED
USER_INVITATION_EXPIRED (where applicable)
```

Use the registered audit event catalogue and shared durable delivery path. Do not emit an invitation accepted event during validation.

* * *

# 55\. Audit Context

Include invitation\_id/user\_id only where actually resolved, correlation\_id, server-observed IP, UTC time, outcome and approved internal reason. Never include raw invitation token, token\_hash, full activation URL or unapproved personal data.

* * *

# 56\. Security Considerations

```text
HTTPS only
Never log or expose raw invitation token/token_hash
Do not place token in tracing attributes
No account enumeration
Use UTC expiry checks
Reject terminal invitation states
Rate limit public validation
No credentials, session or tokens issued
No role/permission/scope disclosure
Revalidate on Accept Invitation
```

* * *

# 57\. Browser URL Handling

The path token is sensitive and may be captured by access logs, analytics, referrers or browser history. Redact token-bearing URL paths at reverse proxy/APM/application logging layers. Use Referrer-Policy: no-referrer and remove token from visible URL as soon as safely possible.

* * *

# 58\. Swagger / OpenAPI

```text
200 Valid Invitation
400 Path Validation Error
400 Invalid / Unusable Invitation
429 Public Rate Limit
500 Unexpected Failure
503 Infrastructure Unavailable
```

Do not document distinct public errors for revoked, accepted, expired, superseded or unknown tokens.

* * *

# 59\. Example Request

```text
GET /api/v1/identity/invitations/<opaque-token>/validate
x-correlation-id: 2efa93bb-3ab4-42ac-b29e-cac799034e67
```

* * *

# 60\. Example Success Response

```text
{
  "httpStatus": 200,
  "message": "Invitation validated",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {"valid": true, "nextStep": "SET_PASSWORD"}
}
```

* * *

# 61\. Developer Guidelines

Use the exact issuer-compatible invitation token verifier; never mix SHA-256 and HMAC token contracts. Validate stored expires\_at on every request. Never mutate invitation or user state on link validation. Keep the public invalid-link outcome generic. Do not disclose roles/scopes or account status. Require Accept Invitation to revalidate and atomically consume the token. Allocate new public appCodes incrementally from the Identity catalogue.

* * *

# 62\. API Summary

```text
API: Validate Invitation
HTTP: GET /api/v1/identity/invitations/{token}/validate
Exposure: PUBLIC
Authentication: None
Permission: None
Valid Status: PENDING
Expiry: authoritative expires_at in UTC
Token Storage: token_hash only
Success: 200; valid=true; nextStep=SET_PASSWORD
Failure: generic invalid/unusable invitation
Changes Password: No
Consumes Invitation: No
Activates User: No
Creates Session/Tokens: No
Role/Scope Disclosure: No
Audit: Required
appCodes: centralized incremental Identity catalogue
```

* * *

# 63\. Final Principle

Validating an invitation confirms only that a single-use onboarding credential is presently eligible to begin initial password setup. It does not consume the invitation, activate the user, authenticate the user or grant Authorization permissions.

## Audit catalogue reconciliation

This validation API uses USER\_INVITATION\_VALIDATED and USER\_INVITATION\_VALIDATION\_FAILED. USER\_INVITATION\_EXPIRED is published only for an actual persisted lifecycle transition, not repeatedly whenever a read observes expiry. These names are now included in Identity Code Constants. USER\_REGISTERED belongs to initial password acceptance; MFA\_CHALLENGE\_RESENT belongs to resend APIs and neither is emitted by Validate Invitation.
