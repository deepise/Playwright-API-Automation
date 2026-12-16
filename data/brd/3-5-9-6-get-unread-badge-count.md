---
pageId: "96731162"
title: "3.5.9.6. Get Unread Badge Count"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-16T02:02:11.786Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96731162/3.5.9.6.+Get+Unread+Badge+Count"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.6. Get Unread Badge Count

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved in-app inbox decisions (recorded on 3.5.9.0 Notifications Contract Decisions, NI1–NI11) supersede conflicting text below. Public messages: see the canonical table on 3.5.9.0. Publication does not establish implementation.

|  |
| --- |

# 1\. API Name

Get Unread Badge Count

* * *

# 2\. Purpose

The Get Unread Badge Count API returns the number of unread in-app notifications currently available to the authenticated user.

It is primarily used by frontend applications to render notification indicators such as:

```text
Header Notification Badge

Navigation Badge

Mobile Notification-Center Badge

Unread Indicator
```

It is responsible for:

```text
Authenticating the caller

Resolving the current authenticated user

Counting only notifications belonging to that user

Restricting the count to IN_APP deliveries

Restricting the count to successfully materialized deliveries

Counting only UNREAD lifecycle state

Returning the exact backend-authoritative unread count
```

It does not:

```text
Return notification records

Mark notifications as read

Archive notifications

Dismiss notifications

Count EMAIL notifications

Count PUSH notifications

Count failed or pending deliveries

Maintain a separate unread-counter record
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
GET
```

* * *

# 8\. Endpoint

```text
GET /api/v1/notifications/unread-count
```

* * *

# 9\. Authentication Requirement

```text
Authenticated Access Token Required
```

The backend derives the current user from:

```text
AuthenticatedPrincipal
```

The frontend must not provide:

```text
userId

recipientId

tenantId
```

to determine whose count is returned.

* * *

# 10\. Authorization Requirement

```text
Authenticated self-service access
```

The endpoint returns only:

```text
Current User's Own Unread Count
```

No separate business permission is required in the current design.

* * *

# 11\. Required Permission

```text
None beyond authenticated self-service access
```

Ownership is implicit because the query is constructed using the authenticated user's ID.

* * *

# 12\. Applicable Scope

```text
Current Authenticated User
```

The endpoint does not expose cross-user or tenant-wide unread counts.

* * *

# 13\. Request Headers

Required:

```text
Authorization: Bearer <access-token>
```

Standard:

```text
x-correlation-id
```

* * *

# 14\. Request Body

```text
None
```

* * *

# 15\. Query Parameters

```text
None
```

The endpoint intentionally returns one simple count:

```text
All Current Unread IN_APP Notifications
```

for the current user.

Do not add:

```text
category

notificationType

dateRange

tenantId
```

unless a future UI requirement explicitly requires filtered badge counts.

* * *

# 16\. Unread Definition

A notification contributes to the unread badge count only when all of the following are true:

```text
notification_recipients.user_id
    = authenticated user

notification_deliveries.channel
    = IN_APP

notification_deliveries.status
    = DELIVERED

notification_deliveries.in_app_status
    = UNREAD

notification_deliveries.created_at
    >= cutoff
```

This exact derivation is already defined in the Notification Deliveries data model.

The cutoff is the read-time retention window of 3.5.9.1 List My Notifications §57, computed from one server UTC `now` per request (NI6).

* * *

# 17\. Why `channel = IN_APP`

The unread badge represents:

```text
In-Application Notification Center State
```

It does not represent whether a user opened:

```text
EMAIL

PUSH
```

messages.

EMAIL and PUSH `DELIVERED` states describe provider/channel delivery success, not human read state. The Notification constants explicitly distinguish this from the `IN_APP` lifecycle.

* * *

# 18\. Why `status = DELIVERED`

For IN\_APP:

```text
DELIVERED
```

means:

```text
Notification was successfully materialized
and became available to the recipient
```

A delivery that remains:

