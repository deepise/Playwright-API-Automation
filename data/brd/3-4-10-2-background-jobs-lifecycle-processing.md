---
pageId: "88211457"
title: "3.4.10.2. Background Jobs & Lifecycle Processing"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-16T02:02:50.412Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/88211457/3.4.10.2.+Background+Jobs+Lifecycle+Processing"
parentId: "7110657"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.10. Notification / Alert Service"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.10.2. Background Jobs & Lifecycle Processing

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# 1\. Purpose

This document defines the background jobs required by the Notifications module to manage:

```text
Scheduled notification dispatch

Notification expiry

Retry recovery

Stale processing recovery

Delivery-attempt retention

In-app notification retention

Notification-history retention

Attachment expiry

Operational reconciliation

Lifecycle normalization
```

Notifications is inherently asynchronous.

However, the platform must distinguish between:

```text
Normal Asynchronous Processing
        vs
Scheduled Background Maintenance
```

Normal notification processing such as:

```text
Audience resolution

Recipient materialization

Channel resolution

Preference evaluation

Template rendering

EMAIL delivery

PUSH delivery

IN_APP creation

Provider delivery attempts
```

should be performed through:

```text
Azure Service Bus
+
BullMQ / Worker Infrastructure
```

and should not depend on cron polling for every notification.

Scheduled/background jobs are used where time-based discovery, lifecycle normalization, retention, or recovery is required.

* * *

# 2\. Core Principle

Notifications should distinguish between:

```text
Runtime / Worker Enforcement
        vs
Background State Maintenance
```

## Runtime / Worker Enforcement

Before dispatching or retrying any notification delivery, the worker must synchronously evaluate current state.

Examples:

```text
Notification
    → check status

Scheduled Notification
    → check scheduled_at

Expiring Notification
    → check expires_at

Delivery
    → check status

Retry
    → check next_retry_at
    → check attempt_count
    → check max_attempts

User Preference
    → resolve at send time

Notification Channel
    → ensure currently ACTIVE

Template
    → resolve current ACTIVE template
```

Example:

```text
Notification:

status = SCHEDULED
scheduled_at = 10:00 UTC

Current time = 10:03 UTC
```

Even if the scheduling job has not yet changed persisted state:

```text
SCHEDULED
```

the scheduler/worker may recognize that:

```text
scheduled_at <= current UTC
```

and treat it as due for dispatch.

Similarly:

```text
expires_at = 10:00 UTC
Current time = 10:05 UTC
```

must prevent:

```text
New Delivery

Provider Attempt

Retry Attempt
```

even if the database row has not yet been normalized to:

```text
EXPIRED
```

Therefore:

> A delayed or failed Notifications background job must not cause an expired, cancelled, completed, suppressed, or otherwise ineligible notification to be delivered.

* * *

# 3\. Why Notifications Background Jobs Are Needed

Background jobs remain important for:

```text
Discovering scheduled notifications that are now due

Normalizing expired notification state

Recovering retryable deliveries whose retry time has arrived

Recovering records stuck because a worker terminated unexpectedly

Cleaning high-volume delivery-attempt history

Applying retention policies

Expiring attachment metadata

Detecting inconsistent processing state

Operational monitoring and reconciliation
```

Notifications background processing therefore primarily provides:

```text
Scheduling
+
State Normalization
+
Recovery
+
Retention
+
Reconciliation
```

* * *

# 4\. Recommended Job Infrastructure

Notifications should use the same shared background-processing infrastructure as other platform modules:

```text
Azure Service Bus
+
BullMQ / Worker Infrastructure
```

Jobs must be:

```text
Idempotent

Retryable

Observable

Batch-oriented where appropriate

Safe under concurrent execution

Tenant-aware where applicable

Correlation-aware

Audited where business/security significance requires it
```

The shared platform owns:

```text
Scheduling Infrastructure

Worker Execution

Queue Infrastructure

Retries

Dead-Letter Handling

Distributed Locking

Metrics

Tracing

Operational Alerts
```

Notifications owns:

```text
Which Notification records transition

Eligibility queries

Notification lifecycle rules

Retry eligibility

Retention rules

Notification-specific reconciliation

Notification-specific audit events
```

* * *

# 5\. Notifications Background Job Catalogue

Recommended jobs:

| Job Name | Purpose | Recommended Frequency |
| --- | --- | --- |
| `NOTIFICATION_DISPATCH_SCHEDULED_NOTIFICATIONS_JOB` | Finds due `SCHEDULED` notifications and queues them for processing | Every 1 minute |
| `NOTIFICATION_EXPIRE_NOTIFICATIONS_JOB` | Normalizes eligible expired notifications to `EXPIRED` | Every 5 minutes |
| `NOTIFICATION_RETRY_RECOVERY_JOB` | Recovers `RETRY_PENDING` deliveries whose `next_retry_at` has elapsed and no active retry is queued | Every 1–5 minutes |
| `NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB` | Detects notifications/deliveries stuck in `PROCESSING` because processing was interrupted | Every 5–15 minutes |
| `NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_JOB` | Cleans detailed provider/device attempts outside the 30-day retention period | Daily |
| `NOTIFICATION_IN_APP_RETENTION_JOB` | Cleans eligible in-app notification history outside configured retention | Daily |
| `NOTIFICATION_HISTORY_RETENTION_JOB` | Cleans terminal Notification operational history according to configured policy | Daily |
| `NOTIFICATION_ATTACHMENT_EXPIRY_JOB` | Marks elapsed active attachments as `EXPIRED` where expiry is configured | Hourly / Optional until Phase 2 |
| `NOTIFICATION_STATE_RECONCILIATION_JOB` | Detects impossible or inconsistent Notification state | Hourly |

For the initial implementation I recommend:

```text
Must Implement:

1. NOTIFICATION_DISPATCH_SCHEDULED_NOTIFICATIONS_JOB

2. NOTIFICATION_EXPIRE_NOTIFICATIONS_JOB

3. NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_JOB

4. NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB
```

Strongly Recommended:

```text
5. NOTIFICATION_RETRY_RECOVERY_JOB

6. NOTIFICATION_STATE_RECONCILIATION_JOB
```

Retention-related:

```text
7. NOTIFICATION_IN_APP_RETENTION_JOB

8. NOTIFICATION_HISTORY_RETENTION_JOB
```

Phase 2:

```text
9. NOTIFICATION_ATTACHMENT_EXPIRY_JOB
```

* * *

# 6\. Entity-by-Entity Background Processing

The following sections cover all ten Notifications SQL entities:

```text
notification_types

notification_type_channels

notification_templates

notifications

notification_audiences

notification_recipients

notification_deliveries

notification_delivery_attempts

user_notification_preferences

notification_attachments
```

* * *

# 7\. `notification_types`

Relevant fields:

```text
status

updated_at
```

Possible statuses:

```text
ACTIVE

INACTIVE
```

## Background Processing Requirement

No recurring lifecycle job is required.

Notification type activation/deactivation is a controlled configuration operation and should occur synchronously.

Example:

```text
ACTIVE
    ↓
INACTIVE
```

must take effect immediately for new notification processing.

## Recommendation

```text
No recurring lifecycle job required.
```

Consistency may still be inspected by:

```text
NOTIFICATION_STATE_RECONCILIATION_JOB
```

* * *

# 8\. `notification_type_channels`

Relevant fields:

```text
status

is_mandatory

is_default

updated_at
```

No normal time-based lifecycle exists.

Configuration changes should occur synchronously.

Example:

```text
EMAIL mapping

ACTIVE → INACTIVE
```

must affect new channel resolution immediately.

## Recommendation

```text
No recurring lifecycle job required.
```

Do not implement:

```text
NOTIFICATION_REFRESH_CHANNEL_CONFIGURATION_JOB
```

as normal configuration propagation.

Current configuration should be read or cache-invalidated through normal application/event-driven mechanisms.

* * *

# 9\. `notification_templates`

Relevant fields:

```text
locale

status

updated_at
```

No recurring expiry job is required.

Template activation/deactivation/update is a controlled configuration operation.

Example:

```text
Template V1 ACTIVE

        ↓ configuration change

Template content updated / replacement activated
```

Future notification rendering should use current active configuration.

Historical rendered content remains preserved in:

```text
notification_deliveries
```

## Recommendation

```text
No recurring lifecycle job required.
```

Template-cache invalidation should be event/request-driven rather than cron-based.

* * *

# 10\. `notifications`

This is one of the primary entities requiring background lifecycle processing.

Relevant fields:

```text
status

scheduled_at

expires_at

processing_started_at

completed_at

cancelled_at

created_at

updated_at
```

Statuses:

```text
PENDING

SCHEDULED

PROCESSING

COMPLETED

PARTIALLY_FAILED

FAILED

CANCELLED

EXPIRED
```

Primary jobs:

```text
NOTIFICATION_DISPATCH_SCHEDULED_NOTIFICATIONS_JOB

NOTIFICATION_EXPIRE_NOTIFICATIONS_JOB

NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB

NOTIFICATION_STATE_RECONCILIATION_JOB

NOTIFICATION_HISTORY_RETENTION_JOB
```

* * *

# 11\. Scheduled Notification Dispatch

