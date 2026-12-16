---
pageId: "96960589"
title: "3.5.9.10. Schedule Notification"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-11T03:00:14.359Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96960589/3.5.9.10.+Schedule+Notification"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.10. Schedule Notification

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# 1\. Contract Name

Schedule Notification

* * *

# 2\. Purpose

The Schedule Notification contract allows a trusted backend module to create a notification that should begin processing at a future UTC time.

It is responsible for:

```text
Accepting scheduled communication intent

Validating notification type

Validating that scheduling is globally enabled

Validating that the notification type permits scheduling

Validating future scheduled time

Validating optional expiry

Validating audience selectors

Validating template variables

Validating requested channels where supplied

Validating priority override where supplied

Applying source-scoped idempotency

Persisting the scheduled notification occurrence

Persisting original audience intent

Preserving requested channel intent

Preserving structured navigation context

Preserving source-resource correlation

Recording the requesting actor where applicable

Making the notification discoverable by the scheduled-dispatch job
```

It does not:

```text
Immediately resolve recipients

Immediately create channel deliveries

Immediately render templates

Immediately call EMAIL/PUSH providers

Immediately create the IN_APP notification

Wait until scheduledAt before returning to caller
```

* * *

# 3\. Interface Type

```text
Internal Application Contract
```

* * *

# 4\. API Exposure

```text
INTERNAL
```

It is not exposed directly to frontend clients.

* * *

# 5\. Primary Consumers

Typical callers may include:

```text
Tenant Management

Reporting

Approval / Workflow

Sales / CRM

Platform Operations

System Health

Marketing

Other backend modules requiring delayed communication
```

Examples:

```text
Schedule maintenance notice

Schedule report reminder

Schedule approval reminder

Schedule marketing campaign

Schedule operational broadcast
```

* * *

# 6\. Transport

Current modular-monolith model:

```text
In-Process Application Contract
```

Persistence occurs synchronously.

Actual notification processing occurs later through:

```text
Scheduled Background Job

+

Azure Service Bus / BullMQ Worker Infrastructure
```

Conceptually:

```text
Calling Module
        ↓
ScheduleNotificationService
        ↓
Persist SCHEDULED Notification
        ↓
Return Accepted Result
        ↓
Scheduled Dispatch Job
        ↓
SCHEDULED → PROCESSING
        ↓
Queue Notification Processing
```

* * *

# 7\. Recommended Entry Point

Conceptually:

```typescript
NotificationRequestService.schedule(request)
```

or:

```typescript
ScheduleNotificationService.schedule(request)
```

Use one consistent Notifications application abstraction rather than exposing repositories to calling modules.

* * *

# 8\. Relationship to Request Notification

`3.5.9.9 Request Notification` represents:

```text
Immediate communication
```

and stores:

```text
scheduled_at = NULL

status = PENDING
```

This contract represents:

```text
Future communication
```

and stores:

```text
scheduled_at > current UTC

status = SCHEDULED
```

The data model explicitly distinguishes these two creation paths. :chatgpt-content-reference{index="2"}

* * *

# 9\. Contract Input

Inherits the canonical Request command and audience DTO, excluding secrets. Source module comes from the bound client; correlation and actors are trusted context.

```typescript
// notifications.schedule(command)
interface ScheduleNotificationCommand extends Omit<RequestNotificationCommand, 'secretVariables'> {
  scheduledAt: Date                      // valid UTC, strictly in the future, ≥ lead time
  secretVariables?: never                // also rejected at runtime
}

interface ScheduledNotificationAcceptance extends NotificationAcceptance {
  status: 'SCHEDULED'
  scheduledAt: Date
  expiresAt?: Date
}
```

```json
{
  "notificationId": "3c0d5e7a-6b1f-4f2a-8e9d-0a1b2c3d4e5f",
  "status": "SCHEDULED",
  "accepted": true,
  "duplicate": true,
  "requestedAt": "2026-10-11T09:00:00.000Z",
  "scheduledAt": "2026-10-12T09:00:00.000Z",
  "expiresAt": "2026-10-12T21:00:00.000Z"
}
```

Example schedule command, serialized:

```json
{
  "notificationType": "SYSTEM_MAINTENANCE",
  "idempotencyKey": "MAINTENANCE:WINDOW-100:NOTICE",
  "audiences": [{"audienceType": "ALL_USERS"}],
  "requestedChannels": ["IN_APP"],
  "templateVariables": {"maintenanceStart": "2026-10-12T10:00:00.000Z"},
  "priority": "HIGH",
  "scheduledAt": "2026-10-12T09:00:00.000Z",
  "expiresAt": "2026-10-12T21:00:00.000Z"
}
```

Due schedules are discovered every `NOTIFICATION_SCHEDULER_POLL_INTERVAL_SECONDS` (default `60`, ND18).

* * *

# 10\. `notificationType`

Required.

The requested notification type must:

```text
Exist

Be ACTIVE

Permit Scheduling
```

The individual notification-type policy remains authoritative even when the overall scheduling feature is enabled.

* * *

# 11\. Global Scheduling Feature

Scheduling requires:

```text
NOTIFICATION_SCHEDULING_ENABLED = true
```

The current runtime configuration enables scheduling in all documented environments. :chatgpt-content-reference{index="3"}

This flag controls:

```text
Platform scheduling capability
```

but does not replace:

```text
notification_types.allow_scheduling
```

* * *

# 12\. Notification-Type Scheduling Policy

The selected notification type must have:

```text
allow_scheduling = true
```

before a future `scheduled_at` may be accepted.

The data model explicitly requires this validation. :chatgpt-content-reference{index="4"}

Therefore:

```text
Scheduling globally enabled
```

does not mean:

```text
Every notification type may be scheduled
```

* * *

# 13\. Why Certain Types May Disallow Scheduling

Some notification types are inherently real-time/security-sensitive.

Examples may include:

```text
LOGIN_OTP

Immediate MFA challenge

Time-bound security verification
```

Such types may deliberately have:

```text
allow_scheduling = false
```

The source module must not bypass this Notification policy.

* * *

# 14\. `scheduledAt`

Required.

Represents:

```text
The earliest UTC time at which notification processing should begin
```

Use:

```text
ISO 8601 UTC
```

Example:

```text
2026-10-04T06:30:00.000Z
```

* * *

# 15\. Scheduled Time Validation

Require a real, valid `scheduledAt` Date strictly after the server UTC time and satisfying configured minimum lead time, even when the minimum is zero. If expiry exists it must be valid and strictly later than `scheduledAt`. Serialized ISO-8601 values must be validated and rehydrated by adapters.

* * *

# 16\. Minimum Lead-Time Rule

Conceptually:

```text
scheduledAt
>=
current UTC
+
NOTIFICATION_SCHEDULE_MIN_LEAD_SECONDS
```

With current config:

```text
0 seconds
```

the main practical requirement is:

```text
scheduledAt > current UTC
```

A future environment may increase the lead time without schema/API redesign.

* * *

# 17\. Near-Immediate Scheduling

If the caller wants the notification processed immediately:

```text
Use Request Notification
```

rather than deliberately scheduling:

```text
current time + a few milliseconds
```

The two contracts should remain semantically clear:

```text
Immediate
    → Request Notification

Future
    → Schedule Notification
```

* * *

# 18\. Initial Status

A valid scheduled notification is persisted with:

```text
status = SCHEDULED
```

and:

```text
scheduled_at = requested scheduledAt
```

The data model explicitly requires `scheduled_at` to be populated when status is `SCHEDULED`. :chatgpt-content-reference{index="6"}

* * *

# 19\. `expiresAt`

Optional.

Defines:

```text
The UTC time after which the notification is no longer meaningful to deliver
```

The existing model supports this field for scheduled as well as immediate notification occurrences. :chatgpt-content-reference{index="7"}

* * *

# 20\. Scheduled Expiry Validation

If `expiresAt` is supplied:

```text
expiresAt > scheduledAt
```

must hold.

The data model explicitly defines this consistency rule. :chatgpt-content-reference{index="8"}

Reject:

```text
scheduledAt = 2026-10-04T10:00Z

expiresAt = 2026-10-04T09:00Z
```

* * *

# 21\. Expiry at Dispatch Time

When scheduled processing eventually occurs:

```text
current UTC >= expiresAt
```

must prevent new delivery processing.

The background design explicitly requires expiry to remain authoritative even if a lifecycle-normalization job is delayed. :chatgpt-content-reference{index="9"}

* * *

# 22\. `audiences`

Required.

Same normalized audience model as immediate requests:

```text
USER

ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

Audience intent is persisted now.

Dynamic membership is resolved later at:

```text
Actual Send Time
```

The data model explicitly requires this for scheduled notifications. :chatgpt-content-reference{index="10"}

* * *

# 23\. Why Scheduled Audience Resolution Happens Later

Example:

```text
Monday:
Schedule Friday notification
Audience = ROLE:BANK_HR_HEAD

Thursday:
U100 loses role
U200 gets role

Friday:
U100 excluded
U200 included
```

This ensures scheduled communication reflects current authoritative membership rather than stale request-time membership. :chatgpt-content-reference{index="11"}

* * *

# 24\. Multiple Explicit Users

Multiple users remain normalized as separate audience rows:

```text
USER → U100

USER → U200

USER → U300
```

Do not store one comma-separated or JSON audience value.

* * *

# 25\. Recipient Deduplication

If a user matches multiple audience selectors at send time:

```text
Union Results
        ↓
Deduplicate by user_id
        ↓
