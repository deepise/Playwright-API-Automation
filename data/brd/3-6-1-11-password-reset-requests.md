---
pageId: "67469313"
title: "3.6.1.11. Password Reset Requests"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-28T13:38:42.795Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/67469313/3.6.1.11.+Password+Reset+Requests"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.11. Password Reset Requests

|  |
| --- |

# Entity: `password_reset_requests`

noteba232d9a46eepanel\_c1

**Release 1 amendment, PO-approved** 2026-10-28

**Release 1 amendment, PO-approved** 2026-10-28 **(docs/decisions/2026-10-28-r1-user-management.md).** Adds `purpose` (`FORGOT_PASSWORD`, `ACCOUNT_REACTIVATION`). Requests are no longer created only by Forgot Password: Reactivate User issues an `ACCOUNT_REACTIVATION` request. See "Release 1 amendment: request purpose" at the end of this page. Implementation status: see [3.5.0 API Implementation Status Index](/wiki/spaces/IB/pages/113344599/3.5.0.+API+Implementation+Status+Index); not built.

# 1\. Entity Name

`password_reset_requests`

* * *

# 2\. Purpose

The `password_reset_requests` entity stores the lifecycle of a password-reset request initiated through the **Forgot Password** flow.

As per our current design, users cannot sign up directly. However, an existing activated user may forget their password and initiate account recovery.

The entity allows us to manage:

```
Password-reset request creation

Secure reset-token verification

Token expiry

Single-use enforcement

Multiple reset requests

Request supersession

Attempt limits

Password reset completion

Security revocation

Audit correlation
```

A password-reset request is a **security transaction**, not a password record.

It must never contain:

```
Current password

New password

Plaintext reset token

Password hash
```

Password storage continues to belong to:

```
user_credentials
+
user_password_history
```

* * *

# 3\. High-Level Password Reset Flow

Our recommended flow is:

```
User selects "Forgot Password"
        ↓
Provides registered email address
        ↓
Backend resolves eligible user
        ↓
Create password_reset_requests
        ↓
Generate cryptographically secure reset token
        ↓
Store only token hash
        ↓
Send reset link by email
        ↓
User opens reset link
        ↓
Backend validates reset request/token
        ↓
User enters new password
        ↓
Validate password policy
        ↓
Check current + previous 3 passwords
        ↓
Update user_credentials
        ↓
Insert old password into user_password_history
        ↓
Mark reset request COMPLETED
        ↓
Increment credential_version
        ↓
Revoke existing sessions / refresh tokens
        ↓
Require normal login + MFA
```

* * *

