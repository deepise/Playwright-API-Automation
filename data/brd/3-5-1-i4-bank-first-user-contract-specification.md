---
pageId: "137560304"
title: "3.5.1.I4. Bank First User Contract Specification"
spaceKey: "MIDAS"
version: 9
lastModified: "2026-11-02T03:37:37.723Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/137560304/3.5.1.I4.+Bank+First+User+Contract+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.I4. Bank First User Contract Specification

noteeaafb7e84bccpanel\_c1

**Built 2026-11-01 (Active Clients slice 3, BUILT).** INTERNAL contract, design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, A11, A13 to A17, A22, D24 to D26, D28, D29; ADR-0066) and built in slice 3 ("Build log: slice 3" in the record, commit 0040c56 on branch feat/active-clients). Evidence: local validation only (unit, integration on real SQL and end-to-end); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. Implemented in `src/shared/identity/bank-first-user-port.ts` and Identity's `BankFirstUserService`. See 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]]. Publication is not CI or deployment evidence.

**Built 2026-11-01 (Active Clients slice 3, BUILT).** INTERNAL contract, design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, A11, A13 to A17, A22, D24 to D26, D28, D29; ADR-0066) and built in slice 3 ("Build log: slice 3" in the record, commit 0040c56 on branch feat/active-clients). Evidence: local validation only (unit, integration on real SQL and end-to-end); merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. Implemented in `src/shared/identity/bank-first-user-port.ts` and Identity's `BankFirstUserService`. See [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index). Publication is not CI or deployment evidence.

## 1\. Contract name

Bank First User (`BANK_FIRST_USER_PORT`).

## 2\. Purpose

Lets Sales CRM invite, re-invite and read the state of a bank's first user, the Bank HR Head (existing system role `BANK_HR_HEAD`; "HR Admin" is a UI label only), without writing Identity or Authorization tables (ADR-0006) and without lifting the `503/1056` refusal that the generic Send User Invitation (3.5.1.16) gives every bank role. Identity answers "who is this bank's HR Head and in what state" from its own facts; Sales CRM joins nothing across modules.

- **Invite HR Admin** (3.5.11.31) calls `invite`; **Resend HR Admin Invitation** (3.5.11.32) calls `resend`.

- **List Active Clients** (3.5.11.27) calls `readStates`; **Get Client Details** (3.5.11.30) calls `readDetail`; **Get Active Clients Summary** (3.5.11.28) calls `summarize`.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | Application contract (in-process port) |
| API exposure | INTERNAL |
| Owner | Identity (backed by `BankFirstUserInvitationService`, which does not go through `UserInvitationService`) |
| Primary consumer | Sales CRM (the only consumer) |
| Transport | In-process only; no HTTP route |
| Port | `BANK_FIRST_USER_PORT` in `src/shared/identity/bank-first-user-port.ts` (types and tokens only) |
| Status | BUILT 2026-11-01 (Active Clients slice 3, commit 0040c56; called by the Sales CRM routes 3.5.11.27 to 3.5.11.32 built in slice 4, commit 75d900b). Local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed. |

## 4\. Methods

```typescript
interface BankFirstUserPort {
  invite(uow: UnitOfWork, command: {
    actor: AuthenticatedPrincipal; tenantId: string;
    firstName: string; middleName?: string; lastName: string;
    email: string; countryCode: string; mobileNumber: string; ipAddress?: string;
  }): Promise<{ status: 'INVITED'; userId: string; invitationId: string; expiresAt: Date; notificationId: string } | Refusal | Unavailable>;
  resend(uow: UnitOfWork, command: { actor: AuthenticatedPrincipal; tenantId: string; ipAddress?: string }):
    Promise<{ status: 'RESENT'; invitationId: string; expiresAt: Date; resendCount: number; resendsRemaining: number; nextResendAt: Date; notificationId: string } | Refusal | Unavailable>;
  dispatchQueued(notificationId: string): Promise<void>;   // after the caller commits; best effort
  readStates(tenantIds: readonly string[], uow?: UnitOfWork):
    Promise<{ status: 'READ'; states: ReadonlyMap<string, HrAdminState> } | Unavailable>;
  readDetail(tenantId: string, uow?: UnitOfWork):
    Promise<{ status: 'READ'; firstUser: FirstUserDetail | null } | Unavailable>;
  summarize(tenantIds: readonly string[], uow?: UnitOfWork):
    Promise<{ status: 'READ'; invited: number; active: number } | Unavailable>;
}

type HrAdminState = 'NOT_INVITED' | 'INVITED' | 'ACTIVE';
type InvitationFact = { invitationId: string; status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED' | 'SUPERSEDED';
  sentAt: Date; lastSentAt: Date; expiresAt: Date; resendCount: number; resendsRemaining: number; nextResendAt: Date };
type FirstUserDetail = { userId: string; firstName: string; middleName: string | null; lastName: string;
  email: string; phone: string; userStatus: string; state: HrAdminState; invitedByUserId: string; invitedAt: Date;
  invitationsSent: number; invitation: InvitationFact | null };
type Refusal = { status: 'REFUSED'; reason: RefusalReason; current?: 'PROSPECT' | 'INACTIVE' | 'UNKNOWN'; retryAfterSeconds?: number };
type Unavailable = { status: 'UNAVAILABLE'; dependency: string; owner: 'TENANT_MANAGEMENT' | 'AUTHORIZATION' | 'IDENTITY' };
// RefusalReason is listed in section 7. No HTTP envelope in-process. A refusal or an outage is a typed value, never a thrown error.
```

