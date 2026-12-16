---
pageId: "84279297"
title: "3.6.9. Notification"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-09-24T09:23:09.774Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/84279297/3.6.9.+Notification"
parentId: "4816905"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9. Notification

## 1\. Purpose

This page is the central index for all database entities owned by the **Notifications module**.

The Notifications module is responsible for creating, scheduling, rendering, delivering, and tracking platform notifications across supported communication channels.

It answers questions such as:

```text
What type of notification should be sent?

Which channels may carry the notification?

Which template and locale should be used?

Who is the intended audience?

Which users actually belong to that audience at send time?

Which channels is each recipient eligible to receive?

What are the user's notification preferences?

Was the notification delivered successfully?

Should a failed delivery be retried?

Was an in-app notification read, archived, or dismissed?

Which provider/device delivery attempts occurred?

Which files are associated with the notification?
```

Initial delivery channels are:

```
EMAIL

PUSH

IN_APP
```

Initial provider integrations are:

```
EMAIL
    → Azure Communication Services (ACS)

PUSH
    → Firebase Cloud Messaging (FCM)

IN_APP
    → Internal platform delivery
```

The model is designed to support future channels such as:

```
SMS

WHATSAPP
```

without requiring separate notification schemas for each channel.

The Notifications data model supports:

- Database-driven notification templates

- System-defined notification types

- Multiple channels per notification type

- Future channel extensibility

- Localization-ready templates

- English fallback in Phase 1

- Single-user notifications

- Multiple explicit users

- Role-based audiences

- Tenant-based audiences

- Region-based audiences

- Branch-based audiences

- Platform-wide broadcasts

- Recipient resolution at send time

- Recipient deduplication

- Asynchronous processing

- Scheduled notifications

- Notification cancellation

- Optional notification expiry

- Notification priorities

- Independent channel success/failure

- Configurable retry handling

- Per-recipient and per-channel delivery tracking

- Multiple PUSH devices per user

- User notification preferences

- Mandatory notification/channel policies

- Marketing opt-out behavior

- In-app read lifecycle

- Structured navigation targets

- Source module/resource correlation

- Notification idempotency

- Provider message tracking

- Operational delivery history

- Attachment metadata with external object storage

- Separate operational and immutable audit history

This page should remain a lightweight navigation and overview page.

Detailed schema design belongs on the individual entity pages.

* * *

## 2\. Notifications Entity Index

| # | Entity Name | Data Store | Purpose | Status | Documentation |
| --- | --- | --- | --- | --- | --- |
| 1 | `notification_types` | SQL | Defines the logical notification types understood by the platform | ✅ Documented | Notification Types |
| 2 | `notification_type_channels` | SQL | Defines which delivery channels each notification type supports and the applicable channel policy | ✅ Documented | Notification Type Channels |
| 3 | `notification_templates` | SQL | Stores channel-specific and locale-specific reusable notification content | ✅ Documented | Notification Templates |
| 4 | `notifications` | SQL | Stores each concrete logical notification occurrence and its orchestration lifecycle | ✅ Documented | Notifications |
| 5 | `notification_audiences` | SQL | Defines the intended audience selectors for a notification | ✅ Documented | Notification Audiences |
| 6 | `notification_recipients` | SQL | Stores the actual deduplicated users resolved from notification audiences at send time | ✅ Documented | Notification Recipients |
| 7 | `notification_deliveries` | SQL | Stores one recipient/channel delivery and its summarized delivery lifecycle | ✅ Documented | Notification Deliveries |
| 8 | `notification_delivery_attempts` | SQL | Stores individual provider/device delivery attempts and retries | ✅ Documented | Notification Delivery Attempts |
| 9 | `user_notification_preferences` | SQL | Stores user notification preferences by notification type/category and channel | ✅ Documented | User Notification Preferences |
| 10 | `notification_attachments` | SQL | Stores attachment metadata and secure external-storage references associated with notifications | ✅ Documented | Notification Attachments |

Total Core Notifications SQL Entities:

```
10
```

Notification attachment binary content is not stored in SQL.

The attachment entity stores metadata and references while binary content is stored in:

```
Azure Blob Storage
```

Notification security/compliance audit events are published separately to the platform Audit capability.

Audit persistence is therefore **not** counted as a Notifications-owned entity.

* * *

## 3\. Notifications Entity Relationships

The high-level Notifications data model is:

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

notification_types
        │
        │ 1:N
        ▼
notifications
    │
    ├── notification_audiences
    │          │
    │          │ Audience Resolution
    │          ▼
    ├── notification_recipients
    │          │
    │          │ 1:N
    │          ▼
    │   notification_deliveries
    │          │
    │          │ 1:N
    │          ▼
    │   notification_delivery_attempts
    │
    └── notification_attachments

users
  │
  └── user_notification_preferences
```

Conceptually:

```
Notification Type
        ↓
Defines WHAT communication exists

Notification Type Channel
        ↓
Defines WHICH channels may carry it

Notification Template
        ↓
Defines HOW each channel + locale is rendered

Notification
        ↓
Represents one concrete occurrence

Audience
        ↓
Defines WHO is intended

Recipient
        ↓
Defines WHO actually matched at send time

Delivery
        ↓
Defines WHICH channel applies to each recipient

Delivery Attempt
        ↓
Defines WHAT happened with a provider/device endpoint
```

* * *

## 4\. Responsibility of Each Entity

### `notification_types`

Answers:

```
What logical notification types does the platform understand?
```

Examples:

```
USER_INVITATION

USER_WELCOME

LOGIN_OTP

PASSWORD_RESET

APPROVAL_REQUESTED

APPROVAL_APPROVED

REPORT_READY

SYSTEM_MAINTENANCE

SECURITY_ALERT

MARKETING_CAMPAIGN

BROADCAST_MESSAGE
```

The entity defines business-level notification characteristics such as:

```
Category

Default Priority

Mandatory Policy

Scheduling Policy

Broadcast Policy

Required Placeholders

Lifecycle Status
```

It does not define:

```
Channels

Templates

Recipients

Provider delivery
```

Channel configuration is externalized to:

```
notification_type_channels
```

* * *

### `notification_type_channels`

Answers:

```
Through which channels may this notification type be delivered?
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

can be added without changing the `notification_types` schema.

The entity also controls channel-level policy such as:

```
is_mandatory

is_default

status
```

This allows:

```
SECURITY_ALERT

EMAIL
    → mandatory

PUSH
    → optional

IN_APP
    → mandatory
```

* * *

### `notification_templates`

Answers:

```
How should this notification appear
for a particular channel and locale?
```

Example:

```
REPORT_READY
    ├── EMAIL / en-IN
    ├── PUSH / en-IN
    └── IN_APP / en-IN
```

Future localization may support:

```
en-IN

hi-IN

gu-IN
```

without creating new notification types.

Phase 1 uses:

```
en-IN
```

with English as the fallback locale.

Templates are:

```
Database-driven

System-defined

Channel-specific

Locale-specific

Provider-independent
```

* * *

### `notifications`

Answers:

```
What concrete notification occurrence was created?

Why was it created?

When should it be processed?
```

Stores notification-level information such as:

```
Notification Type

Category Snapshot

Priority

Status

Scheduled At

Expires At

Template Variables

Navigation Target

Source Module

Source Event

Resource Type

Resource ID

Idempotency Key
```

One business notification should normally create:

```
One notifications row
```

not:

```
One row per recipient

or

One row per channel
```

* * *

### `notification_audiences`

Answers:

```
Who should receive this notification conceptually?
```

Supported audience types include:

```
USER

ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

Multiple explicit users are represented as multiple:

```
USER
```

audience rows.

Audience intent remains preserved even after actual recipients are resolved.

* * *

### `notification_recipients`

Answers:

```
Which users actually matched the audience at send time?
```

Recipient resolution produces:

```
One row per user per notification
```

regardless of how many audience selectors matched the user.

Example:

```
Audience 1:
ROLE = BANK_HR_HEAD

Audience 2:
TENANT = BANK_A

U100 matches both
```

Result:

```
One recipient:

N100 + U100
```

Recipient records support:

```
Deduplication

Locale

