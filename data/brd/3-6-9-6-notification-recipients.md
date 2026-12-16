---
pageId: "84312068"
title: "3.6.9.6. Notification Recipients"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-31T21:57:39.073Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/84312068/3.6.9.6.+Notification+Recipients"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.6. Notification Recipients

|  |
| --- |

# Entity: `notification_recipients`

# 1\. Entity Name

`notification_recipients`

* * *

# 2\. Purpose

The `notification_recipients` entity stores the actual users resolved to receive a concrete notification.

It answers:

```text
WHO actually matched the notification audience
at send time?
```

This entity is different from:

```
notification_audiences
```

which defines:

```
WHO was intended conceptually?
```

For example:

```
Notification:
SYSTEM_MAINTENANCE

Audience:
ROLE = BANK_HR_HEAD
TENANT = BANK_A
```

At send time:

```
Authorization resolves:

U100
U200
U300
```

The resulting records are:

```
notification_recipients

N100 + U100
N100 + U200
N100 + U300
```

Conceptually:

```
notifications
        ↓
notification_audiences
        ↓
Audience Resolution
        ↓
notification_recipients
        ↓
Channel / Preference Resolution
        ↓
notification_deliveries
```

The recipient is always represented at:

```
USER level
```

regardless of whether the original audience was:

```
USER

ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

This gives the delivery pipeline one consistent recipient model.

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `notification_recipient_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier for the resolved recipient |
| `notification_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | No | — | References `notifications.notification_id` |
| user\_id | UNIQUEIDENTIFIER | — | No | No | Yes\* | No | Yes | — | Resolved recipient user; null for an external recipient. Exactly one of user\_id and external\_email is set (CK\_notification\_recipients\_one\_target) |
| external\_email | NVARCHAR | 320 | No | No | No | No | Yes | NULL | Normalised (trimmed, lower-cased) address of a recipient who is not a platform user (EXTERNAL\_EMAIL audience, My Page, ADR-0064); set only when user\_id is null |
| `locale` | `NVARCHAR` | 20 | No | No | No | No | No | `en-IN` | Effective locale used for template resolution for this recipient |
| `recipient_variables_json` | `NVARCHAR(MAX)` | — | No | No | No | No | Yes | `NULL` | Recipient-specific template/context values |
| `resolution_metadata_json` | `NVARCHAR(MAX)` | — | No | No | No | No | Yes | `NULL` | Optional snapshot describing which audience selectors caused the user to match |
| `status` | `NVARCHAR` | 30 | No | No | No | No | No | `PENDING` | Aggregated lifecycle status for this recipient |
| `resolved_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp when the user was resolved as a recipient |
| `processing_started_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when recipient-specific processing started |
| `completed_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when all applicable recipient deliveries reached terminal state |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC creation timestamp |
| `updated_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | Latest UTC modification timestamp |
| `row_version` | `ROWVERSION` | — | No | No | No | No | No | Auto | Optimistic concurrency token |

`*` `user_id` logically references the platform user owned by Identity/User Management.

Notifications must not own or duplicate the user master record.

* * *

# 4\. Example Records

| Notification | User | Locale | Status | Resolution Source |
| --- | --- | --- | --- | --- |
| `LOGIN_OTP` | `U100` | `en-IN` | `PENDING` | Explicit USER audience |
| `REPORT_READY` | `U200` | `en-IN` | `PROCESSING` | TENANT = BANK\_A |
| `APPROVAL_REQUESTED` | `U300` | `en-IN` | `COMPLETED` | Explicit USER audience |
| `SYSTEM_MAINTENANCE` | `U400` | `en-IN` | `COMPLETED` | ALL\_USERS |
| `HR_POLICY_UPDATE` | `U500` | `en-IN` | `PARTIALLY_FAILED` | BANK\_HR\_HEAD + BANK\_A |
| `MARKETING_CAMPAIGN` | `U600` | `en-IN` | `SUPPRESSED` | REGION = WEST |

* * *

# 5\. Recipient Resolution

Recipients are created after resolving:

```
notification_audiences
```

at send time.

Conceptually:

```
Notification
        ↓
