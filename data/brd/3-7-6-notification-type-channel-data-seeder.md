---
pageId: "98009093"
title: "3.7.6. Notification Type Channel Data Seeder"
spaceKey: "MIDAS"
version: 10
lastModified: "2026-11-13T11:59:07.269Z"
url: "https://brownbox-consulting.atlassian.net/wiki/spaces/IB/pages/98009093/3.7.6.+Notification+Type+Channel+Data+Seeder"
parentId: "97583105"
rootPageId: "5079051"
depth: 2
ancestors: ["3. Backend Platform","3.7. Data Seeding & Application Bootstrap"]
modules: ["notifications"]
fetchedAt: "2026-12-16T11:19:49.331Z"
source: confluence-rest
---

# 3.7.6. Notification Type Channel Data Seeder

> **Info**
>
> **Current approved contract.** The amendment below supersedes conflicting older examples on this page. Apply the Identity API contract decisions and error catalogue [[3.5.1.0. Identity API Contract Decisions and Error Catalogue]]. Required migrations and repository changes remain implementation work.

# Approved activation channel seed

For ACTIVATION\_OTP seed EMAIL as enabled and mandatory, with no IN\_APP or PUSH mapping. Ordinary user preferences cannot suppress it. Link the active EMAIL template and provider route through existing Notifications contracts; no direct SMTP calls from Identity. Existing SECURITY\_ALERT mandatory EMAIL/IN\_APP mappings remain.

# Approved device-revoked channel seed (15 October 2026)

| `notification_type_code` | `channel` | `is_mandatory` | `is_default` | `status` |
| --- | --- | --- | --- | --- |
| `DEVICE_REVOKED` | `EMAIL` | `1` | `1` | `ACTIVE` |

EMAIL only; there is no IN\_APP or PUSH mapping in this release (D2). Ordinary preferences cannot suppress it. The destination comes from trusted Identity user state.

**Seeder lifecycle (verified existing behaviour).** A missing mapping is inserted ACTIVE. Later runs preserve operational status, so a disabled mapping is never reactivated. Status changes go through approved lifecycle operations. Verified in code @ 5ff56b1: `notification-type-channel-seeder.ts:227` (create) and `:250` (update of the seed-owned flags only).

* * *

|  |
| --- |

## 1\. Final Notification Type Channel Seed Data

The `notification_type_channels` seed defines which delivery channels are supported for each system notification type.

It answers:

```text
Through which channels may this notification type be delivered?
```

The relationship is:

```
notification_types
        ↓
notification_type_channels
        ↓
notification_templates
```

For example:

```
REPORT_READY
    ├── EMAIL
    ├── PUSH
    └── IN_APP
```

This entity also defines channel-level delivery policy:

```
is_mandatory
is_default
status
```

The current implemented channels are:

```
EMAIL
PUSH
IN_APP
```

Future channels such as:

```
SMS
WHATSAPP
```

may be introduced later without changing this schema.

### Final Seed Records

| `notification_type_code` | `channel` | `is_mandatory` | `is_default` | `status` |
| --- | --- | --- | --- | --- |
| `USER_INVITATION` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `USER_WELCOME` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `USER_WELCOME` | `PUSH` | `0` | `1` | `ACTIVE` |
| `USER_WELCOME` | `IN_APP` | `0` | `1` | `ACTIVE` |
| `LOGIN_OTP` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `ACTIVATION_OTP` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `PASSWORD_RESET` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `USER_REACTIVATED` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `PASSWORD_CHANGED` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `PASSWORD_CHANGED` | `PUSH` | `0` | `1` | `ACTIVE` |
| `PASSWORD_CHANGED` | `IN_APP` | `1` | `1` | `ACTIVE` |
| `APPROVAL_REQUESTED` | `EMAIL` | `0` | `1` | `ACTIVE` |
| `APPROVAL_REQUESTED` | `PUSH` | `0` | `1` | `ACTIVE` |
| `APPROVAL_REQUESTED` | `IN_APP` | `0` | `1` | `ACTIVE` |
| `APPROVAL_APPROVED` | `EMAIL` | `0` | `1` | `ACTIVE` |
| `APPROVAL_APPROVED` | `PUSH` | `0` | `1` | `ACTIVE` |
| `APPROVAL_APPROVED` | `IN_APP` | `0` | `1` | `ACTIVE` |
| `APPROVAL_REJECTED` | `EMAIL` | `0` | `1` | `ACTIVE` |
| `APPROVAL_REJECTED` | `PUSH` | `0` | `1` | `ACTIVE` |
| `APPROVAL_REJECTED` | `IN_APP` | `0` | `1` | `ACTIVE` |
| `REPORT_READY` | `EMAIL` | `0` | `1` | `ACTIVE` |
| `REPORT_READY` | `PUSH` | `0` | `1` | `ACTIVE` |
| `REPORT_READY` | `IN_APP` | `0` | `1` | `ACTIVE` |
| `SYSTEM_MAINTENANCE` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `SYSTEM_MAINTENANCE` | `PUSH` | `0` | `1` | `ACTIVE` |
| `SYSTEM_MAINTENANCE` | `IN_APP` | `1` | `1` | `ACTIVE` |
| `SECURITY_ALERT` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `SECURITY_ALERT` | `PUSH` | `0` | `1` | `ACTIVE` |
| `SECURITY_ALERT` | `IN_APP` | `1` | `1` | `ACTIVE` |
| `MARKETING_CAMPAIGN` | `EMAIL` | `0` | `1` | `ACTIVE` |
| `MARKETING_CAMPAIGN` | `PUSH` | `0` | `0` | `ACTIVE` |
| `MARKETING_CAMPAIGN` | `IN_APP` | `0` | `1` | `ACTIVE` |
| `BROADCAST_MESSAGE` | `EMAIL` | `0` | `1` | `ACTIVE` |
| `BROADCAST_MESSAGE` | `PUSH` | `0` | `1` | `ACTIVE` |
| `BROADCAST_MESSAGE` | `IN_APP` | `0` | `1` | `ACTIVE` |
| `DEVICE_REVOKED` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `SALES_PAYMENT_DETAILS` | `EMAIL` | `1` | `1` | `ACTIVE` |
| `TARGET_REASSIGNMENT_REQUESTED` | `EMAIL` | `0` | `1` | `ACTIVE` |
| `TARGET_REASSIGNMENT_REQUESTED` | `IN_APP` | `0` | `1` | `ACTIVE` |

