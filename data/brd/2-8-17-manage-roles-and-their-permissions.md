---
pageId: "117047325"
title: "2.8.17. Manage Roles and Their Permissions"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-12-07T16:32:22.132Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117047325/2.8.17.+Manage+Roles+and+Their+Permissions"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["authorization"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.17. Manage Roles and Their Permissions

> **Source:** verified against the repository code on 2026-12-07, commit `f42e3cd4` (merge of PR #201; detached HEAD on the current integration line).

## When this flow applies

A platform administrator creates a **custom role**, renames or describes it, grants or revokes the permissions mapped to it, and activates or deactivates it. System roles can be read and have permissions granted or revoked, but their name and description can't be changed.

All writes need the permission through a **PLATFORM**\-scoped grant and **step-up MFA**. If a write answers `403 / 2009`, run step-up MFA (2.8.28) and repeat the same request with the same headers. Reading is covered in 2.8.11. To grant or revoke many permissions on several Sales roles in one save (the Capabilities screen), use the bulk route in 2.8.21 instead of the single-permission routes below.

## APIs used

| Step | API | Permission | Headers | Notes |
| --- | --- | --- | --- | --- |
| Create | `POST /api/v1/authorization/roles` | `AUTHORIZATION.ROLE.CREATE` | `Idempotency-Key` | Body `{roleCode, roleName, description?, roleCategory}`. Answers `201` + `Location` + `ETag`. |
| Read | `GET /api/v1/authorization/roles/{roleId}` | `AUTHORIZATION.ROLE.READ` | — | Returns the role and its `ETag`. |
| Rename / describe | `PATCH /api/v1/authorization/roles/{roleId}` | `AUTHORIZATION.ROLE.UPDATE` | `If-Match` | Body `{roleName?, description?}`, at least one; `description: null` clears it. `200` + new `ETag`. Custom roles only. |
| Grant permission | `POST /api/v1/authorization/roles/{roleId}/permissions` | `AUTHORIZATION.PERMISSION.GRANT` | `If-Match` (the role's) | Body `{permissionId}`. Always `200`. |
| Revoke permission | `DELETE /api/v1/authorization/roles/{roleId}/permissions/{permissionId}` | `AUTHORIZATION.PERMISSION.REVOKE` | `If-Match` (the role's) | No body. Always `200`, never `204`. |
| Activate | `POST /api/v1/authorization/roles/{roleId}/activate` | `AUTHORIZATION.ROLE.UPDATE` | `If-Match` | No body. `200` + new `ETag`. |
| Deactivate | `POST /api/v1/authorization/roles/{roleId}/deactivate` | `AUTHORIZATION.ROLE.DEACTIVATE` | `If-Match` | No body. `200` + new `ETag`. |
| Pick permissions | `GET /api/v1/authorization/permissions?search=` | `AUTHORIZATION.PERMISSION.READ` | — | Paged catalogue (2.8.11). |
| Summary | `GET /api/v1/authorization/roles/{roleId}/configuration` | four PLATFORM read permissions | — | Counts of active permissions, rules, assignments and effective users. |

Every mutation that succeeds advances the role's `rowVersion` (and its `permissionVersion` for grants, revokes and activation). Always send the **latest** `ETag`: take it from the previous response rather than re-reading. No route here takes a query parameter.

### Create body

| Field | Rules |
| --- | --- |
| `roleCode` | Required. Upper-case code, `^[A-Z][A-Z0-9_]{0,99}$`. Must be unused by any role, active or not. |
| `roleName` | Required, 1–150 characters after trimming. |
| `description` | Optional, up to 500 characters, or `null`. |
| `roleCategory` | Required: `INTERNAL` or `EXTERNAL`. |

The server sets `roleOrigin: CUSTOM`, `status: ACTIVE`, `isProtected: false`, `permissionVersion: 1`. A new role grants nothing until permissions are granted to it. Any query parameter on these routes, or a body on activate, deactivate or the permission DELETE, returns `400 / 0001`. Create needs both custom-role switches on: check `features.customRoleCreationEnabled` in `GET /authorization/configuration` (2.8.11) and hide the button when it is `false`.

## Sequence: create and configure a custom role

```mermaid
sequenceDiagram
  autonumber
  actor A as Platform Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: New role: code, name, description, category, then Save
  FE->>FE: Generate ONE Idempotency-Key for this submission
  FE->>API: POST /authorization/roles {roleCode, roleName, description, roleCategory} + Idempotency-Key
  alt 201 Created
    API-->>FE: role + Location + ETag (v1)
    FE->>FE: Store the ETag
  else 409 / 2003
    API-->>FE: roleCode already used
  else 409 / 2022
    API-->>FE: Custom roles are switched off
  else 403 / 2009
    API-->>FE: Step-up MFA (2.8.28), retry with the SAME key
  else Network error, timeout, 5xx, 429
    FE->>API: Retry the IDENTICAL body with the SAME key
    API-->>FE: Original 201 replayed
  end

  A->>FE: Tick permissions, then Save
  FE->>API: GET /authorization/permissions?search=...&status=ACTIVE
  API-->>FE: 200 permissions + meta
  loop for each permission to grant, one at a time
    FE->>API: POST /authorization/roles/{roleId}/permissions {permissionId} + If-Match: stored ETag
    alt 200
      API-->>FE: {roleId, permissionId, rolePermissionId, status, permissionVersion, changed, roleRowVersion} + ETag (new)
      FE->>FE: Replace the stored ETag before the next call
    else 412 / 2014
      API-->>FE: Stale ETag: GET /roles/{roleId}, show the current state, retry
    else 422 / 2006
      API-->>FE: Permission unknown or inactive
    else 409 / 2015
      API-->>FE: Role is INACTIVE, activate it first
    end
  end
  FE->>API: GET /authorization/roles/{roleId}/configuration
  API-->>FE: 200 {role, activePermissionCount, activeRuleCount, activeAssignmentCount, effectiveUserCount, ...}
```

Grants are sequential by design: each one changes the ETag the next one must send. Do not fire them in parallel.

## Sequence: rename, deactivate, reactivate

```mermaid
sequenceDiagram
  autonumber
  actor A as Platform Admin
  participant FE as Frontend
  participant API as Backend API

  FE->>API: GET /authorization/roles/{roleId}
  API-->>FE: 200 role + ETag
  A->>FE: Edit name or description, then Save
  FE->>API: PATCH /authorization/roles/{roleId} {roleName?, description?} + If-Match
  alt 200
    API-->>FE: role + ETag (same values → 200, nothing changed)
  else 409 / 2004
    API-->>FE: System role: name and description can't be changed
  else 412 / 2014
    API-->>FE: Stale ETag, re-read and retry
  end

  A->>FE: Deactivate, then confirm
  FE->>API: POST /authorization/roles/{roleId}/deactivate + If-Match
  alt 200
    API-->>FE: role (INACTIVE) + ETag
    Note over API: Assignments, scopes and mappings are kept.<br/>Holders lose the role's grants at their next authorization check.
  else 409 / 2019
    API-->>FE: Protected role, or no administrator would keep platform access
  else 409 / 2015
    API-->>FE: Sales role whose holders still have reports
  end

  A->>FE: Activate
  FE->>API: POST /authorization/roles/{roleId}/activate + If-Match
  alt 200
    API-->>FE: role (ACTIVE) + ETag; permissionVersion advanced
  else 409 / 2022
    API-->>FE: Custom roles are switched off
  end
```

## Response handling

| Response | Frontend action |
| --- | --- |
| `201` (create) | Role created, `ACTIVE`, with no permissions yet. Keep the `ETag`. |
| `200` (any mutation) | Replace the stored `ETag` with the response header. `changed: false` on a grant or revoke means the mapping was already in that state. |
| `400 / 0001` | Field messages. Common causes: bad `roleCode` format, a `PATCH` with neither field, a body or query parameter the route doesn't take, a malformed `If-Match` or `Idempotency-Key`. |
| `403 / 2008` | Not permitted. This comes first, even for an unknown role id. |
| `403 / 2009` | Step-up MFA (2.8.28), then retry with the same headers. |
| `404 / 2002` | Role unknown. Return to the list. |
| `409 / 2003` | `roleCode` is taken by any role, including inactive ones. |
| `409 / 2004` | System roles can't be renamed or described. |
| `409 / 2015` | Grant: the role is `INACTIVE`. Deactivate: a Sales role whose holders still manage people. |
| `409 / 2019` | Protected role (`SUPER_ADMIN`) on activate, deactivate or grant (when the caller does not hold it); or the change would leave no administrator able to manage roles and permissions. On a revoke: also when the permission is one the protected role needs. |
| `409 / 2022` | Create or activate of a custom role, or a grant to a custom role, while the custom-role switches are off. A revoke is never blocked by them. |
| `409 / 2023` | Create: same `Idempotency-Key` with a different body. Use a new key. |
| `412 / 2014` | Stale `ETag`, also on a no-op. Re-read the role (`GET /roles/{roleId}`), show the admin what changed, retry. |
| `422 / 2006` | Unknown permission, or a grant of an inactive permission. |
| `428 / 2025` | `If-Match` or `Idempotency-Key` missing. This is a frontend bug. |
| `429 / 2021` | Wait `Retry-After`. By default writes allow 60 per IP and 20 per user per minute. |
| `503 / 2020` | Retry. Also the answer when the database can't take the lock the deactivate needs. |

## Rules to know

- **Deactivation doesn't remove anything.** Assignments, scopes and permission mappings stay; holders simply stop receiving the role's grants at their next authorization decision. Reactivating restores them. `/me/capabilities` (2.8.3) reflects the change on its next read.

- **Revoking a permission from a role** stops every holder from using it at their next authorization decision. It works on inactive roles and inactive permissions too.

- **Protected role.** `SUPER_ADMIN` can't be deactivated, and its anti-lockout permissions can't be revoked.

- **ETag discipline.** `If-Match` must be one strong ETag such as `"AAAAAAAAB9E="`: no `W/`, no list, no `*`. A stale value is `412 / 2014` even when the change would have been a no-op.

- **Idempotency-Key** applies to Create only. One key per submission; retries reuse it with an identical body; the server keeps the result for 24 hours.

- **Role names.** The bank roles are shown by display name (HR Admin, Tech Admin, Banking Leadership, Regional Manager, Branch Manager, Audit Viewer); their `roleCode` values are unchanged (2.8.11). Their names are system-role names and can't be edited here.
