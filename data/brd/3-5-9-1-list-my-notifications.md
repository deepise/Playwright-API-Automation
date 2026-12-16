---
pageId: "96731140"
title: "3.5.9.1. List My Notifications"
spaceKey: "MIDAS"
version: 3
lastModified: "2026-10-16T11:22:27.304Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96731140/3.5.9.1.+List+My+Notifications"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.1. List My Notifications

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved in-app inbox decisions (recorded on 3.5.9.0 Notifications Contract Decisions, NI1–NI11) supersede conflicting text below. Public messages: see the canonical table on 3.5.9.0. Publication does not establish implementation.

|  |
| --- |

# 1\. API Name

List My Notifications

* * *

# 2\. Purpose

The List My Notifications API returns the authenticated user's paginated in-app notification-center history.

It is responsible for:

```text
Authenticating the caller

Resolving the current authenticated user

Querying only notifications belonging to that user

Restricting results to IN_APP deliveries

Filtering by supported in-app lifecycle states

Applying supported notification filters

Returning rendered notification content

Returning structured navigation context

Returning notification timestamps

Returning paginated results
```

It does not return:

```text
EMAIL delivery history

PUSH delivery history

Provider attempts

Provider errors

Provider message IDs

Other users' notifications

Raw template variables

Operational retry state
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
GET /api/v1/notifications
```

* * *

# 9\. Authentication Requirement

```text
Authenticated Access Token Required
```

The current user must be obtained from:

```text
AuthenticatedPrincipal
```

The client must not supply:

```text
userId
```

to select whose notification center is queried.

* * *

# 10\. Authorization Requirement

Baseline:

```text
Authenticated self-service access
```

The API operates only on:

```text
Current User's Own Notifications
```

No separate business permission is required for normal self-service notification viewing.

The backend must still enforce resource ownership.

* * *

# 11\. Required Permission

```text
None beyond authenticated self-service access
```

If the platform later introduces a dedicated capability such as:

```text
NOTIFICATION.READ
```

it may be added consistently across notification-center APIs.

It is not required by the current design.

* * *

# 12\. Applicable Scope

```text
Current Authenticated User
```

The endpoint does not accept:

```text
tenantId

userId

recipientId
```

as authoritative ownership selectors.

* * *

# 13\. Request Headers

Required:

```text
Authorization: Bearer <access-token>
```

Standard:

Response headers: `Cache-Control: no-store` on every response, success and error. A `429 / 6009` response carries `Retry-After` in whole seconds.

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

Recommended query DTO:

```typescript
class ListMyNotificationsQueryDto {
  inAppStatus?: 'UNREAD' | 'READ' | 'ARCHIVED' | 'DISMISSED';

  category?: string;

  notificationType?: string;

  from?: string;

  to?: string;
  // from/to filter notification_deliveries.created_at, intersected with retention (see §22, §57)

  page?: number;

  limit?: number;

  sortDirection?: 'ASC' | 'DESC';
}
```

* * *

# 16\. Supported Filters

Initial supported filters:

```text
inAppStatus

category

notificationType

from

to

page

limit

sortDirection
```

These filters operate only within:

```text
Current User
+
IN_APP Channel
```

* * *

# 17\. `inAppStatus`

Supported values:

```text
UNREAD

READ

ARCHIVED

DISMISSED
```

These states already exist in the notification-delivery model.

* * *

# 18\. Default In-App State Behavior

Recommended default list behavior:

```text
UNREAD
+
READ
```

and exclude:

```text
ARCHIVED

DISMISSED
```

unless explicitly requested.

Reason:

```text
ARCHIVED
    → intentionally moved out of normal active list

DISMISSED
    → intentionally removed from normal active experience
```

This matches the current lifecycle semantics in the data model.

* * *

# 19\. Explicit Status Filter

If:

```text
inAppStatus=ARCHIVED
```

return archived notifications only.

If:

```text
inAppStatus=DISMISSED
```

return dismissed notifications only.

If:

```text
inAppStatus=UNREAD
```

return unread notifications only.

If:

```text
inAppStatus=READ
```

return read notifications only.

* * *

# 20\. Category Filter