Current locked notification-type/channel mapping count:

```
39 (33 + ACTIVATION_OTP/EMAIL + DEVICE_REVOKED/EMAIL + USER_REACTIVATED/EMAIL + SALES_PAYMENT_DETAILS/EMAIL + TARGET_REASSIGNMENT_REQUESTED/EMAIL and /IN_APP)
```

### Developer Implementation Guidance

The mapping determines:

```
Is this channel supported for this notification type?

Should this channel normally be selected?

Can the user disable this channel?
```

It does not determine:

```
Provider

Recipient Destination

Template Content

Locale

User Preference

Actual Delivery Result
```

Those responsibilities belong elsewhere in the Notification module.

* * *

### `is_mandatory`

Channel-level:

```
is_mandatory = 1
```

means:

```
The user cannot suppress this specific channel
through ordinary notification preferences.
```

Example:

```
LOGIN_OTP
+
EMAIL
+
is_mandatory = true
```

Even if a preference exists such as:

```
EMAIL = DISABLED
```

the delivery remains eligible because EMAIL is mandatory for this notification type.

Channel-level mandatory policy is separate from:

```
notification_types.is_mandatory
```

The distinction is:

```
notification_types.is_mandatory
    → Can the notification itself be completely suppressed?

notification_type_channels.is_mandatory
    → Can this specific channel be disabled?
```

* * *

### `is_default`

```
is_default = 1
```

means the channel should normally participate when the caller does not explicitly supply channels.

Example:

```
REPORT_READY
```

supports:

```
EMAIL
PUSH
IN_APP
```

with all three default.

A request that does not specify channels therefore starts with:

```
EMAIL
PUSH
IN_APP
```

before:

```
Mandatory Policy

User Preference

Destination Availability

Template Availability
```

are evaluated.

If:

```
is_default = 0
```

the channel remains supported but is not automatically selected.

Example:

```
MARKETING_CAMPAIGN
+
PUSH
+
is_default = false
```

PUSH may still be used when explicitly requested and policy allows it.

* * *

### `USER_INVITATION`

Channels:

```
EMAIL
    mandatory = true
    default = true
```

Developer interpretation:

```
Invitation requires a reliable destination that can reach
a user before the account is fully activated.
```

EMAIL is therefore the baseline required channel.

Do not create:

```
PUSH
IN_APP
```

mappings initially because the invited user may not yet have:

```
Active Application Session

Registered Device

Usable In-App Notification Context
```

* * *

### `USER_WELCOME`

Channels:

```
EMAIL
    mandatory = true
    default = true

PUSH
    mandatory = false
    default = true

IN_APP
    mandatory = false
    default = true
```

Developer interpretation:

```
EMAIL provides the baseline welcome communication.

PUSH and IN_APP enhance the experience where destinations exist.
```

The optional PUSH/IN\_APP channels may be suppressed by user preference.

* * *

### `LOGIN_OTP`

Channels:

```
EMAIL
    mandatory = true
    default = true
```

Developer rules:

```
LOGIN_OTP must use EMAIL in Phase 1.

The channel cannot be suppressed by user preference.

Do not fall back silently to PUSH or IN_APP.

OTP validity remains owned by Identity.
```

If EMAIL cannot be delivered:

```
The MFA flow fails according to Identity/Notification policy.
```

Do not silently transform the notification into another channel unless an explicit future fallback policy is approved.

* * *

### `PASSWORD_RESET`

Channels:

```
EMAIL
    mandatory = true
    default = true
```

Developer interpretation:

```
Password reset is an unauthenticated recovery workflow.

EMAIL is the authoritative Phase 1 recovery destination.
```

Do not initially use:

```
PUSH
IN_APP
```

as alternatives to the password-reset email.

This avoids relying on an existing authenticated application/device state during account recovery.

* * *

### `PASSWORD_CHANGED`

Channels:

```
EMAIL
    mandatory = true
    default = true

PUSH
    mandatory = false
    default = true

IN_APP
    mandatory = true
    default = true
```

Developer interpretation:

```
Password change is a security-significant event.

EMAIL and IN_APP form the mandatory notification baseline.

PUSH provides an additional optional real-time alert.
```

A user preference may suppress:

```
PUSH
```

but must not suppress:

```
EMAIL
IN_APP
```

where those destinations are applicable.

The Notification module must still handle destination availability independently.

* * *

### `APPROVAL_REQUESTED`

Channels:

```
EMAIL
PUSH
IN_APP
```

All are:

```
mandatory = false
default = true
```

Developer interpretation:

```
Approval workflow notifications are operational messages.

All standard channels may participate.

User preferences may suppress optional channels.
```

The recipient's ability to approve the request still depends on Authorization.

Receiving the notification does not grant approval authority.

* * *

### `APPROVAL_APPROVED`

Channels:

```
EMAIL
PUSH
IN_APP
```

All are:

```
mandatory = false
default = true
```

This notification communicates an approval outcome.

No channel is mandatory by default.

* * *

### `APPROVAL_REJECTED`

Channels:

```
EMAIL
PUSH
IN_APP
```

All are:

```
mandatory = false
default = true
```

This notification communicates a rejection outcome.

Do not place sensitive rejection rationale directly into a PUSH payload unless approved for that context.

* * *

### `REPORT_READY`

Channels:

```
EMAIL
PUSH
IN_APP
```

All are:

```
mandatory = false
default = true
```

Developer interpretation:

```
The message communicates report availability.

It does not grant report authorization.
```

When the recipient accesses the report:

```
REPORT.READ
+
Scope Validation
```

must still be enforced.

A user may disable one or more optional channels.

* * *

### `SYSTEM_MAINTENANCE`

Channels:

```
EMAIL
    mandatory = true
    default = true

PUSH
    mandatory = false
    default = true

IN_APP
    mandatory = true
    default = true
```

Developer interpretation:

```
Important maintenance information should remain available
through EMAIL and IN_APP.

PUSH is an additional optional channel.
```

A user may disable PUSH.

The maintenance notification itself may be scheduled and broadcast according to the notification-type policy.

* * *

### `SECURITY_ALERT`

Channels:

```
EMAIL
    mandatory = true
    default = true

PUSH
    mandatory = false
    default = true

IN_APP
    mandatory = true
    default = true
```

Developer interpretation:

```
Security alerts must remain visible through required security channels.

EMAIL and IN_APP cannot be suppressed by ordinary preferences.

PUSH remains optional.
```

This provides:

```
Persistent External Notification
+
Persistent In-App Notification
+
Optional Immediate Push Alert
```

Security alerts must never include:

```
Passwords

Access Tokens

Refresh Tokens

Raw Security Secrets
```

* * *

### `MARKETING_CAMPAIGN`

Channels:

```
EMAIL
    mandatory = false
    default = true

PUSH
    mandatory = false
    default = false

IN_APP
    mandatory = false
    default = true
```

Developer interpretation:

```
Marketing communication is always optional.

User consent/preferences must be honored.

No marketing channel may be marked mandatory merely
to bypass user opt-out.
```

PUSH is supported but non-default.

Therefore:

```
MARKETING_CAMPAIGN
```

without explicit channels normally resolves to:

```
EMAIL
IN_APP
```

before user-preference evaluation.

PUSH may be explicitly requested where appropriate.

* * *

### `BROADCAST_MESSAGE`

Channels:

```
EMAIL
PUSH
IN_APP
```

All are:

```
mandatory = false
default = true
```

Developer interpretation:

```
General broadcast messages may use all standard channels.

They remain optional by default.
```

If a message is important enough that channels must be mandatory, use an appropriate specific notification type such as:

```
SYSTEM_MAINTENANCE
SECURITY_ALERT
```

rather than changing the generic broadcast type dynamically.

* * *

### Channel Policy Summary

#### Mandatory EMAIL

```
USER_INVITATION
USER_WELCOME
LOGIN_OTP
ACTIVATION_OTP
PASSWORD_RESET
PASSWORD_CHANGED
SYSTEM_MAINTENANCE
SECURITY_ALERT
```

#### Mandatory IN\_APP

```
PASSWORD_CHANGED
SYSTEM_MAINTENANCE
SECURITY_ALERT
```

#### Mandatory PUSH

```
None
```

for the current baseline.

PUSH is intentionally optional because delivery depends on:

```
Registered Device

Active Push Token

Provider Availability
```

