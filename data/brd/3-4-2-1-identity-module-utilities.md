---
pageId: "81395713"
title: "3.4.2.1. Identity Module Utilities"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-18T11:24:41.796Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/81395713/3.4.2.1.+Identity+Module+Utilities"
parentId: "6389761"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.2. Identity & Authentication"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.2.1. Identity Module Utilities

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved Identity utility contracts

InvitationTokenService issues/verifies new 32-byte random invitation tokens with SHA-256; maintain explicit compatibility or supersession for legacy HMAC tokens. InvitationService supports stable-ID resend and accepted-at password setup semantics.

AuthorizationPort must support pending-assignment create/revalidate/activate/cancel in the shared SQL unit of work. No Identity access to Authorization repositories. AuthenticationService/LoginAttemptTracker support REGISTERED activation recovery and ACTIVATION\_REQUIRED.

SessionPolicyEvaluator and AuthenticatedPrincipalBuilder follow I1/I2. Use one per-user credential/security gate and compatible lock order across Login MFA, Refresh, password, session/device revoke and account transitions. Provider/Cosmos calls run after SQL commit through durable handoffs.

Amend §34: new-device alerts alone use SECURITY\_ALERT / NEW\_DEVICE\_LOGIN with mandatory EMAIL and IN\_APP; the other four provisional alert types remain unchanged. Failures are retained actionably. Secret-bearing invitation/OTP deliveries use protected payloads, not plaintext general-purpose outboxes.

* * *

|  |
| --- |

# 1\. Purpose

This page defines Identity-specific utilities, security components, services, and orchestration logic.

These components encode Identity and Authentication domain behavior such as:

- Password security

- MFA

- Invitation lifecycle

- Password recovery

- Authentication

- Session lifecycle

- Refresh-token lifecycle

- Device security

- Login attempt tracking

- Account lockout

- Identity audit events

- Security notifications

- Authenticated principal construction

- Integration with Authorization

Generic technical primitives such as:

```text
SHA-256

HMAC-SHA-256

AES-GCM

Secure random generation

RequestContext

AuditPublisher

RateLimiter

Configuration Service

SecretProvider

Time utilities
```

belong to:

```text
3.4.1. Global / Shared Utilities
```

Identity consumes those shared capabilities but owns the Identity-specific business/security behavior defined below.

* * *

# 2\. Identity Module Utilities / Services

| Utility / Service | Purpose |
| --- | --- |
| `PasswordHasher` | Hash and verify passwords using Argon2id |
| `PasswordPolicyValidator` | Validate password complexity and security policy |
| `PasswordHistoryValidator` | Validate proposed password against current and previous password hashes |
| `OtpGenerator` | Generate cryptographically secure OTP values |
| `OtpVerifier` | Generate and verify OTP HMAC values |
| `InvitationTokenService` | Generate and validate invitation tokens |
| `PasswordResetTokenService` | Generate and validate password reset tokens |
| `RefreshTokenService` | Generate, hash, rotate, validate, and revoke refresh tokens |
| `RefreshTokenReuseDetector` | Detect refresh-token replay/reuse |
| `AccessTokenService` | Create and validate JWT access tokens |
| `SessionService` | Create, retrieve, terminate, and revoke sessions |
| `SessionPolicyEvaluator` | Evaluate idle timeout, absolute timeout, device state, and credential/session policy |
| `DeviceResolver` | Resolve or register user devices |
| `DeviceSecurityService` | Revoke devices and associated security state |
| `LoginAttemptTracker` | Create and update operational login attempt records |
| `AccountLockoutService` | Apply failed-login counters and account lockout policy |
| `LoginIdentifierHasher` | Generate HMAC for normalized login identifier |
| `IdentityAuditPublisher` | Publish Identity-specific audit events through shared audit infrastructure |
| `AuthenticationContextBuilder` | Build internal authentication context during login flow |
| `AuthenticatedPrincipalBuilder` | Build the shared authenticated principal from validated Identity/session state |
| `IdentityRateLimitKeyBuilder` | Generate Identity-specific rate-limit keys |
| `SecurityNotificationService` | Trigger Identity-related security notifications |
| `PasswordResetService` | Coordinate forgot-password and password-reset lifecycle |
| `InvitationService` | Coordinate invite-only onboarding lifecycle |
| `MfaChallengeService` | Coordinate MFA generation, resend, verification, expiry, and supersession |
| `AuthenticationService` | Orchestrate the complete password + MFA + session authentication process |