Recipient-specific template variables

Recipient lifecycle

Preference processing
```

* * *

### `notification_deliveries`

Answers:

```
Through which channel is this recipient being notified?

What is the summarized result for that recipient/channel?
```

Granularity:

```
One Recipient
+
One Channel
```

Example:

```
U100
    ├── EMAIL Delivery
    ├── PUSH Delivery
    └── IN_APP Delivery
```

The entity owns:

```
Channel Delivery Status

Destination Snapshot

Rendered Content Snapshot

Provider Snapshot

Retry Summary

In-App Lifecycle
```

In-app states include:

```
UNREAD

READ

ARCHIVED

DISMISSED
```

* * *

### `notification_delivery_attempts`

Answers:

```
What concrete provider/device attempt occurred?

Did it succeed?

Was the failure retryable?
```

Example EMAIL:

```
EMAIL Delivery
    ↓
Attempt 1 → Azure ACS → Temporary Failure
    ↓
Attempt 2 → Azure ACS → Success
```

Example PUSH:

```
PUSH Delivery
    │
    ├── Device A → SUCCESS
    ├── Device B → INVALID_PUSH_TOKEN
    └── Device C → SUCCESS
```

The entity preserves:

```
Provider

Destination Endpoint

Device Reference

Push Token Reference

Provider Message ID

Provider Error

Normalized Failure

Retry Classification

Attempt Timing
```

Detailed attempt history has:

```
30-day retention
```

* * *

### `user_notification_preferences`

Answers:

```
Which optional notification types/categories
does this user want through which channels?
```

Supports:

```
User
+
Notification Type
+
Channel
```

and broader:

```
User
+
Category
+
Channel
```

preferences.

Example:

```
U100

REPORT_READY + EMAIL
    → ENABLED

REPORT_READY + PUSH
    → DISABLED

REPORT_READY + IN_APP
    → ENABLED
```

Preference resolution must respect mandatory notification/channel policies.

* * *

### `notification_attachments`

Answers:

```
Which files are associated with this notification?
```

Stores:

```
Storage Reference

File Name

Content Type

File Size

Checksum

Inline Metadata

Attachment Status

Expiry
```

Binary content remains in:

```
Azure Blob Storage
```

Attachment delivery is planned for:

```
Phase 2
```

while the data model provides the capability from the beginning.

* * *

## 5\. Notification Channels

Initial channels are:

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

Channel values should be represented through Notification module code constants.

Do not create separate tables such as:

```
email_notifications

push_notifications

sms_notifications

whatsapp_notifications
```

The generic model is:

```
Notification
    ↓
Recipient
    ↓
Delivery
        +
Channel
```

This keeps future channel expansion schema-independent.

* * *

## 6\. Provider Model

Initial provider mapping is:

```
EMAIL
    → Azure Communication Services

PUSH
    → Firebase Cloud Messaging

IN_APP
    → Internal platform capability
```

Channel and provider must remain separate concepts.

```
EMAIL
    ≠
AZURE_ACS

PUSH
    ≠
FCM
```

Channels describe:

```
HOW the user is communicated with
```

Providers describe:

```
WHICH technical service performs that delivery
```

Provider integrations should therefore remain behind Notifications provider abstractions.

* * *

## 7\. Database-Driven Templates

All notification content is template-driven.

Calling modules should request:

```
Notification Type

Audience

Template Variables

Source Context

Scheduling Context
```

rather than submitting arbitrary provider-specific rendered content.

Example:

```
Identity
    ↓
LOGIN_OTP

Variables:
recipientName
otp
expiresInMinutes
```

Notifications resolves:

```
Notification Type

Channel

Locale

Template

Placeholder Contract
```

and performs rendering.

* * *

## 8\. Localization

Templates support:

```
Notification Type
+
Channel
+
Locale
```

Example:

```
USER_INVITATION
    ↓
EMAIL
    ├── en-IN
    ├── hi-IN
    └── gu-IN
```

Phase 1 initially uses:

```
en-IN
```

Template resolution follows:

```
Recipient Preferred Locale
        ↓
Template Available?
    ├── Yes → Use it
    └── No
          ↓
      English Fallback
