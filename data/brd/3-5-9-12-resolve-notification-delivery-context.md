---
pageId: "96895017"
title: "3.5.9.12. Resolve Notification Delivery Context"
spaceKey: "MIDAS"
version: 4
lastModified: "2026-10-16T02:02:38.519Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96895017/3.5.9.12.+Resolve+Notification+Delivery+Context"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.12. Resolve Notification Delivery Context

**Contract reconciliation —** 2026-10-11

**Status: PARTIAL (Phase 1). Amended 2026-10-15** (approved 2026-10-15; recorded on 3.5.9.0 Notifications Contract Decisions, ND22). (1) Category preferences are evaluated against the `notifications.category` snapshot at dispatch **and** at send time (§74), never the type's current category. (2) A delivery suppressed by preference at dispatch or send time records `failure_code = USER_PREFERENCE` and increments `notifications.preference_suppressed`. (3) Mandatory channels: see the mandatory-channel rule in §19. (4) An expired notification is never delivered or retried, regardless of `NOTIFICATION_EXPIRY_ENABLED` or cleanup switches. A test must show that a preference change made before dispatch affects optional channels. The standalone side-effect-free resolver remains DEFERRED to Phase 2.

|  |
| --- |

# 1\. Contract Name

Resolve Notification Delivery Context

* * *

# 2\. Purpose

The Resolve Notification Delivery Context contract determines the complete delivery context required to process one resolved notification recipient across one or more eligible channels.

It is responsible for:

```text
Validating notification lifecycle eligibility

Validating recipient eligibility

Resolving applicable channels

Applying explicit requested-channel intent

Applying notification-type channel configuration

Evaluating mandatory channel policy

Evaluating current user notification preferences

Resolving recipient locale

Resolving the applicable active template

Applying locale fallback

Combining notification-level variables

Combining recipient-specific variables

Validating template placeholders

Rendering channel-specific notification content

Resolving the actual channel destination

Resolving PUSH device registrations where applicable

Building a normalized delivery context

Returning deliver / suppress / fail decisions
before provider work is queued
```

It does not:

```text
Call Azure ACS

Call Firebase FCM

Persist provider delivery attempts

Perform provider retries

Mark provider delivery success

Mark provider delivery failure

Update in-app read state

Resolve the original audience again

Create another logical notification occurrence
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

No frontend or external HTTP access.

* * *

# 5\. Primary Consumer

Primary consumer:

```text
NotificationDispatchService
```

and/or the asynchronous Notification processing worker.

Conceptually:

```text
Notification
        ↓
Audience Resolution
        ↓
Recipient Materialization
        ↓
Resolve Notification Delivery Context
        ↓
Create Eligible Delivery
        ↓
Queue / Execute Delivery
```

* * *

# 6\. Relationship to Notification Dispatch

`NotificationDispatchService` coordinates:

```text
Notification State
    ↓
Audience
    ↓
Recipients
    ↓
Channels
    ↓
Preferences
    ↓
Deliveries
```

The Notification utility catalogue already assigns this orchestration responsibility to `NotificationDispatchService`.

This contract focuses specifically on:

```text
Recipient
+
Channel
+
Policy
+
Template
+
Destination
```

resolution.

* * *

# 7\. Recommended Entry Point

**Phase 1 / Phase 2 boundary.** Phase 1 normalizes the four decisions and reasons within the existing delivery services, enforces expiry and emits metrics. The separately callable, repeatable, side-effect-free resolver described here is the approved Phase 2 target. Publication does not claim that target is implemented. Existing dispatch services may perform preparation/persistence; they are not evidence of the standalone resolver. Provider dispatch remains outside context resolution.

Conceptually:

```typescript
NotificationDeliveryContextResolver.resolve(
  input
)
```

or:

```typescript
NotificationDeliveryService.resolveContext(
  input
)
```

Preferred design:

```text
One dedicated resolver/orchestrator
```

that coordinates existing Notification services rather than duplicating their logic.

* * *

* * *

# 8\. Contract Input

**Phase 1 / Phase 2 boundary.** Phase 1 normalizes the four decisions and reasons within the existing delivery services, enforces expiry and emits metrics. The separately callable, repeatable, side-effect-free resolver described here is the approved Phase 2 target. Publication does not claim that target is implemented. Existing dispatch services may perform preparation/persistence; they are not evidence of the standalone resolver. Provider dispatch remains outside context resolution.

Recommended conceptual input:

```typescript
interface ResolveNotificationDeliveryContextCommand {
  notificationId: string;

  notificationRecipientId: string;

  requestedChannel?: string;

  correlationId?: string;
}
```

The resolver should load authoritative Notification state from persistence rather than requiring callers to send the entire notification payload again.

* * *

* * *

# 9\. Why Use IDs Instead of Full Objects

Preferred input:

```text
notificationId

notificationRecipientId
```

rather than:

```text
Full Notification Object

Full Recipient Object

Full Policy Object

Template Object
```

Reason:

```text
Send-time state must remain authoritative.
```

The resolver should obtain current:

```text
Notification status

Recipient state

Channel configuration

Preferences

Templates

