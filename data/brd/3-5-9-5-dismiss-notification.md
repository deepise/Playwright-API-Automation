---
pageId: "97091602"
title: "3.5.9.5. Dismiss Notification"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-16T02:02:06.256Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/97091602/3.5.9.5.+Dismiss+Notification"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.5. Dismiss Notification

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved in-app inbox decisions (recorded on 3.5.9.0 Notifications Contract Decisions, NI1–NI11) supersede conflicting text below. Public messages: see the canonical table on 3.5.9.0. Publication does not establish implementation.

|  |
| --- |

# 1\. API Name

Dismiss Notification

* * *

# 2\. Purpose

The Dismiss Notification API allows the authenticated user to explicitly dismiss one of their in-app notifications.

It is responsible for:

```text
Authenticating the caller

Resolving the current authenticated user

Validating notificationDeliveryId

Resolving an owned IN_APP delivery

Preventing access to another user's notification

Validating dismiss functionality is enabled

Validating the current in-app lifecycle state

Transitioning an eligible notification to DISMISSED

Setting dismissed_at using current UTC

Preserving notification history

Returning the resulting lifecycle state
```

This endpoint does not:

```text
Hard-delete the notification

Archive the notification

Mark the notification READ

Delete delivery history

Delete the parent notification

Modify EMAIL or PUSH delivery state

Modify provider history

Change notification content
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
POST /api/v1/notifications/{notificationDeliveryId}/dismiss
```

* * *

# 9\. Path Parameter

```text
notificationDeliveryId
```

identifies the user's recipient/channel delivery.

The underlying `notification_delivery_id` uses:

```text
UNIQUEIDENTIFIER
```

in the current model.

* * *

# 10\. Authentication Requirement

```text
Authenticated Access Token Required
```

The current user must be derived from:

```text
AuthenticatedPrincipal
```

The request must not accept:

```text
userId
```

as an ownership selector.

* * *

# 11\. Authorization Requirement

```text
Authenticated self-service access
```

The caller may dismiss only:

```text
Their Own IN_APP Notification
```

No separate business permission is required under the current design.

* * *

# 12\. Required Permission

```text
None beyond authenticated self-service access
```

Ownership enforcement remains mandatory.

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

No request DTO is required.

* * *

# 16\. Path Parameter Validation

`notificationDeliveryId` must be:

```text
Present

Valid UUID

Correct identifier format
```

Malformed value:

```text
400 / 0001
```

not:

```text
6001
```

* * *

# 17\. Feature Configuration

Dismiss functionality is controlled by:

```text
NOTIFICATION_IN_APP_DISMISS_ENABLED
```

Current configuration:

```text
true
```

across the documented environments.

If `NOTIFICATION_IN_APP_DISMISS_ENABLED = false`, the request is rejected with the existing feature-disabled error:

```text
403 / 6003
NotificationFeatureDisabledException
Notification feature is disabled in this environment
```

The check runs after authentication and path validation and before the lookup. The disabled capability is named only in logs, never in the API message. Internal consumers receive the typed `NOTIFICATION_FEATURE_DISABLED` failure. The switch never hides or changes notifications: List My Notifications, Get My Notification, Get Unread Badge Count and Mark Notification Read stay available (NI3).

* * *

# 18\. Eligible Notification

The requested resource must satisfy:

```text
Delivery belongs to current user

channel = IN_APP

status = DELIVERED

created_at within the retention window
(3.5.9.1 List My Notifications §57)

in_app_status is not null
```

and its current state must permit dismissal.

* * *

# 19\. Dismissed State

Dismiss means:

```text
in_app_status = DISMISSED

dismissed_at = current UTC
```

The data model explicitly defines this behavior.

No physical deletion occurs.

* * *

# 20\. Documented Lifecycle

The current Notification constants show two primary lifecycle paths:

```text
UNREAD
    ↓
READ
    ↓
ARCHIVED
```

or:

```text
UNREAD
    ↓
DISMISSED
```

Therefore the baseline dismiss transition should be:

```text
UNREAD → DISMISSED
```

* * *

# 21\. Recommended State Matrix

