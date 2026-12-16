---
pageId: "96763937"
title: "3.5.9.11. Cancel Notification"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-11T03:00:24.486Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96763937/3.5.9.11.+Cancel+Notification"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.11. Cancel Notification

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# 1\. Contract Name

Cancel Notification

* * *

# 2\. Purpose

The Cancel Notification contract allows a trusted backend module to cancel a notification before it has crossed the safely cancellable processing boundary.

It is responsible for:

```text
Accepting a cancellation request

Resolving the target notification

Validating caller/source authority

Validating cancellation capability

Validating current notification lifecycle state

Preventing cancellation after irreversible processing begins

Transitioning eligible notification to CANCELLED

Recording cancellation timestamp

Recording cancellation actor where applicable

Preserving the notification historically

Preventing future scheduled dispatch

Preventing new recipient/delivery processing

Publishing the NOTIFICATION_CANCELLED Audit event

Returning the resulting cancellation state
```

It does not:

```text
Hard-delete the notification

Delete notification audiences

Delete notification recipients

Delete delivery history

Recall an email already handed to a provider

Recall an already-delivered push notification

Remove an already-materialized IN_APP notification

Undo completed provider execution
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

This is not a frontend HTTP endpoint.

* * *

# 5\. Primary Consumers

Typical internal callers may include:

```text
Platform Operations

Reporting

Workflow / Approval

Tenant Management

Marketing

Identity

Authorization

Other business modules that originally requested
or own the notification-producing business action
```

Examples:

```text
Maintenance window cancelled

Approval request withdrawn

Scheduled campaign cancelled

Report reminder no longer required
```

* * *

# 6\. Transport

Current modular-monolith model:

```text
In-Process Application Contract
```

Conceptually:

```text
Calling Module
        ↓
NotificationCommandService.cancel(...)
        ↓
Validate Notification
        ↓
Atomic Lifecycle Transition
        ↓
SCHEDULED / PENDING
        ↓
CANCELLED
        ↓
Publish Audit Event
        ↓
Return Result
```

* * *

# 7\. Recommended Entry Point

Conceptually:

```typescript
NotificationCommandService.cancel(command)
```

or:

```typescript
CancelNotificationService.cancel(command)
```

The caller must not directly update:

```text
notifications.status
```

through repository/database access.

* * *

# 8\. Contract Input

```typescript
// notifications.cancel(command)
interface CancelNotificationCommand {
  notificationId: string
  cancellationReason?:
    | 'REQUEST_WITHDRAWN'
    | 'BUSINESS_EVENT_CANCELLED'
    | 'RESOURCE_NO_LONGER_AVAILABLE'
    | 'SUPERSEDED'
    | 'SECURITY_POLICY'
  cancelledByUserId?: string             // the caller's trusted user, when one acted
}

interface NotificationCancellation {
  notificationId: string
  status: 'CANCELLED'
  cancelledAt: Date
  cancelledByUserId?: string
  alreadyCancelled: boolean              // original time and actor kept
  correlationId?: string
}
```

```json
{
  "notificationId": "8b9f0c1e-1c2d-4e5f-9a0b-1c2d3e4f5a6b",
  "status": "CANCELLED",
  "cancelledAt": "2026-10-11T09:05:00.000Z",
  "alreadyCancelled": false
}
```

Example cancellation command, serialized:

```json
{
  "notificationId": "8b9f0c1e-1c2d-4e5f-9a0b-1c2d3e4f5a6b",
  "cancellationReason": "REQUEST_WITHDRAWN"
}
```

* * *

# 9\. `notificationId`

Required.

Identifies the concrete notification occurrence to cancel.

It refers to:

```text
notifications.notification_id
```

not:

```text
notification_delivery_id

notification_recipient_id

notification_type_id
```

Cancellation applies at the root notification occurrence level.

* * *

# 10\. Why Cancellation Is Root-Level

The intent is:

```text
Stop this logical notification from proceeding
```

rather than:

```text
Cancel one recipient/channel only
```

The root `notifications.status` therefore becomes:

```text
CANCELLED
```

where the lifecycle permits it.

* * *

# 11\. `cancellationReason`

Optional `cancellationReason` is one of `REQUEST_WITHDRAWN`, `BUSINESS_EVENT_CANCELLED`, `RESOURCE_NO_LONGER_AVAILABLE`, `SUPERSEDED`, `SECURITY_POLICY`. Reject unknown values and free text. Store the reason only in the Audit record; do not add a cancellation-reason column to the notification.

* * *

# 12\. Cancellation Reason Persistence

The current `notifications` model contains:

```text
cancelled_at

