---
pageId: "87097346"
title: "3.3.10.1. Code Constants"
spaceKey: "MIDAS"
version: 7
lastModified: "2026-10-31T22:00:00.508Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/87097346/3.3.10.1.+Code+Constants"
parentId: "86900740"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.10. Notifications"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.10.1. Code Constants

**Contract reconciliation —** 2026-10-11

|  |
| --- |

* * *

# Notifications Module-Specific Code Constants

These are Notifications-only technical/domain values and do not vary by environment.

| Constant Name | Value(s) | Description |
| --- | --- | --- |
| `NOTIFICATION_CONFIGURATION_STATUS` | `ACTIVE`, `INACTIVE` | Common lifecycle states for notification types, type-channel mappings, templates and audience definitions |
| `NOTIFICATION_CATEGORY` | `TRANSACTIONAL`, `OPERATIONAL`, `SYSTEM`, `MARKETING`, `BROADCAST` | High-level business classification of a notification |
| `NOTIFICATION_PRIORITY` | `LOW`, `NORMAL`, `HIGH`, `CRITICAL` | Notification urgency/processing priority |
| `NOTIFICATION_CHANNEL` | `EMAIL`, `PUSH`, `IN_APP`, `SMS`, `WHATSAPP` | Logical delivery channels understood by Notifications |
| `NOTIFICATION_STATUS` | `PENDING`, `SCHEDULED`, `PROCESSING`, `COMPLETED`, `PARTIALLY_FAILED`, `FAILED`, `CANCELLED`, `EXPIRED` | Lifecycle of a concrete notification occurrence |
| `NOTIFICATION_AUDIENCE_TYPE` | `USER`, `ROLE`, `TENANT`, `REGION`, `BRANCH`, `ALL_USERS` | Supported audience selector types |
| `NOTIFICATION_RECIPIENT_STATUS` | `PENDING`, `PROCESSING`, `COMPLETED`, `PARTIALLY_FAILED`, `FAILED`, `SUPPRESSED` | Aggregated lifecycle for an actual resolved recipient |
| `NOTIFICATION_DELIVERY_STATUS` | `PENDING`, `PROCESSING`, `RETRY_PENDING`, `DELIVERED`, `FAILED`, `SUPPRESSED`, `CANCELLED`, `EXPIRED` | Lifecycle of one recipient/channel delivery |
| `NOTIFICATION_DELIVERY_ATTEMPT_STATUS` | `PENDING`, `PROCESSING`, `SUCCESS`, `FAILED` | Lifecycle/result of an individual provider/device attempt |
| `NOTIFICATION_IN_APP_STATUS` | `UNREAD`, `READ`, `ARCHIVED`, `DISMISSED` | User-facing lifecycle of an in-app notification |
| `NOTIFICATION_CONTENT_FORMAT` | `TEXT`, `HTML` | Supported template content representations |
| `NOTIFICATION_DESTINATION_TYPE` | `EMAIL_ADDRESS`, `PUSH_TOKEN`, `INTERNAL`, `PHONE_NUMBER`, `WHATSAPP_NUMBER` | Concrete endpoint types used by delivery attempts |
| `NOTIFICATION_PROVIDER` | `AZURE_ACS`, `FCM`, `INTERNAL` | Providers currently understood by Notifications |
| `NOTIFICATION_PREFERENCE_SCOPE` | `TYPE`, `CATEGORY` | Granularity at which a user notification preference applies |
| `NOTIFICATION_PREFERENCE_SOURCE` | `USER`, `SYSTEM`, `ADMIN` | Identifies how a user notification preference was established |
| `NOTIFICATION_ATTACHMENT_STATUS` | `ACTIVE`, `INACTIVE`, `EXPIRED` | Lifecycle states for notification attachment metadata |
| `NOTIFICATION_ATTACHMENT_TYPE` | `FILE`, `INLINE_ASSET` | Logical attachment classification |
| `NOTIFICATION_STORAGE_PROVIDER` | `AZURE_BLOB` | Storage providers supported for notification attachment binaries |
| `NOTIFICATION_DELIVERY_FAILURE_REASON` | `NO_DESTINATION`, `INVALID_DESTINATION`, `NO_ACTIVE_PUSH_DESTINATION`, `PROVIDER_TIMEOUT`, `PROVIDER_UNAVAILABLE`, `PROVIDER_RATE_LIMITED`, `PROVIDER_REJECTED`, `INVALID_PUSH_TOKEN`, `DESTINATION_UNAVAILABLE`, `MAX_ATTEMPTS_EXCEEDED`, `TEMPLATE_NOT_FOUND`, `TEMPLATE_RENDER_FAILED`, `NOTIFICATION_EXPIRED`, `NOTIFICATION_CANCELLED`, `ATTACHMENT_NOT_FOUND`, `ATTACHMENT_EXPIRED`, `ATTACHMENT_VALIDATION_FAILED`, `INTERNAL_DELIVERY_ERROR`, `USER_PREFERENCE`, `CHANNEL_NOT_ENABLED`, `RECIPIENT_NOT_ELIGIBLE` | Standardized provider-independent delivery failure and suppression reasons |
| `NOTIFICATION_CANCELLATION_DENIED` | `NOTIFICATION_CANCELLATION_DENIED` | Owner-module cancellation authority refused; result `DENIED`; recorded durably outside the refused mutation |
| `NOTIFICATION_AUDIT_EVENT_TYPE` | `NOTIFICATION_CREATED`, `NOTIFICATION_SCHEDULED`, `NOTIFICATION_CANCELLED`, `NOTIFICATION_EXPIRED`, `NOTIFICATION_COMPLETED`, `NOTIFICATION_FAILED`, `NOTIFICATION_TYPE_CREATED`, `NOTIFICATION_TYPE_UPDATED`, `NOTIFICATION_TYPE_ACTIVATED`, `NOTIFICATION_TYPE_DEACTIVATED`, `TYPE_CHANNEL_ENABLED`, `TYPE_CHANNEL_DISABLED`, `TYPE_CHANNEL_POLICY_CHANGED`, `TEMPLATE_CREATED`, `TEMPLATE_UPDATED`, `TEMPLATE_ACTIVATED`, `TEMPLATE_DEACTIVATED`, `USER_PREFERENCE_CHANGED`, `DELIVERY_PERMANENTLY_FAILED`, `ATTACHMENT_ASSOCIATED`, `ATTACHMENT_INACTIVATED` | Standardized audit events generated specifically by the Notifications module |
| `NOTIFICATION_AUDIT_RESOURCE_TYPE` | `NOTIFICATION`, `NOTIFICATION_DELIVERY`, `NOTIFICATION_TYPE`, `NOTIFICATION_TYPE_CHANNEL`, `NOTIFICATION_TEMPLATE`, `USER_NOTIFICATION_PREFERENCE`, `NOTIFICATION_ATTACHMENT` | `resourceType` values Notifications publishes to Audit |

