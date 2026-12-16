---
pageId: "84901891"
title: "3.6.9.2. Notification Type Channels"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-16T02:02:56.435Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/84901891/3.6.9.2.+Notification+Type+Channels"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.2. Notification Type Channels

|  |
| --- |

# Entity: `notification_type_channels`

# 1\. Entity Name

`notification_type_channels`

* * *

# 2\. Purpose

The `notification_type_channels` entity defines which delivery channels are supported for a specific notification type.

It answers:

```text
Through which channels may this notification type be delivered?
```

Examples:

```
LOGIN_OTP
    → EMAIL

USER_WELCOME
    → EMAIL
    → PUSH
    → IN_APP

REPORT_READY
    → EMAIL
    → PUSH
    → IN_APP

SYSTEM_MAINTENANCE
    → EMAIL
    → PUSH
    → IN_APP
```

Future channels may include:

```
SMS

WHATSAPP
```

without requiring any schema change to:

```
notification_types
```

The entity separates:

```
WHAT notification exists
```

from:

```
HOW that notification may be delivered
```

Conceptually:

```
notification_types
        ↓
REPORT_READY
        ↓
notification_type_channels
        ├── EMAIL
        ├── PUSH
        └── IN_APP
```

Actual channel- and locale-specific content remains in:

```
notification_templates
```

Conceptually:

```
REPORT_READY
        ↓
notification_type_channels
        │
        ├── EMAIL
        │      ↓
        │   notification_templates
        │      └── en-IN
        │
        ├── PUSH
        │      ↓
        │   notification_templates
        │      └── en-IN
        │
        └── IN_APP
               ↓
            notification_templates
               └── en-IN
```

This externalized model allows the platform to add:

```
SMS

WHATSAPP

Future Channels
```

without adding new boolean columns to the notification type.

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `notification_type_channel_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier for the notification-type/channel mapping |
| `notification_type_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | No | — | References `notification_types.notification_type_id` |
| `channel` | `NVARCHAR` | 30 | No | No | No | No | No | — | Delivery channel supported by the notification type |
| `is_mandatory` | `BIT` | — | No | No | No | No | No | `0` | Indicates whether this specific channel may be disabled by user preference |
| `is_default` | `BIT` | — | No | No | No | No | No | `1` | Indicates whether this channel should normally be selected when no explicit channel list is supplied |
| `status` | `NVARCHAR` | 20 | No | No | No | No | No | `ACTIVE` | Lifecycle status of this notification-type/channel mapping |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp when the mapping was created |
| `created_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for creation where applicable |
| `updated_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp of latest modification |
| `updated_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for latest modification where applicable |
| `row_version` | `ROWVERSION` | — | No | No | No | No | No | Auto | Optimistic concurrency token |

`*` `created_by` / `updated_by` may reference Identity `users.user_id` logically or through the platform's standard actor-reference convention.

Since notification-type/channel mappings are initially system-managed rather than administrator-created, these fields may commonly be:

```
NULL / SYSTEM
```

for seeded records.

* * *

# 4\. Example Records

| Notification Type | Channel | is\_mandatory | is\_default | status |
| --- | --- | --- | --- | --- |
| `USER_INVITATION` | `EMAIL` | 1 | 1 | `ACTIVE` |
| `USER_WELCOME` | `EMAIL` | 1 | 1 | `ACTIVE` |
| `USER_WELCOME` | `PUSH` | 0 | 1 | `ACTIVE` |
| `USER_WELCOME` | `IN_APP` | 0 | 1 | `ACTIVE` |
| `LOGIN_OTP` | `EMAIL` | 1 | 1 | `ACTIVE` |
| `PASSWORD_RESET` | `EMAIL` | 1 | 1 | `ACTIVE` |
| `APPROVAL_REQUESTED` | `EMAIL` | 0 | 1 | `ACTIVE` |
| `APPROVAL_REQUESTED` | `PUSH` | 0 | 1 | `ACTIVE` |
| `APPROVAL_REQUESTED` | `IN_APP` | 0 | 1 | `ACTIVE` |
| `REPORT_READY` | `EMAIL` | 0 | 1 | `ACTIVE` |
| `REPORT_READY` | `PUSH` | 0 | 1 | `ACTIVE` |
| `REPORT_READY` | `IN_APP` | 0 | 1 | `ACTIVE` |
| `SYSTEM_MAINTENANCE` | `EMAIL` | 1 | 1 | `ACTIVE` |
| `SYSTEM_MAINTENANCE` | `PUSH` | 0 | 1 | `ACTIVE` |
| `SYSTEM_MAINTENANCE` | `IN_APP` | 1 | 1 | `ACTIVE` |
| `MARKETING_CAMPAIGN` | `EMAIL` | 0 | 1 | `ACTIVE` |
| `MARKETING_CAMPAIGN` | `PUSH` | 0 | 0 | `ACTIVE` |
| `MARKETING_CAMPAIGN` | `IN_APP` | 0 | 1 | `ACTIVE` |

* * *

# 5\. Allowed Channel Values

Initial values:

```
EMAIL

