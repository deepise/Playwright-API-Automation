---
pageId: "105873428"
title: "3.5.1.I1. Validate Authenticated Session Contract Specification"
spaceKey: "MIDAS"
version: 13
lastModified: "2026-11-01T19:13:51.943Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105873428/3.5.1.I1.+Validate+Authenticated+Session+Contract+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.I1. Validate Authenticated Session Contract Specification

**Table of Contents**

> **Info**
>
> Approved design contract. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. Required code and migration changes are implementation work.

notec3898132f477panel\_c1

**Amendment 2026-11-01 (Built in Active Clients slice 2, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, A20a, ADR-0065); built in slice 2 ("Build log: slice 2" in the record): guard step 3b (`AccessTokenGuard`, after the network observation), Identity's `TenantAccessGate`, the `@AllowInactiveTenant()` marker (Logout Current Session only) and the gated flows below; migration `20261101120000_external_tenant_gate` (`user_invitations.target_tenant_id`, the `TENANT_INACTIVE` login failure reason). Evidence: local validation only. Implementation status: see 3.5.0 API Implementation Status Index [[3.5.0. API Implementation Status Index]].

- **New guard step 3b, the tenant access gate.** After Validate Authenticated Session, `AccessTokenGuard` calls `EXTERNAL_TENANT_ACCESS_PORT.check` (3.5.2.I4 [[3.5.2.I4. External Tenant Access Contract Specification]]) on every authenticated request. An external role holder whose bank is not `ACTIVE` is refused with `403/4002` (`TenantSuspendedException`, message exactly "Access to this organisation is currently disabled.", PO ruling A30, 2026-11-01), effective at the very next request of an existing session (no session revocation). Every route is covered except Logout Current Session (3.5.1.5), so a client can end its session.

- **Fail closed.** If the membership or status read fails the gate answers `UNAVAILABLE` and the guard answers `503/1073` (authentication validation temporarily unavailable); never an allow and never a misleading `4002`.

- Validate Authenticated Session itself (its input, result union and reasons) is unchanged. No per-request audit event; the guard logs one `debug` line with the step and the tenant id for a refusal and `warn` for a `503`. **One bank per user (PO ruling 2026-11-01, A29).** A user belongs to exactly one bank and no user mixes an internal role with a bank role. `check(userId)` reads the user's `ACTIVE` tenant-scoped `EXTERNAL` assignments: none means an internal user, `ALLOWED` at once, no gate; one means the gate follows that tenant's status. Defensive default only, not a product feature: if a data fault leaves a user with assignments in several tenants, the user is allowed only when every one of those tenants is `ACTIVE`, and one `warn` is logged with the user id and the tenant ids.

**Amendment 2026-11-01 (Built in Active Clients slice 2, 2026-11-01).** Active Clients design approved by the PO (docs/decisions/2026-11-01-active-clients.md A20, A20a, ADR-0065); built in slice 2 ("Build log: slice 2" in the record): guard step 3b (`AccessTokenGuard`, after the network observation), Identity's `TenantAccessGate`, the `@AllowInactiveTenant()` marker (Logout Current Session only) and the gated flows below; migration `20261101120000_external_tenant_gate` (`user_invitations.target_tenant_id`, the `TENANT_INACTIVE` login failure reason). Evidence: local validation only. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index).

- **New guard step 3b, the tenant access gate.** After Validate Authenticated Session, `AccessTokenGuard` calls `EXTERNAL_TENANT_ACCESS_PORT.check` ([3.5.2.I4](/wiki/spaces/IB/pages/138477599/3.5.2.I4.+External+Tenant+Access+Contract+Specification)) on every authenticated request. An external role holder whose bank is not `ACTIVE` is refused with `403/4002` (`TenantSuspendedException`, message exactly "Access to this organisation is currently disabled.", PO ruling A30, 2026-11-01), effective at the very next request of an existing session (no session revocation). Every route is covered except Logout Current Session (3.5.1.5), so a client can end its session.

- **Fail closed.** If the membership or status read fails the gate answers `UNAVAILABLE` and the guard answers `503/1073` (authentication validation temporarily unavailable); never an allow and never a misleading `4002`.

