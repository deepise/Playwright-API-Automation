---
pageId: "90832897"
title: "3.5.9. Notification API Index"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-31T21:12:28.242Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/90832897/3.5.9.+Notification+API+Index"
parentId: "5505026"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.5. API Specification"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9. Notification API Index

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# 1\. Purpose

This page provides the master index of APIs and application contracts owned by the **Notifications module**.

The Notifications module is responsible for:

```text
Notification orchestration

Notification scheduling

Notification cancellation

Audience definition

Recipient resolution

Recipient deduplication

Channel resolution

Template resolution

Template rendering

User notification preferences

EMAIL delivery

PUSH delivery

IN_APP delivery

Retry processing

Provider integration

Delivery tracking

In-app notification lifecycle

Unread badge count

Structured navigation context

Notification idempotency

Notification source correlation
```

Initial supported delivery channels are:

```text
EMAIL

PUSH

IN_APP
```

Initial providers are:

```text
EMAIL
    → Azure Communication Services

PUSH
    → Firebase Cloud Messaging

IN_APP
    → Internal platform delivery
```

The design remains extensible for future channels such as:

```text
SMS

WHATSAPP
```

without introducing channel-specific schemas or API families.

Notifications does not own:

```text
User master data

User email master data

User Devices

Device Push Tokens

Roles

Tenant Membership

Region Membership

Branch Membership

Immutable Audit History
```

Those remain owned by their respective modules.

* * *

# 2\. Base Route

All externally exposed Notifications HTTP APIs use:

```text
/api/v1/notifications
```

Examples:

```text
/api/v1/notifications

/api/v1/notifications/{notificationDeliveryId}

/api/v1/notifications/{notificationDeliveryId}/read

/api/v1/notifications/unread-count

/api/v1/notifications/preferences
```

Internal Notifications capabilities should normally be invoked through application services/interfaces rather than through HTTP inside the modular monolith.

* * *

# 3\. API Exposure Classification

The following values are used throughout this index:

| API Exposure | Meaning |
| --- | --- |
| `PUBLIC` | Exposed through HTTP for frontend/client consumption |
| `INTERNAL` | Used only by backend modules through in-process application contracts/services |
| `BOTH` | Exposed through HTTP and also available through an internal application/service contract |

Important:

```text
INTERNAL
```

does **not** mean:

```text
Internal HTTP endpoint
```

in the current modular monolith.

Preferred architecture:

```text
Identity / Authorization / Tenant / Reporting / etc.
        ↓
Application Service / Port
        ↓
Notifications Module
```

not:

```text
Module
    ↓ HTTP
/internal/notifications/...
```

* * *

# 4\. Notification API & Contract Catalogue

| # | API / Contract | Interface Type | Method | Endpoint / Contract | API Exposure | Primary Consumer | Transport | Purpose |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | List My Notifications | HTTP API | `GET` | `/api/v1/notifications` | `PUBLIC` | Frontend | HTTP/REST | Return paginated IN\_APP notifications for the current authenticated user |
| 2 | Get My Notification | HTTP API | `GET` | `/api/v1/notifications/{notificationDeliveryId}` | `PUBLIC` | Frontend | HTTP/REST | Return one IN\_APP notification belonging to the current authenticated user |
| 3 | Mark Notification Read | HTTP API | `POST` | `/api/v1/notifications/{notificationDeliveryId}/read` | `PUBLIC` | Frontend | HTTP/REST | Mark an eligible IN\_APP notification as `READ` |
| 4 | Archive Notification | HTTP API | `POST` | `/api/v1/notifications/{notificationDeliveryId}/archive` | `PUBLIC` | Frontend | HTTP/REST | Mark an eligible IN\_APP notification as `ARCHIVED` |
| 5 | Dismiss Notification | HTTP API | `POST` | `/api/v1/notifications/{notificationDeliveryId}/dismiss` | `PUBLIC` | Frontend | HTTP/REST | Mark an eligible IN\_APP notification as `DISMISSED` |
| 6 | Get Unread Badge Count | HTTP API | `GET` | `/api/v1/notifications/unread-count` | `PUBLIC` | Frontend | HTTP/REST | Return current user's unread IN\_APP notification count |
| 7 | Get Notification Preferences | HTTP API | `GET` | `/api/v1/notifications/preferences` | `PUBLIC` | Frontend | HTTP/REST | Return current user's configurable notification preferences |
| 8 | Update Notification Preferences | HTTP API | `PUT` | `/api/v1/notifications/preferences` | `PUBLIC` | Frontend | HTTP/REST | Update current user's allowed notification/channel preferences |
| 9 | Request Notification | Application Contract | — | `NotificationRequestService` / equivalent | `INTERNAL` | Backend Modules | In-Process | Create an immediate notification request from another module |
| 10 | Schedule Notification | Application Contract | — | `NotificationScheduleService` / equivalent | `INTERNAL` | Backend Modules | In-Process | Create a notification scheduled for future processing |
| 11 | Cancel Notification | Application Contract | — | `NotificationCancellationService` / equivalent | `INTERNAL` | Backend Modules | In-Process | Cancel an eligible scheduled notification |
| 12 | Resolve Notification Delivery Context | Application Contract | — | `NotificationProcessingService` / equivalent | `INTERNAL` | Notification Workers / Scheduler | In-Process | Resolve delivery eligibility, channels, preferences, templates and destinations; Phase 1 normalization, standalone resolver in Phase 2 |

