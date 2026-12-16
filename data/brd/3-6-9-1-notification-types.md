---
pageId: "84574209"
title: "3.6.9.1. Notification Types"
spaceKey: "MIDAS"
version: 8
lastModified: "2026-10-31T21:59:59.394Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/84574209/3.6.9.1.+Notification+Types"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.1. Notification Types

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# Entity: `notification_types`

# 1\. Entity Name

`notification_types`

* * *

# 2\. Purpose

The `notification_types` entity defines the logical notification types understood by the platform.

A notification type represents:

```text
WHAT business/system event is being communicated?
```

Examples:

```
USER_INVITATION

USER_WELCOME

LOGIN_OTP

PASSWORD_RESET

PASSWORD_CHANGED

APPROVAL_REQUESTED

APPROVAL_APPROVED

APPROVAL_REJECTED

REPORT_READY

SYSTEM_MAINTENANCE

SECURITY_ALERT

MARKETING_CAMPAIGN

BROADCAST_MESSAGE
```

The entity does **not** contain:

```
Channel-specific configuration

Rendered email content

Push content

In-app content

Provider configuration

Recipient information
```

Channel support is externalized through:

```
notification_type_channels
```

Actual channel- and locale-specific content belongs to:

```
notification_templates
```

Conceptually:

```
notification_types
        ↓
USER_INVITATION
        ↓
notification_type_channels
        └── EMAIL
                ↓
notification_templates
        └── USER_INVITATION / EMAIL / en-IN
```

Another example:

```
REPORT_READY
        ↓
notification_type_channels
        ├── EMAIL
        ├── PUSH
        └── IN_APP
                ↓
notification_templates
        ├── EMAIL / en-IN
        ├── PUSH / en-IN
        └── IN_APP / en-IN
```

This separation allows one logical notification type to support:

```
Multiple Channels

Multiple Locales

Future Channels

Different Channel-Specific Policies

Different Channel-Specific Content
```

