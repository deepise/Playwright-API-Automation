---
pageId: "86605837"
title: "3.3.10.2. Non-Secret Config"
spaceKey: "MIDAS"
version: 5
lastModified: "2026-10-16T02:01:29.839Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/86605837/3.3.10.2.+Non-Secret+Config"
parentId: "86900740"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.3. Configuration","3.3.10. Notifications"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.3.10.2. Non-Secret Config

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# Notifications Non-Secret Runtime Configuration

These values are configurable and may differ by environment, but disclosure does not itself compromise security.

* * *

## General / Notifications

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables the Notifications module |
| `NOTIFICATION_PROCESSING_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables asynchronous notification processing |
| `NOTIFICATION_SCHEDULING_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables scheduled notification processing |
| `NOTIFICATION_CORRELATION_ID_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables correlation-id propagation through notification processing |
| `NOTIFICATION_TIMEZONE` | `UTC` | `UTC` | `UTC` | `UTC` | `UTC` | Processing timezone; should remain aligned with platform UTC standard |

`NOTIFICATION_TIMEZONE` should remain:

```text
UTC
```

and align with the shared:

```text
DEFAULT_TIMEZONE
DATE_TIME_STORAGE_STANDARD
```

global constants.

* * *

## Channel Enablement

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_EMAIL_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables EMAIL delivery |
| `NOTIFICATION_PUSH_ENABLED` | `false` | `true` | `true` | `true` | `true` | Enables PUSH delivery |
| `NOTIFICATION_IN_APP_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables IN\_APP delivery |
| `NOTIFICATION_SMS_ENABLED` | `false` | `false` | `false` | `false` | `false` | Reserved for future SMS delivery |
| `NOTIFICATION_WHATSAPP_ENABLED` | `false` | `false` | `false` | `false` | `false` | Reserved for future WhatsApp delivery |

The distinction is:

```text
NOTIFICATION_CHANNEL
    → channels the code understands

Runtime Channel Enablement
    → channels currently enabled in this environment
```

For example:

```text
NOTIFICATION_CHANNEL.PUSH
```

may exist in code while:

```text
NOTIFICATION_PUSH_ENABLED = false
```

for Local development.

* * *

## Provider Selection

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_EMAIL_PROVIDER` | `AZURE_ACS` | `AZURE_ACS` | `AZURE_ACS` | `AZURE_ACS` | `AZURE_ACS` | Active EMAIL provider |
| `NOTIFICATION_PUSH_PROVIDER` | `FCM` | `FCM` | `FCM` | `FCM` | `FCM` | Active PUSH provider |
| `NOTIFICATION_IN_APP_PROVIDER` | `INTERNAL` | `INTERNAL` | `INTERNAL` | `INTERNAL` | `INTERNAL` | In-app notification implementation |

Provider names must correspond to:

```text
NOTIFICATION_PROVIDER
```

code constants.

Provider selection is environment configuration.

Provider capability is code.

* * *

## Email / Azure ACS

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_EMAIL_ACS_ENDPOINT` | Local/test endpoint | DEV ACS endpoint | QA ACS endpoint | UAT ACS endpoint | PROD ACS endpoint | Azure Communication Services endpoint |
| `NOTIFICATION_EMAIL_SENDER_ADDRESS` | Local/test sender | DEV sender | QA sender | UAT sender | PROD sender | Verified sender email address used by Notifications |
| `NOTIFICATION_EMAIL_SENDER_NAME` | `InsightBox` | `InsightBox DEV` | `InsightBox QA` | `InsightBox UAT` | `InsightBox` | Display name used for outgoing email |
| `NOTIFICATION_EMAIL_REPLY_TO_ENABLED` | `false` | `false` | `false` | `false` | `false` | Enables reply-to handling if introduced |
| `NOTIFICATION_EMAIL_REPLY_TO_ADDRESS` | `NULL` | `NULL` | `NULL` | `NULL` | `NULL` | Optional reply-to email address |
| `NOTIFICATION_EMAIL_DELIVERY_TIMEOUT_SECONDS` | `30` | `30` | `30` | `30` | `30` | Maximum provider-call timeout for EMAIL delivery |

