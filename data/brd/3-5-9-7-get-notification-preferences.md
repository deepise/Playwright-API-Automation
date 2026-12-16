---
pageId: "96862241"
title: "3.5.9.7. Get Notification Preferences"
spaceKey: "MIDAS"
version: 2
lastModified: "2026-10-16T02:02:18.422Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/96862241/3.5.9.7.+Get+Notification+Preferences"
parentId: "90832897"
rootPageId: "5079051"
depth: 3
ancestors: ["3. Backend Platform","3.5. API Specification","3.5.9. Notification API Index"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.5.9.7. Get Notification Preferences

> **Info**
>
> Contract reconciliation — 2026-10-15. The approved Notifications preference decisions of 2026-10-15 (recorded on 3.5.9.0 Notifications Contract Decisions, ND22) amend this page. Where older text below conflicts, this banner and the amended sections govern. Error messages are the canonical ones on 3.5.9.0 Notifications Contract Decisions. Publication does not establish implementation.

|  |
| --- |

# 1\. API Name

Get Notification Preferences

* * *

# 2\. Purpose

The Get Notification Preferences API returns the authenticated user's notification preference configuration.

It is responsible for:

```text
Authenticating the caller

Resolving the current authenticated user

Loading persisted user notification preferences

Returning TYPE-level preferences

Returning CATEGORY-level preferences

Returning channel-level enabled/disabled choices

Returning whether a preference is user-configurable

Returning mandatory-policy information where needed

Returning effective preference information suitable for frontend rendering

Returning persisted preference identity where an explicit override exists

Returning optimistic-concurrency metadata where an explicit override exists
```

It does not:

```text
Modify preferences

Create default preference rows

Change mandatory platform policy

Return contact information

Return email addresses

Return push tokens

Return provider credentials

Return notification-delivery history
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
GET /api/v1/notifications/preferences
```

* * *

# 9\. Authentication Requirement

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

as a selector.

* * *

# 10\. Authorization Requirement

```text
Authenticated self-service access
```

The caller may view only:

```text
Their Own Notification Preferences
```

No separate business permission is required under the current design.

* * *

# 11\. Required Permission

```text
None beyond authenticated self-service access
```

If the platform later introduces a dedicated capability such as:

```text
NOTIFICATION.PREFERENCE.READ
```

it can be added consistently.

* * *

# 12\. Applicable Scope

```text
Current Authenticated User
```

The endpoint does not support:

```text
tenantId

otherUserId

roleId
```

as preference-selection inputs.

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

Recommended initial design:

```text
None
```

The API should return the user's complete preference model needed by the notification-settings UI.

If the preference catalogue becomes very large later, filtering by:

```text
category

notificationType

channel
```

could be introduced.

It is not necessary for Phase 1.

* * *

# 16\. Preference Ownership

Preferences are owned by:

```text
Notifications Module
```

not:

```text
Identity
```

even though they reference:

```text
user_id
```

* * *

# 17\. Preference Granularity

The model supports:

```text
User
+
Notification Type
+
Channel
```

as the most specific preference.

Example:

```text
REPORT_READY + EMAIL

REPORT_READY + PUSH

REPORT_READY + IN_APP
```

Each channel may have an independent preference.

* * *

# 18\. Category-Level Preferences

The model also supports:

```text
User
+
Category
+
Channel
```

Example:

```text
MARKETING + EMAIL

MARKETING + PUSH
```

This allows broader settings such as:

```text
Disable all marketing emails
```

without creating one preference row per notification type.

* * *

# 19\. Preference Scope Values

Supported initial values:

```text
TYPE

CATEGORY
```

For:

```text
TYPE
```

the response identifies:

```text
notificationType
+
channel
```

For:

```text
CATEGORY
```

the response identifies:

```text
category
+
channel
```

* * *

# 20\. Preference Resolution Precedence

The preference-resolution precedence is fixed. It is evaluated per recipient and channel, and there are no configuration switches that change it:

```text
1. Mandatory channel
   (notification_type_channels.is_mandatory = 1, mapping ACTIVE,
   channel enabled in this environment)
   → always delivered; not user-configurable

2. Explicit TYPE + channel override

3. Explicit CATEGORY + channel override
   (on this page: the type's current category;
   at delivery: the notification's notifications.category snapshot)

4. MARKETING only: marketing consent default
   NOTIFICATION_MARKETING_DEFAULT_ENABLED (false);
   a channel default is never consent evidence

5. Channel default
   (is_default; or the requested channels when a request names them)

6. Platform default → not delivered on this channel
```

A mandatory **type** does not lock its optional channels; only a mandatory type-channel mapping is locked. One shared evaluator serves this GET, the validation of 3.5.9.8 Update Notification Preferences, dispatch and send time. An override applies only once its `effective_from` has been reached. When `NOTIFICATION_PREFERENCES_ENABLED = false`, steps 2–3 are ignored (saved overrides are kept, not deleted) and steps 1, 4, 5 and 6 still apply.

The API should expose enough information for the frontend to understand:

```text
Configured User Preference

Effective Result

Whether User Can Modify It
```

The frontend must not reimplement the full domain resolution logic independently.

* * *

# 21\. Why Effective Preference Should Be Returned

Suppose the persisted row says:

```text
SECURITY_ALERT + EMAIL
is_enabled = false
```

but:

```text
EMAIL is mandatory
```

The effective result remains:

```text
ENABLED
```

because mandatory policy wins.

If the API returned only:

```text
isEnabled = false
```

the frontend could incorrectly show:

```text
Email disabled
```

even though delivery remains mandatory.

Therefore the response should distinguish:

```text
userPreference

effectiveEnabled

isMandatory

isConfigurable
```

* * *

# 22\. Recommended Response Shape

```typescript
class NotificationPreferenceDto {
  // Persisted row of THIS entry's own target; null when that exact row does not exist.
  preferenceId?: string | null;

  preferenceScope: 'TYPE' | 'CATEGORY';

  notificationType?: string;

  category?: string;

  channel: string;

  // The saved override value of this entry's own row, or null.
  userPreference?: boolean | null;

  // TYPE entry: result of the shared evaluator (no requested channels).
  // CATEGORY entry: null (a category setting has no single effective value),
  // except an unsaved MARKETING entry: the marketing consent default (false).
  effectiveEnabled: boolean | null;

  // TYPE (type-channel) entries only: whether the mapping is mandatory.
  // Omitted from CATEGORY entries.
  isMandatory?: boolean;

  isConfigurable: boolean;

  // TYPE entry: the winning precedence step, never null.
  // CATEGORY entry: 'CATEGORY_OVERRIDE' when a row is saved;
  // an unsaved MARKETING entry: 'MARKETING_CONSENT_DEFAULT'; otherwise null.
  // Never changes which preferenceId / rowVersion a client sends.
  source:
    | 'MANDATORY_CHANNEL'
    | 'TYPE_OVERRIDE'
    | 'CATEGORY_OVERRIDE'
    | 'MARKETING_CONSENT_DEFAULT'
    | 'CHANNEL_DEFAULT'
    | 'PLATFORM_DEFAULT'
    | null;

  // Origin of this entry's own persisted row; null when preferenceId is null.
  overrideSource: 'USER' | 'SYSTEM' | 'ADMIN' | null;

  effectiveFrom?: string | null;

  // Opaque base64 token of this entry's own row; null when preferenceId is null.
  rowVersion?: string | null;
}
```

## Preference Identity and Concurrency Metadata

For a preference backed by a persisted:

```text
user_notification_preferences
```

row, return:

```text
preferenceId

rowVersion
```

`rowVersion` is an opaque optimistic-concurrency token derived from:

```text
user_notification_preferences.row_version
```

The frontend must treat it as:

```text
Opaque
```

and must not:

```text
Interpret it

Increment it

Modify it

Generate it
```

Example:

```json
{
  "preferenceId": "a4362cbe-7eed-4867-9701-0aecf80ac955",
  "rowVersion": "AAAAAAAACBU="
}
```

`preferenceId`, `rowVersion` and `overrideSource` always belong to the persisted row of **this entry's own target** (preferenceScope + notificationType or category + channel). When that exact row does not exist, return:

```text
preferenceId = null

rowVersion = null

overrideSource = null
```

A TYPE entry with no TYPE override returns `preferenceId = null` and `rowVersion = null` even when its effective value is inherited from a CATEGORY override; that CATEGORY override is returned as its own CATEGORY entry with its own `preferenceId` and `rowVersion`. `source` reports the effective resolution and never changes which token a client sends: to change a TYPE target the client sends that TYPE entry's `rowVersion` (or none when it is `null`). GET creates no rows.

This allows:

```text
3.5.9.8. Update Notification Preferences
```

to distinguish:

```text
Create Explicit Override

Update Existing Override Using Optimistic Concurrency

Reset / Remove Existing Override
```

The `rowVersion` value is:

## Entries Returned

The response contains, and only contains:

1. One TYPE entry per ACTIVE notification type × ACTIVE type-channel mapping.

2. One CATEGORY entry for **every saved CATEGORY override** of the user. It is never omitted, even when the (category, channel) target is no longer configurable (then `isConfigurable = false`).

3. One CATEGORY entry with `preferenceId = null` and `rowVersion = null` for every configurable (category, channel) target the user has not saved, so the client can create it. A (category, channel) target is configurable when at least one ACTIVE type in the category has an ACTIVE, non-mandatory mapping for that channel.

4. Saved TYPE overrides on a mandatory mapping, or on an INACTIVE type or mapping, are returned with `isConfigurable = false` and their own `rowVersion`, for inspection. They never affect `effectiveEnabled` and cannot be changed or reset through 3.5.9.8 Update Notification Preferences.

Entries are ordered by scope (TYPE, then CATEGORY), then type code or category, then channel. Type codes, categories, channels and scopes are the exact constant values (case-sensitive).

Configurability does not depend on the environment's channel switches (`NOTIFICATION_<CHANNEL>_ENABLED`); those are deployment state, not user policy.

```text
Concurrency Metadata
```

not:

```text
A business-facing version number
```

* * *

# 23\. Meaning of `preferenceId`

`preferenceId` identifies the persisted:

```text
user_notification_preferences
```

row.

When:

```text
preferenceId != null
```

an explicit preference override exists.

When:

```text
preferenceId = null
```

no explicit persisted preference exists for that logical preference key.

The effective value is therefore inherited through the preference-resolution hierarchy.

* * *

# 24\. Meaning of `rowVersion`

`rowVersion` represents the optimistic-concurrency state of the persisted preference row.

Example:

```text
Client loads preference

rowVersion = V1

Another client changes preference

Database rowVersion = V2

Original client attempts update using V1
```

The subsequent Update Notification Preferences API should detect:

```text
V1 != V2
```

and reject the stale modification rather than silently overwriting the newer preference.

* * *

# 25\. Meaning of `userPreference`

```text
userPreference = true
```

means:

```text
Explicit persisted user preference enables this channel
```

```text
userPreference = false
```

means:

```text
Explicit persisted user preference disables this channel
```

```text
userPreference = null
```

means:

```text
No explicit user override exists
```

and the effective value is inherited from another policy/default level.

* * *

# 26\. Why Missing Row Must Not Mean Disabled

The design uses:

```text
Persist Explicit Overrides Only
```

rather than pre-creating every possible combination.

Therefore:

```text
No preference row
```

must never automatically mean:

```text
Disabled
```

The resolver must continue through the remaining steps of the fixed precedence (§20):

```text
CATEGORY + Channel Override

Marketing Consent Default (MARKETING only, false)

Channel Default

Platform Default
```

where applicable. A mandatory channel (step 1) is decided before any saved row is consulted.

* * *

# 27\. Meaning of `effectiveEnabled`

This represents the final currently effective delivery eligibility for the relevant:

```text
Notification Type / Category
+
Channel
```

after policy resolution.

Examples:

```text
userPreference = false
isMandatory = true
effectiveEnabled = true
```

or:

```text
userPreference = false
isMandatory = false
effectiveEnabled = false
```

`effectiveEnabled` is calculated for TYPE entries only, by the shared evaluator with no requested channels. CATEGORY entries return `effectiveEnabled = null`, because a category setting has no single effective value; the effect of a CATEGORY override is visible on the TYPE entries it decides (`source = CATEGORY_OVERRIDE`). The one exception is an unsaved MARKETING CATEGORY entry: with no explicit override, the marketing consent default (`NOTIFICATION_MARKETING_DEFAULT_ENABLED`, `false`) applies to the whole category, so the entry returns `effectiveEnabled = false` and `source = MARKETING_CONSENT_DEFAULT`.

* * *

# 28\. Meaning of `isMandatory`

```text
isMandatory = true
```

means the type-channel mapping of this TYPE entry is mandatory (`notification_type_channels.is_mandatory = 1`).

The user cannot effectively disable it.

A mandatory **type** does not make its optional channels mandatory: those TYPE entries return `isMandatory = false`. `isMandatory` applies to TYPE (type-channel) entries only; CATEGORY entries omit the field. Mandatory mappings are reported on the TYPE entries.

Mandatory policy always takes precedence over user preference.

* * *

# 29\. Meaning of `isConfigurable`

TYPE entry:

```text
isConfigurable = false
```

when the type-channel mapping is mandatory, or the notification type or the mapping is INACTIVE. A mandatory **type** does not make its optional channels non-configurable. Otherwise:

```text
isConfigurable = true
```

CATEGORY entry:

```text
isConfigurable = true
```

only when at least one ACTIVE type in the category has an ACTIVE, non-mandatory mapping for the channel; otherwise `false`.

The frontend should use this field to determine whether the preference control can be changed.

The backend remains authoritative and must independently enforce the same rule during update.

* * *

# 30\. Override Source (`overrideSource`)

`overrideSource` reports who created the entry's own persisted row. Supported values:

```text
USER

SYSTEM

ADMIN
```

Meaning:

```text
USER
    → explicitly selected by the user

SYSTEM
    → established through controlled system behavior,
      migration, or platform process

ADMIN
    → administrative override / future workflow
```

For ordinary Phase 1 self-service updates:

```text
overrideSource = USER
```

`overrideSource` is `null` when the entry has no persisted row of its own. It is distinct from `source`, which reports the winning precedence step of §20 (see §31).

* * *

# 31\. Source for Inherited Preference

TYPE entries always carry `source`, the winning precedence step of §20 (`MANDATORY_CHANNEL`, `TYPE_OVERRIDE`, `CATEGORY_OVERRIDE`, `MARKETING_CONSENT_DEFAULT`, `CHANNEL_DEFAULT` or `PLATFORM_DEFAULT`). CATEGORY entries carry `source = CATEGORY_OVERRIDE` when a row is saved; an unsaved MARKETING CATEGORY entry carries `source = MARKETING_CONSENT_DEFAULT`; any other unsaved CATEGORY entry carries `null`.

`overrideSource` (`USER` / `SYSTEM` / `ADMIN`, the values of §30) describes the entry's own persisted row and is `null` when there is none.

Example of a TYPE entry with no TYPE override, inheriting the channel default:

```json
{
  "userPreference": null,
  "source": "CHANNEL_DEFAULT",
  "overrideSource": null
}
```

This makes clear that the result is inherited rather than explicitly persisted by:

```text
USER

SYSTEM

ADMIN
```

* * *

# 32\. Effective From

The model supports:

```text
effective_from
```

for future-dated preference activation.

If present:

```text
Preference becomes applicable at the specified UTC timestamp
```

If absent:

```text
Preference applies immediately
```

The API may return:

```text
effectiveFrom
```

for persisted preference rows.

* * *

# 33\. Future-Dated Preference Behavior

If a persisted preference has:

```text
effective_from > current UTC
```

it must not yet affect:

```text
effectiveEnabled
```

The resolver must calculate the current effective state using only preferences active at the current time.

The future value may still be exposed if needed for settings UX.

* * *

# 34\. Supported Channels

Current channels:

```text
EMAIL

PUSH

IN_APP
```

Future channels may include:

```text
SMS

WHATSAPP
```

The API model remains channel-extensible.

Do not create channel-specific response DTOs such as:

```text
emailPreference

pushPreference

inAppPreference
```

The generic:

```text
channel
```

field keeps the API extensible.

* * *

# 35\. PUSH Preference Semantics

PUSH preference applies at:

```text
User
+
Notification Type / Category
+
Channel
```

not:

```text
Individual Device
```

Example:

```text
REPORT_READY + PUSH = DISABLED
```

means:

```text
Suppress REPORT_READY PUSH delivery
across the user's active registered devices
```

There is no Phase 1 per-device notification preference.

* * *

# 36\. IN\_APP Preference Semantics

An optional IN\_APP preference may be disabled if policy permits.

Example:

```text
MARKETING_CAMPAIGN + IN_APP = DISABLED
```

means:

```text
Do not create an IN_APP delivery
```

unless IN\_APP is mandatory for the applicable notification type.

* * *

# 37\. EMAIL Preference Semantics

EMAIL preference controls:

```text
Logical EMAIL delivery eligibility
```

It does not contain or expose:

```text
Email Address
```

Current recipient destination is resolved from the authoritative user source at notification send time.

* * *

# 38\. Marketing Preference Behavior

Marketing notifications must respect user preference/consent.

Example:

```text
MARKETING + EMAIL = DISABLED

MARKETING + PUSH = DISABLED

MARKETING + IN_APP = ENABLED
```

effective behavior:

```text
EMAIL
    → suppressed

PUSH
    → suppressed

IN_APP
    → eligible
```

Calling modules cannot override this simply because the notification was requested as a broadcast.

With no explicit TYPE or CATEGORY override, MARKETING delivery uses the marketing consent default `NOTIFICATION_MARKETING_DEFAULT_ENABLED` (`false`). `is_default = 1` on a marketing mapping selects the channel for a request but is not consent evidence. With `NOTIFICATION_PREFERENCES_ENABLED = false`, saved overrides are ignored, so MARKETING is not delivered.

BROADCAST notifications always honour the user's TYPE and CATEGORY overrides; with none, the channel default applies. An `ALL_USERS` or other broad audience never bypasses preferences.

Neither behaviour is switchable.

* * *

# 39\. Mandatory Security Notification Example

Example platform policy:

```text
SECURITY_ALERT

EMAIL mandatory
IN_APP mandatory
PUSH optional
```

Stored preferences:

```text
EMAIL disabled
IN_APP disabled
PUSH disabled
```

The EMAIL entry may be:

```json
{
  "preferenceId": "11111111-1111-1111-1111-111111111111",
  "preferenceScope": "TYPE",
  "notificationType": "SECURITY_ALERT",
  "channel": "EMAIL",
  "userPreference": false,
  "effectiveEnabled": true,
  "isMandatory": true,
  "isConfigurable": false,
  "source": "MANDATORY_CHANNEL",
  "overrideSource": "USER",
  "effectiveFrom": null,
  "rowVersion": "AAAAAAAAB9E="
}
```

Mandatory policy overrides the persisted preference. The saved row is returned with its own `preferenceId` and `rowVersion` for inspection only: it never affects `effectiveEnabled` and cannot be changed or reset through 3.5.9.8 Update Notification Preferences (`409 / 6006`).

The PUSH entry is optional even though the type has mandatory channels. With the saved disabled override it returns `isMandatory = false`, `isConfigurable = true`, `effectiveEnabled = false` and `source = TYPE_OVERRIDE`.

* * *

# 40\. Processing Flow

```text
Receive Request
        ↓
Authenticate User / Session
(passive read: never extends the idle session)
        ↓
Resolve Authenticated user_id
        ↓
Apply Notification Read Rate Limit
(NOTIFICATION_API_READ_RATE_IP_PER_MINUTE /
 NOTIFICATION_API_READ_RATE_USER_PER_MINUTE,
 this route's own counter)
    ├── Exceeded → 429 / 6009 + Retry-After
    └── Limiter store unreachable → 503 / 6008
        ↓
Load Active Notification Types
        ↓
Load Notification Type / Channel Policy
        ↓
Load Current User Preference Overrides
        ↓
Ignore Future Preferences
That Are Not Yet Effective
        ↓
NOTIFICATION_PREFERENCES_ENABLED = false?
    → saved overrides are ignored in steps 2–3
        ↓
Build the Entry Set (§22 "Entries Returned")
        ↓
For Each TYPE Entry, Resolve in Fixed Order:
    1. Mandatory Channel
    2. TYPE + Channel Override
    3. CATEGORY + Channel Override
    4. Marketing Consent Default (MARKETING only)
    5. Channel Default
    6. Platform Default
    → winning step = source
        ↓
For Each Entry, Attach Its Own Target's Row:
    preferenceId, rowVersion,
    userPreference, overrideSource
    (null when that exact row does not exist)
        ↓
Build Effective Preference DTO
        ↓
Return 200 (Cache-Control: no-store)
```

* * *

# 41\. Preference Resolver

Use centralized Notification domain logic such as:

```text
NotificationPreferenceResolver
```

Inputs may include:

```text
user_id

notification_type

category
(the type's current category on this page;
 the notifications.category snapshot at delivery)

channel

mandatory channel mapping

TYPE + channel override

CATEGORY + channel override

marketing consent default (NOTIFICATION_MARKETING_DEFAULT_ENABLED)

channel default

platform default

NOTIFICATION_PREFERENCES_ENABLED

current UTC
```

Output should provide enough information to derive:

```text
userPreference

effectiveEnabled

isMandatory

isConfigurable

source (winning precedence step)

overrideSource

effectiveFrom
```

The controller must not recreate this logic.

* * *

# 42\. Entities Used

Primary persisted user state:

```text
user_notification_preferences
```

Policy/configuration:

```text
notification_types

notification_type_channels
```

No need to query:

```text
notification_deliveries

notification_recipients

notification_delivery_attempts
```

for normal preference retrieval.

* * *

# 43\. User Preference Lookup

The repository should primarily load persisted preferences by:

```text
user_id
```

and join/resolve policy using:

```text
notification_types

notification_type_channels
```

The API should not issue one SQL query per preference row.

Prefer:

```text
Bulk load relevant policy/configuration

Bulk load user overrides

Resolve in application/domain layer
```

or an equivalent efficient query design.

* * *

# 44\. Response Structure

```typescript
class GetNotificationPreferencesResponseDto {
  preferences: NotificationPreferenceDto[];
}
```

Each entry whose own target (preferenceScope + notificationType or category + channel) has a persisted row returns that row's:

```text
preferenceId

rowVersion

userPreference

overrideSource
```

An entry whose own target has no persisted row returns:

```text
preferenceId = null

rowVersion = null

userPreference = null

overrideSource = null
```

`source` is never `null` on a TYPE entry (it is the winning precedence step, even when the value is inherited). On a CATEGORY entry it is `CATEGORY_OVERRIDE` when a row is saved, `MARKETING_CONSENT_DEFAULT` on an unsaved MARKETING entry, and otherwise `null`.

* * *

# 45\. Why Return an Array

The response represents multiple combinations of:

```text
Notification Type / Category
+
Channel
```

Therefore:

```text
preferences[]
```

is appropriate.

* * *

# 46\. No Pagination Initially

Recommended Phase 1:

```text
No page

No limit

No meta
```

Reason:

```text
Notification-settings UI needs the complete preference model

Preference catalogue is configuration-sized

Partial settings pages create unnecessary UI complexity
```

If the number of notification types becomes very large later, pagination/filtering can be introduced deliberately.

* * *

# 47\. Grouped Frontend Representation

The frontend may group the flat domain response into UI sections such as:

```text
Security

Reports

Operational

Marketing
```

or group by:

```text
Notification Type
```

That presentation organization is frontend-owned.

Backend should return stable domain fields.

* * *

# 48\. Empty Persisted Preference Table

If the current user has:

```text
Zero explicit preference rows
```

the API should still return the effective preference catalogue (the entries of §22 "Entries Returned", including one CATEGORY entry with null identity for every configurable category target) based on:

```text
Mandatory Channels

Marketing Consent Default (MARKETING only, false)

Notification Type Channel Defaults

Platform Defaults
```

Example:

```text
User has never opened Notification Settings
```

must not result in:

```text
preferences = []
```

if configurable notification types/channels exist.

* * *

# 49\. Why Effective Model Is Better Than Raw Rows

Returning only:

```text
user_notification_preferences
```

rows would make a new user appear to have no notification settings.

In reality:

```text
Platform defaults are already active
```

Therefore the endpoint returns:

```text
Effective Preference Model
```

with persisted-override metadata layered on top.

* * *

# 50\. Success HTTP Status

```text
200 OK
```

* * *

# 51\. Success Message

Recommended developer-facing message:

```text
Notification preferences retrieved successfully
```

Decorator:

```typescript
@SuccessMessage(
  'Notification preferences retrieved successfully',
)
```

The frontend should not display this message directly as localized UI content.

* * *

# 52\. Success Response Example

```json
{
  "httpStatus": 200,
  "message": "Notification preferences retrieved successfully",
  "traceId": "58372163-c45e-4bd1-8186-d831f50de442",
  "data": {
    "preferences": [
      {
        "preferenceId": "a4362cbe-7eed-4867-9701-0aecf80ac955",
        "preferenceScope": "TYPE",
        "notificationType": "REPORT_READY",
        "channel": "EMAIL",
        "userPreference": true,
        "effectiveEnabled": true,
        "isMandatory": false,
        "isConfigurable": true,
        "source": "TYPE_OVERRIDE",
        "overrideSource": "USER",
        "effectiveFrom": null,
        "rowVersion": "AAAAAAAACBU="
      },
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
        "preferenceId": "0adfc4cf-e30c-46ec-8645-c4088239a03f",
        "preferenceScope": "TYPE",
        "notificationType": "REPORT_READY",
        "channel": "PUSH",
        "userPreference": false,
        "effectiveEnabled": false,
        "isMandatory": false,
        "isConfigurable": true,
        "source": "TYPE_OVERRIDE",
        "overrideSource": "USER",
        "effectiveFrom": null,
        "rowVersion": "AAAAAAAACBc="
      },
      {
        "preferenceId": "88fa710c-b09e-4640-9401-ae639804660b",
        "preferenceScope": "TYPE",
        "notificationType": "SECURITY_ALERT",
        "channel": "EMAIL",
        "userPreference": false,
        "effectiveEnabled": true,
        "isMandatory": true,
        "isConfigurable": false,
        "source": "MANDATORY_CHANNEL",
        "overrideSource": "USER",
        "effectiveFrom": null,
        "rowVersion": "AAAAAAAACBk="
      },
      {
        "preferenceId": null,
        "preferenceScope": "CATEGORY",
        "category": "MARKETING",
        "channel": "EMAIL",
        "userPreference": null,
        "effectiveEnabled": false,
        "isConfigurable": true,
        "source": "MARKETING_CONSENT_DEFAULT",
        "overrideSource": null,
        "effectiveFrom": null,
        "rowVersion": null
      },
      {
        "preferenceId": "0c91541d-5204-4581-98fc-d8051251d7bf",
        "preferenceScope": "CATEGORY",
        "category": "MARKETING",
        "channel": "PUSH",
        "userPreference": false,
        "effectiveEnabled": null,
        "isConfigurable": true,
        "source": "CATEGORY_OVERRIDE",
        "overrideSource": "USER",
        "effectiveFrom": null,
        "rowVersion": "AAAAAAAACCQ="
      }
    ]
  }
}
```

* * *

# 53\. No Explicit Preference Example

```json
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
}
```

Meaning:

```text
No explicit user preference row exists
for this entry's own target.

No TYPE or CATEGORY override applies.
The seeded REPORT_READY + IN_APP mapping
is optional and default-on
(is_mandatory = 0, is_default = 1),
so the channel default decides:
source = CHANNEL_DEFAULT.

Because no persisted override exists:

preferenceId = null

rowVersion = null

userPreference = null

overrideSource = null
```

* * *

# 54\. Persisted Preference Example

```json
{
  "preferenceId": "a4362cbe-7eed-4867-9701-0aecf80ac955",
  "preferenceScope": "TYPE",
  "notificationType": "REPORT_READY",
  "channel": "EMAIL",
  "userPreference": false,
  "effectiveEnabled": false,
  "isMandatory": false,
  "isConfigurable": true,
  "source": "TYPE_OVERRIDE",
  "overrideSource": "USER",
  "effectiveFrom": null,
  "rowVersion": "AAAAAAAACBU="
}
```

Meaning:

```text
An explicit user override exists.

The preference can later be updated using:

preferenceId
+
rowVersion
```

* * *

# 55\. Mandatory Override Example

```json
{
  "preferenceId": "b4cc81e0-09ef-4867-a18c-5c45635568c4",
  "preferenceScope": "TYPE",
  "notificationType": "LOGIN_OTP",
  "channel": "EMAIL",
  "userPreference": false,
  "effectiveEnabled": true,
  "isMandatory": true,
  "isConfigurable": false,
  "source": "MANDATORY_CHANNEL",
  "overrideSource": "USER",
  "effectiveFrom": null,
  "rowVersion": "AAAAAAAACJQ="
}
```

Meaning:

```text
Stored preference:
Disabled

Platform policy:
Mandatory channel

Effective result:
Enabled (source = MANDATORY_CHANNEL)

User may modify:
No
```

3.5.9.8 Update Notification Preferences rejects any item on this target, including a reset (`isEnabled = null`), with `409 / 6006`.

* * *

# 56\. `preferenceId` Is Not Required for Update Key Resolution

The logical preference key remains:

For TYPE:

```text
user
+
notificationType
+
channel
```

For CATEGORY:

```text
user
+
category
+
channel
```

`preferenceId` identifies the persisted row but should not become the only way the update service understands the preference domain key.

The Update API may use:

```text
Logical Key
+
rowVersion
```

for concurrency-safe mutation.

* * *

# 57\. Why `rowVersion` Is Exposed

Without `rowVersion`, this sequence could occur:

```text
Browser A loads:
PUSH = enabled

Browser B loads:
PUSH = enabled

Browser B disables PUSH

Browser A later enables another setting
using stale preference representation
```

Without concurrency protection, Browser A could silently overwrite Browser B's newer preference depending on update implementation.

With:

```text
rowVersion
```

the backend can detect stale state.

* * *

# 58\. `rowVersion` Encoding

The database `ROWVERSION` value should be exposed through an HTTP-safe opaque representation such as:

```text
Base64
```

Example:

```text
AAAAAAAACBU=
```

Do not expose it as:

```text
Database binary literal

SQL-specific hexadecimal implementation detail
```

The frontend stores and returns the value unchanged.

* * *

# 59\. Error-Code Requirement

This endpoint has no Notification business refusal. `6001`, `6002`, `6003`, `6004`, `6005`, `6006` and `6007` are never returned by this GET.

The preference refusals belong to 3.5.9.8 Update Notification Preferences (`409 / 6006` Notification preference is not user-configurable, `409 / 6007` Notification preference was modified by another request). The earlier publication of `6003` and `6004` as preference meanings is superseded; see the canonical Notifications error table on 3.5.9.0 Notifications Contract Decisions.

This GET stays available when `NOTIFICATION_PREFERENCES_ENABLED = false`; it then reports the effective model with saved overrides ignored.

The only Notification codes this GET returns are `429 / 6009` (rate limit, §80) and `503 / 6008` (temporary outage, §62).

* * *

# 60\. Authentication Errors

Use the shared Identity/session contract for:

```text
Missing Access Token

Expired Access Token

Revoked Session

Expired Session

Invalid Device Security State
```

Do not introduce Notification-specific authentication errors.

* * *

# 61\. Configuration / Policy Corruption

If Notification configuration is internally inconsistent, for example:

```text
Invalid type/channel mapping

Invalid preference scope configuration

Conflicting mandatory/default policy

Unsupported persisted preference value
```

this is an internal server/configuration defect.

Recommended:

```text
500 / 0000
```

with operational logging/alerting.

Do not expose internal policy details.

* * *

# 62\. Infrastructure Failure

A known temporary SQL/dependency outage (connection failure, timeout, transient deadlock, exhausted bounded re-read, rate-limit store unreachable) is raised inside the module as the typed, retryable `NotificationTransientFailureError`. Only the HTTP layer of this endpoint maps it to:

```text
503 / 6008
```

(Notification service temporarily unavailable). Internal consumers keep receiving the typed retryable error, never a permanent refusal.

`500 / 0000` (Unexpected system failure) is reserved for unexpected, unclassified failures, including internally inconsistent Notification configuration (§61).

* * *

# 63\. Internal vs Public Failure Mapping

| Internal Condition | HTTP | `appCode` | API `message` |
| --- | --- | --- | --- |
| User has no explicit preference rows | `200` | — | `Notification preferences retrieved successfully` |
| Preferences resolve entirely from defaults | `200` | — | `Notification preferences retrieved successfully` |
| Mandatory policy overrides user preference | `200` | — | Return resolved effective model |
| `NOTIFICATION_PREFERENCES_ENABLED = false` | `200` | — | `Notification preferences retrieved successfully` (saved overrides ignored in the effective model) |
| Authentication/session invalid | Identity authenticated-session contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) |
| Rate limit exceeded | `429` | `6009` | `Notification request rate limit exceeded` (`Retry-After` header, whole seconds) |
| Known temporary SQL/dependency outage, including an unreachable rate-limit store | `503` | `6008` | `Notification service temporarily unavailable` |
| Notification policy/configuration internally inconsistent | `500` | `0000` | `Unexpected system failure` |
| Unexpected failure | `500` | `0000` | `Unexpected system failure` |