- Validate Authenticated Session itself (its input, result union and reasons) is unchanged. No per-request audit event; the guard logs one `debug` line with the step and the tenant id for a refusal and `warn` for a `503`. **One bank per user (PO ruling 2026-11-01, A29).** A user belongs to exactly one bank and no user mixes an internal role with a bank role. `check(userId)` reads the user's `ACTIVE` tenant-scoped `EXTERNAL` assignments: none means an internal user, `ALLOWED` at once, no gate; one means the gate follows that tenant's status. Defensive default only, not a product feature: if a data fault leaves a user with assignments in several tenants, the user is allowed only when every one of those tenants is `ACTIVE`, and one `warn` is logged with the user id and the tenant ids.

**Amendment 2026-11-01 (PO ruling A30):** the 4002 message is exactly "Access to this organisation is currently disabled." (no tenant id, no state name).

## Tenant gate per step (Built 2026-11-01, Active Clients slice 2)

Exact public answers of every step that evaluates the tenant gate. Source: docs/decisions/2026-11-01-active-clients.md, "Tenant gate per step" (A20, A20a, D27, D31). No new Identity code is allocated; every Identity code below already exists in the Identity catalogue, and `4002` is the existing platform `TenantSuspendedException`, now defined as "the bank is not ACTIVE".

| Step | Call | Bank not ACTIVE (also unknown) | Status cannot be read |
| --- | --- | --- | --- |
| Access-token guard (this page, step 3b), every protected route except Logout | `EXTERNAL_TENANT_ACCESS_PORT.check(userId)` | `403/4002` | `503/1073` |
| Login (3.5.1.1), ACTIVE account | `check(userId)` | `401/1001`, attempt failed `TENANT_INACTIVE`, no lockout count | `503/1003` |
| Login (3.5.1.1), REGISTERED account (activation path) | `statusesOf([target_tenant_id of its accepted invitation])` | `401/1001`, same reason | `503/1003` |
| Verify Login MFA (3.5.1.2) | `check(userId)` inside `LoginFlowEligibility` | `401/1007` (challenge unusable, as every post-code refusal), attempt failed `TENANT_INACTIVE` | `503/1010` |
| Refresh Access Token (3.5.1.4) | `check(userId)` | `401/1017` | `503/1019` |
| Validate Invitation (3.5.1.12), read only | `statusesOf([target_tenant_id])` | `400/1040` | `503/1042` |
| Accept Invitation (3.5.1.13) | `statusesOf([target_tenant_id])` in its transaction | `400/1040` (the invitation stays PENDING) | `503/1045` |
| Verify Activation MFA (3.5.1.14) | `statusesOf([target_tenant_id])` inside the activation transaction before any write (built locally in slice 2); Authorization's `activate` (with `targetTenantId`) re-checks under the lock (built locally in slice 3, commit 0040c56: part of the controlled invitation port, bank first-user slice; not pushed, not deployed, GitHub CI not run) | `400/1046` | `503/1053` |

**Pending-invitee rule.** The access check sees only ACTIVE assignments, and a bank user's assignment is PENDING until activation. So for an invitee who is not yet an ACTIVE account (an INVITED or REGISTERED user, with no session and no ACTIVE assignment) the step reads the invitation's own `target_tenant_id` and calls `TENANT_OPERATIONAL_STATUS_PORT.statusesOf([target_tenant_id])`; ACTIVE passes and anything else, including an unknown id, refuses. Users whose account is ACTIVE use `EXTERNAL_TENANT_ACCESS_PORT.check(userId)`. An invitation without a `target_tenant_id` (every existing invitation) skips the status call entirely, so internal invitations are untouched.

**Step 3b exemptions and non-gated steps.** The guard exempts only Logout Current Session (3.5.1.5), so a client can end its session. Forgot Password and Reset Password stay as they are (they create no session). Resend Login MFA and Resend Activation MFA are not gated, because their challenge exists only after a gated step. Validate Invitation (3.5.1.12) is gated as above (D31).

