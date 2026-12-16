---
pageId: "114622465"
title: "3.6.1.13. User Account Eligibility (Published Read View)"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-16T01:56:23.090Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/114622465/3.6.1.13.+User+Account+Eligibility+Published+Read+View"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.13. User Account Eligibility (Published Read View)

**Status:** Approved published read contract (15 October 2026). Implementation NOT STARTED. This page documents a **read-only SQL view**, not a persisted entity table. It is not counted among the Identity SQL entities.

## 1\. Name

`identity_user_account_eligibility` (schema `dbo`). Published read view owned by the Identity module.

## 2\. Purpose and consumers

The view gives other modules one authoritative answer, computed by Identity, to the question "is this user's account currently eligible to hold effective access?". The answer can be used inside a single SQL statement in the consumer's own transaction.

| Consumer | Use |
| --- | --- |
| Authorization — 3.5.2.13 List Users Assigned to Role | `effectiveOnly` filtering, per-item `effective` and `user.status`, all decided before counting and paging in one statement |
| Authorization — 3.5.2.12 Get Role Configuration Summary | `effectiveUserCount`, read in the summary's SNAPSHOT transaction |

No other consumer may read the view until this page names it.

## 3\. Definition (columns)

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `user_id` | UNIQUEIDENTIFIER | — | — | No | — | Yes (one row per user) | No | — | The user, from `users.user_id` |
| `account_status` | VARCHAR | 30 | — | No | — | No | No | — | The user's Identity status: one of INVITED, REGISTERED, ACTIVE, INACTIVE, LOCKED, SUSPENDED, DEACTIVATED |
| `is_account_eligible` | BIT | — | — | No | — | No | No | — | 1 exactly when `account_status = 'ACTIVE'`; otherwise 0 |

**One-row-per-user guarantee.** The view projects `dbo.users` one-to-one, so every row of `users` appears exactly once and no other row appears. Its definition must not join any table that can multiply or drop rows.

Reference definition (Identity owns the final text in its migration):

```sql
CREATE VIEW [dbo].[identity_user_account_eligibility] AS
SELECT u.[user_id],
       u.[status] AS [account_status],
       CAST(CASE WHEN u.[status] = 'ACTIVE' THEN 1 ELSE 0 END AS BIT) AS [is_account_eligible]
FROM [dbo].[users] u;
```

## 4\. Account-eligibility semantics (exact)

- `is_account_eligible = 1` if and only if the Identity account status is `ACTIVE`.

- Every other status gives 0: INVITED, REGISTERED, INACTIVE, LOCKED, SUSPENDED, DEACTIVATED.

- A temporary failed-password lockout (`user_credentials.locked_until`) does **not** change account eligibility.

- This is **account** eligibility for listing effective role assignments. It is deliberately weaker than, and separate from, the **security-eligibility projection** used for the administrator-survivor (anti-lockout) check. That projection, defined on 3.5.1.0 and in 3.5.2.0 §9 item 16, also requires a usable credential, no mandatory password change and no administrative hold. The view never carries credential, password-change, hold or other security facts, and the survivor check never uses this view.

## 5\. Ownership and access

- **Identity owns** the view definition, its migration, its exported name and its contract tests. Only Identity changes it.

- **Consumers** read only the published columns above, by the name Identity exports from its public API (`IDENTITY_USER_ACCOUNT_ELIGIBILITY_VIEW`). Consumers never read Identity's underlying tables and never import Identity repositories or entities.

- **Read only.** No consumer writes through the view, locks it for update or takes application locks for it.

- Changing a published column (name, type, nullability or meaning) is a breaking change. It needs an amendment to this page and to every listed consumer, made in the same release.

## 6\. Shared-database dependency (explicit)

This is a **shared-database read contract**: consumers reference the view inside their own SQL statements and transactions. Exporting the view's name keeps consumers away from Identity's tables, but it does **not** remove the database coupling. Consumers depend on the view existing in the same database, with the same transaction and isolation semantics. This is a recorded exception to the module-boundary rule; see the ADR-0006 addendum "Published read views" (2026-10-15). It must be revisited if Identity or Authorization is extracted into a separate service (ADR-0017).

## 7\. Migration and deployment ordering

1. The Identity migration that creates the view is applied **before** any consumer migration or deployment that references it, in the same release or an earlier one.

2. A consumer that starts against a database without the view fails at its first query and maps the failure to 503/2020. It never falls back to Identity tables.

3. Removing or renaming the view needs a reviewed migration plan: consumers move first, then the view is dropped.

## 8\. Missing-row behaviour

Because the view projects every `users` row, a consumer finding a referenced `user_id` with **no** view row means a broken reference, which is an integrity failure.

- Consumers LEFT JOIN the view and detect missing rows over the caller's whole authorized query population, **before** any eligibility filter, count or paging (3.5.2.13 §14).

- A missing row is 500/0000 "Unexpected system failure", with bounded telemetry and alerting that carries safe references only. The public response never exposes internal counts or identifiers.

- A missing row must never silently disappear through an inner join or an eligibility filter.

- An existing user with an ineligible status is not missing: it is a valid row with `is_account_eligible = 0`.

## 9\. Contract tests (owned by Identity)

- One row per `users` row: row count and user-id set equal `users`, including every status value.

- `is_account_eligible` is 1 for ACTIVE only, and 0 for each of the other six statuses.

- A temporary `locked_until` on an ACTIVE user leaves `is_account_eligible = 1`.

- Column names, types and nullability match section 3 exactly (schema-introspection test).

- The exported name equals the created object name.

- Read inside a SNAPSHOT transaction and inside a READ COMMITTED transaction, it returns the same results as the underlying committed state.

Consumer-side tests (owned by Authorization) cover the LEFT JOIN, the missing-row diagnostic and the absence of any direct Identity table access.

## 10\. Security / data classification

Low sensitivity: an identifier plus an account-status code. No email, name, credential, session, device or security internals are exposed. Display names come only from the Identity directory projection port, never from this view.

## 11\. Summary

One row per user; `user_id`, `account_status`, `is_account_eligible` (ACTIVE only). Identity-owned and read-only. It is a shared-database read contract and a recorded ADR-0006 exception. A missing row is an integrity failure. It is separate from the security-eligibility projection.
