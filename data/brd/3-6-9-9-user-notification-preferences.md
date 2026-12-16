---
pageId: "85852168"
title: "3.6.9.9. User Notification Preferences"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-09-24T09:24:23.263Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/85852168/3.6.9.9.+User+Notification+Preferences"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications","users"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.9. User Notification Preferences

|  |
| --- |

# Entity: `user_notification_preferences`

# 1\. Entity Name

`user_notification_preferences`

* * *

# 2\. Purpose

The `user_notification_preferences` entity stores user-specific notification preferences.

It answers:

```text
WHICH optional notifications does this user want to receive?

THROUGH WHICH channels?
```

The entity supports preferences at:

```
Notification Type
+
Channel
```

granularity.

Examples:

```
User U100

REPORT_READY + EMAIL
    → ENABLED

REPORT_READY + PUSH
    → DISABLED

REPORT_READY + IN_APP
    → ENABLED
```

Another example:

```
User U100

MARKETING_CAMPAIGN + EMAIL
    → DISABLED

MARKETING_CAMPAIGN + PUSH
    → DISABLED

MARKETING_CAMPAIGN + IN_APP
    → ENABLED
```

Preferences are evaluated only after:

```
Audience Resolution
        ↓
Recipient Resolution
        ↓
Applicable Channel Resolution
```

Conceptually:

```
notification_recipients
        ↓
notification_type_channels
        ↓
user_notification_preferences
        ↓
Create / Suppress notification_deliveries
```

The entity does not override mandatory platform/security delivery rules.

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `user_notification_preference_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier |
| `user_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | No | — | User whose preference is being stored |
| `notification_type_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | Yes | `NULL` | Notification type this preference applies to |
| `channel` | `NVARCHAR` | 30 | No | No | No | No | No | — | Notification delivery channel |
| `is_enabled` | `BIT` | — | No | No | No | No | No | `1` | Indicates whether the user allows this notification/channel combination |
| `preference_scope` | `NVARCHAR` | 20 | No | No | No | No | No | `TYPE` | Defines whether preference applies to notification type or broader category/default level |
| `category` | `NVARCHAR` | 30 | No | No | No | No | Yes | `NULL` | Notification category when the preference is category-level |
| `source` | `NVARCHAR` | 30 | No | No | No | No | No | `USER` | Indicates how the preference was established |
| `effective_from` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | Optional UTC timestamp from which the preference becomes effective |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC creation timestamp |
| `created_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for creation where applicable |
| `updated_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | Latest UTC modification timestamp |
| `updated_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for latest modification |
| `row_version` | `ROWVERSION` | — | No | No | No | No | No | Auto | Optimistic concurrency token |

`*` `user_id`, `created_by`, and `updated_by` logically reference Identity/User Management users.

Notifications must not own or duplicate the user master.

* * *

# 4\. Example Records

| User | Scope | Notification Type / Category | Channel | Enabled | Source |
| --- | --- | --- | --- | --- | --- |
| `U100` | `TYPE` | `REPORT_READY` | `EMAIL` | 1 | `USER` |
| `U100` | `TYPE` | `REPORT_READY` | `PUSH` | 0 | `USER` |
| `U100` | `TYPE` | `REPORT_READY` | `IN_APP` | 1 | `USER` |
| `U100` | `TYPE` | `MARKETING_CAMPAIGN` | `EMAIL` | 0 | `USER` |
| `U100` | `TYPE` | `MARKETING_CAMPAIGN` | `PUSH` | 0 | `USER` |
| `U200` | `CATEGORY` | `MARKETING` | `EMAIL` | 0 | `USER` |
| `U200` | `CATEGORY` | `MARKETING` | `PUSH` | 0 | `USER` |
| `U300` | `CATEGORY` | `OPERATIONAL` | `PUSH` | 0 | `USER` |

* * *

# 5\. Preference Granularity

The preferred model supports:

```
User
+
Notification Type
+
Channel
```

as the most specific preference.

Example:

```
U100
+
REPORT_READY
+
PUSH
=
DISABLED
```

This means:

```
REPORT_READY through PUSH
```

should not be delivered to U100 where the channel is optional.

* * *

# 6\. Category-Level Preferences

The model also supports broader category-level preferences.

Example:

```
U100
+
MARKETING
+
EMAIL
=
DISABLED
```

This can apply to all notification types categorized as:

```
MARKETING
```