# 4\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `password_reset_request_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the password-reset request |
| `user_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | No | — | User for whom password reset was requested |
| purpose | VARCHAR | 30 | No | No | — | No | No | 'FORGOT\_PASSWORD' | Release 1: why the request exists. CHECK (FORGOT\_PASSWORD, ACCOUNT\_REACTIVATION). ACCOUNT\_REACTIVATION requests are issued by 3.5.1.I3 reactivate with expiry IDENTITY\_REACTIVATION\_PASSWORD\_LINK\_TTL\_HOURS (default 24, 1–72), stored per request. |
| `token_hash` | `VARBINARY` | 32 bytes | No | No | — | Yes | No | — | SHA-256 or approved cryptographic hash of the high-entropy reset token |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `PENDING` | Current lifecycle status of the reset request |
| `requested_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when reset was requested |
| `expires_at` | `DATETIME2(3)` | — | No | No | — | No | No | — | UTC timestamp after which the reset token becomes invalid |
| `verified_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when token ownership was successfully verified, if verification is a separate step |
| `completed_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the password was successfully changed |
| `invalidated_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when request was explicitly invalidated |
| `superseded_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when replaced by a newer reset request |
| `attempt_count` | `SMALLINT` | 2 bytes | No | No | — | No | No | `0` | Number of failed validation/completion attempts associated with the request |
| `max_attempts` | `SMALLINT` | 2 bytes | No | No | — | No | No | — | Maximum allowed failed attempts for this request |
| `requested_ip_address` | `VARCHAR` | 45 | No | No | — | No | Yes | `NULL` | Server-observed IP address from which the reset was requested |
| `requested_device_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_devices.device_id` | No | Yes | `NULL` | Recognized device that initiated the request, where available |
| `completed_ip_address` | `VARCHAR` | 45 | No | No | — | No | Yes | `NULL` | Server-observed IP address from which reset was completed |
| `completed_device_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_devices.device_id` | No | Yes | `NULL` | Recognized device from which reset was completed, where available |
| `correlation_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | — | No | Yes | `NULL` | Correlation identifier linking the reset workflow with audit/telemetry |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when row was created |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when row was last updated |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency control |

* * *

# 5\. Example Records

> Reset tokens and their real hashes must never be copied into documentation, logs, screenshots, support tickets, or audit records.

| password\_reset\_request\_id | user\_id | token\_hash | status | requested\_at | expires\_at | attempt\_count | completed\_at | requested\_ip\_address |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PR100...0001` | `U100...0001` | `<TOKEN_HASH>` | `COMPLETED` | `2026-09-09 08:00:00.000` | `2026-09-09 08:15:00.000` | 0 | `2026-09-09 08:06:22.115` | `203.0.113.15` |
| `PR100...0002` | `U200...0001` | `<TOKEN_HASH>` | `PENDING` | `2026-09-10 04:30:00.000` | `2026-09-10 04:45:00.000` | 0 | NULL | `198.51.100.42` |
| `PR100...0003` | `U300...0001` | `<TOKEN_HASH>` | `EXPIRED` | `2026-09-08 07:00:00.000` | `2026-09-08 07:15:00.000` | 0 | NULL | `192.0.2.25` |
| `PR100...0004` | `U400...0001` | `<TOKEN_HASH>` | `SUPERSEDED` | `2026-09-09 10:00:00.000` | `2026-09-09 10:15:00.000` | 0 | NULL | `203.0.113.81` |
| `PR100...0005` | `U500...0001` | `<TOKEN_HASH>` | `FAILED` | `2026-09-09 12:00:00.000` | `2026-09-09 12:15:00.000` | 5 | NULL | `198.51.100.73` |

* * *

# 6\. Recommended Status Values

```
PENDING
VERIFIED
COMPLETED
EXPIRED
INVALIDATED
SUPERSEDED
FAILED
```

### `PENDING`

The reset request has been created and remains eligible for verification.

### `VERIFIED`

The reset token has been successfully verified, if our implementation separates token verification from password submission.

### `COMPLETED`

The password has successfully been changed.

This is a terminal state.

### `EXPIRED`

The request exceeded `expires_at`.

### `INVALIDATED`

The request was explicitly invalidated because of a security or account event.

### `SUPERSEDED`

A newer reset request replaced this request.

### `FAILED`

Maximum permitted attempts were exceeded.

* * *

# 7\. Password Reset Token

When a reset request is created, the backend generates a cryptographically secure, high-entropy random token.

Conceptually:

```
Random Reset Token

Example conceptual value:
r7Q...<high-entropy random value>...kP9
        ↓
SHA-256
        ↓
token_hash
        ↓
SQL
```

The raw token is used to construct the reset link:

```
https://<platform>/reset-password?token=<RAW_TOKEN>
```

The database stores only:

```
token_hash
```

not the raw token.

* * *

# 8\. Why SHA-256 Is Appropriate Here

This differs from password hashing.

Passwords are human-created and therefore require deliberately expensive algorithms such as:

```
Argon2id
```

A reset token should instead be generated using a cryptographically secure random generator with sufficient entropy.

Therefore:

```
High-entropy random reset token
        ↓
SHA-256
        ↓
Database verifier
```

is appropriate.

The token must contain enough entropy that offline guessing is computationally infeasible.

* * *

