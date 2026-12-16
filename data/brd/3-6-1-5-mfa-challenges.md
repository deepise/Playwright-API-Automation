---
pageId: "64618498"
title: "3.6.1.5. MFA Challenges"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-10T10:16:55.702Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/64618498/3.6.1.5.+MFA+Challenges"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.5. MFA Challenges

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved activation challenge schema and lifecycle

The table below includes the approved additional binding fields. They are nullable for legacy/non-activation rows, but all new ACTIVATION writes require context\_id=accepted invitation ID, credential\_version=current generation and challenge\_group\_id=root challenge ID. Add an index supporting user/purpose/context/status/created\_at lookups and another on challenge\_group\_id/created\_at. No guessed backfill: legacy unbound activation contexts fail closed and require password-authenticated recovery.

Resend creates a new challenge, retains group/context/generation, copies cumulative failed-attempt/max-attempts and increments cumulative resend\_count. A 30-minute group window cannot be extended by resend. Fresh password-authenticated recovery creates a new group under account/IP limits and invalidates older groups.

Correct activation atomically verifies challenge/email, changes REGISTERED→ACTIVE and activates eligible invitation-source assignments through Authorization’s transaction-aware port. It issues no session/token/cookie; return loginRequired=true and require fresh Login + Login MFA. This supersedes the older activation example that establishes a session or waits until MFA to consume the invitation.

* * *

|  |
| --- |

# Entity: `mfa_challenges`

# 1\. Entity Name

`mfa_challenges`

* * *

# 2\. Purpose

The `mfa_challenges` entity stores the lifecycle of a Multi-Factor Authentication challenge issued to a user.

MFA is performed using:

```
Email OTP
```

The current business/security policy is:

```
OTP Validity:
10 minutes

Resend Available:
After 30 seconds

OTP:
Single use
```

This entity is responsible for tracking:

```
Which user the OTP belongs to

Why the OTP was issued

Which channel was used

When the OTP was created

When it expires

When resend becomes available

How many verification attempts occurred

How many times OTP was resent

Whether verification succeeded

Whether the challenge expired

Whether the challenge was invalidated
```