Filters by the parent notification's stored category snapshot (`notifications.category`), not by the type's current category.

Allowed values are exactly `NOTIFICATION_CATEGORY` (3.3.10.1 Code Constants):

```text
TRANSACTIONAL

OPERATIONAL

SYSTEM

MARKETING

BROADCAST
```

Any other value → `400 / 0001` (Validation failed); the offending field is reported in the validation details. There are no `SECURITY`, `IDENTITY`, `WORKFLOW`, `REPORT`, `REPORTING` or `APPROVAL` categories (3.5.9.0 Notifications Contract Decisions, NI5).

* * *

# 21\. Notification Type Filter

Filters by logical:

```text
notification_type
```

Examples:

```text
SECURITY_ALERT

REPORT_READY

APPROVAL_REQUESTED
```

`notificationType` is validated by `code` against the `notification_types` catalogue regardless of status. An `INACTIVE` type is still a valid filter, because the user may hold retained notifications of it. A code that is not in the catalogue → `400 / 0001` (Validation failed). The filter matches `notifications.notification_type_id` (3.5.9.0 Notifications Contract Decisions, NI5).

* * *

# 22\. Date Range Filters

Optional:

```text
from

to
```

Semantics. Both bounds are inclusive and apply to the user's IN\_APP delivery row:

```text
notification_deliveries.created_at >= from

notification_deliveries.created_at <= to
```

`created_at` is when the IN\_APP delivery row was created (UTC, stored at insert). It is not the parent `notifications.created_at` (a scheduled notification is created long before delivery), and it is not `delivered_at`. The same column drives sorting (§25) and retention (§57). The filter is always intersected with the retention window: the effective lower bound is `max(from, cutoff)` (3.5.9.0 Notifications Contract Decisions, NI7).

Use:

```text
ISO 8601 UTC
```

* * *

# 23\. Date Validation

Either bound may be supplied alone. Both must be ISO 8601 instants with an explicit UTC offset.

If both are supplied:

```text
from <= to
```

is enforced. Malformed or inverted bounds → `400 / 0001` (Validation failed).

Bounds outside the retention window are not an error. The effective range is `[from, to]` intersected with the window (§57). A range that ends before the window starts (`to < cutoff`) returns `200` with an empty page and `meta.total = 0`. Unlike Audit (`422 / 7007`), the inbox never refuses a range because of retention, and never returns anything outside the window (3.5.9.0 Notifications Contract Decisions, NI7).

* * *

# 24\. Pagination

Use the platform pagination contract:

```text
page

limit
```

Recommended defaults:

```text
page = 1

limit = 20
```

Maximum:

```text
100
```

* * *

# 25\. Sorting

Order by `notification_deliveries.created_at` in `sortDirection` (default `DESC`, so newest notifications appear first), then by `notification_delivery_id` in the same direction as a deterministic tie-breaker, so that offset pages stay stable when timestamps tie.

Recommended supported:

```text
sortDirection = ASC | DESC
```

Default:

```text
DESC
```

* * *

# 26\. Query Validation Summary

| Field | Required | Validation |
| --- | --- | --- |
| `inAppStatus` | No | Valid in-app lifecycle state |
| `category` | No | One of `NOTIFICATION_CATEGORY` (§20) |
| `notificationType` | No | Known `notification_types.code`, any status (§21) |
| `from` | No | ISO 8601 UTC; filters `created_at` (inclusive), intersected with retention |
| `to` | No | ISO 8601 UTC; filters `created_at` (inclusive); `from <= to` |
| `page` | No | Integer `>= 1`; default `1` |
| `limit` | No | Integer `1..100`; default `20` |
| `sortDirection` | No | `ASC` or `DESC`; default `DESC` |

Unknown query fields should be rejected by the platform ValidationPipe.

* * *

# 27\. Core Ownership Query

The backend query must always enforce:

```text
notification_recipients.user_id
    = authenticated user
```

and:

```text
notification_deliveries.channel
    = IN_APP
```

The data model explicitly states that the user notification-center query joins through `notification_recipients.user_id`.

* * *

# 28\. Eligible Delivery State