without changing the `notification_types` schema when a new channel is introduced.

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `notification_type_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier for the notification type |
| `code` | `NVARCHAR` | 100 | No | No | No | Yes | No | — | Stable system-defined notification type code |
| `name` | `NVARCHAR` | 150 | No | No | No | No | No | — | Human-readable notification type name |
| `description` | `NVARCHAR` | 500 | No | No | No | No | Yes | `NULL` | Explains when and why the notification type is used |
| `category` | `NVARCHAR` | 30 | No | No | No | No | No | — | High-level notification category |
| `default_priority` | `NVARCHAR` | 20 | No | No | No | No | No | `NORMAL` | Default priority for notifications of this type |
| `max_priority` | `NVARCHAR` | 20 | No | No | No | No | Yes | `NULL` | Maximum allowed priority; missing cap falls back to default\_priority |
| `is_mandatory` | `BIT` | — | No | No | No | No | No | `0` | Indicates whether the notification itself may be completely suppressed by user preference |
| `allow_scheduling` | `BIT` | — | No | No | No | No | No | `1` | Indicates whether this notification type may be scheduled for future delivery |
| `allow_broadcast` | `BIT` | — | No | No | No | No | No | `0` | Indicates whether the type may target broad audiences such as role, tenant, region, branch, or all users |
| allows\_external\_recipients | BIT | — | No | No | No | No | No | 0 | Whether the type may be emailed to an EXTERNAL\_EMAIL audience, a recipient who is not a platform user (My Page, ADR-0064). Seed-owned; only SALES\_PAYMENT\_DETAILS sets it to 1. Such a type may use the EMAIL channel only. |
| `required_placeholders_json` | `NVARCHAR(MAX)` | — | No | No | No | No | Yes | `NULL` | Defines required template variables/placeholders for this notification type |
| `status` | `NVARCHAR` | 20 | No | No | No | No | No | `ACTIVE` | Lifecycle status of the notification type |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp when the type was created |
| `created_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for creation where applicable |
| `updated_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp of latest modification |
| `updated_by` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for latest modification where applicable |
| `row_version` | `ROWVERSION` | — | No | No | No | No | No | Auto | Optimistic concurrency token |

`*` `created_by` / `updated_by` may reference Identity `users.user_id` logically or through the platform's standard actor-reference convention.

Since notification types are initially system-managed rather than administrator-created, these fields may commonly be:

```
NULL / SYSTEM
```

for seeded records.

* * *

# 4\. Example Records

| code | name | category | default\_priority | is\_mandatory | allow\_scheduling | allow\_broadcast | status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `USER_INVITATION` | User Invitation | `TRANSACTIONAL` | `HIGH` | 1 | 0 | 0 | `ACTIVE` |
| `USER_WELCOME` | Welcome Notification | `TRANSACTIONAL` | `NORMAL` | 1 | 0 | 0 | `ACTIVE` |
| `LOGIN_OTP` | Login OTP | `SYSTEM` | `CRITICAL` | 1 | 0 | 0 | `ACTIVE` |
| `PASSWORD_RESET` | Password Reset | `SYSTEM` | `CRITICAL` | 1 | 0 | 0 | `ACTIVE` |
| `USER_REACTIVATED` | User Reactivated | `TRANSACTIONAL` | `HIGH` | 1 | 0 | 0 | `ACTIVE` |
| `APPROVAL_REQUESTED` | Approval Requested | `OPERATIONAL` | `HIGH` | 0 | 1 | 0 | `ACTIVE` |
| `REPORT_READY` | Report Ready | `OPERATIONAL` | `NORMAL` | 0 | 1 | 0 | `ACTIVE` |
| `SYSTEM_MAINTENANCE` | System Maintenance | `SYSTEM` | `HIGH` | 1 | 1 | 1 | `ACTIVE` |
| `MARKETING_CAMPAIGN` | Marketing Campaign | `MARKETING` | `LOW` | 0 | 1 | 1 | `ACTIVE` |
| `BROADCAST_MESSAGE` | Broadcast Message | `BROADCAST` | `NORMAL` | 0 | 1 | 1 | `ACTIVE` |

Channel configuration is intentionally not stored in this table.

For example:

```
USER_WELCOME
```

may be mapped separately to:

```
EMAIL
PUSH
IN_APP
```

through:

```
notification_type_channels
```

* * *

# 5\. Required Placeholder Example

For:

```
USER_INVITATION
```

the required placeholders may conceptually be:

```json
[
  "recipientName",
  "inviterName",
  "bankName",
  "invitationUrl",
  "expiresAt"
]
```

For:

```
LOGIN_OTP
```

the required placeholders may be:

```json
[
  "recipientName",
  "otp",
  "expiresInMinutes"
]
```

For:

```
REPORT_READY
```

the required placeholders may be:

```json
[
  "recipientName",
  "reportName",
  "generatedAt"
]
```

Before a notification request is accepted for asynchronous processing, Notifications should validate that the caller has supplied the required template variables.

* * *

# 6\. Allowed Category Values

Initial values:

```
TRANSACTIONAL

OPERATIONAL

SYSTEM

MARKETING

BROADCAST
```

## `TRANSACTIONAL`

Generated because of a direct user or business transaction.

Examples:

```
USER_INVITATION

USER_WELCOME
```

* * *

## `OPERATIONAL`

Generated because of business-process or platform-operation activity.

Examples:

```
APPROVAL_REQUESTED

REPORT_READY
```

* * *

## `SYSTEM`

Platform/security-related or system-generated communication.

Examples:

```
LOGIN_OTP

PASSWORD_RESET

SYSTEM_MAINTENANCE

SECURITY_ALERT

DEVICE_REVOKED
```

* * *

## `MARKETING`

Promotional or engagement-oriented communication.

User consent and notification preferences must be respected.

* * *

## `BROADCAST`

Broad informational communication potentially targeted to:

```
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

`BROADCAST` does not automatically mean mandatory.