and therefore should not be the only required delivery path for critical Phase 1 flows.

#### Mandatory path

A mandatory notification type must keep at least one ACTIVE mandatory channel mapping; the seeder fails the run otherwise.

**Mandatory-channel rule (approved 2026-10-15).**

When a trusted request names channels and omits an ACTIVE mandatory channel of the type, the resolver adds that mandatory channel. It does not reject the request **for that omission**. This is the only relaxation. Every other rule still applies and still rejects or fails as specified:

- invalid channel or type validation (a requested channel with no active mapping is rejected, 3.6.9.2 §12);

- scheduling restrictions;

- priority caps;

- secret-payload rules;

- recipient eligibility.

A mandatory path that is broken (the mapping is INACTIVE, the channel is disabled in the environment, or a mandatory type has no ACTIVE mandatory mapping) is a FAILED delivery with `CHANNEL_NOT_ENABLED`. It never falls back to optional channels and is never `USER_PREFERENCE`.

* * *

### Default EMAIL

EMAIL is default for every current notification type that supports EMAIL.

* * *

### Default PUSH

PUSH is default for:

```
USER_WELCOME
PASSWORD_CHANGED
APPROVAL_REQUESTED
APPROVAL_APPROVED
APPROVAL_REJECTED
REPORT_READY
SYSTEM_MAINTENANCE
SECURITY_ALERT
BROADCAST_MESSAGE
```

PUSH is non-default for:

```
MARKETING_CAMPAIGN
```

PUSH is not currently supported for:

```
USER_INVITATION
LOGIN_OTP
ACTIVATION_OTP
PASSWORD_RESET
```

* * *

### Default IN\_APP

IN\_APP is default where supported.

IN\_APP is not currently supported for:

```
USER_INVITATION
LOGIN_OTP
ACTIVATION_OTP
PASSWORD_RESET
```

because those flows may occur before or outside a usable authenticated in-app context.

* * *

### Explicit Channel Selection

If a caller explicitly requests channels:

```
requested_channels = [
  "PUSH",
  "IN_APP"
]
```

Notifications must validate each requested channel against:

```
notification_type_channels
```

and require:

```
status = ACTIVE
```

Example:

```
LOGIN_OTP
+
requested channel = PUSH
```

There is no:

```
LOGIN_OTP + PUSH
```

mapping.

Result:

```
Reject unsupported channel request
```

Do not silently substitute:

Requesting channels never removes a mandatory channel; see the mandatory-channel rule under "Channel Policy Summary".

```
EMAIL
```

unless an explicit fallback contract is introduced later.

* * *

### Send-Time Resolution

Channel configuration must be resolved at:

```
Send Time
```

particularly for scheduled notifications.

Example:

```
Monday:
SYSTEM_MAINTENANCE + PUSH = ACTIVE

Wednesday:
Mapping changed to INACTIVE

Friday:
Scheduled notification executes
```

Result:

```
PUSH is no longer eligible
```

The scheduled notification should use the current channel policy rather than a stale copy captured when originally scheduled.

* * *

### User Preference Evaluation Order

Channel processing should conceptually follow:

```
Resolve Notification Type
        ↓
Resolve ACTIVE Type/Channel Mappings
        ↓
Resolve Explicit Channels
or Default Channels
        ↓
Apply Type Mandatory Policy
        ↓
Apply Channel Mandatory Policy
        ↓
Apply User Preference
        ↓
Resolve Destination
        ↓
Resolve Template
        ↓
Create Eligible Delivery
```

For an optional channel:

```
User Preference = DISABLED
        ↓
SUPPRESS CHANNEL
```

For a mandatory channel:

```
User Preference = DISABLED
        ↓
Preference Cannot Suppress Channel
```

* * *

### Provider Independence

The mapping stores:

```
EMAIL
PUSH
IN_APP
```

not provider names.

Do not store:

```
AZURE_ACS
FCM
FIREBASE
TWILIO
META_WHATSAPP
```

in `notification_type_channels`.

The separation remains:

```
Channel
    → Business delivery mechanism

Provider
    → Infrastructure implementation
```

* * *

### Template Dependency

Every ACTIVE type/channel mapping should have an applicable ACTIVE template for the fallback locale before production use.

Phase 1 fallback locale:

```
en-IN
```

Examples:

```
REPORT_READY + EMAIL
    ↓
REPORT_READY / EMAIL / en-IN

REPORT_READY + PUSH
    ↓
REPORT_READY / PUSH / en-IN

REPORT_READY + IN_APP
    ↓
REPORT_READY / IN_APP / en-IN
```

This dependency becomes important in:

```
3.7.7. Notification Template Data Seeder
```

* * *

## 2\. Columns the Seeder Should Set

For system notification-type/channel mappings, explicitly set:

```
notification_type_id
channel
is_mandatory
is_default
status
created_by
updated_by
```

The source seed definition should use:

```
notification_type_code
```

to resolve:

```
notification_type_id
```