The actual OTP must never be stored in plaintext.

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `challenge_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the MFA challenge |
| `user_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | No | — | User for whom the challenge was created |
| `device_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_devices.device_id` | No | Yes | `NULL` | Device/browser installation that initiated the challenge, if known |
| `session_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_sessions.session_id` | No | Yes | `NULL` | Session associated with the challenge, if the session exists at that stage |
| `purpose` | `VARCHAR` | 30 | No | No | — | No | No | `LOGIN` | Reason for MFA challenge |
| `channel` | `VARCHAR` | 20 | No | No | — | No | No | `EMAIL` | Delivery channel, initially `EMAIL` |
| `destination` | `NVARCHAR` | 320 | No | No | — | No | No | — | Destination used for delivery, e.g. email address; consider masking/encryption policy |
| `otp_hash` | `VARBINARY` | 64 bytes | No | No | — | No | No | — | Hash/HMAC of OTP; plaintext OTP must never be stored |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `PENDING` | Current challenge state |
| `attempt_count` | `SMALLINT` | 2 bytes | No | No | — | No | No | `0` | Number of OTP verification attempts |
| `max_attempts` | `SMALLINT` | 2 bytes | No | No | — | No | No | — | Maximum number of OTP verification attempts allowed for this challenge |
| `resend_count` | `SMALLINT` | 2 bytes | No | No | — | No | No | `0` | Number of times the OTP has been resent |
| `max_resends` | `SMALLINT` | 2 bytes | No | No | — | No | No | — | Maximum number of OTP resends allowed |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when challenge was created |
| `resend_available_at` | `DATETIME2(3)` | — | No | No | — | No | No | — | UTC timestamp after which resend is allowed |
| `expires_at` | `DATETIME2(3)` | — | No | No | — | No | No | — | UTC timestamp after which OTP is invalid |
| `verified_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when OTP was successfully verified |
| `invalidated_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when challenge was explicitly invalidated |
| `correlation_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | — | No | Yes | `NULL` | Correlates MFA operation with request/audit trail |
| `created_by` | `VARCHAR` | 30 | No | No | — | No | No | `SYSTEM` | Indicates system/security process that created the challenge |
| context\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | Application context | No | Yes | NULL | Accepted invitation context for ACTIVATION |
| credential\_version | INT | 4 bytes | No | No | — | No | Yes | NULL | Credential generation bound to activation |
| challenge\_group\_id | UNIQUEIDENTIFIER | 16 bytes | No | No | Application context | No | Yes | NULL | Root activation challenge group; preserved on resend |

* * *

# 4\. Example Records

> OTP hashes below are placeholders only. Real OTP hashes must never be copied into documentation, logs, screenshots, or tickets.

| challenge\_id | user\_id | device\_id | purpose | channel | destination | otp\_hash | status | attempt\_count | resend\_count | created\_at | resend\_available\_at | expires\_at | verified\_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `MFA100...0001` | `U100...0001` | `D100...0001` | `LOGIN` | `EMAIL` | `h*****@brownbox.com` | `<OTP_HASH>` | `VERIFIED` | 1 | 0 | `2026-09-08 07:00:00.000` | `2026-09-08 07:00:30.000` | `2026-09-08 07:10:00.000` | `2026-09-08 07:01:12.120` |
| `MFA100...0002` | `U200...0001` | `D200...0002` | `LOGIN` | `EMAIL` | `r*****@brownbox.com` | `<OTP_HASH>` | `PENDING` | 0 | 1 | `2026-09-08 07:15:00.000` | `2026-09-08 07:15:30.000` | `2026-09-08 07:25:00.000` | NULL |
| `MFA100...0003` | `U300...0001` | NULL | `ACTIVATION` | `EMAIL` | `p*****@samplebank.com` | `<OTP_HASH>` | `EXPIRED` | 2 | 0 | `2026-09-08 06:00:00.000` | `2026-09-08 06:00:30.000` | `2026-09-08 06:10:00.000` | NULL |
| `MFA100...0004` | `U300...0002` | `D300...0001` | `PASSWORD_RESET` | `EMAIL` | `a*****@samplebank.com` | `<OTP_HASH>` | `FAILED` | 5 | 1 | `2026-09-08 05:30:00.000` | `2026-09-08 05:30:30.000` | `2026-09-08 05:40:00.000` | NULL |

* * *

# 5\. Recommended Purpose Values

Initial values:

```
ACTIVATION
LOGIN
PASSWORD_RESET
SENSITIVE_OPERATION
```

### `ACTIVATION`

Used during initial account activation after the invited user creates a password.

### `LOGIN`

Used during normal login after successful password verification.

### `PASSWORD_RESET`

Used when the password-reset flow requires MFA verification.

### `SENSITIVE_OPERATION`

Optional future use for step-up authentication before high-risk actions.

Examples:

```
Role assignment
High-value report export
Security settings change
Device trust change
```

* * *

# 6\. Recommended Channel Values

Initial value:

```
EMAIL
```

Future values may include:

```
SMS
TOTP
AUTHENTICATOR
PUSH
```

Do not create separate MFA tables merely because additional channels are introduced unless their storage model is fundamentally different.

* * *

# 7\. Recommended Status Values

```
PENDING
VERIFIED
EXPIRED
FAILED
INVALIDATED
SUPERSEDED
```

### `PENDING`

Challenge exists and may still be verified.

### `VERIFIED`

OTP was successfully verified.

### `EXPIRED`

Current time exceeded `expires_at`.

### `FAILED`

Maximum allowed verification attempts were exceeded.

### `INVALIDATED`

Challenge was explicitly invalidated by the platform/security flow.

### `SUPERSEDED`

A newer challenge replaced the current one, commonly because a resend generated a new OTP/challenge.

* * *

# 8\. Normal MFA Flow

For login:

```
Password verified
      ↓
Create MFA challenge
      ↓
Generate OTP
      ↓
Store OTP hash
      ↓
