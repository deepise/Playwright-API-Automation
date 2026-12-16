---
pageId: "165314582"
title: "2.8.30. Departments: List, Create, Edit, Activate and Map Roles"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-12-07T16:34:07.505Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/165314582/2.8.30.+Departments+List+Create+Edit+Activate+and+Map+Roles"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["users"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.30. Departments: List, Create, Edit, Activate and Map Roles

**Source.** Verified against the repository code on 2026-12-07 (commit `f42e3cd4`, `dev` line). For exact fields use Swagger. If this page and the API disagree, the API is right.

## When this flow applies

The Super Admin's **Departments** screen (metadata administration): list the Department catalogue, create a Department, rename it, deactivate and reactivate it, and choose which roles map to it (and which role defaults to which Department). The same catalogue feeds the **Department picker** of the Invite User form (2.8.7) through `List Eligible Departments`. Users cannot change their Department by editing (2.8.13).

Every catalogue route needs a current effective PLATFORM `SUPER_ADMIN` assignment **and** the route's permission. Anyone else gets `403 / 2008`. Show the screen and each button from `GET /authorization/me/capabilities` (2.8.3):

| Action | Permission |
| --- | --- |
| List, Get, List role mappings | `USER_MANAGEMENT.DEPARTMENT.READ` |
| Create | `USER_MANAGEMENT.DEPARTMENT.CREATE` |
| Edit, Activate, Deactivate | `USER_MANAGEMENT.DEPARTMENT.UPDATE` |
| Replace role mappings | `USER_MANAGEMENT.DEPARTMENT_MAPPING.UPDATE` |

Every write also needs **fresh MFA**: it answers `403 / 2009` otherwise. See **2.8.28** (Step-up MFA) for how to get it, then repeat the call. Reads never ask for it.

## APIs used

All routes are under `/api/v1/users/departments`, need `Authorization: Bearer <token>`, and are never cached. They do not use the refresh cookie, so `credentials: 'include'` is not needed.

| # | API | Headers | Purpose |
| --- | --- | --- | --- |
| 1 | `GET /users/departments` |  | The catalogue page. Query: `status` (`ACTIVE` default, or `INACTIVE`; there is no "all"), `search` (1 to 100 characters, literal, in name or code), `sort` (`name` default, `-name`, `code`, `-code`), `page`, `limit` (1 to 100, default 20). Returns `meta`. No ETag. |
| 2 | `GET /users/departments/{departmentId}` | response `ETag` | One Department, active or inactive. The `ETag` covers the Department **and its role mappings**. |
| 3 | `POST /users/departments` | `Idempotency-Key` | Create. Body `{departmentCode, name, description?}`. Answers `201` with the new `ETag`. |
| 4 | `PATCH /users/departments/{departmentId}` | `If-Match` | Edit name and/or description. |
| 5 | `POST /users/departments/{departmentId}/activate` | `If-Match` | Make an inactive Department selectable again. No body. |
| 6 | `POST /users/departments/{departmentId}/deactivate` | `If-Match` | Stop new selections. No body. |
| 7 | `GET /users/departments/{departmentId}/role-mappings` | response `ETag` | The roles mapped to a Department. Query: `status` (`ACTIVE` default or `INACTIVE`), `page`, `limit`. Returns `meta`. |
| 8 | `PUT /users/departments/{departmentId}/role-mappings` | `If-Match` | Replace the complete set of ACTIVE mappings. Body `{mappings: [{roleId, isDefault}]}`, at most 100. |
| 9 | `GET /users/eligible-departments?roleIds=...` |  | The Department picker of the invite form (see below). Needs `USER.INVITE`, not the Department permissions. |

A `Department` object is `{departmentId, departmentCode, name, description, status, createdAt, updatedAt, rowVersion}`. `status` is `ACTIVE` or `INACTIVE`; `description` may be `null`. A mapping is `{mappingId, roleId, roleCode, roleName, isDefault, status, rowVersion}`.

### Headers and the ETag

