---
pageId: "66256897"
title: "3.6.1.9. Refresh Tokens"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-16T02:13:28.268Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/66256897/3.6.1.9.+Refresh+Tokens"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.9. Refresh Tokens

|  |
| --- |

# Entity: `refresh_tokens`

## 1\. Entity Name

`refresh_tokens`

* * *

## 2\. Purpose

The `refresh_tokens` entity stores server-controlled refresh-token records used to obtain new short-lived access tokens without forcing the user to log in again for every access-token expiry.

As per our current requirement, users may remain logged in on multiple devices at the same time, and each device/session should have its own independent token lifecycle.

The relationship is:

```
User
  ↓
Device
  ↓
Session
  ↓
Refresh Token Family
```

This entity allows us to support:

```
Independent session renewal

Multi-device login

Refresh-token rotation

Token revocation

Logout from one device

Logout from all other devices

Password-change session revocation

Password-reset session revocation

Refresh-token reuse detection

Security investigation
```

The raw refresh token must never be stored in the database.

A refresh token proves only that an existing authenticated session is eligible for secure renewal.

It does **not** determine:

- Which roles the user currently has

- Which permissions the user currently has

- Which tenant, region, or branch scopes are currently authorized

- Whether the user may perform a particular business operation

Those decisions belong to the **Authorization module**.

Refresh tokens must therefore remain independent of dynamic Authorization state.

This makes the responsibility explicit:

```
Refresh Token
    → Can this authenticated session continue?

Authorization
    → What can this authenticated user do right now?
```

* * *

## 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `refresh_token_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the refresh-token record |
| `session_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_sessions.session_id` | No | No | — | Session to which the token belongs |
| `token_family_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | — | No | No | — | Identifier grouping all rotated tokens belonging to the same logical refresh-token family |
| `token_hash` | `VARBINARY` | 32 or 64 bytes | No | No | — | Yes | No | — | Cryptographic hash/verifier of the raw refresh token |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `ACTIVE` | Current token lifecycle state |
| `issued_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the token was issued |
| `expires_at` | `DATETIME2(3)` | — | No | No | — | No | No | — | UTC timestamp after which the token cannot be used |
| `used_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the token was successfully used for rotation |
| `revoked_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the token was explicitly revoked |
| `revoke_reason` | `VARCHAR` | 50 | No | No | — | No | Yes | `NULL` | Normalized reason for token revocation |
| `replaced_by_token_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `refresh_tokens.refresh_token_id` | No | Yes | `NULL` | Next token created when this token was rotated |
| `previous_token_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `refresh_tokens.refresh_token_id` | No | Yes | `NULL` | Previous token in the rotation chain |
| `reuse_detected_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when reuse of this already-consumed token was detected |
| `issued_ip_address` | `VARCHAR` | 45 | No | No | — | No | Yes | `NULL` | Server-observed IP when token was issued |
| `last_used_ip_address` | `VARCHAR` | 45 | No | No | — | No | Yes | `NULL` | Server-observed IP from the latest token use |
| `correlation_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | — | No | Yes | `NULL` | Correlates token lifecycle with authentication/audit activity |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when row was created |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when row was last updated |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency control |

* * *

## 4\. Example Records

> Real refresh tokens and token hashes must never be copied into documentation, logs, screenshots, or tickets.

| refresh\_token\_id | session\_id | token\_family\_id | token\_hash | status | issued\_at | expires\_at | used\_at | replaced\_by\_token\_id | reuse\_detected\_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `RT100...0001` | `S100...0001` | `FAM100...0001` | `<TOKEN_HASH_A>` | `USED` | `2026-09-09 06:00:00.000` | `2026-10-09 06:00:00.000` | `2026-09-09 06:15:00.000` | `RT100...0002` | NULL |
| `RT100...0002` | `S100...0001` | `FAM100...0001` | `<TOKEN_HASH_B>` | `ACTIVE` | `2026-09-09 06:15:00.000` | `2026-10-09 06:15:00.000` | NULL | NULL | NULL |
| `RT200...0001` | `S200...0002` | `FAM200...0001` | `<TOKEN_HASH_C>` | `REVOKED` | `2026-09-08 10:00:00.000` | `2026-10-08 10:00:00.000` | NULL | NULL | NULL |
| `RT300...0001` | `S300...0003` | `FAM300...0001` | `<TOKEN_HASH_D>` | `REUSED` | `2026-09-07 09:00:00.000` | `2026-10-07 09:00:00.000` | `2026-09-07 09:20:00.000` | `RT300...0002` | `2026-09-07 09:45:12.120` |