PUSH

IN_APP
```

Future values may include:

```
SMS

WHATSAPP
```

The values should be defined through the Notification module code constant:

```
NOTIFICATION_CHANNEL
```

Conceptually:

```
NOTIFICATION_CHANNEL.EMAIL

NOTIFICATION_CHANNEL.PUSH

NOTIFICATION_CHANNEL.IN_APP

NOTIFICATION_CHANNEL.SMS

NOTIFICATION_CHANNEL.WHATSAPP
```

Only channels implemented and enabled by the platform may be used in active mappings.

* * *

# 6\. Channel Extensibility

The schema must not change when a new delivery channel is introduced.

For example, introducing:

```
WHATSAPP
```

should require:

```
Add WHATSAPP to NOTIFICATION_CHANNEL

Implement WhatsApp provider integration

Add notification_type_channels mappings

Add applicable notification_templates

Configure runtime settings/secrets
```

It must **not** require changes such as:

```sql
ALTER TABLE notification_types
ADD supports_whatsapp BIT
```

The same model should support future channels beyond the currently planned set.

* * *

# 7\. Type-Level and Channel-Level Mandatory Policy

Mandatory notification behavior exists at two levels.

## Notification-Type Mandatory Policy

Defined by:

```
notification_types.is_mandatory
```

It answers:

```
May this notification itself be completely suppressed?
```

Example:

```
LOGIN_OTP
    → is_mandatory = true
```

The notification must be delivered through the required channel policy.

* * *

## Channel Mandatory Policy

Defined by:

```
notification_type_channels.is_mandatory
```

It answers:

```
May the user disable this specific channel?
```

Example:

```
SECURITY_ALERT

EMAIL
    → mandatory = true

PUSH
    → mandatory = false

IN_APP
    → mandatory = true
```

A user may therefore disable PUSH for the security alert while EMAIL and IN\_APP remain mandatory.

* * *

# 8\. Mandatory Channel Behavior

If:

```
is_mandatory = 1
```

the user's notification preference must not suppress this channel.

Example:

```
LOGIN_OTP
    +
EMAIL
    +
is_mandatory = true
```

If the user's preference says:

```
EMAIL = DISABLED
```

the result remains:

```
LOGIN_OTP
    ↓
EMAIL delivery created
```

because this channel is mandatory for this notification type.

* * *

# 9\. Optional Channel Behavior

If:

```
is_mandatory = 0
```

the applicable user preference may suppress delivery through this channel.

Example:

```
REPORT_READY
    +
PUSH
    +
is_mandatory = false
```

User preference:

```
REPORT_READY / PUSH = DISABLED
```

Result:

```
No PUSH delivery created
```

Other enabled channels may still proceed.

For example:

```
EMAIL
    → ENABLED

PUSH
    → DISABLED

IN_APP
    → ENABLED
```

results in:

```
EMAIL delivery

IN_APP delivery
```

* * *

# 10\. Default Channel Behavior

`is_default` controls whether this channel should normally participate when the notification request does not explicitly specify channels.

Example:

```
REPORT_READY

