---
pageId: "96960527"
title: "3.5.9.3. Mark Notification Read"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-16T02:01:55.054Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96960527/3.5.9.3.+Mark+Notification+Read"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.3. Mark Notification Read

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved in-app inbox decisions (recorded on 3.5.9.0 Notifications Contract Decisions, NI1–NI11) supersede conflicting text below. Public messages: see the canonical table on 3.5.9.0. Publication does not establish implementation.

|  |
| --- |

# 1\. API Name

Mark Notification Read

* * *

# 2\. Purpose

The Mark Notification Read API explicitly marks one authenticated user's in-app notification as read.

It is responsible for:

```text
Authenticating the caller

Resolving the current authenticated user

Validating notificationDeliveryId

Resolving an owned IN_APP delivery

Preventing access to another user's notification

Validating the current in-app lifecycle state

Transitioning UNREAD → READ

Setting read_at using current UTC

Preserving the notification and delivery history

Returning the updated in-app lifecycle state
```

The endpoint does not:

```text
Delete the notification

Archive the notification

Dismiss the notification

Modify EMAIL delivery state

Modify PUSH delivery state

Change navigation context

Re-render notification content

Change the parent notification status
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
POST /api/v1/notifications/{notificationDeliveryId}/read
```

The data model already recommends this explicit operation.

* * *

# 9\. Path Parameter

```text
notificationDeliveryId
```

identifies the current user's recipient/channel delivery.

The current data model uses:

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

The user may mark only:

```text
Their Own IN_APP Notification
```

as read.

No separate business permission is required in the current design.

* * *

# 12\. Required Permission

```text
None beyond authenticated self-service access
```

Ownership remains mandatory.

* * *

# 13\. Applicable Scope

```text
Current Authenticated User
```

The operation must enforce:

```text
notification_recipients.user_id
    = authenticated user
```

Possession of:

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

Example:

```json
{}
```

or no body.

The only required business input is:

```text
notificationDeliveryId
```

from the route.

* * *

# 16\. Path Parameter Validation

`notificationDeliveryId` must be:

```text
Present

Valid UUID

Correct identifier format
```

Malformed ID:

```text
400 / 0001
```

Example:

```text
/notifications/not-a-uuid/read
```

is a request validation failure rather than a business not-found condition.

* * *

# 17\. Eligible Notification

The requested resource must satisfy:

```text
Delivery belongs to current user

channel = IN_APP

status = DELIVERED

created_at within the retention window (3.5.9.1 §57)

in_app_status is not null

in_app_status permits mark-read operation
```

The data model explicitly requires ownership, `IN_APP` channel, and a valid current transition before setting `READ`.

* * *

# 18\. Initial In-App State

A successfully materialized in-app notification begins as:

```text
status = DELIVERED

in_app_status = UNREAD
```

* * *

# 19\. Normal State Transition

Normal transition:

```text
UNREAD
    ↓
READ
```

Actions:

```text
in_app_status = READ

read_at = current UTC
```

The backend owns this state transition.

* * *

# 20\. Read Timestamp

When:

```text
UNREAD → READ
```

set:

```text
read_at = current UTC
```

using:

```text
SYSUTCDATETIME()
```

or the platform's approved UTC application/database mechanism.

The model requires `read_at` to be populated when the state is `READ`.

* * *

# 21\. Idempotency

This operation should be:

```text
Idempotent in effect
```

If the delivery is already:

```text
READ
```

return:

```text
200 OK
```

without changing:

```text
read_at
```

again.

Example:

```text
First Request:
UNREAD → READ
read_at = 10:05

Second Request:
READ → READ
read_at remains 10:05
```

Do not overwrite the original read timestamp on retries.

* * *

# 22\. Why `READ` Retry Is Success

Clients may retry because of:

```text
Network timeout

Response loss

Mobile connectivity interruption

Duplicate click

Concurrent UI requests
```

Returning an error for an already completed desired state creates unnecessary client complexity.

Therefore:

```text
Already READ
    → successful no-op
```

* * *

# 23\. `ARCHIVED` State