* * *

# 64\. Complete Frontend-Visible Error Contract

| Scenario | HTTP | `appCode` | API `message` | `data` |
| --- | --- | --- | --- | --- |
| Authentication/session failure | Identity contract (unchanged) | Identity code (for example `1073`) | Identity message (unchanged) | `[]` |
| Too many requests | `429` | `6009` | `Notification request rate limit exceeded` | `[]` |
| Notification service temporarily unavailable | `503` | `6008` | `Notification service temporarily unavailable` | `[]` |
| Unexpected/unclassified failure | `500` | `0000` | `Unexpected system failure` | `[]` |

`429 / 6009` always carries a `Retry-After` header (whole seconds). Every response, success or error, carries `Cache-Control: no-store`.

* * *

# 65\. Frontend Localization Contract

As established platform-wide:

```text
appCode
    → frontend error localization / behavior

message
    → developer-facing API execution description
```

Success UI labels such as:

```text
Email

Push

In-App

Security Alerts

Marketing Notifications

Required

Recommended
```

are owned by frontend localization resources.

They must not be derived from the API success message.

* * *

# 66\. Audit Requirement

Ordinary preference reads:

```text
Do Not Require Immutable Audit
```

Only preference mutations require Audit consideration.

This prevents high-volume low-value Audit history from settings-page reads.

