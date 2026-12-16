---
pageId: "136708106"
title: "2.8.21. Capabilities: View and Change What Each Role Can Do"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:33:08.083Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/136708106/2.8.21.+Capabilities+View+and+Change+What+Each+Role+Can+Do"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["authorization"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.21. Capabilities: View and Change What Each Role Can Do

> **Source:** verified against the repository code on 2026-12-07, commit `f42e3cd4` (merge of PR #201; detached HEAD on the current integration line). The bulk save route is `PATCH /authorization/role-permissions` (`role-permission-batch.controller.ts`).

## When this flow applies

The **Capabilities** page (Sales menu, gear icon, under Audit Log). The Super Admin sees which permissions each Sales role holds, as a table of ticks and crosses, and in edit mode grants or revokes several permissions on several roles, then saves them all at once. The page layout and wording are in the Capabilities page specification; this page covers only which APIs to call.

The menu item appears for the Super Admin only (frontend privilege `capabilities:manage`). Reading needs the Authorization read permissions (`AUTHORIZATION.ROLE.READ`, `AUTHORIZATION.PERMISSION.READ`). Saving needs `AUTHORIZATION.PERMISSION.GRANT` when the save grants anything and `AUTHORIZATION.PERMISSION.REVOKE` when it revokes anything, both through a **PLATFORM**\-scoped grant and with **step-up MFA** (2.8.28).

## APIs used

| Step | API | Headers | Notes |
| --- | --- | --- | --- |
| Load roles | `GET /api/v1/authorization/roles?status=ACTIVE&page=&limit=` | — | Follow every page (`limit` 100). Keep the four Sales roles, in column order: `SUPER_ADMIN`, `SALES_HEAD`, `SALES_MANAGER`, `SALES_EXECUTIVE`. A role that does not exist or is inactive is left out. Keep each role's `roleId`, `rowVersion` and `isProtected`. |
| Load permissions | `GET /api/v1/authorization/permissions?status=ACTIVE` and the same with `status=INACTIVE` | — | Two reads, each followed page by page. Show both: an `INACTIVE` permission is greyed out and cannot be granted. Group the rows by the first segment of `permissionCode` (for example `USER.INVITE` is in `USER`). |
| Load grants | `GET /api/v1/authorization/roles/{roleId}/permissions?status=ACTIVE` | — | One read per Sales role, each followed page by page. A cell is a tick when the role has an ACTIVE mapping for that `permissionCode`. |
| Save | `PATCH /api/v1/authorization/role-permissions` (3.5.2.29) | none: do **not** send an `If-Match` header; each role's `ifMatch` is in the body | One all-or-nothing request for every changed cell. Answers `200` with `changedCount` and one entry per role. |

The load calls can run together (roles and both permission lists first, then the per-role grants). If any of them fails, show the error state for the whole table; do not show a table with missing ticks. Match roles by `roleCode`, not by display name.

### Save body

| Field | Rules |
| --- | --- |
| `roles[]` | 1 to 10 roles, each `roleId` at most once (any letter case counts as the same id). Only roles with a changed cell are sent. |
| `roles[].ifMatch` | The role's `rowVersion` from the load, in double quotes, for example `"AAAAAAAAB9E="`. One strong ETag; no `W/`, no list, no `*`. |
| `roles[].permissions[]` | 1 to 50 changes per role, each `permissionId` at most once per role. |
| `roles[].permissions[].granted` | `true` grants or reactivates, `false` revokes. |

Never send the **Super Admin** column. It is a protected role: the backend refuses a request that names it, as a whole (`409 / 2019`), and nothing is saved. Never send a change for an `INACTIVE` permission that grants it (`422 / 2006`). Any other property in the body, or any query parameter, is `400 / 0001`.

## Sequence: open the page and load the table

```mermaid
sequenceDiagram
  autonumber
  actor A as Super Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open Capabilities
  par Roles and permission catalogue
    FE->>API: GET /authorization/roles?status=ACTIVE (all pages)
    API-->>FE: 200 roles: roleId, roleCode, rowVersion, isProtected
  and
    FE->>API: GET /authorization/permissions?status=ACTIVE (all pages)
    API-->>FE: 200 permissions
  and
    FE->>API: GET /authorization/permissions?status=INACTIVE (all pages)
    API-->>FE: 200 permissions
  end
  FE->>FE: Keep the four Sales roles, in column order
  loop for each Sales role
    FE->>API: GET /authorization/roles/{roleId}/permissions?status=ACTIVE (all pages)
    API-->>FE: 200 mappings
  end
  FE->>FE: Build the table: rows = permissions by group, columns = roles, cell = tick or cross
  alt Any read fails
    API-->>FE: 403 / 2008, 503 / 2020, 401 / 1020 ...
    FE->>A: Error state for the whole table (see Response handling)
  end
```

## Sequence: edit and save

```mermaid
sequenceDiagram
  autonumber
  actor A as Super Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Edit capabilities, flip some cells
  FE->>FE: Keep a draft. Super Admin column and INACTIVE permissions cannot be flipped.
  A->>FE: Save changes (N)
  FE->>FE: Group the changed cells by role, each with ifMatch = quoted rowVersion
  FE->>API: PATCH /authorization/role-permissions {roles: [{roleId, ifMatch, permissions: [{permissionId, granted}]}]}
  alt 200
    API-->>FE: {changedCount, roles: [{roleId, permissionVersion, roleRowVersion, etag, changed, permissions: [...]}]}
    FE->>FE: Show "N changes saved" (changedCount), leave edit mode
  else 412 / 2014
    API-->>FE: A role changed since the page loaded. Nothing was saved.
    FE->>FE: Keep the draft, tell the admin, reload the table, let them review and save again
  else 403 / 2009
    API-->>FE: Recent MFA required. Nothing was saved.
    FE->>A: Run step-up MFA (2.8.28), keep the draft, then repeat the same save
  else 409 / 2019
    API-->>FE: A protected role was in the request, or no administrator would keep platform access. Nothing was saved.
  else 422 / 2006
    API-->>FE: A permission does not exist or is INACTIVE. Nothing was saved.
  end
  FE->>API: GET the table again (previous sequence)
  API-->>FE: Fresh ticks and fresh rowVersions
```

After every save, successful or not, read the table again so the screen shows what the server holds. Do not reuse the `etag` values from the save response to avoid the reload: the next save must carry the `rowVersion` of the roles as they are now, and the reload gives all of them in one go.

After step-up MFA, repeat the save unchanged (nothing was written by the refused call, so the `ifMatch` values are still valid). If the repeat answers `412 / 2014`, follow the 412 branch.

## Response handling

| Response | Frontend action |
| --- | --- |
| `200` (save) | Show `changedCount` as the number saved. `0` means every cell was already as asked: show "nothing changed". Reload the table. |
| `400 / 0001` | Frontend bug or over the limits: more than 10 roles, more than 50 changes for one role, a repeated id, a malformed `ifMatch`, or an unknown property. `data` lists the field messages. |
| `401 / 1020` | Refresh once and retry (2.8.4). |
| `403 / 2008` | Not permitted. On load, show "not permitted". On save, the admin lacks the grant or revoke permission the save needs. |
| `403 / 2009` | Step-up MFA needed (2.8.28). Keep the draft, complete step-up, repeat the save. |
| `404 / 2002` | A role no longer exists. Reload the table. |
| `409 / 2010` | The caller's authority could not be established for this change. Do not retry. |
| `409 / 2015` | A grant to an INACTIVE role. Reload; the role is no longer a usable column. |
| `409 / 2019` | A protected role (Super Admin) was in the request, or the save would leave no administrator able to manage roles and permissions. Remove the change and explain it. |
| `409 / 2022` | Custom-role permission assignment is switched off for a CUSTOM role in the request. |
| `412 / 2014` | Someone else changed one of these roles after the page loaded. Nothing was saved. Reload, show what changed, and let the admin save again. |
| `422 / 2006` | A permission does not exist, or a grant targets an INACTIVE permission. Reload. |
| `429 / 2021` | Wait `Retry-After` seconds, then save again. |
| `503 / 2020` | Authorization state is unavailable. Retry with backoff; the draft is kept. |

When one request has several errors, the backend answers with the first in this order: authority (2008, 2009, 2010), any unknown permission (2006), then per role in id order: unknown role (2002), stale `ifMatch` (2014), protected role (2019), INACTIVE role (2015), custom-role switch off (2022), INACTIVE permission on a grant (2006), and last the survivor check (2019). Any refusal rolls the whole request back.

## Rules to know

- **All or nothing.** Either every change in the save lands, or none does. There is no partial success, so the draft stays intact on any error.

- **Versioning per role.** Each role in the body carries its own `ifMatch`. A role with real changes advances its version once, however many of its cells changed. A role with no real change keeps its version, but its `ifMatch` is still checked.

- **Ids are case-insensitive.** The backend treats the same id in two letter cases as one id and answers with lower-case role ids. Compare ids in lower case on the frontend.

- **Effect is immediate.** A change takes effect at each holder's next authorization decision, with no logout. `GET /authorization/me/capabilities` (2.8.3) shows it on its next read. No session is revoked.

- **Audit.** Each changed cell writes one audit event (`PERMISSION_GRANTED`, `PERMISSION_REACTIVATED` or `PERMISSION_REVOKED`), visible in the Audit Log (2.8.20). A save that changes nothing writes none.

- **Single-cell routes still exist.** Grant and revoke one permission at a time are in 2.8.17 (they take the `If-Match` header). Use the bulk save for the Capabilities page.

## Known gaps

- **Restore original has no backend API.** The Capabilities specification describes it, but no Authorization route restores the seeded grants (checked again against the controllers on 2026-12-07). The frontend removed the Restore original button for this reason (commit 570e809). The service function that posts to `/authorization/role-capabilities/reset` and its in-memory mock endpoint are still in the code, but nothing on the page calls them. Treat it as not yet available to integrate; the button comes back once the backend has a route.

- **No matrix version, no "New" tag, no custom-change count.** The backend has no such fields, so the frontend leaves them empty. The "New" tag on a newly added permission cannot be driven from the API yet.

- **Limit of 50 changes per role.** The catalogue can hold more than 50 permissions. A save that changes more than 50 cells for one role is refused with `400 / 0001`. The frontend does not split such a save yet.

- **Error handling is generic today.** The frontend shows the server's message for any failed save. The specific handling in the table above (reload on `412 / 2014`, step-up MFA on `403 / 2009`) is the behaviour to build.

- **Banking tab.** It shows "coming soon" and calls nothing. The bank (EXTERNAL) roles exist as built-in roles (HR Admin, Tech Admin, Banking Leadership, Regional Manager, Branch Manager, Audit Viewer), and the same bulk route can edit them; this screen does not use it for them yet.