Total:

```text
8 HTTP APIs

4 Internal Application Contracts

12 Notification APIs / Contracts
```

* * *

# 5\. In-App Notification APIs

```text
GET  /api/v1/notifications

GET  /api/v1/notifications/{notificationDeliveryId}

POST /api/v1/notifications/{notificationDeliveryId}/read

POST /api/v1/notifications/{notificationDeliveryId}/archive

POST /api/v1/notifications/{notificationDeliveryId}/dismiss

GET  /api/v1/notifications/unread-count
```

An IN\_APP delivery acts as the durable notification-center record for a recipient.

Its lifecycle (delivery `status = DELIVERED` throughout) is:

```text
UNREAD → READ → ARCHIVED

UNREAD → DISMISSED
```

Dismiss from `READ` or `ARCHIVED` is `409 / 6002`. Mark Read or Archive on a valid `ARCHIVED` row (one that has `read_at`) is a `200` no-op. Any mutation of an `ARCHIVED` row without `read_at` is `409 / 6002`; such a row is never repaired and `read_at` is never fabricated (NI1, NI2). Repeating an achieved action keeps the original timestamps. Every inbox read and mutation applies the read-time retention window (3.5.9.1 List My Notifications §57, NI6). The parent `expires_at` stops further delivery but does not hide a delivered item (NI8).

Read/archive/dismiss state is recipient-specific and belongs to `notification_deliveries`, not the notification root.

* * *

# 6\. Notification Preference APIs

```text
GET /api/v1/notifications/preferences

PUT /api/v1/notifications/preferences
```

Preferences support:

```text
User
+
Notification Type
+
Channel
```

and broader:

```text
User
+
Category
+
Channel
```

preference models.

User preferences must not override:

```text
Mandatory Notification Policy

Mandatory Channel Policy
```

Marketing/broadcast notifications must continue to respect user preference/consent.

* * *

# 7\. Internal Notification Contracts

The following capabilities are not frontend HTTP APIs in the current modular monolith.

## 7.1 Request Notification

Conceptually:

```text
NotificationRequestService
```

or equivalent application port.

Purpose:

```text
Accept communication intent from another module

Validate notification type

Persist concrete notification

Persist audience selectors

Preserve source correlation

Apply idempotency

Queue asynchronous processing
```

Typical callers include:

```text
Identity

Authorization

User Management

Tenant Management

Reporting

Approval

Platform Operations
```

Examples:

```text
Identity
    → LOGIN_OTP

Identity
    → PASSWORD_RESET

Identity
    → USER_INVITATION

Authorization
    → ROLE_ASSIGNED

Reporting
    → REPORT_READY
```

Notifications owns the communication lifecycle while the originating module remains authoritative for the underlying business event.

* * *

## 7.2 Schedule Notification

Conceptually:

```text
NotificationScheduleService
```

Purpose:

```text
Create a concrete notification

Persist intended audience

Set scheduled_at

Set optional expires_at

Preserve priority

Preserve source correlation

Preserve idempotency

Defer recipient/channel/template resolution
until actual send time
```

Scheduled notifications must resolve current:

```text
Audience membership

Channel configuration

User preferences

Templates

Recipient contact information
```

at processing/send time rather than creation time.

* * *

## 7.3 Cancel Notification

Cancel an owned notification only while `SCHEDULED` or `PENDING`. A successful atomic processing claim ends cancellation. An owned `CANCELLED` row returns its original cancellation details with `alreadyCancelled: true`. Other states refuse cancellation. Only the originating bound module may cancel. Check ownership before returning any cancellation outcome, including already-cancelled success. There are no platform-wide cancellers. Record `NOTIFICATION_CANCELLATION_DENIED` with result `DENIED` durably through Audit outside the refused mutation transaction. Use safe metadata `reason: NOT_OWNING_MODULE`, `requestingModule`, `owningModule` and optional reason code; no notification payload, email, OTP or link. If durable Audit acceptance fails, retain the refusal and surface a transient dependency failure. A harmless lost claim race does not create a denial event.

* * *

## 7.4 Resolve Notification Delivery Context

**Phase 1 / Phase 2 boundary.** Phase 1 normalizes the four decisions and reasons within the existing delivery services, enforces expiry and emits metrics. The separately callable, repeatable, side-effect-free resolver described here is the approved Phase 2 target. Publication does not claim that target is implemented. Existing dispatch services may perform preparation/persistence; they are not evidence of the standalone resolver. Provider dispatch remains outside context resolution.

