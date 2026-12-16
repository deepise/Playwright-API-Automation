---
pageId: "84705287"
title: "3.6.9.7. Notification Deliveries"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-09-24T09:24:06.790Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/84705287/3.6.9.7.+Notification+Deliveries"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.7. Notification Deliveries

|  |
| --- |

# Entity: `notification_deliveries`

# 1\. Entity Name

`notification_deliveries`

* * *

# 2\. Purpose

The `notification_deliveries` entity represents delivery of a notification to one resolved recipient through one specific channel.

It answers:

```text
HOW should this recipient receive the notification?

AND

WHAT is the current outcome for that recipient/channel?
```

Examples:

```
Notification N100
Recipient U100
Channel EMAIL
    → one notification_delivery

Notification N100
Recipient U100
Channel PUSH
    → one notification_delivery

Notification N100
Recipient U100
Channel IN_APP
    → one notification_delivery
```

Conceptually:

```
notification_recipients
        │
        │ 1:N
        ▼
notification_deliveries
        │
        │ 1:N
        ▼
notification_delivery_attempts
```

The distinction is:

```
Recipient
    → WHO receives it?

Delivery
    → THROUGH WHICH CHANNEL?

Delivery Attempt
    → WHAT concrete provider/device attempt occurred?
```

For example:

```
Recipient U100
        ↓
PUSH Delivery
        ↓
Device A → FCM attempt
Device B → FCM attempt
Device C → FCM attempt
```

There is:

```
1 PUSH delivery
```

for the user, but potentially:

```
N delivery attempts
```

for the user's active devices.

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `notification_delivery_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier for the recipient/channel delivery |
| `notification_recipient_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | No | — | References `notification_recipients.notification_recipient_id` |
| `notification_type_channel_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | No | — | References the notification type/channel policy used for the delivery |
| `notification_template_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | Yes | `NULL` | Template selected for this recipient/channel delivery |
| `channel` | `NVARCHAR` | 30 | No | No | No | No | No | — | Effective delivery channel |
| `status` | `NVARCHAR` | 30 | No | No | No | No | No | `PENDING` | Current delivery lifecycle status |
| `destination_snapshot` | `NVARCHAR` | 500 | No | No | No | No | Yes | `NULL` | Destination actually used where a single channel destination exists |
| `rendered_subject` | `NVARCHAR` | 500 | No | No | No | No | Yes | `NULL` | Final rendered subject/title used for delivery |
| `rendered_body` | `NVARCHAR(MAX)` | — | No | No | No | No | Yes | `NULL` | Final rendered notification body |
| `rendered_short_body` | `NVARCHAR` | 1000 | No | No | No | No | Yes | `NULL` | Optional compact rendered content |
| `locale` | `NVARCHAR` | 20 | No | No | No | No | No | `en-IN` | Locale used when rendering the delivery |
| `provider` | `NVARCHAR` | 50 | No | No | No | No | Yes | `NULL` | Provider selected for provider-backed channels |
| `provider_message_id` | `NVARCHAR` | 255 | No | No | No | No | Yes | `NULL` | Provider-level message identifier where one exists at the delivery level |
| `attempt_count` | `INT` | — | No | No | No | No | No | `0` | Number of concrete delivery attempts performed |
| `max_attempts` | `INT` | — | No | No | No | No | No | — | Effective retry-attempt limit for this delivery |
| `next_retry_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when another retry becomes eligible |
| `first_attempted_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp of the first delivery attempt |
| `last_attempted_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp of the latest delivery attempt |
| `delivered_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when delivery reached successful delivery state |
| `failed_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when the delivery permanently failed |
| `suppressed_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when delivery was intentionally suppressed |
| `failure_code` | `NVARCHAR` | 100 | No | No | No | No | Yes | `NULL` | Normalized final delivery failure code |
| `failure_reason` | `NVARCHAR` | 500 | No | No | No | No | Yes | `NULL` | Sanitized final failure description for operational use |
| `in_app_status` | `NVARCHAR` | 20 | No | No | No | No | Yes | `NULL` | In-app lifecycle state when channel = `IN_APP` |
| `read_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when the in-app notification was marked read |
| `archived_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when the in-app notification was archived |
| `dismissed_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when the in-app notification was dismissed |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC creation timestamp |
| `updated_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | Latest UTC modification timestamp |
| `row_version` | `ROWVERSION` | — | No | No | No | No | No | Auto | Optimistic concurrency token |