- Read the response `ETag` (it is quoted) from Get, List Role Mappings, and from every write. Send it back **as it is, quotes included,** in `If-Match` on routes 4, 5, 6 and 8. Use the **Department's** ETag for the mapping replacement, never a mapping's own `rowVersion`.

- Missing `If-Match` or `Idempotency-Key` is `428 / 3017` (a frontend bug). A weak, listed or malformed `If-Match`, or a malformed key, is `400 / 0001`. A stale `If-Match` is `412 / 3016`, even when the change would have done nothing.

- The `Idempotency-Key` on Create uses letters, digits and `. _ : -`, 1 to 100 characters. One new key per submission; on a network error, timeout or 5xx resend the **same body with the same key** and you get the original `201` and ETag back. The same key with another body is `409 / 3021`. Note these Department codes differ from the Authorization ones in the common rules (`428 / 2025`, `409 / 2023`, `412 / 2014`).

- Edit, Activate, Deactivate and Replace return the Department's **new** ETag. Use it for the next write instead of re-reading. A change to the mappings also advances the ETag, so an open rename dialog can go stale (`412 / 3016`).

## Sequence: the catalogue

```mermaid
sequenceDiagram
  autonumber
  actor A as Super Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open Departments
  FE->>API: GET /users/departments?status=ACTIVE&sort=name&page=1&limit=20
  alt 200
    API-->>FE: data[Department] + meta{page, limit, total}
  else 403 / 2008
    API-->>FE: Not a Super Admin or no DEPARTMENT.READ: hide the screen
  else 400 / 0001
    API-->>FE: Bad, repeated or unknown query parameter
  else 429 / 3020
    API-->>FE: Wait Retry-After
  else 503 / 3019 or 503 / 2020
    API-->>FE: Retry later. Do not show an empty list
  end
  A->>FE: Switch to the Inactive tab
  FE->>API: GET /users/departments?status=INACTIVE

  A->>FE: Click Add Department, fill code, name, description
  FE->>API: POST /users/departments {departmentCode, name, description?} + Idempotency-Key
  alt 201
    API-->>FE: Department (ACTIVE) + ETag. Add the row
  else 403 / 2009
    API-->>FE: Step-up (2.8.28), then resend the same body with the same key
  else 409 / 3014
    API-->>FE: This code is already used by a Department (even an inactive one): choose another
  else 409 / 3021
    API-->>FE: The key was used for a different body: use a new key
  else 400 / 0001
    API-->>FE: Show data[]: bad code, empty name, text too long, unknown or server-owned field
  end

  A->>FE: Open a Department
  FE->>API: GET /users/departments/{departmentId}
  alt 200
    API-->>FE: Department + ETag
  else 404 / 3013
    API-->>FE: Unknown Department: refresh the list
  end

  A->>FE: Rename or edit the description, Save
  FE->>API: PATCH /users/departments/{departmentId} {name?, description?} + If-Match
  alt 200
    API-->>FE: Department + new ETag
  else 412 / 3016
    API-->>FE: Changed since you opened it: re-read and retry
  else 403 / 2009
    API-->>FE: Step-up (2.8.28), then save again
  else 400 / 0001
    API-->>FE: Neither name nor description sent, or a bad value
  end

  A->>FE: Deactivate (or Activate)
  FE->>API: POST /users/departments/{departmentId}/deactivate + If-Match
  alt 200
    API-->>FE: Department status INACTIVE + new ETag
  else 409 / 3018
    API-->>FE: SALES can never be deactivated: disable the button for SALES
  else 412 / 3016
    API-->>FE: Stale: re-read and retry
  end
```

### Create and Edit rules

- `departmentCode`: 2 to 40 characters, capital letters, digits and underscore, starting with a letter (`^[A-Z][A-Z0-9_]{1,39}$`). It is **never changed after creation** and is never converted to capitals for you: validate in the form. Two Departments cannot share a code (`409 / 3014`), including an inactive one.

- `name`: trimmed, 1 to 100 characters. `description`: trimmed, up to 500 characters; blank or `null` means none. Names are not required to be unique; only the code is.

