---
pageId: "87752721"
title: "3.4.10.1. Notification Module Utilities"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-11-19T06:39:37.572Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/87752721/3.4.10.1.+Notification+Module+Utilities"
parentId: "7110657"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.4. Platform Services","3.4.10. Notification / Alert Service"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.4.10.1. Notification Module Utilities

**Contract reconciliation —** 2026-10-11

|  |
| --- |

# 1\. Purpose

This page defines Notification-specific utilities, services, policy evaluators, provider abstractions, and orchestration components.

These components encode Notification domain behavior such as:

```
Notification creation

Template resolution and rendering

Placeholder validation

Audience resolution

Recipient resolution

Preference evaluation

Channel selection

Notification scheduling

Delivery orchestration

Email delivery

Push delivery

In-App notification lifecycle

Retry policy

Provider response handling

Delivery-attempt tracking

Notification expiry/cancellation

Attachment handling

Notification audit events
```

Generic technical capabilities remain under:

```
3.4.1. Global Utilities
```

Notifications consumes those shared capabilities but owns Notification-specific behavior.

* * *

# 2\. Notification Module Utilities / Services

| Utility / Service | Purpose |
| --- | --- |
| `NotificationService` | Main application-facing facade for creating and managing notifications |
| `NotificationDispatchService` | Coordinates dispatch of a notification across recipients and channels |
| `NotificationTemplateService` | Resolves the appropriate template by notification type, channel, locale, and status |
| `NotificationTemplateRenderer` | Renders resolved notification templates using validated placeholder data |
| `NotificationPlaceholderValidator` | Validates supplied placeholder data against the selected template requirements |
| `NotificationAudienceResolver` | Resolves audience selectors such as USER, ROLE, TENANT, REGION, BRANCH, and ALL\_USERS |
| `NotificationRecipientService` | Materializes resolved users into notification recipient records |
| `NotificationPreferenceEvaluator` | Determines whether a notification/channel may be delivered based on user preferences and mandatory-notification rules |
| `NotificationChannelResolver` | Determines applicable enabled channels for a notification type |
| `NotificationDeliveryService` | Coordinates recipient × channel delivery lifecycle |
| `NotificationDeliveryPolicyEvaluator` | Determines whether a delivery is currently eligible for processing |
| `NotificationRetryPolicyEvaluator` | Determines whether a failed delivery is retryable and calculates the next retry |
| `NotificationProviderRouter` | Resolves the configured provider implementation for a notification channel |
| `EmailNotificationProvider` | Notification-owned provider contract for EMAIL delivery |
| `PushNotificationProvider` | Notification-owned provider contract for PUSH delivery |
| `AcsEmailProvider` | Azure Communication Services implementation of `EmailNotificationProvider` |
| `FcmPushProvider` | Firebase Cloud Messaging implementation of `PushNotificationProvider` |
| `NotificationDestinationResolver` | Resolves the actual destination required for a recipient/channel |
| `PushDeviceResolver` | Resolves active Identity-owned device push registrations for PUSH delivery |
| `InAppNotificationService` | Manages UNREAD, READ, ARCHIVED, and DISMISSED in-app lifecycle |
| `NotificationScheduleService` | Coordinates scheduled notification lifecycle and cancellation |
| `NotificationAttachmentService` | Validates and manages notification attachment metadata/references |
| `NotificationAuditPublisher` | Publishes Notification-specific audit events through shared audit infrastructure |
| `NotificationContextBuilder` | Builds normalized Notification processing context |
| `NotificationFailureReasonResolver` | Maps provider/internal failures to standardized Notification failure reasons |
| `NotificationReconciliationService` | Detects and reconciles inconsistent Notification delivery state |

* * *

# 3\. `NotificationService`