* * *

## 5\. Recommended Status Values

```
ACTIVE
USED
REVOKED
EXPIRED
REUSED
```

### `ACTIVE`

Token is currently eligible to be used.

### `USED`

Token was successfully consumed and rotated into a new token.

A used token must never be accepted again.

### `REVOKED`

Token was explicitly invalidated before normal expiry.

### `EXPIRED`

Token lifetime has elapsed.

### `REUSED`

An already-consumed token was presented again.

This is a serious security signal and may indicate token theft or replay.

* * *

## 6\. Why We Use Refresh-Token Rotation

We should not issue one long-lived refresh token and keep accepting it repeatedly.

Instead:

```
Token A
  ↓ used
Token A → USED
  ↓
Token B issued
  ↓ used
Token B → USED
  ↓
Token C issued
```

Only the newest token should remain active.

This is called:

```
Refresh-token rotation
```

It substantially improves security because a stolen older token can be detected when reused.

* * *

## 7\. Token Family

All rotated tokens belonging to one session share:

```
token_family_id
```

Example:

```
Session S1

Family F1
 ├── Token A → USED
 ├── Token B → USED
 └── Token C → ACTIVE
```

The family allows us to invalidate the entire chain if compromise is suspected.

* * *

## 8\. Token Reuse Detection

Suppose:

```
Token A
```

was already used and rotated to:

```
Token B
```

Later Token A appears again.

That means:

```
Token A was copied or replayed
```

because legitimate client code should already have replaced it with Token B.

Recommended flow:

```
Old Token A presented again
      ↓
Detect status = USED
      ↓
Mark reuse_detected_at
      ↓
Mark token/family as compromised
      ↓
Revoke all ACTIVE tokens in family
      ↓
Revoke associated session
      ↓
Require full login + MFA
      ↓
Create security audit event
```

For our banking platform, this is a particularly valuable control.

* * *

## 9\. Raw Token Storage

The raw refresh token must never be stored.

At issuance:

```
Generate cryptographically secure random token
      ↓
Send raw token to client
      ↓
Hash token
      ↓
Store only token_hash
```

At refresh:

```
Client sends raw refresh token
      ↓
Backend hashes received token
      ↓
Find matching token_hash
      ↓
Validate token state
```

* * *

## 10\. Hashing Strategy

Unlike passwords, refresh tokens should be high-entropy random values.

Therefore a fast cryptographic hash such as:

```
SHA-256
```

is generally appropriate for token lookup because the raw token is already random and sufficiently unpredictable.

Conceptually:

```
Raw Refresh Token
      ↓
SHA-256
      ↓
token_hash
```

This differs from password hashing, where we intentionally use slow algorithms such as Argon2id.

* * *

## 11\. Token Issuance Flow

After successful password + MFA authentication:

```
Authentication complete
      ↓
Create user_session
      ↓
Generate refresh token
      ↓
Generate token_family_id
      ↓
Hash refresh token
      ↓
Store refresh_tokens row
      ↓
Return raw refresh token securely to client
```

The raw token should exist only:

```
In secure backend memory during issuance
+
At the client in approved secure storage
```

* * *

## 12\. Refresh Flow

When the access token expires, or is close to expiry, and the refresh token is still valid:

```
Client sends refresh request
      ↓
Browser/client provides current refresh token
      ↓
Backend hashes refresh token
      ↓
Find refresh_tokens row
      ↓
Validate token status = ACTIVE
      ↓
Validate token has not expired
      ↓
Validate associated session = ACTIVE
      ↓
Validate session expiry
      ↓
Validate user/device/credential security state
      ↓
Rotate refresh token atomically
      ↓
Old refresh token → USED
      ↓
New refresh token → ACTIVE
      ↓
Create new access token from current
authenticated Identity/session context
      ↓
Return new access token
      ↓
Return/store new refresh token using
the approved secure client transport
```

The old refresh token becomes unusable immediately.

Refresh processing must not copy stale roles, permissions, or authorization scopes from the previous access token into the new token.

Dynamic Authorization state belongs to the Authorization module and must be resolved according to the current Authorization architecture.

If the refresh token itself has expired or is invalid/revoked, token renewal must fail and the user must complete full authentication again.