One notification_recipient
```

The scheduled caller does not need to perform this itself.

* * *

# 26\. `templateVariables`

Same semantics as Request Notification.

Persist notification-level template variables required for future rendering.

Example:

```json
{
  "reportName": "Monthly Performance Report",
  "period": "September 2026"
}
```

The concrete notification model stores these values in:

```text
template_variables_json
```

for later rendering. :chatgpt-content-reference{index="12"}

* * *

# 27\. Template Validation at Scheduling Time

Validate required placeholder structure before accepting the scheduled request.

Do not allow an obviously incomplete template contract to remain scheduled until dispatch.

Example:

```text
Required:
reportName
reportPeriod

Supplied:
reportName only
```

Result:

```text
Reject Schedule Request
```

* * *

# 28\. Template Resolution at Send Time

Although variable structure is validated at scheduling time, the actual:

```text
ACTIVE Template
```

is resolved later at send time.

This means a scheduled notification may use a template updated after the schedule request but before actual dispatch.

The existing model explicitly defines send-time template resolution. :chatgpt-content-reference{index="13"}

* * *

# 29\. Sensitive Template Variables

Reject any supplied `secretVariables` at runtime and prohibit them in the Schedule DTO. OTPs, bearer links and other secret-bearing Identity messages must use immediate Request. Secrets are never held for a scheduled dispatch.

* * *

# 30\. `requestedChannels`

Optional.

Same semantics as the immediate request contract.

If omitted:

```text
Use current default channel policy at send time
```

If supplied:

```text
Persist explicit caller channel intent
```

into:

```text
requested_channels_json
```

and revalidate applicable channels at actual dispatch time.

* * *

# 31\. Why Requested Channels Are Revalidated Later

Example:

```text
Monday:
Schedule notification
requestedChannels = [EMAIL, PUSH]

Thursday:
PUSH mapping is disabled

Friday:
Dispatch
```

Expected:

```text
EMAIL
    → eligible

PUSH
    → no longer eligible
```

Scheduled requests must respect current Notification configuration at actual delivery time. The data model explicitly defines channel resolution at send time. :chatgpt-content-reference{index="14"}

* * *

# 32\. User Preferences at Send Time

User preferences are not frozen when a notification is scheduled.

Example:

```text
Monday:
PUSH enabled

Tuesday:
Notification scheduled for Friday

Thursday:
User disables PUSH

Friday:
PUSH suppressed
```

unless the channel is mandatory.

This send-time resolution is explicitly part of the existing model. :chatgpt-content-reference{index="15"}

* * *

# 33\. `priority`

Optional.

Use:

```text
notification_types.default_priority
```

unless the caller requests an allowed override.

Supported:

```text
LOW

NORMAL

HIGH

CRITICAL
```

The same priority policy as the immediate contract applies. :chatgpt-content-reference{index="16"}

* * *

# 34\. Priority at Dispatch

Priority is snapshotted on:

```text
notifications.priority
```

at creation time.

Unlike audience/channel/template policy, the effective notification occurrence priority should not silently change later because the type's default priority changes.

* * *

# 35\. `navigationTarget`

Optional structured navigation context.

Persist in:

```text
navigation_target_json
```

Example:

```json
{
  "targetType": "MAINTENANCE_DETAILS",
  "resourceType": "MAINTENANCE_WINDOW",
  "resourceId": "MW100",
  "action": "VIEW"
}
```

Do not store only a hard-coded frontend URL.

* * *

# 36\. `sourceModule`

The module identity is a stable uppercase domain code (for example `IDENTITY`), injected into a module-bound Notifications client by trusted composition code. It is not a command field. The binding controls ownership and idempotency scope; folder names remain lowercase. No public DTO can override actor or module context. Reconcile historical source-module values without reopening reserved keys; see the decisions page migration rules.

* * *

# 37\. `sourceEventType`

Optional but recommended.

Examples:

```text
REPORT_GENERATED

MAINTENANCE_SCHEDULED

CAMPAIGN_APPROVED

APPROVAL_REMINDER_SCHEDULED
```

* * *

# 38\. `resourceType` / `resourceId`

Optional source-resource correlation.

Examples:

```text
REPORT / R500

CAMPAIGN / C100

MAINTENANCE_WINDOW / MW100
```

The source module remains authoritative for the referenced business resource.

* * *

# 39\. `idempotencyKey`

Require a non-blank key of at most 200 characters. Its scope is the bound module. Replays reserve the original key indefinitely under the retention policy, including terminal/legacy rows.

* * *

# 40\. Scheduled Idempotency Key Examples

Examples:

```text
MAINTENANCE:MW100:24H_NOTICE

REPORT:R500:REMINDER

CAMPAIGN:C100:PRIMARY_SEND

APPROVAL:A200:REMINDER_1
```

Use stable business-event identity rather than random retry identifiers where possible.

* * *

# 41\. Equivalent Retry

If the same:

```text
sourceModule
+
idempotencyKey
```

is retried with materially identical intent:

```text
Do Not Create Another Scheduled Notification
```

Return the existing notification result.

* * *

# 42\. Scheduled Idempotency Comparison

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

# 43\. Conflicting Replay

Example:

First request:

```text
idempotencyKey = MAINTENANCE:MW100:NOTICE