The endpoint and sender information are non-secret.

ACS credentials belong in:

```text
3.3.10.3. Secret Config
```

* * *

## Branding / Template Rendering

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_BRAND_LOGO_URL` | `<https://insightbox-mvp.web.app/ib-logo.png`\> | `<https://insightbox-mvp.web.app/ib-logo.png`\> | `<https://insightbox-mvp.web.app/ib-logo.png`\> | `<https://insightbox-mvp.web.app/ib-logo.png`\> | Production asset URL | Public logo URL used by notification templates |
| `NOTIFICATION_SUPPORT_EMAIL` | `support@insightbox.tech` | `support@insightbox.tech` | `support@insightbox.tech` | `support@insightbox.tech` | Production support email | Support contact rendered in notification templates |
| `NOTIFICATION_HELP_URL` | Local help URL | DEV help URL | QA help URL | UAT help URL | Production help URL | Help-center URL rendered in templates |
| `NOTIFICATION_COMPANY_ADDRESS` | `Nyati Emporius, Baner, Pune, Maharashtra` | `Nyati Emporius, Baner, Pune, Maharashtra` | `Nyati Emporius, Baner, Pune, Maharashtra` | `Nyati Emporius, Baner, Pune, Maharashtra` | `Nyati Emporius, Baner, Pune, Maharashtra` | Company/footer address rendered in email templates |

* * *

## Push / Firebase

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_FCM_PROJECT_ID` | `local-test` | DEV project | QA project | UAT project | PROD project | Firebase project used for PUSH delivery |
| `NOTIFICATION_PUSH_DELIVERY_TIMEOUT_SECONDS` | `30` | `30` | `30` | `30` | `30` | Maximum provider-call timeout for PUSH delivery |
| `NOTIFICATION_PUSH_SEND_TO_ALL_ACTIVE_DEVICES` | `true` | `true` | `true` | `true` | `true` | Sends a PUSH notification to all active push registrations for the recipient |
| `NOTIFICATION_PUSH_INVALID_TOKEN_REPORT_TO_IDENTITY` | `true` | `true` | `true` | `true` | `true` | Reports invalid/unregistered PUSH tokens back to Identity |
| `NOTIFICATION_PUSH_NO_ACTIVE_DEVICE_BEHAVIOR` | `SUPPRESS` | `SUPPRESS` | `SUPPRESS` | `SUPPRESS` | `SUPPRESS` | Approved optional PUSH baseline is SUPPRESS. Mandatory PUSH remains FAILED; authoritative lookup outages remain transient. A policy amendment is required to change optional classification. |

For:

```text
NOTIFICATION_PUSH_SEND_TO_ALL_ACTIVE_DEVICES = true
```

the processing model remains:

```text
1 Recipient
    ↓
1 PUSH Delivery
    ↓
0..N Identity Push Tokens
    ↓
0..N Delivery Attempts
```

Notifications does not own push-token lifecycle.

* * *

## In-App Notifications

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_IN_APP_ARCHIVE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Allows users to archive in-app notifications; when `false`, Archive returns `403 / 6003`. Reads are unaffected. |
| `NOTIFICATION_IN_APP_DISMISS_ENABLED` | `true` | `true` | `true` | `true` | `true` | Allows users to dismiss in-app notifications; when `false`, Dismiss returns `403 / 6003`. Reads are unaffected. |
| `NOTIFICATION_IN_APP_HARD_DELETE_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents user-driven hard deletion of in-app notification history |

The lifecycle remains:

```text
UNREAD

READ

ARCHIVED

DISMISSED
```

and is backend-owned.

**Retired keys (2026-10-15).** These keys are no longer configuration:

- `NOTIFICATION_IN_APP_MARK_READ_EXPLICIT_ONLY`: explicit Mark Read is a fixed rule, and no GET marks read.