# 9\. Forgot Password Request Flow

User enters:

```
sales.head@brownbox.com
```

Backend:

```
Receive forgot-password request
        ↓
Normalize email
        ↓
Resolve eligible user
        ↓
Apply rate limits
        ↓
Invalidate/supersede previous active reset request
        ↓
Generate random reset token
        ↓
Hash token
        ↓
Create password_reset_requests
        ↓
Send reset email
        ↓
Write audit event
```

* * *

# 10\. Account Enumeration Protection

This is particularly important.

Suppose an attacker submits:

```
existing.user@bank.com
```

and receives:

```
Password reset email sent.
```

but submits:

```
does.not.exist@bank.com
```

and receives:

```
User does not exist.
```

The platform has now revealed which email addresses have accounts.

We should instead return a generic response such as:

```
If an eligible account exists for this email address,
password reset instructions will be sent.
```

The API should provide substantially equivalent observable behavior whether the account exists or not.

Internally, we can still audit suspicious requests.

* * *

# 11\. Reset Link Validation

When the user opens the reset link:

```
Raw token
    ↓
Backend hashes token
    ↓
Lookup token_hash
    ↓
Request found?
    ↓
status eligible?
    ↓
Current time < expires_at?
    ↓
attempt_count < max_attempts?
    ↓
User still eligible?
    ↓
Continue
```

The raw token should not become a general authentication credential.

It authorizes only the specific password-reset operation.

* * *

# 12\. Reset Token Expiry

The lifetime should be centrally configurable.

Example:

```
PASSWORD_RESET_TOKEN_LIFETIME_MINUTES
```

For illustration:

```
requested_at:
10:00

configured lifetime:
15 minutes

expires_at:
10:15
```

At:

```
10:15 or later
```

the reset request must not be accepted.

The exact lifetime should be approved through our security policy rather than scattered as hard-coded values.

* * *

# 13\. Multiple Password Reset Requests

Suppose:

```
10:00 → Reset Request A
10:03 → Reset Request B
```

We should normally make:

```
Request A → SUPERSEDED
Request B → PENDING
```

Only the latest valid reset request should normally remain usable.

This prevents multiple password-reset links from remaining valid simultaneously.

* * *

# 14\. Why `SUPERSEDED` Is Useful

Consider:

```
Email 1:
Reset Link A

Email 2:
Reset Link B
```

Without supersession, both could potentially reset the account.

Our preferred behavior is:

```
Link A → no longer valid

Link B → current valid reset link
```

This produces a simpler and safer security model.

* * *

# 15\. Password Submission

After the reset token is accepted, the user submits:

```
New Password
Confirm Password
```

The backend should perform:

```
Validate reset authorization
        ↓
Validate password policy
        ↓
Check against current password
        ↓
Check against previous 3 passwords
        ↓
Generate new Argon2id hash
        ↓
Move current hash to user_password_history
        ↓
Update user_credentials
        ↓
Increment credential_version
        ↓
Mark reset request COMPLETED
```

The password itself must never be stored in `password_reset_requests`.

* * *

# 16\. Password History Integration

As per our current requirement:

```
New password cannot match:
Current password
+
Previous 3 passwords
```

The same rule should apply to:

```
Change Password
```

and:

```
Forgot Password → Reset Password
```

A password reset must **not** bypass password-history policy.

* * *

# 17\. Password Reset Transaction

The security-state change should be atomic where the relational operations participate in the same transaction.

Conceptually:

```
BEGIN TRANSACTION

1. Lock/validate password-reset request

2. Confirm request still usable

3. Validate new password against history

4. Insert current password into user_password_history

5. Update user_credentials

6. Increment credential_version

7. Mark reset request COMPLETED

COMMIT
```

If any operation fails:

```
ROLLBACK
```

Session/token revocation should then be coordinated reliably as part of the security workflow.

* * *

# 18\. Existing Sessions After Password Reset

