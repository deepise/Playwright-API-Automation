---
pageId: "146210817"
title: "3.5.1.28. Request Step-Up MFA API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-13T11:50:14.682Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/146210817/3.5.1.28.+Request+Step-Up+MFA+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.28. Request Step-Up MFA API Specification

**Current approved contract (PO-approved 2026-11-12).** Implementation status: BUILT (merged into batch-2 as PR #163 on 2026-11-13; not yet on dev and not deployed). See the 3.5.0 API Implementation Status Index. Companion: 3.5.1.29 Verify Step-Up MFA. Repository decision record: docs/decisions/2026-11-12-step-up-mfa.md.

# 1\. API Name

Request Step-Up MFA

# 2\. Purpose

When an authenticated user holds the authority for an operation but the session's MFA is older than the freshness window, Authorization refuses the operation with `403 / 2009`. This API lets that user obtain a fresh one-time code without logging in again. It creates a step-up MFA challenge bound to the caller's current session and durably submits the OTP for delivery. It also acts as the resend: calling it again supersedes the pending challenge and sends a new OTP.

This API does not verify MFA, does not change the session's MFA time, does not create a session or issue tokens. Verification is 3.5.1.29.

# 3\. Interface Type, Exposure, Consumer, Transport

- Interface type: HTTP API. Exposure: `PUBLIC`. Primary consumer: Frontend (React web). Transport: HTTP/REST.

# 4\. HTTP Method and Endpoint

```
POST /api/v1/identity/step-up/mfa/challenge
```

# 5\. Authentication, Authorization, Step-Up

- Authentication: a valid authenticated session (access token). Invalid or expired session: `401 / 1020` (global guard). A restricted session that must change its password: `403 / 1043`.

- Authorization: none. No permission and no scope. MFA does not grant authority.

- Step-up MFA requirement: not applicable. This API never returns `2009`.

- Bearer-only: no unconditional Origin requirement, so it never returns `403 / 0005` (as 3.5.1.6 and 3.5.1.7).

# 6\. Request

Headers: `Authorization: Bearer <access token>`, `Content-Type: application/json`, optional `x-correlation-id`.

Body: none. The destination, session, device and purpose are server-derived. Any submitted field is rejected by the global ValidationPipe (`400 / 0001`). The client can never supply a destination.

# 7\. Preconditions and Processing Flow

1. Validate the session and principal as every authenticated API does.

2. Rate-limit (existing MFA resend limiter settings, bucket keyed to this operation).

3. Begin one SQL transaction and enter the user's security gate. Re-read the user (must still be eligible) and the session (must still be active).

4. Load the session's latest `SENSITIVE_OPERATION` challenge, if any.

    - Latest is `PENDING` and not expired: this is a resend. Enforce `resend_available_at` (else `429 / 1078`) and the cumulative resend limit (else `403 / 1079`). Supersede it with a conditional update and create exactly one successor carrying `attempt_count`, `max_attempts` and `resend_count + 1`, in the same `challenge_group_id`.

    - No latest, or latest is `VERIFIED`, or any latest challenge that ended without being verified (`EXPIRED`, `FAILED`, `SUPERSEDED`, `INVALIDATED`, or `PENDING` but expired): start a new attempt with fresh counters and a new group. A latest challenge that ended without being verified still holds its cooldown: if its `resend_available_at` has not passed, refuse with `429 / 1078`.

5. Create the challenge: purpose `SENSITIVE_OPERATION`, channel `EMAIL`, destination from trusted Identity state, `session_id` and `device_id` of the caller's session, OTP generated with the approved secure generator and stored only as the OTP HMAC, `expires_at = now + IDENTITY_MFA_OTP_EXPIRY_SECONDS`, `resend_available_at = now + IDENTITY_MFA_RESEND_COOLDOWN_SECONDS`.

6. Withdraw the previous undispatched OTP notification, store the new encrypted `STEP_UP_OTP` notification work (the OTP is a secret variable) and the audit obligations in the same SQL unit of work. Commit. Dispatch after commit; the dispatch job recovers a missed handoff. Provider delivery never joins SQL.

7. Return the new challenge context.

A request while the session's MFA is still fresh is allowed and is not an error, so a user may refresh proactively. Only the newest challenge can verify; a superseded OTP never verifies.

# 8\. Success Response

`200 OK`. Message: `Verification code sent successfully` (`@SuccessMessage`).

```
{
  "httpStatus": 200,
  "message": "Verification code sent successfully",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": {
    "challengeId": "8ec7a519-4798-470c-b388-3de7c968a7b1",
    "channel": "EMAIL",
    "destinationMasked": "d***r@bank.com",
    "expiresAt": "2026-11-12T19:10:00.000Z",
    "resendAvailableAt": "2026-11-12T19:00:30.000Z"
  }
}
```

The frontend must replace its stored `challengeId` after every successful call. Not returned: the OTP, the resend counters, the challenge status, the full destination.

# 9\. Error Responses

| Scenario | HTTP | appCode | Message |
| --- | --- | --- | --- |
| Resend cooldown has not elapsed | 429 | 1078 | Step-up MFA resend cooldown has not elapsed. |
| Maximum resends exceeded | 403 | 1079 | Maximum step-up MFA resend attempts exceeded. |
| Request rate limited | 429 | 1080 | Step-up MFA request rate limit exceeded. |
| Persistence or durable handoff unavailable | 503 | 1081 | Step-up MFA request temporarily unavailable. |
| Session invalid or expired | 401 | 1020 | Global guard |
| Password change required (restricted session) | 403 | 1043 | Global guard |
| Validation failure (unknown field) | 400 | 0001 | Validation failed |
| Unexpected failure | 500 | 0000 | Unexpected system failure |

Every 429 carries `Retry-After` in whole seconds, rounded up, minimum 1: `1078` from `resend_available_at`, `1080` from the limiter. No `retryAfterSeconds` JSON property. Do not reveal which limiter fired. Error bodies never carry the OTP, tokens, the email address or internal reasons.

# 10\. Transaction, Concurrency, Idempotency

- Transaction: one SQL unit of work (see Processing Flow). Notification handoff and audit obligations are stored in it; provider delivery is after commit.

- Concurrency: two simultaneous requests must not both succeed from the same challenge. Use the conditional `UPDATE ... SET status = 'SUPERSEDED' WHERE challenge_id = ? AND status = 'PENDING'` under the user's security gate; the loser observes the new challenge and is refused by the cooldown (`1078`). The unique index allows one `PENDING` step-up challenge per user.

- Idempotency: not idempotent. Each success creates a new challenge and OTP. A retry after a lost response meets the cooldown.

# 11\. Entities and Configuration

- Entities: `mfa_challenges` (purpose `SENSITIVE_OPERATION`, existing columns only), `user_sessions` (read), `users`, `user_devices`. No new table or column.

- Configuration (all existing): `IDENTITY_MFA_ENABLED`, `IDENTITY_MFA_DEFAULT_CHANNEL`, `IDENTITY_MFA_OTP_LENGTH`, `IDENTITY_MFA_OTP_EXPIRY_SECONDS`, `IDENTITY_MFA_RESEND_COOLDOWN_SECONDS`, `IDENTITY_MFA_MAX_ATTEMPTS`, `IDENTITY_MFA_MAX_RESENDS`, `IDENTITY_MFA_INVALIDATE_PREVIOUS_ON_RESEND`, the existing MFA resend rate-limit settings. Secret (existing): `IDENTITY_MFA_OTP_HMAC_KEY`. No new constant, secret or variable.

- Notification: new type `STEP_UP_OTP` (email), requested through Notifications; Identity never calls the provider. See 3.7.5, 3.7.6, 3.7.7 and 3.5.1.0.

# 12\. Audit Events

Existing MFA event types, with `purpose = SENSITIVE_OPERATION` in the metadata, written to the outbox in the same transaction: `MFA_CHALLENGE_CREATED` for every new challenge, `MFA_CHALLENGE_SUPERSEDED` when a new attempt supersedes another pending step-up challenge of the user, `MFA_CHALLENGE_RESENT` on a resend (previous and new challenge ids, group, resend number), and `MFA_MAX_RESENDS_EXCEEDED` (failed) when the resend limit refuses the request (`403 / 1079`). `MFA_OTP_SENT` is not published by Identity. Never the OTP, the OTP HMAC or the full destination.

# 13\. Security Considerations

- Never accept a client destination; never store or log a plaintext OTP; never allow two valid OTPs for the session; never reset the resend count because a new row was created; never trust frontend countdowns.

- The challenge is bound to the session. A code requested in one session cannot be used in another.

# 14\. Client Flow

1. An operation returns `403 / 2009`.

2. `POST /identity/step-up/mfa/challenge`; keep the returned `challengeId`.

3. User enters the code; `POST /identity/step-up/mfa/verify` (3.5.1.29).

4. Retry the original operation with the same access token.

# 15\. Example Request

```
POST /api/v1/identity/step-up/mfa/challenge
Authorization: Bearer <access token>
x-correlation-id: 99b18f57-53d0-40a4-b088-154454134a71
```