A scheduled dispatch job discovers due unexpired `SCHEDULED` rows and conditionally claims them directly as `PROCESSING`. The winning claim dispatches processing; there is no intermediate `PENDING` window. Crash recovery retains duplicate-delivery protection.

* * *

# 12\. Scheduled Dispatch Frequency

Use `NOTIFICATION_SCHEDULER_POLL_INTERVAL_SECONDS`, default 60 seconds. An explicit 30-second override is permitted. Monitor discovery lag; this cadence does not delay immediate Create handoff.

* * *

# 13\. Scheduled Notifications Must Remain Cancellable

Scheduled rows remain owner-cancellable only until the atomic `PROCESSING` claim succeeds. Cancel and scheduler use conditional state mutations. After the claim, cancellation returns the actual non-cancellable outcome; already-cancelled owner retries return original details.

* * *

# 14\. Notification Expiry

The expiry cleanup/normalization job is controlled by `NOTIFICATION_EXPIRY_ENABLED`. Runtime expiry checks at claim, preparation, dispatch and retry are unconditional. Disabling cleanup never permits an expired notification or held alert to be delivered.

* * *

# 15\. Runtime Expiry Is Still Authoritative

Before:

```text
Creating a delivery

Calling a provider

Creating a retry attempt
```

Notifications must always evaluate:

```text
expires_at
```

Example:

```text
Database:

status = PENDING
expires_at = 10:00

Current time:
10:04
```

Worker result:

```text
Do Not Deliver
```

even if:

```text
NOTIFICATION_EXPIRE_NOTIFICATIONS_JOB
```

has not run yet.

Later the job normalizes:

```text
PENDING
    ↓
EXPIRED
```

* * *

# 16\. Processing Notifications at Expiry

A notification may already be:

```text
PROCESSING
```

when:

```text
expires_at
```

is reached.

Do not blindly execute:

```text
PROCESSING → EXPIRED
```

while another worker may legitimately be completing an already-started operation.

Instead:

```text
No new delivery/provider attempts after expiry

Retry workers stop retrying

Existing in-flight provider calls complete according to provider semantics

Child delivery states settle

Parent status is reconciled from resulting child state
```

Ambiguous processing-state normalization belongs to:

```text
NOTIFICATION_STATE_RECONCILIATION_JOB
```

rather than the simple expiry job.

* * *

# 17\. `notification_audiences`

Relevant fields:

```text
status

created_at

updated_at
```

Audience rows do not have their own time-based expiry.

Dynamic audience membership is deliberately resolved at:

```text
Send Time
```

Therefore:

```text
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

must not be periodically materialized by cron in advance.

## Recommendation

```text
No recurring lifecycle job required.
```

Audience resolution belongs to normal Notification processing.

* * *

# 18\. `notification_recipients`

Relevant fields:

```text
status

resolved_at

processing_started_at

completed_at

updated_at
```

Recipient creation and lifecycle are normally asynchronous worker-driven.

No time-based expiry job is required.

However, stale recipient processing may be detected by:

```text
NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB
```

and consistency inspected by:

```text
NOTIFICATION_STATE_RECONCILIATION_JOB
```

* * *

# 19\. `notification_deliveries`

This entity requires asynchronous lifecycle processing but not ordinary cron-based dispatch.

Relevant fields:

```text
status

attempt_count

max_attempts

next_retry_at

first_attempted_at

last_attempted_at

delivered_at

failed_at

suppressed_at

updated_at
```

Statuses include:

```text
PENDING

PROCESSING

RETRY_PENDING

DELIVERED

FAILED

SUPPRESSED

CANCELLED

EXPIRED
```

Primary processing should occur through:

```text
BullMQ / Worker Infrastructure
```

not through a periodic job scanning every `PENDING` delivery.

* * *

# 20\. Retry Processing Is Primarily Queue-Driven

When a provider attempt fails transiently:

```text
Delivery
    ↓
FAILED ATTEMPT
    ↓
RetryPolicyEvaluator
    ↓
RETRY_PENDING
    ↓
next_retry_at calculated
    ↓
Delayed/retry work queued
```

The normal retry path should use:

```text
BullMQ delayed/retry processing
```

rather than:

```text
Scan every RETRY_PENDING delivery every minute
```

as the primary mechanism.

This avoids unnecessary database polling.

* * *

# 21\. Retry Recovery Job

Even with queue-driven retries, a safety-net job is strongly recommended.

## Job

```text
NOTIFICATION_RETRY_RECOVERY_JOB
```

Purpose:

```text
Find deliveries that are RETRY_PENDING,
next_retry_at has elapsed,
but no retry appears to have progressed.
```

Query concept:

```sql
WHERE status = 'RETRY_PENDING'
AND next_retry_at IS NOT NULL
AND next_retry_at <= SYSUTCDATETIME()
```

Before requeueing, validate:

```text
Parent Notification not CANCELLED