For fresh system-seeded mappings:

```
status = ACTIVE

created_by = NULL

updated_by = NULL
```

Let the database generate/manage:

```
notification_type_channel_id
created_at
updated_at
row_version
```

Do not hard-code:

```
notification_type_id

notification_type_channel_id
```

into the source seed.

Do not store:

```
Provider

Locale

Template Content

Recipient

Destination

Preference
```

in this entity.

* * *

## 3\. TypeScript Seed Definition

```
export const SYSTEM_NOTIFICATION_TYPE_CHANNEL_SEEDS = [
  // User Invitation
  {
    notificationTypeCode: 'USER_INVITATION',
    channel: 'EMAIL',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },

  // User Welcome
  {
    notificationTypeCode: 'USER_WELCOME',
    channel: 'EMAIL',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'USER_WELCOME',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'USER_WELCOME',
    channel: 'IN_APP',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Login OTP
  {
    notificationTypeCode: 'LOGIN_OTP',
    channel: 'EMAIL',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Password Reset
  {
    notificationTypeCode: 'PASSWORD_RESET',
    channel: 'EMAIL',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Password Changed
  {
    notificationTypeCode: 'PASSWORD_CHANGED',
    channel: 'EMAIL',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'PASSWORD_CHANGED',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'PASSWORD_CHANGED',
    channel: 'IN_APP',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Approval Requested
  {
    notificationTypeCode: 'APPROVAL_REQUESTED',
    channel: 'EMAIL',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'APPROVAL_REQUESTED',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'APPROVAL_REQUESTED',
    channel: 'IN_APP',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Approval Approved
  {
    notificationTypeCode: 'APPROVAL_APPROVED',
    channel: 'EMAIL',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'APPROVAL_APPROVED',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'APPROVAL_APPROVED',
    channel: 'IN_APP',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Approval Rejected
  {
    notificationTypeCode: 'APPROVAL_REJECTED',
    channel: 'EMAIL',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'APPROVAL_REJECTED',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'APPROVAL_REJECTED',
    channel: 'IN_APP',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Report Ready
  {
    notificationTypeCode: 'REPORT_READY',
    channel: 'EMAIL',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'REPORT_READY',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'REPORT_READY',
    channel: 'IN_APP',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },

  // System Maintenance
  {
    notificationTypeCode: 'SYSTEM_MAINTENANCE',
    channel: 'EMAIL',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'SYSTEM_MAINTENANCE',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'SYSTEM_MAINTENANCE',
    channel: 'IN_APP',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Security Alert
  {
    notificationTypeCode: 'SECURITY_ALERT',
    channel: 'EMAIL',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'SECURITY_ALERT',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'SECURITY_ALERT',
    channel: 'IN_APP',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Marketing Campaign
  {
    notificationTypeCode: 'MARKETING_CAMPAIGN',
    channel: 'EMAIL',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'MARKETING_CAMPAIGN',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: false,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'MARKETING_CAMPAIGN',
    channel: 'IN_APP',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },

  // Broadcast Message
  {
    notificationTypeCode: 'BROADCAST_MESSAGE',
    channel: 'EMAIL',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'BROADCAST_MESSAGE',
    channel: 'PUSH',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'BROADCAST_MESSAGE',
    channel: 'IN_APP',
    isMandatory: false,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'DEVICE_REVOKED',
    channel: 'EMAIL',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },
  {
    notificationTypeCode: 'ACTIVATION_OTP',
    channel: 'EMAIL',
    isMandatory: true,
    isDefault: true,
    status: 'ACTIVE',
  },
] as const;
```

Release 1 (approved 2026-10-28) adds one mapping to this definition: `USER_REACTIVATED` / `EMAIL`, mandatory, default, `ACTIVE`, with no `PUSH` or `IN_APP` mapping, seeded next to `PASSWORD_RESET`.

My Page (approved 2026-10-31 and 2026-11-01, docs/decisions/2026-10-31-my-page.md M14 and C18) adds three mappings, defined in the repository's seed catalogue on local branch feat/my-page (local validation only; GitHub CI and deployment unverified): SALES\_PAYMENT\_DETAILS / EMAIL, mandatory, default, ACTIVE, with no PUSH or IN\_APP mapping (its recipient is a bank contact outside the platform, so no in-app, push or user preference applies); and TARGET\_REASSIGNMENT\_REQUESTED / EMAIL and / IN\_APP, each optional (not mandatory), default, ACTIVE, mirroring APPROVAL\_REQUESTED's policy on the two channels that have templates, with no PUSH mapping.

// Activation OTP { notificationTypeCode: 'ACTIVATION\_OTP', channel: 'EMAIL', isMandatory: true, isDefault: true, status: 'ACTIVE', },

Use:

```
NOTIFICATION_CHANNEL.EMAIL
NOTIFICATION_CHANNEL.PUSH
NOTIFICATION_CHANNEL.IN_APP
```

constants in actual implementation rather than duplicated raw strings where practical.