* * *

# 3\. Password Security Components

Recommended:

```text
PasswordHasher

PasswordPolicyValidator

PasswordHistoryValidator
```

These responsibilities should remain separated.

* * *

# 4\. `PasswordHasher`

Owns:

```text
Argon2id hashing

Password verification

Hash policy version detection

Rehash detection
```

Does not own:

```text
Password complexity

Password history

Account lockout
```

Password hashing must use the approved Identity password-security standard.

* * *

# 5\. `PasswordPolicyValidator`

Owns:

```text
Minimum length

Maximum length

Uppercase requirement

Lowercase requirement

Number requirement

Special-character requirement

Disallow email

Disallow user name

Other approved password rules
```

This should be reused by:

```text
Initial password creation

Change Password

Password Reset

Administrative credential-reset flows
```

The password policy must not be implemented independently in individual controllers.

* * *

# 6\. `PasswordHistoryValidator`

Owns:

```text
Check proposed password against current hash

Check proposed password against previous N hashes

Enforce configured history count
```

Conceptually:

```text
Proposed Password
       ↓
Current password
       ↓
History #1
       ↓
History #2
       ↓
History #3
       ↓
Accept / Reject
```

This ensures:

```text
Change Password
```

and:

```text
Password Reset
```

use the same password-history policy.

* * *

# 7\. MFA Components

Recommended:

```text
OtpGenerator

OtpVerifier

MfaChallengeService
```

* * *

# 8\. `OtpGenerator`

Owns:

```text
Generate secure OTP

Respect configured OTP length
```

The cryptographically secure random-generation primitive itself comes from the Shared layer.

Identity owns the OTP-specific usage.

* * *

# 9\. `OtpVerifier`

Owns:

```text
Generate OTP HMAC

Verify submitted OTP

Use timing-safe comparison where appropriate
```

The underlying:

```text
HMAC-SHA-256

timing-safe comparison
```

are Shared primitives.

Identity owns how those primitives are used for MFA verification.

* * *

# 10\. `MfaChallengeService`

Owns:

```text
Create challenge

Send challenge

Validate expiry

Increment attempts

Resend cooldown

Maximum attempts

Maximum resends

Supersede old challenge

Mark VERIFIED / FAILED / EXPIRED
```

This service coordinates the Identity-owned MFA challenge lifecycle.

* * *

# 11\. Token Components

Shared primitives:

```text
generateSecureToken()

sha256()
```

Identity-specific lifecycle:

```text
InvitationTokenService

PasswordResetTokenService

RefreshTokenService

AccessTokenService
```

The Shared layer knows:

```text
How to generate/hash a token
```

Identity knows:

```text
Why the token exists

When it expires

How it is consumed

How it is revoked
```

* * *

# 12\. `InvitationTokenService`

Responsibilities:

```text
Generate secure invitation token

Hash token

Validate token

Check invitation status

Check expiry

Ensure single-use behavior

Supersede previous tokens where required
```

The raw invitation token must not be persisted.

* * *

# 13\. `PasswordResetTokenService`

Responsibilities:

```text
Generate reset token

Hash token

Validate token

Check request status

Check expiry

Check supersession

Ensure single-use behavior
```

* * *

# 14\. `RefreshTokenService`

Responsibilities:

```text
Generate refresh token

Hash refresh token

Validate token

Rotate token

Mark old token USED

Issue new token

Revoke token

Revoke token family

Check token expiry
```

This service owns the Identity refresh-token lifecycle rather than exposing raw hashing/token primitives to controllers.

* * *

# 15\. `RefreshTokenReuseDetector`

Responsibilities:

```text
Detect presentation of USED token

Mark reuse event

Revoke token family

Revoke associated session

Trigger security audit

Trigger security notification where required
```

