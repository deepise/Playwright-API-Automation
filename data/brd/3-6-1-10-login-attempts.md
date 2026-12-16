---
pageId: "67174407"
title: "3.6.1.10. Login Attempts"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-11-01T08:42:47.560Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/67174407/3.6.1.10.+Login+Attempts"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["auth"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.10. Login Attempts

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved MFA context and activation-recovery model

The table below includes credential\_version INT NULL and client\_device\_id NVARCHAR(128) NULL. Login populates the generation it verified and the initiating installation; correct Login MFA checks both under the security transaction. Add an index on mfa\_challenge\_id. A legacy IN\_PROGRESS attempt without recorded generation is refused with 1007 and invalidated; no guessed backfill.

Add ACTIVATION\_REQUIRED to the result check constraint/constants. After correct-password REGISTERED recovery durably creates an ACTIVATION challenge, close the attempt with ACTIVATION\_REQUIRED, failure\_reason=NULL and session\_id=NULL. It is not a successful session login or failed authentication; activation is tracked by MFA group/activation events. Normal ACTIVE Login retains IN\_PROGRESS→SUCCESS/FAILED semantics.

Preserve applied migration history and add follow-up migrations. Publishing these columns does not apply database migrations.

* * *

|  |
| --- |

# Entity: `login_attempts`

# 1\. Entity Name

`login_attempts`

* * *

# 2\. Purpose

The `login_attempts` entity stores **operational authentication-attempt records** required by the Identity service for security decisions.

As per our current design, every login attempt—successful or unsuccessful—should provide enough context to support:

```
Failed-login tracking
Account lockout
Rate limiting
Brute-force detection
Credential-stuffing detection
IP-based analysis
Device-based analysis
Security investigation
Successful-login history
Suspicious-login detection
```

This table is different from our Cosmos DB audit trail.

```
login_attempts
        ↓
Azure SQL
        ↓
Operational security decisions

audit_events
        ↓
Cosmos DB
        ↓
Immutable/compliance/security history
```

`login_attempts` should contain the data needed by the Identity service to make fast authentication decisions.

* * *

# 3\. Important Design Principle

We should distinguish three concepts:

```
LOGIN ATTEMPT
    ↓
User tried to authenticate

MFA CHALLENGE
    ↓
Password/primary authentication succeeded
and MFA verification was required

USER SESSION
    ↓
Complete authentication succeeded
and authenticated session was established
```

Therefore:

```
login_attempts
      │
      ├── FAILED before MFA
      │
      └── PRIMARY_AUTH_SUCCESS
                ↓
          mfa_challenges
                ↓
          MFA verified
                ↓
          user_sessions
```

A login attempt does **not** automatically mean a session exists.

* * *