* * *

# 4\. Example Records

| Recipient | Channel | Status | Destination | Provider | In-App Status |
| --- | --- | --- | --- | --- | --- |
| `U100` | `EMAIL` | `DELIVERED` | `user@example.com` | `AZURE_ACS` | — |
| `U100` | `PUSH` | `DELIVERED` | — | `FCM` | — |
| `U100` | `IN_APP` | `DELIVERED` | — | — | `UNREAD` |
| `U200` | `EMAIL` | `RETRY_PENDING` | `user2@example.com` | `AZURE_ACS` | — |
| `U200` | `PUSH` | `FAILED` | — | `FCM` | — |
| `U300` | `IN_APP` | `DELIVERED` | — | — | `READ` |
| `U400` | `PUSH` | `SUPPRESSED` | — | `FCM` | — |

* * *

# 5\. One Delivery Per Recipient Per Channel

A recipient should normally have at most one delivery per channel for a notification.

Example:

```
Recipient U100

EMAIL
    → one delivery

PUSH
    → one delivery

IN_APP
    → one delivery
```

Recommended uniqueness:

```
notification_recipient_id
+
channel
=
UNIQUE
```

This prevents duplicate channel deliveries caused by:

```
Worker retries

Concurrent processing

Repeated preference evaluation

Batch replay
```

* * *

# 6\. Allowed Channel Values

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

The channel must correspond to an active:

```
notification_type_channels
```

mapping.

* * *

# 7\. Delivery Lifecycle

A normal delivery may follow:

```
PENDING
    ↓
PROCESSING
    ↓
DELIVERED
```

Transient failure:

```
PENDING
    ↓
PROCESSING
    ↓
RETRY_PENDING
    ↓
PROCESSING
    ↓
DELIVERED
```

Permanent failure:

```
PROCESSING
    ↓
FAILED
```

Preference/policy suppression:

```
PENDING
    ↓
SUPPRESSED
```

An expired parent notification may prevent delivery before processing begins.

* * *

# 8\. Allowed Delivery Status Values

Initial values:

```
PENDING

PROCESSING

RETRY_PENDING

DELIVERED

FAILED

SUPPRESSED

CANCELLED

EXPIRED
```

## `PENDING`

The delivery has been created but no provider/channel processing has started.

* * *

## `PROCESSING`

Notifications is actively processing the delivery.

Examples:

```
Resolving destination

Rendering content

Calling provider

Creating in-app delivery state
```

* * *

## `RETRY_PENDING`

A temporary failure occurred and the delivery is eligible for retry.

Example:

```
Azure ACS temporary failure

FCM transient provider failure

Provider timeout
```

`next_retry_at` should be populated.

* * *

## `DELIVERED`

The channel reached its successful terminal condition.

The exact meaning differs by channel.

For EMAIL:

```
Provider accepted/submitted the message
```

For PUSH:

```
Successful delivery policy satisfied
for the user's resolved active push endpoints
```

For IN\_APP:

```
In-app notification successfully materialized
and is available to the frontend
```

`DELIVERED` does not necessarily prove the human user actually viewed the message.

* * *

## `FAILED`

The delivery exhausted retries or encountered a non-retryable failure.

Examples:

```
Permanent provider rejection

No valid destination

Template rendering failure after processing begins

Retry limit exceeded
```

* * *

## `SUPPRESSED`

