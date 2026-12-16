---
pageId: "62259204"
title: "3.6.1.4. User Password History"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-28T13:38:41.416Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/62259204/3.6.1.4.+User+Password+History"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.4. User Password History

|  |
| --- |

# Entity: `user_password_history`

notedd6d623d5dd5panel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** The `change_reason` CHECK also allows `INVITATION_RESTART`. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

# 1\. Entity Name

`user_password_history`

* * *

# 2\. Purpose

The `user_password_history` entity stores historical password hashes for a user.

Its purpose is to enforce password reuse restrictions without ever storing or recovering previous plaintext passwords.

The current password is stored in:

```
user_credentials.password_hash
```

Previous password hashes are stored in:

```
user_password_history
```

The platform can therefore enforce a policy such as:

```
New password must not match:
- Current password
- Previous password #1
- Previous password #2
- Previous password #3
```

The entity stores only password hashes and related security metadata.

It must never contain plaintext passwords.

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `password_history_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the historical password record |
| `user_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | No | — | User who previously owned this password |
| `password_hash` | `NVARCHAR` | 512 | No | No | — | No | No | — | Historical password hash using the approved password hashing format |
| `hash_algorithm` | `VARCHAR` | 30 | No | No | — | No | No | — | Algorithm/format used for this historical password hash |
| `credential_version` | `INT` | 4 bytes | No | No | — | No | No | — | Credential version associated with the password when it was current |
| `password_set_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when this password originally became the active password |
| `superseded_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when this password stopped being the current password |
| `change_reason` | `VARCHAR` | 30 | No | No | — | No | Yes | `NULL` | Reason the password was replaced. CHECK values: USER\_CHANGE, PASSWORD\_RESET, ADMIN\_SECURITY\_ACTION, CREDENTIAL\_MIGRATION and (Release 1) INVITATION\_RESTART. |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the history record was created |

* * *

# 4\. Example Records

> Real password hashes should never be copied into documentation, logs, tickets, or screenshots. Placeholder values are used below.

| password\_history\_id | user\_id | password\_hash | hash\_algorithm | credential\_version | password\_set\_at | superseded\_at | change\_reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `PH100...0001` | `U100...0001` | `<PASSWORD_HASH_V1>` | `ARGON2ID` | 1 | `2026-01-15 06:30:00.000` | `2026-03-10 08:22:15.320` | `USER_CHANGE` |
| `PH100...0002` | `U100...0001` | `<PASSWORD_HASH_V2>` | `ARGON2ID` | 2 | `2026-03-10 08:22:15.320` | `2026-06-18 11:42:50.410` | `PASSWORD_RESET` |
| `PH100...0003` | `U100...0001` | `<PASSWORD_HASH_V3>` | `ARGON2ID` | 3 | `2026-06-18 11:42:50.410` | `2026-09-07 14:30:00.000` | `USER_CHANGE` |
| `PH100...0004` | `U200...0001` | `<PASSWORD_HASH>` | `ARGON2ID` | 1 | `2026-07-01 09:15:00.000` | `2026-08-20 10:02:35.125` | `ADMIN_SECURITY_ACTION` |

* * *

# 5\. Relationship with `user_credentials`

The relationship is:

```
users
  │
  │ 1
  ▼
user_credentials
  │
  │ current password
  │
  └──────────────┐
                 │
                 ▼
       user_password_history
               0..N
```

`user_credentials` contains:

```
Current password hash
```

`user_password_history` contains:

```
Previous password hashes
```

There should only be one active password hash in `user_credentials`.

Historical hashes should not remain duplicated as active credential rows.

* * *

# 6\. Password Change Flow

Assume the user's current credential is:

```
credential_version = 4
password_hash = <CURRENT_HASH>
```

The user changes password.

The backend should perform:

```
Validate proposed password
        ↓
Check proposed password against:
- Current hash
- Last 3 history hashes
        ↓
No match
        ↓
Hash new password
        ↓
Insert current password into history
        ↓
Update user_credentials with new password
        ↓
credential_version = 5
```

The new history row receives:

```
credential_version = 4
```

because that was the version under which the historical password was current.

* * *

# 7\. Password History Validation

To enforce the "previous three passwords" rule:

```
Proposed Password
      ↓
Verify against current hash
      ↓
Verify against latest history record
      ↓
Verify against second latest history record
      ↓
Verify against third latest history record
```

Query conceptually:

```sql
SELECT TOP (3)
    password_hash,
    hash_algorithm
FROM user_password_history
WHERE user_id = @UserId
ORDER BY superseded_at DESC;
```

Then application code performs password verification against each hash.

Do not compare hashes directly.

* * *

# 8\. Why Hashes Cannot Be Compared Directly

Suppose the same plaintext password is hashed twice:

```
Hunter@9345
```

Hash operation #1 uses:

```
Salt A
```

Hash operation #2 uses:

```
Salt B
```

The resulting hashes will be different.

Therefore this is incorrect:

```
newHash == oldHash
```

Instead:

```
verify(
  proposedPlaintextPassword,
  storedHistoricalHash
)
```

must be used.

* * *

# 9\. Password Reuse Example

Assume:

```
Current Password:
BankSecure@2026

History #1:
Hunter@9345

History #2:
Director@8812

History #3:
Finance@7721
```

The user proposes:

```
Hunter@9345
```

The application performs:

```
verify("Hunter@9345", current_hash)
→ false

verify("Hunter@9345", history_1)
→ true
```

The password change is rejected immediately.

Example user-facing message:

```
Your new password cannot match any of your previous 3 passwords.
```

* * *

# 10\. Password History Retention

Our current business policy requires checking:

```
Previous 3 passwords
```

We will be storing 10 historical records, while only validating the configured last `N`.

Why?

Because security policy may later change from:

```
Previous 3
```

to:

```
Previous 5
```

or:

```
Previous 10
```

Historical hashes are relatively small, so the storage cost is minimal.

Retention should ultimately follow security and privacy policy.

* * *

# 11\. Recommended Configuration

The number of previous passwords to validate should be configurable.

Example:

```
PASSWORD_HISTORY_CHECK_COUNT = 3
```

Do not scatter:

```
3
```

throughout application code.

All password creation/change/reset flows should use the same centralized password policy.

* * *

# 12\. Change Reason Values

Recommended initial values:

```
USER_CHANGE
PASSWORD_RESET
ADMIN_SECURITY_ACTION
CREDENTIAL_MIGRATION
```

### `USER_CHANGE`

Authenticated user voluntarily changed their password through user profile.

### `PASSWORD_RESET`

Password was changed through the forgot password flow.

### `ADMIN_SECURITY_ACTION`

Password was replaced as part of a controlled administrative/security process.

### `CREDENTIAL_MIGRATION`

Password credential was migrated/rehashed as part of a platform security or algorithm migration where historical recording is appropriate.

These values should remain technical constants in code rather than separate metadata entities unless business configuration is later required.

* * *

# 13\. Transaction Requirement

Password history and the current credential must be updated atomically.

Incorrect scenario:

```
History inserted successfully
        ↓
Current credential update fails
```

or:

```
Current credential updated
        ↓
History insert fails
```

Both create inconsistent security state.

The password-change transaction should therefore cover at minimum:

```
BEGIN TRANSACTION

1. Read/lock current credential

2. Validate password reuse

3. Generate new password hash

4. Insert current hash into user_password_history

5. Update user_credentials

6. Increment credential_version

COMMIT
```

On failure:

```
ROLLBACK
```

* * *

# 14\. Concurrency Considerations

Two password-change requests for the same user must not execute independently against the same credential version.

Example risk:

```
Request A reads credential version 4

Request B reads credential version 4

Request A succeeds → version 5

Request B also attempts update based on version 4
```

