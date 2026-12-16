---
pageId: "96960562"
title: "3.5.9.8. Update Notification Preferences"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-16T02:02:25.947Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96960562/3.5.9.8.+Update+Notification+Preferences"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.8. Update Notification Preferences

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved Notifications preference decisions of 2026-10-15 (recorded on 3.5.9.0 Notifications Contract Decisions, ND22) amend this page. Where older text below conflicts, this banner and the amended sections govern. Error messages are the canonical ones on 3.5.9.0 Notifications Contract Decisions. Publication does not establish implementation.

|  |
| --- |

# 1\. API Name

Update Notification Preferences

* * *

# 2\. Purpose

The Update Notification Preferences API allows the authenticated user to create, update, or reset their own configurable notification preferences.

It is responsible for:

```text
Authenticating the caller

Resolving the current authenticated user

Validating preference scope

Validating notification type/category

Validating channel

Validating notification policy

Preventing users from disabling mandatory notifications/channels

Creating new explicit preference overrides

Updating existing explicit preference overrides

Removing explicit overrides when the user resets to default

Applying optimistic concurrency

Recording actor/timestamps

Publishing USER_PREFERENCE_CHANGED Audit events

Returning the current effective preference state
```

It does not:

```text
Modify notification type configuration

Modify mandatory platform policy

Modify another user's preferences

Change tenant-wide defaults

Change email address

Change push-token registration

Change notification locale

Modify already-created notification deliveries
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
PUT
```

* * *

# 8\. Endpoint

```text
PUT /api/v1/notifications/preferences
```

* * *

# 9\. Why `PUT`

The frontend submits the desired explicit preference state for one or more preference keys.

The operation is designed to be:

```text
Idempotent in effect
```

Example:

```text
REPORT_READY + PUSH = DISABLED
```

submitted twice results in the same persisted preference state.

* * *

# 10\. Authentication Requirement

```text
Authenticated Access Token Required
```

The current user is obtained from:

```text
AuthenticatedPrincipal
```

The request must not accept:

```text
userId
```

as an authoritative selector.

* * *

# 11\. Authorization Requirement

```text
Authenticated self-service access
```

Users may modify only:

```text
Their Own Configurable Preferences
```

No separate business permission is required for Phase 1.

Administrative modification of another user's preferences is a separate future workflow and must not be implemented through this endpoint.

* * *

# 12\. Applicable Scope

```text
Current Authenticated User
```

The endpoint must not support:

```text
userId
tenantId
roleId
```

for changing another subject's preferences.

* * *

# 13\. Request Headers

Required:

```text
Authorization: Bearer <access-token>

Content-Type: application/json
```

Standard:

```text
x-correlation-id
```

* * *

# 14\. Request DTO

```typescript
class UpdateNotificationPreferencesRequestDto {
  // 1–100 items; each canonical target at most once
  preferences: UpdateNotificationPreferenceItemDto[];
}
```

Unknown properties at either level (including `source`, `userId`, `preferenceId`, `effectiveFrom`) → `400 / 0001`. `preferenceScope`, `notificationType`, `category` and `channel` must match the Notification constants and type codes exactly (case-sensitive). `rowVersion` is the opaque base64 token from 3.5.9.7 Get Notification Preferences (exactly 8 bytes when decoded); `null` and absent are equivalent.

The request body is capped at 32 KiB (32,768 bytes), or at the platform `REQUEST_BODY_LIMIT` when that is stricter. A larger body is rejected with `413 / 0003` (Request payload too large) before it is parsed and before authentication.

Each item:

```typescript
class UpdateNotificationPreferenceItemDto {
  preferenceScope: 'TYPE' | 'CATEGORY';

  notificationType?: string;

  category?: string;

  channel: string;

  isEnabled: boolean | null;

  rowVersion?: string;
}
```

* * *

# 15\. Meaning of `isEnabled`

Use tri-state semantics:

```text
true
    → Explicitly enable

false
    → Explicitly disable

null
    → Remove explicit override
      and return to inherited/default policy
```

This aligns with the existing design principle:

```text
Persist explicit overrides only
```

* * *

# 16\. Why `null` Means Reset to Default

The data model says absence of a preference row means:

```text
No user-specific override exists
```

Therefore:

```text
isEnabled = null
```

is the clean API representation of:

```text
Reset this preference to platform/default behavior
```

It should normally result in deletion of the explicit preference row.

This is not deletion of historical Audit evidence.

* * *

# 17\. TYPE Scope Request

When:

```text
preferenceScope = TYPE
```

require:

```text
notificationType
```

and require:

```text
category = absent
```

Example:

```json
{
  "preferenceScope": "TYPE",
  "notificationType": "REPORT_READY",
  "channel": "PUSH",
  "isEnabled": false,
  "rowVersion": "AAAAAAAAB9E="
}
```

* * *

# 18\. CATEGORY Scope Request

When:

```text
preferenceScope = CATEGORY
```

require:

```text
category
```

and require:

```text
notificationType = absent
```

Example:

```json
{
  "preferenceScope": "CATEGORY",
  "category": "MARKETING",
  "channel": "EMAIL",
  "isEnabled": false,
  "rowVersion": "AAAAAAAAB+Q="
}
```

* * *

# 19\. Supported Channels

