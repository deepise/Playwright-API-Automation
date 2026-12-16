---
pageId: "117833731"
title: "3.6.3.6. User Management Actions"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-28T13:36:06.511Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/117833731/3.6.3.6.+User+Management+Actions"
parentId: "112295962"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.3. User Management"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.3.6. User Management Actions

**Table of Contents**

> **Info**
>
> Approved user-lifecycle design on 2026-10-18

note3757e46f888fpanel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds action type `REACTIVATE_USER` and the reactivation reasons, and replaces the shape CHECK (no preview fingerprint, no bank or target transfer in Release 1; recipient only when reports move). One append-only migration `<timestamp>_r1_user_lifecycle`; the baseline `20261017120000_baseline` is closed. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

## 1\. Entity name and purpose

```text
user_management_actions
```

User Management-owned immutable successful-action record for administrative edit, deactivation and (Release 1) reactivation. Stores operational provenance,restricted reason note and committed impact summary; not a new Identity master,workflow queue,preview store or substitute for Audit/CRM transfer history.

## 2\. Full schema

| Property | SQL type | Constraint/default | Meaning |
| --- | --- | --- | --- |
| action\_id | UNIQUEIDENTIFIER | PK; NOT NULL; NEWSEQUENTIALID() | Immutable successful action ID |
| action\_type | VARCHAR(30) | NOT NULL | UPDATE\_USER / DEACTIVATE\_USER / REACTIVATE\_USER |
| target\_user\_id | UNIQUEIDENTIFIER | NOT NULL; Identity.users FK NO ACTION | Affected account |
| actor\_user\_id | UNIQUEIDENTIFIER | NOT NULL; Identity.users FK NO ACTION | Trusted executing actor |
| recipient\_user\_id | UNIQUEIDENTIFIER | NULL; Identity.users FK NO ACTION | DEACTIVATE\_USER only: the nearest eligible ancestor that received the direct reports; NULL when reassigned\_report\_count is 0, otherwise NOT NULL and different from the target. Always NULL for UPDATE\_USER and REACTIVATE\_USER. |
| reason\_code | VARCHAR(40) | NULL | Closed lifecycle reason code: a deactivation reason for DEACTIVATE\_USER, a reactivation reason (RETURNED\_TO\_ORGANISATION, DEACTIVATED\_IN\_ERROR, OTHER) for REACTIVATE\_USER; NULL for UPDATE\_USER. Labels are published separately by 3.5.3.21. |
| reason\_note | NVARCHAR(500) | NULL | Restricted SQL note; required for OTHER; no generic Audit/log copy |
| preview\_fingerprint | BINARY(32) | NULL | Always NULL in Release 1 (no preview; 3.5.3.18 is not exposed). Kept for the R5 transfer design; never an authority token. |
| transferred\_tenant\_count | INT | NULL | DEACTIVATE\_USER: always 0 in Release 1 (prospect obligations refuse deactivation with 409/3029; no bank transfer). NULL for other action types. |
| transferred\_target\_count | INT | NULL | DEACTIVATE\_USER: always 0 in Release 1 (no target transfer). NULL for other action types. |
| reassigned\_report\_count | INT | NULL | DEACTIVATE\_USER: nonnegative count of direct ACTIVE/PENDING reports moved to the recipient. NULL for other action types. |
| before\_management\_version | BINARY(32) | NOT NULL | Before core management version digest |
| after\_management\_version | BINARY(32) | NOT NULL | After committed core version digest |
| replay\_key\_hash | BINARY(32) | NULL | Deactivate/Reactivate Idempotency-Key hash (NOT NULL for both); shared ledger remains active replay uniqueness owner |
| request\_digest | BINARY(32) | NULL | Canonical deactivation/reactivation body hash (NOT NULL for both); not raw body/note |
| correlation\_id | UNIQUEIDENTIFIER | NOT NULL | Trusted trace correlation |
| created\_at | DATETIME2(3) | NOT NULL;SYSUTCDATETIME() | Completion time in the business UOW |