| Internal outcome | Normalized decision | Reasons |
| --- | --- | --- |
| Policy `PROCEED`, preparation `READY` | `DELIVER` | — |
| Policy `SUPPRESS` | `SUPPRESS` | `USER_PREFERENCE`, `CHANNEL_NOT_ENABLED` (optional channel) |
| Preparation `SUPPRESS` | `SUPPRESS` | `NO_ACTIVE_PUSH_DESTINATION` (optional PUSH, ND21) |
| Policy `SUPPRESS` (recipient) | `NOT_ELIGIBLE` | `RECIPIENT_NOT_ELIGIBLE` |
| Policy `CANCEL` / `EXPIRE` | `NOT_ELIGIBLE` | `NOTIFICATION_CANCELLED` / `NOTIFICATION_EXPIRED` |
| Policy `FAIL`, preparation `FAILED` | `FAILED` | `MAX_ATTEMPTS_EXCEEDED`, `CHANNEL_NOT_ENABLED` (mandatory channel), `NO_ACTIVE_PUSH_DESTINATION` (mandatory PUSH), template, destination and attachment reasons |
| `DEFER`, `SKIP`, waiting for a key | — (not an outcome; retried or left alone) | — |

A persisted suppressed delivery retains its normalized reason in the approved failure/reason storage. The reported implementation uses `notification_deliveries.failure_code`; verify the repository mapping to the entity contract rather than adding another synonymous column.

**Phase 2 gap.** The resolve command and full result DTO of §7–8 are not yet exposed as a separate, repeatable, side-effect-free call.

* * *

# 8\. Public vs Internal Notification Responsibility

Conceptually:

```text
Frontend
        ↓ HTTP
Notification Center / Preferences
        ↓
Notifications

Business Module
        ↓ In-Process
Notification Request
        ↓
Notifications
        ↓ Async Processing
EMAIL / PUSH / IN_APP
```

Frontend APIs are primarily concerned with:

```text
Current User's In-App Notifications

Read State

Archive State

Dismiss State

Unread Count

Preferences
```

Backend modules are concerned with:

```text
Requesting Communication

Scheduling Communication

Cancelling Scheduled Communication
```

* * *

# 9\. Notification Creation Is Not a Public Frontend API

There is no general frontend endpoint such as:

```text
POST /api/v1/notifications
```

for arbitrary user-generated notification creation in the current design.

Notification creation originates from trusted backend modules.

Reason:

```text
Notification Type

Audience

Template Variables

Source Context

Priority

Scheduling

Idempotency
```

are business/system-controlled concerns.

Allowing the frontend to submit arbitrary notification requests would weaken:

```text
Authorization

Template Control

Recipient Control

Security

Auditability
```

* * *

# 10\. Authentication Requirements

All current public Notifications HTTP APIs require:

```text
Authenticated User
```

There are no anonymous Notifications HTTP endpoints.

The normal Identity authenticated-principal/session-validation pipeline applies.

Conceptually:

```text
Access Token
        ↓
Identity Session Validation
        ↓
AuthenticatedPrincipal
        ↓
Notifications API
```

* * *

# 11\. Authorization Requirements

Public self-service APIs operate on:

```text
Current User's Own Notifications

Current User's Own Preferences
```

and generally do not require a separate business permission for basic self-service use.

However:

```text
Notification Ownership
```

must always be enforced.

A caller must never be able to:

```text
Read another user's in-app notification

Mark another user's notification as read

Archive another user's notification

Dismiss another user's notification

Read or modify another user's preferences
```

Future Notification administration/configuration APIs would require explicit Authorization permissions.

* * *

# 12\. Recipient Ownership Boundary

For endpoints using:

```text
notificationDeliveryId
```

the server must validate:

```text
Delivery belongs to a notification_recipient

Recipient.user_id = current authenticated user

Delivery.channel = IN_APP
```

before returning or mutating state.

Do not rely on possession of:

```text
notificationDeliveryId
```

as authorization.

* * *

# 13\. Why Public APIs Use `notificationDeliveryId`

The in-app lifecycle is recipient/channel-specific.

The notification root represents:

```text
One logical business communication
```

which may target:

```text
Many Recipients
+
Many Channels
```

The user's actual in-app record is:

```text
notification_delivery
where channel = IN_APP
```

Therefore state operations such as:

```text
READ

ARCHIVED

DISMISSED
```

should target the recipient's IN\_APP delivery rather than the global `notification_id`.

This aligns with the data model where read state is stored on `notification_deliveries`.

* * *

# 14\. List My Notifications

Conceptually:

```text
GET /api/v1/notifications
```

Returns the authenticated user's IN\_APP notification-center records.

Filters (NI5, NI7):

```text
inAppStatus

category          (NOTIFICATION_CATEGORY: TRANSACTIONAL, OPERATIONAL, SYSTEM, MARKETING, BROADCAST)

notificationType  (catalogue code, any status)

from / to         (on notification_deliveries.created_at, inclusive,
                   intersected with the retention window)
```

Default view: `UNREAD` + `READ`. `ARCHIVED` and `DISMISSED` appear only through an explicit `inAppStatus` filter, subject to ownership and retention. A date range that lies entirely before the retention window returns `200` with an empty page and `total 0`. The complete filter contract is in 3.5.9.1 List My Notifications.

