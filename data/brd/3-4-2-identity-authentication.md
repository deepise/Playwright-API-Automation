---
pageId: "6389761"
title: "3.4.2. Identity & Authentication"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-09-21T17:53:53.119Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/6389761/3.4.2.+Identity+Authentication"
parentId: "4259871"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.4. Platform Services"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.2. Identity & Authentication

|  |
| --- |

## Summary

Handles authentication, account activation, credential security, MFA, device recognition, session lifecycle, token issuance, and account recovery for the platform.

Identity establishes **who is making a request** and provides the authenticated security context used by other modules.

The service follows an invite-only model; public self-registration is not supported.

* * *

## Purpose & Responsibilities

Identity is the platform's authentication and credential-security boundary.

It is responsible for proving user identity, securely managing authentication credentials, completing MFA verification, establishing authenticated sessions, issuing access and refresh tokens, and terminating access when credentials, sessions, devices, or security conditions change.

The module also provides the operational security controls required for authentication, including:

- Password policy and password-history enforcement

- Account lockout

- Login-attempt tracking

- MFA attempt and resend limits

- Multi-device session management

- Token rotation and token-reuse detection

- Device revocation

- Password recovery

- Security event publication to the audit platform

Authorization itself remains the responsibility of the RBAC / Authorization module.

* * *

## Key Capabilities

| Capability | What it does |
| --- | --- |
| Invite-Only Activation | Validates user invitations and manages account progression from `INVITED` → `REGISTERED` → `ACTIVE` |
| Initial Password Setup | Allows an invited user to securely establish their first credential without using a default password |
| Login | Validates account state and credentials and starts the authentication flow |
| MFA | Performs mandatory second-factor verification before authentication is considered complete |
| Password Security | Applies password policy, Argon2id hashing, and previous-password reuse prevention |
| Account Lockout | Protects accounts against repeated authentication failures using configurable lockout and rate-limit policies |
| Login Attempt Tracking | Maintains operational authentication-attempt history for lockout, abuse detection, and security analysis |
| Device Recognition | Tracks recognized client installations and their browser, OS, network, and security context |
| Multi-Device Access | Allows a user to maintain independent authenticated sessions across multiple supported devices |
| Session Management | Creates, validates, expires, logs out, and revokes authenticated sessions |
| Access Token Issuance | Generates short-lived signed JWT access tokens after successful authentication |
| Refresh Token Rotation | Uses single-use rotating refresh tokens to maintain session continuity securely |
| Refresh Token Reuse Detection | Detects replay of previously consumed refresh tokens and revokes the affected token family/session |
| Logout | Terminates the current authenticated session and invalidates its refresh-token state |
| Logout Other Devices | Allows users to terminate selected or all other authenticated device sessions |
| Device Revocation | Revokes a recognized device together with associated sessions and security state |
| Forgot Password | Initiates secure account-recovery flow without exposing whether an account exists |
| Reset Password | Validates a short-lived recovery token, applies password-history policy, establishes a new credential, and revokes existing sessions |
| Security Notifications | Triggers security notifications for relevant events such as password changes, new devices, account recovery, and suspicious activity |
| Audit Integration | Publishes significant Identity and security events to the centralized Audit & Compliance capability |

* * *

## Authentication Flow

The standard login flow is:

```text
Email + Password
      ↓
Account / Security Validation
      ↓
Password Verification
      ↓
MFA Challenge
      ↓
MFA Verification
      ↓
Device Resolution
      ↓
Session Creation
      ↓
Access Token
      +
Refresh Token
```

Authentication is not considered complete until all required MFA verification succeeds.

* * *

## Account Activation Flow

The invite-only onboarding lifecycle is:

```
Invitation Sent
      ↓
User Status = INVITED
      ↓
Invitation Validated
      ↓
Initial Password Created
      ↓
User Status = REGISTERED
      ↓
Activation MFA
      ↓
MFA Verified
      ↓
User Status = ACTIVE
```

A `REGISTERED` user has established credentials but has not yet completed account activation through MFA.

* * *

## Token Model

### Access Token