The finalized lifecycle shows:

```text
UNREAD
    ↓
READ
    ↓
ARCHIVED
```

Therefore an `ARCHIVED` notification should already carry:

```text
read_at
```

from its prior `READ` state.

Recommended behavior for:

```text
POST /read
```

against an archived notification:

```text
200 OK
```

as a successful no-op **if** `read_at` is already populated.

Do not transition:

```text
ARCHIVED → READ
```

because that would effectively unarchive the notification.

The response continues to report:

```text
inAppStatus = ARCHIVED
```

while:

An `ARCHIVED` row **with** `read_at` returns `200` as a no-op. It stays `ARCHIVED`, and the stored `readAt` and `archivedAt` are returned unchanged.

An `ARCHIVED` row **without** `read_at` is an inconsistent state. This API never repairs it and never fabricates `read_at`: the request returns `409 / 6002` (Notification state does not permit this operation), and bounded integrity telemetry is emitted (3.5.9.0 NI1, NI2).

```text
readAt
```

remains populated.

* * *

# 24\. Why Archived Can Be Treated as Already Read

Archive is a later lifecycle state than read:

```text
READ → ARCHIVED
```

Therefore:

```text
ARCHIVED
```

implicitly means the read requirement has already been satisfied.

The API's intent:

```text
Ensure this notification is read
```

is already true.

* * *

# 25\. `DISMISSED` State

The current lifecycle also explicitly supports:

```text
UNREAD
    ↓
DISMISSED
```

A dismissed notification may therefore never have been read.

Recommended:

```text
DISMISSED
    → Do not transition to READ
```

because:

```text
READ
```

would destroy the user's deliberate dismissed state.

Return:

```text
409 Conflict
```

with:

```text
6002
```

for an invalid lifecycle operation.

* * *

# 26\. Recommended Allowed-State Matrix

Repeating an achieved action returns the originally stored timestamps; nothing is rewritten.

| Current `in_app_status` | Mark Read Behavior | Result |
| --- | --- | --- |
| `UNREAD` | Transition to `READ` | `200` |
| `READ` | No-op | `200` |
| `ARCHIVED` with existing `read_at` | No-op; preserve `ARCHIVED` | `200` |
| `ARCHIVED` without `read_at` (inconsistent) | Not repaired; `read_at` never fabricated | `409 / 6002` |
| `DISMISSED` | Not permitted | `409 / 6002` |

This preserves the lifecycle already documented rather than inventing:

```text
ARCHIVED → READ

DISMISSED → READ
```

transitions.

* * *

# 27\. Delivery Status Requirement

The underlying delivery must satisfy:

```text
status = DELIVERED
```

The Notification constants define `DELIVERED` for `IN_APP` as successfully materialized and available to the recipient.

A delivery in:

```text
PENDING

PROCESSING

RETRY_PENDING

FAILED

SUPPRESSED

CANCELLED

EXPIRED
```

is not a valid user-readable in-app resource.

* * *

# 28\. Non-IN\_APP Deliveries

If the supplied delivery ID refers to:

```text
EMAIL

PUSH
```

do not return:

```text
Wrong channel
```

or:

```text
Cannot mark email read
```

The public resource is simply:

```text
Not available through this endpoint
```

Return the same:

```text
404 / 6001
```

as an unknown resource.

* * *

# 29\. Ownership Protection

If the delivery belongs to another user:

```text
404 / 6001
```

not:

```text
403
```

Reason:

```text
Do not reveal that another user's notification exists.
```

* * *

# 30\. `6001` Existing Error

The platform error catalogue already defines:

```text
6001
NotificationNotFoundException
HTTP 404
```

and specifically states it is used by:

```text
findOne

markAsRead
```

Therefore use:

```text
6001
```

for resource-unavailable conditions in this API.

* * *

# 31\. Conditions Mapped to `6001`

Map these externally to the same result:

```text
Delivery does not exist

Delivery belongs to another user

Delivery is not IN_APP

Delivery status is not user-consumable

Delivery was removed by retention

Parent notification/resource cannot be exposed
```