* * *

# 15\. Pagination

`List My Notifications` must use the platform pagination convention because notification-center history grows over time.

Standard query parameters:

```text
page

limit
```

Defaults:

```text
page = 1

limit = 20
```

Maximum:

```text
100
```

Response includes:

```json
{
  "httpStatus": 200,
  "message": "Notifications retrieved successfully",
  "traceId": "...",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 137
  }
}
```

The platform ADR already establishes offset pagination with sibling `meta` for potentially unbounded list endpoints.

* * *

# 16\. Get My Notification

Conceptually:

```text
GET /api/v1/notifications/{notificationDeliveryId}
```

Returns the authenticated user's notification detail.

Projection may include:

```text
Notification Type

Category

Priority

Channel

Rendered Title

Rendered Body

Created / Delivered Timestamp

In-App Status

Read Timestamp

Structured Navigation Target

Source Resource Context
```

It must not expose:

```text
Other Recipients

Provider Secrets

FCM Tokens

Provider Credentials

Sensitive Internal Retry Metadata
```

* * *

# 17\. Mark Notification Read

Endpoint:

```text
POST /api/v1/notifications/{notificationDeliveryId}/read
```

The data model explicitly requires an explicit backend mark-as-read operation.

Server validates:

```text
Current user owns delivery

channel = IN_APP

Current state permits transition
```

Then:

```text
in_app_status = READ

read_at = current UTC
```

Frontend navigation and read-state mutation remain separate concerns.

* * *

# 18\. Archive Notification

Endpoint:

```text
POST /api/v1/notifications/{notificationDeliveryId}/archive
```

Transition:

```text
READ
        ↓
ARCHIVED
```

Persist:

```text
archived_at = current UTC
```

No hard deletion occurs.

* * *

# 19\. Dismiss Notification

Endpoint:

```text
POST /api/v1/notifications/{notificationDeliveryId}/dismiss
```

Transition:

```text
UNREAD
        ↓
DISMISSED
```

Persist:

```text
dismissed_at = current UTC
```

The product may differentiate the user experience of:

```text
ARCHIVED

vs

DISMISSED
```

while both remain durable backend states.

* * *

# 20\. Get Unread Badge Count

Endpoint:

```text
GET /api/v1/notifications/unread-count
```

Unread count is derived from notification deliveries where:

```text
recipient.user_id = current user

channel = IN_APP

delivery.status = DELIVERED

in_app_status = UNREAD
```

Conceptually:

```text
COUNT(IN_APP + UNREAD)
```

No separate unread-counter table is required initially.

The count has no feature switch: `NOTIFICATION_IN_APP_UNREAD_COUNT_ENABLED` is retired (NI3). Only deliveries with `created_at` inside the retention window are counted, and a row whose `in_app_status` is null is never counted. The count is a passive session read (NI10).

* * *

# 21\. Get Notification Preferences

Endpoint:

```text
GET /api/v1/notifications/preferences
```

Returns current user's effective/configurable preference representation.

The response should distinguish where useful between:

```text
User-Controlled Preference

Mandatory Notification

Mandatory Channel

Non-Configurable Policy
```

so the frontend does not present an editable switch where the platform policy forbids disabling the communication.

* * *

# 22\. Update Notification Preferences

Endpoint:

```text
PUT /api/v1/notifications/preferences
```

Purpose:

```text
Update current user's allowed preference selections
```

The service must reject attempts to disable mandatory communication.

Examples:

```text
Security Alert
EMAIL mandatory = true
    → user cannot disable

Marketing Campaign
EMAIL optional = true
    → user may disable
```

Preference changes may warrant immutable Audit events depending on whether the change is security/compliance significant. The Notifications model explicitly separates operational preference state from immutable Audit history.

* * *

# 23\. Notification Channels

Current channels:

```text
EMAIL

PUSH

IN_APP
```

Future channels:

```text
SMS

WHATSAPP
```

The API/application-contract design must remain channel-extensible.

Do not introduce separate contracts such as:

```text
EmailNotificationRequest

PushNotificationRequest

SmsNotificationRequest

WhatsAppNotificationRequest
```

as the main business-facing abstraction.

Preferred:

```text
Notification Request
        ↓
Notification Type
        ↓
Configured Channels
```

The data model intentionally separates channel from provider.

* * *

# 24\. Push Notification Boundary

Notifications does not own:

```text
user_devices

device_push_tokens
```

For push delivery:

```text
Notification Recipient
        ↓
user_id
        ↓
Notifications requests active registrations
        ↓
Identity
        ↓
0..N active device_push_tokens
        ↓
FCM
```

A single recipient may therefore receive PUSH on multiple active devices.

Notifications must not directly mutate Identity device-token tables.

If FCM reports an invalid/unregistered registration:

```text
Notifications
        ↓
Internal Identity Contract
        ↓
Identity updates device_push_tokens lifecycle
```

* * *

