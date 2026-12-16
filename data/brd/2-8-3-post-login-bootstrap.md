---
pageId: "113344535"
title: "2.8.3. Post-Login Bootstrap"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-12-07T16:32:01.205Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113344535/2.8.3.+Post-Login+Bootstrap"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["authorization","auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.3. Post-Login Bootstrap

> **Source.** Verified against the repository code on 2026-12-07 (branch `pre-dev`, commit `f42e3cd4`, also contained in `dev`).

## When this flow applies

Run this flow right after a successful `mfa/verify` that returned `mustChangePassword: false`. It loads two things:

- **Who the user is:** `GET /identity/me`.

- **What the user may do on the platform:** `GET /authorization/me/capabilities`.

The access token carries **no roles or permissions**, so the UI must get them from the capabilities API.

## APIs used

| API | Auth | Returns |
| --- | --- | --- |
| `GET /api/v1/identity/me` | Bearer. Works during a pending password change. Passive: it does not extend the session. | `{userId, email, displayName, status, mustChangePassword, session: {sessionId, deviceId, authenticationMethod, mfaVerifiedAt, absoluteExpiresAt, idleExpiresAt}}` |
| `GET /api/v1/authorization/me/capabilities?limit=100&cursor=…` | Bearer. Unrestricted session; no extra permission needed. | `{userId, evaluatedAt, grants[], nextCursor}` (cursor-paged, **no** `meta`) |

`GET /identity/me` returns one `displayName` only, not the first, middle and last name or the phone number. The user edits those with `PATCH /identity/me` (2.8.29).

Each grant has these fields: `permissionCode`, `roleId`, `assignmentId`, `scopeId`, `scope {scopeType, tenantId, regionId, branchId}`, `requiresStepUpMfa`, `validFrom`, `validUntil`.

## Sequence

```mermaid
sequenceDiagram
  autonumber
  participant FE as Frontend
  participant API as Backend API

  Note over FE: After mfa/verify returned mustChangePassword = false
  FE->>API: GET /identity/me
  alt 200
    API-->>FE: {userId, email, displayName, status, mustChangePassword, session {mfaVerifiedAt, idleExpiresAt, absoluteExpiresAt}}
  else mustChangePassword = true (session = null)
    Note over FE: Stop. Go to forced Change Password (2.8.1)
  end

  FE->>API: GET /authorization/me/capabilities?limit=100
  API-->>FE: 200 {grants[...], nextCursor: "abc"}
  loop while nextCursor is not null
    FE->>API: GET /authorization/me/capabilities?limit=100&cursor=nextCursor
    API-->>FE: 200 {grants[...], nextCursor}
  end
  FE->>FE: Build map permissionCode to scopes, then render menus and actions

  alt 409 / 2022 capability projection switched off
    API-->>FE: error
    Note over FE: Show features optimistically and rely on 403 / 2008 per call
  else 400 / 0001 cursor rejected
    API-->>FE: error
    Note over FE: Restart the loop without a cursor
  else 429 / 2021 or 503 / 2020
    API-->>FE: error
    Note over FE: Keep "loading permissions" and retry with backoff.<br/>Never treat this as "no permissions".
  end
```

## Using capabilities in the UI

| UI area | Permission code(s) to look for |
| --- | --- |
| Invite user, Invitations | `USER.INVITE` |
| Users directory | `USER.READ` |
| Roles catalogue | `AUTHORIZATION.ROLE.READ`. The role's permission tab also needs `AUTHORIZATION.PERMISSION.READ`. |
| Role assignments (view / assign) | `AUTHORIZATION.ASSIGNMENT.READ` / `AUTHORIZATION.ASSIGNMENT.CREATE` |
| Assignment scopes (view / add) | `AUTHORIZATION.SCOPE.READ` / `AUTHORIZATION.SCOPE.UPDATE` |
| Delegation rules (view / create) | `AUTHORIZATION.RULE.READ` / `AUTHORIZATION.RULE.UPDATE` (PLATFORM-scoped grants only) |
| My profile, sessions, devices, notifications | No permission code: every signed-in user (2.8.29, 2.8.16, 2.8.19) |

Rules for reading the grants:

- **Scopes are never merged.** A grant applies only within its `scope`:

    - `PLATFORM` means everywhere.

    - `TENANT`, `REGION` or `BRANCH` means only within those ids.

    - `SELF` means only the user's own records.

- **Validity window.** Respect `validFrom` and `validUntil`.

- **Step-up warning.** When `requiresStepUpMfa` is `true` and `session.mfaVerifiedAt` from `/me` is older than 15 minutes, the action will return `403 / 2009`. Either warn the user, or let the call fail and handle it: the step-up dialog (2.8.28) asks for an emailed code and the user keeps their session, so no re-login is needed.

- **The map is for UX only.** The server re-checks every call, so always handle `403 / 2008` too.

- **An empty `grants: []` means the user really has no permissions.** It is never an outage.

## When to refetch capabilities

The backend sends no push signal, so refetch **from the first page, without a cursor**:

- after every login or re-login (a step-up does not change permissions, so it needs no refetch);

- after a call returns `403 / 2008` for a feature the map said was allowed;

- after the user's own role assignments change;

- when the app regains focus, or on a modest interval. The limit is 60 reads per user per minute.

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| /me | `401 / 1020` | Refresh, then retry (2.8.4). |
| /me | `429 / 1072` | Back off. |
| /me | `503 / 1061` or `503 / 1073` | Retry. |
| capabilities | `403 / 1043` | Password change pending. Go to 2.8.1. |
| capabilities | `409 / 2022` | Projection disabled. Show features optimistically and rely on per-call `2008`. |
| capabilities | `400 / 0001` | Bad cursor or unknown parameter. Restart paging. |
| capabilities | `429 / 2021`, `503 / 2020` | Retry with backoff. Keep the permissions in a loading state. |

## Notes

- **Polling `/me` does not keep the session alive.** It is a passive read. Any other successful protected call renews the 30-minute idle window.

- **After a profile edit,** `PATCH /identity/me` (2.8.29) returns the updated profile. Refetch `GET /identity/me` if the header shows `displayName`.

- **After a step-up,** `session.mfaVerifiedAt` from `/me` moves to the verification time (2.8.28).

- **`POST /authorization/check` is deprecated.** It is planned for removal; build on the capabilities API instead.