Current:

```text
EMAIL

PUSH

IN_APP
```

The data model remains compatible with future:

```text
SMS

WHATSAPP
```

The API should validate against the active Notifications channel vocabulary rather than hard-code only today's channels in controller logic.

* * *

# 20\. Preference Source

Self-service changes through this API persist:

```text
source = USER
```

The Notification constants define:

```text
USER
SYSTEM
ADMIN
```

The client must not submit:

```text
source
```

because it is server-owned.

* * *

# 21\. Actor Fields

On create:

```text
created_by = authenticated user

updated_by = authenticated user
```

On update:

```text
updated_by = authenticated user
```

Timestamps use:

```text
UTC
```

* * *

# 22\. Mandatory Policy

User preferences must never override:

```text
Mandatory Notification Policy

Mandatory Channel Policy
```

Example:

```text
LOGIN_OTP

EMAIL mandatory = true
```

Request:

```text
LOGIN_OTP + EMAIL = DISABLED
```

must not result in effective EMAIL suppression.

* * *

# 23\. Self-Service Mandatory Preference Behavior

For this self-service API:

```text
Reject with 409 / 6006 any item whose target is known
but not configurable, whatever its value:
true, false or null (reset), and whether or not a row is saved.
```

A target is known but not configurable when its type-channel mapping is mandatory, its notification type is INACTIVE, its mapping is INACTIVE, or it is a CATEGORY target with no configurable channel. An unknown type, a (type, channel) with no mapping, or a structurally invalid target is `400 / 0001` instead. Optional channels of a mandatory type are configurable.

A rejected item is never persisted as `is_enabled = false` and then silently ignored. Removing legacy overrides on non-configurable targets is a separate, controlled, audited operational procedure, not this API.

Why?

Because the API already knows that:

```text
isConfigurable = false
```

and the frontend should never be able to create a contradictory self-service setting.

That storage flexibility remains useful for:

```text
migration

administrative history

future workflows
```

but should not be used by ordinary self-service API calls.

* * *

# 24\. New Preference-Policy Error

Error:

```text
6006
NotificationPreferenceNotConfigurableException
```

HTTP:

```text
409 Conflict
```

Meaning:

```text
The requested notification preference cannot be
modified by the current user because notification
policy marks it as mandatory/non-configurable,
or its type or mapping is INACTIVE.
```

Message:

```text
Notification preference is not user-configurable
```

The earlier proposal of `6003` for this meaning is superseded. `6003` keeps its registered meaning, "Notification feature is disabled in this environment" (see the canonical table on 3.5.9.0 Notifications Contract Decisions).

* * *

# 25\. Why Not Reuse `6002`

`6002` represents:

```text
Notification lifecycle state conflict
```

for operations such as:

```text
Read
Archive
Dismiss
```

Preference policy is a different domain condition.

Therefore:

```text
6006
```

gives the frontend and API consumer a stable distinction between:

```text
Notification lifecycle conflict

and

Preference is not configurable
```

* * *

# 26\. Preference Existence

A preference row is normally created only when:

```text
User changes a setting
```

Do not pre-create:

```text
Every User
×
Every Notification Type
×
Every Channel
```

combination.

* * *

# 27\. Create Behavior

If no explicit preference currently exists and request contains:

```text
isEnabled = true
```

or:

```text
isEnabled = false
```

create a preference row.

Conceptually:

```text
user_id
scope
notification_type_id/category
channel
is_enabled
source = USER
created_by
updated_by
```

* * *

# 28\. Update Behavior

If an explicit preference exists:

```text
Update the existing row
```

Do not create a second historical preference row.

* * *

# 29\. Reset-to-Default Behavior

If:

```text
isEnabled = null
```

and an explicit preference row exists:

```text
Delete the explicit preference row
```

so resolution falls back to policy/default.

If no explicit row exists:

```text
Successful no-op
```

This keeps the table consistent with:

```text
Persist Explicit Overrides Only
```

* * *

# 30\. Reset Is Not Historical Data Loss

Deleting the explicit override does not mean preference history is lost because significant changes are recorded through immutable Audit.

The operational table stores:

```text
Current Preference State
```

Audit stores:

```text
Preference Change History
```

* * *

# 31\. Effective From

The entity supports:

```text
effective_from
```

However, most Phase 1 preference changes are documented as:

```text
effective_from = NULL
```

meaning:

```text
Effective Immediately
```

Therefore I recommend **not exposing** `effectiveFrom` as a writable field in the Phase 1 API.

This keeps the self-service API simpler.

Future scheduled preference changes can be introduced deliberately if product requirements require them.

* * *

# 32\. Preference Evaluation Timing

Changes affect notification processing at:

```text
Send Time
```

not notification creation time.

Example:

```text
Monday
Report notification scheduled

Thursday
User disables PUSH

Friday
Notification processed
        ↓
Current preference resolved
        ↓
PUSH suppressed
```

* * *

# 33\. Existing Scheduled Notifications

Updating preferences must not rewrite:

```text
notifications

notification_audiences

scheduled notification records
```

Instead:

```text
Current preference is evaluated
when the scheduled notification is processed
```

* * *

# 34\. Already-Created Deliveries

A preference change applies prospectively.

It must not retroactively alter:

```text
Already DELIVERED email

Already sent PUSH

Already materialized IN_APP notification
```

Preference evaluation controls future delivery creation/processing.

* * *

# 35\. Suppressed Delivery

If an optional channel is disabled at send time, the current design recommends creating:

```text
notification_delivery
status = SUPPRESSED
```

This behavior belongs to delivery processing, not this Update API.

* * *

# 36\. Batch Update

The endpoint should support multiple preference changes in one request.

Example:

```json
{
  "preferences": [
    {
      "preferenceScope": "CATEGORY",
      "category": "MARKETING",
      "channel": "EMAIL",
      "isEnabled": false,
      "rowVersion": "AAAAAAAAB+Q="
    },
    {
      "preferenceScope": "CATEGORY",
      "category": "MARKETING",
      "channel": "PUSH",
      "isEnabled": false,
      "rowVersion": "AAAAAAAAB+U="
    },
    {
      "preferenceScope": "TYPE",
      "notificationType": "REPORT_READY",
      "channel": "IN_APP",
      "isEnabled": true,
      "rowVersion": null
    }
  ]
}
```

This is preferable to forcing three separate requests from one settings-screen save.

* * *

# 37\. Batch Atomicity

I recommend:

```text
All preference changes in one request
are transactional
```

Meaning:

```text
Either all valid updates commit

or

none commit
```

This avoids a settings screen partially applying:

```text
EMAIL disabled

PUSH update failed

IN_APP unchanged
```

without the user expecting it.

* * *

# 38\. Duplicate Items in Request

The request must not contain duplicate logical keys.

For TYPE scope:

```text
notificationType
+
channel
```

must be unique within the request.

For CATEGORY scope:

```text
category
+
channel
```

must be unique within the request.

Two items with the same canonical target (preferenceScope, notificationType or category, channel) return:

```text
400 / 0001
```

because the request is ambiguous. Nothing is applied.

* * *

# 39\. Database Uniqueness

The entity already requires unique persisted preferences for:

```text
user_id
+
notification_type_id
+
channel
```

and:

```text
user_id
+
category
+
channel
```

The application and database should both enforce this invariant.

* * *

# 40\. Optimistic Concurrency

The entity includes:

```text
row_version
```

Therefore updates to existing preference rows should use:

```text
rowVersion
```

from the GET response.

* * *

# 41\. New Preference and `rowVersion`

When no explicit row exists:

```text
preferenceId = null
rowVersion = null
```

A create request therefore does not require a version token.

Database uniqueness protects against concurrent creation of the same preference key.

* * *

# 42\. Existing Preference and `rowVersion`

Concurrency rules, enforced in SQL by the filtered unique indexes and `row_version`\-guarded UPDATE and DELETE:

```text
Existing row, rowVersion missing
    → 409 / 6007

Existing row, rowVersion stale
(even if the requested value equals the stored one)
    → 409 / 6007

No row, rowVersion supplied
    → 409 / 6007

Malformed rowVersion
    → 400 / 0001

No row, no rowVersion, isEnabled true / false
    → create;
      losing a concurrent creation race → 409 / 6007
      (never turned into an update)

No row, no rowVersion, isEnabled = null
    → successful no-op

Matching rowVersion and the same value
    → successful no-op
```

Configurability (`409 / 6006`) is checked before concurrency.

Example:

```json
{
  "preferenceScope": "TYPE",
  "notificationType": "REPORT_READY",
  "channel": "PUSH",
  "isEnabled": false,
  "rowVersion": "AAAAAAAAB9E="
}
```

* * *

# 43\. Stale Version

If the current database row version no longer matches the submitted:

```text
rowVersion
```

then another update occurred after the client loaded the settings.

Do not silently overwrite it.

Return:

```text
409 Conflict
```

* * *

# 44\. Concurrency Error Code

Error:

```text
6007
NotificationPreferenceConcurrencyException
```

HTTP:

```text
409
```

Message:

```text
Notification preference was modified by another request
```

The earlier proposal of `6004` for this meaning is superseded (see the canonical table on 3.5.9.0 Notifications Contract Decisions).

Frontend behavior may be:

```text
Refresh preferences

Inform user settings changed

Allow user to retry
```

* * *

# 45\. Why Separate `6007`

`6006` means:

```text
User is not allowed to configure this preference
```

`6007` means:

```text
Preference is configurable,
but client state is stale
```

These require different frontend behavior, so separate appCodes are justified.

* * *

# 46\. Request Validation

Each preference item must satisfy:

```text
Valid preferenceScope

Valid logical scope fields

Valid channel

isEnabled = true / false / null

Valid rowVersion format when supplied
```

## Feature Disabled

When `NOTIFICATION_PREFERENCES_ENABLED = false`, this PUT returns:

```text
403 / 6003
Notification feature is disabled in this environment
```

after authentication and rate limiting and before any item validation. Nothing is applied. 3.5.9.7 Get Notification Preferences remains available.

## Check Order

The first failing check decides the response:

```text
1. Body over 32 KiB (or REQUEST_BODY_LIMIT if stricter)   → 413 / 0003
2. Authentication (PUT counts as user activity)            → Identity's codes
3. Rate limit (Notification write budget)                  → 429 / 6009 + Retry-After
   rate-limit store unreachable                            → 503 / 6008
4. NOTIFICATION_PREFERENCES_ENABLED = false                → 403 / 6003
5. Structure: 0 or more than 100 items, unknown property,
   wrong type, scope/target shape, value not an exact
   constant, malformed rowVersion, duplicate target        → 400 / 0001
6. Catalogue: unknown type code, or a (type, channel)
   with no mapping                                         → 400 / 0001
7. Known but not configurable (any value, incl. null)      → 409 / 6006
8. Concurrency (§42)                                       → 409 / 6007
9. Apply creates / updates / deletes
10. Audit outbox write (only if something changed);
    Audit cannot durably accept the change                 → 503 / 6008 (rollback)

Known temporary SQL outage at any step                     → 503 / 6008
Unexpected failure                                         → 500 / 0000
```

* * *

# 47\. Policy Validation

After structural validation, backend must validate:

```text
Notification type exists and is eligible

Category is valid

Channel is supported for applicable type/policy

Preference is user-configurable

Mandatory policy is not being violated
```

Do not rely on frontend-disabled switches as security/domain enforcement.

* * *

# 48\. Invalid Notification Type / Category / Channel

If the client submits an unsupported configured domain value, I recommend:

```text
400 / 0001
```

when it is DTO/domain-input validation.

Do not create a proliferation of separate `600x` codes unless frontend behavior genuinely differs.

* * *

# 49\. Unsupported Type-Channel Combination

Example:

```text
REPORT_READY
+
WHATSAPP
```

where that mapping is not configured/supported.

Recommended:

```text
400 / 0001
```

with a validation message such as:

```text
Channel is not supported for the selected notification type
```

No provider call occurs.

* * *

# 50\. Processing Flow

```text
Receive Request
        ↓
Enforce 32 KiB Body Cap
        ↓
Authenticate User / Session
        ↓
Resolve Current user_id
        ↓
Apply Notification Write Rate Limit
        ↓
Check NOTIFICATION_PREFERENCES_ENABLED
        ↓
Validate Request DTO
        ↓
Validate Duplicate Preference Keys
        ↓
Load Relevant Type / Channel Policy
        ↓
Load Existing Preference Rows
        ↓
For Each Preference:
    Validate Scope
    Validate Channel
    Validate Policy
    Validate Configurability
    Validate rowVersion
        ↓
Any Failure?
    ├── Yes
    │      ↓
    │   Roll Back Entire Request
    │      ↓
    │   Return Error
    │
    └── No
           ↓
       Begin Transaction
           ↓
       Create / Update / Remove Overrides
           ↓
       Set source = USER
           ↓
       Set Actor / UTC Timestamps
           ↓
       Queue exactly one USER_PREFERENCE_CHANGED
       in the durable Audit outbox
       (only if something changed)
           ↓
       Commit
           ↓
       Recalculate Effective Preferences
           ↓
       Return Updated Preference Model
```

* * *

# 51\. Transaction Boundary

All modifications submitted in one API request should run in:

```text
One SQL Transaction
```

This includes:

```text
Create

Update

Reset/Delete Override
```

for all request items.

The Audit event is queued in the SQL audit outbox inside the same request transaction (`AuditPublisher.publish(event, uow)`), so the preference rows and the outbox row commit or roll back together. Cosmos availability is not part of the request.

* * *

# 52\. Audit Requirement

Preference changes are auditable.

The Notification code constants already define:

```text
NOTIFICATION_AUDIT_EVENT_TYPE.USER_PREFERENCE_CHANGED
```

Preference-change auditing is mandatory and has no switch: a changing request commits only together with its Audit event (§50).

`NOTIFICATION_AUDIT_PREFERENCE_CHANGE_ENABLED`: Retired 2026-10-15. The key is no longer read and is absent from validation and `.env.example`. A value left in an environment is ignored and produces one startup warning that names the key, never its value. It never fails startup and never changes behaviour.

`NOTIFICATION_AUDIT_ENABLED` does not gate `USER_PREFERENCE_CHANGED` (approved 2026-10-15); it continues to gate the other Notifications audit events.

* * *

# 53\. Audit Event

Use:

```text
eventCategory = NOTIFICATION

eventType = USER_PREFERENCE_CHANGED

result = SUCCESS

actorType = USER

resourceType = USER_NOTIFICATION_PREFERENCE

resourceId = the affected user's id

affectedUserId = the same user

one event per changing request,
queued in the request transaction (see §50, §54)
```

Relevant context may include:

```text
user_id

preference_scope

notification_type or category

channel

old value

new value

source = USER

correlation_id

timestamp
```

* * *

# 54\. Batch Audit Strategy

For multiple preference changes in one request, two reasonable approaches exist:

```text
One Audit Event Per Changed Preference

or

One Batch Audit Event With changes[]
```

I recommend:

```text
One Audit event for the API transaction
with structured changes[]
```

because the changes share:

```text
Actor

Request

Correlation ID

Timestamp

Business Action
```

Exactly one `USER_PREFERENCE_CHANGED` is published per request that changes at least one target; none for a full no-op. `resourceType = USER_NOTIFICATION_PREFERENCE`; `resourceId` is the affected user's id (the event covers the user's preference collection, not one row, because row ids change on reset and create); `affectedUserId` is the same user; the actor is the authenticated user.