Normal user notification-center records are based on:

```text
notification_deliveries.status = DELIVERED
```

because an `IN_APP` delivery becomes usable when:

```text
status = DELIVERED

in_app_status = UNREAD
```

Do not show internal:

```text
PENDING

PROCESSING

FAILED

SUPPRESSED

EXPIRED
```

in-app delivery states to the normal notification-center UI unless a future product requirement explicitly calls for it.

* * *

# 29\. Processing Flow

```text
Read server UTC now once for this request
        ↓
Receive Request
        ↓
Authenticate User / Session
        ↓
Resolve Authenticated user_id
        ↓
Validate Query DTO
        ↓
Build User-Owned Notification Query
        ↓
Filter:
recipient.user_id = current user
        ↓
Filter:
channel = IN_APP
        ↓
Filter:
delivery.status = DELIVERED
        ↓
Apply in_app_status Filter / Default Active States
        ↓
Apply Retention Window:
created_at >= cutoff (§57)
        ↓
Apply Category / Type Filters
        ↓
Apply Optional Date Range
(created_at, intersected with retention)
        ↓
Apply Sort
        ↓
Apply Pagination
        ↓
Project User-Facing DTO
        ↓
Return Paginated Response
```

# 29a. Lifecycle-State Integrity

A row is listed with its stored state. An `ARCHIVED` row without `read_at` (an inconsistent legacy row) is listed as `ARCHIVED` with `readAt: null` when the `ARCHIVED` filter is requested. The API never invents a read time. Such rows raise bounded integrity telemetry (§61).

A delivered IN\_APP row with no `in_app_status` is not an inbox item: no state filter can select it, it is never listed or counted, and it is reported by the same telemetry (3.5.9.0 Notifications Contract Decisions, NI2).

* * *

# 30\. Entities Used

Primary:

```text
notification_deliveries
```

Joined through:

```text
notification_recipients
```

Parent context:

```text
notifications

notification_types
```

Potentially:

```text
notification_templates
```

only if required for projection, although rendered delivery snapshots should normally prevent template re-resolution for historical display.

* * *

# 31\. Why `notification_deliveries` Is the User Record

The model deliberately makes:

```text
IN_APP notification_delivery
```

the durable notification-center record.

The parent notification represents:

```text
Logical Communication
```

while the delivery represents:

```text
This Recipient
+
This Channel
```

The model explicitly states that for `IN_APP`, the delivery itself becomes the durable frontend notification record.

* * *

# 32\. Response DTO

Recommended:

```typescript
class MyNotificationDto {
  notificationDeliveryId: string;

  notificationId: string;

  notificationType: string;

  category: string;

  priority?: string;

  title?: string;

  body: string;

  inAppStatus:
    | 'UNREAD'
    | 'READ'
    | 'ARCHIVED'
    | 'DISMISSED';

  createdAt: string;

  deliveredAt?: string;

  readAt?: string;

  archivedAt?: string;

  dismissedAt?: string;

  navigationTarget?: {
    targetType?: string;
    resourceType?: string;
    resourceId?: string;
    action?: string;
  };

  sourceResource?: {
    sourceModule?: string;
    resourceType?: string;
    resourceId?: string;
  };
}
```

* * *

# 33\. `notificationDeliveryId`

This is the user-facing resource identifier for subsequent actions:

```text
Mark Read

Archive

Dismiss

Get Detail
```

Example:

```text
POST /api/v1/notifications/{notificationDeliveryId}/read
```

This follows the delivery-level lifecycle already defined in the data model.

* * *

# 34\. `notificationId`

May be returned for:

```text
Correlation

Frontend diagnostics

Structured source context
```

but the frontend must use:

```text
notificationDeliveryId
```

for recipient-specific lifecycle actions.

* * *

# 35\. Rendered Content

The response should use the stored rendered snapshot associated with the delivery.

Return:

```text
title

body
```

or the channel-appropriate rendered representation.

Do not re-render historical notifications using the current template during every list call.

Otherwise:

```text
Template changes
```

could alter already-delivered notification history.

* * *

# 36\. Structured Navigation

Navigation context remains authoritative on the parent:

```text
notifications.navigation_target_json
```

and may be projected into the response.

Example:

```json
{
  "targetType": "REPORT_DETAILS",
  "resourceType": "REPORT",
  "resourceId": "R100",
  "action": "VIEW"
}
```

Do not expose raw frontend route strings as the authoritative persistence contract.

* * *

# 37\. Navigation Does Not Mark Read

Fetching the list:

```text
Must Not Mark Notifications Read
```

Likewise:

```text
Rendering a notification card
```

must not automatically mutate backend read state.

The model explicitly requires an explicit backend mark-as-read operation.

No GET marks anything read. Read state changes only through Mark Notification Read (3.5.9.3). Listing is a passive session read (`@PassiveSessionRead`): it never extends the caller's session idle timeout, and the server does not treat it differently according to any client claim of being a poll or a user action. Only explicit mutations (Mark Read, Archive, Dismiss, Preferences PUT) count as meaningful activity (3.5.9.0 Notifications Contract Decisions, NI10).

* * *

# 38\. Timestamps

Return applicable timestamps:

```text
createdAt

deliveredAt

readAt

archivedAt

dismissedAt
```

Use:

```text
ISO 8601 UTC
```

* * *

# 39\. Timestamp Consistency

Lifecycle timestamps correspond to lifecycle states:

```text
READ
    → readAt present

ARCHIVED
    → archivedAt present

DISMISSED
    → dismissedAt present
```

The data model already establishes these consistency rules.

* * *

# 40\. Provider Fields

Do not return:

```text
provider

provider_message_id

attempt_count

max_attempts

next_retry_at

failure_code

failure_reason

destination_snapshot
```

in the normal user notification-center response.

These are operational delivery details.

* * *

# 41\. Push / Email Information

The endpoint does not expose whether the same logical notification also had:

```text
EMAIL

PUSH
```

deliveries unless a future UI explicitly requires that information.

The current endpoint represents:

```text
IN_APP notification experience
```

only.

* * *

# 42\. Other Recipient Information

Never return:

```text
Other recipient IDs

Audience definitions

Role audiences

Tenant-wide recipient lists

Recipient counts
```

through this self-service endpoint.

* * *

# 43\. Success HTTP Status

```text
200 OK
```

* * *

# 44\. Success Message

Recommended developer-facing message:

```text
Notifications retrieved successfully
```

Decorator:

```typescript
@SuccessMessage(
  'Notifications retrieved successfully',
)
```

* * *

# 45\. Success Response

Example:

```json
{
  "httpStatus": 200,
  "message": "Notifications retrieved successfully",
  "traceId": "7fb499b4-a27b-4652-bdd3-c834b50cbd50",
  "data": [
    {
      "notificationDeliveryId": "nd-1001",
      "notificationId": "n-501",
      "notificationType": "REPORT_READY",
      "category": "OPERATIONAL",
      "priority": "NORMAL",
      "title": "Your report is ready",
      "body": "The September performance report is now available.",
      "inAppStatus": "UNREAD",
      "createdAt": "2026-10-03T09:15:00.000Z",
      "deliveredAt": "2026-10-03T09:15:01.000Z",
      "navigationTarget": {
        "targetType": "REPORT_DETAILS",
        "resourceType": "REPORT",
        "resourceId": "R100",
        "action": "VIEW"
      },
      "sourceResource": {
        "sourceModule": "REPORTING",
        "resourceType": "REPORT",
        "resourceId": "R100"
      }
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1
  }
}
```

`readAt` is `null` when no read time is stored, including an inconsistent `ARCHIVED` row (§29a).

* * *

# 46\. Empty Result

No notifications is:

```text
Successful
```

Return:

```text
200
```

with:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0
  }
}
```

Do not return:

```text
404
```

for an empty notification list.

* * *

# 47\. Notification AppCode Range

Notifications uses `6000–6999`. Codes and their exact public messages are in the canonical table on 3.5.9.0 Notifications Contract Decisions.

This endpoint can return `0001`, `6008`, `6009` and `0000`. Authentication/session failures keep the shared Identity codes.

* * *

# 48\. Endpoint-Specific Errors

Normal reachable conditions are:

```text
Authentication/session failure