# 4\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `login_attempt_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the login attempt |
| `user_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | Resolved user where the submitted login identifier maps to an account |
| `login_identifier_hash` | `VARBINARY` | 32 bytes | No | No | — | No | No | — | Privacy-preserving keyed hash of the normalized login identifier for correlation/rate limiting, including attempts where no user exists |
| `result` | `VARCHAR` | 30 | No | No | — | No | No | — | Overall/current outcome of the authentication attempt |
| `failure_reason` | `VARCHAR` | 50 | No | No | — | No | Yes | `NULL` | Internal normalized reason when authentication fails |
| `device_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_devices.device_id` | No | Yes | `NULL` | Recognized device associated with the attempt, where available |
| `session_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_sessions.session_id` | No | Yes | `NULL` | Session created if authentication ultimately succeeds |
| `mfa_challenge_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `mfa_challenges.challenge_id` | No | Yes | `NULL` | MFA challenge associated with the attempt where applicable |
| `ip_address` | `VARCHAR` | 45 | No | No | — | No | No | — | Server-observed client IP address |
| `user_agent` | `NVARCHAR` | 1024 | No | No | — | No | Yes | `NULL` | Client user-agent snapshot associated with the attempt |
| `latitude` | `DECIMAL(9,6)` | — | No | No | — | No | Yes | `NULL` | Latitude associated with the attempt where available |
| `longitude` | `DECIMAL(9,6)` | — | No | No | — | No | Yes | `NULL` | Longitude associated with the attempt where available |
| `location_accuracy_meters` | `DECIMAL(10,2)` | — | No | No | — | No | Yes | `NULL` | Accuracy of supplied geolocation where available |
| `location_source` | `VARCHAR` | 20 | No | No | — | No | Yes | `NULL` | Source such as `BROWSER`, `IP_GEO`, `NATIVE_GPS`, or `NONE` |
| `country_code` | `CHAR` | 2 | No | No | — | No | Yes | `NULL` | Approximate ISO country code |
| `region` | `NVARCHAR` | 100 | No | No | — | No | Yes | `NULL` | Region/state associated with the attempt |
| `city` | `NVARCHAR` | 100 | No | No | — | No | Yes | `NULL` | City associated with the attempt |
| `attempted_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the login attempt began |
| `completed_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the authentication attempt reached a terminal outcome |
| `correlation_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | — | No | Yes | `NULL` | Correlation identifier linking authentication, MFA, session and audit activity |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the row was created |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp of the latest state update |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency control |
| credential\_version | INT | 4 bytes | No | No | — | No | Yes | NULL | Credential generation checked during Login |
| client\_device\_id | NVARCHAR | 128 | No | No | — | No | Yes | NULL | Initiating client installation bound to Login MFA |

* * *

# 5\. Why `user_id` Is Nullable

This is important.

Suppose someone attempts to log in using:

```
unknown.person@example.com
```

There is no corresponding:

```
users.user_id
```

But the attempt is still important for:

```
Rate limiting
Enumeration detection
Credential-stuffing detection
IP analysis
Security investigation
```

Therefore:

```
user_id = NULL
```

must be valid.

We should still be able to correlate repeated attempts against the same submitted identifier without storing the identifier itself in every security row.

That is why we have:

```
login_identifier_hash
```

* * *

# 6\. Why `login_identifier_hash` Instead of Email

I recommend **not storing another plaintext copy of the user's email address** in `login_attempts`.

We already have the actual identity in:

```
users
```

For login-attempt correlation, we can normalize the submitted identifier and generate a keyed hash.

Conceptually:

```
Submitted:
Director@Bank.com

        ↓ normalize

director@bank.com

        ↓

HMAC(
    security_secret,
    normalized_identifier
)

        ↓

login_identifier_hash
```

This allows us to identify:

```
100 attempts against the same email
```

without duplicating the actual email across potentially large volumes of login-attempt records.

For this field, I prefer a **keyed HMAC** rather than plain SHA-256 because email addresses have a small/guessable input space.

The HMAC secret should live outside SQL, such as Azure Key Vault.

* * *

# 7\. Example Records

| login\_attempt\_id | user\_id | result | failure\_reason | device\_id | ip\_address | city | attempted\_at | session\_id |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `LA100...0001` | `U100...0001` | `SUCCESS` | NULL | `D100...0001` | `203.0.113.15` | `Mumbai` | `2026-09-10 04:30:00.000` | `S100...0001` |
| `LA100...0002` | `U100...0001` | `FAILED` | `INVALID_CREDENTIALS` | `D100...0001` | `203.0.113.15` | `Mumbai` | `2026-09-10 04:35:00.000` | NULL |
| `LA100...0003` | NULL | `FAILED` | `UNKNOWN_IDENTIFIER` | NULL | `198.51.100.42` | `Delhi` | `2026-09-10 04:36:10.000` | NULL |
| `LA100...0004` | `U200...0001` | `FAILED` | `ACCOUNT_LOCKED` | `D200...0001` | `192.0.2.44` | `Ahmedabad` | `2026-09-10 04:40:12.000` | NULL |
| `LA100...0005` | `U300...0001` | `FAILED` | `MFA_FAILED` | `D300...0001` | `203.0.113.81` | `Pune` | `2026-09-10 04:45:11.000` | NULL |

* * *

# 8\. Login Attempt Lifecycle

Because our login process includes MFA, authentication is not simply:

```
Password correct
    ↓
