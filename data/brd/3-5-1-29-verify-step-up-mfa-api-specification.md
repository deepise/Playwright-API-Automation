---
pageId: "146243585"
title: "3.5.1.29. Verify Step-Up MFA API Specification"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-13T11:50:16.233Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/146243585/3.5.1.29.+Verify+Step-Up+MFA+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.29. Verify Step-Up MFA API Specification

**Current approved contract (PO-approved 2026-11-12).** Implementation status: BUILT (merged into batch-2 as PR #163 on 2026-11-13; not yet on dev and not deployed). See the 3.5.0 API Implementation Status Index. Companion: 3.5.1.28 Request Step-Up MFA. Repository decision record: docs/decisions/2026-11-12-step-up-mfa.md.

# 1\. API Name

Verify Step-Up MFA

# 2\. Purpose

Verifies the one-time code of a step-up challenge issued by 3.5.1.28 and records, on the caller's current session, that MFA was verified now. From then on, until `IDENTITY_STEP_UP_MFA_MAX_AGE_MINUTES` (default 15) have passed, `IdentityAssuranceService` answers `SATISFIED` for that session and operations whose permission requires step-up MFA no longer return `403 / 2009`.

This API does not create a session, issue or rotate tokens, change the session's login challenge, or grant any authority.

# 3\. Interface Type, Exposure, Consumer, Transport

- Interface type: HTTP API. Exposure: `PUBLIC`. Primary consumer: Frontend (React web). Transport: HTTP/REST.

# 4\. HTTP Method and Endpoint

```
POST /api/v1/identity/step-up/mfa/verify
```

# 5\. Authentication, Authorization, Step-Up

- Authentication: a valid authenticated session. Invalid or expired session: `401 / 1020`. Restricted session that must change its password: `403 / 1043`.

- Authorization: none. Step-up MFA requirement: not applicable; this API never returns `2009`. Bearer-only: no unconditional Origin requirement, so it never returns `403 / 0005` (as 3.5.1.6 and 3.5.1.7).

# 6\. Request

Headers: `Authorization: Bearer`, `Content-Type: application/json`, optional `x-correlation-id`.

```
{
  "challengeId": "8ec7a519-4798-470c-b388-3de7c968a7b1",
  "code": "482913"
}
```

| Field | Required | Validation |
| --- | --- | --- |
| `challengeId` | Yes | Valid UUID |
| `code` | Yes | String of exactly 6 digits (leading zeroes kept), as Verify Login MFA |

Unknown fields are rejected by the global ValidationPipe.

# 7\. Processing Flow (one SQL transaction)

1. Rate-limit (existing MFA verification limiter settings, bucket keyed to this operation).

2. Find the challenge. It must be this user's `SENSITIVE_OPERATION` challenge, bound to this session, and `PENDING`. Unknown, another user's or session's, another purpose, `VERIFIED`, `SUPERSEDED` or `INVALIDATED`: `401 / 1085`, nothing changes, no attempt is used.

3. A challenge that ended answers by how it ended: expired `401 / 1083` (conditional `EXPIRED` transition), attempts used up `403 / 1084`.

4. Enter the user's security gate and re-check that the user and the session are still eligible; if not, invalidate the challenge and answer `1085`.

5. Verify the code with the shared MFA challenge service: the attempt is reserved first, compare-and-set, so parallel wrong codes each count. Wrong code: `401 / 1082` while retries remain; the last allowed wrong code fails the challenge: `403 / 1084`. These outcomes commit.

6. Correct code: mark the challenge `VERIFIED` and, under the session row lock, set `user_sessions.mfa_verified_at` to the verification time. If the session is no longer `ACTIVE` at that moment everything rolls back and the answer is `401 / 1020`. Nothing else on the session changes (its login `mfa_challenge_id` is untouched). No new access token is issued: the next request reads the new time through Validate Authenticated Session (3.5.1.I1).

The 15-minute window is fixed from verification, not extended by activity. A dependency failure rolls everything back, the challenge stays pending, and the caller may resubmit the same code (`503 / 1087`).

# 8\. Success Response

`200 OK`. Message: `Verification successful`.

```
{
  "httpStatus": 200,
  "message": "Verification successful",
  "traceId": "99b18f57-53d0-40a4-b088-154454134a71",
  "data": {
    "mfaVerifiedAt": "2026-11-12T19:02:11.000Z",
    "validForSeconds": 900
  }
}
```

# 9\. Error Responses

| Scenario | HTTP | appCode | Message |
| --- | --- | --- | --- |
| Incorrect code, retries remain | 401 | 1082 | Incorrect step-up MFA code. |
| Challenge expired | 401 | 1083 | Step-up MFA challenge has expired. |
| Attempts exhausted | 403 | 1084 | Step-up MFA attempts exhausted. |
| Challenge invalid or no longer usable | 401 | 1085 | Step-up MFA challenge is invalid or no longer usable. |
| Verification rate limited | 429 | 1086 | Step-up MFA verification rate limit exceeded. |
| Persistence unavailable | 503 | 1087 | Step-up MFA verification temporarily unavailable. |
| Session invalid or expired | 401 | 1020 | Global guard |
| Password change required | 403 | 1043 | Global guard |
| Validation failure | 400 | 0001 | Validation failed |
| Unexpected failure | 500 | 0000 | Unexpected system failure |

Client handling: `1082` lets the user retry the same challenge; `1083`, `1084` and `1085` mean request a new challenge with 3.5.1.28 (after its cooldown), not log in again. `429` carries `Retry-After` (whole seconds, minimum 1). Error bodies never carry the code, the OTP HMAC, tokens or internal reasons.

# 10\. Concurrency, Idempotency

- The challenge row lock makes completion exactly-once: a concurrent request with the same correct code waits, then finds the challenge used (`1085`).

- Not idempotent in effect, but a repeat after success is refused with `1085` and changes nothing.

# 11\. Entities and Configuration

- Entities: `mfa_challenges`, `user_sessions` (`mfa_verified_at`), `users`. No new table or column.

- Configuration (all existing): `IDENTITY_MFA_OTP_LENGTH`, `IDENTITY_MFA_MAX_ATTEMPTS`, `IDENTITY_STEP_UP_MFA_MAX_AGE_MINUTES`, the existing MFA verification rate-limit settings. Secret (existing): `IDENTITY_MFA_OTP_HMAC_KEY`. No new constant, secret or variable.

# 12\. Audit Events

Existing MFA event types, with `purpose = SENSITIVE_OPERATION` in the metadata, written to the outbox in the same transaction: `MFA_VERIFIED` on success; `MFA_FAILED` (failed, reason `MAX_ATTEMPTS_EXCEEDED`) when the last allowed wrong code ends the challenge, `MFA_MAX_ATTEMPTS_EXCEEDED` when no attempt could be reserved, and `MFA_CHALLENGE_EXPIRED` when an expired challenge is found; `MFA_CHALLENGE_INVALIDATED` when an inactive user or session invalidates it. An ordinary wrong code (`1082`) is tracked by the challenge's `attempt_count` and is not audited, as in Verify Login MFA. `MFA_VERIFICATION_ATTEMPTED` and `MFA_VERIFICATION_FAILED` are not used. Never the code or the OTP HMAC.

# 13\. Security Considerations

- A challenge works only for the session that requested it.

- Never log the code. Never reveal why a challenge is unusable beyond the public code.

- MFA does not grant authorization. Authorization still decides permission and scope first; step-up is consulted only after they pass.

# 14\. Example Request

```
POST /api/v1/identity/step-up/mfa/verify
Authorization: Bearer <access token>
Content-Type: application/json

{"challengeId":"8ec7a519-4798-470c-b388-3de7c968a7b1","code":"482913"}
```
