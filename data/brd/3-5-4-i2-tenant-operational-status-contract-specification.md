---
pageId: "138477578"
title: "3.5.4.I2. Tenant Operational Status Contract Specification"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-11-02T03:46:36.142Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138477578/3.5.4.I2.+Tenant+Operational+Status+Contract+Specification"
parentId: "117866723"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.4. Tenant Management API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.4.I2. Tenant Operational Status Contract Specification

note685e0d1ecb90panel\_c1

**Built on feat/active-clients (slice 1, commit a8a463b; consumers in slices 2 to 4, slice 4 commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. BUILT:** `statusesOf` and `lockActive`. New INTERNAL contract, design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, A17, A20, A22, D24, D26, D27; ADR-0065, ADR-0066). Re-synced 2026-11-01 with the corrected record: result shapes fixed, `readClientStatuses` dropped. The lock step `tenants:lifecycle:<id>` is item 3 of the canonical lock order (later steps renumbered 4 to 14). See 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]]. Publication is not CI or deployment evidence.

**Built on feat/active-clients (slice 1, commit a8a463b; consumers in slices 2 to 4, slice 4 commit 75d900b); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. BUILT:** `statusesOf` and `lockActive`. New INTERNAL contract, design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, A17, A20, A22, D24, D26, D27; ADR-0065, ADR-0066). Re-synced 2026-11-01 with the corrected record: result shapes fixed, `readClientStatuses` dropped. The lock step `tenants:lifecycle:<id>` is item 3 of the canonical lock order (later steps renumbered 4 to 14). See [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index). Publication is not CI or deployment evidence.

## 1\. Contract name

Tenant Operational Status (`TENANT_OPERATIONAL_STATUS_PORT`).

## 2\. Purpose

A read-only view of a bank's status for modules that may not read `tenants` (ADR-0006, ADR-0024). It serves:

- **The tenant access gate** (`EXTERNAL_TENANT_ACCESS_PORT`, 3.5.2.I4): Authorization asks the status of the one bank the external role holder belongs to (one bank per user, A29).

- **The controlled Bank HR Head invitation** (3.5.2.15 and 3.5.2.17 section 13, 3.5.1.I4): at plan time and again at activation the tenant must be `ACTIVE`; `lockActive` takes the lifecycle lock so an invitation cannot race a deactivation.

Operational means exactly `ACTIVE` (constant `OPERATIONAL_ORGANISATION_STATUS = ['ACTIVE']`). `PROSPECT` and `INACTIVE` are not operational (the Tenant Resolver of ADR-0042 treats them as `TenantSuspendedException`, `403/4002`).

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | Application contract (in-process port) |
| API exposure | INTERNAL |
| Owner | Tenant Management |
| Consumers | Authorization (tenant access gate, controlled invitation); Identity |
| Transport | In-process only; no HTTP route |
| Port | `TENANT_OPERATIONAL_STATUS_PORT` in `src/shared/tenancy/tenant-operational-status-port.ts` (types and tokens only) |
| Status | BUILT: statusesOf, lockActive. Built on feat/active-clients (slice 1, commit a8a463b), local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. Exposure INTERNAL. |

## 4\. Methods

```typescript
interface TenantOperationalStatusPort {
  statusesOf(tenantIds: readonly string[], uow?: UnitOfWork):
    Promise<{ status: 'READ'; statuses: ReadonlyMap<string, TenantStatus> } | Unavailable>;
  lockActive(tenantId: string, uow: UnitOfWork):
    Promise<{ status: 'ACTIVE' }
      | { status: 'NOT_ACTIVE'; current: 'PROSPECT' | 'INACTIVE' }
      | { status: 'UNKNOWN' } | Unavailable>;
}

type TenantStatus = 'PROSPECT' | 'ACTIVE' | 'INACTIVE';
type Unavailable = { status: 'UNAVAILABLE'; dependency: string; owner: 'TENANT_MANAGEMENT' | 'AUTHORIZATION' | 'IDENTITY' };
// Ids are lower-cased UUID strings; the map is keyed by the lower-cased id. Never throws for a refusal or an outage.
```

An unreadable dependency is always the typed `Unavailable` value, never a thrown error. The caller answers `503/2020` when `owner` is `AUTHORIZATION` and `503/4107` otherwise (Sales CRM), or the step's own `503` in Identity's flows. `readClientStatuses`, named in the earlier draft, is dropped: Sales CRM uses `statusesOf` too (3.5.4.I1 no longer has it either).

### 4.1 statusesOf(tenantIds, uow?)

- Read-only; takes no lock. With a `uow` it reads inside the caller's unit of work, without one it reads on its own.

- Input: 1 to 1,000 distinct ids (`TENANT_STATUS_BATCH_MAX`); the caller chunks larger sets. An empty list returns an empty map (`{ status: 'READ', statuses: <empty> }`).

- Result: `{ status: 'READ'; statuses: ReadonlyMap<string, TenantStatus> }` or `Unavailable`. The map is keyed by the lower-cased tenant id; **an unknown id is absent from the map** (the caller reads absence as unknown). No paging: the bound is the batch limit.

- Used by the tenant access gate (through `EXTERNAL_TENANT_ACCESS_PORT`, 3.5.2.I4) for the tenant of the user's tenant-scoped external assignment (one bank per user, A29; the batch form serves only the defensive data-fault case of several tenants), by Identity for the invitation's `target_tenant_id` in the not-yet-active invitee steps (`statusesOf([targetTenantId])`), and by Sales CRM for its client reads.

