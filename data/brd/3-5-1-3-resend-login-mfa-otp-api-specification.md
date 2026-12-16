---
pageId: "90112016"
title: "3.5.1.3. Resend Login MFA OTP API Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-10-14T16:43:10.348Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/90112016/3.5.1.3.+Resend+Login+MFA+OTP+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.3. Resend Login MFA OTP API Specification

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

## Current contract reconciliation and implementation evidence

> **Info**
>
> Behavior is reported implemented by Claude on feat/identity-public-apis at 439055b. This publication reconciles design; repository diff, migrations, local test logs and GitHub CI have not been independently verified here. Activation D3 generation/group binding remains a dependency.

# Approved MFA purpose boundary

This endpoint accepts only LOGIN challenges and retains 1011–1016 meanings. ACTIVATION challenges use 3.5.1.15; purpose cannot be switched by caller input. Challenge replacement and failed-attempt/resend accounting remain serialized and carried forward. Browser authentication requests use the approved Origin/Referer CSRF policy and 403/0005 refusal.

* * *

|  |
| --- |

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

### Request DTO

```typescript
class ResendLoginMfaRequestDto {
  challengeId: string;

  clientDeviceId: string;
}
```

### Request JSON

```json
{
  "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

### Response DTO

```typescript
interface ResendLoginMfaOtpResponseDto {
  challengeId: string;
  channel: 'EMAIL';
  destinationMasked: string;
  expiresAt: string;
  resendAvailableAt: string;
}

interface ResendLoginMfaOtpHttpResponseDto {
  httpStatus: 200;
  message: string;
  traceId: string;
  data: ResendLoginMfaOtpResponseDto;
}
```

### Response JSON

```json
{
  "httpStatus": 200,
  "message": "Verification code resent successfully",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": {
    "challengeId": "8ec7a519-4798-470c-b388-3de7c968a7b1",
    "channel": "EMAIL",
    "destinationMasked": "d***r@bank.com",
    "expiresAt": "2026-09-26T19:10:00.000Z",
    "resendAvailableAt": "2026-09-26T19:00:30.000Z"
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

HTTP 413 / 0003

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

HTTP 403 / 0005

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "0005",
  "message": "Request rejected by CSRF policy",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1011

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1011",
  "message": "MFA resend cooldown has not elapsed.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 403 / 1012

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1012",
  "message": "Maximum MFA resend attempts exceeded.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 401 / 1013

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1013",
  "message": "MFA challenge is invalid or no longer usable.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 401 / 1014

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1014",
  "message": "Authentication flow has expired.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 429 / 1015

Response header example: Retry-After: 30. Compute the actual remaining wait from the limiter/cooldown; do not hardcode this illustrative value.

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1015",
  "message": "MFA resend rate limit exceeded.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

HTTP 503 / 1016

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1016",
  "message": "MFA resend service temporarily unavailable.",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": []
}
```

Validation strings are illustrative; return the actual safe validation messages. All other errors use data: \[\]. Do not include submitted passwords, OTPs, tokens, email values, internal reasons or database details. HTTP status and appCode determine client handling; message text is not a localization key.

# 1\. API Name

Resend Login MFA OTP

* * *

# 2\. Purpose

The Resend Login MFA OTP API issues a new OTP for an active Login MFA flow when the user has not received, has lost, or can no longer use the previously issued OTP.

The API is responsible for:

```text
Validating the current Login MFA challenge

Validating challenge purpose = LOGIN

Validating that the authentication flow is still active

Enforcing resend cooldown

Enforcing maximum resend count

Superseding the current challenge

Generating a new OTP

Creating a new LOGIN MFA challenge

Invalidating the previous OTP

Durably submitting the new OTP for delivery

Returning the new MFA challenge context
```

This API does not:

```text
Verify MFA

Create a session

Issue access token

Issue refresh token

Complete Login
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

This is a pre-authentication endpoint.

* * *

# 5\. Primary Consumer

Initial:

```text
React Web Application
```

Future:

```text
iOS Application

Android Application
```

* * *

# 6\. Transport

```text
HTTP / REST
```

