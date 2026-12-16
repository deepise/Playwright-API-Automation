---
pageId: "165543937"
title: "2.8.29. Update My Profile"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-12-07T16:31:04.783Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165543937/2.8.29.+Update+My+Profile"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.29. Update My Profile

> **Source.** Verified against the repository code on 2026-12-07 (branch `pre-dev`, commit `f42e3cd4`, also contained in `dev`) and the decision record `docs/decisions/2026-11-24-update-my-profile.md`. Backend API 3.5.1.35. Local validation only: no GitHub CI or deployed result is recorded in the decision record.

## When this flow applies

Any signed-in user, bank users included, edits **their own** first name, middle name, last name and phone number. This is the self-service "My profile" form, for example for the Super Admin, who is created without a phone number.

It cannot change: email, status, roles, employee code, department, reporting line, avatar, MFA or password. Sending any other property is `400 / 0001`. To change a password see 2.8.5. To edit **another** user (admin) use the Users pages (2.8.13).

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `PATCH /api/v1/identity/me` (3.5.1.35) | Bearer. **No permission code** and **no step-up MFA**. Needs an unrestricted session. No Origin check, no `If-Match`, no `Idempotency-Key`. | Body: any of `firstName`, `middleName`, `lastName`, and the pair `countryCode` + `mobileNumber`. Returns the profile after the call. |
| `GET /api/v1/identity/me` (3.5.1.19) | Bearer. | Returns only `displayName`, not the separate name parts or the phone number. See 2.8.3. |

## Request and response

- **Patch semantics.** Send only the fields the user changed. A field you leave out is unchanged.

- `firstName`, `lastName`: 1 to 100 characters after trimming. Cannot be cleared.

- `middleName`: up to 100 characters. Send `null`, an empty string or blank text to **clear** it.

- `countryCode` and `mobileNumber` must be sent **together**. `countryCode` is `+` and 1 to 3 digits, no leading zero (for example `+91`). `mobileNumber` is the national number, 4 to 14 digits. The backend normalizes it. There is no way to clear a phone number with this API.

- An empty body, or a body with no editable field, is `400 / 0001`.

- **Response `200`:** `{userId, email, firstName, middleName, lastName, countryCode, mobileNumber, updated}`. `middleName`, `countryCode` and `mobileNumber` are `null` when not set. `updated` is `false` when nothing really changed: the backend wrote nothing, so do not show a "saved" toast that says something changed.

- The response is never cached.

- The phone number is contact data only. It is never a login identifier or a code destination: login codes still go to the email.

## Sequence

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend
  participant API as Backend API

  U->>FE: Open "My profile"
  Note over FE: GET /identity/me gives displayName only.<br/>Name parts and phone are not returned by any self read (see Notes).
  U->>FE: Edit first name, middle name, last name, phone
  FE->>FE: Validate lengths and the phone pair. Build a body with only the changed fields.
  FE->>API: PATCH /identity/me {firstName?, middleName?, lastName?, countryCode?, mobileNumber?}
  alt 200 updated true
    API-->>FE: {userId, email, firstName, middleName, lastName, countryCode, mobileNumber, updated: true}
    FE-->>U: "Profile saved". Update the form from the response.
    FE->>API: GET /identity/me (optional, refresh displayName in the header)
    API-->>FE: 200 {displayName, ...}
  else 200 updated false
    API-->>FE: same profile, nothing written
    FE-->>U: "No changes"
  else 400 / 0001
    API-->>FE: data = list of field messages
    FE-->>U: Show the messages next to the fields
  else 403 / 1043
    API-->>FE: error
    Note over FE: Password change pending. Go to 2.8.1.
  else 401 / 1020
    API-->>FE: error
    Note over FE: Refresh and retry once (2.8.4)
  else 429 / 1111
    API-->>FE: error with Retry-After
    FE-->>U: Disable Save until Retry-After has passed
  else 503 / 1112
    API-->>FE: Nothing changed
    FE-->>U: Retry later. Keep the form data.
  end
```

## Response handling

| Response | Frontend action |
| --- | --- |
| `200`, `updated: true` | Show "saved". Use the returned values to refill the form. Refetch `GET /identity/me` if the header shows `displayName`. |
| `200`, `updated: false` | Nothing changed. Show "No changes". |
| `400 / 0001` | Field messages are in `data`. Known messages: `At least one editable field is required`; `countryCode and mobileNumber must be sent together`; `firstName and lastName must be 1-100 characters after trimming`; `countryCode must be + followed by 1-3 digits, without a leading zero`; `mobileNumber must be 4-14 digits`; `countryCode and mobileNumber must be at most 15 digits`; `countryCode is not a recognized calling code`; `mobileNumber is not a possible number for countryCode`. An unknown or read-only property is also `0001`. Show them, do not retry unchanged. |
| `401 / 1020` | Refresh and retry once (2.8.4). |
| `403 / 1043` | Password change pending. Go to 2.8.1. |
| `403 / 4002` | Bank user whose bank is not active. Show the disabled-organisation screen (2.8). |
| `429 / 1111` | Own route limit: 30 per IP and 10 per user per 60 seconds. Wait `Retry-After`. |
| `503 / 1112`, `503 / 1073` | Nothing was changed. Retry with backoff. |
| `500 / 0000` | Generic error with the `traceId`. |

## Notes

- **Session idle timer.** Unlike `GET /identity/me`, this is a normal call: a successful `PATCH` renews the 30-minute idle window.

- **No Idempotency-Key or ETag.** The same body sent twice is safe: the second call returns `updated: false`. A concurrent edit by an administrator is handled by the backend, so the user never sees `412`.

- **Reading the current values.** Today `GET /identity/me` returns only `displayName`. Name parts and phone come from Get User Details (`GET /users/{userId}`, 3.5.3.16), which needs `USER.READ` or `USER_MANAGEMENT.TEAM.READ` and may be refused for the user's own record or for bank users. Without a readable source, start the form blank and send only what the user fills in. Whether `GET /identity/me` will gain these fields is not decided.

- **Audit.** A real change is recorded by the backend as the user's own `USER_UPDATED` event (field names only). The frontend does nothing extra.