cancelled_by_user_id
```

but the retrieved schema does not establish a dedicated:

```text
cancellation_reason
```

column. :chatgpt-content-reference{index="3"}

Therefore, unless the data model is amended:

```text
Do not invent a cancellation_reason column.
```

The reason may instead be:

```text
Operational Log Context

Audit Metadata
```

If you later decide cancellation reason needs first-class querying/reporting, update the data model deliberately.

* * *

# 13\. `cancelledByUserId`

Optional.

Represents the human actor responsible for the cancellation where applicable.

The data model already supports:

```text
cancelled_by_user_id
```

for this purpose. :chatgpt-content-reference{index="4"}

* * *

# 14\. Actor Derivation

For an authenticated request-originated cancellation:

```text
cancelledByUserId
```

should preferably be derived from:

```text
AuthenticatedPrincipal
```

rather than trusting an arbitrary caller-supplied value.

For system-triggered cancellation:

```text
cancelledByUserId = NULL
```

is valid.

Audit actor type should then identify:

```text
SYSTEM
```

or:

```text
SERVICE
```

as appropriate.

* * *

# 15\. `sourceModule`

The module identity is a stable uppercase domain code (for example `IDENTITY`), injected into a module-bound Notifications client by trusted composition code. It is not a command field. The binding controls ownership and idempotency scope; folder names remain lowercase. No public DTO can override actor or module context. Reconcile historical source-module values without reopening reserved keys; see the decisions page migration rules.

* * *

# 16\. Caller Authority

Only the originating bound module may cancel. Check ownership before returning any cancellation outcome, including already-cancelled success. There are no platform-wide cancellers. Record `NOTIFICATION_CANCELLATION_DENIED` with result `DENIED` durably through Audit outside the refused mutation transaction. Use safe metadata `reason: NOT_OWNING_MODULE`, `requestingModule`, `owningModule` and optional reason code; no notification payload, email, OTP or link. If durable Audit acceptance fails, retain the refusal and surface a transient dependency failure. A harmless lost claim race does not create a denial event.

* * *

# 17\. Source Correlation

Where the original notification contains:

```text
source_module

resource_type

resource_id
```

the cancellation service may use these for policy validation and diagnostics.

The root data model already preserves those fields for traceability. :chatgpt-content-reference{index="5"}

* * *

# 18\. Global Cancellation Feature

Scheduled cancellation capability is controlled by:

```text
NOTIFICATION_CANCEL_SCHEDULED_ENABLED
```

Current value:

```text
true
```

across the documented environments. :chatgpt-content-reference{index="6"}

The contract must respect this runtime capability.

* * *

# 19\. Cancellable States

The data model explicitly states:

```text
Scheduled or pending notifications may be cancelled.
```

:chatgpt-content-reference{index="7"}

Therefore the current baseline cancellable states are:

```text
SCHEDULED

PENDING
```

* * *

# 20\. Non-Cancellable States

Do not permit normal cancellation once the notification is:

```text
PROCESSING

COMPLETED

PARTIALLY_FAILED

FAILED

EXPIRED
```

A notification already:

```text
CANCELLED
```

is treated as idempotent success.

* * *

# 21\. Why `PROCESSING` Is Not Normally Cancellable

`PROCESSING` means Notifications may already be:

```text
Resolving recipients

Creating deliveries

Calling providers

Materializing IN_APP notifications
```

At that point cancellation may not be able to prevent all external effects.

The data model explicitly says cancellation must be prevented after the notification has progressed beyond the safely cancellable point. :chatgpt-content-reference{index="8"}

Therefore Phase 1 should lock:

```text
PROCESSING
    → Not Cancellable
```

rather than implementing partial/ambiguous recall semantics.

* * *

# 22\. Recommended State Matrix

| Current Status | Cancel Behavior | Result |
| --- | --- | --- |
| `SCHEDULED` | Transition to `CANCELLED` | Success |
| `PENDING` | Transition to `CANCELLED` | Success |
| `CANCELLED` | No-op | Success |
| `PROCESSING` | Reject | State conflict |
| `COMPLETED` | Reject | State conflict |
| `PARTIALLY_FAILED` | Reject | State conflict |
| `FAILED` | Reject | State conflict |
| `EXPIRED` | Reject | State conflict |

* * *

# 23\. `SCHEDULED → CANCELLED`

Normal scheduled cancellation:

```text
SCHEDULED
    ↓