Refresh-token reuse detection must remain centralized.

* * *

# 16\. `AccessTokenService`

Responsibilities:

```text
Generate JWT access token

Apply standard authentication/session claims

Sign using approved private key

Validate issuer/audience where required

Support key ID/version
```

Example claims:

```text
sub

sid

iat

exp

jti

iss

aud
```

The access token represents authenticated Identity/session context.

It must not become the authoritative store of roles, permissions, or scope.

* * *

# 17\. Session Components

Recommended:

```text
SessionService

SessionPolicyEvaluator
```

* * *

# 18\. `SessionService`

Responsibilities:

```text
Create session

Find active sessions

Logout current session

Logout another device

Logout all other devices

Revoke session

Expire session

Update last activity
```

Controllers should not directly manipulate session lifecycle rows.

* * *

# 19\. `SessionPolicyEvaluator`

Responsibilities:

```text
Check idle timeout

Check absolute timeout

Check user authentication state

Check device security state

Check credential version

Check Identity/session security policy

Determine whether authenticated session remains valid
```

It must not evaluate:

```text
Role permission

Tenant authorization

Region/branch authorization

Business-resource authorization
```

Those belong to the Authorization module.

This prevents:

```text
SessionPolicyEvaluator
```

from becoming a hidden Authorization engine.

* * *

# 20\. Device Components

Recommended:

```text
DeviceResolver

DeviceSecurityService
```

* * *

# 21\. `DeviceResolver`

Responsibilities:

```text
Resolve client_device_id

Find known device

Register new device

Update browser/OS metadata

Update last seen information
```

* * *

# 22\. `DeviceSecurityService`

Responsibilities:

```text
Revoke device

Revoke active device sessions

Revoke refresh-token families

Revoke push tokens where required

Publish audit events
```

Device security changes may have consequences across:

```text
Sessions

Refresh tokens

Push tokens
```

and should therefore be coordinated centrally.

* * *

# 23\. `LoginAttemptTracker`

Responsibilities:

```text
Create login attempt

Set IN_PROGRESS

Set SUCCESS

Set FAILED

Associate user

Associate MFA challenge

Associate session

Capture IP/device/location context

Store internal failure reason
```

This keeps controllers from directly manipulating `login_attempts`.

* * *

# 24\. `AccountLockoutService`

Responsibilities:

```text
Increment failed credential count

Reset failure count

Check active lock

Calculate locked_until

Apply configured threshold

Unlock when policy allows

Publish lock/unlock security event
```

Lockout rules should not be embedded inside:

```text
PasswordHasher

Authentication controller

LoginAttemptTracker
```

* * *

# 25\. `LoginIdentifierHasher`

Responsibilities:

```text
Normalize login identifier

Retrieve HMAC secret

Generate HMAC-SHA-256

Return stable login_identifier_hash
```

This ensures every authentication path computes the same:

```text
login_identifier_hash
```

The HMAC primitive and secret-provider mechanism are Shared capabilities.

The login-identifier semantics belong to Identity.

* * *

# 26\. `IdentityRateLimitKeyBuilder`

Identity should define:

```text
IdentityRateLimitKeyBuilder
```

Example keys:

```text
login:ip:<ip>

login:identifier:<identifier-hash>

login:user:<user-id>

mfa:user:<user-id>

mfa:challenge:<challenge-id>

password-reset:identifier:<identifier-hash>

invitation:user:<user-id>
```

The Shared layer owns:

```text
RateLimiter

RateLimitStore

RateLimitResult
```

Identity owns:

```text
Which Identity operation is rate limited

Which key is used

Which configured threshold applies
```

This keeps Identity-specific security policy out of the shared rate-limit mechanism.

* * *

# 27\. `IdentityAuditPublisher`

Identity should have a module-specific wrapper:

```text
IdentityAuditPublisher
```

It owns Identity-specific event types such as:

```text
LOGIN_SUCCEEDED

LOGIN_FAILED

PASSWORD_CHANGED

DEVICE_REVOKED

SESSION_REVOKED

REFRESH_TOKEN_REUSE_DETECTED
```