| Current `in_app_status` | Dismiss Behavior | Result |
| --- | --- | --- |
| `UNREAD` | Transition to `DISMISSED` | `200` |
| `DISMISSED` | Successful no-op | `200` |
| `READ` | Not permitted | `409 / 6002` |
| `ARCHIVED` (with `read_at`) | Not permitted | `409 / 6002` |
| `ARCHIVED` without `read_at` (inconsistent) | Not repaired; `read_at` never fabricated; bounded integrity telemetry emitted | `409 / 6002` |

This keeps dismissal as the alternate path from:

```text
UNREAD
```

rather than allowing it to overwrite already-read/archive history (NI1, NI2).

Repeating Dismiss returns the original `dismissedAt`. Rows dismissed from `READ` before this rule was approved keep their `read_at`; nothing is rewritten.

* * *

# 22\. Why Dismiss Is Primarily From `UNREAD`

The documented lifecycle specifically models:

```text
UNREAD → DISMISSED
```

as an alternative to:

```text
UNREAD → READ
```

That suggests dismissal means:

```text
User intentionally removes an unread notification
without processing it as read
```

This is semantically distinct from:

```text
READ → ARCHIVED
```

which means:

```text
User processed it and later moved it out of the active list
```

* * *

# 23\. `UNREAD → DISMISSED`

Normal transition:

```text
UNREAD
    ↓
DISMISSED
```

Set:

```text
in_app_status = DISMISSED

dismissed_at = current UTC
```

Leave:

```text
read_at = NULL
```

because the user did not explicitly mark the notification read.

* * *

# 24\. `DISMISSED` Retry

Dismiss should be:

```text
Idempotent in effect
```

If already:

```text
DISMISSED
```

return:

```text
200 OK
```

without modifying:

```text
dismissed_at
```

again.

* * *

# 25\. Preserve Original Dismiss Timestamp

Example:

```text
First Request:
UNREAD → DISMISSED

dismissed_at = 11:10
```

Retry:

```text
DISMISSED → DISMISSED

dismissed_at remains 11:10
```

Do not overwrite the original user-action timestamp.

* * *

# 26\. `READ` State

Recommended:

```text
READ
    → 409 / 6002
```

because once the user has explicitly processed the notification as read, the designed historical path becomes:

```text
READ → ARCHIVED
```

not:

```text
READ → DISMISSED
```

If UX later requires dismissing read notifications, that should be added as an intentional lifecycle change.

* * *

# 27\. `ARCHIVED` State

Do not perform:

```text
ARCHIVED → DISMISSED
```

because archive and dismiss are separate historical meanings.

Return:

```text
409 / 6002
```

* * *

# 28\. Why Archived and Dismissed Stay Separate

The data model explicitly says the frontend may differentiate:

```text
ARCHIVED

vs

DISMISSED
```

later.

Therefore one state must not silently replace the other.

* * *

# 29\. Delivery Status Requirement

The underlying delivery must be:

```text
DELIVERED
```

For `IN_APP`, `DELIVERED` means the notification was successfully materialized and became available to the recipient.

* * *

# 30\. Invalid Delivery States

Do not expose or dismiss internal deliveries in:

```text
PENDING

PROCESSING

RETRY_PENDING

FAILED

SUPPRESSED

CANCELLED

EXPIRED
```

If such an ID is supplied through this public notification-center endpoint:

```text
404 / 6001
```

is appropriate.

* * *

# 31\. Non-IN\_APP Deliveries

If the ID references:

```text
EMAIL

PUSH
```

return:

```text
404 / 6001
```

Do not reveal the internal channel.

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

This protects notification existence.

* * *

# 33\. Not-Found Error

Use:

```text
6001
NotificationNotFoundException
```

HTTP:

```text
404
```

for:

```text
Delivery missing

Not owned

Wrong channel

Not available through notification center

Removed under retention

Outside the retention window (created_at before the cutoff)

No in-app state (in_app_status is null)
```

* * *

# 34\. State Conflict Error

Reuse:

```text
6002
NotificationStateConflictException
```

HTTP:

```text
409
```

for:

```text
READ

ARCHIVED (with or without read_at)
```

when attempting dismissal.