Parent Notification not EXPIRED

Delivery attempts < max_attempts

Delivery still RETRY_PENDING
```

Action:

```text
Requeue retry work idempotently
```

The job should not itself call Azure ACS or FCM.

It restores asynchronous work.

* * *

# 22\. Why Retry Recovery Is a Safety Net

Example:

```text
Delivery:
RETRY_PENDING

next_retry_at = 10:00
```

BullMQ worker crashes before delayed retry is persisted correctly.

At:

```text
10:05
```

the recovery job detects:

```text
Retry should already have progressed
```

and safely requeues the delivery.

Therefore:

```text
Primary:
Queue-driven retry

Safety Net:
NOTIFICATION_RETRY_RECOVERY_JOB
```

* * *

# 23\. Stale Processing Recovery

## Background Job

```text
NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB
```

Purpose:

```text
Detect notifications, recipients, or deliveries
left in PROCESSING after worker interruption.
```

Potential states:

```text
Notification = PROCESSING
but
No active downstream processing for excessive time
```

```text
Recipient = PROCESSING
but
No pending/processing delivery exists
```

```text
Delivery = PROCESSING
but
No active attempt exists
and last_attempted_at is stale
```

Possible causes:

```text
Worker crash

Process termination

Infrastructure interruption

Unhandled exception after status transition

Lost asynchronous message
```

* * *

# 24\. Stale Processing Must Use a Timeout

Do not assume every:

```text
PROCESSING
```

record is stale.

Use a configured threshold such as:

```text
NOTIFICATION_PROCESSING_STALE_AFTER_MINUTES
```

Example:

```text
processing_started_at < current UTC - stale_threshold
```

Only then should recovery evaluation begin.

Recommended addition to Non-Secret Config:

```text
NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB_ENABLED = true

NOTIFICATION_PROCESSING_STALE_AFTER_MINUTES = 15
```

The exact timeout should exceed expected normal processing duration.

* * *

# 25\. Safe Stale Processing Recovery

The job should primarily:

```text
Detect

Inspect child/current state

Requeue where deterministic

Normalize where deterministic

Alert where ambiguous
```

Example:

```text
Delivery = PROCESSING

No attempt exists

processing age = 30 minutes
```

Safe action may be:

```text
Return delivery to PENDING
or
Requeue processing
```

depending on implementation.

But:

```text
Delivery = PROCESSING

Provider call may have succeeded
but application crashed before recording result
```

is ambiguous.

The job must not blindly resend because that may create duplicate end-user messages.

General rule:

```text
Deterministic Recovery
    → Automatic

Possible Duplicate Provider Submission
    → Reconcile / Alert / Provider Lookup where possible
```

* * *

# 26\. `notification_delivery_attempts`

This is expected to become one of the highest-volume Notifications tables.

Relevant fields:

```text
status

attempted_at

completed_at

created_at
```

Detailed attempt history retention is:

```text
30 days
```

Primary retention job:

```text
NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_JOB
```

* * *

# 27\. Delivery Attempt Retention

## Background Job

```text
NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_JOB
```

Purpose:

```text
Delete / archive detailed provider/device attempts
older than the configured operational retention period.
```

Configuration:

```text
NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_DAYS = 30
```

Query concept:

```text
created_at < current UTC - 30 days
```

Processing must use:

```text
NOTIFICATION_DELIVERY_ATTEMPT_CLEANUP_BATCH_SIZE
```

to avoid large transactions.

## Frequency

Recommended:

```text
Daily
```

* * *

# 28\. Why Delivery Attempts Have Short Retention

Potential scale:

```text
45,000 Recipients

× Multiple Channels

× Multiple PUSH Devices

× Provider Retries
```

may produce a very large number of rows.

For example:

```text
45,000 users
× 2 push devices
=
90,000 PUSH attempts
```

for a single broadcast before considering:

```text
EMAIL

Retries

Other channels
```

Therefore detailed attempt history is intentionally shorter-lived than summarized notification/delivery history.

* * *

# 29\. `user_notification_preferences`

Relevant fields:

```text
effective_from

created_at

updated_at
```

Preferences are evaluated at:

```text
Send Time
```

No recurring lifecycle job is normally required.

If:

```text
effective_from
```

is in the future, the preference resolver evaluates:

```text
current UTC >= effective_from
```

at runtime.

A cron job does not need to change the preference row when the time arrives.

## Recommendation

```text
No recurring preference activation job required.
```

* * *

# 30\. In-App Retention

In-app state is stored on:

```text
notification_deliveries
```

where:

```text
channel = IN_APP
```

Relevant values:

```text
UNREAD