User destination data
```

at the point of processing.

* * *

# 10\. Recipient Must Already Exist

This contract assumes:

```text
notification_recipients
```

has already been materialized.

The recipient entity represents:

```text
WHO actually matched the audience at send time
```

and is always represented at user level.

This contract does not perform original audience expansion.

* * *

# 11\. Notification Eligibility

Before resolving delivery context, validate the parent notification.

At minimum:

```text
Notification exists

Notification is not CANCELLED

Notification is not EXPIRED

Scheduled time has been reached where applicable

Notification is in a processable lifecycle state
```

`NotificationDeliveryPolicyEvaluator` already owns these kinds of eligibility checks.

* * *

# 12\. Cancellation Check

If:

```text
notification.status = CANCELLED
```

return:

```text
NOT_ELIGIBLE
```

with normalized reason:

```text
NOTIFICATION_CANCELLED
```

Do not create new delivery/provider work.

The Notifications failure vocabulary already contains `NOTIFICATION_CANCELLED`.

* * *

# 13\. Expiry Check

If:

```text
expires_at IS NOT NULL
AND
current UTC >= expires_at
```

return:

```text
NOT_ELIGIBLE
```

with normalized reason:

```text
NOTIFICATION_EXPIRED
```

No new delivery should be created after expiry.

* * *

# 14\. Scheduled-Time Check

A future scheduled notification is NOT\_ELIGIBLE. A due notification must first be successfully claimed directly from SCHEDULED to PROCESSING, with expiry checked atomically. Context resolution never silently creates an intermediate PENDING stage or claims the row itself.

* * *

# 15\. Recipient Eligibility

The resolved recipient must remain eligible at processing time.

Potential checks include:

```text
User still exists

User remains eligible for the notification context

Required tenant relationship remains valid

User is not permanently deactivated where policy excludes them
```

The recipient model explicitly states that audience membership alone does not automatically guarantee deliverability.

* * *

# 16\. Recipient Locale

The recipient entity stores:

```text
locale
```

as the effective locale used for template resolution.

Conceptually:

```text
User Preferred Locale
        ↓
Supported?
    ├── Yes
    │      ↓
    │ Recipient Locale
    │
    └── No
           ↓
       Fallback Locale
```

Phase 1 fallback:

```text
en-IN
```

* * *

# 17\. Channel Resolution

Use:

```text
NotificationChannelResolver
```

to determine applicable channels.

The utility catalogue explicitly assigns channel-resolution responsibility to this service.

Channel policy comes from:

```text
notification_type_channels
```

not:

```text
Hard-coded switch statements
```

* * *

# 18\. Initial Implemented Channels

Current implemented channels:

```text
EMAIL

PUSH

IN_APP
```

Future-ready:

```text
SMS

WHATSAPP
```

The resolver should remain channel-generic.

* * *

# 19\. Requested Channels

If the root notification has:

```text
requested_channels_json
```

the resolver intersects the requested channels with the currently ACTIVE type/channel configuration, and then applies the mandatory-channel rule below. A requested channel whose mapping has become INACTIVE since the request was accepted is not resolved (§21).

Conceptually, for a type with no mandatory channel:

```text
Configured:
EMAIL
PUSH
IN_APP

Requested:
EMAIL
PUSH

Resolved:
EMAIL
PUSH
```

For a type with mandatory channels:

```text
Configured (SECURITY_ALERT):
EMAIL   mandatory
PUSH    optional
IN_APP  mandatory

Requested:
PUSH

Resolved:
PUSH
EMAIL
IN_APP
```

**Mandatory-channel rule (approved 2026-10-15).**

When a trusted request names channels and omits an ACTIVE mandatory channel of the type, the resolver adds that mandatory channel. It does not reject the request **for that omission**. This is the only relaxation. Every other rule still applies and still rejects or fails as specified:

- invalid channel or type validation (a requested channel with no active mapping is rejected, 3.6.9.2 §12);

- scheduling restrictions;

- priority caps;

- secret-payload rules;

- recipient eligibility.

A mandatory path that is broken (the mapping is INACTIVE, the channel is disabled in the environment, or a mandatory type has no ACTIVE mandatory mapping) is a FAILED delivery with `CHANNEL_NOT_ENABLED`. It never falls back to optional channels and is never `USER_PREFERENCE`.

A caller request does not override current Notification policy.

* * *

# 20\. No Explicit Requested Channels

If:

```text
requested_channels_json = NULL
```

resolve channels according to current:

```text
notification_type_channels

is_default

is_mandatory

status
```

and applicable Notification policy.

* * *

# 21\. Channel Mapping Must Be Active

A channel participates in new processing only if the relevant type/channel mapping is currently:

```text
ACTIVE
```

Do not infer eligibility merely because an active template exists.

The utilities explicitly state:

```text
Channel policy comes from notification_type_channels.

Templates define content.
```

* * *

# 22\. Mandatory Notification Policy

The notification type may be:

```text
is_mandatory = true
```

A mandatory type requires an intact mandatory delivery path: at least one ACTIVE mandatory mapping whose channel is enabled in the environment. A mandatory type never makes its optional channels mandatory: its optional channels are evaluated by preference like any optional channel. For a broken mandatory path, see the mandatory-channel rule in §19.

* * *

# 23\. Mandatory Channel Policy

Each type/channel mapping may independently define:

```text
is_mandatory = true
```

Meaning:

```text
This channel cannot be disabled by user preference.
```

Example:

```text
SECURITY_ALERT