EMAIL
    → is_default = true

PUSH
    → is_default = true

IN_APP
    → is_default = true
```

If the caller requests:

```
REPORT_READY
```

without specifying channels:

```
Resolve active default channels
        ↓
EMAIL
PUSH
IN_APP
        ↓
Apply mandatory policy
        ↓
Apply user preferences
        ↓
Create eligible deliveries
```

* * *

# 11\. Non-Default Channel Behavior

A supported channel may have:

```
is_default = 0
```

Example:

```
MARKETING_CAMPAIGN

EMAIL
    → default = true

PUSH
    → default = false

IN_APP
    → default = true
```

This means PUSH is supported but is not automatically selected.

It may still be used if the notification request explicitly requests:

```
PUSH
```

and all applicable policy and preference checks pass.

* * *

# 12\. Explicit Channel Selection

A caller may request one or more channels explicitly.

Example:

```
APPROVAL_REQUESTED
```

supports:

```
EMAIL

PUSH

IN_APP
```

Caller requests:

```
PUSH

IN_APP
```

Notifications should validate each requested channel against:

```
notification_type_channels
```

and require:

```
status = ACTIVE
```

If the caller requests:

```
SMS
```

but no active mapping exists:

```
Reject notification request
```

The Notification module should not silently substitute another channel unless an explicit fallback policy is introduced in future.

**Mandatory-channel rule (approved 2026-10-15).**

When a trusted request names channels and omits an ACTIVE mandatory channel of the type, the resolver adds that mandatory channel. It does not reject the request **for that omission**. This is the only relaxation. Every other rule still applies and still rejects or fails as specified:

- invalid channel or type validation (a requested channel with no active mapping is rejected, 3.6.9.2 §12);

- scheduling restrictions;

- priority caps;

- secret-payload rules;

- recipient eligibility.

A mandatory path that is broken (the mapping is INACTIVE, the channel is disabled in the environment, or a mandatory type has no ACTIVE mandatory mapping) is a FAILED delivery with `CHANNEL_NOT_ENABLED`. It never falls back to optional channels and is never `USER_PREFERENCE`.

* * *

# 13\. Channel Resolution Flow

The channel-selection process should conceptually be:

```
Notification Request
        ↓
Resolve notification type
        ↓
Resolve ACTIVE notification_type_channels
        ↓
Explicit channels supplied?
        │
        ├── Yes
        │      ↓
        │   Validate requested channels
        │      ↓
        │   Add every ACTIVE mandatory mapping
        │
        └── No
               ↓
            Select is_default = true
        ↓
Resolve recipient
        ↓
Evaluate notification mandatory policy
        ↓
Evaluate channel mandatory policy
        ↓
Evaluate user preferences
        ↓
Create eligible notification deliveries
```

This logic should be centralized in Notifications rather than duplicated by calling modules.

* * *

# 14\. Scheduled Notification Behavior

For scheduled notifications, channel configuration should be resolved at:

```
Send Time
```

rather than permanently frozen when the notification is initially scheduled.

Example:

```
Monday

REPORT_READY scheduled for Friday

PUSH = ACTIVE
```

On Wednesday:

```
REPORT_READY + PUSH
    → INACTIVE
```

On Friday:

```
Resolve current channel policy
        ↓
PUSH no longer eligible
```

This lets configuration changes take effect before future delivery.

* * *

# 15\. User Preference Evaluation

For optional channels, Notifications should evaluate:

```
user_notification_preferences
```

after channel eligibility has been established.

Conceptually:

```
REPORT_READY
        ↓
Supported:
EMAIL
PUSH
IN_APP
        ↓
Defaults:
EMAIL
PUSH
IN_APP
        ↓
User Preference:
EMAIL = ENABLED
PUSH = DISABLED
IN_APP = ENABLED
        ↓
Deliver:
EMAIL
IN_APP
```

Mandatory channels bypass applicable opt-out preferences.

* * *

# 16\. Marketing and Broadcast Behavior

For:

```
MARKETING
```

and optional:

```
BROADCAST
```

communications, preference and consent policies must be honored.

Example:

```
MARKETING_CAMPAIGN
    +