```

Locale must not be encoded into:

```
notification_types.code
```

or:

```
notification_type_channels.channel
```

* * *

## 9\. Notification Categories

Initial categories are:

```
TRANSACTIONAL

OPERATIONAL

SYSTEM

MARKETING

BROADCAST
```

Examples:

```
USER_INVITATION
    → TRANSACTIONAL

APPROVAL_REQUESTED
    → OPERATIONAL

LOGIN_OTP
    → SYSTEM

MARKETING_CAMPAIGN
    → MARKETING

BROADCAST_MESSAGE
    → BROADCAST
```

Category represents:

```
WHAT kind of communication is this?
```

Audience represents:

```
WHO should receive it?
```

These must remain separate concepts.

* * *

## 10\. Notification Priority

Initial priority values are:

```
LOW

NORMAL

HIGH

CRITICAL
```

Examples:

```
MARKETING_CAMPAIGN
    → LOW

REPORT_READY
    → NORMAL

APPROVAL_REQUESTED
    → HIGH

LOGIN_OTP
    → CRITICAL
```

Priority may influence:

```
Queue Priority

Worker Scheduling

Push Urgency

In-App Presentation
```

Actual processing behavior belongs to Notification configuration/runtime policy.

* * *

## 11\. Audience Model

Notifications supports:

```
Single User

Multiple Explicit Users

Role

Tenant

Region

Branch

All Users
```

Persistence uses normalized selectors:

```
USER

ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

For multiple explicit users:

```
U100
U200
U300
```

store:

```
USER → U100

USER → U200

USER → U300
```

rather than:

```
JSON array

CSV

Comma-separated IDs
```

* * *

## 12\. Audience Resolution

Dynamic audiences are resolved at:

```
Send Time
```

This applies to:

```
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

Example:

```
Monday:
Notification scheduled for Friday

Audience:
BANK_HR_HEAD / BANK_A
```

Thursday:

```
U100 loses role

U200 receives role
```

Friday:

```
Resolve current membership
        ↓
U100 excluded

U200 included
```

This ensures scheduled notifications use current platform state.

* * *

## 13\. Recipient Deduplication

One user may match multiple audiences.

Example:

```
Audience 1:
BANK_HR_HEAD

Audience 2:
BANK_A
```

U100 may satisfy both.

Recipient resolution should perform:

```
Audience Results
        ↓
Union
        ↓
Deduplicate by user_id
        ↓
notification_recipients
```

The database additionally enforces:

```
notification_id
+
user_id
=
UNIQUE
```

* * *

## 14\. Asynchronous Processing

Notification delivery should be asynchronous.

Conceptually:

```
Calling Module
        ↓
Create Notification
        ↓
Persist Notification
        ↓
Queue Processing
        ↓
Return to Caller
```

Worker:

```
Notification
        ↓
Resolve Audience
        ↓
Resolve Recipients
        ↓
Resolve Channels
        ↓
Evaluate Preferences
        ↓
Resolve Templates
        ↓
Render
        ↓
Create Deliveries
        ↓
Provider / In-App Processing
```

The platform may eventually have approximately:

```
45,000 users
```

so broad audiences must be:

```
Batched

Asynchronous

Retryable

Memory-Safe
```

* * *

## 15\. Scheduling, Expiry and Cancellation

Notifications may support:

```
Immediate Delivery

Scheduled Delivery
```

Example:

```
REPORT_READY
scheduled_at = tomorrow
```

Scheduled notifications may be cancelled before dispatch.

Notifications may also optionally define:

```
expires_at
```

After expiry:

```
Do not create new deliveries

Do not perform new retries
```

Scheduling capability is controlled by:

```
notification_types.allow_scheduling
```

* * *

## 16\. User Preferences

User preferences support:

```
TYPE + CHANNEL
```

and:

```
CATEGORY + CHANNEL
```

resolution.

Recommended precedence:

```
1. Mandatory Notification / Channel Policy

2. Type + Channel Preference

3. Category + Channel Preference

4. Type-Channel Default