CANCELLED
```

Set:

```text
cancelled_at = current UTC

cancelled_by_user_id = actor where applicable

updated_at = current UTC
```

Do not delete:

```text
scheduled_at
```

The historical schedule remains useful for traceability.

* * *

# 24\. `PENDING → CANCELLED`

A notification that is:

```text
PENDING
```

has not yet begun orchestration.

It may therefore be cancelled if the cancellation wins before processing claims it.

Transition:

```text
PENDING
    ↓
CANCELLED
```

This behavior is directly supported by the data model. :chatgpt-content-reference{index="9"}

* * *

# 25\. Already Cancelled

Cancellation should be:

```text
Idempotent in effect
```

If:

```text
status = CANCELLED
```

return successful current cancellation state.

Do not overwrite:

```text
cancelled_at
```

or:

```text
cancelled_by_user_id
```

on repeated identical cancellation requests.

* * *

# 26\. Preserve Original Cancellation Metadata

Example:

```text
First cancellation:

cancelled_at = 12:40
cancelled_by_user_id = U100
```

Retry at:

```text
12:42
```

must preserve:

```text
cancelled_at = 12:40
cancelled_by_user_id = U100
```

The retry should not make it appear as though a later actor performed the original cancellation.

* * *

# 27\. Cancellation Consistency

The data model requires:

```text
status = CANCELLED
    → cancelled_at IS NOT NULL
```

:chatgpt-content-reference{index="10"}

Never persist:

```text
CANCELLED
+
cancelled_at = NULL
```

* * *

# 28\. `PROCESSING`

If status is:

```text
PROCESSING
```

return an internal state-conflict failure.

Do not attempt:

```text
PROCESSING → CANCELLED
```

in Phase 1.

Reason:

```text
One or more recipient/channel operations may already
have become externally irreversible.
```

* * *

# 29\. Terminal States

Do not cancel:

```text
COMPLETED

PARTIALLY_FAILED

FAILED

EXPIRED
```

because these already represent terminal lifecycle outcomes.

Cancellation is not a mechanism for rewriting historical status.

* * *

# 30\. Cancellation After Expiry

If:

```text
status = EXPIRED
```

the notification has already reached a terminal non-delivery condition.

Return state conflict.

Do not perform:

```text
EXPIRED → CANCELLED
```

because expiry and cancellation represent different historical reasons.

* * *

# 31\. Cancellation vs Scheduler Race

Cancel and scheduler race through conditional state mutations: scheduler claims `SCHEDULED → PROCESSING`; cancellation claims `SCHEDULED → CANCELLED`. Only one wins. After a lost race, reload and return the actual outcome, not an automatic retry response.

* * *

# 32\. If Cancellation Wins

If cancellation atomically changes:

```text
SCHEDULED → CANCELLED
```

first, then scheduler update:

```text
WHERE status = SCHEDULED
```

affects:

```text
0 rows
```

and therefore:

```text
No processing job is enqueued
```

The scheduler must never revive:

```text
CANCELLED → PENDING
```

:chatgpt-content-reference{index="12"}

* * *

# 33\. If Scheduler Wins

The scheduled worker claims `SCHEDULED` directly as `PROCESSING`. Cancellation may win only before that conditional claim. A `PROCESSING` row is never cancellable, even if provider submission has not happened. Reload a failed cancellation mutation to return the true lifecycle outcome.

* * *

# 34\. Cancellation vs Worker Race

Possible race:

```text
Cancellation:
PENDING → CANCELLED

Worker:
PENDING → PROCESSING
```

Both transitions must be conditional.

Only one may succeed.

If worker wins:

```text
status = PROCESSING
```

then cancellation returns:

```text
State Conflict
```

If cancellation wins:

```text
status = CANCELLED
```

the worker must not process it.

* * *

# 35\. Runtime Cancellation Check

Even after queueing, workers must independently verify current parent status before:

```text
Recipient materialization

Delivery creation

Provider call