Request B must fail with a concurrency conflict rather than overwrite the credential state.

Use:

```
row_version
```

or equivalent transactional/concurrency control on `user_credentials`.

* * *

# 15\. Hash Algorithm Evolution

Historical password hashes may have been created using different approved algorithm versions or parameters.

Example:

```
History #1 → ARGON2ID policy V1

History #2 → ARGON2ID policy V1

History #3 → ARGON2ID policy V2

Current   → ARGON2ID policy V3
```

Password reuse validation must therefore verify each historical hash using the format/parameters encoded in that hash.

Do not assume all historical hashes use identical parameters.

* * *

# 16\. Why `hash_algorithm` Is Stored

Although modern encoded password hashes often identify their algorithm internally, storing:

```
hash_algorithm
```

separately can provide operational clarity and facilitate:

```
Security reporting

Migration analysis

Credential inventory

Legacy-hash identification
```

The actual stored hash remains authoritative for verification.

* * *

# 17\. Recommended Constraints

Credential version must be positive:

```
CHECK (credential_version >= 1)
```

Where meaningful:

```
CHECK (
  password_set_at IS NULL
  OR superseded_at >= password_set_at
)
```

The database should not attempt to enforce the "last three passwords" rule itself.

That validation belongs in the authentication/security service because it requires password-hash verification.

* * *

# 18\. Recommended Indexes

The primary query pattern is:

```
Get most recent password history for one user
```

Recommended index:

```
CREATE INDEX IX_user_password_history_user_superseded
ON user_password_history(
    user_id,
    superseded_at DESC
);
```

If credential version is frequently used:

```
CREATE UNIQUE INDEX UX_user_password_history_user_version
ON user_password_history(
    user_id,
    credential_version
);
```

This assumes one historical record per credential version.

Final indexes should be validated against production query patterns.

* * *

# 19\. Audit Requirements

Password-history operations are security-sensitive, but the actual hashes must never be copied to the audit database.

Recommended audit events:

```
PASSWORD_HISTORY_CREATED

PASSWORD_REUSE_CHECK_PASSED

PASSWORD_REUSE_CHECK_FAILED

PASSWORD_CHANGED

PASSWORD_REUSE_REJECTED
```

Audit context may include:

```
user_id

credential_version

password_history_check_count

session_id

device_id

IP address

correlation_id

result
```

Never include:

```
Plaintext password

Current password hash

Historical password hash

Salt

Pepper
```

* * *

# 20\. Security Classification

| Property | Classification |
| --- | --- |
| `password_history_id` | Internal / Security |
| `user_id` | Internal |
| `password_hash` | **Restricted / Credential Secret** |
| `hash_algorithm` | Internal / Security |
| `credential_version` | Confidential / Security |
| `password_set_at` | Confidential / Security |
| `superseded_at` | Confidential / Security |
| `change_reason` | Confidential / Security |
| `created_at` | Internal / Audit |

This table should have highly restricted database access.

* * *

# 21\. Developer Guidelines

### 21.1 Never store plaintext passwords

Historical passwords must only exist as approved password hashes.

Never store:

```
old_password
previous_password
encrypted_password
password_plaintext
```

* * *

### 21.2 Never expose history hashes

Historical hashes must never appear in:

```
API responses

DTOs

Frontend screens

Admin APIs

Logs

Telemetry

Audit events
```

* * *

### 21.3 Do not use direct hash equality

Never do:

```
newHash == historicalHash
```

because every password hash should use an independent salt.

Use the approved password verification function.

* * *

### 21.4 Check the current password too

If the policy says:

```
Cannot reuse previous 3 passwords
```

the current password should also be rejected.

The effective validation set is:

```
Current
+
Previous 3
```

Otherwise a user could "change" their password to the exact same current password.

* * *

### 21.5 Centralize password-history validation

Do not implement history checks separately inside:

```
Change Password

Reset Password

Activation

Admin credential reset
```

Create one centralized password policy/security service.

* * *

### 21.6 Query only the history required for validation

If policy checks the last three passwords:

```
SELECT TOP 3
```

rather than retrieving the entire history unnecessarily during every password change.

Full history can remain stored for security-policy evolution.

* * *

### 21.7 Never physically modify old history records

Historical password rows should normally be immutable.

Avoid:

```sql
UPDATE user_password_history
SET password_hash = ...
```

Historical credential records represent past security state.

* * *

### 21.8 Avoid physical deletion during normal operation

Do not routinely delete older password hashes merely because only three are currently checked.

Retention should follow an explicit security/data-retention policy.

* * *

### 21.9 Use UTC timestamps

All timestamps must use UTC.

Prefer:

```
SYSUTCDATETIME()
```

for database-generated timestamps.

* * *

### 21.10 Password history is not an audit trail

This entity exists for:

```
Credential security
Password-reuse prevention
```

It does not replace:

```
audit_events
```

Audit answers:

```
Who changed the password?
When?
From which device/location?
Was it successful?
```

Password history answers:

```
Which previous hashes must be checked
to prevent password reuse?
```

* * *

### 21.11 Never perform fuzzy historical password comparisons

Do not try to determine whether:

```
Hunter@9345
Hunter@9346
```

are "similar" using historical hashes.

Historical passwords cannot and should not be recovered.

Password similarity/strength checks can only operate on the newly submitted password and known current contextual information.

* * *

### 21.12 Restrict database permissions

Only authentication/security components that require password-history validation should have permission to read this table.

General:

```
User Management

Reporting

Dashboard

Administration UI
```

should not have direct access to credential hashes.

* * *

# 22\. Entity Relationships

```
users
                         │
                         │ 1
                         ▼
                  user_credentials
                         │
                         │ current
                         │ password
                         │
                         ▼
              user_password_history
                       0..N
```

Conceptually:

```
Current Credential
        │
        │ Password changed
        ▼
Previous Current Hash
        │
        ▼
Password History
```

* * *

# 23\. Entity Summary

```
Entity:
user_password_history

Purpose:
Store previous password hashes for password-reuse prevention.

Primary Key:
password_history_id

User:
user_id

Stores Current Password:
No

Stores Historical Password Hash:
Yes

Stores Plaintext Password:
Never

Stores Salt Separately:
Normally No

Password History Validation:
Application/security service

Current Policy:
Check previous 3 passwords

Recommended Storage:
Retain 10 previous passwords

Mutable:
Normally No

Transactional With:
user_credentials

Audit Required:
Yes

Audit Store:
Cosmos DB
```

The core design principle is:

> **Password history exists only to safely verify whether a proposed new password has been used before. Historical passwords must remain one-way, restricted, immutable security records and must never become recoverable credentials.**

# Release 1 amendment: INVITATION\_RESTART —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. Not built.

```sql
-- migration <timestamp>_r1_user_lifecycle (append-only)
ALTER TABLE dbo.user_password_history DROP CONSTRAINT CK_user_password_history_change_reason;
ALTER TABLE dbo.user_password_history ADD CONSTRAINT CK_user_password_history_change_reason
  CHECK (change_reason IS NULL OR change_reason IN
    ('USER_CHANGE','PASSWORD_RESET','ADMIN_SECURITY_ACTION','CREDENTIAL_MIGRATION','INVITATION_RESTART'));
```

- A credential retired by Account Lifecycle (3.5.1.I3) keeps its hash and every history row.

- When Reset Password (3.5.1.10) replaces a retired credential, the retired hash is archived with `PASSWORD_RESET`; when Accept Invitation (3.5.1.13) replaces it after an invitation restart, it is archived with `INVITATION_RESTART`.

- The retired hash is still the current hash for the reuse check, so the old password is refused as reused.