Audience Definitions
        ↓
Resolve Against Current Platform State
        ↓
Collect User IDs
        ↓
Deduplicate
        ↓
notification_recipients
```

Example:

```
Audience 1:
ROLE = BANK_HR_HEAD

Resolved:
U100
U200

Audience 2:
TENANT = BANK_A

Resolved:
U100
U200
U300
```

After deduplication:

```
U100
U200
U300
```

The notification therefore receives:

```
3 recipient rows
```

not:

```
5 recipient rows
```

* * *

# 6\. One Recipient Per User Per Notification

A user must appear only once as a recipient for a particular notification.

Recommended rule:

```
notification_id
+
user_id (or external_email for an external recipient)
=
UNIQUE
```

Example:

```
Notification N100

U100 matched:
ROLE = BANK_HR_HEAD

and:

TENANT = BANK_A
```

Correct:

```
N100 + U100
    → one notification_recipient
```

Incorrect:

```
N100 + U100
N100 + U100
```

Multiple audience matches must not cause duplicate end-user notifications.

* * *

# 7\. Audience Match Provenance

A user may have matched more than one audience definition.

Example:

```
U100 matched:

Audience A1
    ROLE = BANK_HR_HEAD

Audience A2
    TENANT = BANK_A
```

The recipient remains:

```
one row
```

but optional:

```
resolution_metadata_json
```

may preserve the audience-resolution snapshot.

Example:

```json
{
  "matchedAudienceIds": [
    "A1",
    "A2"
  ],
  "matchedAudienceTypes": [
    "ROLE",
    "TENANT"
  ]
}
```

This provides historical traceability without creating duplicate recipient rows.

The metadata should remain operational context and must not become the authoritative source for:

```
Roles

Tenant membership

Scope membership
```

* * *

# 8\. Recipient Resolution Timing

Recipients are resolved at:

```
Send Time
```

not notification creation time.

Example:

```
Monday:
Notification scheduled for Friday

Audience:
ROLE = BANK_HR_HEAD
TENANT = BANK_A
```

Monday membership:

```
U100
U200
```

Thursday:

```
U100 role revoked
U300 role assigned
```

Friday recipient resolution:

```
U200
U300
```

The generated recipient rows therefore represent:

```
Actual eligible users at dispatch time
```

* * *

# 9\. User Eligibility

Audience membership alone does not necessarily guarantee that the user should become a deliverable recipient.

Recipient resolution should apply the platform's agreed eligibility policy.

Examples may include:

```
User exists

User is eligible for the notification context

User account is not permanently deactivated

Applicable tenant relationship remains valid
```

The exact eligibility rules may differ by notification type.

For example:

```
LOGIN_OTP
```

already targets a specific Identity user in an active authentication flow.

Whereas:

```
MARKETING_CAMPAIGN
```

may require broader user and consent checks.

* * *

# 10\. Recipient Locale

`locale` represents the effective locale to use when resolving templates for this recipient.

Example:

```
U100
    preferred locale = gu-IN
```

Template resolution:

```
REPORT_READY / EMAIL / gu-IN
        ↓
Available?
    ├── Yes → use gu-IN
    └── No  → fallback to en-IN
```

Phase 1 uses:

```
en-IN
```

but the field supports future localization.

The final effective locale should be preserved on the recipient for traceability.

* * *

# 11\. Locale Resolution

Conceptually:

```
User preferred locale
        ↓
Available / supported?
        │
        ├── Yes
        │      ↓
        │   recipient.locale
        │
        └── No
               ↓
        Platform fallback locale
               ↓
            en-IN
