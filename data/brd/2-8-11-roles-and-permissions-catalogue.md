---
pageId: "113115241"
title: "2.8.11. Roles and Permissions Catalogue"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:30:53.225Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113115241/2.8.11.+Roles+and+Permissions+Catalogue"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["authorization"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.11. Roles and Permissions Catalogue

> **Source:** verified against the repository code on 2026-12-07, commit `f42e3cd4` (merge of PR #201; detached HEAD on the current integration line).

## When this flow applies

An admin browses the platform's roles and the permissions mapped to each role. This flow is read-only. To create or change roles and their permissions, see 2.8.17. To change which permissions each Sales role holds in one screen, see 2.8.21.

- **Roles list and role detail:** require `AUTHORIZATION.ROLE.READ`.

- **A role's permissions tab, and the permissions catalogue:** also require `AUTHORIZATION.PERMISSION.READ`.

- **Role configuration summary:** requires `ROLE.READ`, `PERMISSION.READ`, `RULE.READ` and `ASSIGNMENT.READ`, each with PLATFORM scope.

- **Users holding a role:** requires `AUTHORIZATION.ASSIGNMENT.READ`.

None of these read permissions asks for step-up MFA. Use the capabilities map (2.8.3) to decide which tabs to show.

## Role names

There are 11 built-in (`SYSTEM`) roles. Show `roleName`, and use `roleCode` for logic. The bank (`EXTERNAL`) roles carry display names; their codes did not change:

| `roleCode` | `roleName` |
| --- | --- |
| `BANK_HR_HEAD` | HR Admin |
| `BANK_TECH_ADMIN` | Tech Admin |
| `BANK_BOARD_DIRECTOR` | Banking Leadership |
| `BANK_REGIONAL_MANAGER` | Regional Manager |
| `BANK_BRANCH_MANAGER` | Branch Manager |
| `BANK_AUDITOR` | Audit Viewer |

The internal roles are `SUPER_ADMIN` (Super Admin), `SALES_HEAD`, `SALES_MANAGER`, `SALES_EXECUTIVE` and `PLATFORM_SUPPORT`. Only `SUPER_ADMIN` is protected (`isProtected: true`).

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `GET /api/v1/authorization/configuration` | `AUTHORIZATION.ROLE.READ` | Enums and limits for filters: `roleCategories`, `roleOrigins`, `roleStatuses`, `assignmentStatuses`, `scopeTypes`, `scopeRules`, `httpAssignmentSourceTypes`, `features { customRoleCreationEnabled }`, `limits { pageDefault, pageMax, scopesPerAssignmentMax }`, `schemaVersion`. Options that are switched off are left out. No query parameters. |
| `GET /api/v1/authorization/roles` | `AUTHORIZATION.ROLE.READ` | Paged list (`meta`). |
| `GET /api/v1/authorization/roles/{roleId}` | `AUTHORIZATION.ROLE.READ` | One role, with an `ETag` header (needed for the edits in 2.8.17). An `INACTIVE` role is still readable. |
| `GET /api/v1/authorization/roles/{roleId}/permissions` | `AUTHORIZATION.ROLE.READ` **and** `AUTHORIZATION.PERMISSION.READ` | Paged list (`meta`). |
| `GET /api/v1/authorization/roles/{roleId}/configuration` | the four PLATFORM read permissions above | One-call summary of a role for a role detail screen: `role`, `activePermissionCount`, `activeRuleCount`, `activeAssignmentCount`, `effectiveUserCount`, `permissionsUrl`, `rulesUrl`, `usersUrl`, `evaluatedAt`. |
| `GET /api/v1/authorization/roles/{roleId}/users` | `AUTHORIZATION.ASSIGNMENT.READ` | Paged list of the role's assignments, one item per assignment: `userId`, `displayName`, `status`, `user`, `assignment`, `visibleScopes[]`, `effective`. Filters `status` and `effectiveOnly`. |
| `GET /api/v1/authorization/permissions` | `AUTHORIZATION.PERMISSION.READ` | Paged catalogue (`meta`). |
| `GET /api/v1/authorization/permissions/{permissionId}` | `AUTHORIZATION.PERMISSION.READ` | One permission. No `ETag`. |

## Sequence

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open "Roles"
  FE->>API: GET /authorization/configuration
  API-->>FE: 200 {roleCategories, roleOrigins, roleStatuses, scopeTypes, scopeRules, features, limits, ...}
  FE->>API: GET /authorization/roles?page=1&limit=20&search=&roleCategory=&roleOrigin=&status=ACTIVE&sort=roleCode
  API-->>FE: 200 [{roleId, roleCode, roleName, description, roleCategory, roleOrigin, status, isProtected, permissionVersion, rowVersion, createdAt, updatedAt}] + meta

  A->>FE: Open a role
  FE->>API: GET /authorization/roles/{roleId}
  alt 200
    API-->>FE: role + ETag header
  else 404 / 2002
    API-->>FE: Role not found (removed)
  end
  A->>FE: Permissions tab
  FE->>API: GET /authorization/roles/{roleId}/permissions?page=1&limit=20&status=ACTIVE&sort=permissionCode
  alt 200
    API-->>FE: [{rolePermissionId, roleId, permission {permissionCode, permissionName, resourceCode, actionCode, isSensitive, requiresStepUpMfa}, status, grantedAt, revokedAt, rowVersion}] + meta
  else 403 / 2008
    API-->>FE: Missing PERMISSION.READ, hide the tab
  end
  opt Users tab
    FE->>API: GET /authorization/roles/{roleId}/users?status=ACTIVE&effectiveOnly=true
    alt 200
      API-->>FE: [{userId, displayName, status, user, assignment, visibleScopes, effective}] + meta
    else 503 / 2020
      API-->>FE: Caller's grant is only tenant, region or branch scoped, or a dependency is down
    end
  end
```

## Query parameters

| API | Filters | Sort |
| --- | --- | --- |
| roles | `search` (code or name, 1–100 characters), `roleCategory` (INTERNAL / EXTERNAL), `roleOrigin` (SYSTEM / CUSTOM), `status` (ACTIVE default / INACTIVE) | `roleCode` (default) or `-roleCode` |
| roles/{id}/permissions | `status` (ACTIVE default / REVOKED) | `permissionCode` (default) or `-permissionCode` |
| roles/{id}/users | `status` (PENDING / ACTIVE default / REVOKED / EXPIRED), `effectiveOnly` (`true` / `false`, default `false`) | — |
| permissions | `search` (1–150 characters), `resourceCode`, `actionCode`, `isSensitive` and `requiresStepUpMfa` (`true` / `false`), `status` (ACTIVE default / INACTIVE) | `permissionCode` (default) or `-permissionCode` |

All lists take `page` and `limit` (1–100, default 20). Unknown or repeated parameters return `400 / 0001`.

## Response handling

| Response | Frontend action |
| --- | --- |
| `403 / 2008` | Not permitted. Hide the screen or tab. |
| `403 / 2009` | Recent MFA required. Not expected on these reads today (none of the read permissions asks for it). If it appears, run step-up MFA (2.8.28) and repeat the read. |
| `404 / 2002` | The role is gone. Return to the list. |
| `422 / 2006` | Unknown `permissionId` on Get Permission. |
| `400 / 0001` | Invalid filter, or a non-UUID `roleId` / `permissionId`. |
| `429 / 2021` | Wait `Retry-After`. |
| `503 / 2020` | Retry with backoff. Also returned by the role configuration summary when the database lacks snapshot isolation, and by the users-of-a-role list when the caller's only grant is tenant, region or branch scoped. |

Read limits: 120 per IP and 60 per user per minute.

## Notes

- **Not for the invite form.** To pick a role when inviting, use `/authorization/me/assignable-roles` (2.8.7), not this list.

- **A mapping is not anyone's access.** The permissions mapped to a role don't tell you what any particular user can do. For the signed-in user, use capabilities (2.8.3).

- **Keep the role's `ETag`.** Update, activate, deactivate, grant and revoke permission (2.8.17) all require it in `If-Match`. Read it from the `ETag` response header (the CORS config exposes it); you do not need conditional reads.