**Existing sessions.** The gate runs on every authenticated request, so a bank user's active session is blocked at its very next request (`403/4002`), with no session revocation. Nothing is deleted or revoked, so after Restore Client the existing unexpired sessions work again and new logins work. A pending HR Admin invitation is left PENDING on deactivation (not revoked): acceptance is refused while the bank is not ACTIVE; it expires normally or becomes usable again after Restore.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

This is an in-process contract. There is no HTTP request body, public endpoint or HTTP error JSON. The following JSON shows serializable input/result fields for documentation only; trusted principal, validated evidence and unit-of-work handles cannot be supplied by an external client.

### Request DTO / trusted input DTO

```typescript
type SessionInvalidReason = 'USER_MISSING' | 'USER_INELIGIBLE' | 'ACCOUNT_LOCKED' | 'CREDENTIAL_MISSING' | 'SESSION_MISSING' | 'SUBJECT_MISMATCH' | 'SESSION_TERMINAL' | 'DEVICE_MISSING' | 'DEVICE_REVOKED' | 'DEVICE_MISMATCH' | 'CREDENTIAL_VERSION_MISMATCH' | 'IDLE_EXPIRED' | 'ABSOLUTE_EXPIRED' | 'MFA_ASSURANCE_INVALID';
// IdentityUnitOfWork is the existing transaction abstraction, not a JSON DTO.

type SessionEvidence =
  | { kind: 'ACCESS_TOKEN'; userId: string; sessionId: string;
      credentialVersion: number; deviceId?: string; tokenExpiresAt: string }
  | { kind: 'REFRESH_TOKEN'; userId: string; sessionId: string;
      credentialVersion: number; tokenRecordId: string };
interface ValidateSessionInput {
  evidence: SessionEvidence; // minted by trusted verifier, never deserialized as authority
  requestContext: { traceId: string; ipAddress?: string };
  unitOfWork?: IdentityUnitOfWork; // conceptual existing shared transaction handle
}
// now is obtained from the server clock abstraction, not from the client.

type SessionValidationResult =
  | { outcome: 'VALID'; validated: ValidatedIdentitySnapshot }
  | { outcome: 'INVALID'; reason: SessionInvalidReason }
  | { outcome: 'DEPENDENCY_UNAVAILABLE' };
interface ValidatedIdentitySnapshot {
  userId: string; sessionId: string; deviceId: string;
  authenticationMethod: 'PASSWORD_MFA'; credentialVersion: number;
  mfaVerifiedAt: string; mustChangePassword: boolean;
  evaluatedAt: string; idleExpiresAt: string | null; absoluteExpiresAt: string;
  // internal version/evidence handle, consumed only by Identity; no raw entity export
}
```

### Request JSON / serialized trusted input

```json
{
  "evidence": {
    "kind": "ACCESS_TOKEN",
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
    "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31503",
    "credentialVersion": 2,
    "tokenExpiresAt": "2026-10-10T15:40:00.000Z"
  },
  "requestContext": {
    "traceId": "2efa93bb-3ab4-42ac-b29e-cac799034e67"
  }
}
```

### Response DTO / typed result

Use the complete result union above; there is no standard HTTP envelope at this boundary.

### Response JSON / successful result

```json
{
  "outcome": "VALID",
  "validated": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31403",
    "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31503",
    "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31603",
    "authenticationMethod": "PASSWORD_MFA",
    "credentialVersion": 2,
    "mfaVerifiedAt": "2026-10-10T15:25:00.000Z",
    "mustChangePassword": false,
    "evaluatedAt": "2026-10-10T15:30:00.000Z",
    "idleExpiresAt": "2026-10-10T16:00:00.000Z",
    "absoluteExpiresAt": "2026-10-11T15:25:00.000Z"
  }
}
```

### Error JSON / typed failure result

```json
{
  "outcome": "DEPENDENCY_UNAVAILABLE"
}
```

```json
{
  "outcome": "INVALID",
  "reason": "SESSION_TERMINAL"
}
```

Map failures only at the HTTP adapter according to the existing boundary-mapping section; internal reasons and validated evidence are never returned to callers.

# 1\. Contract Name

SessionPolicyEvaluator / Identity session validation application contract

# 2\. Purpose

