---
pageId: "112984148"
title: "2.8.8. Manage Invitations: List, View, Resend, Revoke"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:30:51.097Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/112984148/2.8.8.+Manage+Invitations+List+View+Resend+Revoke"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["auth"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.8. Manage Invitations: List, View, Resend, Revoke

> **Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, detached HEAD at the merge of PR #201). For exact fields use Swagger. If this page and the API disagree, the API is right.

## When this flow applies

An admin with `USER.INVITE` tracks the invitations they are allowed to manage, re-sends a lost or expired invitation, or cancels one.

Visibility rule: an admin sees an invitation only if **their own authority covers the whole role plan**. For a Sales invitee, the reporting manager must also be within the admin's downline. Having sent the invitation is not enough on its own.

These routes were built for internal (platform) invitations (2.8.7). Inviting users of a bank is on 2.8.35; whether a bank invitation appears in this list, and whether this Resend and Revoke act on it, is described there, not here.

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `GET /api/v1/identity/configuration` | Bearer + `USER.INVITE` | Status labels and revoke reasons |
| `GET /api/v1/identity/invitations?page&limit&status&search&sort` | Bearer + `USER.INVITE` | Paged list (`meta`). Never asks for step-up. |
| `GET /api/v1/identity/invitations/{invitationId}` | Bearer + `USER.INVITE` | Detail with the role plan. Never asks for step-up. |
| `POST /api/v1/identity/invitations/{invitationId}/resend` | Bearer + `USER.INVITE` (may need step-up) | Body: `{}` (any property is `400 / 0001`) |
| `POST /api/v1/identity/invitations/{invitationId}/revoke` | Bearer + `USER.INVITE` (may need step-up) | Body: `{reason}` |

None of these takes an `Idempotency-Key` or `If-Match`. They share one administrative budget per admin (`429 / 1055`).

## Sequence: list and view

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open "Invitations"
  FE->>API: GET /identity/configuration
  API-->>FE: 200 statuses + revoke reasons (with labelKey)
  FE->>API: GET /identity/invitations?page=1&limit=20&status=PENDING&search=...&sort=-createdAt
  API-->>FE: 200 [{invitationId, userId, email, displayName, status, createdAt, expiresAt, acceptedAt, revokedAt}] + meta {page, limit, total}
  A->>FE: Open one invitation
  FE->>API: GET /identity/invitations/{invitationId}
  alt 200
    API-->>FE: {...summary, revokeReason, reportingManagerUserId, assignments[{roleId, status, scopes[]}]}
  else 404 / 1077
    API-->>FE: Not found or not visible to you
  end
```

## Sequence: resend and revoke

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API
  participant M as Email

  Note over FE: Enable Resend and Revoke only when status is PENDING or EXPIRED
  alt Resend
    A->>FE: Resend
    FE->>API: POST /identity/invitations/{id}/resend {}
    alt 200
      API-->>FE: {invitationId, invitationStatus: PENDING, deliveryStatus: QUEUED, expiresAt}
      API-)M: New invitation email (the old link stops working)
    else 429 / 1059
      API-->>FE: Cooldown (30 s since the last send), show a countdown
    else 403 / 1060
      API-->>FE: Resend limit (5) reached, suggest Revoke and a new invitation
    else 409 / 1058
      API-->>FE: Not PENDING or EXPIRED any more (accepted, revoked or superseded), or the user is past INVITED. Refresh the detail
    else 404 / 1057
      API-->>FE: No longer manageable by you
    else 403 / 2009
      API-->>FE: Step-up required: complete step-up MFA (2.8.4), then resend
    else 503 / 1056
      API-->>FE: Email could not be queued, nothing changed, retry
    end
  else Revoke
    A->>FE: Revoke and pick a reason
    FE->>API: POST /identity/invitations/{id}/revoke {reason}
    alt 200
      API-->>FE: {invitationId, revoked: true}
    else 409 / 1058
      API-->>FE: Already accepted or superseded, or the user is past INVITED
    else 404 / 1057
      API-->>FE: No longer manageable by you
    else 403 / 2009
      API-->>FE: Step-up required: complete step-up MFA (2.8.4), then revoke
    else 503 / 1056
      API-->>FE: A dependency failed, nothing changed, retry
    end
  end
```

## List filters

| Query | Values |
| --- | --- |
| `status` | `PENDING`, `ACCEPTED`, `EXPIRED`, `REVOKED`, `SUPERSEDED`. This is the *effective* status: a PENDING invitation past its expiry shows as EXPIRED. |
| `search` | 1-100 characters, matched against email, first name and last name |
| `sort` | `-createdAt` (default) or `createdAt` |
| `page`, `limit` | `page` 1-10000, `limit` 1-100, default 20 |

Unknown, repeated or out-of-range parameters return `400 / 0001`. `meta.total` counts only invitations visible to this admin.

## Response handling

| API | Response | Frontend action |
| --- | --- | --- |
| list / get | `403 / 2008` | No `USER.INVITE`. Hide the feature. |
| list | `400 / 0001` | Invalid query parameter. |
| get | `404 / 1077` | "Not found or not available to you." |
| list / get | `429 / 1076`, `503 / 1074` | Retry later (`Retry-After` on 429). |
| resend | `200` | Update `expiresAt` and set the status to PENDING. Expired invitations are recovered this way, with a new 48-hour link. |
| resend | `429 / 1059` | Countdown, then allow resend. |
| resend | `403 / 1060` | Resend limit reached. Suggest Revoke, then a new invitation. |
| resend / revoke | `409 / 1058` | The state changed. Refresh. |
| resend / revoke | `404 / 1057` | No longer manageable. Refresh the list. |
| resend / revoke | `403 / 2009` | Step-up (2.8.4), then repeat. |
| resend / revoke | `429 / 1055` | Admin budget exceeded. Wait `Retry-After`. |
| resend / revoke | `503 / 1056` | Authorization, User Management or Notifications failed (for resend, including a refused email). Nothing changed; retry. |
| revoke | `200` | Status becomes REVOKED. Revoking twice also returns `200`. |
| revoke | `400 / 0001` | Missing or unknown reason. Use only the reasons from `identity/configuration`. |

## Notes

- **Revoke reasons:** `USER_CANCELLED`, `WRONG_EMAIL`, `ROLE_CHANGED`, `TENANT_CHANGED`, `SECURITY_POLICY`. Take the list and labels from `identity/configuration`, which never offers `SUPERSEDED`.

- **After a revoke** the user stays `INVITED`, so the same email can be invited again later (2.8.7). Revoking also revokes the pending role assignments and ends the pending reporting line.

- **Once accepted,** the account is already `ACTIVE`, so the invitation can no longer be resent or revoked (`1058`). There is nothing left to resume: the invitee signs in with the password they set (2.8.2), or uses Forgot Password (2.8.6). See 2.8.10.

- **Enabling the buttons only for PENDING or EXPIRED** is a UI choice: the server also accepts a repeat revoke of a REVOKED invitation.