Developer-facing message:

```text
Notification could not be found
```

* * *

# 32\. New Lifecycle Conflict Code

Add:

```text
6002
```

Recommended exception:

```text
NotificationStateConflictException
```

HTTP:

```text
409 Conflict
```

Purpose:

```text
Notification exists and belongs to the caller,
but its current in-app lifecycle state does not
permit the requested mutation.
```

* * *

# 33\. `6002` Developer Message

Recommended:

```text
Notification state does not permit this operation
```

The API message remains developer-facing.

Frontend may map:

```text
6002
```

to a localized user-facing message appropriate to the action.

* * *

# 34\. Why `409` Instead of `400`

Example:

```text
Notification is DISMISSED

Request:
Mark Read
```

The request itself is structurally valid.

The conflict exists because:

```text
Current Server Resource State
```

does not permit the operation.

Therefore:

```text
409 Conflict
```

is more appropriate than:

```text
400 Bad Request
```

* * *

# 35\. Processing Flow

```text
Receive Request
        ↓
Read server UTC now once; compute retention cutoff
        ↓
Authenticate User / Session
        ↓
Resolve Current user_id
        ↓
Validate notificationDeliveryId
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
       Validate delivery.status = DELIVERED
           ↓
       Validate created_at >= cutoff and in_app_status not null
       (else 404 / 6001)
           ↓
       Evaluate in_app_status
           ↓
       UNREAD?
           ├── Yes
           │      ↓
           │   READ
           │   read_at = current UTC
           │   (conditional update; if no row is updated,
           │    exactly one re-read, see §38)
           │
           └── No
                  ↓
              READ?
                  → Successful No-Op
                  ↓
              ARCHIVED + read_at?
                  → Successful No-Op
                  ↓
              ARCHIVED without read_at?
                  → 409 / 6002
                  ↓
              DISMISSED?
                  → 409 / 6002
           ↓
       Persist If Changed
           ↓
       Return Current Lifecycle State
```

* * *

# 36\. Repository Lookup Strategy

Prefer one ownership-aware query.

Conceptually:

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

This prevents a separate:

```text
Lookup
+
Ownership disclosure
```

path.

* * *

# 37\. Concurrency

The delivery contains:

```text
row_version
```

as an optimistic concurrency token.

The implementation should protect against concurrent mutations.

Examples:

```text
Device A → Mark Read

Device B → Archive
```

or:

```text
Device A → Mark Read

Device B → Dismiss
```

* * *

# 38\. Recommended Concurrency Strategy

Use a state-predicate conditional update followed by at most one bounded re-read (3.5.9.0 NI4).

Conceptually:

```sql
UPDATE d
SET
    in_app_status = 'READ',
    read_at = :nowUtc,
    updated_at = :nowUtc
FROM notification_deliveries d
JOIN notification_recipients r
  ON r.notification_recipient_id = d.notification_recipient_id
WHERE d.notification_delivery_id = :id
  AND r.user_id = :userId
  AND d.channel = 'IN_APP'
  AND d.status = 'DELIVERED'
  AND d.created_at >= :retentionCutoff
  AND d.in_app_status = 'UNREAD';
```

`:retentionCutoff` and `:nowUtc` come from the request's single `now`, so the lookup and the update use the same cutoff. The state predicate is the compare-and-set token. `row_version` is not required, because only the lifecycle columns change.

If no row is updated, re-read the delivery **exactly once**, using the same predicates as the lookup (§36), and decide:

- target already achieved (`READ`, or `ARCHIVED` with `read_at`) → `200` no-op returning the stored timestamps;

- transition prohibited (`DISMISSED`, or `ARCHIVED` without `read_at`) → `409 / 6002`;

- no longer visible → `404 / 6001`. The usual cause is that an independently running cleanup job, or hard deletion, removed the row between the lookup and the update;

- the re-read fails because of a temporary outage, or still shows `UNREAD` (bound exhausted) → typed `NotificationTransientFailureError` → `503 / 6008` at the HTTP boundary.

Never retry beyond this single re-read, and never overwrite the winning transition.