```text
PENDING

PROCESSING

RETRY_PENDING

FAILED

SUPPRESSED

CANCELLED

EXPIRED
```

must not contribute to the user-facing unread badge.

* * *

# 19\. Why `in_app_status = UNREAD`

The in-app lifecycle defines:

```text
UNREAD
READ
ARCHIVED
DISMISSED
```

Only:

```text
UNREAD
```

counts toward the badge.

Therefore:

```text
READ
    → excluded

ARCHIVED
    → excluded

DISMISSED
    → excluded
```

* * *

# 20\. Source of Truth

The authoritative source is:

```text
notification_deliveries
```

joined to:

```text
notification_recipients
```

for user ownership.

Do not use:

```text
Frontend Local Count

Browser Local Storage

Cached Push Badge Count

notification_recipients.status

notifications.status
```

as the authoritative unread count.

* * *

# 21\. No Counter Table

The current data model deliberately avoids introducing a separate:

```text
notification_unread_counts
```

or equivalent counter table.

Unread count is derived directly from current delivery state.

This avoids consistency problems such as:

```text
Delivery marked READ
but counter not decremented

Notification dismissed
but counter remains unchanged

Worker creates notification
but counter update fails
```

* * *

# 22\. Processing Flow

```text
Receive Request
        ↓
Authenticate User / Session
        ↓
Resolve Authenticated user_id
        ↓
Read server UTC now once;
compute retention cutoff
        ↓
Query notification_recipients
for current user
        ↓
Join notification_deliveries
        ↓
Filter:
channel = IN_APP
        ↓
Filter:
status = DELIVERED
        ↓
Filter:
in_app_status = UNREAD
        ↓
Filter:
created_at >= cutoff
        ↓
COUNT matching deliveries
        ↓
Return unreadCount
```

* * *

# 23\. Repository Query

Conceptually:

```sql
SELECT COUNT_BIG(*)
FROM notification_deliveries d
INNER JOIN notification_recipients r
    ON r.notification_recipient_id =
       d.notification_recipient_id
WHERE r.user_id = :authenticatedUserId
  AND d.channel = 'IN_APP'
  AND d.status = 'DELIVERED'
  AND d.in_app_status = 'UNREAD'
  AND d.created_at >= :retentionCutoff;
```

Depending on expected data volume:

```text
COUNT(*)
```

may also be sufficient.

The exact SQL/ORM implementation may differ.

* * *

# 24\. Why Join Through `notification_recipients`

`notification_deliveries` identifies:

```text
Recipient
+
Channel
```

but user ownership is established through:

```text
notification_recipients.user_id
```

The data model explicitly notes that the user notification-center query must join/filter through `notification_recipients.user_id`.

* * *

# 25\. Index Consideration

The existing delivery model recommends:

```sql
CREATE INDEX IX_notification_deliveries_channel_in_app_status
ON notification_deliveries(
    channel,
    in_app_status,
    created_at
);
```

and separately notes that actual user notification queries also filter through:

```text
notification_recipients.user_id
```

Therefore implementation should verify that:

```text
notification_recipients.user_id
```

has an appropriate supporting index.

This endpoint is likely to be called frequently and should be optimized accordingly.

* * *

# 26\. Feature Configuration

The unread count has no feature switch (NI3). It is available while notification production or dispatch is disabled (`NOTIFICATION_ENABLED`, `NOTIFICATION_PROCESSING_ENABLED`, `NOTIFICATION_IN_APP_ENABLED`).

`NOTIFICATION_IN_APP_UNREAD_COUNT_ENABLED`: Retired 2026-10-15. The key is no longer read and is absent from validation and `.env.example`. A value left in an environment is ignored and produces one startup warning that names the key, never its value. It never fails startup and never changes behaviour.

* * *

# 27\. Disabled Feature Behavior

Not applicable: the count has no disable switch and never returns `403 / 6003`. A future badge gate would need a new approved decision.

* * *

# 28\. Success Response DTO