Send OTP by email
      ↓
User enters OTP
      ↓
Verify OTP
      ↓
Success
      ↓
status = VERIFIED
      ↓
Complete authentication
      ↓
Create/activate session
      ↓
Issue tokens
```

* * *

# 9\. OTP Creation

The OTP should be generated using a cryptographically secure random generator.

Example user-facing OTP:

```
483921
```

The database must not store:

```
483921
```

Instead:

```
OTP
 ↓
Secure verifier / keyed HMAC
 ↓
otp_hash
```

For short numeric OTPs, a plain unsalted fast hash by itself is not ideal because the OTP space is very small and can be brute-forced offline if the database is leaked.

A stronger model is:

```
HMAC(server_secret, challenge_id + OTP)
```

or another approved verifier construction where the secret is kept outside the database, for example in Azure Key Vault.

Conceptually:

```
OTP:
483921

Challenge:
MFA100...0001

Server secret:
Stored outside SQL

        ↓

HMAC-SHA-256

        ↓

otp_hash stored in SQL
```

* * *

# 10\. Why OTP Handling Differs from Password Hashing

Passwords have high potential entropy and use deliberately slow password-hashing algorithms.

OTPs are typically:

```
6 digits
```

which means only:

```
1,000,000 combinations
```

exist.

Therefore storing:

```
SHA256(OTP)
```

alone would allow an attacker who steals the DB to test every possible OTP quickly.

Using a keyed verifier/HMAC means the database alone is insufficient to verify guesses.

The key should remain outside SQL.

* * *

# 11\. OTP Verification Flow

Suppose the user enters:

```
483921
```

The backend:

```
Receives OTP
     ↓
Loads challenge
     ↓
Validates challenge state
     ↓
Validates expiry
     ↓
Validates attempt limit
     ↓
Recomputes verifier using submitted OTP
     ↓
Constant-time comparison
     ↓
Match?
```

If yes:

```
status = VERIFIED
verified_at = current UTC
```

If no:

```
attempt_count += 1
```

and audit the failed attempt.

* * *

# 12\. Verification Preconditions

Before checking the OTP value, the backend should validate:

```
Challenge exists

Challenge belongs to expected user/security flow

status = PENDING

Current time < expires_at

attempt_count < max_attempts

Challenge has not been invalidated

Challenge has not been superseded
```

Do not verify an OTP simply because the submitted code matches.

* * *

# 13\. OTP Expiry

Current policy:

```
10 minutes
```

So:

```
created_at =
2026-09-08 07:00:00 UTC

expires_at =
2026-09-08 07:10:00 UTC
```

At:

```
07:10:00 or later
```

the challenge should no longer be accepted.

The backend must enforce expiry.

Frontend countdown timers are UX only.

* * *

# 14\. Resend Cooldown

Current requirement:

```
OTP can be resent after 30 seconds
```

Therefore:

```
created_at =
07:00:00

resend_available_at =
07:00:30
```

If a resend request arrives at:

```
07:00:20
```

it must be rejected/throttled.

At:

```
07:00:31
```

it may proceed if other security rules allow it.

* * *

# 15\. Recommended Resend Design

Resend should create a **new OTP and invalidate the previous one**.

Preferred model:

```
Challenge A
OTP 483921
      ↓
User requests resend
      ↓
Challenge A → SUPERSEDED
      ↓
Challenge B created
      ↓
New OTP 731205
      ↓
Only Challenge B is valid
```

This avoids ambiguity where multiple OTPs remain simultaneously valid.

* * *

# 16\. Why `SUPERSEDED` Helps

Suppose:

```
OTP #1 sent at 07:00

OTP #2 sent at 07:01
```

If both remain valid for ten minutes, the user might successfully use either one.

That complicates:

```
Security reasoning
Support investigation
Audit
Abuse detection
```

Instead:

```
Newest challenge only
```

should normally remain valid.

* * *

# 17\. Resend Count

If each resend creates a new challenge, there are two valid approaches:

### Option A — Count on original challenge chain

Track resend count across the challenge family.

### Option B — Introduce a `challenge_group_id`

For a more rigorous model, you may add:

```
challenge_group_id UNIQUEIDENTIFIER
```

All challenges belonging to the same authentication attempt share the same group.

Example:

```
Login MFA Group G1