READ

ARCHIVED

DISMISSED
```

## Background Job

```text
NOTIFICATION_IN_APP_RETENTION_JOB
```

Purpose:

```text
Clean eligible in-app notification history
according to configured retention policy.
```

Configuration:

```text
NOTIFICATION_IN_APP_RETENTION_DAYS

NOTIFICATION_IN_APP_CLEANUP_BATCH_SIZE
```

Recommended schedule:

```text
Daily
```

* * *

# 31\. In-App Retention Safety

One retention window applies to every in-app state (UNREAD, READ, ARCHIVED and DISMISSED), measured from `notification_deliveries.created_at` (approved 2026-10-15). N is `NOTIFICATION_IN_APP_RETENTION_DAYS`.

Read paths hide any row with `created_at < now − N × 24 h` immediately, using the request's own server UTC `now`, so visibility never depends on this job.

The job deletes only rows strictly older than its own cutoff (`created_at < job_now − N × 24 h`), in batches of `NOTIFICATION_IN_APP_CLEANUP_BATCH_SIZE`. Its lag, failure, or `NOTIFICATION_IN_APP_CLEANUP_ENABLED = false` never extends visibility.

The job and the API requests do not share a clock snapshot; a request whose row the job deletes mid-request answers `404 / 6001` (Notification could not be found) after its single re-read. The parent notification's `expires_at` does not shorten or extend the window. The cleanup job is delivered separately from the read-time rule, which applies on its own.

User-driven hard deletion remains disabled.

Retention cleanup is a platform lifecycle action.

* * *

# 32\. Notification History Retention

## Background Job

```text
NOTIFICATION_HISTORY_RETENTION_JOB
```

Purpose:

```text
Clean terminal notification orchestration/summary data
outside configured operational retention.
```

Configuration:

```text
NOTIFICATION_HISTORY_RETENTION_DAYS

NOTIFICATION_HISTORY_CLEANUP_BATCH_SIZE
```

Eligible parent statuses may include:

```text
COMPLETED

PARTIALLY_FAILED

FAILED

CANCELLED

EXPIRED
```

subject to:

```text
Retention Policy

Audit Requirements

Child Record Cleanup

Attachment Ownership
```

Recommended:

```text
Daily
```

* * *

# 33\. Notification History Cleanup Ordering

Parent records must not be removed before dependent operational records are safely handled.

Conceptually:

```text
Delivery Attempts
        ↓
Deliveries
        ↓
Recipients
        ↓
Audiences
        ↓
Attachments Metadata where eligible
        ↓
Notification
```

Actual cleanup order must honor database foreign keys and retention requirements.

Immutable Audit history is not deleted by Notifications.

* * *

# 34\. `notification_attachments`

Relevant fields:

```text
status

expires_at

storage_reference

created_at
```

Statuses:

```text
ACTIVE

INACTIVE

EXPIRED
```

Phase 2 job:

```text
NOTIFICATION_ATTACHMENT_EXPIRY_JOB
```

* * *

# 35\. Attachment Expiry

Query concept:

```sql
WHERE status = 'ACTIVE'
AND expires_at IS NOT NULL
AND expires_at <= SYSUTCDATETIME()
```

Action:

```text
ACTIVE
    ↓
EXPIRED
```

This changes metadata eligibility.

It does not automatically mean:

```text
Delete underlying Blob
```

because storage ownership may belong to:

```text
Notifications
```

or:

```text
Another Business Module
```

Blob cleanup requires separate ownership-aware storage policy.

## Recommendation

```text
Optional / Phase 2
```

until attachment delivery is enabled.

* * *

# 36\. Notification State Reconciliation

A broad safety-net job is strongly recommended:

```text
NOTIFICATION_STATE_RECONCILIATION_JOB
```

Purpose:

```text
Detect inconsistent or impossible Notification state.
```

Examples:

```text
SCHEDULED notification
+
scheduled_at < current UTC
+
Still not queued/processed
```

```text
SCHEDULED / PENDING notification
+
expires_at < current UTC
+
status != EXPIRED
```

```text
RETRY_PENDING delivery
+
next_retry_at < current UTC
+
No retry progression
```

```text
DELIVERED EMAIL delivery
+
No successful provider attempt
```

```text
IN_APP delivery
+
in_app_status = READ
+
read_at IS NULL
```

```text
IN_APP delivery
+
in_app_status = ARCHIVED
+
read_at IS NULL
```

```text
IN_APP delivery
+
status = DELIVERED
+
in_app_status IS NULL
```

For inconsistent in-app rows the job detects, counts and logs a bounded sample. It never fabricates timestamps and never deletes outside retention.

```text
IN_APP delivery
+
channel != IN_APP
+
in_app_status IS NOT NULL
```

```text
COMPLETED recipient
+
Child delivery still PROCESSING
```

```text
COMPLETED notification
+
Recipient still PENDING
```

```text
attempt_count
!=
actual attempt history count
```

```text
FAILED delivery
+
next_retry_at IS NOT NULL
```

```text
SUPPRESSED delivery
+
Provider attempt exists
```

The job should primarily:

```text
Detect