NotificationService remains the Notifications-owned facade. Expose a module-bound client through dependency injection rather than allowing callers to submit `sourceModule`. It accepts canonical Create/Schedule/Cancel command/result DTOs, validates intent/limits/policies and preserves typed permanent/disabled/transient classifications. The module identity is a stable uppercase domain code (for example `IDENTITY`), injected into a module-bound Notifications client by trusted composition code. It is not a command field. The binding controls ownership and idempotency scope; folder names remain lowercase. No public DTO can override actor or module context. Reconcile historical source-module values without reopening reserved keys; see the decisions page migration rules.

* * *

# 4\. `NotificationDispatchService`

Purpose:

```
Coordinate end-to-end notification dispatch.
```

Conceptually:

```
Notification
    ↓
Validate notification state
    ↓
Resolve audience
    ↓
Resolve recipients
    ↓
Resolve channels
    ↓
Evaluate preferences
    ↓
Create eligible deliveries
    ↓
Dispatch asynchronously
```

It should coordinate dedicated services rather than contain all delivery logic itself.

It must not contain provider-specific Azure ACS or Firebase implementation details.

* * *

# 5\. `NotificationTemplateService`

Purpose:

```
Resolve the correct template for a notification delivery.
```

Resolution considers:

```
Notification Type

Channel

Locale

Template Status
```

Conceptually:

```
USER_INVITATION
        +
EMAIL
        +
en
        ↓
NotificationTemplateService
        ↓
Active EMAIL / en Template
```

Localization fallback:

```
Requested Locale
        ↓
Matching active template?
        │
        ├── YES → Use it
        │
        └── NO
              ↓
            English
```

Template selection policy belongs to Notifications.

* * *

# 6\. `NotificationPlaceholderValidator`

Purpose:

```
Validate template input before rendering or queueing delivery.
```

Example template requires:

```
userName

bankName

invitationUrl
```

Input:

```json
{
  "userName": "Hardik",
  "bankName": "ABC Bank"
}
```

Result:

```
INVALID

Missing:
invitationUrl
```

Validation should happen before provider delivery.

The validator owns Notification placeholder semantics; it should not be moved to Shared.

* * *

# 7\. `NotificationTemplateRenderer`

Purpose:

```
Render notification content from a resolved template and validated placeholder data.
```

Example:

```
Template

Hello {{userName}},
You have been invited to {{bankName}}.
```

plus:

```json
{
  "userName": "Hardik",
  "bankName": "ABC Bank"
}
```

produces rendered notification content.

The renderer should support channel-specific output such as:

```
EMAIL
    → Subject
    → HTML Body
    → Text Body

PUSH
    → Title
    → Body

IN_APP
    → Title
    → Body
```

The **Notification-specific renderer orchestration** remains inside Notifications.

The generic interpolation engine itself can be Shared, as discussed later.

* * *

# 8\. `NotificationAudienceResolver`

Purpose:

```
Resolve the intended Notification audience into actual users.
```

Supported audience types:

```
USER

USERS

ROLE

TENANT

REGION

BRANCH

ALL_USERS
```

Example:

```
Audience:
TENANT = BANK_A

        ↓

NotificationAudienceResolver

        ↓

User U100
User U101
User U102
...
```

Recipient resolution happens at **send/dispatch time**, as we established.

The resolver must use authoritative module contracts.

For example:

```
ROLE
    ↓
Authorization capability

TENANT / REGION / BRANCH
    ↓
Tenant/User Management capability
```

Notifications must not directly query Authorization or Tenant-owned repositories.

* * *

# 9\. `NotificationRecipientService`

Purpose:

```
Materialize resolved users as Notification recipients.
```

Responsibilities:

```
Create notification_recipients

Prevent duplicate recipient creation

Preserve audience provenance where required

Support batched recipient creation

Maintain recipient processing state
```

Example:

```
TENANT = BANK_A
        ↓
45,000 resolved users
        ↓
Process in controlled batches
        ↓
notification_recipients
```

The service must support large audiences without loading the entire population into application memory.

* * *

# 10\. `NotificationPreferenceEvaluator`

Purpose:

```
Determine whether a notification may be delivered
to a user through a particular channel.
```