- `NOTIFICATION_IN_APP_UNREAD_COUNT_ENABLED`: the unread count has no switch.

- `NOTIFICATION_PREFERENCE_TYPE_OVERRIDE_CATEGORY`: TYPE always precedes CATEGORY in the fixed resolution order.

- `NOTIFICATION_MANDATORY_CHANNEL_OVERRIDE_PREFERENCE`: mandatory channels are never suppressible by user preference.

- `NOTIFICATION_MARKETING_PREFERENCE_ENFORCEMENT_ENABLED`: MARKETING notifications always honour user overrides.

- `NOTIFICATION_BROADCAST_PREFERENCE_ENFORCEMENT_ENABLED`: BROADCAST notifications always honour user overrides.

- `NOTIFICATION_AUDIT_PREFERENCE_CHANGE_ENABLED`: every preference change is audited transactionally; neither `NOTIFICATION_AUDIT_ENABLED` nor `AUDIT_MODULE_ENABLED = false` can permit an unaudited change (the change is refused with `503 / 6008`).

Retired 2026-10-15. The key is no longer read and is absent from validation and `.env.example`. A value left in an environment is ignored and produces one startup warning that names the key, never its value. It never fails startup and never changes behaviour.

`NOTIFICATION_ENABLED`, `NOTIFICATION_PROCESSING_ENABLED` and `NOTIFICATION_IN_APP_ENABLED` stop production and dispatch only. Inbox reads, the unread count and Mark Read stay available.

* * *

## Public API budgets (Notifications)

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_API_READ_RATE_IP_PER_MINUTE` | `120` | `120` | `120` | `120` | `120` | Per-route read budget per client IP: List, Get, Unread Count, Preferences GET (each route has its own counter key) |
| `NOTIFICATION_API_READ_RATE_USER_PER_MINUTE` | `60` | `60` | `60` | `60` | `60` | Per-route read budget per user: List, Get, Unread Count, Preferences GET |
| `NOTIFICATION_API_WRITE_RATE_IP_PER_MINUTE` | `60` | `60` | `60` | `60` | `60` | Per-route mutation budget per client IP: Mark Read, Archive, Dismiss, Preferences PUT (each route has its own counter key) |
| `NOTIFICATION_API_WRITE_RATE_USER_PER_MINUTE` | `20` | `20` | `20` | `20` | `20` | Per-route mutation budget per user: Mark Read, Archive, Dismiss, Preferences PUT |

Each route has its own counter key in the shared distributed SQL limiter. Exceeding a budget returns `429 / 6009` (Notification request rate limit exceeded) with `Retry-After` in whole seconds. If the limiter store is unreachable the request returns `503 / 6008` (Notification service temporarily unavailable); it never passes unchecked.

* * *

## Notification Processing

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_PROCESSING_BATCH_SIZE` | `100` | `500` | `500` | `1000` | `1000` | Number of notifications processed in one worker batch |
| `NOTIFICATION_RECIPIENT_BATCH_SIZE` | `100` | `500` | `500` | `1000` | `1000` | Number of recipients materialized/processed per batch |
| `NOTIFICATION_DELIVERY_BATCH_SIZE` | `100` | `500` | `500` | `1000` | `1000` | Number of channel deliveries processed per batch |
| `NOTIFICATION_ATTEMPT_BATCH_SIZE` | `100` | `500` | `500` | `1000` | `1000` | Number of provider/device attempts processed per batch |
| `NOTIFICATION_WORKER_CONCURRENCY` | `2` | `5` | `5` | `10` | `10` | Maximum concurrent notification worker operations per instance |
| `NOTIFICATION_PROVIDER_CONCURRENCY` | `2` | `5` | `5` | `10` | `10` | Maximum concurrent external provider operations per worker instance |

These values are deployment tuning parameters.

They should not be embedded in code constants.

* * *