* * *

# 67\. Operational Logging

Operational telemetry may include:

```text
userId

persisted preference count

resolved preference count

query duration

traceId

result
```

Avoid logging the full preference payload unnecessarily.

* * *

# 68\. Security / Data Classification

The preference response contains:

```text
User Notification Preference Metadata

Persisted Preference Identifier

Concurrency Metadata
```

It does not contain:

```text
Email Address

Phone Number

Push Token

Notification Body

Provider Credential

Authentication Secret
```

`rowVersion` is not secret, but it should still be treated as:

```text
Opaque Server-Controlled Concurrency Metadata
```

* * *

# 69\. Contact Information

Do not return:

```text
Email Address

Phone Number

Push Token

WhatsApp Destination
```

Preference APIs operate on:

```text
Logical Delivery Channels
```

not physical contact destinations.

* * *

# 70\. Tenant Defaults

Tenant-specific Notification policy/defaults are not part of the current preference model.

Current model:

```text
User Preference

+

System Notification Policy
```

Do not introduce:

```text
tenantPreference

tenantDefaultEnabled

tenantOverride
```

into this API until a separate tenant Notification-policy design exists.

* * *

# 71\. Source of Truth

Authoritative preference calculation comes from:

```text
notification_types

notification_type_channels

user_notification_preferences
```

