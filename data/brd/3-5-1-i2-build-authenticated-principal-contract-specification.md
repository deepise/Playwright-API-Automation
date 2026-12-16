---
pageId: "105742394"
title: "3.5.1.I2. Build Authenticated Principal Contract Specification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-10T16:27:50.768Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/105742394/3.5.1.I2.+Build+Authenticated+Principal+Contract+Specification"
parentId: "81920002"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.1. Identity & Authentication API Index"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.1.I2. Build Authenticated Principal Contract Specification

**Table of Contents**

> **Info**
>
> Approved design contract. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]] with this specification. Required code and migration changes are implementation work.

## DTO and JSON contract reference

Endpoint-specific request, response and failure examples. Field validation, headers, lifecycle rules and disclosure restrictions in the sections below remain part of this contract. DTOs describe JSON fields; they do not grant authority. Examples use synthetic identifiers and placeholders.

This is an in-process contract. There is no HTTP request body, public endpoint or HTTP error JSON. The following JSON shows serializable input/result fields for documentation only; trusted principal, validated evidence and unit-of-work handles cannot be supplied by an external client.

### Request DTO / trusted input DTO

```typescript
interface ValidatedIdentitySnapshot { userId: string; sessionId: string; deviceId: string; authenticationMethod: 'PASSWORD_MFA'; credentialVersion: number; mfaVerifiedAt: string; mustChangePassword: boolean; evaluatedAt: string; idleExpiresAt: string | null; absoluteExpiresAt: string; }
interface ValidatedOrganizationSelection { activeTenantId?: string; activeRegionId?: string; activeBranchId?: string; }
// These values must be minted by the trusted Identity/context resolver, not deserialized from client JSON.

interface BuildPrincipalInput {
  validated: ValidatedIdentitySnapshot; // opaque trusted Identity-produced evidence
  selectedOrganizationContext?: ValidatedOrganizationSelection;
}
// ValidatedOrganizationSelection is produced by the trusted context resolver;
// its IDs are selectors, not effective access grants.

interface AuthenticatedPrincipal {
  userId: string; sessionId: string; deviceId: string;
  authenticationMethod: 'PASSWORD_MFA'; credentialVersion: number;
  mfaVerifiedAt: string; mustChangePassword: boolean;
  activeTenantId?: string; activeRegionId?: string; activeBranchId?: string;
}
type BuildPrincipalResult =
  | { outcome: 'BUILT'; principal: Readonly<AuthenticatedPrincipal> }
  | { outcome: 'INVALID_INPUT' };
```

### Request JSON / serialized trusted input

```json
{
  "validated": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "authenticationMethod": "PASSWORD_MFA",
    "credentialVersion": 2,
    "mfaVerifiedAt": "2026-10-10T06:55:00.000Z",
    "mustChangePassword": false,
    "evaluatedAt": "2026-10-10T15:30:00.000Z",
    "idleExpiresAt": "2026-10-10T16:00:00.000Z",
    "absoluteExpiresAt": "2026-10-11T15:25:00.000Z"
  }
}
```

### Response DTO / typed result

Use the complete result union above; there is no standard HTTP envelope at this boundary.

### Response JSON / successful result

```json
{
  "outcome": "BUILT",
  "principal": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "authenticationMethod": "PASSWORD_MFA",
    "credentialVersion": 2,
    "mfaVerifiedAt": "2026-10-10T06:55:00.000Z",
    "mustChangePassword": false
  }
}
```

### Error JSON / typed failure result

```json
{
  "outcome": "INVALID_INPUT"
}
```

Map failures only at the HTTP adapter according to the existing boundary-mapping section; internal reasons and validated evidence are never returned to callers.

# 1\. Contract Name

AuthenticatedPrincipalBuilder

# 2\. Purpose

Build the shared normalized actor context from a validated Identity snapshot. The principal states who authenticated and the security context accompanying the request; it does not contain effective permission grants.

# 3\. Interface Type

In-process application contract only.

# 4\. API Exposure

INTERNAL

# 5\. Primary Consumers

Authentication middleware/global guard, Authorization context builder and approved backend module application services.

# 6\. Transport

In-process; not a second HTTP login or /internal identity endpoint.

# 7\. HTTP Method and Endpoint

Not applicable.

# 8\. Authentication Preconditions

Accept only a current VALID snapshot from I1 or equivalent Identity-owned validation under a security transaction. Input is not deserialized from request JSON or constructed from a user ID, raw decoded JWT or arbitrary headers.

# 9\. Authorization Requirement

Building a principal is not authorization. The next boundary evaluates permission/scope/assignment freshness and any step-up requirement using AuthorizationService.

# 10\. Input Contract

```typescript
interface BuildPrincipalInput {
  validated: ValidatedIdentitySnapshot; // opaque trusted Identity-produced evidence
  selectedOrganizationContext?: ValidatedOrganizationSelection;
}
// ValidatedOrganizationSelection is produced by the trusted context resolver;
// its IDs are selectors, not effective access grants.
```

# 11\. Output Contract

```typescript
interface AuthenticatedPrincipal {
  userId: string; sessionId: string; deviceId: string;
  authenticationMethod: 'PASSWORD_MFA'; credentialVersion: number;
  mfaVerifiedAt: string; mustChangePassword: boolean;
  activeTenantId?: string; activeRegionId?: string; activeBranchId?: string;
}
type BuildPrincipalResult =
  | { outcome: 'BUILT'; principal: Readonly<AuthenticatedPrincipal> }
  | { outcome: 'INVALID_INPUT' };
```