EMAIL
    mandatory

PUSH
    optional

IN_APP
    mandatory
```

* * *

# 24\. Preference Evaluation

Use:

```text
NotificationPreferenceEvaluator
```

to determine whether a channel may be used for the recipient.

The utility catalogue assigns this responsibility to the preference evaluator.

Inputs include:

```text
Notification Type

Notification Category

Channel

User

User Preferences

Mandatory Notification Policy

Mandatory Channel Policy
```

* * *

# 25\. Preference Resolution Precedence

Use the fixed preference order, per recipient and channel:

```text
1. Mandatory channel
   (notification_type_channels.is_mandatory = true, mapping ACTIVE,
    channel enabled) — always delivers; not user-configurable

2. Explicit TYPE + channel override

3. Explicit CATEGORY + channel override
   (matched against the notifications.category snapshot)

4. MARKETING only: marketing consent default
   NOTIFICATION_MARKETING_DEFAULT_ENABLED (false);
   a channel default is never consent evidence

5. Channel default
   (one of the requested channels when the request names any;
    otherwise is_default = true)

6. Platform default — not delivered on this channel
```

The same `NotificationPreferenceEvaluator` is used by 3.5.9.7 Get Notification Preferences, 3.5.9.8 Update Notification Preferences and this contract. The order is fixed; there are no switches for it. A mandatory type does not lock its optional channels. When `NOTIFICATION_PREFERENCES_ENABLED = false`, steps 2–3 are ignored (saved overrides are kept). A broken mandatory path is not a preference outcome; see the mandatory-channel rule in §19.

* * *

# 26\. Mandatory Override Example

Example:

```text
LOGIN_OTP + EMAIL

EMAIL mandatory = true

User preference:
EMAIL disabled
```

Result:

```text
DELIVER
```

The user preference must not suppress a mandatory channel.

* * *

# 27\. Optional Preference Suppression Example

Example:

```text
MARKETING_CAMPAIGN

Channel:
PUSH

User Preference:
PUSH disabled

Mandatory:
false
```

Result:

```text
SUPPRESS
```

No provider call should occur.

* * *

# 28\. Suppressed Delivery

The design may still preserve an operational delivery row with:

```text
status = SUPPRESSED
```

where the existing delivery model/pipeline requires traceability.

The context resolver should return enough information to explain suppression.

Example:

```text
eligible = false

decision = SUPPRESS

reason = USER_PREFERENCE
```

The reason is persisted on the SUPPRESSED delivery (`notification_deliveries.failure_code`) whether suppression is decided at dispatch or at send time, and `notifications.preference_suppressed` is incremented.

* * *

# 29\. Recommended Resolution Decision

Conceptually:

```typescript
type NotificationDeliveryDecision =
  | 'DELIVER'
  | 'SUPPRESS'
  | 'NOT_ELIGIBLE'
  | 'FAILED';
```

Meaning:

```text
DELIVER
    → create/process delivery

SUPPRESS
    → intentionally suppressed by policy/preference

NOT_ELIGIBLE
    → parent/recipient cannot currently proceed

FAILED
    → required context could not be resolved
```

* * *

# 30\. Template Resolution

For an eligible channel, use:

```text
NotificationTemplateService
```

to resolve the correct active template by:

```text
Notification Type

Channel

Locale

Template Status
```

This responsibility is explicitly defined in the Notification utilities.

* * *

# 31\. Locale Template Fallback

Resolution:

```text
Recipient Locale
        ↓
Matching ACTIVE Template?
    ├── Yes
    │      ↓
    │ Use It
    │
    └── No
           ↓
       Fallback Locale
```

Phase 1 fallback:

```text
en-IN
```

The delivery model explicitly requires locale fallback.

* * *

# 32\. Template Not Found

If no eligible template exists for:

```text
Requested Locale
```

or fallback:

```text
en-IN
```

return failure reason:

```text
TEMPLATE_NOT_FOUND
```

This normalized failure reason already exists in Notification constants.

Do not attempt provider delivery without a valid template.

* * *

# 33\. Final Rendering Variables

The final render-variable set combines:

```text
notifications.template_variables_json

+

notification_recipients.recipient_variables_json

+

Resolved Runtime Context
```

The delivery model explicitly establishes this composition.

* * *

# 34\. Notification-Level Variables

Examples:

```text
reportName

bankName

generatedAt

expiryTime
```

These are shared across recipients for the notification occurrence.

* * *

# 35\. Recipient-Specific Variables

Examples:

```text
recipientName

preferredLanguage

recipientDisplayContext
```

These belong to:

```text
notification_recipients.recipient_variables_json
```

when required.

* * *

# 36\. Runtime Context

Additional safe runtime values may be resolved by Notification integration contracts.

Examples:

```text
Current recipient display name

Current source-resource display context