## Audience Resolution / Broadcast

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_AUDIENCE_RESOLUTION_BATCH_SIZE` | `100` | `500` | `500` | `1000` | `1000` | Batch size used while resolving dynamic audiences |
| `NOTIFICATION_RECIPIENT_DEDUPLICATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Ensures one recipient per user per notification |
| `NOTIFICATION_AUDIENCE_RESOLVE_AT_SEND_TIME` | `true` | `true` | `true` | `true` | `true` | Resolves dynamic audience membership at actual send time |
| `NOTIFICATION_MAX_RECIPIENTS_PER_NOTIFICATION` | `45000` | `45000` | `45000` | `45000` | `45000` | Maximum recipients permitted for one logical notification |
| `NOTIFICATION_ALL_USERS_ENABLED` | `true` | `true` | `true` | `true` | `true` | Allows platform-wide `ALL_USERS` audience where permitted by notification type policy |

The maximum reflects the currently anticipated platform scale:

```text
~45,000 users
```

If this number changes materially, this configuration can be increased without changing the data model.

* * *

## Scheduling

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_SCHEDULER_POLL_INTERVAL_SECONDS` | `60` | `60` | `60` | `60` | `60` | Frequency for discovering scheduled notifications that are due |
| `NOTIFICATION_SCHEDULER_BATCH_SIZE` | `100` | `500` | `500` | `1000` | `1000` | Number of due scheduled notifications claimed per scheduler cycle |
| `NOTIFICATION_SCHEDULE_MIN_LEAD_SECONDS` | `0` | `0` | `0` | `0` | `0` | Minimum allowed lead time for a scheduled notification |
| `NOTIFICATION_CANCEL_SCHEDULED_ENABLED` | `true` | `true` | `true` | `true` | `true` | Feature gate for owner cancellation of SCHEDULED/PENDING before the successful PROCESSING claim; never grants another module authority. |
| `NOTIFICATION_EXPIRY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables only expiry cleanup/normalization; delivery-time expiry enforcement is always active |

Scheduling behavior must still respect:

```text
notification_types.allow_scheduling
```

The runtime flag enables the platform capability.

The data-model policy determines whether an individual notification type may use it.

* * *

## Retry Policy

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_RETRY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables retry of retryable delivery failures |
| `NOTIFICATION_RETRY_MAX_ATTEMPTS` | `3` | `3` | `3` | `3` | `3` | Default maximum provider/device attempts per eligible delivery endpoint |
| `NOTIFICATION_RETRY_INITIAL_DELAY_SECONDS` | `30` | `30` | `30` | `30` | `30` | Delay before first retry |
| `NOTIFICATION_RETRY_BACKOFF_MULTIPLIER` | `2` | `2` | `2` | `2` | `2` | Retry backoff multiplier |
| `NOTIFICATION_RETRY_MAX_DELAY_SECONDS` | `900` | `900` | `900` | `900` | `900` | Maximum delay between retries |
| `NOTIFICATION_RETRY_JITTER_ENABLED` | `true` | `true` | `true` | `true` | `true` | Adds jitter to retry timing to avoid synchronized retries |
| `NOTIFICATION_RETRY_CHECK_EXPIRY` | `true` | `true` | `true` | `true` | `true` | Prevents retries after parent notification expiry |
| `NOTIFICATION_RETRY_CHECK_CANCELLATION` | `true` | `true` | `true` | `true` | `true` | Prevents retries after parent notification cancellation |

Example with:

```text
Initial Delay = 30 seconds
Multiplier = 2
```

conceptually gives:

```text
Retry 1
    → 30 seconds

Retry 2
    → ~60 seconds

Retry 3
    → ~120 seconds
```

subject to:

```text
Maximum Delay
+
Jitter
```

* * *

## Background Job Recovery / Reconciliation

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables the safety-net job that detects Notification records stuck in `PROCESSING` because normal asynchronous processing was interrupted |
| `NOTIFICATION_PROCESSING_STALE_AFTER_MINUTES` | `15` | `15` | `15` | `15` | `15` | Minimum duration a Notification, recipient, or delivery may remain in `PROCESSING` before it becomes eligible for stale-processing recovery evaluation |
| `NOTIFICATION_STATE_RECONCILIATION_JOB_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables periodic reconciliation that detects inconsistent or impossible Notifications lifecycle states |

The stale-processing threshold is intentionally:

```text
15 minutes
```

as an initial operational default.

It should be comfortably longer than normal Notification processing so that healthy:

```
Audience Resolution

