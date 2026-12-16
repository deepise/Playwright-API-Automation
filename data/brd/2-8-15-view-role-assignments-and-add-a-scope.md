---
pageId: "113442867"
title: "2.8.15. View Role Assignments and Add a Scope"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-07T16:31:55.232Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113442867/2.8.15.+View+Role+Assignments+and+Add+a+Scope"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["authorization"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.15. View Role Assignments and Add a Scope

> **Source:** verified against the repository code on 2026-12-07, commit `f42e3cd4` (merge of PR #201; detached HEAD on the current integration line).

## When this flow applies

An admin opens a user's roles, looks at one role assignment and its scopes, and adds another scope to it. For example, they let an existing role apply in an additional area. To take a scope or the whole assignment away, see 2.8.18.

This flow uses optimistic concurrency. Each assignment carries an **ETag**. Add Scope must send that ETag back in `If-Match`, so it never applies over a change it didn't see.

## APIs used

| API | Permission | Notes |
| --- | --- | --- |
| `GET /api/v1/authorization/users/{userId}/role-assignments` | `AUTHORIZATION.ASSIGNMENT.READ` | Paged list (`meta`). One `status` filter (default `ACTIVE`; values `PENDING`, `ACTIVE`, `REVOKED`, `EXPIRED`), optional `roleId`, `sort` `-assignedAt` (default) or `assignedAt`. |
| `GET /api/v1/authorization/role-assignments/{assignmentId}` | `AUTHORIZATION.ASSIGNMENT.READ` | Returns the assignment and an `ETag` header. |
| `GET /api/v1/authorization/role-assignments/{assignmentId}/scopes` | `AUTHORIZATION.SCOPE.READ` (on its own is enough) | Paged list (`meta`). `status` ACTIVE (default) or REVOKED, plus `scopeType` and `sort` `assignedAt` (default, oldest first) or `-assignedAt`. |
| `POST /api/v1/authorization/role-assignments/{assignmentId}/scopes` | `AUTHORIZATION.SCOPE.UPDATE` + step-up | Headers `If-Match` (the assignment's ETag) and `Idempotency-Key` are **both required**. Body: `{scope: {scopeType, tenantId?, regionId?, branchId?}}`. |

An assignment has `assignmentId, userId, roleId, status, validFrom, validUntil, sourceType (INVITATION, ADMIN_ASSIGNMENT, TEMPORARY_DELEGATION or SYSTEM_BOOTSTRAP), sourceId, assignedAt, activatedAt, revokedAt, revokeReason, rowVersion`. A scope has `scopeId, assignmentId, scopeType, tenantId, regionId, branchId, status, assignedAt, revokedAt, revokeReason, rowVersion`.

Who sees what:

| Reader's grant | What they see |
| --- | --- |
| `PLATFORM` | Every user and every assignment |
| `SELF` | Only their own `SELF`\-scoped assignments |
| Organization-scoped (tenant, region or branch) | `503 / 2020` wherever the answer would need to widen the read to other users' organisation scopes. Not available to such readers today. |

A missing assignment and one you're not allowed to see give the same answer: `404 / 2011` (`404 / 2026` for an unknown user).

## Sequence: view

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open a user's "Roles" tab
  FE->>API: GET /authorization/users/{userId}/role-assignments?status=ACTIVE&page=1&limit=20
  alt 200
    API-->>FE: [{assignmentId, roleId, status, validFrom, validUntil, sourceType, assignedAt, activatedAt, rowVersion, ...}] + meta
  else 404 / 2026
    API-->>FE: User unknown or not visible
  end
  A->>FE: Open one assignment
  FE->>API: GET /authorization/role-assignments/{assignmentId}
  API-->>FE: 200 assignment + ETag: "AAAAAAAAB9E="
  FE->>FE: Store the ETag
  FE->>API: GET /authorization/role-assignments/{assignmentId}/scopes?status=ACTIVE
  API-->>FE: 200 [{scopeId, scopeType, tenantId, regionId, branchId, status, assignedAt, rowVersion}] + meta
```

## Sequence: add a scope

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Add scope and pick a type, then Save
  FE->>FE: Generate ONE Idempotency-Key for this submission
  FE->>API: POST /authorization/role-assignments/{id}/scopes {scope} + If-Match: stored ETag + Idempotency-Key
  alt 201 Created
    API-->>FE: new scope + Location + ETag (the PARENT assignment's NEW ETag)
    FE->>FE: Replace the stored ETag with the new one
  else 412 / 2014 stale ETag
    API-->>FE: The assignment changed since you loaded it
    FE->>API: GET /authorization/role-assignments/{id} (fresh ETag) and GET .../scopes
    FE-->>A: Show the current state and let the admin confirm
    FE->>API: POST again with the fresh If-Match and a NEW Idempotency-Key
  else 409 / 2024
    API-->>FE: This scope is already active on the assignment, refresh the list
  else 409 / 2015
    API-->>FE: Assignment revoked, expired or past its end date, disable Add Scope
  else 409 / 2017
    API-->>FE: The new scope would overlap another assignment of this role
  else 403 / 2009
    API-->>FE: Step-up MFA (2.8.28), then retry with the SAME key and If-Match
  else 403 / 2008, 422 / 2016, 409 / 2019, 409 / 2022
    API-->>FE: Not permitted or not eligible (see table)
  else Network error, timeout, 5xx, 429
    FE->>API: Retry with the SAME key, body and If-Match
    API-->>FE: Original 201 replayed
  end
```

## Order of checks for Add Scope

The backend runs these checks in this order. A caller who isn't allowed never learns anything about the assignment's current state.

1. Request shape (`400 / 0001`), rate limit (`429 / 2021`), headers present (`428 / 2025`).

2. Permission to update scopes on this assignment. Without it the answer is `404 / 2011`, the same as for an assignment that doesn't exist.

3. Same key reused with a different request: `409 / 2023`.

4. Permission and policy for the **new** scope: `2008`, `2009`, `2016`, `2019`, `2002`, `2022`, and `2017` (overlap with *another* assignment).

5. Only then the parent's ETag (`412 / 2014`), its lifecycle (`409 / 2015`), and an equal scope already on it (`409 / 2024`).

## Response handling

| Response | Frontend action |
| --- | --- |
| `201` | Scope added. Store the response `ETag`, which is the parent's new ETag. Adding a scope never activates a PENDING assignment. |
| `400 / 0001` | Wrong scope shape, or a malformed `If-Match` / `Idempotency-Key`. `If-Match` must be one strong ETag such as `"AAAAAAAAB9E="`: no `W/` prefix, no list, no `*`. |
| `403 / 2008` | Not permitted for this scope. |
| `403 / 2009` | Step-up MFA (2.8.28), then retry with the same key and `If-Match`. |
| `404 / 2011` | The assignment is gone or not visible. Go back to the list. |
| `409 / 2015` | The assignment is revoked or expired. Disable the action. |
| `409 / 2017` | The scope overlaps another assignment of the same role. |
| `409 / 2019` | Protected role. |
| `409 / 2022` | Option switched off, for example a scope type or multiple scopes. |
| `409 / 2023` | The body changed under the same key. Use a new key. |
| `409 / 2024` | This scope is already active on the assignment. Refresh the scopes. |
| `412 / 2014` | The ETag is stale. Re-read the assignment, confirm with the admin, then retry with the fresh ETag and a new key. |
| `422 / 2016` | The scope is not eligible for this role. For example, a Sales role takes PLATFORM scope only, a bank role needs a TENANT, REGION or BRANCH scope, or a TENANT, REGION or BRANCH scope names a bank, region or branch that does not exist, is not `ACTIVE` or does not nest as claimed. |
| `428 / 2025` | `If-Match` or `Idempotency-Key` is missing. This is a frontend bug. |
| `429 / 2021`, `503 / 2020` | Retry with the same key. `503` means a dependency (such as the tenant hierarchy) or a lock was temporarily unavailable. |

## Notes

- **No collection ETag on lists.** Each list item carries its own `rowVersion`. The parent's ETag is that value in quotes: `"` + `rowVersion` + `"`.

- **Retrying a successful Add Scope** with the same key and the old ETag is safe: the original `201` and its ETag are replayed. A **new** key with the old ETag gets `412 / 2014`.

- **Revoking** an assignment or one of its scopes is covered in 2.8.18. A scope revoke uses the **scope's own** ETag (its `rowVersion` from the scope list), and it also advances the parent's ETag, so re-read the assignment before the next Add Scope.

- **Bank users.** To change a bank user's roles and scopes together, Update Bank User Access (`PUT /tenants/{tenantId}/users/{userId}/access`, 3.5.2.30) is the intended route, not this one.

- **Not available yet:** activating a PENDING assignment over HTTP. Activation happens inside the backend when an invitation completes (2.8.9).
