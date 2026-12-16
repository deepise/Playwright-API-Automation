---
pageId: "106004733"
title: "3.5.2.I1. Authorize Operation Contract Specification"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-26T07:44:12.948Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/106004733/3.5.2.I1.+Authorize+Operation+Contract+Specification"
parentId: "82313218"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.2. RBAC & Authorization API Index"]
modules: ["authorization"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.2.I1. Authorize Operation Contract Specification

**Table of Contents**

> **Info**
>
> **Published design draft — awaiting CTO review.** This page specifies required behavior; publication does not establish implementation or test completion. New policy choices, proposed error allocations and configuration additions are review items in the shared decisions page.

Read with 3.5.2.0 Authorization contract decisions and review findings [[3.5.2.0. Authorization API Contract Decisions and Review Findings]].

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

This is an in-process contract. There is no HTTP request body, public endpoint or HTTP error JSON. The following JSON shows serializable input/result fields for documentation only; trusted principal, validated evidence and unit-of-work handles cannot be supplied by an external client.

### Request DTO / trusted input DTO

```typescript
interface AuthenticatedPrincipal { userId: string; sessionId: string; deviceId: string; authenticationMethod: 'PASSWORD_MFA'; credentialVersion: number; mfaVerifiedAt: string; mustChangePassword: boolean; activeTenantId?: string; activeRegionId?: string; activeBranchId?: string; }
type AuthorizationDenyReason = 'PERMISSION_MISSING' | 'ROLE_INACTIVE' | 'ASSIGNMENT_PENDING' | 'ASSIGNMENT_REVOKED' | 'ASSIGNMENT_EXPIRED' | 'ASSIGNMENT_NOT_YET_EFFECTIVE' | 'SCOPE_MISSING' | 'SCOPE_MISMATCH' | 'ROLE_ASSIGNMENT_RULE_MISSING' | 'TARGET_ROLE_INACTIVE' | 'TARGET_ROLE_NOT_ASSIGNABLE' | 'PERMISSION_INACTIVE' | 'STEP_UP_MFA_REQUIRED' | 'USER_INELIGIBLE' | 'SECURITY_POLICY_BLOCKED';

interface AuthorizationRequest {
  actor: AuthenticatedPrincipal; requiredPermission: string;
  target: { resourceType: string; resourceId?: string; tenantId?: string;
    regionId?: string; branchId?: string; targetUserId?: string };
}
type AuthorizationDecision =
  | { decision: 'ALLOW'; matchedRoleId: string; matchedAssignmentId: string;
      matchedScopeId: string; evaluatedAt: string }
  | { decision: 'DENY'; reason: AuthorizationDenyReason; evaluatedAt: string }
  | { decision: 'STEP_UP_MFA_REQUIRED'; reason: 'STEP_UP_MFA_REQUIRED'; evaluatedAt: string }
  | { decision: 'PENDING_APPROVAL'; reason: 'SECURITY_POLICY_BLOCKED'; evaluatedAt: string };
// Dependency failures reject with a typed AuthorizationUnavailableError;
// they never masquerade as ALLOW, DENY or completed approval.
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
    "mfaVerifiedAt": "2026-10-10T15:25:00.000Z",
    "mustChangePassword": false
  },
  "requiredPermission": "REPORT.READ",
  "target": {
    "resourceType": "REPORT",
    "resourceId": "7ed1b478-f3d8-466f-9216-3e10eaa31406",
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
  }
}
```

### Response DTO / typed result

The result union above is the response DTO. Execute the protected action only on ALLOW; non-ALLOW outcomes are typed results, not HTTP responses.

### Response JSON / ALLOW result

```json
{
  "decision": "ALLOW",
  "matchedRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
  "matchedAssignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
  "matchedScopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
  "evaluatedAt": "2026-10-10T15:30:00.000Z"
}
```

### Error JSON / non-ALLOW result examples

```json
{
  "decision": "DENY",
  "reason": "PERMISSION_MISSING",
  "evaluatedAt": "2026-10-10T15:30:00.000Z"
}
```

```json
{
  "decision": "STEP_UP_MFA_REQUIRED",
  "reason": "STEP_UP_MFA_REQUIRED",
  "evaluatedAt": "2026-10-10T15:30:00.000Z"
}
```

```json
{
  "decision": "PENDING_APPROVAL",
  "reason": "SECURITY_POLICY_BLOCKED",
  "evaluatedAt": "2026-10-10T15:30:00.000Z"
}
```

DENY carries a member of the existing AuthorizationDenyReason catalogue, retained internally. Dependency failures reject with the typed AuthorizationUnavailableError defined by the owning module; they are not converted into a fabricated decision. The invoking HTTP adapter owns safe error-envelope mapping.

## 1\. API / Contract Name

Authorize Operation

## 2\. Purpose

Evaluate one protected operation through the complete current permission/assignment/scope/policy/assurance chain.

note84b5927d-8039-3265-abc8-19fbd6dc8320panel\_c1

**I1 = shared evaluation + publication.** `authorize()` runs the shared Authorization evaluator and then publishes the decision as specified in §21. For the same decision without publication, writes or session renewal, see 3.5.2.I3 Evaluate Authorization [[3.5.2.I3. Evaluate Authorization Contract Specification]].

`evaluate()` is advisory. `authorize()` is authoritative for executing the protected operation: before executing it, the caller calls `authorize()` and acts only on that result. An earlier evaluation cannot override a later DENY, STEP\_UP\_MFA\_REQUIRED or PENDING\_APPROVAL decision, or a dependency failure (AuthorizationUnavailableError, 503/2020).

There is one decision path, and neither contract has a "skip audit" flag.

**I1 = shared evaluation + publication.** `authorize()` runs the shared Authorization evaluator and then publishes the decision as specified in §21. For the same decision without publication, writes or session renewal, see [3.5.2.I3 Evaluate Authorization](/wiki/spaces/IB/pages/114425861/3.5.2.I3.+Evaluate+Authorization+Contract+Specification).

`evaluate()` is advisory. `authorize()` is authoritative for executing the protected operation: before executing it, the caller calls `authorize()` and acts only on that result. An earlier evaluation cannot override a later DENY, STEP\_UP\_MFA\_REQUIRED or PENDING\_APPROVAL decision, or a dependency failure (AuthorizationUnavailableError, 503/2020).

There is one decision path, and neither contract has a "skip audit" flag.

## 3\. Interface, exposure and transport

| Property | Contract |
| --- | --- |
| Interface | Application contract |
| API exposure | INTERNAL |
| Primary consumer | Backend modules through Authorization port |
| Transport | In-process only |
| Method / endpoint | AuthorizationService.authorize() |

## 4\. Authentication requirement

Use the Identity/shared validated AuthenticatedPrincipal and current eligibility through the owning port; internal invocation does not bypass authentication/security policy. A caller token’s roles, tenant or privileges are not authoritative.

## 5\. Required permission and applicable scope

| Gate | Requirement |
| --- | --- |
| Permission | Caller-specified, server-owned permission code |
| Scope | Evaluate authoritative target resource context and matched grant provenance. |

Every required permission must itself have eligible scope coverage. Composite permissions are AND, not OR. Normal application logic never authorizes from a role name.

## 6\. Delegation and protected-role policy

A delegation rule is not a general permission grant. Catalogue/resource visibility does not imply power to assign, modify or deactivate the referenced role.

## 7\. Step-up MFA and approval

Evaluate permission/scope/policy first, then require current Identity assurance when permissions.requires\_step\_up\_mfa is true. isSensitive alone does not imply MFA. Identity owns proof and freshness; no OTP/proof flag is accepted in this DTO. Approval cannot be fabricated by this service: a required but incomplete prerequisite blocks execution with non-ALLOW/2010. No business mutation or 202 acceptance is invented without an actual approved workflow.

## 8\. Request body / input contract

See the typed request and return contract below.

## 9\. Structural validation

UUIDs are validated before lookup. Reject unknown DTO fields, duplicate scalar query values, oversized arrays and strings; no implicit boolean/UUID/date coercion. Timestamps are UTC ISO-8601 with explicit Z; database DATETIME2(3) precision governs boundary evaluation. Platform validation is 400/0001 with the standard validation-array data; oversized bodies are 413/0003. Client supplied actor IDs, lifecycle status, permission/row versions and proof flags are never trusted.

## 10\. Business validation and lifecycle rules

- In-process only. Internal I1/I2/I3 use in-process contracts; no new public authorize/validate/evaluate endpoint is added. The existing deprecated `POST /authorization/check` endpoint remains until it is removed once the frontend has moved to capabilities (decision 9, 14 October 2026). Caller cannot submit a token’s stale role or permission list as authority.

- Trusted operation code determines requiredPermission. Resource owner resolves target hierarchy and targetUserId; request body IDs are unverified selectors until owner validation. An absent target never defaults to PLATFORM.

- One ALLOW witness must bind the required permission to its eligible assignment and matching scope. Multiple role grants can be tried independently; unrelated grants cannot be spliced together.

- Check current user/session eligibility through Identity boundary; status/time/role/mapping/permission/scope synchronously. SELF requires targetUserId=actor.userId.

- Permission and scope/policy checks occur before Identity assurance query. No MFA challenge is created here. Unavailable Identity assurance is a dependency failure, not a waived step-up requirement.

- PENDING\_APPROVAL is only returned when a concrete registered Approval policy says execution is pending. It never executes the business action or invents an approval request.

- ALLOW is evidence at evaluatedAt, not a timeless authorization ticket. Sensitive mutations revalidate inside the same concurrency/unit-of-work boundary as the protected write; policy changes serialize with protected Authorization mutations.

- An unrecognized permission code denies safely and emits diagnostics; infrastructure resolution failures reject typed errors. HTTP adapters map results using the shared registry without exposing internal deny reasons.

## 11\. Processing flow

1. Build context from validated principal and resource-owner target.

2. Resolve current eligible assignments and their active grants, retaining provenance.

3. Evaluate matching scope and operation policy; if none succeeds return DENY.

4. For otherwise entitled actions evaluate authoritative Identity MFA assurance and any registered Approval requirement.

5. Return a normalized decision; caller executes only on ALLOW and revalidates for the protected mutation boundary.

## 12\. Entities and owning-module boundaries

| Entity / port | Use |
| --- | --- |
| roles | Authorization-owned SQL state; only Authorization repositories may access it. |
| permissions | Authorization-owned SQL state; only Authorization repositories may access it. |
| role\_permissions | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignments | Authorization-owned SQL state; only Authorization repositories may access it. |
| user\_role\_assignment\_scopes | Authorization-owned SQL state; only Authorization repositories may access it. |
| Identity port | Validated principal, authoritative target-user metadata/eligibility and required MFA assurance; no foreign repository imports. |
| Tenant Management port | Authoritative tenant→region→branch hierarchy/eligibility where scope requires it. |
| Audit port | Canonical durable event acceptance for actual security transitions. |

## 13\. Configuration and utilities

Existing 3.3.3.2 feature/enforcement, cache, audit and capability policy as applicable. API bounds and throttles proposed in shared decisions apply to this endpoint. Authorization has no module-specific secrets; MFA freshness belongs to Identity.

Use AuthorizationService, AuthorizationDecisionEngine, EffectiveAuthorizationResolver, PermissionEvaluator, ScopeEvaluator, StepUpMfaPolicyEvaluator. These are documented capabilities, not claims that classes already exist. Reuse shared validation, request-context, error-envelope, clock and SQL unit-of-work infrastructure.

## 14\. Transaction boundary

Read-only evaluation; no business lifecycle persistence. A validation/ALLOW result must be re-evaluated or bound to current locked/versioned state when the caller performs its mutation. Typed dependency failures must stop caller execution.

## 15\. Concurrency and preconditions

Evaluation reads current state/time and preserves witness provenance. A decision is not a reusable permission token; caller mutation must coordinate with policy changes.

## 16\. Idempotency and retry

This contract is read-only; retries re-evaluate present authority and may return a different decision after policy or time changes.

## 17\. Success status and response contract

Return the typed normalized result; no HTTP status or platform envelope in-process.

```typescript
interface AuthorizationRequest {
  actor: AuthenticatedPrincipal; requiredPermission: string;
  target: { resourceType: string; resourceId?: string; tenantId?: string;
    regionId?: string; branchId?: string; targetUserId?: string };
}
type AuthorizationDecision =
  | { decision: 'ALLOW'; matchedRoleId: string; matchedAssignmentId: string;
      matchedScopeId: string; evaluatedAt: string }
  | { decision: 'DENY'; reason: AuthorizationDenyReason; evaluatedAt: string }
  | { decision: 'STEP_UP_MFA_REQUIRED'; reason: 'STEP_UP_MFA_REQUIRED'; evaluatedAt: string }
  | { decision: 'PENDING_APPROVAL'; reason: 'SECURITY_POLICY_BLOCKED'; evaluatedAt: string };
// Dependency failures reject with a typed AuthorizationUnavailableError;
// they never masquerade as ALLOW, DENY or completed approval.
```

## 18\. Example response / result

```json
{
  "decision": "ALLOW",
  "matchedRoleId": "7ed1b478-f3d8-466f-9216-3e10eaa31401",
  "matchedAssignmentId": "7ed1b478-f3d8-466f-9216-3e10eaa31404",
  "matchedScopeId": "7ed1b478-f3d8-466f-9216-3e10eaa31405",
  "evaluatedAt": "2026-10-10T15:30:00.000Z"
}
```

## 19\. Errors / non-ALLOW results

Internal DENY/STEP\_UP\_MFA\_REQUIRED/PENDING\_APPROVAL are non-executing typed results. Dependency unavailability throws a typed error and must never become an ALLOW or fake business denial.

```typescript
if (result.decision !== 'ALLOW') {
  // stop the protected action; caller maps safe failure or invokes owned workflow
}
// Typed AuthorizationUnavailableError maps to 503 in the owning HTTP adapter.
```

## 20\. Resource disclosure and security

Resolve operation authority before exposing target existence. For assignments/scopes/rules, absent and foreign references use the same endpoint-specific safe missing response; unknown role follows 2002. No unauthorized totals, IDs, hidden scope metadata or detailed delegation reasons. Parameterize SQL and allowlist sorts. Return no credentials, hashes, tokens, raw browser device identifiers, user-agent, exact location, secret/env values or unrestricted user records.

## 21\. Audit events and context

Use canonical ACCESS\_DENIED, STEP\_UP\_MFA\_REQUIRED, ACCESS\_ALLOWED (only where audit policy requires) according to security event-volume policy. Use AUTHORIZATION category and registered unprefixed event names through AuthorizationAuditPublisher. Preserve actor, affected user, resource, session, UTC time, trace/correlation and safe before/after changes in their structured fields. Never publish an unregistered failure event or hide a secret under renamed metadata. Security denials use ACCESS\_DENIED and step-up requests use STEP\_UP\_MFA\_REQUIRED where policy requires; Audit publication failures never turn a denied action into success.

## 22\. Permission-version and current-state impact

Authorization evaluation is read-only and never increments a version.

Next evaluation must see committed revocation/lifecycle changes. v1 baseline reads current SQL security state; cache can optimize only with coherent freshness verification of all grant dependencies. Durable post-commit invalidation is retained for recovery, but TTL or message delivery cannot authorize stale positive grants. Fail unavailable with 503 when safe state cannot be resolved.

## 23\. Rate limits and operational behavior

Internal calls apply bounded input and owning-use-case abuse controls; internal transport is not exemption from administrative policy.

## 24\. Notifications, token and cookie behavior

This operation creates no login session, access/refresh token or cookie changes. No new notification template/provider is introduced. Audit is the mandatory record for administrative security changes; any later notification requirement must use Notifications’ registered type/template and durable post-commit workflow. Authorization does not change password/MFA/Identity lifecycle.

## 25\. Example request / invocation

```typescript
AuthorizationService.authorize()
{
  "actor": "<validated principal from Identity port>",
  "requiredPermission": "REPORT.READ",
  "target": {
    "resourceType": "REPORT",
    "resourceId": "7ed1b478-f3d8-466f-9216-3e10eaa31406",
    "tenantId": "7ed1b478-f3d8-466f-9216-3e10eaa31407"
  }
}
```

## 26\. Verification and acceptance criteria

- Permission in BANK\_A and broad scope from unrelated BANK\_B assignment cannot be combined.

- Exact valid\_until boundary denies even before expiry job.

- Denied user is not prompted for MFA; Identity outage is not converted to ALLOW.

- Resource scope forged by client cannot pass owner resolution.

- Validate structural errors, missing permission, stale/revoked principal, resource disclosure and dependency outage behavior.

These are required implementation tests, not tests executed by publishing this documentation.

## 27\. Developer guidelines and dependencies

Keep controllers thin and domain orchestration in Authorization. Other modules use ports/application contracts, never Authorization tables or loopback HTTP. Use server-owned UTC clock, deterministic scope shape, current-state eligibility, database concurrency guards and canonical durable Audit. Complete the shared review items, error-catalogue reconciliation, configuration validation, SQL constraints and owning-module ports before exposing this API.

## 28\. Source documents and contract summary

- 3.5.2. RBAC & Authorization API Index [[3.5.2. RBAC & Authorization API Index]]

- 3.5.2.I3 Evaluate Authorization [[3.5.2.I3. Evaluate Authorization Contract Specification]] — non-publishing evaluation through the same shared evaluator.

- 3.3.3.1. Code Constants [[3.3.3.1. Code Constants]]

- 3.3.3.2. Non-Secret Config [[3.3.3.2. Non-Secret Config]]

- 3.3.3.3. Secret Config [[3.3.3.3. Secret Config]]

- 3.4.3.1. Authorization Module Utilities [[3.4.3.1. Authorization Module Utilities]]

- 3.7.2. Permission Data Seeder [[3.7.2. Permission Data Seeder]]

- 3.6.2.1. Roles [[3.6.2.1. Roles]]

- 3.6.2.2. Permissions [[3.6.2.2. Permissions]]

- 3.6.2.3. Role Permissions [[3.6.2.3. Role Permissions]]

- 3.6.2.4. User Role Assignments [[3.6.2.4. User Role Assignments]]

- 3.6.2.5. User Role Assignment Scopes [[3.6.2.5. User Role Assignment Scopes]]

Authorize Operation: AuthorizationService.authorize(). Authenticate through Identity; enforce current permission + scoped assignment + policy. Publish for review, implement and validate separately.

## Final refusal Audit amendment v2 —

**Approved development contract; implementation amendment NOT STARTED / NOT VERIFIED by this publication.** This v2 amendment supersedes the earlier provisional refusal amendment on this page. No public appCode, HTTP API count or exposure changes. Existing implementation status is retained; it does not establish implementation of this amendment. Source paths and code-reading assertions are supplied by the implementation session, not independently checked or executed here. Planned tests remain NOT RUN until evidence is recorded.

### A. Refusal ownership and endpoint policy

A1. The module that EVALUATES a rule is not necessarily the module that OWNS its refusal event. Ownership follows the typed internal outcome, never the public appCode. Public responses are unchanged; no new public appCode.

A2. Authorization owns Update User's genuine permission denials and step-up requirements: ACCESS\_DENIED or STEP\_UP\_MFA\_REQUIRED, DENIED, recorded durably outside the rolled-back business transaction through an explicit Authorization-owned refusal-recording step that Update User calls after rollback. User Management never duplicates them.

A3. User Management owns OUTSIDE\_AUTHORITY, MANAGER\_OUTSIDE\_AUTHORITY, PROTECTED\_TARGET and ROLE\_UNAVAILABLE (including a non-Sales position), even when Authorization supplies the typed decision, plus MANAGER\_NOT\_ELIGIBLE. Authorization records no ACCESS\_DENIED for them.

A4. One refusal produces exactly one owning event. Never both an Authorization event and a User Management event, and never both STEP\_UP\_MFA\_REQUIRED and ROLE\_ASSIGNED/DENIED for one refusal.

A5. Update User NOT\_PERMITTED -> Authorization ACCESS\_DENIED failure.reasonCode:

\- the actual safe Authorization deny reason when the typed outcome carries it;

\- PERMISSION\_MISSING only where that is established;

\- the internal Audit reason NOT\_PERMITTED only where the existing outcome has genuinely lost that detail (the collapsed Update User outcome). Public 403/2008 unchanged. NOT\_PERMITTED is registered in the Authorization-owned Audit reason catalogue and allowed for authorization:ACCESS\_DENIED only. It is an internal Audit reason, not a public appCode.

A6. Purity: the I2/I3 contracts and the shared validator publish nothing (separate rule from endpoint audit policy).

A7. Edit Options (GET): explicit endpoint-specific coverage exception. No refusal Audit events from Edit Options in this slice. This is an endpoint decision, not a consequence of GET semantics or of I2/I3 purity (read endpoints can have Audit side effects).

### Explicit refusal-recording orchestration

Update User calls an Authorization-owned recording step after rollback, consuming the actual typed denied/step-up outcome and trusted context. Do not publish from pure I2/I3, silently re-evaluate changed state or invent a historical reason. Existing refusal-publication failure handling remains: Audit failure never authorizes a denied action. This is module-owned utility/orchestration, not a new HTTP route or counted I-series API.

The Edit Options exception excludes refusal Audit events from that endpoint; it does not suppress independent Identity session-network observations or other already-approved infrastructure events. Pure I2/I3/validator calls publish no events themselves. Count refusal ownership using matching event types and correlation, not by assuming an HTTP request produces no Audit activity.

Canonical ownership/reason mapping: 3.3.4.1 §5 final refusal Audit amendment v2 [[3.3.4.1. User Management Code Constants]]. Exact projection registrations: 3.5.10.2 final refusal Audit amendment v2 [[3.5.10.2. Get Audit Event]].