EMAIL
    +
is_mandatory = false
```

User has opted out:

```
EMAIL = DISABLED
```

Result:

```
No EMAIL delivery
```

A marketing channel should not be marked mandatory merely to bypass user preferences.

* * *

# 17\. Provider Independence

`notification_type_channels` defines:

```
CHANNEL
```

not:

```
PROVIDER
```

Examples:

```
EMAIL
```

currently maps operationally to:

```
Azure ACS
```

and:

```
PUSH
```

currently maps operationally to:

```
Firebase / FCM
```

but this table must not contain provider-specific values such as:

```
AZURE_ACS

FCM

TWILIO

META_WHATSAPP
```

The separation is:

```
Channel
    → Business delivery mechanism

Provider
    → Infrastructure implementation
```

Provider selection belongs to Notification runtime/configuration and provider abstractions.

* * *

# 18\. Template Relationship

Every active type/channel mapping should normally have at least one active template for the platform fallback locale.

Example:

```
REPORT_READY
    +
EMAIL
```

should have:

```
REPORT_READY / EMAIL / en-IN
```

in:

```
notification_templates
```

Similarly:

```
REPORT_READY
    +
PUSH
```

should have:

```
REPORT_READY / PUSH / en-IN
```

The relationship is:

```
notification_types
        │
        │ 1:N
        ▼
notification_type_channels
        │
        │ 1:N
        ▼
notification_templates
```

* * *

# 19\. Localization Relationship

Localization does not create additional channel mappings.

Correct:

```
REPORT_READY + EMAIL
        ↓
notification_templates
        ├── en-IN
        ├── hi-IN
        └── gu-IN
```

Not:

```
REPORT_READY + EMAIL_EN

REPORT_READY + EMAIL_HI

REPORT_READY + EMAIL_GU
```

The channel mapping remains locale-independent.

* * *

# 20\. Multiple Device Push Behavior

A PUSH mapping applies to the recipient user, not to a specific device.

Example:

```
REPORT_READY
    ↓
PUSH
    ↓
Recipient U100
```

Identity may currently have:

```
Device A
    → FCM Token A

Device B
    → FCM Token B

Device C
    → FCM Token C
```

Notifications should resolve the active push registrations for the user at delivery time.

Conceptually:

```
Recipient U100
        ↓
PUSH Delivery
        ↓
Identity
        ↓
Active device_push_tokens
        ↓
Token A
Token B
Token C
        ↓
Firebase / FCM
```

The Identity module already owns device and push-token lifecycle rather than Notifications.

The Notification module must not duplicate:

```
user_devices

device_push_tokens
```

* * *

# 21\. Push Token Failure Behavior

If PUSH delivery discovers that a specific Identity push token is invalid:

```
FCM
    ↓
INVALID / UNREGISTERED TOKEN
```

Notifications should:

```
Record the delivery attempt result

Associate the failure with the relevant push-token reference

Notify/call Identity through the approved module contract
```

Identity remains responsible for updating:

```
device_push_tokens
```

according to its lifecycle policy.

Notifications must not directly update Identity tables.

* * *

# 22\. Future SMS Behavior

If:

```
SMS
```

is introduced later:

```
NOTIFICATION_CHANNEL.SMS
```

is added.

Applicable mappings may then be created:

```
SECURITY_ALERT + SMS

APPROVAL_REQUESTED + SMS
```

Templates are added separately:

```
SECURITY_ALERT / SMS / en-IN

APPROVAL_REQUESTED / SMS / en-IN
```

No schema change to:

```
notification_types
```

or:

```
notification_type_channels
```

is required.

* * *

# 23\. Future WhatsApp Behavior

The same model applies to:

```
WHATSAPP
```

Example:

```
REPORT_READY
    ↓
WHATSAPP
```

requires:

```
Channel constant

Provider implementation

Type/channel mapping

Template

Runtime configuration/secrets
```

without introducing a new notification schema.

* * *

# 24\. Allowed Status Values

```
ACTIVE