## 3\. Constraints and indexes

```sql
CREATE TABLE dbo.user_management_actions (
 action_id UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
 action_type VARCHAR(30) NOT NULL,
 target_user_id UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.users(user_id),
 actor_user_id UNIQUEIDENTIFIER NOT NULL REFERENCES dbo.users(user_id),
 recipient_user_id UNIQUEIDENTIFIER NULL REFERENCES dbo.users(user_id),
 reason_code VARCHAR(40) NULL,reason_note NVARCHAR(500) NULL,
 preview_fingerprint BINARY(32) NULL,
 transferred_tenant_count INT NULL,transferred_target_count INT NULL,reassigned_report_count INT NULL,
 before_management_version BINARY(32) NOT NULL,after_management_version BINARY(32) NOT NULL,
 replay_key_hash BINARY(32) NULL,request_digest BINARY(32) NULL,
 correlation_id UNIQUEIDENTIFIER NOT NULL,created_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
 -- Release 1 (2026-10-28): REACTIVATE_USER added
 CONSTRAINT CK_user_management_action_type CHECK(action_type IN ('UPDATE_USER','DEACTIVATE_USER','REACTIVATE_USER')),
 CONSTRAINT CK_user_management_action_actors CHECK(actor_user_id<>target_user_id),
 -- Release 1 (2026-10-28): shape CHECK replaced
 CONSTRAINT CK_user_management_action_shape CHECK(
  (action_type='UPDATE_USER' AND recipient_user_id IS NULL AND reason_code IS NULL
   AND reason_note IS NULL AND preview_fingerprint IS NULL
   AND transferred_tenant_count IS NULL AND transferred_target_count IS NULL
   AND reassigned_report_count IS NULL AND replay_key_hash IS NULL AND request_digest IS NULL)
  OR
  (action_type='DEACTIVATE_USER'
   AND reason_code IN ('LEFT_ORGANISATION','ROLE_NO_LONGER_REQUIRED','DUPLICATE_ACCOUNT','SECURITY_POLICY','OTHER')
   AND replay_key_hash IS NOT NULL AND request_digest IS NOT NULL
   AND preview_fingerprint IS NULL
   AND transferred_tenant_count = 0 AND transferred_target_count = 0
   AND reassigned_report_count IS NOT NULL AND reassigned_report_count>=0
   AND ((reassigned_report_count = 0 AND recipient_user_id IS NULL)
     OR (reassigned_report_count > 0 AND recipient_user_id IS NOT NULL
         AND recipient_user_id<>target_user_id)))
  OR
  (action_type='REACTIVATE_USER'
   AND reason_code IN ('RETURNED_TO_ORGANISATION','DEACTIVATED_IN_ERROR','OTHER')
   AND replay_key_hash IS NOT NULL AND request_digest IS NOT NULL
   AND recipient_user_id IS NULL AND preview_fingerprint IS NULL
   AND transferred_tenant_count IS NULL AND transferred_target_count IS NULL
   AND reassigned_report_count IS NULL)),
 -- Release 1 (2026-10-28): reactivation reasons added
 CONSTRAINT CK_user_management_action_reason CHECK(reason_code IS NULL OR reason_code IN
  ('LEFT_ORGANISATION','ROLE_NO_LONGER_REQUIRED','DUPLICATE_ACCOUNT','SECURITY_POLICY','OTHER',
   'RETURNED_TO_ORGANISATION','DEACTIVATED_IN_ERROR')),
 -- unchanged
 CONSTRAINT CK_user_management_action_other_note CHECK(
  reason_code IS NULL OR reason_code<>'OTHER' OR
  (reason_note IS NOT NULL AND LEN(LTRIM(RTRIM(reason_note)))>0))
);
CREATE INDEX IX_user_management_actions_target_time
 ON dbo.user_management_actions(target_user_id,created_at DESC,action_id);
CREATE INDEX IX_user_management_actions_correlation
 ON dbo.user_management_actions(correlation_id,action_id);
-- All FKs use SQL Server default NO ACTION, no cascading deletes.
-- Length (reason_note 1-500 after trimming), Unicode control characters and safe-note handling also validated by the owning DTO.
-- Shared replay ledger owns active key uniqueness; no permanent unique constraint on replay_key_hash.
-- Release 1 changes ship in one append-only migration <timestamp>_r1_user_lifecycle (drop and re-add the changed CHECKs).
```