Evaluate whether a cryptographically validated credential still represents a usable persisted Identity session. This is the authoritative lifecycle gate for protected requests and the refresh flow; it does not grant Authorization permissions.

# 3\. Interface Type

In-process application contract only; no /internal HTTP endpoint.

# 4\. API Exposure

INTERNAL

# 5\. Primary Consumers

Global authentication guard, Identity Refresh/Logout/security workflows, and approved backend modules through the Identity port.

# 6\. Transport

In-process application service with typed inputs/results and optional supported SQL unit of work.

# 7\. HTTP Method and Endpoint

Not applicable. HTTP status/envelope mapping belongs to the external caller.

# 8\. Authentication Preconditions

Access-token callers first verify trusted key, allowed RS256 algorithm, signature, issuer, audience, exp/nbf where present and required claim shapes. Refresh callers first resolve and validate the presented persisted refresh credential, binding its owner/session/generation through RefreshTokenService. Raw JWT decode, client-provided session/user IDs or a guessed session are not validated evidence.

# 9\. Authorization Requirement

None inside the evaluator. Authorization consumes the normalized validated actor afterward and applies permission, assignment, scope and assurance policy. Evaluation success never implies role access.

# 10\. Input Contract

```typescript
type SessionEvidence =
  | { kind: 'ACCESS_TOKEN'; userId: string; sessionId: string;
      credentialVersion: number; deviceId?: string; tokenExpiresAt: string }
  | { kind: 'REFRESH_TOKEN'; userId: string; sessionId: string;
      credentialVersion: number; tokenRecordId: string };
interface ValidateSessionInput {
  evidence: SessionEvidence; // minted by trusted verifier, never deserialized as authority
  requestContext: { traceId: string; ipAddress?: string };
  unitOfWork?: IdentityUnitOfWork; // conceptual existing shared transaction handle
}
// now is obtained from the server clock abstraction, not from the client.
```

# 11\. Field Validation

Reject missing/malformed IDs, generation <=0 or contradictory evidence before lookup. Validate bounded trace context. The transaction handle cannot cross an external transport. tokenRecordId remains private and never appears in the principal/response.

# 12\. Entities Read

users, user\_credentials, user\_sessions and user\_devices; linked VERIFIED MFA challenge when authentication assurance must be projected. Refresh evidence additionally uses its already-validated refresh record; the evaluator does not bypass token rotation/reuse rules.

# 13\. Ownership and Binding

Persisted session.user\_id must equal verified subject. Persisted device belongs to the same user and matches session.device\_id; any verified device claim must match. Token credential generation and session generation must both equal current credential state. Never select a session solely by an arbitrary header.

# 14\. Account Eligibility

Require ACTIVE user with usable credential and no effective lock/security hold. SUSPENDED, DEACTIVATED, INACTIVE, REGISTERED and INVITED cannot hold normal access. must\_change\_password does not invalidate an otherwise valid session; it creates a restricted validated result enforced centrally.

# 15\. Session Lifecycle

Require session.status=ACTIVE. LOGGED\_OUT, REVOKED and EXPIRED are terminal and never refreshed/reactivated. Return detailed typed reasons privately; HTTP boundary collapses invalid authentication to 401/1020.

# 16\. Device Lifecycle

Require recognized device.status=ACTIVE. A missing/revoked device invalidates its session even if access-token signature/expiry passes. IP and user-agent are contextual signals, not mandatory hardware identity or proof of authorization.

# 17\. Credential Generation

Compare authoritative current credential\_version, session.credential\_version and verified credential generation. Password reset/change invalidates earlier sessions immediately. A flag or old claim alone cannot unlock restricted access.

# 18\. Expiry Rules

Read one server UTC now. At now >= absolute\_expires\_at reject; at non-null idle\_expires\_at and now >= it reject. A cleanup job is never a prerequisite for rejection. Refresh cannot extend the absolute lifetime or revive an already idle-expired session.

# 19\. MFA Assurance

PASSWORD\_MFA session must have a linked eligible VERIFIED LOGIN challenge for this user, verified\_at <= now and noncontradictory session linkage under the approved model. Expose mfaVerifiedAt from persisted successful authentication. is\_trusted/mfa\_enabled do not prove MFA completion.