The delivery was intentionally not attempted.

Examples:

```
User preference disabled optional channel

Marketing consent not available

Channel excluded by policy
```

This is not a technical failure.

* * *

## `CANCELLED`

The delivery was cancelled because the parent notification was cancelled before dispatch.

* * *

## `EXPIRED`

The delivery became ineligible because the notification expired before successful dispatch.

* * *

# 9\. Channel Selection

Delivery rows are created only after Notifications resolves:

```
notification_type_channels
```

and applies:

```
Current mapping status

Explicit/default channel selection

Mandatory channel policy

User preferences

Consent
```

Conceptually:

```
Recipient
    ↓
Supported Channels
    ↓
Default / Requested Channels
    ↓
Mandatory Policy
    ↓
Preferences / Consent
    ↓
notification_deliveries
```

* * *

# 10\. Preference Evaluation

For an optional channel:

```
is_mandatory = false
```

the user's preference must be evaluated.

Example:

```
REPORT_READY

EMAIL
    enabled

PUSH
    disabled

IN_APP
    enabled
```

Result:

```
EMAIL
    → delivery created

PUSH
    → delivery may be recorded as SUPPRESSED
       or omitted according to final implementation policy

IN_APP
    → delivery created
```

For traceability, the recommended design is:

```
Create SUPPRESSED delivery
```

when a channel was otherwise applicable but intentionally suppressed.

That gives operational visibility into:

```
Why was PUSH not sent?
```

* * *

# 11\. Mandatory Channel Evaluation

If:

```
notification_type_channels.is_mandatory = true
```

user preference must not suppress the delivery.

Example:

```
LOGIN_OTP + EMAIL

mandatory = true
```

Even if:

```
User email preference = disabled
```

Notifications creates the EMAIL delivery.

* * *

# 12\. Template Resolution

Before final rendering, resolve:

```
notification_type_channel
+
recipient locale
```

against:

```
notification_templates
```

Resolution:

```
Requested Locale
        ↓
ACTIVE template exists?
        ├── Yes → use it
        └── No  → fallback to en-IN
```

The selected template is preserved through:

```
notification_template_id
```

for traceability.

* * *

# 13\. Rendered Content Snapshot

The actual content used for delivery should be preserved.

Fields:

```
rendered_subject

rendered_body

rendered_short_body
```

This is important because templates may change later.

Example:

```
Monday:
EMAIL template version says:
"Your report is ready."
```

Message sent Monday.

Tuesday:

```
Template changed to:
"Your report is now available."
```

Historical delivery must still show:

```
"Your report is ready."
```

because that is what was actually used.

* * *

# 14\. Rendering Variables

Final rendering may combine:

```
notifications.template_variables_json

+

notification_recipients.recipient_variables_json

+

Resolved runtime context
```

Conceptually:

```
Notification Variables
        +
Recipient Variables
        +
System Context
        ↓
Template Renderer
        ↓
Rendered Delivery Content
```

* * *

# 15\. Destination Snapshot

`destination_snapshot` records the actual destination used for a delivery where one concrete channel-level destination exists.

Examples:

```
EMAIL
    → user@example.com

Future SMS
    → +91XXXXXXXXXX

Future WhatsApp
    → +91XXXXXXXXXX
```

This allows historical delivery traceability even if the user's profile changes later.

Example:

```
Delivery on 1 September:
user@oldbank.com

User email changed on 10 September:
user@newbank.com
```

Historical delivery remains:

```
user@oldbank.com
```

* * *

# 16\. Email Destination Resolution

For EMAIL:

```
notification_recipient
        ↓
user_id
        ↓
Identity / User Management
        ↓
Current email
        ↓
destination_snapshot
```

Identity remains authoritative for current email.

Notifications owns only the delivery snapshot.

* * *

# 17\. Security-Flow Email Destinations

For security-sensitive workflows such as:

```
USER_INVITATION

PASSWORD_RESET
```