## 4\. Example record

```json
{
  "action_id": "7ed1b478-f3d8-466f-9216-3e10eaa31901",
  "action_type": "DEACTIVATE_USER",
  "target_user_id": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
  "actor_user_id": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
  "recipient_user_id": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
  "reason_code": "LEFT_ORGANISATION",
  "reason_note": null,
  "preview_fingerprint": null,
  "transferred_tenant_count": 0,
  "transferred_target_count": 0,
  "reassigned_report_count": 2,
  "created_at": "2026-10-28T05:31:00.000Z"
}
```

Fingerprint/version/key bytes are deliberately omitted from this illustrative projection; real records require the schema fields. Never log raw request bodies or reason notes.

## 5\. Write ownership and lifecycle

Successful real PATCH/Deactivate writes an immutable User Management action row in the same SQL UOW. It stores trusted actor/target/recipient,reason code,optional bounded restricted note,impact counts,version fingerprints,correlation and action provenance. Do not copy credentials or full personal snapshots. Raw note is never placed in generic Audit metadata,logs or response; SQL access is restricted and retains existing platform database encryption controls. Existing shared replay-ledger cleanup does not delete action history.

Append within the owning SQL UOW, before action-linked reporting rows when the FK requires it. No row becomes externally visible until every owning business change and durable handoff succeeds and the transaction commits; rollback removes it with business writes. Compare actual transferred/reassigned counts with the locked plan before commit. No row for failed preview/edit/no-op/denial or exact replay. No normal update/delete API or mutable result state. An action ID is not an authorization token.

## 6\. Retention, secrets and security

Notes are restricted business personal data in SQL under existing database encryption/access controls; no new application secret is introduced. Do not place note text in generic Audit metadata,token caches or response. Shared idempotency retention is not action retention. No new purge job or invented retention period is introduced; eventual archival/deletion must follow the approved platform retention process and preserve audit/investigation requirements. No foreign modules write this table.

## 7\. Migration and tests

Create after Identity.users; use one coordinated open-baseline owner or forward migration for retained environments. Test CHECK shapes,FK noncascade,concurrent replay rollback,action/Audit atomicity,no action for no-op,and access/log redaction. Do not seed user actions. CRM transfer-item history remains CRM-owned and its persistence design is a release dependency.

## Related lifecycle specifications and implementation boundaries

| Page | Purpose |
| --- | --- |
| 3.5.3.16. Get User Details API Specification [[3.5.3.16. Get User Details API Specification]] | GET /api/v1/users/{userId} |
| 3.5.3.17. Update User API Specification [[3.5.3.17. Update User API Specification]] | PATCH /api/v1/users/{userId} |
| 3.5.3.18. Preview User Deactivation API Specification [[3.5.3.18. Preview User Deactivation API Specification]] | GET /api/v1/users/{userId}/deactivation-preview |
| 3.5.3.19. Deactivate User API Specification [[3.5.3.19. Deactivate User API Specification]] | POST /api/v1/users/{userId}/deactivate |
| 3.5.3.20. List User Edit Options API Specification [[3.5.3.20. List User Edit Options API Specification]] | GET /api/v1/users/{userId}/edit-options |
| 3.5.3.21. Get User Management Configuration API Specification [[3.5.3.21. Get User Management Configuration API Specification]] | GET /api/v1/users/configuration |
| 3.5.3.22. List User Assigned Tenants API Specification [[3.5.3.22. List User Assigned Tenants API Specification]] | GET /api/v1/users/{userId}/assigned-tenants |
| 3.6.3.6. User Management Actions | New SQL action history |
| 3.6.3.7. User Management Version and Deactivation Impact Read Model [[3.6.3.7. User Management Version and Deactivation Impact Read Model]] | Logical version/impact model |
| 3.4.12.2. Sales Ownership Transfer Contract for User Deactivation [[3.4.12.2. Sales Ownership Transfer Contract for User Deactivation]] | Future CRM transfer adapter contract |