Validation failure

Known temporary SQL/dependency outage (503 / 6008)

Per-route rate limit exceeded (429 / 6009, Retry-After)

Unexpected failure (500 / 0000)
```

There is no:

```text
Notification Not Found
```

error for a list endpoint.

There is no:

```text
Ownership Failure
```

because the backend query is constructed directly from the current user.

* * *

# 49\. Internal vs Public Failure Mapping

| Internal Condition | HTTP | appCode | API `message` |
| --- | --- | --- | --- |
| Query validation failed | `400` | `0001` | `Validation failed` |
| Unsupported in-app status | `400` | `0001` | `Validation failed` |
| Unsupported category/type filter | `400` | `0001` | `Validation failed` |
| Unknown `notificationType` (not in catalogue) | `400` | `0001` | `Validation failed` |
| Malformed or inverted `from`/`to` | `400` | `0001` | `Validation failed` |
| Invalid page/limit | `400` | `0001` | `Validation failed` |
| Date range entirely before the retention window | `200` | — | Empty page, `meta.total = 0` |
| Authentication/session invalid | Identity authenticated-session contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) |
| Per-route budget exceeded (+ `Retry-After`) | `429` | `6009` | `Notification request rate limit exceeded` |
| Known temporary SQL/dependency outage (connection failure, timeout, transient deadlock, rate-limit store unreachable) | `503` | `6008` | `Notification service temporarily unavailable` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` |

* * *

# 50\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | appCode | API `message` | `data` |
| --- | --- | --- | --- | --- |
| Query validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Authentication/session failure | Identity contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) | `[]` |
| Rate limit exceeded (`Retry-After` header) | `429` | `6009` | `Notification request rate limit exceeded` | `[]` |
| Temporarily unavailable | `503` | `6008` | `Notification service temporarily unavailable` | `[]` |
| Unexpected system failure | `500` | `0000` | `Unexpected system failure` | `[]` |

No Notification-specific not-found code is required for this API.

* * *

# 51\. Frontend Localization Contract

As established platform-wide:

```text
appCode
    → frontend localization / behavior

message
    → developer-facing API execution description
```

The frontend should not display:

```text
message
```

directly.

Success localization should use its own frontend semantic resource because the success envelope does not contain an appCode.

* * *

# 52\. Authentication Errors

Authentication/session errors belong to the common Identity/session-validation contract.

Do not define a new Notification code for:

```text
Access Token Missing

Access Token Expired

Session Revoked

Session Expired

Device Security Invalid
```

* * *

# 53\. Rate Limiting

A configurable per-route budget applies, counted in the shared distributed SQL limiter across all instances:

```text
120 requests per minute per client IP
(NOTIFICATION_API_READ_RATE_IP_PER_MINUTE)

60 requests per minute per authenticated user
(NOTIFICATION_API_READ_RATE_USER_PER_MINUTE)
```

This is the Notification read budget. 3.5.9.1, 3.5.9.2, 3.5.9.6 and 3.5.9.7 use the same settings, each with its own per-route counter key.

Exceeding it → `429 / 6009` (Notification request rate limit exceeded) with `Retry-After` in whole seconds. If the limiter store cannot be reached, the request fails `503 / 6008` (Notification service temporarily unavailable); it never passes unchecked. Frontend refresh cadence must stay inside this budget (3.5.9.0 Notifications Contract Decisions, NI11).

* * *

# 54\. Caching

Every response, success and error, is sent with:

```text
Cache-Control: no-store
```

A client may keep an in-memory, user-scoped query cache that is invalidated after:

```text
Mark Read

Archive

Dismiss
```

but must not persist responses.

* * *

# 55\. Concurrency

The list is a read-only snapshot at query time.

A notification may change state between:

```text
List Response

and

Frontend Action
```

For example:

```text
UNREAD
    ↓
marked READ on another device
```

That is normal.

Mutation APIs must revalidate current state independently.

The mutation APIs revalidate state with a single conditional update and at most one bounded re-read (3.5.9.3 §38; 3.5.9.0 Notifications Contract Decisions, NI4).

