---
pageId: "114425861"
title: "3.5.2.I3. Evaluate Authorization Contract Specification"
spaceKey: "MIDAS"
version: 1
lastModified: "2026-10-16T01:56:19.558Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/114425861/3.5.2.I3.+Evaluate+Authorization+Contract+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.I3. Evaluate Authorization Contract Specification

**Approved internal contract — 15 October 2026 (reviewed by the Authorization session). Implementation status: NOT STARTED.** This page specifies required behavior; publication does not establish implementation or test completion. Owner: the Authorization session, which owns this specification, its index entry, the implementation and the contract tests.

Read with 3.5.2.I1 Authorize Operation [[3.5.2.I1. Authorize Operation Contract Specification]] and 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

This is an in-process contract. There is no HTTP request body, public endpoint or HTTP error JSON. The JSON below shows serializable input and result fields for documentation only. The trusted principal cannot be supplied by an external client. Examples use synthetic identifiers.

I3 takes and returns exactly the types I1 uses. Both are exported from `src/modules/authorization/public-api/index.ts`, which already exports `AuthorizationService`, `AuthorizationRequest`, `AuthorizationTarget`, `AuthorizationDecision`, `AUTHORIZATION_DECISION` and `AuthorizationUnavailableError`. No new type is introduced.

### Request DTO / trusted input DTO

```typescript
interface AuthorizationRequest {
  actor: AuthenticatedPrincipal; requiredPermission: string;
  target: { resourceType: string; resourceId?: string; tenantId?: string;
    regionId?: string; branchId?: string; targetUserId?: string };
}
// Identical to 3.5.2.I1. The target is required. A target without tenantId is a
// platform-level resource, which only a PLATFORM scope contains.
```

### Request JSON / serialized input example

```json
{
  "actor": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31410",
    "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31510",
    "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31610",
    "authenticationMethod": "PASSWORD_MFA",
    "credentialVersion": 2,
    "mfaVerifiedAt": "2026-10-15T09:25:00.000Z",
    "mustChangePassword": false
  },
  "requiredPermission": "AUDIT.SENSITIVE_DATA.READ",
  "target": {
    "resourceType": "AUDIT_EVENT",
    "resourceId": "7ed1b478-f3d8-466f-9216-3e10eaa31706",
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
  }
}
```

### Response DTO / typed result

```typescript
type AuthorizationDecision =
  | { decision: 'ALLOW'; matchedRoleId: string; matchedAssignmentId: string;
      matchedScopeId: string; evaluatedAt: Date }
  | { decision: 'DENY'; reason: AuthorizationDenyReason; evaluatedAt: Date }
  | { decision: 'STEP_UP_MFA_REQUIRED'; reason: 'STEP_UP_MFA_REQUIRED'; evaluatedAt: Date }
  | { decision: 'PENDING_APPROVAL'; reason: 'SECURITY_POLICY_BLOCKED'; evaluatedAt: Date };
// Identical to the AuthorizationDecision type exported by the public API (authorization.types.ts).
// evaluatedAt is a Date; the JSON examples show its ISO 8601 serialization. Dependency failures
// reject with AuthorizationUnavailableError; they never masquerade as ALLOW, DENY or completed approval.
```

### Response JSON / ALLOW result

```json
{
  "decision": "ALLOW",
  "matchedRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
  "matchedAssignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
  "matchedScopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
  "evaluatedAt": "2026-10-15T09:30:00.000Z"
}
```

### Error JSON / non-ALLOW result examples

```json
{
  "decision": "DENY",
  "reason": "PERMISSION_MISSING",
  "evaluatedAt": "2026-10-15T09:30:00.000Z"
}
```

```json
{
  "decision": "STEP_UP_MFA_REQUIRED",
  "reason": "STEP_UP_MFA_REQUIRED",
  "evaluatedAt": "2026-10-15T09:30:00.000Z"
}
```

```json
{
  "decision": "PENDING_APPROVAL",
  "reason": "SECURITY_POLICY_BLOCKED",
  "evaluatedAt": "2026-10-15T09:30:00.000Z"
}
```

STEP\_UP\_MFA\_REQUIRED and PENDING\_APPROVAL are returned as decisions, never thrown, and never treated as ALLOW. Each caller maps them itself. Dependency failures throw the typed `AuthorizationUnavailableError`. They are never converted into a fabricated decision.

## 1\. API / Contract Name

Evaluate Authorization

## 2\. Purpose

Return the same decision 3.5.2.I1 Authorize Operation would return for the same inputs, without publication, writes or session renewal.

A caller uses it to decide what a response may additionally reveal, for example whether to mask fields or which lookup scope to use.