- **Edit** changes only `name` and `description`; send at least one. `description: null` clears it. `name` cannot be `null`. Sending a code, status, mappings or any other field is `400 / 0001`. An update with the same values returns `200` without a change (and still needs the current ETag).

- **Create** makes an ACTIVE Department with **no role mappings and no users**. Map roles to it next (below); until then it can be picked for no role.

- **Deactivate** only stops *new* selections. Existing users, their profiles and the mappings stay as they are; the Department is still shown on users who have it. **SALES can never be deactivated** (`409 / 3018`). Deactivating an inactive Department, or activating an active one, returns `200` without a change.

- **Activate** does not touch mappings: mappings that were INACTIVE stay INACTIVE.

## Sequence: role mappings

```mermaid
sequenceDiagram
  autonumber
  actor A as Super Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open Role mappings of a Department
  FE->>API: GET /users/departments/{departmentId}/role-mappings?status=ACTIVE
  API-->>FE: data[mapping] + meta + ETag of the Department
  FE->>API: GET /authorization/roles (the roles to offer)
  A->>FE: Tick roles, choose which are the default for this Department, Save
  FE->>API: PUT /users/departments/{departmentId}/role-mappings {mappings: [{roleId, isDefault}, ...]} + If-Match
  alt 200
    API-->>FE: {departmentId, rowVersion, activeMappings[]} + new ETag
  else 403 / 2009
    API-->>FE: Step-up (2.8.28), then save again
  else 412 / 3016
    API-->>FE: The Department or its mappings changed (maybe a default moved from or to another Department): re-read and retry
  else 409 / 3018
    API-->>FE: Not allowed: the three Sales roles must stay as defaults of SALES and can map nowhere else, or a default was set on an INACTIVE Department
  else 400 / 0001
    API-->>FE: A role is listed twice, unknown, inactive or SUPER_ADMIN, isDefault is not true or false, or more than 100 mappings
  else 404 / 3013
    API-->>FE: Unknown Department
  end
```

### Mapping rules

- **Replace means the whole list.** Send every role that should be ACTIVE. Roles you leave out become INACTIVE and lose their default flag; listed roles are kept or reactivated; new roles are added. Always start from the latest List Role Mappings result.

- Every `roleId` must be an ACTIVE role other than `SUPER_ADMIN`, listed once. Otherwise `400 / 0001`.

- **A role has at most one default Department.** Setting `isDefault: true` moves that role's default from whichever Department had it. That other Department's ETag also changes, so refresh any open copy of it.

- **SALES is protected.** The three fixed Sales roles (Sales Head, Sales Manager, Sales Executive) must stay listed on SALES as defaults, and they may not be mapped to any other Department. Other roles may be mapped to SALES. The picker should lock those rows.

- A default cannot be set on an INACTIVE Department (`409 / 3018`). Replacing the mappings of an inactive Department is otherwise allowed.

- An identical replacement returns `200` and changes nothing (the ETag is still checked first).

## The Department picker in the invite and edit forms

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin with USER.INVITE
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Pick a role in the Invite User form
  FE->>API: GET /users/eligible-departments?roleIds={roleId}[,{roleId}...]&page=1&limit=20
  alt 200 selectionMode FIXED
    API-->>FE: items[SALES], fixedDepartmentId. Show SALES read-only
  else 200 selectionMode SELECTABLE
    API-->>FE: items[{departmentId, departmentCode, name, applicableRoleIds}], defaultDepartmentId or null, meta.total
    FE->>FE: Preselect defaultDepartmentId when it is not null, otherwise make the admin choose
  else 400 / 0001
    API-->>FE: roleIds repeated or malformed, two Sales positions or a Sales position with another role, or a bank role without tenantId
  else 403 / 2008
    API-->>FE: No USER.INVITE, or a role is SUPER_ADMIN, unknown, inactive or not one you may invite
  else 429 / 3011
    API-->>FE: Wait Retry-After
  else 503 / 3010 or 503 / 2020
    API-->>FE: Retry later. Never offer an empty list as the answer
  end
  A->>FE: Send
  FE->>API: POST /identity/invitations {..., departmentId, assignments[...]} (2.8.7)
  alt 422 / 3015
    API-->>FE: The Department is inactive or not mapped to the roles: reload the picker
  end