Retry
```

If:

```text
status = CANCELLED
```

the worker must stop new eligible work.

The background-job specification explicitly requires runtime enforcement independent of scheduler/job timing. :chatgpt-content-reference{index="13"}

* * *

# 36\. Queue Message Already Exists

A cancellation may occur after a processing message has already been placed on:

```text
Azure Service Bus / BullMQ
```

but before processing begins.

It is not necessary to guarantee physical deletion of that queue message.

Instead:

```text
Worker receives message
        ↓
Reload parent notification
        ↓
status = CANCELLED
        ↓
Do Not Process
```

This makes lifecycle state authoritative.

* * *

# 37\. Do Not Depend on Queue Recall

Correct design:

```text
Database State
    = Authoritative
```

Queue message:

```text
= Work Hint / Processing Trigger
```

Cancellation safety must not depend on reliably recalling/deleting every already-published queue message.

* * *

# 38\. Existing Deliveries

For Phase 1, normal cancellation is limited to:

```text
SCHEDULED

PENDING
```

Therefore there should ordinarily be no completed provider deliveries yet.

If inconsistent child delivery records already exist because of a race or historical defect:

```text
Do Not Delete Them
```

Use reconciliation/operational investigation.

* * *

# 39\. No Provider Recall

Cancellation does not guarantee recalling communication once a provider has accepted it.

Examples:

```text
Azure ACS email submitted

FCM push submitted
```

These are outside the safe cancellation boundary.

This is another reason:

```text
PROCESSING
```

is non-cancellable in the initial contract.

* * *

# 40\. IN\_APP Consideration

Once an in-app delivery has already been materialized as:

```text
DELIVERED
```

root cancellation must not silently hard-delete it.

Phase 1 avoids this ambiguity by disallowing root cancellation after:

```text
PROCESSING
```

has started.

* * *

# 41\. Contract Result

```typescript
interface NotificationCancellation {
  notificationId: string;
  status: 'CANCELLED';
  cancelledAt: Date;
  cancelledByUserId?: string;
  alreadyCancelled: boolean;
  correlationId?: string;
}
```

Dates serialize as UTC ISO-8601. Replay by the owner retains the original cancellation actor/time; ownership is checked first.

* * *

# 42\. `alreadyCancelled`

Recommended:

```text
false
```

when this request performs the transition.

```text
true
```

when the notification was already cancelled and the call is being treated as an idempotent no-op.

This is useful for internal diagnostics.

* * *

# 43\. Success Result

```json
{
  "notificationId":
    "6bd82321-f720-44b0-b16e-f51d754a2ea3",

  "status": "CANCELLED",

  "cancelledAt":
    "2026-10-03T12:40:00.000Z",

  "cancelledByUserId":
    "d92c06bf-7f86-405f-ac6d-a04706bc120c",

  "alreadyCancelled": false,

  "correlationId":
    "80164e80-0cca-4f52-b979-e90388ed3180"
}
```

* * *

# 44\. Idempotent Result

For an already-cancelled notification:

```json
{
  "notificationId":
    "6bd82321-f720-44b0-b16e-f51d754a2ea3",

  "status": "CANCELLED",

  "cancelledAt":
    "2026-10-03T12:40:00.000Z",

  "cancelledByUserId":
    "d92c06bf-7f86-405f-ac6d-a04706bc120c",

  "alreadyCancelled": true,

  "correlationId":
    "80164e80-0cca-4f52-b979-e90388ed3180"
}
```

Original cancellation metadata is preserved.

* * *

# 45\. No HTTP Envelope

Because this is an internal contract, do not return:

```text
httpStatus

httpError

appCode

message

data
```

unless the contract is later exposed through an HTTP endpoint.

* * *

# 46\. Internal Failure Contract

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

# 47\. Notification Not Found

If:

```text
notificationId
```

does not exist:

```text
NOTIFICATION_NOT_FOUND
```

should be returned internally.

This may map to the existing public:

```text
6001
```

only if a future HTTP API exposes the same operation.

For this in-process contract, use typed internal failure semantics.

* * *

# 48\. Cancellation Disabled

If:

```text
NOTIFICATION_CANCEL_SCHEDULED_ENABLED = false
```

return:

```text
NOTIFICATION_CANCELLATION_DISABLED
```

Do not change state.

* * *

# 49\. Cancellation Not Authorized

If a caller lacks authority to cancel the selected notification:

```text
NOTIFICATION_CANCELLATION_NOT_AUTHORIZED
```

Examples:

```text
Unrelated source module

Unsupported privileged operation

