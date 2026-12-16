---
pageId: "138346580"
title: "3.5.4.I1. Tenant Lifecycle Contract Specification"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-12-06T04:54:37.995Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138346580/3.5.4.I1.+Tenant+Lifecycle+Contract+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.I1. Tenant Lifecycle Contract Specification

note89e0a7bafb14panel\_c1

**BUILT 2026-11-01 in full (Active Clients slices 1 and 4, branch feat/active-clients, slice 4 commit 75d900b), local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed.** lock, activate, deactivate, restore and `reviseClient` are all built; `reviseClient` and the `BANK_UPDATED` audit event came with Edit Client Details (3.5.11.33) in slice 4. INTERNAL contract, design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, A1 to A5, A18 to A22, A24, A27, D21 to D24; ADR-0065). `readClientStatuses` is removed (Sales CRM uses `statusesOf` of 3.5.4.I2). The lock step `tenants:lifecycle:<id>` is item 3 of the canonical lock order (later steps renumbered 4 to 14). See 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]]. Publication is not CI or deployment evidence.

**BUILT 2026-11-01 in full (Active Clients slices 1 and 4, branch feat/active-clients, slice 4 commit 75d900b), local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed.** lock, activate, deactivate, restore and `reviseClient` are all built; `reviseClient` and the `BANK_UPDATED` audit event came with Edit Client Details (3.5.11.33) in slice 4. INTERNAL contract, design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, A1 to A5, A18 to A22, A24, A27, D21 to D24; ADR-0065). `readClientStatuses` is removed (Sales CRM uses `statusesOf` of 3.5.4.I2). The lock step `tenants:lifecycle:<id>` is item 3 of the canonical lock order (later steps renumbered 4 to 14). See [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index). Publication is not CI or deployment evidence.

> **Info**
>
> **Amendment 2026-12-06 (Jira IB-51), PO-approved 2026-12-06 (docs/decisions/2026-12-06-ib-41-50-51-defect-batch.md D10, D11, D13).** Confirm Payment (3.5.11.24) now sets the prospect stage SUBSCRIBED, not LIVE, in the same transaction that completes the target and calls activate; the stage becomes LIVE only when the bank's HR Admin first signs in successfully (TENANT\_FIRST\_SIGN\_IN\_PORT). This contract is unchanged: tenants.organisation\_status keeps its three values (PROSPECT, ACTIVE, INACTIVE) and Tenant Management still owns it; the prospect status shown in Sales CRM is derived from the stage, with INACTIVE for an archived bank.

## 1\. Contract name

Tenant Lifecycle (`TENANT_LIFECYCLE_PORT`).

## 2\. Purpose

The only writer of the tenant (bank) status. It moves `tenants.organisation_status` between `PROSPECT`, `ACTIVE` and `INACTIVE` and revises an active client's bank data, inside the caller's own SQL unit of work. Sales CRM never writes `tenants`; it calls this port.

- **Activate** on Confirm Payment (3.5.11.24) and in the one-time backfill migration.

- **Deactivate** and **Restore** for Deactivate Client (3.5.11.34) and Restore Client (3.5.11.35), Super Admin only.

- **reviseClient** for Edit Client Details (3.5.11.33).

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | Application contract (in-process port) |
| API exposure | INTERNAL |
| Owner | Tenant Management |
| Primary consumer | Sales CRM (the only consumer) |
| Transport | In-process only; no HTTP route |
| Port | `TENANT_LIFECYCLE_PORT` in `src/shared/tenancy/tenant-lifecycle-port.ts` (types and tokens only) |
| Status | BUILT in full, local validation only (slice 1: lock, activate, deactivate, restore; slice 4, commit 75d900b: reviseClient and BANK\_UPDATED) on feat/active-clients; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. Exposure INTERNAL. |

## 4\. Status values and transitions

`tenants.organisation_status` (VARCHAR(30), default `PROSPECT`) gains exactly two values, `ACTIVE` and `INACTIVE`; `PROSPECT` stays. The column gets a CHECK constraint for the three values. "Archived" is UI wording only and is never stored or returned.

| From | To | Caused by | Method |
| --- | --- | --- | --- |
| `PROSPECT` | `ACTIVE` | Confirm Payment (3.5.11.24), in the same transaction that completes the target and sets the stage `SUBSCRIBED` (amended 2026-12-06, IB-51; formerly `LIVE`) | `activate` |
| `PROSPECT` | `ACTIVE` | One-time backfill (migration data step, not this port at run time) | migration |
| `ACTIVE` | `INACTIVE` | Deactivate Client (3.5.11.34), Super Admin | `deactivate` |
| `INACTIVE` | `ACTIVE` | Restore Client (3.5.11.35), Super Admin | `restore` |