Approved navigation data
```

Do not turn runtime resolution into unrestricted cross-module object loading.

* * *

# 37\. Placeholder Validation

Before rendering:

```text
NotificationPlaceholderValidator
```

must validate the complete variable set.

The utility catalogue explicitly requires placeholder validation before provider delivery.

Example:

```text
Template Requires:
recipientName
bankName
invitationUrl

Resolved:
recipientName
bankName

Missing:
invitationUrl
```

Result:

```text
FAILED
TEMPLATE_RENDER_FAILED
or specific internal validation failure
```

No provider work is queued.

* * *

# 38\. Template Rendering

Use:

```text
NotificationTemplateRenderer
```

to create channel-specific rendered content.

The utilities define expected outputs as:

```text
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

* * *

# 39\. Rendered Content Snapshot

The resolved rendered content should later be persisted in:

```text
notification_deliveries
```

through:

```text
rendered_subject

rendered_body

rendered_short_body
```

The data model explicitly preserves rendered content because templates may change later.

* * *

# 40\. Destination Resolution

Use:

```text
NotificationDestinationResolver
```

for the actual destination.

The utility catalogue defines:

```text
EMAIL
    → current user email from Identity

PUSH
    → active Identity push registrations

IN_APP
    → recipient user ID
```

* * *

# 41\. EMAIL Destination

Normal EMAIL resolution:

```text
notification_recipient.user_id
        ↓
Identity / User Management Contract
        ↓
Current Email
```

Notifications should consume the authoritative module contract.

It must not directly query another module's repositories.

* * *

# 42\. Security-Flow EMAIL Destination

Allow an explicit EMAIL destination only from the trusted IDENTITY client for an approved immediate security workflow, validated as bound to its target. It is not a generic caller-supplied delivery address. Other USER messages resolve the authoritative destination. Include the normalized approved destination in replay intent, encrypt/protect destination snapshots and keep email out of logs/Audit/metrics.

* * *

# 43\. Missing EMAIL Destination

If EMAIL is eligible but no valid destination can be resolved:

```text
decision = FAILED
```

normalized reason:

```text
NO_DESTINATION
```

or:

```text
INVALID_DESTINATION
```

as applicable.

* * *

# 44\. EMAIL Destination Snapshot

Once resolved, the actual address used should later be persisted to:

```text
notification_deliveries.destination_snapshot
```

for historical traceability.

The delivery model explicitly requires destination snapshot behavior.

* * *

# 45\. PUSH Destination

PUSH is resolved differently.

One logical:

```text
notification_delivery
```

exists for:

```text
Recipient + PUSH
```

but the recipient may have multiple active push registrations.

The delivery model explicitly uses this model rather than one delivery row per device.

* * *

# 46\. Push Device Resolution

Use:

```text
PushDeviceResolver
```

Conceptually:

```text
Recipient U100
        ↓
Identity Capability
        ↓
Device A → FCM Token A
Device B → FCM Token B
Device C → FCM Token C
```

The utility catalogue explicitly assigns this responsibility to `PushDeviceResolver`.

* * *

# 47\. No Active PUSH Destination

| Situation | Outcome |
| --- | --- |
| Optional PUSH; the authoritative device lookup succeeds and finds no active registration | `SUPPRESS`, `NO_ACTIVE_PUSH_DESTINATION`; no provider attempt and no retry |
| Mandatory PUSH; no active registration | `FAILED`, `NO_ACTIVE_PUSH_DESTINATION`; an actionable failure, audited |
| The identity/device lookup is temporarily unavailable | Transient: retried as `INTERNAL_DELIVERY_ERROR`, never suppressed |

- **Recipient status.** A suppressed delivery doesn't count against its recipient. Delivered EMAIL or

IN\_APP alongside a suppressed optional PUSH is `COMPLETED`, not `PARTIALLY_FAILED`.

- **Observability.** The suppression reason and the `notifications.no_active_push_destination`

metric are kept.

- **Configuration.** Keep `NOTIFICATION_PUSH_NO_ACTIVE_DEVICE_BEHAVIOR=SUPPRESS` for optional PUSH in the approved baseline. It never suppresses mandatory PUSH or a failed authoritative lookup. A deployment setting that changes this classification requires an explicitly documented policy amendment; it is not an unrestricted override of ND21.

* * *

# 48\. PUSH Device Tokens Are Identity-Owned

Notifications must not:

```text
Own

Update

Revoke
```

Identity device push-token records directly.

The utility design explicitly requires push registrations to remain Identity-owned.

Notifications consumes them through the agreed integration contract.

* * *

# 49\. IN\_APP Destination

For:

```text
IN_APP
```

the logical destination is:

```text
recipient user ID
```

No external provider destination is required.

The delivery later becomes the durable notification-center record.

* * *

# 50\. Provider Resolution Is Separate

This contract may identify the provider route required for downstream work, but provider invocation remains separate.

Conceptually:

```text
EMAIL
    → EmailNotificationProvider
    → AcsEmailProvider

PUSH
    → PushNotificationProvider
    → FcmPushProvider

IN_APP
    → Internal
```

`NotificationProviderRouter` owns provider selection.

* * *

# 51\. Do Not Put Provider Policy in This Contract