One shared `NotificationPreferenceEvaluator` serves GET preferences, PUT validation, dispatch and send time (approved 2026-10-15). It evaluates in this fixed order:

```
Mandatory channel
        ↓
Explicit TYPE + channel preference
        ↓
Explicit CATEGORY + channel preference
(category = the notifications.category snapshot at dispatch and send)
        ↓
MARKETING consent default (false)
        ↓
Channel default
        ↓
Platform default
```

Only a mandatory **channel** overrides preferences. A mandatory notification type does not by itself make every channel mandatory.

Example:

```
MARKETING_CAMPAIGN
+
EMAIL
+
User EMAIL preference = DISABLED

        ↓

SKIP (USER_PREFERENCE)
```

But:

```
PASSWORD_RESET
+
EMAIL
+
Mandatory EMAIL channel mapping

        ↓

DELIVER
```

A preference suppression records `USER_PREFERENCE` and the `preference_suppressed` metric.

**Mandatory-channel rule** (applied by `NotificationChannelResolver`):

When a trusted request names channels and omits an ACTIVE mandatory channel of the type, the resolver adds that mandatory channel. It does not reject the request **for that omission**. This is the only relaxation. Every other rule still applies and still rejects or fails as specified:

- invalid channel or type validation (a requested channel with no active mapping is rejected, 3.6.9.2 §12);

- scheduling restrictions;

- priority caps;

- secret-payload rules;

- recipient eligibility.

A mandatory path that is broken (the mapping is INACTIVE, the channel is disabled in the environment, or a mandatory type has no ACTIVE mandatory mapping) is a FAILED delivery with `CHANNEL_NOT_ENABLED`. It never falls back to optional channels and is never `USER_PREFERENCE`.

* * *

# 11\. `NotificationChannelResolver`

Purpose:

```
Determine which channels apply to a notification type.
```

Example:

```
USER_INVITATION

Configured channels:

EMAIL     ACTIVE
PUSH      ACTIVE
IN_APP    ACTIVE

        ↓

EMAIL
PUSH
IN_APP
```

This should use:

```
notification_type_channels
```

rather than hard-coded logic such as:

```
if (notificationType === 'USER_INVITATION') {
  sendEmail();
}
```

Future:

```
SMS

WHATSAPP
```

can then participate without redesigning the Notification Type entity.

* * *

# 12\. `NotificationDeliveryService`

Purpose:

```
Coordinate the lifecycle of one recipient × channel delivery.
```

Responsibilities:

```
Create delivery

Validate delivery eligibility

Transition delivery state

Invoke provider

Capture provider result

Create delivery attempt

Handle success

Handle failure

Coordinate retry

Mark final failure
```

Conceptually:

```
Recipient U100
+
EMAIL
        ↓
NotificationDelivery
        ↓
ACS Provider
        ↓
SENT / FAILED
```

Provider-specific logic should remain outside this service.

* * *

# 13\. `NotificationDeliveryPolicyEvaluator`

Purpose:

```
Determine whether a delivery is currently eligible to execute.
```

Checks include:

```
Notification not cancelled

Notification not expired

Notification scheduled time reached

Recipient eligible

Channel enabled

Preference allows delivery

Mandatory policy applied

Delivery not already completed

Maximum attempts not exceeded
```

This prevents individual workers/providers from implementing delivery eligibility independently.

* * *

# 14\. `NotificationRetryPolicyEvaluator`

Purpose:

```
Determine whether and when a failed delivery should be retried.
```

Inputs may include:

```
Failure reason

Provider response

Attempt number

Maximum attempts

Configured backoff policy
```

Conceptually:

```
Provider Failure
      ↓
Retryable?
      │
      ├── NO → FINAL_FAILED
      │
      └── YES
             ↓
        Attempts remaining?
             │
             ├── NO → FINAL_FAILED
             │
             └── YES
                    ↓
              Calculate next_retry_at
```

The evaluator owns Notification retry policy.

Generic time calculations continue using Shared UTC utilities, which already provide common time and expiry handling.

* * *

# 15\. `NotificationProviderRouter`