Mismatched ownership policy
```

Do not rely solely on knowledge of `notificationId`.

* * *

# 50\. State Not Cancellable

Use:

```text
NOTIFICATION_STATE_NOT_CANCELLABLE
```

for:

```text
PROCESSING

COMPLETED

PARTIALLY_FAILED

FAILED

EXPIRED
```

The caller can distinguish:

```text
notification exists
```

from:

```text
notification no longer cancellable
```

because this is a trusted internal contract.

* * *

# 51\. Concurrency Conflict

Re-read after a conditional write loses a race. Owned `CANCELLED` is idempotent success; `PROCESSING` or another terminal state is `NOTIFICATION_STATE_NOT_CANCELLABLE`. Retryable database/claim contention is `NOTIFICATION_CONCURRENCY_CONFLICT` as a transient non-business error, not a permanent BusinessException. Retry the same cancellation target/command after re-read; cancellation has no idempotency-key field.

* * *

# 52\. `ROWVERSION`

The root `notifications` entity already contains:

```text
row_version
```

as an optimistic-concurrency token. :chatgpt-content-reference{index="14"}

Cancellation should use either:

```text
ROWVERSION
```

or:

```text
Atomic status predicate
```

or both.

* * *

# 53\. Recommended Atomic Update

Conceptually:

```sql
UPDATE notifications
SET
    status = 'CANCELLED',
    cancelled_at = SYSUTCDATETIME(),
    cancelled_by_user_id = @CancelledByUserId,
    updated_at = SYSUTCDATETIME()
WHERE notification_id = @NotificationId
  AND status IN ('SCHEDULED', 'PENDING');
```

Then:

```text
If 1 row updated
    → cancellation succeeded

If 0 rows updated
    → reload current state
```

and classify appropriately.

* * *

# 54\. Why Conditional Update Is Required

Do not perform:

```sql
UPDATE notifications
SET status = 'CANCELLED'
WHERE notification_id = @NotificationId;
```

because this could incorrectly cause:

```text
PROCESSING → CANCELLED

COMPLETED → CANCELLED

FAILED → CANCELLED

EXPIRED → CANCELLED
```

and corrupt lifecycle history.

* * *

# 55\. Transaction Boundary

The core cancellation mutation affects:

```text
notifications
```

The status transition and cancellation metadata must be persisted atomically.

Audit publication should use the platform's durable Audit pattern rather than making Cosmos availability part of the SQL mutation.

* * *

# 56\. Child Records

For a clean:

```text
SCHEDULED / PENDING
```

cancellation, no new child delivery processing should proceed.

Do not synchronously iterate through and mutate huge child sets unless the lifecycle requires it.

Workers should enforce parent:

```text
CANCELLED
```

state.

* * *

# 57\. Delivery Failure Reason

The Notification constants already define:

```text
NOTIFICATION_DELIVERY_FAILURE_REASON.NOTIFICATION_CANCELLED
```

for delivery processing stopped because the parent notification was cancelled. :chatgpt-content-reference{index="15"}

This may be used by downstream processing/reconciliation if an already-created child delivery needs a normalized cancellation reason.

It does not mean every clean pre-processing cancellation must create child delivery rows.

* * *

# 58\. Audit Requirement

Cancellation is an explicitly defined Notification Audit event:

```text
NOTIFICATION_AUDIT_EVENT_TYPE.NOTIFICATION_CANCELLED
```

The constants describe it as:

```text
A pending/scheduled notification was explicitly cancelled
```

:chatgpt-content-reference{index="16"}

Therefore successful cancellation should publish an immutable Audit event when:

```text
NOTIFICATION_AUDIT_ENABLED = true
```

* * *

# 59\. Audit Event Context

Recommended:

```text
eventCategory = NOTIFICATION

eventType = NOTIFICATION_CANCELLED

result = SUCCESS

actorType = USER / SYSTEM / SERVICE

actorId where applicable

notificationId

notificationType

previousStatus

newStatus = CANCELLED

scheduledAt where applicable

sourceModule

sourceEventType

resourceType

resourceId

cancellationReason where safe

correlationId
```

Do not include:

```text
Sensitive template variables

OTP

Reset token