3.5.3.0 §14 approved lifecycle decisions [[3.5.3.0. Create User and Department Contract Decisions]]; constants/errors/Audit [[3.3.4.1. User Management Code Constants]]; non-secret limits [[3.3.4.2. User Management Non-Secret Configuration]]; owning utilities and exact replay order [[3.4.4.2. User Management Module Utilities and Contracts]]; AuthorizationI2 USER_UPDATE extension [[3.5.2.I2. Validate Role Assignment Contract Specification]]. Core lifecycle APIs are reported implemented locally; Preview, Deactivate and Assigned Tenants remain NOT STARTED/unexposed.

## Explicit deactivation reassignment provenance

Release 1 (2026-10-28) replaces the earlier "actual parent; no ancestor fallback or override" rule. Deactivation moves the direct reports to the nearest eligible ancestor: walking upward from the target's current manager, the first ancestor that is an eligible manager, pairs with every report in the placement matrix and is not the target, within MAX\_REPORTING\_DEPTH and ending at the root. If none is found the answer is 409/3024 and nothing changes. Existing allowed role ancestry, scope, cycle and protected policies still apply. For a moved pending invitee, Accept Invitation and Verify Activation MFA revalidate the current PENDING line; the manager is always taken from that line, never from the invitation row or the inviter. Never accept a client claim that an intermediate is unavailable.

Add nullable placement\_action\_id on user\_reporting\_lines,FK to user\_management\_actions.action\_id (NO ACTION). Ordinary rows defaultNULL. A newly transferred direct report keeps its existing invitation source binding when PENDING and records this trusted deactivation action ID. The old edge ends MANAGER\_DEACTIVATED; the new edge is ACTIVE/PENDING as appropriate. The owning policy verifies action\_type=DEACTIVATE\_USER,action.target\_user\_id=old manager,action.recipient\_user\_id=new parent and the actual transition; this reference does not grant permission or waive current recipient eligibility. Later explicit reparent replaces/clears this provenance. Insert the uncommitted action row before linked edges as needed,with all final effects validated before the single transaction commits; failure rolls everything back.

## 18 October 2026 — action shape clarification

There is no receipt-link column. UPDATE\_USER rows carry request\_digest = NULL and replay\_key\_hash = NULL as already required by the CHECK constraint. Deactivation replay uses the existing shared ledger and its owning receipt-to-action association; do not invent another action-table column or permanent key uniqueness rule. No action row for no-op, failure or exact replay.

## Release 1 amendment —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. Not built.

| Action type | Shape rules |
| --- | --- |
| `UPDATE_USER` | Unchanged. |
| `DEACTIVATE_USER` | A deactivation reason; `replay_key_hash` and `request_digest` not null; `preview_fingerprint` null; tenant and target counts `0`; `reassigned_report_count >= 0`; `recipient_user_id` null when that count is `0`, otherwise not null and different from the target. |
| `REACTIVATE_USER` | A reactivation reason; replay key and digest not null; recipient, preview and counts null. |

- The other-note CHECK is unchanged: `reasonNote` is 1–500 characters after trimming and required for `OTHER`. It is stored only on this row, never in audit `metadata` or `changes`, and never logged.

- Reactivation writes one `REACTIVATE_USER` row; its new reporting line carries `placement_action_id` = that action. Deactivation ends the target's own line with `end_reason = USER_DEACTIVATED` and `placement_action_id` = the `DEACTIVATE_USER` action (the retained placement), and each moved report's new line carries the same action id.

- New constants: `USER_MANAGEMENT_ACTION_TYPE.REACTIVATE_USER` and the reactivation reason codes and labels.

- All Release 1 schema changes ship in one append-only migration, `<timestamp>_r1_user_lifecycle`.