* * *

# 39\. Concurrent Duplicate Mark-Read

Example:

```text
Request A sees UNREAD

Request B sees UNREAD

A updates to READ

B conditional update fails
```

Request B should re-read current state.

If current state is:

```text
READ
```

return:

```text
200
```

because the desired state has already been reached.

* * *

# 40\. Concurrent Dismiss

Example:

```text
A → Mark Read

B → Dismiss
```

If dismissal wins and final state becomes:

```text
DISMISSED
```

the mark-read request should not overwrite it with:

```text
READ
```

Re-read the final state once (§38) and apply:

```text
409 / 6002
```

after the single re-read.

* * *

# 41\. Current Status Must Never Be Blindly Overwritten

Do not implement:

```sql
UPDATE notification_deliveries
SET in_app_status = 'READ'
WHERE notification_delivery_id = :id;
```

without lifecycle conditions.

That could incorrectly transform:

```text
DISMISSED → READ

ARCHIVED → READ
```

* * *

# 42\. Transaction Boundary

The operation modifies:

```text
one notification_delivery row
```

No multi-entity business transaction is normally required.

Use a single atomic conditional update.

No parent:

```text
notifications.status

notification_recipients.status
```

change is required merely because the user read an in-app notification.

* * *

# 43\. Parent Notification Status

Do not modify:

```text
notifications.status
```

when a user marks an in-app notification read.

Parent notification status represents:

```text
Orchestration / Delivery Processing
```

not user read-state.

The data model explicitly keeps read/archive/dismiss state at the IN\_APP delivery level.

* * *

# 44\. Parent Recipient Status

Likewise, do not modify:

```text
notification_recipients.status
```

for:

```text
UNREAD → READ
```

Recipient status represents notification delivery processing outcome, not user engagement state.

* * *

# 45\. Success HTTP Status

```text
200 OK
```

* * *

# 46\. Success Message

Recommended developer-facing message:

```text
Notification marked as read successfully
```

Decorator:

```typescript
@SuccessMessage(
  'Notification marked as read successfully',
)
```

The same success message may be used for an already-read idempotent retry.

* * *

# 47\. Success Response DTO

Recommended:

```typescript
class MarkNotificationReadResponseDto {
  notificationDeliveryId: string;

  inAppStatus:
    | 'READ'
    | 'ARCHIVED';

  readAt: string;
}
```

Why permit:

```text
ARCHIVED
```

in the response?

Because an archived notification may already satisfy the read condition and is returned as a successful no-op without unarchiving it.

* * *

# 48\. Normal Success Response

```json
{
  "httpStatus": 200,
  "message": "Notification marked as read successfully",
  "traceId": "8e994110-43b0-4bf0-b86b-1bd02be85cf9",
  "data": {
    "notificationDeliveryId":
      "7a25d3fb-a916-480a-81d7-45909cff0510",

    "inAppStatus": "READ",

    "readAt":
      "2026-10-03T10:45:25.000Z"
  }
}
```

* * *

# 49\. Idempotent READ Response

If already read:

```json
{
  "httpStatus": 200,
  "message": "Notification marked as read successfully",
  "traceId": "8e994110-43b0-4bf0-b86b-1bd02be85cf9",
  "data": {
    "notificationDeliveryId":
      "7a25d3fb-a916-480a-81d7-45909cff0510",

    "inAppStatus": "READ",

    "readAt":
      "2026-10-03T10:40:00.000Z"
  }
}
```

Notice:

```text
readAt
```

is the original timestamp.

* * *

# 50\. Archived No-Op Response

If already:

```text
ARCHIVED
```

and previously read:

```json
{
  "httpStatus": 200,
  "message": "Notification marked as read successfully",
  "traceId": "8e994110-43b0-4bf0-b86b-1bd02be85cf9",
  "data": {
    "notificationDeliveryId":
      "7a25d3fb-a916-480a-81d7-45909cff0510",

    "inAppStatus": "ARCHIVED",

    "readAt":
      "2026-10-03T10:30:00.000Z"
  }
}
```

Do not unarchive it.

