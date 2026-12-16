---
pageId: "133365763"
title: "3.5.11.I1. Sales User Obligations Contract Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-12-06T08:12:29.212Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/133365763/3.5.11.I1.+Sales+User+Obligations+Contract+Specification"
parentId: "118128706"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.11. Sales CRM API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.11.I1. Sales User Obligations Contract Specification

notec4e1cf43-8fff-31bc-8808-06cd974b2a0dpanel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** New INTERNAL contract. Implementation status: the obligations port is **BUILT** on feat/r1-user-management (PR #140 into dev, 2026-10-29); the deactivation transfer of section 10A (My Page release, PO rulings 2026-10-31 and 2026-11-01) is **BUILT locally** on feat/my-page; local validation only, not pushed, not deployed. See [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index). Publication is not code, migration, CI or deployment evidence.

## 1\. Contract name

Sales User Obligations (`SALES_USER_OBLIGATIONS_PORT`).

## 2\. Purpose

Lets User Management ask Sales CRM, inside its own SQL unit of work, which prospect obligations a Sales user has. It serves two needs:

- **Deactivate User (3.5.3.19):** lock the user against new prospect ownership or proposals and count the obligations that block deactivation (`409/3029`).

- **User representation:** the `assignedBanks` array of Get User Details (3.5.3.16) and of the Update, Deactivate and Reactivate responses.

**Why it is new.** No existing port answers ownership. `SALES_WORKLOAD_QUERY` is an unbound, different contract (My Team workload) and is not reused.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | Application contract (in-process port) |
| API exposure | INTERNAL |
| Owner | Sales CRM |
| Primary consumer | User Management |
| Transport | In-process only; no HTTP route |
| Port | `SALES_USER_OBLIGATIONS_PORT` in `src/shared/directory/` |
| Status | Obligations port BUILT on feat/r1-user-management (PR #140 into dev, 2026-10-29); transfer port (10A) BUILT locally on feat/my-page; neither deployed |

## 4\. Ownership definitions

The two relations are separate. Each item of `assignedBanks` is `{ prospectId, bankName, relation }`, sorted by `prospectId`.

| `relation` | Meaning |
| --- | --- |
| `PROSPECT_OWNER` | Current effective ownership: `owner_user_id` = the user, `admission_state = ACCEPTED`, `archived_at IS NULL`. |
| `PROPOSED_PROSPECT_OWNER` | A pending proposal: `proposed_owner_user_id` = the user, `admission_state = PENDING_REVIEW`. **This is not ownership.** |

- A proposal is never described, labelled or counted as current ownership.

- Both relations are obligations for Deactivate User: either one refuses deactivation with `409/3029`. Since the My Page release the deactivation first transfers the user's prospects and open targets (section 10A), so after the transfer only a pending proposal or a missing recipient still refuses.

- R5 adds target relations to the same `assignedBanks` array.

- **My Team's** `assignedTenants` **KPI is unchanged.** It counts only accepted, non-archived prospects with effective ownership and never includes proposals.

**PO ruling 2026-10-29: converted banks stay with their users.** A bank whose prospect has converted to a client stays with its owner. `PROSPECT_OWNER` and the deactivation obligations count (`lockAndCount`) include every accepted, unarchived owned prospect whatever its `organisation_status`. Only the Sales pipeline list additionally filters on `PROSPECT`.

## 5\. Methods

```typescript
interface SalesUserObligationsPort {
  lockAndCount(input: { userId: string }, uow: SqlUnitOfWork): Promise<{
    ownedActiveProspects: number;      // PROSPECT_OWNER
    proposedPendingProspects: number;  // PROPOSED_PROSPECT_OWNER
  }>;
  listAssignedBanks(input: { userIds: string[] }, uow: SqlUnitOfWork): Promise<Array<{
    userId: string;
    assignedBanks: Array<{ prospectId: string; bankName: string;
      relation: 'PROSPECT_OWNER' | 'PROPOSED_PROSPECT_OWNER' }>;
  }>>;
}
// Failure: typed UNAVAILABLE. No HTTP envelope in-process.
```

### 5.1 lockAndCount({ userId }, uow)

- Takes the Sales CRM owner lock for the user (`sales-crm:owner:<userId>`) in the caller's unit of work.

- Then returns `{ ownedActiveProspects, proposedPendingProspects }`, with the two relations of section 4 counted separately.

### 5.2 listAssignedBanks({ userIds }, uow)

- Returns the `assignedBanks` items for up to 100 users, each item labelled `PROSPECT_OWNER` or `PROPOSED_PROSPECT_OWNER`.

- More than 100 users is a caller error.

- Read-only; takes no owner lock. Mutation responses call it inside their transaction after their writes (Release 1 response composition), so a failure rolls the mutation back.

## 6\. Lock order and concurrency

Deactivate User runs in one SQL transaction with locks in the order of `src/shared/database/lock-order.ts`:

1. **User security gates** (ascending user id) for the target, every direct report and every ancestor the recipient search may visit. These users are first read without locks so the gates can be named.

2. **Hierarchy lock**, then re-read the same users. If a user to be touched is outside the locked set, roll back and retry once from step 1; if it happens again, answer `412/3022`.

3. **Protected-admin, Authorization role and assignment locks**, as each port requires.

4. **Sales CRM owner lock** for the target, through `lockAndCount`, then the obligation count.

- While the owner lock is held, no prospect can be assigned to or proposed for the target. Every Sales CRM writer that sets `owner_user_id` or `proposed_owner_user_id` for a user takes the same owner lock for that user.

- After commit the target is not `ACTIVE`, so owner eligibility refuses it.

- A concurrent prospect assignment and deactivation are serialized: one succeeds and the other is refused.

- No NOLOCK, dirty reads, provider or network I/O, or early lock release.

## 7\. Errors

| Typed result | Caller maps to |
| --- | --- |
| `UNAVAILABLE` on a write path (Deactivate, Update, Reactivate) | `503/3027`; nothing is committed |
| `UNAVAILABLE` on a read path (Get User Details) | `503/3010`; no ETag is returned |
| More than 100 `userIds` | Caller error (programming defect), never a client response |

An unavailable dependency never becomes zero counts or an empty `assignedBanks`.

## 8\. Data and index

- Reads `sales_prospects` (Sales CRM-owned). User Management never reads it directly.

- Bank names come from Tenant Management's published view `tenant_bank_projection` (implementation note, 2026-10-29).

- New index `IX_sales_prospects_proposed_owner (proposed_owner_user_id, admission_state)`, in the single append-only migration `<timestamp>_r1_user_lifecycle`.

## 9\. Audit and logging

The port publishes no Audit event. Deactivate User owns the refusal event `USER_LIFECYCLE_CHANGE_REFUSED` with `failureReasonCode = SALES_OBLIGATIONS_OPEN` (counts in metadata; no names or bank names). No PII or bank names are logged.

## 10\. Verification and acceptance criteria

- An owned prospect gives 409/3029; a proposed pending prospect also gives 409/3029; nothing changes and one refusal event is written.

- `assignedBanks` shows and labels both `PROSPECT_OWNER` and `PROPOSED_PROSPECT_OWNER`; My Team `assignedTenants` excludes the proposal.

- Concurrent prospect assignment during deactivation is serialized: one succeeds and the other is refused.

- Sales CRM unavailable while a mutation response is composed gives 503/3027 and nothing is committed.

These are required implementation tests, not tests executed by publishing this page.

## 10A. Deactivation transfer (My Page release)

PO rulings M15, C21 and C23 of docs/decisions/2026-10-31-my-page.md (the 2026-11-01 ruling C23 supersedes C21). Deactivating a user transfers ALL their Sales CRM work to a recipient instead of refusing; Live prospects are not exempt. **Implemented locally on feat/my-page; local validation only, not deployed.** The transfer is a sibling port of this contract, `SALES_TARGET_TRANSFER_PORT` in `src/shared/directory/sales-target-transfer.ts`, provided globally by Sales CRM and called by User Management.

### Method: transferOpenTargets

```typescript
transferOpenTargets(input: {
  userId: string;          // the deactivated user
  recipientUserId: string; // chosen by User Management
  actorUserId: string;     // the administrator who deactivated the user
  correlationId: string;   // UUID for the history rows
}, uow: UnitOfWork): Promise<{
  transferredTargets: number;   // open targets moved
  cancelledRequests: number;    // pending TARGET_REASSIGNMENT requests cancelled
  transferredProspects: number; // every prospect whose owner changed, those of moved open targets included
}>;
// Failure: typed SalesUserObligationsUnavailableError (UNAVAILABLE).
```

- **Recipient.** Chosen by User Management: the reporting manager for an Executive, the Head for a Manager, and for a Sales Head the Super Admin performing the deactivation (a Head can be deactivated only by a Super Admin).

- **Behaviour (C23).** Every ACCEPTED, unarchived prospect the user owns, at any stage (backlog with no target, in the pipeline, On Hold, Lost, Rejected, Live, with a completed or closed target), changes owner to the recipient through the owner write (a `MANUAL_ASSIGNMENT` ownership-history row by the administrator and `PROSPECT_OWNER_ASSIGNED`). Every OPEN target assigned to the user moves with its prospect: assignee, `reassigned_from_user_id` and `reassigned_at`, a `TRANSFERRED` row in `sales_target_events` (from and to user, actor), the audit event `TARGET_TRANSFERRED` (ids and counts only), and a pending reassignment request on the target is cancelled through Approvals. Dates, priority and history are kept. A prospect the user owns whose OPEN target is assigned to someone else changes owner only; that assignee keeps the target. COMPLETED and CLOSED targets and all history (events, ownership history, audit, approvals) are never rewritten; completed credit stays with the deactivated user. The Executive-created rule of Assign Target (C22) stops applying to a transferred prospect.

- **Call site.** Called by Deactivate User inside its single deactivation transaction, after `lockAndCount` has taken the owner lock and before the obligation check.

- **Obligation counts.** `lockAndCount` and `listAssignedBanks` are unchanged: they count every owned, accepted, unarchived prospect (whatever its stage, Live included) and every proposed pending prospect. Because the transfer runs first, afterwards only a missing recipient (a user with nobody above them, who is not a Head) and a pending submission that proposes the user as owner still refuse `409/3029`, and the whole transfer rolls back.

- **Locks.** The prospect gates of every prospect the user owns or is assigned come before the owner gates; the owner lock of the deactivated user is already held by `lockAndCount` and the recipient's owner lock is taken in ascending user id order, within the lock order of section 6 (no new level).

- **Audit.** `USER_DEACTIVATION_COMPLETED` carries `transferredTargetCount` and `transferredProspectCount` (counts only; the persisted `transferred_target_count` column is unchanged).

- **Errors.** `UNAVAILABLE` maps to `503/3027` and nothing is committed, as for the other write-path methods. No other client-visible code.

- **Logging.** One `log` line with both counts only; `warn` on a store outage; never names, bank names or reasons.

- **After the transfer.** The recipient sees the prospects in their pipeline (a Super Admin sees everything) and the open targets on their My Page, can hand a prospect without an open target to an eligible owner with Assign Prospect Owner (3.5.11.10; it refuses a prospect with an open target, 409/4124), and can move an open target together with its prospect with Reassign Target (3.5.11.21).

## 11\. Source documents

- 3.5.11. Sales CRM API Index [[3.5.11. Sales CRM API Index]]

- 3.5.3.19. Deactivate User API Specification [[3.5.3.19. Deactivate User API Specification]]

- 3.5.3.16. Get User Details API Specification [[3.5.3.16. Get User Details API Specification]]

- 3.6.11.1. Sales Prospects [[3.6.11.1. Sales Prospects]]

- Repository decision record: docs/decisions/2026-10-28-r1-user-management.md

# Sibling contract - 6 December 2026 (Jira IB-58): SALES\_USER\_BANK\_PORTFOLIO\_PORT

PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D26, D27). A second in-process contract, owned by Sales CRM and consumed by User Management, sits beside this one and has no page of its own yet. Token `SALES_USER_BANK_PORTFOLIO_PORT` (`src/shared/directory/sales-user-bank-portfolio.ts`), provided by `SalesUserBankPortfolioService`, INTERNAL. Method `listBanks({ userId })` returns the banks the user owns (accepted, unarchived prospects), sorted by bank name then prospect id, each with `prospectId`, `bankName`, `stateName` (null allowed), `branchCount`, `stage` {code, label} and `targetDisplayStatus`: the display status of the bank's open target, else its latest, derived with the My Page rule on today in India and the configured At Risk percentage; null when the bank never had a target. A Sales CRM store outage is the typed `SalesUserObligationsUnavailableError` (the same error as this contract); User Management answers it as 503 / 3010. It is a read: no transaction, no lock, no audit event, no log line. Its only consumer is Get My Team Member Details (`GET /api/v1/users/me/team/{userId}`). Built and tested locally; GitHub CI and deployment unverified.