* * *

Below are the tables explaining the meaning of each constant value. They help developers decide when each value should be used or when lifecycle transitions should occur.

## `NOTIFICATION_CONFIGURATION_STATUS`

Used by:

```text
notification_types

notification_type_channels

notification_templates

notification_audiences
```

These entities all use the same configuration lifecycle and therefore share one Notifications module constant rather than defining identical constants repeatedly.

| Code | Description |
| --- | --- |
| `ACTIVE` | Configuration record is currently available for new notification processing and may participate in type resolution, channel selection, template resolution or audience resolution as applicable |
| `INACTIVE` | Configuration record is retained for historical and audit traceability but must not normally participate in new notification processing |

The important principle is:

```text
ACTIVE
    → available for new processing

INACTIVE
    → historical/configuration reference only
```

Records should normally transition:

```text
ACTIVE
    ↓
INACTIVE
```

rather than being physically deleted.

* * *

## `NOTIFICATION_CATEGORY`

| Code | Description |
| --- | --- |
| `TRANSACTIONAL` | Communication caused by a user's own transaction or credential lifecycle: USER\_INVITATION, USER\_WELCOME, LOGIN\_OTP, ACTIVATION\_OTP, PASSWORD\_RESET, PASSWORD\_CHANGED |
| `OPERATIONAL` | Business-process and workflow communication: APPROVAL\_REQUESTED, APPROVAL\_APPROVED, APPROVAL\_REJECTED, REPORT\_READY |
| `SYSTEM` | Platform security alerts and system-operational communication: SECURITY\_ALERT, SYSTEM\_MAINTENANCE; DEVICE\_REVOKED |
| `MARKETING` | Promotional or engagement-oriented communication that must respect applicable user preference and consent rules: MARKETING\_CAMPAIGN |
| `BROADCAST` | General informational content classified as broadcast (BROADCAST\_MESSAGE). The category is the content classification; it is independent of the audience selector (ALL\_USERS, TENANT …) and of the delivery mechanism. |

These five values are the only categories; inbox `category` filters and CATEGORY preferences validate against them. `SECURITY`, `IDENTITY`, `WORKFLOW`, `REPORTING`, `REPORT` and `APPROVAL` are not categories.

`DEVICE_REVOKED` is SYSTEM with a mandatory EMAIL channel, reported seeded by the Identity session/device workstream in PR #117. `SECURITY_ALERT` remains SYSTEM under the published category-snapshot rollout rule.

Category answers:

```text
WHAT kind of communication is this?
```

It does not answer:

```text
WHO receives it?
```

Audience selection remains independent.

For example:

```text
SYSTEM + ALL_USERS
```

and:

```text
MARKETING + ALL_USERS
```

are both possible, but their preference/mandatory-delivery behavior may be completely different.

* * *

## `NOTIFICATION_PRIORITY`

| Code | Description |
| --- | --- |
| `LOW` | Low-urgency communication where processing may use normal/background priority; typical example is marketing communication |
| `NORMAL` | Standard notification priority used for ordinary operational or transactional communication |
| `HIGH` | Important or time-sensitive business communication that should receive higher processing priority |
| `CRITICAL` | Security-critical or highly time-sensitive communication such as OTP, password reset or urgent security alerts |

Examples:

```text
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

```text
Queue ordering

Worker scheduling

Push urgency