Recipient Materialization

Template Rendering

Provider Delivery
```

is not incorrectly treated as abandoned work.

The recovery job should use the threshold conceptually as:

```
status = PROCESSING
+
processing_started_at / updated_at
<
current UTC - NOTIFICATION_PROCESSING_STALE_AFTER_MINUTES
```

before further investigation or recovery is attempted.

`NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB_ENABLED`

controls:

```
NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB
```

while:

`NOTIFICATION_STATE_RECONCILIATION_JOB_ENABLED`

controls:

```
NOTIFICATION_STATE_RECONCILIATION_JOB
```

These are safety-net jobs.

Normal Notification processing must still remain:

```
Queue / Worker Driven
```

rather than depending on these jobs.

* * *

## Provider Failure Handling

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_PROVIDER_ERROR_SANITIZATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Sanitizes provider responses before persistence/logging |
| `NOTIFICATION_PROVIDER_RAW_RESPONSE_PERSIST_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents uncontrolled persistence of raw provider responses |
| `NOTIFICATION_PROVIDER_MESSAGE_ID_CAPTURE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Stores provider message identifiers where supplied |

Provider-specific error codes may be stored operationally.

Business processing must use:

```text
NOTIFICATION_DELIVERY_FAILURE_REASON
```

normalized reason codes.

* * *

## Templates / Rendering

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_TEMPLATE_DATABASE_DRIVEN` | `true` | `true` | `true` | `true` | `true` | Requires templates to be resolved from persisted Notification configuration |
| `NOTIFICATION_TEMPLATE_ENGLISH_FALLBACK_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables fallback to the platform default English locale |
| `NOTIFICATION_TEMPLATE_PLACEHOLDER_VALIDATION_ENABLED` | `true` | `true` | `true` | `true` | `true` | Validates required placeholders before processing |
| `NOTIFICATION_TEMPLATE_STRICT_PLACEHOLDER_VALIDATION` | `true` | `true` | `true` | `true` | `true` | Rejects notification/template processing when required variables are missing |
| `NOTIFICATION_TEMPLATE_HTML_ESCAPE_DYNAMIC_VALUES` | `true` | `true` | `true` | `true` | `true` | HTML-escapes dynamic values during HTML template rendering |
| `NOTIFICATION_TEMPLATE_CACHE_ENABLED` | `false` | `true` | `true` | `true` | `true` | Enables template caching |
| `NOTIFICATION_TEMPLATE_CACHE_TTL_SECONDS` | `60` | `300` | `300` | `300` | `300` | Template cache lifetime |

Fallback locale should use the shared:

```text
DEFAULT_LOCALE = en-IN
```

rather than introducing another duplicated Notifications locale value.

* * *

## Placeholder Rendering

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_PLACEHOLDER_OPEN_TOKEN` | `{{` | `{{` | `{{` | `{{` | `{{` | Placeholder opening syntax |
| `NOTIFICATION_PLACEHOLDER_CLOSE_TOKEN` | `}}` | `}}` | `}}` | `}}` | `}}` | Placeholder closing syntax |
| `NOTIFICATION_RENDER_UNRESOLVED_PLACEHOLDER_ALLOWED` | `false` | `false` | `false` | `false` | `false` | Prevents delivery of unresolved template placeholders |

Example:

```text
{{recipientName}}

{{bankName}}

{{reportName}}
```

If required placeholder resolution fails:

```text
Reject / fail rendering
```

rather than delivering:

```text
Hello {{recipientName}}
```

to an end user.

* * *