The preference behavior is determined by the notification type and its channel policy.

* * *

# 7\. Allowed Priority Values

Initial values:

```
LOW

NORMAL

HIGH

CRITICAL
```

## `LOW`

Low urgency.

Example:

```
MARKETING_CAMPAIGN
```

## `NORMAL`

Standard notification priority.

Examples:

```
REPORT_READY

USER_WELCOME
```

## `HIGH`

Important or time-sensitive communication.

Examples:

```
USER_INVITATION

APPROVAL_REQUESTED
```

## `CRITICAL`

Security-critical or highly time-sensitive communication.

Examples:

```
LOGIN_OTP

PASSWORD_RESET

SECURITY_ALERT
```

Priority may later influence:

```
Queue priority

Worker scheduling

Push urgency

In-app presentation
```

but those processing rules belong to Notifications configuration/runtime logic.

* * *

# 8\. Allowed Status Values

```
ACTIVE

INACTIVE
```

## `ACTIVE`

The notification type may be used for new notification requests.

## `INACTIVE`

The notification type remains available for:

```
Historical references

Operational traceability

Audit context
```

but should not normally be used for new notification requests.

Notification types should not normally be physically deleted.

* * *

# 9\. Mandatory Notification Behavior

If:

```
is_mandatory = 1
```

the notification itself must not be completely suppressed by user preferences.

Examples:

```
LOGIN_OTP

PASSWORD_RESET

USER_INVITATION

Critical security notifications
```

Conceptually:

```
Notification Type
        ↓
is_mandatory = true
        ↓
At least required delivery policy must be honored
```

The exact mandatory behavior per channel is controlled separately through:

```
notification_type_channels.is_mandatory
```

This allows:

```
SECURITY_ALERT
    overall mandatory = true

EMAIL
    mandatory = true

PUSH
    mandatory = false

IN_APP
    mandatory = true
```

* * *

# 10\. Optional Notification Behavior

If:

```
is_mandatory = 0
```

applicable user preferences may suppress the notification on some or all optional channels.

Example:

```
REPORT_READY
```

may support:

```
EMAIL
PUSH
IN_APP
```

while the user's preferences may result in:

```
EMAIL
    → enabled

PUSH
    → disabled

IN_APP
    → enabled
```

The resulting channel selection is evaluated through the Notification processing flow.

* * *

# 11\. Channel Support

Channel support is intentionally externalized.

The initial channels understood by the Notification module are:

```
EMAIL

PUSH

IN_APP
```

Future channels may include:

```
SMS

WHATSAPP
```

The association between a notification type and its supported channels belongs to:

```
notification_type_channels
```

Example:

```
REPORT_READY
    ├── EMAIL
    ├── PUSH
    └── IN_APP
```

Future:

```
REPORT_READY
    └── WHATSAPP
```

requires only a new mapping rather than a change to the `notification_types` schema.

* * *

# 12\. Channel Extensibility Principle

Do not add channel-specific columns to this entity.

Avoid:

```
supports_email

supports_push

supports_in_app

supports_sms

supports_whatsapp
```

The scalable model is:

```
notification_types
        ↓
notification_type_channels
```

This allows the set of supported channels to grow independently of the notification-type schema.

* * *

# 13\. Scheduling Behavior

If:

```
allow_scheduling = 1
```

notifications of this type may have:

```
scheduled_at
```

Examples:

```
Approval reminder

Report-ready reminder

Maintenance announcement

Marketing communication
```

If:

```
allow_scheduling = 0
```

a caller should not create a future-scheduled notification for this type.

Examples such as:

```
LOGIN_OTP
```

should normally be immediate and non-schedulable.

* * *

# 14\. Broadcast Behavior

If:

```
allow_broadcast = 1
```

the notification may target broad audience selectors such as:

```
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

If:

```
allow_broadcast = 0
```

the notification should normally target:

```
USER

MULTIPLE_USERS
```

Examples:

```
LOGIN_OTP
    → USER