The method names, parameters, result types, the unit-of-work requirement and the refusal vocabulary are fixed by the design record. `uow` is required where shown: the callee enlists in the caller's unit of work and commits nothing. Ids are lower-cased UUID strings; maps are keyed by the lower-cased id. `dispatchQueued(notificationId)` is called after the caller commits; it is best effort (the Notifications job recovers a missed one). `readDetail` returns RAW contacts (the decrypted email and the joined phone `+<countryCode><mobileNumber>`): Identity does not know who the caller may see them, so Sales CRM masks them (`contactDisclosureOf`, `maskEmail`, `maskPhone`) before anything reaches a response and never logs or audits them; Sales CRM resolves `invitedByUserId` to a name through `ProspectOwnerLabels`. The route-level field lists below are those of 3.5.11.31, 3.5.11.32 and 3.5.11.30.

### 4.1 invite(input, uow)

- Inputs: the bank (`tenantId`), the Sales user as actor, and the invitee: `firstName`, `lastName`, optional `middleName`, `email`, `countryCode`, `mobileNumber` (platform phone rule `normalizePhoneNumber`; email normalised and encrypted at rest). The designation is fixed (`"HR Admin"`), not an input and not stored.

- Outputs (what the route returns on `201`): `userId`, `invitationId`, `expiresAt`; the route adds `tenantId`, `hrAdminState: "INVITED"`, `deliveryStatus: "QUEUED"`. The token and link are never returned.

- In the caller's unit of work: the user (created `INVITED`, or an invited-only user reused with the phone replaced); the invitation, with the new column `user_invitations.target_tenant_id` and the Sales user as `invited_by_user_id`; a `PENDING` `BANK_HR_HEAD` assignment scoped to that tenant (through the controlled option of `INVITATION_ASSIGNMENT_PORT`, 3.5.2.15 and 3.5.2.17 section 13); the encrypted `USER_INVITATION` email in the transactional outbox. After commit the dispatch is woken. One email only, same template, token service and flow as 3.5.1.16.

- Refuses (typed `Refusal`, nothing written): `ALREADY_INVITED` while the bank has a `PENDING`, unexpired invitation or a first user whose status is `ACTIVE` (an expired, revoked or superseded invitation allows a new one; D10: a deactivated or locked first user also allows one); `EMAIL_UNAVAILABLE` when the email belongs to a user past `INVITED` or has an unexpired pending invitation elsewhere (shared exception `BankFirstUserEmailUnavailableException`, same `1054` and message as 3.5.1.16); `TENANT_NOT_ACTIVE` (with `current`); `RATE_LIMITED` (with `retryAfterSeconds`); plus `STEP_UP_REQUIRED`, `NOT_PERMITTED`, `INVALID_REQUEST` (section 7). An outage is the typed `Unavailable` value. Identity's invitation-management limiter is 10 per actor and 30 per IP per 60-second window (`IDENTITY_INVITATION_MANAGEMENT_RATE_LIMIT_PER_ACTOR`, `_PER_IP`, `_WINDOW_SECONDS`; corrected in D29).

- One bank per user (PO ruling 2026-11-01, A29, D33): the controlled path reuses an invited-only user only when every invitation of that user targets the same tenant; otherwise it refuses `EMAIL_UNAVAILABLE` (`409/1054`). The generic Send User Invitation (3.5.1.16) never reuses an invited-only user who has a tenant-targeted invitation (`409/1054`). A separate login per bank needs a different email (outside this batch). This is a ruling, not a database constraint (Risk 6).