Log

Metric

Alert

Repair only where deterministic
```

* * *

# 37\. Safe Automatic Reconciliation

Examples of deterministic repair:

```text
SCHEDULED notification
+
expires_at elapsed
        ↓
EXPIRED
```

In-app lifecycle timestamps and states are never fabricated or inferred. Inconsistent in-app rows are surfaced for investigation, not repaired automatically. Any correction is a separately approved data operation backed by authoritative evidence.

Ambiguous states such as:

```text
PROCESSING delivery
+
unknown provider result
```

must not automatically trigger another send.

General rule:

```text
Unambiguous lifecycle normalization
    → May repair automatically

Possible duplicate user communication
    → Detect + investigate / provider reconciliation
```

* * *

# 38\. Provider Delivery Is Not a Cron Job

Do not create:

```text
NOTIFICATION_SEND_EMAILS_CRON_JOB

NOTIFICATION_SEND_PUSH_CRON_JOB
```

as the primary delivery mechanism.

Correct:

```text
Notification Created
        ↓
Queue
        ↓
Worker
        ↓
EMAIL / PUSH / IN_APP Processing
```

Cron/background scheduler is only required for:

```text
Scheduled-time discovery

Retry recovery

Stale-state recovery

Retention

Reconciliation
```

* * *

# 39\. User Preferences Are Not a Cron Job

Do not periodically precompute user preferences for every user.

At send time:

```text
Recipient
    ↓
Current Preference
    ↓
Mandatory Policy
    ↓
DELIVER / SUPPRESS
```

This ensures current preference is respected for scheduled notifications.

* * *

# 40\. Audience Resolution Is Not a Cron Job

Do not periodically materialize:

```text
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

audiences.

Audience resolution remains:

```text
Notification Dispatch
        ↓
Resolve Current Membership
        ↓
Materialize Recipients
```

at send time.

This preserves the design where scheduled notifications use current organizational/authorization state.

* * *

# 41\. PUSH Token Maintenance Remains Identity-Owned

Notifications may detect:

```text
INVALID_PUSH_TOKEN
```

during FCM delivery.

Notifications should immediately report the invalid registration through the Identity contract.

Identity owns:

```text
device_push_tokens
```

and its cleanup/reconciliation background processing.

Therefore Notifications must not introduce:

```text
NOTIFICATION_PUSH_TOKEN_CLEANUP_JOB
```

that directly modifies Identity records.

* * *

# 42\. Business Reminder Jobs Do Not Belong Here

Notifications supports:

```text
Scheduled Notifications

Reminder Delivery
```

but Notifications should not decide when a business reminder is due.

Examples:

```text
Approval reminder

Report-generation reminder

Invitation reminder

Upcoming operational deadline
```

The owning business module determines:

```text
WHEN a reminder is required
```

and requests/schedules:

```text
Notification
```

Notifications then owns delivery.

For example:

```text
Approval Module
    ↓
Approval reminder due
    ↓
Create/Schedule Notification
    ↓
Notifications
```

Do not put Approval business scheduling rules inside Notifications.

* * *

# 43\. Entity Summary Matrix

| Entity | Needs Background Job? | Job / Handling |
| --- | --- | --- |
| `notification_types` | No | Configuration lifecycle is request/admin-driven |
| `notification_type_channels` | No | Channel policy changes synchronously |
| `notification_templates` | No | Template lifecycle request/admin-driven |
| `notifications` | **Yes** | Scheduled dispatch, expiry, stale recovery, retention |
| `notification_audiences` | No direct job | Resolved at send time |
| `notification_recipients` | No direct lifecycle job | Worker-driven; stale-state reconciliation |
| `notification_deliveries` | **Yes / Recovery** | Queue-driven normally; retry/stale recovery safety nets |
| `notification_delivery_attempts` | **Yes** | 30-day retention cleanup |
| `user_notification_preferences` | No | Effective policy evaluated at send time |
| `notification_attachments` | Optional / Phase 2 | Expiry normalization |

* * *

# 44\. Recommended Initial Jobs

For the first Notifications implementation:

## Must Implement

```text
1. NOTIFICATION_DISPATCH_SCHEDULED_NOTIFICATIONS_JOB

2. NOTIFICATION_EXPIRE_NOTIFICATIONS_JOB

3. NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB

4. NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_JOB
```