A disabled dismiss feature is `403 / 6003` (Notification feature is disabled in this environment), not `6002`.

Developer-facing message:

```text
Notification state does not permit this operation
```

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
Check Dismiss Feature Enabled
    └── Disabled → 403 / 6003
        ↓
Read server UTC now once;
compute retention cutoff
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
       Validate created_at >= cutoff
       and in_app_status not null
       (else 404 / 6001)
           ↓
       Evaluate in_app_status
           ↓
       UNREAD?
           ├── Yes
           │      ↓
           │   Conditional update to DISMISSED
           │   dismissed_at = UTC now
           │   (no row updated → one bounded re-read, §38)
           │
           └── No
                  ↓
              DISMISSED?
                  → Successful No-Op
                  ↓
              READ?
                  → 409 / 6002
                  ↓
              ARCHIVED (with or without read_at)?
                  → 409 / 6002
           ↓
       Persist If Changed
           ↓
       Return Current State
```

* * *

# 36\. Repository Lookup

Prefer ownership-aware lookup:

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

The model includes:

```text
row_version
```

for optimistic concurrency.

Concurrency matters for:

```text
Dismiss vs Mark Read

Dismiss vs Archive

Dismiss from two devices
```

* * *

# 38\. Conditional Update

Conceptually:

```sql
UPDATE d
SET
    in_app_status = 'DISMISSED',
    dismissed_at = :nowUtc,
    updated_at = :nowUtc
FROM notification_deliveries d
JOIN notification_recipients r
  ON r.notification_recipient_id =
     d.notification_recipient_id
WHERE d.notification_delivery_id = :id
  AND r.user_id = :authenticatedUserId
  AND d.channel = 'IN_APP'
  AND d.status = 'DELIVERED'
  AND d.created_at >= :retentionCutoff
  AND d.in_app_status = 'UNREAD';
```

`:retentionCutoff` and `:nowUtc` come from the request's single `now`, so the lookup and the update use the same cutoff. The state predicate is the compare-and-set token. `row_version` is not required, because only the lifecycle columns change (NI4).

If no row is updated, re-read the delivery exactly once, using the same predicates as the lookup (§36), and decide:

- `DISMISSED` (target already achieved) → `200` no-op returning the stored `dismissedAt`;

- `READ`, or `ARCHIVED` with or without `read_at` (transition prohibited) → `409 / 6002`;

- no longer visible → `404 / 6001`. The usual cause is that an independently running cleanup job, or hard deletion, removed the row between the lookup and the update;

- the re-read fails because of a temporary outage, or still shows `UNREAD` (bound exhausted) → typed `NotificationTransientFailureError` → `503 / 6008` at the HTTP boundary.

Never retry beyond this single re-read, and never overwrite the winning transition.

* * *

# 39\. Concurrent Duplicate Dismiss

Example:

```text
Request A sees UNREAD

Request B sees UNREAD

A commits DISMISSED

B's conditional update matches no row
```

B's single re-read sees:

```text
DISMISSED
```

and returns:

```text
200
```

as an idempotent no-op with A's `dismissedAt`.

* * *

# 40\. Concurrent Mark Read

Example:

```text
A → Dismiss

B → Mark Read
```

If dismiss wins:

```text
DISMISSED
```

the mark-read request must not overwrite it.

If mark-read wins:

```text
READ
```

the dismiss request must return:

```text
409 / 6002
```

under the current lifecycle.

* * *

# 41\. Never Blindly Overwrite

Do not perform:

```sql
UPDATE ...
SET in_app_status = 'DISMISSED'
WHERE notification_delivery_id = :id;
```

without state/concurrency conditions.

That could cause:

```text
READ → DISMISSED

ARCHIVED → DISMISSED
```

incorrectly.

* * *

# 42\. Transaction Boundary

The operation modifies:

```text
one notification_delivery row
```

A single atomic conditional update is sufficient.

No parent notification mutation is needed.

* * *

# 43\. Parent Notification Status

Do not modify:

```text
notifications.status
```

when a user dismisses an in-app notification.

The parent status reflects:

```text
Notification Orchestration / Delivery Processing
```

not user engagement state.

* * *

# 44\. Recipient Processing Status

Do not modify:

```text
notification_recipients.status
```

for dismissal.

Recipient processing has already completed.

* * *

# 45\. Hard Delete

Dismiss does not physically delete:

```text
notification_delivery