* * *

# 51\. Not Found Response

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "6001",
  "message": "Notification could not be found",
  "traceId": "8e994110-43b0-4bf0-b86b-1bd02be85cf9",
  "data": []
}
```

The existing catalogue already reserves `6001` for Notification not found.

* * *

# 52\. Invalid-State Response

Recommended:

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "6002",
  "message": "Notification state does not permit this operation",
  "traceId": "8e994110-43b0-4bf0-b86b-1bd02be85cf9",
  "data": []
}
```

Example internal trigger:

```text
in_app_status = DISMISSED
```

* * *

# 53\. Validation Response

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "8e994110-43b0-4bf0-b86b-1bd02be85cf9",
  "data": [
    "notificationDeliveryId must be a valid UUID"
  ]
}
```

* * *

# 54\. Temporary Infrastructure Failure

A known temporary SQL/dependency outage (connection failure, timeout, transient deadlock, exhausted bounded re-read, rate-limit store unreachable) is raised inside the module as the typed, retryable `NotificationTransientFailureError`. Only the HTTP layer of this endpoint maps it to `503 / 6008` (Notification service temporarily unavailable). Internal consumers keep receiving the typed retryable error, never a permanent refusal. `500 / 0000` (Unexpected system failure) is reserved for unexpected, unclassified failures.

# 55\. Internal vs Public Failure Mapping

| Internal Condition | HTTP | `appCode` | API `message` |
| --- | --- | --- | --- |
| `notificationDeliveryId` invalid | `400` | `0001` | `Validation failed` |
| Delivery not found | `404` | `6001` | `Notification could not be found` |
| Delivery belongs to another user | `404` | `6001` | `Notification could not be found` |
| Delivery is not `IN_APP` | `404` | `6001` | `Notification could not be found` |
| Delivery unavailable for user notification center | `404` | `6001` | `Notification could not be found` |
| Outside retention window or no in-app state | `404` | `6001` | `Notification could not be found` |
| `UNREAD` | `200` | — | Transition to `READ` |
| Already `READ` | `200` | — | Successful no-op |
| `ARCHIVED` with `read_at` | `200` | — | Successful no-op; preserve `ARCHIVED` |
| `ARCHIVED` without `read_at` | `409` | `6002` | `Notification state does not permit this operation` |
| `DISMISSED` | `409` | `6002` | `Notification state does not permit this operation` |
| Per-route budget exceeded | `429` | `6009` | `Notification request rate limit exceeded` (with `Retry-After`) |
| Authentication/session invalid | Identity authenticated-session contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) |
| Temporary SQL/dependency outage | `503` | `6008` | `Notification service temporarily unavailable` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` |

* * *

# 56\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | API `message` | `data` |
| --- | --- | --- | --- | --- |
| Path/request validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Notification unavailable / not owned | `404` | `6001` | `Notification could not be found` | `[]` |
| Outside retention window or no in-app state | `404` | `6001` | `Notification could not be found` | `[]` |
| Current notification state conflicts with operation | `409` | `6002` | `Notification state does not permit this operation` | `[]` |
| `ARCHIVED` without `read_at` | `409` | `6002` | `Notification state does not permit this operation` | `[]` |
| Rate limit exceeded (`Retry-After` header, whole seconds) | `429` | `6009` | `Notification request rate limit exceeded` | `[]` |
| Authentication/session failure | Identity contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) | `[]` |
| Temporary SQL/dependency outage | `503` | `6008` | `Notification service temporarily unavailable` | `[]` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` | `[]` |

* * *

# 57\. Error-Code Catalogue Update

`6002` is registered (`NotificationStateConflictException`, HTTP 409). Messages: see the canonical table on 3.5.9.0 Notifications Contract Decisions.

Meaning:

```text
Notification exists and is owned by the caller,
but its current lifecycle state does not permit
the requested user operation.
```

The Notification range is:

```text
6000–6999
```

and `6001` is already assigned.

* * *

# 58\. Frontend Localization Contract

As established:

```text
appCode
    → frontend localization / behavior

message
    → developer-readable API execution description