Purpose:

```
Resolve the provider implementation for a channel.
```

Conceptually:

```
EMAIL
   ↓
EmailNotificationProvider
   ↓
AcsEmailProvider

PUSH
   ↓
PushNotificationProvider
   ↓
FcmPushProvider
```

Future:

```
SMS
   ↓
SmsNotificationProvider
   ↓
<Selected Provider>

WHATSAPP
   ↓
WhatsAppNotificationProvider
   ↓
<Selected Provider>
```

Business services should not know provider SDK details.

* * *

# 16\. Provider Contracts

## `EmailNotificationProvider`

Conceptually:

```typescript
interface EmailNotificationProvider {
  send(
    request: EmailDeliveryRequest
  ): Promise<ProviderDeliveryResult>;
}
```

It deals with:

```
Destination

Subject

HTML/Text content

Attachment references

Provider metadata
```

* * *

## `PushNotificationProvider`

Conceptually:

```typescript
interface PushNotificationProvider {
  send(
    request: PushDeliveryRequest
  ): Promise<ProviderDeliveryResult>;
}
```

It deals with:

```
Push registration

Title

Body

Navigation payload

Provider metadata
```

These interfaces belong to Notifications because they express Notification delivery semantics.

* * *

# 17\. `AcsEmailProvider`

Purpose:

```
Implement EMAIL delivery using Azure Communication Services.
```

Responsibilities:

```
Translate Notification EMAIL request to ACS request

Authenticate using configured credentials / Managed Identity

Call ACS

Capture provider message ID

Normalize ACS response

Normalize provider errors
```

It must not decide:

```
Whether user wants EMAIL

Whether notification is mandatory

Whether retry is allowed

Which template applies
```

Those policies belong above the provider layer.

* * *

# 18\. `FcmPushProvider`

Purpose:

```
Implement PUSH delivery through Firebase Cloud Messaging.
```

Responsibilities:

```
Translate Notification PUSH request to FCM request

Send to resolved registration

Capture provider message ID

Normalize FCM response

Identify invalid/unregistered registrations

Normalize provider errors
```

FCM implementation must not own the Identity device-token lifecycle.

* * *

# 19\. `NotificationDestinationResolver`

Purpose:

```
Resolve the actual destination used for a recipient/channel.
```

Examples:

```
EMAIL
    → current user email from Identity

PUSH
    → active Identity push registrations

IN_APP
    → recipient user ID
```

For security workflows where the workflow supplies an exact intended destination:

```
Invitation

Password Reset
```

the resolver may use that explicit workflow destination according to the defined contract.

The actual destination used should be captured as the delivery snapshot where required for historical traceability.

* * *

# 20\. `PushDeviceResolver`

Purpose:

```
Resolve active push registrations for a Notification recipient.
```

Conceptually:

```
Recipient U100
       ↓
Identity capability
       ↓
Device A → FCM registration A
Device B → FCM registration B
Device C → FCM registration C
```

One:

```
notification_delivery
```

for:

```
U100 + PUSH
```

may therefore result in multiple provider delivery attempts.

The resolver must not directly own or mutate:

```
device_push_tokens
```

because those remain Identity-owned.

Invalid-token feedback should be returned through the Identity integration contract.

* * *

# 21\. `InAppNotificationService`

Purpose:

```
Manage user-facing In-App notification lifecycle.
```

Responsibilities:

```
List user notifications

Return unread count

Mark READ

Mark ARCHIVED

Mark DISMISSED

Set read_at

Set archived_at

Set dismissed_at

Apply read-time retention

Emit bounded integrity telemetry for inconsistent rows

Raise the typed retryable NotificationTransientFailureError on a known
temporary outage (only the HTTP layer maps it to 503 / 6008)
```

Supported lifecycle:

```
UNREAD → READ → ARCHIVED

UNREAD → DISMISSED
```

