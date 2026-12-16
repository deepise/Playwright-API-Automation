---
pageId: "61931521"
title: "3.6.1. Identity & Authentication"
spaceKey: "MIDAS"
version: 22
lastModified: "2026-10-17T18:17:26.033Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/61931521/3.6.1.+Identity+Authentication"
parentId: "4816905"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1. Identity & Authentication

|  |
| --- |

## 1\. Purpose

This page is the central index for all database entities owned by the **Identity module**.

The Identity module is responsible for establishing and maintaining the authenticated identity of a platform user.

It answers questions such as:

```text
Who is the user?

Has the user been invited and activated?

Does the user have valid credentials?

Has MFA been successfully completed?

Which device is being used?

Does the user have a valid authenticated session?

Can the session obtain a new access token?

Has the user successfully or unsuccessfully attempted authentication?

Is a password-reset request valid?
```

The Identity module owns authentication and identity-security state.

It does **not** determine what business operations an authenticated user is allowed to perform.

That responsibility belongs to the Authorization module.

This page should remain a lightweight navigation and overview page.

Detailed schema design belongs on the individual entity pages.

* * *

## 2\. Identity Entity Index

| # | Entity Name | Data Store | Purpose | Status | Documentation |
| --- | --- | --- | --- | --- | --- |
| 1 | `users` | SQL | Stores the core user identity, profile and account lifecycle information | ✅ Documented | Users [[3.6.1.1. Users]] |
| 2 | `user_invitations` | SQL | Stores secure invite-only onboarding invitations and their lifecycle | ✅ Documented | User Invitations [[3.6.1.2. User Invitations]] |
| 3 | `user_credentials` | SQL | Stores the user's current password credential and credential-security state | ✅ Documented | User Credentials [[3.6.1.3. User Credentials]] |
| 4 | `user_password_history` | SQL | Stores historical password hashes used to prevent password reuse | ✅ Documented | User Password History [[3.6.1.4. User Password History]] |
| 5 | `mfa_challenges` | SQL | Stores MFA challenges used for activation, login, password reset and sensitive operations | ✅ Documented | MFA Challenges [[3.6.1.5. MFA Challenges]] |
| 6 | `user_devices` | SQL | Stores browser/application installation identities associated with users | ✅ Documented | User Devices [[3.6.1.6. User Devices]] |
| 7 | `device_push_tokens` | SQL | Stores push-notification registrations associated with user devices | ✅ Documented | Device Push Tokens [[3.6.1.7. Device Push Tokens]] |
| 8 | `user_sessions` | SQL | Stores authenticated user sessions across devices | ✅ Documented | User Sessions [[3.6.1.8. User Sessions]] |
| 9 | `refresh_tokens` | SQL | Stores refresh-token verifiers and rotation/reuse lifecycle information | ✅ Documented | Refresh Tokens [[3.6.1.9. Refresh Tokens]] |
| 10 | `login_attempts` | SQL | Stores authentication attempts used for security controls, lockout and operational investigation | ✅ Documented | Login Attempts [[3.6.1.10. Login Attempts]] |
| 11 | `password_reset_requests` | SQL | Stores password-reset requests and secure reset-token lifecycle information | ✅ Documented | Password Reset Requests [[3.6.1.11. Password Reset Requests]] |
| 12 | `password_reset_attempts` | SQL | Records account-independent Forgot Password request admission and counting for IP and protected-identifier limits, before user lookup | ✅ Documented | Password Reset Attempts [[3.6.1.12. Password Reset Attempts]] |

Total Core Identity SQL Entities:

```
12
```

Identity security/audit events are published to the platform audit capability and stored separately in the audit data store.

`audit_events` is therefore **not** counted as an Identity-owned entity.

### 2A. Published Read Views

A published read view is a read-only SQL contract that Identity owns for named consumers. It is not a persisted entity and is not counted among the Identity SQL entities.

| # | View Name | Data Store | Purpose | Consumers | Status | Documentation |
| --- | --- | --- | --- | --- | --- | --- |
| V1 | `identity_user_account_eligibility` | SQL (view) | One row per user with account status and account eligibility (ACTIVE only) | Authorization: 3.5.2.13, 3.5.2.12 | Approved; implementation NOT STARTED | 3.6.1.13 User Account Eligibility (Published Read View) [[3.6.1.13. User Account Eligibility (Published Read View)]] |