```
ACCESS TOKEN
------------
Short lived
8 hours
Held by application memory
Sent in Authorization header

REFRESH TOKEN
-------------
Longer lived
7 days
Single use / rotating
Secure HttpOnly cookie
Not accessible to JavaScript
Server-side hash stored in DB
```

* * *

## 13\. Session Validation

A valid refresh token alone is not sufficient.

Before rotating a refresh token, the backend should validate:

```text
user_sessions.status = ACTIVE

Session not past idle / absolute expiry

Device still permits authentication

User status still permits access

Credential/session security policy still valid
```

These checks determine whether the **authenticated session** may continue.

Authorization changes such as:

```
Role added
Role removed
Permission granted
Permission revoked
Scope changed
```

do not normally make the refresh token itself invalid.

For example:

```
User remains authenticated
        ↓
Super Admin removes USER.DELETE
        ↓
Session may remain ACTIVE
Refresh token may remain valid
        ↓
Authorization immediately stops granting USER.DELETE
```

Therefore:

```
Authentication/session continuity
        ≠
Authorization entitlement
```

If an Authorization change represents a security event that requires full reauthentication, the Authorization/security workflow may explicitly request session revocation through Identity.

* * *

## 14\. Password Change Integration

As per our current requirement, after a password change the user may choose:

```
Log out from other devices
```

If selected:

```
Current session
  → keep active

All other sessions
  → REVOKED

All refresh-token families belonging to those sessions
  → REVOKED
```

We should not revoke only the session row and leave active refresh tokens behind.

* * *

## 15\. Password Reset Integration

A password reset is generally higher-risk.

Our recommended baseline is:

```
Password reset completed
      ↓
credential_version incremented
      ↓
Revoke all existing sessions
      ↓
Revoke all refresh-token families
      ↓
Require new login + MFA
```

This should be governed by the platform security policy.

* * *

## 16\. Normal Logout

Normal logout should revoke the refresh-token family associated with the current session.

```
Logout requested
      ↓
Session → LOGGED_OUT
      ↓
All ACTIVE tokens in session family → REVOKED
```

No further token refresh should be possible.

* * *

## 17\. Logout Other Device

If a user selects:

```
Log out iPad
```

we should:

```
Resolve target session
      ↓
Verify ownership
      ↓
Session → REVOKED
      ↓
Refresh-token family → REVOKED
```

The user does not need to revoke the entire account.

* * *

## 18\. Device Revocation

When:

```
user_devices.status = REVOKED
```

we should revoke:

```
All active sessions on device
+
All refresh-token families belonging to those sessions
```

* * *

## 19\. Access Token Relationship

Access tokens remain short-lived and normally are not stored.

The relationship is:

```text
Valid Refresh Token
        ↓
Valid Authenticated Session
        ↓
Issue New Access Token
```

The access token should primarily carry authenticated Identity/session context.

Recommended conceptual claims include:

```
sub = user_id
sid = session_id
iat = issued_at
exp = expiry
jti = token identifier
iss = issuer
aud = audience
```

The access token should **not be treated as the authoritative source of dynamic Authorization state**.

Avoid making the JWT the sole source of:

```
roles
permissions
tenant permissions
region permissions
branch permissions
```

because these values may change while the authenticated session remains active.

A user may also have:

```
Multiple role assignments
+
Multiple authorization scopes
```

which makes a single static role/tenant claim insufficient for our Authorization design.

The responsibility boundary is:

```
Access Token
      ↓
Establish authenticated principal/session

Authorization Module
      ↓
Resolve current roles
permissions
scopes
policies
```

Where an active organizational context is included in the token, it should be treated as contextual input only and must still be validated by Authorization.

* * *

## 20\. Client Storage

Refresh tokens are highly sensitive.

For browser applications, our preferred architecture should avoid exposing long-lived refresh tokens to ordinary JavaScript storage such as:

```
localStorage
sessionStorage
```

where possible.

A secure architecture may use:

```
Secure
HttpOnly
SameSite
cookie
```

for browser refresh-token transport, depending on our frontend/API deployment model and CSRF strategy.

For native applications, use OS-provided secure storage such as:

```
iOS Keychain
Android Keystore / secure storage
```

The exact client token-storage standard should be separately documented.

* * *

## 21\. Why We Do Not Store Token Plaintext Even If SQL Is Encrypted

Database encryption at rest is still important, but it does not replace token hashing.

If an attacker gains logical database access and retrieves:

```
token_hash
```

they cannot directly use it as the actual bearer token.

If we stored the raw refresh token, database compromise could immediately become session compromise.

