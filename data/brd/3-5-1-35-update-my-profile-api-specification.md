---
pageId: "154566657"
title: "3.5.1.35. Update My Profile API Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-11-23T20:29:45.333Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/154566657/3.5.1.35.+Update+My+Profile+API+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.35. Update My Profile API Specification

> **Tip**
>
> **Approved design — 2026-11-24 (PO), Jira IB-20.** Decisions D1–D11 below are approved as written. Built on branch `fix/ib-bug-fixes` (pull request #175 into `pre-dev`). Local validation only: a fresh migrated and seeded database, unit, integration and end-to-end suites and the OpenAPI checks passed on 2026-11-24; GitHub CI on the pull request and deployment have not run. Publication is not code, migration, seed, CI or deployment evidence.

## 1\. API name and purpose

| Property | Contract |
| --- | --- |
| Specification | 3.5.1.35 Update My Profile |
| Method / path | `PATCH /api/v1/identity/me` |
| Exposure | PUBLIC HTTP |
| Owner | Identity (the signed-in user's own contact data; it reuses Identity's versioned contact port that Update User, 3.5.3.17, already uses) |
| Consumer | Frontend profile screen of every signed-in user |

Lets a signed-in user add or correct their own name and phone number. Today nobody can: Update User edits Sales users only and refuses the caller's own record (`409 / 3026`), and the Super Admin account is created from configuration with only a name and no phone. Read the current values with Get User Details (3.5.3.16); `GET /identity/me` returns only a display name.

## 2\. Decisions (approved by the PO, 2026-11-24)

| # | Decision (approved) |
| --- | --- |
| D1 | The route is self-only. The user is the validated principal; there is no user id in the path or body. |
| D2 | Editable: `firstName`, `middleName`, `lastName`, and `countryCode` with `mobileNumber` (always together). Not editable: email, status, roles, employee code, department, reporting line, avatar, MFA or credentials. |
| D3 | The route applies to every signed-in user, bank users included (approved as written). A bank user's data may later be managed by Bank HR administration; edits from both sides are serialised by the contact generation, so neither overwrites the other silently. The PO may narrow this later. |
| D4 | No permission code: it is self-service. A valid unrestricted session is enough. A session pending a password change gets `403 / 1043` as on every other route. |
| D5 | No step-up MFA. The fields are contact data only: the phone is never a login identifier or an OTP destination (MFA codes go to the email). The PO may require fresh MFA, as Update User does. |
| D6 | No client ETag or `If-Match`. The server reads the current contact generation under the user's security gate and applies the change, so the caller's last write wins per field. A concurrent administrator edit (Update User) is still protected: the generation moves, and its stale ETag is refused with `412 / 3022`. |
| D7 | Patch semantics: only sent fields change. A blank or null `middleName` clears it. An exact no-op returns `200` with `updated: false` and writes nothing (no version change, no audit event). |
| D8 | The response is the resulting profile plus `updated`. `Cache-Control: no-store`. |
| D9 | Audit: the existing `USER_UPDATED` event, actor = the user, `changedFields` (field names only, never values), in the same transaction as the change. |
| D10 | Own rate limit: 30 per IP and 10 per user per 60 seconds by default (`IDENTITY_PROFILE_UPDATE_RATE_LIMIT_*`), refusal `429 / 1111` with `Retry-After`; a dependency failure or limiter failure is `503 / 1112`. |
| D11 | Field validation, the phone rules and the messages are exactly those of Update User (3.5.3.17), so one rule set serves both. |

## 3\. Headers

| Header | Rule |
| --- | --- |
| Authorization | Required bearer token; never logged |
| Content-Type | `application/json`; malformed JSON is `400 / 0001` |
| x-correlation-id | Existing shared validation and generation |
| Response | `Cache-Control: no-store`; `X-Correlation-Id` as usual; `Retry-After` on `429` |

## 4\. Request

```typescript
type RequestDto = {
  firstName?: string;        // trimmed, 1-100 characters, never null
  middleName?: string | null; // at most 100; null, empty or blank clears it
  lastName?: string;         // trimmed, 1-100 characters, never null
  countryCode?: string;      // '+' and 1-3 digits, no leading zero; with mobileNumber
  mobileNumber?: string;     // 4-14 digits; with countryCode
};
```

At least one property is required. `countryCode` and `mobileNumber` are sent together and are validated and normalised by the platform's shared phone rules (a possible number for the calling code). Any other property (for example `email`, `status` or `userId`) is `400 / 0001`. The body is limited by the platform default.

```http
PATCH /api/v1/identity/me
Authorization: Bearer <access-token>
Content-Type: application/json

{ "firstName": "Asha", "lastName": "Rao", "countryCode": "+91", "mobileNumber": "9876543210" }
```

## 5\. Processing

1. Rate-limit the request (own counters per IP and per user).

2. Validate the body: at least one property, the phone pair together, names within bounds after trimming, the phone number possible for its calling code.

3. In one SQL unit of work: enter the user's security gate, read the current contact generation, then apply the change through Identity's contact port (compare-and-set on the generation, exact comparison, one write of the differing fields, `USER_UPDATED` queued in the same transaction).

4. Return the resulting profile.

A failure in the database or the audit outbox rolls everything back and is `503 / 1112`.

## 6\. Response

```typescript
type DataDto = {
  userId: string;
  email: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  countryCode: string | null;
  mobileNumber: string | null;
  updated: boolean; // false for an exact no-op
};
interface ResponseDto { httpStatus: 200; message: string; traceId: string; data: DataDto }
```

```json
{
  "httpStatus": 200,
  "message": "Update My Profile completed",
  "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67",
  "data": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa32001",
    "email": "asha.rao@example.com",
    "firstName": "Asha",
    "middleName": null,
    "lastName": "Rao",
    "countryCode": "+91",
    "mobileNumber": "9876543210",
    "updated": true
  }
}
```

## 7\. Error contract

| appCode | HTTP | Exact message | When |
| --- | --- | --- | --- |
| 0001 | 400 | Validation failed | No property, an unknown or read-only property, a lone `countryCode` or `mobileNumber`, an invalid name or phone number (`data` lists the messages) |
| 0003 | 413 | Request payload too large | Body over the platform limit |
| 1020 | 401 | Authenticated session is invalid or expired | Shared guard |
| 1043 | 403 | Password change required | Session restricted until the password is changed |
| 1073 | 503 | Authentication validation temporarily unavailable | Shared guard |
| 1111 | 429 | Profile update rate limit exceeded. | Over the route's per-IP or per-user limit (with `Retry-After`). New code. |
| 1112 | 503 | Profile update temporarily unavailable. | A dependency or the limiter is unavailable; nothing was changed. New code. |

Codes `1111` and `1112` are new allocations in the Identity range, checked against `docs/blueprint/error-codes.md` and the source on 2026-11-24 (the bank administration design reserves `1093`–`1110`, so these follow it). Every error uses the standard error envelope.

## 8\. Audit, logging and PII

The change publishes `USER_UPDATED` (result `SUCCESS`, actor the user, resource the user) with `changedFields` only; no name, phone or email value appears in audit metadata. A refused request (validation, rate limit) publishes nothing and is not a state change. No name or phone is written to a log line. The existing request logging and `traceId` apply.

## 9\. Acceptance tests

- Success for each field and for several at once; the response matches the stored values; `updated` is `true`.

- Exact no-op: `updated` is `false`, no audit row, contact generation unchanged.

- `middleName` cleared with null and with a blank string.

- Phone: pair required (`400`), malformed, too long, unknown calling code, not possible for the country; canonical form stored.

- Empty body, unknown field, read-only field (`email`, `status`), invalid or empty name: `400 / 0001`.

- No token or an expired session: `401 / 1020`; a session pending a password change: `403 / 1043`.

- A caller can change only their own record, whatever the body says.

- Rate limit: `429 / 1111` with `Retry-After`; limiter or database failure: `503 / 1112` and nothing changed.

- An administrator's Update User with a stale ETag after a self-edit is `412 / 3022`.

- Audit: one `USER_UPDATED` with the changed field names only, in the same transaction; rollback leaves neither change nor event.

## 10\. Related

- Get Current User Identity Context: 3.5.1.19; Update User: 3.5.3.17; Get User Details: 3.5.3.16.

- Status index: 3.5.0 API Implementation Status Index (this API is added as 3.5.1.35).

- Jira: IB-20 (Super Admin profile does not provide an option to add or update personal details).