5. Platform Default
```

Preferences are evaluated at:

```
Send Time
```

so scheduled notifications respect the user's current preference.

* * *

## 17\. Mandatory Notifications

Two mandatory-policy levels exist.

Notification level:

```
notification_types.is_mandatory
```

answers:

```
May the notification itself be completely suppressed?
```

Channel level:

```
notification_type_channels.is_mandatory
```

answers:

```
May this specific channel be disabled?
```

Example:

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

User preference may suppress PUSH but not EMAIL or IN\_APP.

* * *

## 18\. Marketing and Broadcast Preferences

Marketing communication must respect applicable user preference/consent.

Example:

```
MARKETING_CAMPAIGN
Audience = ALL_USERS
```

does not mean:

```
Send every channel to every user
```

Instead:

```
Resolve Audience
        ↓
Resolve Recipient
        ↓
Evaluate Individual Preference
        ↓
Create or Suppress Channel Delivery
```

Broadcast targeting does not override individual optional notification preferences.

* * *

## 19\. Channel Failure Independence

Each recipient/channel delivery is independent.

Example:

```
U100

EMAIL
    → DELIVERED

PUSH
    → FAILED

IN_APP
    → DELIVERED
```

Recipient result may become:

```
PARTIALLY_FAILED
```

rather than causing every channel to be treated as failed.

This principle also applies across recipients.

* * *

## 20\. Retry Model

Retry behavior is controlled at the delivery/attempt level.

Examples of retryable failures:

```
Provider Timeout

Provider Unavailable

Temporary Network Failure

Provider Rate Limiting
```

Examples of non-retryable failures:

```
Invalid Email Address

Invalid Push Token

Permanent Provider Rejection

Invalid Destination
```

Retry settings should be runtime configurable.

Detailed individual attempts are preserved in:

```
notification_delivery_attempts
```

while summarized channel state remains in:

```
notification_deliveries
```

* * *

## 21\. Multi-Device PUSH Model

Identity owns:

```
user_devices

device_push_tokens
```

Notifications does not duplicate those entities.

For PUSH:

```
Notification Recipient U100
        ↓
One PUSH Delivery
        ↓
Identity resolves active device_push_tokens
        ↓
Device A
Device B
Device C
        ↓
Individual FCM Attempts
```

Therefore:

```
1 User
    ↓
1 PUSH Delivery
    ↓
0..N Device Attempts
```

A user logged in on multiple devices is fully supported by this design.

* * *

## 22\. Invalid PUSH Token Handling

When FCM returns an invalid/unregistered token:

```
Notification Attempt
        ↓
Record INVALID_PUSH_TOKEN
        ↓
Notify Identity through module contract
        ↓
Identity updates device_push_tokens lifecycle
```

Notifications must not directly modify Identity tables.

* * *

## 23\. In-App Notification Model

An IN\_APP delivery becomes the durable notification-center record for the recipient.

Lifecycle:

```
DELIVERED
    ↓
UNREAD
    ↓
READ / ARCHIVED / DISMISSED
```

Frontend functionality includes:

```
List Notifications

Unread Badge Count

Mark as Read

Archive

Dismiss

Navigate to Structured Target
```

Read state is backend-owned.

The frontend explicitly requests:

```
Mark As Read
```

when the notification is clicked/processed.

* * *

## 24\. Structured Navigation

Concrete notifications may contain structured navigation context such as:

```json
{
  "targetType": "REPORT_DETAILS",
  "resourceType": "REPORT",
  "resourceId": "R100",
  "action": "VIEW"
}
```

The authoritative data model should not depend solely on raw frontend routes such as:

```
/reports/R100
```

Structured navigation allows frontend routing to evolve independently.

* * *

## 25\. Idempotency

Notifications must prevent duplicate user communication caused by caller retries or event replay.

Example:

```
Approval event submitted
        ↓
Caller timeout
        ↓
Caller retries same event
```

The platform should not create:

```
Two EMAIL messages

Two PUSH notifications

Two IN_APP notifications
```

A source-scoped idempotency model such as:

```
source_module
+
idempotency_key
```

is used to protect notification creation.

* * *

## 26\. Source Correlation

Notifications preserve their originating context.

Examples:

```
source_module