## Strongly Recommended

```text
5. NOTIFICATION_RETRY_RECOVERY_JOB

6. NOTIFICATION_STATE_RECONCILIATION_JOB
```

## Retention / Operational

```text
7. NOTIFICATION_IN_APP_RETENTION_JOB

8. NOTIFICATION_HISTORY_RETENTION_JOB
```

## Phase 2

```text
9. NOTIFICATION_ATTACHMENT_EXPIRY_JOB
```

* * *

# 45\. Suggested Scheduling

| Job | Suggested Schedule |
| --- | --- |
| Scheduled notification dispatch | Every 1 minute |
| Notification expiry normalization | Every 5 minutes |
| Retry recovery | Every 1–5 minutes |
| Stale processing recovery | Every 5–15 minutes |
| State reconciliation | Hourly |
| Delivery-attempt retention | Daily |
| In-app retention | Daily |
| Notification-history retention | Daily |
| Attachment expiry | Hourly / Daily when Phase 2 enabled |

Schedules should be configurable only where operational tuning is useful.

Avoid creating configuration for schedules that will never realistically vary.

* * *

# 46\. Background Job Configuration

Existing Notifications configuration already includes several job-related values:

```text
NOTIFICATION_PROCESSING_ENABLED

NOTIFICATION_SCHEDULING_ENABLED

NOTIFICATION_SCHEDULER_POLL_INTERVAL_SECONDS

NOTIFICATION_SCHEDULER_BATCH_SIZE

NOTIFICATION_RETRY_ENABLED

NOTIFICATION_RETRY_MAX_ATTEMPTS

NOTIFICATION_RETRY_INITIAL_DELAY_SECONDS

NOTIFICATION_RETRY_BACKOFF_MULTIPLIER

NOTIFICATION_RETRY_MAX_DELAY_SECONDS

NOTIFICATION_RETRY_JITTER_ENABLED

NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_DAYS

NOTIFICATION_DELIVERY_ATTEMPT_CLEANUP_ENABLED

NOTIFICATION_DELIVERY_ATTEMPT_CLEANUP_BATCH_SIZE

NOTIFICATION_IN_APP_RETENTION_DAYS

NOTIFICATION_IN_APP_CLEANUP_ENABLED

NOTIFICATION_IN_APP_CLEANUP_BATCH_SIZE

NOTIFICATION_HISTORY_RETENTION_DAYS

NOTIFICATION_HISTORY_CLEANUP_ENABLED

NOTIFICATION_HISTORY_CLEANUP_BATCH_SIZE
```

I recommend adding only these missing operational controls:

```text
NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB_ENABLED

NOTIFICATION_PROCESSING_STALE_AFTER_MINUTES

NOTIFICATION_STATE_RECONCILIATION_JOB_ENABLED
```

Optional:

```text
NOTIFICATION_ATTACHMENT_EXPIRY_JOB_ENABLED
```

when Phase 2 attachments are enabled.

Do not create individual cron-expression environment variables for every job unless operations genuinely needs that level of tuning.

* * *

# 47\. Job Idempotency

Every Notifications background job must be idempotent.

Example:

```text
Notification already EXPIRED
        ↓
Expiry job executes again
        ↓
No harmful change
```

Example scheduled dispatch:

```text
Notification already claimed as PENDING
        ↓
Scheduler runs again
        ↓
No second dispatch claim
```

Conditional transitions must be used.

Example:

```sql
UPDATE notifications
SET
    status = 'PROCESSING',
    updated_at = SYSUTCDATETIME()
WHERE notification_id = @NotificationId
  AND status = 'SCHEDULED'
  AND scheduled_at <= SYSUTCDATETIME();
```

If zero rows are updated:

```text
Another worker/request already changed the state
```

and no duplicate work should be emitted.

* * *

# 48\. Batch Processing

Large jobs must operate in batches.

Examples:

```text
Scheduled notification discovery

Delivery-attempt cleanup

In-app retention

Notification-history cleanup

State reconciliation
```

Use the relevant configured batch sizes.

Avoid:

```text
DELETE 10 million rows

or

UPDATE every eligible notification
```

inside one large transaction.

Recommended pattern:

```text
Find Eligible Batch
        ↓
Claim / Process
        ↓
Commit
        ↓
Continue
```

* * *

# 49\. Concurrency

Background jobs may execute while application workers or user actions are changing the same records.

Example:

```text
Scheduler loads:

status = SCHEDULED
```

at the same time:

```text
User cancels notification
```

The update must be conditional:

```text
WHERE status = SCHEDULED
```

If cancellation wins:

```text
status = CANCELLED
```