The frontend must not infer the effective behavior from locally cached user selections alone.

* * *

# 72\. Preference Resolution Timing

The API calculates:

```text
Current Effective Preference
```

using the fixed precedence of §20:

```text
Current UTC

Mandatory Channels

Active User Overrides (TYPE, then CATEGORY)

Marketing Consent Default (MARKETING only)

Channel Defaults

Platform Defaults
```

The same core resolver should be used at notification send time.

* * *

# 73\. Consistency With Delivery Processing

The settings API and the notification worker must use:

```text
The Same NotificationPreferenceResolver
```

or equivalent shared domain logic.

Otherwise the UI could display:

```text
PUSH = disabled
```

while send-time processing independently concludes:

```text
PUSH = enabled
```

Centralized policy resolution prevents this drift.

* * *

# 74\. Data Store

```text
SQL
```

Read entities:

```text
user_notification_preferences

notification_types

notification_type_channels
```

No provider call is required.

No Audit write is required for a normal preference read.

* * *

# 75\. Constants Used

Notification constants include:

```text
NOTIFICATION_CHANNEL

NOTIFICATION_PREFERENCE_SCOPE

NOTIFICATION_PREFERENCE_SOURCE
```

Supported preference scopes:

```text
TYPE

CATEGORY
```

Supported preference sources (`NOTIFICATION_PREFERENCE_SOURCE`, returned as `overrideSource`):