Internally it delegates to:

```text
Shared AuditPublisher
```

This gives us:

```text
Identity semantics
+
Shared audit contract
```

Identity modules should not directly write arbitrary Cosmos DB audit documents.

* * *

# 28\. `AuthenticationContextBuilder`

Purpose:

```text
Build normalized internal authentication context used during the Identity login/authentication flow.
```

This context may combine information such as:

```text
User

Credentials

Session context

Device context

Authentication method

Request context
```

It remains an Identity-internal orchestration concept.

* * *

# 29\. `AuthenticatedPrincipalBuilder`

Purpose:

```text
Build the shared AuthenticatedPrincipal from validated Identity/session state.
```

Conceptually:

```text
Validated Identity User
        +
Validated Session
        +
Device / Authentication Context
        ↓
AuthenticatedPrincipalBuilder
        ↓
AuthenticatedPrincipal
```

The resulting principal may then be consumed by:

```text
Authorization

Other downstream modules
```

The builder belongs to Identity because Identity owns the authenticated state from which the principal is produced.

The `AuthenticatedPrincipal` contract itself belongs to Shared.

* * *

# 30\. `AuthenticationService`

`AuthenticationService` should orchestrate the complete login flow.

Conceptually:

```text
Receive credentials
       ↓
Resolve user
       ↓
Check account state
       ↓
Check lockout/rate limits
       ↓
Verify password
       ↓
Create MFA challenge
       ↓
Verify MFA
       ↓
Resolve device
       ↓
Create session
       ↓
Issue access token
       ↓
Issue refresh token
       ↓
Build AuthenticatedPrincipal
       ↓
Complete login attempt
       ↓
Publish audit event
```

It coordinates authentication but must not resolve role/permission Authorization.

After authentication:

```text
Identity
   ↓
AuthenticatedPrincipal
   ↓
Authorization
```

Authorization determines what the authenticated user may do.

* * *

# 31\. `InvitationService`

`InvitationService` should coordinate the Identity-owned invitation lifecycle.

Responsibilities:

```text
Receive validated invitation request

Coordinate Authorization check through Authorization interface

Create user where required

Create invitation

Generate invitation token

Send invitation

Resend invitation

Supersede old invitation

Validate invitation

Transition user INVITED → REGISTERED

Trigger activation MFA
```

Before Identity creates the invitation, Authorization must validate:

```text
Actor has USER.INVITE

Requested role(s) are assignable by actor

Requested scope(s) are permitted

Target user is eligible for the requested assignment(s)
```

Identity must not hard-code:

```text
Role hierarchy

Permission rules

Scope rules
```

Identity must also not persist role, permission, tenant, region, or branch Authorization directly in:

```text
user_invitations
```

Pending and permanent Authorization assignments belong to the Authorization module.

* * *

# 32\. Authorization Module Integration

Identity must not directly access Authorization repositories or entities.

When an Identity use case requires an Authorization decision, it should integrate through an application-level interface such as:

```typescript
interface AuthorizationPort {
  authorize(
    request: AuthorizationRequest
  ): Promise<AuthorizationDecision>;

  validateRoleAssignments(
    request: RoleAssignmentValidationRequest
  ): Promise<RoleAssignmentValidationResult>;
}
```

The interface should be owned from the perspective of the Identity module's required capability and may be located at:

```text
src/modules/identity/ports/authorization.port.ts
```

For example:

```text
InvitationService
        ↓
AuthorizationPort
        ↓
Authorization Module
```

Identity use cases include:

```text
InvitationService
    → validate USER.INVITE
    → validate requested assignable role(s)
    → validate requested scope(s)

Administrative Identity actions
    → validate administrative authority where applicable
```

Identity must not directly query or import:

```text
roles

permissions

role_permissions

user_role_assignments

authorization scope entities
```

Those entities and repositories belong exclusively to Authorization.

This preserves the module boundary:

```text
Identity
    → owns authentication and Identity lifecycle

Authorization
    → owns roles, permissions, scopes, and access decisions
```

* * *