One `changes[]` entry per changed target, in the same order as the 3.5.9.7 Get Notification Preferences response (scope TYPE then CATEGORY, then type code or category, then channel). Each `field` is `notificationPreferences.<TYPE|CATEGORY>.<TYPE_CODE|CATEGORY>.<CHANNEL>`; `before` and `after` carry the full target or `null`.

Example (one create, one reset, one update):

```json
{
  "changes": [
    {
      "field": "notificationPreferences.TYPE.REPORT_READY.IN_APP",
      "before": null,
      "after": { "preferenceScope": "TYPE", "notificationType": "REPORT_READY", "category": null, "channel": "IN_APP", "isEnabled": true }
    },
    {
      "field": "notificationPreferences.TYPE.REPORT_READY.PUSH",
      "before": { "preferenceScope": "TYPE", "notificationType": "REPORT_READY", "category": null, "channel": "PUSH", "isEnabled": false },
      "after": null
    },
    {
      "field": "notificationPreferences.CATEGORY.MARKETING.EMAIL",
      "before": { "preferenceScope": "CATEGORY", "notificationType": null, "category": "MARKETING", "channel": "EMAIL", "isEnabled": true },
      "after": { "preferenceScope": "CATEGORY", "notificationType": null, "category": "MARKETING", "channel": "EMAIL", "isEnabled": false }
    }
  ],
  "metadata": {
    "changedCount": 3,
    "createdCount": 1,
    "updatedCount": 1,
    "resetCount": 1,
    "source": "USER"
  }
}
```

`before = null` means no override existed (create); `after = null` means the override was removed (reset). No-op items are not listed.

This aligns with the Audit module's established array-of-changes structure.

* * *

# 55\. No Audit Event for True No-Op

If the submitted request produces no actual preference change:

```text
Current explicit value = requested value
```

or:

```text
Reset requested but no override exists
```

I recommend:

```text
No USER_PREFERENCE_CHANGED Audit event
```

because no state changed.

Return successful current state.

* * *

# 56\. Success HTTP Status

```text
200 OK
```

* * *

# 57\. Success Message

Recommended developer-facing message:

```text
Notification preferences updated successfully
```

Decorator:

```typescript
@SuccessMessage(
  'Notification preferences updated successfully',
)
```

* * *

# 58\. Success Response

Return the current effective representation using the same semantics as:

```text
Get Notification Preferences
```

Recommended:

```typescript
class UpdateNotificationPreferencesResponseDto {
  preferences: NotificationPreferenceDto[];
}
```

This lets the frontend replace its settings cache with authoritative backend state.

* * *

# 59\. Recommended Response Fields

The response returns the same entries as 3.5.9.7 Get Notification Preferences (§22 "Entries Returned"). Each returned preference includes:

```text
preferenceId

preferenceScope

notificationType or category

channel

userPreference

effectiveEnabled (null on CATEGORY entries,
                  except an unsaved MARKETING entry: false)

isMandatory (TYPE entries only; omitted from CATEGORY entries)

isConfigurable

source (winning precedence step;
        CATEGORY entry: CATEGORY_OVERRIDE when saved,
        MARKETING_CONSENT_DEFAULT on an unsaved MARKETING entry,
        otherwise null)

overrideSource (USER / SYSTEM / ADMIN of the entry's own row)

effectiveFrom

rowVersion
```

`preferenceId`, `rowVersion`, `userPreference` and `overrideSource` belong to the persisted row of the entry's own target. If that exact row does not exist:

```text
preferenceId = null

rowVersion = null

userPreference = null

overrideSource = null
```

* * *

# 60\. Success Response Example

```json
{
  "httpStatus": 200,
  "message": "Notification preferences updated successfully",
  "traceId": "56e92c20-5331-45e4-afb0-23b2202f2d58",
  "data": {
    "preferences": [
      {
        "preferenceId": null,
        "preferenceScope": "TYPE",
        "notificationType": "REPORT_READY",
        "channel": "IN_APP",
        "userPreference": null,
        "effectiveEnabled": true,
        "isMandatory": false,
        "isConfigurable": true,
        "source": "CHANNEL_DEFAULT",
        "overrideSource": null,
        "effectiveFrom": null,
        "rowVersion": null
      },
      {
        "preferenceId": "a4362cbe-7eed-4867-9701-0aecf80ac955",
        "preferenceScope": "CATEGORY",
        "category": "MARKETING",
        "channel": "EMAIL",
        "userPreference": false,
        "effectiveEnabled": null,
        "isConfigurable": true,
        "source": "CATEGORY_OVERRIDE",
        "overrideSource": "USER",
        "effectiveFrom": null,
        "rowVersion": "AAAAAAAACBU="
      }
    ]
  }
}
```

* * *

# 61\. Idempotency

The API is:

```text
Idempotent in effect
```

Submitting the same desired preference values repeatedly must not create duplicate preference records.

Example:

```text
MARKETING + EMAIL = DISABLED

PUT #1
    → create/update DISABLED

PUT #2
    → remains DISABLED
```

* * *

# 62\. Mandatory Preference Failure

Example request:

```json
{
  "preferences": [
    {
      "preferenceScope": "TYPE",
      "notificationType": "LOGIN_OTP",
      "channel": "EMAIL",
      "isEnabled": false
    }
  ]
}
```