```

Locale preference ownership may ultimately belong to:

```
User Management / User Preferences
```

Notifications consumes the resulting preference.

* * *

# 12\. Recipient-Specific Variables

Some template variables vary per recipient.

Example notification-level variables:

```
reportName
generatedAt
bankName
```

Recipient-level variables:

```
recipientName
preferredLanguage
```

Therefore final rendering may combine:

```
notifications.template_variables_json
        +
notification_recipients.recipient_variables_json
        ↓
Final Template Variables
```

Example:

Notification:

```json
{
  "reportName": "Monthly Performance Report",
  "generatedAt": "2026-09-23T10:00:00Z"
}
```

Recipient U100:

```json
{
  "recipientName": "Rahul"
}
```

Final render variables:

```json
{
  "recipientName": "Rahul",
  "reportName": "Monthly Performance Report",
  "generatedAt": "2026-09-23T10:00:00Z"
}
```

* * *

# 13\. Do Not Store Delivery Destination Here

The recipient identifies:

```
WHO
```

not:

```
WHERE a channel was delivered
```

Do not store:

```
email_address

mobile_number

FCM token

WhatsApp address
```

in `notification_recipients`.

Actual destinations belong to:

```
notification_deliveries

and/or

notification_delivery_attempts
```

depending on the channel.

This is important because one user may have:

```
1 email address

3 active push registrations

1 future SMS destination

1 future WhatsApp destination
```

while remaining:

```
one notification recipient
```

* * *

# 14\. Email Destination Resolution

For EMAIL delivery:

```
notification_recipient
        ↓
user_id
        ↓
Identity / User Management
        ↓
Current email
        ↓
notification_delivery
        ↓
Destination snapshot
```

Identity remains the authoritative source of the current email.

Notifications preserves the destination actually used at delivery time for historical traceability.

Changing the user's email later must not rewrite historical delivery records.

* * *

# 15\. Push Destination Resolution

For PUSH:

```
notification_recipient
        ↓
user_id
        ↓
Identity
        ↓
Active device_push_tokens
```

One recipient can therefore fan out to:

```
Device A

Device B

Device C
```

without creating three recipient rows.

Conceptually:

```
Recipient U100
        ↓
PUSH delivery
        ↓
3 active device endpoints
        ↓
3 provider/device attempts
```

Identity remains the owner of `device_push_tokens`; Notifications only consumes active registrations.

* * *

# 16\. User Preferences

After the recipient has been resolved, Notifications should evaluate:

```
user_notification_preferences
```

for applicable optional channels.

Example:

```
Recipient U100

REPORT_READY preferences:

EMAIL
    → ENABLED

PUSH
    → DISABLED

IN_APP
    → ENABLED
```

Result:

```
EMAIL delivery created

PUSH delivery suppressed

IN_APP delivery created
```

The recipient itself remains valid.

Preference evaluation determines:

```
Which deliveries are created
```

rather than whether the audience originally matched.

* * *

# 17\. Mandatory Channel Behavior

If a channel is:

```
notification_type_channels.is_mandatory = true
```

user opt-out must not suppress that channel.

Example:

```
LOGIN_OTP

EMAIL
    mandatory = true
```

Recipient U100:

```
EMAIL preference = disabled
```

Result:

```
EMAIL delivery still created
```

Mandatory policy belongs to type/channel configuration.

The recipient entity only records the resulting recipient lifecycle.

* * *

# 18\. Marketing and Consent Behavior

For MARKETING notifications:

```
Audience Match
        ↓
Recipient Resolution
        ↓
Preference / Consent Evaluation
        ↓
Eligible channels?
```

A user may be a valid audience member but have all marketing channels disabled.

Example:

```
U100 matched:
TENANT = BANK_A

Marketing preference:
EMAIL = disabled
PUSH = disabled
IN_APP = disabled
```

The recipient may transition to:

```
SUPPRESSED
```

because no eligible channel delivery should be created.

This is different from:

```
FAILED
```

Suppression is an intentional policy result, not a technical failure.

* * *

# 19\. Allowed Status Values

Initial values:

```
PENDING