source_event_type

resource_type

resource_id
```

Example:

```
source_module = REPORTING

source_event_type = REPORT_GENERATED

resource_type = REPORT

resource_id = R100

notification_type = REPORT_READY
```

The source module remains authoritative for the business resource.

Notifications owns only the resulting communication lifecycle.

* * *

## 27\. Attachments

Attachments are provisioned in the data model for future Phase 2 delivery.

The model stores:

```
Attachment Metadata
+
Secure Storage Reference
```

while binary content remains in:

```
Azure Blob Storage
```

Do not store binary files as:

```
VARBINARY(MAX)
```

inside the Notifications SQL database.

The attachment model supports:

```
Multiple Files

Content Type

File Size

Checksum

Inline Email Assets

Expiry

Future Channel Capabilities
```

* * *

## 28\. Retention

Detailed provider/device attempt history:

```
notification_delivery_attempts
```

has an agreed operational retention of:

```
30 days
```

Summarized delivery history may remain longer according to notification retention policy.

In-app notifications also have a separate, longer configurable retention period.

Therefore:

```
Delivery Attempt Retention
        ≠
In-App Notification Retention
```

* * *

## 29\. Audit Model

Notifications operational history and immutable Audit history remain separate.

Notifications owns operational information such as:

```
Notification Lifecycle

Recipient Resolution

Delivery Status

Delivery Attempts

Provider Result

Read State
```

The platform Audit capability owns immutable compliance/security events where required.

Examples that may warrant Audit events include:

```
Notification configuration changed

Scheduled notification cancelled

Critical mandatory notification permanently failed

Administrative preference change
```

Ordinary provider attempts do not necessarily require immutable Audit events.

* * *

## 30\. Module Boundary

Notifications owns:

```
Notification Types

Notification Channels

Templates

Notification Orchestration

Audience Definitions

Recipient Materialization

Notification Preferences

Scheduling

Rendering

Delivery

Retries

Provider Integration

In-App Lifecycle

Attachment Associations
```

Identity owns:

```
Users

Current Email

Authentication

User Devices

Device Push Tokens
```

Authorization owns:

```
Roles

User-Role Assignments

Authorization Scopes
```

Tenant/User Management owns authoritative:

```
Tenant

Region

Branch

Organizational Membership
```

Audit owns:

```
Immutable Audit Events
```

Conceptually:

```
Identity / Authorization / Tenant / Approval / Reporting
                         ↓
                Notification Request
                         ↓
                   Notifications
                         ↓
        ┌────────────────┼────────────────┐
        │                │                │
        ▼                ▼                ▼
      EMAIL             PUSH            IN_APP
        │                │
        ▼                ▼
   Azure ACS            FCM
```

Notifications may reference entities owned by other modules but must not directly modify those modules' tables.

* * *

## 31\. Identity Integration

Identity may trigger Notifications for:

```
USER_INVITATION

USER_WELCOME

LOGIN_OTP

PASSWORD_RESET

PASSWORD_CHANGED

SECURITY_ALERT
```

Normal email resolution:

```
Recipient user_id
        ↓
Identity
        ↓
Current Email
        ↓
Delivery Destination Snapshot
```

For security-sensitive flows such as invitation/password reset, the originating workflow may provide the exact authoritative intended destination where required.

* * *

## 32\. Authorization Integration

Authorization may trigger notifications such as:

```
ROLE_ASSIGNED

ROLE_REVOKED

PERMISSION_CHANGED
```

Authorization also participates in:

```
ROLE
```

audience resolution.

Conceptually:

```
Notifications
        ↓
Authorization Port
        ↓
Resolve users matching role/scope
        ↓
Notifications materializes recipients
```

Notifications must not directly query Authorization repositories.

* * *

## 33\. Tenant / Region / Branch Integration

Notifications may target:

```
TENANT

REGION

BRANCH
```

audiences.

The authoritative hierarchy remains outside Notifications.

Notifications preserves:

```
target_tenant_id

target_region_id

target_branch_id
```

as audience intent and resolves membership through the appropriate module contracts at send time.

* * *

## 34\. Provider Independence

Business modules should never depend directly on:

```
Azure ACS