the originating flow may provide the exact authoritative destination where required by that workflow.

Notifications should preserve the actual destination used.

The design must avoid silently substituting a different destination if the originating security workflow explicitly requires a particular verified address.

* * *

# 18\. PUSH Delivery Model

For PUSH, the delivery remains user/channel level.

Example:

```
Recipient U100
        ↓
PUSH Delivery D100
```

Identity may resolve:

```
Device A → Push Token A

Device B → Push Token B

Device C → Push Token C
```

The delivery then creates provider/device-level attempts beneath:

```
notification_delivery_attempts
```

Conceptually:

```
PUSH Delivery D100
        │
        ├── Attempt → Device A
        ├── Attempt → Device B
        └── Attempt → Device C
```

Do not create one `notification_delivery` row per device.

* * *

# 19\. PUSH Delivery Aggregation

Example:

```
Device A
    → SUCCESS

Device B
    → SUCCESS

Device C
    → INVALID_TOKEN
```

The PUSH delivery must aggregate those endpoint results according to centralized policy.

A reasonable policy is:

```
At least one eligible device succeeds
        ↓
PUSH delivery may be DELIVERED
```

while individual failed endpoints remain visible in:

```
notification_delivery_attempts
```

If all eligible push endpoints fail permanently:

```
PUSH delivery
    → FAILED
```

The exact aggregation logic should live in Notification delivery policy, not controllers/workers independently.

* * *

# 20\. No Active PUSH Token

A user may have:

```
0 active push registrations
```

at send time.

This should be distinguished from:

```
FCM provider failure
```

Possible normalized result:

```
failure_code = NO_ACTIVE_PUSH_DESTINATION
```

Depending on business policy, the PUSH delivery may become:

```
FAILED
```

or:

```
SUPPRESSED
```

The recommended interpretation is:

```
SUPPRESSED
```

when PUSH is optional and no endpoint currently exists.

For a required future push-only notification, the policy may differ.

* * *

# 21\. Invalid PUSH Token Feedback

If FCM reports:

```
INVALID_TOKEN

UNREGISTERED_TOKEN
```

Notifications should:

```
Record attempt result
        ↓
Call Identity through approved contract
        ↓
Identity updates/revokes device_push_token
```

Notifications must not directly mutate Identity's:

```
device_push_tokens
```

table.

* * *

# 22\. EMAIL Delivery Model

For EMAIL:

```
notification_delivery
        ↓
Azure ACS
        ↓
Provider result
```

Typical channel-level fields include:

```
destination_snapshot

provider

provider_message_id

status

attempt_count
```

Individual attempts remain preserved in:

```
notification_delivery_attempts
```

* * *

# 23\. Provider Message ID

`provider_message_id` stores the provider-assigned identifier where appropriate.

Examples:

```
Azure ACS message identifier

FCM message identifier
```

For PUSH to multiple devices, one delivery may generate multiple provider message IDs.

In that case:

```
provider_message_id
```

at delivery level may remain:

```
NULL
```

and individual IDs are stored in:

```
notification_delivery_attempts
```

Do not force one provider message ID where the channel naturally fans out to multiple endpoints.

* * *

# 24\. Provider Field

`provider` stores the effective provider used for this delivery.

Phase 1 examples:

```
EMAIL
    → AZURE_ACS

PUSH
    → FCM

IN_APP
    → NULL / INTERNAL
```

This is a delivery snapshot.

Provider selection configuration remains elsewhere.

* * *

# 25\. Retry Policy

Retry behavior is configurable.

A delivery should capture:

```
attempt_count

max_attempts

next_retry_at

first_attempted_at

last_attempted_at
```

Example:

```
max_attempts = 3
```

Lifecycle:

```
Attempt 1
    → transient failure

attempt_count = 1
next_retry_at = ...

        ↓

Attempt 2
    → transient failure

attempt_count = 2
next_retry_at = ...

        ↓

Attempt 3
    → success

status = DELIVERED
```