In-app presentation
```

The actual behavior associated with each priority belongs to Notifications runtime configuration and processing policy.

* * *

## `NOTIFICATION_CHANNEL`

| Code | Description |
| --- | --- |
| `EMAIL` | Notification is delivered through email |
| `PUSH` | Notification is delivered through a device push notification capability |
| `IN_APP` | Notification is made available inside the application notification center |
| `SMS` | Reserved/supported logical channel for future SMS delivery |
| `WHATSAPP` | Reserved/supported logical channel for future WhatsApp delivery |

Initial implemented channels are:

```text
EMAIL

PUSH

IN_APP
```

Future-ready channels are:

```text
SMS

WHATSAPP
```

The constant represents the logical communication channel.

It must not encode the provider.

Correct:

```text
EMAIL
PUSH
```

Incorrect:

```text
AZURE_ACS_EMAIL
FCM_PUSH
```

Provider selection is handled separately.

* * *

## `NOTIFICATION_STATUS`

| Code | Description |
| --- | --- |
| `PENDING` | Notification is eligible for processing but asynchronous orchestration has not yet started |
| `SCHEDULED` | Notification exists but has a future `scheduled_at` and must not yet begin delivery processing |
| `PROCESSING` | Notifications is currently resolving audiences, recipients, channels, preferences, templates or deliveries |
| `COMPLETED` | Notification processing completed successfully according to the notification aggregation policy |
| `PARTIALLY_FAILED` | Some recipient/channel processing completed successfully while one or more expected deliveries permanently failed |
| `FAILED` | Notification could not successfully complete its expected processing lifecycle |
| `CANCELLED` | Notification was explicitly cancelled before further eligible delivery processing |
| `EXPIRED` | Notification exceeded its configured `expires_at` before valid processing/delivery could complete |

Typical immediate flow:

```text
PENDING
    ↓
PROCESSING
    ↓
COMPLETED
```

Possible partial result:

```text
PENDING
    ↓
PROCESSING
    ↓
PARTIALLY_FAILED
```

Scheduled flow:

```text
SCHEDULED
    ↓
PENDING
    ↓
PROCESSING
    ↓
COMPLETED
```

Cancellation:

```text
SCHEDULED
    ↓
CANCELLED
```

Expiry:

```text
SCHEDULED / PENDING / RETRYING
    ↓
EXPIRED
```

* * *

## `NOTIFICATION_AUDIENCE_TYPE`

| Code | Description |
| --- | --- |
| `USER` | Targets one explicit user |
| `ROLE` | Targets users currently holding a specified Authorization role, optionally within applicable scope |
| `TENANT` | Targets eligible users belonging to a specified tenant |
| `REGION` | Targets eligible users belonging to a specified region |
| `BRANCH` | Targets eligible users associated with a specified branch |
| `ALL_USERS` | Targets all currently eligible platform users |

Multiple explicit users are persisted as multiple:

```text
USER
```

audience rows.

Do not introduce:

```text
MULTIPLE_USERS
```

as a persisted audience type.

For example:

```text
U100
U200
U300
```

becomes:

```text
USER → U100

USER → U200

USER → U300
```

Audience membership is resolved at:

```text
Send Time
```

for dynamic audience types.

* * *

## `NOTIFICATION_RECIPIENT_STATUS`

| Code | Description |
| --- | --- |
| `PENDING` | User has been resolved as a notification recipient but recipient/channel processing has not completed |
| `PROCESSING` | Preference, channel, template or delivery processing is currently taking place for the recipient |
| `COMPLETED` | All applicable channel deliveries for the recipient completed successfully according to delivery policy |
| `PARTIALLY_FAILED` | At least one applicable delivery succeeded and at least one permanently failed |
| `FAILED` | All expected applicable deliveries failed or recipient-specific processing encountered an unrecoverable failure |
| `SUPPRESSED` | User matched the notification audience, but no delivery should occur because of intentional preference/consent/policy evaluation |

Example:

```text
EMAIL → DELIVERED

PUSH → DELIVERED

IN_APP → DELIVERED
```

results in:

```text
COMPLETED
```

Example:

```text
EMAIL → DELIVERED

PUSH → FAILED

IN_APP → DELIVERED
```

results in:

```text
PARTIALLY_FAILED
```

`SUPPRESSED` must remain distinct from `FAILED`.

```text
SUPPRESSED
    → intentional policy result

FAILED
    → technical/processing failure
```

* * *

## `NOTIFICATION_DELIVERY_STATUS`

| Code | Description |
| --- | --- |
| `PENDING` | Recipient/channel delivery has been created but processing has not started |
| `PROCESSING` | Destination resolution, rendering or channel/provider processing is currently underway |
| `RETRY_PENDING` | A retryable failure occurred and the delivery is waiting for its next configured retry |
| `DELIVERED` | Channel-specific successful terminal condition has been reached |
| `FAILED` | Delivery permanently failed or exhausted the configured retry policy |
| `SUPPRESSED` | Delivery was intentionally not attempted because of preference, consent or applicable notification policy |
| `CANCELLED` | Delivery was cancelled because the parent notification was cancelled before further processing |
| `EXPIRED` | Delivery became ineligible because the parent notification expired before successful processing |

Channel meaning of `DELIVERED` differs slightly.

EMAIL:

```text
Provider accepted/submitted the message
```

PUSH:

```text
Configured successful endpoint policy was satisfied
```

IN\_APP:

```text
Notification was successfully materialized
and became available to the recipient
```

`DELIVERED` does not mean that the human user necessarily opened or read an EMAIL/PUSH notification.

* * *

## `NOTIFICATION_DELIVERY_ATTEMPT_STATUS`

| Code | Description |
| --- | --- |
| `PENDING` | Concrete provider/device attempt has been created but processing has not yet started |
| `PROCESSING` | Provider or endpoint invocation is currently underway |
| `SUCCESS` | Individual provider/device attempt completed successfully |
| `FAILED` | Individual attempt failed; retry eligibility is determined separately by normalized failure classification and `is_retryable` |

A retry must create:

```text
a new attempt
```

rather than overwriting the previous failed attempt.

Example:

```text
Attempt 1 → FAILED

