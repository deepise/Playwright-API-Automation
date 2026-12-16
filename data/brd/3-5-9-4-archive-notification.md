---
pageId: "96763921"
title: "3.5.9.4. Archive Notification"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-16T02:02:00.906Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96763921/3.5.9.4.+Archive+Notification"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.4. Archive Notification

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved in-app inbox decisions (recorded on 3.5.9.0 Notifications Contract Decisions, NI1–NI11) supersede conflicting text below. Public messages: see the canonical table on 3.5.9.0. Publication does not establish implementation.

|  |
| --- |

# 1\. API Name

Archive Notification

* * *

# 2\. Purpose

The Archive Notification API moves one authenticated user's in-app notification out of the normal active notification list while retaining the notification historically.

It is responsible for:

```text
Authenticating the caller

Resolving the current authenticated user

Validating notificationDeliveryId

Resolving an owned IN_APP delivery

Preventing access to another user's notification

Validating archive functionality is enabled

Validating the current in-app lifecycle state

Transitioning an eligible notification to ARCHIVED

Setting archived_at using current UTC

Preserving prior read state where applicable

Preserving the notification record

Returning the updated lifecycle state
```

This endpoint does not:

```text
Hard-delete the notification

Delete delivery history

Delete the parent notification

Change EMAIL delivery state

Change PUSH delivery state

Modify provider history

Change notification content

Modify navigation context
```

* * *

# 3\. Interface Type

```text
HTTP API
```

* * *

# 4\. API Exposure

```text
PUBLIC
```

* * *

# 5\. Primary Consumer

Initial:

```text
React Web Application
```

Future:

```text
iOS Application

Android Application
```

* * *

# 6\. Transport

```text
HTTP / REST
```

* * *

# 7\. HTTP Method

```text
POST
```

* * *

# 8\. Endpoint

```text
POST /api/v1/notifications/{notificationDeliveryId}/archive
```

* * *

# 9\. Path Parameter

```text
notificationDeliveryId
```

identifies the recipient/channel delivery representing the user's in-app notification.

The delivery model uses:

```text
UNIQUEIDENTIFIER
```

for:

```text
notification_delivery_id
```

* * *

# 10\. Authentication Requirement

```text
Authenticated Access Token Required
```

The current user is derived from:

```text
AuthenticatedPrincipal
```

Do not accept:

```text
userId
```

from the request.

* * *

# 11\. Authorization Requirement

```text
Authenticated self-service access
```

The caller may archive only:

```text
Their Own IN_APP Notification
```

No separate business permission is currently required.

* * *

# 12\. Required Permission

```text
None beyond authenticated self-service access
```

Ownership validation remains mandatory.

* * *

# 13\. Applicable Scope

```text
Current Authenticated User
```

The backend must enforce:

```text
notification_recipients.user_id
    = authenticated user
```

Possession of a:

```text
notificationDeliveryId
```

does not grant access.

* * *

# 14\. Request Headers

Required:

```text
Authorization: Bearer <access-token>
```

Standard:

```text
x-correlation-id
```

* * *

# 15\. Request Body

Recommended:

```text
None
```

No body is required.

* * *

# 16\. Path Parameter Validation

`notificationDeliveryId` must be:

```text
Present

Valid UUID

Correct identifier format
```

Malformed identifier:

```text
400 / 0001
```

rather than:

```text
6001
```

* * *

# 17\. Feature Configuration

Archive functionality is controlled by:

```text
NOTIFICATION_IN_APP_ARCHIVE_ENABLED
```

Current environments have:

```text
true
```

for this setting.

If `NOTIFICATION_IN_APP_ARCHIVE_ENABLED = false`, the request is rejected with the existing feature-disabled error `403 / 6003` (`NotificationFeatureDisabledException`, message `Notification feature is disabled in this environment`) (3.5.9.0 NI3). It is never `409 / 6002`.

The check runs after authentication and path validation and before the lookup. The disabled capability is named only in logs, never in the response message. Internal consumers receive the typed `NOTIFICATION_FEATURE_DISABLED` failure.