* * *

# 26\. Retryable vs Non-Retryable Failure

Not every failure should be retried.

Retryable examples may include:

```
Provider timeout

Temporary network failure

Provider unavailable

Rate-limited provider request
```

Non-retryable examples may include:

```
Invalid email address

Invalid template/render result

Unregistered FCM token

Unsupported destination
```

The provider adapter should normalize provider errors into Notification-domain failure classifications.

* * *

# 27\. Retry Exhaustion

When:

```
attempt_count >= max_attempts
```

and the latest result remains retryable/unsuccessful:

```
status = FAILED
failed_at = current UTC
```

The final normalized:

```
failure_code
failure_reason
```

should be stored.

Provider-specific detail remains in the attempt history.

* * *

# 28\. Failure Code

`failure_code` should use standardized Notification-domain reason codes.

Examples may later include:

```
NO_DESTINATION

INVALID_DESTINATION

PROVIDER_REJECTED

PROVIDER_UNAVAILABLE

MAX_ATTEMPTS_EXCEEDED

TEMPLATE_NOT_FOUND

TEMPLATE_RENDER_FAILED

NOTIFICATION_EXPIRED
```

Exact values will be defined when we create Notification module constants.

* * *

# 29\. Failure Reason

`failure_reason` is intended for sanitized operational context.

It must not expose/store:

```
Provider secret

Access token

FCM token

Password

OTP

Sensitive request payload
```

Detailed raw provider responses should be carefully controlled and, if retained at all, belong in sanitized delivery-attempt metadata.

* * *

# 30\. IN\_APP Delivery Model

For IN\_APP:

```
notification_delivery
        ↓
status = DELIVERED
        ↓
in_app_status = UNREAD
```

No external provider is required.

The delivery itself becomes the durable in-app notification record for the user.

The frontend may then:

```
List IN_APP deliveries

Fetch unread count

Mark delivery READ

Archive delivery

Dismiss delivery
```

* * *

# 31\. Allowed In-App Status Values

Only applicable when:

```
channel = IN_APP
```

Initial values:

```
UNREAD

READ

ARCHIVED

DISMISSED
```

* * *

# 32\. `UNREAD`

Initial state after an in-app delivery is successfully materialized.

Example:

```
status = DELIVERED

in_app_status = UNREAD
```

* * *

# 33\. `READ`

When the frontend explicitly marks the notification as read:

```
in_app_status = READ

read_at = current UTC
```

The backend owns the state transition.

* * *

# 34\. `ARCHIVED`

The user has moved the in-app notification out of the normal active notification list.

Set:

```
in_app_status = ARCHIVED

archived_at = current UTC
```

No hard deletion occurs.

* * *

# 35\. `DISMISSED`

The user has intentionally dismissed the in-app notification.

Set:

```
in_app_status = DISMISSED

dismissed_at = current UTC
```

The exact frontend behavior can distinguish ARCHIVED vs DISMISSED later.

* * *

# 36\. Mark-as-Read Behavior

The frontend should call an explicit backend operation such as:

```
POST /api/v1/notifications/{notificationDeliveryId}/read
```

or equivalent final API route.

The server validates:

```
Delivery belongs to current user

channel = IN_APP

Current state permits transition
```

then updates:

```
in_app_status = READ

read_at = current UTC
```

Frontend navigation and read-state update remain separate concerns even if performed together in UX.

* * *

# 37\. Unread Count

Unread badge count can be derived from:

```
notification_deliveries
```

where:

```
recipient.user_id = current user

channel = IN_APP

status = DELIVERED

in_app_status = UNREAD
```

Conceptually:

```
COUNT(IN_APP + UNREAD)
```

This avoids a separate unread-counter table initially.

* * *

# 38\. In-App Navigation

Navigation context remains stored on:

```
notifications.navigation_target_json
```

or projected into the delivery response.

