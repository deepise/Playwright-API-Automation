---
pageId: "65536009"
title: "3.6.1.8. User Sessions"
spaceKey: "MIDAS"
version: 6
lastModified: "2026-10-22T17:01:08.021Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/65536009/3.6.1.8.+User+Sessions"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: ["auth","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.8. User Sessions

|  |
| --- |

# Entity: `user_sessions`

## 1\. Entity Name

`user_sessions`

* * *

## 2\. Purpose

The `user_sessions` entity stores each authenticated user session independently.

As per our current requirement, a user can remain logged in from multiple devices at the same time.

Examples:

```
Bank Desktop / Edge
iPad / Safari
Mobile / Chrome
```

Each successful authentication should create a separate session so that we can independently manage:

```
Login time

Last activity

Session expiry

Device association

IP address

Location

Logout

Forced logout

Session revocation

Refresh-token family
```

The main objective of this entity is to let us answer:

```
Which sessions are currently active?

Which device does each session belong to?

When did the session start?

When was it last active?

Where did the login occur?

Has the session expired?

Was the user logged out normally?

Was the session revoked by a security action?

Which sessions should be terminated after a password change?
```

A session represents:

```
One authenticated login context
```

not simply:

```
One user
```

A session proves that the user successfully completed authentication and maintains the server-controlled authentication lifecycle.

A session does **not** determine:

- Which roles the user has

- Which permissions the user has

- Which tenants, regions, or branches the user may access

- Whether the user may perform a particular business operation

Those decisions belong to the **Authorization module**.

The session provides the authenticated principal/context that Authorization uses when evaluating access.

* * *

## 3\. Session Model

The relationship should be:

```
User
 │
 ├── Device A
 │      ├── Session A1
 │      └── Session A2
 │
 ├── Device B
 │      └── Session B1
 │
 └── Device C
        └── Session C1
```

A single device may accumulate multiple **historical sessions** over time.

Normally only one or a small number will be active depending on our session policy.

* * *

## 4\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `session_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the authenticated session |
| `user_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | No | — | User who owns the session |
| `device_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_devices.device_id` | No | No | — | Recognized device/browser/application installation used for the session |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `ACTIVE` | Current session lifecycle status |
| `authentication_method` | `VARCHAR` | 30 | No | No | — | No | No | `PASSWORD_MFA` | Authentication mechanism used to establish the session |
| `mfa_challenge_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `mfa_challenges.challenge_id` | No | Yes | `NULL` | MFA challenge successfully completed for this session |
| `credential_version` | `INT` | 4 bytes | No | No | — | No | No | — | Credential version under which this session was authenticated |
| `started_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when authentication completed and session started |
| `last_activity_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp of the latest significant session activity |
| `idle_expires_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp after which the session expires because of inactivity |
| `absolute_expires_at` | `DATETIME2(3)` | — | No | No | — | No | No | — | Maximum UTC lifetime of the session regardless of activity |
| `login_ip_address` | `VARCHAR` | 45 | No | No | — | No | No | — | Server-observed IP address when the session was established |
| `last_ip_address` | `VARCHAR` | 45 | No | No | — | No | Yes | `NULL` | Most recently observed IP address for the session<br>Initialized to the canonical login IP at session creation; afterwards changed only by network observation (3.5.1.I1), never by activity renewal. |
| `login_latitude` | `DECIMAL(9,6)` | — | No | No | — | No | Yes | `NULL` | Latitude captured at login where available |
| `login_longitude` | `DECIMAL(9,6)` | — | No | No | — | No | Yes | `NULL` | Longitude captured at login where available |
| `location_accuracy_meters` | `DECIMAL(10,2)` | — | No | No | — | No | Yes | `NULL` | Accuracy of browser/native geolocation where available |
| `location_source` | `VARCHAR` | 20 | No | No | — | No | Yes | `NULL` | Source of location information, such as `BROWSER`, `IP_GEO`, `NATIVE_GPS` |
| `country_code` | `CHAR` | 2 | No | No | — | No | Yes | `NULL` | Approximate ISO country code associated with login |
| `region` | `NVARCHAR` | 100 | No | No | — | No | Yes | `NULL` | State/region associated with login |
| `city` | `NVARCHAR` | 100 | No | No | — | No | Yes | `NULL` | City associated with login |
| `logged_out_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the user explicitly logged out |
| `revoked_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the session was forcibly revoked |
| `revoked_by` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `users.user_id` | No | Yes | `NULL` | User/admin who initiated session revocation, where applicable |
| `revoke_reason` | `VARCHAR` | 50 | No | No | — | No | Yes | `NULL` | Normalized reason the session was revoked |
| `correlation_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | — | No | Yes | `NULL` | Correlation identifier associated with the authentication/session creation flow |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the session record was created |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when session state was last updated |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency control |

* * *

## 5\. Example Records

| session\_id | user\_id | device\_id | status | authentication\_method | credential\_version | started\_at | last\_activity\_at | absolute\_expires\_at | login\_ip\_address | city | logged\_out\_at | revoked\_at | revoke\_reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S100...0001` | `U100...0001` | `D100...0001` | `ACTIVE` | `PASSWORD_MFA` | 4 | `2026-09-08 07:00:00.000` | `2026-09-08 12:42:15.221` | `2026-09-09 07:00:00.000` | `203.0.113.15` | `Mumbai` | NULL | NULL | NULL |
| `S100...0002` | `U100...0001` | `D100...0002` | `ACTIVE` | `PASSWORD_MFA` | 4 | `2026-09-07 14:20:00.000` | `2026-09-08 10:15:40.110` | `2026-09-09 14:20:00.000` | `198.51.100.42` | `Delhi` | NULL | NULL | NULL |
| `S100...0003` | `U100...0001` | `D100...0003` | `LOGGED_OUT` | `PASSWORD_MFA` | 3 | `2026-09-05 06:10:00.000` | `2026-09-05 08:22:31.141` | `2026-09-06 06:10:00.000` | `192.0.2.31` | `Ahmedabad` | `2026-09-05 08:23:00.000` | NULL | NULL |
| `S200...0001` | `U200...0001` | `D200...0001` | `REVOKED` | `PASSWORD_MFA` | 2 | `2026-09-04 08:45:00.000` | `2026-09-07 09:10:15.410` | `2026-09-08 08:45:00.000` | `203.0.113.88` | `Pune` | NULL | `2026-09-07 11:00:00.000` | `PASSWORD_CHANGED` |

* * *

## 6\. Recommended Session Status Values

```
ACTIVE
LOGGED_OUT
REVOKED
EXPIRED
```

### `ACTIVE`

Session is currently valid, subject to token, idle-timeout, absolute-expiry and security checks.

### `LOGGED_OUT`

User explicitly terminated the session.

### `REVOKED`

The session was forcibly invalidated by a security or administrative action.

Examples:

```
Password change
Password reset
User selected "Log out other devices"
Device revoked
Admin forced logout
Suspicious activity
Refresh-token reuse detected
```

### `EXPIRED`

The session is no longer usable because its allowed lifetime has elapsed.

* * *

## 7\. Recommended Authentication Method Values

As per our current design:

```
PASSWORD_MFA
```

Potential future values may include:

```
SSO_MFA
PASSWORDLESS
FEDERATED
```

if our authentication architecture evolves.

* * *

## 8\. Session Creation Flow

A session should only be created or marked fully authenticated after all required authentication stages have succeeded.

```
User submits email + password
        ↓
User resolved
        ↓
Credential verified
        ↓
MFA challenge created
        ↓
OTP verified
        ↓
Device resolved / registered
        ↓
Create user_sessions
        ↓
Create refresh-token family
        ↓
Issue access token
        ↓
Authentication complete
        ↓
AuthenticatedPrincipal established
        ↓
Authorization may resolve effective
roles / permissions / scopes as required
```

Password verification alone should not produce an authenticated session under our current MFA policy.

Identity owns the flow up to creation of the authenticated principal/session.

Authorization consumes that authenticated context separately and determines what the user is allowed to do.

* * *

## 9\. Why `mfa_challenge_id` Is Stored

Storing the successful MFA challenge gives us a direct relationship between:

```
Authenticated Session
        ↓
MFA Proof Used to Establish It
```

For example:

```
Session S100
    ↓
MFA Challenge MFA900
    ↓
purpose = LOGIN
status = VERIFIED
```

This is particularly useful for:

```
Security investigation
Audit correlation
Authentication troubleshooting
```

The session must only reference a successfully verified challenge appropriate to that authentication transaction.

* * *

## 10\. Why `credential_version` Is Stored

Suppose the user logged in when:

```
user_credentials.credential_version = 4
```

The session records:

```
credential_version = 4
```

Later the user changes their password:

```
user_credentials.credential_version = 5
```

Now:

```
Current Credential Version = 5
Session Credential Version = 4
```

This gives us a reliable signal that the session was authenticated before the latest credential change.

Our security policy can then decide whether to:

```
Keep current session

Revoke all older sessions

Prompt user

Force complete reauthentication
```

* * *

## 11\. Multi-Device Session Example

As per our current requirement:

```
Director
 │
 ├── Office Laptop
 │      └── Session A
 │
 ├── iPad
 │      └── Session B
 │
 └── Mobile
        └── Session C
```

Each session has an independent:

```
session_id
device_id
started_at
last_activity_at
expiry
refresh-token family
```

This allows us to terminate one without affecting the others.

* * *

## 12\. Password Change Flow

After a successful password change:

```
Current Session
      ↓
Password Changed
      ↓
credential_version incremented
      ↓
Prompt:
"Log out from other devices?"
```

If user selects:

```
No
```

our security policy may retain the permitted sessions.

If user selects:

```
Yes
```

we find:

```
All ACTIVE sessions
WHERE user_id = current user
AND session_id <> current session
```

and revoke them.

Conceptually:

```
Session A — Current
    → remains ACTIVE

Session B
    → REVOKED

Session C
    → REVOKED
```

Their corresponding refresh-token families must also be revoked.

* * *

## 13\. Password Reset Flow

Password reset is generally higher risk than an authenticated password change.

Our security policy may choose to:

```
Automatically revoke all existing sessions
```

after a successful reset.

Conceptually:

```
Password Reset Completed
       ↓
credential_version incremented
       ↓
All existing sessions revoked
       ↓
All refresh-token families revoked
       ↓
User authenticates again
```

The exact behavior should be documented in the security standard.

* * *

## 14\. Device Revocation Flow

When a recognized device is revoked:

```
user_devices.status = REVOKED
       ↓
Find ACTIVE sessions on device
       ↓
user_sessions.status = REVOKED
       ↓
Revoke refresh-token families
```

A revoked device should not retain an active session.

* * *

## 15\. Normal Logout

Normal logout should:

```
Validate authenticated session
       ↓
Set session status = LOGGED_OUT
       ↓
Set logged_out_at
       ↓
Revoke active refresh-token family
       ↓
Audit logout
```

The `user_devices` record remains.

This lets the device remain known historically even though it has no active session.

* * *

## 16\. Logout From Another Device

As per our current requirement, the user should be able to view other logged-in devices and terminate one.

Example:

```
Current:
Office Laptop

Other:
iPad
```

Selecting:

```
Log out iPad
```

should:

```
Resolve target session
       ↓
Verify target session belongs to current user
       ↓
Revoke target session
       ↓
Revoke target refresh-token family
       ↓
Audit session revocation
```

Never trust only a submitted `session_id`; ownership must be verified server-side.

* * *

## 17\. Logout All Other Devices

Conceptually:

```
Current session:
S1

Active sessions:
S1
S2
S3
S4

User selects:
Log out all other devices
```

Result:

```
S1 → ACTIVE
S2 → REVOKED
S3 → REVOKED
S4 → REVOKED
```

Associated refresh-token families for `S2`, `S3`, and `S4` must be revoked.

### 17a. Logout All Sessions — every ACTIVE session of the user, including the current one, becomes REVOKED with revoke\_reason = USER\_LOGOUT\_ALL\_SESSIONS, and their refresh-token families are revoked with the same reason. Recognized devices are not revoked. One LOGOUT\_ALL\_SESSIONS audit event with bounded counts is published. After an explicitly requested Logout All Other Sessions, the surviving current session may be renewed after commit (3.5.1.0 D6).

* * *

## 18\. Idle Session Timeout

`idle_expires_at` supports inactivity-based expiry.

Example:

```
Last meaningful activity:
10:00

Configured idle timeout:
30 minutes

idle_expires_at:
10:30
```

If no permitted activity occurs before:

```
10:30
```

the session should no longer be considered valid.

When qualifying activity occurs:

```
last_activity_at
```

and potentially:

```
idle_expires_at
```

may be advanced according to policy.

* * *

## 19\. Absolute Session Timeout

`absolute_expires_at` provides a hard maximum lifetime.

Example:

```
Session started:
08 Sep 2026 09:00

Maximum session lifetime:
24 hours

absolute_expires_at:
09 Sep 2026 09:00
```

Even if the user remains active:

```
Session must expire no later than 09 Sep 09:00
```

This prevents sliding idle timeouts from keeping a session alive indefinitely.

* * *

## 20\. Idle vs Absolute Expiry

Both controls serve different purposes:

```
Idle expiry:
How long can the user be inactive?

Absolute expiry:
How long can this authentication session exist at most?
```

Session validity should satisfy both.

Conceptually:

```
Current time
   <
idle_expires_at
AND
Current time
   <
absolute_expires_at
```

where an idle timeout is configured.

* * *

## 21\. Access Token Relationship

We do not need to store every access token in SQL.

The access token should primarily represent the authenticated Identity/session context.

Recommended conceptual claims include:

```text
sub = user_id
sid = session_id
jti = token identifier
iat = issued_at
exp = expiry
iss = issuer
aud = audience
```

Additional stable authentication-context claims may be included where justified.

The access token should **not be treated as the authoritative source of dynamic Authorization state**.

In particular, avoid embedding the complete set of:

```
roles
permissions
tenant permissions
region permissions
branch permissions
```

into the JWT as the sole authorization source.

A user may have:

```
Multiple roles
+
Multiple scopes
+
Authorization assignments that can change
while the session remains active
```

For example:

```
User U100

Role Assignment 1:
BANK_BOARD_DIRECTOR
Tenant = BANK_A

Role Assignment 2:
BANK_REGIONAL_MANAGER
Tenant = BANK_A
Region = WEST
```

Therefore:

```
Identity Access Token
        ↓
Establishes authenticated principal

Authorization Module
        ↓
Resolves current effective roles,
permissions and scopes
```

The `sid` claim allows backend security components to resolve the server-controlled session state where required.

If the application later introduces an "active tenant" or "active organizational context" claim, it must be treated as context only and must never replace backend Authorization validation.

* * *

## 22\. Refresh Token Relationship

The relationship is:

```
user_sessions
      │
      │ 1
      ▼
refresh_tokens
     0..N
```

Each session gets its own refresh-token family.

Example:

```
Session A
    └── Refresh Family A

Session B
    └── Refresh Family B
```

This enables independent device/session revocation.

* * *

## 23\. Session Revocation vs Access Token Lifetime

Because access tokens may be self-contained JWTs, revoking the SQL session does not automatically make an already-issued JWT disappear.

Therefore our design should combine:

```
Short-lived access tokens
+
Server-controlled refresh tokens
+
Session revocation
```

For highly sensitive endpoints, we may additionally check session state server-side.

The exact balance between fully stateless JWT validation and real-time session introspection should be documented in our authentication architecture.

Authorization changes do not normally require revoking the authenticated session.

For example:

```text
BANK_HR_HEAD currently has USER.DELETE
        ↓
Super Admin removes USER.DELETE
```

The user may remain authenticated:

```
user_sessions.status = ACTIVE
```

while the Authorization module immediately or within the configured authorization-cache window stops granting:

```
USER.DELETE
```

Therefore:

```
Authentication/session state
        ≠
Authorization state
```

A session should normally be revoked only when authentication/security state requires it, not simply because a role or permission changed.

If an Authorization change represents a security event requiring complete reauthentication, Authorization may explicitly request session revocation through the appropriate Identity interface.

* * *

## 24\. Recommended Access Token Lifetime

For a banking platform, access tokens should be relatively short lived.

A typical architecture might use:

```
5–15 minutes
```

but the exact value should be security-policy driven.

Short access-token lifetime reduces the window between:

```
Session revoked
```

and:

```
Previously issued access token naturally expires
```

* * *

## 25\. Session Activity Tracking

`last_activity_at` should represent meaningful authenticated activity.

We should avoid updating it on every trivial request if that creates excessive database writes.

Possible approaches include:

```
Update only when last activity is older than N minutes

Update asynchronously

Use cache and periodically persist

Track only relevant application requests
```

The implementation should balance:

```
Security accuracy
vs
Database write volume
```

* * *

## 26\. Last IP Address

`last_ip_address` can help identify: It is initialized to the canonical login IP when the session is created. Afterwards only network observation under 3.5.1.I1 [[3.5.1.I1. Validate Authenticated Session Contract Specification]] may change it; activity renewal never writes it. The IP transition and its durable Audit outbox event follow that contract's atomicity and eligibility rules.

```
Network change
Potential suspicious activity
Security investigation
```

However, changing IP does not automatically mean compromise.

Legitimate reasons include:

```
Mobile network changes
VPN
Corporate proxy
Travel
ISP changes
```

IP should therefore be treated as a security signal, not a hard device identifier.

* * *

## 27\. Login Location

As per our current design, the login session may record:

```
Latitude
Longitude
Accuracy
Location source
Country
Region
City
```

This creates a durable snapshot of the context in which the session started.

The location should not later be overwritten merely because the user travels.

That is why the table uses:

```
login_latitude
login_longitude
```

rather than generic:

```
latitude
longitude
```

Historical activity after login belongs primarily in the audit trail.

* * *

## 28\. Location Trust

We should classify location sources.

Recommended values:

```
BROWSER
IP_GEO
NATIVE_GPS
NONE
```

Location is contextual evidence.

It must not be treated as authoritative proof that the user was physically at that location.

* * *

## 29\. Revoke Reason Values

Recommended initial values:

```
USER_LOGOUT_OTHER_DEVICE
USER_LOGOUT_ALL_OTHER_DEVICES
USER_LOGOUT_ALL_SESSIONS
USER_LOGOUT_ALL_DEVICES      (historical — retained for existing rows, never written)
PASSWORD_CHANGED
PASSWORD_RESET
DEVICE_REVOKED
ADMIN_REVOKED
SECURITY_POLICY
SUSPICIOUS_ACTIVITY
REFRESH_TOKEN_REUSE
ACCOUNT_SUSPENDED
ACCOUNT_DEACTIVATED
```

These are technical/security codes and should normally remain code constants with database constraints rather than metadata rows.

* * *

## 30\. Why Normal Logout Is Different From Revocation

Normal user logout:

```
status = LOGGED_OUT
logged_out_at != NULL
```

Forced security termination:

```
status = REVOKED
revoked_at != NULL
revoke_reason != NULL
```

Keeping them separate gives us much better audit and security visibility.

* * *

## 31\. Session Expiry Processing

As with MFA challenges, security logic must always evaluate expiry based on timestamps.

Do not rely only on a background job changing:

```
ACTIVE
```

to:

```
EXPIRED
```

A request arriving after `absolute_expires_at` must fail even if the DB row still temporarily says:

```
ACTIVE
```

A background job can later normalize state for operational/reporting purposes.

* * *

## 32\. Recommended Constraints

Credential version:

```
CHECK (credential_version >= 1);
```

Absolute expiry:

```
CHECK (absolute_expires_at > started_at);
```

Idle expiry where present:

```
CHECK (
    idle_expires_at IS NULL
    OR idle_expires_at > started_at
);
```

Login latitude:

```
CHECK (
    login_latitude IS NULL
    OR login_latitude BETWEEN -90 AND 90
);
```

Login longitude:

```
CHECK (
    login_longitude IS NULL
    OR login_longitude BETWEEN -180 AND 180
);
```

Logout consistency should be enforced through application logic and, where practical, DB constraints:

```
LOGGED_OUT
    → logged_out_at should exist

REVOKED
    → revoked_at should exist
```

* * *

## 33\. Recommended Indexes

Active sessions for a user:

```
CREATE INDEX IX_user_sessions_user_status
ON user_sessions(
    user_id,
    status
);
```

User/device sessions:

```
CREATE INDEX IX_user_sessions_user_device
ON user_sessions(
    user_id,
    device_id
);
```

Device session history:

```
CREATE INDEX IX_user_sessions_device_started
ON user_sessions(
    device_id,
    started_at DESC
);
```

Expiry processing:

```
CREATE INDEX IX_user_sessions_status_absolute_expiry
ON user_sessions(
    status,
    absolute_expires_at
);
```

Recent session activity:

```
CREATE INDEX IX_user_sessions_user_last_activity
ON user_sessions(
    user_id,
    last_activity_at DESC
);
```

Correlation lookup:

```
CREATE INDEX IX_user_sessions_correlation_id
ON user_sessions(correlation_id);
```

Final indexes should be validated against real query patterns.

* * *

## 34\. Audit Requirements

Session lifecycle events must be written to Cosmos DB.

Recommended events:

```
SESSION_CREATED

SESSION_AUTHENTICATED

SESSION_ACTIVITY_RECORDED

SESSION_LOGGED_OUT

SESSION_REVOKED

SESSION_EXPIRED

LOGOUT_OTHER_DEVICE

LOGOUT_ALL_OTHER_DEVICES

SESSION_REVOKED_PASSWORD_CHANGE

SESSION_REVOKED_PASSWORD_RESET

SESSION_REVOKED_DEVICE

SESSION_REVOKED_REFRESH_TOKEN_REUSE
```

Audit context may include:

```
session_id
user_id
device_id
credential_version
mfa_challenge_id
IP address
location
timestamp
correlation_id
revoke reason
actor
result
```

Never include:

```
Access token
Refresh token
Raw authentication credentials
```

SESSION\_REVOKED events name the session as resource (resource type USER\_SESSION). Bulk logout events carry counts, never session id lists (3.5.1.0, 15 October 2026).

* * *

## 35\. Security Classification

| Property | Classification |
| --- | --- |
| `session_id` | **Restricted / Security Identifier** |
| `user_id` | Internal |
| `device_id` | Confidential / Security |
| `status` | Confidential / Security |
| `authentication_method` | Internal / Security |
| `mfa_challenge_id` | Confidential / Security |
| `credential_version` | Confidential / Security |
| `started_at` | Confidential / Security |
| `last_activity_at` | Confidential / Security |
| `idle_expires_at` | Confidential / Security |
| `absolute_expires_at` | Confidential / Security |
| `login_ip_address` | PII / Confidential / Security |
| `last_ip_address` | PII / Confidential / Security |
| `login_latitude` | Sensitive Location Data |
| `login_longitude` | Sensitive Location Data |
| `location_accuracy_meters` | Sensitive Location Data |
| `location_source` | Internal / Security |
| `country_code` | Potential PII / Security |
| `region` | Potential PII / Security |
| `city` | Potential PII / Security |
| `logged_out_at` | Confidential / Security |
| `revoked_at` | Confidential / Security |
| `revoked_by` | Internal / Audit |
| `revoke_reason` | Confidential / Security |
| `correlation_id` | Internal / Observability |

* * *

## 36\. Developer Guidelines

### 36.1 Never create an authenticated session before MFA succeeds

Under our current authentication policy:

```
Password valid
    ≠
Authentication complete
```

A fully authenticated session should only exist after required MFA verification.

* * *

### 36.2 Never trust `session_id` submitted by the client without ownership checks

For actions such as:

```
Logout another device
```

the backend must verify:

```
target session belongs to authenticated user
```

or the caller has explicit administrative authorization.

* * *

### 36.3 Do not store refresh tokens directly in this table

Refresh tokens belong to:

```
refresh_tokens
```

This table owns the session, not individual token instances.

* * *

### 36.4 Do not store access tokens

Access tokens are short-lived signed artifacts and should normally not be persisted as session rows.

* * *

### 36.5 Session state must be server authoritative

The frontend may display:

```
Active
Logged out
Expired
```

but it must not decide these states.

The backend enforces session validity.

* * *

### 36.6 Session revocation must revoke refresh tokens

This is incomplete:

```
user_sessions.status = REVOKED
```

without also revoking the session's active refresh-token family.

* * *

### 36.7 Device revocation must revoke sessions

A revoked device must not retain active sessions.

* * *

### 36.8 Account suspension/deactivation must revoke sessions

When our user lifecycle transitions to a state that no longer permits access:

```
SUSPENDED
DEACTIVATED
```

all active sessions should be invalidated according to security policy.

* * *

### 36.9 Capture login IP server-side

Do not trust client-provided IP addresses.

* * *

### 36.10 Treat geolocation as contextual evidence

Location is valuable for:

```
Audit
Risk detection
Security alerts
```

but it should never be the sole authorization factor.

* * *

### 36.11 Use UTC for all timestamps

Use:

```
SYSUTCDATETIME()
```

where appropriate.

* * *

### 36.12 Do not physically delete normal session history

Prefer:

```
LOGGED_OUT
REVOKED
EXPIRED
```

rather than deleting historical rows.

Session history is valuable for security investigation.

Retention/purge should follow approved compliance/privacy policy.

* * *

### 36.13 Do not return exact location unnecessarily

For the normal "Your Devices" UI, return:

```
City
Region
Country
Last activity
Device/browser
```

rather than exact coordinates unless a justified security workflow requires them.

* * *

### 36.14 Session revocation should be idempotent

If the same revoke request is received twice, the second request should not corrupt state.

A session already:

```
REVOKED
```

can safely remain revoked.

* * *

### 36.15 Do not allow revoked sessions to become active again

A revoked session is terminal.

A user who authenticates again should receive:

```
New session_id
```

rather than reactivating the old row.

* * *

### 36.16 Do not allow logged-out sessions to reactivate

Similarly:

```
LOGGED_OUT
```

is terminal.

A new authentication creates a new session.

* * *

### 36.17 Do not update login-location snapshot after creation

`login_*` fields represent the authentication context at session creation.

Later network/location activity belongs in:

```
last_ip_address
audit_events
```

rather than rewriting the historical login context.

* * *

### 36.18 Avoid writing `last_activity_at` on every request blindly

We should design an efficient update strategy to prevent excessive SQL writes.

For example:

```
Update at most once every N minutes
```

while maintaining sufficient accuracy for security and user-device display.

* * *

### 36.19 Do not use `user_sessions` as an authorization store

Do not add:

```text
role_id
roles
permissions
permission_ids
tenant_permissions
authorization_scope
```

to `user_sessions`.

The session establishes:

```
Who authenticated?
Which session is this?
Which device established the session?
Under which credential/MFA context was it established?
Is the session still valid?
```

It does not establish:

```
What business operations can the user perform?
Where do those permissions apply?
```

Those decisions belong to the Authorization module.

* * *

### 36.20 Do not hard-code role checks from session or token claims

Avoid logic such as:

```
if (session.role === 'SUPER_ADMIN') {
  // allow
}
```

or:

```
if (token.roles.includes('BANK_HR_HEAD')) {
  // allow invitation
}
```

Business APIs should request an authorization decision from the centralized Authorization capability using the authenticated principal and resource context.

* * *

### 36.21 Permission changes should not require recreating the Identity session

Role/permission/scope changes should normally be reflected through Authorization state or cache invalidation without replacing the authenticated `user_sessions` record.

Identity session recreation should be required only when authentication/security policy requires fresh authentication.

* * *

## 37\. Entity Relationships

```
users
                           │
                           │ 1
                           ▼
                     user_devices
                       0..N
                           │
                           │ 1
                           ▼
                     user_sessions
                       0..N
                      /     \
                     /       \
                    ▼         ▼
           mfa_challenges   refresh_tokens
                                 0..N
```

More precisely, the authentication flow is:

```
users
  ↓
user_credentials
  ↓
mfa_challenges
  ↓
user_devices
  ↓
user_sessions
  ↓
refresh_tokens
```

Audit relationship:

```
user_sessions
      │
      └──────────────→ audit_events
```

Authorization integration:

```text
Identity Module

users
  ↓
user_sessions
  ↓
AuthenticatedPrincipal
        │
        │ user_id
        │ session_id
        │ device_id
        ▼

Authorization Module

user_role_assignments
        ↓
roles
        ↓
role_permissions
        ↓
permissions
        ↓
scope / policy evaluation
```

`user_sessions` is not a parent or owner of Authorization records.

The relationship is runtime/contextual:

```
Identity
    → proves the actor and session

Authorization
    → determines what that actor may do
```

* * *

## 38\. Multi-Device Example

```
User: Bank Director

Device A
Office Laptop
Windows 11 / Edge
    │
    └── Session S1
          Status: ACTIVE
          Login: Mumbai
          Last Active: 5 mins ago

Device B
iPad
iPadOS / Safari
    │
    └── Session S2
          Status: ACTIVE
          Login: Delhi
          Last Active: 2 hours ago

Device C
Old Desktop
Windows / Chrome
    │
    └── Session S3
          Status: REVOKED
          Reason: PASSWORD_CHANGED
```

This gives us the exact foundation required to present and manage logged-in devices securely.

* * *

## 39\. Entity Summary

```
Entity:
user_sessions

Purpose:
Maintain independent authenticated sessions across user devices.

Primary Key:
session_id

User:
user_id

Device:
device_id

Multiple Sessions per User:
Yes

Multiple Sessions per Device:
Yes, historically

Current Authentication Method:
PASSWORD_MFA

MFA Association:
Yes

Credential Version Captured:
Yes

Idle Timeout Supported:
Yes

Absolute Timeout Supported:
Yes

Login IP Stored:
Yes

Login Location Stored:
Where available

Last IP Stored:
Yes

Normal Logout Supported:
Yes

Forced Revocation Supported:
Yes

Logout Other Devices Supported:
Yes

Logout All Other Devices Supported:
Yes

Stores Access Token:
No

Stores Refresh Token:
No — refresh_tokens entity

Stores Roles:
No

Stores Permissions:
No

Stores Authorization Scope:
No

Authorization Evaluated By:
Authorization module

Authorization Changes Require New Session:
Normally No

Audit Required:
Yes

Audit Store:
Cosmos DB

Physical Delete:
Normally No
```

The core design principle is:

> `user_sessions` **represents one authenticated login context. It establishes who authenticated, from which device, and whether that authentication session remains valid. Roles, permissions, scopes, and business authorization remain independently owned by the Authorization module.**