USER_INVITATION
    → USER

SYSTEM_MAINTENANCE
    → potentially ALL_USERS

MARKETING_CAMPAIGN
    → potentially TENANT / REGION / ALL_USERS
```

* * *

# 15\. Placeholder Definition

`required_placeholders_json` defines which template variables must be supplied when a notification of this type is requested.

Example:

```
APPROVAL_REQUESTED
```

may require:

```json
[
  "recipientName",
  "requestType",
  "requestedBy",
  "requestedAt"
]
```

The notification request should be rejected before queueing if required placeholders are missing.

The actual template syntax/rendering belongs to:

```
notification_templates
```

* * *

# 16\. Constraints

## Unique Notification Type Code

```
UNIQUE(code)
```

The stable code must be globally unique within the Notifications module.

* * *

## Required Business Values

The following must not be null:

```
code

name

category

default_priority

is_mandatory

allow_scheduling

allow_broadcast

status
```

* * *

## Controlled Values

Application validation must ensure:

```
category
```

contains a valid Notification category.

```
default_priority
```

contains a valid Notification priority.

```
status
```

contains a valid Notification type status.

These values should come from Notification module code constants.

* * *

## Placeholder Structure

If:

```
required_placeholders_json
```

is present, it must contain a valid supported structure.

Placeholder names should be validated when the type is seeded/configured.

* * *

# 17\. Recommended Indexes

## Unique Code Index

```
CREATE UNIQUE INDEX UX_notification_types_code
ON notification_types(code);
```

Purpose:

```
Fast lookup by stable notification type code

Enforce uniqueness
```

* * *

## Status / Category Index

```
CREATE INDEX IX_notification_types_status_category
ON notification_types(
    status,
    category
);
```

Useful for:

```
Configuration views

Filtering active notification types

Notification administration
```

* * *

# 18\. Relationships

High-level relationship:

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

Concrete notifications also reference the type:

```
notification_types
        │
        └── notifications
```

Conceptually:

```
notification_types
        │
        ├── notification_type_channels
        │       │
        │       └── notification_templates
        │
        └── notifications
```

* * *

# 19\. Localization Relationship

Localization is not modeled by creating separate notification types.

Correct:

```
USER_INVITATION
        ↓
EMAIL
        ↓
en-IN
hi-IN
gu-IN
```

Not:

```
USER_INVITATION_ENGLISH

USER_INVITATION_HINDI

USER_INVITATION_GUJARATI
```

Locale-specific content belongs to:

```
notification_templates
```

Phase 1 initially uses English while keeping the data model localization-ready.

* * *

# 20\. Provider Independence

`notification_types` must not contain provider-specific information such as:

```
Azure ACS sender address

Azure ACS connection information

Firebase project information

FCM token

Provider API key

Provider message ID
```

The notification type represents:

```
Business communication intent
```

Provider configuration belongs to Notification infrastructure/configuration.

Provider delivery state belongs to:

```
notification_deliveries

notification_delivery_attempts
```

* * *

# 21\. Identity Boundary

Notification types may represent Identity-originated communication such as:

```
USER_INVITATION

USER_WELCOME

LOGIN_OTP

PASSWORD_RESET
```

Notifications does not own:

```
User lifecycle

MFA challenge lifecycle

Password-reset lifecycle

Current user email master data

Device push-token lifecycle
```

Conceptually:

```
Identity
    ↓
Requests LOGIN_OTP notification
    ↓
Notifications
    ↓
Resolve type/channel/template
    ↓
Deliver
```

Identity remains authoritative for the underlying authentication process.

* * *

# 22\. Push Notification Boundary

Notifications does not own:

```
user_devices

device_push_tokens
```

Those remain owned by Identity.

For PUSH delivery:

```
Notification Recipient
    ↓
user_id
    ↓
Notifications requests active push registrations
    ↓
Identity
    ↓
0..N active device_push_tokens
    ↓