* * *

# 7\. HTTP Method

```text
POST
```

* * *

# 8\. Endpoint

```text
POST /api/v1/identity/mfa/resend
```

* * *

# 9\. Authentication Requirement

```text
No existing authenticated access token required
```

The request operates against an existing:

```text
LOGIN MFA challenge
```

created during the current authentication flow.

* * *

# 10\. Authorization Requirement

```text
None
```

Authorization is not involved in Login MFA resend processing.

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
Not Applicable
```

This endpoint belongs to the pre-authentication Login MFA flow.

* * *

# 14\. Request Headers

Relevant headers:

```text
Content-Type: application/json

x-correlation-id: <optional>
```

The server may additionally derive:

```text
Server-observed IP

User-Agent

Request context
```

for rate limiting, security telemetry, and audit.

* * *

# 15\. Response Headers

At minimum:

```text
x-correlation-id
```

must match:

```text
traceId
```

in the HTTP response envelope.

Applicable rate-limit headers should also follow the platform standard.

* * *

# 16\. Request DTO

Recommended:

```typescript
class ResendLoginMfaRequestDto {
  challengeId: string;

  clientDeviceId: string;
}
```

Example:

```json
{
  "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

* * *

# 17\. `challengeId`

Purpose:

```text
Identifies the current LOGIN MFA challenge
for which another OTP is being requested
```

Validation:

```text
Required

Non-empty

Valid challenge identifier format
```

The backend must validate the challenge from server-side state.

The client cannot determine eligibility merely by possessing the ID.

* * *

# 18\. `clientDeviceId`

Purpose:

```text
Maintain continuity between the original
Login attempt, MFA challenge, and resend request
```

The value should correspond to the same client installation used during Login.

It remains:

```text
Security context

not authentication proof
```

* * *

# 19\. Field Validation Summary

| Field | Required | Validation |
| --- | --- | --- |
| `challengeId` | Yes | Valid non-empty challenge identifier |
| `clientDeviceId` | Yes | Valid non-empty opaque installation identifier |

Unknown fields are rejected through the global ValidationPipe.

* * *

# 20\. Resend Preconditions

Before generating another OTP, validate:

```text
Challenge Exists

Challenge Purpose = LOGIN

Challenge belongs to an active authentication flow

Associated login_attempt = IN_PROGRESS

Challenge status allows resend

Challenge has not been VERIFIED

Challenge has not been INVALIDATED

Challenge has not already been SUPERSEDED

Authentication flow itself has not expired

Current time >= resend_available_at

Resend count < max_resends

Associated account/security state still permits authentication

Client/device context is compatible with the flow
```

* * *

# 21\. Current MFA Resend Policy

Current configuration:

```text
IDENTITY_MFA_RESEND_COOLDOWN_SECONDS = 30

IDENTITY_MFA_MAX_RESENDS = 5

IDENTITY_MFA_INVALIDATE_PREVIOUS_ON_RESEND = true
```

Your current MFA model also defines OTP validity as 10 minutes and explicitly recommends that a resend invalidate the previous OTP.

* * *

# 22\. Resend Cooldown

Current rule:

```text
30 seconds
```

Example:

```text
Original OTP sent:
07:00:00

resend_available_at:
07:00:30
```

Request at:

```text
07:00:20
```

must be rejected.

Request at:

```text
07:00:31
```

may proceed if all other checks pass.

Frontend countdowns are UX only.

The backend must always enforce:

```text
resend_available_at
```

server-side.

* * *

# 23\. Resend Design

A successful resend creates:

```text
New OTP
+
New MFA Challenge
```

and supersedes the previous challenge.

Flow:

```text
Challenge A
OTP #1
status = PENDING
        ↓
Resend Requested
        ↓
Challenge A
status = SUPERSEDED
        ↓
Challenge B Created
        ↓
OTP #2 Generated
        ↓
Only Challenge B Is Valid
```

Do not keep both OTPs valid.

Your current MFA model explicitly recommends this newest-challenge-only approach.

* * *

# 24\. Why a New `challengeId` Is Returned

Because resend creates a new challenge:

```text
Old challengeId
    → no longer usable

New challengeId
    → becomes authoritative
```

Therefore the frontend must replace its stored challenge reference after every successful resend.

Correct:

```text
Login
    ↓
challengeId = C1
    ↓
Resend
    ↓
C1 SUPERSEDED
    ↓
challengeId = C2
    ↓
Verify MFA using C2
```

Incorrect:

```text
Resend succeeds
but frontend continues submitting C1
```

* * *

# 25\. Resend Count

resend\_count is cumulative for the active LOGIN flow. Every successor copies attempt\_count/max\_attempts and carries resend\_count+1/max\_resends; a resend never restores OTP verification attempts.

# 26\. Challenge-Family Note

Your data model notes that a future:

```text
challenge_group_id
```

could make challenge-family tracking cleaner, but the initial design can continue using cumulative `resend_count`.

Therefore this API specification does not require a new data-model field now.

If `challenge_group_id` is introduced later:

```text
All resend-generated challenges
for one Login attempt
    → same challenge_group_id
```

and the API contract need not change.

* * *

# 27\. Maximum Resends

Current maximum:

```text
5
```

Once:

```text
resend_count >= max_resends
```

no new OTP may be issued.

The flow should be treated as no longer resendable.

Depending on the remaining challenge validity, verification of the latest already-issued OTP may still be governed by the challenge state/policy.

However, the client must not be allowed to request OTP #6.

* * *

# 28\. OTP Generation

A new OTP must be generated using:

```text
OtpGenerator
```

with an approved cryptographically secure random source.

Current OTP format:

```text
6 digits
```

Never:

```text
reuse previous OTP

derive new OTP from old OTP

generate using Math.random()
```

* * *

# 29\. OTP Storage

The plaintext OTP must never be persisted.

Store only the approved:

```text
OTP HMAC / verifier
```

using the Identity MFA cryptographic secret.

Never write plaintext OTP into:

```text
SQL

Logs

Audit

Tracing

Application Insights

Exception messages
```

Your MFA data-model security guidelines explicitly prohibit plaintext OTP storage/logging.

* * *

# 30\. New Challenge Timestamps

The new challenge gets its own:

```text
created_at

expires_at

resend_available_at
```

Example:

```text
Resend processed:
07:01:00

New expires_at:
07:11:00

New resend_available_at:
07:01:30
```

The new OTP therefore receives the configured full:

```text
10-minute validity
```

from issuance.

* * *

# 31\. Destination

The new OTP should use the destination associated with the validated Login MFA flow.

Current initial channel:

```text
EMAIL
```

Do not allow the unauthenticated client to submit:

```text
destination

email address

phone number
```

to this endpoint.

That would allow redirecting authentication factors to attacker-controlled destinations.

The destination must come from trusted server-side Identity state.

* * *

# 32\. Processing Flow

- Resolve eligible current LOGIN challenge, IN\_PROGRESS login attempt, device/account state, cooldown and cumulative limits.

- Begin shared user security transaction; re-read eligibility and current challenge.

- Mark old challenge SUPERSEDED; create exactly one successor carrying cumulative counters.

- Atomically set login\_attempts.mfa\_challenge\_id to the successor.

- Withdraw previous undispatched OTP notification; store new encrypted OTP Notifications work and durable audit obligation in the same SQL UOW.

- Commit; dispatch after commit. Dispatch job recovers missed handoff; return new safe context.

# 33\. Login Attempt Association

After successful resend:

```text
login_attempts.mfa_challenge_id
```

should reference the new active challenge.

Conceptually:

```text
Before Resend:
login_attempt → Challenge C1

After Resend:
C1 → SUPERSEDED

login_attempt → Challenge C2
```

The overall Login attempt remains:

```text
IN_PROGRESS
```

* * *

# 34\. Previous Challenge State

The old challenge should transition to:

```text
SUPERSEDED
```

according to the MFA status model.

Once superseded:

```text
Old OTP must never verify successfully
```

even if:

```text
its original expires_at has not yet passed.
```

* * *

# 35\. Account / Security Revalidation

Before issuing another OTP, revalidate applicable current security state.

Examples:

```text
User still ACTIVE

Account not suspended/deactivated

Login attempt still valid

Device/security policy still permits flow
```

If the account became ineligible after the original Login request:

```text
Do not issue another OTP
```

* * *

# 36\. Rate Limiting

MFA resend must be protected by server-side rate limiting.

Your data model explicitly recommends rate limiting MFA send, resend, and verify operations across dimensions such as user, IP, device, challenge, and time window.

The controls include:

```text
30-second challenge cooldown

Maximum resend count

Platform global throttling

Any configured MFA endpoint-specific limiter
```

These controls complement one another.

* * *

# 37\. Cooldown vs Rate Limit

Do not confuse:

```text
Resend Cooldown
```

with:

```text
HTTP Rate Limiting
```

Cooldown answers:

```text
Is this specific MFA flow allowed another OTP yet?
```

Rate limiting answers:

```text
Is this caller/request pattern abusive overall?
```

They should have distinct internal handling, even if both protect the resend endpoint.

* * *

# 38\. Success HTTP Status

```text
200 OK
```

A successful resend means:

```text
New MFA challenge created

Previous challenge superseded

New OTP durably submitted for delivery
```

The endpoint itself has completed successfully.

* * *

# 39\. Success Message

Recommended:

```text
Verification code resent successfully
```

Decorator:

```typescript
@SuccessMessage('Verification code resent successfully')
```

* * *

# 40\. Success Response DTO

Recommended:

```typescript
class ResendLoginMfaResponseDto {
  challengeId: string;

  channel: 'EMAIL';

  destinationMasked: string;

  expiresAt: string;

  resendAvailableAt: string;
}
```

Do not return:

```text
OTP

resend_count

max_resends

internal challenge status
```

* * *

# 41\. Successful Controller Return

```json
{
  "challengeId": "8ec7a519-4798-470c-b388-3de7c968a7b1",
  "channel": "EMAIL",
  "destinationMasked": "d***r@bank.com",
  "expiresAt": "2026-09-26T19:10:00.000Z",
  "resendAvailableAt": "2026-09-26T19:00:30.000Z"
}
```

* * *

# 42\. Successful HTTP Response

```json
{
  "httpStatus": 200,
  "message": "Verification code resent successfully",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": {
    "challengeId": "8ec7a519-4798-470c-b388-3de7c968a7b1",
    "channel": "EMAIL",
    "destinationMasked": "d***r@bank.com",
    "expiresAt": "2026-09-26T19:10:00.000Z",
    "resendAvailableAt": "2026-09-26T19:00:30.000Z"
  }
}
```

* * *

# 43\. Public Error Disclosure Principle

This remains a:

```text
Pre-Authentication
```

endpoint.

The API should expose only distinctions the frontend needs for recovery.

The frontend needs to distinguish:

```text
Resend requested too early

Maximum resend limit reached

Challenge no longer usable

Authentication flow expired

Service temporarily unavailable
```

It does not need to know:

```text
Internal challenge status

Database row existence

Exact resend counter

Security policy implementation detail

Which limiter triggered
```

* * *

# 44\. Recommended Public Application Error Codes

Continue the Identity sequence:

| App Code | HTTP | Meaning |
| --- | --- | --- |
| `1011` | `429` | Resend requested before cooldown elapsed |
| `1012` | `403` | Maximum MFA resends exceeded |
| `1013` | `401` | MFA challenge is invalid or no longer usable |
| `1014` | `401` | Authentication flow expired |
| `1015` | `429` | MFA resend request rate limited |
| `1016` | `503` | MFA resend temporarily unavailable |

* * *

# 45\. Internal vs Public Resend Failure Mapping

| Scenario | HTTP / appCode | Internal handling |
| --- | --- | --- |
| Cooldown | 429 / 1011 | Actual remaining wait |
| Maximum resends | 403 / 1012 | Cumulative cap |
| Unknown/superseded/invalid/VERIFIED/non-LOGIN challenge | 401 / 1013 | No challenge-specific disclosures |
| Current challenge expires\_at reached | 401 / 1014 | Conditional EXPIRED transition; matching IN\_PROGRESS attempt FAILED / MFA\_EXPIRED |
| Endpoint throttle | 429 / 1015 | Distributed quota |
| Persistence/durable handoff unavailable | 503 / 1016 | Rollback or safely reconcile ambiguous acceptance |

# 46\. Why Cooldown and Rate Limit Have Different Codes

These require different frontend behavior.

For:

```text
1011
```

the user is still in a valid authentication flow and simply needs to:

```text
Wait briefly
```

For:

```text
1015
```

broader abuse protection has triggered and the frontend should:

```text
Stop rapid retries
```

Therefore separate codes are useful.

* * *

# 47\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | Public Message | `data` |
| --- | --- | --- | --- | --- |
| Resend cooldown active | `429` | `1011` | `MFA resend cooldown has not elapsed.` | `[]` |
| Maximum resends exceeded | `403` | `1012` | `Maximum MFA resend attempts exceeded.` | `[]` |
| Challenge invalid/no longer usable | `401` | `1013` | `MFA challenge is invalid or no longer usable.` | `[]` |
| Authentication flow expired | `401` | `1014` | `Authentication flow has expired.` | `[]` |
| Resend endpoint rate limited | `429` | `1015` | `MFA resend rate limit exceeded.` | `[]` |
| Resend temporarily unavailable | `503` | `1016` | `MFA resend service temporarily unavailable.` | `[]` |
| DTO validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Payload too large | `413` | `0003` | Platform-standard message | `[]` |
| Unexpected system failure | `500` | `0000` | Platform-standard generic message | `[]` |

* * *

# 48\. Cooldown Response

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1011",
  "message": "MFA resend cooldown has not elapsed.",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": []
}
```

* * *

# 49\. Should `retryAfterSeconds` Be Returned?

No retryAfterSeconds JSON property. Every 429 carries Retry-After in whole seconds, rounded up, minimum 1: 1011 from resend\_available\_at and 1015 from limiter. resendAvailableAt is UI countdown guidance; server state remains authoritative.

# 50\. Maximum Resends Response

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "1012",
  "message": "Maximum MFA resend attempts exceeded.",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": []
}
```