notification_recipient

notification
```

The current config explicitly sets:

```text
NOTIFICATION_IN_APP_HARD_DELETE_ENABLED = false
```

* * *

# 46\. Default List Impact

The default List My Notifications API excludes:

```text
DISMISSED
```

Therefore after dismissal:

```text
Notification disappears from the default active list
```

while remaining historically retained.

* * *

# 47\. Unread Count Impact

Because the normal transition is:

```text
UNREAD → DISMISSED
```

dismissal reduces the unread count by one.

Unread count is derived from:

```text
channel = IN_APP

status = DELIVERED

in_app_status = UNREAD
```

No separate unread-counter mutation is required.

* * *

# 48\. No Read Timestamp on Dismiss

For:

```text
UNREAD → DISMISSED
```

do not set:

```text
read_at
```

Dismissal and reading are intentionally different user actions.

The resulting state should normally be:

```text
in_app_status = DISMISSED

read_at = NULL

dismissed_at = <UTC timestamp>
```

* * *

# 49\. Timestamp Consistency

The delivery model requires:

```text
in_app_status = DISMISSED
    → dismissed_at IS NOT NULL
```

The API must not persist:

```text
DISMISSED + dismissed_at NULL
```

* * *

# 50\. Success HTTP Status

```text
200 OK
```

* * *

# 51\. Success Message

Recommended developer-facing message:

```text
Notification dismissed successfully
```

Decorator:

```typescript
@SuccessMessage(
  'Notification dismissed successfully',
)
```

* * *

# 52\. Success Response DTO

Recommended:

```typescript
class DismissNotificationResponseDto {
  notificationDeliveryId: string;

  inAppStatus: 'DISMISSED';

  dismissedAt: string;
}
```

No:

```text
readAt
```

is required for the normal dismissal path.

* * *

# 53\. Success Response

```json
{
  "httpStatus": 200,
  "message": "Notification dismissed successfully",
  "traceId": "9bc2f347-9324-47f1-a793-1a747ed3cb91",
  "data": {
    "notificationDeliveryId":
      "7a25d3fb-a916-480a-81d7-45909cff0510",

    "inAppStatus": "DISMISSED",

    "dismissedAt":
      "2026-10-03T11:10:00.000Z"
  }
}
```

* * *

# 54\. Idempotent Dismiss Response

Already dismissed:

```json
{
  "httpStatus": 200,
  "message": "Notification dismissed successfully",
  "traceId": "9bc2f347-9324-47f1-a793-1a747ed3cb91",
  "data": {
    "notificationDeliveryId":
      "7a25d3fb-a916-480a-81d7-45909cff0510",

    "inAppStatus": "DISMISSED",

    "dismissedAt":
      "2026-10-03T11:10:00.000Z"
  }
}
```

Original timestamp remains unchanged.

* * *

# 55\. Not Found Response

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "6001",
  "message": "Notification could not be found",
  "traceId": "9bc2f347-9324-47f1-a793-1a747ed3cb91",
  "data": []
}
```

* * *

# 56\. State Conflict Response

For:

For:

```text
READ

ARCHIVED (with or without read_at)
```

the response is:

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "6002",
  "message": "Notification state does not permit this operation",
  "traceId": "9bc2f347-9324-47f1-a793-1a747ed3cb91",
  "data": []
}
```

# 56a. Feature Disabled Response

When `NOTIFICATION_IN_APP_DISMISS_ENABLED = false`:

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

```text
READ

ARCHIVED
```

or disabled dismissal:

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "6002",
  "message": "Notification state does not permit this operation",
  "traceId": "9bc2f347-9324-47f1-a793-1a747ed3cb91",
  "data": []
}
```

* * *