SUCCESS
```

Our actual flow is:

```
Email + Password
       ↓
Primary credential validation
       ↓
Password valid
       ↓
MFA challenge
       ↓
OTP verification
       ↓
Session creation
       ↓
SUCCESS
```

Therefore the login attempt may exist while authentication is still in progress.

* * *

# 9\. Recommended Result Values

I recommend:

```
IN_PROGRESS
SUCCESS
FAILED
```

This keeps the high-level outcome simple.

Detailed failure information belongs in:

```
failure_reason
```

rather than creating dozens of result statuses.

For example:

```
result = FAILED
failure_reason = INVALID_CREDENTIALS
```

or:

```
result = FAILED
failure_reason = MFA_FAILED
```

* * *

# 10\. `IN_PROGRESS`

When the authentication flow starts:

```
result = IN_PROGRESS
```

For example:

```
Login submitted
       ↓
Credentials valid
       ↓
MFA challenge sent
       ↓

login_attempts:
result = IN_PROGRESS
```

The authentication attempt has not yet succeeded because MFA is outstanding.

* * *

# 11\. `SUCCESS`

Only after all required authentication steps succeed:

```
Password verified
       ↓
MFA verified
       ↓
Session created
       ↓

result = SUCCESS
session_id = <new session>
completed_at = current UTC
```

This is important.

Under our current policy:

> **A correct password alone does not constitute a successful login.**

* * *

# 12\. `FAILED`

Any terminal authentication failure results in:

```
result = FAILED
```

with an internal:

```
failure_reason
```

* * *

# 13\. Recommended Failure Reason Values

Initial technical codes may include:

```
INVALID_CREDENTIALS

UNKNOWN_IDENTIFIER

ACCOUNT_INACTIVE

ACCOUNT_LOCKED

ACCOUNT_SUSPENDED

ACCOUNT_DEACTIVATED

PASSWORD_VERIFICATION_FAILED

MFA_FAILED

MFA_EXPIRED

MFA_MAX_ATTEMPTS_EXCEEDED

DEVICE_BLOCKED

RATE_LIMITED

SECURITY_POLICY_BLOCKED

AUTHENTICATION_TIMEOUT
```

We should avoid returning these detailed reasons directly to the client.

They are primarily for:

```
Backend security logic
Audit
Monitoring
Investigation
```

* * *

# 14\. Generic Client Authentication Errors

Suppose:

```
user@example.com
```

exists but password is wrong.

Internally:

```
failure_reason = INVALID_CREDENTIALS
```

Suppose:

```
unknown@example.com
```

does not exist.

Internally:

```
failure_reason = UNKNOWN_IDENTIFIER
```

The frontend should generally receive the same generic response:

```
Invalid email or password.
```

rather than:

```
Email does not exist.
```

or:

```
Password is incorrect.
```

This reduces account-enumeration risk.

* * *

# 15\. Login Flow – Invalid Password

```
Login request
      ↓
Create login_attempt
      ↓
Resolve user
      ↓
User exists
      ↓
Verify password
      ↓
Password invalid
      ↓
login_attempt:
    result = FAILED
    failure_reason = INVALID_CREDENTIALS
      ↓
Increment operational failed-login state
      ↓
Evaluate lockout/rate-limit policy
      ↓
Audit failure
      ↓
Return generic authentication error
```

* * *

# 16\. Login Flow – Unknown User

```
Login request
      ↓
Create login_attempt
      ↓
Resolve identifier
      ↓
No user found
      ↓
user_id = NULL
      ↓
result = FAILED
      ↓
failure_reason = UNKNOWN_IDENTIFIER
      ↓
Record identifier hash + IP
      ↓
Evaluate abuse/rate-limit policy
      ↓