* * *

## 4\. Idempotency Key

The seeder should use:

```
notification_type_code
+
channel
```

as the stable source-level lookup key.

After resolving the notification type:

```
notification_type_id
+
channel
```

becomes the persisted logical key.

Conceptually:

```
Resolve notification type by code
        ↓
Find mapping by:
notification_type_id + channel
        ↓
Exists?
    ├── No
    │     → Insert
    │
    └── Yes
          → Reconcile platform-owned policy fields
```

The database should enforce:

```
UNIQUE (
    notification_type_id,
    channel
)
```

Do not identify mappings through:

```
notification_type_channel_id
```

in source-controlled seed data.

* * *

## 5\. What the Seeder Should Reconcile

For system-managed type/channel mappings, treat these as platform-owned policy:

```
is_mandatory
is_default
```

These values should remain consistent for the same application release across environments.

Recommended behavior:

```
notification_type_id
    → resolved from immutable notification type code

channel
    → immutable logical mapping key

is_mandatory
    → reconcile/enforce

is_default
    → reconcile/enforce

status
    → insert as ACTIVE
    → preserve existing lifecycle state
```

### Mandatory Policy Drift

If the seed expects:

```
SECURITY_ALERT
+
EMAIL

is_mandatory = true
```

but an environment contains:

```
is_mandatory = false
```

the seeder should reconcile the field because this changes security behavior.

### Default Policy Drift

Similarly, if:

```
MARKETING_CAMPAIGN
+
PUSH

is_default = false
```

but the database contains:

```
is_default = true
```

the seeder should correct it.

Otherwise a deployment could unexpectedly begin sending PUSH marketing notifications by default.

### Existing Status

Do not automatically change:

```
INACTIVE
    ↓
ACTIVE
```

on ordinary seed execution.

A channel mapping may have been intentionally disabled operationally.

Reactivation should require an explicit controlled release decision.

* * *

## 6\. Recommended Upsert Policy

| Field | On Insert | On Existing Record |
| --- | --- | --- |
| `notification_type_code` | Resolve parent | Never change mapping parent automatically |
| `channel` | Set | Never modify |
| `is_mandatory` | Set | Reconcile/enforce |
| `is_default` | Set | Reconcile/enforce |
| `status` | `ACTIVE` | Preserve current value |
| `created_by` | `NULL` | Preserve |
| `updated_by` | `NULL` | System/null according to implementation |

If a channel is no longer supported for a type:

```
ACTIVE
    ↓
INACTIVE
```

should normally be used rather than physical deletion.

For example:

```
REPORT_READY + PUSH
```

should not be deleted if historical deliveries/templates reference the mapping.

A new channel should be introduced through:

```
Channel Constant
+
Provider Capability
+
Type/Channel Seed
+
Template Seed
+
Runtime Configuration
```

not through ad-hoc database insertion.

* * *

## 7\. Example Seeder Logic

Conceptually:

```js
for (const seed of SYSTEM_NOTIFICATION_TYPE_CHANNEL_SEEDS) {
  const notificationType =
    await notificationTypeRepository.findByCode(
      seed.notificationTypeCode,
    );

  if (!notificationType) {
    throw new Error(
      `Required notification type not found: ${seed.notificationTypeCode}`,
    );
  }

  const existing =
    await notificationTypeChannelRepository.findByTypeAndChannel(
      notificationType.notificationTypeId,
      seed.channel,
    );

  if (!existing) {
    await notificationTypeChannelRepository.create({
      notificationTypeId:
        notificationType.notificationTypeId,

      channel:
        seed.channel,

      isMandatory:
        seed.isMandatory,

      isDefault:
        seed.isDefault,

      status:
        'ACTIVE',

      createdBy:
        null,

      updatedBy:
        null,
    });

    continue;
  }

  await notificationTypeChannelRepository.updateSeedManagedFields(
    existing.notificationTypeChannelId,
    {
      isMandatory:
        seed.isMandatory,

      isDefault:
        seed.isDefault,

      // deliberately NOT:
      // status
    },
  );
}
```

The actual ORM implementation may vary, but this behavior should remain locked.

Do not use:

```
DELETE ALL notification_type_channels
+
REINSERT ALL
```

because mappings may already be referenced by:

```
notification_templates

Historical Configuration

Operational Processing
```

and stable identity should be preserved.

* * *

## 8\. Seeder Validation After Execution

After seeding, validate:

```
Expected Notification Type Channel Mappings = 39 (33 + ACTIVATION_OTP/EMAIL + DEVICE_REVOKED/EMAIL + USER_REACTIVATED/EMAIL + SALES_PAYMENT_DETAILS/EMAIL + TARGET_REASSIGNMENT_REQUESTED/EMAIL and /IN_APP)
```

Verify:

```
No duplicate notification_type_id + channel

Every notification type exists

Every channel is a valid NOTIFICATION_CHANNEL

Every newly created mapping is ACTIVE

Every is_mandatory value matches seed policy

Every is_default value matches seed policy
```

