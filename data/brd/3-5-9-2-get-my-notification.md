---
pageId: "97091593"
title: "3.5.9.2. Get My Notification"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-16T02:01:48.500Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/97091593/3.5.9.2.+Get+My+Notification"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.2. Get My Notification

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved in-app inbox decisions (recorded on 3.5.9.0 Notifications Contract Decisions, NI1–NI11) supersede conflicting text below. Public messages: see the canonical table on 3.5.9.0. Publication does not establish implementation.

|  |
| --- |

# 1\. API Name

Get My Notification

* * *

# 2\. Purpose

The Get My Notification API returns the detailed view of one in-app notification belonging to the currently authenticated user.

It is responsible for:

```text
Authenticating the caller

Resolving the current authenticated user

Validating notificationDeliveryId

Resolving the requested notification delivery

Ensuring the delivery belongs to the current user

Ensuring the delivery is an IN_APP delivery

Ensuring the in-app delivery is available for user consumption

Returning the preserved rendered content snapshot

Returning current in-app lifecycle state

Returning structured navigation context

Returning source-resource context

Preventing disclosure of another user's notification
```

This endpoint does not:

```text
Mark the notification as READ

Archive the notification

Dismiss the notification

Return EMAIL delivery details

Return PUSH delivery details

Return provider-attempt history

Return other recipients

Return provider secrets or delivery internals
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
GET /api/v1/notifications/{notificationDeliveryId}
```

* * *

# 9\. Path Parameter

```text
notificationDeliveryId
```

identifies the recipient/channel delivery representing the user's in-app notification.

Example:

```text
GET /api/v1/notifications/
7a25d3fb-a916-480a-81d7-45909cff0510
```

The frontend should use:

```text
notificationDeliveryId
```

rather than the parent:

```text
notificationId
```

because the user's read/archive/dismiss lifecycle belongs to the IN\_APP delivery.

* * *

# 10\. Authentication Requirement

```text
Authenticated Access Token Required
```

The current authenticated user is derived from:

```text
AuthenticatedPrincipal
```

The client must not submit:

```text
userId

recipientId

tenantId
```

to establish ownership.

* * *

# 11\. Authorization Requirement

Baseline:

```text
Authenticated self-service access
```

The caller may retrieve only:

```text
Their own in-app notification delivery
```

No separate business permission is required in the current design.

Ownership validation is mandatory.

* * *

# 12\. Required Permission

```text
None beyond authenticated self-service access
```

If a dedicated Notification read permission is introduced later, it can be applied consistently across:

```text
List My Notifications

Get My Notification

Unread Count

Read / Archive / Dismiss
```

* * *

# 13\. Applicable Scope

```text
Current Authenticated User
```

The effective lookup must include:

```text
notificationDeliveryId

+

notification_recipients.user_id =
current authenticated user
```

Possession of the delivery ID does not authorize access.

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

```text
None
```

* * *

# 16\. Path Parameter Validation

`notificationDeliveryId` must be:

```text
Required

Non-empty

Valid identifier format

Valid UUID if UUID remains the finalized PK format
```

The current `notification_deliveries` model uses:

```text
UNIQUEIDENTIFIER
```

for `notification_delivery_id`.

Malformed identifier syntax should return:

```text
400 / 0001
```

rather than a notification-not-found business error.

* * *

# 17\. Processing Flow

```text
Read server UTC now once
        ↓
Receive Request
        ↓
Authenticate User / Session
        ↓
Resolve Authenticated user_id
        ↓
Validate notificationDeliveryId
        ↓
Query Notification Delivery
        ↓
Join notification_recipient
        ↓
Validate:
recipient.user_id = current user
        ↓
Validate:
channel = IN_APP
        ↓
Validate:
delivery.status = DELIVERED
        ↓
Validate:
in_app_status is not null, and
delivery.created_at >= cutoff (3.5.9.1 §57)
        ↓
Delivery Available?
    ├── No
    │      ↓
    │   Return Generic Not-Available Response
    │
    └── Yes
           ↓
       Join Parent Notification
           ↓
       Resolve Rendered Snapshot
           ↓
       Resolve Navigation Context
           ↓
       Build User-Facing Detail DTO
           ↓
       Return 200
```

* * *

# 18\. Ownership Lookup Strategy

Prefer querying directly with ownership constraints.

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
WHERE d.notification_delivery_id =
      :notificationDeliveryId
  AND r.user_id =
      :authenticatedUserId
  AND d.channel = 'IN_APP'
  AND d.status = 'DELIVERED'
  AND d.in_app_status IS NOT NULL
  AND d.created_at >= :retentionCutoff;