For our banking platform, it is recommended that a successful **Forgot Password / Reset Password** operation revoke **all existing authenticated sessions**.

Why?

A forgotten-password flow may indicate:

```
Lost credentials

Possible account compromise

User uncertainty about account security
```

Therefore:

```
Password Reset Completed
        ↓
credential_version incremented
        ↓
All existing sessions → REVOKED
        ↓
All refresh-token families → REVOKED
        ↓
User must log in again
        ↓
Password + MFA
```

This is intentionally stronger than our authenticated **Change Password** flow, where we may ask whether the user wants to log out other devices.

* * *

# 19\. Why We Should Not Automatically Log the User In

After successful password reset, we should preferably not do:

```
Password reset
      ↓
Automatically issue access token
      ↓
Automatically issue refresh token
```

Instead:

```
Password reset successful
      ↓
Return to Login
      ↓
Enter email + new password
      ↓
MFA
      ↓
New session
      ↓
Access + Refresh token issued
```

For our banking platform, this gives us a clean authentication boundary after account recovery.

* * *

# 20\. Attempt Limits

We should configure:

```
PASSWORD_RESET_MAX_ATTEMPTS
```

rather than allow unlimited failed reset attempts.

Example:

```
Attempt 1 → failed
Attempt 2 → failed
Attempt 3 → failed
Attempt 4 → failed
Attempt 5 → failed
        ↓
status = FAILED
```

The exact threshold should be centrally configurable.

* * *

# 21\. Rate Limiting

Attempt limits on a single request are not enough.

The Forgot Password endpoint should also be rate-limited using appropriate dimensions such as:

```
Account/email
IP address
Device
Time window
```

This helps protect against:

```
Email flooding

Account enumeration

Automated abuse

Reset-link spam

Denial-of-service against users
```

Rate-limit responses should not reveal whether an account exists unnecessarily.

* * *

# 22\. `requested_device_id`

The user may request password recovery from a recognized device.

If available:

```
requested_device_id
```

provides useful security context.

However, Forgot Password may happen from:

```
New browser
Cleared browser
Incognito browser
New machine
```

Therefore it must remain nullable.

A password reset must not require an existing recognized device.

* * *

# 23\. Requested vs Completed Device

The request may begin on one device and finish on another.

Example:

```
Reset requested:
Office Desktop

Email opened:
iPad

Password reset completed:
iPad
```

Therefore we separately maintain:

```
requested_device_id
completed_device_id
```

where available.

This provides better security investigation context.

* * *

# 24\. Requested vs Completed IP

Likewise:

```
requested_ip_address
```

and:

```
completed_ip_address
```

may legitimately differ.

A difference should be available as a risk signal, not automatically interpreted as compromise.

* * *

# 25\. Optional MFA During Password Recovery

Our current MFA mechanism uses email OTP.

Since the reset link itself is also delivered through email, using another email OTP as an additional recovery factor does not necessarily provide a truly independent factor.

Therefore, we should distinguish:

```
MFA for normal login
```

from:

```
Account recovery assurance
```

If stronger recovery assurance becomes a requirement, we should consider an independent factor such as an authenticator, verified secondary channel, or controlled administrative recovery process rather than assuming two email-based checks equal two independent factors.

For our current baseline, we can keep the reset-link flow and require normal MFA again at the subsequent login.

* * *

# 26\. Reset Request Invalidation

Outstanding reset requests should be invalidated when relevant security state changes.

Examples include:

```
Password successfully changed

Password successfully reset

Account suspended

Account deactivated

Administrative security action
```

We should not leave old recovery links usable after the account's credential/security state has materially changed.

* * *

# 27\. Token Single-Use Requirement

Once:

```
status = COMPLETED
```

the same reset token must never work again.

Example:

```
Reset Link A
      ↓
Password successfully reset
      ↓
Request A = COMPLETED
      ↓
User clicks Link A again
      ↓
Rejected
```

`COMPLETED` is a terminal state.

* * *