Challenge 1
    ↓ superseded

Challenge 2
    ↓ superseded

Challenge 3
    ↓ verified
```

This makes:

```
Max resends per login attempt
```

easier to enforce.

For our initial model, keeping `resend_count` is sufficient, but `challenge_group_id` is worth adding if we want a clean challenge-family model.

* * *

# 18\. Maximum Attempts

The platform should configure:

```
MFA_MAX_ATTEMPTS
```

Example:

```
5
```

Flow:

```
Attempt 1 → incorrect
Attempt 2 → incorrect
Attempt 3 → incorrect
Attempt 4 → incorrect
Attempt 5 → incorrect
          ↓
status = FAILED
```

After that:

```
No further OTP verification
```

should be allowed for that challenge.

The exact threshold should be configuration-driven.

* * *

# 19\. Maximum Resends

Similarly:

```
MFA_MAX_RESENDS
```

should be configurable.

Do not allow unlimited email OTP generation.

Controls should consider:

```
Challenge
User/account
IP address
Device
Time window
```

because resend abuse can become both:

```
Security abuse
Email abuse/cost issue
```

* * *

# 20\. Login Integration

Password verification and MFA verification are separate security steps.

```
Email + Password
      ↓
Password valid
      ↓
MFA challenge created
      ↓
OTP sent
      ↓
OTP verified
      ↓
Authentication complete
```

Do not issue a fully authenticated access token immediately after password verification.

* * *

# 21\. Account Activation Integration

Your invite-only onboarding flow becomes:

```
Valid Invitation
      ↓
User sets password
      ↓
user_credentials created
      ↓
MFA challenge:
purpose = ACTIVATION
      ↓
OTP verified
      ↓
users.status = ACTIVE
      ↓
Invitation = ACCEPTED
      ↓
Session established
```

The exact state transition should be transactional/coordinated so partially activated accounts do not result from failures.

* * *

# 22\. Password Reset Integration

If MFA is required for password recovery:

```
Password reset request validated
      ↓
MFA challenge
purpose = PASSWORD_RESET
      ↓
OTP verified
      ↓
Allow new password
      ↓
Password history validation
      ↓
Credential updated
```

MFA verification should be bound to the specific recovery operation rather than treated as globally reusable proof.

* * *

# 23\. Challenge Binding

An MFA challenge should be bound to sufficient context so one successfully verified OTP cannot be reused for an unrelated action.

At minimum:

```
user_id
purpose
challenge_id
```

and where applicable:

```
device_id
session/authentication transaction
password-reset request
```

For example:

```
LOGIN OTP
```

must not automatically authorize:

```
PASSWORD_RESET
```

* * *

# 24\. Recommended Additional Property: `context_id`

As the design matures, consider adding:

```
context_id UNIQUEIDENTIFIER NULL
```

This can reference the logical security transaction the MFA challenge belongs to.

Examples:

```
Invitation ID
Password Reset ID
Login Transaction ID
Sensitive Operation ID
```

Because these may reference different entity types, it would generally be an application-level reference rather than a conventional FK.

Alternatively, explicit purpose-specific references can be used where stronger relational integrity is preferred.

* * *

# 25\. Destination Handling

`destination` is useful because the contact destination may theoretically change after the challenge is created.

Example:

```
users.email:
user@bank.com

Challenge created:
destination = user@bank.com
```

If the email later changes, the historical challenge still records where the OTP was actually sent.

However, email is PII.

Options include:

```
Store full destination encrypted

Store masked destination

Store destination hash + last few characters