Attempt 2 → SUCCESS
```

Both attempt records remain available for operational traceability.

* * *

## `NOTIFICATION_IN_APP_STATUS`

| Code | Description |
| --- | --- |
| `UNREAD` | In-app notification has been delivered and is available to the user but has not been explicitly marked as read |
| `READ` | User explicitly opened/processed the notification and the backend marked it as read |
| `ARCHIVED` | User moved the notification out of the normal active notification view while retaining it historically |
| `DISMISSED` | User explicitly dismissed the in-app notification |

Typical initial state:

```text
notification_delivery.status = DELIVERED

notification_delivery.in_app_status = UNREAD
```

Possible lifecycle:

```text
UNREAD
    ↓
READ
    ↓
ARCHIVED
```

or:

Mark Read or Archive on a valid ARCHIVED row is a no-op that stays ARCHIVED. Dismiss from READ or ARCHIVED, and Archive from UNREAD or DISMISSED, are refused (`6002`). An ARCHIVED row always carries `read_at`, and a delivered IN\_APP row always has an in-app status (enforced by CHECK constraints once the preflight is clean).

```text
UNREAD
    ↓
DISMISSED
```

These values apply only when:

```text
channel = IN_APP
```

* * *

## `NOTIFICATION_CONTENT_FORMAT`

| Code | Description |
| --- | --- |
| `TEXT` | Plain-text notification content used by channels such as PUSH, IN\_APP, future SMS and other text-oriented channels |
| `HTML` | HTML-formatted notification content, primarily used for EMAIL |

Examples:

```text
EMAIL
    → HTML or TEXT

PUSH
    → TEXT

IN_APP
    → TEXT

SMS
    → TEXT
```

The application should validate supported:

```text
Channel + Content Format
```

combinations.

* * *

## `NOTIFICATION_DESTINATION_TYPE`

| Code | Description |
| --- | --- |
| `EMAIL_ADDRESS` | Concrete email destination used for an EMAIL delivery attempt |
| `PUSH_TOKEN` | Concrete device push-registration endpoint used for a PUSH delivery attempt |
| `INTERNAL` | Internal application destination used for IN\_APP materialization |
| `PHONE_NUMBER` | Phone-number destination for future SMS delivery |
| `WHATSAPP_NUMBER` | WhatsApp-capable phone/account destination for future WhatsApp delivery |

This constant describes:

```text
WHAT kind of endpoint is being targeted?
```

It does not identify the external provider.

* * *

## `NOTIFICATION_PROVIDER`

| Code | Description |
| --- | --- |
| `AZURE_ACS` | Azure Communication Services provider used for EMAIL delivery |
| `FCM` | Firebase Cloud Messaging provider used for PUSH delivery |
| `INTERNAL` | Internal application processing used for IN\_APP notification materialization |

The constant defines providers supported by the Notifications codebase.

The provider that is active for a channel in a particular deployment belongs to:

```text
Notifications Non-Secret Runtime Configuration
```

Future SMS/WhatsApp provider constants should be added **only when those provider implementations are selected and introduced**.

Do not add speculative values such as:

```text
TWILIO

META
```

until the platform actually supports those integrations.

* * *

## `NOTIFICATION_PREFERENCE_SCOPE`

| Code | Description |
| --- | --- |
| `TYPE` | Preference applies to one specific notification type and channel |
| `CATEGORY` | Preference applies to every applicable notification type within a notification category for the selected channel |

TYPE example:

```text
REPORT_READY + PUSH = DISABLED
```

CATEGORY example:

```text
MARKETING + EMAIL = DISABLED
```

Preference resolution precedence is fixed:

```text
Mandatory channel
        ↓
TYPE + channel override
        ↓
CATEGORY + channel override (notification category snapshot)
        ↓
MARKETING consent default
        ↓
Channel default
        ↓
Platform default
```

* * *

## `NOTIFICATION_PREFERENCE_SOURCE`

| Code | Description |
| --- | --- |
| `USER` | Preference was explicitly selected by the user |
| `SYSTEM` | Preference was established through a controlled platform migration/default process where persisted configuration was necessary |
| `ADMIN` | Preference was changed by an authorized administrator through a permitted administrative workflow |

Phase 1 preference records should normally use:

```text
USER
```

Administrative changes should be access-controlled and auditable.

* * *

## `NOTIFICATION_ATTACHMENT_STATUS`

| Code | Description |
| --- | --- |
| `ACTIVE` | Attachment metadata and storage reference are currently eligible for notification processing |
| `INACTIVE` | Attachment remains retained for history but must not be used for future notification delivery |
| `EXPIRED` | Attachment exceeded its configured validity period and is no longer eligible for use |

Attachments should normally transition through lifecycle state rather than being physically deleted without applying the configured retention/storage policy.

* * *

## `NOTIFICATION_ATTACHMENT_TYPE`

| Code | Description |
| --- | --- |
| `FILE` | Standard downloadable/document attachment associated with the notification |
| `INLINE_ASSET` | Attachment intended to be embedded into rendered content, such as an inline EMAIL image referenced through a content ID |

Examples:

```text
REPORT PDF
    → FILE

