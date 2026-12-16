---
pageId: "65470465"
title: "3.6.1.7. Device Push Tokens"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-19T06:39:10.907Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/65470465/3.6.1.7.+Device+Push+Tokens"
parentId: "61931521"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.1. Identity & Authentication"]
modules: []
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.1.7. Device Push Tokens

|  |
| --- |

# Entity: `device_push_tokens`

## 1\. Entity Name

`device_push_tokens`

* * *

## 2\. Purpose

The `device_push_tokens` entity stores push-notification registration tokens associated with a recognized user device.

As per our current requirement, every supported device may register for Firebase Cloud Messaging (FCM) so the platform can send device-specific notifications.

Examples include:

```
New login detected

New device registered

Password changed

Security alert

Session revoked

Bank onboarding notification

Upload processing notification

Dashboard / KPI notification
```

A device may receive a new push token over time because push-provider tokens can rotate, expire, or become invalid.

Therefore, push tokens should not be stored directly in:

```
user_devices
```

Instead, the relationship should be:

```
user_devices
    │
    └── device_push_tokens
```

This keeps device identity separate from notification-delivery credentials.

* * *

## 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `push_token_id` | `UNIQUEIDENTIFIER` | 16 bytes | Yes | No | — | Yes | No | `NEWSEQUENTIALID()` | Immutable identifier for the push-token registration |
| `device_id` | `UNIQUEIDENTIFIER` | 16 bytes | No | No | `user_devices.device_id` | No | No | — | Device/application installation associated with this token |
| `provider` | `VARCHAR` | 20 | No | No | — | No | No | `FCM` | Push-notification provider |
| `token_ciphertext` | `VARBINARY(MAX)` | Variable | No | No | — | No | No | — | Encrypted push token required for sending notifications |
| `token_hash` | `VARBINARY` | 32 bytes | No | No | — | Yes | No | — | SHA-256 or equivalent hash used for token lookup/deduplication without exposing plaintext |
| `status` | `VARCHAR` | 20 | No | No | — | No | No | `ACTIVE` | Current token lifecycle status |
| `registered_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when token was first registered |
| `last_refreshed_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the token was last refreshed/reconfirmed |
| `last_used_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the platform last attempted/succeeded sending using this token |
| `invalidated_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the token was marked invalid |
| `revoked_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp when the token was explicitly revoked |
| `failure_count` | `INT` | 4 bytes | No | No | — | No | No | `0` | Consecutive delivery/registration failures associated with the token |
| `last_failure_at` | `DATETIME2(3)` | — | No | No | — | No | Yes | `NULL` | UTC timestamp of the latest token-related failure |
| `last_failure_code` | `VARCHAR` | 100 | No | No | — | No | Yes | `NULL` | Provider/internal reason code for the latest failure |
| `created_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp when the row was created |
| `updated_at` | `DATETIME2(3)` | — | No | No | — | No | No | `SYSUTCDATETIME()` | UTC timestamp of the latest update |
| `row_version` | `ROWVERSION` | 8 bytes | No | No | — | Yes | No | Database generated | Optimistic concurrency token |

* * *

## 4\. Example Records

> Real FCM registration tokens should never be copied into documentation, logs, screenshots, or tickets.

| push\_token\_id | device\_id | provider | token\_ciphertext | token\_hash | status | registered\_at | last\_refreshed\_at | last\_used\_at | failure\_count |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PT100...0001` | `D100...0001` | `FCM` | `<ENCRYPTED_TOKEN>` | `<TOKEN_HASH>` | `ACTIVE` | `2026-09-01 08:00:00.000` | `2026-09-08 06:30:11.220` | `2026-09-08 07:15:42.100` | 0 |
| `PT100...0002` | `D100...0002` | `FCM` | `<ENCRYPTED_TOKEN>` | `<TOKEN_HASH>` | `ACTIVE` | `2026-09-03 10:20:15.410` | `2026-09-07 13:12:40.015` | `2026-09-07 14:01:03.212` | 0 |
| `PT100...0003` | `D100...0003` | `FCM` | `<ENCRYPTED_TOKEN>` | `<TOKEN_HASH>` | `INVALID` | `2026-08-20 05:40:03.150` | `2026-08-28 09:32:01.002` | `2026-08-29 06:22:10.002` | 3 |
| `PT100...0004` | `D200...0001` | `FCM` | `<ENCRYPTED_TOKEN>` | `<TOKEN_HASH>` | `REVOKED` | `2026-07-01 07:15:20.000` | `2026-07-10 08:00:12.210` | `2026-07-10 08:05:14.110` | 0 |

* * *

## 5\. Recommended Provider Values

As per our current design:

```
FCM
```

If we later support provider-specific native delivery directly, possible values may include:

```
FCM
APNS
WEB_PUSH
```

If all push delivery is routed through Firebase, `FCM` alone may remain sufficient.

* * *

## 6\. Recommended Status Values

```
ACTIVE
INVALID
REVOKED
SUPERSEDED
```

### `ACTIVE`

Token is currently eligible for notification delivery.

### `INVALID`

Push provider has indicated that the token is no longer valid.

Examples:

```
App uninstalled