Provider implementations must not decide:

```text
User Preference

Mandatory Policy

Channel Eligibility

Template Selection

Scheduling

Retry
```

Those decisions must already be resolved before provider invocation.

* * *

# 52\. Attachment Context

Phase 1:

```text
Attachment metadata/reference provision only
```

Actual attachment delivery remains Phase 2.

Therefore this contract may preserve:

```text
Attachment Metadata References
```

when present, but should not require provider-ready attachment binary resolution in Phase 1.

* * *

# 53\. Recommended Output Contract

**Phase 1 / Phase 2 boundary.** Phase 1 normalizes the four decisions and reasons within the existing delivery services, enforces expiry and emits metrics. The separately callable, repeatable, side-effect-free resolver described here is the approved Phase 2 target. Publication does not claim that target is implemented. Existing dispatch services may perform preparation/persistence; they are not evidence of the standalone resolver. Provider dispatch remains outside context resolution.

Conceptually:

```typescript
interface NotificationDeliveryContextResult {
  notificationId: string;

  notificationRecipientId: string;

  userId: string;

  channel: string;

  decision:
    | 'DELIVER'
    | 'SUPPRESS'
    | 'NOT_ELIGIBLE'
    | 'FAILED';

  reason?: string;

  notificationType: string;

  category: string;

  priority: string;

  locale: string;

  isMandatoryNotification: boolean;

  isMandatoryChannel: boolean;

  preferenceApplied?: boolean;

  notificationTemplateId?: string;

  renderedContent?: {
    subject?: string;
    body: string;
    shortBody?: string;
    textBody?: string;
    htmlBody?: string;
  };

  destination?: {
    destinationType: string;
    value?: string;
  };

  pushDestinations?: Array<{
    deviceId?: string;
    registration: string;
  }>;

  navigationTarget?: Record<string, unknown>;

  expiresAt?: string;

  correlationId?: string;
}
```

This is conceptual.

* * *

* * *

# 54\. Sensitive Output Handling

The returned context is internal and may contain:

```text
Email Destination

FCM Registration

Rendered Sensitive Content
```

It must therefore not be:

```text
Logged wholesale

Returned through public APIs

Written to Audit indiscriminately
```

* * *

# 55\. Do Not Persist Raw PUSH Tokens on Delivery Row

For PUSH:

```text
One delivery
```

may fan out to:

```text
Multiple device attempts
```

Therefore raw push registrations belong to downstream attempt/provider context rather than a single generic:

```text
destination_snapshot
```

representing the entire logical PUSH delivery.

* * *

# 56\. EMAIL Output Example

```json
{
  "notificationId": "n-100",
  "notificationRecipientId": "nr-100",
  "userId": "u-100",
  "channel": "EMAIL",
  "decision": "DELIVER",
  "notificationType": "REPORT_READY",
  "category": "OPERATIONAL",
  "priority": "NORMAL",
  "locale": "en-IN",
  "isMandatoryNotification": false,
  "isMandatoryChannel": false,
  "preferenceApplied": true,
  "notificationTemplateId": "nt-100",
  "renderedContent": {
    "subject": "Your report is ready",
    "body": "The September report is now available.",
    "textBody": "The September report is now available."
  },
  "destination": {
    "destinationType": "EMAIL_ADDRESS",
    "value": "user@example.com"
  }
}
```

* * *

# 57\. PUSH Output Example

```json
{
  "notificationId": "n-100",
  "notificationRecipientId": "nr-100",
  "userId": "u-100",
  "channel": "PUSH",
  "decision": "DELIVER",
  "notificationType": "REPORT_READY",
  "category": "OPERATIONAL",
  "priority": "NORMAL",
  "locale": "en-IN",
  "isMandatoryNotification": false,
  "isMandatoryChannel": false,
  "notificationTemplateId": "nt-200",
  "renderedContent": {
    "body": "Your September report is ready."
  },
  "pushDestinations": [
    {
      "deviceId": "d-100",
      "registration": "<opaque-fcm-registration>"
    },
    {
      "deviceId": "d-101",
      "registration": "<opaque-fcm-registration>"
    }
  ]
}
```

This structure is internal only.

* * *

# 58\. IN\_APP Output Example

```json
{
  "notificationId": "n-100",
  "notificationRecipientId": "nr-100",
  "userId": "u-100",
  "channel": "IN_APP",
  "decision": "DELIVER",
  "notificationType": "REPORT_READY",
  "category": "OPERATIONAL",
  "priority": "NORMAL",
  "locale": "en-IN",
  "isMandatoryNotification": false,
  "isMandatoryChannel": false,
  "notificationTemplateId": "nt-300",
  "renderedContent": {
    "body": "The September report is now available.",
    "shortBody": "Report ready"
  },
  "destination": {
    "destinationType": "INTERNAL",
    "value": "u-100"
  }
}
```

* * *

# 59\. Suppressed Example

```json
{
  "notificationId": "n-200",
  "notificationRecipientId": "nr-200",
  "userId": "u-200",
  "channel": "PUSH",
  "decision": "SUPPRESS",
  "reason": "USER_PREFERENCE",
  "notificationType": "MARKETING_CAMPAIGN",
  "category": "MARKETING",
  "priority": "LOW",
  "locale": "en-IN",
  "isMandatoryNotification": false,
  "isMandatoryChannel": false,
  "preferenceApplied": false
}
```