```

Example:

```text
6002
```

Frontend:

```text
en.json
"6002": "This notification can no longer be updated."

hi.json
"6002": "<Hindi localized equivalent>"
```

The API message itself is not UI copy.

* * *

# 59\. Authentication Errors

Do not create Notification codes for:

```text
Missing Access Token

Expired Access Token

Revoked Session

Expired Session

Invalid Device Security State
```

Use the shared authenticated-session contract.

* * *

# 60\. Audit Requirement

Mark Read publishes no Audit event (3.5.9.0 NI9). The state is kept in `in_app_status` and `read_at`, and operational telemetry (logs, metrics) records the outcome. Any future compliance acknowledgement needs a new, separately approved event.

* * *

# 61\. Operational Logging

May include:

```text
userId

notificationDeliveryId

previousStatus

resultingStatus

readAt

traceId

operation result
```

Do not log:

```text
Rendered notification body unnecessarily

Sensitive token/OTP content

Destination snapshot

Provider secrets
```

* * *

# 62\. Unread Count Impact

A successful:

```text
UNREAD → READ
```

changes the user's unread count.

Since unread count is derived from:

```text
channel = IN_APP

status = DELIVERED

in_app_status = UNREAD
```

the next unread-count query naturally returns one fewer record.

No separate counter-update transaction is required in the current design.

* * *

# 63\. No Counter Table

Do not implement:

```text
notifications_unread_counter
```

solely for this API.

The current design intentionally derives unread count from deliveries.

* * *

# 64\. Multi-Device Behavior

Read state is:

```text
User-Level Backend State
```

not device-specific.

Example:

```text
Mobile
    → marks notification READ

Desktop
    → subsequently lists same notification
    → READ
```

This is intended.

* * *

# 65\. Eventual UI Synchronization

Other active clients may learn the updated state through:

```text
Next API refresh

Query cache invalidation

Future real-time synchronization mechanism
```

No real-time delivery mechanism is required by this endpoint contract.

# 65a. Caching, Session and Rate Limit

Responses carry `Cache-Control: no-store`.

Mark Read is a meaningful user action and renews the session normally (3.5.9.0 NI10).

Notification write budget (3.5.9.0 NI11): **60 requests per minute per IP** (`NOTIFICATION_API_WRITE_RATE_IP_PER_MINUTE`) and **20 requests per minute per user** (`NOTIFICATION_API_WRITE_RATE_USER_PER_MINUTE`). The route has its own counter key in the shared distributed SQL limiter. Exceeding the budget returns `429 / 6009` (Notification request rate limit exceeded) with a `Retry-After` header in whole seconds. If the limiter store is unreachable, the request is never passed unchecked: it returns `503 / 6008` (Notification service temporarily unavailable).

* * *

# 66\. Security Considerations

The API must:

```text
Require Authentication

Derive user from AuthenticatedPrincipal

Validate ownership

Restrict to IN_APP

Restrict to delivered user-consumable records

Hide other-user resource existence

Validate lifecycle transitions

Make duplicate mark-read requests safe

Use concurrency protection

Preserve archived/dismissed semantics

Never change parent orchestration status
```

* * *

# 67\. Data Store

```text
SQL
```

Modified entity:

```text
notification_deliveries
```

Ownership resolved through:

```text
notification_recipients
```

No provider call is involved.

* * *

# 68\. Utilities / Services Used

Conceptually:

```text
NotificationCommandService

NotificationRepository

AuthenticatedPrincipal

getUtcNow()

getRequestCorrelationId()

isValidUuid()
```

No:

```text
Azure ACS Adapter

FCM Adapter

Template Engine
```

is required.

* * *

# 69\. Constants Used

```text
NOTIFICATION_CHANNEL.IN_APP

NOTIFICATION_DELIVERY_STATUS.DELIVERED

NOTIFICATION_IN_APP_STATUS.UNREAD

NOTIFICATION_IN_APP_STATUS.READ

NOTIFICATION_IN_APP_STATUS.ARCHIVED