Return generic authentication error
```

The client should not learn:

```
"This user does not exist."
```

* * *

# 17\. Login Flow – Successful Authentication

```
Login request
      ↓
Create login_attempt
      ↓
result = IN_PROGRESS
      ↓
Resolve user
      ↓
Validate account state
      ↓
Verify password
      ↓
Password valid
      ↓
Create MFA challenge
      ↓
login_attempt.mfa_challenge_id = challenge
      ↓
OTP sent
      ↓
User submits OTP
      ↓
OTP verified
      ↓
Resolve/register device
      ↓
Create user_session
      ↓
Create refresh-token family
      ↓
Issue Access + Refresh tokens
      ↓
login_attempt.result = SUCCESS
      ↓
login_attempt.session_id = session
      ↓
completed_at = current UTC
```

* * *

# 18\. Login Flow – MFA Failure

Example:

```
Password valid
      ↓
MFA challenge created
      ↓
OTP submitted
      ↓
Invalid OTP
      ↓
Attempt still potentially recoverable
```

We should **not necessarily mark the overall login attempt FAILED after the first incorrect OTP**, because the user may still have remaining MFA attempts.

Instead:

```
mfa_challenges.attempt_count += 1
```

If the user subsequently enters the correct OTP:

```
login_attempt = SUCCESS
```

If maximum attempts are exceeded:

```
login_attempt.result = FAILED
login_attempt.failure_reason =
MFA_MAX_ATTEMPTS_EXCEEDED
```

This is why MFA attempt tracking belongs primarily in:

```
mfa_challenges
```

while `login_attempts` stores the overall authentication outcome.

* * *

# 19\. Login Attempt vs `failed_login_count`

We already have:

```
user_credentials.failed_login_count
```

So why do we need `login_attempts`?

They serve different purposes.

### `user_credentials.failed_login_count`

Current operational counter:

```
User currently has 4 consecutive failed credential attempts.
```

Used for fast lockout decisions.

### `login_attempts`

Detailed records:

```
Attempt 1
IP A
Device A
Failed

Attempt 2
IP A
Device A
Failed

Attempt 3
IP B
Unknown device
Failed
```

Used for analysis, rate limiting and security decisions.

So:

```
user_credentials
    ↓
Current security state

login_attempts
    ↓
Operational attempt history
```

Both are useful.

* * *

# 20\. Resetting `failed_login_count`

After successful authentication, we should normally reset:

```
user_credentials.failed_login_count = 0
```

However, we should clearly define whether this happens after:

```
Password verification
```

or:

```
Complete MFA authentication
```

For our design, it is recommended, resetting it after **complete successful authentication**, because our login policy considers authentication complete only after MFA.

* * *

# 21\. Account Lockout

Example policy:

```
Maximum consecutive failed credential attempts:
5
```

Flow:

```
Failure 1
    ↓
failed_login_count = 1

Failure 2
    ↓
failed_login_count = 2

...

Failure 5
    ↓
failed_login_count = 5
    ↓
locked_until = ...
```

Future attempts during the lockout period:

```
result = FAILED
failure_reason = ACCOUNT_LOCKED
```

The exact thresholds and lockout duration should be centrally configurable rather than hard-coded.

* * *

# 22\. Important Lockout Consideration

We should not rely solely on account-level lockout.

Otherwise an attacker could intentionally submit bad passwords for:

```
CEO@bank.com
```

until the account becomes locked.

That creates an account-denial-of-service vector.

Our protection should combine signals such as:

```
Account
+
IP
+
Device
+
Identifier hash
+
Time window
```

with appropriate throttling/risk controls.

* * *

# 23\. IP-Based Detection

`login_attempts` allows us to identify patterns such as:

```
IP 203.0.113.50

→ User A failed
→ User B failed
→ User C failed
→ User D failed
→ User E failed
→ User F failed
```

This may indicate:

```
Credential stuffing
Password spraying
Automated attack
```

We cannot identify this pattern merely from:

```
users.failed_login_count
```

because the attack spans multiple accounts.

* * *

# 24\. Identifier-Based Detection

Likewise:

```
login_identifier_hash = X