No provider destination or rendered provider work needs to proceed.

* * *

# 60\. Cancelled Example

```json
{
  "notificationId": "n-300",
  "notificationRecipientId": "nr-300",
  "userId": "u-300",
  "channel": "EMAIL",
  "decision": "NOT_ELIGIBLE",
  "reason": "NOTIFICATION_CANCELLED",
  "notificationType": "SYSTEM_MAINTENANCE",
  "category": "SYSTEM",
  "priority": "HIGH",
  "locale": "en-IN",
  "isMandatoryNotification": false,
  "isMandatoryChannel": false
}
```

* * *

# 61\. Failure Semantics

Normalize `DELIVER`, `SUPPRESS`, `NOT_ELIGIBLE`, `FAILED` according to the Phase 1 decision table. `DEFER`/`SKIP` are pending work, not fabricated terminal decisions. Add `USER_PREFERENCE`, `RECIPIENT_NOT_ELIGIBLE`, `CHANNEL_NOT_ENABLED` to the owned reason catalogue. Mandatory channel failures remain failures. Authoritative lookup outages and retryable contention remain transient and must not be suppressed.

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

# 62\. Difference Between SUPPRESS and FAILED

Use:

```text
SUPPRESS
```

when the system intentionally decides:

```text
Do not deliver
```

because of valid policy.

Example:

```text
Optional MARKETING PUSH disabled by user
```

Use:

```text
FAILED
```

when delivery should have been possible but required context could not be produced.

Example:

```text
Mandatory EMAIL
but no usable template exists
```

* * *

# 63\. Difference Between NOT\_ELIGIBLE and SUPPRESS

Recommended distinction:

```text
SUPPRESS
    → channel intentionally suppressed by policy/preference

NOT_ELIGIBLE
    → parent/recipient lifecycle prevents processing
```

Examples:

```text
User opted out
    → SUPPRESS

Notification cancelled
    → NOT_ELIGIBLE

Notification expired
    → NOT_ELIGIBLE
```

* * *

# 64\. Delivery Persistence Timing

For:

```text
DELIVER
```

the next step may create:

```text
notification_deliveries
```

with the resolved:

```text
channel

template

rendered snapshot

destination snapshot

max attempts
```

For:

```text
SUPPRESS
```

the implementation may create:

```text
notification_delivery
status = SUPPRESSED
```

where operational traceability requires it.

* * *

# 65\. Delivery Uniqueness

There should be at most one logical:

```text
notification
+
recipient
+
channel
```

delivery record.

PUSH device fan-out does not create multiple logical PUSH delivery rows.

The underlying data model deliberately keeps PUSH device attempts below one recipient/channel delivery.

* * *

# 66\. Context Resolution Must Be Idempotent

**Phase 1 / Phase 2 boundary.** Phase 1 normalizes the four decisions and reasons within the existing delivery services, enforces expiry and emits metrics. The separately callable, repeatable, side-effect-free resolver described here is the approved Phase 2 target. Publication does not claim that target is implemented. Existing dispatch services may perform preparation/persistence; they are not evidence of the standalone resolver. Provider dispatch remains outside context resolution.

Calling the resolver repeatedly with unchanged authoritative state should produce functionally equivalent output.

It must not itself:

```text
Send Provider Messages

Increment Attempt Counts

Mark Delivery Delivered
```

This makes retries safe.

* * *

* * *

# 67\. State May Legitimately Change Between Calls

Because resolution occurs at send time, a later call may return a different result if:

```text
User preference changed

Channel configuration changed

Template changed

Notification expired

Notification was cancelled

Email changed

Push token changed
```

This is expected.

The resolver reflects:

```text
Current Authoritative State
```

* * *

# 68\. Transaction Considerations

Do not hold a large SQL transaction while making calls to:

```text
Identity

Authorization

Tenant/User Management
```

for destination/context resolution.

Use short persistence transactions around:

```text
State Claims

Recipient / Delivery Writes
```

and treat cross-module resolution through application contracts.

* * *

# 69\. Cross-Module Access

Notifications must not directly query repositories owned by:

```text
Identity

Authorization

Tenant Management

User Management
```

The utilities explicitly prohibit this and require module contracts/ports instead.

* * *

# 70\. Identity Integration

Notifications may consume Identity/User capabilities for:

```text
Current User Email

Preferred Locale

Active Push Registrations

Basic User Eligibility
```

according to the authoritative module contract.

Notifications owns only:

```text
Delivery Snapshot

Notification Processing State
```

* * *

# 71\. Authorization Integration

Audience resolution may use Authorization for:

```text
ROLE membership
```

but by the time this contract runs, a recipient should normally already have been resolved.

Do not repeat full role-audience resolution per delivery channel.

* * *

# 72\. Navigation Context

The root notification's:

```text
navigation_target_json
```

may be copied/projected into:

```text
PUSH payload

IN_APP delivery context
```

where appropriate.