Recommended:

```typescript
class UnreadNotificationCountResponseDto {
  unreadCount: number;
}
```

* * *

# 29\. Why Return Exact Count

The backend should return the exact count:

```text
0

1

7

99

437
```

Do not return display formatting such as:

```text
99+
```

That is a frontend presentation concern.

Example:

```text
API:
unreadCount = 143

Frontend Badge:
99+
```

The backend remains numerically accurate.

* * *

# 30\. Why `hasUnread` Is Not Required

We could return:

```json
{
  "unreadCount": 5,
  "hasUnread": true
}
```

but:

```text
hasUnread = unreadCount > 0
```

is completely derivable.

Therefore the recommended minimal DTO is:

```json
{
  "unreadCount": 5
}
```

No redundant boolean is required.

* * *

# 31\. Zero Count

If the user has no unread notifications:

```text
unreadCount = 0
```

This is a normal successful result.

Do not return:

```text
404

204
```

* * *

# 32\. Success HTTP Status

```text
200 OK
```

* * *

# 33\. Success Message

Recommended developer-facing message:

```text
Unread notification count retrieved successfully
```

Decorator:

```typescript
@SuccessMessage(
  'Unread notification count retrieved successfully',
)
```

* * *

# 34\. Success Response

Example with unread notifications:

```json
{
  "httpStatus": 200,
  "message": "Unread notification count retrieved successfully",
  "traceId": "3c91a216-bd09-4eab-aef2-f72296891de3",
  "data": {
    "unreadCount": 7
  }
}
```

* * *

# 35\. Zero-Count Response

```json
{
  "httpStatus": 200,
  "message": "Unread notification count retrieved successfully",
  "traceId": "3c91a216-bd09-4eab-aef2-f72296891de3",
  "data": {
    "unreadCount": 0
  }
}
```

* * *

# 36\. No Pagination

This endpoint returns:

```text
One Aggregate Value
```

Therefore do not include:

```text
page

limit

meta
```

The response is a standard single-object success envelope.

* * *

# 37\. Effect of Mark Notification Read

When:

```text
UNREAD → READ
```

the delivery no longer satisfies:

```text
in_app_status = UNREAD
```

Therefore the next count naturally decreases.

Example:

```text
Before:
7

Mark one notification READ

After:
6
```

No explicit counter decrement operation is required.

* * *

# 38\. Effect of Dismiss Notification

The current dismiss lifecycle is:

```text
UNREAD → DISMISSED
```

Therefore dismissal also removes the delivery from unread count.

Example:

```text
Before:
7

Dismiss one UNREAD notification

After:
6
```

No separate counter update is required.

* * *

# 39\. Effect of Archive Notification

The current archive lifecycle is:

```text
READ → ARCHIVED
```

Therefore a normally archived notification was already excluded from unread count before archive.

Archive should generally not change:

```text
unreadCount
```

under the current lifecycle.

* * *

# 40\. New Notification Delivery

When an IN\_APP notification is successfully materialized:

```text
status = DELIVERED

in_app_status = UNREAD
```

it automatically becomes part of the count.

No separate counter increment operation is required.

* * *

# 41\. Multi-Device Behavior

Unread count is:

```text
User-Level Backend State
```

not:

```text
Device-Level State
```

Example:

```text
Desktop
    → unread count = 5

Mobile marks one notification READ

Desktop refreshes badge

Result:
    → unread count = 4
```

This is intended.

* * *

# 42\. Concurrent Changes

Because notifications may be:

```text
Created

Read

Dismissed
```

while the count query is executing, the result represents:

```text
Unread Count At Query Time
```

No stronger snapshot guarantee is required.

* * *

# 43\. Consistency Expectation

The endpoint should provide normal relational database consistency.

It does not need a:

```text
Distributed Lock

Counter Transaction

Serialized Notification Center Snapshot
```

The next request may legitimately return a different value.

* * *

# 44\. Caching

Every response is sent with:

```text
Cache-Control: no-store
```