```

- `roleIds` is a comma-separated list of 1 to 20 distinct role UUIDs. Call it again whenever the chosen roles change.

- **FIXED**: any plan with a Sales Head, Manager or Executive. The Department is SALES and the field is read-only. `fixedDepartmentId` is its id.

- **SELECTABLE**: any other internal role plan. The options are the ACTIVE Departments that have an ACTIVE mapping for at least one of the chosen roles; each option lists the chosen roles that make it eligible (`applicableRoleIds`). `defaultDepartmentId` is set only when exactly one Department is the unambiguous default across all candidates, otherwise `null`. `fixedDepartmentId`, `defaultDepartmentId` and `meta.total` describe every candidate, even those outside the returned page. An empty list means no Department is mapped to those roles: tell the admin to ask a Super Admin to map one here.

- A bank role plan needs `tenantId` and currently answers `503 / 3010`; bank screens are not covered here.

- **The Send call revalidates** the choice: an ineligible Department is `422 / 3015`.

- **Edit User has no Department picker.** The Department is read-only there: `edit-options` returns only `fixedDepartment` (SALES) for display, and `PATCH /users/{userId}` refuses `departmentId` (2.8.13).

## Response handling

| HTTP / appCode | Where | What the UI does |
| --- | --- | --- |
| `401 / 1020` | any | Refresh the token once and retry (2.8.4). |
| `403 / 2008` | any | Not a Super Admin, or the permission is missing. Hide the screen or button. |
| `403 / 2009` | every write | Fresh MFA needed. Step-up (2.8.28), then repeat (same `Idempotency-Key` for Create). |
| `400 / 0001` | any | Show the `data[]` messages. Includes malformed `If-Match` or key, empty edit, bad role in the mappings. |
| `404 / 3013` | routes 2, 4 to 8 | Unknown Department (only answered to a permitted caller). Refresh the list. |
| `409 / 3014` | create | Code already used. Ask for another code. |
| `409 / 3018` | deactivate, replace mappings | Department policy: SALES protected, fixed Sales mappings, or a default on an inactive Department. The message is fixed and does not say which; the UI should prevent these by locking the rows. |
| `409 / 3021` | create | Key reused for another body. Use a new key. |
| `412 / 3016` | 4, 5, 6, 8 | Stale. Re-read (route 2 or 7), show what changed, retry with the new ETag. |
| `428 / 3017` | 3, 4, 5, 6, 8 | Header missing: frontend bug. |
| `429 / 3020` | routes 1 to 8 | Wait `Retry-After`. Reads and writes have separate budgets per route. |
| `429 / 3011`, `503 / 3010` | route 9 | Debounce or retry later. |
| `503 / 3019` | routes 1 to 8 | Catalogue unavailable. Retry with backoff. Nothing was changed. |
| `503 / 2020`, `503 / 1073` | any | Retry with backoff. Do not sign the user out. |
| `422 / 3015` | Send invitation | Department not eligible: reload the picker. |

## Rules to know

- Department is read-only on every user: it is chosen once, at invitation. Deactivating or remapping a Department never moves existing users.

- Every Department change is audited (2.8.20): `DEPARTMENT_CREATED`, `DEPARTMENT_UPDATED`, `DEPARTMENT_ACTIVATED`, `DEPARTMENT_DEACTIVATED`, `DEPARTMENT_ROLE_MAPPING_UPDATED`, `DEPARTMENT_ROLE_DEFAULT_CHANGED`, and `DEPARTMENT_CHANGE_REFUSED` for the two protected Sales rules. A change that is a no-op writes nothing.

- Do not cache the list: another Super Admin may have changed it. Use the ETag to detect it.
