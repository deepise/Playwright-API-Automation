---
pageId: "113377296"
title: "2.8.14. Assign a Role to a User"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:31:33.049Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113377296/2.8.14.+Assign+a+Role+to+a+User"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["authorization","users"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.14. Assign a Role to a User

> **Source:** verified against the repository code on 2026-12-07, commit `f42e3cd4` (merge of PR #201; detached HEAD on the current integration line).

## When this flow applies

An admin gives an **existing, ACTIVE** user an additional role. To give a role to someone who has no account yet, invite them instead (2.8.7).

This flow requires `AUTHORIZATION.ASSIGNMENT.CREATE`, and the scope you choose must be covered by an **ACTIVE delegation rule**: the admin's role may assign the target role there (see 2.8.12). The permission asks for **step-up MFA**: if the answer is `403 / 2009`, run step-up MFA (2.8.28) and repeat the same request.

**Related flows that are not this one:**

- To change the role or access of a **bank user** (HR Admin, Branch Manager and the other bank roles), use Update Bank User Access, `PUT /tenants/{tenantId}/users/{userId}/access` (3.5.2.30). It replaces the user's whole role and scope plan in one call.

- To change a **Sales user's** role (for example Head to Manager), use Edit User in User Management (`PATCH /users/{userId}`). That route can refuse with `409 / 3032` (the user's direct reports cannot follow the new role) or `409 / 3033` (no eligible reporting manager). Those codes do not come from this API.

## APIs used

| Step | API | Auth | Notes |
| --- | --- | --- | --- |
| 1 | `GET /api/v1/authorization/configuration` | `AUTHORIZATION.ROLE.READ` | Lists for the form: `scopeTypes`, `httpAssignmentSourceTypes`, and `limits.scopesPerAssignmentMax`. Options that are switched off are left out. |
| 2 | `GET /api/v1/users?search=` | `USER.READ` | Pick the user. They must be `ACTIVE`. |
| 3 | `GET /api/v1/authorization/roles` | `AUTHORIZATION.ROLE.READ` | Pick the role |
| 4 (optional) | `GET /api/v1/authorization/users/{userId}/role-assignments?status=ACTIVE` | `AUTHORIZATION.ASSIGNMENT.READ` | Show the user's current roles and avoid overlaps |
| 5 | `POST /api/v1/authorization/users/{userId}/role-assignments` | `AUTHORIZATION.ASSIGNMENT.CREATE` + step-up | `Idempotency-Key` **header required**. No `If-Match`. |

Request body for step 5:

```json
{
  "roleId": "uuid",
  "scopes": [{ "scopeType": "PLATFORM" }],
  "validFrom": "2026-11-01T00:00:00Z",
  "validUntil": null,
  "sourceType": "ADMIN_ASSIGNMENT"
}
```

| Field | Rules |
| --- | --- |
| `roleId` | Required. |
| `scopes` | Required. 1–20 unique scopes. Each must have exactly the right ids for its type: `PLATFORM` or `SELF` take no ids; `TENANT` takes `tenantId`; `REGION` takes `tenantId` and `regionId`; `BRANCH` takes all three. |
| `validFrom`, `validUntil` | Optional. Strict UTC, for example `2026-11-01T00:00:00Z`. |
| `sourceType` | Optional. `ADMIN_ASSIGNMENT` (default) or `TEMPORARY_DELEGATION`. `TEMPORARY_DELEGATION` requires `validUntil`. |

Any other field is refused with `400 / 0001`.

The `201` body is `{assignment, scopes[]}`. `assignment` has `assignmentId, userId, roleId, status, validFrom, validUntil, sourceType, sourceId, assignedAt, activatedAt, revokedAt, revokeReason, rowVersion`.