where EMAIL is mandatory.

Response:

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "6006",
  "message": "Notification preference is not user-configurable",
  "traceId": "56e92c20-5331-45e4-afb0-23b2202f2d58",
  "data": []
}
```

* * *

# 63\. Concurrency Failure

```json
{
  "httpStatus": 409,
  "httpError": "Conflict",
  "appCode": "6007",
  "message": "Notification preference was modified by another request",
  "traceId": "56e92c20-5331-45e4-afb0-23b2202f2d58",
  "data": []
}
```

Frontend should:

```text
Re-fetch current preferences
```

before attempting another modification.

* * *

# 64\. Validation Failure

Example:

```json
{
  "httpStatus": 400,
  "httpError": "Bad Request",
  "appCode": "0001",
  "message": "Validation failed",
  "traceId": "56e92c20-5331-45e4-afb0-23b2202f2d58",
  "data": [
    "notificationType is required when preferenceScope is TYPE"
  ]
}
```

* * *

# 65\. Internal vs Public Failure Mapping

| Internal Condition | HTTP | `appCode` | API `message` |
| --- | --- | --- | --- |
| Body over 32 KiB (or `REQUEST_BODY_LIMIT` if stricter) | `413` | `0003` | `Request payload too large` |
| Authentication/session invalid | Identity authenticated-session contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) |
| Rate limit exceeded | `429` | `6009` | `Notification request rate limit exceeded` (`Retry-After` header, whole seconds) |
| Preferences disabled (`NOTIFICATION_PREFERENCES_ENABLED = false`) | `403` | `6003` | `Notification feature is disabled in this environment` |
| Invalid request structure (0 or more than 100 items, unknown property, wrong type, value not an exact constant) | `400` | `0001` | `Validation failed` |
| Invalid TYPE/CATEGORY field combination | `400` | `0001` | `Validation failed` |
| Unsupported channel/type/category (unknown type code, or a (type, channel) with no mapping) | `400` | `0001` | `Validation failed` |
| Duplicate preference key in request | `400` | `0001` | `Validation failed` |
| Malformed `rowVersion` | `400` | `0001` | `Validation failed` |
| Write or reset on a known non-configurable target (mandatory mapping, INACTIVE type or mapping, CATEGORY target with no configurable channel) | `409` | `6006` | `Notification preference is not user-configurable` |
| `rowVersion` missing for an existing row, stale, or supplied for an absent row; concurrent creation lost | `409` | `6007` | `Notification preference was modified by another request` |
| Same value submitted again with the matching `rowVersion` | `200` | — | Successful no-op |
| Reset requested with no explicit row and no `rowVersion` | `200` | — | Successful no-op |
| Known temporary SQL/dependency outage, rate-limit store unreachable, or Audit cannot durably accept the change | `503` | `6008` | `Notification service temporarily unavailable` |
| Unexpected failure | `500` | `0000` | `Unexpected system failure` |

* * *

# 66\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | API `message` | `data` |
| --- | --- | --- | --- | --- |
| Request body too large | `413` | `0003` | `Request payload too large` | `[]` |
| Request validation failure | `400` | `0001` | `Validation failed` | Validation messages |
| Preference feature disabled | `403` | `6003` | `Notification feature is disabled in this environment` | `[]` |
| Preference cannot be changed by user | `409` | `6006` | `Notification preference is not user-configurable` | `[]` |
| Preference changed concurrently | `409` | `6007` | `Notification preference was modified by another request` | `[]` |
| Too many requests (`Retry-After` header, whole seconds) | `429` | `6009` | `Notification request rate limit exceeded` | `[]` |
| Notification service temporarily unavailable; nothing was saved | `503` | `6008` | `Notification service temporarily unavailable` | `[]` |
| Authentication/session failure | Identity contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) | `[]` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` | `[]` |

Every response, success or error, carries `Cache-Control: no-store`.

* * *

# 67\. Error-Code Catalogue Additions

Registered for this API:

```text
6006
NotificationPreferenceNotConfigurableException
HTTP 409
```

Meaning:

```text
User attempted to modify a preference protected by
mandatory/non-configurable Notification policy.
```

```text
6007
NotificationPreferenceConcurrencyException
HTTP 409
```

Meaning:

```text
Preference changed after the client loaded it and
the submitted rowVersion is stale, missing,
or supplied for a row that does not exist.
```

Shared with the in-app inbox APIs:

```text
6003  NotificationFeatureDisabledException      HTTP 403
6008  NotificationServiceUnavailableException   HTTP 503
6009  NotificationRateLimitedException          HTTP 429 (Retry-After)
```

The earlier proposals of `6003` and `6004` as preference meanings are superseded. Messages: see the canonical table on 3.5.9.0 Notifications Contract Decisions.

* * *

# 68\. Frontend Localization Contract

As established platform-wide:

```text
appCode
    → frontend localization / behavior

message
    → developer-facing API execution description
```

Examples:

```text
6006
    → UI may explain that the notification is required
      and cannot be disabled.

6007
    → UI should refresh the latest settings
      and ask the user to retry if necessary.

6003
    → notification settings cannot be changed
      in this environment.

6009
    → wait for Retry-After; nothing was saved.

6008
    → retry later; nothing was saved.
```