There is no way back to `PROSPECT`, no `PROSPECT` to `INACTIVE`, and no other writer. Each transition is a conditional `UPDATE ... WHERE organisation_status = <from>`; a lost race is a typed refusal, never a double write. First activation sets `activated_at` once (immutable); `inactivated_at` is set on deactivation and cleared on restore. New columns `activated_at` and `inactivated_at` (DATETIME2(3) NULL), CHECK `CK_tenants_lifecycle_shape` and index `IX_tenants_organisation_status` arrive in migration `20261101110000_tenant_lifecycle` (built; the design named `20261101090000_tenant_lifecycle`, a slot before an already-committed migration, so the built name is the later one).

## 5\. Methods

```typescript
interface TenantLifecyclePort {
  lock(uow: UnitOfWork, tenantId: string): Promise<{ status: 'LOCKED' } | { status: 'NOT_FOUND' } | Unavailable>;
  activate(uow: UnitOfWork, input: { tenantId: string; actorUserId: string }): Promise<
    | { status: 'ACTIVATED'; activatedAt: Date }
    | { status: 'ALREADY' } | { status: 'NOT_FOUND' }
    | { status: 'WRONG_STATE'; current: 'INACTIVE' } | Unavailable>;
  deactivate(uow: UnitOfWork, input: { tenantId: string; actorUserId: string }): Promise<
    | { status: 'DEACTIVATED'; inactivatedAt: Date }
    | { status: 'ALREADY' } | { status: 'NOT_FOUND' }
    | { status: 'WRONG_STATE'; current: 'PROSPECT' } | Unavailable>;
  restore(uow: UnitOfWork, input: { tenantId: string; actorUserId: string }): Promise<
    | { status: 'RESTORED' }
    | { status: 'ALREADY' } | { status: 'NOT_FOUND' }
    | { status: 'WRONG_STATE'; current: 'PROSPECT' } | Unavailable>;
  reviseClient(uow: UnitOfWork, input: ReviseClientInput): Promise<
    | { status: 'REVISED'; changedFields: readonly string[]; bankTypeChange?: { fromId: string; toId: string }; tierChanged: boolean }
    | { status: 'NO_CHANGE' } | { status: 'NOT_FOUND' }
    | { status: 'WRONG_STATE'; current: 'PROSPECT' | 'INACTIVE' }
    | { status: 'STALE' } | Unavailable>;
}

type TenantStatus = 'PROSPECT' | 'ACTIVE' | 'INACTIVE';
type Unavailable = { status: 'UNAVAILABLE'; dependency: string; owner: 'TENANT_MANAGEMENT' | 'AUTHORIZATION' | 'IDENTITY' };
// No HTTP envelope in-process. A refusal or an unreadable dependency is always a typed value, never a thrown error.
```

All methods are in-process and typed. The `uow` parameter is required: the callee enlists in the caller's unit of work and commits nothing. Ids are lower-cased UUID strings. An unreadable dependency is always the typed `Unavailable` value (`UNAVAILABLE`); the caller answers `503/4107` (owner other than Authorization). `readClientStatuses`, named in the earlier draft, is removed: Sales CRM reads statuses through `statusesOf` of `TENANT_OPERATIONAL_STATUS_PORT` (3.5.4.I2).

Success outcomes by method: `activate` returns `ACTIVATED` with `activatedAt`, `deactivate` returns `DEACTIVATED` with `inactivatedAt`, `restore` returns `RESTORED`, `reviseClient` returns `REVISED` or `NO_CHANGE`. The record fixes every parameter and result type above (sections 5.1 to 5.5 and 7).

### 5.1 activate(uow, { tenantId, actorUserId })