The switch never hides or changes notifications: List, Get, Unread Count and Mark Read stay available.

* * *

# 18\. Eligible Notification

The requested resource must satisfy:

```text
Delivery belongs to current user

channel = IN_APP

status = DELIVERED

created_at within the retention window (3.5.9.1 §57)

in_app_status is not null
```

The current lifecycle state must permit archive behavior.

The data model defines `ARCHIVED` only for `IN_APP` deliveries.

* * *

# 19\. Normal Archive State

Archive means:

```text
in_app_status = ARCHIVED

archived_at = current UTC
```

The record remains stored.

No hard deletion occurs.

* * *

# 20\. Recommended State-Transition Model

The documented lifecycle already shows:

```text
UNREAD
    ↓
READ
    ↓
ARCHIVED
```

Therefore the cleanest archive transition is:

```text
READ → ARCHIVED
```

I recommend requiring the notification to be read before it can be archived.

This preserves the lifecycle we already documented rather than silently introducing:

```text
UNREAD → ARCHIVED
```

without deciding what should happen to:

```text
read_at
```

* * *

# 21\. Why Require READ Before ARCHIVED

If:

```text
UNREAD → ARCHIVED
```

were allowed directly, we would need to decide whether:

```text
read_at remains NULL
```

or whether archive implicitly counts as reading.

The current data model does not define that behavior.

It explicitly illustrates:

```text
UNREAD → READ → ARCHIVED
```

Therefore:

```text
UNREAD
```

should currently produce a lifecycle conflict for Archive.

If product UX later requires one-click:

```text
Archive unread notification
```

we can deliberately extend the lifecycle contract.

* * *

# 22\. Recommended State Matrix

`READ` → `ARCHIVED` keeps `read_at` and sets `archived_at`. Repeating Archive on a valid `ARCHIVED` row (with `read_at`) is a `200` no-op that returns the stored `readAt`/`archivedAt`.

| Current `in_app_status` | Archive Behavior | Result |
| --- | --- | --- |
| `UNREAD` | Not permitted until read | `409 / 6002` |
| `READ` | Transition to `ARCHIVED` | `200` |
| `ARCHIVED` | Successful no-op | `200` |
| `ARCHIVED` without `read_at` (inconsistent) | Not repaired; `read_at` never fabricated | `409 / 6002` |
| `DISMISSED` | Not permitted | `409 / 6002` |

* * *

# 23\. `READ → ARCHIVED`

Normal transition:

```text
READ
    ↓
ARCHIVED
```

Update:

```text
in_app_status = ARCHIVED

archived_at = current UTC
```

Preserve:

```text
read_at
```

The existing read timestamp remains unchanged.

* * *

# 24\. Preserve Read Timestamp

Example:

```text
read_at = 10:30
```

User archives at:

```text
11:15
```

Result:

```text
read_at = 10:30

archived_at = 11:15
```

Do not overwrite:

```text
read_at
```

during archive.

* * *

# 25\. Already Archived

Archive should be:

```text
Idempotent in effect
```

If already:

```text
ARCHIVED
```

return:

```text
200 OK
```

without changing:

```text
archived_at
```

again.

Example:

```text
First Request:
READ → ARCHIVED
archived_at = 11:15

Retry:
ARCHIVED → ARCHIVED
archived_at remains 11:15
```

* * *

# 26\. `UNREAD` State

Recommended current behavior:

```text
UNREAD
    → 409 / 6002
```

because the finalized lifecycle currently establishes:

```text
UNREAD → READ → ARCHIVED
```

rather than a direct archive transition.

Developer-facing message:

```text
Notification state does not permit this operation
```

* * *

# 27\. `DISMISSED` State

A dismissed notification represents a separate user action.

Do not perform:

```text
DISMISSED → ARCHIVED
```

because this would overwrite the user's existing terminal presentation state.

Return:

```text
409 / 6002
```

* * *

# 28\. Why Dismissed Is Not Archived