### 4.2 resend(input, uow)

- No body. Valid only while the bank's invitation is `PENDING` and unexpired. Reuses `InvitationTokenService.rotate` and its checks: the token rotates, the previous email is withdrawn, a new email is queued, `target_tenant_id` is kept.

- Outputs (route `200`): `invitationId`, `expiresAt`, `resendCount`, `resendsRemaining`, `nextResendAt`.

- Refuses (typed `Refusal`): `NOT_RESENDABLE` (none, expired, revoked or accepted); `COOLDOWN` (at least `IDENTITY_INVITATION_RESEND_COOLDOWN_SECONDS`, default 30, between sends; with `retryAfterSeconds`); `LIMIT` (at most `IDENTITY_INVITATION_MAX_RESENDS`, default 5); `TENANT_NOT_ACTIVE`; `RATE_LIMITED`; and the common refusals of section 7. An outage is `Unavailable`.

### 4.3 readStates(tenantIds)

- Input: 1 to 1,000 ids. Result `{ status: 'READ'; states: ReadonlyMap<string, HrAdminState> }` or `Unavailable`; a tenant with no first-user invitation is absent from the map (the caller reads absence as `NOT_INVITED`). Read-only, no lock. Called with the page's tenant ids (at most 100) after the list page is cut. `hrAdminState`: `ACTIVE` when the first user's `users.status = ACTIVE`; `INVITED` when the latest invitation is `PENDING` and unexpired; otherwise `NOT_INVITED` (this covers invited-but-expired or revoked, so the UI offers Send Invite again).

### 4.4 readDetail(tenantId)

- One id. Result `{ status: 'READ'; firstUser: FirstUserDetail | null }` or `Unavailable`; `firstUser` is `null` when the bank never had a first-user invitation. Read-only, no lock. `FirstUserDetail`: `userId`, `firstName`, `middleName | null`, `lastName`, `email`, `phone`, `userStatus`, `state`, `invitedByUserId`, `invitedAt`, `invitationsSent` (sum of `resend_count + 1` over the bank's invitations) and `invitation` (`InvitationFact`: `invitationId`, status `PENDING | ACCEPTED | EXPIRED | REVOKED | SUPERSEDED` with a `PENDING` one past `expires_at` reported `EXPIRED`, `sentAt`, `lastSentAt`, `expiresAt`, `resendCount`, `resendsRemaining`, `nextResendAt`) or `null`. **The contacts are RAW** (decrypted email, joined phone); contact masking (`maskEmail`, `maskPhone`) is Sales CRM's decision and is applied by Sales CRM, not by this port.

### 4.5 summarize(tenantIds)

- Input: 1 to 1,000 ids (`FIRST_USER_STATE_BATCH_MAX`); the caller sums chunks. Result `{ status: 'READ'; invited: number; active: number } | Unavailable`. Read-only, no lock. `invited`: banks whose Bank HR Head has a `PENDING`, unexpired invitation (a revoked, expired, superseded or accepted one does not count); `active`: banks whose Bank HR Head user is `ACTIVE`. A bank is in at most one of the two. Identity never reads `tenants`; Sales CRM never reads Identity tables.

## 5\. Authority and unchanged behaviour

- The authority to invite (Super Admin for any client, otherwise the exact current owner of the client) is Sales CRM's rule (A14), re-checked by Sales CRM after Identity's locks under the prospect gate; a transfer racing the invitation rolls it back. Authorization re-confirms `SALES_CRM.CLIENT.INVITE_HR_ADMIN` with step-up MFA inside the controlled option.

- **Unchanged on purpose** (ADR-0066): `UserInvitationService` still refuses every `EXTERNAL` role with `503/1056`; `TENANT_HIERARCHY_PORT` stays bound to `UnavailableTenantHierarchyAdapter`; region and branch positions and every other external role stay refused. The Bank HR Head can be invited, accept, set a password and sign in, but tenant-scoped authorization decisions keep answering `503/2020` until a real hierarchy adapter ships (PO 2026-11-01: invite and login only for now).

- A bank first user gets no business profile and no employee code (D9, not yet verified against List Users and the directory).

## 6\. Lock order and concurrency

`invite` and `resend` run in the caller's unit of work in the canonical order of `src/shared/database/lock-order.ts`:

1. **Invitee email lock** (1).

2. **Invitee user security gate** (2).

3. **Tenant lifecycle lock** `tenants:lifecycle:<tenantId>` (3), through `TENANT_OPERATIONAL_STATUS_PORT.lockActive` (3.5.4.I2).

4. **Authorization role locks** (8) and **assignment lock** (9).

5. **Sales CRM prospect gate** (10): Sales CRM re-reads the owner and refuses, rolling back, if it is no longer the caller.

Two simultaneous invitations for one bank leave exactly one success and one `ALREADY_INVITED`. An invitation and a deactivation of the same bank are serialised. `readStates`, `readDetail` and `summarize` take no lock. No NOLOCK, dirty reads, provider or network I/O, or early lock release. See 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]] for the full 14-step lock order.