## User Preferences

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_PREFERENCES_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables user notification preferences. `false` makes PUT return `403 / 6003` and makes delivery ignore saved overrides (mandatory channels, the marketing consent default and channel defaults still apply); GET stays available. |
| `NOTIFICATION_PREFERENCE_RESOLVE_AT_SEND_TIME` | `true` | `true` | `true` | `true` | `true` | Evaluates current user preferences at actual send time |
| `NOTIFICATION_RECORD_SUPPRESSED_DELIVERY` | `true` | `true` | `true` | `true` | `true` | Creates operational `SUPPRESSED` delivery records for otherwise applicable channels that were suppressed |

`NOTIFICATION_PREFERENCE_TYPE_OVERRIDE_CATEGORY` and `NOTIFICATION_MANDATORY_CHANNEL_OVERRIDE_PREFERENCE` are retired: see "Retired keys (2026-10-15)" under In-App Notifications.

Preference resolution order is fixed:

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

## Marketing / Consent

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_MARKETING_DEFAULT_ENABLED` | `false` | `false` | `false` | `false` | `false` | Default behavior when no explicit marketing preference/consent exists. With no explicit override, MARKETING uses this value (`false` = not delivered), never the channel default. |

`NOTIFICATION_MARKETING_PREFERENCE_ENFORCEMENT_ENABLED` and `NOTIFICATION_BROADCAST_PREFERENCE_ENFORCEMENT_ENABLED` are retired: see "Retired keys (2026-10-15)" under In-App Notifications.

This means:

```text
ALL_USERS
```

does not imply:

```text
Bypass User Preference
```

Audience and preference are independent concerns.

* * *

## Idempotency

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_IDEMPOTENCY_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables duplicate notification-request protection |
| `NOTIFICATION_IDEMPOTENCY_SCOPE` | `SOURCE_MODULE` | `SOURCE_MODULE` | `SOURCE_MODULE` | `SOURCE_MODULE` | `SOURCE_MODULE` | Scopes idempotency keys by originating module |
| `NOTIFICATION_IDEMPOTENCY_RETURN_EXISTING` | `true` | `true` | `true` | `true` | `true` | Returns/reuses the existing notification when an equivalent idempotent request is replayed |

Conceptually:

```text
source_module
+
idempotency_key
```

provides uniqueness.

* * *

## Delivery Attempt Retention

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_DAYS` | `30` | `30` | `30` | `30` | `30` | Detailed provider/device attempt retention |
| `NOTIFICATION_DELIVERY_ATTEMPT_CLEANUP_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables cleanup of expired attempt history |
| `NOTIFICATION_DELIVERY_ATTEMPT_CLEANUP_BATCH_SIZE` | `1000` | `1000` | `1000` | `1000` | `5000` | Attempt records removed per cleanup batch |

This applies to:

```text
notification_delivery_attempts
```

not to:

```text
notification_deliveries

notification_recipients

notifications
```

* * *

## In-App Retention

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_IN_APP_RETENTION_DAYS` | `90` | `90` | `90` | `90` | `90` | Read-time visibility window and cleanup age for in-app notifications. A delivery is visible only while `notification_deliveries.created_at >= now − N × 24 h`, where `now` is the server UTC clock read once per request and the boundary is inclusive. This holds in every in-app state, for List, Get, Unread Count, Mark Read, Archive and Dismiss. Cleanup deletes rows with `created_at < cutoff`. A positive integer no greater than 3650. |
| `NOTIFICATION_IN_APP_CLEANUP_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables the cleanup job only. Disabling it never extends visibility. |
| `NOTIFICATION_IN_APP_CLEANUP_BATCH_SIZE` | `1000` | `1000` | `1000` | `1000` | `5000` | In-app delivery records processed per cleanup batch |

This retention is intentionally different from:

```text
NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_DAYS = 30
```

because users may need notification-center history longer than low-level provider diagnostics.

* * *

## General Notification Retention

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_HISTORY_RETENTION_DAYS` | `90` | `90` | `180` | `180` | `365` | Retention for completed non-in-app notification orchestration/summary history |
| `NOTIFICATION_HISTORY_CLEANUP_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables notification-history retention cleanup |
| `NOTIFICATION_HISTORY_CLEANUP_BATCH_SIZE` | `1000` | `1000` | `1000` | `1000` | `5000` | Notification records considered per cleanup batch |

`PROD = 365` is a proposed operational default.

Final production retention should be confirmed with:

```text
Security