IP A → failed
IP B → failed
IP C → failed
IP D → failed
```

may indicate a distributed attack against one account.

That is another reason `login_identifier_hash` is valuable.

* * *

# 25\. Device-Based Detection

If:

```
device_id = D100
```

is available, we can analyze:

```
Device D100

→ User A
→ User B
→ User C
→ User D
```

depending on our platform's expected usage model.

This can become another security signal.

However:

```
device_id
```

may be unavailable for unknown/new browsers, so it must remain nullable.

* * *

# 26\. Why We Store User-Agent Snapshot

We already store user-agent/device metadata in:

```
user_devices
```

but `login_attempts.user_agent` represents the context of **that particular authentication attempt**.

This matters when:

```
device_id = NULL
```

or when device metadata changes later.

For example:

```
Failed Login

IP:
203.0.113.15

User Agent:
Chrome / Windows

Device:
Not yet recognized
```

The snapshot can still help security analysis.

* * *

# 27\. Location

As per our current design, location may be captured where available.

Sources:

```
BROWSER
IP_GEO
NATIVE_GPS
NONE
```

For failed login attempts, precise browser location will often not be available or appropriate.

IP-based approximate location may therefore be more common.

Location remains:

```
Security context
```

not:

```
Proof of identity
```

* * *

# 28\. Successful Login Security Analysis

`login_attempts` is not only for failures.

Successful attempts are useful for identifying:

```
New country login

New IP login

New device login

Unusual location

Unusual time

Rapid location changes

Successful login after repeated failures
```

These can later feed our risk engine or security-alerting capability.

* * *

# 29\. Relationship with MFA Challenge

A successful primary credential verification may create:

```
mfa_challenge_id
```

Relationship:

```
login_attempts
       │
       │ 0..1
       ▼
mfa_challenges
```

For our current normal login flow, one login attempt should generally have one active logical MFA flow.

If resends create superseding challenge rows, the challenge chain can still be correlated through the MFA model/correlation ID.

* * *

# 30\. Relationship with Session

A failed login has:

```
session_id = NULL
```

A completed successful login has:

```
session_id = <created session>
```

Conceptually:

```
login_attempt
      ↓
SUCCESS
      ↓
user_session
```

This provides strong traceability from authentication attempt to resulting session.

* * *

# 31\. Correlation ID

The same correlation ID should help connect:

```
LOGIN ATTEMPT
      ↓
PASSWORD VERIFICATION
      ↓
MFA CHALLENGE
      ↓
DEVICE RESOLUTION
      ↓
SESSION CREATION
      ↓
REFRESH TOKEN ISSUANCE
      ↓
AUDIT EVENTS
```

Example:

```
correlation_id:
C100
```

can appear across the relevant operational/audit context without exposing authentication secrets.

* * *

# 32\. Should We Store Every Attempt Forever?

No.

This is an important distinction from our immutable audit design.

`login_attempts` is:

```
Operational security data
```

It should have a defined SQL retention period.

For example, our security/compliance policy might determine that operational attempt data is retained for:

```
N days/months
```

after which it can be archived or purged according to policy.

Meanwhile the appropriate compliance/security events remain in:

```
Cosmos DB audit_events
```

according to their separate retention requirements.

We should not automatically assume both stores need identical retention.

* * *

# 33\. SQL vs Cosmos Responsibility

A useful boundary is:

| Requirement | `login_attempts` SQL | `audit_events` Cosmos |
| --- | --- | --- |
| Fast recent failed-login query | ✅ |  |
| Account lockout support | ✅ |  |
| Rate-limit/risk calculation | ✅ |  |
| IP attack pattern analysis | ✅ |  |
| Identifier attack pattern | ✅ |  |
| Authentication troubleshooting | ✅ | ✅ |
| Compliance audit history |  | ✅ |
| Immutable event history |  | ✅ |
| Cross-system activity history |  | ✅ |
| Long-term forensic record | Limited | ✅ |

We deliberately accept some event overlap because the two stores serve different purposes.

* * *

# 34\. Recommended Constraints

Result:

```
CHECK (
    result IN (
        'IN_PROGRESS',
        'SUCCESS',
        'FAILED'
    )
);
```

Latitude:

```
CHECK (
    latitude IS NULL
    OR latitude BETWEEN -90 AND 90
);
```

Longitude:

```
CHECK (
    longitude IS NULL
    OR longitude BETWEEN -180 AND 180
);
```

Completion:

```
CHECK (
    completed_at IS NULL
    OR completed_at >= attempted_at
);
```

We should additionally enforce through application/domain logic:

```
SUCCESS
    → session_id should exist