Token expired

Registration removed

Provider reports invalid token
```

### `REVOKED`

Token has been intentionally disabled by our platform.

Examples:

```
Device revoked

User logout policy

Security action

Notification registration removed
```

### `SUPERSEDED`

A newer token has replaced this token for the same device/application installation.

* * *

## 7\. Why We Store the Token Encrypted

Unlike:

```
Refresh tokens
Invitation tokens
Password-reset tokens
```

a push-notification token cannot be stored only as a hash.

The platform must be able to send the actual token to the notification provider.

Therefore:

```
Push Token
    ↓
Encrypt
    ↓
token_ciphertext
```

must be stored.

At send time:

```
token_ciphertext
    ↓
Decrypt securely
    ↓
Send to FCM
```

* * *

## 8\. Why We Also Store `token_hash`

If we only stored encrypted values, checking whether the same token already exists could be awkward because encryption may use randomized IVs/nonces.

Therefore we also store:

```
token_hash
```

Conceptually:

```
FCM Token
   ├── Encrypt → token_ciphertext
   └── SHA-256 → token_hash
```

This allows:

```
Duplicate detection
Token lookup
Uniqueness enforcement
```

without exposing the plaintext token.

* * *

## 9\. Encryption Key Management

The encryption key must not be stored in SQL.

Recommended:

```
Azure Key Vault
```

or another approved centralized key-management service.

Conceptually:

```
Application
    ↓
Managed Identity
    ↓
Azure Key Vault
    ↓
Encryption Key
```

The database should contain only:

```
Encrypted token
```

not the key required to decrypt it.

* * *

## 10\. Token Registration Flow

Typical registration flow:

```
User logs in / app starts
      ↓
Client requests push permission
      ↓
FCM returns registration token
      ↓
Client sends token + device context to backend
      ↓
Backend authenticates user/session
      ↓
Resolve user_devices.device_id
      ↓
Hash token
      ↓
Check whether token already exists
      ↓
Encrypt token
      ↓
Create/update device_push_tokens
      ↓
Audit registration event
```

* * *

## 11\. Token Refresh Flow

FCM tokens may rotate.

Example:

```
Existing Token A
      ↓
FCM issues Token B
      ↓
Client receives token-refresh event
      ↓
Backend receives Token B
      ↓
Register Token B
      ↓
Token A → SUPERSEDED / INVALID
      ↓
Token B → ACTIVE
```

As per our design, the client should notify the backend whenever the push provider issues a new token.

* * *

## 12\. Multiple Tokens per Device

A device may have multiple historical push-token records.

Example:

```
Device A
   │
   ├── Token 1 → SUPERSEDED
   ├── Token 2 → INVALID
   └── Token 3 → ACTIVE
```

This provides historical traceability without overwriting previous security/notification state.

We should normally allow only the appropriate current active token(s) per provider/device context.

* * *

## 13\. Device Relationship

The relationship is:

```
user_devices
     │
     │ 1
     ▼
device_push_tokens
     0..N
```

A device can exist without push notifications.

For example:

```
Desktop browser
Push permission declined
```

is still a valid device.

Therefore:

```
user_devices
```

must not depend on a push token existing.

* * *

## 14\. User Relationship

The user relationship is indirect:

```
users
  ↓
user_devices
  ↓
device_push_tokens
```

We do not need to duplicate:

```
user_id
```

inside `device_push_tokens` unless a future performance requirement justifies denormalization.

The owning user can be determined through `device_id`.

* * *

## 15\. Device Revocation Integration

When:

```
user_devices.status = REVOKED
```

we should normally also:

```
Mark active push tokens as REVOKED
```

because the platform should no longer send device-specific notifications to a device that has been explicitly removed for security reasons.

Flow:

```
Device revoked
     ↓