# 33\. `PasswordResetService`

Responsibilities:

```text
Create reset request

Generate reset token

Send reset email

Validate request

Validate password policy/history

Update credentials

Move old password to history

Increment credential version

Complete reset request

Revoke sessions/tokens

Publish audit/security notifications
```

This service coordinates the complete forgot-password/password-reset lifecycle.

Controllers should not manually orchestrate these security transitions.

* * *

# 34\. `SecurityNotificationService`

Identity security events should be able to trigger notifications such as:

```text
New device login

Password changed

Password reset

Account locked

Suspicious login

Refresh-token reuse detected

Device revoked
```

`SecurityNotificationService` should call the platform notification capability rather than directly implementing:

```text
Email transport

FCM transport
```

inside Identity.

* * *

# 35\. Recommended Identity Structure

```text
src/modules/identity/
│
├── constants/
│
├── config/
│
├── entities/
│
├── repositories/
│
├── ports/
│   └── authorization.port.ts
│
├── mappers/
│   └── authenticated-principal.builder.ts
│
├── services/
│   ├── authentication.service.ts
│   ├── invitation.service.ts
│   ├── password.service.ts
│   ├── password-reset.service.ts
│   ├── mfa-challenge.service.ts
│   ├── session.service.ts
│   ├── refresh-token.service.ts
│   ├── device.service.ts
│   ├── login-attempt.service.ts
│   └── account-lockout.service.ts
│
├── security/
│   ├── password-hasher.ts
│   ├── password-policy-validator.ts
│   ├── password-history-validator.ts
│   ├── otp-generator.ts
│   ├── otp-verifier.ts
│   ├── login-identifier-hasher.ts
│   ├── session-policy-evaluator.ts
│   └── refresh-token-reuse-detector.ts
│
└── audit/
    └── identity-audit.publisher.ts
```

* * *

# 36\. Identity vs Shared Decision Rule

Use this rule whenever a new component is introduced:

```text
Does this component know anything about:

users
passwords
MFA
sessions
refresh tokens
devices
invitations
login attempts
Identity statuses/reasons?

        YES
         ↓
Identity Module
```

If it is instead a generic technical capability reusable by:

```text
Authorization

Tenant Management

User Management

Notification

Other modules
```

it belongs in:

```text
Global / Shared Utilities
```

Examples:

| Component | Location |
| --- | --- |
| `PasswordHasher` | Identity |
| `PasswordPolicyValidator` | Identity |
| `PasswordHistoryValidator` | Identity |
| `OtpGenerator` | Identity |
| `OtpVerifier` | Identity |
| `MfaChallengeService` | Identity |
| `RefreshTokenService` | Identity |
| `SessionPolicyEvaluator` | Identity |
| `LoginAttemptTracker` | Identity |
| `AccountLockoutService` | Identity |
| `IdentityAuditPublisher` | Identity |
| `AuthenticatedPrincipalBuilder` | Identity |
| `IdentityRateLimitKeyBuilder` | Identity |
| `AuthorizationPort` | Identity module boundary |

* * *

# 37\. Developer Guidelines

## Keep Identity business/security logic inside Identity

Identity-specific lifecycle and security policy must not be pushed into Shared merely for code reuse.

Shared code must remain domain-agnostic.

* * *

## Avoid generic `utils.ts`

Do not create large Identity files such as:

```text
utils.ts

helpers.ts

common.ts
```

with unrelated Identity functionality.

Prefer focused components such as:

```text
password-hasher.ts

password-policy-validator.ts

session-policy-evaluator.ts

login-identifier-hasher.ts
```

* * *

## Keep orchestration separate from primitives

Example:

```text
generateSecureToken()
    → Shared primitive

RefreshTokenService
    → Identity lifecycle/orchestration
```

Do not mix the two responsibilities.

* * *

## Security logic must be centralized

The following must not be independently reimplemented inside controllers:

```text
Password policy

Password history

Token rotation

OTP attempts

MFA expiry

Session expiry

Account lockout

Refresh-token reuse detection
```

* * *

## Utilities/services should be testable in isolation

