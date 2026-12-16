---
pageId: "85688321"
title: "3.6.9.4. Notifications"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-11T03:00:59.924Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/85688321/3.6.9.4.+Notifications"
parentId: "84279297"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.6. Data Model [WIP]","3.6.9. Notification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.6.9.4. Notifications

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# Entity: `notifications`

# 1\. Entity Name

`notifications`

* * *

# 2\. Purpose

The `notifications` entity represents a concrete notification occurrence created by the platform.

It answers:

```text
WHAT notification instance was created?

WHY was it created?

WHEN should it be delivered?

WHAT business event or resource caused it?

WHICH audience should ultimately receive it?
```

Examples:

```
A USER_INVITATION notification created for one invited user

A REPORT_READY notification created for a tenant audience

An APPROVAL_REQUESTED notification created for a specific user

A SYSTEM_MAINTENANCE notification scheduled for all users

A MARKETING_CAMPAIGN notification scheduled for a region
```

The entity represents the logical notification request itself.

It does **not** represent:

```
A specific recipient

A specific delivery channel

A provider delivery attempt

An in-app read state

A concrete device push attempt
```

Those responsibilities belong to downstream entities.

Conceptually:

```
notification_types
        ↓
Defines WHAT kind of communication exists

notifications
        ↓
Represents one concrete occurrence

notification_audiences
        ↓
Defines WHO should receive it conceptually

notification_recipients
        ↓
Defines WHO actually resolved at send time

notification_deliveries
        ↓
Defines delivery per recipient/channel

notification_delivery_attempts
        ↓
Defines provider-level attempts/retries
```

* * *

# 3\. Table Definition

| Property Name | Datatype | Size | Primary Key | Auto Increment | Foreign Key | Unique | Nullable | Default Value | Description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `notification_id` | `UNIQUEIDENTIFIER` | — | Yes | No | No | Yes | No | `NEWSEQUENTIALID()` | Internal identifier for the concrete notification |
| `notification_type_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes | No | No | — | References `notification_types.notification_type_id` |
| `category` | `NVARCHAR` | 30 | No | No | No | No | No | — | Snapshot of notification category at creation time |
| `priority` | `NVARCHAR` | 20 | No | No | No | No | No | `NORMAL` | Effective priority for this notification occurrence |
| `status` | `NVARCHAR` | 30 | No | No | No | No | No | `PENDING` | Current lifecycle status of the notification |
| `scheduled_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when delivery should begin |
| `expires_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | Optional UTC timestamp after which delivery should no longer proceed |
| `template_variables_json` | `NVARCHAR(MAX)` | — | No | No | No | No | Yes | `NULL` | Placeholder values used when rendering channel templates |
| `navigation_target_json` | `NVARCHAR(MAX)` | — | No | No | No | No | Yes | `NULL` | Structured navigation context for in-app or deep-link usage |
| `source_module` | `NVARCHAR` | 50 | No | No | No | No | No | — | Module that caused/requested the notification |
| `source_event_type` | `NVARCHAR` | 100 | No | No | No | No | Yes | `NULL` | Business/system event that caused the notification |
| `resource_type` | `NVARCHAR` | 100 | No | No | No | No | Yes | `NULL` | Business resource associated with the notification |
| `resource_id` | `NVARCHAR` | 100 | No | No | No | No | Yes | `NULL` | Identifier of the related business resource |
| `idempotency_key` | `NVARCHAR` | 200 | No | No | No | Yes\* | Yes | `NULL` | Caller/business-event idempotency key used to prevent duplicate notification creation |
| `request_intent_hash` | `BINARY` | 32 | No | No | No | No | Yes | `NULL` | SHA-256 of versioned immutable non-secret request intent; legacy NULL does not waive comparison |
| `requested_by_user_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | User responsible for requesting the notification where applicable |
| `requested_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC timestamp when the notification was requested |
| `processing_started_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when asynchronous processing began |
| `completed_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when notification processing completed |
| `cancelled_at` | `DATETIME2` | — | No | No | No | No | Yes | `NULL` | UTC timestamp when a scheduled/pending notification was cancelled |
| `cancelled_by_user_id` | `UNIQUEIDENTIFIER` | — | No | No | Yes\* | No | Yes | `NULL` | Actor responsible for cancellation where applicable |
| `created_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | UTC creation timestamp |
| `updated_at` | `DATETIME2` | — | No | No | No | No | No | `SYSUTCDATETIME()` | Latest UTC modification timestamp |
| `row_version` | `ROWVERSION` | — | No | No | No | No | No | Auto | Optimistic concurrency token |