Dismiss from READ or ARCHIVED, and Archive from UNREAD or DISMISSED, are `409 / 6002` (Notification state does not permit this operation). Repeating an achieved action is a no-op that keeps the original timestamps. Mark Read on a valid ARCHIVED row is a no-op, and any mutation of an ARCHIVED row without `read_at` is `409 / 6002`. A NULL `in_app_status` is never treated as UNREAD. Transitions are state-predicate conditional updates with one bounded re-read. Every operation applies ownership and the read-time retention window, using one server UTC `now` per request. No Audit events are published for inbox actions (approved 2026-10-15). Users never hard-delete notification history.

* * *

# 22\. `NotificationScheduleService`

Purpose:

```
Manage scheduled Notification lifecycle.
```

Responsibilities:

```
Schedule notification

Validate scheduled time

Determine whether scheduled notification is due

Cancel scheduled notification

Validate expiry

Prevent dispatch of cancelled notification
```

The service owns schedule semantics.

Generic:

```
getUtcNow()

isExpired()
```

remain Shared.

* * *

# 23\. `NotificationAttachmentService`

Purpose:

```
Manage Notification attachment metadata and references.
```

Responsibilities:

```
Validate attachment metadata

Validate allowed attachment count

Validate MIME/type policy

Validate configured size policy

Associate attachment with notification

Resolve Blob reference when delivery requires it
```

For Phase 1:

```
Attachment metadata/reference provision
```

is supported.

Actual attachment delivery remains Phase 2 as previously decided.

Binary content must not be stored in SQL.

* * *

# 24\. `NotificationFailureReasonResolver`

Purpose:

```
Normalize provider and internal failures into
Notification-defined failure reasons.
```

Example:

```
ACS HTTP/SDK Error
        ↓
NotificationFailureReasonResolver
        ↓
PROVIDER_UNAVAILABLE
```

or:

```
FCM Unregistered Token
        ↓
INVALID_DESTINATION
```

This allows provider-independent operational state.

Raw provider information may still be captured separately where appropriate:

```
provider_error_code

provider_response
```

The normalized failure vocabulary belongs to Notifications.

* * *

# 25\. `NotificationAuditPublisher`

Notifications should have a module-specific wrapper:

```
NotificationAuditPublisher
```

It owns Notification event semantics such as:

```
NOTIFICATION_CREATED

NOTIFICATION_SCHEDULED

NOTIFICATION_CANCELLED

NOTIFICATION_CANCELLATION_DENIED

NOTIFICATION_DISPATCHED

NOTIFICATION_DELIVERY_FAILED

USER_PREFERENCE_CHANGED
```

`USER_PREFERENCE_CHANGED` is published once per changing preferences PUT request, transactionally, with a structured `changes[]`; see 3.5.9.8 Update Notification Preferences.

In-app fetch, read, archive and dismiss publish no Audit event (approved 2026-10-15). Their state columns and operational telemetry are the record. The authoritative vocabulary is `NOTIFICATION_AUDIT_EVENT_TYPE` (3.3.10.1 Notifications Code Constants).

Internally it delegates to:

```
Shared AuditPublisher
```

This follows the same pattern already established for Authorization's module-specific audit publisher.

* * *

# 26\. `NotificationContextBuilder`

**Phase 1 / Phase 2 boundary.** Phase 1 normalizes the four decisions and reasons within the existing delivery services, enforces expiry and emits metrics. The separately callable, repeatable, side-effect-free resolver described here is the approved Phase 2 target. Publication does not claim that target is implemented. Existing dispatch services may perform preparation/persistence; they are not evidence of the standalone resolver. Provider dispatch remains outside context resolution.

* * *

# 27\. `NotificationReconciliationService`

Purpose:

```
Detect inconsistent Notification processing state
and support background reconciliation.
```

Potential checks include:

```
PROCESSING notification
+
No active processing/delivery work
```

```
RETRY_PENDING delivery
+
next_retry_at already elapsed
+
No queued retry
```

```
SCHEDULED notification
+
scheduled_at elapsed
+
Still not dispatched
```

```
Completed delivery
+
No corresponding successful attempt where one is required
```