* * *

# 51\. Invalid Challenge Response

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1013",
  "message": "MFA challenge is invalid or no longer usable.",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": []
}
```

Use this same public response for:

```text
Not Found

Superseded

Invalidated

Already Verified

Otherwise Terminal / Unusable
```

where the appropriate user action is:

```text
Restart Login
```

* * *

# 52\. Authentication Flow Expired Response

```json
{
  "httpStatus": 401,
  "httpError": "Unauthorized",
  "appCode": "1014",
  "message": "Authentication flow has expired.",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": []
}
```

* * *

# 53\. Rate-Limit Response

```json
{
  "httpStatus": 429,
  "httpError": "Too Many Requests",
  "appCode": "1015",
  "message": "MFA resend rate limit exceeded.",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": []
}
```

Do not reveal whether limiting occurred by:

```text
User

IP

Device

Challenge

Global Throttler
```

* * *

# 54\. Temporary Resend Failure

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "1016",
  "message": "MFA resend service temporarily unavailable.",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": []
}
```

This may cover expected transient failures in:

```text
Challenge Persistence

OTP Key Retrieval

Durable Notification Submission
```

Provider-specific errors remain internal.

* * *

# 55\. Notification Delivery

Identity should request delivery through:

```text
NotificationService
```

It must not call:

```text
Azure ACS
```

directly.

Identity owns:

```text
OTP generation

Challenge lifecycle

Resend policy
```

Notifications owns:

```text
Template

Delivery Processing

Provider Integration
```

* * *

# 56\. Durable Delivery Semantics

Successful resend means:

```text
New Challenge Created

Old Challenge Superseded

New OTP Delivery Durably Accepted
```

It does not require:

```text
Final provider delivery confirmation
```

before returning `200`.

* * *

# 57\. Transaction Boundary

Shared SQL transaction: revalidate under per-user gate; supersede old challenge, create successor, carry counters, relink attempt, withdraw old pending email, create encrypted immediate Notifications work and audit obligations. Provider delivery never joins SQL. No independent notification commit; after-commit dispatch plus job recovery. Ambiguous provider handoff cannot be recalled, but invalidated OTP never verifies.

# 58\. Concurrency Requirement

Two simultaneous resend requests must not both succeed independently.

Example:

```text
Challenge C1

Request A
+
Request B
arrive simultaneously
```

Required result:

```text
One request
    → supersedes C1
    → creates C2

Other request
    → observes C1 no longer active
    → fails safely
```

Do not create:

```text
C2
+
C3
```

from the same old challenge through a race condition.

* * *

# 59\. Conditional State Transition