* * *

# 56\. Multi-Device Behavior

The same user's notification-center state is backend-owned and therefore shared across devices.

Example:

```text
Desktop marks notification READ

Mobile subsequently lists notifications
    → receives READ
```

The frontend must not maintain authoritative per-device read state.

* * *

# 57\. Retention

In-app history has longer configurable retention than low-level delivery-attempt history.

The data model explicitly says IN\_APP delivery rows must not disappear merely because provider-attempt history is cleaned up after 30 days.

Retention is enforced at read time, independently of the cleanup job (3.5.9.0 Notifications Contract Decisions, NI6):

- At the start of each request the server reads its UTC clock once (`now`). It computes `cutoff = now − NOTIFICATION_IN_APP_RETENTION_DAYS × 24 h`, using exact 24-hour multiples with no calendar or DST arithmetic.

- A delivery is visible if and only if `notification_deliveries.created_at >= cutoff`. The boundary is inclusive: a delivery exactly N × 24 h old is still visible, and one a millisecond older is not.

- One predicate covers every in-app state (`UNREAD`, `READ`, `ARCHIVED`, `DISMISSED`) and is used by List, Get, Unread Count, Mark Read, Archive and Dismiss. Within one request, every statement uses the same `cutoff` value.

- The cleanup job deletes only rows with `created_at < cutoff`, computed from its own run time. Cleanup lag, failure or `NOTIFICATION_IN_APP_CLEANUP_ENABLED = false` therefore never makes an older row visible. Separate requests and the cleanup job are not guaranteed to share a clock snapshot. This is safe, because a row visible to one request may already be gone for the next.

- The parent notification's `expires_at` does not affect visibility. Expiry stops further delivery and retries, but it neither hides a delivered item nor extends retention (3.5.9.0 Notifications Contract Decisions, NI8).

* * *

# 58\. Hard Delete

The current design does not allow user hard deletion.

Therefore this list endpoint may return `ARCHIVED` and `DISMISSED` records only when they are requested through `inAppStatus`, and only within the retention window (§57).

No:

```text
deleted
```

state is part of the current user lifecycle.

* * *

# 59\. Audit Requirements

Ordinary listing of the user's own notification center does not normally require immutable Audit.

This is a routine read.

Do not generate:

```text
NOTIFICATION_LIST_VIEWED
```

for every list request unless a future compliance requirement explicitly demands it.

Operational request logging is sufficient.

* * *

# 60\. Logging Requirements

Operational logs may include:

```text
userId

page

limit

selected filter names

result count

query duration

traceId
```

Do not log:

```text
Notification body content unnecessarily

Sensitive template variables

Destination snapshots

Provider credentials

FCM tokens
```

* * *

# 61\. Security Considerations

The endpoint must:

```text
Require Authentication

Derive user from AuthenticatedPrincipal

Never accept authoritative userId

Query only user's own notification_recipient rows

Restrict to IN_APP channel

Return only DELIVERED in-app records

Avoid provider/internal delivery fields

Avoid other-recipient data

Keep read-state mutation separate

Validate all filters

Return only retained notification history

Apply the read-time retention cutoff

Send Cache-Control: no-store

Never extend the session (passive read)

Never fabricate lifecycle timestamps; report integrity
violations through bounded telemetry (a counter plus at
most one sampled log line per row per window, no
notification content)
```

* * *

# 62\. Swagger / OpenAPI

Document:

```text
200 Notifications Retrieved

400 Query Validation Error

401 / Shared Authentication Failure

413 Payload Too Large where globally applicable

429 Notification request rate limit exceeded (6009, Retry-After)

500 Unexpected system failure (0000)

503 Notification service temporarily unavailable (6008)
```

Swagger should document:

```text
inAppStatus

category

notificationType

from

to

page

limit

sortDirection
```

and the paginated response envelope.

* * *

# 63\. Example Request

```http
GET /api/v1/notifications?page=1&limit=20
Authorization: Bearer <access-token>
x-correlation-id: 7fb499b4-a27b-4652-bdd3-c834b50cbd50
```

* * *

# 64\. Example Unread Filter

