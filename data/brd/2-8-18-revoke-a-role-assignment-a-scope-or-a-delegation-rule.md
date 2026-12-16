---
pageId: "117178388"
title: "2.8.18. Revoke a Role Assignment, a Scope or a Delegation Rule"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-12-07T16:32:41.893Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117178388/2.8.18.+Revoke+a+Role+Assignment+a+Scope+or+a+Delegation+Rule"
parentId: "113115221"
rootPageId: "113115221"
depth: 1
ancestors: ["2.8. API Integration Flow"]
modules: ["authorization"]
fetchedAt: "2026-12-15T11:47:40.746Z"
source: confluence-rest
---

# 2.8.18. Revoke a Role Assignment, a Scope or a Delegation Rule

> **Source:** verified against the repository code on 2026-12-07, commit `f42e3cd4` (merge of PR #201; detached HEAD on the current integration line).

## When this flow applies

An admin takes authority away:

- **Revoke an assignment**: the user loses the role entirely. Every active scope on it ends too.

- **Revoke one scope**: the role stays, but no longer applies in that area.

- **Revoke a delegation rule**: a platform admin removes a future delegation path. Assignments already made under the rule are untouched.

All three are `POST ... /revoke` with a `reason`, need **step-up MFA**, and use optimistic concurrency: send the resource's current `ETag` in the `If-Match` header. None of them needs an `Idempotency-Key`, and none needs a delegation rule. If a call answers `403 / 2009`, run step-up MFA (2.8.28) and repeat the same request with the same `If-Match`.

## APIs used

| API | Permission | `If-Match` is the ETag of | Allowed `reason` values |
| --- | --- | --- | --- |
| `POST /api/v1/authorization/role-assignments/{assignmentId}/revoke` | `AUTHORIZATION.ASSIGNMENT.REVOKE`, covering every active scope of the assignment (PLATFORM if it has none) | the **assignment** | `ADMIN_REMOVED`, `ROLE_CHANGED`, `SCOPE_CHANGED`, `USER_TRANSFERRED`, `EMPLOYMENT_CHANGED`, `SECURITY_POLICY`, `SUPERSEDED` |
| `POST /api/v1/authorization/role-assignments/{assignmentId}/scopes/{scopeId}/revoke` | `AUTHORIZATION.SCOPE.UPDATE`, covering that scope | the **scope** (its `rowVersion` from the scope list), not the parent | `ADMIN_REMOVED`, `USER_TRANSFERRED`, `ROLE_CHANGED`, `RESPONSIBILITY_CHANGED`, `ORGANIZATION_CHANGED`, `TEMPORARY_COVERAGE_ENDED`, `SECURITY_POLICY`, `SUPERSEDED` |
| `POST /api/v1/authorization/role-assignment-rules/{ruleId}/revoke` | `AUTHORIZATION.RULE.UPDATE` (PLATFORM) | the **rule** | `ADMIN_REMOVED`, `SECURITY_POLICY`, `SUPERSEDED` |

Body: `{ "reason": "<one of the values above>" }`. Any other value, including `INVITATION_CANCELLED`, is `400 / 0001`. Query parameters are refused with `400 / 0001`.

All three answer `200` with the revoked resource and its new `ETag`. Revoking something already revoked also answers `200` with the stored values, as long as the `ETag` is current.

Where to get the ETag: `GET /role-assignments/{assignmentId}` (2.8.15), the scope's `rowVersion` from `GET /role-assignments/{assignmentId}/scopes` wrapped in quotes, and `GET /role-assignment-rules/{ruleId}` (2.8.12).

## Sequence

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant FE as Frontend
  participant API as Backend API

  A->>FE: Open the assignment
  FE->>API: GET /authorization/role-assignments/{assignmentId}
  API-->>FE: 200 assignment + ETag
  FE->>API: GET /authorization/role-assignments/{assignmentId}/scopes?status=ACTIVE
  API-->>FE: 200 scopes [{scopeId, ..., rowVersion}] + meta

  alt Revoke the whole assignment
    A->>FE: "Remove role", pick a reason, confirm
    FE->>API: POST .../role-assignments/{assignmentId}/revoke {reason} + If-Match: assignment ETag
    alt 200
      API-->>FE: assignment (REVOKED) + ETag
      Note over API: Every ACTIVE scope ended as well
    else 409 / 2015
      API-->>FE: Already expired, owned by a pending invitation, or a Sales manager who still has reports
    else 409 / 2019
      API-->>FE: SUPER_ADMIN safeguard
    end
  else Revoke one scope
    A->>FE: "Remove scope", pick a reason, confirm
    FE->>API: POST .../scopes/{scopeId}/revoke {reason} + If-Match: "<scope rowVersion>"
    alt 200
      API-->>FE: scope (REVOKED) + scope ETag
      Note over API: Parent stays ACTIVE and its ETag advanced too.<br/>Re-read the assignment before another change.
    else 404 / 2012
      API-->>FE: Scope not found on this assignment
    end
  else Revoke a delegation rule
    A->>FE: "Revoke rule", pick a reason, confirm
    FE->>API: POST .../role-assignment-rules/{ruleId}/revoke {reason} + If-Match: rule ETag
    alt 200
      API-->>FE: rule (REVOKED) + ETag; existing assignments untouched
    else 404 / 2013
      API-->>FE: Rule not found
    end
  end

  opt Any of the three
    API-->>FE: 412 / 2014 stale ETag → re-read, confirm, retry
    API-->>FE: 428 / 2025 If-Match missing (frontend bug)
    API-->>FE: 403 / 2008 not permitted
    API-->>FE: 403 / 2009 step-up MFA (2.8.28), then repeat the same request
  end
```

## Response handling

| Response | Frontend action |
| --- | --- |
| `200` | Revoked. Replace the stored `ETag`. After an **assignment** revoke, refresh the user's roles and the scope list (all scopes are ended). After a **scope** revoke, re-read the assignment: its ETag changed too. |
| `400 / 0001` | Bad or missing `reason`, a query parameter, or a malformed `If-Match`. |
| `403 / 2008` | Not permitted for this assignment, scope or rule. Decided before any lookup, so unknown ids also get this when the caller lacks the permission. Also returned when the caller's grant is tenant, region or branch scoped and the real bank hierarchy does not confirm that it covers the target. |
| `403 / 2009` | Step-up MFA (2.8.28), then retry with the same `If-Match`. |
| `404 / 2011` | Assignment unknown or not visible. |
| `404 / 2012` | Scope unknown on this assignment. |
| `404 / 2013` | Rule unknown or not available. |
| `409 / 2015` | The assignment is already expired, is still owned by a pending invitation (revoke the invitation instead, 2.8.8), or its holder is a Sales manager who still has people reporting to them. |
| `409 / 2019` | `SUPER_ADMIN` safeguard: the caller isn't a protected administrator, or no other protected administrator would remain. |
| `412 / 2014` | Stale `ETag`, also for an already-revoked resource. Re-read, show the admin the current state, retry. |
| `428 / 2025` | `If-Match` missing. This is a frontend bug. |
| `429 / 2021` | Wait `Retry-After`. By default writes allow 60 per IP and 20 per user per minute. |
| `503 / 2020` | Retry with backoff. Returned when a dependency (Identity, User Management, the tenant hierarchy or the database) or a lock could not answer. |

## Rules to know

- **An assignment revoke ends all of its active scopes** with a reason derived from yours (`SCOPE_CHANGED` becomes `SUPERSEDED`, `EMPLOYMENT_CHANGED` becomes `RESPONSIBILITY_CHANGED`; the others keep their name).

- **The last scope may be revoked.** The assignment stays `ACTIVE` but grants nothing. Offer "remove role" instead when the user removes the last scope.

- **A rule revoke changes no one's access.** It only stops future assignments through that path. To change a rule, revoke it and create a new one (2.8.12).

- **Pending invitations.** An assignment created by an invitation that hasn't completed can't be revoked here (`409 / 2015`); revoke the invitation (2.8.8), which revokes the assignment with it.

- **No session is ended.** The user stays signed in; the lost grants disappear at their next authorization decision, and `/me/capabilities` (2.8.3) shows it on the next read.

- **Bank users.** For a bank user's everyday role and scope changes, Update Bank User Access (`PUT /tenants/{tenantId}/users/{userId}/access`, 3.5.2.30) replaces the whole plan in one call and keeps at least one HR Admin per bank; this revoke does not know about that rule.