# 28\. Concurrency Protection

Two requests using the same reset token must not both complete.

Example:

```
Request A
    └── Token X

Browser Request 1 ──┐
                    ├── simultaneous
Browser Request 2 ──┘
```

Only one password-reset operation may succeed.

The database transaction and `row_version`/locking strategy should prevent double consumption.

* * *

# 29\. Reset Token in URL

If the reset token is placed in a URL, it can potentially appear in:

```
Browser history

Proxy logs

Analytics

Referrer headers

Monitoring systems
```

We should therefore design the reset page carefully.

At minimum:

```
HTTPS only

No token logging

No analytics capture of full reset URL

Appropriate Referrer-Policy

Avoid third-party resources on sensitive recovery pages

Exchange/consume token promptly
```

A stronger implementation can exchange the URL token for a short-lived server-side recovery context and remove the secret from the browser URL before the user enters their new password.

* * *

# 30\. Recommended Constraints

Expiry:

```
CHECK (expires_at > requested_at);
```

Attempt count:

```
CHECK (attempt_count >= 0);
```

Maximum attempts:

```
CHECK (max_attempts > 0);
```

Completion:

```
CHECK (
    completed_at IS NULL
    OR completed_at >= requested_at
);
```

Invalidation:

```
CHECK (
    invalidated_at IS NULL
    OR invalidated_at >= requested_at
);
```

Token hash should be unique:

```
UNIQUE (token_hash);
```

* * *

# 31\. Recommended Indexes

Primary token lookup:

```
CREATE UNIQUE INDEX UX_password_reset_requests_token_hash
ON password_reset_requests(token_hash);
```

User reset history:

```
CREATE INDEX IX_password_reset_requests_user_requested
ON password_reset_requests(
    user_id,
    requested_at DESC
);
```

Active request lookup:

```
CREATE INDEX IX_password_reset_requests_user_status
ON password_reset_requests(
    user_id,
    status
);
```

Expiry processing:

```
CREATE INDEX IX_password_reset_requests_status_expires
ON password_reset_requests(
    status,
    expires_at
);
```

Correlation lookup:

```
CREATE INDEX IX_password_reset_requests_correlation
ON password_reset_requests(correlation_id);
```

Final indexes should be validated against our actual query patterns.

* * *

# 32\. Audit Requirements

Password recovery is a high-value security workflow and should be comprehensively audited in Cosmos DB.

Recommended events:

```
PASSWORD_RESET_REQUESTED

PASSWORD_RESET_EMAIL_DISPATCHED

PASSWORD_RESET_TOKEN_VALIDATED

PASSWORD_RESET_TOKEN_VALIDATION_FAILED

PASSWORD_RESET_REQUEST_SUPERSEDED

PASSWORD_RESET_REQUEST_EXPIRED

PASSWORD_RESET_MAX_ATTEMPTS_EXCEEDED

PASSWORD_RESET_COMPLETED

PASSWORD_RESET_REQUEST_INVALIDATED

SESSIONS_REVOKED_AFTER_PASSWORD_RESET
```

Audit context may include:

```
password_reset_request_id

user_id

requested_device_id

completed_device_id

requested IP

completed IP

location where available

timestamp

correlation_id

result

failure reason

credential version before/after
```

Never include:

```
Raw reset token

token_hash

Old password

New password

Password hash
```

* * *

# 33\. Security Classification

| Property | Classification |
| --- | --- |
| `password_reset_request_id` | Restricted / Security Identifier |
| `user_id` | Internal |
| `token_hash` | **Restricted / Authentication Secret Verifier** |
| `status` | Confidential / Security |
| `requested_at` | Confidential / Security |
| `expires_at` | Confidential / Security |
| `verified_at` | Confidential / Security |
| `completed_at` | Confidential / Security |
| `invalidated_at` | Confidential / Security |
| `superseded_at` | Confidential / Security |
| `attempt_count` | Confidential / Security |
| `max_attempts` | Internal / Security |
| `requested_ip_address` | PII / Confidential / Security |
| `requested_device_id` | Confidential / Security |
| `completed_ip_address` | PII / Confidential / Security |
| `completed_device_id` | Confidential / Security |
| `correlation_id` | Internal / Observability |