* * *

## 22\. Expiry Policy

Refresh-token lifetime should be centrally configurable.

Example configuration:

```
REFRESH_TOKEN_LIFETIME
```

The exact duration should be approved through our security standard.

We should avoid hard-coding:

```
7 days
```

or any other fixed period throughout application code.

* * *

## 23\. Sliding vs Absolute Session Lifetime

Refreshing a token does not mean the user session can live forever.

Our session model already includes:

```
absolute_expires_at
```

Therefore:

```
Refresh token may rotate
      ↓
But session cannot exceed
absolute_expires_at
```

This gives us:

```
Short-lived access tokens
+
Rotating refresh tokens
+
Hard maximum session lifetime
```

* * *

## 24\. Rotation Concurrency

Refresh rotation must be concurrency-safe.

Consider two requests using Token A at almost the same time:

```
Request 1
    Token A

Request 2
    Token A
```

Only one should successfully consume Token A.

The other must be treated according to our concurrency/reuse policy.

We should use transactional/atomic database logic so Token A cannot be successfully rotated twice.

* * *

## 25\. Rotation Transaction

Conceptually:

```
BEGIN TRANSACTION

1. Find token by hash
2. Lock token row
3. Confirm status = ACTIVE
4. Confirm token not expired
5. Confirm session active
6. Generate Token B
7. Mark Token A = USED
8. Set Token A.used_at
9. Insert Token B
10. Set Token A.replaced_by_token_id = Token B

COMMIT
```

If anything fails:

```
ROLLBACK
```

* * *

## 26\. Why `previous_token_id` and `replaced_by_token_id` Help

These fields allow us to reconstruct the rotation chain:

```
Token A
  ↓
Token B
  ↓
Token C
  ↓
Token D
```

Useful for:

```
Security investigation
Reuse detection
Operational troubleshooting
Audit correlation
```

* * *

## 27\. Revoke Reason Values

Recommended initial values:

```
USER_LOGOUT
USER_LOGOUT_OTHER_DEVICE
USER_LOGOUT_ALL_OTHER_DEVICES
USER_LOGOUT_ALL_SESSIONS
USER_LOGOUT_ALL_DEVICES      (historical — retained, never written)
PASSWORD_CHANGED
PASSWORD_RESET
DEVICE_REVOKED
ADMIN_REVOKED
SESSION_EXPIRED
SECURITY_POLICY
SUSPICIOUS_ACTIVITY
TOKEN_REUSE
ACCOUNT_SUSPENDED
ACCOUNT_DEACTIVATED
```

The authoritative vocabulary is IDENTITY\_REFRESH\_REVOKE\_REASON (3.3.2.1), enforced by CK\_refresh\_tokens\_revoke\_reason. TOKEN\_REUSE on this page corresponds to TOKEN\_REUSE\_DETECTED in the constant and CHECK.

These should normally be technical constants in code with appropriate DB constraints.

* * *

## 28\. Expired Token Handling

Security checks must always evaluate:

```
expires_at
```

even if the row still has:

```
status = ACTIVE
```

A background process may later normalize:

```
ACTIVE
```

to:

```
EXPIRED
```

for operational/reporting convenience.

But expiry enforcement must happen inline during token validation.

* * *

## 29\. Recommended Constraints

Expiry:

```
CHECK (expires_at > issued_at);
```

Used timestamp consistency:

```
CHECK (
    used_at IS NULL
    OR used_at >= issued_at
);
```

Revocation consistency:

```
CHECK (
    revoked_at IS NULL
    OR revoked_at >= issued_at
);
```

Reuse consistency:

```
CHECK (
    reuse_detected_at IS NULL
    OR reuse_detected_at >= issued_at
);
```

Unique token hash:

```
UNIQUE (token_hash)
```

* * *

## 30\. Recommended Indexes

Primary token lookup:

```
CREATE UNIQUE INDEX UX_refresh_tokens_token_hash
ON refresh_tokens(token_hash);
```

Session tokens:

```
CREATE INDEX IX_refresh_tokens_session_id
ON refresh_tokens(session_id);
```

Token family:

```
CREATE INDEX IX_refresh_tokens_family_id
ON refresh_tokens(token_family_id);
```

Active family tokens:

```
CREATE INDEX IX_refresh_tokens_family_status
ON refresh_tokens(
    token_family_id,
    status
);
```

Expiry processing:

```
CREATE INDEX IX_refresh_tokens_status_expires_at
ON refresh_tokens(
    status,
    expires_at
);
```

Replaced-token chain:

```
CREATE INDEX IX_refresh_tokens_replaced_by
ON refresh_tokens(replaced_by_token_id);
```

Final indexes should be validated against actual query patterns.

* * *

## 31\. Audit Requirements

Important token lifecycle events must be written to Cosmos DB.

Recommended events:

```
REFRESH_TOKEN_ISSUED

REFRESH_TOKEN_USED

REFRESH_TOKEN_ROTATED

REFRESH_TOKEN_REVOKED

REFRESH_TOKEN_EXPIRED

REFRESH_TOKEN_REUSE_DETECTED

TOKEN_FAMILY_REVOKED

SESSION_REVOKED_TOKEN_REUSE
```

Audit context may include:

```
refresh_token_id
token_family_id
session_id
user_id
device_id
IP address
timestamp
correlation_id
result
revoke reason
```

Never include:

```
Raw refresh token
token_hash
```

in the audit event.

* * *

## 32\. Security Classification

| Property | Classification |
| --- | --- |
| `refresh_token_id` | Restricted / Security Identifier |
| `session_id` | Restricted / Security Identifier |
| `token_family_id` | Restricted / Security |
| `token_hash` | **Restricted / Authentication Secret Verifier** |
| `status` | Confidential / Security |
| `issued_at` | Confidential / Security |
| `expires_at` | Confidential / Security |
| `used_at` | Confidential / Security |
| `revoked_at` | Confidential / Security |
| `revoke_reason` | Confidential / Security |
| `replaced_by_token_id` | Internal / Security |
| `previous_token_id` | Internal / Security |
| `reuse_detected_at` | Restricted / Security |
| `issued_ip_address` | PII / Confidential / Security |
| `last_used_ip_address` | PII / Confidential / Security |
| `correlation_id` | Internal / Observability |

This table should have tightly restricted database access.

* * *

## 33\. Developer Guidelines

### 33.1 Never store raw refresh tokens

Only the hash/verifier is stored in SQL.

* * *

### 33.2 Never log refresh tokens

Refresh tokens must be redacted from:

```
HTTP request logs

Application logs

Application Insights

Tracing

Exception telemetry

Audit events
```

Particular care is required if refresh tokens are transported via headers/cookies.

* * *

### 33.3 Never return stored token hashes through APIs

`token_hash` is backend-only security data.

* * *

### 33.4 Use a cryptographically secure random token

Do not generate tokens from:

```
user_id
session_id
timestamp
UUID alone
email
```

Use an approved CSPRNG with sufficient entropy.

* * *

### 33.5 Use token rotation

Each successful refresh must replace the token.

Do not repeatedly accept the same refresh token.

* * *

### 33.6 Used tokens are terminal

A token with:

```
status = USED
```

must never return to:

```
ACTIVE
```

* * *

### 33.7 Revoked tokens are terminal

A revoked token must never be reactivated.

A new login should create a new session/token family.

* * *

### 33.8 Reuse detection should revoke the family

When an already-used refresh token is presented again, our default security posture should be:

```
Assume possible compromise
```

and revoke the relevant token family/session.

* * *

### 33.9 Validate session state on refresh

Do not validate only:

```
token_hash
```

Also check:

```
Session status
Session expiry
Device state
User state
Credential/session policy
```

* * *

### 33.10 Refresh rotation must be atomic

Two parallel refresh requests must not both successfully consume the same token.

* * *

### 33.11 Use server-observed IP

Do not trust client-submitted IP addresses for `issued_ip_address` or `last_used_ip_address`.

* * *

### 33.12 Do not use refresh tokens as access tokens

Refresh tokens should only be accepted at the dedicated token-refresh endpoint.

They should never authorize normal business APIs directly.

* * *

### 33.13 Keep access tokens short-lived

Refresh-token design is strongest when access tokens have a relatively short lifetime.

* * *

### 33.14 Do not physically delete normal token history

Use lifecycle states:

```
USED
REVOKED
EXPIRED
REUSED
```

Historical token records are useful for security investigations.

Retention should follow approved security/privacy policy.

* * *

### 33.15 Use UTC timestamps

All timestamps must be stored in UTC.

Use:

```
SYSUTCDATETIME()
```

where appropriate.

* * *

### 33.16 Never expose token-family information unnecessarily

The frontend typically does not need:

```
token_family_id
replaced_by_token_id
previous_token_id
```