```text
USER

SYSTEM

ADMIN
```

Resolution steps (returned as `source`, §20):

```text
MANDATORY_CHANNEL

TYPE_OVERRIDE

CATEGORY_OVERRIDE

MARKETING_CONSENT_DEFAULT

CHANNEL_DEFAULT

PLATFORM_DEFAULT
```

* * *

# 76\. Utilities / Services Used

Conceptually:

```text
NotificationPreferenceQueryService

NotificationPreferenceRepository

NotificationTypeRepository

NotificationTypeChannelRepository

NotificationPreferenceResolver

AuthenticatedPrincipal

getUtcNow()

getRequestCorrelationId()
```

No provider adapter is involved.

* * *

# 77\. No Mutation

This endpoint is:

```text
Read-Only
```

It does not modify:

```text
user_notification_preferences

row_version

created_at

updated_at
```

Returning `rowVersion` does not itself change concurrency state.

* * *

# 78\. Idempotency

The endpoint is:

```text
Naturally Idempotent
```

Repeated requests return the currently effective preference configuration.

Results may legitimately differ if between requests:

```text
User Preference Changed

System Notification Policy Changed

Mandatory Channel Policy Changed

Future Preference Became Effective
```

* * *

# 79\. Caching

Every response, success or error, carries:

```text
Cache-Control: no-store
```