Rely on audit event where policy allows
```

For operational troubleshooting, retaining the actual delivery destination securely can be useful.

* * *

# 26\. Recommended Constraints

Attempts must not be negative:

```
CHECK (attempt_count >= 0)
```

Resends must not be negative:

```
CHECK (resend_count >= 0)
```

Maximum attempts:

```
CHECK (max_attempts > 0)
```

Maximum resends:

```
CHECK (max_resends >= 0)
```

Expiry must follow creation:

```
CHECK (expires_at > created_at)
```

Resend availability:

```
CHECK (resend_available_at >= created_at)
```

* * *

# 27\. Recommended Indexes

User challenge lookup:

```
CREATE INDEX IX_mfa_challenges_user_id
ON mfa_challenges(user_id);
```

Active/pending challenge lookup:

```
CREATE INDEX IX_mfa_challenges_user_purpose_status
ON mfa_challenges(
    user_id,
    purpose,
    status
);
```

Expiry cleanup/processing:

```
CREATE INDEX IX_mfa_challenges_status_expires_at
ON mfa_challenges(
    status,
    expires_at
);
```

Correlation lookup:

```
CREATE INDEX IX_mfa_challenges_correlation_id
ON mfa_challenges(correlation_id);
```

If `challenge_group_id` is introduced:

```
CREATE INDEX IX_mfa_challenges_group_id
ON mfa_challenges(challenge_group_id);
```

Final indexes should be validated against real query patterns.

* * *

# 28\. Expired Challenge Handling

We have two options:

```
Option 1:
Treat PENDING + expires_at < now as effectively expired

Option 2:
Background job updates status to EXPIRED
```

Let’s prefer:

```
Authorization logic always checks expires_at
```

regardless of status.

A background cleanup/status-normalization job may additionally mark stale rows as:

```
EXPIRED
```

for reporting and operational clarity.

Never rely only on a scheduled job for security enforcement.

* * *

# 29\. Audit Requirements

Important MFA events should be written to Cosmos DB.

Recommended events:

```
MFA_CHALLENGE_CREATED

MFA_OTP_SENT

MFA_OTP_RESENT

MFA_VERIFICATION_ATTEMPTED

MFA_VERIFICATION_SUCCEEDED

MFA_VERIFICATION_FAILED

MFA_CHALLENGE_EXPIRED

MFA_CHALLENGE_INVALIDATED

MFA_CHALLENGE_SUPERSEDED

MFA_MAX_ATTEMPTS_EXCEEDED