`evaluate()` is advisory. `authorize()` is authoritative for executing the protected operation: before executing it, the caller calls `authorize()` and acts only on that result. An earlier evaluation cannot override a later DENY, STEP\_UP\_MFA\_REQUIRED or PENDING\_APPROVAL decision, or a dependency failure (AuthorizationUnavailableError, 503/2020).

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | Application contract |
| API exposure | INTERNAL |
| Primary consumer | Audit, through the Authorization public API barrel |
| Transport | In-process only; no HTTP endpoint |
| Method / endpoint | `AuthorizationService.evaluate()` |
| Owner | Authorization session |
| Status | NOT STARTED |

```typescript
export class AuthorizationService {
  /**
   * 3.5.2.I1 Authorize Operation — unchanged signature. Evaluates, then publishes as today.
   * @throws {AuthorizationUnavailableError}
   */
  authorize(request: AuthorizationRequest): Promise<AuthorizationDecision>

  /**
   * 3.5.2.I3 Evaluate Authorization — the same decision as authorize(), with no publication,
   * writes or session renewal. Use it to decide what a response may additionally reveal, never
   * to permit an operation the caller requested.
   * @throws {AuthorizationUnavailableError} When a dependency needed for the decision is unavailable.
   */
  evaluate(request: AuthorizationRequest): Promise<AuthorizationDecision>
}
// AuthorizationRequest  = { actor: AuthenticatedPrincipal; requiredPermission: string; target: AuthorizationTarget }  (existing)
// AuthorizationDecision = existing type; decision ∈ AUTHORIZATION_DECISION (ALLOW | DENY | STEP_UP_MFA_REQUIRED | PENDING_APPROVAL)
```

## 4\. Authentication requirement

The same as 3.5.2.I1. The input is a trusted, authenticated principal validated by Identity. A caller token's roles, tenant or privileges are not authoritative. Internal invocation doesn't bypass authentication or security policy.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | Caller-specified, server-owned permission code (for example `AUDIT.SENSITIVE_DATA.READ`, `AUDIT.CROSS_TENANT.READ`) |
| Scope | An explicit target is required. Evaluation uses the same scope witnesses as I1: one ALLOW witness binds the permission to its eligible assignment and matching scope. |

The policy engine, scope witnesses, eligibility checks and Identity assurance are exactly the same as in 3.5.2.I1.

## 6\. Delegation and protected-role policy

The same as 3.5.2.I1. I3 adds no delegation path and grants nothing.

## 7\. Step-up MFA and approval

Evaluation order and Identity assurance are the same as in 3.5.2.I1: permission, scope and policy first, then current Identity MFA assurance when `permissions.requires_step_up_mfa` is true.

- STEP\_UP\_MFA\_REQUIRED is returned as a decision. It is never thrown, and I3 never creates an MFA challenge or publishes a step-up event.

- PENDING\_APPROVAL, or any unsupported approval outcome, is returned as a decision and is never ALLOW.

- Callers act only on ALLOW.

## 8\. Request body / input contract

`AuthorizationRequest`, unchanged from 3.5.2.I1. See the DTO reference above.

## 9\. Structural validation

The same as 3.5.2.I1. Client-supplied actor IDs, lifecycle status, row versions and proof flags are never trusted. An absent target never defaults to PLATFORM.

## 10\. Business validation and lifecycle rules

- In-process only. No public `/authorization/evaluate` or `/authorization/check` endpoint is created.

- **One decision path.** `evaluate()` and `authorize()` call the same shared evaluator. `authorize()` then keeps its existing publication behaviour. There is no copy of the decision logic.

- There is no "skip audit" flag on either contract.

- **Not reusable.** An I3 decision is not cached, and it is not reused across requests or after a write.

- **Caller rule.** `evaluate()` is advisory. `authorize()` is authoritative for executing the protected operation: before executing it, the caller calls `authorize()` and acts only on that result. An earlier evaluation cannot override a later DENY, STEP\_UP\_MFA\_REQUIRED or PENDING\_APPROVAL decision, or a dependency failure (AuthorizationUnavailableError, 503/2020).

- **Clock.** I3 uses the same server UTC `now` source as I1. Comparison tests pin `now`.

- An unavailable dependency (hierarchy, Identity assurance, Authorization state) throws `AuthorizationUnavailableError`. A caller's HTTP boundary maps it to 503/2020. It is never converted into DENY or ALLOW.

## 11\. Processing flow

1. Build context from the validated principal and the resource-owner target (the same as I1).

2. Resolve current eligible assignments and their active grants, keeping provenance.