Compliance

Business / Operations
```

before implementation is locked.

* * *

## Attachments

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_ATTACHMENTS_ENABLED` | `false` | `false` | `false` | `false` | `false` | Phase 2 feature flag for attachment delivery |
| `NOTIFICATION_ATTACHMENT_STORAGE_PROVIDER` | `AZURE_BLOB` | `AZURE_BLOB` | `AZURE_BLOB` | `AZURE_BLOB` | `AZURE_BLOB` | Attachment binary-storage provider |
| `NOTIFICATION_ATTACHMENT_CONTAINER_NAME` | `notification-attachments-local` | DEV container | QA container | UAT container | PROD container | Blob container used for notification-owned attachment objects |
| `NOTIFICATION_ATTACHMENT_MAX_FILE_SIZE_MB` | `10` | `10` | `10` | `10` | `10` | Default maximum attachment size |
| `NOTIFICATION_ATTACHMENT_MAX_COUNT` | `5` | `5` | `5` | `5` | `5` | Maximum attachments associated with one notification |
| `NOTIFICATION_ATTACHMENT_CHECKSUM_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables attachment integrity validation |
| `NOTIFICATION_ATTACHMENT_CHECKSUM_ALGORITHM` | `SHA256` | `SHA256` | `SHA256` | `SHA256` | `SHA256` | Checksum algorithm |
| `NOTIFICATION_ATTACHMENT_INLINE_ENABLED` | `false` | `false` | `false` | `false` | `false` | Phase 2 inline-email asset capability |
| `NOTIFICATION_ATTACHMENT_PUBLIC_ACCESS_ENABLED` | `false` | `false` | `false` | `false` | `false` | Prevents public attachment-container access |
| `NOTIFICATION_ATTACHMENT_VALIDATE_BEFORE_SEND` | `true` | `true` | `true` | `true` | `true` | Revalidates attachment before delayed/scheduled delivery |

Actual binary support remains Phase 2.

The current data model only provides the storage-reference/metadata provision.

* * *

## Attachment Content Types

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_ATTACHMENT_ALLOWED_CONTENT_TYPES` | `application/pdf,text/csv,image/png,image/jpeg` | Same | Same | Same | Same | Initial attachment MIME allowlist |

This should be runtime configurable because:

```text
Provider Limits

Security Policy

Business Requirements
```

may evolve independently.

File extension alone must not determine attachment acceptance.

* * *

## Audit Integration

| Variable | Local | DEV | QA | UAT | PROD | Description |
| --- | --- | --- | --- | --- | --- | --- |
| `NOTIFICATION_AUDIT_ENABLED` | `true` | `true` | `true` | `true` | `true` | Enables Notifications integration with platform Audit capability |
| `NOTIFICATION_AUDIT_DELIVERY_FAILURE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Allows audit publication for significant/permanent delivery failures |
| `NOTIFICATION_AUDIT_EVERY_DELIVERY_ATTEMPT` | `false` | `false` | `false` | `false` | `false` | Prevents high-volume immutable audit events for ordinary provider attempts |
| `NOTIFICATION_AUDIT_CONFIGURATION_CHANGE_ENABLED` | `true` | `true` | `true` | `true` | `true` | Audits type/channel/template configuration changes |

`NOTIFICATION_AUDIT_PREFERENCE_CHANGE_ENABLED` is retired: see "Retired keys (2026-10-15)" under In-App Notifications. Preference changes are always audited, whatever these switches say.

Operational delivery history remains in Notifications.

Immutable security/compliance history remains in Audit.

* * *

# Values Intentionally Not Included Here

The following belong to:

```text
3.3.10.1. Code Constants
```

because they are stable Notifications vocabulary:

```text
NOTIFICATION_CHANNEL