The Notification model intentionally distinguishes:

```text
ARCHIVED

DISMISSED
```

and notes that frontend behavior may differentiate them.

Therefore one should not silently become the other.

* * *

# 29\. Delivery Status Requirement

The delivery must satisfy:

```text
status = DELIVERED
```

An `IN_APP` notification becomes user-consumable only once materialized as:

```text
DELIVERED
```

* * *

# 30\. Invalid Delivery States

Do not archive deliveries in:

```text
PENDING

PROCESSING

RETRY_PENDING

FAILED

SUPPRESSED

CANCELLED

EXPIRED
```

These are delivery-processing states, not normal user-facing in-app records.

Externally, such a resource should normally be treated as:

```text
404 / 6001
```

because it is not available through the user's notification center.

* * *

# 31\. Non-IN\_APP Delivery

If the supplied ID refers to:

```text
EMAIL

PUSH
```

return:

```text
404 / 6001
```

Do not expose:

```text
Delivery exists but is EMAIL
```

or:

```text
PUSH notifications cannot be archived
```

* * *

# 32\. Ownership Failure

If the delivery belongs to another user:

```text
404 / 6001
```

not:

```text
403
```

This prevents notification-existence disclosure.

* * *

# 33\. Existing `6001`

Use:

```text
6001
NotificationNotFoundException
```

HTTP:

```text
404
```

The current error catalogue assigns `6001` to Notifications for notification-not-found behavior.

* * *

# 34\. Existing / Proposed `6002`

Use:

```text
6002
NotificationStateConflictException
```

HTTP:

```text
409
```

for a notification that:

```text
Exists

Belongs to current user

Is a valid IN_APP resource

But cannot currently be archived
```

Examples:

```text
UNREAD

DISMISSED

ARCHIVED without read_at
```

A disabled archive feature is `403 / 6003`, not `6002`.

* * *

# 35\. Processing Flow

```text
Receive Request
        ↓
Authenticate User / Session
        ↓
Resolve Current user_id
        ↓
Validate notificationDeliveryId
        ↓
Check Archive Feature Enabled
    (disabled → 403 / 6003)
        ↓
Read server UTC now once; compute retention cutoff
        ↓
Query Owned IN_APP Delivery
        ↓
Not Found / Not Owned / Wrong Channel?
    ├── Yes
    │      ↓
    │   404 / 6001
    │
    └── No
           ↓
       Validate status = DELIVERED
           ↓
       Validate created_at >= cutoff and in_app_status not null
       (else 404 / 6001)
           ↓
       Evaluate in_app_status
           ↓
       READ?
           ├── Yes
           │      ↓
           │   ARCHIVED
           │   archived_at = UTC now
           │   (conditional update; if no row is updated,
           │    exactly one re-read, see §38)
           │
           └── No
                  ↓
              ARCHIVED + read_at?
                  → Successful No-Op
                  ↓
              ARCHIVED without read_at?
                  → 409 / 6002
                  ↓
              UNREAD?
                  → 409 / 6002
                  ↓
              DISMISSED?
                  → 409 / 6002
           ↓
       Persist If Changed
           ↓
       Return Current State
```

* * *

# 36\. Repository Lookup

Prefer a single ownership-aware lookup:

```sql
SELECT d.*
FROM notification_deliveries d
JOIN notification_recipients r
  ON r.notification_recipient_id =
     d.notification_recipient_id
WHERE d.notification_delivery_id =
      :notificationDeliveryId
  AND r.user_id =
      :authenticatedUserId
  AND d.channel = 'IN_APP'
  AND d.status = 'DELIVERED'
  AND d.in_app_status IS NOT NULL
  AND d.created_at >= :retentionCutoff;
```

* * *

# 37\. Concurrency

The delivery model contains:

```text
row_version
```

for optimistic concurrency.

Archive must therefore be concurrency-safe.

Example races:

```text
Archive vs Dismiss

Archive vs Mark Read

Archive from two devices
```

* * *