Firebase / FCM
```

One recipient can therefore receive the same push notification on multiple active devices.

The Notification type remains device-independent.

* * *

# 23\. Authorization Boundary

Notification types may represent Authorization-originated events such as:

```
ROLE_ASSIGNED

ROLE_REVOKED

PERMISSION_CHANGED
```

Notifications does not own:

```
Roles

Permissions

User-role assignments

Authorization scopes
```

Authorization provides the relevant business context.

Notifications owns communication processing.

* * *

# 24\. Tenant Boundary

Template placeholders may include:

```
bankName

regionName

branchName
```

Notifications must not maintain authoritative copies of Tenant Management master data.

The required contextual values should be supplied/resolved through the appropriate module integration.

* * *

# 25\. Marketing and Broadcast Behavior

`MARKETING` and optional `BROADCAST` notifications must respect user preferences and applicable consent rules.

Category answers:

```
WHAT kind of communication is this?
```

Audience answers:

```
WHO should receive it?
```

These concepts must remain separate.

For example:

```
MARKETING
    +
ALL_USERS
```

is possible.

So is:

```
SYSTEM
    +
ALL_USERS
```

but their preference and mandatory-delivery policies may be completely different.

* * *

# 26\. Audit Requirements

Configuration changes to notification types should be auditable.

Examples:

```
Notification type activated

Notification type deactivated

Mandatory policy changed

Priority changed

Scheduling policy changed

Broadcast policy changed

Required placeholders changed
```

Operational notification delivery history remains owned by Notifications.

Immutable compliance/audit history remains owned by the platform Audit capability.

* * *

# 27\. Security / Data Classification

`notification_types` contains:

```
Configuration / Metadata
```

It must not contain:

```
User email addresses

Mobile numbers

FCM tokens

OTP values

Passwords

Rendered user-specific content

Provider credentials

Provider message IDs
```

* * *

# 28\. Developer Guidelines

## 28.1 Do Not Hard-Code Notification Content

Avoid:

```
if (type === 'USER_INVITATION') {
  subject = 'Welcome...';
}
```

Actual content belongs to:

```
notification_templates
```

* * *

## 28.2 Use Stable Notification Type Codes

Modules should request notifications using:

```
USER_INVITATION

LOGIN_OTP

REPORT_READY
```

rather than database display names.

* * *

## 28.3 Do Not Encode Channel in the Type Code

Avoid:

```
EMAIL_LOGIN_OTP

PUSH_REPORT_READY

IN_APP_APPROVAL_REQUESTED
```

Correct model:

```
notification_type
+
notification_type_channel
```

* * *

## 28.4 Do Not Encode Locale in the Type Code

Avoid:

```
USER_INVITATION_EN_IN
```

Correct model:

```
notification_type
+
channel
+
locale
```

through the template model.

* * *

## 28.5 Do Not Add Channel Boolean Columns

Do not add:

```
supports_email

supports_push

supports_sms

supports_whatsapp
```

to this table.

Channel relationships belong to:

```
notification_type_channels
```

* * *

## 28.6 Validate Required Placeholders Before Queueing

A notification request must not enter asynchronous processing when required template variables are missing.

Example:

```
USER_INVITATION requires:

recipientName

invitationUrl

expiresAt
```

If:

```
invitationUrl
```

is missing:

```
Reject notification request
```

rather than failing later inside a delivery worker.

* * *

## 28.7 Keep Mandatory Policy Explicit

Do not infer mandatory behavior purely from:

```
SYSTEM

TRANSACTIONAL
```

Use:

```
notification_types.is_mandatory
```

for overall notification suppression policy and:

```
notification_type_channels.is_mandatory
```

for channel-specific preference enforcement.

* * *

## 28.9 Do Not Hard-Delete Notification Types

Use:

```
ACTIVE
    ↓
INACTIVE
```

to preserve:

```
Historical references

Delivery traceability

Audit context
```

* * *

# 30\. Entity Summary

```
Entity:
notification_types