Database access to this table should be restricted to the Identity/security components that require it.

* * *

# 34\. Developer Guidelines

### 34.1 Never store plaintext reset tokens

Only:

```
token_hash
```

is persisted.

* * *

### 34.2 Never log reset tokens

This includes:

```
Request URLs

Query strings

Application logs

Application Insights

OpenTelemetry

Audit events

Exception messages
```

Sensitive endpoints should have explicit telemetry-redaction rules.

* * *

### 34.3 Never store passwords in this entity

Password processing belongs to:

```
user_credentials
+
user_password_history
```

* * *

### 34.4 Never reveal whether an email exists

Forgot Password responses should not expose account existence.

* * *

### 34.5 Use cryptographically secure random tokens

Do not construct reset tokens from:

```
user_id

email

timestamp

UUID alone

predictable sequence
```

Use an approved CSPRNG with sufficient entropy.

* * *

### 34.6 Reset tokens must be single-use

Once consumed, they must never become valid again.

* * *

### 34.7 Supersede older requests

When a new reset request is created, previous usable requests for the same user should normally become:

```
SUPERSEDED
```

* * *

### 34.8 Backend owns expiry validation

Frontend countdowns are UX only.

The backend must always evaluate:

```
expires_at
```

* * *

### 34.9 Apply password history policy

Forgot Password is not a bypass for:

```
Current password
+
Previous 3 passwords
```

* * *

### 34.10 Revoke sessions after recovery

Our recommended banking-security baseline is to revoke all existing sessions and refresh-token families after a successful Forgot Password reset.

* * *

### 34.11 Do not automatically authenticate after reset

Require normal login and MFA again.

* * *

### 34.12 Capture IP server-side

Do not trust client-submitted IP addresses.

* * *

### 34.13 Keep token verification transactional

A reset request must not be consumed successfully by two concurrent requests.

* * *

### 34.14 Use UTC timestamps

Use:

```
SYSUTCDATETIME()
```

where appropriate.

* * *

### 34.15 Do not physically delete normal request history

Prefer terminal lifecycle states:

```
COMPLETED
EXPIRED
INVALIDATED
SUPERSEDED
FAILED
```

Retention/purge should follow our approved security and privacy policy.

* * *

### 34.16 Do not include reset secrets in audit

The audit trail should reference:

```
password_reset_request_id
```

not the token or its hash.

* * *

### 34.17 Rate-limit both request and validation endpoints

We should protect:

```
Forgot Password

Validate Reset Token

Reset Password
```

against automated abuse.

* * *

### 34.18 Treat recovery as a high-risk operation

Password recovery can give an attacker control of an account.

It should receive stronger monitoring and audit treatment than ordinary profile operations.

* * *

# 35\. Entity Relationships

```
users
                           │
                           │ 1
                           ▼
               password_reset_requests
                         0..N
                           │
             ┌─────────────┴──────────────┐
             │                            │
             ▼                            ▼
      user_credentials          user_password_history
             │
             │ credential changes
             ▼
        user_sessions
             │
             ▼
       refresh_tokens
```

Device context:

```
user_devices
     │
     ├── requested_device_id
     │
     └── completed_device_id
```

Audit:

```
password_reset_requests
          │
          └──────────────→ audit_events
                              Cosmos DB
```

* * *

# 36\. End-to-End Example