# 38\. Recommended Update Strategy

Use a state-predicate conditional update followed by at most one bounded re-read (3.5.9.0 NI4).

Conceptually:

```sql
UPDATE d
SET
    in_app_status = 'ARCHIVED',
    archived_at = :nowUtc,
    updated_at = :nowUtc
FROM notification_deliveries d
JOIN notification_recipients r
  ON r.notification_recipient_id = d.notification_recipient_id
WHERE d.notification_delivery_id = :id
  AND r.user_id = :userId
  AND d.channel = 'IN_APP'
  AND d.status = 'DELIVERED'
  AND d.created_at >= :retentionCutoff
  AND d.in_app_status = 'READ';
```

`read_at` is not touched. `:retentionCutoff` and `:nowUtc` come from the request's single `now`, so the lookup and the update use the same cutoff. The state predicate is the compare-and-set token. `row_version` is not required, because only the lifecycle columns change.

If no row is updated, re-read the delivery **exactly once**, using the same predicates as the lookup (§36), and decide:

- target already achieved (`ARCHIVED` with `read_at`) → `200` no-op returning the stored `readAt` and `archivedAt`;

- transition prohibited (`UNREAD`, `DISMISSED`, or `ARCHIVED` without `read_at`) → `409 / 6002`;

- no longer visible → `404 / 6001`. The usual cause is that an independently running cleanup job, or hard deletion, removed the row between the lookup and the update;

- the re-read fails because of a temporary outage, or still shows `READ` (bound exhausted) → typed `NotificationTransientFailureError` → `503 / 6008` at the HTTP boundary.

Never retry beyond this single re-read, and never overwrite the winning transition.

* * *

# 39\. Concurrent Archive Requests

Example:

```text
Request A sees READ

Request B sees READ

A archives successfully

B conditional update fails
```

B re-reads:

```text
ARCHIVED
```

and returns:

```text
200
```

as idempotent success.

* * *

# 40\. Concurrent Dismiss

Example:

```text
A → Archive

B → Dismiss
```

Whichever state transition commits first becomes authoritative.

The losing operation must:

```text
Re-read
+
re-evaluate lifecycle
```

and must not blindly overwrite the winner.

* * *

# 41\. Never Blindly Overwrite Status

Do not implement:

```sql
UPDATE notification_deliveries
SET in_app_status = 'ARCHIVED'
WHERE notification_delivery_id = :id;
```

because that could permit:

```text
UNREAD → ARCHIVED

DISMISSED → ARCHIVED
```

without lifecycle validation.

* * *

# 42\. Transaction Boundary

This API changes:

```text
One notification_delivery row
```

No parent orchestration transaction is needed.

Use an atomic conditional update.

* * *

# 43\. Parent Notification Status

Do not modify:

```text
notifications.status
```

when a user archives an in-app delivery.

Archive is:

```text
User Presentation / Lifecycle State
```

not:

```text
Notification Delivery Processing State
```

* * *

# 44\. Recipient Status

Do not modify:

```text
notification_recipients.status
```

because recipient delivery processing has already completed.

* * *

# 45\. Hard Delete

Archive must never physically delete:

```text
notification_delivery

notification_recipient

notification
```

The configured setting:

```text
NOTIFICATION_IN_APP_HARD_DELETE_ENABLED = false
```

explicitly prevents user-driven hard deletion.

* * *

# 46\. Retention

Archived records remain subject to:

```text
In-App Notification Retention Policy
```

The archive action does not override system retention. Retention is measured from `created_at`, not `archived_at`. Archiving never extends visibility (3.5.9.0 NI6).

* * *

# 47\. Default List Impact

The List My Notifications API defaults to:

```text
UNREAD + READ
```

and excludes:

```text
ARCHIVED
```

Therefore immediately after successful archive:

```text
The notification disappears from
the default active notification list
```

without being deleted.

* * *

# 48\. Unread Count Impact

Under the current lifecycle:

```text
READ → ARCHIVED
```