Clients keep at most in-memory state for the current settings screen and treat the response of 3.5.9.8 Update Notification Preferences as authoritative. Shared/public server caching is not appropriate because the response is user-specific.

This GET is a **passive session read**: it never extends the session's idle lifetime and never varies on a client "polling" assertion.

* * *

# 80\. Swagger / OpenAPI

Document:

```text
200 Notification Preferences Retrieved

401 Shared Authentication Failure

429 Notification request rate limit exceeded (6009)
    Retry-After header (whole seconds)
    Notification read budget:
    NOTIFICATION_API_READ_RATE_IP_PER_MINUTE (120)
    NOTIFICATION_API_READ_RATE_USER_PER_MINUTE (60)
    this route has its own counter in the shared distributed SQL limiter

503 Notification service temporarily unavailable (6008)
    known temporary SQL/dependency outage,
    or the rate-limit store is unreachable (requests never pass unchecked)

500 Unexpected system failure (0000)

All responses: Cache-Control: no-store
```

No:

```text
Request Body

Path Parameter

Query Parameter

Pagination
```

is required in Phase 1.

Swagger should clearly explain:

```text
preferenceId

rowVersion

userPreference

effectiveEnabled (null on CATEGORY entries,
                  except an unsaved MARKETING entry: false)

isMandatory (TYPE entries only; omitted from CATEGORY entries)

isConfigurable

source (winning precedence step)

overrideSource (USER / SYSTEM / ADMIN of the entry's own row)

the entries returned (§22)
```