`*` Recommended uniqueness for `idempotency_key` should be considered together with source context rather than blindly global if multiple modules may legitimately reuse the same external key.

`requested_by_user_id` and `cancelled_by_user_id` may reference Identity `users.user_id` logically or through the platform's standard actor-reference convention.

* * *

# 4\. Example Records

| Notification Type | Category | Priority | Status | scheduled\_at | expires\_at | source\_module | resource\_type |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `USER_INVITATION` | `TRANSACTIONAL` | `HIGH` | `PENDING` | `NULL` | `2026-09-24T10:00:00Z` | `IDENTITY` | `USER_INVITATION` |
| `LOGIN_OTP` | `SYSTEM` | `CRITICAL` | `PENDING` | `NULL` | `2026-09-23T10:35:00Z` | `IDENTITY` | `MFA_CHALLENGE` |
| `APPROVAL_REQUESTED` | `OPERATIONAL` | `HIGH` | `PROCESSING` | `NULL` | `NULL` | `APPROVAL` | `APPROVAL_REQUEST` |
| `REPORT_READY` | `OPERATIONAL` | `NORMAL` | `SCHEDULED` | `2026-09-24T03:30:00Z` | `2026-09-26T03:30:00Z` | `REPORTING` | `REPORT` |
| `SYSTEM_MAINTENANCE` | `SYSTEM` | `HIGH` | `SCHEDULED` | `2026-09-25T16:00:00Z` | `2026-09-25T18:00:00Z` | `PLATFORM` | `MAINTENANCE_WINDOW` |
| `MARKETING_CAMPAIGN` | `MARKETING` | `LOW` | `SCHEDULED` | `2026-10-01T03:30:00Z` | `2026-10-03T03:30:00Z` | `MARKETING` | `CAMPAIGN` |

* * *

# 5\. Notification Lifecycle

Immediate: `PENDING → PROCESSING` then the appropriate terminal outcome. Scheduled: `SCHEDULED → PROCESSING` directly when due and unexpired. Owner cancellation may change only `SCHEDULED` or `PENDING` to `CANCELLED`; a successful processing claim ends cancellation. Claim/cancel and expiry checks are conditional and race-safe.

* * *

# 6\. Allowed Status Values

Initial values:

```
PENDING

SCHEDULED

PROCESSING

COMPLETED

PARTIALLY_FAILED

FAILED

CANCELLED

EXPIRED
```

## `PENDING`

An immediate notification durably accepted for processing but not yet claimed. A scheduled notification remains SCHEDULED until it is claimed directly as PROCESSING. Recovery must preserve lifecycle and duplicate-delivery guarantees; it does not create a new cancellation window after a successful claim.

* * *

## `SCHEDULED`

The notification exists but:

```
scheduled_at > current UTC
```

and must not yet begin delivery.

* * *

## `PROCESSING`

Notifications is currently:

```
Resolving audience

Resolving recipients

Resolving channels

Applying preferences

Resolving templates

Creating deliveries
```

or coordinating downstream asynchronous work.

* * *

## `COMPLETED`

The notification has completed its expected processing lifecycle successfully according to the delivery-result policy.

This does not necessarily mean every provider endpoint confirmed final human receipt.

It means Notification processing reached the successful terminal condition defined for all created deliveries.

* * *

## `PARTIALLY_FAILED`

Some expected recipient/channel deliveries succeeded while others exhausted their retry policy or otherwise failed.

Example:

```
Recipient A
    EMAIL → DELIVERED
    PUSH → DELIVERED

Recipient B
    EMAIL → DELIVERED
    PUSH → FAILED

Result:
PARTIALLY_FAILED
```

* * *

## `FAILED`

The notification could not successfully complete its expected delivery processing.

Examples:

```
No usable template

Audience resolution failure

All deliveries failed

Deterministic processing failure
```

The exact terminal aggregation rule should be implemented centrally by Notifications.

* * *

## `CANCELLED`

A pending or scheduled notification was explicitly cancelled before it became irrevocably dispatched.

Cancellation should preserve the record and reason/context.

It must not hard-delete the notification.

* * *

## `EXPIRED`

The notification's:

```
expires_at
```

was reached before the notification could validly proceed.

No new delivery should be created after expiry.

* * *

# 7\. Category Snapshot

`category` should be copied from:

```
notification_types.category
```

when the concrete notification is created.

This preserves the classification that applied when the notification was requested.

Example:

```
notification_types:

REPORT_READY
category = OPERATIONAL
```

Concrete notification:

```
notifications:

notification_id = N100
category = OPERATIONAL
```

If configuration changes later, historical notification records remain semantically stable.

* * *

# 8\. Priority

The default priority comes from:

```
notification_types.default_priority
```

but a concrete notification may use an explicitly permitted override where the request contract allows it.

Example:

```
REPORT_READY
Default:
NORMAL
```

but a special urgent report could potentially be requested as:

```
HIGH
```

if Notification policy permits the override.

The allowed values remain:

```
LOW

NORMAL

HIGH

CRITICAL
```

Priority may influence:

```
Queue ordering

Worker priority

Operational urgency

Push urgency

In-app visual presentation
```

* * *

# 9\. Immediate vs Scheduled Notification

If:

```
scheduled_at = NULL
```

the notification is immediate.

Initial lifecycle:

```
PENDING
```

If:

```
scheduled_at > current UTC
```

the notification is scheduled.

Initial lifecycle:

```
SCHEDULED
```

The Notification type must have:

```
allow_scheduling = true
```

before a future `scheduled_at` is accepted.

* * *

# 10\. Scheduling Validation

For a scheduled notification:

```
scheduled_at
```

must:

```
Be in the future

Use UTC

Be allowed by the notification type

Be earlier than expires_at where expires_at is present
```

Example invalid state:

```
scheduled_at = 2026-09-25T10:00Z

expires_at = 2026-09-24T10:00Z
```

Result:

```
Reject notification request
```

* * *

# 11\. Expiry

Expiry is an absolute runtime delivery boundary checked at claim, preparation and retry. `NOTIFICATION_EXPIRY_ENABLED` controls only cleanup/normalization; it never permits delivery after expiry.

* * *

# 12\. Cancellation

Scheduled or pending notifications may be cancelled.

Example:

```
SYSTEM_MAINTENANCE
scheduled for tomorrow
        ↓
Maintenance window cancelled
        ↓
Notification CANCELLED
```

Cancellation should populate:

```
cancelled_at

cancelled_by_user_id
```

where applicable.

The system should prevent cancellation after a notification has progressed beyond the safely cancellable point.

* * *

# 13\. Template Variables

`template_variables_json` stores the runtime values required to render the templates for this notification occurrence.

Example:

```json
{
  "recipientName": "Rahul",
  "bankName": "ABC Bank",
  "inviterName": "Hardik",
  "invitationUrl": "https://...",
  "expiresAt": "2026-09-24T10:00:00Z"
}
```

Before accepting the notification, Notifications should validate:

```
notification_types.required_placeholders_json
+
Applicable template requirements
```

against the supplied values.

* * *

# 14\. Recipient-Specific Template Variables

The notification-level variable payload should contain values common to the notification occurrence.

Some values may be recipient-specific.

Example:

```
recipientName
```

for a notification targeting:

```
45,000 users
```

cannot reasonably be one shared notification-level value.

Therefore the final rendering pipeline must support:

```
Notification-Level Variables
        +
Recipient-Level Variables
        +
Resolved Context
        ↓
Final Render Variables
```

For example:

```
Notification:
reportName = Monthly Performance Report

Recipient U100:
recipientName = Rahul

Recipient U200:
recipientName = Priya
```

The concrete recipient model will define where recipient-specific context is preserved.

* * *

# 15\. Navigation Target

`navigation_target_json` stores structured navigation information rather than hard-coded frontend route semantics.

Example:

```json
{
  "targetType": "REPORT_DETAILS",
  "resourceType": "REPORT",
  "resourceId": "R100",
  "action": "VIEW"
}
```

Another example:

```json
{
  "targetType": "APPROVAL_REQUEST",
  "resourceType": "APPROVAL_REQUEST",
  "resourceId": "A500",
  "action": "REVIEW"
}
```

The frontend or API projection layer may convert this into:

```
Route

Deep Link
```

when appropriate.

* * *

# 16\. Do Not Store Only a Raw Frontend URL

Avoid using only:

```
/dashboard/reports/R100
```

as the authoritative notification navigation model.

Frontend routing may evolve independently.

Preferred:

```
Structured target
        ↓
Frontend/API resolves route
```

An optional generated deep link may still be exposed or persisted where required.

* * *

# 17\. Source Module

The module identity is a stable uppercase domain code (for example `IDENTITY`), injected into a module-bound Notifications client by trusted composition code. It is not a command field. The binding controls ownership and idempotency scope; folder names remain lowercase. No public DTO can override actor or module context. Reconcile historical source-module values without reopening reserved keys; see the decisions page migration rules.

* * *

# 18\. Source Event Type

`source_event_type` identifies the triggering business/system event where applicable.

Examples:

```
USER_INVITED

MFA_CHALLENGE_CREATED

APPROVAL_REQUESTED

REPORT_GENERATED

ROLE_ASSIGNED

MAINTENANCE_SCHEDULED
```

This is distinct from:

```
notification_types.code
```

For example:

```
source_event_type = REPORT_GENERATED

notification_type = REPORT_READY
```

The event describes:

```
WHAT happened in the originating module
```

while the notification type describes:

```
WHAT communication should be produced
```

* * *

# 19\. Resource Reference

The optional pair:

```
resource_type

resource_id
```

associates the notification with the business object that caused it.

Examples:

```
resource_type = USER_INVITATION
resource_id = invitation_id
```

```
resource_type = REPORT
resource_id = report_id
```

```
resource_type = APPROVAL_REQUEST
resource_id = approval_request_id
```

This is useful for:

```
Navigation

Correlation

Troubleshooting

Duplicate prevention

Audit context
```

Notifications must not become the authoritative owner of the referenced resource.

* * *

# 20\. Idempotency

The intent is the SHA-256 of the canonical JSON of:

- the notification type;

- the normalized audiences, compared as the stored selectors they map to (explicit address canonicalized using Identity’s approved email normalization; sorted);

- `sourceEventType`, `resourceType` and `resourceId`;

- the requested channels (sorted set);

- the requested priority (not the type default);

- the non-secret template variables (keys sorted, dates ISO-8601);

- the navigation target;

- the attachment references (sorted);

- `expiresAt`;

- `scheduledAt`.

- **Excluded.** Secret values, the requesting user, the idempotency key, the source module and

correlation ids.

- **Storage.** The hash is stored in `notifications.request_intent_hash`.

- **Hash-format compatibility.** Canonical JSON must be a versioned, stable implementation format. The reported pre-ND20 names (`notificationTypeCode`, `channels`, `target*Id`) may be retained internally so existing hashes still match; public command names follow ND20. A field rename alone must not invalidate an equivalent replay. Include all recipient-specific non-secret variables as well as global variables, and define omitted/null handling consistently.