scheduledAt = Friday 09:00
```

Retry:

```text
same idempotencyKey

scheduledAt = Friday 18:00
```

This is not equivalent.

Recommended internal failure:

```text
NOTIFICATION_IDEMPOTENCY_CONFLICT
```

If rescheduling is needed in the future, design a separate explicit reschedule operation rather than abusing idempotent replay.

* * *

# 44\. `requestedByUserId`

Optional.

May identify the human actor who scheduled the notification.

For authenticated in-process actions:

```text
derive from trusted request/authentication context
```

where available.

For system scheduling:

```text
NULL
```

is valid.

* * *

# 45\. Persistence

Create:

```text
notifications
```

with at least:

```text
status = SCHEDULED

scheduled_at = scheduledAt

requested_at = current UTC
```

and applicable:

```text
notification_type_id

category snapshot

priority

expires_at

template_variables_json

requested_channels_json

navigation_target_json

source_module

source_event_type

resource_type

resource_id

idempotency_key

requested_by_user_id
```

Then create:

```text
notification_audiences
```

for all supplied audience selectors.

* * *

# 46\. Transaction Boundary

Initial scheduling should be atomic across:

```text
notifications

notification_audiences
```

Conceptually:

```text
Begin SQL Transaction
        ↓
Validate Type / Scheduling Policy
        ↓
Check Idempotency
        ↓
Create SCHEDULED Notification
        ↓
Create Audience Rows
        ↓
Commit
```

Unlike an immediate notification, it does not need to enqueue actual notification-processing work immediately.

* * *

# 47\. Why No Immediate Processing Queue Message Is Required

The scheduled-dispatch mechanism is responsible for discovering due scheduled notifications.

The background design defines:

```text
NOTIFICATION_DISPATCH_SCHEDULED_NOTIFICATIONS_JOB
```

which searches:

```text
status = SCHEDULED

scheduled_at <= current UTC

not expired
```

and then claims them for processing. :chatgpt-content-reference{index="18"}

Therefore the scheduling transaction primarily needs:

```text
Durable SQL persistence
```

rather than immediate provider-processing enqueue.

* * *

# 48\. Scheduled Dispatch Job

The background job:

```text
NOTIFICATION_DISPATCH_SCHEDULED_NOTIFICATIONS_JOB
```

finds eligible due notifications.

Query concept:

```text
status = SCHEDULED

scheduled_at <= current UTC

expires_at IS NULL
OR
expires_at > current UTC
```

:chatgpt-content-reference{index="19"}

* * *

# 49\. Due Transition

The scheduler claims a due unexpired notification directly from `SCHEDULED` to `PROCESSING`. No intermediate `PENDING` stage exists. This deliberately ends cancellation when the claim succeeds, rather than extending cancellation until a later worker handoff.

* * *

# 50\. Atomic Claim

```sql
UPDATE notifications
SET status = 'PROCESSING', updated_at = SYSUTCDATETIME()
WHERE notification_id = @NotificationId
  AND status = 'SCHEDULED'
  AND scheduled_at <= SYSUTCDATETIME()
  AND (expires_at IS NULL OR expires_at > SYSUTCDATETIME());
```

Only a successful claimant dispatches. Distributed recovery must recover a claim after a crash without duplicate provider attempts or resetting ownership/cancellation rules.

* * *

# 51\. Scheduler Frequency

Use `NOTIFICATION_SCHEDULER_POLL_INTERVAL_SECONDS`, default 60 seconds across environments. A deployment may configure 30 seconds. Polling is discovery cadence, not exact-time delivery; record lag, and do not delay immediate OTP/link acceptance until this poll.

* * *

# 52\. Scheduling Precision Contract

Do not promise:

```text
Exact provider delivery at scheduledAt
```

Instead promise:

```text
Notification becomes eligible for asynchronous processing
when scheduledAt is reached.
```

Actual start may depend on:

```text
Scheduler polling interval

Queue latency

Worker availability

Audience size

Provider latency
```

* * *

# 53\. Scheduler Batch Size

Current configuration:

```text
LOCAL = 100

DEV = 500

QA = 500

UAT = 1000