because the result is user-specific.

A frontend may briefly cache:

```text
unreadCount
```

using user-scoped query caching.

Recommended frontend invalidation/re-fetch triggers include:

```text
Notification Marked READ

Notification DISMISSED

New In-App Notification Received

User Login

Notification Center Refresh
```

* * *

# 45\. Server-Side Caching

At the expected platform scale, deriving the count from indexed SQL records is sufficient.

Do not introduce:

```text
Redis Unread Counter

Distributed Counter

Materialized Counter Table
```

without evidence that direct counting has become a performance problem.

The current data model intentionally chooses derived counting initially.

* * *

# 46\. Response Count Type

Application representation:

```text
number
```

Database count should be converted safely to the application's supported integer type.

Expected per-user notification volumes are far below JavaScript's safe integer range.

* * *

# 47\. Error-Code Requirement

This endpoint has no normal Notification-domain business failure such as:

```text
Notification Not Found

Notification State Conflict
```

because it operates on an aggregate over the authenticated user's collection.

Therefore it does **not** use:

```text
6001

6002
```

It may return `503 / 6008` (Notification service temporarily unavailable) and `429 / 6009` (Notification request rate limit exceeded), never `404`, `409` or `6003`.

during normal operation.

* * *

# 48\. Validation Errors

Because this endpoint has:

```text
No Path Parameter

No Request Body

No Query Parameters
```

there is normally no endpoint-specific:

```text
400 / 0001
```

validation scenario.

Global HTTP parsing/transport validation may still apply according to platform infrastructure.

* * *

# 49\. Authentication Failures

Use the shared Identity/session-validation contract for:

```text
Access Token Missing

Access Token Invalid

Access Token Expired

Session Expired

Session Revoked

Device Security State Invalid
```

Do not create a Notification-specific appCode.

* * *

# 50\. Infrastructure Failure

A known temporary SQL/dependency outage (connection failure, timeout, transient deadlock, exhausted bounded re-read, rate-limit store unreachable) is raised inside the module as the typed, retryable `NotificationTransientFailureError`. Only the HTTP layer of this endpoint maps it to `503 / 6008` (Notification service temporarily unavailable). Internal consumers keep receiving the typed retryable error, never a permanent refusal. `500 / 0000` (Unexpected system failure) is reserved for unexpected, unclassified failures.

`6003` is the feature-disabled code and is never returned here.

* * *

# 51\. Internal vs Public Failure Mapping

| Internal Condition | HTTP | `appCode` | API `message` |
| --- | --- | --- | --- |
| User has zero unread notifications | `200` | — | `Unread notification count retrieved successfully` |
| User has one or more unread notifications | `200` | — | `Unread notification count retrieved successfully` |
| Authentication/session invalid | Identity authenticated-session contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) |
| Per-route budget exceeded | `429` | `6009` | `Notification request rate limit exceeded` (with `Retry-After`) |
| Temporary SQL/dependency outage or rate-limit store unreachable | `503` | `6008` | `Notification service temporarily unavailable` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` |

* * *

# 52\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | API `message` | `data` |
| --- | --- | --- | --- | --- |
| Authentication/session failure | Identity contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) | `[]` |
| Rate limit exceeded (`Retry-After` header) | `429` | `6009` | `Notification request rate limit exceeded` | `[]` |
| Temporarily unavailable | `503` | `6008` | `Notification service temporarily unavailable` | `[]` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` | `[]` |

There is deliberately no `404`, `409` or `6003` for this operation. `6008` covers temporary unavailability and `6009` the rate limit.

* * *

# 53\. Frontend Localization Contract

As established platform-wide:

```text
appCode
    → frontend error handling / localization

message
    → developer-facing API execution description
```

Since a successful response has no:

```text
appCode
```

the frontend owns any presentation text independently.

The badge itself usually displays only:

```text
unreadCount
```

rather than a localized success message.

* * *

# 54\. Rate Limiting