# 57\. Validation Response

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "9bc2f347-9324-47f1-a793-1a747ed3cb91",
  "data": [
    "notificationDeliveryId must be a valid UUID"
  ]
}
```

# 57a. Temporary Infrastructure Failure

A known temporary SQL/dependency outage (connection failure, timeout, transient deadlock, exhausted bounded re-read, rate-limit store unreachable) is raised inside the module as the typed, retryable `NotificationTransientFailureError`. Only the HTTP layer of this endpoint maps it to `503 / 6008` (Notification service temporarily unavailable). Internal consumers keep receiving the typed retryable error, never a permanent refusal. `500 / 0000` (Unexpected system failure) is reserved for unexpected, unclassified failures.

```json
{
  "httpStatus": 503,
  "httpError": "Service Unavailable",
  "appCode": "6008",
  "message": "Notification service temporarily unavailable",
  "traceId": "9bc2f347-9324-47f1-a793-1a747ed3cb91",
  "data": []
}
```

* * *

# 58\. Internal vs Public Failure Mapping

| Internal Condition | HTTP | `appCode` | API `message` |
| --- | --- | --- | --- |
| Invalid delivery ID | `400` | `0001` | `Validation failed` |
| Delivery not found | `404` | `6001` | `Notification could not be found` |
| Delivery belongs to another user | `404` | `6001` | `Notification could not be found` |
| Delivery not `IN_APP` | `404` | `6001` | `Notification could not be found` |
| Delivery not user-consumable | `404` | `6001` | `Notification could not be found` |
| Outside the retention window or no in-app state (`in_app_status` null) | `404` | `6001` | `Notification could not be found` |
| Current state = `UNREAD` | `200` | — | Dismiss succeeds |
| Current state = `DISMISSED` | `200` | — | Idempotent no-op (original `dismissedAt`) |
| Current state = `READ` | `409` | `6002` | `Notification state does not permit this operation` |
| Current state = `ARCHIVED` | `409` | `6002` | `Notification state does not permit this operation` |
| Current state = `ARCHIVED` without `read_at` (inconsistent) | `409` | `6002` | `Notification state does not permit this operation` |
| Dismiss feature disabled | `403` | `6003` | `Notification feature is disabled in this environment` |
| Per-route budget exceeded | `429` | `6009` | `Notification request rate limit exceeded` (with `Retry-After`) |
| Authentication/session invalid | Identity authenticated-session contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) |
| Temporary SQL/dependency outage, exhausted bounded re-read, or rate-limit store unreachable | `503` | `6008` | `Notification service temporarily unavailable` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` |

* * *

# 59\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | API `message` | `data` |
| --- | --- | --- | --- | --- |
| Request/path validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Notification unavailable / not owned / outside retention | `404` | `6001` | `Notification could not be found` | `[]` |
| Current lifecycle prevents dismissal | `409` | `6002` | `Notification state does not permit this operation` | `[]` |
| Dismiss disabled | `403` | `6003` | `Notification feature is disabled in this environment` | `[]` |
| Rate limit exceeded (`Retry-After` header) | `429` | `6009` | `Notification request rate limit exceeded` | `[]` |
| Authentication/session failure | Identity contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) | `[]` |
| Temporarily unavailable | `503` | `6008` | `Notification service temporarily unavailable` | `[]` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` | `[]` |

* * *

# 60\. Frontend Localization Contract

As established platform-wide:

```text
appCode
    → frontend behavior/localization key

message
    → developer-facing API description
```

Frontend may map:

```text
6002
```

to wording such as:

```text
"This notification cannot be dismissed in its current state."
```

while the API remains generically:

```text
Notification state does not permit this operation
```

* * *

# 61\. Audit Requirement

Dismiss publishes no Audit event (NI9).

```text
Dismiss
    → operational notification state only
```

`dismissed_at` and operational telemetry (logs, metrics) are the record. Any future compliance acknowledgement needs a new, separately approved event.

* * *

# 62\. Operational Logging

May include:

```text
userId

notificationDeliveryId

previousStatus

resultingStatus

dismissedAt

traceId

operation result
```

Do not routinely log:

```text
Rendered notification body

Template variables

OTP

Reset token

Provider secret
```

* * *

# 63\. Security Considerations

The API must:

```text
Require Authentication

Derive user from AuthenticatedPrincipal

Enforce delivery ownership