3. Evaluate matching scope and operation policy; if none succeeds, return DENY.

4. For otherwise entitled actions, evaluate Identity MFA assurance and any registered Approval requirement.

5. Return the normalized decision. **Stop.** I3 doesn't publish, write or renew the session.

3.5.2.I1 runs steps 1–5 through the same shared evaluator, then publishes.

## 12\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| roles, permissions, role\_permissions, user\_role\_assignments, user\_role\_assignment\_scopes | Authorization-owned SQL state, **read only**. Only Authorization repositories may access it. |
| Identity port | Validated principal, eligibility and MFA assurance; read only. No session-activity renewal. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy where scope requires it; read only. |
| Audit port | **Not used.** I3 publishes no decision events. |

Consumers import only from `src/modules/authorization/public-api/index.ts`. They never import Authorization internals.

## 13\. Configuration and utilities

The same configuration as 3.5.2.I1. There are no new configuration keys, switches or secrets.

The current engine is `AuthorizationDecisionEngine.decide()`, which already runs a private `evaluate()` and then `publish()`. I3 makes the evaluation step callable on its own; `decide()` keeps calling evaluate, then publish. The Authorization owner decides the implementation details.

## 14\. Transaction boundary

Read-only. No application/security mutexes, write-intent locks, writes, session renewal or event publication. Ordinary database read locks remain governed by the transaction isolation level. NOLOCK and READ UNCOMMITTED are never used to satisfy this.

## 15\. Concurrency and preconditions

Evaluation reads current state and time. A decision is not a reusable permission token: it is never cached, and it is never reused across requests or after a write.

`evaluate()` is advisory. `authorize()` is authoritative for executing the protected operation: before executing it, the caller calls `authorize()` and acts only on that result. An earlier evaluation cannot override a later DENY, STEP\_UP\_MFA\_REQUIRED or PENDING\_APPROVAL decision, or a dependency failure (AuthorizationUnavailableError, 503/2020).

## 16\. Idempotency and retry

I3 has no side effects. A retry re-evaluates present authority and may return a different decision after policy or time changes.

## 17\. Success status and response contract

Returns the typed `AuthorizationDecision`. In-process, there is no HTTP status or platform envelope.

## 18\. Example response / result

```json
{
  "decision": "ALLOW",
  "matchedRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
  "matchedAssignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
  "matchedScopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
  "evaluatedAt": "2026-10-15T09:30:00.000Z"
}
```

## 19\. Errors / non-ALLOW results

DENY, STEP\_UP\_MFA\_REQUIRED and PENDING\_APPROVAL are typed, returned results; none is thrown and none is ALLOW. An unavailable dependency throws `AuthorizationUnavailableError`, which callers map to 503/2020.

```typescript
const eligibility = await authorization.evaluate(request)
if (eligibility.decision === 'ALLOW') {
  // widen the response only (e.g. reveal a field); before executing a protected operation,
  // call authorization.authorize(...) and act only on that result
} else {
  // DENY / STEP_UP_MFA_REQUIRED / PENDING_APPROVAL: do not widen the response
  // (e.g. keep fields masked); no error, no step-up event
}
// AuthorizationUnavailableError propagates → 503/2020 at the caller's HTTP boundary.
```

`evaluate()` is advisory. `authorize()` is authoritative for executing the protected operation: before executing it, the caller calls `authorize()` and acts only on that result. An earlier evaluation cannot override a later DENY, STEP\_UP\_MFA\_REQUIRED or PENDING\_APPROVAL decision, or a dependency failure (AuthorizationUnavailableError, 503/2020).

## 20\. Resource disclosure and security

The same as 3.5.2.I1. Deny reasons stay internal. Callers never expose them, and a non-ALLOW outcome must not reveal that a wider result exists.

## 21\. Audit events and context

None. I3 publishes no ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED or ACCESS\_ALLOWED events, and never calls `AuthorizationAuditPublisher`. A caller's own mandatory events are unaffected. For example, Audit's durable `AUDIT_EVENT_VIEWED` access event is still mandatory, whether the response is masked or not.

## 22\. Permission-version and current-state impact

Read-only; never increments a version. Each call sees committed revocation and lifecycle changes, as I1 does.

## 23\. Rate limits and operational behavior

Internal calls are bounded by the calling use case's controls. I3 creates no new limit.

## 24\. Notifications, token and cookie behavior

No session, token, cookie or notification effect. No session-activity renewal.

## 25\. Example request / invocation