These are internal security implementation details.

* * *

### 33.17 Treat cookie transport separately from token storage

If refresh tokens are carried using an HttpOnly cookie, we must also define:

```
Secure
HttpOnly
SameSite
CSRF protection
Domain
Path
Cookie lifetime
```

in our web security standard.

The database design does not replace those controls.

* * *

### 33.18 Do not store Authorization state in refresh tokens

Do not add fields such as:

```text
role_id
roles
permissions
tenant_permissions
authorization_scope
authorization_version
```

to `refresh_tokens`.

Refresh tokens represent continuation of an authenticated session, not authorization entitlements.

* * *

### 33.19 Do not reuse stale Authorization claims during token refresh

When issuing a new access token, do not simply copy dynamic authorization claims from the expired/previous access token.

For example, avoid:

```
Old Access Token
    roles = [...]
    permissions = [...]
        ↓
Refresh
        ↓
Blindly copy same roles/permissions
```

because Authorization may have changed since the previous token was issued.

Identity should issue the new token from current authenticated session state, while Authorization remains authoritative for current effective permissions and scopes.

* * *

### 33.20 Authorization changes do not normally revoke refresh tokens

Changes such as:

```
Role assigned
Role removed
Permission granted
Permission revoked
Scope changed
```

should normally be handled through Authorization state/cache invalidation.

They should not automatically cause:

```
refresh_tokens.status = REVOKED
```

unless the change is accompanied by a security policy requiring reauthentication.

* * *

### 33.21 Refresh tokens must never authorize business APIs directly

A refresh token proves eligibility for session renewal only.

It must never be used as evidence that the user has:

```
TENANT.CREATE
USER.INVITE
USER.DELETE
REPORT.READ
```

or any other business permission.

All business authorization decisions must go through the Authorization module.

* * *

## 34\. Entity Relationships

```
users
                         │
                         ▼
                   user_devices
                         │
                         ▼
                   user_sessions
                         │
                         │ 1
                         ▼
                   refresh_tokens
                       0..N
```

Token chain:

```
Session S1
    │
    └── Family F1
          │
          ├── Token A → USED
          │
          ├── Token B → USED
          │
          └── Token C → ACTIVE
```

Audit:

```
refresh_tokens
      │
      └────────────→ audit_events
```

Authorization integration is runtime-based rather than a direct database relationship:

```text
Identity Module

refresh_tokens
      ↓
user_sessions
      ↓
AuthenticatedPrincipal
      │
      ▼

Authorization Module

user_role_assignments
      ↓
roles
      ↓
permissions
      ↓
scope / policy evaluation
```

`refresh_tokens` does not reference Authorization entities directly.

Its responsibility ends at determining whether an authenticated session may be securely renewed.

* * *

## 35\. Rotation Example

```
Session:
S100

Token Family:
F100

Token A
-------------------------
status       USED
issued       09:00
used         09:15
replaced by  Token B

Token B
-------------------------
status       USED
issued       09:15
used         09:30
replaced by  Token C

Token C
-------------------------
status       ACTIVE
issued       09:30
expires      ...

Attacker later submits Token A
            ↓
Token A already USED
            ↓
REUSE DETECTED
            ↓
Family F100 revoked
            ↓
Session S100 revoked
            ↓
User must authenticate again
```

* * *

## 36\. Entity Summary

```
Entity:
refresh_tokens

Purpose:
Securely maintain rotating refresh tokens for authenticated sessions.

Primary Key:
refresh_token_id

Session:
session_id

Token Family:
token_family_id

Raw Refresh Token Stored:
Never

Token Hash Stored:
Yes

Multiple Tokens per Session:
Yes, historically through rotation

One Active Token per Family:
Recommended Yes

Rotation Supported:
Yes

Reuse Detection:
Yes

Family Revocation:
Yes

Independent Device Revocation:
Yes

Password Change Integration:
Yes

Password Reset Integration:
Yes

Stores Access Tokens:
No

Stores Roles:
No

Stores Permissions:
No

Stores Authorization Scope:
No

Authorization Changes Revoke Token:
Normally No

Authorization Owner:
Authorization module

Audit Required:
Yes

Audit Store:
Cosmos DB

Physical Delete:
Normally No
```

The core design principle is:

> `refresh_tokens` **provides server-controlled authentication-session continuity without storing reusable bearer secrets in SQL. It is independent of roles, permissions, and authorization scopes, which remain dynamically owned by the Authorization module.**
