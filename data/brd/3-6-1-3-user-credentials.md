---
pageId: "61964302"
title: "3.6.1.3. User Credentials"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-28T13:38:40.216Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/61964302/3.6.1.3.+User+Credentials"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.3. User Credentials

|  |
| --- |

# Entity: `user_credentials`

notea4606f531cd9panel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds `password_retired_at` (credential retirement on reactivation or invitation restart). See "Release 1 amendment: credential retirement" at the end of this page. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

# 1\. Entity Name

`user_credentials`

* * *

# 2\. Purpose

The `user_credentials` entity stores the current authentication credential and password-related security state for a platform user.

The `users` entity answers:

```
Who is the user?
```

The `user_credentials` entity answers:

```
How does the user prove their identity using a password?

When was the password last changed?

Must the password be changed?

How many consecutive authentication failures have occurred?

Is password authentication temporarily locked?

Which credential generation/version is currently valid?
```

The platform is invite-only, so a newly invited user initially has **no password**.

The normal onboarding sequence is:

```
User Invited
    ↓
users.status = INVITED
    ↓
No password exists yet
    ↓
User opens valid invitation
    ↓
User creates password
    ↓
Credential created
    ↓
users.status = REGISTERED
    ↓
MFA verification
    ↓
Account activated
```

The entity must never contain plaintext or reversibly encrypted passwords.

* * *

# 3\. Table Definition

| **Property Name** | **Datatype** | **Size** | **Primary Key** | **Auto Increment** | **Foreign Key** | **Unique** | **Nullable** | **Default Value** | **Description** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `credential_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the credential record |
| `user_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | Yes | No | — | User who owns the credential; unique enforces one current password credential record per user |
| `password_hash` | `NVARCHAR` | 512 | No | No | — | No | No | — | Current password hash, including encoded parameters where supported by the chosen password-hashing format |
| `hash_algorithm` | `VARCHAR` | 30 | No | No | — | No | No | — | Password hashing algorithm/format identifier, e.g. `ARGON2ID` or approved alternative |
| `password_changed_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the current password was established |
| password\_retired\_at | DATETIME2(3) | — | No | No | — | No | Yes | NULL | Release 1: UTC time the current password was retired by Account Lifecycle (3.5.1.I3 reactivate or restartInvitation). While set, the password is never accepted; it is cleared when Reset Password or Accept Invitation replaces the credential. |
| `must_change_password` | `BIT` | 1 | No | No | — | No | No | `0` | Indicates that the user must change their password before normal platform access |
| `failed_login_count` | `INT` | 4 bytes | No | No | — | No | No | `0` | Consecutive failed password authentication attempts relevant to account-level lockout |
| `last_failed_login_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp of the most recent failed password authentication attempt |
| `locked_until` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp until which password authentication is temporarily locked |
| `credential_version` | `INT` | 4 bytes | No | No | — | No | No | `1` | Monotonically increasing credential generation used to identify significant credential changes |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the credential record was created |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the credential record was last modified |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency token for security-sensitive credential updates |

* * *

# 4\. Example Records

> Password hashes below are intentionally represented as placeholders. Real credential hashes must never be copied into documentation, tickets, logs, or screenshots.

| **credential\_id** | **user\_id** | **password\_hash** | **hash\_algorithm** | **password\_changed\_at** | **must\_change\_password** | **failed\_login\_count** | **last\_failed\_login\_at** | **locked\_until** | **credential\_version** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `C100...0001` | `U100...0001` | `<PASSWORD_HASH>` | `ARGON2ID` | `2026-08-01 06:30:10.125` | 0 | 0 | NULL | NULL | 3 |
| `C100...0002` | `U200...0001` | `<PASSWORD_HASH>` | `ARGON2ID` | `2026-09-01 08:32:15.412` | 0 | 1 | `2026-09-07 10:12:44.102` | NULL | 1 |
| `C100...0003` | `U300...0001` | `<PASSWORD_HASH>` | `ARGON2ID` | `2026-08-20 05:45:22.010` | 0 | 5 | `2026-09-07 11:30:10.441` | `2026-09-07 12:00:10.441` | 2 |
| `C100...0004` | `U300...0002` | `<PASSWORD_HASH>` | `ARGON2ID` | `2026-09-05 09:10:03.320` | 1 | 0 | NULL | NULL | 4 |