The delivery stores:

```
Read state
```

not authoritative business routing semantics.

Frontend fetch:

```
IN_APP Delivery
        ↓
Parent Notification
        ↓
navigation_target_json
        ↓
Navigate to appropriate application view
```

* * *

# 39\. In-App Retention

In-app notification retention is separate from:

```
notification_delivery_attempts
```

retention.

We previously agreed:

```
Delivery attempt history
    → 30 days

In-app notification history
    → longer configurable retention
```

Therefore IN\_APP delivery rows should not automatically disappear after 30 days merely because low-level attempt history is cleaned up.

* * *

# 40\. EMAIL / PUSH Operational History

The delivery record acts as summarized channel history even after detailed attempt records are removed.

Example:

After 30-day attempt cleanup:

```
notification_delivery

EMAIL
status = DELIVERED
destination_snapshot = ...
delivered_at = ...
provider = AZURE_ACS
```

may remain according to parent notification retention policy.

This allows operational history without retaining every low-level provider attempt indefinitely.

* * *

# 41\. Cancellation

If the parent notification is cancelled before delivery begins:

```
PENDING
    ↓
CANCELLED
```

The delivery should not call the provider.

If provider submission already occurred, cancellation cannot retroactively guarantee message withdrawal.

Therefore cancellation behavior must respect the actual delivery stage.

* * *

# 42\. Expiry

Before starting or retrying a delivery, evaluate:

```
notifications.expires_at
```

If expired:

```
status = EXPIRED
```

and:

```
Do not make a new provider attempt
```

Retry workers must always check expiry before retrying.

* * *

# 43\. Parent Recipient Status Aggregation

Delivery outcomes contribute to:

```
notification_recipients.status
```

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

Another:

```
EMAIL → DELIVERED

PUSH → FAILED

IN_APP → DELIVERED
```

Recipient:

```
PARTIALLY_FAILED
```

All applicable deliveries failed:

```
FAILED
```

All applicable deliveries suppressed:

```
SUPPRESSED
```

Aggregation logic should be centralized.

* * *

# 44\. Parent Notification Status Aggregation

Recipient outcomes ultimately contribute to:

```
notifications.status
```

Conceptually:

```
notification_delivery
        ↓
notification_recipient
        ↓
notification
```

A child worker should not independently set parent status without using centralized aggregation logic.

* * *

# 45\. Attachments

EMAIL delivery may eventually use:

```
notification_attachments
```

in Phase 2.

The delivery itself should not store attachment binary data.

Provider processing will resolve approved attachment metadata/content references from:

```
notification_attachments
```

when attachment support is enabled.

* * *

# 46\. Constraints

## Parent Recipient Required

Every delivery must reference:

```
notification_recipients.notification_recipient_id
```

* * *

## Type Channel Mapping Required

Every delivery must reference the applicable:

```
notification_type_channels.notification_type_channel_id
```

This proves that the channel is valid for the notification type.

* * *

## Unique Recipient + Channel

Recommended:

```
UNIQUE (
    notification_recipient_id,
    channel
)
```

Only one channel-level delivery should exist per recipient per notification.

* * *

## Controlled Channel

`channel` must contain a supported:

```
NOTIFICATION_CHANNEL
```

value.

* * *

## Controlled Status

`status` must contain a supported Notification delivery status.

* * *

## IN\_APP Status Constraint

When:

```
channel <> IN_APP
```

then:

```
in_app_status
read_at
archived_at
dismissed_at
```

should normally be:

```
NULL
```

* * *

## Read Timestamp Consistency

When:

```
in_app_status = READ
```

then:

```
read_at IS NOT NULL
```

* * *

## Archive Timestamp Consistency

When:

```
in_app_status = ARCHIVED
```

then:

```
archived_at IS NOT NULL
```

* * *

## Dismissed Timestamp Consistency

When:

```
in_app_status = DISMISSED
```

then:

```
dismissed_at IS NOT NULL
```

* * *

## Retry Count

Require:

```
attempt_count >= 0

max_attempts > 0
```

and:

```
attempt_count <= max_attempts
```

under normal lifecycle processing.

* * *

# 47\. Recommended Indexes

## Unique Recipient / Channel Index

```
CREATE UNIQUE INDEX UX_notification_deliveries_recipient_channel
ON notification_deliveries(
    notification_recipient_id,
    channel
);
```

Purpose:

```
Prevent duplicate channel delivery

Support idempotent worker processing
```

* * *

## Status / Retry Index

```
CREATE INDEX IX_notification_deliveries_status_retry
ON notification_deliveries(
    status,
    next_retry_at
);
```

Useful for:

```
Retry worker

Recovery processing
```

* * *

## Recipient / Status Index

```
CREATE INDEX IX_notification_deliveries_recipient_status
ON notification_deliveries(
    notification_recipient_id,
    status
);
```

Useful for recipient status aggregation.

* * *

## In-App Notification Lookup

```
CREATE INDEX IX_notification_deliveries_channel_in_app_status
ON notification_deliveries(
    channel,
    in_app_status,
    created_at
);
```

The actual user notification-center query will also join/filter through:

```
notification_recipients.user_id
```

* * *

## Template Lookup / Traceability

```
CREATE INDEX IX_notification_deliveries_template
ON notification_deliveries(
    notification_template_id
)
WHERE notification_template_id IS NOT NULL;
```

Useful for:

```
Template-impact analysis

Operational traceability
```

* * *

# 48\. Relationships

Parent:

```
notification_recipients
        │
        │ 1:N
        ▼
notification_deliveries
```

Configuration:

```
notification_type_channels
        │
        └── notification_deliveries
```

Template:

```
notification_templates
        │
        └── notification_deliveries
```

Attempts:

```
notification_deliveries
        │
        │ 1:N
        ▼
notification_delivery_attempts
```

Overall:

```
notifications
        │
        ▼
notification_recipients
        │
        ▼
notification_deliveries
        │
        ▼
notification_delivery_attempts
```

* * *

# 49\. Email Example

```
Notification:
USER_INVITATION

Recipient:
U100

Channel:
EMAIL
```

Resolve:

```
Identity email
    → user@example.com

Template
    → USER_INVITATION / EMAIL / en-IN

Provider
    → AZURE_ACS
```

Delivery:

```
destination_snapshot = user@example.com

rendered_subject = "You have been invited..."

rendered_body = "..."

provider = AZURE_ACS

status = PENDING
```

Attempt succeeds:

```
attempt_count = 1

status = DELIVERED

delivered_at = ...
```

* * *

# 50\. Push Example

```
Notification:
REPORT_READY

Recipient:
U100

Channel:
PUSH
```

Identity returns:

```
Device A / Token A

Device B / Token B
```

Delivery:

```
One PUSH notification_delivery
```

Attempts:

```
Attempt 1
    Device A
    SUCCESS

Attempt 2
    Device B
    SUCCESS
```

Aggregate:

```
PUSH delivery
    → DELIVERED
```

* * *

# 51\. In-App Example

```
Notification:
APPROVAL_REQUESTED

Recipient:
U100

Channel:
IN_APP
```

Delivery creation:

```
status = DELIVERED

in_app_status = UNREAD
```

Frontend lists the notification.

User clicks it:

```
POST mark-as-read
```

Result:

```
in_app_status = READ

read_at = current UTC
```

Frontend then navigates using the structured notification target.

* * *

# 52\. Provider Independence

Business modules must never interact directly with:

```
Azure ACS

Firebase FCM

Future SMS provider

Future WhatsApp provider
```

They request a notification.

Notifications owns:

```
Provider selection

Provider adapter

Retry

Failure normalization

Provider result processing
```

The delivery entity provides the stable domain representation independent of provider implementation.