Sessions revoked
     ↓
Refresh-token families revoked
     ↓
Push tokens revoked
```

* * *

## 16\. Logout Integration

Whether a normal logout should revoke the push token depends on our notification model.

We should distinguish:

```
Authentication session
```

from:

```
Device notification registration
```

If the user logs out but we still want to send permitted logged-out-device notifications, the token may remain active.

If security/product policy requires no notifications after logout, it may be revoked.

Therefore:

> **Do not automatically couple normal session logout with push-token deletion unless our notification policy explicitly requires it.**

A device revocation is different and should generally disable push delivery.

* * *

## 17\. Password Change Integration

Password change alone should not normally invalidate the Firebase token.

However, if the user selects:

```
Log out all other devices
```

our security workflow may:

```
Revoke other sessions
Revoke refresh tokens
```

Push tokens may remain registered unless our security policy explicitly says that removed/revoked devices should stop receiving notifications.

If the device itself is revoked, then the push token should also be revoked.

* * *

## 18\. Notification Sending Flow

Conceptually:

```
Notification created
      ↓
Determine target user/device(s)
      ↓
Find ACTIVE devices
      ↓
Find ACTIVE push token(s)
      ↓
Decrypt token
      ↓
Send to FCM
      ↓
Provider response
      ↓
Update delivery/token state
```

If FCM reports that the token is invalid:

```
status = INVALID
invalidated_at = current UTC
```

The token should not continue receiving repeated delivery attempts.

* * *

## 19\. Token Failure Handling

`failure_count` should represent consecutive token-level failures where useful.

Example:

```
Send attempt
   ↓
Temporary provider error
   ↓
failure_count = 1
```

A later success may reset:

```
failure_count = 0
```

Permanent provider errors should result in:

```
status = INVALID
```

rather than repeatedly retrying indefinitely.

* * *

## 20\. Permanent vs Temporary Failure

We should distinguish:

```
Temporary failure
```

from:

```
Permanent token failure
```

Temporary examples:

```
Provider timeout
Transient network error
Rate limit
```

Permanent examples:

```
Unregistered token
Invalid registration token
App installation removed
```

Permanent errors should normally invalidate the token.

* * *

## 21\. `last_failure_code`

`last_failure_code` should store a normalized internal/provider reason code.

Examples:

```
FCM_UNREGISTERED
FCM_INVALID_ARGUMENT
FCM_RATE_LIMITED
PROVIDER_TIMEOUT
```

Avoid storing large raw provider error payloads directly in this column.

Detailed operational diagnostics belong in logs/telemetry where appropriate.

* * *

## 22\. Push Token Security

A push token is not equivalent to a password or refresh token, but it is still security-sensitive.

If exposed, an attacker may potentially:

```
Target a device
Infer application/device relationships
Abuse notification infrastructure under some circumstances
```

Therefore it should not be:

```
Logged
Returned through normal APIs
Shown in admin screens
Stored in plaintext
Included in analytics
Included in audit events
```

* * *

## 23\. Token Registration Authentication

The backend must only register a push token after validating the authenticated user/session.

Do not allow an unauthenticated request to submit:

```
device_id
+
FCM token
```

and bind it arbitrarily.

The backend must verify:

```
Session belongs to user
Device belongs to user
Push token is being registered for that device
```

* * *

## 24\. Token Reassignment

If the same token hash is unexpectedly presented for a different user's device, we should treat that carefully.

Possible causes:

```
Application reinstall/account switching
Client implementation issue
Token lifecycle behavior
Potential abuse
```

Rather than silently associating one token with multiple users/devices, the registration flow should follow explicit reassignment rules and create an audit/security event where appropriate.

* * *

## 25\. Recommended Constraints

Token hash uniqueness:

```
CREATE UNIQUE INDEX UX_device_push_tokens_token_hash
ON device_push_tokens(token_hash);
```

Failure count:

```
CHECK (failure_count >= 0)
```

Timestamp consistency where applicable:

```
CHECK (
    invalidated_at IS NULL
    OR invalidated_at >= registered_at
);
```

```
CHECK (
    revoked_at IS NULL
    OR revoked_at >= registered_at
);
```

* * *

## 26\. Recommended Indexes

Device token lookup:

```
CREATE INDEX IX_device_push_tokens_device_id
ON device_push_tokens(device_id);
```

Active token lookup:

```
CREATE INDEX IX_device_push_tokens_device_status
ON device_push_tokens(
    device_id,
    status
);
```

Provider/status lookup where useful:

```
CREATE INDEX IX_device_push_tokens_provider_status
ON device_push_tokens(
    provider,
    status
);
```

Unique hash lookup:

```
CREATE UNIQUE INDEX UX_device_push_tokens_token_hash
ON device_push_tokens(token_hash);
```

Final indexes should be reviewed against actual notification query patterns.

* * *

## 27\. Audit Requirements

Important push-registration events should be written to Cosmos DB.

Recommended events:

```
PUSH_TOKEN_REGISTERED