Notification read budget for this route: 120 per minute per IP (`NOTIFICATION_API_READ_RATE_IP_PER_MINUTE`) and 60 per minute per user (`NOTIFICATION_API_READ_RATE_USER_PER_MINUTE`), with its own counter key in the shared distributed SQL limiter across all instances (NI11).

Exceeding it returns `429 / 6009` (Notification request rate limit exceeded) with `Retry-After` in whole seconds. If the limiter store is unreachable, the request returns `503 / 6008` (Notification service temporarily unavailable) and never passes unchecked.

The frontend refresh cadence must stay well inside the per-user budget (for example at least 30 seconds apart, plus refreshes triggered by application focus or by notification mutations).

* * *

# 55\. Polling Consideration

Frontend may call this endpoint periodically to refresh the badge.

Recommended behavior should avoid excessive polling.

Examples:

```text
On Login

On Application Focus

After Notification Mutations

At a reasonable refresh interval

On future real-time notification signal
```

Do not design client behavior that calls this API on every component render.

The unread count is a passive session read (`@PassiveSessionRead`, NI10). Like every inbox GET, it never extends the session idle timeout, and the server does not vary its behaviour on any client claim of polling or user activity. Badge refreshes therefore never keep a session alive.

* * *

# 56\. Future Real-Time Notifications

If the platform later introduces:

```text
WebSocket

SignalR

Server-Sent Events

Push-triggered refresh
```

the real-time event can prompt the frontend to:

```text
Invalidate unread-count query

or

Re-fetch this endpoint
```

The API remains useful as the authoritative count source.

* * *

# 57\. Badge Presentation Is Frontend-Owned

Examples:

```text
0
    → hide badge

1–99
    → display exact number

100+
    → display "99+" or "100+"
```

These are UI decisions.

The backend returns:

```text
exact unreadCount
```

only.

* * *

# 58\. Audit Requirement

This endpoint is an:

```text
Ordinary Read
```

and does not require immutable Audit.

Do not publish:

```text
UNREAD_COUNT_VIEWED
```

for every badge refresh.

That would create high-volume, low-value Audit noise.

Operational telemetry is sufficient.

* * *

# 59\. Operational Logging

Routine successful requests do not need verbose logs.

Useful operational fields may include:

```text
userId

unreadCount

queryDuration

traceId

result
```

Avoid logging notification content because none is required to compute the count.

* * *

# 60\. Data Privacy

The response contains only:

```text
Aggregate Count
```

and therefore exposes no:

```text
Notification Content

Other Recipient Data

Provider Data

Destination Data

Template Variables

PII
```

This makes it a low-data-exposure endpoint.

* * *

# 61\. Security Considerations

The endpoint must:

```text
Require Authentication

Derive user from AuthenticatedPrincipal

Never accept authoritative userId

Count only current user's recipient rows

Count only IN_APP deliveries

Count only DELIVERED records

Count only UNREAD lifecycle state

Return exact count

Avoid other-user information

Avoid notification content

Avoid separate mutable counter drift
```

* * *

# 62\. Data Store

```text
SQL
```

Read entities:

```text
notification_recipients

notification_deliveries
```

No need to access:

```text
notifications

notification_types

notification_templates

notification_delivery_attempts
```

for the normal count.

No external providers are involved.

* * *

# 63\. Constants Used

```text
NOTIFICATION_CHANNEL.IN_APP

NOTIFICATION_DELIVERY_STATUS.DELIVERED

NOTIFICATION_IN_APP_STATUS.UNREAD
```

The Notification constants explicitly define both the IN\_APP delivery success semantics and the UNREAD lifecycle.

* * *

# 64\. Configuration Used

```text
NOTIFICATION_IN_APP_RETENTION_DAYS

NOTIFICATION_API_READ_RATE_IP_PER_MINUTE (120)

NOTIFICATION_API_READ_RATE_USER_PER_MINUTE (60)
```