PROD = 1000
```

for:

```text
NOTIFICATION_SCHEDULER_BATCH_SIZE
```

:chatgpt-content-reference{index="23"}

This is an internal operational control and does not affect the contract response.

* * *

# 54\. Cancellation Before Dispatch

Only the owning bound module may cancel while `SCHEDULED` or `PENDING`; a scheduled row normally proceeds directly to `PROCESSING`. Only the originating bound module may cancel. Check ownership before returning any cancellation outcome, including already-cancelled success. There are no platform-wide cancellers. Record `NOTIFICATION_CANCELLATION_DENIED` with result `DENIED` durably through Audit outside the refused mutation transaction. Use safe metadata `reason: NOT_OWNING_MODULE`, `requestingModule`, `owningModule` and optional reason code; no notification payload, email, OTP or link. If durable Audit acceptance fails, retain the refusal and surface a transient dependency failure. A harmless lost claim race does not create a denial event.

* * *

# 55\. Scheduler vs Cancellation Race

A conditional mutation decides the race. If cancel wins, the scheduler must not dispatch. If the scheduler claims `PROCESSING`, cancel re-reads and returns `NOTIFICATION_STATE_NOT_CANCELLABLE`; it cannot cancel the row. Concurrent cancellation of an owned already-cancelled row returns original details with `alreadyCancelled: true`. Retryable storage contention remains transient.

* * *

# 56\. Expiry Before Scheduled Dispatch

If the notification reaches expiry before valid dispatch:

```text
Do Not Process
```

It may be normalized to:

```text
EXPIRED
```

by:

```text
NOTIFICATION_EXPIRE_NOTIFICATIONS_JOB
```

The background design considers `SCHEDULED` notifications safe candidates for expiry normalization. :chatgpt-content-reference{index="26"}

* * *

# 57\. Runtime Expiry Is Authoritative

Even if the expiry-normalization job is delayed:

```text
expired notification
```

must not proceed to new deliveries.

Workers and schedulers independently check:

```text
expires_at
```

before proceeding. :chatgpt-content-reference{index="27"}

* * *

# 58\. Audience Resolution at Due Time

When the scheduled notification becomes due:

```text
Resolve current audience membership
```

not the membership that existed when it was scheduled.

This is especially important for:

```text
ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

* * *

# 59\. Channel Resolution at Due Time

Resolve using current:

```text
notification_type_channels

Runtime channel enablement

requested_channels_json

mandatory-channel policy

user preference
```

Do not freeze final channel eligibility at scheduling time.

* * *

# 60\. Template Resolution at Due Time

Resolve current:

```text
ACTIVE template
```

by:

```text
Notification Type

Channel

Recipient Locale

Fallback Locale
```

at actual processing time.

Historical delivered content is preserved later on the delivery row.

* * *

# 61\. Preference Resolution at Due Time

Evaluate current user preference at actual processing.

Do not precompute:

```text
enabled/disabled channel state
```

when the scheduled notification is created.

* * *

# 62\. Maximum Recipients

Current runtime configuration supports up to:

```text
45000
```

resolved recipients for one logical notification:

```text
NOTIFICATION_MAX_RECIPIENTS_PER_NOTIFICATION = 45000
```

:chatgpt-content-reference{index="28"}

Dynamic scheduled audiences must remain asynchronous and batch-oriented.

* * *

# 63\. Result Contract

```typescript
interface ScheduledNotificationAcceptance {
  notificationId: string;
  status: 'SCHEDULED';
  accepted: true;
  duplicate: boolean;
  scheduledAt: Date;
  expiresAt?: Date;
  requestedAt: Date;
  correlationId?: string;
}
```

Dates serialize as UTC ISO-8601. Replay returns original accepted schedule, expiry and requested time, never current lifecycle state.

* * *

# 64\. Meaning of `accepted`

```text
accepted = true
```

means:

```text
Scheduled notification intent has been
durably persisted and is eligible for future
scheduler discovery.
```

It does not mean:

```text
Delivery completed

Recipient resolution completed

Provider accepted message
```

* * *

# 65\. Meaning of `duplicate`

```text
false
    → newly scheduled notification created

true
    → equivalent idempotent replay resolved
       to an existing scheduled notification
```

* * *

# 66\. Success Result Example

```json
{
  "notificationId":
    "6bd82321-f720-44b0-b16e-f51d754a2ea3",

  "status": "SCHEDULED",

  "accepted": true,

  "duplicate": false,

  "scheduledAt":
    "2026-10-04T06:30:00.000Z",

  "expiresAt":
    "2026-10-04T12:00:00.000Z",

  "requestedAt":
    "2026-10-03T12:25:00.000Z",

  "correlationId":
    "80164e80-0cca-4f52-b979-e90388ed3180"
}
```

* * *

# 67\. Idempotent Replay Result

Equivalent retry:

```json
{
  "notificationId":
    "6bd82321-f720-44b0-b16e-f51d754a2ea3",

  "status": "SCHEDULED",

  "accepted": true,

  "duplicate": true,

  "scheduledAt":
    "2026-10-04T06:30:00.000Z",

  "expiresAt":
    "2026-10-04T12:00:00.000Z",

  "requestedAt":
    "2026-10-03T12:25:00.000Z",

  "correlationId":
    "80164e80-0cca-4f52-b979-e90388ed3180"
}
```

Return the original schedule details.

* * *

# 68\. No HTTP Envelope

This is an internal application contract.

Do not wrap the result using:

```text
httpStatus

message

traceId

data
```

unless this contract is later exposed through an HTTP boundary.

* * *

# 69\. Internal Failure Contract

Notifications contract failures expose a typed internal `code`. The four internal contracts have no HTTP endpoint or response envelope. The numeric column below describes reported legacy exception compatibility, not new public HTTP allocations.

| Internal code | Class / classification | Legacy internal compatibility number | Caller action |
| --- | --- | --- | --- |
| `NOTIFICATION_TYPE_INVALID`, `_TYPE_INACTIVE`, `_AUDIENCE_INVALID`, `_TEMPLATE_VARIABLES_INVALID`, `_CHANNEL_INVALID`, `_PRIORITY_INVALID`, `_EXPIRY_INVALID`, `_REQUEST_TOO_LARGE`, `_SCHEDULE_TIME_INVALID`, `_TYPE_SCHEDULING_NOT_ALLOWED` | `NotificationRequestRejectedException` (refusal) | `6004` | Fix the request; do not retry unchanged |
| `NOTIFICATION_IDEMPOTENCY_CONFLICT` | `NotificationStateConflictException` (refusal) | `6002` | Use a new key for a different request |
| `NOTIFICATION_STATE_NOT_CANCELLABLE` | `NotificationStateConflictException` (permanent lifecycle refusal after re-read) | `6002` | Do not retry the same impossible transition |
| `NOTIFICATION_CONCURRENCY_CONFLICT` (retryable storage/claim contention) | `NotificationTransientFailureError`, not a business exception | — | Re-read and retry safely; an already-cancelled row is idempotent success, and PROCESSING is a lifecycle refusal |
| `NOTIFICATION_NOT_FOUND` | `NotificationNotFoundException` (refusal) | `6001` | None |
| `NOTIFICATION_CANCELLATION_NOT_AUTHORIZED` | `NotificationCancellationNotAuthorizedException` (refusal, audited) | Proposed `6005`; not allocated publicly | None; only the owner may cancel |
| `NOTIFICATION_SCHEDULING_DISABLED`, `_CANCELLATION_DISABLED`, `_FEATURE_DISABLED` | `NotificationFeatureDisabledException` | `6003` | Hold and retry once the capability is on |
| `NOTIFICATION_DURABLE_ACCEPTANCE_FAILED`, `_SCHEDULE_PERSISTENCE_FAILED`, `_CANCELLATION_PERSISTENCE_FAILED` | `NotificationTransientFailureError` (**not** a business exception) | — | Create/schedule: retry with the same key; cancel: retry the same target command after state re-read |
| `NOTIFICATION_REQUEST_INVALID` | Refusal (extension: field lengths, attachments, source fields, key presence, `scheduledAt` on Request, unknown cancellation reason) | `6004` | Fix the request |
| `NOTIFICATION_STATE_CONFLICT` | Refusal (extension: other lifecycle conflicts, such as in-app transitions) | `6002` | Read the current state |

Identity's alert relay follows this classification:

- `NotificationFeatureDisabledException` → hold for an hour;

- any other `BusinessException` → dead-letter;

- anything else → retry with backoff.

### Public error-code reconciliation

The published Update Notification Preferences [[3.5.9.8. Update Notification Preferences]] contract defines:

| Public appCode | HTTP | Meaning |
| --- | --- | --- |
| `6001` | 404 | Notification resource unavailable |
| `6002` | 409 | Notification lifecycle/state conflict |
| `6003` | 409 | Notification preference is not user-configurable |
| `6004` | 409 | Notification preference was modified by another request |

Do not reinterpret public `6003` as module-disabled or public `6004` as generic request validation. Keep the internal typed code and exception/retry compatibility separate from HTTP translation. `6005` for cancellation refusal is a proposal requiring central registry reconciliation before any HTTP use; no cancellation HTTP endpoint is introduced by this page. Repository central-error mappings need verification before merge.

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

* * *

# 70\. Scheduling Disabled

If:

```text
NOTIFICATION_SCHEDULING_ENABLED = false
```

return internal:

```text
NOTIFICATION_SCHEDULING_DISABLED
```

Do not persist a scheduled occurrence.

* * *

# 71\. Type Does Not Permit Scheduling

If:

```text
notification_types.allow_scheduling = false
```

return:

```text
NOTIFICATION_TYPE_SCHEDULING_NOT_ALLOWED
```

This is distinct from the entire scheduling feature being disabled.

* * *

# 72\. Invalid Scheduled Time

Examples:

```text
scheduledAt malformed

scheduledAt <= current UTC

scheduledAt violates minimum lead time
```

return:

```text
NOTIFICATION_SCHEDULE_TIME_INVALID
```

* * *

# 73\. Invalid Expiry

Examples:

```text
expiresAt <= scheduledAt

expiresAt already elapsed
```

return:

```text
NOTIFICATION_EXPIRY_INVALID
```