Use an atomic/conditional transition such as:

```text
UPDATE challenge
SET status = SUPERSEDED
WHERE challenge_id = ?
AND status = PENDING
...
```

or equivalent locking/concurrency control.

Application-only:

```text
read
then write
```

without concurrency protection is insufficient.

* * *

# 60\. Resend Count Concurrency

The cumulative:

```text
resend_count
```

must also be protected from concurrent increments.

Maximum resend enforcement must remain deterministic.

* * *

# 61\. Entities Used

Primary:

```text
mfa_challenges

login_attempts

users
```

Contextual:

```text
user_devices
```

where device/security state is evaluated.

No new:

```text
user_sessions

refresh_tokens
```

are created.

* * *

# 62\. Configuration Used

```text
IDENTITY_MFA_ENABLED

IDENTITY_MFA_DEFAULT_CHANNEL

IDENTITY_MFA_OTP_LENGTH

IDENTITY_MFA_OTP_EXPIRY_SECONDS

IDENTITY_MFA_RESEND_COOLDOWN_SECONDS

IDENTITY_MFA_MAX_RESENDS

IDENTITY_MFA_INVALIDATE_PREVIOUS_ON_RESEND
```

plus applicable platform/global rate-limit configuration.

* * *

# 63\. Utilities / Services Used