# 20\. Return Contract

```typescript
type SessionValidationResult =
  | { outcome: 'VALID'; validated: ValidatedIdentitySnapshot }
  | { outcome: 'INVALID'; reason: SessionInvalidReason }
  | { outcome: 'DEPENDENCY_UNAVAILABLE' };
interface ValidatedIdentitySnapshot {
  userId: string; sessionId: string; deviceId: string;
  authenticationMethod: 'PASSWORD_MFA'; credentialVersion: number;
  mfaVerifiedAt: string; mustChangePassword: boolean;
  evaluatedAt: string; idleExpiresAt: string | null; absoluteExpiresAt: string;
  // internal version/evidence handle, consumed only by Identity; no raw entity export
}
```

# 21\. Internal Failure Reasons

Approved typed union: USER\_MISSING, USER\_INELIGIBLE, ACCOUNT\_LOCKED, CREDENTIAL\_MISSING, SESSION\_MISSING, SUBJECT\_MISMATCH, SESSION\_TERMINAL, DEVICE\_MISSING, DEVICE\_REVOKED, DEVICE\_MISMATCH, CREDENTIAL\_VERSION\_MISMATCH, IDLE\_EXPIRED, ABSOLUTE\_EXPIRED, MFA\_ASSURANCE\_INVALID. Register against current constants where applicable; do not invent public appCodes for each reason.

# 22\. HTTP Boundary Mapping

Global guard maps INVALID to 401/1020 and DEPENDENCY\_UNAVAILABLE to approved 503/1073. A VALID restricted snapshot is accepted only for the explicit allowlist; other protected operations return 403/1043. Domain routes may map later own-operation dependency errors to their listed 503; storage failure must never be mislabeled 1020.

# 23\. Activity Renewal

Successful validation alone does not renew idle lifetime. After validation and successful authorization, server-classified meaningful user activity may call a guarded activity-update capability. /me/session/device background polls and passive refresh do not count. Never trust a client heartbeat flag.

# 24\. Conditional Activity Update

With the same session/security gate: require still ACTIVE, current credential generation, ACTIVE user/device and now below existing idle and absolute bounds; update last\_activity\_at and idle\_expires\_at to min(now + configured idle interval, absolute\_expires\_at). Never use this write to resurrect an already expired session. First-release baseline persists qualifying activity synchronously; caching/batching requires a separate reviewed accuracy bound.

# 25\. Transaction Boundary

Read-only snapshot for normal checks. Conditional expiry materialization and any activity update use a supported unit of work with bounded lock duration. Security mutations and Refresh call evaluation under their own transaction and revalidate before commit; a pre-transaction snapshot is not a lock.

# 26\. Concurrency

Use per-user credential/security gate plus consistent user/credential → device → session → challenge/token ordering, and conditional writes/version checks. Acquisition must be shared with Login MFA, Refresh, password change/reset, device/session revoke and user lifecycle transitions. A guard cannot retroactively cancel a request already executing; security-sensitive domain writes must revalidate within their commit boundary where required.

# 27\. Caching

Baseline uses authoritative persisted checks on every protected request; no unbounded positive cache. Future cache must define immediate invalidation/version handling for lock, generation, status, device and session changes. Negative dependency cache must not convert outage into invalid credentials.

# 28\. Rate Limiting

No HTTP limiter of its own. Calling boundary applies its route limits; internal workers apply workload controls. Bound lookup cost and propagate cancellation/timeouts through the shared service contract.

# 29\. Configuration

Session idle/absolute timeout, JWT validation policy, credential lock policy, mandatory-password-change controls and database/dependency timeout settings. Fail startup for malformed required signing/verification configuration.

# 30\. Audit

Ordinary successful evaluation is request telemetry, not an immutable event per request. Actual conditional expiry/revocation/security transitions use registered durable lifecycle events once. Invalid-token details stay private; all audit paths exclude bearer/refresh tokens and verifiers.

# 31\. Idempotency

Repeated evaluation observes current state without minting tokens or moving terminal sessions to ACTIVE. Conditional materialization publishes events only for actual state transition.