unless a more specific preference overrides it according to the resolution precedence.

This makes it possible to support:

```
Disable all marketing emails
```

without creating one preference row for every marketing notification type.

* * *

# 7\. Preference Scope Values

Initial values:

```
TYPE

CATEGORY
```

## `TYPE`

Preference applies to one specific:

```
notification_type_id
+
channel
```

Example:

```
REPORT_READY + PUSH
```

* * *

## `CATEGORY`

Preference applies to:

```
category
+
channel
```

Example:

```
MARKETING + EMAIL
```

The Notification module should validate the relevant field combination based on the scope.

* * *

# 8\. Preference Resolution Precedence

When more than one preference applies, use the most specific valid preference.

Recommended precedence:

```
1. Mandatory Notification / Mandatory Channel Policy

2. Notification Type + Channel Preference

3. Category + Channel Preference

4. Notification Type Channel Default

5. Platform Default
```

Conceptually:

```
Mandatory?
    ├── Yes
    │     ↓
    │   Deliver
    │
    └── No
          ↓
Type + Channel Preference exists?
    ├── Yes → use it
    └── No
          ↓
Category + Channel Preference exists?
    ├── Yes → use it
    └── No
          ↓
Use default channel policy
```

* * *

# 9\. Mandatory Notification Override

If:

```
notification_types.is_mandatory = true
```

the notification itself cannot be completely suppressed.

If:

```
notification_type_channels.is_mandatory = true
```

the user cannot disable that specific channel.

Example:

```
LOGIN_OTP
    is_mandatory = true

EMAIL
    is_mandatory = true
```

User preference:

```
LOGIN_OTP + EMAIL = DISABLED
```

Result:

```
Preference ignored
EMAIL delivery created
```

The preference row may still exist, but mandatory policy wins.

* * *

# 10\. Optional Notification Behavior

For an optional type/channel:

```
REPORT_READY + PUSH
```

if:

```
is_mandatory = false
```

and user preference says:

```
is_enabled = false
```

result:

```
PUSH delivery suppressed
```

Other channels remain independent.

Example:

```
EMAIL
    enabled

PUSH
    disabled

IN_APP
    enabled
```

Result:

```
EMAIL → create delivery

PUSH → suppress

IN_APP → create delivery
```

* * *

# 11\. Marketing Preference Behavior

Marketing communications must respect user preference/consent.

Example:

```
MARKETING_CAMPAIGN

EMAIL
PUSH
IN_APP
```

User:

```
MARKETING + EMAIL
    disabled

MARKETING + PUSH
    disabled

MARKETING + IN_APP
    enabled
```

Result:

```
EMAIL
    → suppressed

PUSH
    → suppressed

IN_APP
    → eligible
```

Marketing preferences must not be bypassed by application modules.

Calling modules request the notification.

Notifications owns preference enforcement.

* * *

# 12\. Broadcast Preference Behavior

A notification may target:

```
ALL_USERS
```

but each resolved recipient still has individual preference evaluation.

Example:

```
MARKETING_CAMPAIGN
Audience = ALL_USERS
```

Recipient U100:

```
EMAIL disabled
```

Recipient U200:

```
EMAIL enabled
```

Result:

```
U100
    → EMAIL suppressed

U200
    → EMAIL delivery created
```

Broadcast audience membership does not override personal preference.

* * *

# 13\. System Notifications

Some SYSTEM notifications may be mandatory.

Examples:

```
LOGIN_OTP

PASSWORD_RESET

SECURITY_ALERT
```

Others may not necessarily require every channel.

Example:

```
SYSTEM_MAINTENANCE
```

may be:

```
EMAIL mandatory

PUSH optional

IN_APP mandatory
```

The Notification module must evaluate channel-level policy, not assume:

```
SYSTEM = always mandatory everywhere
```

* * *

# 14\. Default Preference

A user does not require a row for every notification/channel combination.

Absence of a preference means:

```
No user-specific override exists
```

The system then uses:

```
notification_type_channels.is_default
```

and platform policy.

Example:

```
REPORT_READY + PUSH

No U100 preference row
```

If:

```
is_default = true
```

then PUSH is eligible.

If:

```
is_default = false
```

then PUSH is not automatically selected unless explicitly requested/allowed by the relevant notification flow.

* * *

# 15\. Preference Creation

A preference row is normally created only when:

```
User changes a notification setting
```

or:

```
A controlled migration/default-preference setup requires it
```

Do not pre-create every possible:

```
User
×
Notification Type
×
Channel
```

combination.

At 45,000 users, this would create unnecessary data volume.

* * *

# 16\. Preference Update

If a user changes:

```
REPORT_READY + PUSH

ENABLED
        ↓
DISABLED
```

update the existing preference record.

Do not create historical duplicate preference rows unless a future dedicated preference-history requirement is introduced.

Immutable audit events may capture significant changes if required.

* * *

# 17\. Effective From

`effective_from` allows future preference activation where useful.

Example:

```
Disable marketing PUSH from tomorrow
```

Most Phase 1 changes can apply immediately:

```
effective_from = NULL
```

meaning:

```
Effective immediately
```

If populated:

```
current UTC >= effective_from
```

is required before applying the preference.

* * *

# 18\. Preference Evaluation Timing

Preferences are evaluated at:

```
Send Time
```

not notification creation time.

Example:

```
Monday:
REPORT_READY scheduled for Friday

U100 PUSH = enabled
```

Thursday:

```
U100 changes PUSH = disabled
```

Friday:

```
Preference resolved again
        ↓
PUSH suppressed
```

This follows the previously locked send-time resolution model.

* * *

# 19\. Preference and Scheduled Notifications

Do not snapshot user preferences when scheduling a notification.

Correct:

```
Schedule Notification
        ↓
Friday
        ↓
Resolve current preference
```

This ensures current user intent is respected.

* * *

# 20\. Preference and Locale

Notification preference and locale are separate concerns.

Example:

```
Preference:
REPORT_READY + EMAIL = enabled

Locale:
gu-IN
```

Preference answers:

```
Should EMAIL be sent?
```

Locale answers:

```
Which template language should be used?
```

Do not combine them in the same field.

* * *

# 21\. Channel Values

Initial supported values:

```
EMAIL

PUSH

IN_APP
```

Future:

```
SMS

WHATSAPP
```

The preference model requires no schema change when new channels are introduced.

Example future row:

```
U100

REPORT_READY

WHATSAPP

is_enabled = false
```

* * *

# 22\. Source Values

Initial preference source values may include:

```
USER

SYSTEM

ADMIN
```

## `USER`

Preference explicitly selected by the user.

* * *

## `SYSTEM`

Preference established by platform migration/default policy where a persisted override is genuinely needed.

* * *

## `ADMIN`

Future administrative override/configuration where permitted.

Administrative preference modification should be tightly controlled and auditable.

For Phase 1, most preference records should be:

```
source = USER
```

* * *

# 23\. User Preference Ownership

The preference belongs to the Notifications module because it controls:

```
Notification behavior
```

Identity owns:

```
User identity
```

but does not own:

```
Notification type/channel preference policy
```

Conceptually:

```
Identity
    → user_id

Notifications
    → notification preferences for user_id
```

* * *

# 24\. No Contact Information

This entity must not store:

```
Email Address

Phone Number

FCM Token

WhatsApp Address
```

Preferences identify:

```
User + Notification Context + Channel
```

Current destinations are resolved through authoritative modules at delivery time.

* * *

# 25\. Preference and Device Model

PUSH preference applies to the user/channel, not individual devices.

Example:

```
U100
REPORT_READY
PUSH
DISABLED
```

means:

```
Do not deliver REPORT_READY PUSH
to any active U100 device
```

Do not create:

```
Device A preference

Device B preference

Device C preference
```

in this entity.

A future per-device preference requirement would need a separate explicit design.

* * *

# 26\. Preference and In-App Notifications

A user may disable optional:

```
IN_APP
```

notifications where policy permits.

Example:

```
MARKETING_CAMPAIGN + IN_APP = disabled
```

Result:

```
No IN_APP delivery created
```

Mandatory IN\_APP channels still override user preference.

* * *

# 27\. Suppressed Delivery Traceability

When a user preference disables an otherwise applicable channel, we previously recommended creating a:

```
notification_delivery
```

with:

```
status = SUPPRESSED
```

rather than simply omitting all trace.

This allows operational questions such as:

```
Why didn't U100 receive PUSH?
```

to be answered as:

```
Suppressed by preference
```

The preference entity itself stores configuration.

The delivery entity stores the concrete result for that notification occurrence.

* * *

# 28\. Preference Evaluation Example

Notification:

```
REPORT_READY
```

Configured channels:

```
EMAIL
    mandatory = false
    default = true

PUSH
    mandatory = false
    default = true

IN_APP
    mandatory = false
    default = true
```

User U100 preferences:

```
REPORT_READY + PUSH
    disabled

OPERATIONAL + EMAIL
    enabled
```

Resolution:

```
EMAIL
    → no type override
    → category preference enabled
    → DELIVER

PUSH
    → type-specific preference disabled
    → SUPPRESS

IN_APP
    → no preference
    → default enabled
    → DELIVER
```

* * *

# 29\. Mandatory Preference Example

Notification:

```
SECURITY_ALERT
```

Channels:

```
EMAIL
    mandatory = true

PUSH
    mandatory = false

IN_APP
    mandatory = true
```

User preferences:

```
SECURITY_ALERT + EMAIL
    disabled

SECURITY_ALERT + PUSH
    disabled

SECURITY_ALERT + IN_APP
    disabled
```

Result:

```
EMAIL
    → deliver

PUSH
    → suppress

IN_APP
    → deliver
```

This demonstrates why:

```
notification_type_channels.is_mandatory
```

must be evaluated before preferences.

* * *

# 30\. Constraints

## User Required

Every preference must reference:

```
user_id
```

* * *

## Controlled Channel

`channel` must contain a supported:

```
NOTIFICATION_CHANNEL
```

value.

* * *

## Controlled Preference Scope

`preference_scope` must be:

```
TYPE

CATEGORY
```

* * *

## TYPE Scope Validation

When:

```
preference_scope = TYPE
```

require:

```
notification_type_id IS NOT NULL
```

and normally:

```
category IS NULL
```

* * *

## CATEGORY Scope Validation

When:

```
preference_scope = CATEGORY
```

require:

```
category IS NOT NULL
```

and normally:

```
notification_type_id IS NULL
```

* * *

## Controlled Source

`source` must contain a supported preference-source constant.

Initial values:

```
USER

SYSTEM

ADMIN
```

* * *

# 31\. Uniqueness

For TYPE-level preferences:

```
user_id
+
notification_type_id
+
channel
```

must be unique.

For CATEGORY-level preferences:

```
user_id
+
category
+
channel
```

must be unique.

This prevents ambiguous duplicate preferences.

Because the two scopes use different nullable columns, filtered unique indexes are recommended.

* * *

# 32\. Recommended Indexes

## User / Type / Channel Unique Index

Conceptually:

```
CREATE UNIQUE INDEX UX_user_notification_preferences_type
ON user_notification_preferences(
    user_id,
    notification_type_id,
    channel
)
WHERE preference_scope = 'TYPE'
AND notification_type_id IS NOT NULL;
```

Purpose:

```
Guarantee one type/channel preference per user
```

* * *

## User / Category / Channel Unique Index

```
CREATE UNIQUE INDEX UX_user_notification_preferences_category
ON user_notification_preferences(
    user_id,
    category,
    channel
)
WHERE preference_scope = 'CATEGORY'
AND category IS NOT NULL;
```

Purpose:

```
Guarantee one category/channel preference per user
```

* * *

## User Preference Lookup

```
CREATE INDEX IX_user_notification_preferences_user
ON user_notification_preferences(
    user_id
);
```

Purpose:

```
Load notification preferences for a user
```

* * *

## User / Channel Lookup

```
CREATE INDEX IX_user_notification_preferences_user_channel
ON user_notification_preferences(
    user_id,
    channel
);
```

Useful for:

```
Channel-specific preference resolution
```

* * *

## Effective Preference Lookup

Where future-dated preferences are used:

```
CREATE INDEX IX_user_notification_preferences_effective
ON user_notification_preferences(
    user_id,
    effective_from
);
```

* * *

# 33\. Relationships

User reference:

```
Identity / User Management
        │
        └── user_id
                ↓
user_notification_preferences
```

Notification type:

```
notification_types
        │
        │ 1:N
        ▼
user_notification_preferences
```

Runtime use:

```
notification_recipients
        ↓
user_notification_preferences
        ↓
notification_deliveries
```

Overall:

```
Notification Recipient
        ↓
Resolve Type + Channel Policy
        ↓
Resolve User Preference
        ↓
DELIVER
or
SUPPRESS
```

* * *

# 34\. Preference Resolution Service

Preference evaluation should be centralized in Notification domain/application logic.

Conceptually:

```
NotificationPreferenceResolver
```

Inputs:

```
user_id

notification_type

category

channel

mandatory policy

default policy

current UTC
```

Output:

```
ENABLED

DISABLED

MANDATORY_OVERRIDE
```

Calling modules must not reproduce preference logic.

* * *

# 35\. Identity Boundary

Identity owns:

```
User

Authentication

User lifecycle
```

Notifications references:

```
user_id
```

but owns:

```
Notification Preferences
```

Do not store notification preferences inside Identity merely because they are user-specific.

* * *

# 36\. Authorization Boundary

Authorization does not determine user notification preferences.

A role may influence:

```
Audience Resolution
```

but once the user becomes a recipient, preference evaluation is owned entirely by Notifications.

* * *

# 37\. Tenant Boundary

Tenant-specific notification defaults may potentially be introduced later.

They are **not** part of the current `user_notification_preferences` entity.

Current design is:

```
User preference
+
System notification policy
```

If tenant-wide notification policy is required later, it should be modeled explicitly rather than overloading user preferences.

* * *

# 38\. Audit Requirements

Preference changes should be auditable where appropriate.

Examples:

```
User disabled marketing email

User enabled report-ready PUSH

Administrator changed preference
```

Audit context may include:

```
user_id

notification_type_id or category

channel

old value

new value

source

actor

timestamp
```

Ordinary preference reads do not require immutable audit events.

* * *

# 39\. Security / Data Classification

This entity contains:

```
User Identifier

Notification Preference Metadata
```

It does not contain:

```
Email Address

Phone Number

FCM Token

Notification Content

Provider Credential
```

Preference data should still be access-controlled because it represents individual user choices.

* * *

# 40\. Developer Guidelines

## 40.1 Evaluate Mandatory Policy First

Never let a user preference override:

```
mandatory notification/channel policy
```

* * *

## 40.2 Use Most Specific Preference

Resolve:

```
TYPE + CHANNEL
```

before:

```
CATEGORY + CHANNEL
```

* * *

## 40.3 Do Not Pre-Create Every Combination

Persist explicit overrides only.

This prevents explosive table growth.

* * *

## 40.4 Do Not Store Contact Details

Preferences operate on logical channels, not actual destinations.

* * *

## 40.5 Do Not Create Per-Device PUSH Preferences

PUSH preference applies at user/channel level.

* * *

## 40.6 Evaluate Preferences at Send Time

This ensures current user choices are respected for scheduled notifications.

* * *

## 40.7 Keep SUPPRESSED Separate From FAILED

Preference suppression is a valid policy outcome.

It is not a technical failure.

* * *

## 40.8 Do Not Let Calling Modules Bypass Preferences

Other modules request notifications.

Notifications decides:

```
Which optional channel deliveries are permitted
```

* * *

## 40.9 Do Not Hard-Code Marketing Rules in Controllers

Preference/consent enforcement belongs to centralized Notification policy services.

* * *

## 40.10 Make Updates Concurrency-Safe

Use:

```
row_version
```

when modifying preferences to avoid silently overwriting concurrent changes.

* * *

## 40.11 Keep Future Channels Generic

When:

```
SMS

WHATSAPP
```

are introduced, use the same preference entity.

Do not add channel-specific preference columns.

* * *

# 41\. Entity Summary

```
Entity:
user_notification_preferences

Purpose:
Stores user-level notification preferences by notification type/category and channel

Store:
SQL

Ownership:
Notifications Module

User Specific:
Yes

Supports Type-Level Preferences:
Yes

Supports Category-Level Preferences:
Yes

Supports EMAIL:
Yes

Supports PUSH:
Yes

Supports IN_APP:
Yes

Supports Future SMS:
Yes

Supports Future WhatsApp:
Yes

Mandatory Notifications Can Be Disabled:
No

Mandatory Channels Can Be Disabled:
No

Preference Evaluation:
At send time

Supports Marketing Opt-Out:
Yes

Supports Broadcast Personalization:
Yes

Per-Device Preferences:
No

Contains Contact Information:
No

Contains Provider Information:
No
```

The key evaluation order is:

```
Recipient
        ↓
Notification Type / Channel Policy
        ↓
Mandatory?
        │
        ├── Yes → DELIVER
        │
        └── No
              ↓
        Type Preference
              ↓
        Category Preference
              ↓
        Default Policy
              ↓
        DELIVER / SUPPRESS
```