It remains:

```text
Navigation Context
```

not an authorization grant.

* * *

# 73\. Priority

Use the priority already snapshotted on:

```text
notifications.priority
```

Do not recalculate from the current type default during delivery-context resolution.

This preserves the concrete occurrence's effective priority.

* * *

# 74\. Category

Likewise use:

```text
notifications.category
```

snapshot for the concrete notification occurrence.

Do not silently replace it with a later changed type category.

* * *

# 75\. Provider Routing

Once:

```text
decision = DELIVER
```

the next layer may invoke:

```text
NotificationProviderRouter
```

to choose the provider implementation.

The provider router maps logical channels to implementations while keeping provider SDK details isolated.

* * *

# 76\. No Provider Invocation Here

**Phase 1 / Phase 2 boundary.** Phase 1 normalizes the four decisions and reasons within the existing delivery services, enforces expiry and emits metrics. The separately callable, repeatable, side-effect-free resolver described here is the approved Phase 2 target. Publication does not claim that target is implemented. Existing dispatch services may perform preparation/persistence; they are not evidence of the standalone resolver. Provider dispatch remains outside context resolution.

This resolver stops at:

```text
Provider-Ready Normalized Context
```

It does not perform:

```text
ACS Send

FCM Send
```

That belongs to `NotificationDeliveryService` / provider abstraction.

* * *

* * *

# 77\. No Retry Evaluation Here

Retry policy applies after an actual delivery attempt fails.

Therefore:

```text
NotificationRetryPolicyEvaluator
```

is not normally invoked during first-time delivery-context resolution.

It belongs to failure/retry processing.

* * *

# 78\. Audit Requirement

Ordinary context resolution is:

```text
Operational Processing
```

and should not itself generate one immutable Audit event per:

```text
Recipient × Channel
```

That would create excessive Audit volume.

Audit remains appropriate for significant parent lifecycle events and significant permanent delivery failures.

* * *

# 79\. Operational Logging

Useful structured fields:

```text
notificationId

notificationRecipientId

userId

channel

decision

reason

notificationType

locale

templateId

destinationType

correlationId

resolutionDuration
```

Do not log:

```text
Full Email Address unnecessarily

FCM Registration

Rendered OTP

Reset Token

Invitation Token

Sensitive Rendered Body
```

* * *

# 80\. Metrics

All are on the `brownbox.notifications` meter, labelled by `decision`, `channel` and `reason` vocabulary only:

- `notifications.delivery_context_resolution_total`;

- `..._resolution_success`;

- `..._suppressed`;

- `..._not_eligible`;

- `..._failed`;

- `notifications.template_resolution_failed`;

- `..._destination_resolution_failed`;

- `..._no_active_push_destination`;

- `..._preference_suppressed`;

- `notifications.delivery_context_resolution_latency` (histogram, ms).

* * *

# 81\. Security Considerations

The contract must:

```text
Use authoritative current state

Honor cancellation

Honor expiry

Honor mandatory policy

Honor user preferences

Use active channel configuration

Use active template configuration

Use locale fallback

Validate placeholders

Resolve destinations through authoritative modules

Protect destination data

Never expose push tokens externally

Never log sensitive rendered content

Avoid direct cross-module repository access

Avoid provider calls before eligibility is established
```

* * *

# 82\. Data Stores / Dependencies

Notifications SQL reads:

```text
notifications

notification_types

notification_type_channels

notification_recipients

notification_templates

user_notification_preferences
```

Potential integration contracts:

```text
Identity / User Management
    → User email
    → Preferred locale
    → Push registrations
    → User eligibility

Authorization / Tenant / User Management
    → only where additional authoritative context is needed
```

* * *

# 83\. Utilities / Services Used

```text
NotificationDeliveryPolicyEvaluator

NotificationChannelResolver

NotificationPreferenceEvaluator

NotificationTemplateService

NotificationPlaceholderValidator

NotificationTemplateRenderer

NotificationDestinationResolver

PushDeviceResolver

NotificationContextBuilder

getUtcNow()

isExpired()

safeJsonSerialize()
```

These responsibilities are already represented in the Notifications utility catalogue.

* * *

# 84\. `NotificationContextBuilder`

Use:

```text
NotificationContextBuilder
```

to normalize the final processing context passed downstream.

This keeps provider-facing orchestration from repeatedly assembling:

```text
Notification Context

Recipient Context

Template Context

Navigation Context

Correlation Context
```

independently.

* * *

# 85\. Configuration Used

Relevant Notification configuration may include:

```text
NOTIFICATION_ENABLED

NOTIFICATION_PROCESSING_ENABLED

NOTIFICATION_DEFAULT_LOCALE

NOTIFICATION_TEMPLATE_FALLBACK_LOCALE

NOTIFICATION_PREFERENCE_RESOLVE_AT_SEND_TIME

NOTIFICATION_AUDIENCE_RESOLVE_AT_SEND_TIME

Channel Enablement

Provider Enablement

Template Cache Configuration
```