# 12\. Field Sources

user/session/device IDs, credential generation and authentication method come from persisted validated state. mfaVerifiedAt comes from the linked verified challenge, not JWT iat or client time. mustChangePassword comes from current credential state. Principal fields are internal and need not all appear in /me.

# 13\. Organization Selection

Optional tenant/region/branch selectors must be produced by the trusted resolver and validated for shape/relationship. Authorization checks that the actor may use them for each requested target. Raw X-Tenant-ID/query/body claims do not grant access; user entity does not imply a tenant.

# 14\. Scope Semantics

A selected active tenant is a current request context, not the actor’s complete role scope. Multi-role/multi-tenant support remains in Authorization; the principal does not collapse all assignments into one role or tenant.

# 15\. No Role Grants

Do not include roles, permissions, role hierarchy, assignment scopes, permission\_version or isSuperAdmin as Identity authority. JWT role claims and a principal-builder success cannot bypass Authorization.

# 16\. Restricted Context

Include mustChangePassword for the central route restriction. Returning the flag is not sufficient enforcement. The allowlist is minimal /me, Change Password and Logout Current Session when implemented; no Super Admin bypass.

# 17\. Immutability

Create a fresh immutable value per request. Do not mutate a shared principal with a different tenant/role after checks. Avoid request-global mutable objects reused across concurrent requests.

# 18\. Sensitive Fields

Exclude password hashes, OTPs/verifiers, signing keys, refresh tokens/token hashes, account counters, raw email identifier HMAC, raw device fingerprint/user-agent and exact geolocation. credentialVersion is internal security context and never a public secret but is not exposed unnecessarily.

# 19\. Freshness

Snapshot is request/transaction-scoped. Do not persist it as a reusable session substitute or use it for another request after credential/device/account changes. I1 remains authoritative on every protected request.

# 20\. Entities and Repositories

No repository access is required by this pure projection baseline. I1 owns reads; Authorization resolves its own assignments. Building a principal must not introduce cross-module persistence queries.

# 21\. Processing Flow

Check trusted snapshot completeness and internally consistent IDs/generation/time; map normalized fields; attach only validated optional selectors; create immutable principal; return BUILT. Invalid input does not trigger new authentication or infer missing fields.

# 22\. Transaction Boundary

Pure projection, no SQL transaction/network dependency of its own. If a caller uses the snapshot for a sensitive SQL write, preserve the caller’s validated unit of work and revalidation requirements.

# 23\. Failure Contract

INVALID\_INPUT maps to the authentication boundary’s safe 401/1020 when caused by unusable authentication evidence; an impossible missing field after I1 success is an internal invariant failure logged safely and mapped to generic 500/0000. Never fabricate default credentialVersion, userId or MFA timestamp.

# 24\. Rate Limiting

No independent limiter; caller uses its route/workload controls. Projection is bounded by fixed DTO size.

# 25\. Configuration

No new runtime setting. Reuse approved authentication-method constants and shared principal contract version. Optional context fields are controlled by the trusted request-context resolver.

# 26\. Audit

Ordinary principal construction is not an immutable audit event. Actual security decisions/transitions are audited by their owning modules; invariant failures emit sanitized operational telemetry.

# 27\. Cookie and Token Behavior

None. Does not sign JWTs, refresh access, rotate cookies or create sessions.

# 28\. Idempotency

For the same validated snapshot/selection produces the same principal value without side effects. A later request must obtain new validation evidence.

# 29\. Concurrency

No shared mutable state. Builder receives the caller-scoped snapshot; it never caches a previously valid principal across a later revoke/password change.

# 30\. Shared Contract Compatibility

Preserve published userId/sessionId/deviceId/authenticationMethod/credentialVersion and optional active organizational selectors. Approved additions mfaVerifiedAt and mustChangePassword must be reflected in shared TypeScript contracts and their consumers together; do not leak internal database row\_version fields.

# 31\. Example Invocation

```typescript
if (validation.outcome === 'VALID') {
  const built = principalBuilder.build({ validated: validation.validated });
  // Authorization consumes built.principal only after outcome === 'BUILT'.
}
```

# 32\. Example Return

```json
{
  "outcome": "BUILT",
  "principal": {
    "userId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "sessionId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "deviceId": "7ed1b478-f3d8-466f-9216-3e10eaa31400",
    "authenticationMethod": "PASSWORD_MFA",
    "credentialVersion": 2,
    "mfaVerifiedAt": "2026-10-10T06:55:00.000Z",
    "mustChangePassword": false
  }
}
```

# 33\. Acceptance Criteria

Test rejected unvalidated/raw-claim input; exact owner/session/device/generation projection; preserved restriction; absence of role grants/secrets; absent optional selectors; tenant selector does not grant permission; immutable independent outputs under concurrent requests; no repository/network call.

# 34\. Developer Guidelines

Use one shared principal DTO and an Identity-owned builder. Test invariants without duplicating authentication or Authorization engines. Never take shortcuts that allow user ID alone to stand in for authenticated evidence.

# 35\. Contract Summary

Pure normalized actor projection from authoritative validation; separate from Authorization and session creation.