NOTIFICATION_CATEGORY

NOTIFICATION_PRIORITY

NOTIFICATION_STATUS

NOTIFICATION_AUDIENCE_TYPE

NOTIFICATION_RECIPIENT_STATUS

NOTIFICATION_DELIVERY_STATUS

NOTIFICATION_DELIVERY_ATTEMPT_STATUS

NOTIFICATION_IN_APP_STATUS

NOTIFICATION_CONTENT_FORMAT

NOTIFICATION_DESTINATION_TYPE

NOTIFICATION_PROVIDER

NOTIFICATION_PREFERENCE_SCOPE

NOTIFICATION_PREFERENCE_SOURCE

NOTIFICATION_ATTACHMENT_STATUS

NOTIFICATION_ATTACHMENT_TYPE

NOTIFICATION_DELIVERY_FAILURE_REASON

NOTIFICATION_AUDIT_EVENT_TYPE
```

* * *

# Values Intentionally Not Included Here Because They Are Global

Reuse existing Global constants for:

```text
DEFAULT_TIMEZONE

DEFAULT_LOCALE

DATE_TIME_STORAGE_STANDARD

HTTP_HEADER_CORRELATION_ID

HTTP_HEADER_REQUEST_ID

SYSTEM_ACTOR

DEFAULT_PAGE_SIZE

MAX_PAGE_SIZE

DEFAULT_SORT_DIRECTION

AUDIT_EVENT_CATEGORY

AUDIT_EVENT_RESULT

AUDIT_ACTOR_TYPE
```

Do not create duplicate Notifications configuration unless Notifications genuinely requires behavior different from the platform default.

* * *

# Values Intentionally Not Included Here Because They Are Secrets

The following belong to:

```text
3.3.10.3. Secret Config
```

Examples:

```text
Azure ACS access credential / connection credential

Firebase service-account credential

Credential-bearing Blob Storage connection string

Future SMS provider credentials

Future WhatsApp provider credentials
```

The preferred cloud design should use:

```text
Managed Identity

Workload Identity

Azure Key Vault
```

where supported, rather than long-lived credentials in application configuration.

## Internal contract request limits

| Setting | Default | Meaning |
| --- | --- | --- |
| `NOTIFICATION_REQUEST_MAX_AUDIENCES` | 500 | Audience selectors per command, before recipient expansion. The resolved-recipient cap (`NOTIFICATION_MAX_RECIPIENTS_PER_NOTIFICATION`, 45,000) is separate and unchanged |
| `NOTIFICATION_REQUEST_MAX_TEMPLATE_VARIABLES_BYTES` | 16384 | Global template variables, recipient-specific non-secret variables and secret variables together, UTF-8 JSON |
| `NOTIFICATION_REQUEST_MAX_NAVIGATION_BYTES` | 2048 | The navigation target, UTF-8 JSON |
| `NOTIFICATION_REQUEST_MAX_REQUESTED_CHANNELS` | 5 | Distinct requested channels; each still subject to channel policy |
| `NOTIFICATION_REQUEST_MAX_TOTAL_BYTES` | 65536 | The whole command, including attachment references and secrets; attachment binaries follow their own limits |

Exceeding any limit returns `NOTIFICATION_REQUEST_TOO_LARGE`, checked before anything else.

These defaults apply consistently in Local, DEV, QA, UAT and PROD unless an approved deployment override is recorded. Validation occurs before persistence. Attachments retain separate binary/storage limits.

## Scheduling, expiry and PUSH policy clarification

Default scheduler poll remains 60 seconds; 30 seconds is a supported explicit override. `NOTIFICATION_EXPIRY_ENABLED` controls only cleanup/normalization and cannot disable delivery-time expiry checks. Optional PUSH with a successful empty device lookup is suppressed; mandatory PUSH fails and lookup outages retry. `NOTIFICATION_PUSH_NO_ACTIVE_DEVICE_BEHAVIOR=SUPPRESS` is the approved baseline, not permission to override mandatory policy.