* * *

# 5\. Relationship with `users`

The relationship is:

```
users
  │
  │ 1
  │
  │ 1
  ▼
user_credentials
```

A user can have:

```
0 credential records
```

during the initial invitation stage, and:

```
1 credential record
```

after creating a password.

The database should enforce:

```
UNIQUE (user_id)
```

This prevents accidentally creating multiple current password records for the same user.

Historical passwords belong in:

```
user_password_history
```

not additional `user_credentials` rows.

* * *

# 6\. Password Storage

Passwords must never be stored as:

```
Plaintext password

Encrypted password

Base64-encoded password

Reversibly encrypted password
```

Instead:

```
Password
    ↓
Approved password-hashing algorithm
    ↓
Password Hash
    ↓
user_credentials.password_hash
```

Password hashing must use a deliberately slow password-hashing/KDF mechanism approved by the platform's security standard.

The exact algorithm and parameters should be centrally defined and periodically reviewed rather than independently chosen by individual developers.

* * *

# 7\. Hash Algorithm and Parameters

For a modern deployment, an algorithm such as:

```
ARGON2ID
```

is a strong choice when compatible with the platform's security and regulatory requirements.

Where applicable regulatory/FIPS requirements dictate another approved implementation, the platform security standard may specify an alternative such as PBKDF2 with appropriately selected parameters.

Do not allow developers to choose algorithms per feature.

The effective hashing policy should centrally define:

```
Algorithm

Parameters / work factor

Salt requirements

Library/implementation

Rehash policy

Migration strategy
```

* * *

# 8\. Salt Handling

A unique random salt must be used for every password hash.

With modern password-hashing libraries, the encoded hash normally contains:

```
Algorithm identifier

Algorithm parameters

Salt

Derived password hash
```

Conceptually:

```
$algorithm$parameters$salt$hash
```

Therefore, a separate:

```
password_salt
```

column is generally unnecessary when the selected encoded hash format already contains the salt.

Developers must use the approved password-hashing library rather than manually implementing salt/hash construction.

* * *

# 9\. Password History

The current password lives in:

```
user_credentials.password_hash
```

Previous password hashes live in:

```
user_password_history
```

Current platform policy is:

> A new password must not be the same as any of the user's previous three passwords.

Validation should therefore conceptually perform:

```
Proposed New Password
       ↓
Verify against current password
       ↓
Verify against previous password #1
       ↓
Verify against previous password #2
       ↓
Verify against previous password #3
       ↓
Any Match?
   │        │
  Yes       No
   │        │
 Reject    Accept
```

Do not compare password hashes directly because modern password hashes use unique salts.

Instead, verify the proposed plaintext password against each stored historical hash using the approved password verification function.

* * *

# 10\. Password Change Flow

A normal password change should be performed as one controlled security operation.

```
User requests password change
        ↓
Authenticate / verify required security context
        ↓
Validate current password where applicable
        ↓
Validate new password policy
        ↓
Check current + previous 3 password hashes
        ↓
Reject if reused
        ↓
Hash new password
        ↓
Move current hash into password history
        ↓
Update current credential
        ↓
Increment credential_version
        ↓
Reset failed-login security state
        ↓
Offer / apply session revocation policy
        ↓
Create audit event
```

The credential update and password-history update should be transactional.

* * *

# 11\. `credential_version`

`credential_version` represents the current generation of the user's credential/security state.

Example:

```
Initial password
credential_version = 1

Password changed
credential_version = 2

Password reset
credential_version = 3
```

This gives the backend an additional security signal for session/token invalidation policies.

For example, a session may record the credential version under which it was authenticated.

```
Session created
credential_version = 2

        ↓

Password reset

        ↓

Current credential_version = 3
```

The platform can then determine that the old session was established using an older credential generation.

The exact relationship between credential version and automatic session revocation should be defined in the session/token security policy.