# 25\. Recipient Resolution

Notifications supports audiences such as:

```text
USER

Multiple Explicit Users

ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

Recipient resolution occurs at:

```text
Send Time
```

and resolved users are deduplicated.

One user matching multiple audience selectors must result in:

```text
One notification_recipient
```

for the logical notification.

* * *

# 26\. Scheduled Notification Resolution

Scheduled notifications intentionally do not freeze all recipient/delivery state at schedule creation.

At send time, resolve current:

```text
Audience Membership

User Status

Recipient Contact Information

Notification Type Configuration

Channel Configuration

User Preferences

Locale

Template
```

This ensures scheduled communications reflect current platform state.

* * *

# 27\. Idempotency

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

# 28\. Source Correlation

Internal requests preserve source context including where applicable:

```text
source_module

source_event_type

resource_type

resource_id

correlation_id
```

Example:

```text
source_module = REPORTING

source_event_type = REPORT_GENERATED

resource_type = REPORT

resource_id = R100

notification_type = REPORT_READY
```

The source module remains authoritative for the referenced business resource.

* * *

# 29\. Template Resolution

Templates are:

```text
Database-Driven

Channel-Specific

Locale-Specific

Provider-Independent
```

Each template defines its required placeholders.

Runtime processing must:

```text
Resolve Template

Validate Required Placeholders

Render Content

Fail Safely When Required Values Are Missing
```

Initial locale support uses English fallback while remaining localization-ready.

* * *

# 30\. User Preferences and Mandatory Policies

Preference resolution occurs per recipient/channel.

Conceptually:

```text
Resolved Recipient
        ↓
Notification Type Policy
        ↓
Channel Policy
        ↓
User Preference
        ↓
DELIVER or SUPPRESS
```

Mandatory notification/channel policy overrides user preference where configured.

Broadcast scope does not bypass individual optional preferences.

* * *

# 31\. Channel Failure Independence

Delivery success/failure is independent per:

```text
Recipient
+
Channel
```

Example:

```text
U100

EMAIL
    → DELIVERED

PUSH
    → FAILED

IN_APP
    → DELIVERED
```

The recipient may become:

```text
PARTIALLY_FAILED
```

rather than causing all channels to be marked failed.

* * *

# 32\. Retry Processing

Retry behavior belongs to asynchronous delivery processing rather than frontend APIs.

Retryable examples:

```text
Provider Timeout

Provider Unavailable

Temporary Network Failure

Provider Rate Limit
```

Non-retryable examples:

```text
Invalid Destination

Permanent Provider Rejection

Invalid Push Token
```

Detailed attempts remain in:

```text
notification_delivery_attempts
```

while summarized delivery state remains in:

```text
notification_deliveries
```

* * *

# 33\. Notification Attachments

Attachment metadata already exists in the data model, while binary content lives in:

```text
Azure Blob Storage
```

Attachment delivery is planned for:

```text
Phase 2
```

Therefore no attachment-management HTTP API is part of the current Notifications API Index.

When attachment delivery becomes active, the existing internal notification request contract can be extended to reference approved attachment metadata/storage references rather than adding a completely separate notification creation API.

* * *

# 34\. Notification Administration APIs

Current phase does not expose general administration CRUD APIs for:

```text
Notification Types

Notification Type Channels

Templates

Provider Configuration

Delivery Attempts
```

These remain:

```text
System-defined / seeded / operationally configured
```

in the current phase.

If administrative configuration UI is introduced later, a separate API group can be added with Authorization permissions such as:

```text
NOTIFICATION.TYPE.READ

NOTIFICATION.TYPE.UPDATE

NOTIFICATION.TEMPLATE.READ

NOTIFICATION.TEMPLATE.UPDATE
```

or equivalent finalized permission names.

These future administration APIs are not included in the current count of 12.

* * *

# 35\. Audit Boundary

Notifications owns operational lifecycle such as:

```text
Notification Status

Recipient Resolution

Delivery Status

Retry Attempts

Provider Result

In-App Read State

Preferences
```

Immutable platform Audit remains separate.

Examples that may warrant Audit events include:

```text
Notification configuration changed

Scheduled notification cancelled

Critical mandatory notification permanently failed

Administrative preference change
```

Ordinary provider attempts do not automatically require immutable Audit events.

In-app fetch, read, archive and dismiss never publish Audit events. Their state columns (`in_app_status`, `read_at`, `archived_at`, `dismissed_at`) and operational telemetry are the record (NI9).

* * *

# 36\. Authentication and Session Errors

All public Notification HTTP APIs use the shared authenticated-session validation pipeline.

Therefore common failures such as:

```text
Access Token Missing

Access Token Expired

Session Expired

Session Revoked

Device Security State Invalid
```

should follow the platform/Identity authenticated-session error contract rather than inventing a unique Notifications appCode for every endpoint.

Notification-specific appCodes should represent:

```text
Notification Resource / State Errors

Preference Policy Errors