Published read views are a recorded exception to the module-boundary rule (ADR-0006 addendum "Published read views", 2026-10-15): consumers read only the published columns and never Identity's tables or repositories.

* * *

## 3\. Identity Entity Relationships

The high-level Identity data model is:

```
users
 │
 ├── user_invitations
 │
 ├── user_credentials
 │      │
 │      └── user_password_history
 │
 ├── mfa_challenges
 │
 ├── user_devices
 │      │
 │      └── device_push_tokens
 │
 ├── user_sessions
 │      │
 │      └── refresh_tokens
 │
 ├── login_attempts
 │
 └── password_reset_requests
```

`password_reset_attempts` is intentionally not linked to `users` or `password_reset_requests`: it counts Forgot Password requests before any account lookup, so it carries no user reference (see 3.6.1.12).

Additional contextual relationships exist between several security entities.

For example:

```
user
 │
 ├── device
 │      │
 │      └── session
 │              │
 │              └── refresh token
 │
 └── MFA challenge
        │
        ├── device context
        └── session context
```

The detailed foreign-key relationships are documented on the individual entity pages.

* * *

## 4\. Responsibility of Each Entity

### `users`

Answers:

```
Who is the platform user?

What is the user's account lifecycle state?
```

Stores core identity and profile information such as:

```
Email

Name

Mobile Number

Account Status

Email Verification State

Activation State

MFA State

Last Login
```

Typical lifecycle:

```
INVITED
    ↓
REGISTERED
    ↓
ACTIVE
```

Additional lifecycle states may include:

```
INACTIVE
LOCKED
SUSPENDED
DEACTIVATED
```

The `users` entity does not store:

```
Roles

Permissions

Authorization scopes

Passwords

Refresh tokens

Session details
```

Roles, permissions and authorization scopes belong to the Authorization module.

* * *

### `user_invitations`

Answers:

```
Has this user been securely invited to activate an account?
```

Supports the invite-only onboarding model.

Typical lifecycle:

```
PENDING
    ↓
ACCEPTED
```

or:

```
PENDING
    ↓
EXPIRED / REVOKED / SUPERSEDED
```

The invitation contains a secure token verifier and invitation lifecycle information.

It does not permanently own:

```
Role assignments

Tenant authorization

Region authorization

Branch authorization
```

Those are handled independently by Authorization.

* * *

### `user_credentials`

Answers:

```
What is the user's current authentication credential state?
```

Stores information such as:

```
Current password hash

Password hashing algorithm

Password changed timestamp

Failed login count

Account lock state

Credential version

Must-change-password state
```

Passwords are never stored in plaintext or reversible form.

* * *

### `user_password_history`

Answers:

```
Has this password previously been used by the user?
```

Stores historical password hashes.

The current password policy requires the new password to differ from:

```
Current Password
+
Last 3 Previous Passwords
```

Historical password hashes are retained only for security-policy validation and associated auditability.

* * *

### `mfa_challenges`

Answers:

```
Is this MFA challenge valid and has it been successfully verified?
```

Initial MFA channel:

```
EMAIL
```

Current MFA purposes include:

```
ACTIVATION

LOGIN

PASSWORD_RESET

SENSITIVE_OPERATION
```

Current OTP behavior includes:

```
6-digit OTP

10-minute validity

30-second resend interval

Single use
```

OTP values are not stored in plaintext.

* * *

### `user_devices`

Answers:

```
Which client/browser installation is associated with this user?
```

A device represents a client installation identity rather than guaranteed physical hardware identity.

Examples:

```
Chrome browser installation

Edge browser installation

iOS application installation

Android application installation
```

The same physical machine may therefore appear as multiple device records.

The entity also maintains relevant device-security and last-known contextual information.

* * *

### `device_push_tokens`

Answers:

```
Where can a push notification for this device be delivered?
```

Push registrations are maintained independently from device identity because push tokens have their own lifecycle.

Initial provider:

```
FCM
```

Push-token values are security-sensitive and should not be stored or logged unnecessarily in plaintext.

* * *

### `user_sessions`

Answers:

```
Does this user currently have a valid authenticated session?
```

Supports:

```
Multiple simultaneous devices

Independent session lifecycle

Logout

Administrative/security revocation

Idle timeout

Absolute timeout
```

A session represents authentication state.

It does not contain authoritative:

```
Roles

Permissions

Authorization scopes
```

Authorization changes therefore do not normally require Identity sessions to be recreated.

* * *

### `refresh_tokens`

Answers:

```
May this authenticated session obtain another access token?
```

Refresh tokens are associated with:

```
User Session
```

rather than with roles or permissions.

The entity supports:

```
Secure token verification

Token lifecycle

Rotation

Revocation

Expiry

Reuse detection
```

A refresh token does not itself authorize access to business functionality.

* * *

### `login_attempts`

Answers:

```
What happened during this authentication attempt?
```

Supports security controls such as:

```
Failed-login tracking

Account lockout

Rate limiting

Authentication investigation

Security correlation
```

The entity can record contextual information including:

```
User where known

Hashed login identifier

Device

Session

MFA challenge

IP address

User agent

Location context

Result

Failure reason

Correlation ID
```

It should not expose the raw login identifier unnecessarily.

* * *

### `password_reset_requests`

Answers:

```
Is this password-reset request valid and may the user's password be reset?
```

Supports:

```
Forgot Password
    ↓
Secure Reset Request
    ↓
Token Validation
    ↓
New Password
    ↓
Password Reset Completion
```

Reset tokens are never stored in plaintext.

Successful password reset should trigger the appropriate session/token security actions according to Identity policy.

* * *

### password\_reset\_attempts

Answers:

```
Has this IP address or protected identifier exceeded the Forgot Password request limits?
```

Records account-independent Forgot Password request admission and counting for IP and protected-identifier limits, before user lookup. Known, unknown and ineligible accounts are counted the same way.

It is operational abuse-control state, not a reset credential or an immutable Audit trail. It stores no user ID, email, reset token or password. The identifier is held only as an HMAC.

## 5\. Identity Lifecycle

The primary onboarding lifecycle is:

```
User Invited
    ↓
users.status = INVITED
    ↓
Invitation Email Sent
    ↓
Activation Link Opened
    ↓
Password Established
    ↓
user_invitations = ACCEPTED
    ↓
users.status = REGISTERED
    ↓
Activation MFA Challenge
    ↓
OTP Verified
    ↓
users.status = ACTIVE
```

The `REGISTERED` state is important.

It represents:

```
Password established
+
Activation MFA not yet completed
```

If the user closes the browser after establishing a password but before completing MFA, reopening the activation flow should resume activation MFA rather than asking the user to establish another password.

* * *

## 6\. Authentication Flow

A typical login flow is:

```
Login Identifier + Password
        ↓
Resolve User
        ↓
Validate Account State
        ↓
Validate Credential
        ↓
Evaluate Login Security Controls
        ↓
Create / Resolve Device Context
        ↓
Create MFA Challenge
        ↓
Verify MFA
        ↓
Create Authenticated Session
        ↓
Issue Access Token
        ↓
Issue Refresh Token
        ↓
AuthenticatedPrincipal
```

Authentication is not complete merely because the password is correct.

Where MFA is required:

```
Valid Password
    ≠
Authenticated Session
```

MFA must complete successfully before the authenticated session/token state is established.

* * *

## 7\. Password Security Model

Password handling follows:

```
Password
    ↓
Password Policy Validation
    ↓
Password History Validation
    ↓
Secure Password Hashing
    ↓
user_credentials
```

When the password changes:

```
Previous Credential Hash
        ↓
user_password_history

New Credential Hash
        ↓
user_credentials
```

The platform should never store:

```
Plaintext Password

Reversible Password

Password in Logs

Password in Audit Events
```

Password changes should be transactional.

* * *

## 8\. MFA Security Model

MFA challenges are temporary, single-purpose security artifacts.

Conceptually:

```
Generate OTP
    ↓
Store Secure OTP Verifier
    ↓
Deliver OTP
    ↓
User Submits OTP
    ↓
Verify
    ↓
Mark Challenge VERIFIED
```

Challenges may instead transition to:

```
EXPIRED

FAILED

INVALIDATED

SUPERSEDED
```

The OTP itself should never be persisted or logged in plaintext.

* * *