# 32\. Example Invocation

```typescript
const result = await identitySessionPort.validate({
  evidence: verifiedAccessTokenEvidence,
  requestContext: { traceId }
});
// Only a VALID result can be passed to the principal builder.
```

# 33\. Acceptance Criteria

Test JWT-valid but revoked session; expired-but-ACTIVE row; credential mismatch; suspended/locked account; revoked device; contradictory owner/device binding; malformed MFA assurance; dependency outage mapping; restricted valid result; polls/refresh not renewing idle; activity-vs-expiry race; immediate next-request invalidation after revoke.

# 34\. Developer Guidelines

Keep evaluator inside Identity, return typed sanitized results, use injected server UTC clock and current state. Authorization must not import Identity repositories. Do not expose entity objects, raw claims or token records as a shared validation result.

# 35\. Contract Summary

Authoritative Identity lifecycle validation in-process; permission decisions stay in Authorization; VALID may be restricted; INVALID and dependency outage are distinct.

## Request context, session network transitions and GeoIP — approved amendment

> **Info**
>
> **Approved request-context, SESSION\_IP\_CHANGED and GeoIP design —** 2026-10-21

3.1 Event registration. Register in 3.3.2.1 Code Constants (page 69435393): SESSION\_IP\_CHANGED — category IDENTITY; resource type IDENTITY\_RESOURCE\_TYPE.USER\_SESSION (persisted literal "USER\_SESSION", the existing session resource constant; no new resource type); resourceId = sessionId; actor = the session's user. Note: SESSION\_ACTIVITY\_RECORDED is not on that published page. It exists only as a constant in the code (src/modules/identity/domain/identity-audit-event-type.ts) and is not published by any code path. It keeps its separate meaning and is not repurposed: activity and network changes are different facts.

3.2 Canonical comparison. Both IPs are normalized before comparison (IPv6 compressed lower-case form; IPv4-mapped IPv6 such as ::ffff:203.0.113.7 compares equal to 203.0.113.7). Only a different canonical address is a change. Every change counts (no /24 or /64 grouping). No alert, step-up or forced re-login.

3.3 Observation, separate from session evaluation and activity renewal. The session evaluator (validation) and idle renewal keep their current behaviour. Network observation is a separate Identity-owned step:

3.3.1 Validated access-token request. After the access-token guard validates the session, an Identity-owned observation runs in its own short SQL transaction, before and independent of the handler's business transaction. In that transaction it conditionally updates the session's last observed IP and, when the canonical address changed, enqueues SESSION\_IP\_CHANGED in the Audit outbox; both commit together and independently of the handler, so the observation is kept even when the handler later fails or is refused. It runs on every validated request, including @PassiveSessionRead routes (/me, background polls).

3.3.2 Successful token refresh. Observation runs inside the existing refresh-rotation transaction, using the validated refresh evidence (session, user, device), and commits only when the refresh commits. Because there is no access-token principal, the refresh path supplies user, session and device to the Audit context explicitly as trusted producer context (2.3).

3.3.3 Constraints for both paths.

- The update writes only the last observed IP; it never changes last\_activity\_at or idle\_expires\_at, so /me polling and refresh still do not extend idle expiry, and activity renewal happens only where it is permitted today. Renewal stops writing last\_ip\_address, so the IP never changes without the event.

- Its WHERE clause carries the same session eligibility as validation (ACTIVE, not revoked, not past idle or absolute expiry, same user/device/credential version); it never revives or touches an expired, revoked or invalid session.

- It reuses the existing canonical lock order and the typed dependency-failure policy (an observation failure rolls back the observation UOW and follows the existing typed Identity request-dependency failure policy; on refresh it follows the refresh transaction’s existing failure handling).

- No new HTTP API.

3.4 Initialization. A session whose last observed IP is null is initialized from the first observation without emitting SESSION\_IP\_CHANGED; no transition from a known network is invented. New sessions start with their login IP.