FAILED
    → failure_reason should exist

IN_PROGRESS
    → session_id should normally be NULL
```

* * *

# 35\. Recommended Indexes

### Recent attempts by user

```
CREATE INDEX IX_login_attempts_user_attempted
ON login_attempts(
    user_id,
    attempted_at DESC
);
```

### Attempts against login identifier

```
CREATE INDEX IX_login_attempts_identifier_attempted
ON login_attempts(
    login_identifier_hash,
    attempted_at DESC
);
```

### IP-based analysis

```
CREATE INDEX IX_login_attempts_ip_attempted
ON login_attempts(
    ip_address,
    attempted_at DESC
);
```

### Device-based analysis

```
CREATE INDEX IX_login_attempts_device_attempted
ON login_attempts(
    device_id,
    attempted_at DESC
);
```

### Failed attempts

```
CREATE INDEX IX_login_attempts_result_attempted
ON login_attempts(
    result,
    attempted_at DESC
);
```

### Correlation

```
CREATE INDEX IX_login_attempts_correlation
ON login_attempts(correlation_id);
```

We should validate these against actual security query volume before finalizing production indexes.

* * *

# 36\. High-Volume Table Consideration

Unlike entities such as:

```
users
user_credentials
user_devices
```

`login_attempts` can grow quickly.

For example:

```
100,000 users
×
multiple authentication attempts
×
months/years
```

plus malicious traffic.

Therefore this table needs explicit consideration for:

```
Retention

Purging

Index size

Query patterns

Attack-generated volume

Rate limiting before expensive DB work

Potential partitioning/archival at scale
```

We should not treat it like a small metadata table.

* * *

# 37\. Audit Events

Important login activity should also create audit events in Cosmos DB.

Recommended events:

```
LOGIN_ATTEMPTED

LOGIN_FAILED

LOGIN_PRIMARY_AUTH_SUCCEEDED

LOGIN_MFA_REQUIRED

LOGIN_SUCCEEDED

LOGIN_BLOCKED

ACCOUNT_LOCKED

ACCOUNT_UNLOCKED

SUSPICIOUS_LOGIN_DETECTED

RATE_LIMIT_TRIGGERED
```

We do not necessarily need every internal intermediate event forever; the final audit event taxonomy should balance security usefulness against event volume.

* * *

# 38\. Audit Context

Audit may include:

```
login_attempt_id

user_id where known

device_id where known

session_id on success

mfa_challenge_id

IP address

location

timestamp

correlation_id

result

failure reason

risk/security outcome
```

Never include:

```
Password

Password hash

OTP

OTP verifier

Access token

Refresh token