PUSH_TOKEN_REFRESHED

PUSH_TOKEN_SUPERSEDED

PUSH_TOKEN_INVALIDATED

PUSH_TOKEN_REVOKED

PUSH_NOTIFICATION_DELIVERY_FAILED
```

Audit context may include:

```
user_id
device_id
push_token_id
provider
event timestamp
session_id
correlation_id
result
failure reason
```

Audit must never contain:

```
Raw push token
Encrypted token value
Token hash
Encryption key
```

The audit record only needs to identify the `push_token_id`.

* * *

## 28\. Security Classification

| Property | Classification |
| --- | --- |
| `push_token_id` | Internal / Security |
| `device_id` | Internal / Security |
| `provider` | Internal |
| `token_ciphertext` | **Restricted / Security Credential** |
| `token_hash` | Restricted / Security |
| `status` | Confidential / Security |
| `registered_at` | Internal / Audit |
| `last_refreshed_at` | Internal / Security |
| `last_used_at` | Confidential / Security |
| `invalidated_at` | Confidential / Security |
| `revoked_at` | Confidential / Security |
| `failure_count` | Internal / Operational |
| `last_failure_at` | Internal / Operational |
| `last_failure_code` | Internal / Operational |
| `created_at` | Internal / Audit |
| `updated_at` | Internal |

* * *

## 29\. Developer Guidelines

### 29.1 Never store the push token in plaintext

Store:

```
Encrypted token
+
Hash
```

not:

```
Raw FCM token
```

* * *

### 29.2 Never log push tokens

Push tokens must be redacted from:

```
Application logs
Application Insights
OpenTelemetry
Exception logs
Audit events
HTTP request logging
```

Be careful with logging entire request bodies during device registration.

* * *

### 29.3 Do not expose token values through APIs

The frontend does not need to retrieve previously stored push tokens from the backend.

Normal APIs should expose only registration state if required.

* * *

### 29.4 Use approved authenticated encryption

Token encryption should use an approved authenticated encryption approach and centralized key management.

Do not invent application-specific encryption.

* * *

### 29.5 Keep encryption keys outside SQL

Use:

```
Azure Key Vault
```

or the approved platform key-management solution.

* * *

### 29.6 Do not assume FCM tokens are permanent

Client applications must support token refresh and re-registration.

The backend must support multiple historical token records.

* * *

### 29.7 Do not continuously retry permanently invalid tokens

Once the provider confirms a token is permanently invalid:

```
status = INVALID
```

and exclude it from future notification sends.

* * *

### 29.8 Validate device ownership

Before registering or replacing a token, verify:

```
device_id belongs to authenticated user
```

server-side.

* * *

### 29.9 Do not physically delete normal token history

Use:

```
ACTIVE
INVALID
REVOKED
SUPERSEDED
```

for normal lifecycle changes.

Retention/purge should follow approved data-retention policy.

* * *

### 29.10 Use UTC timestamps

All timestamps must use UTC.

Prefer:

```
SYSUTCDATETIME()
```

where database-generated values are appropriate.

* * *

### 29.11 Token lookup should use the hash

When checking whether a submitted token already exists:

```
Hash submitted token
      ↓