```

This is preferable to:

```text
Fetch delivery by ID
        ↓
Discover it belongs to another user
        ↓
Return special ownership error
```

because the latter can disclose resource existence.

* * *

# 19\. Resource Existence Privacy

A caller must not be able to determine whether a notification delivery belongs to another user.

These cases should therefore have the same public response:

```text
Delivery does not exist

Delivery belongs to another user

Delivery is not an IN_APP delivery

Delivery is not user-consumable

Delivery is outside the retention window

Delivery has no in-app lifecycle state (integrity violation)
```

Response:

```text
404 / 6001
```

with the message `Notification could not be found`.

This follows the same resource-existence protection principle used elsewhere in the platform.

* * *

# 20\. Why Non-IN\_APP Deliveries Are Not Returned

A `notificationDeliveryId` might refer internally to:

```text
EMAIL

PUSH

IN_APP
```

But this public endpoint represents the user's:

```text
Notification Center
```

Only:

```text
IN_APP
```

is eligible.

The data model makes `IN_APP` deliveries the durable frontend notification records.

* * *

# 21\. Delivery Status Requirement

The in-app notification must normally satisfy:

```text
status = DELIVERED
```

The model defines initial in-app availability as:

```text
status = DELIVERED

in_app_status = UNREAD
```

Do not expose internal delivery lifecycle states such as:

```text
PENDING

PROCESSING

FAILED

SUPPRESSED

EXPIRED
```

through this user notification-detail endpoint.

* * *

# 22\. In-App Lifecycle States

Supported:

```text
UNREAD

READ

ARCHIVED

DISMISSED
```

These states belong only to the `IN_APP` delivery.

A detail request may retrieve any retained in-app state if the caller knows the delivery ID.

Recommended:

```text
UNREAD
READ
ARCHIVED
DISMISSED
    → all retrievable while retained
```

This differs from the default list API, which hides:

```text
ARCHIVED

DISMISSED
```

unless specifically requested.

* * *

# 23\. Why Archived and Dismissed Detail Remains Accessible

Archive/dismiss are:

```text
Lifecycle states
```

not:

```text
Hard deletion
```

The data model explicitly says in-app notifications are not hard-deleted by user action.

Therefore a retained:

```text
ARCHIVED

DISMISSED
```

notification can still be retrieved by ID.

* * *

# 24\. Get Does Not Change Read State

Calling:

```text
GET /api/v1/notifications/{notificationDeliveryId}
```

must not automatically transition:

```text
UNREAD → READ
```

The data model explicitly requires a separate mark-as-read operation.

The sequence is:

```text
GET Detail
        ↓
Frontend Displays Notification

Optional User Interaction
        ↓
POST /{notificationDeliveryId}/read
```

or the frontend may invoke mark-read at click time according to UX.

* * *

# 25\. Parent Notification Context

The delivery belongs to:

```text
notification_recipient
        ↓
notification
```

The parent notification supplies logical context such as:

```text
Notification Type

Priority

Navigation Target

Source Module

Source Event

Source Resource
```

The delivery supplies recipient/channel-specific context such as:

```text
Rendered Content

Locale

In-App Status

Lifecycle Timestamps
```

* * *

# 26\. Rendered Content

Return the preserved delivery snapshot:

```text
rendered_subject

rendered_body

rendered_short_body
```

where applicable.

The delivery model explicitly stores rendered content so historical output does not depend on the current template.

Do not:

```text
Fetch current template
+
re-render notification
```

during detail retrieval.

* * *

# 27\. Why Preserve Rendered Content

Templates may change after delivery.

Example:

```text
Notification sent Monday
using Template v1

Template edited Tuesday

User views notification Wednesday
```

The user should see:

```text
What was actually delivered Monday
```

not:

```text
A newly rendered Tuesday template
```

The delivery model explicitly requires preserving rendered content snapshots.

* * *

# 28\. Locale

Return:

```text
locale
```

where useful.

Example:

```text
en-IN
```

This represents the locale actually used to render the delivery.

It is historical delivery context.

* * *

# 29\. Navigation Context

Navigation context remains stored on:

```text
notifications.navigation_target_json
```

and may be projected into the detail response.

Example:

```json
{
  "targetType": "REPORT_DETAILS",
  "resourceType": "REPORT",
  "resourceId": "R100",
  "action": "VIEW"
}
```

The frontend interprets this structured target into its current route/deep-link mechanism.

* * *

# 30\. Navigation Security

Returning navigation context does not authorize the user to access the target resource.

Example:

```text
Notification points to REPORT R100
```

When frontend navigates to:

```text
Report Details
```

the Reporting API must independently authorize:

```text
REPORT.READ