Each Identity component should have focused unit tests covering:

```text
Success

Invalid input

Expiry

Boundary conditions

Security-state transitions

Concurrency-sensitive behavior where applicable
```

* * *

## Never expose crypto primitives directly to controllers

Controllers should call:

```text
InvitationService

PasswordResetService

AuthenticationService
```

rather than directly calling:

```text
sha256()

hmacSha256()

encryptAesGcm()
```

Identity services own the correct use of Shared cryptographic primitives.

* * *

## Identity must not directly query Authorization entities

Identity services must not query or import:

```text
roles

permissions

role_permissions

user_role_assignments

authorization scopes
```

directly.

When Identity requires an Authorization decision, it must call the approved Authorization application interface.

This preserves:

```text
Identity
    → authentication ownership

Authorization
    → authorization ownership
```

and prevents cross-module persistence coupling.

* * *

# 38\. Summary

```text
Identity Module
---------------

Password hashing

Password policy

Password history

OTP generation / verification

MFA lifecycle

Invitation token lifecycle

Password-reset token lifecycle

Refresh-token lifecycle

Refresh-token reuse detection

JWT access-token lifecycle

Session management

Session-policy evaluation

Device resolution

Device security

Login-attempt tracking

Account lockout

Login-identifier hashing

Identity rate-limit keys

Identity audit events

Authentication context

AuthenticatedPrincipal construction

Login/authentication orchestration

Invitation orchestration

Password-reset orchestration

Identity security notifications

Authorization integration through port/interface
```

The governing principle is:

> **Identity owns authentication, credentials, MFA, sessions, devices, tokens, invitations, recovery, and authenticated-principal construction. Generic technical primitives remain Shared, while roles, permissions, scopes, and access decisions remain owned by Authorization.**

## Transaction-aware administrative user ports

Identity exposes versioned safe user/contact projections and updateContactInTransaction/deactivateAccountInTransaction on the supplied shared UOW. Both re-read state under the existing sorted user security gate; no foreign repository import. Deactivate applies ACCOUNT\_DEACTIVATED invalidation atomically and enlists protected-administrator continuity. Preserve first activated\_at,normalized email/credentials and history. Do not start another transaction or send an external notification before commit.

Protected targets retain central policy: a Head/Manager may not administer a target with an effective protected SUPER\_ADMIN grant merely because their primary Sales position is lower. Authorization verifies eligible protected-administrator caller provenance where applicable, plus fresh MFA and the survivor rule, before any eligibility-reducing change. No caller/body/env bypass. Root/self administrative mutation is outside these Sales management actions.

## 18 October 2026 — Identity contact version and management ETag clarification

users.contact\_version is INT NOT NULL DEFAULT 0 with CHECK (contact\_version >= 0). Identity owns this concurrency value. Every actual change to managed first/middle/last names or canonical phone increments it in the same SQL statement as the contact write; case-only changes count. Compare normalized values with case-sensitive/binary semantics rather than relying on the database's case-insensitive equality. Exact normalized no-op changes nothing.

Login, session activity, status-only, email-only and MFA-only changes do not increment contact\_version. It is not an editable field, public DTO property or access-token claim and is not exported in the published Identity read views. Preserve the value on seed reruns; do not reset it to zero. Exhaustion must fail safely without wrapping.

The quoted strong um1. validator uses deterministic canonical JSON, SHA-256 and canonical base64url. Inputs include contact\_version, current status, activatedAt, email, profile and Department versions, primary-role display/version where rendered, primary assignment ID/version or explicit NONE/AMBIGUOUS/NOT\_APPLICABLE marker, current PENDING/ACTIVE reporting-line ID/version and manager ID or absent marker, and the manager contact/profile versions needed by the representation. Include all remaining source values/versions that affect the core representation. Do not hash users.row\_version: login must not invalidate an Edit.

Re-read and compare inside the published transaction/gates. A contact change followed by restoration still invalidates the old validator. Status and other relevant current state remain inputs even though they do not increment contact\_version. This is a current-state precondition, not a security token; authorization and hierarchy eligibility are always revalidated.