* * *

# 69\. Marketing Consent

Marketing preferences are always enforced; there is no switch. MARKETING always honours the user's explicit TYPE and CATEGORY overrides. With no override, marketing delivery uses:

```text
NOTIFICATION_MARKETING_DEFAULT_ENABLED = false
```

A channel's `is_default` is not consent evidence. With `NOTIFICATION_PREFERENCES_ENABLED = false`, saved overrides are ignored, so marketing is not delivered.

`NOTIFICATION_MARKETING_PREFERENCE_ENFORCEMENT_ENABLED`: Retired 2026-10-15. The key is no longer read and is absent from validation and `.env.example`. A value left in an environment is ignored and produces one startup warning that names the key, never its value. It never fails startup and never changes behaviour.

Therefore marketing preferences must not be bypassed by this API or downstream notification delivery.

* * *

# 70\. Broadcast Notifications

A notification targeted to:

```text
ALL_USERS
```

does not bypass user preference.

Updating the user's preference therefore also affects future optional broadcast deliveries.

* * *

# 71\. Preference Resolver

Use:

```text
NotificationPreferenceResolver
```

* * *

# 72\. Configuration Used

Relevant configuration:

```text
NOTIFICATION_PREFERENCES_ENABLED
    false → this PUT returns 403 / 6003; GET remains available

NOTIFICATION_PREFERENCE_RESOLVE_AT_SEND_TIME

NOTIFICATION_MARKETING_DEFAULT_ENABLED
    default false

NOTIFICATION_API_WRITE_RATE_IP_PER_MINUTE (60)

NOTIFICATION_API_WRITE_RATE_USER_PER_MINUTE (20)
```

The write budget is shared by Mark Read, Archive, Dismiss and this PUT; this route has its own counter in the shared distributed SQL limiter. Exceeding it returns `429 / 6009` with `Retry-After`; an unreachable limiter store returns `503 / 6008` (requests never pass unchecked).

The following keys are retired: `NOTIFICATION_PREFERENCE_TYPE_OVERRIDE_CATEGORY`, `NOTIFICATION_MANDATORY_CHANNEL_OVERRIDE_PREFERENCE`, `NOTIFICATION_MARKETING_PREFERENCE_ENFORCEMENT_ENABLED`, `NOTIFICATION_BROADCAST_PREFERENCE_ENFORCEMENT_ENABLED`, `NOTIFICATION_AUDIT_PREFERENCE_CHANGE_ENABLED`. Retired 2026-10-15. The key is no longer read and is absent from validation and `.env.example`. A value left in an environment is ignored and produces one startup warning that names the key, never its value. It never fails startup and never changes behaviour.

`NOTIFICATION_AUDIT_ENABLED` does not gate `USER_PREFERENCE_CHANGED` (§52).

* * *

# 73\. Constants Used

```text
NOTIFICATION_CHANNEL

NOTIFICATION_PREFERENCE_SCOPE

NOTIFICATION_PREFERENCE_SOURCE

NOTIFICATION_AUDIT_EVENT_TYPE.USER_PREFERENCE_CHANGED
```

* * *

# 74\. Entities Used

Primary:

```text
user_notification_preferences
```

Policy validation:

```text
notification_types

notification_type_channels
```

No modification to:

```text
notifications

notification_recipients

notification_deliveries
```

is performed by this API.

* * *

# 75\. Data Store

```text
SQL
```

Audit publication:

```text
AuditPublisher
    ↓
Durable asynchronous Audit flow
    ↓
Cosmos DB
```

The API does not write directly to Cosmos.

* * *

# 76\. Utilities / Services Used

Conceptually:

```text
NotificationPreferenceCommandService

NotificationPreferenceRepository

NotificationTypeRepository

NotificationTypeChannelRepository

NotificationPreferenceResolver

AuthenticatedPrincipal

AuditPublisher / NotificationAuditPublisher

getUtcNow()

getRequestCorrelationId()

validateConstantValue()
```

* * *

# 77\. Security Considerations

The API must:

```text
Require Authentication

Derive user from AuthenticatedPrincipal

Never accept authoritative userId

Prevent modification of another user's preferences

Validate mandatory policy server-side

Validate supported type/category/channel combinations

Apply optimistic concurrency

Persist explicit overrides only

Never store contact information

Never modify device-specific push preference state

Audit actual preference changes

Use transaction for batch update
```

* * *

# 78\. Logging Requirements

Operational logs may include:

```text
userId

number of preference changes

preference scopes

channels

result

traceId
```

Avoid unnecessarily logging the complete user preference payload.

No:

```text
Email Address

Phone Number

Push Token

Provider Credential
```

is needed.

* * *

# 79\. Swagger / OpenAPI

Document:

```text
200 Notification Preferences Updated

400 Validation failed (0001)

401 Shared Authentication Failure

403 Notification feature is disabled in this environment (6003)

409 Notification preference is not user-configurable (6006)

409 Notification preference was modified by another request (6007)

413 Request payload too large (0003, 32 KiB)

429 Notification request rate limit exceeded (6009)
    Retry-After header (whole seconds)

503 Notification service temporarily unavailable (6008)

500 Unexpected system failure (0000)

All responses: Cache-Control: no-store
```