`NOTIFICATION_IN_APP_UNREAD_COUNT_ENABLED` is retired (§26) and is not read.

* * *

# 65\. Utilities / Services Used

Conceptually:

```text
NotificationQueryService

NotificationRepository

AuthenticatedPrincipal

getRequestCorrelationId()
```

No need for:

```text
TemplateEngine

ProviderAdapter

RetryPolicyEvaluator

AudienceResolver

NotificationCommandService
```

* * *

# 66\. Swagger / OpenAPI

Document:

```text
200 Unread Count Retrieved

401 Shared Authentication Failure

429 Notification request rate limit exceeded (6009, Retry-After)

500 Unexpected system failure (0000)

503 Notification service temporarily unavailable (6008)
```

No:

```text
Request Body

Path Parameters

Query Parameters

Pagination
```

are required.

* * *

# 67\. Example Request

```http
GET /api/v1/notifications/unread-count

Authorization: Bearer <access-token>
x-correlation-id: 3c91a216-bd09-4eab-aef2-f72296891de3
```

* * *

# 68\. Example Response — Unread Exists

```json
{
  "httpStatus": 200,
  "message": "Unread notification count retrieved successfully",
  "traceId": "3c91a216-bd09-4eab-aef2-f72296891de3",
  "data": {
    "unreadCount": 7
  }
}
```

* * *

# 69\. Example Response — No Unread Notifications

```json
{
  "httpStatus": 200,
  "message": "Unread notification count retrieved successfully",
  "traceId": "3c91a216-bd09-4eab-aef2-f72296891de3",
  "data": {
    "unreadCount": 0
  }
}
```

* * *

# 70\. Developer Guidelines

## Always Derive User From Authentication

Never support:

```text
?userId=...
```

on this endpoint.

* * *

## Count Only IN\_APP

EMAIL/PUSH do not have the same user read-state semantics.

* * *

## Require DELIVERED

Do not count internal processing records.

* * *

## Count Only UNREAD

```text
READ

ARCHIVED

DISMISSED
```

must not contribute.

* * *

## Do Not Maintain a Manual Counter Initially

The current model intentionally derives the value from delivery state.

* * *

## Let Mutations Affect Count Naturally

```text
UNREAD → READ
    → count decreases

UNREAD → DISMISSED
    → count decreases
```

No separate counter operation.

* * *

## Return Exact Numeric Count

Badge formatting belongs to frontend.

* * *

## Zero Is Success

Never return 404 for:

```text
unreadCount = 0
```

* * *

# 71\. API Summary

```text
API:
Get Unread Badge Count

HTTP:
GET /api/v1/notifications/unread-count

Exposure:
PUBLIC

Authentication:
Required

Authorization:
Authenticated self-service

Target User:
Authenticated current user

Request Body:
None

Query Parameters:
None

Count Criteria:
recipient.user_id = current user
channel = IN_APP
status = DELIVERED
in_app_status = UNREAD
created_at >= retention cutoff Response:
unreadCount Count Source:
Derived directly from SQL Counter Table:
None Pagination:
None Success:
200 Zero Count:
200 with unreadCount = 0 Authentication Errors:
Shared Identity contract Notification-Specific Error:
None in normal operation Rate Limit:
429 / 6009 (Retry-After) Temporary Failure:
503 / 6008 Unexpected Failure:
500 / 0000 Configuration:
NOTIFICATION_IN_APP_RETENTION_DAYS (badge switch retired) Session:
Passive read Caching:
no-store Audit:
No immutable Audit

Data Store:
SQL
```

* * *

# 72\. Final Principle

Get Unread Badge Count follows:

```text
Authenticated User
        ↓
notification_recipients.user_id
        ↓
IN_APP Deliveries
        ↓
DELIVERED
        ↓
UNREAD
        ↓
COUNT(*)
        ↓
Exact unreadCount
```

The backend count remains the authoritative value while:

```text
Badge Formatting

Polling Frequency

99+ Display

UI Placement
```

remain frontend concerns.