Notification Operation Errors
```

Individual endpoint specifications will define the complete frontend-visible error contract.

All inbox GET routes (List My Notifications, Get My Notification, Get Unread Badge Count) are passive session reads and never extend the session idle timeout. The server does not vary its behaviour on any client-supplied polling or activity flag (NI10). Mark Read, Archive and Dismiss are meaningful user actions and renew the session normally.

* * *

# 37\. API Message and Frontend Localization Contract

Application error codes are the stable frontend contract for:

```text
Programmatic Error Handling

Localization

User-Facing Message Mapping
```

Example:

```text
API:

appCode = 6001
message = Notification could not be found
```

Frontend:

```text
en.json
6001 = "Notification not found."

hi.json
6001 = "<Hindi localized equivalent>"
```

The API message never discloses ownership (see §40).

The API:

```text
message
```

is developer-facing and intended for:

```text
Developers

Swagger / OpenAPI

Integration Testing

Troubleshooting
```

However, messages remain externally observable and must not expose:

```text
Sensitive Internal Data

Provider Secrets

Other User Information

Unauthorized Resource Existence
```

* * *

# 38\. Success Response Contract

All Notification HTTP APIs use the platform success envelope:

```json
{
  "httpStatus": 200,
  "message": "Notifications retrieved successfully",
  "traceId": "a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "data": {}
}
```

Paginated responses additionally contain sibling:

```json
{
"meta": {
  "page": 1,
  "limit": 20,
  "total": 137
}
}
```

The controller returns the endpoint DTO/array.

The global:

# 38a. Caching, Rate Limits and Availability (all public inbox and preference routes)

Every response carries `Cache-Control: no-store`.

Per-route budgets apply in the shared distributed SQL limiter, with a separate counter key for each route (NI11):

| Budget | Routes | Per IP | Per user |
| --- | --- | --- | --- |
| Read | List My Notifications, Get My Notification, Get Unread Badge Count, Get Notification Preferences | 120 per minute (`NOTIFICATION_API_READ_RATE_IP_PER_MINUTE`) | 60 per minute (`NOTIFICATION_API_READ_RATE_USER_PER_MINUTE`) |
| Write | Mark Notification Read, Archive Notification, Dismiss Notification, Update Notification Preferences | 60 per minute (`NOTIFICATION_API_WRITE_RATE_IP_PER_MINUTE`) | 20 per minute (`NOTIFICATION_API_WRITE_RATE_USER_PER_MINUTE`) |

Exceeding a budget returns `429 / 6009` (Notification request rate limit exceeded) with `Retry-After` in whole seconds. If the limiter store is unreachable, the request returns `503 / 6008` (Notification service temporarily unavailable) and never passes unchecked.

A known temporary SQL/dependency outage returns `503 / 6008`; `500 / 0000` (Unexpected system failure) is used only for unexpected, unclassified failures. Inbox reads and Mark Read remain available while notification production or dispatch is disabled; Archive and Dismiss honour their switches (`NOTIFICATION_IN_APP_ARCHIVE_ENABLED`, `NOTIFICATION_IN_APP_DISMISS_ENABLED`) and return `403 / 6003` (Notification feature is disabled in this environment) when switched off.

```text
SuccessResponseInterceptor
```

creates the HTTP envelope.

* * *

# 39\. Error Response Contract

All Notification HTTP APIs use the platform error envelope:

```json
{
  "httpStatus": 404,
  "httpError": "Not Found",
  "appCode": "6001",
  "message": "Notification could not be found",
  "traceId": "a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
  "data": []
}
```

Validation errors use:

```text
appCode = 0001
```

and return individual validation failures in:

```text
data[]
```

Other errors return:

```json
{
"data": []
}
```

Notifications uses the app-code range `6000–6999`. The canonical public-message table is on 3.5.9.0 Notifications Contract Decisions, and every Notifications page uses its exact wording.

* * *

# 40\. Public Resource Ownership Rule

For resource-specific endpoints, unauthorized users should not receive details proving another user's notification exists.

For example:

```text
User A requests User B's notificationDeliveryId
```

The API should generally respond as if the resource is not available to User A, rather than revealing:

```text
Notification exists but belongs to someone else
```

Mapping: `404 / 6001` (Notification could not be found), identical for a delivery that is missing, not owned, on the wrong channel, not delivered, without in-app state, or outside the retention window.

* * *

# 41\. No Hard Delete

The current Notifications design explicitly avoids user hard-delete behavior.

Users may:

```text
READ

ARCHIVE

DISMISS
```

an in-app notification.

They do not physically delete notification records.

Notification retention/cleanup is controlled by system retention policy.

* * *

# 42\. Structured Navigation

Notification responses may expose structured navigation context derived from:

```text
notifications.navigation_target_json
```

Example conceptually:

```json
{
  "targetType": "REPORT_DETAILS",
  "resourceType": "REPORT",
  "resourceId": "R100",
  "action": "VIEW"
}
```

Do not make raw frontend route strings the authoritative persisted contract.

The frontend translates the structured target into its current routing/deep-link behavior.

* * *

# 43\. Public Notification DTO Principle

Frontend notification responses should expose only the projection required for the user's notification center.

Typical fields may include:

```text
notificationDeliveryId