then scheduler update affects:

```text
0 rows
```

and must not enqueue the notification.

* * *

# 50\. Distributed Execution

When multiple application/worker instances exist, avoid harmful duplicate execution.

Controls may include:

```text
BullMQ job locking

Distributed locking

Single scheduled producer

Conditional SQL updates

Idempotency keys

Unique database constraints
```

Distributed locking alone is not sufficient.

Every job must remain idempotent.

* * *

# 51\. Auditing Background Jobs

Not every housekeeping operation requires an immutable Audit event.

Operational execution should always be observable through:

```text
Logs

Metrics

Tracing

Alerts
```

Recommended metrics:

```text
records_scanned

records_updated

records_requeued

records_expired

records_deleted

records_failed

duration

retry_count

last_success_time

last_failure_time
```

Audit events should be reserved for business/security-significant transitions such as:

```text
NOTIFICATION.NOTIFICATION_EXPIRED

NOTIFICATION.NOTIFICATION_CANCELLED

NOTIFICATION.DELIVERY_PERMANENTLY_FAILED
```

where policy requires them.

Avoid publishing one immutable audit event for every routine provider-attempt cleanup record.

* * *

# 52\. Job Failure Handling

A background-job failure must not create invalid notification delivery.

Example:

```text
NOTIFICATION_EXPIRE_NOTIFICATIONS_JOB
fails for 30 minutes
```

Still:

```text
Expired notification
must not be delivered
```

because workers independently check:

```text
expires_at
```

Likewise:

```text
Notification = CANCELLED
```

must not be delivered merely because a scheduler/reconciliation process is delayed.

For retry:

```text
Recovery job failure
```

may delay notification delivery but must not cause:

```text
Unlimited retries

Retry after expiry

Retry after cancellation
```

because delivery processing validates those conditions synchronously.

* * *

# 53\. Retention vs Audit

Notifications operational retention must remain separate from immutable Audit retention.

For example:

```text
notification_delivery_attempts
    → 30 days
```

may be cleaned.

But a corresponding immutable Audit event, if one was required, remains owned by:

```text
Audit Module
```

Notifications cleanup jobs must never delete Audit data directly.

* * *

# 54\. Final Recommended Architecture

Notifications background processing should follow:

```text
Notification Request
        ↓
Queue / Workers
        ↓
Normal Asynchronous Processing

Scheduled Notification
        ↓
Scheduled Dispatch Job
        ↓
Queue / Workers

Transient Failure
        ↓
Queue-Based Retry
        +
Retry Recovery Safety Net

Expired Notification
        ↓
Runtime Enforcement
        +
Expiry Normalization Job

Worker Failure
        ↓
Stale Processing Recovery
        +
State Reconciliation

Operational History
        ↓
Retention Jobs
```

The central rule is:

> Background jobs maintain scheduling, lifecycle accuracy, recovery, retention, and operational consistency, but eligibility to deliver or retry a notification must always be checked by the processing path at the moment work executes.

* * *

# 55\. Final Job Classification

## Must Implement

```text
NOTIFICATION_DISPATCH_SCHEDULED_NOTIFICATIONS_JOB

NOTIFICATION_EXPIRE_NOTIFICATIONS_JOB

NOTIFICATION_STALE_PROCESSING_RECOVERY_JOB

NOTIFICATION_DELIVERY_ATTEMPT_RETENTION_JOB
```

## Strongly Recommended

```text
NOTIFICATION_RETRY_RECOVERY_JOB

NOTIFICATION_STATE_RECONCILIATION_JOB
```

## Retention / Operational Policy

```text
NOTIFICATION_IN_APP_RETENTION_JOB

NOTIFICATION_HISTORY_RETENTION_JOB
```

## Phase 2

```text
NOTIFICATION_ATTACHMENT_EXPIRY_JOB
```

## Not Required

```text
Notification Type Expiry Job

Notification Channel Refresh Cron

Template Refresh Cron

Audience Pre-Resolution Cron

Preference Activation Cron

EMAIL Sending Cron

PUSH Sending Cron

IN_APP Sending Cron

Notification Push-Token Cleanup Job

Generic Notification Cache-Clearing Cron

Business Reminder Cron Owned by Notifications
```

Those responsibilities are respectively:

```text
Administrative/request-driven

Runtime-resolved

Worker-driven

Identity-owned

Event/cache-driven

or

Owned by the originating business module
```

## Internal contract reconciliation

3.5.9.0 [[3.5.9.0. Notifications Contract Decisions]] records the direct scheduler claim, owner cancellation, unconditional runtime expiry and bounded telemetry. Phase 1 normalizes delivery outcomes; extraction of the standalone side-effect-free resolver remains Phase 2.