Marketing preference enforcement and mandatory-channel override switches: retired 2026-10-15 (`NOTIFICATION_MARKETING_PREFERENCE_ENFORCEMENT_ENABLED`, `NOTIFICATION_MANDATORY_CHANNEL_OVERRIDE_PREFERENCE`); the behaviour is fixed (§25). A value left in an environment is ignored and produces one startup warning that names the key, never its value.

Use the finalized Notification Non-Secret Config as implementation source of truth.

* * *

# 86\. Constants Used

```text
NOTIFICATION_CHANNEL

NOTIFICATION_STATUS

NOTIFICATION_DELIVERY_STATUS

NOTIFICATION_DESTINATION_TYPE

NOTIFICATION_PRIORITY

NOTIFICATION_DELIVERY_FAILURE_REASON
```

and applicable:

```text
NOTIFICATION_PREFERENCE_SCOPE

NOTIFICATION_PROVIDER
```

* * *

# 87\. Internal Error Contract

Unexpected resolver defects may use typed internal errors such as:

```text
NOTIFICATION_CONTEXT_RESOLUTION_FAILED

NOTIFICATION_TEMPLATE_RESOLUTION_FAILED

NOTIFICATION_DESTINATION_RESOLUTION_FAILED

NOTIFICATION_RECIPIENT_INVALID
```

Where a normalized domain reason already exists, reuse:

```text
NOTIFICATION_DELIVERY_FAILURE_REASON
```

rather than inventing overlapping reason codes.

No frontend:

```text
600x appCode
```

is required.

* * *

# 88\. No HTTP Envelope

This is not an HTTP API.

Do not return:

```text
httpStatus

httpError

appCode

message

data
```

The caller receives a typed internal resolution result.

* * *

# 89\. No Swagger / OpenAPI

Because this is:

```text
Internal Application Processing Contract
```

document it using:

```text
TypeScript Types

Developer Documentation

Unit Tests

Integration Tests
```

not public Swagger routes.

* * *

# 90\. Testing Requirements

At minimum test:

```text
Eligible EMAIL context resolves

Eligible PUSH context resolves

Eligible IN_APP context resolves

Cancelled notification rejected

Expired notification rejected

Future scheduled notification rejected

Inactive channel excluded

Requested-channel filtering applied

Mandatory channel overrides disabled preference

Optional channel suppressed by user preference

Type preference overrides category preference

Category preference fallback works

Default channel fallback works

Recipient locale template resolves

Missing locale falls back to en-IN

Missing template fails safely

Missing placeholder fails safely

Rendered content produced correctly

EMAIL destination resolved from authoritative source

Missing EMAIL destination normalized

PUSH active devices resolved

No active push destination normalized

Multiple PUSH devices remain one logical delivery

IN_APP destination resolves to user ID

Sensitive destination data not logged

Repeated resolution is idempotent

Current preference change affects later resolution

Current template change affects later resolution
```

* * *

# 91\. Contract Summary

```text
Contract:
Resolve Notification Delivery Context

Number:
3.5.9.12

Interface:
Internal Application Contract

Exposure:
INTERNAL

HTTP Endpoint:
None

Input:
notificationId
notificationRecipientId
optional requested channel

Purpose:
Resolve everything required before
recipient × channel delivery processing

Parent Validation:
Cancellation
Expiry
Schedule
Lifecycle

Recipient Validation:
Eligibility

Channel Resolution:
Current notification_type_channels

Requested Channels:
Applied as caller intent

Preference Resolution:
Send Time

Mandatory Policy:
Applied

Locale:
Recipient locale
with fallback

Template:
Current ACTIVE template

Template Fallback:
en-IN in Phase 1

Render Variables:
Notification
+
Recipient
+
Runtime Context

Placeholder Validation:
Required

Rendering:
Channel-specific

EMAIL Destination:
Current authoritative email
or approved workflow destination

PUSH Destination:
Current active push registrations

IN_APP Destination:
Recipient user ID

Provider Call:
No

Retry Evaluation:
No

Decision:
DELIVER
SUPPRESS
NOT_ELIGIBLE
FAILED

Audit:
No per-resolution Audit event

Persistence:
Context feeds notification_deliveries

Frontend appCode:
Not Applicable

Swagger:
Not Applicable
```

* * *

# 92\. Final Principle

Resolve Notification Delivery Context follows:

```text
Resolved Recipient
        ↓
Parent Notification Still Eligible?
        │
        ├── No
        │      ↓
        │   NOT_ELIGIBLE
        │
        └── Yes
               ↓
        Resolve Applicable Channels
               ↓
        Apply Requested Channel Intent
               ↓
        Apply Mandatory Policy
               ↓
        Apply Current User Preference
               │
               ├── Suppressed
               │      ↓
               │   SUPPRESS
               │
               └── Eligible
                      ↓
                 Resolve Locale
                      ↓
                 Resolve Active Template
                      ↓
                 Build Final Variables
                      ↓
                 Validate Placeholders
                      ↓
                 Render Content
                      ↓
                 Resolve Destination
                      ↓
                 Build Normalized
                 Delivery Context
                      ↓
                   DELIVER
```

The central rule is:

```text
A notification request determines communication intent.

This contract determines whether one recipient/channel
can actually be delivered now, and exactly what context
the delivery layer should use.
```