the notification was already excluded from unread count before archive.

Therefore:

```text
Archive normally does not change unread count.
```

This is another benefit of preserving the explicit:

```text
UNREAD → READ → ARCHIVED
```

sequence.

* * *

# 49\. Success HTTP Status

```text
200 OK
```

* * *

# 50\. Success Message

Recommended developer-facing message:

```text
Notification archived successfully
```

Decorator:

```typescript
@SuccessMessage(
  'Notification archived successfully',
)
```

* * *

# 51\. Success Response DTO

Recommended:

```typescript
class ArchiveNotificationResponseDto {
  notificationDeliveryId: string;

  inAppStatus: 'ARCHIVED';

  readAt: string;

  archivedAt: string;
}
```

Because the current transition requires:

```text
READ → ARCHIVED
```

`readAt` should already exist.

* * *

# 52\. Success Response

```json
{
  "httpStatus": 200,
  "message": "Notification archived successfully",
  "traceId": "ea872c1b-ce31-43c5-8592-1bc795122127",
  "data": {
    "notificationDeliveryId":
      "7a25d3fb-a916-480a-81d7-45909cff0510",

    "inAppStatus": "ARCHIVED",

    "readAt":
      "2026-10-03T10:35:00.000Z",

    "archivedAt":
      "2026-10-03T10:55:00.000Z"
  }
}
```

* * *

# 53\. Idempotent Archive Response

Already archived:

```json
{
  "httpStatus": 200,
  "message": "Notification archived successfully",
  "traceId": "ea872c1b-ce31-43c5-8592-1bc795122127",
  "data": {
    "notificationDeliveryId":
      "7a25d3fb-a916-480a-81d7-45909cff0510",

    "inAppStatus": "ARCHIVED",

    "readAt":
      "2026-10-03T10:35:00.000Z",

    "archivedAt":
      "2026-10-03T10:55:00.000Z"
  }
}
```

The original:

```text
archivedAt
```

is preserved.

* * *

# 54\. Not Found Response

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "6001",
  "message": "Notification could not be found",
  "traceId": "ea872c1b-ce31-43c5-8592-1bc795122127",
  "data": []
}
```

* * *

# 55\. Invalid-State Response

Example:

```text
UNREAD
```

or:

```text
DISMISSED
```

response:

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "6002",
  "message": "Notification state does not permit this operation",
  "traceId": "ea872c1b-ce31-43c5-8592-1bc795122127",
  "data": []
}
```

# 55a. Feature Disabled Response

When `NOTIFICATION_IN_APP_ARCHIVE_ENABLED = false`:

```json
{
  "httpStatus": 403,
  "httpError": "Forbidden",
  "appCode": "6003",
  "message": "Notification feature is disabled in this environment",
  "traceId": "ea872c1b-ce31-43c5-8592-1bc795122127",
  "data": []
}
```

* * *

# 56\. Validation Failure

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "ea872c1b-ce31-43c5-8592-1bc795122127",
  "data": [
    "notificationDeliveryId must be a valid UUID"
  ]
}
```

* * *

# 57\. Infrastructure Failures

A known temporary SQL/dependency outage (connection failure, timeout, transient deadlock, exhausted bounded re-read, rate-limit store unreachable) is raised inside the module as the typed, retryable `NotificationTransientFailureError`. Only the HTTP layer of this endpoint maps it to `503 / 6008` (Notification service temporarily unavailable). Internal consumers keep receiving the typed retryable error, never a permanent refusal. `500 / 0000` (Unexpected system failure) is reserved for unexpected, unclassified failures.

* * *

# 58\. Internal vs Public Failure Mapping

| Internal Condition | HTTP | `appCode` | API `message` |
| --- | --- | --- | --- |
| Invalid delivery ID | `400` | `0001` | `Validation failed` |
| Delivery not found | `404` | `6001` | `Notification could not be found` |
| Delivery belongs to another user | `404` | `6001` | `Notification could not be found` |
| Delivery is not `IN_APP` | `404` | `6001` | `Notification could not be found` |
| Delivery is not user-consumable | `404` | `6001` | `Notification could not be found` |
| Outside retention window or no in-app state | `404` | `6001` | `Notification could not be found` |
| Current status = `READ` | `200` | — | Archive succeeds |
| Current status = `ARCHIVED` (with `read_at`) | `200` | — | Idempotent no-op |
| Current status = `ARCHIVED` without `read_at` | `409` | `6002` | `Notification state does not permit this operation` |
| Current status = `UNREAD` | `409` | `6002` | `Notification state does not permit this operation` |
| Current status = `DISMISSED` | `409` | `6002` | `Notification state does not permit this operation` |
| Archive feature disabled | `403` | `6003` | `Notification feature is disabled in this environment` |
| Per-route budget exceeded | `429` | `6009` | `Notification request rate limit exceeded` (with `Retry-After`) |
| Authentication/session invalid | Identity authenticated-session contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) |
| Temporary SQL/dependency outage | `503` | `6008` | `Notification service temporarily unavailable` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` |