Responsibilities:

```
Detect inconsistency

Classify issue

Perform deterministic repair where safe

Surface ambiguous cases for investigation

Publish operational/audit information where required
```

Background jobs should call this service rather than duplicate reconciliation rules.

* * *

# 28\. Notification and Identity Boundary

Notifications consumes Identity capabilities for:

```
Current user email

User identity resolution

Active device push registrations

Push-token invalidation feedback
```

Identity owns:

```
users

email identity

user_devices

device_push_tokens
```

Notifications must not maintain duplicate master copies of those entities.

Identity, conversely, should not implement:

```
ACS email transport

FCM push delivery

Notification templates

Notification delivery lifecycle
```

* * *

# 29\. Notification and Authorization Boundary

Notifications may require Authorization for:

```
ROLE audience resolution
```

and API-level administrative authorization.

Authorization owns:

```
Roles

Role assignments

Scopes

Permission decisions
```

Notifications must not query Authorization tables directly.

* * *

# 30\. Notification and Tenant Management Boundary

Tenant Management owns:

```
Tenant hierarchy

Region hierarchy

Branch hierarchy
```

Notifications may consume those capabilities for:

```
TENANT audience

REGION audience

BRANCH audience
```

Notifications owns audience orchestration but does not own organizational hierarchy.

* * *

# 31\. Recommended Notification Structure

```
src/modules/notification/
│
├── constants/
│
├── config/
│
├── entities/
│
├── repositories/
│
├── ports/
│   ├── identity.port.ts
│   ├── authorization.port.ts
│   └── tenant-management.port.ts
│
├── services/
│   ├── notification.service.ts
│   ├── notification-dispatch.service.ts
│   ├── notification-template.service.ts
│   ├── notification-recipient.service.ts
│   ├── notification-delivery.service.ts
│   ├── notification-schedule.service.ts
│   ├── in-app-notification.service.ts
│   └── notification-attachment.service.ts
│
├── resolution/
│   ├── notification-audience.resolver.ts
│   ├── notification-channel.resolver.ts
│   ├── notification-destination.resolver.ts
│   └── push-device.resolver.ts
│
├── policy/
│   ├── notification-preference.evaluator.ts
│   ├── notification-delivery-policy.evaluator.ts
│   └── notification-retry-policy.evaluator.ts
│
├── templates/
│   ├── notification-template.renderer.ts
│   └── notification-placeholder.validator.ts
│
├── providers/
│   ├── notification-provider.router.ts
│   ├── email-notification-provider.interface.ts
│   ├── push-notification-provider.interface.ts
│   ├── azure/
│   │   └── acs-email.provider.ts
│   └── firebase/
│       └── fcm-push.provider.ts
│
├── context/
│   └── notification-context.builder.ts
│
├── failures/
│   └── notification-failure-reason.resolver.ts
│
├── audit/
│   └── notification-audit.publisher.ts
│
└── reconciliation/
    └── notification-reconciliation.service.ts
```

As with Authorization, caching is intentionally excluded because we agreed to handle common caching architecture separately. Authorization's utility document follows the same approach.

* * *

# 32\. Notification vs Shared Decision Rule

Use this rule whenever a new component is introduced:

```
Does this component know anything about:

notifications

notification types

notification templates

notification audiences

notification recipients

notification channels

notification preferences

notification deliveries

provider delivery attempts

in-app notification lifecycle

notification scheduling

notification retry policy

        YES
         ↓
Notification Module
```

Otherwise:

```
Can Identity, Authorization,
Tenant Management, User Management,
Notification, Approval, Data Ingestion,
and other modules use this capability
without knowing Notification concepts?

        YES
         ↓
Global / Shared
```

This directly follows the Shared-vs-module rule already defined in the Global Utilities document.

* * *

# 33\. Developer Guidelines

## Keep Notification business logic inside Notifications

Do not move Notification-specific behavior into Shared merely because several Notification services use it.

* * *

## Do Not Call Providers From Other Modules