* * *

# 12\. Failed Login Counter

`failed_login_count` stores the **current consecutive account-level failure state**.

Example:

```
Failed login
    ↓
failed_login_count = 1

Failed login
    ↓
failed_login_count = 2

Failed login
    ↓
failed_login_count = 3
```

After a successful authentication according to the approved policy:

```
failed_login_count = 0
last_failed_login_at = NULL or retained according to policy
```

The complete historical record of login attempts belongs in:

```
login_attempts
```

and the compliance/security history belongs in:

```
audit_events
```

Therefore `failed_login_count` is operational state, not audit history.

* * *

# 13\. Account Lockout

Example configurable policy:

```
Maximum failed attempts
        ↓
Threshold reached
        ↓
Set locked_until
        ↓
Reject password authentication
        ↓
Lock period expires / authorized unlock occurs
```

Do not hard-code values such as:

```
5 attempts

30-minute lock
```

throughout application code.

They should come from centrally controlled security configuration.

`locked_until` represents a temporary authentication lock.

This is different from:

```
users.status = SUSPENDED
```

which represents an administrative lifecycle/security decision.

* * *

# 14\. Why Lock State Exists Here

There is an important distinction between:

```
users.status
```

and:

```
user_credentials.locked_until
```

For example:

```
users.status = ACTIVE

user_credentials.locked_until =
2026-09-07T12:00:00Z
```

means:

> The account remains active, but password authentication is temporarily locked because of a security control.

Whereas:

```
users.status = SUSPENDED
```

means:

> The user's platform account has been administratively suspended.

Keeping these concepts separate avoids overloading the user lifecycle status.

* * *

# 15\. `must_change_password`

`must_change_password` can be used for controlled scenarios where the platform requires a credential change before normal application access.

Examples may include:

```
Administrative security action

Credential compromise response

Security-policy migration

Legacy account migration
```

For your standard invitation flow, the user creates their own initial password, so:

```
must_change_password = 0
```

should normally be sufficient.

Do **not** create a temporary/default password merely to make `must_change_password` useful.

Your invitation design of:

```
No Password
    ↓
User Creates Password
```

is preferable.

* * *

# 16\. Password Reset

Forgot-password/reset-password is separate from a normal authenticated password change.

The reset request is managed through:

```
password_reset_requests
```

After the reset token and any required verification have been successfully validated:

```
New password
    ↓
Password policy validation
    ↓
Password history validation
    ↓
Current hash moved to history
    ↓
New hash stored
    ↓
password_changed_at updated
    ↓
credential_version incremented
    ↓
Reset security counters as appropriate
    ↓
Session revocation policy applied
    ↓
Audit event
```

The password reset token must never be stored in `user_credentials`.

* * *

# 17\. Recommended Constraints

One credential record per user:

```
CREATE UNIQUE INDEX UX_user_credentials_user_id
ON user_credentials(user_id);
```

Credential version should always be positive:

```
CHECK (credential_version >= 1)
```

Failed-login count should never be negative:

```
CHECK (failed_login_count >= 0)
```

Additional constraints should be introduced where they enforce genuine invariants without making security-policy evolution unnecessarily difficult.

* * *

# 18\. Recommended Indexes

The most important lookup is:

```
CREATE UNIQUE INDEX UX_user_credentials_user_id
ON user_credentials(user_id);
```

Authentication normally starts by resolving:

```
normalized_email
       ↓
users
       ↓
user_id
       ↓
user_credentials
```

Because `user_id` is unique in `user_credentials`, this lookup is efficient.

Avoid adding indexes to sensitive fields such as:

```
password_hash
```

unless there is a very specific justified requirement.

* * *

# 19\. Audit Requirements

Important credential events should be written to Cosmos DB.

Recommended events:

```
PASSWORD_CREATED

PASSWORD_CHANGE_REQUESTED

PASSWORD_CHANGED

PASSWORD_CHANGE_FAILED

PASSWORD_REUSE_REJECTED

PASSWORD_RESET_COMPLETED

CREDENTIAL_LOCKED

CREDENTIAL_UNLOCKED

CREDENTIAL_VERSION_CHANGED
```