Purpose:
Defines the logical notification/event types understood by the platform

Store:
SQL

Ownership:
Notifications Module

System-Defined:
Yes

Admin Configurable:
Not in Phase 1

Future Admin Configurable:
Possible

Channel Configuration:
Externalized to notification_type_channels

Supports Future Channels:
Yes

Supports Multiple Locales:
Yes

Supports User Preferences:
Yes

Supports Mandatory Notifications:
Yes

Supports Scheduling:
Per type

Supports Broadcast:
Per type

Contains Actual Template Content:
No

Contains Recipient Data:
No

Contains Provider Configuration:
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
WHICH delivery channels may be used

Notification Template
        ↓
HOW that channel + locale is rendered

Notification
        ↓
A concrete occurrence of that communication

Recipient
        ↓
WHO actually receives it

Delivery
        ↓
WHAT happened for a recipient/channel
```

## Maximum priority constraints and release order

| Notification type | Maximum priority |
| --- | --- |
| `LOGIN_OTP` | `CRITICAL` |
| `ACTIVATION_OTP` | `CRITICAL` — **approved future metadata**, applied when the type is added; not currently seeded or usable |
| `PASSWORD_RESET` | `CRITICAL` |
| `USER_REACTIVATED` | `CRITICAL` |
| `USER_INVITATION` | `CRITICAL` |
| `SECURITY_ALERT` | `CRITICAL` |
| `PASSWORD_CHANGED` | `HIGH` |
| `APPROVAL_REQUESTED` | `HIGH` |
| `SYSTEM_MAINTENANCE` | `HIGH` |
| `USER_WELCOME` | `NORMAL` |
| `APPROVAL_APPROVED` | `NORMAL` |
| `APPROVAL_REJECTED` | `NORMAL` |
| `REPORT_READY` | `NORMAL` |
| `BROADCAST_MESSAGE` | `NORMAL` |
| `MARKETING_CAMPAIGN` | `LOW` |

- **Storage.** The cap is stored in `notification_types.max_priority` (`NVARCHAR(20) NULL`). CHECKs

keep it a known priority and never below `default_priority`. The type seeder writes and reconciles it, and defaults are unchanged.

- **Missing cap.** A type with no stored maximum is capped at its own default.

- **Release order.** Apply the follow-up schema migration and reconcile/verify caps for all existing types before enabling enforcing application instances. Verify LOGIN\_OTP, PASSWORD\_RESET and USER\_INVITATION accept CRITICAL. Run seeding during a controlled rollout before traffic is switched; a window that refuses Identity authentication/recovery messages is unacceptable. Unknown custom types with a missing cap still use their own default. ACTIVATION\_OTP remains future metadata until its type/channel/template prerequisites exist.

`CK_notification_types_max_priority` accepts only LOW/NORMAL/HIGH/CRITICAL or NULL; `CK_notification_types_priority_order` requires a non-null cap at least the default. Seed/upsert cap metadata and verify Identity CRITICAL acceptance before enabling enforcement.

## Change note (2026-11-01, My Page)

Added the column allows\_external\_recipients BIT NOT NULL DEFAULT 0 (migration 20261031100000\_notifications\_external\_recipients; docs/decisions/2026-10-31-my-page.md M14; ADR-0064). Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified. A request with an EXTERNAL\_EMAIL audience for a type where it is 0 is refused with 6010 (3.5.9.9). The seed now defines 18 types (3.7.5).

## Change note (2026-11-01, My Page C27)

The seeded notification\_types set is now 20 types: TARGET\_REASSIGNMENT\_APPROVED and TARGET\_REASSIGNMENT\_REJECTED (OPERATIONAL, default and maximum priority NORMAL, not mandatory, allow\_scheduling 0, allow\_broadcast 0, allows\_external\_recipients 0; see 3.7.5) join TARGET\_REASSIGNMENT\_REQUESTED. The earlier counts of 17 and 18 are superseded. Implemented on local branch feat/my-page; local validation only.