Refresh-token hash
```

* * *

# 39\. Security Classification

| Property | Classification |
| --- | --- |
| `login_attempt_id` | Internal / Security |
| `user_id` | Confidential |
| `login_identifier_hash` | **Restricted / Security** |
| `result` | Confidential / Security |
| `failure_reason` | Confidential / Security |
| `device_id` | Confidential / Security |
| `session_id` | Restricted / Security |
| `mfa_challenge_id` | Restricted / Security |
| `ip_address` | PII / Confidential / Security |
| `user_agent` | Confidential / Security |
| `latitude` | Sensitive Location Data |
| `longitude` | Sensitive Location Data |
| `location_accuracy_meters` | Sensitive Location Data |
| `location_source` | Internal / Security |
| `country_code` | Potential PII / Security |
| `region` | Potential PII / Security |
| `city` | Potential PII / Security |
| `attempted_at` | Confidential / Security |
| `completed_at` | Confidential / Security |
| `correlation_id` | Internal / Observability |

* * *

# 40\. Developer Guidelines

### 40.1 Record both successful and failed attempts

Do not make `login_attempts` a failed-logins-only table.

Successful attempts are valuable security signals as well.

* * *

### 40.2 `user_id` must remain nullable

Unknown account attempts are security-relevant.

* * *

### 40.3 Do not store plaintext submitted email unnecessarily

Use:

```
login_identifier_hash
```

for operational correlation and resolve known users through:

```
user_id
```

* * *

### 40.4 Use keyed hashing for the login identifier

Because email addresses are guessable:

```
SHA256(email)
```

alone is not ideal.

Prefer:

```
HMAC(secret, normalized_identifier)
```

with the secret stored outside SQL.

* * *

### 40.5 Never log passwords

This includes:

```
Request body

Structured logs

Application Insights

Tracing

Exceptions

Audit
```

* * *

### 40.6 Never expose internal failure reasons directly

Internally:

```
UNKNOWN_IDENTIFIER
INVALID_CREDENTIALS
ACCOUNT_LOCKED
```

Externally, use appropriate generic messages.

* * *

### 40.7 Capture IP server-side

Respect our trusted Azure proxy/load-balancer chain and do not blindly trust arbitrary forwarded headers.

* * *

### 40.8 Do not consider password verification a successful login

Under our current MFA policy:

```
Password verified
      ↓
MFA still required
      ↓
Login remains IN_PROGRESS
```

Only complete authentication results in:

```
SUCCESS
```

* * *

### 40.9 Do not duplicate MFA attempt counting

Individual OTP failures belong primarily in:

```
mfa_challenges.attempt_count
```

`login_attempts` records the overall authentication result.

* * *

### 40.10 Do not use account lockout as the only defense

Combine:

```
Account
IP
Device
Identifier
Rate
Time
```

signals.

* * *

### 40.11 Do not trust device recognition as authentication

A known:

```
device_id
```

is contextual security evidence only.

* * *

### 40.12 Do not trust location as authentication

Location is a risk signal, not proof of identity.

* * *

### 40.13 Keep successful session relationship

When login succeeds:

```
login_attempts.session_id
```

should reference the resulting session.

* * *

### 40.14 Use UTC

All timestamps should be UTC.

* * *

### 40.15 Define explicit retention

`login_attempts` can become one of the largest Identity SQL tables.

Retention must be deliberately configured.

* * *

### 40.16 Protect against race conditions in lockout counters

Parallel failed requests should not result in lost increments to:

```
user_credentials.failed_login_count
```

Counter updates must be concurrency-safe.

* * *

### 40.17 Rate-limit early

Where possible, reject clearly abusive traffic before expensive operations such as:

```
Password KDF verification
MFA generation
Email delivery
Multiple database queries
```

while still preserving safe and consistent account-enumeration behavior.

* * *

# 41\. Entity Relationships

```
users
                             │
                  ┌──────────┴──────────┐
                  │                     │
                  ▼                     ▼
          user_credentials       login_attempts
                  │                     │
                  │                     ├── user_devices
                  │                     │
                  │                     ├── mfa_challenges
                  │                     │
                  │                     └── user_sessions
                  │
                  └── failed_login_count
```

Successful authentication:

```
login_attempts
      │
      ▼
mfa_challenges
      │
      ▼
user_sessions
      │
      ▼
refresh_tokens
```

Audit:

```
login_attempts
      │
      └──────────────→ audit_events
                          Cosmos DB
```

* * *

# 42\. End-to-End Example

```
USER SUBMITS LOGIN
----------------------------

Email:
director@bank.com

Password:
********

        ↓