PROCESSING

COMPLETED

PARTIALLY_FAILED

FAILED

SUPPRESSED
```

## `PENDING`

The recipient has been resolved but channel/preference/delivery processing has not completed.

* * *

## `PROCESSING`

Notifications is currently performing recipient-specific processing such as:

```
Preference evaluation

Channel resolution

Destination resolution

Template rendering

Delivery creation
```

* * *

## `COMPLETED`

All applicable channel deliveries for the recipient reached successful terminal state according to delivery policy.

Example:

```
EMAIL → DELIVERED
PUSH → DELIVERED
IN_APP → DELIVERED
```

Recipient:

```
COMPLETED
```

* * *

## `PARTIALLY_FAILED`

At least one applicable delivery succeeded and at least one failed permanently.

Example:

```
EMAIL → DELIVERED

PUSH → FAILED

IN_APP → DELIVERED
```

Recipient:

```
PARTIALLY_FAILED
```

* * *

## `FAILED`

All expected applicable deliveries failed, or recipient-specific processing encountered an unrecoverable failure.

Example:

```
EMAIL → FAILED

PUSH → FAILED
```

Recipient:

```
FAILED
```

* * *

## `SUPPRESSED`

The user matched the intended audience but no delivery should be made because of intentional policy.

Examples:

```
User opted out of all optional channels

Marketing consent unavailable

All eligible channels disabled by preference
```

`SUPPRESSED` is not a provider failure.

* * *

# 20\. Recipient Status Aggregation

Recipient status should be calculated from:

```
notification_deliveries
```

rather than manually set independently.

Conceptually:

```
Recipient U100
        ↓
EMAIL → DELIVERED
PUSH → DELIVERED
IN_APP → DELIVERED
        ↓
COMPLETED
```

or:

```
EMAIL → DELIVERED
PUSH → FAILED
        ↓
PARTIALLY_FAILED
```

or:

```
EMAIL → FAILED
PUSH → FAILED
        ↓
FAILED
```

The aggregation logic should be centralized in Notifications.

* * *

# 21\. Recipient and Notification Status

Individual recipient status contributes to the parent:

```
notifications.status
```

Example:

```
Notification N100

Recipient U100
    → COMPLETED

Recipient U200
    → COMPLETED

Recipient U300
    → FAILED
```

Notification result may become:

```
PARTIALLY_FAILED
```

The parent notification status should be derived from recipient/delivery outcomes according to centralized aggregation rules.

* * *

# 22\. Large Audience Processing

A broad notification may create up to approximately:

```
45,000 notification_recipients
```

rows.

The system must therefore support:

```
Batch insertion

Batch processing

Asynchronous fan-out

Retryable processing

Memory-safe iteration
```

Avoid one large transaction containing every recipient.

Preferred:

```
Resolve batch
        ↓
Deduplicate
        ↓
Persist recipients
        ↓
Queue/process next batch
```

* * *

# 23\. Batch Resolution

Example:

```
ALL_USERS
    → 45,000 users
```

Processing:

```
Batch 1
    U00001 - U01000

Batch 2
    U01001 - U02000

...

Batch 45
```

The exact batch size should be configurable rather than embedded in the data model.

* * *

# 24\. Deduplication Across Batches

Recipient uniqueness must still be guaranteed when audience resolution occurs:

```
Across multiple audience selectors

Across multiple processing batches

Across retry/replay of the same worker
```

The database uniqueness constraint:

```
notification_id
+
user_id
```

provides a final protection layer.

Application-level deduplication should also be used to reduce unnecessary insert conflicts.

* * *

# 25\. Idempotent Recipient Materialization

Recipient resolution may be retried.

Example:

```
Worker creates first 10,000 recipients
        ↓
Worker crashes
        ↓
Job retries
```

The retry must not create duplicate users.

Correct behavior:

```
Existing recipient
    → reuse / skip