```http
GET /api/v1/notifications
    ?inAppStatus=UNREAD
    &page=1
    &limit=20
```

* * *

# 65\. Example Category Filter

```http
GET /api/v1/notifications
    ?category=SYSTEM
    &page=1
    &limit=20
```

* * *

# 66\. Example Date Filter

```http
GET /api/v1/notifications
    ?from=2026-10-01T00:00:00.000Z
    &to=2026-10-03T23:59:59.999Z
```

* * *

# 67\. Example Validation Failure

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "7fb499b4-a27b-4652-bdd3-c834b50cbd50",
  "data": [
    "inAppStatus must be one of UNREAD, READ, ARCHIVED or DISMISSED"
  ]
}
```

* * *

# 68\. Utilities / Services Used

Conceptually:

```text
NotificationQueryService

NotificationRepository

AuthenticatedPrincipal

buildPagination()

buildSort()

getRequestCorrelationId()

getUtcNow()

validateConstantValue()
```

No provider adapter should be involved in this API.

* * *

# 69\. Constants Used

Notification:

```text
NOTIFICATION_CHANNEL.IN_APP

NOTIFICATION_DELIVERY_STATUS.DELIVERED

NOTIFICATION_IN_APP_STATUS.UNREAD

NOTIFICATION_IN_APP_STATUS.READ

NOTIFICATION_IN_APP_STATUS.ARCHIVED

NOTIFICATION_IN_APP_STATUS.DISMISSED
```

Global:

```text
DEFAULT_PAGE_SIZE

MAX_PAGE_SIZE

DEFAULT_SORT_DIRECTION
```

* * *

# 70\. Configuration Used

Relevant configuration includes:

```text
NOTIFICATION_IN_APP_RETENTION_DAYS
    (read-time cutoff, §57)

NOTIFICATION_API_READ_RATE_IP_PER_MINUTE (120)

NOTIFICATION_API_READ_RATE_USER_PER_MINUTE (60)
```

Listing is not gated by `NOTIFICATION_ENABLED`, `NOTIFICATION_PROCESSING_ENABLED` or `NOTIFICATION_IN_APP_ENABLED`: those stop production and dispatch, never the user's access to retained notifications.

`NOTIFICATION_IN_APP_UNREAD_COUNT_ENABLED` and `NOTIFICATION_IN_APP_MARK_READ_EXPLICIT_ONLY` are retired (3.3.10.2 Non-Secret Config; 3.5.9.0 Notifications Contract Decisions, NI3). Retired 2026-10-15. The key is no longer read and is absent from validation and `.env.example`. A value left in an environment is ignored and produces one startup warning that names the key, never its value. It never fails startup and never changes behaviour.

* * *

# 71\. Data Store

```text
SQL
```

This API reads the Notification module's relational operational model.

It does not query:

```text
Cosmos Audit

Azure ACS

FCM
```

* * *

# 72\. Recommended Repository Query Shape

Conceptually:

```sql
SELECT ...
FROM notification_deliveries d
JOIN notification_recipients r
  ON r.notification_recipient_id =
     d.notification_recipient_id
JOIN notifications n
  ON n.notification_id =
     r.notification_id
JOIN notification_types nt
  ON nt.notification_type_id =
     n.notification_type_id
WHERE r.user_id = :authenticatedUserId
  AND d.channel = 'IN_APP'
  AND d.status = 'DELIVERED'
  ...
ORDER BY d.created_at DESC;
```

Exact SQL/ORM implementation may differ.

* * *

# 73\. Recommended Index Review

The current delivery model includes an index on:

```text
channel

in_app_status

created_at
```

and notes that the user notification-center query additionally joins/filters through:

```text
notification_recipients.user_id
```

Checked on 2026-10-15 against the schema:

```text
IX_notification_recipients_user (user_id, created_at)
    → ownership seek

UX_notification_deliveries_recipient_channel
    (notification_recipient_id, channel)
    → delivery seek