Other modules must not directly call:

```
Azure ACS

Firebase FCM

Future SMS provider

Future WhatsApp provider
```

They should call:

```
NotificationService
```

* * *

## Do Not Query Other Module Tables Directly

Notifications should consume module contracts/ports for:

```
Identity

Authorization

Tenant Management

User Management
```

rather than importing their repositories.

* * *

## Provider Implementations Must Remain Thin

Providers should translate:

```
Normalized Notification Delivery Request
        ↓
Provider Request
        ↓
Provider Response
        ↓
Normalized Provider Result
```

They should not decide:

```
Audience

Preferences

Mandatory status

Scheduling

Retry policy

Template selection
```

* * *

## Do Not Infer Business Policy From Template Existence

An active EMAIL template does not itself mean:

```
EMAIL is an enabled channel
```

Channel policy comes from:

```
notification_type_channels
```

Templates define content.

* * *

## Validate Before Queueing Provider Work

Before provider invocation:

```
Template resolved

Placeholders valid

Recipient resolved

Channel eligible

Preference evaluated

Notification not cancelled

Notification not expired
```

should already be established.

* * *

## Keep Provider Failures Provider-Independent

Business orchestration should work with normalized Notification failure reasons rather than hard-coding:

```
ACS-specific errors

FCM-specific errors
```

throughout the module.

* * *

## Utilities / Services Should Be Testable in Isolation

Focus tests on:

```
Template resolution

Locale fallback

Missing placeholders

Audience resolution

Duplicate recipient suppression

Mandatory preference override

Optional preference suppression

Channel selection

Scheduled notification eligibility

Expired notification

Cancelled notification

Retryable failure

Non-retryable failure

Maximum retry reached

Multiple push devices

Invalid push registration

Provider partial failure

In-app state transitions

In-app retention boundary

Lost conditional update re-read

Inconsistent-row handling
```

* * *

# 34\. Summary

```
Notification Module
-------------------

Notification facade

Notification dispatch orchestration

Template resolution

Template rendering

Placeholder validation

Audience resolution

Recipient materialization

Preference evaluation

Channel resolution

Delivery lifecycle

Delivery eligibility

Retry policy

Provider routing

EMAIL provider abstraction

PUSH provider abstraction

Azure ACS EMAIL integration

Firebase FCM integration

Destination resolution

Push-device resolution

In-App lifecycle

Scheduling/cancellation

Attachment handling

Failure normalization

Notification audit events

Notification processing context

Notification reconciliation
```

The governing principle is:

> **Notifications owns notification intent, templates, audiences, recipients, channel policy, preferences, scheduling, delivery, retries, provider integrations, and in-app lifecycle. Generic technical capabilities remain Shared, while user identity/device data, authorization state, and organizational hierarchy remain owned by their authoritative modules.**

## Replay, limits and cancellation support

Use a versioned immutable-intent canonicalizer and stored hash; require safe legacy reconstruction or conflict. Enforce aggregate UTF-8 request limits before durable work. Cancellation checks trusted owner identity and reloads lost races. See approved decisions [[3.5.9.0. Notifications Contract Decisions]] for the full fingerprint, DTOs and failure table.

## Amendment 2026-11-19: FcmPushProvider Web Push payload (section 18)

Approved 2026-11-19. Status: approved design, NOT STARTED.

- The FCM message keeps its shared `notification` (title, body) and `data`, and its existing `android` priority and `apns` priority header, unchanged.

- A `webpush` part is added so browser recipients receive the message with the right urgency: `HIGH` and `CRITICAL` priority map to the Web Push `Urgency: high` header, lower priorities to `Urgency: normal`, matching how Android and APNs priority are derived today.

- No new configuration, provider value or secret is introduced. Credentials, project id, timeout and invalid-token feedback (section 18, 3.3.10.2, 3.3.10.3) are unchanged. Registered tokens are produced by 3.5.1.30 Register Push Token.

- The sender still addresses one registered token per attempt; a web token and a native token are not distinguished by the provider.