Lookup token_hash
```

Do not decrypt every stored token and compare plaintext values.

* * *

### 29.12 Decrypt only when required for delivery

The token normally needs decryption only when sending to the provider.

Avoid unnecessary decryption during:

```
Listing
Searching
Auditing
Administration
```

* * *

### 29.13 Keep provider failures normalized

Provider-specific errors should be translated into controlled internal codes where practical.

This avoids tightly coupling business/security logic to raw FCM response strings.

* * *

### 29.14 Push notification is not an authentication mechanism by default

Unless we later explicitly implement push-based MFA:

```
Possession of an FCM token
```

must not be treated as proof that the user is authenticated.

In our current design, push registration is for notification delivery.

* * *

## 30\. Entity Relationships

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
                 device_push_tokens
                       0..N
```

Related lifecycle:

```
user_sessions
      │
      └── authenticated device context
                  │
                  ▼
             user_devices
                  │
                  ▼
         device_push_tokens
```

Audit:

```
device_push_tokens
        │
        └──────────────→ audit_events
```

* * *

## 31\. Device Push Token Example

```
User:
Bank Director

Device:
iPad / Safari

device_id:
D100

Push Registration #1
--------------------
FCM Token:
Token A

Status:
SUPERSEDED

Push Registration #2
--------------------
FCM Token:
Token B

Status:
INVALID

Push Registration #3
--------------------
FCM Token:
Token C

Status:
ACTIVE
```

Only Token C should normally be used for future push delivery.

* * *

## 32\. Entity Summary

```
Entity:
device_push_tokens

Purpose:
Maintain secure push-notification registrations
for recognized user devices.

Primary Key:
push_token_id

Device:
device_id

Initial Provider:
FCM

Raw Push Token Stored:
No

Encrypted Token Stored:
Yes

Token Hash Stored:
Yes

Why Encryption:
Actual token is required for notification delivery

Why Hash:
Lookup and deduplication without decryption

Multiple Historical Tokens per Device:
Yes

Token Rotation Supported:
Yes

Invalidation Supported:
Yes

Revocation Supported:
Yes

Device Revocation Integration:
Yes

Audit Required:
Yes

Audit Store:
Cosmos DB

Physical Delete:
Normally No
```

The core design principle is:

> `device_push_tokens` **owns the lifecycle of notification-delivery credentials for a device. The token is encrypted because the platform must use it, hashed because we need safe lookup and deduplication, and kept separate from device identity because push-provider tokens can rotate independently.**

## Amendment 2026-11-19: Web Push registration (3.5.1.30, 3.5.1.31)

Approved 2026-11-19. Where earlier sections differ, this amendment governs.

- **Section 5, provider values:** `FCM` only. Web Push is delivered through Firebase, so `WEB_PUSH` and `APNS` are not added. The registration API never accepts a provider from the client.

- **Section 10, registration flow:** 3.5.1.30 Register Push Token (`POST /api/v1/identity/devices/current/push-token`). The device is the authenticated session's device and must have platform type WEB. The client never sends a device id.

- **Sections 11 and 12, rotation and multiple tokens:** registering a token supersedes the device's other ACTIVE tokens (status SUPERSEDED), so a device has at most one ACTIVE token.

- **One row per token:** `token_hash` is unique over all history, so a token seen again reuses its row. Same device: set ACTIVE and clear `invalidated_at`, `revoked_at`, `failure_count`, `last_failure_at` and `last_failure_code`. A token presented for another device is re-bound to the new device and re-encrypted for it (the ciphertext is bound to the device id as associated data).

- **Section 16, logout integration (decision):** Logout Current Session, Logout All Other Sessions, Logout All Sessions, Revoke Session and session expiry do not revoke push tokens. Only Revoke Device (section 15) does. A frontend that wants pushes to stop at an explicit logout calls 3.5.1.31 Unregister Push Token before logging out.

- **Section 24, reassignment (decision):** a token seen on another device (same or another user) is re-bound in place and audited as `PUSH_TOKEN_REASSIGNED`; it is neither duplicated nor refused.

- **Section 27, audit events:** adds `PUSH_TOKEN_REASSIGNED` (previous device id in metadata). The API-driven events are PUSH\_TOKEN\_REGISTERED, PUSH\_TOKEN\_REFRESHED, PUSH\_TOKEN\_SUPERSEDED, PUSH\_TOKEN\_REASSIGNED and PUSH\_TOKEN\_REVOKED; PUSH\_TOKEN\_INVALIDATED stays with the sender's invalid-token feedback.

- **Removal:** 3.5.1.31 Unregister Push Token (`DELETE /api/v1/identity/devices/current/push-token`) revokes every ACTIVE token of the session's device. No schema change is needed for any of this.