3.5 Concurrency. The conditional UPDATE sets the new canonical IP only where the stored canonical IP differs and returns the previous value (OUTPUT). Concurrent observations of the same new IP therefore commit exactly one transition from the stored prior IP; genuine alternating transitions (A→B→A) legitimately produce two events. Geolocation (section 4) happens later at ingestion; its failure never weakens the Audit durability of the committed transition.

3.6 Content. Network context = the new IP, protected as in 2.4, with geography per section 4; request context per section 2. Event-specific metadata, with explicit publish-time validation and read-side registration for this event only (generic metadata rules are not loosened):

- previousIpMasked: string, 1–45 characters; the masked form of the previous IP. Visible to any reader allowed to read the event.

- previousIpHash: string, "<keyVersion>:<64 lower-case hex>", maximum 85 characters (key version 1–20 alphanumeric characters; AUDIT\_IP\_HMAC\_KEY\_VERSION is constrained to that length). It is privileged: projected only under the same disclosure policy as network.ipHash (AUDIT.SENSITIVE\_DATA.READ with fresh MFA, decided through 3.5.2.I3), and returning it counts as a sensitive reveal in the reader's own AUDIT\_EVENT\_VIEWED access event. Registering the key in the metadata allow-list does not expose it to ordinary readers: publish-time validation, read-side registration and privileged field projection are three separate controls.

- firstSeenAt: ISO-8601 UTC; the server's transition-observation time, not proof that this IP was never seen before. The previous full IP is not duplicated. Earlier events may help reconstruct a session's network history, but full-IP recovery depends on retention, disclosure policy and event availability and is not guaranteed.

3.7 Identity tables keep their reviewed IP retention and masking.

Durability clarification: no best-effort log-and-continue bypass is introduced for required network-transition recording. On the access-token path a storage/Audit-handoff dependency failure rolls back the observation and uses the existing typed Identity dependency-unavailable response (503/1073 where the guard owns that mapping); never mislabel it401/1020. Authoritative revocation/expiry retains invalid-session handling. Refresh never commits a partial observation. Geo enrichment alone is best effort after durable handoff.

Prepare required cached protection/key-provider material before SQL security gates; no Key Vault/provider network I/O under locks. Identity uses Audit’s existing protection capability, not raw Audit secrets. Equivalent IP formatting may be canonicalized without asserting a network transition.

The evaluator remains distinct from observation and renewal. Invoke observation through Identity-owned orchestration after validation; successful refresh supplies validated evidence and the same UOW. This utility extension is not a new counted API.

- Request context: authenticated, unauthenticated and background population; no fabricated values; trusted-override rules (including refresh-supplied context); snapshot persisted in the outbox and used by the relay (no ALS reads at ingestion).

- Session IP change: canonical equivalence (IPv6 forms, IPv4-mapped IPv6); null-previous initialization without event; one committed transition under concurrent same-IP observations; A→B→A yields two events; observation commits independently of a failing handler; refresh observation commits only with a successful refresh; transition and outbox entry roll back together; no update of expired/revoked/invalid sessions; /me and refresh do not extend idle expiry; renewal no longer writes the IP.

- Disclosure: previousIpHash absent for ordinary readers, present for privileged readers with fresh MFA, and counted as a sensitive reveal; previousIpMasked visible to permitted readers; publish-time rejection of malformed or over-length values.

- Geo: disabled switch and field gates; non-public addresses; no match; partial results; stale dataset used with warning; missing or corrupt file (no reader); lookup failure; reader-reload failure keeps last-known-good; SHA-256 mismatch rejected; no coordinates persisted; geo\_source only when a field is derived.

- Refresh: bounded download, redirect, timeout and decompression caps; pinned schema fixture; partial sample records accepted; conditional create (no overwrite); failed refresh keeps last-known-good.

- Reported separately: local validation, GitHub CI, deployed verification, real Azure Blob and Cosmos provider checks, and measured peak memory during the reader swap.

References: Identity constants [[3.3.2.1. Code Constants]] · Identity I1 · Audit utilities and GeoIP runbook [[3.4.11.1. Audit Module Utilities]] · Audit Events model [[3.6.10.1. Audit Events]] · Audit configuration [[3.3.11.2. Non-Secret Config]] · Audit Viewer [[2.8.20. Audit Event Viewer]].