* * *

# 53\. Audit Requirements

Significant delivery lifecycle events may be audited where appropriate.

Examples:

```
Delivery permanently failed

Mandatory security notification suppressed unexpectedly

In-app notification read where compliance requires it
```

Ordinary successful provider attempts do not necessarily require immutable Audit events because Notifications already maintains operational delivery history.

Avoid generating excessive Audit volume for large broadcasts unless required.

* * *

# 54\. Security / Data Classification

`notification_deliveries` may contain:

```
Email destination snapshot

Rendered subject

Rendered body

Recipient-specific content

Provider identifiers

Failure information
```

Therefore it may contain:

```
PII

Confidential business content

Security-sensitive notification content
```

Special care is required for:

```
LOGIN_OTP

PASSWORD_RESET

USER_INVITATION
```

Do not preserve sensitive secrets longer than required by the notification's security/retention policy.

Never store:

```
Provider credentials

Private keys

Raw access tokens
```

in this entity.

* * *

# 55\. Developer Guidelines

## 55.1 One Delivery Per Recipient Per Channel

Do not create multiple EMAIL rows for the same recipient merely because a provider retry occurs.

Retries belong to:

```
notification_delivery_attempts
```

* * *

## 55.2 Do Not Create One PUSH Delivery Per Device

Use:

```
One recipient
    ↓
One PUSH delivery
    ↓
N device attempts
```

* * *

## 55.3 Preserve Destination Snapshot

Once a provider attempt is made, retain the actual destination used for historical traceability.

* * *

## 55.4 Preserve Rendered Content

Do not rely on the current template to reconstruct historical delivered content.

Templates may change.

* * *

## 55.5 Keep Provider Errors Normalized

Translate provider-specific failures into Notification-domain failure codes.

Provider-specific details may remain in attempt metadata where needed.

* * *

## 55.6 Always Check Expiry Before Retry

Never send a retry after the parent notification has expired.

* * *

## 55.7 Respect Cancellation

Do not initiate a new attempt for a cancelled parent notification.

* * *

## 55.8 Keep IN\_APP State Channel-Specific

Do not put:

```
READ

ARCHIVED

DISMISSED
```

on the recipient or parent notification.

Those states belong only to the IN\_APP delivery.

* * *

## 55.9 Do Not Hard-Delete In-App Notifications

Use:

```
READ

ARCHIVED

DISMISSED
```

plus configured retention cleanup.

* * *

## 55.10 Do Not Update Identity Push Tokens Directly

Invalid push registrations must be reported back through the Identity module contract.

* * *

## 55.11 Make Delivery Creation Idempotent

Use:

```
notification_recipient_id + channel
```

to prevent duplicate channel fan-out on worker retry.

* * *

## 55.12 Derive Parent Statuses Through Centralized Aggregation

Do not allow provider adapters to directly decide:

```
notification_recipient.status

notifications.status
```

Provider adapters only report attempt results.

Notification orchestration performs aggregation.

* * *

# 56\. Entity Summary

```
Entity:
notification_deliveries

Purpose:
Represents delivery of one notification to one recipient through one channel

Store:
SQL

Ownership:
Notifications Module

Parent:
notification_recipients

Granularity:
One recipient × one channel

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

Supports Retry:
Yes

Supports Destination Snapshot:
Yes

Supports Rendered Content Snapshot:
Yes

Supports Provider Message ID:
Yes

Supports In-App Read Lifecycle:
Yes

One Row Per Device:
No

Provider Attempts Stored Here:
No

Attempt History:
notification_delivery_attempts

Delivery Attempt Retention:
Handled separately

Provider Credentials:
No
```

The key separation is:

```
Recipient
        ↓
WHO receives it

Delivery
        ↓
WHICH channel is used

Delivery Attempt
        ↓
WHICH concrete provider/device endpoint was attempted

Provider Result
        ↓
Aggregates back into delivery status
```