Scope

Tenant
```

The notification is:

```text
Navigation Context
```

not:

```text
Authorization Grant
```

* * *

# 31\. Source Resource Context

The response may include:

```text
sourceModule

resourceType

resourceId
```

where useful.

Example:

```json
{
  "sourceModule": "REPORTING",
  "resourceType": "REPORT",
  "resourceId": "R100"
}
```

This aids:

```text
UI Context

Diagnostics

Navigation
```

without returning internal orchestration detail.

* * *

# 32\. Recommended Response DTO

```typescript
class MyNotificationDetailDto {
  notificationDeliveryId: string;

  notificationId: string;

  notificationType: string;

  category: string;

  priority?: string;

  title?: string;

  body: string;

  shortBody?: string;

  locale: string;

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
    sourceEventType?: string;
    resourceType?: string;
    resourceId?: string;
  };
}
```

* * *

# 33\. Fields Deliberately Not Exposed

Do not return:

```text
notification_recipient_id

notification_type_channel_id

notification_template_id

destination_snapshot

provider

provider_message_id

attempt_count

max_attempts

next_retry_at

failure_code

failure_reason

row_version

template_variables_json

recipient_variables_json

idempotency_key

other recipients

audience definitions

provider attempt history
```

These are internal/operational fields.

* * *

# 34\. Sensitive Notification Content

The delivery model may contain:

```text
PII

Confidential Business Content

Security-Sensitive Notification Content
```

and specifically identifies:

```text
LOGIN_OTP

PASSWORD_RESET

USER_INVITATION
```

as sensitive cases.

The API must only return content that is still valid to retain and expose under the notification's retention/security policy.

* * *

# 35\. OTP / Reset-Secret Retention

The API must never become a long-term secret-retrieval mechanism.

If an `IN_APP` security notification were ever to include a secret such as:

```text
OTP

Password Reset Token

Invitation Token
```

the underlying model/security policy must ensure the secret is not retained beyond its approved lifetime.

Preferred design remains:

```text
Do not put reusable authentication secrets
inside persistent IN_APP content
```

unless explicitly required and protected.

* * *

# 36\. Timestamps

Return applicable:

```text
createdAt

deliveredAt

readAt

archivedAt

dismissedAt
```

using:

```text
ISO 8601 UTC
```

* * *

# 37\. Timestamp / State Consistency

The model requires:

```text
READ
    → read_at IS NOT NULL

ARCHIVED
    → archived_at IS NOT NULL

DISMISSED
    → dismissed_at IS NOT NULL
```

The API should not emit logically inconsistent DTOs.

* * *

# 38\. Retention

Retention is enforced at read time exactly as in 3.5.9.1 §57: same predicate, inclusive boundary, all in-app states. A row outside the window is `404 / 6001` (Notification could not be found) even if cleanup has not yet removed it. The parent `expires_at` does not hide a delivered item (3.5.9.0 Notifications Contract Decisions, NI6, NI8).

The model explicitly separates:

```text
In-App Notification Retention

from