Document clearly:

```text
isEnabled = true
    explicit enable

isEnabled = false
    explicit disable

isEnabled = null
    reset to default / remove override
```

* * *

# 80\. Example Request — Disable Marketing Channels

```http
PUT /api/v1/notifications/preferences
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "preferences": [
    {
      "preferenceScope": "CATEGORY",
      "category": "MARKETING",
      "channel": "EMAIL",
      "isEnabled": false,
      "rowVersion": "AAAAAAAAB+Q="
    },
    {
      "preferenceScope": "CATEGORY",
      "category": "MARKETING",
      "channel": "PUSH",
      "isEnabled": false,
      "rowVersion": "AAAAAAAAB+U="
    }
  ]
}
```

* * *

# 81\. Example Request — Reset Preference to Default

```json
{
  "preferences": [
    {
      "preferenceScope": "TYPE",
      "notificationType": "REPORT_READY",
      "channel": "PUSH",
      "isEnabled": null,
      "rowVersion": "AAAAAAAACAA="
    }
  ]
}
```

Result:

```text
Explicit TYPE override removed

Effective behavior recalculated from the
remaining steps of the fixed precedence:

CATEGORY + Channel Override
→ Marketing Consent Default (MARKETING only, false)
→ Channel Default
→ Platform Default
```

The returned REPORT\_READY + PUSH entry has `preferenceId = null`, `rowVersion = null`, `userPreference = null`, `overrideSource = null`, and `source` set to the step that now decides it (for example `CATEGORY_OVERRIDE` or `CHANNEL_DEFAULT`). One `USER_PREFERENCE_CHANGED` is queued with `after = null` for this target (§54).

* * *

# 82\. Developer Guidelines

## Persist Explicit Overrides Only

Do not create rows merely because a default exists.

* * *

## Do Not Let Users Disable Mandatory Channels

Validate on the backend even if frontend toggle is disabled.

* * *

## Use Optimistic Concurrency

Existing rows must not be silently overwritten.

* * *

## Treat `null` as Reset-to-Default

It removes explicit user intent and restores inherited behavior.

* * *

## Make Batch Updates Atomic

Do not partially save one settings-screen submission.

* * *

## Update Existing Rows

Do not create historical duplicates.

* * *

## Audit Changes, Not Reads

Use:

```text
USER_PREFERENCE_CHANGED
```

for actual mutations.

* * *

## Evaluate at Send Time

Changing a preference must affect future scheduled processing without rewriting scheduled notifications.

* * *

## Do Not Store Contact Details

Preference means:

```text
Should this logical channel be used?
```

not:

```text
Where should it be delivered?
```

* * *

# 83\. API Summary

```text
API:
Update Notification Preferences

HTTP:
PUT /api/v1/notifications/preferences

Exposure:
PUBLIC

Authentication:
Required

Authorization:
Authenticated self-service

Target:
Current authenticated user

Supports Batch:
Yes (1–100 items, unique targets)

Body Limit:
32 KiB (or REQUEST_BODY_LIMIT if stricter)

Preference Scopes:
TYPE
CATEGORY

Channels:
EMAIL
PUSH
IN_APP

Explicit Enable:
isEnabled = true

Explicit Disable:
isEnabled = false

Reset To Default:
isEnabled = null

Persistence:
Explicit overrides only

Source:
USER

Mandatory / Non-Configurable Preference Modification:
Rejected (any value, including reset)

Concurrency:
ROWVERSION

Batch Atomicity:
Transactional, including the Audit outbox write

Effective From:
Not writable in Phase 1
Changes apply immediately

Existing Scheduled Notifications:
Use updated preference at send time

Success:
200

Payload Too Large:
413 / 0003

Validation:
400 / 0001

Disabled:
403 / 6003

Not Configurable:
409 / 6006

Concurrency Conflict:
409 / 6007

Rate Limit:
429 / 6009 (Retry-After)
Notification write budget
(60 / IP, 20 / user per minute), own counter

Outage or Audit Unavailable:
503 / 6008 (nothing saved)

Authentication:
Shared Identity contract

Unexpected Failure:
500 / 0000

Audit:
USER_PREFERENCE_CHANGED
Mandatory, one per changing request,
queued in the request transaction (no switch)

Cache-Control:
no-store

Data Store:
SQL
```

* * *

# 84\. Final Principle

Update Notification Preferences follows:

```text
Authenticated User
        ↓
Requested Preference Changes
        ↓
Validate Scope / Type / Category / Channel
        ↓
Mandatory Policy
        │
        ├── Non-Configurable
        │       ↓
        │    409 / 6006
        │
        └── Configurable
                ↓
            Validate rowVersion
                │
                ├── Stale
                │      ↓
                │   409 / 6007
                │
                └── Current
                       ↓
                  true / false
                  → Create or Update Override

                  null
                  → Remove Override
                       ↓
                  Queue USER_PREFERENCE_CHANGED
                  in the same transaction
                       ↓
                  Commit Atomically
                       ↓
                  Recalculate Effective Model
                       ↓
                  Return 200
```

The central separation is:

```text
User Preference
    → what the user explicitly selected

System Policy
    → what the platform permits

Effective Preference
    → what Notifications will actually do
```