because these have distinct meanings.

* * *

# 81\. Example Request

```http
GET /api/v1/notifications/preferences

Authorization: Bearer <access-token>
x-correlation-id: 58372163-c45e-4bd1-8186-d831f50de442
```

* * *

# 82\. Developer Guidelines

## Return Effective Preferences, Not Just Rows

The settings UI needs the actual resolved policy.

* * *

## Return `preferenceId` for Persisted Overrides

This identifies the current operational preference row.

* * *

## Return `rowVersion` for Persisted Overrides

The Update API uses it to prevent silent concurrent overwrite.

* * *

## Keep `rowVersion` Opaque

Frontend must round-trip it unchanged.

* * *

## Use Null Identity for Inherited Preference

When the entry's own target has no row:

```text
preferenceId = null

rowVersion = null

userPreference = null

overrideSource = null
```

`source` still reports the winning precedence step on TYPE entries; on a CATEGORY entry with no saved override it is `MARKETING_CONSENT_DEFAULT` for MARKETING and `null` otherwise.

* * *

## Do Not Treat Missing Row as Disabled

Resolve through the policy hierarchy.

* * *

## Mandatory Policy Comes First

A stored user preference cannot make a mandatory channel effectively disabled.

* * *

## Type Preference Is More Specific Than Category Preference