Invitation token
```

* * *

# 60\. No Audit Event for Idempotent Retry

If:

```text
status already = CANCELLED
```

and no new state change occurs:

```text
Do not publish another NOTIFICATION_CANCELLED Audit event
```

for the retry.

The original cancellation Audit event remains authoritative.

* * *

# 61\. Failed Cancellation Audit

Only the originating bound module may cancel. Check ownership before returning any cancellation outcome, including already-cancelled success. There are no platform-wide cancellers. Record `NOTIFICATION_CANCELLATION_DENIED` with result `DENIED` durably through Audit outside the refused mutation transaction. Use safe metadata `reason: NOT_OWNING_MODULE`, `requestingModule`, `owningModule` and optional reason code; no notification payload, email, OTP or link. If durable Audit acceptance fails, retain the refusal and surface a transient dependency failure. A harmless lost claim race does not create a denial event.

* * *

# 62\. Operational Logging

Useful fields:

```text
notificationId

previousStatus

resultingStatus

sourceModule

cancelledByUserId

cancellationReasonCode where safe

correlationId

operation result
```

Do not log:

```text
Notification template payload

Sensitive variables

Tokens

Provider credentials
```

* * *

# 63\. Scheduler Interaction

Once:

```text
status = CANCELLED
```

the scheduled dispatch query:

```text
WHERE status = SCHEDULED
```

will naturally exclude the notification.

The background-job design specifically requires this behavior. :chatgpt-content-reference{index="17"}

* * *

# 64\. Expiry Job Interaction

Once:

```text
status = CANCELLED
```

a normal expiry job targeting:

```text
SCHEDULED

PENDING
```

must not convert the record to:

```text
EXPIRED
```

Cancellation remains the terminal reason.

* * *

# 65\. Retry Interaction

Retry workers must honor cancellation.

The runtime config explicitly includes:

```text
NOTIFICATION_RETRY_CHECK_CANCELLATION = true
```

so retry processing must stop after parent cancellation. :chatgpt-content-reference{index="18"}

* * *

# 66\. Stale Worker Interaction

A stale queue/worker message may reference a now-cancelled notification.

Correct behavior:

```text
Load Parent

status = CANCELLED

Stop

No new delivery/provider attempt
```

This is preferable to attempting destructive queue cleanup as the primary safety mechanism.

* * *

# 67\. Historical Retention

Cancellation preserves:

```text
Notification row

Schedule context

Source correlation

Cancellation actor

Cancellation timestamp
```

The data model explicitly states that cancellation must not hard-delete the notification. :chatgpt-content-reference{index="19"}

The normal Notification retention policy later controls historical cleanup.

* * *

# 68\. Configuration Used

Relevant configuration:

```text
NOTIFICATION_ENABLED

NOTIFICATION_PROCESSING_ENABLED

NOTIFICATION_SCHEDULING_ENABLED

NOTIFICATION_CANCEL_SCHEDULED_ENABLED

NOTIFICATION_RETRY_CHECK_CANCELLATION

NOTIFICATION_AUDIT_ENABLED
```

Current cancellation capability is enabled in the documented environments. :chatgpt-content-reference{index="20"}

* * *

# 69\. Constants Used

```text
NOTIFICATION_STATUS.SCHEDULED

NOTIFICATION_STATUS.PENDING

NOTIFICATION_STATUS.PROCESSING

NOTIFICATION_STATUS.CANCELLED

NOTIFICATION_STATUS.EXPIRED

NOTIFICATION_DELIVERY_FAILURE_REASON.NOTIFICATION_CANCELLED

NOTIFICATION_AUDIT_EVENT_TYPE.NOTIFICATION_CANCELLED
```

These values already exist in the Notification constants. :chatgpt-content-reference{index="21"} :chatgpt-content-reference{index="22"}

* * *

# 70\. Data Store

```text
SQL
```

Primary mutation:

```text
notifications
```

No provider call is required.

Audit flow:

```text
Notification Module
        ↓
AuditPublisher
        ↓
Durable Audit Publication
        ↓
Cosmos DB
```

* * *

# 71\. Utilities / Services Used

Conceptually:

```text
NotificationCommandService

NotificationRepository

NotificationCancellationPolicy

NotificationAuditPublisher

AuthenticatedPrincipal

RequestContext

getUtcNow()

getRequestCorrelationId()
```

No:

```text
Azure ACS Adapter

FCM Adapter

Template Renderer
```

is required for the cancellation operation itself.

* * *

# 72\. Provider Calls

Cancellation must not call:

```text
Azure ACS