### 4.2 lockActive(tenantId, uow)

- Takes the lifecycle lock `tenants:lifecycle:<tenantId>` (canonical step 3, Exclusive) in the caller's unit of work (`uow` required) and answers `{ status: 'ACTIVE' }`, `{ status: 'NOT_ACTIVE'; current: 'PROSPECT' | 'INACTIVE' }`, `{ status: 'UNKNOWN' }` or `Unavailable`.

- Used by Invite and Resend HR Admin (through `BANK_FIRST_USER_PORT`): the lock is taken after the invitee email lock (1) and the invitee user security gate (2), before the Authorization role locks (8) and assignment lock (9) and Sales CRM's prospect gate (10).

## 5\. Lock order and concurrency

- `statusesOf` takes no lock.

- `lockActive` takes step 3 of `CANONICAL_LOCK_ORDER` (later steps renumbered 4 to 14); because Deactivate Client takes the same lock, an invitation and a deactivation for one bank are serialised: one succeeds and the other is refused, never an invitation on an inactive bank.

## 6\. Typed outcomes and caller mapping

| Typed result | Caller maps to |
| --- | --- |
| `lockActive` = `ACTIVE` | Continue |
| `lockActive` = `NOT_ACTIVE` (`current` `PROSPECT` or `INACTIVE`) | Controlled invitation refuses with `TENANT_NOT_ACTIVE` carrying `current` (3.5.1.I4): `PROSPECT` is `404/4125`, `INACTIVE` is `409/4126` at the Sales CRM route |
| `lockActive` = `UNKNOWN` | Controlled invitation refuses with `TENANT_NOT_ACTIVE`, `current: UNKNOWN` (3.5.1.I4): `404/4125` at the Sales CRM route |
| `UNAVAILABLE` on `statusesOf` in the tenant access gate | Gate answers `UNAVAILABLE`: `503/1073` at the access-token guard, the step's own `503` in the login flows (`1003`, `1010`, `1019`). Fail closed: never an allow, never a misleading `4002` |
| `statusesOf` in the not-yet-active invitee steps: id absent or status not `ACTIVE` | The step refuses with its own code (`1001`, `1040`, `1046`; table "Tenant gate per step" of the record); an unknown id is refused like a non-active bank |
| `UNAVAILABLE` in the controlled invitation (`lockActive`) | Refuses (an unreadable status still refuses); Sales CRM maps the invitation port's `UNAVAILABLE` to `503/4107` |

An unavailable read never becomes an `ACTIVE` answer.

## 7\. Data

- Reads `tenants.organisation_status` (Tenant Management-owned). No new published view and no view change.

## 8\. Audit and logging

The port publishes no audit event and logs nothing per call. Refusals are audited by their callers (login failure reason `TENANT_INACTIVE`; `CLIENT_COMMAND_REFUSED` for the refused Sales CRM client commands, slice 4 review ruling R4). The guard logs one `debug` line with the step and the tenant id for a refusal and `warn` for a `503`. No personal value is logged.

## 9\. Verification, acceptance criteria and open points

Required implementation tests, not tests executed by publishing this page:

- Unit: gate outcomes including `UNAVAILABLE`; controlled plan refusals (`PROSPECT`, `INACTIVE`, unknown tenant); the `ACTIVE` check of the gate flipped by a mutation check must fail a test.

- Integration (real SQL): invite versus deactivate never leaves an invitation on an inactive bank; `lock-order.spec`.

**Open points:** none remain for this contract. The record fixes the result shape of `statusesOf` (map keyed by lower-cased id, unknown id absent, empty list returns an empty map) and the typed outcomes of `lockActive`.

## 10\. Source documents and change note

- 3.5.4. Tenant Management API Index [[3.5.4. Tenant Management API Index]]

- Repository: docs/decisions/2026-11-01-active-clients.md, ADR-0065, ADR-0066, ADR-0042 addendum.

**Change note 2026-11-01:** new page, design only (NOT STARTED).

**Change note 2026-11-01 (re-sync):** fixed the result shapes of `statusesOf` (1 to 1,000 ids, map keyed by lower-cased id, unknown id absent, empty list returns an empty map) and `lockActive` (`ACTIVE` | `NOT_ACTIVE` with `current` | `UNKNOWN` | `UNAVAILABLE`); stated that `readClientStatuses` is dropped; added the `Unavailable` vocabulary; removed the open points. Still design only (NOT STARTED).

**Change note 2026-11-01 (one bank per user):** the gate consumer wording now names the one bank a user belongs to (PO ruling A29) instead of the banks of several memberships. Still design only (NOT STARTED).

**Change note 2026-11-01 (slice 1 built):** status changed from design only to BUILT: `statusesOf` and `lockActive` are built on local branch feat/active-clients (slice 1), local validation only, not committed, pushed or deployed. The lifecycle lock is item 3 of the canonical lock order and the later steps are renumbered 4 to 14; the step numbers quoted in section 4.2 follow. Tenant 4002 message ruling A30 ("Access to this organisation is currently disabled.") does not change this contract.

**Change note 2026-11-01 (slice 1 committed):** slice 1 is committed as a8a463b on feat/active-clients; the consumers (access gate slice 2, bank first user slice 3, client routes slice 4 commit 75d900b) are built. The earlier wording "not committed" no longer applies. Merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed.