EMAIL embedded logo
    → INLINE_ASSET
```

The actual binary remains outside SQL.

* * *

## `NOTIFICATION_STORAGE_PROVIDER`

| Code | Description |
| --- | --- |
| `AZURE_BLOB` | Attachment binary content is stored in Azure Blob Storage while Notifications stores only metadata and secure storage references |

This describes:

```text
WHERE the attachment binary resides
```

and is independent from:

```text
NOTIFICATION_PROVIDER
```

For example:

```text
Attachment Storage:
AZURE_BLOB

EMAIL Provider:
AZURE_ACS
```

These are different responsibilities.

* * *

## `NOTIFICATION_DELIVERY_FAILURE_REASON`

These values normalize failures across external providers and channels.

Business/domain processing should depend on these normalized values rather than directly depending on Azure ACS or FCM-specific error codes.

| Code | Description |  |  |  |  |  |  |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `NO_DESTINATION` | No destination could be resolved for the selected channel |  |  |  |  |  |  |
| `INVALID_DESTINATION` | Resolved destination was malformed, unsupported or otherwise invalid |  |  |  |  |  |  |
| `NO_ACTIVE_PUSH_DESTINATION` | User currently has no active push registration/device endpoint eligible for PUSH delivery |  |  |  |  |  |  |
| `PROVIDER_TIMEOUT` | External provider did not respond within the allowed processing timeout |  |  |  |  |  |  |
| `PROVIDER_UNAVAILABLE` | Provider was temporarily unavailable or returned a transient service failure |  |  |  |  |  |  |
| `PROVIDER_RATE_LIMITED` | Provider temporarily rejected processing because its rate/throttling limit was exceeded |  |  |  |  |  |  |
| `PROVIDER_REJECTED` | Provider permanently rejected the delivery request for a provider-specific reason not represented by a more specific normalized code |  |  |  |  |  |  |
| `INVALID_PUSH_TOKEN` | FCM/device push token is invalid, unregistered or no longer usable |  |  |  |  |  |  |
| `DESTINATION_UNAVAILABLE` | Destination exists but is temporarily or permanently unavailable for delivery |  |  |  |  |  |  |
| `MAX_ATTEMPTS_EXCEEDED` | Delivery exhausted the configured maximum retry attempts without success |  |  |  |  |  |  |
| `TEMPLATE_NOT_FOUND` | No eligible active template could be resolved for the required notification type/channel/locale and fallback locale |  |  |  |  |  |  |
| `TEMPLATE_RENDER_FAILED` | Template could not be successfully rendered using the supplied/resolved variables |  |  |  |  |  |  |
| `NOTIFICATION_EXPIRED` | Delivery could not proceed because the parent notification exceeded its configured expiry |  |  |  |  |  |  |
| `NOTIFICATION_CANCELLED` | Delivery processing was stopped because the parent notification was cancelled |  |  |  |  |  |  |
| `ATTACHMENT_NOT_FOUND` | Required notification attachment could not be resolved from the configured storage reference |  |  |  |  |  |  |
| `ATTACHMENT_EXPIRED` | Required notification attachment exceeded its configured validity period |  |  |  |  |  |  |
| `ATTACHMENT_VALIDATION_FAILED` | Attachment failed required size, content-type, checksum, security or other validation |  |  |  |  |  |  |
| `INTERNAL_DELIVERY_ERROR` | Controlled fallback for an unexpected internal Notifications processing failure that does not map to a more specific reason |  |  |  |  |  |  |
| `USER_PREFERENCE` | Optional delivery suppressed by the effective user preference (dispatch or send time); decision `SUPPRESS` |  | `CHANNEL_NOT_ENABLED` | Optional channel disabled in this environment → `SUPPRESS`. A broken **mandatory** path (the mapping is INACTIVE, the channel is disabled in the environment, or a mandatory type has no ACTIVE mandatory mapping) → `FAILED` delivery (configuration fault, alerted); it never falls back to optional channels and is never `USER_PREFERENCE` |  | `RECIPIENT_NOT_ELIGIBLE` | Recipient fails current eligibility; decision `NOT_ELIGIBLE` |

Provider-specific error example:

```text
FCM:
UNREGISTERED
        ↓
NOTIFICATION_DELIVERY_FAILURE_REASON:
INVALID_PUSH_TOKEN
```

Azure ACS example:

```text
Provider temporary service error
        ↓
NOTIFICATION_DELIVERY_FAILURE_REASON:
PROVIDER_UNAVAILABLE
```

The provider-specific code may still be persisted separately in:

```text
notification_delivery_attempts.provider_error_code
```

while Notifications processing uses:

```text
normalized_failure_code
```

from this constant.

* * *

## `NOTIFICATION_AUDIT_EVENT_TYPE`

Notifications owns its own event types while the shared layer continues to provide:

```text
AUDIT_EVENT_CATEGORY

