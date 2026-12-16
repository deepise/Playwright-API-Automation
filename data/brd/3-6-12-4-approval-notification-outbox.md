---
pageId: "118030396"
title: "3.6.12.4. Approval Notification Outbox"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-31T22:00:02.628Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/118030396/3.6.12.4.+Approval+Notification+Outbox"
parentId: "117997611"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.12. Approvals Data Model"]
modules: ["approvals","notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.12.4. Approval Notification Outbox

**Approved design —** 2026-10-18

## 1\. Entity name, owner and purpose

`approval_notification_outbox` — 3.6.12.4. Approval Notification Outbox. Storage: shared platform SQL schema, accessed only through the owning module's contracts. This slice is reported implemented locally; the status index records evidence and remaining gates.

## 2\. Full schema

| Column | SQL datatype | Nullability/default/key | Meaning |
| --- | --- | --- | --- |
| outbox\_id | UNIQUEIDENTIFIER | PK NOT NULL DEFAULT NEWSEQUENTIALID() | Durable optional notification effect |
| approval\_request\_id | UNIQUEIDENTIFIER | NOT NULL FK approval\_requests | Subject |
| effect\_type | VARCHAR(30) | NOT NULL CHECK REQUESTED/APPROVED/REJECTED | Maps existing notification types |
| routing\_revision | INT | NOT NULL CHECK >0 | Dedupe/reroute context |
| recipient\_user\_id | UNIQUEIDENTIFIER | NOT NULL FK users | Current reviewer or maker |
| status | VARCHAR(15) | NOT NULL DEFAULT PENDING CHECK PENDING/PROCESSING/DELIVERED/DEAD\_LETTER | Relay state |
| attempts | INT | NOT NULL DEFAULT 0 CHECK >=0 | Transient retry count |
| next\_attempt\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| lease\_until | DATETIME2(3) | NULL | Recoverable claim expiry |
| delivered\_at | DATETIME2(3) | NULL | Accepted by Notifications, not provider-read claim |
| last\_error\_code | VARCHAR(80) | NULL | Sanitized diagnostic code only |
| created\_at | DATETIME2(3) | NOT NULL DEFAULT SYSUTCDATETIME() | UTC |
| row\_version | ROWVERSION | Nullable declaration where required by the existing Prisma/SQL Server mapping; server-generated | Conditional claim |

## 3\. Constraints, indexes and lifecycle

UNIQUE(approval\_request\_id,effect\_type,routing\_revision,recipient\_user\_id). Persist in business UOW; worker invokes bound APPROVALS Notifications client after commit with stable idempotency key from outbox\_id and template variable requestId only.

Existing APPROVAL\_REQUESTED/APPROVAL\_APPROVED/APPROVAL\_REJECTED types and mappings are reused, no new category/template invented. Disabled Notifications holds one hour; permanent contract errors dead-letter; infrastructure/concurrency failures retry. Recheck request/routing before dispatch and suppress obsolete pending-review notices. Approval remains available without notification delivery.

Index(status,next\_attempt\_at,outbox\_id). Expired PROCESSING leases safely reclaim. No raw provider body/error text, notes or prospect PII stored here. Notification delivered status means request accepted into its durable path, not user receipt.

## 4\. Example record / safe projection

```json
{
  "effectType": "REQUESTED",
  "status": "PENDING",
  "attempts": 0
}
```

This illustrative projection omits generated IDs/stamps; actual persistence requires every NOT NULL field in the schema. Examples do not relax constraints.

## 5\. Ownership, privacy and transactions

Use one explicit READ COMMITTED SQL unit of work. Acquire applicable resources in this global order: sorted user gates → user-management:department-catalogue → tenants:metadata-catalogue → user-management:hierarchy → security:protected-administration → Authorization role/delegation/assignment gates → sales-crm:prospect:<id> → tenants:registration:<sha256> → sales-crm:owner:<id> → approvals:request:<id>. Sort multiple resources within each class deterministically. The Tenant metadata gate is Shared for eligibility validation and Exclusive for catalogue/tier mutation; choose the mode before acquisition, never upgrade it mid-transaction. Take the protected-administration gate only when the central policy cannot prove the change irrelevant. Acquire gates before authoritative re-read and mutation; every relevant writer participates. If discovery changes the lock set, roll back and use the existing bounded restart policy; exhaustion is the owning temporary-unavailability error. Keep transaction-owned locks until commit/rollback. No NOLOCK, dirty reads, provider SDK/network I/O or early-release locks. Durable Audit handoff shares the SQL transaction; external notification delivery follows commit.

Primary Contact is contact data, not an Identity user, verified email/phone, legally authorised signatory or invitation. Names/email/phone and free-text notes are confidential. Store under existing SQL encryption/access controls; no new field-encryption secret is introduced. Redact bodies/PII/notes from logs, traces and generic Audit changes/metadata. Audit only registered safe field names, IDs, statuses, routing revision and counts; add both publish validation and read-side metadata allow-lists. No raw prospect payload in generic approval JSON.

## 6\. Migration and seeding

Coordinate the one explicitly open baseline owner. If that baseline has closed, use append-only migrations preserving existing IDs and operational states. Do not reset brownbox\_dev or shared environments. Add cross-module FKs after both tables exist and use NO ACTION. Use DATETIME2(3) UTC defaults; row\_version is server-maintained ROWVERSION, never user-supplied. Referenced rows are retained. No hard-delete API is introduced.

## 7\. Developer tests and release gates

Real SQL tests for required/CHECK/unique/FK constraints, concurrent duplicate registration, admission/decision/routing rollback, one successful replay, role revocation, reviewer/owner deactivation, metadata edits and historical snapshot stability. Parameterized queries, bounded counts and high-volume query plans. No target/follow-up/payment/activity endpoints or operational tenant provisioning are designed by this slice. target:null and nextFollowUpAt:null mean authoritatively unset, not provider failure; never hide pre-existing unsupported workload. Before first exposure verify no legacy targets require an unimplemented adapter; if any do, stop that deployment path. My Team workload and user deactivation remain unexposed until their complete target/ownership/history adapters and real SQL race gates pass. Local validation, GitHub CI, deployed migrations and provider evidence are distinct. No feature-branch CI additions, unapproved DB reset, push or PR.

## Template readiness and relay failure classification

At integration commit `ef6fe20`, as reported by the implementation session: dead-letter after `APPROVAL_NOTIFICATION_RELAY_MAX_ATTEMPTS` (default 8) transient failures, or immediately on a configuration refusal. The feature-disabled hold does not consume attempts. This does not change the separate `DEAD_LETTER / SUPPRESSED_OBSOLETE` classification, which is never alerted or replayed. Source/test evidence is reported, not independently rerun by this publication.

The approval template pages now define EMAIL/PUSH/IN\_APP en-IN content for each existing APPROVAL\_\* type. Seed/validate every active required presentation before enabling relay. An actual feature-disabled error holds for3600seconds without consuming attempts. Missing/inactive template is configuration failure: alert and dead-letter the rejected effect; never mislabel it as disabled or silently drop it. If Notifications already accepted it, delivery-side failure remains owned/monitored there. Business approval stays committed. Controlled replay after repair retains the same logical idempotency key.

3.7.7.6. Approval Requested Template [[3.7.7.6. Approval Requested Template]] · 3.7.7.7. Approval Approved Template [[3.7.7.7. Approval Approved Template]] · 3.7.7.8. Approval Rejected Template [[3.7.7.8. Approval Rejected Template]]

Pin relay defaults: poll30seconds, batch50, lease120seconds, max8 transient attempts; exponential delay60seconds doubling to3600seconds, deterministic bounded jitter up to20%; disabled hold3600seconds. Use the published validated config keys where present; remaining fixed backoff values are module constants. Do not silently inherit unrelated relay behaviour.

## SQL Server rowversion compatibility

Retain the integrated repository's nullable Prisma/SQL Server rowversion declaration where required by provider limitations. The value remains server-generated and logically required for a persisted entity's version contract: no client writes, synthetic zero or null-as-valid-version. Verify actual SQL metadata/generated values in fresh-database tests. Missing stamp is an integrity/availability failure before ETag issuance/comparison, never a concurrency bypass. Do not change unrelated tables merely to normalize declarations.

## Obsolete-notice terminal classification

Obsolete pending-review notices use status DEAD\_LETTER with last\_error\_code SUPPRESSED\_OBSOLETE. This pair is intentional suppression, not a delivery/configuration failure: never retry, replay or raise a dead-letter alert for it; count it separately in suppression telemetry. Before dispatch, recheck request status and routing revision/recipient. Ordinary permanent configuration faults remain alertable/replayable dead letters. No new SUPPRESSED database status is introduced by this reconciliation.

## TARGET\_REASSIGNMENT requests (My Page)

No column or constraint of the outbox changes. A TARGET\_REASSIGNMENT request writes the same REQUESTED, APPROVED and REJECTED effects as a prospect request. When the relay sends the REQUESTED effect of such a request it requests the Notifications type TARGET\_REASSIGNMENT\_REQUESTED (3.7.7.16) instead of APPROVAL\_REQUESTED, with the same key approvals:outbox:<outboxId> and the same retry, hold and suppression behaviour; APPROVED and REJECTED keep APPROVAL\_APPROVED and APPROVAL\_REJECTED. The business variables (requesterName, requesterPosition, proposedName, proposedPosition, reason, bankName, bankLocation, targetName, stageLabel, dueDate, priorityLabel, requestedAt, requestReference) are built when the effect is relayed: Sales CRM supplies the facts through TARGET\_REASSIGNMENT\_SUBJECT\_PORT.readSubjects, and Approvals computes requestReference (R- and the first six hex digits of the request id, upper case) and requestedAt (India time) and never joins Sales CRM tables. An effect whose request Sales CRM holds no stored detail for is dead-lettered with the code TARGET\_FACTS\_MISSING; a failed facts read is transient and retries. A REQUESTED effect made obsolete by a decision, reassignment or cancellation (reason TARGET\_CHANGED) is suppressed as before.

## Change note (2026-11-01, My Page)

Added the notice behaviour of TARGET\_REASSIGNMENT requests (docs/decisions/2026-10-31-my-page.md C18). Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.

## Change note (2026-11-01, My Page C27)

The Notifications type an outbox effect is relayed as depends on the request type: for a TARGET\_REASSIGNMENT request REQUESTED is TARGET\_REASSIGNMENT\_REQUESTED, APPROVED is TARGET\_REASSIGNMENT\_APPROVED and REJECTED is TARGET\_REASSIGNMENT\_REJECTED (3.7.7.16 to 3.7.7.18); for every other request type the effects keep APPROVAL\_REQUESTED, APPROVAL\_APPROVED and APPROVAL\_REJECTED. The outbox rows, statuses, idempotency keys and retry rules are unchanged. Implemented on local branch feat/my-page; local validation only.