Access tokens are:

- Short-lived

- Signed using the approved asymmetric signing mechanism

- Used to authenticate normal API requests

- Not persisted as raw tokens in the database

Current recommended signing algorithm:

```
RS256
```

### Refresh Token

Refresh tokens are:

- High-entropy random values

- Stored only as cryptographic hashes

- Bound to a user session

- Single-use

- Rotated after every successful refresh

- Grouped into token families

- Revocable independently

- Protected by reuse/replay detection

Conceptually:

```
Refresh Token A
      ↓ Used
Token A → USED
      ↓
Refresh Token B → ACTIVE
```

If Token A is presented again:

```
Reuse Detected
      ↓
Token Family Revoked
      ↓
Session Revoked
      ↓
Full Authentication Required
```

* * *

## Session Model

A user may have multiple authenticated sessions simultaneously.

```
User
 │
 ├── Office Computer
 │      └── Session A
 │
 ├── Tablet
 │      └── Session B
 │
 └── Mobile
        └── Session C
```

Each session has an independent:

- Device association

- Authentication context

- Login IP/location context

- Idle timeout

- Absolute timeout

- Refresh-token family

- Revocation lifecycle

This allows individual sessions/devices to be terminated without automatically affecting every active device.

* * *

## Password Security

Passwords are never stored in plaintext or reversible form.

Current design:

```
Password
   ↓
Argon2id
   +
Random Salt
   +
Optional Key-Vault-managed Pepper
   ↓
Encoded Password Hash
```

Password history is retained separately to enforce the current requirement that a new password cannot match the current password or the previous three passwords.

Password policy and hashing parameters are centrally configured and must not be independently implemented by individual application flows.

* * *

## Security Token / Verifier Standards

| Security Item | Protection |
| --- | --- |
| Password | `Argon2id` |
| Password Salt | Cryptographically random per password |
| Login Identifier | `HMAC-SHA-256` |
| MFA OTP | `HMAC-SHA-256` |
| Invitation Token | `SHA-256` verifier |
| Password Reset Token | `SHA-256` verifier |
| Refresh Token | `SHA-256` verifier |
| FCM Push Token | `AES-256-GCM` encryption + `SHA-256` lookup hash |
| Access Token | JWT signed using `RS256` |

Raw passwords, OTPs, invitation tokens, reset tokens, and refresh tokens are never persisted.

* * *

## Data Owned

The Identity module currently owns the following SQL entities:

| Entity | Responsibility |
| --- | --- |
| `users` | Core user identity and lifecycle state |
| `user_invitations` | Invite-only onboarding lifecycle |
| `user_credentials` | Current password credential and authentication security state |
| `user_password_history` | Historical password hashes used for password-reuse prevention |
| `mfa_challenges` | MFA / OTP challenge lifecycle |
| `user_devices` | Recognized user devices/client installations |
| `device_push_tokens` | Secure push-notification registrations |
| `user_sessions` | Authenticated session lifecycle |
| `refresh_tokens` | Rotating refresh-token lifecycle and reuse detection |
| `login_attempts` | Operational authentication-attempt history |
| `password_reset_requests` | Forgot-password / password-reset lifecycle |

Detailed entity schemas are maintained on their respective Data Model pages.

* * *

## Audit Data

Identity does not use its operational SQL entities as the authoritative compliance audit trail.

Significant Identity events are published to:

```
Audit & Compliance
      ↓
Cosmos DB
```

Examples include:

```
IDENTITY.LOGIN_SUCCEEDED
IDENTITY.LOGIN_FAILED
IDENTITY.MFA_VERIFIED
IDENTITY.PASSWORD_CHANGED
IDENTITY.PASSWORD_RESET_COMPLETED
IDENTITY.DEVICE_REGISTERED
IDENTITY.DEVICE_REVOKED
IDENTITY.SESSION_REVOKED
IDENTITY.REFRESH_TOKEN_REUSE_DETECTED
```

The centralized audit store is intended to provide immutable historical security and compliance traceability.

* * *

## Dependencies

### RBAC / Authorization

Identity establishes the authenticated user and session context.