New recipient
    → insert
```

This is another reason for the unique:

```
(notification_id, user_id)
```

constraint.

* * *

# 26\. Zero Delivery Behavior

A recipient can exist but produce zero deliveries.

Example:

```
REPORT_READY

Recipient U100

All optional channels disabled
```

Result:

```
Recipient:
SUPPRESSED

notification_deliveries:
0
```

This should not be interpreted as a technical delivery failure.

* * *

# 27\. In-App Lifecycle

The recipient entity does not store:

```
UNREAD

READ

ARCHIVED

DISMISSED
```

Those values apply specifically to:

```
IN_APP
```

delivery.

Example:

```
Recipient U100
        ↓
IN_APP Delivery
        ↓
UNREAD
        ↓
READ
        ↓
ARCHIVED
```

This allows the same recipient to simultaneously have:

```
EMAIL → DELIVERED

PUSH → DELIVERED

IN_APP → UNREAD
```

without mixing in-app state into the recipient aggregate.

* * *

# 28\. Destination Changes After Resolution

A user's destination may change after the recipient row is created but before actual provider dispatch.

Because destination resolution occurs at send/delivery time, Notifications should use the authoritative current contact information according to the applicable processing stage.

Once a concrete delivery attempt is made:

```
Destination snapshot
```

must be preserved historically.

* * *

# 29\. Recipient Retention

The recipient record should follow the lifecycle/retention of the parent notification.

It should not be independently deleted merely because:

```
Delivery attempts older than 30 days are purged
```

Operational provider-attempt retention and recipient/in-app history retention are separate concerns.

* * *

# 30\. Constraints

## Parent Notification Required

Every recipient must reference:

```
notifications.notification_id
```

* * *

## User Required

Every recipient must reference:

```
user_id
```

A delivery recipient is always a resolved user in the current design.

* * *

## Unique User Per Notification

Recommended constraint:

```
CHECK (
    (user_id IS NOT NULL AND external_email IS NULL)
    OR (user_id IS NULL AND external_email IS NOT NULL)
)

UNIQUE (notification_id, user_id) WHERE user_id IS NOT NULL
UNIQUE (notification_id, external_email) WHERE external_email IS NOT NULL
```

This prevents duplicate recipients caused by:

```
Overlapping audiences

Batch retries

Worker replay

Concurrent resolution
```

* * *

## Controlled Status

`status` must contain a supported Notification recipient status.

Initial values:

```
PENDING

PROCESSING

COMPLETED

PARTIALLY_FAILED

FAILED

SUPPRESSED
```

* * *

## Locale Required

`locale` must always have an effective value.

If user locale cannot be resolved:

```
Use configured fallback locale
```

Phase 1:

```
en-IN
```

* * *

## Completion Timestamp

Terminal statuses:

```
COMPLETED

PARTIALLY_FAILED

FAILED

SUPPRESSED
```

should populate:

```
completed_at
```

according to the recipient lifecycle policy.

* * *

# 31\. Recommended Indexes

## Unique Notification / User Index

```
CREATE UNIQUE INDEX UX_notification_recipients_notification_user
ON notification_recipients(notification_id, user_id)
WHERE user_id IS NOT NULL;

CREATE UNIQUE INDEX UX_notification_recipients_notification_external_email
ON notification_recipients(notification_id, external_email)
WHERE external_email IS NOT NULL;
```

Purpose:

```
Guarantee one recipient per user per notification

Provide idempotent recipient materialization
```

* * *

## Notification / Status Index

```
CREATE INDEX IX_notification_recipients_notification_status
ON notification_recipients(
    notification_id,
    status
);
```

Purpose:

```
Batch processing

Status aggregation

Operational monitoring
```

* * *

## User Notification Lookup

```
CREATE INDEX IX_notification_recipients_user
ON notification_recipients(
    user_id,
    created_at
);
```

Purpose:

```
Find notifications belonging to a user