AUDIT_EVENT_RESULT

AUDIT_ACTOR_TYPE
```

### Notification Lifecycle Events

| Code | Description |
| --- | --- |
| `NOTIFICATION_CREATED` | A concrete notification occurrence was successfully created |
| `NOTIFICATION_SCHEDULED` | A notification was created/configured for future delivery |
| `NOTIFICATION_CANCELLED` | A pending/scheduled notification was explicitly cancelled |
| `NOTIFICATION_EXPIRED` | A notification reached its expiry before valid processing/delivery could complete |
| `NOTIFICATION_COMPLETED` | Notification processing reached its successful terminal state |
| `NOTIFICATION_FAILED` | Notification processing reached a terminal failure state |

### Notification Type Configuration Events

| Code | Description |
| --- | --- |
| `NOTIFICATION_TYPE_CREATED` | A new notification type was created/seeded |
| `NOTIFICATION_TYPE_UPDATED` | Configuration of an existing notification type changed |
| `NOTIFICATION_TYPE_ACTIVATED` | Notification type transitioned to `ACTIVE` |
| `NOTIFICATION_TYPE_DEACTIVATED` | Notification type transitioned to `INACTIVE` |

### Type / Channel Configuration Events

| Code | Description |
| --- | --- |
| `TYPE_CHANNEL_ENABLED` | A notification type/channel mapping became active |
| `TYPE_CHANNEL_DISABLED` | A notification type/channel mapping was deactivated |
| `TYPE_CHANNEL_POLICY_CHANGED` | Mandatory/default channel policy changed |

### Template Events

| Code | Description |
| --- | --- |
| `TEMPLATE_CREATED` | New notification template was created |
| `TEMPLATE_UPDATED` | Existing template content/configuration was changed |
| `TEMPLATE_ACTIVATED` | Template became available for new rendering |
| `TEMPLATE_DEACTIVATED` | Template was removed from new rendering while retained historically |

### Preference Events

| Code | Description |
| --- | --- |
| `USER_PREFERENCE_CHANGED` | User or authorized actor changed a persisted notification preference |

### Delivery Events

| Code | Description |
| --- | --- |
| `DELIVERY_PERMANENTLY_FAILED` | Notification delivery reached a permanent failure where audit significance exists, such as a mandatory/security communication |

Do **not** generate an immutable Audit event for every normal delivery attempt.

For example:

```text
45,000 recipients
×
multiple channels
×
multiple devices
```

could otherwise create excessive Audit volume.

Detailed provider/device execution belongs to:

```text
notification_delivery_attempts
```

which is operational Notifications history.

### Attachment Events

| Code | Description |
| --- | --- |
| `ATTACHMENT_ASSOCIATED` | Attachment metadata/storage reference was associated with a notification |
| `ATTACHMENT_INACTIVATED` | Attachment was intentionally made unavailable for future notification processing |

Audit events should combine the shared category with the module-specific event type.

Example:

```text
AUDIT_EVENT_CATEGORY
    =
NOTIFICATION

+

NOTIFICATION_AUDIT_EVENT_TYPE
    =
TEMPLATE_UPDATED
```

produces conceptually:

In-app read, archive and dismiss are intentionally not Audit events.

* * *

## `NOTIFICATION_AUDIT_RESOURCE_TYPE`

`resourceType` values Notifications publishes to Audit.

| Code | Used for |
| --- | --- |
| `NOTIFICATION` | Lifecycle and cancellation events of one notification |
| `NOTIFICATION_DELIVERY` | Delivery-failure events |
| `NOTIFICATION_TYPE` | Notification type configuration-change events |
| `NOTIFICATION_TYPE_CHANNEL` | Type/channel configuration-change events |
| `NOTIFICATION_TEMPLATE` | Template configuration-change events |
| `USER_NOTIFICATION_PREFERENCE` | `USER_PREFERENCE_CHANGED`; `resourceId` is the affected user's id (the user's preference collection); `changes[]` identify each scope, target and channel |
| `NOTIFICATION_ATTACHMENT` | Attachment events |

```text
NOTIFICATION.TEMPLATE_UPDATED
```

* * *

# Implementation Placement

These constants should live inside the Notifications module rather than the shared/global constants layer.

Conceptually:

```text
src/
└── modules/
    └── notifications/
        └── constants/
            ├── notification-configuration-status.constants.ts
            ├── notification-category.constants.ts
            ├── notification-priority.constants.ts
            ├── notification-channel.constants.ts
            ├── notification-status.constants.ts
            ├── notification-audience-type.constants.ts
            ├── notification-recipient-status.constants.ts
            ├── notification-delivery-status.constants.ts
            ├── notification-delivery-attempt-status.constants.ts
            ├── notification-in-app-status.constants.ts
            ├── notification-content-format.constants.ts
            ├── notification-destination-type.constants.ts
            ├── notification-provider.constants.ts
            ├── notification-preference-scope.constants.ts
            ├── notification-preference-source.constants.ts
            ├── notification-attachment-status.constants.ts
            ├── notification-attachment-type.constants.ts
            ├── notification-storage-provider.constants.ts
            ├── notification-delivery-failure-reason.constants.ts
            └── notification-audit-event-type.constants.ts