RBAC determines:

```
What is this authenticated user allowed to do?
```

Identity must not embed authorization rules that belong to RBAC.

* * *

### User / Tenant Context

Identity may consume the user/tenant context required to establish authenticated scope, depending on the final User Management and Tenant Management module boundaries.

Those modules should not own authentication credentials or session security.

* * *

### Notification Capability

Identity uses the notification capability for:

- Invitation emails

- MFA OTP emails

- Password-reset emails

- New-device notifications

- Password/security notifications

Identity determines **why** a security notification is required; the Notification module owns the delivery mechanism.

* * *

### Audit & Compliance

Identity publishes standardized security events through the shared audit infrastructure.

Identity should not directly construct arbitrary Cosmos DB audit documents.

* * *

## Azure Services Used

### Azure SQL

Primary operational data store for Identity entities, including:

- Users

- Invitations

- Credentials

- Password history

- MFA challenges

- Devices

- Push-token metadata

- Sessions

- Refresh tokens

- Login attempts

- Password-reset requests

### Azure Cosmos DB

Used by the centralized Audit & Compliance capability for Identity and cross-platform audit events.

### Azure Key Vault

Used for security-sensitive cryptographic material and credentials such as:

- JWT signing private keys

- MFA OTP HMAC keys

- Login identifier HMAC keys

- Optional password pepper

- Push-token encryption keys

- Provider credentials where managed/workload identity is unavailable

### Azure App Configuration / Application Settings

Used for non-secret runtime configuration such as:

- Token lifetime

- MFA expiry

- Resend cooldown

- Password rules

- Session timeout

- Rate limits

- Lockout policy

### Managed Identity

Preferred for authentication from the deployed application to supported Azure resources, reducing the need for stored usernames/passwords.

* * *

## Configuration Model

Identity configuration follows the platform-wide three-category model:

```
Code-Level Constants
        ↓
Stable technical/domain definitions

Non-Secret Runtime Configuration
        ↓
Environment-specific operational configuration

Secret Runtime Configuration
        ↓
Cryptographic material and credentials
```

Cloud-hosted DEV, QA, UAT, and PROD environments should follow the same configuration architecture.

`.env` / `.env.local` is primarily a local-development mechanism.

* * *

## Shared vs Identity Responsibilities

The shared platform layer owns reusable technical primitives such as:

- Cryptographic hashing/HMAC/encryption helpers

- Secure random generation

- Secret-provider abstraction

- Request context

- Client IP resolution

- User-agent parsing

- Audit infrastructure

- Logging redaction

- Rate-limit infrastructure

- UTC/time utilities

Identity owns Identity-specific behavior such as:

- Authentication orchestration

- Password policy

- Password history

- MFA lifecycle

- Invitation lifecycle

- Device security

- Account lockout

- Session lifecycle

- Refresh-token rotation

- Token-reuse detection

- Password recovery

- Identity audit event types

* * *

## Security Principles

The Identity module follows these baseline principles:

- No public signup

- No default user passwords

- Passwords are one-way hashed

- Authentication requires MFA

- Security tokens are never stored in plaintext

- Access tokens are short-lived

- Refresh tokens are single-use and rotated

- Refresh-token reuse is treated as a potential compromise

- Users may maintain multiple independently revocable device sessions

- Password reset revokes existing authenticated sessions

- Account enumeration should be prevented

- Authentication endpoints are rate-limited

- Device/IP/location information is treated as security context, not proof of identity

- Secrets are never committed to source control

- Security-sensitive configuration fails fast when missing

- Significant security actions are audited

- Security-sensitive data must be redacted from logs and telemetry

* * *

## Notes

Identity is responsible for:

```
Who is this actor?
Is the actor successfully authenticated?
Is this authentication/session still valid?
```

Identity is not responsible for:

```
What business operation is this actor authorized to perform?
```

That responsibility belongs to RBAC / Authorization.

The architectural boundary is:

```
Identity
    ↓
Authentication

RBAC
    ↓
Authorization
```

This separation should remain explicit as the modular monolith evolves.
