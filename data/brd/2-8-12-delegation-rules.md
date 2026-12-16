---
pageId: "113344577"
title: "2.8.12. Delegation Rules"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-12-07T16:31:11.608Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/113344577/2.8.12.+Delegation+Rules"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["authorization"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.12. Delegation Rules

> **Source:** verified against the repository code on 2026-12-07, commit `f42e3cd4` (merge of PR #201; detached HEAD on the current integration line).

## When this flow applies

A platform administrator views and creates **delegation rules**. A rule says which role (the *assigner*) may assign which other role (the *target*), and within what scope rule.

Rules are platform configuration. Only users whose `AUTHORIZATION.RULE.READ` or `AUTHORIZATION.RULE.UPDATE` grant has a **PLATFORM** scope can use these APIs. Someone holding the permission with a tenant scope gets `403 / 2008`. Creating and revoking a rule need `RULE.UPDATE` and **step-up MFA** (see "Step-up MFA" below).

## APIs used

| API | Auth | Notes |
| --- | --- | --- |
| `GET /api/v1/authorization/roles` | `AUTHORIZATION.ROLE.READ` | Role names for display and pickers |
| `GET /api/v1/authorization/role-assignment-rules` | `RULE.READ` (PLATFORM) | Paged list (`meta`). Filters: `assignerRoleId`, `targetRoleId`, `scopeRule`, `status` (ACTIVE default / REVOKED), `sort` `createdAt` (default) or `-createdAt`. An unknown role id simply matches nothing. |
| `GET /api/v1/authorization/role-assignment-rules/{ruleId}` | `RULE.READ` (PLATFORM) | Returns an `ETag` |
| `POST /api/v1/authorization/role-assignment-rules` | `RULE.UPDATE` (PLATFORM) + step-up | **`Idempotency-Key` header required** (no `If-Match`). Body: `{assignerRoleId, targetRoleId, scopeRule}`. Both roles must be `ACTIVE`. |
| `POST /api/v1/authorization/role-assignment-rules/{ruleId}/revoke` | `RULE.UPDATE` (PLATFORM) + step-up | **`If-Match` header required** (the rule's `ETag`; no `Idempotency-Key`). Body: `{reason}`. See 2.8.18. |

Possible `scopeRule` values are `ANY_SCOPE`, `WITHIN_ASSIGNED_SCOPE`, `SAME_TENANT`, `SAME_SCOPE` and `CHILD_SCOPE`. Load them from `GET /authorization/configuration` rather than hard-coding them.

A rule is returned as `{ruleId, assignerRoleId, targetRoleId, scopeRule, status, createdAt, revokedAt, revokeReason, rowVersion}`.

## Step-up MFA

Create and revoke need a recent MFA check. If the answer is `403 / 2009`, run step-up MFA (2.8.28: `POST /identity/step-up/mfa/challenge`, then `POST /identity/step-up/mfa/verify`). The same access token keeps working. Then repeat the original request unchanged: the same `Idempotency-Key` for create, the same `If-Match` for revoke. Nothing was written by the refused call.

## Sequence: list and view

```mermaid
sequenceDiagram
  autonumber
  actor A as Platform Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open "Delegation rules"
  par
    FE->>API: GET /authorization/roles?limit=100
    API-->>FE: 200 roles (for names)
  and
    FE->>API: GET /authorization/role-assignment-rules?status=ACTIVE&assignerRoleId=&targetRoleId=&scopeRule=&sort=createdAt
    API-->>FE: 200 [{ruleId, assignerRoleId, targetRoleId, scopeRule, status, createdAt, revokedAt, revokeReason, rowVersion}] + meta
  end
  A->>FE: Open a rule
  FE->>API: GET /authorization/role-assignment-rules/{ruleId}
  alt 200
    API-->>FE: rule + ETag header
  else 404 / 2013
    API-->>FE: Rule not found or not available
  else 403 / 2008
    API-->>FE: Not a PLATFORM rule admin, hide the screen
  end
```

## Sequence: create a rule

```mermaid
sequenceDiagram
  autonumber
  actor A as Platform Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Pick assigner role, target role, scope rule, then Save
  FE->>FE: Generate ONE Idempotency-Key (crypto.randomUUID()) for this submission
  FE->>API: POST /authorization/role-assignment-rules {assignerRoleId, targetRoleId, scopeRule} + Idempotency-Key
  alt 201 Created
    API-->>FE: new rule + Location + ETag
    FE-->>A: "Rule created"
  else 200 OK
    API-->>FE: previously revoked rule REACTIVATED (same ruleId)
    FE-->>A: "Rule reactivated"
  else 409 / 2018
    API-->>FE: Equivalent rule already ACTIVE, link to it
  else 409 / 2019
    API-->>FE: Target role is protected (e.g. SUPER_ADMIN)
  else 404 / 2002
    API-->>FE: Assigner or target role unknown or not ACTIVE
  else 403 / 2009
    API-->>FE: Step-up MFA (2.8.28), then retry with the SAME key
  else Network error, timeout, 5xx, 429
    FE->>API: Retry the IDENTICAL body with the SAME Idempotency-Key
    API-->>FE: Original result replayed (no duplicate rule)
  else 409 / 2023
    API-->>FE: Same key used for a different body, mint a new key
  end
```

## Response handling

| Response | Frontend action |
| --- | --- |
| `201` | Rule created. Keep `Location` and `ETag`. |
| `200` | An earlier revoked rule was reactivated. Show a different message from "created". |
| `400 / 0001` | Bad body, a query parameter on create, or a malformed `Idempotency-Key` (1–100 characters of letters, digits, `. _ : -`). |
| `404 / 2013` | The rule is unknown or not available. Return to the list. |
| `409 / 2018` | The rule is already active. |
| `409 / 2019` | A protected role cannot be the target. |
| `404 / 2002` | The assigner or target role is unknown or not `ACTIVE`. Refresh the role pickers. |
| `409 / 2023` | The body changed but the key was reused. Generate a new key. |
| `428 / 2025` | The `Idempotency-Key` header is missing. This is a frontend bug. |
| `403 / 2008` | The user is not a PLATFORM rule admin. |
| `403 / 2009` | Step-up MFA needed (2.8.28). Then retry with the same key. |
| `429 / 2021`, `503 / 2020` | Retry with the same key and body. For 429, wait the number of seconds in the `Retry-After` header first. |

## Idempotency-Key rules

- **One key per submission.** Create the key when the user presses Save and keep it in the form state.

- **Retries reuse the key.** On a network error, timeout, 5xx or 429, resend the **same** body with the **same** key. The backend returns the original response and never creates a duplicate. It keeps that record for 24 hours.

- **A changed body needs a new key.**

## Notes

- **No edit.** A rule's fields can't be changed. To change a rule, revoke it (2.8.18) and create the new one. Revoking a rule removes a future delegation path only: assignments already made under it are untouched.

- **Same-role rules** are allowed for roles that are not protected, for example Bank HR Head (shown as "HR Admin") to the same role.

- **No rule may target a protected role** (`SUPER_ADMIN`), so a rule can never delegate it.