* * *

# 59\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | API `message` | `data` |
| --- | --- | --- | --- | --- |
| Request/path validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Archive disabled | `403` | `6003` | `Notification feature is disabled in this environment` | `[]` |
| Notification unavailable / not owned / outside retention | `404` | `6001` | `Notification could not be found` | `[]` |
| Current lifecycle prevents archive | `409` | `6002` | `Notification state does not permit this operation` | `[]` |
| Rate limit exceeded (`Retry-After` header, whole seconds) | `429` | `6009` | `Notification request rate limit exceeded` | `[]` |
| Authentication/session failure | Identity contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) | `[]` |
| Temporarily unavailable | `503` | `6008` | `Notification service temporarily unavailable` | `[]` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` | `[]` |

* * *

# 60\. Frontend Localization Contract

```text
appCode
    → frontend localization / behavior

message
    → developer-facing API description
```

Frontend may map:

```text
6002
```

to action-specific UI wording.

For example:

```text
"This notification cannot be archived in its current state."
```

The API itself remains action-neutral:

```text
Notification state does not permit this operation
```

because the same code is reused across multiple notification lifecycle APIs.

* * *

# 61\. Audit Requirement

Archive publishes no Audit event (3.5.9.0 NI9). `archived_at` and operational telemetry (logs, metrics) are the record. Any future compliance tracking of archive needs a new, separately approved event.

* * *

# 62\. Operational Logging

May include:

```text
userId

notificationDeliveryId

previousStatus

resultingStatus

archivedAt

traceId

result
```

Do not routinely log:

```text
Rendered body

Template variables

OTP

Reset token

Destination snapshot
```

* * *

# 63\. Security Considerations

The API must:

```text
Require Authentication

Derive user from AuthenticatedPrincipal

Enforce ownership

Restrict to IN_APP

Restrict to delivered user-consumable resources

Apply the retention cutoff

Hide another user's resource existence

Enforce archive feature flag

Enforce lifecycle transition

Make retries idempotent

Preserve read timestamp

Never fabricate read_at

Preserve archive timestamp on retries

Use a state-predicate conditional update with one bounded re-read

Send Cache-Control: no-store

Never hard-delete
```

* * *

# 64\. Data Store

```text
SQL
```

Modified:

```text
notification_deliveries
```

Ownership joined through:

```text
notification_recipients
```

No provider interaction occurs.

* * *

# 65\. Utilities / Services Used

Conceptually:

```text
NotificationCommandService

NotificationRepository

AuthenticatedPrincipal

getUtcNow()

getRequestCorrelationId()

isValidUuid()
```

* * *

# 66\. Constants Used

```text
NOTIFICATION_CHANNEL.IN_APP

NOTIFICATION_DELIVERY_STATUS.DELIVERED

NOTIFICATION_IN_APP_STATUS.UNREAD

NOTIFICATION_IN_APP_STATUS.READ

NOTIFICATION_IN_APP_STATUS.ARCHIVED