MFA_MAX_RESENDS_EXCEEDED
```

Audit context should include where applicable:

```
challenge_id
user_id
purpose
channel
session_id
device_id
IP address
location
correlation_id
attempt number
resend number
result
failure reason
```

Never include:

```
Plain OTP
otp_hash
HMAC secret
```

* * *

# 30\. Security Classification

| Property | Classification |
| --- | --- |
| `challenge_id` | Internal / Security |
| `user_id` | Internal |
| `device_id` | Internal / Security |
| `session_id` | Restricted / Security |
| `purpose` | Internal / Security |
| `channel` | Internal |
| `destination` | PII / Confidential |
| `otp_hash` | **Restricted / Authentication Secret Verifier** |
| `status` | Internal / Security |
| `attempt_count` | Confidential / Security |
| `max_attempts` | Internal / Security |
| `resend_count` | Confidential / Security |
| `max_resends` | Internal / Security |
| `created_at` | Internal / Audit |
| `resend_available_at` | Internal / Security |
| `expires_at` | Internal / Security |
| `verified_at` | Confidential / Security |
| `invalidated_at` | Confidential / Security |
| `correlation_id` | Internal / Observability |

* * *

# 31\. Developer Guidelines

### 31.1 Never store plaintext OTP

Never store:

```
otp
otp_code
plain_otp
```

in SQL.

* * *

### 31.2 Never log OTP

OTP must not appear in:

```
Application logs
Application Insights
Tracing
Audit events
Exception messages
Notification logs
```

Be particularly careful not to log entire email/SMS payload objects containing the OTP.

* * *

### 31.3 Use a cryptographically secure generator

Do not use:

```
Math.random()
```

or predictable pseudo-random generation.

Use an approved cryptographic random generator.

* * *

### 31.4 Do not use plain SHA-256 of a 6-digit OTP

Because the OTP search space is small, a database compromise would permit rapid offline brute force.

Use a keyed verifier/HMAC or another security-team-approved construction.

* * *

### 31.5 Compare verifiers in constant time

Where applicable, use an approved constant-time comparison API.

Avoid custom string comparison for security verifiers.

* * *

### 31.6 Backend owns time validation

Frontend timers such as:

```
OTP expires in 09:43
```

are only UX.

The backend must enforce:

```
expires_at
resend_available_at
```

on every relevant request.

* * *

### 31.7 Previous OTP should become unusable after resend

Do not leave multiple active OTPs for one authentication transaction unless explicitly required.

Prefer:

```
Old → SUPERSEDED
New → PENDING
```

* * *

### 31.8 Do not reset attempt counters by refreshing the page

Attempt counters are server-side security state.

Frontend/session recreation must not bypass:

```
max_attempts
```

* * *

### 31.9 Resend limits should span requests

The user must not bypass resend limits by:

```
Opening new browser tab
Refreshing page
Restarting application
Calling API directly
```

Limits must be enforced server-side.

* * *

### 31.10 OTP errors should not reveal unnecessary information

Avoid overly specific responses useful to attackers.

Use controlled responses such as:

```
The verification code is invalid or has expired.
```

while retaining detailed internal failure reason for security/audit purposes.

* * *

### 31.11 A verified challenge must be single-use

Once:

```
status = VERIFIED
```

the challenge must not be reused for another authentication completion or sensitive operation.

* * *

### 31.12 Do not treat `verified_at` alone as authorization

Backend logic should validate the entire challenge context:

```
challenge_id
user_id
purpose
status
associated transaction/session
```

before trusting the MFA result.

* * *

### 31.13 Use UTC

All MFA timestamps must be UTC.

Prefer:

```
SYSUTCDATETIME()
```

where appropriate.

* * *

### 31.14 Rate-limit MFA endpoints

Protect:

```
Send OTP
Resend OTP
Verify OTP
```

with server-side rate limiting.

Useful dimensions include:

```
User
IP
Device
Challenge
Time window
```

* * *

### 31.15 Audit all meaningful security outcomes

Audit both successful and failed MFA security events.

Do not only audit:

```
OTP verified
```

Also capture:

```
Invalid OTP
Expired OTP
Max attempts exceeded
Resend abuse
Challenge invalidated
```

without storing the OTP itself.

* * *

# 32\. Entity Relationships

```
users
                         │
                         │ 1
                         ▼
                   mfa_challenges
                    0..N
                   /         \
                  /           \
                 ▼             ▼
          user_devices     user_sessions
```

For activation:

```
user_invitations
       │
       ▼
mfa_challenges
purpose = ACTIVATION
```

For password reset:

```
password_reset_requests
          │
          ▼
    mfa_challenges
purpose = PASSWORD_RESET
```

For login:

```
user_credentials
        │
        │ Password valid
        ▼
  mfa_challenges
 purpose = LOGIN
        │
        │ Verified
        ▼
   user_sessions
```

* * *

# 33\. Entity Summary

```
Entity:
mfa_challenges

Purpose:
Manage OTP/MFA challenge lifecycle and verification security state.

Primary Key:
challenge_id

User:
user_id

Current Initial Channel:
EMAIL

OTP Validity:
10 minutes

Resend Cooldown:
30 seconds

OTP Stored Plaintext:
Never

OTP Verifier Stored:
Yes

Recommended OTP Verifier:
Keyed HMAC / approved secure verifier

Single Use:
Yes

Maximum Attempts:
Configurable

Maximum Resends:
Configurable

Previous OTP Invalidated on Resend:
Recommended Yes

Device Association:
Supported

Session Association:
Supported

Audit Required:
Yes

Audit Store:
Cosmos DB

Physical Delete:
Normally No
```

The core design principle is:

> **An MFA challenge is a short-lived, single-purpose, single-use security transaction. The database stores only the verifier and challenge state; the plaintext OTP must exist only long enough to deliver and verify it.**