notificationType

category

priority

title

body

inAppStatus

createdAt

deliveredAt

readAt

archivedAt

dismissedAt

navigationTarget

sourceResource
```

Do not expose operational/provider internals such as:

```text
Provider Message ID

Provider Error Payload

Destination Snapshot where not needed

FCM Registration Token

Retry Attempt Metadata

Template Internal ID unless needed

Recipient Resolution Metadata

Other Recipient IDs
```

* * *

# 44\. Internal Notification Request Contract Principle

The module identity is a stable uppercase domain code (for example `IDENTITY`), injected into a module-bound Notifications client by trusted composition code. It is not a command field. The binding controls ownership and idempotency scope; folder names remain lowercase. No public DTO can override actor or module context. Reconcile historical source-module values without reopening reserved keys; see the decisions page migration rules.

Canonical commands use `notificationType`, `requestedChannels`, `audienceType` and `audienceValue`. Request is immediate-only and rejects `scheduledAt`; Schedule requires a valid future `scheduledAt` and rejects secret values. Both require a non-blank idempotency key. See the linked Request and Schedule contracts for DTOs and serialized commands.

* * *

# 45\. Internal Notification Request Result

Immediate acceptance: `notificationId`, `status: PENDING`, `accepted: true`, `duplicate`, `requestedAt`, optional trusted `correlationId`. Scheduled acceptance narrows status to `SCHEDULED` and adds original `scheduledAt` / optional `expiresAt`. Dates are `Date` in process and ISO-8601 in serialized examples. Drop `created`; provider delivery is asynchronous. A replay returns the original acceptance, not the current processing state.

* * *

# 46\. Immediate vs Scheduled Notification

Immediate: persist `PENDING`, durably hand off and process asynchronously. Scheduled: persist `SCHEDULED`; when due, atomically claim directly as `PROCESSING` and dispatch. There is no scheduled intermediate `PENDING` window. The poll default is 60 seconds and configurable, including 30 seconds; immediate requests do not wait for the scheduled poll.

* * *

# 47\. Cancellation Scope

Only owned `SCHEDULED` and `PENDING` rows may become `CANCELLED`. `PROCESSING` is not cancellable, even before provider submission. Owned `CANCELLED` is idempotent success. All other terminal states refuse cancellation; reload a lost race to report its actual outcome.

* * *

# 48\. Expiry

Never resolve or deliver an expired notification, regardless of `NOTIFICATION_EXPIRY_ENABLED`. That flag controls only the cleanup/normalization job. Check expiry at claim, preparation and retry; a disabled-module hold must not extend the original expiry.

* * *

# 49\. Priority

| Notification type | Maximum priority |
| --- | --- |
| `LOGIN_OTP` | `CRITICAL` |
| `ACTIVATION_OTP` | `CRITICAL` — **approved future metadata**, applied when the type is added; not currently seeded or usable |
| `PASSWORD_RESET` | `CRITICAL` |
| `USER_INVITATION` | `CRITICAL` |
| `SECURITY_ALERT` | `CRITICAL` |
| `PASSWORD_CHANGED` | `HIGH` |
| `APPROVAL_REQUESTED` | `HIGH` |
| `SYSTEM_MAINTENANCE` | `HIGH` |
| `USER_WELCOME` | `NORMAL` |
| `APPROVAL_APPROVED` | `NORMAL` |
| `APPROVAL_REJECTED` | `NORMAL` |
| `REPORT_READY` | `NORMAL` |
| `BROADCAST_MESSAGE` | `NORMAL` |
| `MARKETING_CAMPAIGN` | `LOW` |

- **Storage.** The cap is stored in `notification_types.max_priority` (`NVARCHAR(20) NULL`). CHECKs

keep it a known priority and never below `default_priority`. The type seeder writes and reconciles it, and defaults are unchanged.

- **Missing cap.** A type with no stored maximum is capped at its own default.

- **Release order.** Apply the follow-up schema migration and reconcile/verify caps for all existing types before enabling enforcing application instances. Verify LOGIN\_OTP, PASSWORD\_RESET and USER\_INVITATION accept CRITICAL. Run seeding during a controlled rollout before traffic is switched; a window that refuses Identity authentication/recovery messages is unacceptable. Unknown custom types with a missing cap still use their own default. ACTIVATION\_OTP remains future metadata until its type/channel/template prerequisites exist.

* * *

# 50\. Notification Status Is Backend-Owned

Frontend must not directly set:

```text
Notification Orchestration Status

Delivery Status

Recipient Processing Status

Provider Attempt Status
```

The only current user-controlled in-app lifecycle operations are:

```text
READ

ARCHIVE

DISMISS
```

and allowed preference updates.

* * *

# 51\. Provider Independence

The Notification API/application contracts should remain independent of:

```text
Azure ACS

FCM
```

as business-level concepts.

Do not expose provider-specific request structures through the core contracts.

Provider details belong to:

```text
Notification Infrastructure