- **Legacy rows without a hash.** Never treat a different or unverifiable intent as equivalent solely because the key exists. Compare reconstructable immutable stored intent using a versioned canonical format. If equivalence cannot be established, return a typed `NOTIFICATION_IDEMPOTENCY_CONFLICT` without creating, modifying or restarting anything. The submitted candidate reportedly bypasses comparison for null hashes; that is an implementation gap to resolve before merge, not an approved exception. Historical keys remain reserved.

- **Stability.** The comparison uses the stored intent, so today's audience membership, template

selection and mutable defaults never affect it.

* * *

# 21\. Idempotency Key Design

The idempotency key should originate from a stable business/request event where possible.

Examples:

```
APPROVAL_REQUEST:A100:REQUESTED

REPORT:R500:READY

USER_INVITATION:I200:SENT
```

Notifications should not depend exclusively on a random caller retry identifier when a stable business-event key exists.

A practical uniqueness model may involve:

```
source_module
+
idempotency_key
```

to avoid accidental collisions between modules.

* * *

# 22\. Audience Resolution Timing

Audience membership is resolved at:

```
Send Time
```

rather than notification creation time.

Example:

```
Monday:
Notification scheduled for Friday
Audience = ROLE:BANK_HR_HEAD
```

Thursday:

```
User U100 loses BANK_HR_HEAD

User U200 becomes BANK_HR_HEAD
```

Friday:

```
Resolve current audience

U100
    → excluded

U200
    → included
```

The original audience intent remains preserved in:

```
notification_audiences
```

* * *

# 23\. Channel Resolution Timing

Applicable channels are also resolved at:

```
Send Time
```

using:

```
notification_type_channels

Current mapping status

Current default configuration

Explicit channel request where applicable

Current user preferences
```

This means scheduled notifications respect current configuration at actual dispatch.

* * *

# 24\. Template Resolution Timing

The current ACTIVE template is normally resolved at:

```
Send Time
```

according to:

```
Notification Type

Channel

Recipient Locale

Fallback Locale
```

Template changes before scheduled dispatch therefore apply to that future notification.

Historical rendered content must still preserve what was actually sent.

* * *

# 25\. Preference Resolution Timing

User notification preferences are resolved at:

```
Send Time
```

This ensures a user's latest preference is respected.

Example:

```
Monday:
REPORT_READY PUSH = enabled

Tuesday:
Notification scheduled for Friday

Thursday:
User disables REPORT_READY PUSH

Friday:
PUSH delivery not created
```

unless the channel is mandatory.

* * *

# 26\. Large Audience Processing

The platform may eventually support approximately:

```
45,000 users
```

Therefore broad notifications must not require loading and processing the entire audience synchronously inside one API request.

Correct model:

```
Create Notification
        ↓
Persist
        ↓
Queue asynchronous processing
        ↓
Resolve audience in batches
        ↓
Create recipient records in batches
        ↓
Create channel deliveries
        ↓
Process deliveries asynchronously
```

The HTTP/application caller should not wait for all recipients to be delivered.

* * *

# 27\. Asynchronous Processing

Notification delivery is asynchronous.

Conceptually:

```
Calling Module
        ↓
Create Notification Request
        ↓
Persist notification
        ↓
Queue Notification Job
        ↓
Return
```

Worker:

```
Notification Worker
        ↓
Resolve audience
        ↓
Resolve recipients
        ↓
Resolve channels/preferences
        ↓
Resolve templates
        ↓
Create deliveries
        ↓
Dispatch provider/in-app work
```

The `notifications` entity therefore represents durable orchestration state.

* * *

# 28\. Channel Independence

One notification can result in multiple independent channel deliveries.

Example:

```
APPROVAL_REQUESTED
        ↓
Recipient U100
        ↓
EMAIL
PUSH
IN_APP
```

Outcomes:

```
EMAIL
    → DELIVERED

PUSH
    → FAILED

IN_APP
    → DELIVERED
```

The logical notification may therefore eventually become:

```
PARTIALLY_FAILED
```

rather than treating all channels as one delivery operation.

* * *

# 29\. Recipient Independence

A broad notification may succeed for some recipients and fail for others.

Example:

```
SYSTEM_MAINTENANCE
    ↓
1000 resolved recipients
```