## 9\. Device and Session Model

The platform supports multiple simultaneous devices.

Example:

```
User U100
 │
 ├── Chrome / Laptop
 │      └── Session A
 │
 ├── Edge / Laptop
 │      └── Session B
 │
 └── Mobile Application
        └── Session C
```

Device and session are separate concepts:

```
Device
    → client installation identity

Session
    → authenticated login context
```

Revoking a device may revoke its associated active sessions and token families.

Logging out of one session does not necessarily remove the underlying device record.

* * *

## 10\. Access Token and Refresh Token Model

The Identity module issues authentication tokens based on authenticated session state.

Recommended access-token authentication claims include:

```
sub
sid
jti
iat
exp
iss
aud
```

Dynamic roles and permissions should not be treated as authoritative long-lived access-token state.

Conceptually:

```
Access Token
    ↓
Authentication Context

Authorization Module
    ↓
Current Roles + Permissions + Scopes
```

This allows Authorization changes to take effect without waiting for the user's Identity session or refresh token to expire.

* * *

## 11\. Password Reset Model

Forgot-password requests should not reveal whether an account exists.

Externally:

```
Known User
    → Generic Response

Unknown User
    → Same Generic Response
```

Internally, eligible reset requests use:

```
High-entropy reset token
    ↓
Secure token verifier
    ↓
Expiry
    ↓
Single-use lifecycle
```

A successful reset should apply configured security actions such as revoking existing authenticated sessions/token families where required.

Password reset should not automatically create an authenticated session.

* * *

## 12\. Security Context

Identity security decisions may use contextual information including:

```
User

Device

Session

IP Address

User Agent

Location Context

Correlation ID

Authentication Method
```

Contextual signals do not themselves establish identity.

For example:

```
Recognized Device
    ≠
Authenticated User
```

and:

```
Known Location
    ≠
Authentication Proof
```

These signals may contribute to security policy and audit investigation.

* * *

## 13\. Audit Integration

Identity publishes security-relevant events to the platform audit capability.

Examples include:

```
IDENTITY.LOGIN_SUCCEEDED

IDENTITY.LOGIN_FAILED

IDENTITY.LOGOUT

IDENTITY.MFA_VERIFIED

IDENTITY.MFA_FAILED

IDENTITY.PASSWORD_CHANGED

IDENTITY.PASSWORD_RESET

IDENTITY.INVITATION_SENT

IDENTITY.INVITATION_ACCEPTED

IDENTITY.SESSION_REVOKED

IDENTITY.DEVICE_REVOKED
```

Long-term immutable/compliance audit history belongs to the platform audit store rather than the Identity operational SQL tables.

Identity audit events should never contain:

```
Plaintext Password

Password Hash

OTP

OTP Verifier

Raw Refresh Token

Refresh Token Verifier

Raw Invitation Token

Raw Password Reset Token
```

* * *

## 14\. Identity and Authorization Boundary

Identity answers:

```
WHO are you?
```

Authorization answers:

```
WHAT may you do?

WHERE may you do it?
```

The boundary is:

```
Identity
    ↓
AuthenticatedPrincipal
    ↓
Authorization
```

The authenticated principal may contain authentication/context information such as:

```
userId

sessionId

deviceId

authenticationMethod

credentialVersion

activeTenantId

activeRegionId

activeBranchId
```

where applicable.

It should not become the authoritative store for:

```
Roles

Permissions

Authorization assignments
```

Those remain owned by Authorization.

* * *

## 15\. Identity and Authorization Integration

Identity may need Authorization during operations that contain an authorization decision.

For example:

```
Invite User
```

requires more than creating an Identity invitation.

Conceptually:

```
InvitationService
        ↓
AuthorizationPort
        ↓
Check USER.INVITE
        ↓
Validate requested role assignment
        ↓
Validate requested scope
        ↓
ALLOW / DENY
```

Identity should communicate with Authorization through an explicit application-level contract.

Identity should not directly query or manipulate Authorization repositories or tables.

In the other direction, Authorization reads Identity data through Identity's application ports. The one exception is the published read view `identity_user_account_eligibility` (3.6.1.13), which Authorization may reference in its own SQL. Only the published columns may be read; Identity's tables and repositories never are.

* * *

## 16\. Data Ownership

Identity owns:

```
users

user_invitations

user_credentials

user_password_history

mfa_challenges

user_devices

device_push_tokens

user_sessions

refresh_tokens

login_attempts

password_reset_requests

password_reset_attempts
```

Identity does not own:

```
roles

permissions

role_permissions

user_role_assignments

user_role_assignment_scopes

role_assignment_rules

tenant business data

audit-event persistence
```

This boundary should remain explicit as the modular monolith evolves.

Identity also owns the published read view `identity_user_account_eligibility` (3.6.1.13). It is a read contract, not an entity.

* * *

## 17\. Security Classification

Identity contains highly security-sensitive operational information.

Special protection is required for:

```
Password hashes

OTP verifiers

Invitation-token verifiers

Password-reset-token verifiers

Refresh-token verifiers

Push-token encrypted values

Login identifiers

IP addresses

Device information

Location context
```

Security-sensitive values should:

```
Be encrypted or securely hashed/HMACed where applicable

Never be unnecessarily logged

Never appear in API responses unless explicitly required

Be redacted from telemetry

Have controlled database access

Follow defined retention policies
```

* * *

## 18\. Identity Data Model Principles

The Identity data model should maintain the following principles:

```
Invite-only onboarding

No public signup

Secure credential storage

MFA before authenticated-session establishment

Multiple-device support

Independent device and session lifecycle

Refresh-token security and reuse detection

Password-history enforcement

Generic forgot-password responses

Explicit account lifecycle

Security-event traceability

No roles or permissions in Identity entities

No authorization decisions inferred from Identity profile data
```

* * *

## 19\. Identity Entity Summary

```
Identity
│
├── users
│
├── user_invitations
│
├── user_credentials
│
├── user_password_history
│
├── mfa_challenges
│
├── user_devices
│
├── device_push_tokens
│
├── user_sessions
│
├── refresh_tokens
│
├── login_attempts
│
├── password_reset_requests
│
└── password_reset_attempts
```

Total:

```
12 SQL Entities
```

Audit events are persisted separately by the platform audit capability.

* * *

## 20\. Documentation Status

| Entity | Status |
| --- | --- |
| `users` | ✅ Documented |
| `user_invitations` | ✅ Documented |
| `user_credentials` | ✅ Documented |
| `user_password_history` | ✅ Documented |
| `mfa_challenges` | ✅ Documented |
| `user_devices` | ✅ Documented |
| `device_push_tokens` | ✅ Documented |
| `user_sessions` | ✅ Documented |
| `refresh_tokens` | ✅ Documented |
| `login_attempts` | ✅ Documented |
| `password_reset_requests` | ✅ Documented |
| `password_reset_attempts` | ✅ Documented |

* * *

## 21\. Detailed Entity Page Standard

Each Identity entity should have its own detailed Confluence page covering:

```
1. Entity Name

2. Purpose

3. Table Definition

4. Example Records

5. Allowed Status / Type Values
   where applicable

6. Constraints

7. Recommended Indexes

8. Relationships

9. Audit Requirements

10. Security / Data Classification

11. Developer Guidelines

12. Entity Summary
```

Use the standard SQL property table:

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

* * *

## 22\. Final Principle

Identity should remain focused on:

```
User Identity
      +
Credential Security
      +
MFA
      +
Device Context
      +
Authenticated Sessions
      +
Authentication Tokens
      +
Authentication Security Controls
```

while Authorization remains responsible for:

```
Roles
      +
Permissions
      +
Role Assignments
      +
Scopes
      +
Access Decisions
```

The resulting boundary is:

```
Identity
    ↓
Who is authenticated?
    ↓
AuthenticatedPrincipal
    ↓
Authorization
    ↓
What may this user do and where?
```

This separation should remain intact as the platform grows and the modular monolith evolves toward independently deployable services.

## Current Identity model inventory and directory projection

The current child inventory is12 persisted entity tables (3.6.1.1–.12) plus two read-only published views: 3.6.1.13 User Account Eligibility [[3.6.1.13. User Account Eligibility (Published Read View)]] and 3.6.1.14 User Directory Projection [[3.6.1.14. User Directory Projection (Published Read View)]]. The new contact/lifecycle view is distinct from the security/assignment eligibility view. It introduces no writable shared user entity.