NOTIFICATION_IN_APP_STATUS.DISMISSED
```

These lifecycle constants are already defined.

* * *

# 67\. Configuration Used

```text
NOTIFICATION_IN_APP_ARCHIVE_ENABLED
```

Current:

```text
true
```

Disabled → `403 / 6003`.

Also relevant:

```text
NOTIFICATION_IN_APP_HARD_DELETE_ENABLED = false

NOTIFICATION_IN_APP_RETENTION_DAYS

NOTIFICATION_API_WRITE_RATE_IP_PER_MINUTE (60)

NOTIFICATION_API_WRITE_RATE_USER_PER_MINUTE (20)
```

* * *

# 68\. Swagger / OpenAPI

Document:

```text
200 Notification Archived

400 Invalid Notification Delivery ID

401 Shared Authentication Failure

403 Archive disabled (6003)

404 Notification Not Available

409 Notification State Conflict

429 Notification request rate limit exceeded (6009, Retry-After)

500 Unexpected system failure (0000)

503 Notification service temporarily unavailable (6008)
```

No request-body schema required.

* * *

# 69\. Example Request

```http
POST /api/v1/notifications/
7a25d3fb-a916-480a-81d7-45909cff0510/archive

Authorization: Bearer <access-token>
x-correlation-id: ea872c1b-ce31-43c5-8592-1bc795122127
```

No body.

* * *

# 70\. Developer Guidelines

## Archive Only Eligible State

Current locked lifecycle:

```text
READ → ARCHIVED
```

* * *

## Do Not Archive Unread Directly

Unless we deliberately revise the lifecycle later.

* * *

## Make Archive Idempotent

```text
ARCHIVED → success
```

without timestamp mutation.

* * *

## Preserve `read_at`

Archive does not erase or replace the historical read time.

* * *

## Preserve `archived_at`

Do not overwrite it on retry.

* * *

## Do Not Convert Dismissed

Never:

```text
DISMISSED → ARCHIVED
```

* * *

## Never Hard Delete

Archive is state mutation, not deletion.

* * *

## Use Conditional Update

Respect:

```text
row_version
```

and current lifecycle state.

* * *

# 71\. API Summary

```text
API:
Archive Notification

HTTP:
POST /api/v1/notifications/{notificationDeliveryId}/archive

Exposure:
PUBLIC

Authentication:
Required

Authorization:
Authenticated self-service

Target:
Current user's IN_APP delivery

Required Delivery Status:
DELIVERED

Normal Transition:
READ → ARCHIVED

Archived Timestamp:
Set once using UTC

Already ARCHIVED:
200 No-Op

UNREAD:
409 / 6002

DISMISSED:
409 / 6002 ARCHIVED without read_at:
409 / 6002 Not Found / Not Owned / Wrong Channel / Outside Retention:
404 / 6001 Validation:
400 / 0001 Archive Disabled:
403 / 6003 Rate Limit:
429 / 6009 Temporary Failure:
503 / 6008 Unexpected Failure:
500 / 0000 Archive Feature:
NOTIFICATION_IN_APP_ARCHIVE_ENABLED Hard Delete:
Never Concurrency:
State-predicate conditional update + one bounded re-read Parent Notification Status:
Unchanged Recipient Status:
Unchanged Audit:
None (3.5.9.0 NI9) Data Store:
SQL
```

* * *

# 72\. Final Principle

Archive Notification follows:

```text
Authenticated User
        ↓
Owned IN_APP Delivery
        ↓
DELIVERED
        ↓
Current In-App State
        │
        ├── READ
        │      ↓
        │   ARCHIVED
        │   archived_at = UTC now
        │
        ├── ARCHIVED
        │      ↓
        │   No-Op Success
        │
        ├── UNREAD
        │      ↓
        │   409 / 6002
        │
        └── DISMISSED
               ↓
            409 / 6002
```

The central rule is:

```text
Archive means retain historically
while removing from the normal active list.

It does not mean delete.
```