NOTIFICATION_IN_APP_STATUS.DISMISSED
```

These values are already defined in Notification Code Constants.

* * *

# 70\. Configuration Used

Relevant configuration:

```text
NOTIFICATION_IN_APP_RETENTION_DAYS

NOTIFICATION_API_WRITE_RATE_IP_PER_MINUTE (60)

NOTIFICATION_API_WRITE_RATE_USER_PER_MINUTE (20)
```

Mark Read has no feature switch and is available while notification production or dispatch is disabled. The former `NOTIFICATION_IN_APP_MARK_READ_EXPLICIT_ONLY` key is retired 2026-10-15. The key is no longer read and is absent from validation and `.env.example`. A value left in an environment is ignored and produces one startup warning that names the key, never its value. It never fails startup and never changes behaviour. GET requests never mark a notification read.

* * *

# 71\. Swagger / OpenAPI

Document:

```text
200 Notification Marked Read

400 Invalid Notification Delivery ID

401 Shared Authentication Failure

404 Notification Not Available

409 Notification State Conflict

429 Notification request rate limit exceeded (6009, Retry-After)

500 Unexpected system failure (0000)

503 Notification service temporarily unavailable (6008)
```

No request-body schema is required.

* * *

# 72\. Example Request

```http
POST /api/v1/notifications/
7a25d3fb-a916-480a-81d7-45909cff0510/read

Authorization: Bearer <access-token>
x-correlation-id: 8e994110-43b0-4bf0-b86b-1bd02be85cf9
```

No request body.

* * *

# 73\. Developer Guidelines

## Make Mark-Read Idempotent

```text
READ
    → success
```

not error.

* * *

## Preserve Original `read_at`

Do not overwrite it on retry.

* * *

## Never Revive Dismissed State

Do not perform:

```text
DISMISSED → READ
```

* * *

## Never Unarchive

Do not perform:

```text
ARCHIVED → READ
```

An archived notification already satisfies the read condition if its lifecycle is valid.

* * *

## Hide Ownership

Another user's delivery must look unavailable.

* * *

## Use Conditional Update

Do not blindly write `READ`.

* * *

## Keep Lifecycle at Delivery Level

Do not update:

```text
notification_recipients.status

notifications.status
```

for user read state.

* * *

# 74\. API Summary

```text
API:
Mark Notification Read

HTTP:
POST /api/v1/notifications/{notificationDeliveryId}/read

Exposure:
PUBLIC

Authentication:
Required

Authorization:
Authenticated self-service

Resource:
Current user's IN_APP delivery

Required Delivery Status:
DELIVERED

Normal Transition:
UNREAD → READ

read_at:
Set once using UTC

Already READ:
200 No-Op

ARCHIVED + Previously Read:
200 No-Op
Preserve ARCHIVED

DISMISSED:
409 / 6002 ARCHIVED without read_at:
409 / 6002 Not Found / Not Owned / Wrong Channel:
404 / 6001 Retention:
Outside window → 404 / 6001 Validation:
400 / 0001 Rate Limit:
429 / 6009 Temporary Failure:
503 / 6008 Unexpected Failure:
500 / 0000 Concurrency:
State-predicate conditional update + one bounded re-read Unread Count:
Automatically affected through derived query Parent Notification Status:
Unchanged Recipient Processing Status:
Unchanged Audit:
None (3.5.9.0 NI9) Data Store:
SQL
```

* * *

# 75\. Final Principle

Mark Notification Read follows:

```text
Authenticated User
        ↓
Owned IN_APP Delivery
        ↓
DELIVERED
        ↓
Current Lifecycle State
        │
        ├── UNREAD
        │      ↓
        │   READ
        │   read_at = UTC now
        │
        ├── READ
        │      ↓
        │   No-Op Success
        │
        ├── ARCHIVED + already read
        │      ↓
        │   No-Op Success
        │   Preserve ARCHIVED
        │
        └── DISMISSED
               ↓
            409 / 6002
```

The endpoint guarantees:

```text
Read state is backend-owned

Retries are safe

Ownership is private

Later lifecycle states are not accidentally reversed
```