INACTIVE
```

## `ACTIVE`

The notification type may currently use this channel for new deliveries.

## `INACTIVE`

The mapping remains retained for:

```
Historical references

Configuration history

Audit context
```

but should not be used for new deliveries.

* * *

# 25\. Deactivation Behavior

Changing:

```
REPORT_READY + PUSH
```

from:

```
ACTIVE
```

to:

```
INACTIVE
```

means:

```
Future REPORT_READY processing
    → does not create PUSH delivery
```

It must not:

```
Delete previous deliveries

Delete delivery attempts

Delete historical templates

Rewrite completed notification history
```

Scheduled notifications should evaluate the current mapping status at send time.

* * *

# 26\. Constraints

## Unique Notification Type + Channel

Only one mapping may exist for a given:

```
notification_type_id
+
channel
```

Recommended constraint:

```
UNIQUE (
    notification_type_id,
    channel
)
```

This prevents duplicate definitions such as:

```
REPORT_READY + EMAIL

REPORT_READY + EMAIL
```

* * *

## Parent Notification Type

`notification_type_id` must reference:

```
notification_types.notification_type_id
```

The parent notification type must exist.

* * *

## Controlled Channel

`channel` must contain a valid:

```
NOTIFICATION_CHANNEL
```

value understood by the application.

* * *

## Controlled Status

`status` must contain a valid Notification type-channel status.

Initial values:

```
ACTIVE

INACTIVE
```

* * *

## Mandatory / Default Flags

The values:

```
is_mandatory

is_default
```

must always be explicitly represented as:

```
0 / 1
```

with database defaults applied where appropriate.

* * *

# 27\. Recommended Indexes

## Unique Type / Channel Index

```
CREATE UNIQUE INDEX UX_notification_type_channels_type_channel
ON notification_type_channels(
    notification_type_id,
    channel
);
```

Purpose:

```
Enforce one channel mapping per notification type

Support fast channel validation
```

* * *

## Active Channel Lookup

```
CREATE INDEX IX_notification_type_channels_type_status
ON notification_type_channels(
    notification_type_id,
    status
);
```

Purpose:

```
Resolve currently active channels for a notification type
```

This will be used frequently during notification processing.

* * *

## Channel / Status Lookup

```
CREATE INDEX IX_notification_type_channels_channel_status
ON notification_type_channels(
    channel,
    status
);
```

Useful for:

```
Configuration views

Operational analysis

Future administration screens
```

Example query:

```
Which notification types currently support PUSH?
```

* * *

# 28\. Relationships

Primary relationship:

```
notification_types
        │
        │ 1:N
        ▼
notification_type_channels
```

Template relationship:

```
notification_type_channels
        │
        │ 1:N
        ▼
notification_templates
```

Overall:

```
notification_types
        │
        ▼
notification_type_channels
        │
        ▼
notification_templates
```

Example:

```
USER_WELCOME
   │
   ├── EMAIL
   │      └── en-IN
   │
   ├── PUSH
   │      └── en-IN
   │
   └── IN_APP
          └── en-IN
```

* * *

# 29\. Notification Processing Relationship

When a concrete notification is processed:

```
notifications
        ↓
notification_type_id
        ↓
notification_types
        ↓
notification_type_channels
        ↓
Applicable channels
        ↓
notification_templates
        ↓
Rendered content
        ↓
notification_deliveries
```

`notification_type_channels` defines eligibility/configuration.

It does not itself represent an actual delivery.

* * *

# 30\. Identity Boundary

Notifications may need Identity for:

```
Current email

User information

Active device push registrations
```

but this entity contains none of those values.

It stores only:

```
Notification Type
+
Supported Channel
+
Channel Policy
```

Identity remains the authoritative source for user/device data.

* * *

# 31\. Authorization Boundary

A notification type may be delivered to an audience based on:

```
ROLE
```

but `notification_type_channels` does not query or store Authorization role assignments.

Recipient resolution is performed through the appropriate Authorization/module integration at send time.

This entity only determines:

```
Which channel is permitted for the notification type?
```

* * *

# 32\. Tenant Boundary

Tenant, region, or branch audience targeting does not affect this entity.

For example:

```
SYSTEM_MAINTENANCE
    +