```typescript
AuthorizationService.evaluate()
{
  "actor": "<validated principal from Identity port>",
  "requiredPermission": "AUDIT.CROSS_TENANT.READ",
  "target": { "resourceType": "AUDIT_EVENT" }
}
// target without tenantId = PLATFORM-level target
```

### Consumers

Audit is the first consumer.

| Decision | Call | Outcome |
| --- | --- | --- |
| Sensitive projection (`AUDIT.SENSITIVE_DATA.READ`; target = the event's tenant, or PLATFORM for a platform event) | `evaluate()` | ALLOW: full email; full IP within `AUDIT_FULL_IP_ACCESS_DAYS`; IP hash. DENY or STEP\_UP: the approved masked projection, with no error and no step-up event. Unavailable: 503/2020. |
| Detail: whether the lookup scope may include cross-tenant partitions (`AUDIT.CROSS_TENANT.READ`, target PLATFORM), **before** querying | `evaluate()`, then `authorize()` before any cross-tenant query | evaluate DENY or STEP\_UP: the lookup scope is not widened; no step-up is published. evaluate ALLOW: see the consumer example below. |

Audit detail lookup (consumer example): when `evaluate(AUDIT.CROSS_TENANT.READ)` returns ALLOW, Audit calls `authorize(AUDIT.CROSS_TENANT.READ)` before any cross-tenant query. If that returns DENY or STEP\_UP\_MFA\_REQUIRED, Audit keeps only the scope the caller is independently authorized for and runs the lookup there; without independently authorized narrower access the request is denied or requires step-up. This is specific to Audit's lookup scope and is not a general fallback for protected operations. A dependency failure propagates 503/2020.

The operation itself (`AUDIT.READ`) and explicit cross-tenant search use `authorize()` (3.5.2.I1), not I3. Audit imports only from the Authorization public-api barrel and never combines raw grants with Identity assurance itself.

## 26\. Verification and acceptance criteria

The contract tests are owned by the Authorization session:

1. For the same inputs, `evaluate()` and `authorize()` return identical decisions across the full matrix, with `now` pinned: ALLOW; DENY for each deny reason; STEP\_UP\_MFA\_REQUIRED; PENDING\_APPROVAL; TENANT, REGION and BRANCH witnesses; inactive role; expired assignment; and so on.

2. `evaluate()` never calls the audit publisher, never writes and never touches session activity (spies plus a DB row count).

3. An unavailable hierarchy or state throws `AuthorizationUnavailableError` from both, never DENY or ALLOW.

4. `PENDING_APPROVAL` from `evaluate()` is never ALLOW.

5. `authorize()` still publishes exactly as before (regression).

6. `evaluate()` acquires no application/security mutexes or write-intent locks and performs no writes, session renewal or event publication; ordinary database read locks follow the transaction isolation level (never NOLOCK or READ UNCOMMITTED).

7. Audit imports only from the public-api barrel.

These are required implementation tests, not tests executed by publishing this documentation.

## 27\. Developer guidelines and dependencies

- Change Authorization code from the Authorization session's branch only.

- Consumers call `evaluate()` through the public-api barrel, never through Authorization internals or loopback HTTP.

- `evaluate()` is advisory. `authorize()` is authoritative for executing the protected operation: before executing it, the caller calls `authorize()` and acts only on that result. An earlier evaluation cannot override a later DENY, STEP\_UP\_MFA\_REQUIRED or PENDING\_APPROVAL decision, or a dependency failure (AuthorizationUnavailableError, 503/2020).

- Never cache or reuse an I3 decision.

- Map STEP\_UP\_MFA\_REQUIRED and PENDING\_APPROVAL in the caller. Never convert `AuthorizationUnavailableError` into a decision.

## 28\. Source documents and contract summary

- 3.5.2. RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]

- 3.5.2.I1. Authorize Operation Contract Specification [[3.5.2.I1. Authorize Operation Contract Specification]]

- 3.5.2.0. Authorization API Contract Decisions and Review Findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]]

- 3.4.3.1. Authorization Module Utilities [[3.4.3.1. Authorization Module Utilities]]

- 3.5.10.2. Get Audit Event [[3.5.10.2. Get Audit Event]] (consumer)

Evaluate Authorization: `AuthorizationService.evaluate()`. It uses the same engine as Authorize Operation and has no side effects. `evaluate()` is advisory. `authorize()` is authoritative for executing the protected operation: before executing it, the caller calls `authorize()` and acts only on that result. An earlier evaluation cannot override a later DENY, STEP\_UP\_MFA\_REQUIRED or PENDING\_APPROVAL decision, or a dependency failure (AuthorizationUnavailableError, 503/2020). Publish for review, implement and validate separately.

* * *