```

* * *

# What Does Not Belong in Code Constants

The following Notifications values vary by environment or deployment and therefore belong in:

```text
3.3.10.2. Non-Secret Config
```

Examples:

```text
Module enabled/disabled

Default / active providers

Default fallback locale

Retry limits

Retry delays / backoff

Worker batch sizes

Audience resolution batch size

Maximum broadcast recipients

Delivery timeouts

Template cache TTL

Delivery-attempt retention days

In-app retention days

Cleanup schedules

Email sender address/name where non-secret

ACS endpoint where non-secret

FCM project ID

Attachment size limits

Allowed attachment MIME types

Scheduled-processing intervals
```

Sensitive credentials belong in:

```text
3.3.10.3. Secret Config
```

Examples:

```text
Azure ACS connection credential / access key

Firebase service-account credentials
where Managed Identity / workload identity cannot be used

Future SMS provider secret

Future WhatsApp provider secret

Credential-bearing storage connection string
where Managed Identity cannot be used
```

* * *

# Final Rule

The Notifications configuration split should remain:

```text
Global / Shared Constants
    ↓
Only genuinely cross-platform constants

Notifications Code Constants
    ↓
Stable Notifications domain/technical vocabulary

Notifications Non-Secret Config
    ↓
Environment-dependent behavior and operational settings

Notifications Secret Config
    ↓