EMAIL
```

is one channel configuration regardless of whether the actual notification targets:

```
BANK_A

WEST_REGION

MUMBAI_BRANCH

ALL_USERS
```

Audience selection belongs to notification execution entities.

* * *

# 33\. Audit Requirements

Changes to notification type-channel policy should be auditable.

Examples:

```
Channel mapping created

Channel activated

Channel deactivated

Mandatory policy changed

Default policy changed
```

Operational delivery history remains owned by Notifications.

Immutable platform audit history remains owned by the Audit capability.

* * *

# 34\. Security / Data Classification

`notification_type_channels` contains:

```
Configuration / Metadata
```

It must not contain:

```
Email address

Phone number

FCM token

WhatsApp identifier

OTP

Rendered notification content

Provider credential

Provider message ID
```

No recipient-specific data belongs in this table.

* * *

# 35\. Developer Guidelines

## 35.1 Do Not Add Channel Flags to `notification_types`

Avoid:

```
supports_email

supports_push

supports_sms

supports_whatsapp
```

Channel support belongs to:

```
notification_type_channels
```

* * *

## 35.2 Do Not Encode Provider in Channel

Avoid:

```
AZURE_ACS_EMAIL

FIREBASE_PUSH
```

Use:

```
EMAIL

PUSH
```

Providers belong to infrastructure/configuration.

* * *

## 35.3 Do Not Encode Locale in Channel

Avoid:

```
EMAIL_EN_IN

PUSH_HI_IN
```

Locale belongs to:

```
notification_templates
```

* * *

## 35.4 Do Not Create Device-Specific Channel Rows

Avoid:

```
REPORT_READY + PUSH + DEVICE_A

REPORT_READY + PUSH + DEVICE_B
```

Correct:

```
REPORT_READY + PUSH
```

Device fan-out is handled at delivery time.

* * *

## 35.5 Respect Channel Mandatory Policy

If:

```
is_mandatory = true
```

a user preference must not suppress the channel.

If:

```
is_mandatory = false
```

the applicable preference must be evaluated.

* * *

## 35.6 Respect Default Channel Policy

When a notification request does not explicitly provide channels:

```
Use ACTIVE mappings where:

is_default = true
```

Do not automatically use every supported channel.

* * *

## 35.7 Validate Explicit Channel Requests

If a caller explicitly requests a channel, validate:

```
Notification type exists

Channel mapping exists

Mapping status = ACTIVE
```

before accepting the notification for processing.

* * *

## 35.8 Resolve Configuration at Send Time

For scheduled notifications, use the current:

```
Mapping status

Default channel policy

Mandatory channel policy

User preferences
```

at actual dispatch time.

* * *

## 35.9 Do Not Hard-Delete Type/Channel Mappings

Use:

```
ACTIVE
    ↓
INACTIVE
```

to preserve configuration history and operational traceability.

* * *

# 36\. Entity Summary

```
Entity:
notification_type_channels

Purpose:
Defines which delivery channels are supported for each logical notification type

Store:
SQL

Ownership:
Notifications Module

Parent Entity:
notification_types

System-Defined:
Yes

Admin Configurable:
Not in Phase 1

Future Admin Configurable:
Possible

Channel Extensible:
Yes

Provider Specific:
No

Locale Specific:
No

Recipient Specific:
No

Supports Mandatory Channel Policy:
Yes

Supports Default Channel Selection:
Yes

Supports User Preference Evaluation:
Yes

Supports Future SMS:
Yes

Supports Future WhatsApp:
Yes

Contains Template Content:
No

Contains Recipient Data:
No

Contains Provider Credentials:
No
```

The key separation is:

```
Notification Type
        ↓
WHAT communication exists

Notification Type Channel
        ↓
WHICH channels may carry it

Notification Template
        ↓
HOW each channel + locale is rendered

Notification Delivery
        ↓
WHAT actually happened for a recipient/channel
```