Outcome:

```
998 recipients completed successfully

2 recipients exhausted delivery attempts
```

The Notification aggregation policy determines whether the final notification status is:

```
PARTIALLY_FAILED
```

while per-recipient/channel detail remains available through delivery records.

* * *

# 30\. No Provider Data in Notification

The `notifications` entity must not contain provider-specific delivery state such as:

```
Azure ACS message ID

FCM message ID

Provider response code

Provider retry count

Provider endpoint
```

Those belong to:

```
notification_deliveries

notification_delivery_attempts
```

The `notifications` entity remains provider-independent.

* * *

# 31\. No Destination Snapshot in Notification

Do not store:

```
Email Address

Phone Number

FCM Token

WhatsApp Address
```

at the notification root.

A notification can have:

```
Many recipients
+
Many channels
+
Many endpoints
```

Destination snapshots belong to delivery-level processing.

* * *

# 32\. Email Destination Resolution

Identity remains the authoritative owner of current user email.

For normal user-based email delivery:

```
notification_recipients.user_id
        ↓
Notifications
        ↓
Identity contract
        ↓
Current email
        ↓
Delivery destination snapshot
```

The destination actually used should be preserved with delivery history so that future Identity email changes do not rewrite historical delivery records.

* * *

# 33\. Push Destination Resolution

Identity also owns:

```
user_devices

device_push_tokens
```

For PUSH:

```
Recipient user
        ↓
Notifications requests active push registrations
        ↓
Identity
        ↓
0..N active device_push_tokens
        ↓
Provider delivery attempts
```

The current Identity model already owns push-registration lifecycle independently of Notifications.

* * *

# 34\. In-App Notification Relationship

An in-app notification originates from the same logical:

```
notifications
```

record.

Example:

```
Notification N100
        ↓
Recipient U100
        ↓
IN_APP Delivery
        ↓
UNREAD
        ↓
READ / ARCHIVED / DISMISSED
```

The root notification does not store per-user read state.

That belongs to the recipient/channel-specific lifecycle.

* * *

# 35\. Attachment Relationship

A concrete notification may have:

```
0..N notification_attachments
```

Example:

```
REPORT_READY
    ↓
Attachment:
Monthly_Report.pdf
```

Phase 1 may only preserve attachment metadata/provision.

Future delivery implementation may consume:

```
Blob reference

Filename

Content type

Size
```

The binary attachment itself should not be stored in `notifications`.

* * *

# 36\. Constraints

## Notification Type Required

Every notification must reference a valid:

```
notification_types.notification_type_id
```

* * *

## Status Controlled

`status` must contain a valid notification lifecycle value.

Initial values:

```
PENDING

SCHEDULED

PROCESSING

COMPLETED

PARTIALLY_FAILED

FAILED

CANCELLED

EXPIRED
```

* * *

## Category Controlled

`category` must contain a supported Notification category.

* * *

## Priority Controlled

`priority` must contain a supported Notification priority.

* * *

## Scheduling Consistency

If:

```
status = SCHEDULED
```

then:

```
scheduled_at IS NOT NULL
```

and should normally be in the future at creation time.

* * *

## Expiry Consistency

If both are present:

```
scheduled_at

expires_at
```

then:

```
expires_at > scheduled_at
```

* * *

## Cancellation Consistency

If:

```
status = CANCELLED
```

then:

```
cancelled_at
```

must be populated.

* * *

## Completion Consistency

Terminal delivery outcomes should populate:

```
completed_at
```

for:

```
COMPLETED

PARTIALLY_FAILED

FAILED
```

according to final lifecycle policy.

* * *

## Idempotency

If `idempotency_key` is present, duplicate creation must be prevented according to the selected source-scoped uniqueness rule.

* * *

# 37\. Recommended Indexes

## Notification Type / Status Index

```
CREATE INDEX IX_notifications_type_status
ON notifications(
    notification_type_id,
    status
);
```

Purpose:

```
Operational filtering

Notification-type lifecycle queries
```