Support notification-center queries

Support user-centric operational lookup
```

This index will be particularly useful for:

```
In-app notification listing
```

* * *

## Processing Lookup

Where worker processing requires it:

```
CREATE INDEX IX_notification_recipients_status_created
ON notification_recipients(
    status,
    created_at
);
```

Useful for:

```
Pending recipient processing

Operational recovery

Reconciliation
```

* * *

# 32\. Relationships

Parent notification:

```
notifications
        │
        │ 1:N
        ▼
notification_recipients
```

Delivery relationship:

```
notification_recipients
        │
        │ 1:N
        ▼
notification_deliveries
```

Overall:

```
notifications
        │
        ├── notification_audiences
        │        ↓
        │   Audience Resolution
        │        ↓
        └── notification_recipients
                 │
                 │ 1:N
                 ▼
          notification_deliveries
                 │
                 ▼
      notification_delivery_attempts
```

* * *

# 33\. Multiple Device PUSH Relationship

Example:

```
notification_recipient
    user_id = U100
```

Delivery:

```
notification_delivery
    channel = PUSH
```

Identity resolves:

```
Token A
Token B
Token C
```

Provider/device attempts:

```
Attempt / Endpoint A
Attempt / Endpoint B
Attempt / Endpoint C
```

Therefore:

```
1 recipient
    ↓
1 PUSH delivery
    ↓
N device/provider attempts
```

This preserves the distinction between:

```
User Recipient

Channel Delivery

Device Endpoint Attempt
```

* * *

# 34\. Identity Boundary

Identity/User Management owns:

```
User

Current Email

User Profile

User Lifecycle

Device Push Registrations
```

Notifications only stores:

```
user_id
```

as the recipient reference plus notification-specific context.

Notifications must not create a parallel user/contact directory.

* * *

# 35\. Authorization Boundary

Authorization may participate in recipient resolution for:

```
ROLE
```

audiences.

Once Authorization returns:

```
user_id
```

Notifications materializes the recipient.

Notifications does not copy:

```
Role assignment

Permission

Scope
```

into the recipient as authoritative state.

Optional resolution metadata may preserve why the user matched for traceability only.

* * *

# 36\. Tenant Management Boundary

Tenant Management may participate in resolving:

```
TENANT

REGION

BRANCH
```

audiences.

The resulting recipient entity stores:

```
user_id
```

rather than duplicating the full tenant hierarchy.

Audience intent remains preserved separately in:

```
notification_audiences
```

* * *

# 37\. User Preference Boundary

`notification_recipients` does not own preference configuration.

Preferences belong to:

```
user_notification_preferences
```

Recipient processing consumes those preferences to determine which:

```
notification_deliveries
```

should be created.

* * *

# 38\. Audit Requirements

Recipient-resolution and significant lifecycle events may be auditable where required.

Examples:

```
Recipient resolved

Recipient suppressed

Recipient processing failed
```

For a 45,000-user broadcast, avoid generating unnecessarily noisy immutable audit events for every ordinary successful recipient unless compliance requires it.

Operational recipient/delivery records already provide delivery traceability.

The Audit capability should focus on security/compliance-relevant events.

* * *

# 39\. Security / Data Classification

`notification_recipients` contains:

```
User Identifier

Locale

Recipient-Specific Template Context

Audience Resolution Metadata
```

Depending on:

```
recipient_variables_json
```

the entity may contain PII.

Do not store:

```
Password

Provider Credential

Raw FCM Token

Private Key
```

in this entity.

Sensitive recipient variables should be minimized and protected according to platform security standards.

* * *

# 40\. Developer Guidelines

## 40.1 One Recipient Per User Per Notification

Always deduplicate before creating recipient rows.

The database uniqueness constraint remains the final safeguard.

* * *

## 40.2 Do Not Create Recipient Rows at Scheduling Time for Dynamic Audiences

For:

```
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

resolve users at actual send time.