```text
MfaChallengeService

OtpGenerator

AuthenticationService

AuthenticationContextBuilder

IdentityAuditPublisher

NotificationService

DeviceResolver

getClientIp()

parseUserAgent()

getUtcNow()
```

* * *

# 64\. Audit Events

The MFA data model recommends auditing meaningful resend/security outcomes including:

```text
MFA_OTP_RESENT

MFA_CHALLENGE_SUPERSEDED

MFA_MAX_RESENDS_EXCEEDED

MFA_CHALLENGE_INVALIDATED
```

and related events where applicable.

The Identity code-constant catalogue currently includes broader MFA events such as:

```text
MFA_CHALLENGE_CREATED

MFA_FAILED
```

If the more granular resend events are not yet present in `IDENTITY_AUDIT_EVENT_TYPE`, add them there before implementation rather than emitting undocumented strings.

* * *

# 65\. Successful Resend Audit Context

May include:

```text
user_id

login_attempt_id

old_challenge_id

new_challenge_id

purpose = LOGIN

channel = EMAIL

resend_number

IP/device context

correlation_id

timestamp
```

Never include:

```text
OTP

OTP HMAC

Full destination unless Audit PII policy explicitly allows protected form
```

* * *

# 66\. Max-Resend Audit

When the maximum resend limit is reached:

```text
MFA_MAX_RESENDS_EXCEEDED
```

should be recorded internally.

The frontend only receives:

```text
403 / 1012
```

* * *

# 67\. Security Considerations

The endpoint must:

```text
Never accept a client-provided destination

Never store plaintext OTP

Never log OTP

Never allow two active OTPs for the same flow

Never reset resend count because a new challenge row was created

Never trust frontend countdown timers

Never bypass resend cooldown

Never bypass max resend limit

Never allow superseded challenges to verify

Never create session/tokens

Rate-limit resend attempts

Audit meaningful resend/security outcomes
```

* * *

# 68\. Idempotency

The endpoint is:

```text
Not Idempotent
```

Each successful call creates:

```text
New Challenge

New OTP
```

Therefore automatic client retries after an ambiguous network failure require care.

The server-side concurrency protections prevent the same old challenge from producing uncontrolled parallel successor challenges.

* * *

# 69\. Retry After Ambiguous Network Failure

Example:

```text
Server successfully creates C2
and commits

Response is lost

Client retries using old C1
```

Expected:

```text
C1 already SUPERSEDED
        ↓
Return 1013
```

The client should restart or recover using application state according to UX design.

If this becomes operationally problematic, a future idempotency key could be considered.

It is not required in the current contract.

* * *

# 70\. Swagger / OpenAPI

Document reachable responses:

```text
200 OTP Resent

400 Validation Error

401 Invalid / Expired Authentication Flow

403 Maximum Resends Exceeded

413 Payload Too Large

429 Cooldown / Rate Limit

500 Generic System Error

503 Resend Temporarily Unavailable
```

Swagger should document the wrapped success envelope.

* * *

# 71\. Example Request

```http
POST /api/v1/identity/mfa/resend
Content-Type: application/json
x-correlation-id: 99b18f57-53d0-40a4-b088-154454134a71
```

```json
{
  "challengeId": "76c056d5-b2e7-44c2-bc96-b73311623331",
  "clientDeviceId": "1dce585a-761e-46bc-8d90-f155d827c903"
}
```

* * *

# 72\. Developer Guidelines

## Create a New Challenge

Do not overwrite:

```text
otp_hash

expires_at
```

on the existing challenge and keep the same challenge ID.

Preferred:

```text
Old Challenge → SUPERSEDED

New Challenge → PENDING
```

* * *

## Invalidate Previous OTP Immediately

Once resend succeeds:

```text
Old OTP
    → unusable
```

even if its original expiry time has not elapsed.

* * *

## Carry Resend Count Forward

Do not:

```text
New Challenge
resend_count = 0
```

after every resend.

The limit applies to the authentication flow, not merely one SQL row.

* * *

## Do Not Expose Resend Counters

The frontend does not need:

```text
resend_count

max_resends
```

as security-state details.

* * *

## Do Not Accept Destination

The client submits:

```text
challengeId
```

not:

```text
email
```

The backend derives the destination from trusted Identity state.

* * *

## Preserve Correlation

Preserve authentication correlation across:

```text
Login Attempt

Original Challenge

Resend Challenge(s)

Notification

MFA Verification

Audit
```

* * *

# 73\. API Summary

```text
API:
Resend Login MFA OTP

HTTP:
POST /api/v1/identity/mfa/resend

Exposure:
PUBLIC

Existing Access Token:
Not Required

Authorization:
None

Challenge Purpose:
LOGIN

Success:
200 OK

Success Message:
Verification code resent successfully

Creates New Challenge:
Yes

Returns New challengeId:
Yes

Old Challenge:
SUPERSEDED

Old OTP:
Immediately Invalid

OTP Length:
6 Digits

New OTP Validity:
10 Minutes

Resend Cooldown:
30 Seconds

Max Resends:
5

Login Attempt:
Remains IN_PROGRESS

Session Created:
No

Access Token:
No

Refresh Token:
No

Cooldown:
429 / 1011

Max Resends:
403 / 1012

Invalid Challenge:
401 / 1013

Authentication Flow Expired:
401 / 1014

Rate Limit:
429 / 1015

Temporary Resend Failure:
503 / 1016

Validation:
400 / 0001

Unexpected Failure:
500 / 0000
```

* * *

# 74\. Final Principle

The resend lifecycle is:

```text
Active LOGIN MFA Challenge
        ↓
Resend Eligibility
        ↓
Cooldown Passed?
        ↓
Resend Limit Available?
        ↓
Generate New OTP
        ↓
Supersede Old Challenge
        ↓
Create New Challenge
        ↓
Durably Send New OTP
        ↓
Return New challengeId
```

At all times:

```text
Only the newest valid challenge / OTP
may continue the Login MFA flow.
```

Resending must never create multiple simultaneously valid authentication factors or reset server-side abuse limits.