* * *

## Scheduled Notification Index

```
CREATE INDEX IX_notifications_status_scheduled_at
ON notifications(
    status,
    scheduled_at
);
```

Purpose:

```
Find scheduled notifications that are due for processing
```

This will be important for the background scheduler/worker.

* * *

## Expiry Index

```
CREATE INDEX IX_notifications_status_expires_at
ON notifications(
    status,
    expires_at
);
```

Purpose:

```
Find eligible notifications whose expiry needs to be evaluated
```

* * *

## Source Resource Index

```
CREATE INDEX IX_notifications_source_resource
ON notifications(
    source_module,
    resource_type,
    resource_id
);
```

Useful for:

```
Correlation

Troubleshooting

Resource-related notification lookup
```

* * *

## Idempotency Index

Recommended conceptually:

```
CREATE UNIQUE INDEX UX_notifications_source_idempotency
ON notifications(
    source_module,
    idempotency_key
)
WHERE idempotency_key IS NOT NULL;
```

Purpose:

```
Prevent duplicate notification creation for the same source event
```

Exact filtered-index syntax should follow the SQL platform conventions used in the repository.

* * *

# 38\. Relationships

Primary type relationship:

```
notification_types
        │
        │ 1:N
        ▼
notifications
```

Audience relationship:

```
notifications
        │
        │ 1:N
        ▼
notification_audiences
```

Recipient relationship:

```
notifications
        │
        │ 1:N
        ▼
notification_recipients
```

Attachment relationship:

```
notifications
        │
        │ 1:N
        ▼
notification_attachments
```

Overall:

```
notification_types
        │
        ▼
notifications
   │
   ├── notification_audiences
   │
   ├── notification_recipients
   │       │
   │       └── notification_deliveries
   │               │
   │               └── notification_delivery_attempts
   │
   └── notification_attachments
```

* * *

# 39\. Identity Boundary

Identity may create Notifications requests for:

```
USER_INVITATION

USER_WELCOME

LOGIN_OTP

PASSWORD_RESET

PASSWORD_CHANGED

SECURITY_ALERT
```

Identity owns:

```
Authentication state

MFA challenge state

User lifecycle

Current email

Device push registrations
```

Notifications owns:

```
Notification orchestration

Scheduling

Audience/recipient processing

Template rendering

Channel delivery

Retry

Operational delivery state
```

* * *

# 40\. Authorization Boundary

Authorization may cause notifications such as:

```
ROLE_ASSIGNED

ROLE_REVOKED

PERMISSION_CHANGED
```

Authorization owns the business/security event.

Notifications owns communication resulting from that event.

Notifications must not directly mutate Authorization entities.

* * *

# 41\. Tenant / Audience Boundary

A notification may target:

```
TENANT

REGION

BRANCH
```

but `notifications` does not store the full organizational hierarchy.

The intended selector belongs to:

```
notification_audiences
```

and recipient resolution uses authoritative module contracts at send time.

* * *

# 42\. Audit Requirements

Notification lifecycle events should be auditable where relevant.

Examples:

```
Notification created

Notification scheduled

Notification cancelled

Notification processing started

Notification completed

Notification failed

Notification expired
```

Audit context may include:

```
notification_id

notification_type

source_module

resource_type

resource_id

actor

status transition

correlation ID
```

Operational notification records remain in Notifications.

Immutable platform audit history remains in the Audit capability.

* * *

# 43\. Security / Data Classification

The `notifications` entity may contain:

```
Business Context

Template Variables

Structured Navigation Context

Source Resource References
```

Some template variables may contain:

```
PII

Security-sensitive transient values
```

depending on the notification type.

Special care is required for notifications such as:

```
LOGIN_OTP

PASSWORD_RESET

USER_INVITATION
```

Do not persist more sensitive runtime data than necessary.

Never store:

```
Passwords

Provider credentials

Raw FCM tokens

Provider secret keys
```

in this entity.

Retention and redaction rules should account for potentially sensitive template variables.

* * *