* * *

# 74\. Invalid Audience

Same validation as Request Notification.

Reject:

```text
Missing audience

Unsupported audience type

Missing required selector

Invalid ALL_USERS representation
```

* * *

# 75\. Invalid Requested Channel

Explicit requested channel must be valid for the notification type at scheduling time.

Reject unsupported mappings with:

```text
NOTIFICATION_CHANNEL_INVALID
```

Even after initial acceptance, channel eligibility will be checked again at actual dispatch.

* * *

# 76\. Invalid Priority

Reject:

```text
Unsupported priority

or

Disallowed priority override
```

with:

```text
NOTIFICATION_PRIORITY_INVALID
```

* * *

# 77\. Idempotency Conflict

Reuse:

```text
NOTIFICATION_IDEMPOTENCY_CONFLICT
```

when the same source-scoped key is reused with materially different scheduled intent.

Do not alter the existing scheduled notification.

* * *

# 78\. Persistence Failure

Durable acceptance/storage failures and retryable contention are transient non-business errors. Retry with the same module-bound idempotency key. Invalid scheduling, secret-bearing commands and conflicting replay are permanent refusals; preserve the Identity relay error classification.

* * *

# 79\. Provider Availability Does Not Affect Scheduling Acceptance

Do not fail scheduling because:

```text
Azure ACS temporarily unavailable

FCM temporarily unavailable
```

No provider call occurs during scheduling.

Provider availability matters at actual processing time.

* * *

# 80\. Audit Requirement

Scheduling a significant notification may warrant an Audit event.

The data model explicitly lists:

```text
Notification scheduled
```

as an auditable lifecycle event where appropriate.

Recommended safe Audit context:

```text
notificationId

notificationType

scheduledAt

expiresAt

sourceModule

sourceEventType

resourceType

resourceId

requestedByUserId

priority

requestedChannels

audience summary

correlationId
```

Do not put sensitive template variable values into Audit.

* * *

# 81\. Operational Logging

May include:

```text
notificationId

notificationType

scheduledAt

expiresAt

sourceModule

resourceType

resourceId

audience count

requestedChannels

priority

correlationId

idempotency result
```

Do not log:

```text
OTP

Reset Token

Sensitive URLs

Provider Credential

Full Sensitive Template Variables
```

* * *

# 82\. Data Store

Initial persistence:

```text
SQL
```

Entities:

```text
notifications

notification_audiences
```

Later scheduled processing creates:

```text
notification_recipients

notification_deliveries

notification_delivery_attempts
```

as applicable.

* * *

# 83\. Scheduled Index

The data model already recommends:

```sql
CREATE INDEX IX_notifications_status_scheduled_at
ON notifications(
    status,
    scheduled_at
);
```

specifically to support due-notification discovery. :chatgpt-content-reference{index="30"}

This contract should preserve those query semantics.

* * *

# 84\. Expiry Index

The model also recommends:

```text
status + expires_at
```

indexing for expiry normalization. :chatgpt-content-reference{index="31"}

This is relevant because scheduled notifications may expire before dispatch.

* * *

# 85\. Configuration Used

Relevant runtime configuration:

```text
NOTIFICATION_ENABLED

NOTIFICATION_PROCESSING_ENABLED

NOTIFICATION_SCHEDULING_ENABLED

NOTIFICATION_SCHEDULER_POLL_INTERVAL_SECONDS

NOTIFICATION_SCHEDULER_BATCH_SIZE

NOTIFICATION_SCHEDULE_MIN_LEAD_SECONDS

NOTIFICATION_CANCEL_SCHEDULED_ENABLED

NOTIFICATION_EXPIRY_ENABLED

NOTIFICATION_AUDIENCE_RESOLVE_AT_SEND_TIME

NOTIFICATION_MAX_RECIPIENTS_PER_NOTIFICATION
```

Scheduling values and current environment defaults are already defined in Notification Non-Secret Config. :chatgpt-content-reference{index="32"}

* * *

# 86\. Constants Used

Conceptually:

```text
NOTIFICATION_STATUS.SCHEDULED

NOTIFICATION_STATUS.PENDING

NOTIFICATION_STATUS.CANCELLED

NOTIFICATION_STATUS.EXPIRED

NOTIFICATION_PRIORITY

NOTIFICATION_AUDIENCE_TYPE

NOTIFICATION_CHANNEL
```

* * *

# 87\. Utilities / Services Used

Conceptually:

```text
ScheduleNotificationService

NotificationRequestValidator

NotificationTypeRepository

NotificationRepository

NotificationAudienceRepository

NotificationTemplateVariableValidator

NotificationIdempotencyService

AuthenticatedPrincipal

RequestContext

AuditPublisher / NotificationAuditPublisher

getUtcNow()

getRequestCorrelationId()

safeJsonSerialize()
```

Provider adapters are not used at schedule time.

* * *

# 88\. Concurrency