Delivery Attempt Retention
```

and says IN\_APP records must not disappear merely because detailed delivery attempts are cleaned up after 30 days.

* * *

# 39\. Notification Removed by Retention

If:

```text
notificationDeliveryId
```

is outside the retention window, or has been removed by cleanup:

```text
404 / 6001
```

is returned.

The API should not reveal:

```text
This notification existed but was retention-deleted
```

to the client.

* * *

# 40\. Success HTTP Status

```text
200 OK
```

* * *

# 41\. Success Message

Recommended developer-facing message:

```text
Notification retrieved successfully
```

Decorator:

```typescript
@SuccessMessage(
  'Notification retrieved successfully',
)
```

* * *

# 42\. Success Response

Example:

```json
{
  "httpStatus": 200,
  "message": "Notification retrieved successfully",
  "traceId": "7fb499b4-a27b-4652-bdd3-c834b50cbd50",
  "data": {
    "notificationDeliveryId":
      "7a25d3fb-a916-480a-81d7-45909cff0510",

    "notificationId":
      "de09c621-8c59-4951-8526-e0e04eb40721",

    "notificationType": "REPORT_READY",

    "category": "OPERATIONAL",

    "priority": "NORMAL",

    "title": "Your report is ready",

    "body":
      "The September performance report is now available.",

    "shortBody":
      "September report ready",

    "locale": "en-IN",

    "inAppStatus": "UNREAD",

    "createdAt":
      "2026-10-03T09:15:00.000Z",

    "deliveredAt":
      "2026-10-03T09:15:01.000Z",

    "navigationTarget": {
      "targetType": "REPORT_DETAILS",
      "resourceType": "REPORT",
      "resourceId": "R100",
      "action": "VIEW"
    },

    "sourceResource": {
      "sourceModule": "REPORTING",
      "sourceEventType": "REPORT_GENERATED",
      "resourceType": "REPORT",
      "resourceId": "R100"
    }
  }
}
```

`readAt` is `null` when no read time is stored. An inconsistent `ARCHIVED` row without `read_at` is returned as stored (`inAppStatus: ARCHIVED`, `readAt: null`), never with an invented time.

* * *

# 43\. Notification-Specific Not-Found Code

appCode:

```text
6001
```

Exception: `NotificationNotFoundException`.

HTTP:

```text
404
```

Developer-facing message:

```text
Notification could not be found
```

The id is never echoed in the message; it goes to logs only.

* * *

# 44\. Conditions Mapped to Not Found

Use the same public error for:

```text
notificationDeliveryId does not exist

delivery belongs to another user

delivery channel is not IN_APP

delivery is not available through user notification center

record is outside the retention window, was removed by
cleanup, or has no in-app state
```

This avoids leaking internal ownership or channel details.

* * *

# 45\. Why Ownership Failure Is Not `403`

Suppose:

```text
User A
```

requests a delivery belonging to:

```text
User B
```

Returning:

```text
403
```

could reveal:

```text
The delivery exists
```

Recommended:

```text
404
```

with the same appCode/message as an unknown ID.

* * *

# 46\. Temporary Service Failure

A known temporary SQL/dependency outage (connection failure, timeout, transient deadlock, exhausted bounded re-read, rate-limit store unreachable) is raised inside the module as the typed, retryable `NotificationTransientFailureError`. Only the HTTP layer of this endpoint maps it to `503 / 6008` (Notification service temporarily unavailable). Internal consumers keep receiving the typed retryable error, never a permanent refusal. `500 / 0000` (Unexpected system failure) is reserved for unexpected, unclassified failures.

```text
503 / 6008
```

Developer-facing message:

```text
Notification service temporarily unavailable
```

The same service-unavailable code should be reused across Notification read APIs where the client behavior is identical.

* * *

# 47\. Internal vs Public Failure Mapping

| Internal Condition | HTTP | appCode | API `message` |
| --- | --- | --- | --- |
| `notificationDeliveryId` malformed | `400` | `0001` | `Validation failed` |
| Delivery does not exist | `404` | `6001` | `Notification could not be found` |
| Delivery belongs to another user | `404` | `6001` | `Notification could not be found` |
| Delivery is EMAIL/PUSH rather than IN\_APP | `404` | `6001` | `Notification could not be found` |
| Delivery not available for notification-center consumption | `404` | `6001` | `Notification could not be found` |
| Delivery outside the retention window, or removed by cleanup | `404` | `6001` | `Notification could not be found` |
| Delivery has no in-app lifecycle state (integrity violation) | `404` | `6001` | `Notification could not be found` |
| Authentication/session invalid | Identity authenticated-session contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) |
| Per-route budget exceeded (+ `Retry-After`) | `429` | `6009` | `Notification request rate limit exceeded` |
| Known temporary SQL/dependency outage (connection failure, timeout, transient deadlock, rate-limit store unreachable) | `503` | `6008` | `Notification service temporarily unavailable` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` |

* * *

# 48\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | appCode | API `message` | `data` |
| --- | --- | --- | --- | --- |
| Path validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Notification unavailable / not owned / outside retention | `404` | `6001` | `Notification could not be found` | `[]` |
| Authentication/session failure | Identity contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) | `[]` |
| Rate limit exceeded (`Retry-After` header) | `429` | `6009` | `Notification request rate limit exceeded` | `[]` |
| Notification service temporarily unavailable | `503` | `6008` | `Notification service temporarily unavailable` | `[]` |
| Unexpected system failure | `500` | `0000` | `Unexpected system failure` | `[]` |

* * *

# 49\. Frontend Localization Contract

As established platform-wide:

```text
appCode
    → frontend behavior/localization key

message
    → developer-facing API execution description
```

Example:

```text
6001 (NotificationNotFoundException)
```

could map in frontend:

```text
en.json
"6001": "This notification is no longer available."

hi.json
"6001": "<Hindi localized equivalent>"
```

The frontend should not display the API message directly.

* * *

# 50\. Authentication Failure Contract

Do not define Notification-specific codes for:

```text
Access Token Missing

Access Token Expired

Session Revoked

Session Expired

Device Security State Invalid
```

Use the shared Identity/authenticated-session contract.

* * *

# 51\. Idempotency

The endpoint is:

```text
Read-Only

Naturally Idempotent
```

Repeated requests return the current retained notification state.

State may legitimately change between calls if another device performs:

```text
Mark Read

Archive

Dismiss
```

* * *

# 52\. Multi-Device Behavior

Notification state is user-level backend state.

Example:

```text
Mobile marks notification READ
        ↓
Desktop calls Get My Notification
        ↓
inAppStatus = READ
```

There is no separate per-device read state.

* * *

# 53\. Concurrency

No mutation occurs in this endpoint.

The returned state represents:

```text
State at query time
```

If state changes immediately afterward, that is normal.

Mutation endpoints perform their own validation and concurrency handling.

* * *

# 54\. Caching

Every response, success and error, is sent with:

```text
Cache-Control: no-store
```

If the frontend caches detail locally:

```text
Key by authenticated user
+
notificationDeliveryId
```

and invalidate after:

# 54a. Session Activity

Get is a passive session read (`@PassiveSessionRead`). It never extends the session and never marks the notification read, and the server ignores any client claim of polling or user intent (3.5.9.0 Notifications Contract Decisions, NI10).

* * *

# 54b. Rate Limiting

Notification read budget, counted in the shared distributed SQL limiter with this route's own counter key:

```text
120 requests per minute per client IP
(NOTIFICATION_API_READ_RATE_IP_PER_MINUTE)

60 requests per minute per authenticated user
(NOTIFICATION_API_READ_RATE_USER_PER_MINUTE)
```

Exceeding it → `429 / 6009` (Notification request rate limit exceeded) with `Retry-After` in whole seconds. Limiter store unreachable → `503 / 6008` (Notification service temporarily unavailable); the request never passes unchecked (3.5.9.0 Notifications Contract Decisions, NI11).

```text
Read

Archive

Dismiss
```

mutations.

* * *

# 55\. Audit Requirements

Ordinary retrieval of the user's own in-app notification is:

```text
Normal Read
```

and does not generally require immutable Audit.

Do not create:

```text
NOTIFICATION_VIEWED
```

Audit events for every detail fetch unless a future notification type or compliance rule explicitly requires it.

The delivery model already maintains operational notification state separately from immutable Audit.

* * *

# 56\. Logging Requirements

Operational logs may include:

```text
userId

notificationDeliveryId

inAppStatus

traceId

query duration

result
```

Do not routinely log:

```text
Rendered Notification Body

Sensitive Template Variables

Destination Snapshot

Provider Message ID

Provider Credential

FCM Token
```

* * *

# 57\. Security Considerations

The endpoint must:

```text
Require Authentication

Derive user from AuthenticatedPrincipal

Never accept authoritative userId

Enforce delivery ownership

Restrict resource to IN_APP

Restrict to user-consumable delivery state

Conceal other-user resource existence

Return preserved rendered content only

Avoid provider/delivery internals

Keep navigation separate from authorization

Never mutate read state during GET
```

* * *

# 58\. Data Store

```text
SQL
```

Primary entity:

```text
notification_deliveries
```

Ownership:

```text
notification_recipients
```

Parent context:

```text
notifications

notification_types
```

No call is required to:

```text
Azure ACS

FCM

Cosmos Audit
```

for normal detail retrieval.

* * *

# 59\. Repository Query Requirements

The query should retrieve:

```text
One delivery
```

with:

```text
Authenticated User Ownership

IN_APP Channel

DELIVERED Status
```

and necessary joins for:

```text
Parent Notification

Notification Type
```

Do not fetch:

```text
notification_delivery_attempts
```

for this API.

* * *

# 60\. Utilities / Services Used

Conceptually:

```text
NotificationQueryService

NotificationRepository

AuthenticatedPrincipal

getRequestCorrelationId()

isValidUuid()

getUtcNow()
```

No provider adapters or retry services are used.

* * *

# 61\. Constants Used

Notification:

```text
NOTIFICATION_CHANNEL.IN_APP

NOTIFICATION_DELIVERY_STATUS.DELIVERED

NOTIFICATION_IN_APP_STATUS.UNREAD

NOTIFICATION_IN_APP_STATUS.READ

NOTIFICATION_IN_APP_STATUS.ARCHIVED

NOTIFICATION_IN_APP_STATUS.DISMISSED
```

* * *

# 62\. Configuration Used

Relevant configuration includes:

```text
NOTIFICATION_IN_APP_RETENTION_DAYS
    (read-time cutoff, 3.5.9.1 §57)

NOTIFICATION_API_READ_RATE_IP_PER_MINUTE (120)

NOTIFICATION_API_READ_RATE_USER_PER_MINUTE (60)
```

Get is available regardless of `NOTIFICATION_IN_APP_ARCHIVE_ENABLED` / `NOTIFICATION_IN_APP_DISMISS_ENABLED` and of the production and dispatch switches (`NOTIFICATION_ENABLED`, `NOTIFICATION_PROCESSING_ENABLED`, `NOTIFICATION_IN_APP_ENABLED`). The current design supports archive and dismiss and explicitly avoids hard-delete user behavior.

* * *

# 63\. Swagger / OpenAPI

Document:

```text
200 Notification Retrieved

400 Invalid Notification Delivery ID

404 Notification could not be found (6001)

401 / Shared Authentication Failure

429 Notification request rate limit exceeded (6009, Retry-After)

500 Unexpected system failure (0000)

503 Notification service temporarily unavailable (6008)
```

Swagger must document the user-facing domain DTO rather than the underlying SQL entities.

* * *

# 64\. Example Request

```http
GET /api/v1/notifications/
7a25d3fb-a916-480a-81d7-45909cff0510

Authorization: Bearer <access-token>
x-correlation-id: 7fb499b4-a27b-4652-bdd3-c834b50cbd50
```

* * *

# 65\. Example Not Found Response

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "6001",
"message": "Notification could not be found",
  "traceId": "7fb499b4-a27b-4652-bdd3-c834b50cbd50",
  "data": []
}
```

Use the same response when the requested delivery belongs to another user.

* * *

# 66\. Example Validation Failure

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "7fb499b4-a27b-4652-bdd3-c834b50cbd50",
  "data": [
    "notificationDeliveryId must be a valid UUID"
  ]
}
```

* * *

# 67\. Developer Guidelines

## Query by Ownership

Prefer:

```text
delivery ID
+
authenticated user
+
IN_APP
```

in one repository query.

* * *

## Do Not Return `403` for Another User's Notification

Hide existence using:

```text
404
```

* * *

## Do Not Auto-Mark Read

GET is read-only.

* * *

## Preserve Historical Render

Return stored:

```text
rendered_subject

rendered_body

rendered_short_body
```

rather than re-rendering.

* * *

## Keep Navigation Structured

Return the structured parent navigation target.

* * *

## Do Not Expose Delivery Operations

Never expose:

```text
retry state

provider details

destination snapshot

attempt history
```

through this API.

* * *

# 68\. API Summary

```text
API:
Get My Notification

HTTP:
GET /api/v1/notifications/{notificationDeliveryId}

Exposure:
PUBLIC

Authentication:
Required

Authorization:
Authenticated self-service

Target:
Current user's notification

Identifier:
notificationDeliveryId

Channel:
IN_APP only

Delivery Status:
DELIVERED only

Allowed In-App States:
UNREAD
READ
ARCHIVED
DISMISSED

Marks Read:
No

Rendered Content:
Stored delivery snapshot

Navigation:
Structured parent notification target

Other User Resource:
Hidden as 404

Success:
200

Validation:
400 / 0001

Not Found / Not Owned:
404 / 6001 (also outside retention) Authentication:
Shared Identity contract Rate Limit:
120/IP, 60/user per minute;
429 / 6009 + Retry-After Temporary Failure:
503 / 6008 Unexpected Failure:
500 / 0000 Caching:
no-store Session:
passive read

Audit:
No immutable Audit for ordinary self-read

Data Store:
SQL
```

* * *

# 69\. Final Principle

Get My Notification follows:

```text
Authenticated User
        ↓
notificationDeliveryId
        ↓
Recipient Ownership
        ↓
IN_APP
        ↓
DELIVERED
        ↓
Preserved Rendered Content
        +
Current In-App State
        +
Structured Navigation
        ↓
User-Facing Detail
```

while preserving the security rule:

```text
Knowing a notificationDeliveryId
does not prove ownership
and does not grant access.
```
