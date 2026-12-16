---
pageId: "138477599"
title: "3.5.2.I4. External Tenant Access Contract Specification"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-11-02T03:37:53.840Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/138477599/3.5.2.I4.+External+Tenant+Access+Contract+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["tenants"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.I4. External Tenant Access Contract Specification

notea31dffafc8fcpanel\_c1

**Built 2026-11-01 (Active Clients slice 2, BUILT).** INTERNAL contract, design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, A17, A20, A20a, A21, D7, D26, D27; ADR-0065, ADR-0066) and built in slice 2 ("Build log: slice 2" in the record). Evidence: local validation only (unit, integration and e2e green on a freshly migrated and seeded database); GitHub Actions and deployment have not run. See 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

**Built 2026-11-01 (Active Clients slice 2, BUILT).** INTERNAL contract, design approved by the PO on 2026-11-01 (docs/decisions/2026-11-01-active-clients.md, A17, A20, A20a, A21, D7, D26, D27; ADR-0065, ADR-0066) and built in slice 2 ("Build log: slice 2" in the record). Evidence: local validation only (unit, integration and e2e green on a freshly migrated and seeded database); GitHub Actions and deployment have not run. See [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

## 1\. Contract name

External Tenant Access (`EXTERNAL_TENANT_ACCESS_PORT`), the tenant access gate.

## 2\. Purpose

Enforces the platform-wide thumb rule (ADR-0065): any `EXTERNAL` role holder can log in and act only while its bank is `ACTIVE`. One mechanism: a read-only gate evaluated on every authenticated request and at every point a session or token is created or renewed. It is not session revocation: nothing is deleted or revoked, so after Restore the bank's existing unexpired sessions work again and new logins work.

Authorization owns who belongs to which bank (assignments with a tenant scope); Tenant Management owns the status. This port composes the two: it reads the user's membership in Authorization and asks Tenant Management for the statuses through `TENANT_OPERATIONAL_STATUS_PORT` (3.5.4.I2). No module reads another module's tables and no new published view is added.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | Application contract (in-process port) |
| API exposure | INTERNAL |
| Owner | Authorization |
| Primary consumer | Identity: the access-token guard and the login flows |
| Transport | In-process only; no HTTP route |
| Port | `EXTERNAL_TENANT_ACCESS_PORT` in `src/shared/authorization/external-tenant-access-port.ts` (types and tokens only) |
| Status | Built 2026-11-01 (BUILT): `ExternalTenantAccessService` provided through `AuthorizationPortsModule`, consumed by Identity's `TenantAccessGate` and guard step 3b |

## 4\. Methods

```typescript
interface ExternalTenantAccessPort {
  check(userId: string, uow?: UnitOfWork):
    Promise<{ status: 'ALLOWED' } | { status: 'TENANT_INACTIVE'; tenantId: string } | Unavailable>;
}

type Unavailable = { status: 'UNAVAILABLE'; dependency: string; owner: 'TENANT_MANAGEMENT' | 'AUTHORIZATION' | 'IDENTITY' };
// owner is AUTHORIZATION (membership read) or TENANT_MANAGEMENT (status read). Never throws for a refusal or an outage.
```

It sees only `ACTIVE` assignments; a not-yet-active invitee is outside it by design (section 5).

### 4.1 check(userId, uow?)

- One user belongs to exactly one bank (PO ruling 2026-11-01, A29): a person who works with several banks, or who also holds an internal role, has a separate login per bank. `check` reads the user's `ACTIVE` tenant-scoped assignments of `EXTERNAL`\-category roles (tenant, region or branch scope; `user_role_assignments` by user, existing user index, joined to scopes). None means an internal user: `ALLOWED` at once, no gate. One means that tenant's status is read through `TENANT_OPERATIONAL_STATUS_PORT.statusesOf` and the answer follows it: `ALLOWED` when `ACTIVE`, otherwise `TENANT_INACTIVE`.

- A user with no tenant-scoped external assignment is `ALLOWED` immediately (one indexed read, no status read). There is no exemption for a holder of an internal role: the ruling is that a user never mixes an internal role with a bank role.

- **Defensive default, not a product feature (D7):** if a data fault ever leaves a user with assignments in more than one tenant, `check` fails closed: `ALLOWED` only when every one of those tenants is `ACTIVE`; otherwise `TENANT_INACTIVE` naming the first inactive tenant. It logs one `warn` with the user id and the tenant ids. The invariant is a ruling, not a database constraint (decision record Risk 6); later external-user and bank-role assignment APIs must refuse a second tenant or a mix of internal and bank roles.

- If either read fails the answer is the typed `Unavailable` value (fail closed): never an allow and never a misleading `4002` or `1001`. Each consumer answers its own existing `503` (section 5).

- With a `uow` it reads inside the caller's unit of work; otherwise on its own.

## 5\. Consumers and where the gate applies

| Step | Call | Bank not `ACTIVE` (also unknown) | Status cannot be read |
| --- | --- | --- | --- |
| Access-token guard (`AccessTokenGuard`, 3.5.1.I1, new step 3b after Validate Authenticated Session), every protected route except Logout Current Session (3.5.1.5) | `check(userId)` | `403/4002` (`TenantSuspendedException`, the bank is not `ACTIVE`; message exactly "Access to this organisation is currently disabled.", PO ruling A30); effective at the very next request of an existing session | `503/1073` |
| Login (3.5.1.1), `ACTIVE` account | `check(userId)` | `401/1001`, attempt failed `TENANT_INACTIVE`, no lockout count (the gate runs after the password is verified, so a wrong password still counts toward lockout) | `503/1003` |
| Login (3.5.1.1), `REGISTERED` account (activation path) | `statusesOf([target_tenant_id of its accepted invitation])` | `401/1001`, same reason | `503/1003` |
| Verify Login MFA (3.5.1.2) | `check(userId)` inside `LoginFlowEligibility` | `401/1007` (challenge unusable, as every post-code refusal), attempt failed `TENANT_INACTIVE` | `503/1010` |
| Refresh Access Token (3.5.1.4) | `check(userId)` | `401/1017` (nothing is rotated; the browser's refresh cookie is cleared, so that browser logs in again after Restore) | `503/1019` |
| Validate Invitation (3.5.1.12), read only | `statusesOf([target_tenant_id])` | `400/1040` | `503/1042` |
| Accept Invitation (3.5.1.13) | `statusesOf([target_tenant_id])` in its transaction | `400/1040` (the invitation stays `PENDING`) | `503/1045` |
| Verify Activation MFA (3.5.1.14) | `statusesOf([target_tenant_id])` before activating the assignments. Built in slice 3: Verify Activation MFA takes the bank's lifecycle lock first (before it writes the user) and passes `targetTenantId` to Authorization's `activate`, which re-checks `ACTIVE` under the lock for exactly the controlled shape | `400/1046` | `503/1053` |

Only Logout Current Session is exempt from the guard. Forgot Password and Reset Password stay as they are (they create no session); Resend Login MFA and Resend Activation MFA are not gated (their challenge exists only after a gated step). An invitation without a `target_tenant_id` (every existing invitation) skips the `statusesOf` calls entirely, so internal invitations are untouched.

**Pending-invitee rule.** A bank user's assignment is `PENDING` until activation and `check` only sees `ACTIVE` ones, so for an invitee who is not yet active (an `INVITED` or `REGISTERED` user: no session or assignment exists to look at) the step reads the invitation's own `target_tenant_id` and calls `TENANT_OPERATIONAL_STATUS_PORT.statusesOf([targetTenantId])` (3.5.4.I2); `ACTIVE` passes, anything else (including an unknown id, which is absent from the map) refuses. For an account that is already `ACTIVE`, every step calls `check(userId)`.

**Controlled option on the invitation port (built in slice 3).** This is an amended contract, not a new row: the Authorization invitation port (3.5.2.15 and 3.5.2.17 section 13, `INVITATION_ASSIGNMENT_PORT`, `src/shared/authorization/invitation-assignment-port.ts`) gains the `controlled: { purpose: 'BANK_FIRST_USER', tenantId }` option on `validate` and `plan` and the `targetTenantId` option on `activate` (A17), decided by `ControlledInvitationPolicy`. It bypasses only the `USER.INVITE` delegation check and replaces the hierarchy confirmation, for exactly the role `BANK_HR_HEAD` (an `ACTIVE` role) at exactly one TENANT scope on exactly that tenant with no validity window, by a status check through `TENANT_OPERATIONAL_STATUS_PORT`: the tenant must be `ACTIVE` at plan time and again at activation (not `ACTIVE`: not activated, `SCOPE_NOT_ELIGIBLE`; unreadable: `UNAVAILABLE`). The actor must hold `SALES_CRM.CLIENT.INVITE_HR_ADMIN` through an eligible grant (a `USER.INVITE` grant never counts); the target user must be `INVITED` or `REGISTERED`; step-up MFA is checked last. Without the option nothing changes: the generic plan of the same role is still `UNAVAILABLE`, region and branch positions, every other external role and the generic Send User Invitation stay `503/1056`. No `3.5.11.Iy` is added.

## 6\. Lock order and concurrency

- Read-only; takes no lock. No NOLOCK or dirty reads. Because the gate is read on every request there is no window between a Deactivate Client commit and its effect, and Restore is instant.

- Cost: one extra indexed membership read per authenticated request, plus one tenant status read only for users with an external membership. The platform cache is deferred (no cache is introduced); added p95 latency is to be measured on the fresh-database gate.

## 7\. Typed outcomes and caller mapping

| Typed result | Meaning |
| --- | --- |
| `ALLOWED` | No tenant-scoped external assignment (an internal user), or the one tenant is `ACTIVE` (defensive: several tenants, all `ACTIVE`) |
| `TENANT_INACTIVE` | The user's tenant is not `ACTIVE` (defensive: with several tenants, at least one is not `ACTIVE`; `tenantId` names the first such tenant) |
| `UNAVAILABLE` | Membership read or status read failed; consumers fail closed (section 5) |

## 8\. Data

- Reads Authorization's own assignment and scope tables (`ExternalTenantMembershipRepository`: `ACTIVE` assignment, `ACTIVE` scope and `EXTERNAL` role, no validity-window filter, so it errs towards gating) and Tenant Management's status through the port. Writes nothing. Related change in Identity, migration `20261101120000_external_tenant_gate`: login failure reason `TENANT_INACTIVE` added to the `login_attempts` CHECK, and `user_invitations.target_tenant_id` (foreign key and filtered index).

## 9\. Audit and logging

- No audit event per request (it would flood the outbox). Login and MFA refusals keep the existing login-failure audit with failure reason `TENANT_INACTIVE`, and the existing `warn` with the attempt id.

- The guard logs one `debug` line with the step and the tenant id for a refusal, as its other refusals do, and `warn` for a `503`. No personal value is logged.

## 10\. Verification, acceptance criteria and open points

Required implementation tests, not tests executed by publishing this page:

- Unit: every outcome including `UNAVAILABLE`; a user with no tenant assignment (not gated), with one (gated by that tenant), and with two tenants (data fault: allowed only when both are `ACTIVE`, one `warn`); mutation check flipping the `ACTIVE` check of the gate must fail a test.

- E2E through real login: deactivate the bank, the Bank HR Head's next request is `403/4002`, login `401/1001`, refresh refused, Logout allowed; restore, login works; performance evidence on the local gate with and without an external membership.

**Open points:** none remain for this contract. The record fixes which call implements each acceptance and activation check (`statusesOf` on the invitation's `target_tenant_id`), and the answer of every step on `UNAVAILABLE` (table in section 5, including Refresh `503/1019`).

## 11\. Source documents and change note

- 3.5.2. RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]

- 3.5.1.I1. Validate Authenticated Session Contract Specification [[3.5.1.I1. Validate Authenticated Session Contract Specification]]

- Repository: docs/decisions/2026-11-01-active-clients.md, ADR-0065, ADR-0042 addendum.

**Change note 2026-11-01:** new page, design only (NOT STARTED).

**Change note 2026-11-01 (re-sync):** fixed the result types of `check` (`ALLOWED` | `TENANT_INACTIVE` with `tenantId` | `Unavailable`); replaced section 5 with the exact per-step public answers; added the pending-invitee rule (`target_tenant_id` with `statusesOf`) and the controlled option on the invitation port; corrected the several-memberships reference to D7; removed the open points. Still design only (NOT STARTED).

**Change note 2026-11-01 (one bank per user):** PO ruling A29 applied. `check` now follows the single-tenant rule (no tenant-scoped assignment: `ALLOWED`, no gate; one: that tenant's status; several, a data fault only: allowed only when every tenant is `ACTIVE`, with one `warn`). Removed the rule that a user with several banks is blocked only when none is `ACTIVE` and the rule that an internal role holder is never blocked (record A20, A29, D7, D33). Still design only (NOT STARTED).

**Change note 2026-11-01 (A30):** PO ruling A30 fixes the 4002 message as exactly "Access to this organisation is currently disabled." (no tenant id, no state name). Still design only (NOT STARTED).

**Change note 2026-11-01 (built):** slice 2 built and verified locally. The page's design is unchanged except: the migration is `20261101120000_external_tenant_gate` (it also adds `user_invitations.target_tenant_id`, pulled forward from a later slice because the invitee flows need it now); Authorization's `activate` re-check with `targetTenantId` stays with the bank first-user invitation slice; the Login gate runs after the password is verified; a refresh refused with 1017 also clears the refresh cookie; no error code and no audit event was added.

**Change note 2026-11-01 (slice 3 built):** the controlled option on the invitation port and the Authorization `activate` re-check with `targetTenantId` are built (commit 0040c56 on feat/active-clients; local validation only; merged into batch-1 (PR #147, commit 41fdd5e); GitHub CI not run on the PR; not deployed). Verify Activation MFA takes the bank lifecycle lock first, before it writes the user, so the lock order is invitee gate, bank lifecycle, Department catalogue, Authorization. New permissions seeded by module-owned seeders (no migration): `SALES_CRM.CLIENT.READ` (passive), `.INVITE_HR_ADMIN`, `.UPDATE`, `.DEACTIVATE` and `.RESTORE` (sensitive, step-up MFA), resource `SALES_CRM_CLIENT`; Sales Head, Manager and Executive hold READ and INVITE\_HR\_ADMIN, Super Admin all five; permissions 60 to 65, role-permission baseline rows 159 to 170. The system role `BANK_HR_HEAD` already existed and is unchanged. `ROLE_DIRECTORY` is also provided through `AuthorizationPortsModule`. No error code and no audit event was added.

**Change note 2026-11-02 (lock order):** the lock order stated in the slice 3 note above is superseded by the 14-step canonical lock order on 3.3.1.3 [[3.3.1.3. Platform Code Constants (Addendum to Global)]]; this contract still takes no lock itself. Branch feat/active-clients was merged into batch-1 (PR #147, commit 41fdd5e) on 2026-11-02; GitHub CI not run on the PR; not deployed.