Audit context may include:

```
user_id

session_id

device_id

IP address

location

timestamp

correlation_id

result

failure reason
```

Audit events must **never include**:

```
Plaintext password

Password hash

Historical password hash

Password reset token

OTP
```

Even hashes should not be copied into audit records.

* * *

# 20\. Security Classification

| **Property** | **Classification** |
| --- | --- |
| `credential_id` | Internal / Security |
| `user_id` | Internal |
| `password_hash` | **Restricted / Credential Secret** |
| `hash_algorithm` | Internal / Security |
| `password_changed_at` | Confidential / Security |
| `must_change_password` | Confidential / Security |
| `failed_login_count` | Confidential / Security |
| `last_failed_login_at` | Confidential / Security |
| `locked_until` | Confidential / Security |
| `credential_version` | Confidential / Security |
| `created_at` | Internal / Audit |
| `updated_at` | Internal / Audit |
| `row_version` | Internal |

Access to this table should be substantially more restricted than access to ordinary user-profile information.

* * *

# 21\. Developer Guidelines

### 21.1 Never retrieve password hashes unless authentication requires them

Avoid APIs or generic repositories that return:

```
users
+
user_credentials
```

by default.

Credential data should be accessed only by security/authentication code that needs it.

* * *

### 21.2 Never return `password_hash` through an API

The field must never appear in:

```
REST responses

GraphQL responses

DTOs returned to frontend

Admin screens

Debug endpoints
```

* * *

### 21.3 Never log passwords or password hashes

Do not log:

```
Password

Password hash

Password reset credential

Authentication request body containing password
```

This applies to:

```
Application logs

Pino logs

Application Insights

OpenTelemetry spans

Sentry

Debug logging

Audit events
```

Sensitive fields should be explicitly redacted by the logging framework.

* * *

### 21.4 Do not manually implement password hashing

Developers must use the platform-approved library and configuration.

Avoid custom implementations such as:

```
SHA256(password)

SHA512(password)

MD5(password)

encrypt(password)
```

General-purpose fast hashes are not password-hashing algorithms.

* * *

### 21.5 Do not compare hashes directly for password reuse

This is incorrect:

```
newHash === previousHash
```

because each password hash should use a unique salt.

Use:

```
verify(proposedPassword, storedHistoricalHash)
```

for each relevant historical password.

* * *

### 21.6 Never expose whether a password was close or similar

The requirement should be interpreted as:

```
New password must not be identical to
the current/previous three passwords.
```

Do not attempt fuzzy "similar password" comparisons against historical passwords because the old plaintext passwords are intentionally unavailable.

If you want rules such as preventing trivial transformations, handle them through the **new-password policy**, not by attempting to recover historical passwords.

* * *

### 21.7 Password changes must use a database transaction

The following should not result in partial state:

```
Password history updated
but
Current credential not updated
```

or vice versa.

Treat the credential/history mutation as one transactional operation.

* * *

### 21.8 Authentication failures must be concurrency-safe

Two simultaneous failed requests must not overwrite each other's counter changes.

Avoid unsafe:

```
Read failed_login_count = 2

Application calculates 3

Write 3
```

from multiple concurrent requests.

Prefer atomic database updates or equivalent concurrency controls.

* * *

### 21.9 Rate limiting must not rely solely on `failed_login_count`

Account-level counters alone allow attackers to deliberately lock users out.

Authentication protection should combine appropriate signals such as:

```
Account

IP address

Device/session context

Request rate
```

The detailed attempts belong in `login_attempts`.

* * *

### 21.10 Successful password verification does not mean login is complete

Your platform requires MFA.

Therefore:

```
Password Valid
```

must not immediately mean:

```
Authenticated Session
```

The flow is:

```
Password verified
      ↓
MFA required
      ↓
OTP verified
      ↓
Authentication completed
      ↓
Session/token issuance
```

* * *

### 21.11 Password policy must be centrally controlled

Do not duplicate password rules across:

```
Invitation flow

Change password

Forgot password

Reset password

Admin security flows
```