Restrict to IN_APP

Restrict to DELIVERED user-facing resources

Apply the retention cutoff

Hide another user's notification existence

Enforce dismiss feature configuration

Enforce lifecycle transitions

Make retries idempotent

Preserve dismissed_at on retry

Use a state-predicate conditional update with one bounded re-read

Never fabricate read_at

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

Ownership resolved through:

```text
notification_recipients
```

No external provider interaction is required.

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

These values are already defined in Notification Code Constants.

* * *

# 67\. Configuration Used

```text
NOTIFICATION_IN_APP_DISMISS_ENABLED
```

Current:

```text
true
```

Disabled → `403 / 6003` (Notification feature is disabled in this environment).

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
200 Notification Dismissed

400 Invalid Notification Delivery ID

401 Shared Authentication Failure

403 Dismiss disabled (6003)

404 Notification Not Available

409 Notification State Conflict

429 Notification request rate limit exceeded (6009, Retry-After)

500 Unexpected system failure (0000)

503 Notification service temporarily unavailable (6008)
```

No request body schema is required.

* * *

# 69\. Example Request

```http
POST /api/v1/notifications/
7a25d3fb-a916-480a-81d7-45909cff0510/dismiss

Authorization: Bearer <access-token>
x-correlation-id: 9bc2f347-9324-47f1-a793-1a747ed3cb91
```

No request body.

* * *

# 70\. Developer Guidelines

## Dismiss Only Eligible State

Current locked lifecycle:

```text
UNREAD → DISMISSED
```

* * *

## Do Not Mark Dismissed as Read

For normal dismissal:

```text
read_at stays NULL
```

* * *

## Make Dismiss Idempotent

```text
DISMISSED → success
```

without changing `dismissed_at`.

* * *

## Do Not Convert Read Notification

Do not perform:

```text
READ → DISMISSED
```

under the current lifecycle.

* * *

## Do Not Convert Archived Notification

Do not perform:

```text
ARCHIVED → DISMISSED
```

* * *

## Never Hard Delete

Dismiss is a lifecycle state, not physical deletion.

* * *

## Use Conditional Update

Respect the current state:

```text
in_app_status = 'UNREAD'
```

as the compare-and-set predicate, together with ownership, channel, delivery status and the retention cutoff. If no row is updated, re-read exactly once (§38). Never overwrite the winning transition.

* * *

# 71\. API Summary

```text
API:
Dismiss Notification

HTTP:
POST /api/v1/notifications/{notificationDeliveryId}/dismiss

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
UNREAD → DISMISSED

dismissed_at:
Set once using UTC

Already DISMISSED:
200 No-Op

READ:
409 / 6002

ARCHIVED:
409 / 6002

ARCHIVED without read_at:
409 / 6002 Not Found / Not Owned / Wrong Channel / Outside Retention:
404 / 6001 Validation:
400 / 0001 Dismiss Disabled:
403 / 6003 Rate Limit:
429 / 6009 (Retry-After) Temporary Failure:
503 / 6008 Unexpected Failure:
500 / 0000 Dismiss Feature:
NOTIFICATION_IN_APP_DISMISS_ENABLED Retention:
Outside window → 404 / 6001 Caching:
no-store Hard Delete:
Never Concurrency:
State-predicate conditional update + one bounded re-read Unread Count:
Decreases naturally Parent Notification Status:
Unchanged Recipient Status:
Unchanged Audit:
None

Data Store:
SQL
```

* * *

# 72\. Final Principle

Dismiss Notification follows:

```text
Authenticated User
        ↓
Owned IN_APP Delivery
        ↓
DELIVERED
        ↓
Current In-App State
        │
        ├── UNREAD
        │      ↓
        │   DISMISSED
        │   dismissed_at = UTC now
        │
        ├── DISMISSED
        │      ↓
        │   No-Op Success
        │
        ├── READ
        │      ↓
        │   409 / 6002
        │
        └── ARCHIVED
               ↓
            409 / 6002
```

The central distinction is:

```text
DISMISS
    → remove an unread notification
      without treating it as processed/read

ARCHIVE
    → retain a previously read notification
      outside the normal active list
```