Concurrent schedule requests using the same:

```text
source_module
+
idempotency_key
```

must create at most:

```text
One notification occurrence
```

The database unique constraint/index remains the final concurrency guard.

* * *

# 89\. Scheduler Concurrency

Multiple scheduler instances may discover the same due row.

Safety comes from:

```text
Conditional SCHEDULED → PROCESSING transition
```

not merely from distributed locking.

The background-job specification explicitly requires job idempotency and conditional updates. :chatgpt-content-reference{index="33"}

* * *

# 90\. Cancellation Concurrency

A scheduled notification may be cancelled close to dispatch time.

The state transition must be race-safe:

```text
If CANCELLED wins
    → scheduler must not enqueue

If scheduler successfully claims PENDING first
    → cancellation may no longer be permitted
```

The exact cancellation contract will define that boundary.

* * *

# 91\. No Rescheduling Through This Contract

Do not use:

```text
Schedule Notification
```

with the same idempotency key to change an existing schedule.

This contract creates a scheduled notification occurrence.

If explicit rescheduling becomes required, add:

```text
Reschedule Notification
```

as a distinct contract with:

```text
Concurrency

Lifecycle

Audit

Cancellation-boundary
```

semantics.

* * *

# 92\. Testing Requirements

At minimum test:

```text
Valid future schedule accepted

Scheduling disabled rejected

Notification type disallows scheduling

scheduledAt malformed

scheduledAt in past

scheduledAt violates configured lead time

expiresAt before scheduledAt

expiresAt equal to scheduledAt

Valid expiry accepted

Missing audience rejected

Invalid audience rejected

Missing required template variable rejected

Valid requested channels persisted

Unsupported requested channel rejected

Default priority applied

Allowed priority override accepted

Equivalent idempotent retry returns existing notification

Conflicting schedule replay rejected

Concurrent duplicate schedule creates one notification

Root + audience persistence is atomic

Scheduled notification not immediately processed

Due scheduler claims SCHEDULED → PROCESSING once

Cancelled schedule is not dispatched

Expired schedule is not dispatched

Current audience resolved at send time

Current channel config resolved at send time

Current preference resolved at send time

Current active template resolved at send time
```

* * *

# 93\. No Swagger / OpenAPI

This is an:

```text
Internal In-Process Contract
```

so it does not require:

```text
Swagger

Public route

Frontend appCode
```

Document using:

```text
TypeScript interface

Developer documentation

Unit tests

Integration tests

Architecture contracts
```

* * *

# 94\. Contract Summary

```text
Contract:
Schedule Notification

Number:
3.5.9.10

Interface:
Internal Application Contract

Exposure:
INTERNAL

HTTP Endpoint:
None

Purpose:
Create future scheduled notification

Required Scheduled Time:
Yes

scheduledAt:
Future UTC

Initial Status:
SCHEDULED

Global Scheduling Flag:
NOTIFICATION_SCHEDULING_ENABLED

Type Scheduling Policy:
notification_types.allow_scheduling

Minimum Lead:
NOTIFICATION_SCHEDULE_MIN_LEAD_SECONDS

Optional Expiry:
Yes

Expiry Rule:
expiresAt > scheduledAt

Audience Resolution:
Send Time

Channel Resolution:
Send Time

Preference Resolution:
Send Time

Template Resolution:
Send Time

Requested Channels:
Persisted as requested_channels_json

Idempotency:
source_module + idempotency_key

Equivalent Retry:
Return existing notification

Conflicting Replay:
Internal idempotency conflict

Immediate Provider Call:
No

Immediate Recipient Materialization:
No

Scheduler:
NOTIFICATION_DISPATCH_SCHEDULED_NOTIFICATIONS_JOB

Scheduler Poll:
60 seconds currently

Due Transition:
SCHEDULED → PROCESSING

Cancellation:
Allowed before safe processing boundary

Persistence:
notifications
notification_audiences

Frontend appCode:
Not Applicable

Swagger:
Not Applicable
```

* * *

# 95\. Final Principle

Schedule Notification follows:

```text
Business Module
        ↓
Future Communication Intent
        ↓
Validate Scheduling Enabled
        ↓
Validate Type Allows Scheduling
        ↓
Validate scheduledAt / expiresAt
        ↓
Validate Audience / Channels / Variables
        ↓
Apply Idempotency
        ↓
Persist SCHEDULED Notification
        ↓
Persist Audience Intent
        ↓
Return Accepted
        ↓
Wait Persistently
        ↓
scheduledAt Reached
        ↓
Atomic SCHEDULED → PROCESSING
        ↓
Queue Processing
        ↓
Resolve Current:
Audience
Channels
Preferences
Templates
        ↓
Deliver
```

The central rule is:

```text
Scheduling freezes communication intent,
not dynamic delivery policy.

At actual dispatch time, Notifications still uses
the current audience, channel configuration,
user preferences, and active templates.
```
