---
pageId: "136871937"
title: "3.5.2.29. Update Role Permissions API Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-30T09:14:21.866Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/136871937/3.5.2.29.+Update+Role+Permissions+API+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.29. Update Role Permissions API Specification

> **Info**
>
> Specifies the behavior implemented on branch `feat/capabilities` (2026-10-30

## Contract choices

| # | Choice |
| --- | --- |
| 1 | Limits: at most 10 roles per request and 50 permission changes per role (500 mapping changes in one transaction, inside the 15 s transaction timeout). |
| 2 | `ifMatch` travels in the request body, one strong ETag per role, instead of an `If-Match` header (one header cannot name several roles). Malformed is `400 / 0001`, stale is `412 / 2014`. |
| 3 | Error order when one request has several errors is the processing order below. The single routes differ: grant is 2002, If-Match, 2015, 2006, 2019, 2022; revoke is 2002, 2006, If-Match. |
| 4 | Role and permission ids are compared and locked in lower case (SQL Server treats both spellings as one id). A request that repeats an id in another letter case is `400 / 0001`, and the response echoes lower-case role ids. |
| 5 | Status in the 3.5.0 index: BUILT, listed in the 3.5.2 module table and counted in the totals. |

## Purpose

Grants and revokes several permissions on several roles in one all-or-nothing request. It is the bulk form of 3.5.2.10 Grant Permission to Role and 3.5.2.11 Revoke Permission from Role and reuses their rules per mapping and per role. It does not revoke Identity sessions or touch credential versions.

## Route

`PATCH /api/v1/authorization/role-permissions`. Exposure: as the other 3.5.2 routes. Every query parameter is refused (`400 / 0001`). Response header `Cache-Control: no-store`.

## Authority

PLATFORM-scoped `AUTHORIZATION.PERMISSION.GRANT` when the request grants anything, then `AUTHORIZATION.PERMISSION.REVOKE` when it revokes anything (`403 / 2008`; `403 / 2009` for stale MFA; `409 / 2010`). Decided before the body is examined beyond its shape.

## Request body

| Field | Rule |
| --- | --- |
| `roles[]` | 1 to 10 items; each `roleId` at most once |
| `roles[].roleId` | UUID; compared case-insensitively |
| `roles[].ifMatch` | One strong ETag, 1 to 64 characters, exactly as in an `If-Match` header |
| `roles[].permissions[]` | 1 to 50 items; each `permissionId` at most once per role (compared case-insensitively) |
| `roles[].permissions[].permissionId` | UUID |
| `roles[].permissions[].granted` | Boolean: `true` grants or reactivates, `false` revokes |

Any other property is `400 / 0001`.

## Processing, in this order

1. Body validation (`400 / 0001`). Ids are then taken in lower case.

2. Authority (`2008`, `2009`, `2010`), grant first, then revoke.

3. Every named permission must exist (`422 / 2006`); they are read together before the transaction.

4. One transaction. If any revocation is of an anti-lockout permission, the protected-administration gate is taken first.

5. Roles are processed in plain character order of their lower-case ids, so concurrent requests lock alike. For each role, in this order: unknown role (`404 / 2002`); stale `ifMatch` (`412 / 2014`); protected role (`409 / 2019`, refused whole, use 3.5.2.10 / 3.5.2.11); a grant to an INACTIVE role (`409 / 2015`); a grant to a CUSTOM role while custom roles or custom-role permission assignment are off (`409 / 2022`); then each change in request order, where a grant of an INACTIVE permission is `422 / 2006`. A revocation is never blocked by an INACTIVE role or permission.

6. An ACTIVE mapping asked to be granted, and a REVOKED or absent one asked to be revoked, is `changed=false` and writes nothing. A role with any real change advances `permissionVersion` once by compare-and-set on its row version (a lost compare-and-set is `412 / 2014`). A role with no change keeps its version, after its `ifMatch` is checked again.

7. After all roles, if an anti-lockout permission was revoked, the survivor check runs; no survivor is `409 / 2019`.

Any refusal rolls the whole request back.

## Response 200

`changedCount` (mappings changed in all) and `roles[]` in request order: `roleId` (lower case), `permissionVersion`, `roleRowVersion`, `etag` (the next `ifMatch` for that role), `changed`, and `permissions[]` with `permissionId`, `rolePermissionId` (null for a revoke of a pair never granted), `status`, `changed`.

## Audit

One `PERMISSION_GRANTED`, `PERMISSION_REACTIVATED` or `PERMISSION_REVOKED` (SUCCESS) per changed mapping, in the same transaction, same shape as the single routes. A no-op or a refusal writes nothing.

## Rate limit and availability

Counts against the Authorization write quotas (`429 / 2021`, with `Retry-After`). Unreachable state is `503 / 2020`.

## Client note

A protected role (SUPER\_ADMIN) is refused whole with `409 / 2019`, so the Capabilities page must leave the Super Admin column out of a Save.

## Implementation status

Implemented on `feat/capabilities` (backend PR pending merge). The GitHub CI `check` job (unit, integration and e2e suites) passed on the PR; the local fresh-database gate is pending. Listed as BUILT in the 3.5.2 table of 3.5.0, and catalogued in the 3.5.2 API index.