Delivery Attempts

Operational Diagnostics
```

This allows future provider replacement without changing business-module contracts.

* * *

# 52\. Detailed API Specification Template

Each Notification API should be documented using the same detailed structure used for Identity and Authorization APIs.

At minimum include:

```text
API Name

Purpose

Interface Type

API Exposure

Primary Consumer

Transport

HTTP Method / Contract Name

Endpoint

Authentication Requirement

Authorization Requirement

Required Permission

Applicable Scope

Request Headers

Response Headers

Request DTO

Field Validation

Processing Flow

Entities Used

Configuration Used

Constants Used

Utilities / Services Used

Transaction Boundary

Concurrency Requirements

Idempotency

Success HTTP Status

Success Message

Success Response DTO

HTTP Success Response

Internal Failure Conditions

Public Application Error Codes

Internal vs Public Failure Mapping

Complete Frontend-Visible Error Contract

Audit Events

Security Considerations

Logging Requirements

Swagger / OpenAPI

Developer Guidelines

API Summary

Final Principle
```

For internal application contracts additionally document:

```text
Input Contract

Output Contract

Caller Responsibility

Notifications Responsibility

Synchronous vs Asynchronous Boundary

Idempotency Requirements

Failure / Retry Semantics

Outbox / Queue Behavior

Cross-Module Ownership
```

* * *

# 53\. API Specification Sequence

The detailed specifications should be created in this order:

```text
3.5.9.1  List My Notifications

3.5.9.2  Get My Notification

3.5.9.3  Mark Notification Read

3.5.9.4  Archive Notification

3.5.9.5  Dismiss Notification

3.5.9.6  Get Unread Badge Count

3.5.9.7  Get Notification Preferences

3.5.9.8  Update Notification Preferences

3.5.9.9  Request Notification

3.5.9.10 Schedule Notification

3.5.9.11 Cancel Notification

3.5.9.12 Resolve Notification Delivery Context
```

* * *

# 54\. API Count Summary

```text
Public HTTP APIs:
8

Internal Application Contracts:
4

Total:
12
```

No Notification administration/template-management APIs are included in the current phase.

No attachment-management APIs are included in the current phase.

No provider-specific APIs are exposed through this module's business surface.

* * *

# 55\. Module Boundary Summary

Notifications owns:

```text
Notification Types

Notification Channels

Templates

Notification Orchestration

Audience Definitions

Recipient Materialization

Notification Preferences

Scheduling

Rendering

Delivery

Retry

Provider Integration

In-App Lifecycle

Attachment Associations
```

Identity owns:

```text
Users

Current Email

Authentication

User Devices

Device Push Tokens
```

Authorization owns:

```text
Roles

Permissions

User-Role Assignments

Authorization Scopes
```

Tenant/User Management owns authoritative:

```text
Tenant

Region

Branch

Organizational Membership
```

Audit owns:

```text
Immutable Audit Events
```

The Notifications module may consume these module contracts but must not directly mutate their owned persistence.

* * *

# 56\. Final Principle

The Notifications API surface separates two concerns:

```text
User Notification Experience
        ↓
PUBLIC HTTP APIs

versus

Business Communication Orchestration
        ↓
INTERNAL Application Contracts
```

The governing architecture is:

```text
Business Module
        ↓
Notification Request
        ↓
Persist / Schedule
        ↓
Resolve At Send Time
        ↓
Audience
        ↓
Recipient
        ↓
Preference
        ↓
Channel
        ↓
Template
        ↓
Delivery
        ↓
Provider / IN_APP
```

while frontend interaction remains focused on:

```text
List

View

Read

Archive

Dismiss

Unread Count

Preferences
```

This preserves:

```text
Module Boundaries

Asynchronous Processing

Channel Extensibility

Provider Independence

Idempotency

Recipient Privacy

Future SMS / WhatsApp Support
```

## Approved contract decisions

3.5.9.0 Notifications Contract Decisions [[3.5.9.0. Notifications Contract Decisions]] records ND1–ND21, DTOs, error classification, caps, limits, migration safety and release gates. It records design approval rather than CI completion.

## Change note (2026-11-01, My Page)

The internal contract Request Notification (3.5.9.9) gained the EXTERNAL\_EMAIL audience: an email address that is not a platform user, accepted only for notification types flagged allows\_external\_recipients (3.6.9.1) and only on the EMAIL channel, with misuse refused as 6010 "External recipient not allowed" (an internal code, never returned by 3.5.9.1-3.5.9.8). The recipient table allows a null user id beside an external email (3.6.9.6) and the audience table the new audience type (3.6.9.5). Two notification types were added, SALES\_PAYMENT\_DETAILS (Sales CRM, to an external contact) and TARGET\_REASSIGNMENT\_REQUESTED (Approvals), taking the seeded catalogue to 18 types, 39 type-channel mappings and 26 templates (3.7.5, 3.7.6, 3.7.7). No HTTP route or API count changes. Implemented on local branch feat/my-page; local validation only, GitHub CI and deployment unverified.