```
User:
Bank Director

Current Credential Version:
4

Active Devices:
Office Laptop
iPad
Mobile

FORGOT PASSWORD
----------------------------

User enters registered email
        ↓
Reset Request PR100 created
        ↓
Random Token A generated
        ↓
Hash(Token A) stored in SQL
        ↓
Token A sent in reset email

RESET PASSWORD
----------------------------

User opens link
        ↓
Token A submitted
        ↓
Hash(Token A)
        ↓
Matches PR100
        ↓
Status = PENDING
        ↓
Not expired
        ↓
User enters new password
        ↓
Password policy validated
        ↓
Current + previous 3 checked
        ↓
Old current hash moved to history
        ↓
New password hash stored
        ↓
Credential Version:
4 → 5
        ↓
PR100 → COMPLETED
        ↓
All existing sessions revoked
        ↓
All refresh-token families revoked

NEXT LOGIN
----------------------------

User enters:
Email + New Password
        ↓
Password verified
        ↓
Email MFA OTP
        ↓
OTP verified
        ↓
New session created
        ↓
New Access Token
        ↓
New Refresh Token
```

* * *

# 37\. Entity Summary

```
Entity:
password_reset_requests

Purpose:
Securely manage Forgot Password / Reset Password transactions.

Primary Key:
password_reset_request_id

User:
user_id

Raw Reset Token Stored:
Never

Token Hash Stored:
Yes

Token Expiry:
Configurable

Single Use:
Yes

Attempt Limit:
Yes

Older Requests Superseded:
Recommended Yes

Password History Validation:
Yes

Credential Version Increment:
Yes

Existing Sessions Revoked After Reset:
Recommended Yes

Existing Refresh Tokens Revoked:
Recommended Yes

Automatic Login After Reset:
Recommended No

Normal Login + MFA Required Afterwards:
Yes

Device Context:
Supported

IP Context:
Supported

Audit Required:
Yes

Audit Store:
Cosmos DB

Physical Delete:
Normally No
```

The core design principle is:

> `password_reset_requests` **provides short-lived, single-use authorization to replace a forgotten credential. It must never become an alternative long-lived authentication mechanism, and successful account recovery should establish a clean security boundary by invalidating existing sessions and requiring fresh authentication.**

# Release 1 amendment: request purpose —

**Release 1 amendment, PO-approved 2026-10-28 (docs/decisions/2026-10-28-r1-user-management.md).** Implementation status: see 3.5.0 API Implementation Status Index. Not built.

```sql
-- migration <timestamp>_r1_user_lifecycle (append-only)
ALTER TABLE dbo.password_reset_requests ADD purpose VARCHAR(30) NOT NULL
  CONSTRAINT DF_password_reset_requests_purpose DEFAULT ('FORGOT_PASSWORD');
ALTER TABLE dbo.password_reset_requests ADD CONSTRAINT CK_password_reset_requests_purpose
  CHECK (purpose IN ('FORGOT_PASSWORD','ACCOUNT_REACTIVATION'));
```

| Property | Rule |
| --- | --- |
| Purpose | `ACCOUNT_REACTIVATION` for the reactivation link (Reactivate User, mode ACTIVE\_RESTORE). Forgot password uses `FORGOT_PASSWORD`. |
| Expiry | `IDENTITY_REACTIVATION_PASSWORD_LINK_TTL_HOURS`: default 24, integer 1–72, stored per request. Forgot password keeps `IDENTITY_PASSWORD_RESET_TOKEN_TTL_MINUTES`. |
| Token | Same generator and SHA-256-only storage as Forgot password. Never returned, logged or audited. |
| Consumption | Through 3.5.1.10 Reset Password. Single use, `IDENTITY_PASSWORD_RESET_MAX_ATTEMPTS`, the account must be `ACTIVE`. |
| Supersession | One open request per user. A later Forgot password or reactivation supersedes it; a completed reset invalidates the others; a deactivation invalidates it (`INVALIDATED`). |
| After reset | Credential replaced (a retired credential included), history archived, sessions revoked (`PASSWORD_RESET`), lockout cleared, `PASSWORD_CHANGED` alert. Response `{ passwordReset: true, loginRequired: true }`. |

Existing rows take the default `FORGOT_PASSWORD`. The status CHECK is unchanged.