Firebase FCM

Future SMS Provider

Future WhatsApp Provider
```

Correct:

```
Business Module
        ↓
Notifications Contract
        ↓
Notification Provider Abstraction
        ↓
Provider
```

This keeps external provider implementation independent from business workflows.

* * *

## 35\. Notifications Data Model Principles

The Notifications data model should maintain the following principles:

```
Database-driven templates

System-defined notification types

Generic channel model

Future-channel extensibility

Provider independence

Localization readiness

English fallback

Audience intent preservation

Recipient resolution at send time

Recipient deduplication

Asynchronous delivery

Batch processing for large audiences

Independent recipient/channel delivery state

Configurable retry policy

Mandatory notification/channel policy

User preference enforcement

Marketing consent/opt-out support

Multiple-device PUSH support

In-app backend-owned read state

Structured navigation

Notification idempotency

Source-resource correlation

Operational provider history

Separate immutable Audit history

Attachment binary storage outside SQL

No direct cross-module table mutation
```

* * *

## 36\. Notifications Entity Summary

```
Notifications
│
├── notification_types
│
├── notification_type_channels
│
├── notification_templates
│
├── notifications
│
├── notification_audiences
│
├── notification_recipients
│
├── notification_deliveries
│
├── notification_delivery_attempts
│
├── user_notification_preferences
│
└── notification_attachments
```

Total Core Notifications Entities:

```
10 SQL Entities
```

External dependencies include:

```
Azure Blob Storage
    → Attachment binary content

Azure Communication Services
    → EMAIL delivery

Firebase Cloud Messaging
    → PUSH delivery

Identity
    → User email / device push registrations

Authorization
    → Role-based recipient resolution

Tenant / User Management
    → Tenant / region / branch audience resolution

Audit
    → Immutable compliance/security events
```

* * *

## 37\. Documentation Status

| Entity | Status |
| --- | --- |
| `notification_types` | ✅ Documented |
| `notification_type_channels` | ✅ Documented |
| `notification_templates` | ✅ Documented |
| `notifications` | ✅ Documented |
| `notification_audiences` | ✅ Documented |
| `notification_recipients` | ✅ Documented |
| `notification_deliveries` | ✅ Documented |
| `notification_delivery_attempts` | ✅ Documented |
| `user_notification_preferences` | ✅ Documented |
| `notification_attachments` | ✅ Documented |

* * *

## 38\. Detailed Entity Page Standard

Each Notifications entity should have its own detailed Confluence page covering:

```
1. Entity Name

2. Purpose

3. Table Definition

4. Example Records

5. Allowed Status / Type Values
   where applicable

6. Lifecycle / Processing Behavior
   where applicable

7. Constraints

8. Recommended Indexes

9. Relationships

10. Module Boundaries
    where applicable

11. Audit Requirements

12. Security / Data Classification

13. Developer Guidelines

14. Entity Summary
```

Use the standard SQL property table:

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

* * *

## 39\. Final Principle

Notifications should be modeled around:

```
WHAT
    ↓
Notification Type

THROUGH WHICH CHANNEL
    ↓
Notification Type Channel

HOW IT LOOKS
    ↓
Notification Template

WHEN / WHY
    ↓
Notification

WHO IS INTENDED
    ↓
Notification Audience

WHO ACTUALLY MATCHED
    ↓
Notification Recipient

HOW EACH USER RECEIVES IT
    ↓
Notification Delivery

WHAT ACTUALLY HAPPENED
    ↓
Notification Delivery Attempt

WHAT THE USER PREFERS
    ↓
User Notification Preference

WHICH FILES ARE ASSOCIATED
    ↓
Notification Attachment
```

The resulting model should remain:

```
Generic

Database-driven

Multi-channel

Future-channel ready

Provider-independent

Localization-ready

Audience-aware

Preference-aware

Multi-device capable

Asynchronous

Schedulable

Retryable

Idempotent

Scalable to platform-wide broadcasts

Operationally traceable

Auditable

Microservice-ready
```

without coupling business modules directly to notification providers, device-token persistence, or notification delivery infrastructure.