Resolve:

```text
TYPE + CHANNEL
```

before:

```text
CATEGORY + CHANNEL
```

* * *

## Do Not Expose Contact Details

The preference domain concerns logical channels.

* * *

## Do Not Create Per-Device PUSH Preferences

Current granularity remains user-level.

* * *

## Use the Same Resolver at Send Time

UI state and delivery processing must agree.

* * *

## No Immutable Audit for Reads

Preference changes—not reads—are auditable.

* * *

# 83\. API Summary

```text
API:
Get Notification Preferences

HTTP:
GET /api/v1/notifications/preferences

Exposure:
PUBLIC

Authentication:
Required

Authorization:
Authenticated self-service

Target:
Current authenticated user

Session:
Passive read (never extends the idle session)

Preference Scopes:
TYPE
CATEGORY

Channels:
EMAIL
PUSH
IN_APP

Future Channels:
SMS
WHATSAPP

Resolution Precedence (fixed, no switches):
Mandatory Channel
→ TYPE + Channel Override
→ CATEGORY + Channel Override
→ Marketing Consent Default (MARKETING only, false)
→ Channel Default
→ Platform Default

Response Includes:
preferenceId
preferenceScope
notificationType / category
channel
userPreference
effectiveEnabled
isMandatory
isConfigurable
source
overrideSource
effectiveFrom
rowVersion

Persisted Preference (this entry's own target):
preferenceId != null
rowVersion != null

No Persisted Override (this entry's own target):
preferenceId = null
rowVersion = null
userPreference = null
overrideSource = null

Optimistic Concurrency:
rowVersion

rowVersion Format:
Opaque HTTP-safe value

Pagination:
None

Success:
200

Preferences Disabled:
200, saved overrides ignored

Authentication Errors:
Shared Identity contract

Notification-Specific Error:
503 / 6008
429 / 6009 (Retry-After)

Rate Limit:
Notification read budget
(120 / IP, 60 / user per minute), own counter

Unexpected Failure:
500 / 0000

Cache-Control:
no-store

Audit:
No immutable Audit for reads

Data Store:
SQL
```

* * *

# 84\. Final Principle

Get Notification Preferences follows:

```text
Authenticated User
        ↓
Notification Policy
        +
Persisted User Overrides
        ↓
Mandatory Channel
        ↓
TYPE + CHANNEL Override
        ↓
CATEGORY + CHANNEL Override
        ↓
Marketing Consent Default (MARKETING only)
        ↓
Channel Default
        ↓
Platform Default
        ↓
Effective Preference (winning step = source)
        ↓
Attach This Entry's Own Row Identity
        ↓
Attach rowVersion and overrideSource
        ↓
Return User Preference Model
```

The frontend receives six separate concepts:

```text
preferenceId
    → which explicit preference row exists
      for this exact target

rowVersion
    → whether that row is still current

userPreference
    → what the user explicitly selected

overrideSource
    → who created that row (USER / SYSTEM / ADMIN)

effectiveEnabled
    → what Notifications will actually do

source
    → which precedence step decided it
```

The central rule is:

```text
Persisted preference state
and
effective notification policy
are related but not identical.
```