### Identity / Security Flows

Verify:

```
USER_INVITATION
    → EMAIL only
    → mandatory
    → default

LOGIN_OTP
    → EMAIL only
    → mandatory
    → default

ACTIVATION_OTP
    → EMAIL only
    → mandatory
    → default

PASSWORD_RESET
    → EMAIL only
    → mandatory
    → default
```

Verify there are no:

```
LOGIN_OTP + PUSH
LOGIN_OTP + IN_APP

ACTIVATION_OTP + PUSH
ACTIVATION_OTP + IN_APP

PASSWORD_RESET + PUSH
PASSWORD_RESET + IN_APP
```

mappings in the Phase 1 baseline.

### Password Changed

Verify:

```
EMAIL
    mandatory = true
    default = true

PUSH
    mandatory = false
    default = true

IN_APP
    mandatory = true
    default = true
```

### Workflow Types

Verify all three channels exist for:

```
APPROVAL_REQUESTED
APPROVAL_APPROVED
APPROVAL_REJECTED
```

and all are:

```
mandatory = false
default = true
```

### Report Ready

Verify:

```
REPORT_READY

EMAIL
PUSH
IN_APP
```

all exist as optional/default channels.

### System Maintenance

Verify:

```
EMAIL
    mandatory = true

PUSH
    mandatory = false

IN_APP
    mandatory = true
```

with all:

```
default = true
```

### Security Alert

Verify:

```
EMAIL
    mandatory = true

PUSH
    mandatory = false

IN_APP
    mandatory = true
```

with all:

```
default = true
```

### Marketing Campaign

Verify:

```
EMAIL
    mandatory = false
    default = true

PUSH
    mandatory = false
    default = false

IN_APP
    mandatory = false
    default = true
```

No MARKETING channel may be mandatory.

### Broadcast Message

Verify:

```
EMAIL
PUSH
IN_APP
```

all exist and all are:

```
mandatory = false
default = true
```

### Template Readiness

For every ACTIVE mapping intended for production delivery, verify an applicable fallback-locale template exists before the deployment is considered fully Notification-ready.

Conceptually:

```
ACTIVE Type/Channel Mapping
        ↓
Must Have
        ↓
ACTIVE en-IN Template
```

The Template Seeder will establish this in the next step.

* * *

## 9\. Suggested Seeder Log Output

Useful startup/deployment logging:

```
[Seeder][Notification][TypeChannels] Starting

[Seeder][Notification][TypeChannels]
USER_INVITATION → EMAIL → EXISTS

[Seeder][Notification][TypeChannels]
LOGIN_OTP → EMAIL → EXISTS

[Seeder][Notification][TypeChannels]
PASSWORD_CHANGED → IN_APP → CREATED

[Seeder][Notification][TypeChannels]
SECURITY_ALERT → EMAIL → UPDATED

[Seeder][Notification][TypeChannels]
MARKETING_CAMPAIGN → PUSH → EXISTS

...

[Seeder][Notification][TypeChannels]
Completed
Expected: 33
Created: 12
Updated: 2
Existing: 19
Failed: 0
```

If policy drift is detected:

```
[Seeder][Notification][TypeChannels]
SECURITY_ALERT → EMAIL

is_mandatory:
false → true

UPDATED
```

Or:

```
[Seeder][Notification][TypeChannels]
MARKETING_CAMPAIGN → PUSH

is_default:
true → false

UPDATED
```

Do not log:

```
Recipient PII

Email Addresses

Push Tokens

Rendered Content

Template Variables

Provider Secrets
```

Notification type codes and channel-policy metadata are safe and appropriate for seed diagnostics.

* * *

**Final locked notification type channel seed set**