FCM
```

simply to cancel a pre-processing notification.

There is no provider operation yet to reverse.

* * *

# 73\. Idempotency

Cancel Notification is:

```text
Idempotent in effect
```

Repeated cancellation requests for an already-cancelled notification return the original cancellation state.

Do not create:

```text
Multiple cancellation records

Multiple Audit events

New cancellation timestamps
```

for the same successful cancellation.

* * *

# 74\. Relationship to Original Creation Idempotency

The cancellation operation does not reuse:

```text
notifications.idempotency_key
```

as the cancellation request key.

That original idempotency key identifies:

```text
Notification Creation Intent
```

not:

```text
Cancellation Intent
```

Cancellation idempotency comes from:

```text
Current Notification State
```

and conditional lifecycle mutation.

* * *

# 75\. No Reschedule Semantics

Cancellation is final for that notification occurrence.

Do not perform:

```text
CANCELLED → SCHEDULED
```

through the same record.

If the business later wants to send another notification:

```text
Create / Schedule a new notification occurrence
```

with an appropriate new business idempotency key.

* * *

# 76\. Testing Requirements

At minimum test:

```text
SCHEDULED notification cancels successfully

PENDING notification cancels successfully

Already CANCELLED returns idempotent success

PROCESSING cannot be cancelled

COMPLETED cannot be cancelled

PARTIALLY_FAILED cannot be cancelled

FAILED cannot be cancelled

EXPIRED cannot be cancelled

Cancellation disabled rejected

Unauthorized caller rejected

cancelled_at populated

cancelled_by_user_id populated for user actor

System cancellation permits null user ID

Original cancelled_at preserved on retry

Original cancelled_by_user_id preserved on retry

Scheduler/cancellation race is safe

Worker/cancellation race is safe

Cancelled notification is not dispatched later

Retry worker stops for cancelled parent

No hard delete occurs

NOTIFICATION_CANCELLED Audit event published once

Sensitive template values not written to Audit/logs
```

* * *

# 77\. No Swagger / OpenAPI

This contract is:

```text
INTERNAL

In-Process
```

Therefore it does not require:

```text
Public HTTP Endpoint

Swagger

Frontend appCode
```

Document it using:

```text
TypeScript Contract

Developer Documentation

Unit Tests

Integration Tests

Architecture Documentation
```

* * *

# 78\. Contract Summary

```text
Contract:
Cancel Notification

Number:
3.5.9.11

Interface:
Internal Application Contract

Exposure:
INTERNAL

HTTP Endpoint:
None

Target:
Root Notification Occurrence

Cancellable States:
SCHEDULED
PENDING

Normal Transition:
SCHEDULED → CANCELLED
PENDING → CANCELLED

Already CANCELLED:
Successful No-Op

PROCESSING:
Not Cancellable

Terminal States:
Not Cancellable

cancelled_at:
Required on successful cancellation

cancelled_by_user_id:
Recorded where user actor exists

Cancellation Reason:
Audit / operational context
No dedicated DB column currently defined

Feature Flag:
NOTIFICATION_CANCEL_SCHEDULED_ENABLED

Scheduler Safety:
Conditional lifecycle update

Worker Safety:
Reload parent status before processing

Provider Recall:
Not Supported / Not Required

Hard Delete:
Never

Audit Event:
NOTIFICATION_CANCELLED

Persistence:
SQL

Frontend appCode:
Not Applicable

Swagger:
Not Applicable
```

* * *

# 79\. Final Principle

Cancel Notification follows:

```text
Trusted Internal Caller
        ↓
notificationId
        ↓
Validate Caller Authority
        ↓
Load Current Notification
        ↓
Current State?
        │
        ├── SCHEDULED
        │       ↓
        │   CANCELLED
        │
        ├── PENDING
        │       ↓
        │   CANCELLED
        │
        ├── CANCELLED
        │       ↓
        │   Idempotent Success
        │
        └── PROCESSING / Terminal
                ↓
            Reject
        ↓
Set cancelled_at
        ↓
Set cancelled_by_user_id where applicable
        ↓
Persist Atomically
        ↓
Publish NOTIFICATION_CANCELLED Audit Event
        ↓
Future Scheduler / Worker Sees CANCELLED
        ↓
No New Delivery Processing
```

The central rule is:

```text
Cancellation prevents future eligible processing.

It does not attempt to recall communication that has
already crossed the irreversible delivery boundary.
```