Create Login Attempt LA100

result:
IN_PROGRESS

        ↓

Resolve User U100

        ↓

Check:
User status
Credential lockout
Rate limit

        ↓

Verify Password

        ↓

Password valid

        ↓

Create MFA Challenge MFA100

        ↓

LA100.mfa_challenge_id = MFA100

        ↓

Send Email OTP

        ↓

User submits OTP

        ↓

OTP verified

        ↓

Resolve Device D100

        ↓

Create Session S100

        ↓

Create Refresh Token Family

        ↓

Issue Access Token
+
Refresh Token

        ↓

Update Login Attempt

result:
SUCCESS

session_id:
S100

completed_at:
current UTC

        ↓

Reset failed_login_count

        ↓

Write LOGIN_SUCCEEDED audit event
```

Failure example:

```
USER SUBMITS WRONG PASSWORD
----------------------------

Create Login Attempt LA101
        ↓
Resolve User U100
        ↓
Password invalid
        ↓
LA101.result = FAILED
        ↓
LA101.failure_reason =
INVALID_CREDENTIALS
        ↓
Increment failed_login_count
        ↓
Evaluate lockout/rate limits
        ↓
Write LOGIN_FAILED audit
        ↓
Return generic authentication error
```

* * *

# 43\. Entity Summary

```
Entity:
login_attempts

Purpose:
Operational authentication-attempt tracking and security analysis.

Primary Key:
login_attempt_id

Known User:
user_id

Unknown User Attempts Supported:
Yes

Plaintext Login Identifier Stored:
Recommended No

Identifier Correlation:
Keyed HMAC

Successful Attempts Stored:
Yes

Failed Attempts Stored:
Yes

MFA Association:
Yes

Session Association:
Yes, on successful authentication

Device Context:
Where available

IP Address:
Yes

Location:
Where available / justified

Account Lockout Support:
Yes

Rate-Limit Support:
Yes

Brute-Force Detection:
Yes

Credential-Stuffing Detection:
Yes

Password Stored:
Never

OTP Stored:
Never

Operational Store:
Azure SQL

Compliance Audit:
Cosmos DB

Retention:
Explicitly defined; not necessarily permanent
```

The core design principle is:

> `login_attempts` **records the operational history and security context of authentication attempts, while** `user_credentials` **maintains the current lockout state,** `mfa_challenges` **owns MFA verification,** `user_sessions` **represents completed authentication, and Cosmos DB** `audit_events` **provides the long-term compliance/security trail.**

## Failure reason TENANT\_INACTIVE (Active Clients) - Built 2026-11-01 (slice 2)

**Built 2026-11-01 in Active Clients slice 2.** Source: docs/decisions/2026-11-01-active-clients.md (A20, Data model, Build log: slice 2), ADR-0065; PO-approved 2026-11-01. Migration 20261101120000\_external\_tenant\_gate. Evidence: local validation only.

CK\_login\_attempts\_failure\_reason is replaced (dropped and re-added) with the same list plus TENANT\_INACTIVE. The constant, the CHECK and the vocabulary drift spec move together.

Meaning: the login or MFA verification was refused because the user's bank is not ACTIVE (a user with assignments in several banks, a data fault, is blocked unless every one is ACTIVE; a user with no active tenant-scoped external assignment is an internal user and is never blocked). It is produced by Identity's TenantAccessGate for Login (3.5.1.1), after the password is verified, and by LoginFlowEligibility for Verify Login MFA (3.5.1.2), using EXTERNAL\_TENANT\_ACCESS\_PORT (3.5.2.I4). The client sees the same generic 401 / 1001 (Login) or 401 / 1007 (Verify Login MFA) as any ineligible account; the internal reason is never exposed (see section 40.6). A TENANT\_INACTIVE failure never counts toward failed\_login\_count or lockout, and the existing login-failure audit and warn log carry the reason. If the access check cannot be answered the flow fails closed with 503 (1003 for Login, 1010 for Verify Login MFA), never an allow.