- Called by Confirm Payment (3.5.11.24, `sales-target-payment-confirmation.service.ts`) in the same unit of work that completes the target and sets the stage `SUBSCRIBED` (amended 2026-12-06, IB-51; formerly `LIVE`, which now follows the HR Admin's first sign-in). `PROSPECT` to `ACTIVE` only; sets `activated_at`.

- Any answer other than `ACTIVATED` (`ALREADY`, `NOT_FOUND`, `WRONG_STATE`, `UNAVAILABLE`) rolls the whole confirmation back: there is no half-live bank. `UNAVAILABLE` is `503/4107`; the other three are an integrity failure (`500/0000`, logged `error`) because they cannot occur for an `OPEN` target with a `PROSPECT` bank. Conditional `UPDATE ... WHERE organisation_status = 'PROSPECT'`; sets `activated_at` and `updated_by`, publishes `BANK_ACTIVATED`. Parameters: `{ tenantId, actorUserId }`.

### 5.2 deactivate(uow, { tenantId, actorUserId })

- `ACTIVE` to `INACTIVE`; sets `inactivated_at`. The Subscribed or Live prospect, the completed target, the ownership and every history row are untouched. A pending Bank HR Head invitation stays `PENDING` (refused at acceptance while the bank is not `ACTIVE`).

- From the moment it commits, every user who belongs to this bank is refused by the tenant access gate (3.5.2.I4; one user belongs to exactly one bank, A29).

### 5.3 restore(uow, { tenantId, actorUserId })

- `INACTIVE` to `ACTIVE`; clears `inactivated_at`; keeps `activated_at`.

### 5.4 reviseClient(uow, input)

- Writes the bank part of Edit Client Details (3.5.11.33). Unlike `reviseInTransaction` (the `PROSPECT`\-only Resubmit path, which stays `PROSPECT`\-only), it also applies a changed registration number and bank type (record A27). Contacts, lead source, rating and note are Sales CRM tables and are not written by this port.

- **Input:** `{ tenantId, actorUserId, expectedRowVersion, bank: { name, bankTypeId, registrationNumber: string | null, headOfficeLocation, website, streetAddress, city, district, pinCode, employeeCount, existingMisSolution }, metadata: FrozenTierAndReferences }`. `metadata` is the value `TENANT_PROSPECT_PORT.resolveSubmissionMetadataInTransaction` returned in the same unit of work (it already validates the bank type, core banking solution and state, and derives the tier from the branch count).

- **Version:** `expectedRowVersion` is the tenant's `tenant_row_version` (hex) that Sales CRM read under the locks; the update is conditional on it (`WHERE row_version = @expected`); a mismatch is `STALE`. Sales CRM has already verified the caller's `If-Match` (`tp1.`, which covers the prospect, contacts and this stamp) before calling, so `STALE` means a race after that check (`412/4105`).

- **Fields written:** `bank_name`, `registration_number` and `normalized_registration_number`, `bank_type_id`, `head_office_location`, `website`, `street_address`, `state_id`, `city`, `district`, `pin_code`, `branch_count`, `employee_count`, `core_banking_solution_id`, `existing_mis_solution`, `updated_by`, `updated_at`, and `tier_rule_id` only when `branch_count` changed (the tier is otherwise kept). Never written: `tenant_code`, `organisation_status`, `activated_at`, `inactivated_at`, `created_*`.

- **Registration number:** the caller (Sales CRM, as in create and resubmit) has already taken the reservation lock `tenants:registration:<sha256>` (canonical lock-order step 11) for a changed canonical value and decided from the holders (own bank excluded, `registrationStillHeld`) that it is free; the port trusts that, writes the canonical and normalised forms and never returns `REGISTRATION_TAKEN` (Sales CRM answers `409/4102` itself). `registrationNumber: null` is refused by Sales CRM before the call (`400/0001`, clearing rule of A27/D19).

- **Bank type:** written as given; `metadata` has validated it.

- **Result (built):** `NO_CHANGE` when every field equals the stored value (nothing written, no audit event). On `REVISED` the port publishes `BANK_UPDATED` and returns `changedFields` (names), `bankTypeChange` ids, `registrationNumberChange` (the old and new canonical number, when it changed), `tierChanged` and `tenantCode` (the caller's audit needs the last two). The write is ONE conditional `UPDATE ... WHERE organisation_status = 'ACTIVE' AND row_version = @expected` (`planClientRevision`, src/modules/tenants/domain/client-revision.ts; service src/modules/tenants/application/tenant-lifecycle.service.ts). `WRONG_STATE` carries `current` (`PROSPECT` or `INACTIVE`): `PROSPECT` or `NOT_FOUND` is `404/4125`, `INACTIVE` is `409/4126`, `STALE` is `412/4105`. The outcome names are exactly `REVISED`, `NO_CHANGE`, `STALE`, `WRONG_STATE`, `NOT_FOUND` and `UNAVAILABLE`.

### 5.5 lock(uow, tenantId)

Takes `tenants:lifecycle:<tenantId>` (lower-cased id) Exclusive; re-entrant within one unit of work. Result: `{ status: 'LOCKED' }`, `{ status: 'NOT_FOUND' }` or `Unavailable`. The caller takes `lock` first (Confirm Payment before any other gate; the other writers in the order of the table in section 6). Each write method re-acquires the lock itself (a no-op when already held), so a caller cannot write without holding it.

## 6\. Transaction and lock rules

- Every write method requires the caller's unit of work and re-acquires the lock `tenants:lifecycle:<tenantId>` (lower-cased id, Exclusive; a no-op when the caller already holds it via `lock`), so a write cannot happen without the lock.

- Canonical lock-order step `TENANT_LIFECYCLE` is item 3, immediately after `USER_SECURITY_GATE` (2) and before `DEPARTMENT_CATALOGUE`; the later steps are renumbered 4 to 14 (`src/shared/database/lock-order.ts` and its spec).

| Flow | Acquisition order |
| --- | --- |
| Confirm Payment | discover the tenant id by an unlocked read, then tenant lifecycle (3), then the existing gates (10, 12) |
| Edit Client | actor gate (2) if the Super Admin check takes one, 3, metadata catalogue Shared (5), prospect gate (10), registration reservation (11) |
| Deactivate / Restore Client | actor gate (2) if any, 3, prospect gate (10) |
| Invite / Resend HR Admin | invitee email (1), invitee user gate (2), 3 through `TENANT_OPERATIONAL_STATUS_PORT.lockActive` (3.5.4.I2), role locks (8), assignment lock (9), Sales CRM prospect gate (10) |

Conditional updates make a lost race (two activations, deactivate versus restore) a typed refusal. No NOLOCK, dirty reads, provider or network I/O, or early lock release.

## 7\. Typed outcomes and caller mapping

| Outcome | Meaning | Caller maps to |
| --- | --- | --- |
| `ACTIVATED` / `DEACTIVATED` / `RESTORED` / `REVISED` | The transition or revision was applied (`activatedAt`, `inactivatedAt`, or `changedFields`, `bankTypeChange?`, `tierChanged`) | Success |
| `NO_CHANGE` (reviseClient) | Every field equals the stored value; nothing written, no audit | Success: Sales CRM returns the current state and ETag |
| `ALREADY` | Exactly when the bank is already in the target status (`activate` on `ACTIVE`, `deactivate` on `INACTIVE`, `restore` on `ACTIVE`): nothing is written and no audit event is published, so a replay is harmless | Confirm Payment: integrity failure `500/0000`. `deactivate`: `409/4126`. `restore`: `409/4127` |
| `NOT_FOUND` | Unknown tenant id | Confirm Payment: integrity failure `500/0000`, logged `error`, whole confirmation rolls back. Client routes: `404/4125` (unknown or still `PROSPECT`) |
| `WRONG_STATE` | Every other status than the target or from-status; `current` says which (`activate`: `INACTIVE`; `deactivate` and `restore`: `PROSPECT`; `reviseClient`: `PROSPECT` or `INACTIVE`). The earlier design text called the activate case `NOT_PROSPECT`; `WRONG_STATE` is the typed outcome | Confirm Payment: integrity failure `500/0000`, logged `error` (cannot occur for an `OPEN` target with a `PROSPECT` bank). `current: PROSPECT`: `404/4125`. `reviseClient` `current: INACTIVE`: `409/4126` |
| `STALE` (reviseClient) | The tenant row version changed after Sales CRM verified `If-Match` | `412/4105` |
| `UNAVAILABLE` (`Unavailable`) | The store cannot be read or written; typed value with `dependency` and `owner`, never a thrown error | `503/4107` (Sales CRM unavailable; Confirm Payment too); nothing is committed |

An unavailable dependency never becomes a successful transition.

## 8\. Data and index

- Writes `tenants` (Tenant Management-owned) only. The published view `tenant_bank_projection` is unchanged (it already exposes `organisation_status`); the ADR-0006 published-view contract test is untouched.

- Migration `20261101110000_tenant_lifecycle` (built; named `20261101090000_tenant_lifecycle` in the design): two columns, the one-time backfill of banks already `LIVE` (idempotent, no audit event, preflight run on a disposable database), CHECK constraints `CK_tenants_organisation_status` and `CK_tenants_lifecycle_shape`, index `IX_tenants_organisation_status (organisation_status, tenant_id) INCLUDE (activated_at)`, plus the two provisional filtered indexes `IX_sales_targets_completed` and `IX_sales_prospects_live`. PO answer 2026-11-01: no `LIVE` bank exists in dev, QA or UAT, so the backfill is a no-op there; the preflight count stays in the release runbook. Slice 4 added no migration.

## 9\. Audit and logging

- Tenant Management publishes in the caller's unit of work: `BANK_ACTIVATED`, `BANK_DEACTIVATED`, `BANK_RESTORED`, `BANK_UPDATED` (all built; resource `TENANT`). The first three carry ids and the status change only. `BANK_UPDATED` has metadata `tenantId`, `tenantCode` and `changedFieldCount`, and `changes[]` listing the changed field names; as built, only two entries carry values (PO answer A27, D20): the registration number (before and after, the canonical stored forms) and the bank type id (old and new catalogue ids); every other entry is a name with `before: null` and `after: null`, and the PIN code field is named `postalCode` (the audit content policy refuses a field named like a PIN). No contact, name, email, phone or address value is ever recorded. The earlier statement that no registration number value appears in the event is superseded: the registration number appears in the audit change set only, never in a log line.

- The Sales CRM events (`TARGET_PAYMENT_CONFIRMED` unchanged, `CLIENT_UPDATED`, `CLIENT_DEACTIVATED`, `CLIENT_RESTORED`) belong to Sales CRM.

- No log line on success; the audit events are the record. No name, email, phone, registration number or contact value is logged or audited.

## 10\. Verification and acceptance criteria

Required implementation tests (record test plan), not tests executed by publishing this page:

- Unit: each transition and each refusal outcome; `activate` rolled back together with Confirm Payment.

- Integration (real SQL): backfill idempotence and its preflight; CHECK constraints and shape; `UPDATE ... WHERE` races (two activations, deactivate versus restore); lock order checked by `lock-order.spec`; pipeline regression (an `ACTIVE` bank is absent from the Sales Pipeline list, summary, `countPending` and backlog; Assign Target answers `409/4103`).

- E2E: Confirm Payment makes the bank `ACTIVE`; deactivate and restore through the Sales CRM routes.

- Mutation checks per the writing-tests skill.

## 11\. Open points

- None remain for this contract: the record fixes the methods, parameters, outcomes, the exact meaning of `ALREADY`, the `reviseClient` input and handling, the lock method and the caller mapping.

## 12\. Source documents and change note

- 3.5.4. Tenant Management API Index [[3.5.4. Tenant Management API Index]]

- 3.5.11. Sales CRM API Index [[3.5.11. Sales CRM API Index]]

- Repository: docs/decisions/2026-11-01-active-clients.md, ADR-0065, ADR-0061 and ADR-0042 addenda.

**Change note 2026-11-01:** new page, design only (NOT STARTED).

**Change note 2026-11-01 (re-sync):** rewrote section 5 to the final contract (lock, activate, deactivate, restore, reviseClient; typed outcomes; full reviseClient input and handling); removed `readClientStatuses` (replaced by `statusesOf` of 3.5.4.I2); fixed the meaning of `ALREADY` and the route mapping in section 7; clarified the lock re-acquire rule in sections 5.5 and 6; removed the open points of section 11. Still design only (NOT STARTED).

**Change note 2026-11-01 (one bank per user):** section 5.2 now says every user who belongs to this bank is refused by the gate (PO ruling A29). Still design only (NOT STARTED).

**Change note 2026-11-01 (slice 1 built):** status changed from design only to PARTIAL: lock, activate, deactivate and restore are built on local branch feat/active-clients (slice 1), local validation only, not committed, pushed or deployed; reviseClient is deferred to Edit Client (3.5.11.33, NOT STARTED). The lifecycle lock is item 3 of the canonical lock order and the later steps are renumbered 4 to 14; the step numbers quoted in sections 5.4 and 6 follow. Tenant 4002 message ruling A30 ("Access to this organisation is currently disabled.") does not change this contract.

**Change note 2026-11-01 (slice 4 built):** status changed from PARTIAL to BUILT. `reviseClient` (one conditional write on the bank row version; outcomes `REVISED`, `NO_CHANGE`, `STALE`, `WRONG_STATE`, `NOT_FOUND`, `UNAVAILABLE`; `REVISED` carries `changedFields`, `registrationNumberChange`, `bankTypeChange`, `tierChanged` and `tenantCode`) and the `BANK_UPDATED` audit event (metadata `tenantId`, `tenantCode`, `changedFieldCount`) are built in commit 75d900b on feat/active-clients; local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. Migration name corrected to `20261101110000_tenant_lifecycle`. The only consumer of `reviseClient` is Edit Client Details (3.5.11.33).