## Sequence

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open "Assign role"
  par Load form data
    FE->>API: GET /authorization/configuration
    API-->>FE: 200 {scopeTypes, httpAssignmentSourceTypes, limits, ...}
  and
    FE->>API: GET /authorization/roles?status=ACTIVE
    API-->>FE: 200 roles + meta
  end
  A->>FE: Search and pick a user
  FE->>API: GET /users?search=...&status=ACTIVE
  API-->>FE: 200 users + meta
  opt Show the user's current roles
    FE->>API: GET /authorization/users/{userId}/role-assignments?status=ACTIVE
    API-->>FE: 200 assignments + meta
  end

  A->>FE: Pick role, scope(s), optional dates, then Save
  FE->>FE: Generate ONE Idempotency-Key (crypto.randomUUID()) for this submission
  FE->>API: POST /authorization/users/{userId}/role-assignments + Idempotency-Key
  alt 201 Created
    API-->>FE: {assignment (status ACTIVE), scopes[]} + Location + ETag
    FE->>FE: Keep the ETag for Add Scope (2.8.15)
  else Network error, timeout, 5xx, 429 or 503 / 2020
    FE->>API: Retry the IDENTICAL body with the SAME Idempotency-Key
    API-->>FE: Original 201 replayed (never a duplicate assignment)
  else 403 / 2009
    API-->>FE: Step-up MFA (2.8.28), retry with the SAME key
  else 409 / 2017
    API-->>FE: User already holds this role and scope for an overlapping period
  else 409 / 2015
    API-->>FE: Sales role, but the user's business placement does not match
  else 422 / 2016
    API-->>FE: Scope or dates not eligible, or the user is not ACTIVE
  else 409 / 2019
    API-->>FE: Protected role
  else 404 / 2026 or 404 / 2002
    API-->>FE: User or role no longer available, refresh the pickers
  else 403 / 2008
    API-->>FE: No delegation rule covers this role and scope
  else 409 / 2023
    API-->>FE: Same key with a different body, mint a new key
  end
```

## Response handling

| Response | Frontend action |
| --- | --- |
| `201` | Show "Role assigned". The assignment is created `ACTIVE`; a future `validFrom` grants nothing until that time. Keep `ETag`, or `assignment.rowVersion`, for 2.8.15. |
| `400 / 0001` | Show the field messages. Common causes: wrong scope shape, duplicate scopes, a bad date format, an unknown field, a malformed `Idempotency-Key`. |
| `403 / 2008` | "You can't assign this role in this scope." No delegation rule covers it. |
| `403 / 2009` | Step-up MFA (2.8.28), then retry with the **same** key. |
| `404 / 2002` | The role is unknown or inactive. Refresh the roles. |
| `404 / 2026` | The user is unknown or not visible. Refresh the user picker. |
| `409 / 2010` | Approval required. No approval policy exists yet, so this is not expected today. |
| `409 / 2015` | **Sales roles only.** The user needs a Sales profile in exactly that position, with an ACTIVE reporting line, and no other open Sales role. Promotions and transfers are a User Management workflow (Edit User), and new Sales users come through invitations. |
| `409 / 2017` | An overlapping assignment already exists: same user, role and scope, in an overlapping period. Offer back-to-back dates; a period may start exactly when the other ends. |
| `409 / 2019` | Protected role, such as `SUPER_ADMIN`. It cannot be assigned here. |
| `409 / 2022` | This option is switched off: for example multiple scopes, temporary delegation or future-dated assignments. |
| `409 / 2023` | The body changed under the same key. Generate a new key and resubmit. |
| `422 / 2016` | Scope or validity window not eligible, or the user is not `ACTIVE` (for example still `INVITED`). Also: a TENANT, REGION or BRANCH scope that names a bank or unit that does not exist, is not `ACTIVE`, or does not nest as claimed (the region in that bank, the branch in that region). |
| `428 / 2025` | The `Idempotency-Key` header is missing. This is a frontend bug. |
| `429 / 2021` | Wait `Retry-After`, then retry with the same key and body. |
| `503 / 2020` | Temporary failure (a dependency, the tenant hierarchy, or a lock could not be taken): retry with the same key and backoff. |

## Rules to know

- **Sales roles** (Sales Head, Sales Manager, Sales Executive) take **PLATFORM scope only**; any other scope is `422 / 2016`.

- **Bank (EXTERNAL) roles** need a TENANT, REGION or BRANCH scope (`PLATFORM` or `SELF` is `422 / 2016`). The scope is checked against the real bank, region and branch records, so these roles can now be assigned. The bank role display names are HR Admin, Tech Admin, Banking Leadership, Regional Manager, Branch Manager and Audit Viewer (2.8.11). For everyday bank user changes prefer Update Bank User Access (above).

- **Idempotency key.**

    - Use one key per submission.

    - Retries reuse the key with an identical body.

    - A changed body needs a new key.

    - The backend keeps the original result for 24 hours.

    - A refusal records nothing, so retrying a refused request with the same key runs it again.