* * *

## 40.3 Do Not Store Contact Details Here

Avoid:

```
email

phone

FCM token
```

Recipient identifies the user.

Delivery identifies the destination/channel.

* * *

## 40.4 Do Not Store One Recipient Per Device

A user with five devices is still:

```
one notification recipient
```

Push fan-out happens beneath the delivery layer.

* * *

## 40.5 Do Not Apply Role Logic Here

Role membership is resolved by Authorization.

Notifications receives the resulting user IDs.

* * *

## 40.6 Do Not Apply Tenant Hierarchy Logic Here

Tenant/region/branch membership comes from authoritative module contracts.

* * *

## 40.7 Preserve Effective Locale

Record the actual locale selected for the recipient.

This makes historical rendering behavior understandable.

* * *

## 40.8 Keep Recipient Variables Minimal

Only persist values required for rendering or operational traceability.

Do not copy the entire user profile into JSON.

* * *

## 40.9 Distinguish SUPPRESSED From FAILED

```
SUPPRESSED
    → intentional policy/preference outcome

FAILED
    → processing/delivery failure
```

Do not mix them.

* * *

## 40.10 Derive Recipient Status From Deliveries

Recipient status should reflect child delivery outcomes through centralized aggregation logic.

Do not independently set contradictory recipient and delivery statuses.

* * *

## 40.11 Make Recipient Creation Idempotent

Worker retries and batch replay must safely reuse existing:

```
notification_id + user_id
```

records.

* * *

## 40.12 Do Not Hard-Delete Recipients

Recipient records are part of notification operational history.

They should follow platform retention/cleanup policy rather than user-driven deletion.

* * *

# 41\. Entity Summary

```
Entity:
notification_recipients

Purpose:
Stores the actual deduplicated users resolved to receive a concrete notification

Store:
SQL

Ownership:
Notifications Module

Parent:
notifications

Recipient Granularity:
One row per user per notification

Resolved From:
notification_audiences

Resolution Timing:
Send time

Deduplication:
Required

Supports Multiple Audience Matches:
Yes

Supports Recipient-Specific Variables:
Yes

Supports Locale:
Yes

Supports Preference Processing:
Yes

Supports Suppression:
Yes

Supports Large Broadcasts:
Yes

One Row Per Device:
No

Contains Email Destination:
No

Contains FCM Token:
No

Contains Delivery Status Per Channel:
No

Contains In-App Read State:
No

Contains Provider Data:
No
```

The key separation is:

```
Audience
        ↓
WHO should receive the notification

Recipient
        ↓
WHICH users actually matched at send time

Delivery
        ↓
WHICH channels apply to each user

Delivery Attempt
        ↓
WHICH provider/device endpoint was attempted
and what happened
```

## Change note (2026-11-01, My Page)

user\_id is now nullable beside the new external\_email column (exactly one set, by a check constraint), and the one-recipient-per-notification rule is two filtered unique indexes, as in migration 20261031100000\_notifications\_external\_recipients (docs/decisions/2026-10-31-my-page.md M14 and C8; ADR-0064; implemented on local branch feat/my-page, local validation only, GitHub CI and deployment unverified). An external recipient has no Identity user: its EMAIL delivery destination is the external address, snapshotted on the delivery row like any other destination, with the same retention and masking, and no preferences, push or in-app delivery apply. The "does not duplicate the user master" rule (footnote \*) concerns user\_id only.

## Change note (2026-11-01, My Page C26)

The address of an external recipient is copied from the EXTERNAL\_EMAIL audience's dedicated column notification\_audiences.external\_email (3.6.9.5), no longer from its filter\_json (PO decision 2026-11-01; migration 20261101100000\_notification\_audience\_external\_email). notification\_recipients.external\_email is unchanged: NVARCHAR(320), exactly one of user\_id and external\_email set, one row per address under the filtered unique index. The address is personal data and appears in no log line, audit payload or error message. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.