```

Status, in-app state, `created_at` and the category and type predicates are evaluated per user row. No new index is required for correctness. Performance is a measured release gate (see 3.5.9.0 Notifications Contract Decisions).

Reported local measurements on 2026-10-16 (results: repository `docs/deployment/inbox-query-plan-results.md`).

Test data: 888,474 deliveries, including light and medium users, four heavy users with 3,000–25,000 in-app rows each, and broadcasts. About half the rows fall outside retention.

What the existing indexes did:

- Heavy users, and any user reusing a heavy user's cached plan, got a full clustered scan of `notification_deliveries`.

- The List total and unread count for every user intersected two whole delivery indexes: about 12,000 reads, 0.2–0.7 s.

The change: migration `20261016130000_notification_deliveries_inbox_covering_index` rebuilds `IX_notification_deliveries_recipient_status` in place as `(notification_recipient_id, status, channel) INCLUDE (in_app_status, created_at)`, online where the engine supports it. Each recipient is now resolved by one covered seek, and only the page's rows are read from the clustered index.

Results:

- Normal-user List and counts: 245–1,117 reads, about 1–3 ms.

- Heavy-user List: 30–190 ms.

- Write overhead: about +3 reads per read/archive/dismiss transition, and about +14 bytes per row.

Residual:

- The List total and unread count stay parameter-sensitive. A plan compiled for a heavy user scans the covering index once for every user: about 10,300 reads, about 40–180 ms depending on parallelism.

- The cost of this path grows with a user's lifetime recipient rows until in-app cleanup exists.

Follow-up decision, not adopted: a denormalized `notification_deliveries.user_id` with `(user_id, channel, status, created_at) INCLUDE (in_app_status)` measured at most 150 reads and 3.3 ms for every user and compile order.

No numeric latency target is specified for this API.

* * *

# 74\. Developer Guidelines

## Never Accept `userId`

The endpoint is always:

```text
My Notifications
```

* * *

## Return Only IN\_APP Records

Do not mix:

```text
EMAIL

PUSH
```

delivery history into the frontend notification-center API.

* * *

## Do Not Re-Render

Return the delivered/rendered snapshot.

* * *

## Do Not Mark Read While Listing

Read-state mutation requires the explicit mark-read endpoint.

* * *

## Keep Archived/Dismissed Out of Default Active List

Allow them only through explicit filtering or a future dedicated history view.

* * *

## Empty Is Success

Return:

```text
200 + []
```

not:

```text
404
```

* * *

# 75\. API Summary

```text
API:
List My Notifications

HTTP:
GET /api/v1/notifications

Exposure:
PUBLIC

Authentication:
Required

Authorization:
Authenticated self-service

Target User:
Authenticated current user

Channel:
IN_APP only

Delivery Status:
DELIVERED only

Default Lifecycle States:
UNREAD + READ

Optional States:
ARCHIVED
DISMISSED

Filters:
inAppStatus
category
notificationType
from
to

Date Filter:
created_at, inclusive, intersected with retention;
entirely before the window → 200 empty

Retention:
read-time, created_at >= now − N × 24 h
(inclusive, one server UTC now per request)

Pagination:
page / limit

Default Page:
1

Default Limit:
20

Maximum Limit:
100

Default Sort:
createdAt DESC

Success:
200

Empty Result:
200 with []

Validation:
400 / 0001

Authentication:
Shared Identity contract

Rate Limit:
120/IP, 60/user per minute;
429 / 6009 + Retry-After

Temporary Failure:
503 / 6008

Unexpected Failure:
500 / 0000

Caching:
no-store

Session:
passive read

Audit:
No immutable Audit for ordinary list read

Data Store:
SQL
```

* * *

# 76\. Final Principle

List My Notifications follows:

```text
Authenticated User
        ↓
notification_recipients.user_id
        ↓
IN_APP notification_delivery
        ↓
DELIVERED
        ↓
UNREAD / READ / ARCHIVED / DISMISSED
        ↓
User-Facing Projection
        ↓
Paginated Response
```

The frontend notification center is therefore built from:

```text
Recipient-Owned IN_APP Deliveries
```

not:

```text
Global Notifications

Provider Attempts

Email / Push Delivery History
```

and the backend remains authoritative for:

```text
Ownership

Lifecycle State

Navigation Context

Retention

Read / Archive / Dismiss State
```