## 7\. Typed outcomes and caller mapping

| Typed refusal | Sales CRM maps to |
| --- | --- |
| `EMAIL_UNAVAILABLE` | `409/1054` (as 3.5.1.16) |
| `ALREADY_INVITED` | `409/4128` |
| `NOT_RESENDABLE` | `409/4129` |
| `COOLDOWN` | `429/1059` with `Retry-After` (`retryAfterSeconds`) |
| `LIMIT` | `403/1060` |
| `RATE_LIMITED` | `429/4108` with `Retry-After` (Identity's invitation-management limiter, `retryAfterSeconds`) |
| `TENANT_NOT_ACTIVE` | `TENANT_NOT_ACTIVE` carries `current` (`UNKNOWN`, `PROSPECT` or `INACTIVE`): `UNKNOWN` or `PROSPECT` is `404/4125`; `INACTIVE` is `409/4126` (the route normally answers these before calling the port) |
| `UNAVAILABLE` (write path) | Follows the shared rule: `503/2020` when `owner` is `AUTHORIZATION`, `503/4107` otherwise; nothing is committed (the caller rolls back its unit of work) |
| `UNAVAILABLE` (read path: list, summary, details) | `503/4107`; no partial rows and no ETag are returned |

An unavailable dependency never becomes `NOT_INVITED` or zero counts.

Built behaviour: every refusal and every outage is a typed value and the caller rolls back its unit of work; the port throws no error for them. No new error code was added in slice 3 (commit 0040c56). The codes `4125` to `4129` in the mapping above are built in slice 4 (commit 75d900b, local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed): the Sales CRM routes 3.5.11.31 and 3.5.11.32 map them. Authorization answers map inside the port as: `NOT_PERMITTED`, `ROLE_UNAVAILABLE`, `SCOPE_NOT_ELIGIBLE` and `FEATURE_DISABLED` are `NOT_PERMITTED`; `TARGET_USER_INELIGIBLE` and `DUPLICATE_ASSIGNMENT` are `EMAIL_UNAVAILABLE`; `STEP_UP_MFA_REQUIRED` is `STEP_UP_REQUIRED`. Refusal order inside `invite`: rate limit, `TENANT_NOT_ACTIVE`, `ALREADY_INVITED`, `EMAIL_UNAVAILABLE`, then Authorization's authority and step-up.

## 8\. Data and index

- Migration `20261101120000_external_tenant_gate` (built in slice 2, pulled forward from the designed name `20261101100000_invitation_target_tenant`; slice 3 adds no migration): `user_invitations.target_tenant_id UNIQUEIDENTIFIER NULL`, FK `user_invitations_target_tenant_id_fkey` to `tenants(tenant_id)` (NO ACTION), filtered index `IX_user_invitations_target_tenant (target_tenant_id, created_at DESC) INCLUDE (...) WHERE target_tenant_id IS NOT NULL`. Existing rows stay `NULL`; only `BankFirstUserInvitationService` writes a value. `login_attempts` failure-reason CHECK gains `TENANT_INACTIVE` (same migration).

- `users` gets no tenant column; membership stays the Authorization assignment scope. Invitation purpose marker `BANK_FIRST_USER` is metadata only.

## 9\. Audit and logging

- `invite`: Identity `USER_INVITED` and `USER_INVITATION_SENT` in the same transaction (actor the Sales user, metadata `purpose: BANK_FIRST_USER`, `tenantId`). `resend`: `USER_INVITATION_RESENT`. Sales CRM adds `CLIENT_HR_ADMIN_INVITED` and `CLIENT_HR_ADMIN_INVITATION_RESENT` (ids only). A refusal of Invite HR Admin or Resend HR Admin Invitation that Sales CRM decides is audited as `CLIENT_COMMAND_REFUSED` (resource `SALES_CLIENT`, outcome `DENIED` or `FAILED`, with a `reason`): the single refusal event used by all Active Clients commands, not separate `DENIED` and `FAILED` event types (docs/decisions/2026-11-01-active-clients.md, R4).

- Reads publish nothing. Logs: `warn` on an outage or a rate-limit; never a name, email or phone.

## 10\. Verification and acceptance criteria

Built in slice 3 and run locally (unit, integration on real SQL, end-to-end, with mutation checks); not run in GitHub CI or on a deployed environment. Acceptance criteria:

- Unit: invitation authority (Super Admin any, exact owner only, Head non-owner refused, Manager of the owner refused); controlled plan refusals; resend cooldown and limit; HR state derivation (pending, expired, revoked, accepted, deactivated user); KPI definition (non-`PENDING` invitations not counted; batch splitting at 1,000).

- Integration (real SQL): two concurrent invitations for one bank (one wins, one `4128`); invite versus deactivate (never an invitation on an inactive bank); owner transfer racing an invitation (rolls back); lock order checked by `lock-order.spec`.

- E2E: invite, resend, cooldown, limit, accept the invitation, sign in as the Bank HR Head; the existing e2e that expects `1056` for a bank role through `POST /identity/invitations` must keep passing.

## 11\. Open points

- None remain for this contract: the record fixes the result types, that `readDetail` returns raw contacts masked by Sales CRM, how `TENANT_NOT_ACTIVE` carries `current`, and that an Authorization outage is the typed `Unavailable` value (`503/2020`).

## 12\. Source documents and change note

- 3.5.1. Identity & Authentication API Index [[3.5.1. Identity & Authentication API Index]]

- 3.5.1.16. Send User Invitation API Specification [[3.5.1.16. Send User Invitation API Specification]]

- 3.5.1.17. Resend User Invitation API Specification [[3.5.1.17. Resend User Invitation API Specification]]

- Repository: docs/decisions/2026-11-01-active-clients.md, ADR-0066, ADR-0065.

**Change note 2026-11-01:** new page, design only (NOT STARTED).

**Change note 2026-11-01 (re-sync):** fixed the signatures and result types of invite, resend, dispatchQueued, readStates, readDetail and summarize; replaced the string refusal list with the typed `Refusal` (reasons `TENANT_NOT_ACTIVE` with `current`, `ALREADY_INVITED`, `NOT_RESENDABLE`, `EMAIL_UNAVAILABLE`, `COOLDOWN`, `LIMIT`, `RATE_LIMITED`, `STEP_UP_REQUIRED`, `NOT_PERMITTED`, `INVALID_REQUEST`) and its route mapping; stated that `readDetail` returns raw contacts masked by Sales CRM; corrected decision references (D9, D10) and the limiter (10 per actor, 30 per IP per 60 s); removed the open points. Still design only (NOT STARTED).

**Change note 2026-11-01 (slice 3 built):** status changed to BUILT (local validation only, commit 0040c56 on feat/active-clients, not pushed or deployed). Built as specified, with these clarifications: (1) no new error code and no new audit event type: `4125` to `4129` stay designed until Sales CRM routes 3.5.11.31 and 3.5.11.32 map them, and `CLIENT_HR_ADMIN_INVITED` and `_RESENT` and the route-level `DENIED` / `FAILED` events belong to those routes; the Identity events carry `purpose: BANK_FIRST_USER` and `tenantId` in metadata; (2) the bank lifecycle lock is taken first in Verify Activation MFA (3.5.1.14), before the user row is written, and again (re-entrant) in Authorization's `activate` when `targetTenantId` is passed; (3) one bank per user is read strictly: an existing identity is reusable only if invited-only, with no usable credential, no unexpired pending invitation and every invitation it holds, whatever its status, for this same bank; otherwise `EMAIL_UNAVAILABLE`; (4) the first user of a bank is the invitee of the bank's latest invitation (creation time, then id); `ALREADY_INVITED` is that invitation being `PENDING` and unexpired or its invitee being `ACTIVE`; (5) `ROLE_DIRECTORY` is also provided through `AuthorizationPortsModule` so Identity can resolve the Bank HR Head role id; (6) the invitation-management budget counts every attempt, refused ones included, before any lock.