Credentials, keys and sensitive connection material
```

## Internal command failure and retry catalogue

Notifications contract failures expose a typed internal `code`. The four internal contracts have no HTTP endpoint or response envelope. The numeric column below describes reported legacy exception compatibility, not new public HTTP allocations.

| Internal code | Class / classification | Legacy internal compatibility number | Caller action |
| --- | --- | --- | --- |
| `NOTIFICATION_TYPE_INVALID`, `_TYPE_INACTIVE`, `_AUDIENCE_INVALID`, `_TEMPLATE_VARIABLES_INVALID`, `_CHANNEL_INVALID`, `_PRIORITY_INVALID`, `_EXPIRY_INVALID`, `_REQUEST_TOO_LARGE`, `_SCHEDULE_TIME_INVALID`, `_TYPE_SCHEDULING_NOT_ALLOWED` | `NotificationRequestRejectedException` (refusal) | `6004` | Fix the request; do not retry unchanged |
| `NOTIFICATION_IDEMPOTENCY_CONFLICT` | `NotificationStateConflictException` (refusal) | `6002` | Use a new key for a different request |
| `NOTIFICATION_STATE_NOT_CANCELLABLE` | `NotificationStateConflictException` (permanent lifecycle refusal after re-read) | `6002` | Do not retry the same impossible transition |
| `NOTIFICATION_CONCURRENCY_CONFLICT` (retryable storage/claim contention) | `NotificationTransientFailureError`, not a business exception | — | Re-read and retry safely; an already-cancelled row is idempotent success, and PROCESSING is a lifecycle refusal |
| `NOTIFICATION_NOT_FOUND` | `NotificationNotFoundException` (refusal) | `6001` | None |
| `NOTIFICATION_CANCELLATION_NOT_AUTHORIZED` | `NotificationCancellationNotAuthorizedException` (refusal, audited) | `6005` (403, "This module may not cancel this notification."); allocated internal-contract code, never returned by 3.5.9.1–3.5.9.8 | None; only the owner may cancel |
| `NOTIFICATION_SCHEDULING_DISABLED`, `_CANCELLATION_DISABLED`, `_FEATURE_DISABLED` | `NotificationFeatureDisabledException` | `6003` | Hold and retry once the capability is on |
| `NOTIFICATION_DURABLE_ACCEPTANCE_FAILED`, `_SCHEDULE_PERSISTENCE_FAILED`, `_CANCELLATION_PERSISTENCE_FAILED` | `NotificationTransientFailureError` (**not** a business exception) | — | Create/schedule: retry with the same key; cancel: retry the same target command after state re-read |
| `NOTIFICATION_REQUEST_INVALID` | Refusal (extension: field lengths, attachments, source fields, key presence, `scheduledAt` on Request, unknown cancellation reason) | `6004` | Fix the request |
| `NOTIFICATION_STATE_CONFLICT` | Refusal (extension: other lifecycle conflicts, such as in-app transitions) | `6002` | Read the current state |

Identity's alert relay follows this classification:

- `NotificationFeatureDisabledException` → hold for an hour;

- any other `BusinessException` → dead-letter;

- anything else → retry with backoff.

### Public error-code reconciliation

**Supersession of the published preference codes (approved 2026-10-15).** 3.5.9.8 (§24, §44, §65–67) and 3.5.9.7 (§59) published `6003` as "preference not user-configurable" and `6004` as "preference modified by another request". Those numbers were already registered with other meanings, which are kept: `6003` (HTTP 403) and `6004` (HTTP 422, internal contracts only) as listed in the canonical table below. The preference meanings are **reallocated, not reinterpreted**: `6006` (409) and `6007` (409). No client may rely on the earlier preference meanings of `6003`/`6004`. Messages for every code: the canonical table below.

**Canonical public messages — Notifications HTTP endpoints 3.5.9.1–3.5.9.8 (approved 2026-10-15).** Every API page uses exactly these messages. Messages are fixed: ids, states, capability names and reasons are never placed in the public message; they go to logs only.

| appCode | HTTP | Public message | Returned by | Allocation |
| --- | --- | --- | --- | --- |
| `0000` | 500 | Unexpected system failure | all; unexpected, unclassified failure only | platform, registered |
| `0001` | 400 | Validation failed | all with input (malformed id, filter, date, body) | platform, registered |
| `0003` | 413 | Request payload too large | Preferences PUT (32 KiB endpoint cap; the stricter shared limit wins) | platform, registered |
| `6001` | 404 | Notification could not be found | Get, Mark Read, Archive, Dismiss: missing, not owned, wrong channel, not delivered, no in-app state, outside retention | registered |
| `6002` | 409 | Notification state does not permit this operation | Mark Read, Archive, Dismiss: prohibited transition, including any mutation of an ARCHIVED row without `read_at` | registered |
| `6003` | 403 | Notification feature is disabled in this environment | Archive or Dismiss switched off; Preferences PUT when preferences are disabled | registered (meaning kept; see the supersession paragraph above) |
| `6005` | 403 | This module may not cancel this notification. | internal contracts only; never returned by 3.5.9.1–3.5.9.8 (`NotificationCancellationNotAuthorizedException`, owner-module cancellation authority refused) | registered |
| `6006` | 409 | Notification preference is not user-configurable | Preferences PUT | approved 2026-10-15 |
| `6007` | 409 | Notification preference was modified by another request | Preferences PUT | approved 2026-10-15 |
| `6008` | 503 | Notification service temporarily unavailable | all; known temporary SQL/dependency outage, limiter store unreachable, exhausted bounded re-read. HTTP boundary only: inside the platform this stays the retryable `NotificationTransientFailureError` | approved 2026-10-15 |
| `6009` | 429 | Notification request rate limit exceeded | all; per-route budget exceeded. Always with `Retry-After` | approved 2026-10-15 |

`6004` (422, request rejected) and `6005` (403, cancellation not authorized) are internal-contract codes and are never returned by 3.5.9.1–3.5.9.8; `6005` is listed above because its message is allocated. Authentication and session failures use the shared Identity contract codes and messages.

`6010` (422, NotificationExternalRecipientNotAllowedException, allocated 2026-10-31 for the My Page release, docs/adr/0064) is a further internal-contract code, never returned by 3.5.9.1–3.5.9.8, and leaves 6001–6009 untouched. Message: "External recipient not allowed" (internal code `NOTIFICATION_EXTERNAL_RECIPIENT_NOT_ALLOWED`). It is raised for an `EXTERNAL_EMAIL` audience (a recipient who is not a platform user) on a notification type not flagged `allows_external_recipients`, on a channel other than EMAIL, or beside `explicitEmailAddress` / `audienceScope`. A malformed address is 6004 instead. Problems name fields and positions, never the address. Source: docs/blueprint/error-codes.md. Implemented on local branch feat/my-page (2026-11-01); local validation only, GitHub CI and deployment unverified.

### Internal failure JSON examples

Serialized diagnostic examples are not HTTP responses. The error class determines the retry path; a JSON number alone does not.

```json
{"code":"NOTIFICATION_IDEMPOTENCY_CONFLICT","message":"The key identifies a different notification intent"}
```

```json
{"code":"NOTIFICATION_CANCELLATION_NOT_AUTHORIZED","message":"The caller module cannot cancel this notification"}
```

```json
{"code":"NOTIFICATION_DURABLE_ACCEPTANCE_FAILED","message":"Notification acceptance is temporarily unavailable"}
```

The last example is a transient error, never a permanent BusinessException. Rejected cancellation auditing must be durably accepted before reporting the audited refusal; inability to durably record it fails safely as a dependency failure while the notification remains unchanged.

## Cancellation reason codes

`REQUEST_WITHDRAWN`, `BUSINESS_EVENT_CANCELLED`, `RESOURCE_NO_LONGER_AVAILABLE`, `SUPERSEDED`, `SECURITY_POLICY`. Optional fixed vocabulary, Audit-only storage; no free-text reason.

## Trusted source-module domain codes

The module identity is a stable uppercase domain code (for example `IDENTITY`), injected into a module-bound Notifications client by trusted composition code. It is not a command field. The binding controls ownership and idempotency scope; folder names remain lowercase. No public DTO can override actor or module context. Reconcile historical source-module values without reopening reserved keys; see the decisions page migration rules.

## Change note (2026-11-01, My Page C27)

NOTIFICATION\_TYPE\_CODE gains TARGET\_REASSIGNMENT\_APPROVED and TARGET\_REASSIGNMENT\_REJECTED (alongside TARGET\_REASSIGNMENT\_REQUESTED), making 20 type codes; their policy is in 3.7.5 and their channels and templates in 3.7.6 and 3.7.7.17/3.7.7.18. The notification\_audiences.external\_email column (My Page C26) carries the EXTERNAL\_EMAIL audience address; externalEmail is a PII field name. Implemented on local branch feat/my-page; local validation only.