# 44\. Developer Guidelines

## 44.1 Do Not Create One Notification Row Per Channel

Avoid:

```
Notification N1 = EMAIL

Notification N2 = PUSH

Notification N3 = IN_APP
```

for one business event.

Correct:

```
One notifications row

        ↓

Multiple notification_deliveries
```

* * *

## 44.2 Do Not Create One Notification Row Per Recipient

For broadcast notifications, avoid:

```
45,000 notifications rows
```

for one logical broadcast event.

Correct:

```
One notification

        ↓

Audience

        ↓

Many recipients
```

* * *

## 44.3 Do Not Resolve Audience Synchronously in the API Request

Large audience fan-out must occur asynchronously.

Persist and queue first.

* * *

## 44.4 Preserve Source Context

Always preserve:

```
source_module

resource_type

resource_id
```

where applicable.

This is critical for operational traceability.

* * *

## 44.5 Use Idempotency for Event-Driven Requests

A retry from a source module must not create duplicate end-user notifications.

* * *

## 44.6 Do Not Hard-Code Channel Selection

Resolve channels through:

```
notification_type_channels
```

at processing/send time.

* * *

## 44.7 Do Not Hard-Code Template Content

Resolve templates through:

```
notification_templates
```

at send time.

* * *

## 44.8 Do Not Store User Preference Snapshot at Notification Root

Preferences are user-specific and must be evaluated per resolved recipient.

* * *

## 44.9 Do Not Store In-App Read State at Notification Root

Read state is recipient-specific.

It belongs to the applicable recipient/channel delivery lifecycle.

* * *

## 44.10 Do Not Store Provider Delivery Results Here

Provider result information belongs to:

```
notification_deliveries

notification_delivery_attempts
```

* * *

## 44.11 Do Not Hard-Delete Notifications

Notification records should transition through lifecycle state and later follow configured retention/cleanup policy.

Cancellation is:

```
CANCELLED
```

not deletion.

* * *

## 44.12 Resolve Scheduled Notification Policy at Send Time

For scheduled notifications, use current:

```
Audience membership

Channel configuration

User preferences

Templates

Recipient contact information
```

at actual processing time.

* * *

# 45\. Entity Summary

```
Entity:
notifications

Purpose:
Represents one concrete logical notification occurrence/request

Store:
SQL

Ownership:
Notifications Module

Parent:
notification_types

One Row Per Business Notification:
Yes

One Row Per Recipient:
No

One Row Per Channel:
No

Supports Scheduling:
Yes

Supports Cancellation:
Yes

Supports Expiry:
Yes

Supports Priority:
Yes

Supports Idempotency:
Yes

Supports Source Correlation:
Yes

Supports Structured Navigation:
Yes

Supports Large Audiences:
Yes

Audience Resolution:
At send time

Channel Resolution:
At send time

Preference Resolution:
At send time

Template Resolution:
At send time

Provider Specific:
No

Recipient Specific:
No

Contains Delivery Attempts:
No
```

The key separation is:

```
Notification Type
        ↓
Defines WHAT communication exists

Notification
        ↓
Defines one concrete occurrence

Audience
        ↓
Defines WHO is intended

Recipient
        ↓
Defines WHO actually resolved

Delivery
        ↓
Defines per-user/per-channel result

Delivery Attempt
        ↓
Defines each provider/device attempt
```

## Follow-up schema and release gates

These are candidate follow-up migrations reported by Claude, not independently verified database execution. Applied migrations must not be edited. The legacy-intent safety and rollout requirements above are release gates.

| Migration | Change |
| --- | --- |
| `20261011120000_notification_request_intent` | `notifications.request_intent_hash BINARY(32) NULL`, no backfill |
| `20261011130000_notification_type_max_priority` | `notification_types.max_priority NVARCHAR(20) NULL`, `CK_notification_types_max_priority`, `CK_notification_types_priority_order`; seeded by the type seeder |
| `20261011140000_notification_source_module_codes` | Upper-cases `notifications.source_module`; refuses on a case-only key collision |