```
USER_INVITATION
└── EMAIL
    ├── MANDATORY
    └── DEFAULT

USER_WELCOME
├── EMAIL
│   ├── MANDATORY
│   └── DEFAULT
├── PUSH
│   ├── OPTIONAL
│   └── DEFAULT
└── IN_APP
    ├── OPTIONAL
    └── DEFAULT

LOGIN_OTP
└── EMAIL
    ├── MANDATORY
    └── DEFAULT

PASSWORD_RESET
└── EMAIL
    ├── MANDATORY
    └── DEFAULT

PASSWORD_CHANGED
├── EMAIL
│   ├── MANDATORY
│   └── DEFAULT
├── PUSH
│   ├── OPTIONAL
│   └── DEFAULT
└── IN_APP
    ├── MANDATORY
    └── DEFAULT

APPROVAL_REQUESTED
├── EMAIL
│   └── OPTIONAL / DEFAULT
├── PUSH
│   └── OPTIONAL / DEFAULT
└── IN_APP
    └── OPTIONAL / DEFAULT

APPROVAL_APPROVED
├── EMAIL
│   └── OPTIONAL / DEFAULT
├── PUSH
│   └── OPTIONAL / DEFAULT
└── IN_APP
    └── OPTIONAL / DEFAULT

APPROVAL_REJECTED
├── EMAIL
│   └── OPTIONAL / DEFAULT
├── PUSH
│   └── OPTIONAL / DEFAULT
└── IN_APP
    └── OPTIONAL / DEFAULT

REPORT_READY
├── EMAIL
│   └── OPTIONAL / DEFAULT
├── PUSH
│   └── OPTIONAL / DEFAULT
└── IN_APP
    └── OPTIONAL / DEFAULT

SYSTEM_MAINTENANCE
├── EMAIL
│   ├── MANDATORY
│   └── DEFAULT
├── PUSH
│   ├── OPTIONAL
│   └── DEFAULT
└── IN_APP
    ├── MANDATORY
    └── DEFAULT

SECURITY_ALERT
├── EMAIL
│   ├── MANDATORY
│   └── DEFAULT
├── PUSH
│   ├── OPTIONAL
│   └── DEFAULT
└── IN_APP
    ├── MANDATORY
    └── DEFAULT

MARKETING_CAMPAIGN
├── EMAIL
│   └── OPTIONAL / DEFAULT
├── PUSH
│   └── OPTIONAL / NON-DEFAULT
└── IN_APP
    └── OPTIONAL / DEFAULT

BROADCAST_MESSAGE
├── EMAIL
│   └── OPTIONAL / DEFAULT
├── PUSH
│   └── OPTIONAL / DEFAULT
└── IN_APP
    └── OPTIONAL / DEFAULT
```

ACTIVATION\_OTP └── EMAIL ├── MANDATORY └── DEFAULT

The central rule remains:

```
notification_types
    → WHAT notification exists

notification_type_channels
    → WHICH channels may carry it
      and channel-level delivery policy

notification_templates
    → HOW that type/channel is rendered
      for a locale
```

Current locked mapping count:

```
39 (33 + ACTIVATION_OTP/EMAIL + DEVICE_REVOKED/EMAIL + USER_REACTIVATED/EMAIL + SALES_PAYMENT_DETAILS/EMAIL + TARGET_REASSIGNMENT_REQUESTED/EMAIL and /IN_APP)
```

## Change note (2026-11-01, My Page C27)

Six further mappings: TARGET\_REASSIGNMENT\_APPROVED and TARGET\_REASSIGNMENT\_REJECTED each on EMAIL, PUSH and IN\_APP, all optional (is\_mandatory = 0) and default (is\_default = 1), exactly like APPROVAL\_APPROVED and APPROVAL\_REJECTED. The seeded catalogue is now 45 type-channel mappings (the earlier count of 39 is superseded). Approvals' relay still requests IN\_APP and PUSH only for a rejection (PO ruling 7). Implemented on local branch feat/my-page; local validation only.

# Approved STEP\_UP\_OTP channel seed (step-up MFA)

notecce5ded46a2bpanel\_c1

**Status: approved 2026-11-12; built and seeded, merged into batch-2 on 2026-11-13; not deployed (the deploy job runs the seeder).** For 3.5.1.28 Request Step-Up MFA [[3.5.1.28. Request Step-Up MFA API Specification]] and 3.5.1.29 Verify Step-Up MFA [[3.5.1.29. Verify Step-Up MFA API Specification]].

**Status: approved 2026-11-12; built and seeded, merged into batch-2 on 2026-11-13; not deployed (the deploy job runs the seeder).** For [3.5.1.28 Request Step-Up MFA](/wiki/spaces/IB/pages/146210817/3.5.1.28.+Request+Step-Up+MFA+API+Specification) and [3.5.1.29 Verify Step-Up MFA](/wiki/spaces/IB/pages/146243585/3.5.1.29.+Verify+Step-Up+MFA+API+Specification).

| `notification_type_code` | `channel` | `is_mandatory` | `is_default` | `status` |
| --- | --- | --- | --- | --- |
| `STEP_UP_OTP` | `EMAIL` | `1` | `1` | `ACTIVE` |

For STEP\_UP\_OTP seed EMAIL as enabled and mandatory, with no IN\_APP or PUSH mapping. Ordinary user preferences cannot suppress it. Link the active EMAIL template (3.7.7, Approved STEP\_UP\_OTP template) and provider route through existing Notifications contracts; no direct SMTP calls from Identity. The destination comes from trusted Identity user state. The type is defined on 3.7.5.

```
STEP_UP_OTP
└── EMAIL
    ├── MANDATORY
    └── DEFAULT
```

Locked mapping count once seeded: 46 (the 45 of the My Page C27 change note above plus STEP\_UP\_OTP/EMAIL).

## Change note (2026-11-12, step-up MFA)

Added the approved mapping STEP\_UP\_OTP/EMAIL (mandatory, default, EMAIL only). Approved 2026-11-12; built and seeded, merged into batch-2 on 2026-11-13; not deployed. The seeded catalogue is now 46 type-channel mappings (the 45 above plus STEP\_UP\_OTP/EMAIL).