All flows must call the same password-policy service.

* * *

### 21.12 Frontend validation is convenience only

The frontend may show password requirements interactively.

However:

```
Frontend validation
        ≠
Security enforcement
```

The backend must independently validate every password policy.

* * *

### 21.13 Password hashes must support algorithm evolution

The platform should be capable of moving from:

```
Hash Policy Version A
       ↓
Hash Policy Version B
```

without forcing all users to reset their passwords simultaneously.

A common approach is:

```
User logs in
      ↓
Existing hash verifies successfully
      ↓
Backend detects outdated hash parameters
      ↓
Password is rehashed using current policy
      ↓
Credential updated
```

This is often called **rehashing on successful authentication**.

* * *

### 21.14 Never expose lockout details unnecessarily

Authentication responses should not reveal information useful for account enumeration or attack optimization.

Detailed lockout/security reasons belong in internal security handling and audit records.

* * *

### 21.15 Use UTC timestamps

All credential timestamps must be stored in UTC.

Use:

```
SYSUTCDATETIME()
```

where database-generated timestamps are appropriate.

* * *

### 21.16 Restrict direct database access

`user_credentials` should be considered one of the platform's highest-sensitivity SQL entities.

Access should follow least privilege.

Ordinary application components that only need:

```
User name

Email

Status
```

should have no reason to access password hashes.

* * *

# 22\. Entity Relationships

```
users
                       │
                       │ 1
                       │
                       ▼
               user_credentials
                       │
                       │ 1
                       │
                       ▼
            user_password_history
                    0..N
```

Related security entities:

```
user_credentials
       │
       ├──────── authentication ────────→ login_attempts
       │
       ├──────── password reset ────────→ password_reset_requests
       │
       └──────── successful auth ───────→ mfa_challenges
```

The detailed authentication sequence remains:

```
users
  ↓
user_credentials
  ↓
mfa_challenges
  ↓
user_sessions
  ↓
refresh_tokens
```

* * *

# 23\. Entity Summary

```
Entity:
user_credentials

Purpose:
Maintain the user's current password credential and
password-authentication security state.

Primary Key:
credential_id

User:
user_id

Relationship with User:
One-to-One after password creation

Plaintext Password Stored:
Never

Reversible Password Stored:
Never

Current Password Hash:
Yes

Previous Password Hashes:
No — user_password_history

MFA Information:
No — mfa_challenges

Password Reset Token:
No — password_reset_requests

Refresh Token:
No — refresh_tokens

Failed Login Operational State:
Yes

Temporary Credential Lock:
Yes

Credential Version:
Yes

Audit Required:
Yes

Audit Store:
Cosmos DB
```

The core design principle is:

> `user_credentials` **contains only the current password credential and the minimum operational security state required to protect it. Historical passwords, MFA challenges, reset tokens, sessions, and audit history remain separate entities.**

# Release 1 amendment: credential retirement —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. Not built.

- **Column.** ADD `password_retired_at DATETIME2(3) NULL`, in the single append-only migration `<timestamp>_r1_user_lifecycle`.

- **On retirement** (3.5.1.I3 `reactivate` or `restartInvitation`): `password_retired_at` is set and `credential_version` is incremented. The hash, algorithm, `password_changed_at` and every `user_password_history` row are kept.

- **Signing in with a retired password** returns the generic invalid-credentials response (`401/1001`), identical to any wrong password. The existing `failed_login_count`, `locked_until` and login rate limits apply unchanged. There is no bypass, no distinct error and no timing or message difference; the audit records an ordinary failed login.

- **A lockout does not block recovery.** Reset Password clears `locked_until` on completion; Forgot password stays available to an `ACTIVE` account.

- **Reuse check unchanged.** The retired hash is still the current hash for the history check, so the old password is refused as reused.

- **Replacement.** Reset Password (3.5.1.10) and Accept Invitation (3.5.1.13) replace a retired credential by compare-and-set; the retired hash is archived in `user_password_history` with `change_reason` `PASSWORD_RESET` or `INVITATION_RESTART`, and `password_retired_at` is cleared.
